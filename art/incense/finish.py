"""Hand-stamped wrapper, ground aromatic bark and broken cross-grain."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw

out=Path(__file__).parent/'build'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(411)
y,x=np.mgrid[:1024,:1024]
def noise(w,h=None):
    a=Image.fromarray(rng.normal(size=(h or w,w)).astype('f'))
    return np.asarray(a.resize((1024,1024),Image.Resampling.BICUBIC))
def rgb(n,c):
    return n[...,None]*np.array(c)
def smooth(t):
    t=np.clip(t,0,1)
    return t*t*(3-2*t)
grain=noise(1024)
mottle=noise(42)*.44+noise(116)*.31+noise(344)*.25
fibres=noise(405,76)*.23+noise(932,268)*.34+grain*.42
# Botanical block print with uninked veins, stamens and a leaf pair.
stamp=Image.new('L',(2048,1024))
d=ImageDraw.Draw(stamp)
def path(points,angle=0):
    a=np.deg2rad(angle)
    return [(1024+2*(X*np.cos(a)-Y*np.sin(a)),370+1.79*(X*np.sin(a)+Y*np.cos(a))) for X,Y in points]
def brush(points,width,angle=0,ink=255):
    d.line(path(points,angle),fill=ink,width=2*width,joint='curve')
def fill(points,angle):
    d.polygon(path(points,angle),fill=255)
for i in range(6):
    a=i*60+17
    fill([(0,-19),(-17,-31),(-35,-54),(-39,-74),(-30,-90),(-13,-99),(-6,-98),(0,-89),
          (8,-101),(26,-96),(38,-82),(40,-68),(30,-48),(15,-30)],a)
    brush([(0,-17),(-3,-35),(-15,-54),(-18,-65)],2,a,0)
    brush([(2,-21),(7,-36),(19,-47),(25,-62)],2,a,0)
    brush([(0,-14),(0,-48),(6,-58)],3,a,0)
    brush([(0,-48),(2,-67)],2,a,0)
    brush([(0,-28),(4,-45),(1,-68)],2,a+30)
    X,Y=path([(1,-71)],a+30)[0]
    d.ellipse((X-8,Y-8,X+8,Y+8),fill=255)
d.ellipse((992,340,1056,400),fill=255)
d.ellipse((1013,360,1035,380),fill=0)
brush([(17,87),(20,110),(7,139),(-12,165)],4)
brush([(3,92),(-1,115),(-20,141)],2)
fill([(14,135),(32,118),(48,113),(70,114),(52,129),(34,136)],0)
fill([(1,146),(-30,132),(-41,113),(-45,98),(-22,108),(-7,126)],0)
ink=np.zeros_like(x,dtype=float)
ink[:512]=np.asarray(stamp.resize((1024,512),Image.Resampling.LANCZOS))/255
ink*=np.clip(.93+.15*fibres+.11*mottle-.42*smooth((noise(311)-1)*2),0,1)
edge=np.exp(-np.maximum(0,np.minimum(y-12,400-y))/11)
dirt=smooth((noise(32)*.47+noise(153)*.37+noise(641)*.25-.77)*2.1)
specks=smooth((grain-1.6)*2.3)
paper=rgb(1+.065*mottle+.076*fibres-.115*edge-.24*dirt-.13*specks,[213,177,128])
paper=paper*(1-ink[...,None])+rgb(ink*(1+.11*mottle),[153,53,37])
# Coarse bark, resin flecks, longitudinal cracks, soft shadow inside the band.
strip=np.clip((x-8)//84,0,11)
u=(x-8)%84-42
base=np.array([[126,58,37],[143,68,42],[131,65,41],[144,72,48],[121,56,36],[136,64,43],
               [134,60,37],[143,70,44],[124,57,38],[146,73,45],[116,53,38],[136,59,35]])[strip]
dust=smooth((noise(433,775)+.23*grain-1.04)*1.2)
split=smooth((noise(330,50)+.3*noise(288,170)+.17*grain-1.32)*1.45)
wood=base*(1+.072*noise(116,28)+.11*mottle+.16*grain+.1*fibres-.42*split)[...,None]+rgb(dust,[50,39,22])
pits=noise(536)*.5+grain*.5
radius=np.hypot(u,y-455)
tip=rgb(1+grain*.17+.16*pits+.075*np.sin(1.7*radius+noise(110))-.27*smooth((radius-17)/6),[147,78,50])
tip+=rgb(smooth((7+pits*2-radius)/4),[43,36,19])
def layer(a,b,c):
    result=np.empty_like(a)
    result[:416]=a[:416]
    result[416:491]=b[416:491]
    result[491:]=c[491:]
    return result
albedo=layer(paper,tip,wood)
height=layer(.18*fibres+.06*mottle-.06*ink,.38*pits,.35*grain+.32*dust-.56*split+.19*mottle)
dy,dx=np.gradient(height)
vec=np.stack([-dx,dy,np.ones_like(dy)],axis=-1)
normal=127.5+127.5*vec/np.linalg.norm(vec,axis=-1,keepdims=True)
ao=layer(1-.15*edge-.12*dirt,.98-.21*smooth((radius-12)/9),.97-.25*split-.58*np.exp(-np.abs(np.abs(y-758)-68)/8))
rough=layer(.8-.08*ink,.84+.06*pits,.78+.07*grain-.13*dust)
orm=np.stack([ao,rough,np.zeros_like(ao)],axis=-1)*255
for name,data in [('albedo',albedo),('normal',normal),('orm',orm)]:
    Image.fromarray(np.uint8(np.clip(data,0,255))).save(out/(name+'.jpg'),quality=87,optimize=True,subsampling=0 if name=='normal' else 2)

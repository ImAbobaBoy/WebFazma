"""Build the binding, paper and two registered material states for the folio."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

root=Path(__file__).parent
out=root/'build'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(180)
atlas=[Image.new('RGB',(2048,2048)) for _ in range(3)]
def coords(w,h):
    global W,H,x,y
    W,H=w,h
    y,x=np.mgrid[:h,:w].astype('f')
def noise(n,m=None):
    a=rng.standard_normal((m or n,n)).astype('f')
    return np.asarray(Image.fromarray(a).resize((W,H),Image.Resampling.BICUBIC))
def sat(a):return np.clip(a,0,1)
def gauss(a):return np.exp(-a*a)
def rgb(a):return a[:,:,None]
def tile(at,base,relief,rough,ao=254):
    dy,dx=np.gradient(relief)
    normal=np.stack([128-dx,128-dy,255-(dx**2+dy**2)/250],axis=-1)
    orm=np.stack([x*0+ao,x*0+rough,x*0],axis=-1)
    for img,value in zip(atlas,[base,orm,normal]):
        img.paste(Image.fromarray(value.clip(0,255).astype('uint8')),at)

# The broad mottling, fibres, tide marks and empty sewing holes stay in
# the same positions while the ink develops. No lettering is baked in.
coords(1344,1024)
cloud=noise(9)*5+noise(24)*3.1+noise(90)*2.1
grain=noise(W,H)
u=abs(x-672);v=abs(y-512)
d=np.minimum(656-u,496-v)
edge=sat(1-d/77)**2
gutter=np.exp(-u/17)
stain=np.zeros_like(x)
for i in range(255):
    cx,cy=rng.integers(10,W-10),rng.integers(10,H-10)
    r=rng.uniform(1,7) if i<244 else rng.uniform(27,95)
    a,b=int(max(0,cx-2*r)),int(max(0,cy-2*r))
    sl=np.s_[b:int(cy+2*r+1),a:int(cx+2*r+1)]
    dist=np.hypot(x[sl]-cx,y[sl]-cy)/r+cloud[sl]*.013
    stain[sl]+=sat(1-dist*.76)*rng.uniform(6,39)+gauss((dist-.9)*13)*9
holes=gauss((u-5)/4)*gauss(((y-85+61)%122-61)/4)
paper=np.array([215.,196.,169.])+rgb(cloud+grain*5.7+noise(138,715)*3.1)
paper-=rgb(edge*(29+noise(64)*7)+gutter*53+stain+holes*115)*[1.02,1.12,1.16]
height=grain*3.2+noise(380)*6.9+noise(245,743)*3.2+cloud*.7-holes*41
ao=253-65*gutter-edge*31
tile((0,1024),paper,height,209+grain*6,ao)
# Place the two pen illustrations as ink pigments inside the paper UV margins.
impression=np.ones_like(x)
with Image.open(root/'ink.png') as art:
    for side in range(2):
        a=side*art.width//2
        half=art.crop((a,0,a+art.width//2,art.height))
        impression[65:959,60+side*672:612+side*672]=np.asarray(half.convert('L').resize((552,894),Image.Resampling.LANCZOS))/255.
density=sat((1-impression)*1.48)
inked=paper*rgb(1-density)+rgb(density)*([26,19,17]+rgb(grain*4))
tile((0,0),inked,height-density*5,209+grain*6-density*34,ao)

# Flexible black leather, broken grain, compressed hinge and rubbed piping.
coords(704,1024)
X=x-352;Y=y-512
grain=noise(W,H);cloud=noise(11);mid=noise(105)
pebble=noise(245,365)
qx=abs(X)-292;qy=abs(Y)-454
edge=44-np.hypot(np.maximum(qx,0),np.maximum(qy,0))-np.minimum(np.maximum(qx,qy),0)
wear=sat(.57+noise(43)*.53+mid*.51+grain*.37)*sat(1-edge/31)**2
wear=sat(wear+.47*sat(1-edge/4)+sat(noise(129)*.6+grain*.3-1.42)*.65)
press=gauss((edge-10)*.46)+gauss((X+292)*.35)
scratch=Image.new('L',(W,H))
draw=ImageDraw.Draw(scratch)
for i in range(450):
    a,b=rng.uniform(0,W),rng.uniform(0,H)
    length=rng.exponential(10)
    da,db=rng.standard_normal(2)*length
    draw.line([(a,b),(a+da*.45+1,b+db*.55),(a+da,b+db)],int(rng.integers(12,104)))
scuff=np.asarray(scratch)/255
base=[31,30,30]+rgb(pebble*4.7+grain*5+cloud*2.7+mid*3.3+scuff*90-press*8)
base+=rgb(wear)*[141,112,81]
band=sat(1-(abs(X-203)-25)/16)
tile((1344,0),base,pebble*18+grain*6+mid*9-press*51-wear*17-scuff*48,158+cloud*11+grain*8+wear*35,249-press*36-band*140)

# The exposed signatures have uneven deckles, darker glue and fine strata.
coords(704,384)
fibres=noise(11,279)+.59*noise(4,110)+noise(93,358)*.36
lines=gauss(np.sin(y*.174+noise(5,9)*.69)*5)
base=[181,151,115]+rgb(22*fibres+noise(W,H)*9-lines*37+noise(9)*5)
tile((1344,1024),base,22*fibres+noise(W,H)*5-lines*15,204+fibres*4)
# Ribbed elastic with an alternating diagonal knitted grain.
coords(704,384)
rib=np.cos(x*.139)
braid=np.sin(y*1.05+np.sin(x*.139)*3.6)
edge=gauss((abs(x-352)-302)/17)
base=[29,28,29]+rgb(9*rib+braid*5.5+edge*8+noise(W,H)*4)
tile((1344,1408),base,79*rib+braid*23+noise(W,H)*6+edge*60,218+rib*12)
# Polished spine and darker thread.
coords(704,256)
seam=gauss((abs(y-128)-99)*.19)
grain=noise(W,H)
base=[39,36,33]+rgb(noise(60)*4+grain*6+seam*22)
base[:,570:]=[73,48,30]+rgb(grain[:,570:]*12)
tile((1344,1792),base,grain*8+noise(220,95)*13-seam*20,158+grain*6)
for i,name in enumerate(('albedo','orm','normal')):
    a=atlas[i] if not i else atlas[i].resize((1024,1024),Image.Resampling.LANCZOS)
    a.save(out/(name+'.jpg'),quality=92 if not i else 86,subsampling=0)

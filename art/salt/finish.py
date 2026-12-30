"""Generate the shared 1K material atlas for the salt shaker."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageFont,ImageDraw

out=Path(__file__).parent/'build'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(108)
def noise(n,m=None):
    return np.asarray(Image.fromarray(rng.normal(size=(m or n,n)).astype('f')).resize((512,512),Image.Resampling.BICUBIC))
y,x=np.mgrid[:512,:512]
base=np.zeros((1024,1024,3))
orm=base.copy()
bump=base.copy()
def tile(i,j,color,ao,rough,metal,h):
    s=np.s_[i:i+512,j:j+512]
    base[s]=color
    orm[s]=np.stack(np.broadcast_arrays(ao,rough,metal,h)[:3],axis=-1)*255
    a,b=np.gradient(h)
    v=np.stack((-b,a,np.ones_like(h)),axis=-1)
    bump[s]=127.5+127.5*v/np.linalg.norm(v,axis=-1,keepdims=True)
def rgb(value,color):
    return value[...,None]*np.array(color)
def scratches(n):
    im=Image.new('L',(512,512))
    d=ImageDraw.Draw(im)
    for i in range(n):
        X,Y=rng.uniform(0,512,2)
        dx,dy=rng.normal(size=2)*rng.exponential(10)
        d.line((X,Y,X+dx,Y+dy),fill=int(rng.uniform(25,196)))
    return np.asarray(im)/255
# Graphite plated tin, a rubbed brass undertone and circular tooling.
grain=noise(512)
r=np.hypot(x-256,y-256)
tooling=np.sin(r*2.7+.3*noise(8))
rub=np.clip((r-163)/46+noise(17)*.23+grain*.21,0,1)
scratch=scratches(430)
patina=noise(9)*.48+noise(64)*.34+grain*.15
metal=rgb(1+grain*.055+patina*.13+tooling*.055+scratch*.59,[106,102,98])+rgb(rub,[41,36,26])
tile(0,512,metal,1,.4+.062*patina-.15*rub,.85,.063*grain+.025*tooling-.27*scratch)
# Slightly foxed paper with a single ink inscription.
d=np.minimum.reduce([x-11,501-x,y-11,295-y])
fibres=noise(488,176)
stain=noise(11)*.4+noise(37)*.34+noise(109)*.27+grain*.15
wear=np.clip((14-d)/14+stain*.67,0,1)
paper=rgb(1+fibres*.043+stain*.07+grain*.034,[208,182,144])-rgb(wear,[34,43,41])
ink=Image.new('L',(512,512))
draw=ImageDraw.Draw(ink)
font=ImageFont.truetype('C:/Windows/Fonts/segoesc.ttf',155)
draw.text((255,153),'Salt',font=font,anchor='mm',fill=255)
mask=(np.asarray(ink)/255*np.clip(.994+grain*.018+stain*.02,0,1))[...,None]
paper=paper*(1-mask)+[30,22,17]*mask
bands=np.cos((x-12)*96*2*np.pi/488)*((y>337)&(y<399))
shine=np.exp(-((y-335)/4)**2)+np.exp(-((y-403)/3)**2)+np.exp(-((y-436)/3)**2)
rim=rgb(1+.09*grain+.19*bands+.65*shine+patina*.13,[106,101,96])
rim[y>459]=[20,18,16]
cut=y<312
tile(0,0,np.where(cut[...,None],paper,rim),np.where(cut,1-.16*wear,.88+.12*bands),
     np.where(cut,.81,.38)+.054*stain,np.where(cut,0,.84),.06*fibres+bands*.29)
# The glass is clear under an uneven film, heaviest around the foot.
fog=noise(8)*.46+noise(39)*.26+noise(177)*.12+noise(512)*.12
heel=np.clip((y-461)/37,0,1)
dust=np.clip(fog-.45+.3*heel,0,1)
tile(512,0,rgb(1+.07*fog,[170,185,182])+rgb(dust,[35,31,24]),1,.17+.36*dust+.06*heel,0,
     .012*noise(512)+.086*noise(12)+.053*noise(42)-scratches(205)*.19)
# Broken crystals, with separately oriented facets and a light scattering bed.
def salt(size):
    px=x/size+.095*noise(118)
    py=y/size+.095*noise(93)
    ix,iy=np.floor(px).astype(int),np.floor(py).astype(int)
    seeds=rng.random((int(512/size)+5,int(512/size)+5,4))
    first=second=100
    tone=slope=0
    for i in (-1,0,1):
        for j in (-1,0,1):
            a,b,c,t=seeds[ix+i+1,iy+j+1].transpose(2,0,1)
            u,v=px-ix-i-a,py-iy-j-b
            key=u*u+v*v
            tone=np.where(key<first,c,tone)
            slope=np.where(key<first,u*np.cos(t*6.28)+v*np.sin(t*6.28),slope)
            second=np.minimum(np.maximum(key,first),second)
            first=np.minimum(first,key)
    return tone+.38*slope-.46*np.exp(-16*(second-first))
crystal=salt(7.7)*.78+salt(3.1)*.39+grain*.085
tile(512,512,rgb(.845+.25*crystal,[231,224,210]),.88+.15*crystal,.58-.13*crystal,0,.72*crystal)
for name,data in [('albedo',base),('normal',bump),('orm',orm)]:
    Image.fromarray(np.uint8(np.clip(data,0,255))).save(out/(name+'.jpg'),quality=92,subsampling=0,optimize=True)

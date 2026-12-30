"""One 1K atlas for the amber vial, printed stock, cap and ten tablets."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont

out=Path(__file__).parent/'build'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(744)
y,x=np.mgrid[:1024,:1024]
def noise(w,h=None):
    data=Image.fromarray(rng.normal(size=(h or w,w)).astype('f'))
    return np.asarray(data.resize((1024,1024),Image.Resampling.BICUBIC))
def rgb(n,c):
    return n[...,None]*np.array(c)
sat=lambda t:np.clip(t,0,1)
grain=noise(1024)
mottle=.43*noise(31)+.33*noise(115)+.2*noise(390)
fibres=.34*noise(672,213)+.21*noise(309,661)+grain*.41
grit=sat((.38*noise(72)+.4*noise(332)+.33*grain-.93)*2.5)
# Slightly yellowed uncoated stock with worn edges and uneven ink.
edge=np.exp(-np.maximum(0,np.minimum.reduce([x-14,698-x,y-15,493-y]))/18)
label=rgb(1+.052*mottle+.043*fibres-.22*grit-.1*edge,[224,207,181])-rgb(edge,[5,9,15])
stamp=Image.new('L',(1024,1024))
draw=ImageDraw.Draw(stamp)
def line(pos,text,size,font):
    face=ImageFont.truetype('C:/Windows/Fonts/'+font+'.ttf',size)
    draw.text(pos,text,font=face,fill=255,anchor='lm')
line((95,132),'SEDATIVES',87,'consolab')
line((99,271),'20 mg',65,'courbd')
line((99,394),'10 tablets',64,'courbd')
ink=sat(np.asarray(stamp)/255*(1.025+.058*fibres+.054*mottle-.31*grit))
label=label*(1-ink[...,None])+rgb(ink,[39,27,19])
# Matte ivory cap, recessed crown and polished ends to the grip ribs.
radius=np.hypot(x-863,y-255)
ribs=np.cos(96*2*np.pi*(x-530)/481)*sat((y-782)/5)*sat((956-y)/6)
marks=Image.new('L',(1024,1024))
d=ImageDraw.Draw(marks)
for k in range(235):
    a,b=rng.uniform(0,1024,2)
    dx,dy=rng.normal(size=2)*rng.exponential(10)
    d.line((a,b,a+dx,b+dy),fill=int(rng.uniform(26,193)))
scuff=np.asarray(marks)/255
cap=rgb(.99+.029*grain+.041*mottle-.12*grit-.1*scuff+.052*ribs,[225,218,204])
cap+=rgb(np.sin(radius*1.72)*(y<490),[3,3,3])
# Pressed ochre tablets, lightly chalky with a score across the face.
crumb=sat((grain-1.11)*1.3)
score=np.exp(-((x-763)/3.4)**2)*sat((65-np.abs(y-639))/5)
pill=rgb(1+.036*grain+.043*mottle-.12*score,[237,168,65])+rgb(crumb,[10,26,38])
amber=rgb(1+.054*mottle+.016*grain+.11*scuff,[164,74,16])
def mix(paper,plastic,resin,tablet):
    image=plastic.copy()
    image[:512,:712]=paper[:512,:712]
    image[512:,:512]=resin[512:,:512]
    image[512:750,512:]=tablet[512:750,512:]
    return image
color=mix(label,cap,amber,pill)
height=mix(.14*fibres-.035*ink,.043*grain+.19*ribs-.13*scuff,
           .006*grain+.035*mottle-.21*scuff,.09*grain+.07*crumb-.86*score)
dy,dx=np.gradient(height)
vec=np.stack([-dx,dy,np.ones_like(dy)],axis=-1)
normal=127.5+127.5*vec/np.linalg.norm(vec,axis=-1,keepdims=True)
ao=mix(1-.17*edge,1-.08*grit+.08*ribs,.98-.04*mottle,.99-.15*score)
rough=mix(.79-.04*ink+.052*fibres,.51+.06*mottle+.049*grain,.19+.035*mottle+.27*scuff,.68+.073*grain)
orm=np.stack([ao,rough,np.zeros_like(ao)],axis=-1)*255
for name,data in [('albedo',color),('normal',normal),('orm',orm)]:
    Image.fromarray(np.uint8(np.clip(data,0,255))).save(out/(name+'.jpg'),quality=90,optimize=True,subsampling=0 if name=='normal' else 2)

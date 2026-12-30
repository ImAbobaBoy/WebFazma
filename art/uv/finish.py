"""Machined aluminium, milled grip, moulded elastomer, optical cups and cord."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw

out=Path(__file__).parent/'build'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(365)
y,x=np.mgrid[:1024,:1024]
def noise(w,h=None):
    data=Image.fromarray(rng.normal(size=(h or w,w)).astype('f'))
    return np.asarray(data.resize((1024,1024),Image.Resampling.BICUBIC))
def rgb(n,c):
    return n[...,None]*np.array(c)
sat=lambda t:np.clip(t,0,1)
grain=noise(1024)
mottle=.45*noise(36)+.35*noise(153)+.15*noise(418)
tool=noise(18,992)
# Short, discontinuous scuffs expose cold metal on the high spots.
marks=Image.new('L',(1024,1024))
d=ImageDraw.Draw(marks)
for k in range(1250):
    a,b=rng.uniform(0,1024,2)
    dx,dy=rng.normal(size=2)*rng.exponential(10)
    d.line((a,b,a+dx,b+dy),fill=int(rng.uniform(29,214)))
scratch=np.asarray(marks)/255*sat(.79+.38*grain+.24*mottle)
edge=np.exp(-np.minimum(abs(y-12),abs(y-494))*.22)
wear=sat(.67*mottle+.27*grain+.68*edge-.74)
albedo=rgb(1+.077*tool+.076*grain+.093*mottle,[50,49,53])+rgb(scratch*.6+wear*.59+edge*.17,[124,116,106])
ao=.93+.05*mottle
rough=.44+.074*mottle+.025*grain-.14*wear
metal=.68+wear*.16+scratch*.18
height=.024*tool+.032*grain-.14*scratch
def tile(cols,rows,color,a,r,m,h):
    s=np.s_[rows,cols]
    albedo[s]=color[s]
    for layer,value in [(ao,a),(rough,r),(metal,m),(height,h)]:
        layer[s]=value if np.isscalar(value) else value[s]
# Two opposing milling passes. Flat crest, steep bevel, narrow dark valleys.
u=(x-12)/488*37
v=(y-524)/488*26
gap=lambda z:np.abs((z+.5)%1-.5)
ridge=sat((np.minimum(gap(u+v),gap(u-v))-.025)*4.1)
crest=ridge*(1+.11*grain)
tile(slice(0,512),slice(512,None),
     rgb(.66+.56*crest+.073*mottle+.083*grain,[51,49,52])+rgb(scratch,[41,39,35]),
     .44+.56*ridge,.57-.15*ridge+.042*mottle,.62,1.9*ridge+.048*grain)
# Switch moulding, recessed power imprint in natural rubber.
icon=Image.new('L',(1024,1024))
d=ImageDraw.Draw(icon)
d.arc([590,592,690,692],start=-57,end=237,fill=255,width=11)
d.rounded_rectangle([634,577,646,641],radius=5,fill=255)
ink=np.asarray(icon)/255
tile(slice(512,768),slice(512,768),
     rgb(1+.095*grain+.05*mottle,[35,34,37])+rgb(ink,[84,80,74]),
     .88+.1*ink,.78-.1*ink,0,.07*grain-.88*ink)
tile(slice(768,None),slice(512,768),
     rgb(.97+.05*tool+.06*mottle,[139,133,132]),.89,.23+.06*mottle,.91,.022*tool)
# A central die behind each convex optical element.
r=np.hypot(x-638,y-895)
die=sat((28-np.maximum(np.abs(x-638),np.abs(y-895)))/5)
glass=rgb(.62+.45*sat((104-r)/55)+.014*grain,[63,47,83])+rgb(die,[50,42,38])
glass+=rgb(np.exp(-((r-73)/3)**2),[30,22,32])
tile(slice(512,768),slice(768,None),glass,.93,.174+.046*mottle,.16,.012*grain)
# Over-under braid across the flattened lanyard.
a=np.sin(.675*x+1.16*y)
b=np.sin(.675*x-1.16*y)
weave=np.maximum(a,b)*.62+np.minimum(a,b)*.23
tile(slice(768,None),slice(768,None),rgb(1+.23*weave+.18*grain,[43,39,36]),.7+.23*weave,.84,0,.48*weave+.07*grain)
dy,dx=np.gradient(height)
vec=np.stack([-dx,dy,np.ones_like(dy)],axis=-1)
normal=127.5+127.5*vec/np.linalg.norm(vec,axis=-1,keepdims=True)
orm=np.stack([ao,rough,metal],axis=-1)*255
for name,data in [('albedo',albedo),('normal',normal),('orm',orm)]:
    Image.fromarray(np.uint8(np.clip(data,0,255))).save(out/(name+'.jpg'),quality=91,optimize=True,subsampling=0 if name=='normal' else 2)

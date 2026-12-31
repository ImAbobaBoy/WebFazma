"""Bake in metres. Node evaluates the same pipe routes and luminaires used in game."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import json,subprocess
root=Path(__file__).resolve().parents[2]
assets=root/'web/assets'
def js(code):
    return subprocess.check_output(['node','--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-e',code],cwd=root)
zones,charts,size,lamps=json.loads(js("""
import {zones} from './web/station.mjs';import {charts,size} from './web/charts.mjs';
import {lights} from './web/overhead.mjs';console.log(JSON.stringify([zones,charts,size,lights]))"""))
# Project actual triangles at three heights, preserving tiny bolt heads,
# cable clips and flanges. Width of the penumbra depends on separation.
tris=np.frombuffer(js("""
import {overhead} from './web/overhead.mjs';
for(let i=0;i<11;i++){
 const g=overhead(i),a=g.getAttribute('position').array,k=g.index.array;
 const out=new Float32Array(k.length/3*10);
 for(let t=0;t<k.length;t+=3){
  let j=t/3*10;out[j++]=i;
  for(let q=0;q<3;q++){const p=k[t+q]*3;out.set(a.subarray(p,p+3),j);j+=3}
 }
 process.stdout.write(Buffer.from(out.buffer))
}"""),dtype='<f4').reshape(-1,10)
N=2560
color=Image.new('RGB',(N,N),(78,78,78))
bump=Image.new('RGB',(N,N),(128,128,168))
sat=lambda x:np.clip(x,0,1)
rep=lambda x,r:abs((x+r*.5)%r-r*.5)
def noise(s,t=None):
    a=rng.standard_normal((max(2,round(H/(t or s))),max(2,round(W/s))),dtype='f')
    return np.asarray(Image.fromarray(a).resize((W,H),Image.Resampling.BICUBIC))
def line(t,width=.005):return sat((width+.006-abs(t))*95)
def seam(t,width=.005):
    global value,height
    edge=line(t,width)
    value*=1-.56*edge-.14*line(t,width+.012)+.12*line(t-width-.014)
    height-=.0038*edge+.002*line(t,width+.013)
def grainfield(s,t):
    return rng.standard_normal((128,128),dtype='f')[np.floor(s).astype(int),np.floor(t).astype(int)]
for i,(a,b,c,d) in enumerate(zones):
    x,y,W,H=[round(n*N/size) for n in charts[i]]
    rng=np.random.default_rng(358+i)
    Z,X=np.mgrid[0:H,0:W].astype('f')
    X=(X+.5)*(c-a)/W
    Z=(Z+.5)*(d-b)/H
    rim=np.minimum(np.minimum(X,c-a-X),np.minimum(Z,d-b-Z))
    fine=noise(1)
    cloud=.42*noise(22)+.39*noise(6)+.61*noise(79)
    value=1+.047*cloud+.038*fine
    height=.00013*fine+.00043*noise(5)
    rough=.68+.045*cloud
    if i in (0,5,7):
        # Perforated acoustic tiles, sealed laboratory panels, tin coffers.
        step=.61 if i!=7 else .74
        u,v=X/step,Z/step
        r=np.minimum(rep(X,step),rep(Z,step))
        tone=grainfield(u,v)
        base=[133,121,96] if i==0 else [163,173,163] if i==5 else [154,145,116]
        value+=.044*tone
        height+=.0008*tone
        seam(r)
        if i==0:
            holes=np.hypot(rep(X,.0436),rep(Z,.0436))
            value-=.43*line(holes,.007)*sat((r-.032)*70)
        if i==7:
            seam(r-.058)
            seam(abs(np.hypot(u%1-.5,v%1-.5)-.335)*step)
            value*=1-.16*line(r-.034)
        if i==5:
            rough-=.28
            value-=.44*line(np.hypot(rep(X,step)-.036,rep(Z,step)-.036),.009)
    elif i in (2,3,8):
        base={2:[132,92,58],3:[152,133,98],8:[125,117,91]}[i]
        pitch=.142 if i!=8 else .177
        u,v=(Z,X) if i!=8 else (X,Z)
        row=np.floor(u/pitch).astype(int)
        along=v+rng.uniform(0,2.4,128).astype('f')[row]
        tone=grainfield(row,along/2.5)
        knot=np.hypot(u%pitch-pitch*.54,(along%2.5-1.1-.41*np.sin(tone))*.31)
        rings=np.sin(u*178+np.sin(v*4+tone)*2+np.exp(-knot*21)*6+tone*5)
        value+=.071*tone+.049*rings-.19*np.exp(-knot*52)+.051*(noise(1,21) if i==8 else noise(21,1))
        height+=.00065*tone+.0003*rings
        seam(np.minimum(rep(u,pitch),rep(along,2.5)))
        value-=.43*line(np.hypot(rep(u,pitch)-.04,rep(along,2.5)-.035),.009)
    elif i in (6,10):
        base=[74,82,80] if i==6 else [99,107,105]
        r=rep(X,.218)
        rib=sat((.047-r)/.026)
        value+=.12*rib-.19*line(r-.046,.012)
        height+=.009*rib
        seam(rep(Z,2.21),.01)
        value-=.4*line(np.hypot(r,rep(Z,2.21)-.065),.016)
        rough-=.2
    else:
        base=[125,123,111] if i!=9 else [141,143,128]
        a1,b1=rep(X,1.35),rep(Z,2.7)
        tone=grainfield(X/1.35,Z/2.7)
        value+=.042*tone+.043*noise(3)-.14*sat(fine-1.16)
        seam(np.minimum(a1,b1)+.003*noise(3),.007)
        value-=.55*line(np.hypot(a1-.151,b1-.16),.024)
        crack=line(noise(72)*.51+noise(17)*.083+noise(3)*.016)*sat(noise(48)-.32)
        value-=.49*crack
    value*=1-.58*np.exp(-np.maximum(rim-.095,0)*5.5)
    geom=tris[tris[:,0]==i,1:].reshape(-1,3,3).copy()
    geom[:,:,0]=(geom[:,:,0]-a)*W/(c-a)
    geom[:,:,2]=(geom[:,:,2]-b)*H/(d-b)
    dist=3-geom[:,:,1].mean(axis=1)
    for low,high,blur,weight in [(-.02,.08,2.3,.57),(.08,.25,5.5,.48),(.25,1,11,.42)]:
        image=Image.new('L',(W,H))
        pen=ImageDraw.Draw(image)
        for tri in geom[(dist>=low)&(dist<high),:,::2].reshape(-1,6):
            pen.polygon(tri.tolist(),255)
        shadow=np.asarray(image.filter(ImageFilter.GaussianBlur(blur)),dtype='f')/255
        value*=1-weight*shadow
    for px,pz in lamps[i]:
        radius=np.hypot(X+a-px,Z+b-pz)
        value*=1-.37*np.exp(-radius*3.1)
    stain=sat((cloud+.44*noise(28)+np.exp(-rim*3)-1.12)*.72)
    col=value[...,None]*np.array(base,dtype='f')*(1-stain[...,None]*np.array([.17,.31,.52]))
    dz,dx=np.gradient(height*92)
    normal=np.stack([128-159*dx,128-159*dz,255*sat(rough)],axis=-1)
    for dest,img in [(color,col),(bump,normal)]:
        dest.paste(Image.fromarray(np.pad(np.clip(img,0,255).astype('uint8'),((6,6),(6,6),(0,0)),mode='edge')),(x-6,y-6))
color.save(assets/'ceilings.webp',quality=90,method=5)
bump.resize((N//2,N//2),Image.Resampling.LANCZOS).save(assets/'ceilings-n.webp',quality=94,method=5)
# Seamless iron finish, projected on the pipes. RGB = scratches, oxidation, chipped topcoat.
def periodic(nx,ny):
    src=Image.fromarray(np.pad(rng.standard_normal((ny,nx),dtype='f'),2,mode='wrap'))
    return np.asarray(src.resize((768,768),Image.Resampling.BICUBIC,box=(2,2,nx+2,ny+2)))
grit=periodic(768,768)
patina=periodic(9,8)*.48+periodic(28,34)*.43+periodic(113,131)*.28+.18*grit
wear=periodic(5,220)*.33+periodic(170,11)*.29+grit*.52
data=np.stack([.51+wear*.19, sat(patina*.91-.175), sat((patina+.35*wear-1.19)*2.8)],axis=-1)
Image.fromarray(np.clip(data*255,0,255).astype('uint8')).save(assets/'iron.webp',quality=94,method=5)

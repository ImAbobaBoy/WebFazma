"""Bake the three material states. No art or lettering is sampled from a photo."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from math import *
import sys
root=Path(__file__).parent.resolve()
out=root/'build'
form=np.load(out/'form.npz')
N=int(sys.argv[1]) if len(sys.argv)>1 else 2048
px=N/200;py=N/187
rng=np.random.default_rng(676)
def sat(u):return np.clip(u,0,1)
def smooth(a,b,x):
    t=sat((x-a)/(b-a))
    return t*t*(3-2*t)
def field(n,h=None):
    f=rng.normal(size=(h or n,n)).astype('f')
    return np.asarray(Image.fromarray(f).resize((N,N),Image.Resampling.BICUBIC))
def blur(f,d):
    im=Image.fromarray(np.uint8(sat(f)*255))
    return np.array(im.filter(ImageFilter.GaussianBlur(radius=px*d)),dtype='f')/255
def casting():
    # Project actual high-resolution silhouette and height to accumulate light
    # loss below the arms and in the creases of the casting.
    verts=form['xyz'].copy()
    verts[:,0]=(verts[:,0]+60)*px
    verts[:,1]=(verts[:,1]+6)*py
    tris=verts[form['faces']]
    z=np.zeros((N,N),'f')
    for batch in np.array_split(tris,16):
        lo=np.floor(batch[:,:,:2].min(1)).astype(int)
        size=np.ceil(batch[:,:,:2].max(1)).astype(int)-lo+1
        counts=size.prod(1);total=counts.cumsum()
        ids=np.repeat(np.arange(len(batch)),counts)
        pos=np.arange(total[-1])-(total-counts)[ids]
        x=lo[ids,0]+pos%size[ids,0];y=lo[ids,1]+pos//size[ids,0]
        a,b,c=batch.transpose(1,0,2);b=b-a;c=c-a
        u=x-a[ids,0];v=y-a[ids,1]
        det=(b[:,0]*c[:,1]-b[:,1]*c[:,0])[ids]
        with np.errstate(divide='ignore',invalid='ignore'):
            m=(u*c[ids,1]-v*c[ids,0])/det
            n=(v*b[ids,0]-u*b[ids,1])/det
            valid=(m>=0)&(n>=0)&(n+m<=1)
            depth=a[ids,2]+m*b[ids,2]+n*c[ids,2]
        np.maximum.at(z,(y[valid],x[valid]),depth[valid])
    return z
def ornaments():
    # Quarter-turns of a hand-drawn palmette. The inner leaf is chased with
    # a finer tool, the two outside stems end in returning volutes.
    im=Image.new('L',(N,N));pen=ImageDraw.Draw(im)
    scrolls=[]
    for k in range(4):
        def xy(a,b):
            x,y=[(a,b),(55-b,49+a),(-a,175-b),(-55+b,49-a)][k]
            return ((60+x)*px,(6+y)*py)
        def line(points,w=1,ink=255):
            pen.line([xy(x,y) for x,y in points],fill=ink,width=round(px*w),joint='curve')
        def bead(x,y,r):
            u,v=xy(x,y)
            pen.ellipse((u-r*px,v-r*py,u+r*px,v+r*py),fill=255)
        def stem(s,p,weights):
            track=[]
            for i in range(len(weights)-1):
                a,b,c,d=np.array(p[3*i:3*i+4],float)
                for t in np.linspace(0,1,55):
                    f=1-t;u,v=a*f**3+3*b*f*f*t+3*c*f*t*t+d*t**3
                    r=(f*weights[i]+t*weights[i+1])*.5
                    bead(s*u,v,r)
                    X,Y=xy(s*u,v)
                    if not track or hypot(track[-1][0]-X/px+60,track[-1][1]-Y/py+6)>.53:
                        track.append((X/px-60,Y/py-6,r))
            scrolls.append(np.array(track))
        for s in [-1,1]:
            stem(s,[(0,24),(.2,19.7),(1,17.1),(5.5,16),(10.9,14.7),(9,9.44),(6.37,9.61),
                 (3.92,9.74),(3.29,12.76),(5.73,13.16),(7,13.33),(7.63,12.1),(6.35,11.67)],[.24,1.12,1,.65,.36])
            stem(s,[(0,15.2),(1.6,13),(2.93,11.19),(2.77,8.52),(2.69,6.38),(.33,6.23),(0,4.84)],[.53,.96,.29])
            stem(s,[(0,24.63),(2.99,23.5),(1.25,19.27),(5.21,17.52),(3.99,20.72),(5.24,22.94),(0,25.86)],[.19,.67,.67])
            line([(s*.55,27.17),(s*4.74,24.6),(s*4.87,33.62)],.39)
            line([(s*.15,17.42),(s*2.37,14.81)],.42)
            bead(s*9.38,11.7,.44)
            bead(s*4.18,26.99,.53)
        line([(0,8.03),(0,11.48)],.62)
        bead(0,15.69,.99);bead(0,27.1,.83)
        end=41 if k==0 else 44 if k==2 else 32
        line([(0,29.03),(0,end)],.54)
        for s in (-1,1):
            line([(s*.2,29.3),(s*2.69,31.9),(s*.14,35.6)],.47)
    np.savez(out/'stems.npz',*scrolls)
    return np.asarray(im,dtype='f')/255
def outline():
    im=Image.new('L',(N,N));d=ImageDraw.Draw(im)
    for i,edge in enumerate(form['edges']):
        d.polygon([((x+60)*px,(y+6)*py) for x,y in edge],fill=(i+1)*28)
    return np.asarray(im,dtype='f')/28

def cracks(x,y):
    # Warped cellular fractures. Stagger the spacing along the wood grain.
    u=x/3.2+.22*field(31)+.046*field(172)
    v=y/6+.19*field(41)+.04*field(190)
    a=np.floor(u).astype('i');b=np.floor(v).astype('i')
    d1=d2=np.full_like(u,1000)
    pts=rng.random((160,160,2),dtype='f')
    for j in range(-1,2):
        for i in range(-1,2):
            p=pts[b+j,a+i]
            dist=(u-a-i-p[:,:,0])**2+(v-b-j-p[:,:,1])**2
            d1,d2=np.minimum(d1,dist),np.minimum(d2,np.maximum(d1,dist))
    gap=np.sqrt(d2)-np.sqrt(d1)
    return (1-smooth(.002,.101,gap)).astype('f')

def bake():
    y,x=np.indices((N,N),dtype='f')
    x=x/px-60;y=y/py-6
    interior=(x>60)&(y>34)&(y<132)
    edge=outline()
    inlay=ornaments()
    line=blur(inlay,.14);soft=blur(inlay,.47)
    gold=sat(blur(((edge==3)|(edge==4)).astype('f'),.084)+line)
    lip=blur((edge==7)*1.,.12)
    groove=blur(((edge==5)|(edge==6))*1.,.16)
    z=casting()
    height=np.roll(z,N//2,axis=1)
    shadow=blur(z>.01,1.46);tight=blur(z>.03,.38)
    cavity=sat((blur(height/11,.65)*11-height)*.95)+.47*sat((blur(height/11,1.8)*11-height)*.56)
    cavity*=interior
    flake=field(570);smear=field(47);macro=field(14);dust=field(169);pores=field(N)
    across=(abs(y-49)<11)&(abs(x)>10)
    u=np.where(across,y,x)+.36*field(23,6)+.14*field(70,13)
    grain=(np.sin(u*4.8+.84*field(81,11))*.39+.73*field(450,28)+.41*field(930,122))
    veins=smooth(.6,1.82,grain)
    noise=pores*3.1+flake*3.6+dust*2.87+smear*3.31+macro*2.27
    contact=gold*(.72+.24*smear+.19*flake)
    wet=sat(line+blur(inlay,.32))
    brass=sat(contact+.13*lip)
    wood=np.array([77,49,32],dtype='f')+(noise+grain*7.5-16*veins+11*lip-19*groove)[:,:,None]
    wood+=((.25+gold)*sat(.58*pores+.48*flake+.44*dust-1.42)*87)[:,:,None]
    wood+=((wet*.16+contact*.51+lip*.22)*(1-.55*groove))[:,:,None]*[119,106,77]
    wood-=(sat(soft-.65*line)*68)[:,:,None]
    # The upper relief and raised ridges catch polish. Dark oxide gathers in
    # the hair, fingers and drapery instead of speckling the whole surface.
    steel=np.array([172,154,136],dtype='f')+(noise*1.1-58*cavity+18*sat(height*.119))[:,:,None]
    steel-=sat((dust*.5+flake*.8+pores*.28)-1.51)[:,:,None]*[56,57,51]
    color=np.where(interior[:,:,None],steel,wood)
    ao=sat(np.where(interior,1-.48*cavity,1-.58*shadow-.29*tight-.17*groove-.53*sat(soft-line)))
    rough=np.where(interior,.355+.092*cavity,.632-.205*brass)+noise*.004
    metal=np.where(interior,.83-.16*cavity,.04+.72*brass)
    relief=np.where(interior,flake*.003+pores*.002,
        line*.223+soft*.17-blur(inlay,.6)*.108+lip*.072+grain*.015-veins*.014+pores*.004+flake*.005)
    fissure=cracks(x,y)
    ash=sat(.28+.14*macro+.13*dust+.09*pores+.18*smear)
    soot=np.array([19,17,17],dtype='f')+(ash*28+noise*.78-16*fissure)[:,:,None]
    # First strike consumes the four trefoils and scorches exposed edges.
    # Map the reverse chart back into millimetres before testing the tips.
    rear=(x>60)&(y>132)
    side=(x>60)&(y<=34)
    cx=np.where(rear,(x-76)/.235,x)
    cy=np.where(rear,(y-135)/.235,y)
    tips=np.minimum(36.8-abs(cx),np.minimum(cy-19.7,146.5-cy))
    border=tips+macro*2.5+smear*1.84+dust*1.18+flake*.89+pores*.59
    rim=(1-smooth(1.7,5.9,edge+smear+flake*.64))*(x<=60)
    char=np.maximum(1-smooth(-3.2,3.8,border),rim)
    char=np.where(interior,0,np.where(side,sat(.87+smear*.16),char))
    maps=[[],[],[]]
    for state in range(3):
        t=np.zeros_like(x) if state==0 else char if state==1 else np.ones_like(x)
        scorch=t*(1-t)*4
        pigment=color*(1-t[:,:,None])+soot*t[:,:,None]
        pigment*=1-.39*scorch[:,:,None]
        pigment+=scorch[:,:,None]*[39,16,4]
        pigment+=((13+22*ash)*interior*t)[:,:,None]
        shine=metal*(1-t)+t*np.where(interior,.61,.024)
        arm=np.stack([ao*(1-.44*fissure*t),sat(rough*(1-t)+(np.where(interior,.55,.81)-.14*ash)*t),sat(shine)],2)
        relief2=relief*(1-.61*t)+t*(.09*ash+.029*flake+.011*pores-.26*fissure)*np.where(interior,.37,1.)
        gy,gx=np.gradient(relief2*px)
        inv=1/np.sqrt(1+gx*gx+gy*gy)
        normal=np.stack([-gx*inv,gy*inv,inv],2)*127.5+128
        for seq,data in zip(maps,[pigment,arm*255,normal]):
            seq.append(np.clip(data,0,255).astype('uint8'))
        print('Baked',state,flush=True)
    # Keep a generous mip border but don't stream pores and cracks in the
    # unused portions of the three charts to every new player.
    used=blur((edge>0)|(z>0),1.85)>.005
    ink=used|((x>59)&((y<36)|(y>131)|(np.roll(used,N//2,axis=1))))
    for name,layers,q,w,fill in zip(['albedo','orm','normal'],maps,[91,83,90],[1280,672,896],
                                     [(60,39,26),(255,158,0),(128,128,255)]):
        for layer in layers:layer[~ink]=fill
        im=Image.fromarray(np.concatenate(layers,axis=1))
        im.save(out/(name+'.png'),compress_level=2)
        im.resize((3*w,w),Image.Resampling.LANCZOS).save(out/(name+'.jpg'),quality=q,subsampling=0,optimize=True)
if __name__=='__main__':bake()

"""Bake UV-specific wear, paint, laser markings and machined surfaces."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

out=Path(__file__).parent/'build'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(9682)
atlas=[Image.new('RGB',(2048,2048)) for _ in range(3)]
def noise(a,b=None):
    f=rng.standard_normal((b or a,a)).astype('f')
    return np.asarray(Image.fromarray(f).resize((w,h),Image.Resampling.BICUBIC))
def sat(x):return np.clip(x,0,1)
def rgb(x):return x[:,:,None]
def bell(x):return np.exp(-x*x)
# Front panel, top, vents, access cover, rim, optic, sockets and foot materials.
for i,(color,rough,metal) in enumerate([
 ((43,42,42),156,28),((53,52,54),148,35),((43,42,43),161,32),
 ((42,42,43),167,32),((54,53,55),135,50),((20,25,24),43,100),
 ((14,13,14),220,0),((65,63,61),103,180),((47,46,46),124,145),
 ((31,29,29),202,0),((38,37,35),154,70),((41,42,42),179,14),
 ((71,69,67),104,148),((33,33,33),155,40)]):
    if i<4:
        w,h=1024,512
        at=(i%2*w,i//2*h)
    elif i<10:
        w,h=512,512
        at=((i-4)%4*w,1024+(i-4)//4*h)
    else:
        w,h=256,512
        at=(1024+(i-10)*w,1536)
    y,x=np.mgrid[:h,:w].astype('f')
    X=(x-w/2)/(w/2-13);Y=(y-h/2)/(h/2-13)
    grain=noise(w,h); mid=noise(99,73); cloud=noise(15,9)
    roughness=rough+grain*8+cloud*7+mid*4
    metallic=np.full_like(x,metal)
    a=np.full((h,w,3),color,dtype='f')
    depth=grain*5+mid*5+noise(w//3,h//3)*9
    ao=np.full_like(x,250)
    a+=rgb(grain*5.7+mid*3.1+cloud*2.7+depth*.14)
    if i in (0,1,2,3,4,7,8,10,12,13):
        scratches=Image.new('L',(w,h))
        d=ImageDraw.Draw(scratches)
        for j in range(340 if i<5 else 110):
            u,v=rng.uniform(0,w),rng.uniform(0,h)
            dx,dy=rng.standard_normal(2)*rng.exponential(10)
            d.line([(u,v),(u+dx*.6+1,v+dy*.57),(u+dx,v+dy)],int(rng.integers(10,92)))
        scratch=np.asarray(scratches)/255
        edge=np.minimum((1-abs(X))*w/2,(1-abs(Y))*h/2) if i<4 else (1-abs(Y))*h/2
        wear=sat(1-edge/17)**2*sat(.47+cloud*.31+mid*.28+grain*.39)
        wear+=sat(noise(216,128)*.57+grain*.3-1.6)*.52
        damage=sat(wear+scratch)
        a+=rgb(damage)*[101,88,72]
        roughness-=damage*38
        metallic+=damage*92
        depth-=damage*31
    if i==0:
        # Distressed amber laser hazard pictogram. No type or brand printed on the housing.
        mask=Image.new('L',(w,h))
        d=ImageDraw.Draw(mask)
        cx,cy=236,267
        tri=[(cx,cy-101),(cx-106,cy+81),(cx+106,cy+81),(cx,cy-101)]
        d.line(tri,245,width=12,joint='curve')
        for j in range(15):
            t=j*np.pi/7.5
            r=43 if j%2==0 else 31
            d.line((cx-10,cy+22,cx-10+r*np.cos(t),cy+22+r*np.sin(t)),246,width=6)
        d.line((cx-15,cy+22,cx+58,cy+22),255,width=8)
        m=np.asarray(mask)/255*sat(.96+.09*cloud+.13*grain+.19*mid-scratch-wear-sat(grain-1.1))
        a+=rgb(m)*[154,109,14]
        depth+=m*7
        r=np.hypot((X*44-24),Y*19.4)
        ao-=91*bell((r-12.5)/2.3)
    if i==1:
        # Rolled sides of the top and the recess around the captive screws.
        for u in (-.81,.81):
            for v in (-.78,.78):
                ao-=92*bell(np.hypot((X-u)*40,(Y-v)*35)/3.2)
        depth+=noise(216,47)*2.5
    if i==5:
        r=np.hypot(X,Y)
        a[:]=[14,21,21]
        a+=rgb(bell((r-.7)/.046))*[19,38,28]+rgb(bell((r-.4)/.26))*[7,12,14]
        depth*=.03
    if i==6:
        a*=.48;ao*=.17
    if i in (7,8,12):
        brush=noise(6,270)
        a+=rgb(brush*6);depth+=brush*5
    if i==9:
        tread=np.sin(y*.205)
        a+=rgb(tread*4);depth+=tread*31
    if i==10:
        knurl=np.cos(2*np.pi*32*X)
        a+=rgb(knurl*11);depth+=55*knurl
    if i==12:
        for xx,yy in ((X,Y),(Y,X)):
            slot=sat((.14-abs(xx))/.05)*sat((.68-abs(yy))/.08)
            a*=1-rgb(.76*slot);depth-=slot*69
    dy,dx=np.gradient(depth)
    normal=np.stack([128-dx,128-dy,255-(dx**2+dy**2)/250],axis=-1)
    orm=np.stack([ao,roughness,metallic],axis=-1)
    for tex,value in zip(atlas,[a,orm,normal]):
        tex.paste(Image.fromarray(value.clip(0,255).astype('uint8')),at)
for i,name in enumerate(('albedo','orm','normal')):
    a=atlas[i] if not i else atlas[i].resize((1024,1024),Image.Resampling.LANCZOS)
    a.save(out/(name+'.jpg'),quality=92 if not i else 86,subsampling=0)

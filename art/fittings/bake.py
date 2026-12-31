"""Station hardware. Rebuild the enamel transfers and physical surface maps.
Requires NumPy, Pillow, Node, and the Windows Bahnschrift font (or set SIGN_FONT).
"""
from pathlib import Path
import os,json,subprocess
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter

root=Path(__file__).resolve().parents[2]
assets=root/'web/assets'
rooms=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {rooms} from './web/station.mjs';console.log(JSON.stringify(rooms))"],cwd=root))
fontfile=os.environ.get('SIGN_FONT','C:/Windows/Fonts/bahnschrift.ttf')
rng=np.random.default_rng(4138)
def sat(a):
    return np.clip(a,0,1)
def raster(c):
    return Image.fromarray(np.clip(c,0,255).astype('uint8'))
def noise(w,h,sx,sy=None):
    nx,ny=max(2,int(w/sx)),max(2,int(h/(sy or sx)))
    lattice=rng.standard_normal((ny,nx),dtype='f')
    pad=Image.fromarray(np.pad(lattice,2,mode='wrap'))
    return np.asarray(pad.resize((w,h),Image.Resampling.BICUBIC,box=(2,2,nx+2,ny+2)))
def label(im,box,s,ink,tracking=0,heavy=True):
    # Condensed foundry lettering. Draw at constant cap height; fit only the width.
    x,y,w,h=box
    f=ImageFont.truetype(fontfile,186)
    if hasattr(f,'get_variation_axes'):
        try:
            axes=f.get_variation_axes()
            f.set_variation_by_axes([a['maximum'] if heavy and a['name']==b'Weight' else a['default'] for a in axes])
        except OSError:
            pass
    mask=Image.new('L',(len(s)*300,300))
    g=ImageDraw.Draw(mask)
    at=10
    for ch in s:
        g.text((at,205),ch,font=f,anchor='ls',fill=255,stroke_width=1 if heavy else 0)
        at+=g.textlength(ch,font=f)+tracking
    mask=mask.crop(mask.getbbox())
    tw=min(int(w),round(h*mask.width/mask.height))
    mask=mask.resize((tw,int(h)),Image.Resampling.LANCZOS)
    im.paste(ink,(round(x+(w-tw)/2),int(y)),mask)
def distress(im):
    w,h=im.size
    y,x=np.mgrid[0:h,0:w].astype('f')
    edge=np.minimum(np.minimum(x,w-x),np.minimum(y,h-y))
    bloom=noise(w,h,16)
    grit=noise(w,h,1)
    wear=sat(.71*noise(w,h,3)+.33*bloom+.41*grit-2.27+2.55*np.exp(-edge/5))
    col=np.array(im,dtype='f')*(.95+.045*bloom+.034*grit)[:,:,None]
    col*=1-.41*np.exp(-edge[:,:,None]/5)
    col+=((.5+.32*grit)*wear)[:,:,None]*(np.array([162,128,92])-col)
    return raster(col)
ivory=(229,215,173)
teal=(24,55,54)
navy=(34,55,67)
ochre=(175,117,43)
iron=(38,42,39)
atlas=Image.new('RGB',(2048,2048))
rects={}
at=top=line=0
def pack(key,img):
    global at,top,line
    w,h=img.size
    if at+w+16>atlas.width:
        at,top,line=0,top+line,0
    assert top+h+16<=atlas.height,key
    rects[key]=[at+8,top+8,w,h]
    atlas.paste(Image.fromarray(np.pad(np.array(img),((8,8),(8,8),(0,0)),mode='edge')),(at,top))
    at+=w+16
    line=max(line,h+16)
def plate(key,word,bg=teal,ink=ivory,num=None,w=880,h=148):
    im=Image.new('RGB',(w,h),bg)
    g=ImageDraw.Draw(im)
    g.rounded_rectangle((8,8,w-9,h-9),radius=12,outline=ink,width=3)
    x=50
    if num is not None:
        x=185
        g.line((157,10,157,h-11),fill=ink,width=3)
        g.rounded_rectangle((18,18,148,h-19),radius=5,fill=ink)
        label(im,(43,h*.255,92,h*.49),num,bg,9)
    if key=='junction':
        label(im,(94,h*.27,w-188,h*.46),word,ink,6)
        for t in [-1,1]:
            v=w//2+t*(w//2-43)
            g.line((v-38*t,h//2,v,h//2),ink,7)
            g.line([(v-19*t,h//2-19),(v,h//2),(v-19*t,h//2+19)],ink,7)
    else:
        hh=int(h*(.5 if len(word)<12 else .47))
        label(im,(x,(h-hh)//2,w-x-50,hh),word,ink,12)
    pack(key,distress(im))
for i,(_,_,name) in enumerate(rooms[:8]):
    plate('room'+str(i),name.upper(),navy if i in (1,4,5,6) else teal,num=f'{i+1:02}')
plate('post','ПОСТ   04',(25,51,43),(248,208,129),h=171)
plate('band','УКВ   /   77.5',iron,h=171)
plate('junction','НАСОСНАЯ   /   ТУРБИНЫ',w=992,h=130)
plate('exit','К  ВЫХОДУ',(30,75,60),w=992,h=130)
for i in [1,2]:
    plate('gen'+str(i),'ГЕНЕРАТОР  '+'I'*i,iron,w=656,h=104)
for name,key in [('В  ГАЛЕРЕЮ','gallery'),('НАСОСНАЯ','pump'),('СТОЛОВАЯ','canteen'),('АНАЛИЗ  ВОДЫ','water')]:
    plate(key,name,w=656,h=104)
for i in [1,2]:
    plate('turbine'+str(i),'ГТ  /  0'+str(i),iron,w=476,h=110)
plate('supply','СЕТЬ',(122,48,29),w=476,h=110)
plate('breaker','ВВОД  01',iron,w=476,h=110)
for j in range(6):
    plate('id'+str(j),str(31+j),iron,ivory,w=198,h=94)
for key,title in [('on','ВКЛ'),('off','ОТКЛ')]:
    plate(key,title,iron,w=282,h=94)
im=Image.new('RGB',(302,266),(209,155,42))
g=ImageDraw.Draw(im)
g.line([(151,14),(289,253),(13,253),(151,14),(180,65)],fill=(36,28,21),width=10,joint='curve')
g.polygon([(143,68),(180,68),(143,136),(193,117),(148,203),(168,193),(133,233),
           (132,182),(141,199),(153,156),(106,173)],fill=(29,27,19))
pack('shock',distress(im))
im=Image.new('RGB',(614,266),(141,122,85))
g=ImageDraw.Draw(im)
g.rectangle((14,14,599,251),outline=iron,width=5)
g.line((15,99,597,99),iron,4)
label(im,(34,38,546,42),'ВР-32   УХЛ3',iron,16)
label(im,(34,125,546,37),'380 В    100 А    50 Гц',iron,8,False)
label(im,(34,187,546,36),'№ 041782     1986',iron,14,False)
pack('stamp',distress(im))
state=rng.bit_generator.state
# A station drawing and paper records pinned to the three bulletin boards.
# Pull apertures from the walkable map instead of inventing a second layout.
zones,walls=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {zones,wall} from './web/station.mjs';console.log(JSON.stringify([zones,wall]))"],cwd=root))
paper=(190,172,137)
pencil=(47,54,49)
seal=(133,56,39)
im=Image.new('RGB',(640,548),paper)
g=ImageDraw.Draw(im)
g.rectangle((19,19,621,529),outline=pencil,width=3)
g.line((20,77,620,77),pencil,2)
label(im,(36,34,398,28),'ПОСТ 04    /    ПЛАН',pencil,18)
label(im,(470,39,120,18),'М 1 : 50',pencil,4,False)
def to(x,z):
    return round(310+x*17.8),round(409+z*17.8)
for i,(a,b,c,d) in enumerate(zones):
    g.rectangle([to(a,b),to(c,d)],fill=(152,155,130) if i>=8 else (214,196,160))
    if i<8:
        x,z=to((a+c)/2,(b+d)/2)
        label(im,(x-23,z-10,46,21),f'{i+1:02}',pencil,4)
for x,z,w,d in walls:
    g.line([to(x-w/2,z-d/2),to(x+w/2,z+d/2)],pencil,5)
g.polygon([(310,491),(298,505),(306,505),(306,519),(314,519),(314,505),(322,505)],fill=seal)
g.ellipse((288,255,332,299),outline=seal,width=4)
g.ellipse((304,271,316,283),fill=seal)
pack('plan',distress(im))
im=Image.new('RGB',(420,548),(195,187,154))
g=ImageDraw.Draw(im)
label(im,(42,44,336,29),'ГРАФИК  СМЕН',pencil,12)
for x in [30,107,202,296,390]:
    g.line((x,112,x,464),pencil,2)
for k in range(12):
    y=112+32*k
    g.line((30,y,390,y),pencil,2 if k in [0,1,11] else 1)
    if 0<k<11:
        label(im,(45,y+8,45,17),f'{k:02}',pencil,6,False)
        for t in range(3):
            x=115+t*94
            if (t+k)%3==0:
                g.line((x+27,y+17,x+52,y+17),seal,2)
            else:
                g.line((x+30,y+14,x+35,y+21,x+46,y+8),pencil,3)
for j,s in enumerate(['№','I','II','III']):
    label(im,(43+j*92,120,58,18),s,pencil,6)
g.ellipse((270,411,363,504),outline=seal,width=4)
label(im,(290,442,52,29),'04',seal)
pack('roster',distress(im))
# Use the space below the two breaker decals.
at,top,line=0,1748,0
for k in range(2):
    im=Image.new('RGB',(450,270),[(177,166,135),(74,90,89)][k])
    g=ImageDraw.Draw(im)
    tint=[pencil,(205,199,173)][k]
    g.rectangle((17,17,432,252),outline=tint,width=2)
    if k==0:
        label(im,(42,34,365,22),'УРОВЕНЬ  ВОДЫ',pencil,9)
        for x in range(40,417,20):
            g.line((x,71,x,228),(113,105,86))
        for y in range(72,235,17):
            g.line((40,y,416,y),(113,105,86))
        v=rng.normal(0,7,95).cumsum()
        g.line([(40+i*4,195-min(105,max(-33,float(n)+i*.9))) for i,n in enumerate(v)],seal,4)
    else:
        label(im,(42,34,365,22),'ГТ  /  02',tint)
        for r in [74,66,50,21,9]:
            g.ellipse((126-r,150-r,126+r,150+r),outline=tint,width=2)
        for a in range(16):
            p=a*np.pi/8
            g.line([(126+r*np.cos(p+.005*r),150+r*np.sin(p+.005*r)) for r in range(21,51)],tint,3)
        for x,r in [(245,21),(262,47),(275,72),(296,58),(357,58),(374,71),(387,49),(398,20)]:
            g.line((x,150-r,x,150+r),tint,2)
            for s in [-1,1]:
                g.line((x-5,150+s*r,x+5,150+s*r),tint,2)
        g.line((219,150,414,150),tint,2)
    pack(['river','drawing'][k],distress(im))
atlas.save(assets/'plates.webp',quality=95,method=6)
(root/'web/plates.mjs').write_text('// Generated by art/fittings/bake.py; rectangles in the 2048 px atlas.\nexport const plates='+json.dumps(rects,indent=None)+';\n')

rng.bit_generator.state=state
# Metre-scale detail. The cut of the wood turns with each rail and stile.
# R = cut grain, G = surface relief, B = oxidation / abrasion threshold.
w=h=1536
y,x=np.mgrid[0:h,0:w].astype('f')
grain=x*2*np.pi*71/w + 2.4*noise(w,h,107,472)+.9*noise(w,h,43,123)+.28*noise(w,h,11,45)
knots=np.zeros_like(grain)
for _ in range(10):
    cx,cy=rng.uniform(100,w-100,2)
    dx,dy=(x-cx)*rng.uniform(1,1.8),(y-cy)*.55
    r=np.sqrt(dx*dx+dy*dy)
    grain-=.24*dx*np.exp(-(r/43)**2)
    knots+=np.exp(-(r/20)**2)*(74+36*np.sin(.95*r))
fine=noise(w,h,1)
pore=noise(w,h,2,23)
timber=127+12*np.cos(grain)+9*np.sin(2*grain)+10*noise(w,h,7,93)+16*noise(w,h,57,413)+14*pore+8*fine-knots
timber-=38*sat(-1.5-pore-.6*fine)
cuts=Image.new('L',(w,h))
g=ImageDraw.Draw(cuts)
for _ in range(1350):
    u,v=rng.uniform(0,w,2)
    a=rng.uniform(0,6.28)
    r=rng.uniform(3,40)*(1 if rng.random()>.05 else 4)
    for k in range(rng.choice([1,1,1,1,3])):
        off=k*rng.uniform(2,6)
        g.line((u+off,v,u+off+np.cos(a)*r,v+np.sin(a)*r),int(rng.uniform(36,207)))
scratches=np.asarray(cuts,dtype='f')
pits=noise(w,h,4)+fine*.63
relief=126+14*fine+8*pits+7*noise(w,h,28)-.43*scratches-49*sat(-pits-1.6)
abrasion=91+18*noise(w,h,73)+16*noise(w,h,17)+18*pits+fine*10+.6*scratches
raster(np.stack([timber,relief,abrasion],axis=-1)).save(assets/'foundry.webp',quality=89,method=5)

# Pane height / condensation and the distant treeline, sampled separately
# so the landscape can move with the eye while the droplets stay on the pane.
w=h=1024
y,x=np.mgrid[0:h,0:w].astype('f')
pines=Image.new('L',(w,h),0)
g=ImageDraw.Draw(pines)
for layer,c in enumerate([70,152,247]):
    for u in rng.uniform(0,w,44-9*layer):
        base=810+layer*90
        v=int(rng.uniform(280,650)+layer*38)
        height=base-v
        slope=rng.uniform(.09,.18)
        for shift in (-w,0,w):
            k=u+shift
            if k<-150 or k>w+150:
                continue
            g.line((k,v,k,h),c,4+layer*3)
            for i in range(1,51):
                dy=height*i/50
                ext=dy*slope*rng.uniform(.51,1.19)
                for side in (-1,1):
                    end=k+side*ext
                    g.polygon([(k,v+dy-14),(end,v+dy+8),(k,v+dy+4)],c)
                    for q in range(4):
                        px=rng.uniform(min(k,end),max(k,end))
                        g.line((px,v+dy,px-2*side,v+dy+rng.uniform(6,20)),c,2)
trees=np.asarray(pines.filter(ImageFilter.GaussianBlur(2)),dtype='f')
glass=Image.new('L',(w,h))
g=ImageDraw.Draw(glass)
for _ in range(7700):
    u,v=rng.uniform(0,w,2)
    r=.44+rng.exponential(.74)
    if rng.random()<.028:
        for j in range(int(rng.uniform(15,370))):
            u+=rng.normal(0,.35)
            v+=1
            g.point((int(u)%w,int(v)%h),77)
    u,v=u%w,v%h
    g.ellipse((u-r,v-1.6*r,u+r,v+r),int(rng.uniform(58,220)))
height=np.asarray(glass.filter(ImageFilter.GaussianBlur(.7)),dtype='f')
frost=77+noise(w,h,41,108)*23+noise(w,h,5,85)*15+noise(w,h,2,48)*13+noise(w,h,1)*18
raster(np.stack([height,frost,trees],axis=-1)).save(assets/'mist.webp',quality=93,method=5)

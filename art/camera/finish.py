"""Create the V-124 finish, optical coating, printed parts and LCD stencil."""
from pathlib import Path
import math
import numpy as np
from PIL import Image,ImageDraw,ImageFont
out=Path(__file__).parent/'build'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(124)
N=512
y,x=np.mgrid[:N,:N].astype('f')
X=(x-256)/237;Y=(y-256)/237
r=np.hypot(X,Y)
def field(n):
    v=rng.normal(size=(n,n)).astype('f')
    return np.asarray(Image.fromarray(v).resize((N,N),Image.Resampling.BICUBIC))
def sat(x):return np.clip(x,0,1)
def color(v):return tuple([v]*3)
ivory=(199,193,177)
def text(pt,s,size,c=ivory,font='ARIALN',anchor='mm'):
    d.text(pt,s,fill=c,font=ImageFont.truetype('C:/Windows/Fonts/'+font+'.ttf',size),anchor=anchor)
def arcprint(s,a,z):
    font=ImageFont.truetype('C:/Windows/Fonts/ARIALNB.TTF',14)
    for i,letter in enumerate(s):
        t=a+(z-a)*i/max(1,len(s)-1)
        p=Image.new('L',(24,24))
        ImageDraw.Draw(p).text((12,12),letter,font=font,anchor='mm',fill=255)
        p=p.rotate(-t,resample=Image.Resampling.BICUBIC)
        u=math.radians(t)
        tile.paste((186,178,169),(round(244+208*math.sin(u)),round(244-208*math.cos(u))),p)
# Each UV island has its own reflectance. Do not scatter damage across optics.
surfaces=[((46,45,46),110,112),((14,16,24),34,139),((43,42,42),157,8),((51,50,51),132,42),
 ((50,49,49),154,11),((38,37,37),140,10),((51,50,51),140,16),((45,44,44),166,4),
 ((84,81,78),106,166),((54,53,54),142,21),((24,23,23),185,3),((40,38,36),173,1),
 ((54,49,45),222,0),((156,149,140),92,223),((168,37,27),128,25),((0,0,0),46,4)]
maps=[Image.new('RGB',(N*4,N*4)) for i in range(3)]
for i,(base,rough,metal) in enumerate(surfaces):
    tile=Image.new('RGB',(N,N),base);d=ImageDraw.Draw(tile)
    if i==0:
        arcprint('HD VIDEO LENS    12x OPTICAL',-47,47)
        for rr,c in [(230,115),(226,29),(192,20),(189,105),(184,63),(179,21)]:
            d.ellipse((256-rr,256-rr,256+rr,256+rr),outline=color(c),width=2)
        text((256,464),'1:1.8   f = 3.2 – 38.4 mm',13)
    if i==2:
        # Battery information and molded release at the back.
        d.rounded_rectangle((54,49,458,459),32,fill=(38,37,37),outline=(63,61,60),width=4)
        d.rounded_rectangle((59,53,453,453),28,outline=(18,17,17),width=5)
        text((252,147),'Li-ion',52,(138,132,123),'arialbd')
        text((252,196),'7.2 V    980 mAh',24,(155,148,136))
        d.line((119,238,393,238),fill=color(88),width=2)
        text((255,273),'RECHARGEABLE',21,(147,144,135))
        text((255,300),'BATTERY PACK',21,(147,144,135))
        for j in range(3):d.rounded_rectangle((182,358+j*13,329,364+j*13),3,fill=color(20))
        d.polygon([(225,404),(287,404),(256,427)],fill=color(84))
    if i==3:
        d.rounded_rectangle((63,65,451,443),40,fill=(21,19,17),outline=color(93),width=7)
        for j in range(16):
            d.line((95+j*21,91,95+j*21,413),fill=(43,42,39),width=4)
        d.rounded_rectangle((102,139,407,356),32,fill=(47,43,35))
        for j in range(19):d.line((119+j*15,154,119+j*15,340),fill=(65,60,55),width=4)
    if i==4:
        d.rounded_rectangle((49,57,465,457),37,outline=color(29),width=4)
        d.rounded_rectangle((53,63,461,461),34,outline=color(77),width=2)
        text((364,333),'HD',71,(159,152,138),'arialbi')
        text((365,393),'1080p',29,(147,141,131),'arial')
    if i==5:
        d.rounded_rectangle((45,49,467,461),21,fill=color(15),outline=color(80),width=4)
        d.rounded_rectangle((51,55,461,455),16,outline=color(5),width=4)
    if i==6:
        text((156,88),'W',45);text((356,88),'T',45)
        for j in range(5):d.line((221+j*17,85,221+j*17,96),fill=ivory,width=3)
    if i==7:
        d.rounded_rectangle((42,50,470,462),26,fill=color(38),outline=color(19),width=7)
        for k in range(12):
            for j in range(4):d.ellipse((119+k*24,101+j*24,130+k*24,112+j*24),fill=color(11))
        text((257,274),'AV   /   HDMI',29,(159,153,142))
        d.rounded_rectangle((112,318,402,407),12,fill=color(25),outline=color(80),width=3)
    if i==15:
        d.ellipse((35,40,52,66),fill=(255,0,0))
        text((65,55),'REC',43,(255,0,0),'ARIALNB','lm')
        d.rectangle((406,39,465,68),outline=(0,255,0),width=4)
        d.rectangle((466,46,471,60),fill=(0,255,0))
        for j in range(3):d.rectangle((413+j*16,46,424+j*16,61),fill=(0,255,0))
        for a,b in [(39,104),(473,104),(39,416),(473,416)]:
            d.line((a,b,a+(23 if a<200 else -23),b),fill=(0,93,0),width=2)
            d.line((a,b,a,b+(32 if b<200 else -32)),fill=(0,93,0),width=3)
    grain=field(512);mid=field(149);cloud=field(23);dust=field(308)
    scratches=Image.new('L',(N,N));pen=ImageDraw.Draw(scratches)
    for _ in range(115):
        u,v=rng.uniform(0,N,2);a=rng.uniform(0,6.28)
        for j in range(1+int(rng.exponential(4))):
            dx,dy=math.cos(a)*3,math.sin(a)*3
            if rng.random()>.19:pen.line((u,v,u+dx,v+dy),int(rng.uniform(18,119)))
            u+=dx;v+=dy;a+=rng.normal()*.045
    marks=np.asarray(scratches,dtype='f')/255
    edge=np.maximum(abs(X),abs(Y)) if i<8 else abs(Y)
    if i==0:edge=r
    wear=sat((edge-.93)*14)*sat(cloud*.55+mid*.56+dust*.4+.2)
    if i in (0,8,13):wear=np.maximum(wear,sat((abs(Y)-.962)*30)*.53)
    if i in (10,11,12,14):wear*=.12
    a=np.asarray(tile,dtype='f').copy()
    h=grain*6+mid*4+dust*2.7
    if i==1:
        ring=np.exp(-((r-.85)/.055)**2)
        blue=np.exp(-((X-.28)**2+(Y+.38)**2)*7)
        plum=np.exp(-((X+.47)**2+(Y-.3)**2)*11)
        a+=ring[:,:,None]*[12,15,16]+blue[:,:,None]*[21,26,38]+plum[:,:,None]*[35,14,24]
    elif i!=15:
        if i==12:
            braid=np.sin(x*1.35+np.sin(y*.75)*1.8)*np.cos(y*.55)
            seam=np.cos(x*.33)*sat((abs(Y)-.68)*25)*sat((.8-abs(Y))*25)
            h+=braid*42+seam*66;a+=(braid*35+seam*62)[:,:,None]
        elif i==11:
            h+=field(85)*17
            a+=h[:,:,None]*.34
        a+=(grain*5.8+cloud*2.5+mid*3.1+marks*72+wear*88)[:,:,None]
        h-=marks*42+wear*17
    else:h*=0
    dy,dx=np.gradient(h)
    norm=np.stack([128-dx,128-dy,255-(dx*dx+dy*dy)/241],axis=-1)
    orm=np.stack([np.full_like(x,251),rough+cloud*6+mid*5+grain*6-wear*36,metal+wear*91],axis=-1)
    for target,m in zip(maps,[a,orm,norm]):
        target.paste(Image.fromarray(np.uint8(np.clip(m,0,255))),((i%4)*N,(i//4)*N))
for j,name in enumerate(['albedo','orm','normal']):
    tex=maps[j] if j==0 else maps[j].resize((1024,1024),Image.Resampling.LANCZOS)
    tex.save(out/(name+'.jpg'),quality=92 if not j else 87,subsampling=0)

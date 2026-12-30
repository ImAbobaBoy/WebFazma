"""TR-204. Screen printing, worn ABS, brushed steel and dial on a shared atlas."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import math
out=Path(__file__).parent/'build'
out.mkdir(exist_ok=True)
N=2048
rng=np.random.default_rng(204)
base=Image.new('RGB',(N,N),(172,154,133))
orm=Image.new('RGB',(N,N),(251,162,4))
wear=Image.new('L',(N,N))
height=Image.new('L',(N,N),128)
def ink(im):return ImageDraw.Draw(im)
def front(x,y):return round(1024+11.6*x),round(537-11.6*y)
def rear(x,y):return round(640+7.25*x),round(1450-7.25*y)
def rect(x,y,w,h,r,c,im=base,uv=front):
    a,b=uv(x-w/2,y+h/2);d,e=uv(x+w/2,y-h/2)
    ink(im).rounded_rectangle((a,b,d,e),r*(d-a)/w,fill=c)
def line(a,b,c,width=2,im=base,uv=front):
    ink(im).line((uv(*a),uv(*b)),fill=c,width=width)
def text(x,y,s,size,col=(219,208,186),face='ARIALN',stretch=1):
    font=ImageFont.truetype('C:/Windows/Fonts/'+face+'.ttf',round(size*11.6))
    a,b,c,d=font.getbbox(s)
    stamp=Image.new('L',(c-a+4,d-b+4))
    ink(stamp).text((2-a,2-b),s,font=font,fill=255)
    w,h=stamp.size;w=round(w*stretch)
    stamp=stamp.resize((w,h),Image.Resampling.LANCZOS)
    u,v=front(x,y);xy=(u-w//2,v-h//2)
    base.paste(col,xy+(xy[0]+w,xy[1]+h),stamp)
    height.paste(145,xy+(xy[0]+w,xy[1]+h),stamp)
# ABS mould lines; dirt gathers in the transitions around the dial and bezel.
def rim(x,y,w,h,r,uv=front):
    for off,value in [(0,18),(.4,180),(.8,48),(1.2,0)]:
        rect(x,y,w-off*2,h-off*2,max(.05,r-off),value,wear,uv)
for uv in [front,rear]:rim(0,0,162.6,84.8,7.4,uv)
rim(0,0,157,79.8,5.6)
def outline(x,y,w,h,r,colour,t,uv=front):
    a,b=uv(x-w/2,y+h/2);d,e=uv(x+w/2,y-h/2)
    ink(base).rounded_rectangle((a,b,d,e),r*(d-a)/w,outline=colour,width=t)
outline(0,0,159.2,81.2,5.96,(202,183,162),11)
outline(0,0,158.75,80.75,5.7,(69,59,48),5)
outline(0,0,158.25,80.25,5.45,(117,98,82),3)
outline(0,-5,156,62,4,(90,78,65),3,rear)
rect(34.7,-1.7,89.4,75.4,4.6,(24,21,19))
rect(34.7,-1.7,87.6,73.6,3.8,(55,52,52))
rect(34.7,-1.7,87.6,73.6,3.8,(244,143,8),orm)
rim(34.7,-1.7,87.5,73.6,3.8)
for i in range(14):
    y=31.5-i*4.3
    rect(-43.8,y-.26,61.7,2.77,1.35,(201,184,158))
    rect(-43.8,y,61.6,2.55,1.26,(79,64,52))
    rect(-43.8,y,60.9,1.95,.96,(19,17,15))
    rect(-43.8,y,60.9,1.95,.96,68,height)
    rect(-43.8,y,60.9,1.95,.96,(105,208,0),orm)
    for k in range(115):
        x=-73.6+k*.52
        line((x,y-.62),(x+.25,y+.65),(39,34,32),2)
rect(-57.8,-32.6,34.4,9.3,1.6,(29,23,19))
rect(-57.8,-32.6,33,8,1.3,(60,54,49))
rim(-57.8,-32.6,33,8,1.4)
text(-57.8,-32.6,'Tesseron',6.15,(224,216,198),'arial',1.045)
for x,name in [(5.9,'FM/AM'),(27.1,'TONE')]:
    rect(x,-13.6,17.4,10.6,2,(19,16,15))
    text(x,-6.2,name,4.3,(191,181,160),'ARIALN',1.02)
text(34.5,-32.7,'TR-204',5.35,(200,189,173),'arial',.97)
u,v=front(50.4,-32.6)
ink(base).arc((u-19,v-19,u+19,v+19),-62,241,(182,171,152),4)
line((50.4,-30.4),(50.4,-32.6),(201,188,171),4)
rect(62.5,-32.6,17.8,9,1.8,(16,14,13))
# Analog dial under smoked acrylic. The needle and amber lamps are live.
rect(34.9,21.1,86.4,30.1,3.3,(17,14,11))
rect(34.9,21.1,85.3,28.9,2.8,(101,89,72))
rect(34.9,21.1,84.5,28.1,2.6,(23,20,19))
rect(34.9,21.1,82.8,26.8,2.2,(40,37,35))
rect(34.9,21.1,82.8,26.8,2.2,(251,53,0),orm)
line((-2,20.5),(71.5,20.5),(169,143,102),4)
line((-2,19.5),(71.5,19.5),(87,75,60),2)
for i in range(51):
    x=8+i*1.04
    h=2.15 if i%10==0 else 1.15 if i%5==0 else .44
    line((x,20.5-h),(x,20.5+h),(174,151,117) if i%5==0 else (109,94,76),2)
for y,band,labels,units in [(27.3,'FM',['88','92','96','100','104','108'],'МГц'),(14.1,'AM',['530','700','900','1200','1600'],'кГц')]:
    text(.5,y,band,5.25)
    for j,label in enumerate(labels):text(8+52*j/(len(labels)-1),y,label,5.3,stretch=.82)
    text(70,y,units,5.05,stretch=.91)
# Back service hatch, three sets of louvres and lock mark.
rect(0,-5,156,62,4,55,height,rear)
rect(0,-5,155.3,61.3,3.7,128,height,rear)
for j in range(6):
    for x in [-31,0,31]:
        y=17.8-j*4
        rect(x,y-.36,29,2.45,1.22,(214,193,166),base,rear)
        rect(x,y,28.8,2.1,1.04,(27,23,20),base,rear)
        rect(x,y,28.8,2.1,1.04,65,height,rear)
rect(0,-28.6,88,36,3.3,(33,28,23),base,rear)
rect(0,-28.6,86.5,34.6,2.9,(159,143,124),base,rear)
rim(0,-28,86.6,34,2.9,rear)
for i in range(3):
    for im,c in [(base,(62,52,44)),(height,72)]:rect(0,-14.5-i*1.95,15-i*1.1,.94,.46,c,im,rear)
ink(base).polygon([rear(x,y) for x,y in [(-4,-20),(4,-20),(0,-23)]],(70,58,47))
for x in [-66,66]:
    for y in [-34,19]:
        for r,c in [(3.5,(176,161,139)),(3.2,(22,20,19)),(1.9,(80,75,71))]:
            rect(x,y,r*2,r*2,r,c,base,rear)
        line((x-1.6,y),(x+1.6,y),(25,23,22),4,base,rear)
        line((x,y-1.6),(x,y+1.6),(25,23,22),4,base,rear)
for u,v,color,pbr in [(1440,1225,(56,52,50),(250,146,20)),(1820,1225,(152,145,137),(249,91,224)),(1440,1570,(52,47,45),(255,123,24)),(1820,1570,(22,20,19),(165,188,4))]:
    for im,c in [(base,color),(orm,pbr)]:ink(im).rectangle((u-158,v-158,u+158,v+158),c)
for r,c in [(141,(124,107,89)),(137,(49,45,43)),(131,(73,66,61)),(129,(55,50,48))]:
    ink(base).ellipse((1440-r,1570-r,1440+r,1570+r),c)
for y in [1822,2010]:
    ink(wear).line((0,y,N,y),170,4)
for y in [1852,1991]:
    for offset,col,w in [(0,(207,188,158),8),(0,(73,60,48),4),(2,(121,105,87),2)]:
        ink(base).line((0,y+offset,N,y+offset),col,w)
# Restrained mould grain, sparse edge scuffs, staining and scratches.
def noise(n):
    return np.array(Image.fromarray(rng.normal(size=(n,n)).astype('f')).resize((N,N),Image.Resampling.BICUBIC))
def array(im):return np.array(im,dtype='f')
def save(a,name,quality):
    im=Image.fromarray(np.uint8(np.clip(a,0,255)))
    if name!='albedo':im=im.resize((1024,1024),Image.Resampling.LANCZOS)
    im.save(out/(name+'.jpg'),quality=quality,subsampling=0)
dust=Image.new('L',(N,N));scars=Image.new('L',(N,N))
for _ in range(1450):
    x,y=rng.uniform(0,N,2);r=rng.exponential(1.55)
    ink(dust).ellipse((x-r,y-r,x+r*1.2,y+r*.8),int(rng.integers(30,138)))
for _ in range(740):
    x,y=rng.uniform(0,N,2);a=rng.uniform(-3.14,3.14);length=rng.exponential(19)
    for j in range(int(length/3)):
        dx,dy=math.cos(a)*3,math.sin(a)*3
        if rng.random()<.77:ink(scars).line((x,y,x+dx,y+dy),int(rng.uniform(25,114)),1)
        a+=rng.normal()*.049;x+=dx;y+=dy
grain=noise(N)
patch=noise(152)
marks=noise(470)
stain=noise(34)*.6+patch*.47+marks*.17
pits=np.maximum(0,-stain-1.09)*48+array(dust)*.65
scratch=array(scars)*.6
edge=array(wear)/255*np.clip(marks+grain*.36+.44,0,1.4)
a=array(base)
plastic=np.clip(a[:,:,0]/120,.32,1)
a+=(plastic*(grain*6+patch*3+marks*4+stain*4+noise(17)*2-pits*.73)+scratch*1.35)[:,:,None]
a+=(np.array([204,185,158])-a)*edge[:,:,None]*.72
save(a,'albedo',90)
o=array(orm);o[:,:,1]+=grain*5+stain*10+patch*8-scratch*.32-edge*18
o[:,:,0]-=np.minimum(pits*.45,85)
save(o,'orm',84)
dy,dx=np.gradient((array(height)-128)*.86+grain*6+marks*4-pits*.43-scratch*.57)
save(np.stack([128-dx,128-dy,255-np.clip((dx*dx+dy*dy)/241,0,100)],axis=-1),'normal',90)

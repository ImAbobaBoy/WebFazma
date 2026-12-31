"""Unique wall elevations, packed in rows. Bake with Python + Pillow + NumPy and Node."""
from pathlib import Path
import subprocess,json
import numpy as np
from PIL import Image,ImageDraw

ROOT=Path(__file__).resolve().parents[2]
faces,rails,props,windows,switches=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {elevations,rails} from './web/linings.mjs';import {props,windows,switches} from './web/station.mjs';console.log(JSON.stringify([elevations,rails,props,windows,switches]))"],cwd=ROOT))
assets=ROOT/'web/assets'
P=104
W,H,gap=3584,3*P,10
rows=[]
charts=[None]*len(faces)
for j in sorted(range(len(faces)),key=lambda i:faces[i]['start']-faces[i]['end']):
    face=faces[j]
    if not face['spans']:continue
    width=round((face['end']-face['start'])*P)
    row=next((k for k,end in enumerate(rows) if end+width+2*gap<=W),len(rows))
    if row==len(rows):rows.append(0)
    charts[j]=[rows[row]+gap,row*(H+gap*2)+gap,width,H]
    rows[row]+=width+2*gap
dims=(W,len(rows)*(H+2*gap))
print('Atlas:',dims,flush=True)
canvas=Image.new('RGB',dims,(86,78,67))
relief=Image.new('RGB',dims,(128,128,165))
def noise(x,y=None):
    v=rng.standard_normal((max(2,round(H/(y or x))),max(2,round(w/x))),dtype='f')
    return np.asarray(Image.fromarray(v).resize((w,H),Image.Resampling.BICUBIC))
def sat(x):return np.clip(x,0,1)
def line(x,r=.005):return sat((r+.005-abs(x))*P)
def rep(x,p):return abs((x+p*.5)%p-p*.5)
def mask(x):return np.asarray(x,dtype='f')[...,None]
def tint(c,v):return np.array(c,dtype='f')*mask(v)
def paint(c,a,r,b=0):
    global col,depth,rough
    m=mask(a)
    col=col*(1-m)+np.asarray(c,dtype='f')*m
    rough=rough*(1-a)+r*a
    depth=depth*(1-a)+b*a
def band(y,h,c,r=.49):
    paint(tint(c,1+.06*fine+.05*cloud),line(Y-y,h/2),r,.001)
def seam(t,width=.006,b=.004):
    global col,depth,rough
    valley=line(t,width)
    bevel=line(t,width+.011)
    col*=mask(1-.55*valley-.17*bevel+.085*line(abs(t)-width-.016))
    depth-=b*(.5*valley+.5*bevel)
    rough+=.13*valley
def roll(i,j):return rng.standard_normal((256,256),dtype='f')[i.astype(int),j.astype(int)]
def cracks():
    im=Image.new('L',(w,H))
    pencil=ImageDraw.Draw(im)
    def branch(x,y,angle,n,big=False):
        for k in range(n):
            angle+=rng.normal(0,.27)
            l=rng.uniform(3,10)
            dx=x+l*np.cos(angle)
            dy=y+l*np.sin(angle)
            pencil.line((x,y,dx,dy),int(rng.uniform(110,220)*(1-k/n)**.4),1)
            if big and rng.random()<.095:branch(dx,dy,angle+rng.choice([-1,1]),rng.integers(3,11))
            x,y=dx,dy
    for _ in range(round(length*.75)):
        branch(rng.uniform(0,w),rng.choice([0,rng.uniform(0,H)]),rng.uniform(.1,2.9),rng.integers(10,38),True)
    return np.asarray(im,dtype='f')/255
def wood(c,top,plank,raised=False):
    global col,rough,depth
    row=np.floor(X/plank)
    offset=rng.standard_normal(256,dtype='f')[row.astype(int)]
    knotx=X%plank-plank*(.5+.22*np.sin(offset*5))
    knoty=Y-top*(.5+.4*np.sin(offset*12))
    r=np.hypot(knotx,knoty*.35)
    grain=(X+.009*np.sin(Y*5+offset)+knotx*np.exp(-r*23)*1.24)*176+.4*noise(4,20)+offset*11
    tone=1+.09*offset+.053*noise(1,21)+.051*np.sin(grain)+.034*np.sin(grain*2.7)-.29*np.exp(-r*46)
    color=tint(c,tone)
    surface=Y<top
    paint(color,surface,.53+.034*offset,.00043*noise(2,24))
    dist=rep(X,plank)
    seam(np.where(surface,dist,5),.004,.003)
    if raised:
        edge=np.minimum(dist-.056,np.minimum(top-Y-.08,Y-.188))
        inner=line(edge,.011)+line(edge-.036,.008)
        depth+=.008*inner-.009*sat((edge-.04)*70)
        col*=mask(1-.31*line(edge+.015)-.23*line(edge-.023)-.11*sat(edge*20)+.13*inner)
        paint(tint(c,tone*1.14),line(top-Y-.038,.02),.44,.01)
    else:
        pin=np.hypot(dist-.032, np.minimum(abs(Y-.18),abs(Y-top+.056)))
        paint([39,35,28],line(pin,.008)*surface,.33,-.002)
        seam(np.where(surface,dist-.022,5),.002,.0016)
def tile(size,height,base,accent,subway=False):
    global col,rough,depth
    t=Y-.094
    u=X+(.5*size*(np.floor(t/height)%2) if subway else 0)
    a,b=rep(u,size),rep(t,height)
    tone=roll(np.floor(u/size),np.floor(t/height))
    face=1+tone*.047+.017*cloud+.014*fine
    glaze=tint(base,face)
    if i==5:
        ring=(t>1.376)&(t<1.726)
        glaze[ring]=tint(accent,face)[ring]
    if i==7:
        ring=(t>1.039)&(t<1.294)
        pattern=abs(a+b-.14)<.022
        glaze[ring&pattern]=tint(accent,face)[ring&pattern]
        glaze[ring&(np.maximum(a,b)<.042)]=[96,125,98]
    worn=sat(.49*noise(2)+.32*cloud-1.11)
    grout=np.minimum(a,b)-.011*worn
    bevel=line(grout,.018 if subway else .012)
    paint(glaze*(1-mask(bevel)*.105),Y<tile_top,.32+.029*tone,.0007*tone+.00017*noise(6)-.003*bevel)
    paint(tint([78,76,65],1+.105*fine),line(grout,.005)*(Y<tile_top),.87,-.005)
def brick(base,exposed):
    global col,rough,depth
    row=np.floor(Y/.105)
    u=X+.154*(row%2)
    a,b=rep(u,.308),rep(Y,.105)
    dist=np.minimum(a,b)-.002*noise(3)-.004*sat(fine-1)
    tone=roll(np.floor(u/.308),row)
    crag=.00045*noise(4)+.00021*fine
    brick=tint(base,1+.102*tone+.06*cloud+.043*fine+.054*noise(4))
    paint(brick,1.,.79,.00084*tone+crag)
    if i==1:
        wash=tint([57,86,95],1+.04*tone+.05*cloud+.032*fine)
        wash[Y>1.34]=tint([170,160,133],1+.036*tone+.046*cloud+.036*fine)[Y>1.34]
        paint(wash,1-exposed,.65,.00058*tone+crag)
    else:
        paint(tint([180,170,145],1+.069*cloud+.04*fine),(1-exposed)*(Y>2.31),.83,.00057*tone+crag)
        paint(tint([53,60,55],1+.07*cloud+.048*fine),sat(1-exposed*.85)*(Y<.76),.6,.00051*tone+crag)
    paint(tint([113,106,89],1+.136*fine),line(dist,.005)*exposed,.95,-.002)
    seam(dist,.004,.0035)
def steel():
    global depth
    a,b=rep(X,1.27),rep(Y-.06,1.45)
    tone=roll(np.floor(X/1.27),np.floor((Y-.06)/1.45))
    seamdist=np.minimum(a,b)
    coating=1+tone*.053+cloud*.056+fine*.031
    paint(tint([75,91,97],coating),1.,.48+.034*cloud,.00035*tone)
    band(1.16,.135,[194,135,51])
    band(1.05,.021,[178,129,53])
    rust=sat(1-seamdist*15+.27*noise(3)+.29*cloud+.16*fine-.59)
    paint(tint([125,67,38],1+fine*.11),rust,.82,-.002)
    seam(seamdist,.009,.006)
    r=np.minimum(np.hypot(a-.044,rep(Y,.252)),np.hypot(b-.042,rep(X,.25)))
    paint([27,30,30],line(r,.023),.88,-.002)
    paint([132,136,127],line(r,.015),.35,.007)
def siding():
    global col,depth
    row=np.floor(Y/.175)
    tone=rng.standard_normal(64,dtype='f')[row.astype(int)]
    coat=1+.074*tone+.041*cloud+.05*noise(25,1)+.035*np.sin(Y*185+2*noise(34,8))
    paint(tint([67,93,85],coat),1.,.64,.0006*noise(21,2))
    t=Y%.175
    bare=sat(.42*noise(7,2)+.2*cloud+.72*np.exp(-t*36)-.65)
    paint(tint([139,114,82],coat),bare,.79,-.00051)
    col*=mask(1-.43*np.exp(-( .175-t)*54)+.21*np.exp(-t*68))
    seam(rep(Y,.175),.005)
    pin=np.hypot(rep(X,.77),t-.043)
    paint([30,31,27],line(pin,.009),.58,-.002)

for j,(face,chart) in enumerate(zip(faces,charts)):
    if not chart:continue
    i=face['i']
    rng=np.random.default_rng(411+j)
    length=face['end']-face['start']
    px,py,w,h=chart
    Y,X=np.mgrid[0:H,0:w].astype('f')
    X=(X+.5)*length/w
    Y=3-(Y+.5)/P
    fine=noise(1)
    cloud=.46*noise(74)+.33*noise(31)+.4*noise(10)+.27*noise(4)
    damp=noise(19,81)
    chips=sat((.38*noise(4)+.48*noise(13)+.29*cloud+.23*fine-1.11)*2)
    crack=cracks()
    rough=.78+.044*cloud
    depth=.00031*noise(2)+.00045*cloud
    col=tint([169,157,127],1+.063*cloud+.035*fine)
    rail=rails[i] if i<11 else 0
    if i==0:
        # Framed, cloth-covered acoustic bays above a walnut cabinet dado.
        bay=rep(X,.74)
        cloth=np.minimum(bay-.039,np.minimum(Y-1.129,2.77-Y))
        paint(tint([85,57,38],1+.056*noise(1,21)),1.,.51,.005)
        paint(tint([68,89,79],1+.052*cloud+.064*fine),cloth>0,.875,-.004)
        seam(cloth,.008)
        wood([102,67,42],rail,.74,True)
        band(2.795,.022,[157,121,68])
    if i==1:
        brick([133,74,45],sat((noise(32)+cloud*.51+fine*.21-1.11)*2+.42*chips))
    if i==2:
        # Faded foliate print on paper. Fine seams break the repeat.
        u=X/.245+np.floor(Y/.29)*.5
        v=Y/.29
        a,b=rep(u,1),rep(v-.5,1)
        leaf=abs(a-.106-.081*np.cos(13*b))
        petal=np.hypot((a-.236)*1.6,b-.28)
        motifs=sat((.034-leaf)*37)*(b<.38)+sat((.037-abs(petal-.098))*30)
        motifs+=sat((.19-a-b)*18)+sat((.075-abs(a-.42)-abs(b-.44))*20)
        paint(tint([164,133,91],1+.074*cloud+.029*fine),1.,.83,.00042*cloud)
        paint([99,72,48],sat(motifs)*sat(.58+cloud*.2),.86)
        seam(rep(X,.49),.002,.0008)
        wood([83,53,36],rail,.56,True)
    if i==3:
        a=rep(X,.109)
        stripes=.13*line(a-.019,.007)+.28*line(a,.012)
        paint(tint([145,142,103],1+.057*cloud+.02*fine-stripes),1.,.82,.00027*cloud)
        seam(rep(X,.545),.002,.00064)
        wood([89,92,67],rail,.127)
    if i==4:
        # Concrete formwork with threaded tie sockets and bleached tide marks.
        a,b=rep(X,1.66),rep(Y,1.005)
        tone=roll(np.floor(X/1.66),np.floor(Y/1.005))
        pores=sat(fine-1.15)
        rock=1+.047*tone+.08*cloud+.055*fine-.18*pores
        paint(tint([131,129,114],rock),1.,.85,depth-.0014*pores)
        paint(tint([47,91,88],rock),sat((1.58-Y)*85)*(1-.68*chips),.59,depth)
        band(1.528,.04,[187,176,139])
        seam(np.minimum(a,b),.005)
        tie=np.hypot(a-.245,b-.216)
        paint([70,67,55],line(tie,.039),.86,-.003)
        paint([32,34,32],line(tie,.022),.72,-.008)
        streak=np.exp(-abs(a-.245)*21)*sat(.8+cloud*.6)*np.exp(-((Y+.216)%1.005)*.3)
        paint([102,61,32],streak*.32,.75,depth)
    if i==5:
        tile_top=2.682
        tile(.1725,.1725,[161,179,164],[45,101,96])
        for y in [1.435,1.761,2.642]:band(y,.021,[45,79,79])
    if i==6:
        brick([131,75,52],sat(.94+noise(24)*.39-(Y>2.31)*.8))
    if i==7:
        tile_top=rail
        paint(tint([159,99,69],1+.055*cloud+.039*fine),1.,.79,depth)
        tile(.24,.24,[184,168,132],[139,70,44])
        band(1.307,.043,[82,98,73])
    if i==8:
        wood([44,81,75],rail,.51,True)
        band(1.237,.025,[141,98,49])
        band(1.292,.01,[144,104,57])
    if i==9:
        tile_top=rail
        paint(tint([141,153,140],1+.05*cloud+.029*fine),1.,.73,depth)
        tile(.313,.147,[53,88,81],None,True)
        band(1.2,.044,[167,148,106])
        band(1.14,.015,[161,139,92])
    if i==10:steel()
    if i==11:siding()
    # Contact shade beneath mouldings and at openings, leakage and scuffed paint.
    ao=(1-.51*np.exp(-np.maximum(np.minimum(X,length-X)-.096,0)*7))
    ao*=1-.63*np.exp(-Y*7)-.38*np.exp(-(3-Y)*8)
    if rail:ao*=1-.36*np.exp(-abs(Y-rail)*18)
    wet=sat((.26-Y)*2.12+.48*damp+.23*cloud+.19*fine)
    algae=sat((.55-Y)*2+.68*noise(23,51)+cloud*.38-.66)
    for left,right,bottom in face['spans']:
        if not bottom:continue
        side=np.minimum(abs(X+face['start']-left),abs(X+face['start']-right))
        ao*=1-.48*np.exp(-side*13)*(Y<bottom)
        wet+=np.exp(-side*4)*sat(1-abs(Y-1.12))*.47
    def locate(x,z):
        u,t=(x,z) if face['horizontal'] else (z,x)
        return u-face['start'],(t-face['at'])*face['sign']
    for kind,x,z,dx,dz in props:
        u,t=locate(x,z)
        along,across=(dx,dz) if face['horizontal'] else (dz,dx)
        if not(0<u<length and 0<t<across/2+.39):continue
        high=dict(locker=2.23,shelf=2.12,radio=1.98,console=2.26,bed=.81).get(kind,.91)
        ao*=1-.52*np.exp(-np.maximum(0,abs(X-u)-along*.5)*7-np.maximum(0,Y-high)*6)
    for o in windows+switches:
        u,t=locate(o['x'],o['z'])
        if u<0 or u>length or not .1<t<.32:continue
        if 'y' in o:
            r=np.maximum(abs(X-u)-1.102,abs(Y-1.67)-.887)
            drip=sat(1.27-abs(X-u))*sat(1-Y)*sat(1+.65*damp+.34*noise(2,29))
            wet+=drip
        else:r=np.maximum(abs(X-u)-.08,abs(Y-1.39)-.11)
        ao*=1-.46*np.exp(-np.maximum(0,r)*16)
    if i==11:
        ao*=1-.45*np.exp(-np.maximum(abs(X-length*.5)-1,0)*6)
    if i not in (0,10,11):
        col*=mask(1-crack*(.49 if i in (1,4,6,8,9) else .25))
        depth-=.0014*crack
    exposed=sat((noise(14)+cloud*.76+fine*.31+.49*damp-1.84)*2)
    damage=sat(exposed+chips*.36)
    if i in (0,5,7,9,10,11):damage*=.26
    lost=tint([153,130,96] if i not in (4,6) else [100,87,68],1+.21*cloud+.083*fine)
    paint(lost,damage,.88,depth-.0018)
    wet=sat(wet)
    streaks=sat((damp*.67+noise(3,43)*.45+cloud*.33-.85))*sat((Y-1)*.52)
    col*=mask(ao*(1-.23*wet-.13*algae-.23*streaks+.028*fine))
    rough-=wet*.14
    dy,dx=np.gradient(depth*P)
    n=np.stack([128-155*dx,128+155*dy,255*sat(rough)],axis=-1)
    for dst,img in [(canvas,col),(relief,n)]:
        strip=np.pad(np.clip(img,0,255).astype('uint8'),((gap,gap),(gap,gap),(0,0)),mode='edge')
        dst.paste(Image.fromarray(strip),(px-gap,py-gap))
canvas.save(assets/'lining.webp',quality=92,method=5)
relief.resize((W//2,dims[1]//2),Image.Resampling.LANCZOS).save(assets/'lining-n.webp',quality=95,method=5)
(ROOT/'web/wall-charts.mjs').write_text('// Generated by art/walls/bake.py in elevation order.\nexport const dims='+json.dumps(dims)+', rects='+json.dumps(charts)+';\n')

# A small repeating RGB detail map. Red = timber, green = pitted paint,
# blue = rain on glass. Periodic texture synthesis preserves detail at arm's length.
H=w=768
rng=np.random.default_rng(4332)
def repeat(sx,sy):
    # Resize a padded lattice and keep one complete period.
    nx,ny=max(2,w//sx),max(2,H//sy)
    knots=rng.standard_normal((ny,nx),dtype='f')
    src=Image.fromarray(np.pad(knots,2,mode='wrap'))
    return np.asarray(src.resize((w,H),Image.Resampling.BICUBIC,box=(2,2,nx+2,ny+2)))
y,x=np.mgrid[0:H,0:w].astype('f')
grain=2*np.pi*x*54/w+1.6*repeat(60,163)+.37*repeat(9,65)
hardwood=128+20*np.sin(grain)+9*np.sin(2*grain)+12*repeat(3,68)+17*repeat(1,19)+13*repeat(31,225)
dust=repeat(1,1)
scrape=Image.new('L',(w,H))
pencil=ImageDraw.Draw(scrape)
for _ in range(296):
    u,v=rng.uniform(0,w,2)
    a=rng.uniform(0,6.28)
    r=rng.uniform(2,27)
    for k in range(rng.choice([1,1,1,3])):
        pencil.line((u+k*3,v,u+k*3+np.cos(a)*r,v+np.sin(a)*r),int(rng.uniform(25,142)))
scuffs=np.asarray(scrape,dtype='f')
enamel=128+19*dust+9*repeat(5,5)+11*repeat(39,44)-75*sat(-dust-1.6)+scuffs
hardwood+=.65*scuffs
rain=29+repeat(1,1)*5+repeat(78,154)*12+repeat(4,108)*12+repeat(2,61)*6
drops=Image.new('L',(w,H))
draw=ImageDraw.Draw(drops)
for _ in range(2150):
    u,v=rng.uniform(0,w,2)
    r=rng.uniform(.36,1.56)
    intensity=rng.uniform(60,182)
    if rng.random()<.092:
        for j in range(rng.integers(6,140)):
            u+=rng.normal(0,.248)
            v+=1
            draw.point((int(u)%w,int(v)%H),int(intensity*.45))
    draw.ellipse((u-r,v-r,u+r,v+r*1.6),int(intensity))
rain+=np.asarray(drops,dtype='f')
detail=np.stack([hardwood,enamel,rain],axis=-1)
Image.fromarray(np.clip(detail,0,255).astype('uint8')).save(assets/'joinery.webp',quality=94,method=5)

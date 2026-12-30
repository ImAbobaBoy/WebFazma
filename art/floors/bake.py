"""Bake unique station flooring in metres. Run from Zaton with Python, Pillow, numpy and Node."""
import json, subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

root=Path(__file__).resolve().parents[2]
assets=root/'web/assets'
data=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {zones,props,doors,arches,grounds,deckHalf,drain} from './web/station.mjs'; console.log(JSON.stringify([[...zones,grounds],props,[...doors,...arches],deckHalf,drain]))"],cwd=root))
zones,props,opens,deck_half,grate=data
# Pack axis-aligned charts with gutters for trilinear filtering.
N=3584
pad=12
def pack(ppm):
    rects=[(round((c-a)*ppm),round((d-b)*ppm)) for a,b,c,d in zones]
    for trial in range(160):
        g=np.random.default_rng(trial)
        free=[(0,0,N,N)]
        out=[None]*len(zones)
        for i in sorted(range(len(zones)),key=lambda i:-np.prod(rects[i])*g.uniform(.43,1.45)):
            w,h=rects[i]
            w+=2*pad
            h+=2*pad
            fits=[(min(r-l-w,b-t-h),l,t) for l,t,r,b in free if r-l>=w and b-t>=h]
            if not fits:break
            _,x,y=min(fits)
            out[i]=[x+pad,y+pad,w-2*pad,h-2*pad]
            nxt=[]
            for l,t,r,b in free:
                if x>=r or y>=b or x+w<=l or y+h<=t:nxt.append((l,t,r,b));continue
                if x>l:nxt.append((l,t,x,b))
                if y>t:nxt.append((l,t,r,y))
                if x+w<r:nxt.append((x+w,t,r,b))
                if y+h<b:nxt.append((l,y+h,r,b))
            free=[v for v in set(nxt) if not any(j!=v and j[0]<=v[0] and j[1]<=v[1] and j[2]>=v[2] and j[3]>=v[3] for j in nxt)]
        else:return out
for ppm in range(136,107,-2):
    charts=pack(ppm)
    if charts:break
assert charts
print('Atlas px/m',ppm,flush=True)
rng=np.random.default_rng(535)
def sat(v):return np.clip(v,0,1)
def mix(a,b,t):return a+(b-a)*t
def rgb(v):return np.array(v,dtype='f')
def noise(s,t=None):
    a=rng.standard_normal((max(2,round(H/(t or s))),max(2,round(W/s))),dtype='f')
    return np.asarray(Image.fromarray(a).resize((W,H),Image.Resampling.BICUBIC))
def tex(x):return x[:,:,None]
def line(d,r=.004):return sat((r+.004-abs(d))*ppm)
def wrap(x,p):return abs((x+p*.5)%p-p*.5)
def tint(color,v):return rgb(color)*tex(v)
def paint(c,v,f):
    global col,rough,relief
    col=mix(col,c,tex(v))
    rough=mix(rough,f,v)
def edge(dist,depth=.003,lip=.006):
    global relief,col,rough
    gap=sat((lip-dist)*ppm)
    bevel=sat((lip+.009-dist)*75)
    relief-=depth*(.64*gap+.36*bevel)
    col*=tex(1-.58*gap-.12*bevel+.085*line(dist-lip-.009,.003))
    rough=mix(rough,.9,bevel)
def scratches(area):
    img=Image.new("L",(W,H))
    draw=ImageDraw.Draw(img)
    for _ in range(int(area*8)):
        x,y=rng.uniform(0,W),rng.uniform(0,H)
        angle=rng.uniform(-3.14,3.14)
        length=rng.uniform(3,31)
        dx,dy=np.cos(angle)*length,np.sin(angle)*length
        for j in range(rng.choice([1,1,1,2,4])):
            q=rng.uniform(-4,4)
            draw.line((x+q,y,x+q+dx,y+dy),int(rng.uniform(45,235)))
    return np.asarray(img,dtype='f')/255
def wood(c,plank,span,axis=False,parquet=False,deck=False):
    global col,relief,rough
    u,v=(Z,X) if axis else (X,Z)
    if parquet:
        # Interlocking battens at 45 degrees.
        s=(X+Z)*.707107/plank
        t=(X-Z)*.707107/plank
        l=round(span/plank)
        turn=(np.floor(s)-np.floor(t))%(2*l)>=l
        u=np.where(turn,t+np.floor(-s)+1,s-np.floor(t))*plank
        v=np.where(turn,s,t)*plank
    row=np.floor(v/plank).astype(int)
    offsets=rng.uniform(0,span,256).astype('f')
    if not (parquet or deck):u=u+offsets[row]
    local=v%plank
    part=u%span
    val=rng.standard_normal((256,256),dtype='f')[row,np.floor(u/span).astype(int)]
    knots=rng.uniform(.09,.86,256).astype('f')[row]
    dx=(part-knots*span)
    dy=local-plank*(.48+.21*np.sin(row*7.1))
    knot=np.hypot(dx*.38,dy)
    warp=.011*np.sin(u*4+row)+.003*noise(48)+dy*.94*np.exp(-knot*31)
    bands=(local+warp)*258+val*5+noise(17)*.37
    fibre=noise(15,1.1) if not axis else noise(1.1,15)
    if parquet:fibre=np.where(turn,noise(2.4),fibre)
    growth=np.sin(bands)+.52*np.sin(2.03*bands)+.32*np.sin(4*bands)
    lines=1+.088*val+.047*fibre+.044*growth-.32*np.exp(-knot*65)+.095*np.sin(knot*500)*np.exp(-knot*32)
    col=tint(c,lines)
    relief+=.00024*growth+.00014*fibre+.0006*val
    rough=.49+.052*val+.04*fibre+.035*cloud
    ends=np.minimum(part,span-part)
    edge(np.minimum(ends,np.minimum(local,plank-local)),.0038,.0045)
    if not parquet:
        pin=np.hypot(np.minimum(local,plank-local)-.036,ends-.042)
        if deck:pin=np.hypot(np.minimum(local,plank-local)-.052,wrap(u-.22,1.055))
        paint(tint([47,40,33],1+.15*fine),line(pin,.009),.39)
        relief-=line(pin,.012)*.002
    paint(tint([172,147,113],1+.06*fine),scuff*.41,.68)

def tile(c,c2,size,diag=False,lab=False):
    global col,relief,rough
    u,v=(X,Z) if not diag else ((X+Z)*.7071,(X-Z)*.7071)
    i,j=np.floor(u/size).astype(int),np.floor(v/size).astype(int)
    m=rng.standard_normal((256,256),dtype='f')[i,j]
    a,b=wrap(u,size),wrap(v,size)
    chip=sat(noise(3)-1.21)*.006
    joint=np.minimum(a,b)-chip
    if lab:
        diamond=(a+b<.064)
        joint=np.minimum(joint,np.abs(a+b-.064))
        dark=diamond
    else:dark=(i+j)%2==0
    glaze=1+.043*m+.018*cloud+.014*fine
    col=tint(c,glaze)
    rough=.305+.026*m+.039*cloud
    paint(tint(c2,glaze),dark.astype('f'),rough+.035)
    relief+=.00054*m+.00021*noise(10)
    edge(joint,.0035,.006)
    paint(tint([65,60,51],1+.13*fine),sat((.006-joint)*140),.91)
    paint([84,73,55],scuff*.26,.56)
def slab(c,sx,sz):
    global col,relief,rough
    u,v=X/sx,Z/sz
    m=rng.standard_normal((64,64),dtype='f')[u.astype(int),v.astype(int)]
    pores=sat(fine-1.42)
    grit=1+.04*m+.044*cloud+.052*noise(6)+.051*fine-.23*pores
    col=tint(c,grit)
    rough=.69+.06*cloud+.05*fine
    relief+=.00048*noise(6)-pores*.0015
    edge(np.minimum(wrap(X,sx),wrap(Z,sz))-.003*noise(3),.005,.007)
    # Fractures taper out into the aggregate.
    crack=line(noise(101)*.49+noise(16)*.082+noise(3)*.016,.005)*sat(noise(84)-.57)
    paint([39,35,28],crack,.86)
    relief-=.002*crack
    paint([58,52,43],scuff*.48,.6)

def steel(sx,sz):
    global col,relief,rough
    a,b=wrap(X,sx),wrap(Z,sz)
    seam=np.minimum(a,b)
    corrosion=sat((.084-seam)*10+cloud*.36+fine*.13-.22)
    coat=1+.063*cloud+.05*fine
    col=tint([65,75,78],coat)
    rough=.47+.04*cloud
    paint(tint([106,66,40],coat),corrosion,.76)
    edge(seam,.005,.009)
    # Alternating rolled anti-slip lugs with rounded ends.
    dx,dz=(X+.042)%.084-.042,(Z+.042)%.084-.042
    turn=(np.floor(X/.084+.5)+np.floor(Z/.084+.5))%2==0
    dz=np.where(turn,dz,-dz)
    rib=np.hypot((dx-dz)*.7071,np.maximum(abs(dx+dz)*.7071-.018,0))
    raised=sat((.014-rib)*100)*sat((seam-.054)*78)
    relief+=.0045*raised
    paint(tint([106,111,108],coat),raised,.32)
    pin=np.hypot(a-.044,b-.044)
    relief-=.003*line(pin,.018)
    paint([31,29,25],line(pin,.019),.74)
    paint([143,139,125],line(pin,.012),.36)
    paint([153,145,131],scuff*.49,.3)

def stripe(dist,width,c,mask=1):
    global relief
    fading=sat(1.37+.65*cloud+.44*fine-scuff*3)
    v=line(dist,width/2)*mask*fading
    paint(tint(c,1+fine*.055),v,.55)
    relief+=.0006*v
def drain(x,z,l):
    global relief
    u,v=abs(X-x),abs(Z-z)
    d=np.minimum(grate['halfWidth']-u,l*.5-v)
    paint(tint([55,51,43],1+.11*fine),sat((d+.027)*110),.7)
    paint(tint([103,98,84],1+.09*fine),sat((d+.013)*125),.43)
    gaps=line(wrap(Z-z,.061),.018)*sat((d-.014)*103)
    paint([23,23,22],gaps,.91)
    relief-=.006*gaps
    relief-=.003*line(d+.018,.007)
def terrazzo():
    global col,rough,relief
    stones=noise(1.53)
    chip=sat((abs(stones)-.98)*3)
    col=tint([122,116,102],1+.034*cloud+.046*fine+.27*np.sign(stones)*chip)
    rough=.42+.033*cloud+fine*.024
    edge(np.minimum(wrap(X-.75,1.5),wrap(Z,1.375)),.0016,.005)
    stripe(np.minimum(wrap(X-.75,1.5),wrap(Z,1.375)),.011,[155,127,81])
    paint([48,40,36],scuff*.39,.61)

atlas=Image.new('RGB',(N,N),(80,70,60))
normal=Image.new('RGB',(N,N),(128,128,165))
for k,((a,b,c,d),(px,py,W,H)) in enumerate(zip(zones,charts)):
    print(k,flush=True)
    w,h=c-a,d-b
    Z,X=np.mgrid[0:H,0:W].astype('f')
    X=(X+.5)*w/W
    Z=(Z+.5)*h/H
    cloud=.65*noise(53)+.43*noise(17)+.54*noise(162)
    fine=noise(1)
    scuff=scratches(w*h)
    relief=.00024*fine+.00064*cloud
    rim=np.minimum(np.minimum(X,w-X),np.minimum(Z,h-Z))
    if k==0:wood([130,89,55],.094,.47,parquet=True)
    if k==1:
        slab([107,100,86],1.8833,1.75)
        stripe(np.maximum(abs(X-1.95)-1.6,abs(Z-1.33)-.96),.076,[190,139,53])
    if k==2:wood([99,71,49],.16,2.52,axis=True)
    if k==3:wood([145,96,59],.22,2.8)
    if k==4:
        slab([72,87,83],1.75,2.55)
        drain(grate['x']-a,grate['z']-b,grate['length'])
        stripe(abs(X-3.47)-.294,.066,[205,148,60])
        wet=sat(.8*cloud+.85-abs(X-3.47)*.44)
        rough=mix(rough,.21,wet)
        col*=tex(1-.24*wet)
    if k==5:
        tile([154,171,157],[42,78,79],.297,lab=True)
        stripe(rim-.42,.065,[46,82,80])
    if k==6:
        steel(1.4,1.3)
        for cx in [2.58,8.45]:
            dist=np.maximum(abs(X-cx)-1.79,abs(Z-4.49)-2.36)
            stripe(dist,.135,[46,39,30])
            stripe(dist,.135,[225,159,47],sat((wrap(X+Z,.38)-.092)*130))
    if k==7:
        tile([183,160,119],[126,56,39],.365,diag=True)
        stripe(rim-.324,.091,[89,53,36])
    if k==8:
        wood([129,96,64],.184,2.17,axis=True)
        stripe(abs(X-w/2)-1.02,.049,[188,153,95])
        stripe(abs(X-w/2)-1.11,.018,[189,159,108])
    if k==9:
        terrazzo()
        stripe(abs(Z-h/2)-1.04,.131,[49,79,72])
        stripe(abs(Z-h/2)-.925,.025,[167,130,73])
    if k==10:
        steel(1.4,1.7)
        stripe(abs(X-w/2)-1.048,.081,[187,136,54])
    if k==11:
        wood([111,91,67],.28,w,deck=True)
        grain=noise(2.4)
        stone=sat((noise(2.9)-.65)*1.6)
        soil=1+.139*cloud+.133*grain+.11*fine+.34*stone
        margin=deck_half-abs(X-w/2)
        grass=sat(-margin*180)
        damp=sat(.89-margin*2.7+.17*cloud+.06*fine)
        col*=tex(1-.39*damp-.27*line(wrap(Z,.28),.008))
        rough=mix(rough,.27,damp)
        ao_leg=np.exp(-np.maximum(abs(X+a+3.67)-2.89,0)*5-np.maximum(abs(Z+b-8.28)-.74,0)*5)
        paint(tint([63,61,47],soil),grass,.81)
        col*=tex(1-.46*ao_leg)
        relief=mix(relief,.003*grain+.006*stone+.005*cloud,grass)
        rim=rim+5
    # Local dirt, foot traffic, embedded contact shadows and threshold strips.
    ao=1-.32*np.exp(-np.maximum(rim-.105,0)*7)-.27*np.exp(-np.maximum(rim-.105,0)*27)
    for kind,x,z,dx,dz in props:
        if not (a<x<c and b<z<d):continue
        r=np.maximum(abs(X+a-x)-dx*.5,abs(Z+b-z)-dz*.5)
        strength=.31 if kind in ('bench','desk','lab') else .61
        ao*=1-strength*np.exp(-np.maximum(0,r)*8)
        if kind in ('pump','turbine','bench'):
            oil=sat(.74-abs(r)*1.15+.35*cloud+.08*fine)
            col*=tex(1-.39*oil)
            rough=mix(rough,.26,oil)
    for o in opens:
        x,z=o['x'],o['z']
        if not(a-.01<=x<=c+.01 and b-.01<=z<=d+.01):continue
        u,v=abs(X+a-x),abs(Z+b-z)
        if o.get('nz'):u,v=v,u
        if not (abs(x-a)<.01 or abs(x-c)<.01 or abs(z-b)<.01 or abs(z-d)<.01):continue
        mask=sat((o['w']*.5-v)*125)
        wear=sat(1.11-u*.77-v*.97)*mask
        ao=mix(ao,1.,mask*sat(1-u*2.7))
        rough-=wear*.115
        col*=tex(1+wear*(.12+fine*.05))
        threshold=mask*line(u,.063)
        grooves=line(u-.046,.005)+line(u-.026,.003)
        screw=line(np.hypot(u-.037,wrap(v,.31)),.009)
        paint(tint([104,95,75],1+fine*.066-.34*grooves-.68*screw),threshold,.38)
        relief+=threshold*(.003-.001*grooves-.002*screw)
    col*=tex(ao*(1+.024*fine+.037*cloud))
    # World-space gradients. Filtered mip levels flatten sub-pixel bevels.
    dz,dx=np.gradient(relief*ppm)
    n=np.stack([128-153*dx,128-153*dz,255*sat(rough)],axis=-1)
    for dst,img in [(atlas,col),(normal,n)]:
        tileimage=np.pad(np.clip(img,0,255).astype('uint8'),((pad,pad),(pad,pad),(0,0)),mode='edge')
        dst.paste(Image.fromarray(tileimage),(px-pad,py-pad))
atlas.save(assets/'station.webp',quality=91,method=5)
normal.resize((N//2,N//2),Image.Resampling.LANCZOS).save(assets/'relief.webp',quality=93,method=5)
(root/'web/charts.mjs').write_text('// Generated by art/floors/bake.py. Rectangles in station order, then yard.\nexport const size='+str(N)+',charts='+json.dumps(charts)+';\n')

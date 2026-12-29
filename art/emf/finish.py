"""Bake PBR atlases from the CAD surface samples. Run with Python + Pillow + NumPy.
The drawing is never projected onto the object. Finish is seeded per physical material.
"""
from pathlib import Path
import math,sys,random
import numpy as np
from PIL import Image,ImageDraw

ROOT=Path(__file__).parent.resolve()
OUT=Path(sys.argv[2]) if len(sys.argv)>2 else ROOT/'build'
N=int(sys.argv[1]) if len(sys.argv)>1 else 4096
P=N/775
rng=np.random.default_rng(50129)
drawing=random.Random(43727)
doc=np.load(OUT/'surface.npz')
uv=doc['uv']*N-.5
data=doc['data']
stock=doc['stock']
ABS,PANEL,GAP,GRIP,RUBY,HONEY,CHROME,NICKEL,VARNISH,PAINT,SCREW,LENS=range(12)
# sRGB, roughness, metallic, grain amplitude, abrasion affinity, scratch strength.
palette=np.array([
 [37,36,39, .595,.014, 1,1,1],
 [31,31,34, .608,.009, .8,.52,.67],
 [11,10,12, .812,.0, .61,.02,.08],
 [20,19,21, .712,.0, .84,.19,.32],
 [132,47,45,.496,.025, .86,.59,.63],
 [192,139,32,.51,.01, .99,.53,.77],
 [183,173,164,.235,.94,.28,.3,.43],
 [148,137,123,.32,.88,.52,.39,.45],
 [59,56,53,.54,.04, .8,.63,.88],
 [212,201,187,.55,.0, .72,.2,.44],
 [100,88,76,.478,.85, .86,.6,.81],
 [79,79,82,.232,.13, .22,.025,.13]
],np.float32)

def raster():
    vmin=np.ceil(uv.min(1)).astype(int)
    extent=np.maximum(0,np.floor(uv.max(1)).astype(int)-vmin+1)
    sizes=extent[:,0]*extent[:,1]
    result=np.zeros((N,N,6),dtype=np.float32)
    result[:,:,5]=-1
    a,b,c=uv.transpose(1,0,2)
    dx,dy=(b-a).T;ex,ey=(c-a).T
    denom=dx*ey-dy*ex
    print('Rasterizing',len(uv),'triangles. Degenerate UVs:',sum(abs(denom)<.00001),flush=True)
    total=sizes.cumsum()
    ids=np.arange(len(uv))
    overlaps=0
    for start in range(0,total[-1],320000):
        stop=min(total[-1],start+320000)
        t=np.arange(start,stop)
        i=np.searchsorted(total,t,side='right')
        rem=t-(total[i]-sizes[i])
        x=vmin[i,0]+rem%extent[i,0]
        y=vmin[i,1]+rem//extent[i,0]
        u=x-a[i,0];v=y-a[i,1]
        with np.errstate(divide='ignore',invalid='ignore'):
            m=(u*ey[i]-v*ex[i])/denom[i]
            n=(v*dx[i]-u*dy[i])/denom[i]
        good=(m>=0)&(n>=0)&((m+n)<=1)
        m,n,i,x,y=[v[good] for v in [m,n,i,x,y]]
        overlaps+=(result[y,x,5]!=-1).sum()
        values=data[i,0]*(1-m-n)[:,None]+m[:,None]*data[i,1]+n[:,None]*data[i,2]
        result[y,x,:5]=values
        result[y,x,5]=stock[i]
    print('Texels',N,N,'covered',round((result[:,:,5]!=-1).mean(),3),'cross-chart collisions',overlaps,flush=True)
    return result

def scratches():
    # Curved, feathered tool marks. Small satellite cuts travel with the main score.
    board=Image.new('L',(N,N),0)
    d=ImageDraw.Draw(board)
    for count,length,width,intensity in [(2000,6,.22,132),(761,13,.29,170),(246,28,.32,209),(54,53,.42,228),(13,93,.39,222)]:
        for i in range(count):
            x=drawing.uniform(0,N);y=drawing.uniform(0,N)
            a=drawing.uniform(0,math.tau)
            l=length*drawing.uniform(.51,1.52)*P
            shift=drawing.uniform(-.17,.17)
            w=width*drawing.uniform(.54,1.34)
            pressure=drawing.uniform(.39,1)
            for k in range(drawing.choices([1,2,3,7],[.73,.19,.064,.016])[0]):
                sx=x;sy=y
                if k:
                    x+=drawing.uniform(-1.4,1.4)*P
                    y+=drawing.uniform(-1.4,1.4)*P
                    a+=drawing.uniform(-.18,.18)
                    pressure*=.74
                    l*=drawing.uniform(.48,1.06)
                ang=a
                steps=max(3,round(l/(P*3)))
                for j in range(steps):
                    ang+=shift/steps+drawing.uniform(-.098,.098)
                    f=math.sin(math.pi*(j+.5)/steps)**.44
                    xx=sx+l/steps*math.cos(ang)
                    yy=sy+l/steps*math.sin(ang)
                    if drawing.random()>.055:
                        d.line((sx,sy,xx,yy),fill=int(intensity*pressure*f*drawing.uniform(.54,1.07)),width=max(1,int(round(w*f*P))))
                    sx,sy=xx,yy
    return np.asarray(board)

def smooth(a,b,val):
    k=np.clip((val-a)/(b-a),0,1)
    return k*k*(3-2*k)
def box(x,y,cx,cy,w,h,r):
    a=abs(x-cx)-w/2+r
    b=abs(y-cy)-h/2+r
    return np.hypot(np.maximum(a,0),np.maximum(b,0))+np.minimum(np.maximum(a,b),0)-r
def on_mark(x,y):
    # Pad-print on the red key. Ends have the radius of the stroke.
    a=x-40.3;b=y-169.3
    ring=abs(np.hypot(a,b)-11.82)-1.38
    stripe=np.hypot(a,b-np.clip(b,-14.5,-1.92))-1.51
    tip=np.hypot(abs(a)-5.9,b+10.24)-1.38
    return np.minimum.reduce([np.maximum(ring,-b-abs(a)*1.74),stripe,tip])
def pad(p,valid,radius):
    # Dilate only data outside UV charts so trilinear filtering cannot bleed black.
    for j in range(radius):
        g=np.zeros_like(valid)
        for direction,axis in [(1,0),(-1,0),(1,1),(-1,1)]:
            nxt=(~valid)&(~g)&np.roll(valid,direction,axis=axis)
            yy,xx=np.where(nxt)
            if axis:p[yy,xx]=p[yy,(xx-direction)%N]
            else:p[yy,xx]=p[(yy-direction)%N,xx]
            g|=nxt
        valid|=g

def generate(instrument=None):
    mask=raster()
    scratch=scratches()
    # Correlated fields across scales, from hand polishing to individual ABS pores.
    noise=[]
    for cells in (19,69,223,493,964,1734,2847):
        a=rng.standard_normal((cells,cells),dtype=np.float32)
        im=Image.fromarray(a)
        noise.append(np.asarray(im.resize((N,N),Image.Resampling.BICUBIC)))
    result=np.zeros((N,N,9),dtype=np.uint8)
    result[:,:,6:]=[128,128,255]
    def paint(lo,hi):
        a,b=max(0,lo-2),min(N,hi+2)
        source=mask[a:b]
        x,y,z,wear,ao,kind=source.transpose(2,0,1)
        k=kind.astype(int)
        spec=palette[k]
        color=spec[:,:,:3].copy()
        rough,metal,grain,exposure,nick=spec[:,:,3:].transpose(2,0,1)
        macro,smear,cloud,chip,flakes,pores,pepper=[n[a:b] for n in noise]
        grit=rng.standard_normal(x.shape,dtype=np.float32)
        field=cloud*.28+smear*.32+macro*.29
        # The inlaid keyboard is partly shadowed by the key boots and toggle hardware.
        top=z>22
        if instrument:
            ao=instrument.occlusion(x,y,z,k,ao)
        else:
            f=(k==PANEL)|(k==ABS)
            occlude=np.ones_like(x)
            for cx in (-68,-34,0,34,68):
                d=np.hypot(x-cx,y-(78.25+.00097*cx**2))
                occlude*=.48+.52*smooth(11,19,d)
            for d in (box(x,y,40.3,170,59.6,53,9),box(x,y,1,241,75,44,8),np.hypot(x+40.5,y-172.5)-18.9):
                occlude*=.31+.69*smooth(-.2,6,d)
            ao=ao*np.where(top&f,occlude,1).astype('f')
        # Edge contamination, then chips with broken, much lighter cores.
        handling=np.clip(.88+.21*macro+.08*smear+.1*cloud,.26,1.18)
        contact=wear**.82*exposure*handling
        abrasion=np.clip(contact*(.61+cloud*.27+chip*.35+pores*.24+flakes*.35+pepper*.15),0,1)
        polish=contact*(.6+.24*smear+.19*chip)
        bare=smooth(.41,1.02,abrasion)
        # Sparse grit, scuffs and pitting. Scratches are more visible on the back cover.
        salt=smooth(2.13,3.98,pepper*.65+pores*.81+grit*.45+chip*.33)*grain
        pock=smooth(1.86,3.33,-pores*.75-flakes*.6-grit*.27-cloud*.32)*grain
        cut=scratch[a:b].astype('f')/255*nick*np.where(top,1,1.23).astype('f')
        cut*=np.clip(.76+pores*.22+grit*.17+chip*.24,.08,1.28)
        mottled=(field*6+chip*2.9+flakes*3.1+pores*3.3+grit*3.1)*grain
        dust=np.clip(smear*.52+cloud*.42+chip*.29+pores*.47-.57,0,1)*grain
        warm=(k==HONEY)|(k==RUBY)
        pock*=np.where(warm,2.1,1).astype('f')
        color+=mottled[:,:,None]
        color+=dust[:,:,None]*np.array([17,11,7],np.float32)
        color-=pock[:,:,None]*np.array([31,29,25],np.float32)
        color+=salt[:,:,None]*np.array([72,67,61],np.float32)
        color+=cut[:,:,None]*np.array([166,144,126],np.float32)
        color+=polish[:,:,None]*np.array([38,32,28],np.float32)
        rub=np.clip(bare+abrasion*.11,0,1)[:,:,None]
        color=color*(1-rub)+rub*np.array([177,159,144],np.float32)
        # Slightly worn legends leave the original elastomer visible in pinholes.
        if instrument:
            mark=instrument.printing(x,y,z,k,color,salt,pock)
        else:
            mark=(k==RUBY)*(1-smooth(-.24,.24,on_mark(x,y)))*(1-.48*salt-.44*pock)
        color=color*(1-mark[:,:,None])+mark[:,:,None]*np.array([233,224,205],np.float32)
        rough=rough+(.066*field+.032*chip+.038*pores+.024*grit)*grain
        rough=rough+.09*salt+.1*pock-.137*abrasion-.065*polish+.086*cut+.08*dust
        metal=metal+bare*.14+(cut*.08)
        # Height is in texel-independent drawing units. glTF uses +Y normals.
        height=grain*(pores*.022+pepper*.018+grit*.009+flakes*.017+chip*.015)-cut*.126-pock*.075-salt*.014-mark*.049-bare*.108
        gy,gx=np.gradient(height*P)
        inv=1/np.sqrt(1+gx*gx+gy*gy)
        normal=np.stack([-gx*inv,gy*inv,inv],-1)
        color*=np.clip(.54+.46*ao,.37,1)[:,:,None]
        arm=np.stack([ao,rough,metal],-1)
        target=slice(lo-a,hi-a)
        result[lo:hi,:,:3]=np.clip(color[target]+.5,0,255)
        result[lo:hi,:,3:6]=np.clip(arm[target]*255+.5,0,255)
        result[lo:hi,:,6:]=np.clip(normal[target]*127.5+128,0,255)
    for first in range(0,N,256):
        paint(first,min(N,first+256))
    valid=mask[:,:,5]>=0
    del mask,noise
    print('PBR finish computed',flush=True)
    pad(result,valid,round(P*3.55))
    result[~valid,:3]=[38,37,39]
    result[~valid,3:6]=[255,146,3]
    result[~valid,6:]=[128,128,255]
    for j,name in enumerate(['albedo','orm','normal']):
        a=Image.fromarray(result[:,:,3*j:3*j+3])
        a.save(OUT/(name+'.png'),compress_level=3)
        w=min(N,(2048 if instrument else 1536) if j==0 else 1024)
        a.resize((w,w),Image.Resampling.LANCZOS).save(OUT/(name+'.jpg'),quality=[91,85,87][j],subsampling=0,optimize=True)
    print('Wrote maps to',OUT,flush=True)
if __name__=='__main__':generate()

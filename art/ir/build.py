"""Blender source for the IR-550. Millimetres, depth towards operator,
distance down from the crown, lateral distance from the parting plane."""
from pathlib import Path
import sys
ROOT=Path(__file__).parent.resolve()
OUT=ROOT/'build'
OUT.mkdir(exist_ok=True)
sys.path.insert(0,str(ROOT.parent/'emf'))
import mesh as cad
from mesh import (bpy, Part, seg, rnd, disk, offset, sym, smooth, wrap_length, Hermite,
                  ABS,PANEL,GAP,GRIP,RUBY,HONEY,CHROME,NICKEL,VARNISH,PAINT,SCREW,LENS,
                  sin,cos,pi,exp,sqrt,np)
cad.S=.001
cad.MID=77
cad.OUT=OUT
def rotate(m,fn):
    m.points=[fn(*p) for p in m.points]
    return m

def patch(name,p,surface,stock,height,roll,channel=0):
    """Flush injection moulding with a rounded lip and a hidden backing."""
    m=Part(name,stock,channel)
    m.map('turn')
    u=wrap_length(p)
    for i,(r,h,w,a) in enumerate([(0,-height,.02,.28),(0,-roll,.12,.58),
                                 (.08,-.62,.45,.83),(.29,-.29,.94,.98),(.63,-.07,.72,1),
                                 (1,0,.19,1),(1.32,0,.025,1)]):
        depth=h if i<2 else h*roll
        ring=m.contour(offset(p,-r*roll),surface,depth,w,a)
        if not i:first=ring
        else:m.bridge(prev,ring,arc=(u,[v]*len(p),[depth+r*roll]*len(p)))
        prev=ring;v=depth+r*roll
    m.map('top')
    # Sample the crown through the centre, otherwise long triangles across
    # its convex cross-section could dip through the yellow shoulder.
    grid=[]
    if name.startswith('Spine'):
        grid=cad.skin_grid(surface,range(-6,7,2),range(-46,0,3))
    m.cap(ring,grid=grid)
    m.map('reverse',lambda x,y,z:(x*.18,y*.18))
    m.cap(first)
    return m

def basin(m,p,surface,depth,lip,inside=GAP):
    # Opening, polished roll-over, shadowed vertical wall and floor.
    for j,(r,h,w,a) in enumerate([(0,0,.07,1),(.26,0,.48,1),(.64,.13,.95,.94),
                                 (.93,.47,.74,.77),(1,.89,.16,.53),(1.11,1,.05,.22)]):
        ring=m.contour(offset(p,-r*lip),surface,-(h*lip if j<5 else depth),w,a)
        if j:m.bridge(prev,ring,inside if j==5 else m.stock)
        else:first=ring
        prev=ring
    m.cap(ring,stock=inside)
    return first

def width(z,y):
    # The crown narrows toward the optics. Below the saddle the user's
    # palm bears on a narrower section with a slight swelling near the heel.
    return Hermite(y,[(0,21,0),(39,21,0),(49,20.18,-.19),(63,15.75,-.18),
                      (78,14.61,-.019),(119,14.78,.008),(148,15,0),(154,14.75,-.1)])+min(0,z*.029)*(1-smooth(47,73,y))-1.35*(1-smooth(-55,-46,z))

def badge():
    p=[(-44,18.3)]
    seg(p,(-44,16.9),(-42.9,16.1),(-41.5,16.1),5)
    seg(p,(-29,15.99),(-13,15.7),(-1.3,15.44),5)
    seg(p,(.51,15.42),(1.2,16.3),(1.48,17.74),5)
    seg(p,(2.57,23),(3.72,29.4),(4.85,35.86),4)
    seg(p,(5.14,37.68),(4.21,38.78),(2.48,38.82),5)
    seg(p,(-11,38.98),(-31,39.46),(-43.8,39.6),6)
    seg(p,(-45.88,39.61),(-46.53,38.48),(-46.24,36.57),5)
    seg(p,(-45.3,29.92),(-44.5,23.13),(-44,18.3),5)
    return p[:-1]

def body(side):
    # Cubics trace two rails. The first is the parting silhouette, the second
    # the edge of the side cheek. They are NOT concentric offsets. This lets
    # the concave neck turn smoothly into a convex palm without a step.
    outer=[(-56,4.52)];inner=[(-54,15.2)];zones=[]
    def pair(stock,n,a,b,c,A,B,C):
        seg(outer,a,b,c,n);seg(inner,A,B,C,n);zones.extend([stock]*n)
    pair(HONEY,16,(-40,.99),(-13,.76),(8,.36),(-39,12.6),(-16,11.3),(8,11.24))
    pair(HONEY,8,(10,14),(14,37),(16.4,52),(9.7,20),(11.3,35),(12.3,43.2))
    pair(ABS,9,(15.8,55.8),(11.25,59.5),(11.55,68.1),(8.5,47.5),(1.8,53.8),(1.9,64))
    pair(ABS,11,(11.85,75.2),(18.1,92),(19.55,111),(1.98,73.6),(8.2,91.85),(9.48,111))
    pair(ABS,10,(20.22,123),(20.3,138.6),(19.4,147.2),(10.1,122),(10.18,136.3),(9.5,144))
    pair(ABS,6,(19,151.8),(16.2,153.4),(11.7,153.77),(9.4,145.5),(8.83,146.58),(7.22,146.9))
    pair(HONEY,7,(5.5,154.1),(-8.1,154.1),(-12.15,153.64),(4,147.38),(-4.2,147.33),(-7.3,147.16))
    pair(HONEY,6,(-15.27,153.34),(-16.55,150.7),(-16.64,146.14),(-8.93,146.88),(-9.33,145.88),(-9.44,144.1))
    # Finger scallops in the overmould, with the curved boundary climbing
    # up the flank of the handle. Each rib fades out before that boundary.
    pair(GRIP,8,(-15.95,142.54),(-15.95,136.75),(-16.25,131),(-3.92,139.71),(1.58,136.5),(1.32,131))
    pair(GRIP,79,(-16.73,120),(-17.83,103),(-19.33,94),(.98,119),(-.65,103),(-2.84,94))
    pair(GRIP,8,(-19.7,91.4),(-20.2,88.39),(-20.8,85.15),(-4.28,91.04),(-5.83,88.3),(-11.74,86.5))
    pair(HONEY,10,(-20.75,76),(-22.5,65.6),(-31.2,60.9),(-11.95,76),(-14.53,62.14),(-23.6,55))
    pair(HONEY,10,(-37,57.8),(-53.2,54.46),(-62.85,51.25),(-32.8,49),(-47.5,46.6),(-59,43))
    pair(HONEY,9,(-61.1,37.9),(-57.8,16.6),outer[0],(-57,33.5),(-55.63,23.54),inner[0])
    outer.pop();inner.pop()
    m=Part('Port • casting' if side<0 else 'Starboard • casting',HONEY)
    length=wrap_length(outer)
    n=len(outer)
    angles=[0,.028,.065,.13,.36,.63,.699,.725,.75,.784,.94,1.14,1.27,1.38,1.48,1.532,1.55,1.563,pi/2]
    for j,t in enumerate(angles):
        xyz=[];wear=[];ao=[]
        for i,((a,b),(c,d)) in enumerate(zip(outer,inner)):
            k=zones[i]
            over=zones[i-1]!=HONEY and k!=HONEY
            # A flat central land transitions into a rolled corner.
            h=1-cos(t)
            z=a+(c-a)*h;y=b+(d-b)*h
            f=sin(t)**.81
            x=width(z,y)*f
            if a<-35 and b<12:
                y+=1.29*(1-smooth(-56,-46,a))
            if k==ABS or zones[i-1]==ABS:
                z-=2.15*sin(t*2)*smooth(53,66,b)*(1-smooth(143,154,b))
            if j<3:x=[0,.135,.32][j]
            if j==0 or j==1:
                z+=(c-a)*(.039 if j==0 else .015)
                y+=(d-b)*(.039 if j==0 else .015)
            light=[.22,.55,.95]+[1]*16
            light=light[j]
            w=[.01,.26,.56,.05,.025,.095,.15,.09,.04,.07,.46,.38,.16,.08,.04,.03,.025,.02,.025][j]
            if k==ABS or zones[i-1]==ABS:
                if 6<=j<=9:
                    z-=[0,.18,.38,.12][j-6]
                    w=[.66,.25,.04,.39][j-6]
                    light=[.98,.59,.22,.69][j-6]
            if over and j>=15 and k==GRIP:
                x+=[.04,-.03,-.21,-.26][j-15]
                light=[.95,.73,.33,.31][j-15];w=[.13,.37,.09,.01][j-15]
            if k==GRIP:
                # Small ribs run around the front, not right through the grip.
                dy=min(abs(b-u) for u in (98,108,118,128))
                bulge=(1-smooth(.52,1.35,dy))*(1-smooth(1.01,1.29,t))
                z-=bulge*.96*cos(t);x+=bulge*.77*sin(t)
                light*=1-.37*exp(-((dy-1.42)/.55)**2)*(1-smooth(1.01,1.29,t))
                w+=.4*bulge
            if -54<a<3 and b<5 and j<6:
                # Slight crown to catch the grazing highlight.
                y-=.13*sin(t*2)
            xyz.append((z,y,x));wear.append(w);ao.append(light)
        ring=m.ring(xyz,wear,ao)
        if j==0:
            m.map('parting',lambda z,y,x:(z*.19,y*.19))
            m.cap(ring,stock=GAP)
        else:
            for i,k in enumerate(zones):
                l=(i+1)%n
                m.map('roll'+str(int(length[i]//112)))
                m.poly([prev[i],prev[l],ring[l],ring[i]],
                       [(length[i],v),(length[i+1],v),(length[i+1],t*16),(length[i],t*16)],
                       GAP if j==1 or (j==18 and k==GRIP) or (j==8 and k==ABS) else HONEY if k==ABS and j>8 else k)
        prev=ring;v=t*16
    m.map('side')
    p=badge()
    hole=basin(m,p,width,1.04,.47)
    grid=[]
    for y in range(44,144,4):
        # Curvature control along the convex lip and the narrowed throat.
        z= -9 if y>61 else -12
        if y>85:z=4.5
        grid.append(((z,y,width(z,y)),.023,1))
    m.cap(ring,[hole],grid)
    rotate(m,lambda z,y,x:(side*x,y,z))
    p=offset(p,-.64)
    insert=patch('Range • '+str(side),p,lambda z,y:width(z,y)-.20,PANEL,1,.34)
    rotate(insert,lambda z,y,x:(side*x,y,z))

def trigger():
    p=[(-37.1,58.8)]
    seg(p,(-32.9,62.6),(-32.45,69.9),(-34.55,78.39),11)
    seg(p,(-35,80.8),(-33.8,82.48),(-31.67,82.95),6)
    seg(p,(-27.9,83.8),(-22.04,84.8),(-19.8,84.5),6)
    seg(p,(-15.94,84.14),(-16.51,77.99),(-18.34,70.05),7)
    seg(p,(-20.31,61.45),(-29,55.2),(-35.6,54.95),10)
    seg(p,(-38.4,54.82),(-38.68,57.4),(-37.1,58.8),6)
    p=list(reversed(p[:-1]))
    m=Part('Trigger • recurved',RUBY)
    m.map('rim')
    u=wrap_length(p)
    for j,(r,x,w,a) in enumerate([(-1.48, -8,.07,.63),(-.81,-7.7,.32,.94),(-.18,-6.7,.36,1),(0,-5,.05,1),(0,5,.05,1),(-.18,6.7,.43,.98),(-.81,7.7,.53,.9),(-1.48,8,.02,.61)]):
        ring=m.contour(offset(p,r),lambda z,y:x-.022*(y-72)*np.sign(x),0,w,a)
        if j:m.bridge(prev,ring,arc=(u,[v]*len(p),[x]*len(p)))
        else:first=ring
        prev=ring;v=x
    m.map('left');m.cap(first)
    m.map('right');m.cap(ring)
    rotate(m,lambda z,y,x:(x,y,z))

def front_shape():
    p=[(0,0)]
    seg(p,(6.4,0),(13.7,.26),(17.65,3.54),10)
    seg(p,(21.83,6.99),(22,12.77),(22,20.77),10)
    seg(p,(22,30.83),(22.55,43.35),(19.83,49.57),10)
    seg(p,(16.61,56.92),(11.74,60.89),(0,61.1),12)
    return sym(p)
def key(x,y,w,h,r):
    return [(u*(1-.017*(v-y))+x,v+.092*(v-y)*x/12*(u/w)) for u,v in rnd(0,y,w,h,r,6)]
def screen(r):
    # The upper corners follow the brow, lower corners approach a square.
    p=[(0,7.33)]
    seg(p,(4,7.33),(10.7,7.28),(13.57,8.29),7)
    seg(p,(17.5,9.73),(17.3,13.07),(17.4,18.55),8)
    seg(p,(17.5,23.5),(17.3,32.2),(17.14,38.67),6)
    seg(p,(17.09,40.86),(16.01,41.54),(14,41.61),6)
    seg(p,(9.35,41.78),(3.8,41.85),(0,41.85),4)
    return offset(sym(p),r)

def boot(name,outline,surface,bands):
    m=Part(name,ABS)
    u=wrap_length(outline)
    for i,(r,h,w,a,k) in enumerate(bands):
        ring=m.contour(offset(outline,-r),surface,h,w,a)
        if i:
            v+=sqrt((r-r0)**2+(h-h0)**2)
            m.map('skirt')
            m.bridge(prev,ring,k,arc=(u,[v0]*len(ring),[v]*len(ring)))
        else:
            v=0
            m.map('socket',lambda x,y,z:(x*.35,y*.35))
            m.cap(ring,stock=GAP)
        prev=ring;r0=r;h0=h;v0=v
    m.map('deck')
    return m,ring
def face(x,y):return 20.4+.142*y-.00172*x*x
def bezel():
    bands=[(1.33,-16.03,.01,.32,GAP),(.88,-15.86,.02,.22,GAP),(.74,-15.37,.11,.44,GAP),
           (.28,-15.23,.56,.81,ABS),(.06,-14.87,.64,.97,ABS),(0,-14.5,.07,1,ABS),
           (.01,-9.6,.02,1,ABS),(.09,-5.34,.13,1,ABS),(.24,-4.18,.44,1,ABS),
           (.49,-3.44,.78,1,ABS),(.81,-2.61,.91,1,ABS),(1.1,-1.92,.94,1,ABS),
           (1.43,-1.24,.98,1,ABS),(1.93,-.57,.82,1,ABS),(2.36,-.16,.63,1,ABS),
           (2.73,-.026,.28,1,ABS),(3.06,0,.03,1,ABS)]
    m,rim=boot('Eyepiece • rolled bumper',front_shape(),face,bands)
    holes=[]
    for j,(r,h,w,a) in enumerate([(.53,0,.095,1),(.34,-.03,.87,1),(.17,-.16,.92,.97),
         (0,-.38,.46,.91),(-.61,-1.81,.06,.7),(-1.01,-2.33,.4,.51),(-1.24,-2.46,.06,.29),
         (-1.41,-2.56,.04,.32),(-1.55,-4.89,.01,.21)]):
        ring=m.contour(screen(r),face,h,w,a)
        if j:m.bridge(prev,ring,ABS if j<7 else GAP)
        else:holes.append(ring)
        prev=ring
    m.cap(ring,stock=GAP)
    glass=patch('LCD • smoked window',screen(-1.33),lambda x,y:17.65+.142*y,LENS,2.38,.17,1)
    for x,y,w,h,r,stock,name in [(-10.93,47.18,8.18,6.85,1.71,VARNISH,'Mode'),
                    (10.93,47.18,8.18,6.85,1.71,VARNISH,'Units'),
                    (0,49.63,9.92,8.92,2.04,RUBY,'Power')]:
        p=key(x,y,w,h,r)
        holes.append(basin(m,offset(p,.75),face,2.7,.42))
        patch(name,p,lambda a,b:face(a,b)+2.03,stock,4.96,1.03,2 if not x else 0)
    m.cap(rim,holes)

def nose():
    p=[(0,2.04)]
    seg(p,(13.8,2.04),(18.96,4.04),(19.75,12.4),10)
    seg(p,(20.43,21.23),(20.78,36.1),(20.31,43.67),9)
    seg(p,(19.79,50.9),(16.11,53.42),(0,53.45),11)
    p=sym(p)
    def end(x,y):return 65.07+.097*y-.003*x*x
    m,rim=boot('Optics • shroud',p,end,[(1.2,-16,.09,.31,GAP),(.72,-15.6,.05,.22,GAP),
              (.63,-15.1,.37,.45,GAP),(.13,-14.95,.68,.96,ABS),(0,-14.41,.03,1,ABS),
              (.23,-6.47,.05,1,ABS),(.36,-3.61,.64,1,ABS),(.77,-2.1,.96,1,ABS),
              (1.51,-.89,.94,1,ABS),(2.56,-.21,.8,1,ABS),(3.42,-.01,.22,1,ABS),(4,0,.02,1,ABS)])
    holes=[basin(m,disk(0,y,r,48),end,depth,.58) for y,r,depth in [(32,12.78,3.82),(13,3.87,3.6)]]
    m.cap(rim,holes)
    rotate(m,lambda x,y,z:(x,y,-z))
    for j,(y,r,h,w,k) in enumerate([(32,12.1,-.69,3.3,PANEL),(32,10.48,-.41,.44,GAP),
                 (32,9.54,-.22,.55,SCREW),(32,8.9,.05,.36,GAP),(32,6.8,.22,.48,LENS),
                 (13,3.41,-.87,3.15,GRIP),(13,2.4,-.54,.48,RUBY)]):
        port=patch('IR optics '+str(j),disk(0,y,r,42),lambda x,y:end(x,y)+h,k,w,.21)
        rotate(port,lambda x,y,z:(x,y,-z))

def spine():
    p=rnd(0,-24,18.75,53,5,8)
    for name,r,h,k in [('Seal',0,-.47,GAP),('Overmould',-.35,-.67,ABS)]:
        cap=patch('Spine • '+name,offset(p,r),lambda x,z: -h-.0125*x*x+.024*z-.00049*z*z,k,2,.41)
        rotate(cap,lambda x,z,y:(x,-y,z))

def create():
    for side in (-1,1):body(side)
    trigger();bezel();nose();spine()
    uv=cad.pack()
    collection=bpy.data.collections.new('IR-550 • 154 mm')
    bpy.context.scene.collection.children.link(collection)
    objects=[cad.solid(m,uv,collection) for m in cad.parts]
    cad.describe(objects)
    return objects
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    create()

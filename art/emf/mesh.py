"""Parametric meter tooling. Coordinates on the drawing are X / down the handle / face depth.
The pixel scale is used only while drafting. Blender objects and glTF are in metres.
"""
from math import hypot, sin, cos, pi, sqrt, atan2, exp, radians
from pathlib import Path
import bpy, bmesh, numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

ROOT = Path(__file__).parent.resolve()
OUT = ROOT / 'build'
OUT.mkdir(exist_ok=True)
S = .000285
MID = 290.5
TAU = 2*pi
# Separate stocks. Each index is a physical finish in the baked atlas.
ABS, PANEL, GAP, GRIP, RUBY, HONEY, CHROME, NICKEL, VARNISH, PAINT, SCREW, LENS = range(12)
parts = []
islands = {}
def pos(v):
    x,y,z = v
    return (x*S,(MID-y)*S,z*S)
def add(a,b):
    return tuple(i+j for i,j in zip(a,b))
def blend(a,b,t):
    return tuple(i+(j-i)*t for i,j in zip(a,b))
def seg(p,a,b,c,n):
    start=p[-1]
    for i in range(1,n+1):
        t=i/n
        u=1-t
        p.append(tuple(u*u*u*x+3*u*u*t*y+3*u*t*t*z+t*t*t*w for x,y,z,w in zip(start,a,b,c)))
    return p
def sym(p):
    return p+[(-x,y) for x,y in reversed(p[1:-1])]
def rnd(x,y,w,h,r,n=5):
    p=[]
    for a,cx,cy in [(-pi/2,x+w/2-r,y-h/2+r),(0,x+w/2-r,y+h/2-r),(pi/2,x-w/2+r,y+h/2-r),(pi,x-w/2+r,y-h/2+r)]:
        for i in range(n+1):
            t=a+i*pi/(2*n)
            p.append((cx+r*cos(t),cy+r*sin(t)))
    return p
def disk(x,y,r,n=28,rot=0):
    return [(x+cos(TAU*i/n+rot)*r,y+sin(TAU*i/n+rot)*r) for i in range(n)]
def offset(p,r):
    # Offset a smooth, clockwise profile along the bisector of each vertex.
    if not r:return p
    normals=[]
    for (x,y),(xx,yy) in zip(p,p[1:]+p[:1]):
        d=hypot(xx-x,yy-y)
        normals.append(((yy-y)/d,(x-xx)/d))
    q=[]
    for (x,y),(a,b),(c,d) in zip(p,normals[-1:]+normals[:-1],normals):
        m=r/(1+a*c+b*d)
        q.append((x+(a+c)*m,y+(b+d)*m))
    return q
def Hermite(v, knots):
    for (x,y,a),(xx,yy,b) in zip(knots,knots[1:]):
        if v<xx:
            t=max(0,(v-x)/(xx-x))
            return y+(yy-y)*t*t*(3-2*t)+(xx-x)*t*(1-t)*((1-t)*a-t*b)
    return knots[-1][1]
def smooth(a,b,t):
    f=min(1,max(0,(t-a)/(b-a)))
    return f*f*(3-2*f)
def face(x,y):
    base=Hermite(y,[(30,39,.43),(67,54,.36),(121,69,.17),(210,78,.065),(305,83,.008),(448,82,-.006),(550,81,-.02)])
    return base-x*x*(.00032+.00065*(1-smooth(50,150,y)))
def back(x,y):
    return Hermite(y,[(30,-46,-.31),(95,-62,-.09),(194,-64,.01),(214,-63,.18),(278,-41,.18),(310,-38,0),(548,-37,0)])+.00027*x*x
def seam(y):
    return 12*smooth(204,307,y)
def capz(x,y):return face(x,y)-3.4
def platez(x,y):return face(x,y)-3.0
def rearz(x,y):return back(x,y)+1.55

class Part:
    def __init__(self,name,stock=ABS,led=0):
        self.name=name
        self.stock=stock
        self.led=led
        self.points=[]
        self.faces=[]
        self.uv=[]
        self.paint=[]
        self.which=name
        self.proj=lambda x,y,z:(x,y)
        self.rim=[]
        parts.append(self)
    def map(self,tag,fn=None):
        self.which=self.name+'/'+tag
        self.proj=fn or (lambda x,y,z:(x,y))
    def ring(self,coords,wear=.02,ao=1,stock=None):
        ids=[]
        for i,P in enumerate(coords):
            ids.append(len(self.points))
            self.points.append(P)
            self.paint.append((wear[i] if isinstance(wear,list) else wear,ao[i] if isinstance(ao,list) else ao,self.stock if stock is None else stock))
        return ids
    def contour(self,profile,surface,h=0,wear=.02,ao=1,stock=None):
        return self.ring([(x,y,surface(x,y)+h) for x,y in profile],wear,ao,stock)
    def poly(self,ids,uv=None,stock=None):
        coords=[self.proj(*self.points[i]) for i in ids] if uv is None else uv
        self.faces.append(ids)
        self.uv.append((self.which,coords,stock))
        islands.setdefault(self.which,[]).extend(coords)
    def bridge(self,p,q,stock=None,arc=None,plane=None):
        assert len(p)==len(q)
        for i in range(len(p)):
            j=(i+1)%len(p)
            ids=(p[i],p[j],q[j],q[i])
            uv=None
            if arc:
                us,top,bottom=arc
                uv=[(us[i],top[i]),(us[i+1],top[j]),(us[i+1],bottom[j]),(us[i],bottom[i])]
            if plane:
                up,down=plane
                uv=[up[i],up[j],down[j],down[i]]
            saved=self.which
            if arc and self.which.endswith('/skirt'):
                self.which+=str(int((i+len(p)//32)/(len(p)/2)))
            self.poly(ids,uv,stock)
            self.which=saved
    def line(self,p,profile,surface,stock=None):
        # Bands are (lateral offset, height, edge exposure, contact light).
        last=None
        for r,z,w,ao in profile:
            ring=self.contour(offset(p,r),surface,z,w,ao,stock)
            if last:self.bridge(last,ring,stock)
            else:first=ring
            last=ring
        return first,last
    def cap(self,rim,holes=(),grid=(),stock=None):
        """CDT fill with through recesses and optional curvature samples."""
        points=[];edges=[];indices=[];boundaries=[]
        for band in [rim,*holes]:
            n=len(indices)
            indices.extend(band)
            points.extend(Vector(self.points[i][:2]) for i in band)
            outline=list(range(n,len(indices)))
            boundaries.append(outline)
            edges.extend(zip(outline,outline[1:]+outline[:1]))
        for point,wear,ao in grid:
            test=Vector(point[:2])
            if any(on_edge(test,points[i],points[j]) for i,j in edges):continue
            points.append(test)
            indices.extend(self.ring([point],wear,ao,stock))
        vs,_,tris,ids,_,_=delaunay_2d_cdt(points,edges,[],1,.0001,True)
        def contains(p,loop):
            x,y=p
            crossings=0
            for i,j in zip(loop,loop[1:]+loop[:1]):
                u,v=points[i]
                a,b=points[j]
                if (y<v)!=(y<b) and x<u+(y-v)/(b-v)*(a-u):
                    crossings+=1
            return crossings%2
        for tri in tris:
            assert len(tri)==3
            if any(not ids[i] for i in tri):raise ValueError('Intersecting contours in '+self.name+str([vs[i] for i in tri if not ids[i]]))
            if holes and any(contains((vs[tri[0]]+vs[tri[1]]+vs[tri[2]])/3,loop) for loop in boundaries[1:]):continue
            self.poly(tuple(indices[ids[i][0]] for i in tri),stock=stock)
    def fan(self,ring,point,wear=.02,ao=1,stock=None):
        c=self.ring([point],wear,ao,stock)[0]
        for i in range(len(ring)):
            self.poly((ring[i-1],ring[i],c),stock=stock)
    def seal(self,front,backside,stock=GAP):
        # Close the concealed underside using a separate small island.
        self.map('inner',lambda x,y,z:(x*.17,y*.17))
        self.bridge(front,backside,stock)
        self.cap(backside,stock=stock)

def on_edge(q,p,r):
    a=r-p
    t=max(0,min(1,(q-p).dot(a)/a.length_squared))
    return (q-(p+t*a)).length_squared<.25

def skin_grid(surface,xs,ys,wear=.015,ao=1):
    return [((x,y,surface(x,y)),wear,ao) for y in ys for x in xs]

# Case

def outline():
    p=[(0,52)]
    seg(p,(31,52),(63,60.0),(85.5,66.8),10)
    seg(p,(89.1,68.1),(91,70.2),(91.1,74),5)
    seg(p,(91.7,102),(93.6,179),(93.4,204),8)
    seg(p,(93.4,211),(93,214),(90.8,219.6),4)
    seg(p,(81,242.0),(64.9,273.6),(61.3,298.0),9)
    seg(p,(60.3,305.8),(60.1,313),(59.6,320),3)
    # Closely spaced stations define the radiused moulded side flutes.
    for y in [335]+[c+v for c in GROOVES for v in (-8,-6.7,-6,-5,-4,4,5,6,6.7,8)]+[495,510]:
        p.append((59.6-(y-320)*.091,y))
    seg(p,(41.8,515),(39.8,522),(35.5,527.1),5)
    seg(p,(34,529),(31.6,529),(28,529),3)
    p.append((0,529))
    return sym(p)
GROOVES=[358,386,414,442,470]
def head():
    p=[(0,55.4)]
    seg(p,(30.5,55.4),(65,62.2),(82,68.3),10)
    seg(p,(85.5,69.6),(87.6,72.1),(87.7,76),4)
    seg(p,(87.9,83),(87.6,101.4),(87.5,111.5),4)
    seg(p,(87.5,117.4),(84.6,120.4),(79,120.4),6)
    seg(p,(42,120.4),(29.2,120.9),(0,120.9),4)
    return sym(p)
def panel():
    p=[(0,138),(69.5,138)]
    seg(p,(73.9,138),(77.5,140.8),(77.5,146),5)
    seg(p,(77.5,158.2),(77.7,186.5),(77.7,204.3),5)
    seg(p,(77.7,211.5),(77,215),(75.2,220.3),4)
    seg(p,(70.5,233.9),(60,257.6),(55.5,270.8),6)
    seg(p,(53.4,276.8),(50.5,278.7),(44,278.7),6)
    seg(p,(31,279.6),(18,280.3),(0,280.3),3)
    return sym(p)
def hatch():
    p=[(0,73.8),(74.9,73.8)]
    seg(p,(81.9,73.8),(85,77),(85,83.8),6)
    seg(p,(85,117),(85,172),(85,202),8)
    seg(p,(85,212),(84.9,216),(81.8,223.4),4)
    seg(p,(74.8,240),(60,268),(55.8,287.6),7)
    seg(p,(54.1,295.8),(53.6,306.7),(52.9,315),4)
    p.append((39.5,452.5))
    seg(p,(38.8,459.7),(36.1,463.2),(28.7,463.2),5)
    p.append((0,463.2))
    return sym(p)
def wrap_length(p):
    u=[0]
    for (x,y),(xx,yy) in zip(p,p[1:]+p[:1]):
        u.append(u[-1]+hypot(xx-x,yy-y))
    return u
def track(y):
    d=min(abs(y-c) for c in GROOVES)
    return 1-smooth(4.0,6.7,d)
def shell(sign):
    front=sign>0
    surf=face if front else back
    m=Part('01 • Fascia' if front else '02 • Lower shell')
    rim=outline()
    wall=offset(rim,16)
    u=wrap_length(wall)
    # Two radii flank a broad drafted shoulder. Centre line travels with the neck.
    rings=[
        # offset, depth from the joint / from the face, wear, AO, flute attenuation
        (11.4,.15, .02,.19,0),
        (14.2,.92, .05,.42,0),
        (15.5,1.56, .64,.86,0),
        (15.96,2.52, .58,1,0),
        (16,3.8, .03,.98,0),
        (16,5.1, .02,.98,.12),
        (16,6.5, .02,.98,.79),
        (16,7.8, .02,.98,1),
        (16,9, .02,.98,1),
        (15.45,-22, .08,1,1),
        (15.16,-19.5, .33,1,1),
        (14.33,-17.4, .45,1,.95),
        (13.5,-15.98, .16,1,.73),
        (12.52,-14.53, .05,1,.15),
        (11.64,-13.21, .03,1,0),
        (3.8,-2.36, .12,1,0),
        (2.76,-1.05, .72,1,0),
        (1.45,-.25, 1,1,0),
        (0,0, .38,1,0)]
    m.map('skirt')
    prev=None
    for j,(r,h,w,a,f) in enumerate(rings):
        loop=offset(rim,r)
        coords=[];wear=[];ao=[];distances=[]
        for i,((x,y),(bx,by),(wx,wy)) in enumerate(zip(loop,rim,wall)):
            v=track(by)
            # Vary bevel depth along the stem. The flank has a smooth notch bed,
            # two small shoulder fillets and a round return at each end.
            depth=seam(y)+sign*h if h>=0 and j<10 else surf(bx,by)+sign*h
            notch=3.45*f*v
            coords.append((x-(1 if x>0 else -1)*notch,y,depth))
            lip=(.08<v<.95 and f>.65) or (.05<f<.76 and v>.95)
            wear.append((w*(1-f*v)+(.54 if lip else 0)))
            ao.append(a*(1-.59*v*f))
            distances.append(sign*(depth-seam(y))+.28*(16-r) if j>=9 else h-.2*(16-r))
        ring=m.ring(coords,wear,ao)
        if j==0:
            m.map('inner',lambda x,y,z:(x*.13,y*.13))
            m.cap(ring,stock=GAP)
            m.map('skirt')
        else:
            if j==12:m.map('bevel')
            # Use coordinates from the wall before it was pressed into the grip.
            m.bridge(prev,ring,stock=GAP if j<=1 else ABS,
                     arc=(u,previous_distance,distances) if j<12 else None,
                     plane=(previous_loop,loop) if j>=12 else None)
        prev,previous_distance,previous_loop=ring,distances,loop
    # Cut the basins into the actual casing. Each edge has a narrow rolled lip.
    holes=[]
    def pocket(p,levels,stock):
        last=None
        for j,(r,h,w,a) in enumerate(levels):
            ring=m.contour(offset(p,r),surf,h*sign,w,a,stock)
            if j:
                m.bridge(last,ring,stock if j>=2 else ABS)
            else:
                holes.append(ring)
            last=ring
        m.cap(last,grid=skin_grid(lambda x,y:surf(x,y)+levels[-1][1]*sign,[0],range(int(min(y for x,y in p))+15,int(max(y for x,y in p))-3,18),.01,.44),stock=stock)
    if front:
        # The aperture at the brow ends right at the rolled edge. Shift its
        # inner contour very slightly away from the crown for the cut.
        pocket(head(),[(1.55,0,.12,1),(.85,-.22,.84,.97),(.25,-.91,.73,.77),(-.39,-5.7,.01,.25),(-1.5,-6.4,0,.3)],GAP)
        pocket(panel(),[(3.35,0,.1,1),(2.28,-.35,.86,.96),(1.77,-1,.3,.68),(.84,-5.1,0,.26),(-.12,-6.8,0,.22)],GAP)
        for j,y in enumerate([363,380,393.5,407,422.3,434,450.5,466]):
            w=84-j*2.7
            p=rnd(0,y,w,7.1 if j not in (2,5) else 5.85,2.4,5)
            pocket(p,[(1.5,0,.035,1),(.79,-.17,.54,1),(.31,-.62,.31,.8),(-.09,-2.62,.01,.43),(-.94,-3.11,.02,.68)],GRIP)
    else:
        pocket(hatch(),[(3.39,0,.035,1),(2.01,-.3,.81,.94),(1.44,-1.04,.55,.61),(.99,-7.2,0,.15),(-.1,-9.41,0,.2)],GAP)
        pocket(rnd(0,476.5,35,14.4,3.6),[(1.76,0,.04,1),(.86,-.34,.66,.9),(.33,-1.13,.37,.45),(-.24,-3.97,.02,.34),(-1.24,-4.5,0,.45)],GRIP)
    grid=skin_grid(surf,range(-80,81,12),range(55,527,13))
    m.cap(prev,holes,grid,stock=ABS)
    return m

# Interior fittings

def inlay(name,p,surface,sign,stock,holes,grid,border,material=GAP):
    m=Part(name,stock)
    m.map('skin')
    depth=8.91 if sign<0 else 3.48
    underside,top=m.line(p,[(.18,-sign*depth,.015,.33),(.04,-sign*1.52,.23,.69),(-.28,-sign*.68,.55,.88),(-1.07,-sign*.12,.3,.96),(-1.53,0,.03,.97)],surface)
    openings=[]
    for q in holes:
        entrance,well=m.line(q,[(r,h*sign,w,a) for r,h,w,a in border],surface,material)
        openings.append(entrance)
        m.cap(well,stock=GAP)
    m.cap(top,openings,grid,stock)
    m.map('inner',lambda x,y,z:(x*.17,y*.17))
    m.cap(underside,grid=[((x,y,z-sign*depth),w,a) for (x,y,z),w,a in grid],stock=stock)
    return m

def key(name,x,y,width,height,r,stock,base,travel,shrink=1):
    m=Part(name,stock)
    profile=rnd(x,y,width,height,r,7)
    def surface(xx,yy):
        # A gentle crown with a short return around the injection line.
        return base(xx,yy)-.8*((xx-x)**2/width**2+(yy-y)**2/height**2)
    height1=travel*.62
    m.map('wall')
    u=wrap_length(profile)
    tube=[(-.65,-2,.015,.35),(-.04,-.2,.03,.6),(0,1.5,.015,.75),(-.31,height1,.12,.92)]
    for j,(offset0,h,w,a) in enumerate(tube):
        row=m.contour(offset(profile,offset0),surface,h,w,a)
        if j:m.bridge(prev,row,arc=(u,[tube[j-1][1]]*len(row),[h]*len(row)))
        else:foot=row
        prev=row
    m.map('top')
    for r,h,w,a in [(-.72,.773,.29,.95),(-1.43,.88,.71,1),(-2.74,.96,.53,1),(-4.2,1,.04,1)]:
        row=m.contour(offset(profile,r*shrink),surface,travel*h,w,a)
        m.bridge(prev,row)
        prev=row
    mids=skin_grid(lambda x,y:surface(x,y)+travel,[x-width*.23,x,x+width*.23],[y-height*.24,y,y+height*.24])
    m.cap(row,grid=mids)
    m.map('base',lambda x,y,z:(x*.21,y*.21))
    m.cap(foot)
    return m

def turn(name,x,y,surface,stock,section,n=32,sign=1,tilt=0,led=0,sides=0,phase=0):
    """Turn a specified radial section. Socket, nut, lens and stem have distinct profiles."""
    m=Part(name,stock,led)
    slope=sin(tilt);up=cos(tilt)
    def point(dx,dy,h):
        return (x+dx,y+dy*up-h*slope,surface(x+dx,y+dy)+sign*(h*up+dy*slope))
    arc=0
    outside=max(v[0] for v in section)
    u=[TAU*outside*i/n for i in range(n+1)]
    for j,row in enumerate(section):
        r,h,w,a=row[:4]
        edge=row[4] if len(row)>4 else 0
        vertices=[]
        for i in range(n):
            angle=TAU*i/n
            k=1
            if sides and edge:
                c=pi/sides
                k=1+edge*(cos(c)/cos((angle+phase)%(2*c)-c)-1)
            vertices.append(point(cos(angle)*r*k,sin(angle)*r*k,h))
        loop=m.ring(vertices,w,a)
        if not j:low=loop
        else:
            d=arc+hypot(r-section[j-1][0],h-section[j-1][1])
            m.bridge(prev,loop,arc=(u,[arc]*n,[d]*n))
            arc=d
        prev=loop
    m.map('bottom',lambda x,y,z:(x*.41,y*.41))
    m.fan(low,point(0,0,section[0][1]),.01,.5)
    m.map('top')
    m.fan(loop,point(0,0,section[-1][1]))
    return m

LEDS=[(v,78.25+.00097*v*v) for v in (-68,-34,0,34,68)]
BEZEL=[(.9,0,.07,1),(.2,-.18,.44,.88),(-.34,-.81,.22,.57),(-.6,-2.36,.01,.23),(-1.0,-2.73,.01,.18)]
def lamps():
    openings=[disk(x,y,13.4,32) for x,y in LEDS]
    # A recessed smoked-moulding carrier with five individual bores.
    led_plate=offset(head(),-1.42)
    inlay('03 • Indicator recess',led_plate,capz,1,PANEL,openings,
          skin_grid(capz,[-73,-52,-31,0,31,52,73],[61,67,81,94,105,114]),BEZEL)
    for i,(x,y) in enumerate(LEDS):
        turn('03.%d | Lens retainer'%(i+1),x,y,capz,GRIP,
             [(12.46,-2.92,0,.29),(12.47,-.74,.05,.38),(12.22,-.031,.16,.73),(11.77,.29,.18,.91),(11.24,.23,.14,.95),
              (10.91,.083,.01,.51),(10.73,-.92,.01,.48),(10.39,-1.92,.02,.66)],32)
        profile=[(10.49,-2.38,.01,.58),(10.46,.06,.02,.72)]
        for j in range(13):
            a=.036+1.482*j/12
            profile.append((10.42*cos(a),.21+9.9*sin(a),.03,.86+.14*sin(a)))
        turn('LED_%d'%(i+1),x,y,capz,LENS,profile,32,led=i+1)

def controls():
    switch=rnd(-40.45,172.6,65.8,61.64,6.45,6)
    red=rnd(40.3,170.7,60.9,54.1,9.5,6)
    yellow=rnd(1,241,78.8,46.6,7.65,6)
    inlay('04 • Control escutcheon',panel(),platez,1,PANEL,[switch,red,yellow],
          skin_grid(platez,[-61,-37,-20,-3,6,36,61],[142,168,195,206,214,238,270]),BEZEL)
    # The toggle is fixed to a second recessed saddle.
    s=lambda x,y:platez(x,y)-.53
    inlay('05 • Toggle pad',offset(switch,-1.31),s,1,ABS,[disk(-40.5,172.5,18.3,32)],
          skin_grid(s,[-60,-40,-20],[149,176,195]),BEZEL)
    x,y=-40.5,172.5
    def spin(label,mat,steps,n=40,**kw):
        return turn(label,x,y,s,mat,steps,n,**kw)
    spin('06 • Insulator',GRIP,[(19.35,-1.9,0,.3),(19.68,.22,.06,.68),(19.21,1.1,.42,.9),(18.54,1.91,.26,.84),(14.7,1.94,.04,.57)])
    spin('07 • Mounting washer',NICKEL,[(18.44,1.38,.04,.41),(18.72,2.1,.23,.97),(18.4,3.04,.78,1),(17.92,3.34,.4,1),(12.88,3.41,.03,.67)])
    spin('08 • Locknut',CHROME,[(15.18,3,.05,.54,.73),(16.64,4,.72,.95,.94),(16.76,4.38,.62,1,.99),(16.73,6.97,.1,.97,.99),
         (16.6,7.5,.46,.99,.97),(14.38,8.74,.38,1,.08),(13.5,8.97,.23,.87),(12.14,8.91,.14,.77),(11.53,8.12,.06,.49),(11.51,7.16,.02,.42)],48,sides=6)
    spin('09 • Pivot collar',NICKEL,[(11.27,6.65,.02,.52),(11.73,8.75,.11,.73),(11.46,9.7,.2,.91),(11.16,9.99,.3,.76),(11.69,10.36,.2,.95),(11.69,11.16,.52,.95),
              (11.41,11.74,.61,1),(10.54,12.05,.23,1),(9.63,11.94,.05,.79),(9.04,11.3,.01,.36),(8.92,8.64,.01,.19)])
    spin('10 • Pivot cup',GAP,[(8.98,7.23,0,.24),(8.99,10.74,.07,.63),(8.53,11.35,.2,.64),(7.07,11.75,.06,.56),(5.09,12.12,.02,.52)])
    # The lever sweeps upwards towards the indicators. Its axis, cap and collar
    # are continuous through the small end radius.
    turn('11 • Nickel lever',x,y,lambda x,y:s(-40.5,172.5)+9.1,CHROME,
        [(4.61,0,.01,.53),(4.97,3.61,.14,.73),(5.28,5,.24,.89),(5.29,6.6,.02,.92),(5.89,26.8,.02,1),
         (6.02,31,.06,1),(6.43,32.61,.25,1),(6.44,34.01,.51,1),(6.17,35.27,.45,1),(5.66,36.03,.3,1),
         (4.72,36.77,.23,1),(3.36,37.13,.14,1),(2.14,37.3,.1,1)],40,tilt=radians(31))
    for label,xx,yy,w,h,r,mat,z in [('Power',40.3,170,55,48.36,8.9,RUBY,12.46),('Range',1,240.55,67.9,36,6.85,HONEY,9.12)]:
        key(('12' if mat==RUBY else '14')+' • '+label+' boot',xx,yy+.57,w+(4.63 if mat==RUBY else 8.16),h+(4.54 if mat==RUBY else 7.61),r+.4,GRIP,lambda x,y:platez(x,y)-1.12,3,.73)
        key(('13' if mat==RUBY else '15')+' • '+label,xx,yy,w,h,r,mat,lambda x,y:platez(x,y)+.52,z)

# Rear assembly

def driver(reach,width,n=3):
    # Recessed Phillips socket with four short radiused flanks at 90 degrees.
    p=[]
    for j in range(4):
        for i in range(n+1):
            t=(2*i/n-1)*width
            x,y=sqrt(reach*reach-t*t),t
            a=pi*.5*j
            p.append((cos(a)*x-sin(a)*y,sin(a)*x+cos(a)*y))
        for i in range(5):
            a=pi*.5*j
            t=pi+pi*.5*(1-i/4)
            x=width*1.63+.63*width*cos(t)
            y=width*1.63+.63*width*sin(t)
            p.append((cos(a)*x-sin(a)*y,sin(a)*x+cos(a)*y))
    return p

def battery():
    bolts=[(-71.6,88.6,.27),(71.6,88.6,-.41),(-28.5,446,.17),(28.5,446,.95)]
    inlay('16 • Battery hatch',hatch(),rearz,-1,ABS,[disk(x,y,9.3 if y<100 else 7.7) for x,y,_ in bolts],
          skin_grid(rearz,range(-80,81,12),range(81,462,12)),[(1.34,0,.4,.94),(.58,-.38,.83,.97),(-.08,-1.21,.04,.62),(-.55,-4,.02,.26),(-1,-5.62,0,.23)],GRIP)
    for i,(x,y,a) in enumerate(bolts):
        m=Part('17.%d | Captive screw'%(i+1),SCREW)
        k=1 if y<100 else .815
        def local(p):
            return [(x+k*(cos(a)*u-sin(a)*v),y+k*(sin(a)*u+cos(a)*v)) for u,v in p]
        m.map('head')
        for j,(r,z,w,ao) in enumerate([(7.2,6.12,.1,.3),(7.13,3.98,.32,.54),(7.01,2.88,.65,.86),(6.45,2.17,.54,.93),(5.5,1.71,.19,1)]):
            row=m.contour(local(disk(0,0,r)),rearz,z,w,ao)
            if j:m.bridge(last,row)
            else:root=row
            last=row
        prev=None
        for r,v,z,w,ao in [(4.34,1.26,1.51,.71,1),(3.86,.94,1.9,.26,.7),(2.42,.51,4.7,.07,.29)]:
            row=m.contour(local(driver(r,v)),rearz,z,w,ao)
            if prev:m.bridge(prev,row,SCREW)
            else:m.cap(last,[row])
            prev=row
        m.cap(prev,stock=GAP)
        m.map('bottom',lambda x,y,z:(x*.35,y*.35))
        m.cap(root)
    m=Part('18 • Battery latch',PANEL)
    m.map('face')
    base,top=m.line(rnd(0,476.5,28.4,7.17,2.75,4),[(0,4.5,.04,.71),(-.44,2.28,.24,.68),(-1.22,1.46,.63,.88),(-1.85,1.18,.2,.91)],back)
    m.cap(top)
    m.map('inner')
    m.cap(base)
def joint():
    m=Part('02.1 • Moulded gasket',GAP)
    outline0=outline()
    u=[d*.38 for d in wrap_length(outline0)]
    bands=[(12.1,-1.2),(14.6,-1.2),(14.6,1.2),(12.1,1.2)]
    loops=[m.ring([(x,y,seam(y)+h) for x,y in offset(outline0,r)],.03,.69) for r,h in bands]
    for i in range(len(loops)):
        m.bridge(loops[i],loops[(i+1)%4],arc=(u,[i*1.53]*len(outline0),[(i+1)*1.53]*len(outline0)))
def assemble():
    shell(1)
    shell(-1)
    joint()
    lamps()
    controls()
    battery()

# UV rectangles for the hand-authored charts. The wrap is split at the two
# nearly-flat ends of the moulding. No unwrap operation depends on view context.
def pack():
    chart={}
    for name,p in islands.items():
        x,y=np.array(p).min(axis=0)
        w,h=np.ptp(np.array(p),axis=0)
        if w<.0001 or h<.0001:raise ValueError((name,w,h))
        chart[name]=(x,y,w,h)
    order=sorted(chart,key=lambda n:-max(chart[n][2:]))
    # MaxRects, split the free space in both directions. 8+ texel border at 2K.
    gap=3.45
    def trial(width):
        free=[(0,0,width,width)]
        layout={}
        for name in order:
            x,y,w,h=chart[name]
            best=None
            for ax,ay,W,H in free:
                for rot,(rw,rh) in enumerate([(w+2*gap,h+2*gap),(h+2*gap,w+2*gap)]):
                    if rw>W or rh>H:continue
                    dx,dy=W-rw,H-rh
                    cost=(min(dx,dy),max(dx,dy),ay,ax,rot,rw,rh)
                    if best is None or cost<best:best=cost
            if best is None:return
            _,_,ay,ax,rot,rw,rh=best
            layout[name]=(ax+gap,ay+gap,x,y,w,h,rot)
            bx,by=ax+rw,ay+rh
            pieces=[]
            for fx,fy,W,H in free:
                gx,gy=fx+W,fy+H
                if ax>=gx or ay>=gy or fx>=bx or fy>=by:
                    pieces.append((fx,fy,W,H));continue
                if ax>fx+gap:pieces.append((fx,fy,ax-fx,H))
                if ay>fy+gap:pieces.append((fx,fy,W,ay-fy))
                if gx>bx+gap:pieces.append((bx,fy,gx-bx,H))
                if gy>by+gap:pieces.append((fx,by,W,gy-by))
            free=[q for i,q in enumerate(pieces) if not any(j!=i and a<=q[0] and b<=q[1] and a+c>=q[0]+q[2] and b+d>=q[1]+q[3] for j,(a,b,c,d) in enumerate(pieces))]
        return layout
    width=max(int(sqrt(sum((w+gap*2)*(h+gap*2) for x,y,w,h in chart.values()))),int(max(max(w,h) for x,y,w,h in chart.values())))
    layout=trial(width)
    while not layout:
        width+=8
        layout=trial(width)
    print('UV',len(layout),'islands,',width,'units, area',round(sum(w*h for x,y,w,h in chart.values())/width**2,3))
    def uv(key,coord):
        x,y,bx,by,w,h,rot=layout[key]
        u,v=coord[0]-bx,coord[1]-by
        if rot:u,v=h-v,u
        return ((x+u)/width,1-(y+v)/width)
    return uv

def solid(part,uv,collection):
    me=bpy.data.meshes.new(part.name)
    me.from_pydata([pos(p) for p in part.points],[],part.faces)
    me.update()
    assert not me.validate(verbose=True),part.name
    uvmap=me.uv_layers.new(name='Atlas')
    paint=me.attributes.new('Weathering','FLOAT_VECTOR','POINT')
    media=me.attributes.new('Finish','INT','FACE')
    for i,q in enumerate(part.paint):
        me.attributes['Weathering'].data[i].vector=q
    for polygon,(tag,coords,finish) in zip(me.polygons,part.uv):
        media.data[polygon.index].value=part.stock if finish is None else finish
        for loop,co in zip(polygon.loop_indices,coords):
            uvmap.data[loop].uv=uv(tag,co)
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_edges],context='VERTS')
    bad=[e for e in bm.edges if not e.is_manifold]
    if bad:raise ValueError((part.name,'non-manifold',len(bad),[[(round(v.co.x/S,2),round(MID-v.co.y/S,2)) for v in e.verts] for e in bad[:4]]))
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.normal_update()
    if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=list(bm.faces))
    for f in bm.faces:f.smooth=True
    for edge in bm.edges:
        edge.smooth=edge.calc_face_angle()<radians(53)
        layer=bm.loops.layers.uv.active
        l,r=edge.link_loops
        edge.seam=any((a[layer].uv-b[layer].uv).length>.0001 for a,b in [(l,r.link_loop_next),(l.link_loop_next,r)])
    bm.to_mesh(me)
    bm.free()
    me.update()
    ob=bpy.data.objects.new(part.name,me)
    collection.objects.link(ob)
    ob['led']=part.led
    return ob

def describe(objects):
    triangles=[];per_vertex=[];index=[];uvlist=[]
    for ob in objects:
        me=ob.data
        uv=me.uv_layers.active.data
        for t in me.loop_triangles:
            triangles.append([(uv[i].uv.x,1-uv[i].uv.y) for i in t.loops])
            values=[]
            for i in t.vertices:
                p=me.vertices[i].co/S
                w,a,_=me.attributes['Weathering'].data[i].vector
                values.append((p.x,MID-p.y,p.z,w,a))
            per_vertex.append(values)
            index.append(me.attributes['Finish'].data[t.polygon_index].value)
    print('Blender source:',len(objects),'parts,',len(triangles),'triangles')
    np.savez(OUT/'surface.npz',uv=np.array(triangles,np.float32),data=np.array(per_vertex,np.float32),stock=np.array(index,np.uint8))
    return len(triangles)

def create():
    assemble()
    mapper=pack()
    collection=bpy.data.collections.new('EMF-05 • 145 mm')
    bpy.context.scene.collection.children.link(collection)
    objects=[solid(p,mapper,collection) for p in parts]
    describe(objects)
    return objects

"""Anatomical wax positive for the small pewter casting. All distances in mm.
The drawing plane is X / down the cross, Z is distance above the wood."""
from math import *
import numpy as np
import bpy,bmesh
from mathutils import Vector
V=[];F=[]
def spline(keys,n):
    p=np.asarray(keys,dtype=float)
    a=np.vstack([p[0],p[:-1]])
    b=p
    c=np.vstack([p[1:],p[-1]])
    d=np.vstack([c[1:],p[-1]])
    t=np.arange(n)[None,:,None]/n
    s=[v[:-1,None,:] for v in [b,(c-a)/2,(2*a-5*b+4*c-d)/2,(3*b-a-3*c+d)/2]]
    return np.vstack([(s[0]+t*(s[1]+t*(s[2]+t*s[3]))).reshape(-1,p.shape[1]),p[-1]])

def skin(path,res=20,sub=4,deform=None,trans=None):
    """Sweep elliptical sections parallel to the visible tangent of the limb."""
    p=spline(path,sub)
    base=len(V)
    for i,(x,y,z,r,h) in enumerate(p):
        a,b=p[max(0,i-1)],p[min(len(p)-1,i+1)]
        angle=atan2(a[0]-b[0],b[1]-a[1])
        for j in range(res):
            theta=tau*j/res;u=cos(theta);v=sin(theta)
            dx=u*max(.025,r)
            X=x+dx*cos(angle);Y=y+dx*sin(angle);Z=z+v*max(.025,h)
            if deform:X,Y,Z=deform(X,Y,Z,u,v,i/(len(p)-1))
            V.append(trans(X,Y,Z) if trans else (X,Y,Z))
            if i:
                q=base+i*res
                F.append((q-res+j,q-res+(j+1)%res,q+(j+1)%res,q+j))
    F.append(tuple(range(base+res-1,base-1,-1)))
    F.append(tuple(range(len(V)-res,len(V))))
def tendon(path,width=1,trans=None):
    skin([(x,y,z,w,w*width) for x,y,z,w in path],10,3,trans=trans)
def bump(x,y,z,w,h,d,trans=None):
    skin([(x,y-h*cos(t),z,w*sin(t),d*sin(t)) for t in np.linspace(.015,pi-.015,11)],16,1,trans=trans)
def g(d,r):
    return exp(-(d/r)**2)
def torso():
    def anatomy(x,y,z,u,v,t):
        if v>0:
            a=abs(x+.06*(y-62))
            # Sternum, pectoral arcs, costal margin and abdomen.
            z+=v*(.69*g(a-3.5,2.52)*g(y-59.2,2.56)-.33*g(a,.52)*g(y-60,4.7)
                -.45*g(y-61.64+.069*(a-2.7)**2,.53)*g(a-3.45,3.8)
                +.42*g(y-63.7-.41*a,.72)*g(a-2.9,3.2)
                -.23*g(y-65.4-.44*a,.94)*g(a-2,3.4)
                -.23*g(a,.45)*g(y-70,5.3)-.47*g(a,.53)*g(y-73.2,.53))
            for rib in (62.65,64.14,65.6):
                z+=.23*g(a-5.67,1.77)*g(y-rib+.4*(a-4.9),.43)
            for cy in [66.1,69.2,72.05]:
                z+=.29*g(a-1.42,1.25)*g(y-cy,1.1)
        return x,y,z
    skin([(0,50,3.31,1,1),(0,52.4,3.22,3.55,2.1),(0,54.1,3.3,7.77,2.86),
          (0,55.8,3.21,9.52,3.53),(0,59,3.12,8.52,3.93),(-.21,62,3.02,7.65,3.96),
          (-.47,65,3.37,6.99,3.93),(-.7,68.7,3.41,5.73,3.36),(-.83,72,3.28,5.13,3.13),
          (-.68,75.2,3.31,5.96,3.46),(-.49,78.53,3.45,6.62,3.66),(.1,81.4,3.51,6.5,3.38),
          (.44,84,3.7,4.45,2.78),(.53,85,3.6,.24,.25)],52,6,anatomy)
    skin([(-1.68,46,4,1.62,1.56),(-1.24,49,4.1,2.79,2.27),(-.56,52,3.96,2.95,2.1),(0,55.85,3.56,4.38,2.67)],24)
    for s in (-1,1):
        tendon([(s*.16,55.87,6.03,.22),(s*2.35,55.02,6.28,.39),(s*5.31,54.97,5.74,.41),(s*8.95,54.68,4.58,.11)])
        tendon([(s*1.04,55.62,5.68,.46),(s*1.94-.75,51.58,5.54,.41),(s*1.98-1,49.34,5.85,.29)])
        bump(4.79*s-.18,59.42,6.76,.41,.42,.29)
def arms(s):
    def arm(x,y,z,u,v,t):
        x*=s
        y+=.69*s*t
        z+=v*max(0,v)*(.54*g(t-.32,.121)*g(u-.32,.51)+.39*g(t-.63,.13)*g(u+.32,.53))
        return x,y,z
    skin([(4.85,56.9,3.27,1.8,1.5),(7.5,56.13,3.23,2.77,2.36),(9.46,55.14,3.29,2.87,2.55),
          (11.72,54.02,3.49,2.6,2.32),(14.6,52.95,3.43,2.5,2.13),(17.53,51.76,3.38,2.07,1.98),
          (20.38,50.69,3.17,1.62,1.46),(21.64,50.09,2.95,1.83,1.61),(24.14,49.03,2.65,1.98,1.82),
          (26.15,47.94,2.32,1.74,1.55),(29,46.24,1.89,1.21,1.21),(31.4,44.9,1.16,1.06,1.05),
          (32.6,44.1,.98,1.12,.84)],24,4,arm)
    def palm(x,y,z):return s*x,y+.69*s,z
    skin([(30.8,45.21,1.27,.77,.71),(32.18,44.29,1.19,1.48,1.17),
          (33.21,43.68,1.07,1.76,1.18),(34.57,42.85,.9,1.48,1.06),(35.03,42.6,.89,.53,.74)],18,trans=palm)
    tendon([(32.02,44.31,1.23,.71),(32.06,43.04,1.37,.59),(32.27,42.11,1.45,.42),
            (32.23,41.19,1.64,.27),(32.19,41.1,1.62,.08)],trans=palm)
    for j in range(4):
        x=33.2+j*.45;y=42.45+j*.59;L=[2.92,3.18,2.81,2.17][j];h=-1.85+j*.38
        tendon([(x,y,1.06,.448),(x+L*.52,y+h*.54,1.21,.401-j*.02),
                (x+L*.79,y+h,1.32,.37-j*.019),(x+L*.98,y+h-.05,1.73,.34-j*.015),
                (x+L,y+h+.27,1.89,.23),(x+L-.07,y+h+.42,1.91,.068)],trans=palm)
    tendon([(s*21,50.25+.64*s,4.12,.21),(s*24.3,49.3+.59*s,4.31,.32),(s*28.2,46.5+.69*s,3.01,.22),(s*31.21,44.9+.68*s,2.11,.12)])
def legs(s):
    def leg(x,y,z,u,v,t):
        z+=.41*v*g(y-93,5.31)*g(u-.27*s,.46)+.34*v*g(y-101.6,1.3)*g(u,.56)
        z+=.22*v*g(y-111,6.74)*g(u+.41*s,.29)
        return x,y,z
    a=1 if s<0 else 0
    skin([(3.1*s,80.8,3.21,2.28,1.93),(3.36*s,84.6,3.66,3.63,3.35),
          (3.85*s+.22,88.43,3.97,3.42,3.28),(4.1*s+.65,93,4.54,2.96,2.93),
          (3.47*s+1,97.3,5.07,2.43,2.39),(2.87*s+1.57,100.16,5.49,2.14,2.05),
          (2.68*s+1.62,101.95,5.28,2.13,2.03),(2.95*s+1.35,104.51,4.8,1.79,1.71),
          (3.07*s+.94,108.45,4.08,2.39,2.06),(2.79*s+.33,111.26,3.64,2.19,1.96),
          (2.15*s-.08,115.77,3.11+.65*a,1.49,1.36),(1.6*s-.12,119.27,2.53+1.52*a,1.17,1.18),
          (1.2*s-.16,121.14,2.03+2.35*a,1.4,1.29),(.71*s,123.13,1.81+2.39*a,1.15,1.18),
          (.7*s,123.75,1.72+2.32*a,.71,.83)],22,4,leg)
    def foot(x,y,z):return (s*x+.38*a,y-a*1.47,z+2.04*a)
    skin([(1.34,121.48,1.31,.75,.91),(1.11,123,1.74,1.5,1.61),
          (1.2,125,2.2,1.61,1.52),(1.83,127.13,2.42,1.84,1.31),(1.94,128.14,2.23,1.67,.88),
          (2.03,128.75,2.01,.64,.54)],18,trans=foot)
    for j in range(5):
        x=.56+j*.66
        tendon([(x,127.41,2.56,.54),(x+.11,128.56,2.44,.52-j*.055),
                (x+.33,129.93-.29*j,2.1,.42-j*.044),(x+.41,130.23-.3*j,2.05,.14)],trans=foot)
def head():
    # Bent neck, downcast gaze, slight turn and an off-axis crown.
    def tilt(x,y,z):
        c,s=cos(.34),sin(.34)
        y-=47;z-=6.68
        X=x*.965-z*.263;Z=x*.263+z*.965
        Y=y*cos(.32)+Z*sin(.32)
        Z=Z*cos(.32)-y*sin(.32)
        return X*c+Y*s-1.78,47+Y*c-X*s,6.68+Z
    def face(x,y,z,u,v,t):
        if v>0:
            z+=v*(.44*g(abs(x)-1.77,.97)*g(y-48.1,.94)
                  -.56*g(abs(x)-1.26,.86)*g(y-46.91,.56)
                  +.31*g(y-46.04,.46)*g(abs(x)-1.21,1.1))
        return x,y,z
    skin([(0,40.93,6.2,.28,.46),(0,41.36,6.2,2.13,2.26),(0,42.42,6.26,3.51,3.16),
          (0,44.34,6.42,4.01,3.61),(0,46.31,6.54,3.77,3.66),(0,48.09,6.9,3.3,3.14),
          (0,50.18,7.41,2.41,2.53),(0,51.43,7.77,1.32,1.7),(0,51.9,7.71,.19,.32)],42,6,face,tilt)
    skin([(0,45.88,9.52,.23,.49),(0,47.14,10.06,.41,.64),(0,48.23,10.51,.64,.72),(0,48.57,10.46,.65,.51),(0,48.76,10.14,.33,.41)],16,trans=tilt)
    for s in [-1,1]:
        tendon([(s*.44,46.47,9.94,.13),(s*1.12,46.12,10.12,.23),(s*1.95,46.17,9.8,.22),(s*2.68,46.46,9.24,.104)],trans=tilt)
        tendon([(s*.52,47.09,9.86,.095),(s*1.34,47.15,9.55,.222),(s*2.06,46.94,9.25,.085)],trans=tilt)
        bump(s*.57,48.5,10.31,.39,.27,.39,tilt)
        bump(s*3.64,47.39,6.86,.59,1.36,.74,tilt)
        tendon([(s*.1,49.01,10.08,.22),(s*.77,49.1,10.1,.39),(s*1.62,49.87,9.84,.32),(s*1.91,50.36,9.17,.109)],trans=tilt)
        for j in range(5):
            x=.26+j*.53
            tendon([(s*x,50.51-.49*j,9.43-.13*j,.34),(s*x,51.33-.23*j,9.59-.18*j,.52),
                (s*x*.81,53.01-.29*j,9.47-.28*j,.39),(s*(x*.5+.17),54.05-.33*j,9.16-.24*j,.08)],trans=tilt)
        for j in range(8):
            x=.34+j*.51
            tendon([(s*x*.64,42,6.3,.27),(s*(x*.92+.3),41.34+j*.23,7.63,.63),
                    (s*(2.68+x*.51),43.87,9.13-.73*j,.74),
                    (s*(3.25+x*.39),46.12+j*.19,8.34-.72*j,.62),
                    (s*(3.57+x*.39+.34*sin(j)),49+j*.36,7.54-.37*j,.82),
                    (s*(3.37+x*.59),50.76+j*.4,7-.31*j,.68),
                    (s*(4.04+x*.34),52.83+j*.17,6.96-.3*j,.44),
                    (s*(4.71+x*.42),53.47+j*.37,7.15-.3*j,.13)],trans=tilt)
    bump(0,49.91,9.98,1.05,.22,.21,tilt)
    for layer in [-1,1]:
        pts=[]
        for t in np.linspace(0,tau+.1,74):
            r=4.37+.245*layer*sin(10*t)
            pts.append((r*cos(t),44.29+.33*layer*cos(10*t)-.56*sin(t),6.42+r*sin(t),.289))
        tendon(pts,1,tilt)
def mantle():
    def cloth(x,y,z,u,v,t):
        a=atan2(u,v)
        phi=t*3.87-.22*x+.18*sin(2*a)
        ridge=.28*sin(3.9*phi)+.17*sin(7.7*phi)+.12*sin(a*13+t*3)
        return x+u*ridge,y+.56*sin(a*2)+t*t*(1.14*sin(a*3)-.15*x),z+v*ridge
    skin([(-.64,74.82,3.66,5.43,3.02),(-.75,75.52,3.64,6.54,3.97),
          (-.33,77.24,3.64,7.11,4.16),(-.21,80.22,3.69,7.69,4.42),
          (.1,83.5,3.7,7.75,4.19),(.03,85.64,3.85,7.86,4.29),
          (.05,86.45,3.87,7.57,3.84),(.05,86.87,3.98,6.8,3.19)],65,7,cloth)
    for j in range(3):
        tendon([(-6.34,75+j*1.17,5.21,.34),(-4.33,76.32+j*1.75,7.38,.66),
               (-.18,77.05+j*2.23,7.94,.62),(3,76.33+j*2.15,7.6,.724),(6.48,75.6+j*1.9,5.94,.54)])
    for j in range(4):
        tendon([(-5.4,76.8,6.1,.54),(-7.3-j*.56,78+j*.52,5.89,.88),
                (-7.15-j*.85,81.52+j*.41,6.18,1.02),(-8.66-j*.76,85.36+j,5.82,.81),
                (-8.23-j*1.11,89.14+j*.76,4.46,.57),(-7.28-j*1.63,91.12+j*.91,4.23,.06)])
    bump(-6.6,77.5,6.66,1.93,1.59,1.26)

def cast():
    torso();arms(-1);arms(1);legs(-1);legs(1);head();mantle()
    me=bpy.data.meshes.new('Pewter')
    me.from_pydata([(x,y,z) for x,y,z in V],[],F);me.update()
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(me);bm.free()
    ob=bpy.data.objects.new('Corpus',me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    # Fuse the wax anatomy into one watertight casting before reduction.
    me.remesh_voxel_size=.108
    me.use_remesh_preserve_volume=True
    bpy.ops.object.voxel_remesh()
    sm=ob.modifiers.new('Burnish','SMOOTH');sm.factor=.68;sm.iterations=5
    bpy.ops.object.modifier_apply(modifier=sm.name)
    de=ob.modifiers.new('Casting','DECIMATE');de.ratio=min(1,51800/(2*len(ob.data.polygons)))
    bpy.ops.object.modifier_apply(modifier=de.name)
    print('Cast:',len(ob.data.polygons),'polygons')
    bm=bmesh.new();bm.from_mesh(ob.data)
    # Remove enclosed specks left inside intersecting strands.
    keep=set();stack=[min(bm.verts,key=lambda v:v.co.y)]
    while stack:
        v=stack.pop()
        if v not in keep:
            keep.add(v)
            stack.extend(e.other_vert(v) for e in v.link_edges)
    print('Discarded internal samples',len(bm.verts)-len(keep))
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v not in keep],context='VERTS')
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    ids={v:j for j,v in enumerate(bm.verts)}
    xyz=np.array([v.co[:] for v in bm.verts])
    faces=np.array([[ids[v] for v in f.verts] for f in bm.faces],dtype=int)
    bm.free()
    bpy.data.objects.remove(ob,do_unlink=True)
    return xyz,faces
if __name__=='__main__':
    from pathlib import Path
    out=Path(__file__).parent/'build';out.mkdir(exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    xyz,faces=cast()
    print(xyz.min(0),xyz.max(0))
    np.savez(out/'corpus.npz',xyz=xyz,faces=faces)

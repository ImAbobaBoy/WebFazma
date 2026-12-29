"""Vesper processional crucifix. Drawn in mm from the crown down."""
import sys
from pathlib import Path
ROOT=Path(__file__).parent.resolve()
OUT=ROOT/'build'
OUT.mkdir(exist_ok=True)
sys.path.insert(0,str(ROOT.parent/'emf'))
import bpy, bmesh, numpy as np
from mesh import seg, sym, disk, wrap_length
from math import *
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
MID=87.5;C=49
def profile(r):
    # S-curves between the smaller end leaf and the pair of lateral lobes.
    a=9.95-r;b=14.75-r
    q=[(0,r)]
    seg(q,(4,r),(6.96-r*.7,r+.36),(7.55-r*.73,4.23+r*.62),6)
    seg(q,(7.83-r*.76,5.63+r*.53),(8.42-r*.61,5.74+r*.88),(10.2-r*.51,6+r),4)
    seg(q,(13-r,6.41+r),(b,8.35+r*.66),(b,11.8),6)
    seg(q,(b,15.75-r*.68),(14-r,17.13-r*.9),(12.47-r,18.79-r*.73),5)
    seg(q,(10.13-r,21.1-r*.44),(a,22.4),(a,25),5)
    rarm=[(55-y,C-x) for x,y in reversed(q)]
    p=q.copy();p.append((a,C-15))
    seg(p,(a,C-12),(12,C-a),(15,C-a),5)
    p.extend(rarm)
    p.extend([(x,2*C-y) for x,y in reversed(rarm[:-1])])
    p.append((15,C+a))
    seg(p,(12,C+a),(a,C+12),(a,C+15),5)
    p.extend([(x,175-y) for x,y in reversed(q)])
    return sym(p)

def part(name,v,faces,metal=0,steps=None):
    me=bpy.data.meshes.new(name)
    me.from_pydata([(x*.001,(MID-y)*.001,(z+1.6)*.001) for x,y,z in v],[],faces)
    me.update()
    assert not me.validate(verbose=True),name
    bm=bmesh.new();bm.from_mesh(me)
    if name.startswith('Corpus'):
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000003)
        bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.000001)
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=list(bm.faces))
    bm.normal_update()
    for f in bm.faces:f.smooth=True
    bad=sum(not e.is_manifold for e in bm.edges)
    if bad:print('Open edges:',name,bad)
    for e in bm.edges:e.smooth=e.calc_face_angle(0)<1.17
    bm.to_mesh(me);bm.free()
    me.update()
    ob=bpy.data.objects.new(name,me)
    bpy.context.scene.collection.objects.link(ob)
    ob['led']=metal
    uv=me.uv_layers.new(name='Atlas')
    for loop in me.loops:
        a,b,c=me.vertices[loop.vertex_index].co
        x,y,z=a*1000,MID-b*1000,c*1000-1.6
        u=x+(160 if metal else 60);w=y+6
        if metal or not steps:
            u+=.0041*z;w-=.0061*z
        uv.data[loop.index].uv=(u/600,1-w/187)
    if steps:
        rail=profile(0);n=len(rail);s=wrap_length(rail)
        for f in me.polygons:
            row=max(f.vertices)//n
            if row>5:continue
            if row==0:
                for i in f.loop_indices:
                    x,y,z=v[me.loops[i].vertex_index]
                    uv.data[i].uv=((136+x*.235)/600,1-(141+y*.235)/187)
            else:
                ids=[me.loops[i].vertex_index%n for i in f.loop_indices]
                if max(ids)==n-1 and min(ids)==0:ids=[i or n for i in ids]
                quarter=min(ids)//(n//4)
                start=quarter*(n//4);length=s[start+n//4]-s[start]
                for i,k in zip(f.loop_indices,ids):
                    x,y,z=v[me.loops[i].vertex_index]
                    u=123+74*(s[k]-s[start])/length
                    w=2+quarter*9.5+z+7.41
                    uv.data[i].uv=(u/600,1-w/187)
    return ob

def layers(name,paths,metal=0):
    v=[];faces=[]
    for j,path in enumerate(paths):
        l=len(v);n=len(path)
        v.extend(path)
        if j:
            for i in range(n):
                k=(i+1)%n
                faces.append((l+i-n,l+k-n,l+k,l+i))
        if j==0 or j==len(paths)-1:
            tris=tessellate_polygon([[Vector((x,y,0)) for x,y,z in path]])
            faces.extend(tuple(l+i for i in tri) for tri in tris)
    return part(name,v,faces,metal,len(paths) if not metal else None)
def frame():
    # A cove below the ogee, a narrow wire inlay, and a bead inside the field.
    bands=[(1.47,-7.41),(.84,-7.32),(.31,-6.99),(.05,-6.54),(0,-5.98),
           (0,-2.62),(.055,-2.24),(.2,-1.89),(.46,-1.54),(.93,-1.21),
           (1.14,-1.12),(1.32,-.79),(1.55,-.49),(1.84,-.35),(2.14,-.38),
           (2.43,-.56),(2.65,-.85),(2.81,-.96),(3.06,-.88),(3.22,-.45),
           (3.32,-.24),(3.54,-.061),(3.81,0),(4.09,0)]
    paths=[[(x,y,h) for x,y in profile(r)] for r,h in bands]
    return layers('Carved walnut • trefoil moulding',paths)
def stud(x,y,z,r,name):
    return layers(name,[[(u,v,h) for u,v in disk(x,y,r*w,16,.22)]
      for w,h in [(.41,-.36),(.44,z-.36),(.94,z-.28),(1,z-.14),(.82,z+.06),(.52,z+.14)]],1)

def tracery():
    # Separate raised wire over the matching stamped recesses. Roll the wire
    # into the wood at both ends of each tendril.
    v=[];faces=[]
    stems=np.load(OUT/'stems.npz')
    n=8
    for key in stems.files:
        stem=stems[key]
        for j,(x,y,r) in enumerate(stem):
            l=len(v)
            a=stem[max(0,j-1)];b=stem[min(len(stem)-1,j+1)]
            theta=atan2(b[1]-a[1],b[0]-a[0])
            tip=min(1,j*.61,(len(stem)-1-j)*.61)
            for i in range(n):
                t=tau*(i+.22)/n
                w=cos(t)*r*(.5+.4*tip)
                h=(.61*sin(t)+.18)*r-(1-tip)*.25
                v.append((x-w*sin(theta),y+w*cos(theta),h))
                if j:
                    k=(i+1)%n
                    faces.append((l-n+i,l-n+k,l+k,l+i))
            if j in (0,len(stem)-1):faces.append(tuple(range(l,l+n)))
    return part('Palmettes • chased wire',v,faces)

def create():
    cast=np.load(OUT/'corpus.npz')
    pts=cast['xyz'].copy()
    pts[:,2]*=.875
    objs=[frame(),part('Corpus • cast and chased pewter',pts,cast['faces'].tolist(),1)]
    for s in (-1,1):
        objs.append(stud(33.17*s,43.56+.69*s,2.52,.62,'Pin • '+str(s)))
    objs.append(stud(-.18,124.44,5.48,.77,'Pin • foot'))
    # Surface heights allow separate cavity and contact occlusion in the finish.
    np.savez(OUT/'form.npz',xyz=pts,faces=cast['faces'],edges=np.array([profile(t) for t in (0,.83,1.3,1.91,2.41,2.9,3.54,4.03)]))
    if (OUT/'stems.npz').exists():objs.append(tracery())
    return objs

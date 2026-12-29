"""Audit the assembled mesh and show potential mating or clearance issues."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent.resolve()))
from build import create, bpy, np
S=.001
MID=77
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True)
objects=create()
trees=[]
connected=set()
for ob in objects:
    me=ob.data
    points=[v.co/S for v in me.vertices]
    ts=[tuple(t.vertices) for t in me.loop_triangles]
    tree=BVHTree.FromPolygons(points,ts,all_triangles=True,epsilon=0.)
    selfcross=[(i,j) for i,j in tree.overlap(tree) if i<j and not set(ts[i]).intersection(ts[j])]
    if selfcross:
        print(ob.name,'self intersections',len(selfcross))
        for i,j in selfcross[::max(1,len(selfcross)//5)]:print([(round(points[k][0],1),round(MID-points[k][1],1),round(points[k][2],1)) for k in ts[i]+ts[j]])
        raise ValueError('Surface folded onto itself')
    for name,b in trees:
        meet=tree.overlap(b)
        if meet:connected.update((ob.name,name))
    trees.append((ob.name,tree))
vecs=np.array([v.co[:] for ob in objects for v in ob.data.vertices])
assert len(connected)==len(objects), [ob.name for ob in objects if ob.name not in connected]
print('No detached parts or self-intersecting solids.')
print('All xyz (mm)',(vecs.min(axis=0)*1e3).round(2),(vecs.max(axis=0)*1e3).round(2),np.round(np.ptp(vecs,axis=0)*1000,3))
body=np.array([v.co[:] for ob in objects[:1]+objects[2:3] for v in ob.data.vertices])
print('Housing xyz (mm)',np.round(np.ptp(body,axis=0)*1000,3))

for ob in objects:
    me=ob.data
    coord=me.uv_layers.active.data
    facets={}
    flipped=[]
    for tri in me.loop_triangles:
        a,b,c=(coord[i].uv for i in tri.loops)
        area=(b-a).cross(c-a)
        if abs(area)<1.e-14:raise RuntimeError('Empty UV')
        for i,j in zip(tri.vertices,(tri.vertices[1],tri.vertices[2],tri.vertices[0])):
            p,q=sorted((int(i),int(j)))
            if (p,q) in facets and facets[p,q]*area<0:
                e=next((k for k in me.edges if tuple(sorted(k.vertices))==(p,q)),None)
                if e is None or not e.use_seam:flipped.append((p,q))
            facets[p,q]=area
    assert not flipped,(ob.name,'UV foldovers',len(flipped))
print('No folded UVs.')

import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent.resolve()))
from model import *
import export
export.OUT=OUT
bpy.ops.wm.read_factory_settings(use_empty=True)
objects=create()
for ob in objects:
    ob.data.calc_tangents()
    print(ob.name,len(ob.data.vertices),min(l.normal.length for l in ob.data.loops),min(l.tangent.length for l in ob.data.loops))
glb=export.GLB()
doc=glb.g
doc['asset']['generator']='Zaton / Vesper'
doc['materials']=doc['materials'][:2]
for mat,name,ch in zip(doc['materials'],['Walnut and brass','Cast pewter'],[0,1]):
    mat.update(name=name,extras={'channel':ch})
for im in doc['images']:im['name']=im['name'].replace('EMF','Vesper')
nodes=[glb.node(o.name,o) for o in objects]
glb.append('scenes',dict(nodes=nodes,name='Vesper'))
glb.write(ROOT/'Vesper.glb')

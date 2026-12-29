import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent.resolve()))
from build import *
import export
export.OUT=OUT
bpy.ops.wm.read_factory_settings(use_empty=True)
objects=create()
glb=export.GLB()
doc=glb.g
doc['asset']['generator']='Zaton / IR-550'
doc['materials']=doc['materials'][:3]
for mat,name,ch in zip(doc['materials'],['Overmould','LCD','Power key'],[0,1,6]):
    mat.update(name=name,extras={'channel':ch})
for im in doc['images']:im['name']=im['name'].replace('EMF','IR')
nodes=[glb.node(o.name,o) for o in objects]
glb.append('scenes',dict(nodes=nodes,name='IR-550'))
glb.write(ROOT/'IR-550.glb')

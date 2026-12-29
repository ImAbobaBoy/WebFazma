from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent.resolve()))
from model import *
import studio
from mathutils import Euler
studio.OUT=OUT
s=studio.fresh()
objs=create()
def setup(s,objects,layout,stage):
    if 'close' in studio.args:return 1000,1220,.118,(0,0,.4)
    return 860,1120,.208,(-.114,.083,.46)
studio.instances=setup
stage=studio.lighting(s,objs,'master')
s.camera.rotation_euler=(-s.camera.location).to_track_quat('-Z','Y').to_euler()
if 'close' in studio.args:s.camera.location.y=.008
if 'front' in studio.args:
    s.camera.location=(0,0,.4)
    s.camera.rotation_euler=(0,0,0)
    s.camera.data.type='ORTHO'
    s.camera.data.ortho_scale=.193
for item in stage.objects:
    if item.name=='Paper':item.location.z=.012
def apply():
    if 'pbr' not in studio.args:
        for i,obj in enumerate(objs):
            obj.data.materials.append(studio.finish('Relief',(186,168,143) if i else (84,49,26),.37 if i else .56,.68 if i else .12)[0])
        return
    for ob in objs:ob['led']=0
    studio.coat(s,objs)
    material=objs[0].data.materials[0]
    material.name='Walnut • patinated brass • pewter'
    tree=material.node_tree
    src=tree.nodes.new('ShaderNodeTexCoord');src.location=(-1500,0)
    uv=tree.nodes.new('ShaderNodeVectorMath')
    uv.name='Fire';uv.operation='ADD';uv.location=(-1230,0)
    tree.links.new(src.outputs['UV'],uv.inputs[0])
    for t in tree.nodes:
        if t.type=='TEX_IMAGE':
            t.image.name=t.image.name.replace('EMF-05','Vesper')
            tree.links.new(uv.outputs[0],t.inputs[0])
    if 'sheet' in studio.args:
        s.camera.data.ortho_scale=.386
        s.camera.data.sensor_fit='HORIZONTAL'
        s.render.resolution_x=1728;s.render.resolution_y=904
        for state in (-1,1):
            alt=material.copy()
            alt.node_tree.nodes['Fire'].inputs[1].default_value[0]=(state+1)/3
            for o in objs:
                du=o.copy();du.data=o.data.copy();du.data.materials[0]=alt
                du.location.x=state*.126
                s.collection.objects.link(du)
        uv.inputs[1].default_value[0]=1/3
    else:
        s.frame_start=1;s.frame_end=3
        for i,name in enumerate(['Intact','Scorched','Spent']):
            s.timeline_markers.new(name,frame=i+1)
            uv.inputs[1].default_value[0]=i/3
            uv.inputs[1].keyframe_insert(data_path='default_value',index=0,frame=i+1)
        s.frame_set(1)
apply()
if 'master' in studio.args:
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            sp=area.spaces.active
            sp.overlay.show_overlays=False;sp.shading.type='MATERIAL'
            sp.clip_start=.0008
            sp.region_3d.view_distance=.318
            sp.region_3d.view_rotation=s.camera.rotation_euler.to_quaternion()
    bpy.ops.file.pack_all()
    s.render.filepath='//build/Vesper.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'Vesper.blend'),compress=True)
    sys.exit(0)
s.render.filepath=str(OUT/(studio.option('id','draft')+'.png'))
bpy.ops.render.render(write_still=True)

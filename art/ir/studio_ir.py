from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).parent.resolve()))
from build import *
import studio
from mathutils import Vector, Euler
from math import radians
studio.OUT=OUT
s=studio.fresh()
objects=create()
if 'pbr' in studio.args:
    for ob in objects:ob['led']=0
    studio.coat(s,objects)
    for kind in ('albedo','orm','normal'):
        bpy.data.images['EMF-05 / '+kind].name='IR-550 / '+kind
    objects[0].data.materials[0].name='IR-550 • yellow ABS / graphite / elastomer'
else:
    for ob in objects:ob['led']=0
    studio.draft(s,objects)
master='master' in studio.args
def setup(s,objects,layout,stage):
    if master:return 1380,1640,.206,(-.233,.132,.38)
    group=objects[0].users_collection[0]
    s.collection.children.unlink(group)
    def pose(x,ry,rx=0,rz=0):
        o=bpy.data.objects.new('Orthographic',None)
        o.instance_type='COLLECTION';o.instance_collection=group
        o.location=(x,0,.098)
        o.rotation_euler=Euler((radians(rx),radians(ry),radians(rz)),'XYZ')
        stage.objects.link(o)
    pose(-.17,0);pose(-.06,90);pose(.026,180);pose(.142,39,12,-12)
    return 1780,850,.406,(0,0,.6)
studio.instances=setup
stage=studio.lighting(s,objects,'master' if master else 'form')
for ob in stage.objects:
    if ob.type=='LIGHT':ob.location.z+=0 if master else .098
    if ob.name=='Paper':ob.location.z=-.077 if master else .036
if master:
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            sp=area.spaces.active
            sp.overlay.show_overlays=False
            sp.shading.type='MATERIAL'
            sp.clip_start=.0008
            sp.region_3d.view_distance=.273
            sp.region_3d.view_rotation=s.camera.rotation_euler.to_quaternion()
    bpy.ops.file.pack_all()
    s.render.filepath='//build/IR-550.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'IR-550.blend'),compress=True)
else:
    s.render.filepath=str(OUT/(studio.option('id','elevation')+'.png'))
    bpy.ops.render.render(write_still=True)

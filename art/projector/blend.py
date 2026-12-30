"""Make a packed Blender file from the game's two projector poses."""
from pathlib import Path
import bpy
from mathutils import Vector

root=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root.parents[1]/'web/assets/l-96.glb'))
standing,folded=[next(o for o in bpy.data.objects if key in o.name) for key in ('standing','folded')]
# Check the case alone. Its side indicators stand proud and the forward
# foot extends beyond the lens when deployed. Z is vertical in Blender.
case=[v.co for v in standing.data.vertices if v.co.z>-.023 and abs(v.co.x)<=.04801]
for axis,extent in [('x',.096),('y',.082)]:
    coords=[getattr(p,axis) for p in case]
    assert abs(max(coords)-min(coords)-extent)<.0001
assert abs(standing.dimensions.z-.098)<.001
scene=bpy.context.scene
for o in (standing,folded):
    for collection in list(o.users_collection):
        collection.objects.unlink(o)
for other in list(bpy.data.scenes):
    if other!=scene:bpy.data.scenes.remove(other)
on=standing.copy()
on.data=standing.data.copy()
for slot in on.material_slots:
    if slot.name not in ('Emitter','Indicator'):continue
    slot.material=slot.material.copy()
    node=next(n for n in slot.material.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    node.inputs['Emission Color'].default_value=(.06,1,.028,1)
    node.inputs['Emission Strength'].default_value=2.2
for sc,o,name in [(scene,standing,'standing'),(bpy.data.scenes.new('Folded'),folded,'folded'),
                  (bpy.data.scenes.new('On'),on,'on')]:
    sc.collection.objects.link(o)
    o.name=sc.name='L-96 • '+name
    o.hide_viewport=False
    o.hide_render=False
    sc.unit_settings.system='METRIC'
    sc.unit_settings.length_unit='MILLIMETERS'
    print(o.name,list(o.dimensions),len(o.data.polygons))
    assert len(sc.objects)==1
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        sp=area.spaces.active
        sp.clip_start=.0001
        sp.overlay.show_overlays=False
        sp.shading.type='SOLID'
        sp.shading.color_type='TEXTURE'
        sp.region_3d.view_distance=.24
        sp.region_3d.view_location=Vector((0,0,-.021))
        sp.region_3d.view_rotation=Vector((-.59,1,-.4)).to_track_quat('-Z','Y')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'L-96.blend'),compress=True)

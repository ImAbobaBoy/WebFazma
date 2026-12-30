"""Build the editable UV light with packed textures, near, distant and on."""
from pathlib import Path
import bpy
from mathutils import Vector

root=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root.parents[1]/'web/assets/uv-365.glb'))
full,world=[next(o for o in bpy.data.objects if key in o.name) for key in ('close','world')]
for obj in [full,world]:
    assert abs(obj.dimensions.z-.148)<.0001
    assert abs(obj.dimensions.y-.040)<.0004
scene=bpy.context.scene
for o in (full,world):
    for collection in list(o.users_collection):
        collection.objects.unlink(o)
for other in list(bpy.data.scenes):
    if other!=scene:bpy.data.scenes.remove(other)
on=full.copy()
on.data=full.data.copy()
for slot in on.material_slots:
    if slot.name not in ('UV array','Pilot'):continue
    slot.material=slot.material.copy()
    node=next(n for n in slot.material.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    node.inputs['Emission Color'].default_value=(.32,.048,1,1)
    node.inputs['Emission Strength'].default_value=2.2
for sc,o,name in [(scene,full,'full'),(bpy.data.scenes.new('World'),world,'world'),
                  (bpy.data.scenes.new('On'),on,'on')]:
    sc.collection.objects.link(o)
    o.name=sc.name='UV-365 • '+name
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
        sp.shading.type='MATERIAL'
        sp.shading.studio_light='studio.exr'
        sp.region_3d.view_distance=.251
        sp.region_3d.view_location=Vector((-.015,0,0))
        sp.region_3d.view_rotation=Vector((.64,1,-.73)).to_track_quat('-Z','Y')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'UV-365.blend'),compress=True)

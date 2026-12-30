"""Run in Blender background mode. Keep both game meshes and pack the maps."""
import bpy
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root.parents[1]/'web/assets/tr-204.glb'))
obs=[o for o in bpy.data.objects if o.type=='MESH']
assert len(obs)==2
hero=next(o for o in obs if 'close' in o.name)
if hero.name not in bpy.context.scene.objects:
    bpy.context.window.scene=next(s for s in bpy.data.scenes if hero.name in s.objects)
for o in obs:
    o.hide_viewport=o!=hero
    o.hide_render=o!=hero
    print(o.name,list(o.dimensions),len(o.data.polygons))
    assert abs(o.dimensions.x-.168)<.00001
for sc in bpy.data.scenes:
    sc.unit_settings.system='METRIC'
    sc.unit_settings.length_unit='MILLIMETERS'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        sp=area.spaces.active
        sp.clip_start=.0001
        sp.overlay.show_overlays=False
        sp.shading.type='SOLID'
        sp.shading.color_type='TEXTURE'
        sp.region_3d.view_distance=.27
        sp.region_3d.view_location=Vector((0,0,.014))
        sp.region_3d.view_rotation=Vector((.4,1,-.28)).to_track_quat('-Z','Y')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'TR-204.blend'),compress=True)

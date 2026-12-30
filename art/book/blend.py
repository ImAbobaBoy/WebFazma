"""Create three independently inspectable poses from the production GLB."""
from pathlib import Path
import bpy
from mathutils import Vector

root=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root.parents[1]/'web/assets/folio.glb'))
closed,opened=[next(o for o in bpy.data.objects if key in o.name) for key in ('closed','open')]
assert abs(closed.dimensions.x-.13)<.001 and abs(opened.dimensions.x-.26)<.001
assert abs(opened.dimensions.z-.18)<.001
scene=bpy.context.scene
for o in (closed,opened):
    for collection in list(o.users_collection):
        collection.objects.unlink(o)
for other in list(bpy.data.scenes):
    if other!=scene:
        bpy.data.scenes.remove(other)
leaf=opened.copy()
leaf.data=opened.data.copy()
for sc,o,name in [(scene,opened,'ink'),(bpy.data.scenes.new('Blank'),leaf,'blank'),
                  (bpy.data.scenes.new('Closed'),closed,'closed')]:
    sc.collection.objects.link(o)
    o.name=sc.name='Folio • '+name
    o.hide_viewport=False
    o.hide_render=False
    sc.unit_settings.system='METRIC'
    sc.unit_settings.length_unit='MILLIMETERS'
    print(o.name,list(o.dimensions),len(o.data.polygons))
    assert len(sc.objects)==1
for point in leaf.data.uv_layers.active.data:
    if point.uv.x<.655 and point.uv.y>.5:
        point.uv.y-=.5
bpy.context.window.scene=scene
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        sp=area.spaces.active
        sp.clip_start=.0001
        sp.overlay.show_overlays=False
        sp.shading.type='SOLID'
        sp.shading.color_type='TEXTURE'
        sp.region_3d.view_distance=.43
        sp.region_3d.view_location=Vector((0,0,0))
        sp.region_3d.view_rotation=Vector((.18,1,-.46)).to_track_quat('-Z','Y')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Folio.blend'),compress=True)

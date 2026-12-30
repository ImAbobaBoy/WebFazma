"""Make a packed, editable glass shaker with full, empty and distant scenes."""
import bmesh
from pathlib import Path
import bpy
from mathutils import Vector

root=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root.parents[1]/'web/assets/salt.glb'))
full,world=[next(o for o in bpy.data.objects if key in o.name) for key in ('close','world')]
for actual,expected in zip(full.dimensions,(.064,.064,.098)):
    assert abs(actual-expected)<.0005
scene=bpy.context.scene
for o in (full,world):
    for collection in list(o.users_collection):
        collection.objects.unlink(o)
for other in list(bpy.data.scenes):
    if other!=scene:bpy.data.scenes.remove(other)
empty=full.copy()
empty.data=full.data.copy()
mesh=bmesh.new()
mesh.from_mesh(empty.data)
salt=empty.data.materials.find('Crystals')
assert salt>=0
bmesh.ops.delete(mesh,geom=[f for f in mesh.faces if f.material_index==salt],context='FACES')
mesh.to_mesh(empty.data)
mesh.free()
assert len(empty.data.polygons)<len(full.data.polygons)
for sc,o,name in [(scene,full,'Full'),(bpy.data.scenes.new('Empty'),empty,'Empty'),
                  (bpy.data.scenes.new('World'),world,'World')]:
    sc.collection.objects.link(o)
    o.name=sc.name='Salt • '+name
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
        sp.region_3d.view_distance=.19
        sp.region_3d.view_location=Vector((0,0,0))
        sp.region_3d.view_rotation=Vector((.59,1,-.4)).to_track_quat('-Z','Y')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Salt.blend'),compress=True)

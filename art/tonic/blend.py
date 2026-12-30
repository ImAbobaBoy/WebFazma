"""Editable close-up, uncapped assembly and lightweight scene in one file."""
import bmesh
from pathlib import Path
import bpy
from mathutils import Vector

root=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root.parents[1]/'web/assets/tonic.glb'))
full,world=[next(o for o in bpy.data.objects if key in o.name) for key in ('close','world')]
for actual,expected in zip(full.dimensions,(.044,.044,.075)):
    assert abs(actual-expected)<.00015
scene=bpy.context.scene
for o in (full,world):
    for collection in list(o.users_collection):
        collection.objects.unlink(o)
for other in list(bpy.data.scenes):
    if other!=scene:bpy.data.scenes.remove(other)
scene.name='Tonic • Closed'
assembly=bpy.data.scenes.new('Tonic • Uncapped')
lod=bpy.data.scenes.new('Tonic • World')
lod.collection.objects.link(world)
world.hide_viewport=False
world.hide_render=False
# Separate the contents and the closure while preserving the original pivots
# of the cap and bottle. Give each tablet its own centre of rotation.
def part(name,materials):
    obj=full.copy()
    obj.data=full.data.copy()
    obj.name=name
    mesh=bmesh.new()
    mesh.from_mesh(obj.data)
    bmesh.ops.delete(mesh,geom=[face for face in mesh.faces if face.material_index not in materials],context='FACES')
    mesh.to_mesh(obj.data)
    mesh.free()
    assert len(obj.data.polygons)>0
    if name.startswith('Tablet'):
        center=sum((v.co for v in obj.data.vertices),Vector())/len(obj.data.vertices)
        for v in obj.data.vertices:v.co-=center
        obj.location=center
    obj.hide_viewport=False
    obj.hide_render=False
    scene.collection.objects.link(obj)
    return obj

part('Amber vial and printed label',{0,12})
cap=part('Closure',{1})
for i in range(10):part('Tablet %02d'%(i+1),{i+2})
for obj in scene.objects:
    if obj!=cap:assembly.collection.objects.link(obj)
loose=cap.copy()
loose.name='Closure lifted'
assembly.collection.objects.link(loose)
loose.location.z=.022
for sc in [scene,assembly,lod]:
    sc.unit_settings.system='METRIC'
    sc.unit_settings.length_unit='MILLIMETERS'
    print(sc.name,len(sc.objects))
assert len(scene.objects)==len(assembly.objects)==12
bpy.data.objects.remove(full,do_unlink=True)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        sp=area.spaces.active
        sp.clip_start=.0001
        sp.overlay.show_overlays=False
        sp.shading.type='MATERIAL'
        sp.shading.studio_light='studio.exr'
        sp.region_3d.view_distance=.152
        sp.region_3d.view_location=Vector((0,0,0))
        sp.region_3d.view_rotation=Vector((.19,1,-.25)).to_track_quat('-Z','Y')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Tonic.blend'),compress=True)

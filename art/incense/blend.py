"""Pack both meshes and an end-of-burn modelling pose for Blender."""
from math import sin
from pathlib import Path
import bpy
from mathutils import Vector

root=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root.parents[1]/'web/assets/incense.glb'))
full,world=[next(o for o in bpy.data.objects if key in o.name) for key in ('close','world')]
assert .146<full.dimensions.z<.15
assert .027<full.dimensions.x<.03
scene=bpy.context.scene
for o in (full,world):
    for collection in list(o.users_collection):
        collection.objects.unlink(o)
for other in list(bpy.data.scenes):
    if other!=scene:bpy.data.scenes.remove(other)
# Material preview of the consumed tips. The game's shader animates this
# transition continuously and adds the moving smoke and incandescent spots.
ash=full.copy()
ash.data=full.data.copy()
ash.name='Ash'
for k,color in [('Carbon',(.018,.014,.012,1)),('Ash',(.19,.168,.146,1))]:
    material=bpy.data.materials.new(name=k)
    material.diffuse_color=color
    material.roughness=.92
    ash.data.materials.append(material)
for vertex in ash.data.vertices:
    p=vertex.co
    loss=min(1.,max(0.,(p.z-.029)/.036))
    p.z-=loss*(.016+.0011*sin(p.x*1256.-p.y*471.))
    p.x*=1.-.078*loss
    p.y*=1.-.078*loss
ash.data.update()
for face in ash.data.polygons:
    x,y,z=face.center
    line=z+.003*sin(x*740-y*360)
    if line>.029:
        face.material_index=len(ash.data.materials)-(1 if line>.055 else 2)
for sc,o,name in [(scene,full,'Fresh'),(bpy.data.scenes.new('Burnt'),ash,'Burnt'),
                  (bpy.data.scenes.new('World'),world,'World')]:
    sc.collection.objects.link(o)
    o.name=sc.name='Incense • '+name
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
        sp.region_3d.view_distance=.245
        sp.region_3d.view_location=Vector((0,0,0))
        sp.region_3d.view_rotation=Vector((.29,1,-.36)).to_track_quat('-Z','Y')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Incense.blend'),compress=True)

"""Run in Blender background mode. Keep both game meshes and pack the maps."""
import bpy
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root.parents[1]/'web/assets/v-124.glb'))
obs=[o for o in bpy.data.objects if o.type=='MESH']
assert len(obs)==2
hero=next(o for o in obs if 'close' in o.name)
if hero.name not in bpy.context.scene.objects:
    bpy.context.window.scene=next(s for s in bpy.data.scenes if hero.name in s.objects)
for o in obs:
    o.hide_viewport=o!=hero
    o.hide_render=o!=hero
    print(o.name,list(o.dimensions),len(o.data.polygons))
    assert abs(o.dimensions.y-.124)<.00001
# Exported meshes share one vertex buffer. Recover the moving part using
# its glTF material slots and keep its pivot in Blender's Z-up coordinates.
bpy.ops.object.select_all(action='DESELECT')
hero.select_set(True)
bpy.context.view_layer.objects.active=hero
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='DESELECT')
bpy.ops.object.mode_set(mode='OBJECT')
for p in hero.data.polygons:
    p.select=hero.material_slots[p.material_index].material.name in ('Hinged panel','Monitor')
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.separate(type='SELECTED')
bpy.ops.object.mode_set(mode='OBJECT')
panel=next(o for o in bpy.context.selected_objects if o!=hero)
panel.name='LCD • 0–90°'
assert 0<len(panel.data.polygons)<len(hero.data.polygons)
bpy.ops.object.select_all(action='DESELECT')
panel.select_set(True)
bpy.context.view_layer.objects.active=panel
bpy.context.scene.cursor.location=(-.0317,.029,0)
bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
bpy.context.scene.cursor.location=(0,0,0)
panel.lock_rotation=(True,True,False)
panel.rotation_euler.z=.082
panel.parent=hero
# The in-game monitor uses a live shader. Leave the glass unlit in Blender.
glass=bpy.data.materials['Monitor']
glass.node_tree.nodes.clear()
bsdf=glass.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
bsdf.inputs['Base Color'].default_value=(.005,.014,.011,1)
bsdf.inputs['Roughness'].default_value=.19
out=glass.node_tree.nodes.new('ShaderNodeOutputMaterial')
out.location.x=340
glass.node_tree.links.new(bsdf.outputs[0],out.inputs[0])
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
        sp.region_3d.view_location=Vector((-.032,0,0))
        sp.region_3d.view_rotation=Vector((.55,1,-.36)).to_track_quat('-Z','Y')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'V-124.blend'),compress=True)

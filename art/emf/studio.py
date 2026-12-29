"""Blender 4.5 – local interchangeable studio and master-file writer."""
import bpy,sys,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent.resolve()))
from mesh import *
from mathutils import Matrix, Euler
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def option(name,default):
    return next((x.split('=',1)[1] for x in args if x.startswith(name+'=')),default)
def srgb(x):
    return (x/255/12.92 if x<10.314 else ((x/255+.055)/1.055)**2.4)
def rgb(r,g,b):
    return tuple(srgb(v) for v in (r,g,b))+(1,)
def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    s.unit_settings.system='METRIC'
    s.unit_settings.length_unit='MILLIMETERS'
    s.render.engine='CYCLES'
    s.cycles.samples=int(option('samples',5))
    s.cycles.max_bounces=4
    s.cycles.diffuse_bounces=2
    s.cycles.glossy_bounces=3
    s.cycles.use_denoising=True
    s.cycles.use_adaptive_sampling=True
    s.cycles.adaptive_threshold=.012
    s.cycles.use_light_tree=True
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGB'
    s.render.film_transparent=False
    s.view_settings.view_transform='AgX'
    s.view_settings.look='AgX - Medium High Contrast'
    s.view_settings.exposure=float(option('ev',-1.23))
    s.world=bpy.data.worlds.new('Studio • charcoal')
    s.world.use_nodes=True
    bg=next(n for n in s.world.node_tree.nodes if n.type=='BACKGROUND')
    bg.inputs[0].default_value=(.82,.85,.96,1)
    bg.inputs[1].default_value=.21
    bpy.context.preferences.filepaths.save_version=0
    return s
def finish(name,base,rough,metal=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    bs.inputs['Base Color'].default_value=rgb(*base)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    m.diffuse_color=rgb(*base)
    return m,bs
stock=[((44,43,47),.56,0),((34,34,37),.65,0),((12,12,13),.79,0),((23,22,23),.74,0),
       ((151,54,49),.5,0),((206,150,44),.5,0),((183,169,157),.24,.94),
       ((134,128,119),.34,.9),((53,47,45),.48,.1),((226,217,198),.55,0),
       ((90,82,73),.46,.86),((82,83,86),.27,.25)]
def indicator(bs,i,s):
    bs.inputs['Coat Weight'].default_value=.46
    bs.inputs['Coat Roughness'].default_value=.18
    bs.inputs['Emission Color'].default_value=(.243,1,.038,1)
    pin=bs.inputs['Emission Strength']
    for frame,value in [(1,0),(i+1,3.8)]:
        pin.default_value=value
        pin.keyframe_insert(data_path='default_value',frame=frame,group='LED %d'%i)
    if bs.id_data.animation_data and bs.id_data.animation_data.action:
        for c in bs.id_data.animation_data.action.fcurves:
            for k in c.keyframe_points:k.interpolation='CONSTANT'
def draft(s,objects):
    mats=[finish('Stock %d'%i,*spec)[0] for i,spec in enumerate(stock)]
    for ob in objects:
        if ob['led']:
            lamp,node=finish('Lens %d'%ob['led'],*stock[LENS])
            indicator(node,ob['led'],s)
            ob.data.materials.append(lamp)
        else:
            for mat in mats:ob.data.materials.append(mat)
            for p in ob.data.polygons:p.material_index=ob.data.attributes['Finish'].data[p.index].value

# Treatment

def coat(s,objects):
    maps=[]
    for kind in ['albedo','orm','normal']:
        image=bpy.data.images.load(str(OUT/(kind+'.png')),check_existing=True)
        if kind!='albedo':image.colorspace_settings.name='Non-Color'
        image.name='EMF-05 / '+kind
        maps.append(image)
    def graphed(index):
        if index:
            mat,bs=finish('LED_%d'%index,*stock[LENS])
        else:
            mat,bs=finish('EMF-05 • Worn ABS / pads / turned steel',*stock[ABS])
        bs.inputs['Specular IOR Level'].default_value=.35 if not index else .52
        tree=mat.node_tree
        def node(kind,x,y,label):
            n=tree.nodes.new(kind)
            n.location=(x,y)
            n.label=label
            return n
        link=tree.links.new
        sockets=[]
        for j,im in enumerate(maps):
            t=node('ShaderNodeTexImage',-920,412-345*j,['Colour · sRGB','AO / Roughness / Metallic','Normal · +Y'][j])
            t.image=im
            sockets.append(t.outputs[0])
        split=node('ShaderNodeSeparateColor',-553,31,'Channels')
        link(sockets[1],split.inputs[0])
        link(split.outputs[1],bs.inputs['Roughness'])
        link(split.outputs[2],bs.inputs['Metallic'])
        mult=node('ShaderNodeMixRGB',-298,307,'Recess tint')
        mult.blend_type='MULTIPLY'
        mult.inputs[0].default_value=.52
        link(sockets[0],mult.inputs[1])
        link(split.outputs[0],mult.inputs[2])
        link(mult.outputs[0],bs.inputs['Base Color'])
        norm=node('ShaderNodeNormalMap',-315,-233,'ABS stipple and chips')
        norm.inputs[0].default_value=.73
        link(sockets[2],norm.inputs[1])
        link(norm.outputs[0],bs.inputs['Normal'])
        if index:
            indicator(bs,index,s)
            geom=node('ShaderNodeNewGeometry',-952,-646,'Lens normals')
            dot=node('ShaderNodeVectorMath',-689,-624,'Viewing angle')
            dot.operation='DOT_PRODUCT'
            link(geom.outputs['Normal'],dot.inputs[0])
            link(geom.outputs['Incoming'],dot.inputs[1])
            ramp=node('ShaderNodeValToRGB',-457,-648,'Green diffuser')
            ramp.color_ramp.interpolation='EASE'
            stops=ramp.color_ramp.elements
            stops[0].color=(.001,.098,.0001,1)
            stops[1].color=(1.25,2.25,.48,1)
            stops.new(.52).color=(.02,1.03,.001,1)
            stops.new(.86).color=(.175,1.63,.008,1)
            link(dot.outputs['Value'],ramp.inputs[0])
            link(ramp.outputs[0],bs.inputs['Emission Color'])
        return mat
    standard=graphed(0)
    for o in objects:
        i=o['led']
        o.data.materials.append(graphed(i) if i else standard)

def save(s,models):
    group=models[0].users_collection[0]
    group['Length_mm']=145.065
    group['Meter']='LED_1 to LED_5. Frame 1 is off. Frames 2–6 light the row progressively.'
    root=bpy.data.objects.new('EMF-05',None)
    group.objects.link(root)
    root.empty_display_size=.01
    for obj in models:
        p=sum((v.co for v in obj.data.vertices),Vector())/len(obj.data.vertices)
        if obj.name.startswith('11 '):p=Vector(pos((-40.5,172.5,platez(-40.5,172.5)+8.57)))
        obj.data.transform(Matrix.Translation(-p))
        obj.location=p
        obj.parent=root
    rotation=Euler((radians(-12),radians(-29),radians(-25)),'XYZ').to_quaternion().inverted()
    s.camera.rotation_euler=rotation.to_euler()
    s.camera.location=rotation@Vector((0,0,.395))
    s.camera.data.sensor_height=36
    s.camera.data.lens=74
    s.render.resolution_x=1360
    s.render.resolution_y=1700
    s.cycles.samples=36
    s.render.filepath='//EMF-05-render.png'
    for area in bpy.context.screen.areas:
        if area.type!='VIEW_3D':continue
        sp=area.spaces.active
        sp.overlay.show_overlays=False
        sp.shading.type='MATERIAL'
        sp.shading.studio_light='studio.exr'
        sp.shading.studiolight_rotate_z=1.1
        sp.shading.studiolight_background_alpha=0
        sp.clip_start=.0008
        sp.clip_end=8
        sp.region_3d.view_distance=.252
        sp.region_3d.view_location=(0,0,0)
        sp.region_3d.view_rotation=rotation
    bpy.context.view_layer.objects.active=models[0]
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'EMF-05.blend'),compress=True)

def light(collection,name,loc,target,w,h,power,color):
    data=bpy.data.lights.new(name,'AREA')
    data.shape='RECTANGLE'
    data.size=w
    data.size_y=h
    data.energy=power
    data.color=color
    obj=bpy.data.objects.new(name,data)
    collection.objects.link(obj)
    obj.location=loc
    obj.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    return obj
def instances(s,objects,layout,stage):
    group=objects[0].users_collection[0]
    if layout=='master':
        return (1200,1520,.194,(.122,.051,.35))
    s.collection.children.unlink(group)
    def pose(name,x,y,z,rx,ry,rz):
        ins=bpy.data.objects.new(name,None)
        ins.instance_type='COLLECTION'
        ins.instance_collection=group
        ins.location=(x,y,z)
        ins.rotation_mode='QUATERNION'
        ins.rotation_quaternion=Euler(tuple(radians(v) for v in (rx,ry,rz)),'XYZ').to_quaternion()
        stage.objects.link(ins)
    if layout=='form':
        pose('Front',-.137,0,0,0,0,0)
        pose('Elevation',-.062,0,0,0,90,0)
        pose('Back',.012,0,0,0,180,0)
        pose('Three-quarter',.115,0,.016,-8,-30,-28)
        return (1700,800,.377,(0,0,.6))
    if layout=='hero':
        pose('Hero',0,-.002,.015,-15,-28,-26)
        return (1400,1700,.147,(0,0,.4))
    if layout=='detail':
        pose('Head',0,-.041,.007,-6,-22,-26)
        return (1350,1060,.114,(0,0,.32))
    if layout=='reverse':
        pose('Service',0,0,.007,8,147,19)
        return (1170,1600,.14,(0,0,.36))
    if layout=='angle':
        pose('Perspective',-.062,0,.012,-13,-30,-26)
        pose('Rear',.065,0,.01,8,138,20)
        return (1660,1180,.264,(0,0,.5))
    raise RuntimeError(layout)
def lighting(s,objects,layout):
    stage=bpy.data.collections.new('Studio • presentation only')
    s.collection.children.link(stage)
    w,h,scale,cam=instances(s,objects,layout,stage)
    s.render.resolution_x=int(w*float(option('scale',1)))
    s.render.resolution_y=int(h*float(option('scale',1)))
    data=bpy.data.cameras.new('Product • 92 mm')
    camera=bpy.data.objects.new('Product',data)
    stage.objects.link(camera)
    camera.location=cam
    camera.rotation_euler=Euler((0,0,0)) if cam[0]==0 else (-Vector(cam)).to_track_quat('-Z','Y').to_euler()
    data.clip_start=.001
    data.clip_end=8
    if layout in ('form','angle'):
        data.type='ORTHO'
        data.ortho_scale=scale
    else:
        data.lens=36*Vector(cam).length/scale
        data.sensor_fit='VERTICAL' if h>w else 'HORIZONTAL'
        if layout=='hero':data.lens*=.79
        if layout=='reverse':data.lens*=.725
    s.camera=camera
    s.use_nodes=True
    tree=s.node_tree
    source=next(n for n in tree.nodes if n.type=='R_LAYERS')
    output=next(n for n in tree.nodes if n.type=='COMPOSITE')
    glare=tree.nodes.new('CompositorNodeGlare')
    glare.glare_type='FOG_GLOW'
    glare.quality='HIGH'
    glare.inputs['Threshold'].default_value=1.84
    glare.inputs['Size'].default_value=.32
    glare.inputs['Strength'].default_value=.62
    glare.inputs['Saturation'].default_value=1.22
    glare.location=(38,206)
    output.location=(390,206)
    tree.links.new(source.outputs[0],glare.inputs[0])
    tree.links.new(glare.outputs[0],output.inputs[0])
    light(stage,'Key · linen',(-.144,.194,.271),(0,.03,0),.269,.096,2.1,(1,.933,.87))
    light(stage,'Right strip',(.228,.052,.09),(0,.035,0),.041,.308,1.21,(.81,.881,1))
    light(stage,'Hairline',(.008,.188,-.009),(0,.018,0),.272,.031,1.35,(1,.88,.737))
    light(stage,'Fill',(-.238,-.043,.08),(0,0,0),.049,.276,.56,(.88,.925,1))
    light(stage,'Silver card',(.024,-.216,.177),(0,0,0),.16,.045,.32,(1,.89,.82))
    if layout in ('master','hero','angle','form','reverse','detail'):
        back=bpy.data.meshes.new('Paper')
        floor={'form':-.03,'master':-.023}.get(layout,-.043)
        back.from_pydata([(-2,-2,floor),(2,-2,floor),(2,2,floor),(-2,2,floor)],[],[(0,1,2,3)])
        bg=bpy.data.objects.new('Paper',back)
        stage.objects.link(bg)
        paper,node=finish('Graphite paper',(42,42,44),.92)
        node.inputs['Specular IOR Level'].default_value=.09
        back.materials.append(paper)
    if layout=='master':stage.hide_viewport=True
    return stage

def main():
    s=fresh()
    models=create()
    if 'pbr' in args:coat(s,models)
    else:draft(s,models)
    s.frame_start=1
    s.frame_end=6
    for level in range(6):s.timeline_markers.new('EMF '+str(level) if level else 'OFF',frame=level+1)
    s.frame_set(1+int(option('level',0)))
    layout=option('layout','form')
    lighting(s,models,layout)
    if layout=='master':
        save(s,models)
    else:
        s.render.filepath=str(OUT/(option('id',layout)+'.png'))
        bpy.ops.render.render(write_still=True)
if __name__=='__main__':main()

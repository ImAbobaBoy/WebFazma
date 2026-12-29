"""Export an editable glTF 2.0 file and the lossless 4K set.

Run pack.mjs afterwards to derive the production asset with two LODs.
No Blender, glTF add-on or transcoder runs on the game server.
"""
import json,struct,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent.resolve()))
from mesh import *

class GLB:
    def __init__(self):
        self.buf=bytearray()
        self.g=dict(asset={'version':'2.0','generator':'Zaton / EMF-05'},scene=0,
                    scenes=[],nodes=[],meshes=[],materials=[],textures=[],images=[],
                    bufferViews=[],accessors=[],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)])
        for name in ['albedo','orm','normal']:
            data=(OUT/(name+'.png')).read_bytes()
            i=self.append('images',dict(name='EMF '+name,bufferView=self.view(data),mimeType='image/png'))
            self.append('textures',dict(source=i,sampler=0))
        for i in range(6):
            name='LED_%d'%i if i else 'EMF-05 / worn field instrument'
            self.append('materials',dict(name=name,extras={'channel':i},
                pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=1)),
                normalTexture=dict(index=2,scale=.73),occlusionTexture=dict(index=1,strength=.65),
                emissiveFactor=[0,0,0]))
    def append(self,which,data):
        n=len(self.g[which])
        self.g[which].append(data)
        return n
    def view(self,data,target=0):
        self.buf.extend(b'\x00'*(-len(self.buf)%4))
        v=dict(buffer=0,byteOffset=len(self.buf),byteLength=len(data))
        if target:v['target']=target
        self.buf.extend(data)
        return self.append('bufferViews',v)
    def stream(self,array,position=False,indices=False,normalized=False):
        count=len(array)
        kind='SCALAR' if array.ndim==1 else 'VEC'+str(array.shape[1])
        code={np.dtype('float32'):5126,np.dtype('uint16'):5123}[array.dtype]
        view=self.view(array.tobytes(),34963 if indices else 34962)
        acc=dict(bufferView=view,count=count,type=kind,componentType=code)
        if position:acc.update(min=array.min(0).tolist(),max=array.max(0).tolist())
        if normalized:acc.update(normalized=True)
        return self.append('accessors',acc)
    def node(self,name,source):
        points,index,slot=nodes(source)
        assert len(points)<65536
        attrib=dict(POSITION=self.stream(points[:,:3],position=True),NORMAL=self.stream(points[:,3:6]),
                    TANGENT=self.stream(points[:,8:12]),TEXCOORD_0=self.stream(points[:,6:8]))
        element=self.stream(index.astype(np.uint16),indices=True)
        prim=dict(attributes=attrib,indices=element,material=slot,mode=4)
        mesh=self.append('meshes',dict(name=name,primitives=[prim]))
        return self.append('nodes',dict(name=name,mesh=mesh))
    def write(self,path):
        self.buf.extend(b'\x00'*(-len(self.buf)%4))
        self.g['buffers']=[dict(byteLength=len(self.buf))]
        s=json.dumps(self.g,separators=(',',':'),ensure_ascii=False).encode()
        s+=b' '*(-len(s)%4)
        blob=struct.pack('<4sIIII',b'glTF',2,28+len(s)+len(self.buf),len(s),0x4e4f534a)+s+struct.pack('<II',len(self.buf),0x004e4942)+self.buf
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(blob)
        print(path.name,len(blob),'bytes')

def nodes(obj):
    # +Y from the handle to the lamps. +Z points out through the front face.
    me=obj.data
    me.calc_tangents(uvmap='Atlas')
    uv=me.uv_layers.active.data
    verts={};idx=[]
    for tri in me.loop_triangles:
        for i in tri.loops:
            l=me.loops[i]
            p=me.vertices[l.vertex_index].co
            u,v=uv[i].uv
            # At the silhouette of a projected casting MikkTSpace can
            # return a null tangent. Supply a unit basis on that loop.
            tangent=l.tangent if l.tangent.length_squared>.9 else l.normal.orthogonal().normalized()
            packed=(*p,*l.normal,u,1-v,*tangent,l.bitangent_sign or 1.)
            idx.append(verts.setdefault(packed,len(verts)))
    data=np.array(list(verts),np.float32)
    for start in [3,8]:
        norms=data[:,start:start+3]
        assert np.min(np.linalg.norm(norms,axis=1))>.95,obj.name
    return data,np.array(idx,np.int32),obj['led']

def run():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    models=create()
    full=GLB()
    entries=[full.node(o.name,o) for o in models]
    full.append('scenes',dict(nodes=entries,name='EMF-05'))
    full.write(ROOT/'EMF-05.glb')
if __name__=='__main__':run()

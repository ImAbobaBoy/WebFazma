import fs from 'node:fs';
import {createRequire} from 'node:module';
import {generate} from './model.mjs';
const validator=createRequire(new URL('../emf/package.json',import.meta.url))('gltf-validator');
const bin=[],g={asset:{version:'2.0',generator:'Zaton / TR-204'},scene:0,materials:[],scenes:[],nodes:[],meshes:[],accessors:[],bufferViews:[],textures:[],images:[]};
let size=0;
function push(a,target){
 const bytes=Buffer.from(a.buffer,a.byteOffset,a.byteLength);
 const view=g.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,target})-1;
 const pad=(4-size%4-bytes.length%4)%4;
 bin.push(bytes,Buffer.alloc(pad));size+=bytes.length+pad;
 return view;
}
function stream(a,type,meta={}){
 const width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[type];
 return g.accessors.push({bufferView:push(a,width===1?34963:34962),componentType:a instanceof Float32Array?5126:5123,
    type,count:a.length/width,...meta})-1;
}
for(const name of ['albedo','orm','normal']){
 const image=fs.readFileSync(new URL('./build/'+name+'.jpg',import.meta.url));
 g.textures.push({source:g.images.length});
 g.images.push({mimeType:'image/jpeg',name:'TR-204 '+name,bufferView:push(image)});
}
for(const name of ['Tesseron TR-204','Dial','Power','Pilot']){
 g.materials.push({name,extras:{channel:g.materials.length},pbrMetallicRoughness:{baseColorTexture:{index:0},metallicRoughnessTexture:{index:1}},
  occlusionTexture:{index:1},normalTexture:{index:2,scale:.69}});
}
for(const far of [false,true]){
 const {geo,groups}=generate(far);
 geo.computeBoundingBox();
 const {position,normal,tangent,uv}=geo.attributes;
 const name=far?'TR-204 world':'TR-204 close';
 const attributes={POSITION:stream(position.array,'VEC3',{min:geo.boundingBox.min.toArray(),max:geo.boundingBox.max.toArray()}),
  NORMAL:stream(normal.array,'VEC3'),TANGENT:stream(tangent.array,'VEC4'),
  TEXCOORD_0:stream(Uint16Array.from(uv.array,v=>Math.round(v*65535)),'VEC2',{normalized:true})};
 const primitives=groups.map((indices,material)=>({attributes,indices:stream(Uint16Array.from(indices),'SCALAR'),material}));
 const node=g.nodes.push({name,mesh:g.meshes.push({name,primitives})-1})-1;
 g.scenes.push({name,nodes:[node]});
 console.log(name,position.count,'vertices',geo.index.count/3,'triangles');
}
g.buffers=[{byteLength:size}];
const raw=Buffer.from(JSON.stringify(g)),json=Buffer.alloc(Math.ceil(raw.length/4)*4,32);raw.copy(json);
const header=Buffer.alloc(20),payload=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+size,8);
header.writeUInt32LE(json.length,12);header.write('JSON',16);
payload.writeUInt32LE(size);payload.write('BIN',4);
const result=Buffer.concat([header,json,payload,...bin]);
const {issues}=await validator.validateBytes(new Uint8Array(result),{maxIssues:6});
console.log(result.length,issues.numErrors,issues.numWarnings);
if(issues.numErrors||issues.numWarnings)throw Error(JSON.stringify(issues.messages));
fs.writeFileSync(new URL('../../web/assets/tr-204.glb',import.meta.url),result);

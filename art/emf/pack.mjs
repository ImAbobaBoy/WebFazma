// Compile a compact glTF 2.0 with near and distant scenes sharing the maps.
// Only the authoring machine needs meshoptimizer and the Khronos validator.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {MeshoptSimplifier as simplify,MeshoptEncoder as encoder} from 'meshoptimizer';
import validator from 'gltf-validator';

const ir=process.argv.includes('--ir');
const cross=process.argv.includes('--cross');
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),cross?'../cross':ir?'../ir':'.');
const file=fs.readFileSync(path.join(dir,cross?'Vesper.glb':ir?'IR-550.glb':'EMF-05.glb'));
const end=20+file.readUInt32LE(12);
const src=JSON.parse(file.subarray(20,end));
const bin=file.byteOffset+end+8;
const width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function read(i){
 const a=src.accessors[i],b=src.bufferViews[a.bufferView];
 const T=a.componentType===5126?Float32Array:Uint16Array;
 return new T(file.buffer,bin+(b.byteOffset||0)+(a.byteOffset||0),a.count*width[a.type]);
}
async function check(bytes,label){
 const {issues}=await validator.validateBytes(new Uint8Array(bytes),{maxIssues:12});
 const {numWarnings,numErrors,messages}=issues;
 console.log(label,numErrors,'errors',numWarnings,'warnings');
 assert(!numWarnings&&!numErrors,JSON.stringify(messages));
}
await check(file,'Source');
await Promise.all([simplify.ready,encoder.ready]);
const g={asset:src.asset,scene:0,materials:src.materials,textures:src.textures,samplers:src.samplers,
 scenes:[],images:[],nodes:[],meshes:[],accessors:[],bufferViews:[]};
if(!ir&&!cross)g.materials.push({...src.materials[0],name:'Power cap',extras:{channel:6}});
let size=0;
const chunks=[];
function append(a,kind){
 const bytes=Buffer.from(a.buffer,a.byteOffset,a.byteLength);
 const pad=(4-size%4)%4;
 if(pad)chunks.push(Buffer.alloc(pad));
 size+=pad;
 const view=g.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,target:kind})-1;
 chunks.push(bytes);size+=bytes.length;
 return view;
}
function stream(a,type,extra={}){
 return g.accessors.push({bufferView:append(a,type==='SCALAR'?34963:34962),componentType:a instanceof Float32Array?5126:5123,
    type,count:a.length/width[type],...extra})-1;
}
for(const name of ['albedo','orm','normal']){
 const image=fs.readFileSync(path.join(dir,'build',name+'.jpg'));
 g.images.push({mimeType:'image/jpeg',name:(cross?'Vesper ':ir?'IR ':'EMF ')+name,bufferView:append(image)});
}
function detail(far){
 const inputs={POSITION:[],NORMAL:[],TEXCOORD_0:[],TANGENT:[]};
 const batches=g.materials.map(()=>[]);
 let peak=0;
 for(const {mesh,name} of src.nodes){
  const n=name.slice(0,2);
  if(cross&&far&&(name.startsWith('Palmettes')||name.startsWith('Pin')))continue;
  if(far&&(n==='17'||name.startsWith('02.1')))continue;
  const {attributes,indices,material}=src.meshes[mesh].primitives[0];
  const idx=Uint32Array.from(read(indices)),a=Object.fromEntries(Object.entries(attributes).map(([k,v])=>[k,read(v)]));
  const pos=a.POSITION,norm=a.NORMAL,tex=a.TEXCOORD_0,count=pos.length/3,aux=new Float32Array(count*5);
  for(let i=0;i<count;i++)aux.set([norm[3*i],norm[3*i+1],norm[3*i+2],tex[2*i],tex[2*i+1]],5*i);
  const machined=['11','13','15','08'].includes(n);
  const ratio=cross?(far?(material?.065:.128):(material?.34:.41)):
   ir?(far?.14:material?.75:.54):far?(material ? .09 : machined ? .185 : .112):(material ? .33 : machined ? .55 : .39);
  const tris=Math.max(far?16:36,Math.floor(idx.length/3*ratio));
  const [optimized,error]=simplify.simplifyWithAttributes(idx,pos,3,aux,5,[.41,.41,.41,1.15,1.15],
   null,3*tris,far?.28:.06,['PreserveFolds']);
  peak=Math.max(peak,error*simplify.getScale(pos,3));
  const base=inputs.POSITION.length/3,remap=new Map();
  for(let v of optimized){
   if(!remap.has(v)){
    remap.set(v,base+remap.size);
    for(const [k,buffer] of Object.entries(a)){
     const stride=buffer.length/count;
     for(let j=0;j<stride;j++)inputs[k].push(buffer[v*stride+j]);
    }
   }
   batches[n==='13'?6:material].push(remap.get(v));
  }
 }
 const count=inputs.POSITION.length/3;
 assert(count<65536);
 const min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity);
 inputs.POSITION.forEach((v,i)=>{min[i%3]=Math.min(min[i%3],v);max[i%3]=Math.max(max[i%3],v)});
 const attributes={POSITION:stream(Float32Array.from(inputs.POSITION),'VEC3',{min,max}),
   NORMAL:stream(Float32Array.from(inputs.NORMAL),'VEC3'),
   TEXCOORD_0:stream(Uint16Array.from(inputs.TEXCOORD_0,v=>Math.round(v*65535)),'VEC2',{normalized:true}),
   TANGENT:stream(Float32Array.from(inputs.TANGENT),'VEC4')};
 let total=0;
 const primitives=batches.map((b,material)=>{
  assert(b.length>0&&b.length%3===0);
  total+=b.length/3;
  const idx=Uint32Array.from(b);
  // Only reorder whole triangles. Indices must stay shared between the batches.
  const sorted=encoder.reorderMesh(idx,true,false);
  const inverse=new Uint32Array(sorted[1]);
  sorted[0].forEach((v,i)=>{if(v<inverse.length)inverse[v]=i});
  const indices=stream(Uint16Array.from(idx,v=>inverse[v]),'SCALAR');
  return {attributes,indices,material,mode:4};
 });
 const name=far?'World':'Hand';
 const mesh=g.meshes.push({name,primitives})-1;
 const node=g.nodes.push({name,mesh})-1;
 g.scenes.push({name,nodes:[node]});
 console.log(name,total,'triangles,',count,'vertices, weighted simplification error',peak.toFixed(5));
}
detail(false);detail(true);
const binary=Buffer.concat(chunks,Math.ceil(size/4)*4);
g.buffers=[{byteLength:binary.length}];
const raw=Buffer.from(JSON.stringify(g)),json=Buffer.alloc(Math.ceil(raw.length/4)*4,32);
raw.copy(json);
const header=Buffer.alloc(20),payload=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+binary.length,8);
header.writeUInt32LE(json.length,12);header.write('JSON',16);
payload.writeUInt32LE(binary.length);payload.write('BIN\0',4);
const result=Buffer.concat([header,json,payload,binary]);
await check(result,'Game');
const out=path.join(dir,'../../web/assets');
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,cross?'vesper.glb':ir?'ir-550.glb':'emf-05.glb'),result);
console.log(result.length,'bytes');

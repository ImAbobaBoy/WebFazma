import * as T from './vendor/three.js';

// Reader for our two authored, non-interleaved glTF scenes. Each scene uses
// the same vertex streams for the case, the five lenses and the power key.
// Joining their index buffers allows all seven pieces to draw in one call.
export async function decodeMeter(bytes){
 const file=new DataView(bytes);
 if(file.getUint32(0,true)!==0x46546c67||file.getUint32(4,true)!==2||file.getUint32(8,true)!==bytes.byteLength)
  throw new Error('Invalid EMF-05 glTF');
 const length=file.getUint32(12,true),offset=28+length;
 const data=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)));
 function slice(index){
  const v=data.bufferViews[index];
  return new Uint8Array(bytes,offset+(v.byteOffset||0),v.byteLength);
 }
 function attribute(index){
  const a=data.accessors[index],v=slice(a.bufferView);
  const Typed=a.componentType===5126?Float32Array:Uint16Array;
  const n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
  return new T.BufferAttribute(new Typed(bytes,v.byteOffset+(a.byteOffset||0),a.count*n),n,!!a.normalized);
 }
 const maps=await Promise.all(data.images.map(async(image,i)=>{
  const bitmap=await createImageBitmap(new Blob([slice(image.bufferView)],{type:image.mimeType}),
   {colorSpaceConversion:'none',premultiplyAlpha:'none'});
  const map=new T.Texture(bitmap);
  map.flipY=false;map.anisotropy=4;
  if(i===0)map.colorSpace=T.SRGBColorSpace;
  map.needsUpdate=true;
  return map;
 }));
 const geometry=data.scenes.map(({nodes})=>{
  const {primitives}=data.meshes[data.nodes[nodes[0]].mesh];
  const geo=new T.BufferGeometry(),a=primitives[0].attributes;
  for(const [key,name] of Object.entries({POSITION:'position',NORMAL:'normal',TANGENT:'tangent',TEXCOORD_0:'uv'})){
   geo.setAttribute(name,attribute(a[key]));
  }
  const channels=new Uint8Array(geo.attributes.position.count);
  const count=primitives.reduce((n,p)=>n+data.accessors[p.indices].count,0);
  const indices=new Uint16Array(count);
  let from=0;
  for(const p of primitives){
   const index=attribute(p.indices).array,channel=data.materials[p.material].extras.channel;
   indices.set(index,from);from+=index.length;
   for(const v of index)channels[v]=channel;
  }
  geo.setIndex(new T.BufferAttribute(indices,1));
  geo.setAttribute('channel',new T.BufferAttribute(channels,1));
  geo.computeBoundingSphere();
  return geo;
 });
 return {geometry,maps};
}

const vertexShader=`
 attribute vec4 tangent;
 attribute float channel;
 uniform float press;
 varying vec2 coord;
 varying vec3 localPos,viewPos,viewNormal;
 varying vec4 viewTangent;
 varying float part;
 void main(){
  part=channel;
  coord=uv;
  localPos=position;
  localPos.z-=step(5.5,channel)*press*.00167;
  vec4 v=modelViewMatrix*vec4(localPos,1.);
  viewPos=v.xyz;
  viewNormal=normalMatrix*normal;
  viewTangent=vec4(normalMatrix*tangent.xyz,tangent.w);
  gl_Position=projectionMatrix*v;
 }
`;

// A small local reflection rig. Brushed hardware, smoked acrylic and the
// diffuse housing respond differently as the operator walks and turns.
const fragmentShader=`
 uniform sampler2D finishMap,ormMap,grainMap;
 uniform float level,illumination,night,swing;
 varying vec2 coord;
 varying vec3 localPos,viewPos,viewNormal;
 varying vec4 viewTangent;
 varying float part;
 float sat(float x){return clamp(x,0.,1.);}
 float strip(vec3 r,vec3 axis,float span,float rough){
  float w=span+rough*rough*.71;
  float t=dot(r,axis);
  return smoothstep(1.-w,1.-w*.085,t)*span/w;
 }
 void main(){
  vec3 A=texture2D(finishMap,coord).rgb;
  vec3 orm=texture2D(ormMap,coord).rgb;
  float ao=mix(.28,1.,orm.r),rough=clamp(orm.g,.15,.96),metal=orm.b;
  vec3 D=texture2D(grainMap,coord).rgb*2.-1.;
  vec3 base=normalize(viewNormal);
  vec3 T=normalize(viewTangent.xyz-base*dot(viewTangent.xyz,base));
  vec3 B=cross(base,T)*viewTangent.w;
  vec3 N=normalize(mat3(T,B,base)*vec3(.69*D.xy,max(D.z,.2)));
  vec3 V=normalize(-viewPos),R=reflect(-V,N);
  vec3 key=normalize(vec3(-.66+swing,.72,.95));
  float nv=sat(dot(N,V));
  float side=1.-nv;
  vec3 F=mix(vec3(.032),A,metal);
  F+=(1.-F)*side*side*side*side*side*(1.-rough*.62);
  float soft=strip(R,key,.139,rough);
  float edge=strip(R,normalize(vec3(.98,.25,.06)),.089,rough);
  float upper=strip(R,normalize(vec3(.01,.95,-.47)),.155,rough);
  float small=strip(R,normalize(vec3(.27+swing,-.42,1.)),.021,rough);
  vec3 sky=mix(vec3(.028,.024,.021),vec3(.119,.135,.16),R.y*.5+.5);
  vec3 refl=sky+soft*vec3(2.4,2.25,2.1)+edge*vec3(1.47,1.79,2.14)+upper*vec3(2.9,2.62,2.26)+small*vec3(1.45);
  vec3 ambient=vec3(.274,.285,.32)+.86*sat(dot(key,N))*vec3(1.,.945,.862)+.23*max(N.x,0.)*vec3(.72,.86,1.);
  vec3 c=(A*ambient*(1.-metal*.92)+F*refl)*illumination*ao;
  if(level>.5){
   // The wells and nearby housing catch a little green light, even with
   // the flashlight switched off. Positions are in metres, local to the mesh.
   float j=clamp(floor(localPos.x/.00969+2.5),0.,level-1.)-2.;
   vec3 led=vec3(.00969*j,.06049-.00032*j*j,.01603-.000355*j*j);
   vec3 v=(localPos-led)*100.;
   float glow=exp(-dot(v,v)*2.65);
   c+=vec3(.041,.248,.007)*glow*ao*(.44+.56*nv);
   if(part>.5&&part<level+.5){
    float core=smoothstep(.57,1.,nv);
    vec3 shine=mix(vec3(.077,.73,.011),vec3(.81,1.5,.25),core);
    c+=shine*(.68+.46*nv);
   }
  }
  c=mix(c,dot(c,vec3(.262,.644,.094))*vec3(.64,1.25,.84),night);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }
`;
export function meterMesh(asset,detail=0){
 const [finish,orm,grain]=asset.maps;
 const m=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
  finishMap:{value:finish},ormMap:{value:orm},grainMap:{value:grain},
  illumination:{value:1},night:{value:0},swing:{value:0},
  level:{value:0},press:{value:0}
 }});
 const meter=new T.Mesh(asset.geometry[detail],m);
 meter.name='EMF-05';
 return meter;
}
const pose=-Math.PI*.5+.068;
import {makeGrip} from './grip.mjs';
const worldScale=2.69;
// The measurement in the asset is 145 mm. On the station, all tools have
// larger interaction proxies. Rest on both ends of the sloped battery cover.
function standHeight(geometry){
 const points=geometry.attributes.position;
 let bottom=0;
 for(let i=0;i<points.count;i++){
  const y=points.getY(i)*Math.cos(pose)-points.getZ(i)*Math.sin(pose);
  bottom=Math.min(bottom,y);
 }
 return .0008-worldScale*bottom;
}
// A soft footprint follows the shoulder and the taper. It stays on the
// receiving surface and is disabled in flight.
function softContact(){
 const mesh=new T.Mesh(new T.PlaneGeometry(.325,.555),new T.ShaderMaterial({
  depthWrite:false,transparent:true,
  vertexShader:`
   varying vec2 at;
   void main(){
    at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 at;
   void main(){
    float width=.043+.014*smoothstep(-.19,0.,at.y)+.025*smoothstep(-.019,.063,at.y);
    vec2 delta=abs(at+vec2(.004,.004))-vec2(width,.191)+.017;
    float d=length(max(delta,0.))+min(max(delta.x,delta.y),0.)-.017;
    float tight=1.-smoothstep(-.012,.013,d);
    float spread=1.-smoothstep(-.014,.067,d);
    gl_FragColor=vec4(0.,0.,0.,.42*tight+.44*spread);
   }`
 }));
 mesh.rotation.x=-Math.PI*.5;mesh.name='emf-contact';
 return mesh;
}
async function loadAsset(){
 const address=new URL('./assets/emf-05.glb',import.meta.url);
 const res=await fetch(address);
 if(!res.ok)throw Error('EMF-05 '+res.status);
 return decodeMeter(await res.arrayBuffer());
}
export class MeterKit{
 constructor(){
  this.scene=new T.Scene();
  this.camera=new T.PerspectiveCamera(33,1,.04,1.4);
  this.ready=loadAsset().catch(()=>loadAsset()).then(asset=>{
   this.asset=asset;this.hand=meterMesh(asset);
   this.hand.add(makeGrip(this.hand.material.uniforms.illumination,asset.maps[2]));
   this.scene.add(this.hand);
   this.height=standHeight(asset.geometry[0]);
   this.contact=softContact();
   return true;
  }).catch(err=>{console.warn('EMF-05',err);return false});
 }
 prop(){
  const m=meterMesh(this.asset,1);
  m.userData.meter=true;
  const group=new T.Group();
  group.add(m);
  return group;
 }
 rest(group,item,fail,distance,zoom){
  const m=group.children[0];
  if(!group.children[1])group.add(this.contact.clone());
  const shadow=group.children[1];
  shadow.visible=!item.flight;
  const ground=item.state==='table'?0:item.z>5&&Math.abs(item.x)<1.29 ? .006 : .001;
  shadow.position.y=ground+.0006;
  const close=distance<(zoom?2.36:1.28);
  m.geometry=this.asset.geometry[close?0:1];
  m.rotation.x=pose;
  m.position.y=this.height+ground;
  m.scale.setScalar(worldScale);
  m.material.uniforms.level.value=item.on&&!fail?item.level||1:0;
 }
 carried(body,emf,crouch){
  let group=body.userData.emitter;
  if(group)group.visible=false;
  if(emf<0||!this.asset)return;
  if(!group){
   group=body.userData.emitter=this.prop();
   body.add(group);
   group.position.set(-.31,1.345,.677);
   group.rotation.set(-.54,Math.PI,.05,'YXZ');
   group.scale.setScalar(1.63);
  }
  group.scale.y=1.63/(crouch ? .7 : 1);
  group.children[0].material.uniforms.level.value=emf;
  group.visible=true;
  body.userData.arms[0].rotation.x=-1.35;
 }
 draw(renderer,aspect,p,now,dt,level,power,brightness){
  if(level<0||!this.hand){this.active=false;return}
  const camera=this.camera,m=this.hand,u=m.material.uniforms;
  if(!this.active){
   this.yaw=p.yaw;this.pitch=p.pitch;this.sway=0;this.bob=0;this.lean=0;
   this.pressTime=-1;this.previous=power;this.active=true;
  }
  if(power!==this.previous){this.pressTime=now;this.previous=power}
  const decay=Math.exp(-dt*12);
  const yaw=p.yaw-this.yaw,pitch=p.pitch-this.pitch;
  this.sway=T.MathUtils.clamp(this.sway*decay+Math.atan2(Math.sin(yaw),Math.cos(yaw))*.17,-.135,.135);
  this.lean=T.MathUtils.clamp(this.lean*decay+pitch*.19,-.091,.091);
  this.bob+=((p.walk?1:0)-this.bob)*(1-decay);
  this.yaw=p.yaw;this.pitch=p.pitch;
  const amp=T.MathUtils.clamp(aspect/.99,.62,1);
  if(aspect!==this.aspect){
   this.aspect=aspect;
   const shift=Math.min(.299,.19+aspect*.056);
   camera.setViewOffset(aspect,1,-shift*aspect,-.5+.135*amp,aspect,1);
  }
  const beat=Math.sin(now*1.73),walk=this.bob*Math.sin(now*11);
  m.rotation.set(-.255+this.lean+walk*.013,.306+this.sway+.017*beat,.122+this.sway*.27+.009*beat+this.bob*.021*Math.sin(now*5.5),'ZXY');
  m.position.set(this.sway*.026+.00081*beat,this.lean*.027+walk*.0016+.00088*beat,-.42/amp);
  u.swing.value=.14*Math.sin(p.yaw)+this.sway;
  u.press.value=Math.sin(Math.PI*Math.min((now-this.pressTime)/.18,1));
  u.illumination.value=brightness;
  u.level.value=level;
  // Same context and depth buffer as the station. No separate render target
  // or post-process pass, and no colour clear over the environment.
  const prev=renderer.autoClear;
  renderer.autoClear=false;
  renderer.clearDepth();
  renderer.render(this.scene,camera);
  renderer.autoClear=prev;
 }
}

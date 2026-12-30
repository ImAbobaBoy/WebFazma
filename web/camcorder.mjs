import * as T from './vendor/three.js';
import {loadAsset,meterMesh} from './emf.mjs';
import {makeGrip} from './grip.mjs';

const shut=Math.PI/2,open=.082;
const up=new T.Vector3(0,1,0);
// Turned leg sections, clamps and rubber ferrules share a single draw.
function buildTripod(){
 const xyz=[],rgb=[],idx=[];
 function section(from,to,r1,r2,colour){
  const axis=to.clone().sub(from),q=new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize());
  const c=new T.Color(colour),base=xyz.length/3;
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,x=Math.cos(a),z=Math.sin(a);
   for(const [p,r] of [[from,r1],[to,r2]]){
    const v=new T.Vector3(r*x,0,r*z).applyQuaternion(q).add(p);
    xyz.push(v.x,v.y,v.z);
    const f=.64+.29*x+.2*z;
    rgb.push(c.r*f,c.g*f,c.b*f);
   }
   const j=base+i*2,k=base+(i+1)%12*2;
   idx.push(j,j+1,k,k,j+1,k+1);
   if(i>0&&i<11)idx.push(base,j,k,base+1,k+1,j+1);
  }
 }
 for(let i=0;i<3;i++){
  const a=i*2*Math.PI/3,x=Math.sin(a),z=Math.cos(a);
  const at=t=>new T.Vector3(x*(.25-t*.23),t*.93,z*(.25-t*.23));
  for(const [l,h,a,b,c] of [[0,.042,.026,.021,0x282625],[.04,.5,.011,.013,0x999590],
   [.46,.53,.019,.018,0x363739],[.52,.98,.015,.017,0x626367],[.94,1,.022,.023,0x292a2b]])
   section(at(l),at(h),a,b,c);
  section(at(.61),new T.Vector3(0,.5,0),.007,.007,0x555354);
 }
 for(const [l,h,a,b,c] of [[.49,.89,.012,.017,0x777674],[.87,.925,.029,.048,0x262625],[.925,.946,.05,.05,0x474648]])
  section(new T.Vector3(0,l,0),new T.Vector3(0,h,0),a,b,c);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(idx);
 return new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true}));
}
function update(m,item,fail){
 const u=m.material.uniforms;
 u.level.value=+(item.on&&!fail);
 u.fold.value=item.on?open:shut;
 u.signal.value=0;
}
export class Camcorder{
 constructor(){
  this.scene=new T.Scene();
  this.camera=new T.PerspectiveCamera(33,1,.035,3);
  this.probe=new T.PerspectiveCamera(82,16/9,.05,115);
  this.targets=new Map();
  this.offset=new T.Vector2();
  this.ready=loadAsset('v-124').catch(()=>loadAsset('v-124')).then(asset=>{
   asset.video=true;
   this.asset=asset;this.hand=meterMesh(asset);
   this.hand.add(makeGrip(this.hand.material.uniforms.illumination,asset.maps[2],false,false,false,true));
   this.scene.add(this.hand);
   this.tripod=buildTripod();
   return true;
  }).catch(e=>{this.failed=true;console.warn('V-124',e);return false});
 }
 prop(setup=false){
  const g=new T.Group(),m=meterMesh(this.asset,1);
  m.userData.meter=true;g.add(m);
  if(setup){
   const tripod=this.tripod.clone();
   tripod.material=tripod.material.clone();g.add(tripod);
  }
  return g;
 }
 rest(group,item,fail,distance,zoom){
  const m=group.children[0];
  m.geometry=this.asset.geometry[distance<(zoom?2.45:1.55)?0:1];
  m.scale.setScalar(2.45);
  m.position.y=item.setup?1.007:.076+(item.z>5&&Math.abs(item.x)<1.29?.006:0);
  m.rotation.set(item.setup?item.pitch:0,item.state==='table'?Math.PI+.54:0,0,'YXZ');
  update(m,item,fail);
 }
 carried(body,item,crouch,fail){
  let group=body.userData.video;
  if(group)group.visible=false;
  if(!item||!this.asset)return;
  if(!group){
   group=body.userData.video=this.prop();body.add(group);
   group.position.set(-.26,1.31,.69);group.rotation.y=Math.PI;
  }
  group.scale.set(1.7,1.7/(crouch?.7:1),1.7);
  group.visible=true;body.userData.arms[0].rotation.x=-1.35;
  update(group.children[0],item,fail);
 }
 // Only a nearby, visible rear monitor needs a separate feed. Limit these
 // small offscreen passes and never sample a target while writing to it.
 monitor(world,root,id,t){
  if(!root?.visible)return;
  const m=root.children[0],u=m.material.uniforms;
  if(!u.level.value)return;
  const eye=world.cam.position,at=m.getWorldPosition(new T.Vector3());
  const behind=eye.clone().sub(at),distance=behind.length();
  if(distance>3.1||m.getWorldDirection(new T.Vector3()).dot(behind)<.08)return;
  const screen=m.localToWorld(new T.Vector3(-.073,-.002,-.024)).project(world.cam);
  if(Math.abs(screen.x)>1.4||Math.abs(screen.y)>1.4||screen.z>1||screen.z<0)return;
  let target=this.targets.get(id);
  if(!target){
   target=new T.WebGLRenderTarget(240,135);
   this.targets.set(id,target);
  }
  if(!(target.next>t)&&this.last!==t){
   this.last=t;target.next=t+.125;
   const {r,scene,u:lights,orb}=world,cam=this.probe;
   cam.position.copy(at);cam.position.y+=.013;
   m.getWorldQuaternion(cam.quaternion);
   const night=lights.night.value,torch=lights.torch.value,uv=lights.uv.value;
   const visible=orb.visible;
   const previous=r.getRenderTarget();
   root.visible=false;lights.night.value=1;lights.torch.value=lights.uv.value=0;
   orb.visible=this.hasOrb;
   try{world.visibility(cam);r.setRenderTarget(target);r.render(scene,cam)}
   finally{
    r.setRenderTarget(previous);root.visible=true;orb.visible=visible;
    lights.night.value=night;lights.torch.value=torch;lights.uv.value=uv;
    world.visibility();
   }
  }
  if(target.next){u.capture.value=target.texture;u.signal.value=1}
 }
 // Copy a central crop before the hand pass, without reading pixels back
 // to the CPU or rendering the station again for the local LCD.
 capture(r,t){
  const w=r.domElement.width,h=r.domElement.height;
  const k=Math.max(1,Math.floor(Math.min(w/16,h/9)*.68));
  if(!this.frame||this.frame.image.width!==16*k){
   this.frame?.dispose();
   this.frame=new T.FramebufferTexture(16*k,9*k);
   this.frame.magFilter=this.frame.minFilter=T.LinearFilter;
   this.next=0;
  }
  if(t>=this.next){
   this.offset.set(Math.floor((w-16*k)/2),Math.floor((h-9*k)/2));
   r.copyFramebufferToTexture(this.frame,this.offset);this.next=t+1/30;
  }
  return this.frame;
 }
 draw(r,aspect,p,t,dt,item,fail,brightness){
  if(!item||!this.hand){this.active=false;this.next=0;return}
  const camera=this.camera,m=this.hand,u=m.material.uniforms;
  const zoom=Math.min(1,aspect/1.53);
  if(aspect!==this.aspect){
   this.aspect=aspect;
   camera.setViewOffset(aspect,1,-.289*aspect,-.5+.226*zoom,aspect,1);
  }
  const on=item.on&&!fail;
  if(!this.active){
   this.yaw=p.yaw;this.pitch=p.pitch;this.sway=0;this.lean=0;this.bob=0;
   this.amount=+item.on;this.active=true;
  }
  const dy=p.yaw-this.yaw,decay=Math.exp(-dt*13);
  this.sway=T.MathUtils.clamp(this.sway*decay+Math.atan2(Math.sin(dy),Math.cos(dy))*.13,-.11,.11);
  this.lean=T.MathUtils.clamp(this.lean*decay+(p.pitch-this.pitch)*.14,-.095,.095);
  this.yaw=p.yaw;this.pitch=p.pitch;
  this.bob+=(+!!p.walk-this.bob)*(1-decay);
  const walk=this.bob*Math.sin(t*11);
  this.amount=T.MathUtils.clamp(this.amount+(item.on?1:-1)*dt*3.65,0,1);
  const f=this.amount**2*(3-2*this.amount);
  u.fold.value=shut+(open-shut)*f;
  u.level.value=+on;u.signal.value=+(on&&f>.56);
  if(u.signal.value)u.capture.value=this.capture(r,t);
  u.swing.value=.14*Math.sin(p.yaw)+this.sway;
  u.illumination.value=brightness;
  m.rotation.set(.22+this.lean+walk*.014,.62-.28*f+this.sway+.012*Math.sin(t*1.6),.037+.23*this.sway+.01*walk,'ZXY');
  m.position.set(this.sway*.019-.016*(1-f),this.lean*.023+.0017*walk+.0009*Math.sin(t*1.7),-.397/zoom);
  const prev=r.autoClear;r.autoClear=false;
  try{r.clearDepth();r.render(this.scene,camera)}finally{r.autoClear=prev}
 }
}

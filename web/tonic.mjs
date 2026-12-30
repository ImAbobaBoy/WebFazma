import * as T from './vendor/three.js';
import {loadAsset,meterMesh} from './emf.mjs';
import {makeGrip} from './grip.mjs';
import {tonicDuration} from './logic.mjs';
import {tablets} from './tonic-pose.mjs';

const {smoothstep,clamp}=T.MathUtils;
const v=new T.Vector3(),axis=new T.Vector3(0,-1,0),spin=new T.Euler();
const inverse=new T.Quaternion(),offset=new T.Vector3();
const centerBack=new T.Matrix4().makeTranslation(0,-.031,0);
const rest=tablets.map(([x,y,z])=>new T.Matrix4().makeTranslation(-x*.001,-y*.001,-z*.001));

// One draw for the label, cap and ten tablets, one for the amber shell.
function layers(geo){
 const split=geo.index.array.findIndex(i=>geo.attributes.channel.array[i]===12);
 function range(start,end){
  const g=new T.BufferGeometry();
  for(const [name,a] of Object.entries(geo.attributes))g.setAttribute(name,a);
  g.setIndex(geo.index);g.setDrawRange(start,end-start);g.boundingSphere=geo.boundingSphere;
  return g;
 }
 return {opaque:range(0,split),amber:range(split,geo.index.count)};
}

function elapsed(p,t){
 if(p.dead)return -1;
 if(p.tonicUntil>t)return Math.max(.001,tonicDuration+t-p.tonicUntil);
 return p.tool===10&&!(p.smoke>t)?0:-1;
}

function pose(bottle,time,left){
 const u=bottle.material.uniforms;
 u.level.value=time;
 if(left)left.visible=time>.025&&time<1.6;
 if(!time)return;
 const step=(a,b)=>smoothstep(time,a,b);
 const turn=step(.33,.605),again=step(.758,1.052),lift=step(1.02,1.24),away=step(1.188,1.59);
 const moves=u.motion.value;
 // The cap rises along the thread. The wrist resets once while the cap
 // stays in place. Move the free hand and lid out together.
 const angle=(turn+again)*1.36;
 const shift=left?.262:.104;
 const x=-shift*away,y=.031+.0029*(turn+again)+.021*lift-(left?.152:.081)*away*away,z=.024*away;
 const lid=moves[0];
 if(time<1.59){
  lid.makeRotationFromEuler(spin.set(-.34*away,angle,.62*away,'ZXY')).setPosition(x,y,z).multiply(centerBack);
 }else lid.makeScale(0,0,0);
 if(left?.visible){
  const reach=1-step(.025,.328),loosen=step(.61,.68)-step(.70,.768);
  left.position.set(x-.26*reach-.005*loosen,y+.04*reach+.003*loosen,z+.032*reach);
  left.rotation.set(-.34*away,-.89+angle-1.36*step(.61,.755),.62*away,'ZXY');
  left.material.uniforms.wrist.value=left.rotation.y;
 }
 // Gravity shifts the contents to the low wall before the first tablets
 // roll through the neck. Each has a separate exit time, lane and spin.
 inverse.copy(bottle.quaternion).invert();
 const roll=step(1.48,1.81);
 for(let i=0;i<tablets.length;i++){
  const matrix=moves[i+1],[sx,sy,sz]=tablets[i];
  const order=[5,4,3,7,6,8,9,1,0,2][i];
  const exit=1.926+order*.039,flight=time-exit;
  if(flight>.134){matrix.makeScale(0,0,0);continue}
  if(!roll){matrix.identity();continue}
  const lane=order%3-1;
  const enter=exit-.226;
  const slide=clamp((time-enter)/.226,0,1),travel=slide*slide;
  const side=roll*(1-travel),tumble=.42*side+travel*1.6+Math.max(flight,0)*19;
  // Fan three lanes across the 32.7 mm bore, always inside the inner wall.
  const lx=.0076*lane-.003, lz=.003-.007*lane;
  const a=roll*.38+(1-roll*.38)*travel;
  v.set(sx*.001*(1-a)+lx*a,sy*.001*(1-travel)+.038*travel+.004*side,
        sz*.001*(1-a)+lz*a);
  if(flight>0){
   // Ballistic path after the rim, toward the mouth below the eye line.
   const f=flight;
   offset.set((left?-.20:.12)*f,-.21*f-3.68*f*f,(left?.37:-.29)*f).applyQuaternion(inverse);
   v.add(offset);
  }
  matrix.makeRotationFromEuler(spin.set(tumble*(i%2?1:-1),tumble*.73,tumble*lane*.8))
   .setPosition(v).multiply(rest[i]);
 }
}

function aimArm(arm,target){
 v.subVectors(target,arm.position);
 arm.scale.y=v.length()/.61;
 arm.quaternion.setFromUnitVectors(axis,v.normalize());
}

export class Tonic{
 constructor(){
  this.scene=new T.Scene();
  this.camera=new T.PerspectiveCamera(36,1,.022,1.6);
  this.ready=loadAsset('tonic').catch(()=>loadAsset('tonic')).then(asset=>{
   asset.tonic=true;asset.layers=asset.geometry.map(layers);
   this.asset=asset;this.hand=meterMesh(asset);
   const light=this.hand.material.uniforms.illumination;
   this.left=makeGrip(light,asset.maps[2],'tonic-cap');this.left.visible=false;
   this.hand.add(makeGrip(light,asset.maps[2],'tonic'),this.left);
   this.scene.add(this.hand);
   return true;
  }).catch(err=>{this.failed=true;console.warn('tonic',err);return false});
 }
 prop(){
  const group=new T.Group();
  group.add(meterMesh(this.asset,1));
  return group;
 }
 rest(group,item,fail,distance,zoom){
  const m=group.children[0],lod=this.asset.layers[distance<(zoom?2.36:1.28)?0:1];
  m.geometry=lod.opaque;m.children[0].geometry=lod.amber;
  m.scale.setScalar(3.1);m.rotation.y=.095;
  const ground=item.state==='table'?0:item.z>5&&Math.abs(item.x)<1.29?.006:.001;
  m.position.y=ground+.0375*3.1;
  if(!group.children[1]){
   const shadow=new T.Mesh(new T.PlaneGeometry(.236,.236),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){gl_FragColor=vec4(0.,0.,0.,.77*(1.-smoothstep(.15,.43,length(p))));}`
   }));
   shadow.rotation.x=-Math.PI/2;shadow.name='emf-contact';group.add(shadow);
  }
  group.children[1].position.y=ground+.0006;group.children[1].visible=!item.flight;
 }
 carried(body,p,t){
  const time=elapsed(p,t),arms=body.userData.arms;
  let group=body.userData.tonic;
  if(group){
   group.visible=false;
   if(group.userData.posed){
    arms.forEach((arm,j)=>{arm.scale.y=1;arm.rotation.z=j?.09:-.09;arm.rotation.y=0});
    group.userData.posed=false;
   }
  }
  if(!this.asset||time<0)return;
  if(!group){group=body.userData.tonic=this.prop();body.add(group)}
  group.visible=true;
  const m=group.children[0];
  const open=smoothstep(time,0,.32),lift=smoothstep(time,1.38,1.96),end=smoothstep(time,2.4,tonicDuration);
  group.scale.set(1.82,1.82/(p.crouch?.7:1),1.82);
  group.position.set(-.314+.219*open+.031*lift-.17*end,1.36+.08*open+.26*lift-.47*end,.69-.125*open-.311*lift+.23*end);
  m.rotation.set(.16-2.34*lift,-.21-.48*lift,.08,'YXZ');
  pose(m,time,null);
  if(!time){arms[0].rotation.x=-1.35;return}
  group.userData.posed=true;
  aimArm(arms[0],offset.copy(group.position).add(v.set(-.045,-.04,-.015)));
  const reach=open-smoothstep(time,1.24,1.66);
  aimArm(arms[1],offset.set(.30-.336*reach,.83+.674*reach,.16+.392*reach));
 }
 draw(renderer,aspect,p,now,dt,light,t,hidden){
  const age=elapsed(p,t);
  if(hidden||age<0||!this.hand){this.active=false;return}
  if(!this.active){this.start=now-age;this.yaw=p.yaw;this.sway=0;this.active=true}
  // Smooth the 40 Hz simulation clock between snapshots, but follow
  // authoritative time if the client joins halfway through the gesture.
  if(!age||Math.abs(now-this.start-age)>.09)this.start=now-age;
  const time=age?Math.max(.001,now-this.start):0;
  const step=(a,b)=>smoothstep(time,a,b);
  const open=step(0,.33),lift=step(1.39,1.953),lower=step(2.42,tonicDuration);
  const m=this.hand,u=m.material.uniforms;
  const dy=p.yaw-this.yaw;this.yaw=p.yaw;
  this.sway=clamp(this.sway*Math.exp(-dt*12)+Math.atan2(Math.sin(dy),Math.cos(dy))*.12,-.11,.11);
  const beat=Math.sin(now*1.68),walk=p.walk?Math.sin(now*11):0;
  const shake=(step(1.92,2.02)-step(2.23,2.36))*Math.sin(time*38);
  const brace=.034*(step(.33,.605)-step(.61,.76)+step(.76,1.06)-step(1.06,1.22));
  const idle=1-open;
  const zoom=clamp(aspect/1.26,.66,1);
  m.position.set(.052*aspect*idle+.059*open-.016*lift+.031*lower+.003*beat*idle,
    -.041+.013*open+.029*lift-.152*lower+.0016*walk+.0009*beat+.0016*shake,
    (-.29+.026*open+.086*lift-.074*lower)/zoom);
  m.rotation.set(.22-.16*open+.62*lift+.01*walk,.11-.12*open-2.66*lift+this.sway*idle+brace,
    .109-.08*open+2.18*lift+.041*shake+.01*beat-.74*lower,'ZXY');
  u.illumination.value=light;u.swing.value=.14*Math.sin(p.yaw)+this.sway;
  pose(m,time,this.left);
  if(this.camera.aspect!==aspect){this.camera.aspect=aspect;this.camera.updateProjectionMatrix()}
  const was=renderer.autoClear;
  try{
   renderer.autoClear=false;renderer.clearDepth();renderer.render(this.scene,this.camera);
  }finally{renderer.autoClear=was}
 }
}

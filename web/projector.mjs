import * as T from './vendor/three.js';
import {MeterKit} from './emf.mjs';
import {projectorRadius,doors,lockers,dist,sees,leaf,lockerPanel,through,inside} from './logic.mjs';

const scale=2.86,angle=-.48;
const pattern=[];
for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++){
 const x=i*.14,z=j*.14,r=Math.hypot(x,z);
 if(r<projectorRadius&&r>.17)pattern.push([x,z]);
}
// Clipped light spots share one draw. Visibility only changes when the
// projector is repositioned or a nearby door moves.
function lightField(){
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(.097,.097),new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`
   varying vec2 at;
   void main(){
    at=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 at;
   void main(){
    float r=length(at);
    float aa=clamp(.65*fwidth(r),.014,.45);
    float spot=1.-smoothstep(.194-aa,.194+aa,r);
    float halo=.28*exp(-r*r*5.4);
    gl_FragColor=vec4(vec3(.17,.91,.26)*spot+vec3(.04,1.,.09)*halo,1.);
   }`
 }),pattern.length);
 mesh.name='led';
 mesh.boundingSphere=new T.Sphere(new T.Vector3(),projectorRadius+.1);
 const matrix=new T.Matrix4().makeRotationX(-Math.PI/2);
 let origin,refresh=0;
 let doorIds,lockerIds,spots;
 mesh.userData.illuminate=(s,o)=>{
  const placement=!origin||origin.x!==o.x||origin.z!==o.z||origin.yaw!==o.yaw||s.t<refresh-.1;
  if(!placement&&s.t<refresh)return;
  refresh=s.t+.09;
  if(placement){
   origin={x:o.x,z:o.z,yaw:o.yaw};
   const c=Math.cos(o.yaw),v=Math.sin(o.yaw);
   const nearby=list=>list.map((_,i)=>i).filter(i=>dist(o,list[i])<projectorRadius+2.4);
   doorIds=nearby(doors);lockerIds=nearby(lockers);
   spots=[];
   for(const [x,z] of pattern){
    const q={x:o.x+x*c+z*v,z:o.z+z*c-x*v};
    if(sees(o,q))spots.push({x,z,q,crossesGate:inside(o)!==inside(q)});
   }
  }
  let mask=+!!s.hunt;
  for(const i of doorIds)mask=mask*17+1+Math.round(s.doors[i].at*14);
  for(const i of lockerIds)mask=mask*17+1+Math.round(s.cabinets[i].at*14);
  if(!placement&&mesh.userData.mask===mask)return;
  mesh.userData.mask=mask;
  const panels=doorIds.map(i=>leaf(i,s.doors[i].at));
  for(const i of lockerIds)for(const side of [-1,1])panels.push(lockerPanel(i,s.cabinets[i].at,side));
  mesh.count=0;
  for(const {x,z,q,crossesGate} of spots){
   if(s.hunt&&crossesGate||panels.some(panel=>through(o,q,panel)))continue;
   mesh.setMatrixAt(mesh.count++,matrix.setPosition(x,.019,z));
  }
  mesh.instanceMatrix.needsUpdate=true;
 };
 return mesh;
}
function contact(){
 const m=new T.Mesh(new T.PlaneGeometry(.5,.5),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`
   varying vec2 p;
   void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
   varying vec2 p;
   void main(){
    float alpha=.52*exp(-dot(p,p)*80.);
    for(int i=0;i<3;i++){
     float a=2.0943951*float(i)+.06;
     vec2 d=p-vec2(sin(a),-cos(a))*.137;
     alpha+=.72*exp(-dot(d,d)*2400.);
    }
    gl_FragColor=vec4(0.,0.,0.,min(.9,alpha));
   }`
 }));
 m.name='emf-contact';m.rotation.set(-Math.PI/2,angle,0,'YXZ');
 return m;
}
export class Projector extends MeterKit{
 constructor(){super('l-96')}
 rest(group,item,fail,distance,zoom,time,state){
  const m=group.children[0],active=!!(item.setup&&item.on&&!fail);
  m.geometry=this.asset.geometry[0];
  if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
  const floor=item.state==='table'?0:item.z>5&&Math.abs(item.x)<1.29?.006:.001;
  m.rotation.y=angle;
  m.scale.setScalar(scale);
  m.position.y=floor-scale*m.geometry.boundingBox.min.y;
  m.material.uniforms.level.value=+active;
  if(!group.children[1])group.add(contact());
  const shadow=group.children[1];
  shadow.visible=!item.flight;
  shadow.position.y=floor+.0006;
  if(active&&!group.children[2])group.add(lightField());
  const field=group.children[2];
  if(field){
   field.visible=active;
   if(active)field.userData.illuminate(state,item);
  }
 }
}

// Profile sweeps in millimetres. Y up, +Z is the front of the bottle.
import * as T from '../../web/vendor/three.js';
import {tablets} from '../../web/tonic-pose.mjs';
const {cos,sin,PI}=Math,tau=2*PI;
export function generate(far){
 const xyz=[],st=[],seams=[],groups=Array.from({length:tablets.length+3},()=>[]);
 const n=far?32:80;
 let indices=groups.at(-1),transform=null;
 function point(x,y,z,u,v){
  const p=new T.Vector3(x,y,z);
  if(transform)p.applyMatrix4(transform);
  xyz.push(p.x*.001,p.y*.001,p.z*.001);st.push(u/1024,v/1024);
  return xyz.length/3-1;
 }
 function bridge(a,b){
  for(let i=1;i<a.length;i++)indices.push(a[i-1],a[i],b[i-1],b[i-1],a[i],b[i]);
 }
 function sweep(profile,count,texture,shape=null){
  let prev;
  for(let j=0;j<profile.length;j++){
   const [y,r,k=0]=profile[j],row=[];
   for(let i=0;i<=count;i++){
    const u=i/count,a=tau*(u-.5),d=r+(i%2)*k;
    let x=d*sin(a),z=d*cos(a),h=y;
    if(shape)[x,h,z]=shape(x,h,z,u,j);
    row.push(point(x,h,z,...texture(u,j/(profile.length-1),x,h,z)));
   }
   seams.push([row[0],row[count]]);
   if(prev)bridge(prev,row);
   prev=row;
  }
 }
 function disk(y,r,count,up,tex,stretch=1){
  const center=point(0,y,0,...tex(0,0)),ring=[];
  for(let i=0;i<count;i++){
   const a=tau*(i/count-.5),x=r*sin(a)*stretch,z=r*cos(a);
   ring.push(point(x,y,z,...tex(x,z)));
  }
  for(let i=0;i<count;i++){
   const a=ring[i],b=ring[(i+1)%count];indices.push(center,up?a:b,up?b:a);
  }
 }
 // The thick dished foot leads into a straight-sided wall, rolled neck,
 // mouth and return surface. The opening is real, including the inner lip.
 const brown=(u,v)=>[12+486*u,1009-482*v];
 const sole=(x,z)=>[254+12*x,765+12*z];
 disk(-36.4,13,n,false,sole);
 sweep([[-36.4,13],[-36.7,15],[-37.36,17.1],[-37.5,17.9],[-37.46,18.55],
  [-37.17,19.18],[-36.66,19.64],[-35.93,19.94],[-34.9,20],[-33.8,20],
  [-33.35,19.93],[-32.78,20],[17.75,20],[19.1,19.86],[20.4,19.41],[21.5,18.73],
  [22.2,18.39],[23,18.29],[23.25,18.5],[23.6,19.52],[23.94,19.72],[24.35,19.69],
  [24.71,19.42],[24.98,18.32],[25.4,18.2],[32.5,18.2],[33,18.13],[33.34,17.82],
  [33.42,16.98],[33.24,16.53],[32.78,16.35],[23.65,16.35],[21.58,16.69],
  [19.25,17.86],[17.96,18.25],[-31.82,18.25],[-33.24,17.86],[-34.18,16.88],[-34.45,15.2]],n,brown);
 disk(-34.45,15.2,n,true,sole);
 if(!far){
  // Two starts of a helical thread. The ends feather into the neck.
  let prev;
  for(let i=0;i<=144;i++){
   const a=tau*i/80,taper=Math.min(1,i/5,(144-i)/5),row=[];
   for(const [dy,w] of [[-.73,-.08],[-.48,.61],[-.14,.92],[.25,.84],[.65,-.08]]){
    const r=18.16+w*taper;
    row.push(point(r*sin(a),26.35+i*.035+dy,r*cos(a),14+i*3,650-16*dy));
   }
   if(prev)bridge(row,prev);
   prev=row;
  }
 }
 // Paper label: the front is continuous and curves around both sides.
 indices=groups[0];
 const cols=far?18:58;
 let prev;
 for(const v of (far?[0,1]:[0,.009,.027,.29,.58,.91,.985,1])){
  const row=[];
  for(let i=0;i<=cols;i++){
   const u=i/cols,a=(u-.5)*(2.65-.042*Math.abs(2*v-1)**55);
   const r=20.15+.029*sin(32*a+2*v)+.074*Math.abs(2*u-1)**12;
   const y=-24+36.9*v+.19*sin(4*a)+.11*sin(26*a+v)-.23*a;
   row.push(point(r*sin(a),y,r*cos(a),14+684*u,493-v*478));
  }
  if(prev)bridge(prev,row);
  prev=row;
 }
 // Moulded polypropylene closure with an overhanging skirt, recessed top,
 // and a band of raised, individually rounded vertical ribs.
 indices=groups[1];
 const lid=(u,v,x,y)=>[530+481*u,1009-(y-23)*17];
 const crown=(x,z)=>[863+x*6.8,255+z*6.8];
 disk(35.55,18,n,false,crown);
 sweep([[35.55,18],[35.21,19],[34.55,19.45],[24.38,19.45],[23.95,19.88],[23.8,21.29],
  [23.91,21.77],[24.23,22],[25.28,22],[25.64,21.79],[25.92,20.97],[26.31,20.84]],n,lid);
 sweep([[26.31,20.84],[26.62,20.84,far?0:.36],[27,20.84,far?0:.55],[35.94,20.84,far?0:.55],
  [36.36,20.84,far?0:.31],[36.56,20.84]],far?n:192,lid);
 sweep([[36.56,20.84],[36.99,20.6],[37.33,20.08],[37.5,19.53],[37.5,18.33],
  [37.46,17.94],[37.27,17.75],[37.23,17.26]],n,lid);
 disk(37.23,17.26,n,true,crown);
 // Biconvex pressed tablets with a score across the upper face.
 for(const [id,[x,y,z,rx,ry,rz]] of tablets.entries()){
  indices=groups[2+id];
  transform=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(x,y,z);
  const count=far?10:20,stretch=1.28;
  const patch=(x,z)=>[763+x*15,639+z*16];
  const profile=far?[[-2,1],[-1.4,3.54],[-.7,4.06],[.78,4.06],[1.55,3.25],[2,1]]:
   [[-2,1],[-1.88,2.38],[-1.57,3.38],[-1.16,3.95],[-.72,4.06],[.69,4.06],
    [1.12,3.96],[1.54,3.45],[1.82,2.69],[2,1]];
  sweep(profile,count,(u,v,x,y,z)=>y>1.1?patch(x,z):[535+464*u,737-194*v],
    (x,y,z)=>[x*stretch,y-(y>1.1&&Math.abs(z)>1.3?.29*Math.exp(-x*x*15):0),z]);
  disk(2,1,count,true,patch,stretch);disk(-2,1,count,false,patch,stretch);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(st,2));
 geo.setIndex(groups.flat());geo.computeVertexNormals();
 const normal=geo.attributes.normal;
 for(const [a,b] of seams){
  const v=new T.Vector3().fromBufferAttribute(normal,a).add(new T.Vector3().fromBufferAttribute(normal,b)).normalize();
  for(const i of [a,b])normal.setXYZ(i,v.x,v.y,v.z);
 }
 geo.computeTangents();
 return {geo,groups};
}

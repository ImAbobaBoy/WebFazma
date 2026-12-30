// TR-204, millimetres. Positive Z faces the listener, Y is up.
import * as T from '../../web/vendor/three.js';
const {sin,cos,hypot,PI}=Math, tau=2*PI;
const front=([x,y])=>[1024+11.6*x,537-11.6*y];
const rear=([x,y])=>[640+7.25*x,1450-7.25*y];
const wrap=(cx,cy,w=278)=>(p,u,v)=>[cx+w*(u-.5),cy+254*(v-.5)];
const dark=wrap(1440,1225),steel=wrap(1820,1225),black=wrap(1820,1570);
const casing=(p,u)=>[14+2020*u,1916-p[2]*3.48];
const disc=(x,y,r,u,v)=>p=>[u+(p[0]-x)*140/r,v-(p[1]-y)*140/r];
const circle=(x,y,z,r,n,teeth=0)=>Array.from({length:n},(_,i)=>{
 const a=tau*i/n,d=r+(i%2?teeth:0);return [x+cos(a)*d,y+sin(a)*d,z]
});
function round(x,y,z,w,h,r,n){
 const loop=[];
 for(let i=0;i<4;i++){
  const cx=x+(i===0||i===3?1:-1)*(w/2-r),cy=y+(i<2?1:-1)*(h/2-r);
  for(let j=0;j<=n;j++){
   const a=(i+j/n)*PI/2;
   loop.push([cx+r*cos(a),cy+r*sin(a),z]);
  }
 }
 return loop;
}
export function generate(far){
 const xyz=[],st=[],groups=[[],[],[],[]];
 let group=groups[0];
 function vertex(p,uv){
  st.push(uv[0]/2048,uv[1]/2048);
  xyz.push(...p.map(v=>v*.001));return xyz.length/3-1;
 }
 function tri(a,b,c,flip){if(flip)group.push(a,c,b);else group.push(a,b,c)}
 function skin(rows,map,flip=false){
  const n=rows[0].length;
  const seam=map!==front&&map!==rear;
  const path=[0];
  const row=rows[Math.floor(rows.length/2)];
  for(let j=0;j<n;j++)path.push(path[j]+hypot(...row[j].map((v,k)=>v-row[(j+1)%n][k])));
  let prev;
  for(let i=0;i<rows.length;i++){
   const ids=[];
   for(let j=0;j<n+Number(seam);j++){
    const p=rows[i][j%n];
    ids.push(vertex(p,map(p,path[j]/path[n],i/(rows.length-1))));
   }
   if(prev)for(let j=0;j<n;j++){
    const k=(j+1)%ids.length;
    tri(prev[j],prev[k],ids[j],flip);tri(ids[j],prev[k],ids[k],flip);
   }
   prev=ids;
  }
 }
 function lid(loop,map,back=false,holes=[]){
  const rings=[loop,...holes],ids=rings.flat().map(p=>vertex(p,map(p,.5,.5)));
  const [outside,...inside]=rings.map(pts=>pts.map(([x,y])=>new T.Vector2(x,y)));
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(outside,inside))tri(ids[a],ids[b],ids[c],back);
 }
 const n=far?2:4;
 // Offsets form a continuous injection-moulded clamshell and a recessed joint.
 const body=(d,z)=>round(0,0,z,168-2*d,90-2*d,9-d,n+1);
 const shell=[ [4,-29],[2.43,-28.7],[1.04,-27.8],[.31,-26.44],[.08,-25.1],[0,-23],
  [0,-22.3],[.54,-21.95],[.54,-21.3],[0,-21],[0,17.4],[.59,17.92],[.59,18.64],[0,19],
  [0,21.5],[.25,23.2],[1,24.5],[2.18,25.56],[3.3,25.96],[4,26] ];
 const rings=shell.filter((_,i)=>far?[0,2,4,10,11,13,14,16,19].includes(i):![3,4,15].includes(i)).map(v=>body(...v));
 skin(rings,casing);
 const holes=[];
 if(!far)for(let i=0;i<14;i++){
  const slot=(w,h,z)=>round(-43.8,31.5-i*4.3,z,w,h,h*.49,2);
  const lip=slot(61.64,2.7,26),throat=slot(60.94,1.98,25.58),base=slot(60.55,1.72,23.55);
  holes.push(lip);skin([lip,throat],front);skin([throat,base],black);lid(base,front);
 }
 lid(rings.at(-1),front,false,holes);
 lid(rings[0],rear,true);
 // Rounded plates and polished control rims. The cap has a separate UV island.
 function plate(x,y,w,h,r,z0,z1,b,map,edge=dark,back=false,steps=far?1:2){
  const ring=(d,z)=>round(x,y,z,w-2*d,h-2*d,r-d,steps);
  const s=back?-1:1;
  const path=[ring(0,z0),ring(0,z1-s*b)];
  if(!far)path.push(ring(b*.29,z1-s*b*.29));
  path.push(ring(b,z1));
  skin(path,edge,back);lid(path.at(-1),map,back);
 }
 plate(34.7,-1.7,89.2,75.2,4.4,25.87,26.83,.68,front,black);
 plate(34.9,21.1,86.4,30.1,3.3,26.72,27.7,.74,front,black);
 group=groups[1];
 plate(34.9,21.1,82.8,26.8,2.25,27.64,28.22,.37,front,dark);
 group=groups[0];
 plate(-57.8,-32.6,34.4,9.3,1.6,25.86,27.32,.56,front);
 for(const x of [5.9,27.1]){
  const face=disc(x,-13.6,9,1440,1225);
  plate(x,-13.6,17.4,10.6,2,26.74,27.32,.32,disc(x,-13.6,9,1820,1570),black);
  plate(x,-13.6,15.65,8.15,1.7,27.22,31.9,1.02,face);
 }
 plate(62.5,-32.6,17.8,9,1.8,26.67,27.5,.58,disc(62.5,-32.6,10,1820,1570),black);
 group=groups[2];
 plate(62.5,-32.6,13.8,6.45,.95,27.25,29.3,.5,disc(62.5,-32.6,8,1440,1225));
 group=groups[3];
 plate(57.7,-32.6,1.02,3.8,.47,29.24,29.51,.14,disc(57.7,-32.6,3,1820,1225),steel);
 group=groups[0];
 function wheel(x,y,profile,num,map,face,back=false){
  const rows=profile.map(([z,r,k])=>circle(x,y,z,r,num,k));
  skin(rows,map,back);if(face)lid(rows.at(-1),face,back);
 }
 const knob=disc(62.7,-10.65,12.85,1440,1570);
 wheel(62.7,-10.65,[[26.78,14.4],[27.5,14.4],[28.1,14.1]],far?20:44,black,disc(62.7,-10.65,14.4,1820,1570));
 wheel(62.7,-10.65,[[28,13.1],[28.6,13.4],[35.2,13.4],[36,13]],far?20:40,dark);
 if(!far)wheel(62.7,-10.65,[[28.85,13.28],[29.24,13.4,.51],[34.95,13.4,.51],[35.3,13.32]],88,dark);
 wheel(62.7,-10.65,[[35.81,13.2],[36.33,13.3],[36.77,12.97]],far?20:40,steel);
 wheel(62.7,-10.65,[[36.7,12.93],[37.36,12.87],[37.88,12.16]],far?20:40,dark,knob);
 // Rear hatch, slotted screws, rear outlets.
 plate(0,-27.5,87.6,33.6,3.5,-28.88,-29.89,.59,rear,black,true);
 if(!far)for(const x of [-66,66])for(const y of [-34,19]){
  wheel(x,y,[[-28.85,3.55],[-29.63,3.43],[-29.93,2.91]],12,black,disc(x,y,4,1820,1570),true);
  wheel(x,y,[[-29.88,2],[-30.2,1.86],[-30.43,1.45]],10,steel,disc(x,y,2,1440,1225),true);
  for(const [w,h] of [[2.24,.5],[.5,2.24]])plate(x,y,w,h,.2,-30.41,-30.5,.05,disc(x,y,2,1820,1570),black,true,1);
 }
 // Carry handle swept along two tangent quarter bends with rounded corners.
 const path=[];
 function section(x,y,a,w=4.2,d=13,r=.72){
  return round(0,0,0,w,d,r,1).map(([v,z])=>[x+cos(a)*v,y+sin(a)*v,z+.4]);
 }
 for(const s of [-1,1]){
  skin([section(s*75.65,42.6,0,6.4,15),section(s*75.65,45.46,0,6.4,15),section(s*75.65,45.94,0,5.63,14.3)],black,true);
 }
 path.push(section(-75.65,43.4,0));
 for(const side of [-1,1])for(let i=0;i<=(far?4:8);i++){
  const a=(i/(far?4:8)+(side===1?1:0))*PI/2;
  path.push(section(side*67.65-8*cos(a),55.7+8*sin(a),-a));
 }
 path.push(section(75.65,43.4,-PI));
 skin(path,(p,u,v)=>[1303+u*274,1102+(p[0]+78)*1.58],true);
 // Pivot collar and telescoping chrome antenna, behind the handle.
 function shaft(start,end,profile,count,mat){
  const a=new T.Vector3(...start),dir=new T.Vector3(...end).sub(a).normalize();
  const e=new T.Vector3(0,0,1).cross(dir).normalize(),f=dir.clone().cross(e);
  const rows=profile.map(([d,r])=>circle(0,0,0,r,count).map(([x,y])=>
   a.clone().addScaledVector(dir,d).addScaledVector(e,x).addScaledVector(f,y).toArray()));
  skin(rows,mat);
 }
 const pivot=[-44.8,53.35,-16.3],tip=[73.2,79.8,-16.3];
 const h=far?7:11;
 shaft([-44.8,44,-16.3],pivot,[[0,3.25],[2.7,3.25],[3.2,2.78],[3.28,1.91],[9.36,1.91],[10.78,1.26],[11,.14]],h,steel);
 shaft(pivot,tip,[[-1.85,.1],[-1.44,1.82],[.14,2.3],[2.2,2.1],[2.7,1.76],[4.4,1.76],[4.55,1.52],[85,1.52],[85.26,1.12],[116.6,1.12],[116.9,1.96],[117.4,2.19],[120.7,2.19],[121.5,1.63],[121.59,.05]],h,steel);
 for(const length of [4.5,84.8,117])shaft(pivot,tip,[[length-.48,1.67],[length+.17,1.67]],h,black);
 // 92 mm moulding and two rubber shoes. The dial and tuning wheel
 // project beyond the nominal 58 mm enclosure depth.
 for(const x of [-59,59]){
  const foot=(y,d)=>round(x,0,0,22-d,35-d,3-d/2,1).map(([a,b])=>[a,y,b]);
  skin([foot(-44.6,0),foot(-47.5,0),foot(-48,1.1)],black);
 }
 for(let i=0;i<xyz.length;i+=3){
  if(xyz[i+1]>=-.045&&xyz[i+1]<=.045)xyz[i+1]*=46/45;
  else if(xyz[i+1]>.045)xyz[i+1]+=.001;
  if(xyz[i+2]<0)xyz[i+2]*=32/29;
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(st,2));
 geo.setIndex(groups.flat());geo.computeVertexNormals();geo.computeTangents();
 // Projected caps and collapsed UV derivatives at bends need a stable frame.
 const normal=geo.attributes.normal,tangent=geo.attributes.tangent;
 for(let i=0;i<normal.count;i++){
  const n=new T.Vector3().fromBufferAttribute(normal,i),t=new T.Vector3().fromBufferAttribute(tangent,i);
  if(n.lengthSq()<.9)throw Error('degenerate normal '+i);
  if(!(t.lengthSq()>.9)){
   t.set(1,0,0);if(Math.abs(n.x)>.8)t.set(0,1,0);
   t.addScaledVector(n,-t.dot(n)).normalize();tangent.setXYZW(i,t.x,t.y,t.z,1);
  }
 }
 return {geo,groups};
}

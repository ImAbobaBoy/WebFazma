// Millimetres, Y up. The aperture points along positive Z.
// The shell is a continuous sweep with openings for the two vent banks,
// a sunken faceplate and a stepped optical bore.
import * as T from '../../web/vendor/three.js';
const {cos,sin,PI}=Math;
const Z=[0,0,1],Y=[0,1,0],X=[1,0,0],down=[0,-1,0];
const rect=(w,h,r,n=4,cx=0,cy=0)=>Array.from({length:4*(n+1)},(_,i)=>{
 const j=Math.floor(i/(n+1)),a=(j+(i%(n+1))/n)*PI/2;
 return [cx+(j===0||j===3?1:-1)*(w/2-r)+r*cos(a),cy+(j<2?1:-1)*(h/2-r)+r*sin(a)];
});
const ring=(r,n,cx=0,cy=0)=>Array.from({length:n},(_,i)=>[cx+r*cos(2*PI*i/n),cy+r*sin(2*PI*i/n)]);
function uv(mat,u,v){
 const w=mat<4?1024:mat<10?512:256;
 const x=mat<4?mat%2*w:mat<10?mat%4*w:1024+(mat-10)*w;
 const y=mat<4?Math.floor(mat/2)*512:mat<8?1024:1536;
 return [(x+w/2+u*(w/2-13))/2048,(y+256-v*243)/2048];
}
export function generate(folded){
 const xyz=[],st=[],groups=[[],[],[]];
 let group=groups[0];
 function vertex(p,t){xyz.push(...p.map(v=>v*.001));st.push(...t);return xyz.length/3-1}
 // Local frame for an arbitrary axis, including each hinged leg.
 function frame(center,axis){
  const n=new T.Vector3(...axis).normalize();
  const u=new T.Vector3(...(Math.abs(n.y)>.96?X:Y)).cross(n).normalize();
  const v=n.clone().cross(u);
  return ([x,y],z)=>center.map((a,i)=>a+x*u.getComponent(i)+y*v.getComponent(i)+z*n.getComponent(i));
 }
 function skin(rows,mat,skip=[],inside=false){
  const n=rows[0].length;
  const ids=rows.map((row,k)=>row.concat([row[0]]).map((p,j)=>vertex(p,uv(mat,j*2/n-1,k*2/(rows.length-1)-1))));
  for(let k=1;k<rows.length;k++){
   const a=ids[k-1],b=ids[k];
   for(let j=0;j<n;j++){
    if(skip.includes(j))continue;
    if(inside)group.push(a[j],b[j],a[j+1],b[j],b[j+1],a[j+1]);
    else group.push(a[j],a[j+1],b[j],b[j],a[j+1],b[j+1]);
   }
  }
 }
 function panel(F,d,shape,holes,mat,w,h){
  const paths=[shape,...holes].map(loop=>loop.map(p=>new T.Vector2(...p)));
  const faces=T.ShapeUtils.triangulateShape(paths[0],paths.slice(1));
  const map=paths.flat().map(p=>vertex(F([p.x,p.y],d),uv(mat,p.x*2/w,p.y*2/h)));
  for(const f of faces)group.push(...f.map(i=>map[i]));
 }
 function turn(F,profile,mat,n=16,end=null){
  skin(profile.map(([d,r])=>ring(r,n).map(p=>F(p,d))),mat);
  const [d,r]=profile.at(-1);
  if(end!=null)panel(F,d,ring(r,n),[],end,2*r,2*r);
 }
 const shell=frame([0,0,0],Z);
 const section=(z,b)=>rect(96-b*2,45-b*2,6.1-b,6).map(p=>shell(p,z));
 // Rolled edges and a narrow parting line around the nose and the heel.
 const lip=[[-39.7,3.8],[-40.55,3.35],[-41,2.52],[-40.91,1.71],[-40.4,.86],[-39.6,.24],[-38.64,.04],[-36.5,.04],[-36.13,.46],[-35.75,.46],[-35.36,0]];
 skin(lip.map(s=>section(...s)),4);
 skin(lip.slice().reverse().map(([d,b])=>section(-d,b)),4);
 // The long straight faces are meshed independently for the grille cutouts.
 const lo=section(-35.36,0),hi=section(35.36,0);
 const curved=[];
 for(let j=0;j<28;j++){
  if(j===6||j===13||j===27)continue;
  const points=[lo[j],lo[j+1],hi[j+1],hi[j]];
  const q=points.map(p=>vertex(p,uv(4,p[0]/48,p[2]/36)));
  if(j!==20)curved.push(...q);
  group.push(q[0],q[1],q[2],q[0],q[2],q[3]);
 }
 const top=(p,d)=>[p[0],d,-p[1]];
 const square=(a,b)=>[[-a,-b],[a,-b],[a,b],[-a,b]];
 panel(top,22.5,square(41.9,35.36),[],1,83.8,70.72);
 for(const x of [-34,34])for(const z of [-27.6,27.6])
  turn(frame([x,22.38,z],Y),[[0,1.86],[.23,1.85],[.37,1.55]],13,12,12);
 for(const sign of [-1,1]){
  const F=frame([0,0,0],[sign,0,0]);
  const holes=[];
  for(const b of [-6.25,0,6.25]){
   const slot=r=>rect(46+r,3.6+r,1.73+r/2,4,0,b);
   holes.push(slot(0));
   // Recessed flared mouths with a lip and dark, unlit return.
   skin([[44.4,-1.03],[47,-1.03],[47.76,-.55],[48,0]].map(([d,r])=>slot(r).map(p=>F(p,d))),6,[],true);
   panel(F,44.4,slot(-1.03),[],6,53,18);
  }
  panel(F,48,square(35.36,16.4),holes,2,70.72,32.8);
  const light=frame([sign*47.92,1,-29],[sign,0,0]);
  turn(light,[[0,2.06],[.35,2.04],[.48,1.42]],11,16,6);
  group=groups[2];
  turn(light,[[.46,1.16],[.73,1.06],[.94,.72]],5,14,5);
  group=groups[0];
 }
 const face=rect(88.4,37.4,2.3,6);
 const pupil=frame([24,0,0],Z);
 panel(shell,39.7,face,[ring(12.6,40,24,0)],0,88.4,37.4);
 // Metal retaining ring, non-reflective baffles and a convex coated element.
 turn(pupil,[[39.7,12.6],[40.17,12.28],[40.46,11.86],[40.5,11.38],[40.36,10.94],[40,10.55]],7,40);
 turn(pupil,[[40,10.55],[38.03,10.53],[37.75,10.18],[37.62,9.23],[36.3,9.22],[35.96,8.33],[34,8.19]],11,40);
 turn(pupil,[[34,8.19],[34.26,7.88],[34.42,7.48],[34.33,7.16]],8,40);
 group=groups[1];
 const glass=[[34.33,7.16],[35.31,6.4],[36.32,5.08],[36.92,3.3],[37.13,1.56]];
 const bands=glass.map(([d,r])=>ring(r,40).map(p=>vertex(pupil(p,d),uv(5,p[0]/7.16,p[1]/7.16))));
 const axis=vertex([24,0,37.17],uv(5,0,0));
 for(let j=0;j<40;j++){
  const k=(j+1)%40;
  for(let i=1;i<bands.length;i++){
   const a=bands[i-1],b=bands[i];
   group.push(a[j],a[k],b[j],b[j],a[k],b[k]);
  }
  group.push(bands.at(-1)[j],bands.at(-1)[k],axis);
 }
 group=groups[0];
 const back=frame([0,0,0],[0,0,-1]);
 panel(back,39.7,face,[ring(5.3,20,25,0)],3,88.4,37.4);
 const jack=frame([-25,0,0],[0,0,-1]);
 turn(jack,[[39.7,5.3],[40.42,5],[40.5,3.7],[39,3.37],[35.3,3.37]],8,20,6);
 turn(jack,[[35,1.17],[38.9,1.03],[39.24,.79]],7,12,7);
 for(const x of [-38,38])for(const y of [-12,12])
  turn(frame([x,y,-39.55],[0,0,-1]),[[0,1.89],[.49,1.85],[.76,1.55]],13,12,12);
 // Tripod quick release, serrated locking nut and swivel.
 const stem=frame([0,-22.3,0],down);
 turn(stem,[[0,14.4],[1.3,14.3],[1.95,13.4],[2.12,10.7]],11,26);
 turn(stem,[[2.12,10.7],[2.75,11.3],[5.41,11.3],[5.82,10.75]],10,32);
 turn(stem,[[5.82,10.75],[6.02,9.5],[7,9.6],[8.22,10.53],[13,10.44],[16,8.92],[17.4,5.95]],8,24,13);
 for(let i=0;i<3;i++){
  const a=i*2*PI/3+.06,s=sin(a),c=cos(a),angle=folded?.072:.823;
  const pivot=[8.15*s,-33.95,8.15*c],axis=[s*sin(angle),-cos(angle),c*sin(angle)];
  const leg=frame(pivot,axis);
  const pin=frame(pivot,[c,0,-s]);
  turn(pin,[[-4.7,3.9],[-4.2,4.32],[4.18,4.32],[4.7,3.9]],13,14,12);
  turn(frame(pivot,[-c,0,s]),[[4.16,4.3],[4.75,3.9]],13,14,12);
  turn(leg,[[0,4.52],[5.1,4.69],[7.2,4.07],[8.7,3.74]],13,16);
  turn(leg,[[8.7,3.74],[9,3.96],[9.63,3.98],[10,3.73],[45.25,3.49],[46.3,3.62]],8,16);
  turn(leg,[[46.3,3.62],[46.55,3.99],[48.5,4.04],[48.86,3.88]],7,16);
  turn(leg,[[48.86,3.88],[49.14,4.44],[50,4.69],[55.2,4.7],[56.55,4.35],[57.38,3.28],[57.77,1.81]],9,16,9);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(st,2));geo.setIndex(groups.flat());
 geo.computeVertexNormals();
 // Keep the normal continuous across UV seams on the four long fillets.
 for(const i of curved){
  const [x,y]=xyz.slice(3*i,3*i+2);
  const n=new T.Vector3(x-Math.sign(x)*.0419,y-Math.sign(y)*.0164,0).normalize();
  geo.attributes.normal.setXYZ(i,n.x,n.y,0);
 }
 geo.computeTangents();
 for(const a of [geo.attributes.normal,geo.attributes.tangent])
  for(let i=0;i<a.count;i++)if(!(new T.Vector3().fromBufferAttribute(a,i).lengthSq()>.9))throw Error('Invalid basis '+i);
 return {geo,groups};
}

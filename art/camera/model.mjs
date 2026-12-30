// V-124 in millimetres. Sensor looks down -Z; the operator sits at +Z.
// Loft the housing through continuously changing sections. All panel parts
// are authored in the open pose and rotate together at the vertical spindle.
import * as T from '../../web/vendor/three.js';
const {sin,cos,hypot,PI}=Math;
const tile=(i,u,v)=>[(i%4*512+256+u*237)/2048,(Math.floor(i/4)*512+256+v*237)/2048];
const ring=(r,n,y=0)=>Array.from({length:n},(_,i)=>[r*cos(i*2*PI/n),y+r*sin(i*2*PI/n)]);
function contour(w,h,r,n,cx=0,cy=0){
 const pts=[];
 for(let q=0;q<4;q++){
  const R=Array.isArray(r)?r[q]:r;
  const x=cx+(q===0||q===3?1:-1)*(w/2-R),y=cy+(q<2?1:-1)*(h/2-R);
  for(let i=0;i<=n;i++){
   const a=(q+i/n)*PI/2;
   pts.push([x+R*cos(a),y+R*sin(a)]);
  }
 }
 return pts;
}
const axes={
 rear:(u,v,z)=>[u,v,z],front:(u,v,z)=>[-u,v,-z],
 left:(u,v,z)=>[-z,v,u],right:(u,v,z)=>[z,v,-u],
 top:(u,v,z)=>[u,z,-v],base:(u,v,z)=>[u,-z,v]
};
export function generate(far){
 const xyz=[],st=[],groups=[[],[],[],[],[]];
 let group=groups[0];
 function vertex(p,uv){xyz.push(...p.map(v=>v*.001));st.push(...uv);return xyz.length/3-1}
 function skin(rows,mat,uv){
  const n=rows[0].length,arc=[0],row=rows[rows.length>>1];
  for(let i=0;i<n;i++)arc.push(arc[i]+hypot(...row[i].map((v,j)=>v-row[(i+1)%n][j])));
  let prev;
  rows.forEach((section,k)=>{
   const ids=[];
   for(let j=0;j<=n;j++){
    const p=section[j%n];
    ids.push(vertex(p,uv?uv(p):tile(mat,arc[j]/arc[n]*2-1,k/(rows.length-1)*2-1)));
   }
   if(prev)for(let j=0;j<n;j++)
    group.push(prev[j],prev[j+1],ids[j],ids[j],prev[j+1],ids[j+1]);
   prev=ids;
  });
 }
 // Convex sections use an interior vertex, keeping the cap UV planar.
 function cap(row,mat,back=false){
  const mid=[0,1,2].map(j=>row.reduce((s,p)=>s+p[j],0)/row.length);
  const c=vertex(mid,tile(mat,0,0));
  const ids=row.map((p,i)=>{
   const [u,v]=row.tex[i];
   return vertex(p,tile(mat,back?-u:u,v));
  });
  for(let j=0;j<ids.length;j++){
   const a=ids[j],b=ids[(j+1)%ids.length];group.push(c,back?b:a,back?a:b);
  }
 }
 function profile(axis,centre,loop,d,w,h){
  const p=loop.map(([u,v])=>axes[axis](u,v,d).map((a,i)=>a+centre[i]));
  p.tex=loop.map(([u,v])=>[2*u/w,-2*v/h]);return p;
 }
 const hi=far?2:5,lo=far?1:3,N=far?20:44;
 function plate(axis,centre,w,h,t,r,b,mat=9,edge=9,inside=null,n=lo){
  const sections=far?[[0,0],[0,t-b],[b,t]]:[[b*.46,0],[0,b*.56],[0,t-b],[.29*b,t-.29*b],[b,t]];
  const rows=sections.map(([inset,z])=>profile(axis,centre,contour(w-2*inset,h-2*inset,r-inset,n),z,w-2*inset,h-2*inset));
  skin(rows,edge);cap(rows.at(-1),mat);if(inside!==null)cap(rows[0],inside,true);
 }
 function lathe(axis,centre,sections,edge,mat=null,n=N,back=null){
  const rows=sections.map(([d,r])=>profile(axis,centre,ring(r,n),d,r*2,r*2));
  skin(rows,edge);
  if(mat!==null)cap(rows.at(-1),mat);if(back!==null)cap(rows[0],back,true);
 }
 // Upper barrel blends into a flatter base toward the removable rear pack.
 const sections=[
  [-44,48,57,20,5,1.3],[-42,51,60,21,6,1],[-39,52,61,22,6,.8],
  [-30,52.4,61.4,22,6.1,.7],[-29.5,51.9,60.9,21.8,6,.7],
  [-28.8,52.35,61.4,21.8,6,.7],[1,52.3,61.2,19.5,6.5,.7],
  [24,52.2,60.8,17.4,7,.55],[39,51.8,60.7,14.4,7,.5],
  [42,51,60.1,13.4,7,.5],[44,48,57.4,12,6,.5]
 ];
 const frame=sections.filter((v,i)=>!far||![3,4,8].includes(i)).map(([z,w,h,r,b,y])=>
  profile('rear',[0,y,0],contour(w,h,[r,r,b,b],hi),z,w,h));
 skin(frame,9);cap(frame[0],10,true);cap(frame.at(-1),10);
 plate('base',[0,-28.9,3],44,74,2.1,5,.85,10,10);
 // An arch-shaped front casting carries the multilayer optical barrel.
 const nose=[[-47,47.8,56.9],[-46.5,49.5,58.4],[-44.8,51.7,60.3],[-39.7,52.45,61.45],[-39.2,52.1,60.9]].map(([z,w,h])=>
  profile('rear',[0,.72,0],contour(w,h,[22,22,5,5],hi+1),z,w,h));
 skin(nose,9);cap(nose[0],9,true);
 plate('front',[0,-21.5,-46.82],23.3,10.5,1.65,2.5,.72,3,10);
 const lens=[0,5.5,0];
 lathe('front',lens,[[39.7,24.5],[41,25.9],[45.7,26],[46.3,25.4]],9);
 lathe('front',lens,[[46.2,25.1],[47.1,25.35],[48.35,25.35],[48.75,24.85]],8);
 lathe('front',lens,[[48.6,24.7],[49.1,25.4],[55.2,25.4],[55.9,24.75]],9);
 lathe('front',lens,[[55.7,24.61],[56.24,24.86],[56.74,24.86],[57,24.38]],13);
 lathe('front',lens,[[56.95,24.34],[57.48,24.78],[60.25,24.79],[61.5,24.1],[62,23.2]],9);
 function annulus(z,a,b,material){
  const path=[a,b].map(r=>profile('front',lens,ring(r,N),z,r*2,r*2));
  skin(path,material,p=>tile(material,-p[0]/a,(5.5-p[1])/a));
 }
 annulus(62,23.2,17.45,0);
 lathe('front',lens,[[62,17.45],[61.5,16.9],[59.2,16.88],[58.7,16],[58.4,15.2],[56,14.6],[55.5,13.5],[54,13.4],[53.5,12]],10);
 if(!far){
  lathe('front',lens,[[60,16.95],[59.88,16.6],[59.7,16.55],[59.55,16.93]],8);
  lathe('front',lens,[[56.3,14.75],[56,14.03],[55.7,14.03]],8);
 }
 group=groups[1];
 const glass=[[53.4,12.2],[54.48,10],[55.5,7],[56.1,4],[56.3,1.6]].map(([z,r])=>profile('front',lens,ring(r,N),z,24.4,24.4));
 skin(glass,1,p=>tile(1,-p[0]/12.2,(5.5-p[1])/12.2));cap(glass.at(-1),1);
 group=groups[0];
 // Battery cradle, lock and rear record switch.
 plate('rear',[0,.4,43.3],47,53,4.2,8,1.7,10);
 plate('rear',[-4.5,-1,46.6],32,46,3.8,5.8,1.5,9,10);
 plate('rear',[-4.5,-1,49.4],30.7,44.4,12.6,5.2,2.35,2,9);
 lathe('rear',[18,12,45.9],[[0,5.95],[2.5,6],[3.25,5.65]],10,10,far?10:24);
 lathe('rear',[18,12,49],[[0,4.32],[.56,4.42],[1.22,3.8]],8,14,far?10:24);
 if(!far){
  plate('rear',[17.8,-6,47.3],5.55,12.4,1.4,2,.61,10);
  for(let i=0;i<4;i++)plate('rear',[17.8,-9.6+i*2.35,48.5],4.7,1.22,.91,.56,.34,9,8,null,1);
 }
 // Raised top saddle and rocker, recessed microphone grille.
 plate('top',[0,28.5,3],23,73,4.6,7,1.6,9,10);
 plate('top',[0,32.75,22],19.5,27,1.15,4,.5,6,10);
 const rocker=[[-8,1.8],[-6.3,2.25],[-3.4,1.16],[0,.78],[3.4,1.16],[6.3,2.25],[8,1.8]];
 skin(rocker.map(([x,v])=>profile('right',[0,33.6+v,25.4],contour(12,4,1.7,lo),x,12,4)),9);
 if(!far)for(const x of [-6.6,-5.1,5.1,6.6])plate('top',[x,37.33,25.4],.82,8.2,.73,.37,.22,8,8,null,1);
 plate('top',[0,32.86,-17],16,22,.86,3,.32,10);
 for(let i=0;i<(far?3:6);i++)plate('top',[0,33.52,-24.5+i*(far?7:3)],13,1.68,.78,.81,.35,9,9,null,1);
 // Right-hand grip and padded webbing sweep away from the shell.
 plate('right',[23,-4,4],68,39,5.6,9,2.5,11,10);
 const strap=[];
 for(let i=0;i<=(far?6:15);i++){
  const t=i/(far?6:15),bow=sin(PI*t);
  strap.push(profile('rear',[26.4+11.6*bow**.66,-6.8+5*t,0],contour(4+2*bow,18+3.9*bow,1.85,far?1:2),-31+t*72,5,20));
 }
 skin(strap,12);
 for(const z of [-31,41])plate('right',[24,-4,z],9,24,7.3,3,1.22,9,10);
 // Recessed port door under the monitor, with a split cylindrical hinge.
 plate('left',[-23,-3,6],73,40,3.3,6.2,1.5,7,10);
 plate('left',[-24,-2,-29],12,44,7,3.5,1.6,9);
 const hinge=[-31.7,0,-29];
 for(const [a,b] of [[-23,-13],[-12.68,9],[9.3,19]]){
  lathe('top',hinge,[[a,4.2],[a+.57,4.78],[b-.57,4.78],[b,4.2]],9,10,far?10:18,10);
 }
 function screw(axis,pos){
  lathe(axis,pos,[[0,1.48],[.36,1.57],[.71,1.28]],10,8,10);
  plate(axis,[pos[0],pos[1],pos[2]+.68],2.2,.41,.19,.19,.06,10,10,null,1);
 }
 if(!far)for(const y of [-20,20])for(const x of [-19,19])screw('rear',[x,y,46.95]);
 group=groups[4];
 lathe('rear',[18,-16,47.2],[[0,1.66],[.9,1.58],[1.32,1.28]],10,14,14);
 lathe('front',[-14,-21.6,-46.9],[[0,1.45],[.5,1.51],[1,1.1]],10,14,14);
 group=groups[2];
 // In the folded pose the glass faces inward. The exterior has no image.
 const display=[-73,-2,-33.5];
 plate('rear',display,78.4,46.9,8.98,5.7,1.9,9,9,4,hi);
 plate('rear',[-73,-2,-25.1],77.4,45.7,1.18,5.18,.54,5,10,null,hi);
 plate('rear',[-36.9,-2,-32.2],8.4,29,6.4,3.4,1.2,9);
 group=groups[3];
 plate('rear',[-73,-2,-24.05],66.2,37.4,.51,1.85,.19,15,10);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(st,2));
 geo.setIndex(groups.flat());geo.computeVertexNormals();geo.computeTangents();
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

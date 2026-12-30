// Millimetres. Y up, paper on +Z. One shared atlas with three draw ranges.
import * as T from '../../web/vendor/three.js';
const {cos,sin,PI}=Math,tau=2*PI;
export function generate(far){
 const xyz=[],st=[],groups=[[],[],[]],seams=[];
 let indices=groups[0],seed=913;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function vertex(x,y,z,u,v){
  xyz.push(x*.001,y*.001,z*.001);st.push(u/1024,v/1024);return xyz.length/3-1;
 }
 function bridge(a,b){
  for(let i=1;i<a.length;i++)indices.push(a[i-1],a[i],b[i-1],b[i-1],a[i],b[i]);
 }
 // Follow four tangent lines and four quarter-circles. Blend angular stations
 // into a circular neck without pinching the flat faces at the shoulders.
 const n=far?24:64;
 function section(i,r,corner){
  const k=i/(n/4),q=Math.floor(k),f=k-q,a=q*PI/2;
  const arc=Math.max(0,Math.min(1,2*f-.5))*PI/2;
  const b=r-corner;
  const x=b*Math.min(1,4-4*f)+corner*cos(arc),z=b*Math.min(1,4*f)+corner*sin(arc);
  return [x*cos(a)-z*sin(a),-x*sin(a)-z*cos(a)];
 }
 const top=(x,z)=>3.2-.084*x+.54*sin(z*.37)+.46*cos(x*.61+z*.3)+.29*sin(1.43*z+x);
 function base(y,salt){
  const u=salt?768:256;
  const center=vertex(0,y,0,u,770),rim=[];
  for(let i=0;i<n;i++){
   const [x,z]=section(i,salt?26.5:21,salt?4:6);
   rim.push(vertex(x,y,z,u+x*6,770+z*6));
  }
  for(let i=0;i<n;i++)indices.push(center,rim[(i+1)%n],rim[i]);
 }
 function shell(rows,salt=false,cap=false){
  let prev;
  for(const [y,r,c,round=0,rough=0] of rows){
   const ring=[];
   for(let i=0;i<=n;i++){
    const a=tau*i/n,[sx,sz]=section(i,r,c);
    const x=sx*(1-round)+r*cos(a)*round,z=sz*(1-round)-r*sin(a)*round;
    const h=y+rough*top(x,z);
    const across=1-Math.abs(2*((i*2/n+.25)%1)-1);
    ring.push(cap?vertex(x,h,z,768+x*7.9,768+z*7.9):
     vertex(x,h,z,salt?528+480*across:16+480*i/n,1005-(h+49)*(salt?8:5.45)));
   }
   seams.push([ring[0],ring[n]]);
   if(prev)bridge(prev,ring);
   prev=ring;
  }
  return prev;
 }
 function disk(y,r,count,cx=0,cz=0,up=true,dark=false,grain=false){
  const point=(x,z)=>vertex(x,y+(grain?top(x,z):0),z,dark?250+x:grain?768+x*6:768+x*7.7,dark?486+z*.5:grain?770+z*6:256+z*7.7);
  const mid=point(cx,cz),rim=[];
  for(let i=0;i<count;i++)rim.push(point(cx+r*cos(tau*i/count),cz-r*sin(tau*i/count)));
  for(let i=0;i<count;i++){
   const a=rim[i],b=rim[(i+1)%count];indices.push(mid,up?a:b,up?b:a);
  }
 }
 // Rolled hems, knurled screw band and recessed top. Flutes taper into
 // the hems so the top silhouette remains circular.
 const m=far?32:80;
 function turn(rows,count=m,cx=0,cz=0,dark=false){
  let prev;
  for(const [y,r,flute=0] of rows){
   const ring=[];
   for(let i=0;i<=count;i++){
    const a=tau*i/count,d=r+flute*(i%2);
    ring.push(vertex(cx+cos(a)*d,y,cz-sin(a)*d,12+i/count*488,dark?484:444-(y-30)*6.45));
   }
   seams.push([ring[0],ring[count]]);
   if(prev)bridge(prev,ring);
   prev=ring;
  }
 }
 disk(30.2,27,m,0,0,false,true);
 turn([[30.2,27],[30.4,28],[30.9,28.6],[31.7,28.6],[32.2,28],[32.4,27.7],[33.1,28.25],[35.8,28.25],[36.3,27.94],[36.7,28.3],[37,29],[37.6,29.3]]);
 turn([[37.6,29.3],[38.1,29.3,far?0:.46],[46.9,29.3,far?0:.46],[47.35,29.3]],far?m:192);
 turn([[47.35,29.3],[47.9,29.25],[48.52,28.95],[48.9,28.35],[49,27.6],[49,26.55],[48.85,26],[48.39,25.5],[48.3,25.1]]);
 const loop=(cx,cz,r,count)=>Array.from({length:count},(_,i)=>new T.Vector2(cx+r*cos(i*tau/count),cz-r*sin(i*tau/count)));
 const rim=loop(0,0,25.1,m),holes=[],sides=far?7:14;
 for(let i=0;i<=8;i++){
  const x=i===8?0:12.4*cos(tau*i/8),z=i===8?0:12.4*sin(tau*i/8);
  holes.push(loop(x,z,2.01,sides));
  turn([[48.3,2.01],[48.26,1.81],[48.02,1.61],[46.75,1.61]],sides,x,z);
  disk(46.75,1.61,sides,x,z,true,true);
 }
 const tris=T.ShapeUtils.triangulateShape(rim,holes);
 const face=[...rim,...holes.flat()].map(({x,y})=>vertex(x,48.3,y,768+x*7.7,256+y*7.7));
 for(const [a,b,c] of tris)indices.push(face[a],face[c],face[b]);
 // Hand-cut label, a slightly skewed rectangle with worn, eased corners.
 const cols=far?6:34,rows=far?3:12;
 let last;
 for(let j=0;j<=rows;j++){
  const row=[],v=j/rows;
  for(let i=0;i<=cols;i++){
   const u=i/cols;
   const x=(u-.5)*(44-1.6*Math.abs(2*v-1)**18)-.74*(v-.5)+.17*(rnd()-.5);
   const y=-14+27*(v-.5)+.04*x+(v-.5)*(.34*rnd()-1.6*Math.abs(2*u-1)**24);
   row.push(vertex(x,y,32.24+.055*cos(1.2*x+y*.22)+.04*rnd(),12+488*u,294-282*v));
  }
  if(last)bridge(last,row);
  last=row;
 }
 indices=groups[1];
 shell([[-44.9,26.5,4],[-44,28.3,5.5],[-42,29,6],[-10,29,6],[0,29,6,0,1]],true);
 shell([[0,29,6,0,1],[0,26,6,0,1],[0,18,6,0,1],[0,10,7,0,1],[0,3,3,1,1]],true,true);
 disk(0,3,n,0,0,true,false,true);
 base(-44.9,true);
 // Individual broken facets interrupt the silhouette of the bed.
 if(!far)for(let i=0;i<275;i++){
  const x=rnd()*55-27.5,z=rnd()*55-27.5,y=top(x,z)-.23,a=rnd()*tau,r=.44+1.23*rnd();
  const points=[...Array.from({length:4},(_,j)=>[x+r*cos(a+j*PI/2),y+r*(rnd()-.55),z-r*sin(a+j*PI/2)]),[x+.2,y+r*(.55+.53*rnd()),z]];
  for(let j=0;j<4;j++){
   const u=535+rnd()*445,v=528+rnd()*453;
   for(const [k,id] of [j,(j+1)%4,4].entries())indices.push(vertex(...points[id],u+(k===1?10:0),v+(k===2?10:0)));
  }
 }
 indices=groups[2];
 base(-46.6,false);
 shell([[-46.6,21,6],[-47.6,26,6],[-49,28,6.6],[-49,29.3,7],[-48.65,30.5,7.3],[-47.9,31.4,7.8],[-46.6,32,8],[-44,32,8],[-43.35,31.82,8],[-42.55,32,8],
 [15,32,8],[17,31.85,8.1,.04],[18.6,31.45,8.2,.14],[20.1,30.5,8.6,.32],[21.5,29.1,9,.56],[22.6,27.4,10,.88],[23.6,26.1,12,1],
 [24.7,25.7,12,1],[26.2,25.7,12,1],[26.7,26.9,12,1],[27.2,27.3,12,1],[28.15,27.3,12,1],[28.7,26.85,12,1],[29,25.7,12,1],[31,25.7,12,1]]);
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

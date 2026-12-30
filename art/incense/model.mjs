// Y up in mm. Each stick follows a different bowed centreline. The paper
// tightens around the middle and curls back over itself behind the stamp.
import * as T from '../../web/vendor/three.js';
const {cos,sin,PI}=Math,tau=PI*2;
export function generate(far){
 const xyz=[],st=[],groups=[[],[],[]],seams=[];
 let seed=315;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function vertex(x,y,z,u,v){
  xyz.push(x*.001,y*.001,z*.001);st.push(u/1024,v/1024);return xyz.length/3-1;
 }
 function bridge(group,a,b){
  for(let i=1;i<a.length;i++)group.push(a[i-1],a[i],b[i-1],b[i-1],a[i],b[i]);
 }
 for(let k=0;k<19;k++){
  const outer=k<12,angle=outer?k*PI/6:(k-12)*PI/3+.26;
  const radius=outer?10.37:k<18?5.23:0;
  const r=2.58+.12*rand(),phase=rand()*tau;
  const bottom=k===0?-73.55:-73+rand()*3.8,top=k===4?73.47:69+rand()*4.45;
  const bowX=.84*rand()-.42,bowZ=.84*rand()-.42;
  const sides=far?7:14,tile=8+(k*7%12)*84;
  const shape=Array.from({length:sides},()=>[.976+rand()*.05,rand()-.5,rand()-.5]);
  function ring(y,scale,tip=0,cap=false){
   const f=y/74;
   const reach=radius*(1+.052*f*f);
   const cx=cos(angle)*reach+bowX*f+.12*sin(phase+f*6);
   const cz=-sin(angle)*reach+bowZ*f+.14*cos(phase+f*4);
   const row=[];
   for(let j=0;j<=(scale?sides:0);j++){
    const a=phase+tau*j/sides,[grain,chop,slant]=shape[j%sides];
    const d=r*scale*grain*(1+.022*sin(a*3+phase+y*.14)+.015*cos(y*.36+a));
    const dx=d*cos(a),dz=-d*sin(a);
    const cut=tip*(.24*cos(a+phase)+.44*(tip>0?chop:slant));
    const u=cap?tile+42+dx*10:tile+7+70*j/sides;
    const v=cap?455+dz*10:755-y*3.38;
    row.push(vertex(cx+dx,y+cut,cz+dz,u,v));
   }
   if(scale)seams.push([row[0],row[sides]]);
   return row;
  }
  const rows=far?[[bottom,.88,-1],[bottom+1,1],[0,1],[top-1,1],[top,.88,1]]:
   [[bottom,.83,-1],[bottom+.17,.96,-1],[bottom+.49,1,-1],[bottom+2.7,.99],[-57,1],[-39,.98],[-21,1],
    [0,1],[20,1],[29,1],[39,1],[47,1],[54,1],[60,1],[top-3,1],[top-1.1,1,1],[top-.45,.99,1],[top-.12,.94,1],[top,.83,1]];
  let prev;
  for(const args of rows){
   const next=ring(...args);
   if(prev)bridge(groups[1],prev,next);
   prev=next;
  }
  for(const sign of [-1,1]){
   const y=sign>0?top:bottom;
   let edge=ring(y,far?.88:.83,sign,true);
   if(!far){
    const inner=ring(y-.105*sign,.56,.47*sign,true);
    if(sign>0)bridge(groups[2],edge,inner);else bridge(groups[2],inner,edge);
    edge=inner;
   }
   const center=ring(y-.16*sign,0,0,true)[0];
   for(let i=0;i<sides;i++)groups[2].push(center,edge[i+(sign<0?1:0)],edge[i+(sign>0?1:0)]);
  }
 }
 // Crimped edges, two thicknesses at the lap, and a slight diagonal cut.
 const sides=far?32:116;
 const rows=far?[[0,0],[.5,0],[1,0]]:
  [[0,-.52],[0,-.06],[.004,.025],[.013,.06],[.031,0],[.16,0],[.37,0],[.59,0],[.81,0],[.96,0],[.987,.06],[.997,.035],[1,0],[1,-.52]];
 let prev;
 for(const [f,lip] of rows){
  const row=[];
  for(let i=0;i<=sides;i++){
   const u=i/sides,a=(u-.5)*6.66;
   const crease=.14*cos(a*12)+.038*sin(27*a+f*2)+.052*cos(a*35-f*3);
   const overlap=.38*T.MathUtils.smoothstep(u,.91,.956);
   const radius=13.46+lip+overlap+crease+.19*(2*f-1)**4+.055*sin(f*16+3*a);
   const y=-21+40*f+.59*sin(a+.45)+.28*cos(3*a)+.11*sin(41*a+f)+.12*sin(76*a-f*3);
   const rim=lip<-.4?(f? -4:4):0;
   row.push(vertex(radius*sin(a),y,radius*cos(a),12+u*1000,400-f*388+rim));
  }
  if(prev)bridge(groups[0],prev,row);
  prev=row;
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

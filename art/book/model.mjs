// Coordinates are in mm. A closed volume is +Z face up, with the head at +Y.
// Both poses use the same material. Each rounded section is sampled in column
// order so that the paper and the edge strata follow the same binding curve.
import * as T from '../../web/vendor/three.js';
const {sin,cos,PI,exp,abs}=Math;
const bell=t=>exp(-t*t);
const cover=(x,y)=>[1696+336*x,512-498*y];
const leaves=(x,y)=>[672+656*x,512-496*y];
const cut=(u,v)=>[1360+668*u,1394-356*v];
const leather=(u,v)=>[1358+530*u,2036-232*v];
const elastic=(u,v)=>[1360+672*u,1420+356*v];
export function generate(open){
 const positions=[],uv=[],ids=[];
 function vert(p,t){
  uv.push(t[0]/2048,t[1]/2048);
  positions.push(...p.map(v=>v*.001));
  return positions.length/3-1;
 }
 function quad(a,b,c,d,flip=false){
  if(flip)ids.push(a,c,b,a,d,c);else ids.push(a,b,c,a,c,d);
 }
 function sheet(rows,reverse=false){
  for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++)
   quad(rows[i-1][j-1],rows[i][j-1],rows[i][j],rows[i-1][j],reverse);
 }
 // Discrete sections around each corner preserve continuously rounded
 // silhouettes in the closed fore-edge, the hinge and the open double cover.
 function slab({left,right,h,r0,r1,steps,shape,front,back,side,bevel=0,div=4,ys=[-1,1]}){
  function outline(inset,v){
   const columns=[];
   for(let j=0;j<=div;j++){
    const a=PI*j/(2*div);
    columns.push([left+r0-(r0-inset)*cos(a),h-r0+(r0-inset)*sin(a)]);
   }
   for(const x of steps)columns.push([x,h-inset]);
   for(let j=div;j>=0;j--){
    const a=PI*j/(2*div);
    columns.push([right-r1+(r1-inset)*cos(a),h-r1+(r1-inset)*sin(a)]);
   }
   const rows=columns.map(([x,d])=>ys.map(t=>shape(x,t*d,v)));
   const cap=(f,flip)=>sheet(rows.map(row=>row.map(p=>vert(p,f(...p)))),flip);
   if(v===1&&front)cap(front,false);
   if(v===0&&back)cap(back,true);
   return [...rows.map(row=>row[0]),...rows.at(-1).slice(1,-1),
    ...rows.map(row=>row.at(-1)).reverse(),...rows[0].slice(1,-1).reverse()];
  }
  const rings=bevel?[[bevel,0],[.22*bevel,.13],[0,.36],[0,.64],[.22*bevel,.87],[bevel,1]]:[[0,0],[0,1]];
  const shell=rings.map(([inset,v])=>{
   const ring=outline(inset,v),dist=[0];
   ring.push(ring[0]);
   for(let i=1;i<ring.length;i++)dist[i]=dist[i-1]+Math.hypot(...ring[i].map((p,j)=>p-ring[i-1][j]));
   return ring.map((p,i)=>vert(p,side(dist[i]/dist.at(-1),v)));
  });
  sheet(shell,true);
 }
 if(!open){
  // Laminated boards with a shallow pressed gutter alongside the spine.
  const bow=(x,y)=>.29*sin(x/38)*cos(y/73)-.91*bell((x+55)/2.34)-.18*bell((x-39)/6.7);
  for(const s of [-1,1]){
   slab({left:-62,right:65,r0:2,r1:9,h:90,div:6,bevel:.88,
    steps:[-58,-56,-55,-54,-52,-45,-23,10,31,37,42,49],ys:[-1,-.74,0,.74,1],
    shape:(x,y,f)=>[x,y,s*(7.04+bow(x,y))+(f-(s<0?1:0))*1.93],
    front:coverUV,back:coverUV,side:leather});
  }
  function coverUV(x,y){return cover(x/65,y/90)}
  for(let j=0;j<5;j++){
   const h=87.3+.29*sin(j*4);
   slab({left:-60,right:62.6+sin(j*3.4)*.69,r0:2,r1:7,h,
    steps:[-53,-44,7,44],div:4,
    shape:(x,y,f)=>[x+.24*sin(y/55),y,(j+f-2.5)*(2.91-.17*bell((x+55)/6))],
    front:(x,y)=>[672+656*x/66,1536-496*y/90],side:(u,v)=>cut(u,(j+v)/5)});
  }
  const spine=[];
  for(let j=0;j<=16;j++){
   const a=j*PI/16;
   spine.push([-1,-.988,-.96,-.73,.63,.96,.988,1].map(t=>{
    const lip=bell((abs(t)-1)/.016);
    return vert([-61.9-(3.1-.37*lip)*sin(a),89.7*t,(-8.98+.54*lip)*cos(a)],leather((t+1)/2,j/16));
   }));
  }
  sheet(spine);
  for(const s of [-1,1]){
   const c=vert([-61.8,s*89.7,0],leather(.5,.5));
   const rim=spine.map((row,i)=>{
    const index=row.at(s<0?0:-1);
    return vert(positions.slice(index*3,index*3+3).map(v=>v*1000),leather(.5-.42*sin(i*PI/16),.5-.47*cos(i*PI/16)));
   });
   for(let i=0;i<16;i++){
    const a=rim[i],b=rim[i+1];
    ids.push(c,...(s<0?[b,a]:[a,b]));
   }
  }
  // One continuous woven elastic loop. Its bevel rides around both boards.
  const path=[];
  for(let i=0;i<4;i++)for(let j=0;j<=6;j++){
   const a=(i+j/6)*PI/2;
   path.push([i===0||i===3?88:-88,i<2?7.22:-7.22,cos(a),sin(a)]);
  }
  path.push(path[0]);
  const ribs=[[-5.25,1.51],[-5.25,2.13],[-5,2.48],[-4.5,2.55],[-4,2.46],[-3.72,2.29],[-3.4,2.45],[3.4,2.45],[3.72,2.29],[4,2.46],[4.5,2.55],[5,2.48],[5.25,2.13],[5.25,1.51]];
  sheet(path.map(([y,z,dy,dz],i)=>ribs.map(([x,r],j)=>
   vert([39.3+x,y+r*dy,z+r*dz],elastic(.4+x/13.125+.2*j/(ribs.length-1),i/(path.length-1))))));
 }else{
  const columns=[0,1.3,3,5.4,8.5,13,19,27,41,62,88,103,112];
  const steps=columns.slice(1).reverse().map(x=>-x).concat(columns);
  const binding=x=>.84*bell(x/6)+.38*bell((abs(x)-5.6)/1.9);
  slab({left:-130,right:130,h:90,r0:9,r1:9,bevel:.86,steps,div:6,
   shape:(x,y,t)=>[x,y,binding(x)+2.05*t],
   front:(x,y)=>cover(x/130,y/90),back:(x,y)=>cover(x/130,y/90),side:leather});
  const height=(x,y,f)=>{
   const a=abs(x);
   const swelling=3.55*bell((a-26)/36)-.011*a+1.4*bell(a/80);
   const curl=.65*sin(x/34+y/69)+.35*sin(y/33+x/22)+1.4*(y/88)**6*bell((a-124)/17);
   return 2.04+binding(x)+f*(1.9+(5.97+swelling+curl)*(1-exp(-a/6.5)));
  };
  // Slightly offset signatures. The top leaf lifts clear of the block near the corners.
  const layers=[0,.35,.64,.84,.948,1];
  for(let j=0;j<layers.length-1;j++){
   const last=j===layers.length-2,l=127.7-j*.74,r=127.9-j*.86;
   const lower=layers[j],upper=layers[j+1];
   slab({left:-l,right:r,h:87.8-.23*j,r0:7,r1:7,steps,div:4,
    ys:last?[-1,-.95,-.81,-.55,0,.51,.82,.95,1]:[-1,-.81,0,.82,1],
    shape:(x,y,t)=>{
     const f=lower+(upper-lower)*t;
     return [x+.42*sin(y/29)*f,y+.43*sin(x/22)*f,height(x,y,f)+
      (last?(.72+.54*t)*bell((x-119)/17)*bell((y+83)/12):0)];
    },
    front:last?(x,y)=>leaves(x/125,y/87):(x,y)=>[672+656*x/128,1536-496*y/88],
    side:(u,v)=>cut(u,lower+(upper-lower)*v)});
  }
  // Thread catches in the valley at eight stitch holes.
  for(let i=0;i<8;i++){
   const y=(3.5-i)*122*87/496;
   const thread=[];
   for(let j=0;j<=6;j++){
    const x=(j-3)*.51;
    thread.push(Array.from({length:7},(_,k)=>{
     const a=PI*k/3;
     return vert([x,y+.27*cos(a)+.11*x,6.2-.34*(x**4)+.27*sin(a)],[1940+13*j,1860+18*k]);
    }));
   }
   sheet(thread,true);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setIndex(ids);geo.computeVertexNormals();geo.computeTangents();
 for(const a of [geo.attributes.normal,geo.attributes.tangent]){
  for(let i=0;i<a.count;i++)if(!(new T.Vector3().fromBufferAttribute(a,i).lengthSq()>.9))throw Error('Invalid basis '+i);
 }
 return {geo,groups:[ids]};
}

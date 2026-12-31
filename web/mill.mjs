import * as T from './vendor/three.js';
import {plates} from './plates.mjs';

// Profiles are drawn in millimetres. Positive Z is the finished face.
// Tool paths generate one indexed mesh per rigid assembly, including its
// different coatings, curved shoulders, undercuts, and wear along edges.
export const oak=1,across=2,enamel=3,alloy=4,brass=5,resin=6,transfer=7,
 rain=8,frost=9,pilot=10,locator=11,wired=12,outer=13;
const V=(...a)=>new T.Vector3(...a),pi=Math.PI;
const paths=new Map();
function corners(n,crown){
 const key=n+':'+crown;
 if(paths.has(key))return paths.get(key);
 const points=[];
 for(let q=0;q<4;q++){
  const sx=q===0||q===3?1:-1,sy=q<2?1:-1;
  for(let j=0;j<=n;j++){
   const a=(q+j/n)*pi/2;
   points.push([sx,sy,Math.cos(a),Math.sin(a)]);
  }
  if(!q&&crown)for(let j=1;j<crown;j++)points.push([1-2*j/crown,1,0,1]);
 }
 paths.set(key,points);
 return points;
}
export class Mill{
 constructor(far=false){this.far=far}
 pos=[];norm=[];rgb=[];surface=[];uv=[];wear=[];index=[];
 frame=new T.Matrix4();hand=1;
 // Nest an operation on a different workplane. A mirrored part needs the
 // opposite winding, including its bores and the inner wall of the lip.
 at(x,y,z,fn,rx=0,ry=0,rz=0,mirror=1){
  const prev=this.frame;
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
  if(mirror<0)m.scale(V(-1,1,1));
  this.frame=prev.clone().multiply(m.setPosition(x,y,z));this.hand*=mirror;
  fn();
  this.hand*=mirror;this.frame=prev;
 }
 vertex(x,y,z,u,v,w,c,m,edge=0,ao=1,a,b){
  const f=this.frame.elements;
  const px=(f[0]*x+f[4]*y+f[8]*z+f[12])*.001;
  const py=(f[1]*x+f[5]*y+f[9]*z+f[13])*.001;
  const pz=(f[2]*x+f[6]*y+f[10]*z+f[14])*.001;
  this.pos.push(px,py,pz);
  const nx=f[0]*u+f[4]*v+f[8]*w,ny=f[1]*u+f[5]*v+f[9]*w,nz=f[2]*u+f[6]*v+f[10]*w;
  this.norm.push(nx,ny,nz);
  this.rgb.push(c>>16,c>>8&255,c&255);
  this.surface.push(m);
  this.wear.push(Math.round(255*edge),Math.round(255*ao));
  if(a!==undefined)this.uv.push(a,b);
  else this.uv.push(px+.38*pz,py+.64*pz);
 }
 tri(a,b,c,flip=false){
  if((this.hand<0)!==flip)this.index.push(a,c,b);
  else this.index.push(a,b,c);
 }
 stitch(n){
  const start=this.surface.length-2*n;
  for(let j=0;j<n;j++){
   const a=start+j,b=start+(j+1)%n;
   this.tri(a,b,a+n);this.tri(b,b+n,a+n);
  }
 }
 // The toolpath follows [inset, depth, exposed edge, ambient light].
 // A vertical change rolls over a rim, a purely radial one cuts a flat.
 profile(x,y,z,w,h,r,profile,c,m,segments=3,rise=0){
  const loop=corners(this.far?1:segments,rise?(this.far?5:12):0);
  profile.forEach(([s,d,e,ao,tint],k)=>{
   const [s0,d0]=profile[k-1]||profile[k],[s1,d1]=profile[k+1]||profile[k];
   const dist=Math.hypot(s1-s0,d1-d0),rad=Math.max(.35,r-s);
   const a=w/2-s-rad,b=h/2-s-rad;
   for(const [sx,sy,nx,ny] of loop){
    const arch=rise&&sy===1?rise*(1-sx*sx):0,skew=arch?2*rise*sx/a:0;
    this.vertex(x+sx*a+nx*rad,y+sy*b+ny*rad+arch,z+d,(nx+skew)*(d1-d0)/dist,ny*(d1-d0)/dist,(s1-s0)/dist,tint??c,m,e,ao);
   }
   if(k)this.stitch(loop.length);
  });
 }
 face(x,y,z,w,h,r,c,m,back=false,art=null,rise=0,ao=1,n=3){
  const start=this.surface.length;
  const loop=corners(this.far?1:n,rise?(this.far?5:12):0);
  const stroke=(u,v)=>{
   let a=u/w+.5,b=.5-v/h;
   if(art){const [x0,y0,dx,dy]=plates[art];a=(x0+dx*a)/2048;b=(y0+dy*b)/2048}
   else if(m!==rain&&m!==frost&&m!==outer&&m!==wired)a=b=undefined;
   this.vertex(x+u,y+v,z,0,0,back?-1:1,c,m,0,ao,a,b);
  };
  stroke(0,0);
  loop.forEach(([sx,sy,nx,ny],i)=>{
   stroke((w/2-r)*sx+nx*r,(h/2-r)*sy+ny*r+(sy===1?rise*(1-sx*sx):0));
   this.tri(start,start+i+1,start+(i+1)%loop.length+1,back);
  });
 }
 // Pressed plate with a rolled edge on both sides, or a moulded seat with
 // an unseen back. Face quadrants match the outer edge even at the low LOD.
 press(x,y,z,w,h,d,r,c,m,bevel=2,back=false,n=3){
  const b=Math.min(bevel,r*.82,d*.45);
  this.profile(x,y,z,w,h,r,this.far?[[0,0,.1,.56],[0,d-b,.4],[b,d,.57]]:
    [[b,0,0,.55],[b*.22,b*.24,.22,.71],[0,b,.3,.85],[0,d-b,.5],[b*.28,d-b*.24,.91],[b,d,.26]],
    c,m,n);
  this.face(x,y,z+d,w-2*b,h-2*b,r-b,c,m,false,null,0,1,n);
  if(back)this.face(x,y,z,this.far?w:w-2*b,this.far?h:h-2*b,this.far?r:r-b,c,m,true,null,0,1,n);
 }
 print(x,y,z,w,h,r,key){
  this.face(x,y,z,w,h,r,0xffffff,transfer,false,key);
 }
 // Turned profiles [depth, radius, exposed edge, light]. A near-zero
 // radius may be left inside a mating part; free ends are capped.
 turn(x,y,z,profile,c,m,n=20,cap=true){
  if(this.far)n=Math.max(6,n>>1);
  const rings=[];
  for(let j=0;j<n;j++)rings.push([Math.cos(j*2*pi/n),Math.sin(j*2*pi/n)]);
  profile.forEach(([d,r,e,ao],k)=>{
   const [z0,r0]=profile[k-1]||profile[k],[z1,r1]=profile[k+1]||profile[k];
   const length=Math.hypot(z1-z0,r0-r1),out=(z1-z0)/length;
   for(const [u,v] of rings)this.vertex(x+u*r,y+v*r,z+d,u*out,v*out,(r0-r1)/length,c,m,e,ao);
   if(k)this.stitch(n);
  });
  if(cap)for(const flip of [true,false]){
   const [d,r,,,]=flip?profile[0]:profile.at(-1),start=this.surface.length;
   for(const [u,v] of rings)this.vertex(x+u*r,y+v*r,z+d,0,0,flip?-1:1,c,m);
   for(let j=1;j<n-1;j++)this.tri(start,start+j,start+j+1,flip);
  }
 }
 // Variable section along a spine. Transport the frame through each
 // bend so the flattened sides of a lever do not roll around its axis.
 sweep(path,c,m,count=14,flat=1){
  const n=this.far?Math.max(6,count>>1):count;
  const points=path.map(([x,y,z])=>V(x,y,z));
  let u=null;
  points.forEach((p,k)=>{
   const prev=points[k-1]||p,next=points[k+1]||p;
   const t=p.clone().sub(prev).normalize().add(next.clone().sub(p).normalize()).normalize();
   if(!u)u=Math.abs(t.y)>.9?V(1,0,0):V(0,1,0);
   u.addScaledVector(t,-t.dot(u)).normalize();
   const v=V().crossVectors(t,u);
   const dr=((path[k+1]||path[k])[3]-(path[k-1]||path[k])[3])/next.distanceTo(prev);
   for(let j=0;j<n;j++){
    const a=2*pi*j/n,r=path[k][3];
    const q=p.clone().addScaledVector(u,r*Math.cos(a)*flat).addScaledVector(v,r*Math.sin(a));
    const normal=u.clone().multiplyScalar(Math.cos(a)/flat).addScaledVector(v,Math.sin(a)).addScaledVector(t,-dr).normalize();
    this.vertex(q.x,q.y,q.z,normal.x,normal.y,normal.z,c,m,path[k][4]??.22);
   }
   if(k)this.stitch(n);
  });
 }
 screw(x,y,z,r,c=0xa79c80,m=alloy){
  if(this.far)return;
  this.turn(x,y,z,[[0,r*1.17,0,.42],[.1*r,r*1.14,.24,.68],[.14*r,r,.3],[.38*r,r*.88,.8],[.49*r,r*.55,.21]],c,m,12);
  this.at(x,y,z,()=>this.face(0,0,.51*r,1.44*r,.255*r,.1*r,0x211f19,resin,false,null,0,1,1),0,0,(x*1.31+y*.63)%pi);
 }
 done(){
  const geo=new T.BufferGeometry();
  geo.setIndex(this.index);
  geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(this.norm,3));
  geo.setAttribute('tint',new T.Uint8BufferAttribute(this.rgb,3,true));
  geo.setAttribute('surface',new T.Uint8BufferAttribute(this.surface,1));
  geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
  geo.setAttribute('finish',new T.Uint8BufferAttribute(this.wear,2,true));
  geo.computeBoundingSphere();
  return geo;
 }
}

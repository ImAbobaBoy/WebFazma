// Offline orthographic depth pass for the relief on each type of fitting.
// Rasterise the actual meshes at twice the target resolution; no GPU needed.
import * as T from '../../web/vendor/three.js';
import {Fittings,cavityChart} from '../../web/fittings.mjs';
const world=new Fittings(new T.Scene(),{uniforms:{}},[]);
const rendered=new Map();
for(const {near,mesh} of world.parts){
 const chart=cavityChart(mesh.name);
 if(!chart)continue;
 const [u,v,w,h,x0,y0,dx,dy]=chart;
 if(rendered.has(u+','+v))continue;
 rendered.set(u+','+v,true);
 const W=w*2,H=h*2,X=W/dx,Y=H/dy;
 const z=new Float32Array(W*H).fill(-90);
 const pos=near.attributes.position,index=near.index.array;
 const point=i=>[(pos.getX(i)*1000-x0)*X,(pos.getY(i)*1000-y0)*Y,pos.getZ(i)*1000];
 for(let j=0;j<index.length;j+=3){
  const [x,y,d]=point(index[j]),[x2,y2,d2]=point(index[j+1]),[x3,y3,d3]=point(index[j+2]);
  const a=x2-x,b=y2-y,c=x3-x,e=y3-y,det=a*e-b*c;
  if(Math.abs(det)<.001)continue;
  const xStart=Math.max(0,Math.floor(Math.min(x,x2,x3))),yStart=Math.max(0,Math.floor(Math.min(y,y2,y3)));
  const xEnd=Math.min(W,Math.ceil(Math.max(x,x2,x3))),yEnd=Math.min(H,Math.ceil(Math.max(y,y2,y3)));
  for(let iy=yStart;iy<yEnd;iy++)for(let ix=xStart;ix<xEnd;ix++){
   const s=ix+.5-x,t=iy+.5-y,l=(s*e-t*c)/det,r=(t*a-s*b)/det;
   if(l<0||r<0||l+r>1)continue;
   const k=iy*W+ix;
   z[k]=Math.max(z[k],d+l*(d2-d)+r*(d3-d));
  }
 }
 const header=new Float32Array([u,v,w,h,Math.abs(X)]);
 process.stdout.write(Buffer.from(header.buffer));
 process.stdout.write(Buffer.from(z.buffer));
}

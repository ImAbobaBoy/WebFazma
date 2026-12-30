// Y up in mm. Positive Y points out of the optical end, +Z is the switch.
import * as T from '../../web/vendor/three.js';
const {cos,sin,PI}=Math,tau=2*PI;
export function generate(far){
 const xyz=[],st=[],seams=[],groups=[[],[],[],[],[],[]];
 let group=groups[0];
 const n=far?22:64;
 function vertex(p,uv){
  xyz.push(...p.map(a=>a*.001));st.push(uv[0]/1024,uv[1]/1024);return xyz.length/3-1;
 }
 function bridge(a,b){
  for(let i=1;i<a.length;i++)group.push(a[i-1],a[i],b[i-1],b[i-1],a[i],b[i]);
 }
 // The profile can double back through a lip or throat. UVs follow the
 // surface instead of the bounding box, including horizontal ledges.
 const metal=(u,v)=>[12+1000*u,12+482*v];
 const knurl=(u,v)=>[12+488*u,524+488*v];
 const ring=(u,v)=>knurl(u,.118*v);
 const rubber=(u,v)=>[526+228*u,531+222*v];
 const chrome=(u,v)=>[784+224*u,527+222*v];
 const crystal=(u,v,x,z)=>[638+x*34,895+z*34];
 const braid=(u,v)=>[780+232*u,784+224*v];
 const crown=(x,z)=>[252+13*x,259+13*z];
 function sweep(profile,tex=metal,count=n,center=[0,0],side=false){
  let last;
  for(let j=0;j<profile.length;j++){
   const [y,r,flute=0]=profile[j],row=[];
   for(let i=0;i<=count;i++){
    const u=i/count,a=tau*(u-.5),d=r+(i%2)*flute;
    const x=d*sin(a),z=d*cos(a);
    const p=side?[x+center[0],center[1]-z,y]:[center[0]+x,y,center[1]+z];
    row.push(vertex(p,tex(u,j/(profile.length-1),x,z)));
   }
   seams.push([row[0],row[count]]);
   if(last)bridge(last,row);
   last=row;
  }
 }
 function disk(y,r,count,tex,center=[0,0],side=false,up=true){
  const pt=(x,z)=>vertex(side?[x+center[0],center[1]-z,y]:[center[0]+x,y,center[1]+z],tex(x,z));
  const mid=pt(0,0),rim=[];
  for(let i=0;i<count;i++)rim.push(pt(r*sin(tau*i/count),r*cos(tau*i/count)));
  for(let i=0;i<count;i++){
   const j=(i+1)%count;group.push(mid,rim[up?i:j],rim[up?j:i]);
  }
 }
 // Recessed tail plug, rolled impact ring and separate checkered end cap.
 disk(-72.72,9.3,n,crown,[0,0],false,false);
 if(!far)for(const r of [3,5.1,7.2]){
  sweep([[-72.72,r-.35],[-72.99,r-.15],[-72.99,r+.15],[-72.72,r+.35]],metal,40);
 }
 sweep([[-72.72,9.3],[-72.88,9.69],[-73.65,9.91],[-74,10.36],[-74,13.2],
  [-73.87,13.65],[-73.47,14.04],[-72.8,14.2],[-71.85,14.2],[-71.4,13.97],[-71.2,13.7]]);
 sweep([[-71.2,13.7],[-70.9,14.05],[-64.4,14.05],[-64.05,13.72]],ring);
 sweep([[-64.05,13.72],[-63.89,14.08],[-63.53,14.23],[-61.8,14.23],[-61.43,14.09],
  [-60.96,13.12],[-60.48,12.85],[-60,12.85],[-59.75,13.66],[-59.4,13.78],[-57.7,13.78],
  [-57.36,13.56],[-57.03,13.08],[-55.83,12.87],[-54.9,12.87],[-54.55,13.03]]);
 sweep([[-54.55,13.03],[-54.17,13.38],[6.88,13.38],[7.24,13.04]],knurl);
 // Smooth neck flares into a stepped heat sink, then the lens barrel.
 sweep([[7.24,13.04],[7.72,12.9],[8.46,12.9],[9.18,13.24],[9.63,13.72],[10.13,13.89],
  [11.77,13.89],[12,13.65],[12.25,13.07],[12.89,13.07],[13.17,13.92],[13.64,14.25],
  [24.36,14.25],[26,14.39],[27.54,14.9],[29.21,15.78],[31.81,17.41],[33.5,18.22],
  [34.85,18.5],[35.96,18.51],[36.44,18.31],[36.72,17.32]]);
 for(let i=0;i<3;i++){
  const y=36.72+i*3.4,r=18.8+i*.38;
  sweep([[y,17.32],[y+.66,17.32],[y+.97,r-.41],[y+1.31,r],
   [y+2.64,r],[y+3.06,r-.28],[y+3.4,17.32]]);
 }
 sweep([[46.92,17.32],[47.48,17.32],[47.81,19.37],[48.28,19.89],[48.88,20],
  [51.83,20],[52.17,19.78],[52.37,19.5]]);
 sweep([[52.37,19.5],[52.68,19.81],[58.41,19.81],[58.73,19.5]],ring);
 sweep([[58.73,19.5],[59,19.88],[59.43,20],[62.72,20],[63.15,19.76],[63.48,19.02],
  [63.94,19.02],[64.2,19.75],[64.54,19.93],[71.7,19.93],[72.61,19.75],[73.35,19.21],
  [73.87,18.55],[74,17.77],[73.89,17.27],[73.54,16.96],[72.96,16.89],
  [72.32,16.89],[72.21,16.53],[71.85,16.4],[67.02,16.4],[66.5,15.82],[66.2,15.49]]);
 disk(66.2,15.49,n,(x,z)=>[506+16*x,255+13*z]);
 // Seven separate spun reflectors, slightly recessed lenses and retaining rims.
 const m=far?10:24;
 for(let i=0;i<=6;i++){
  const a=i*tau/6,center=i===6?[0,0]:[9.4*cos(a),9.4*sin(a)];
  group=groups[1];
  sweep(far?[[66.13,4.41],[67.1,4.37],[66.32,3.06]]:[[66.13,4.41],[66.8,4.5],[67.1,4.37],[67.1,3.98],[66.98,3.85],
   [66.39,3.5],[66.32,3.06]],chrome,m,center);
  group=groups[2];
  sweep(far?[[66.3,3.12],[67.91,2.26],[68.46,.32]]:[[66.3,3.12],[66.87,3.06],[67.42,2.77],[67.91,2.26],
   [68.23,1.56],[68.41,.84],[68.46,.32]],crystal,m,center);
  disk(68.46,.32,m,(x,z)=>crystal(0,0,x,z),center);
 }
 // Flush side switch in a machined recess and a small pilot window.
 const button=[0,19.36],b=far?16:36;
 group=groups[0];
 sweep([[12.34,6.51],[13.92,6.63],[14.58,6.23],[14.97,5.84],[15.08,5.3],
  [14.93,4.99],[14.45,4.84]],metal,b,button,true);
 group=groups[3];
 sweep([[14.24,4.87],[15.08,4.8],[15.69,4.49],[15.9,4.2]],rubber,b,button,true);
 disk(15.9,4.2,b,(x,z)=>[640+24*x,640+24*z],button,true);
 group=groups[5];
 sweep([[15.7,1.06],[16.27,1.03],[16.56,.84],[16.7,.53]],crystal,12,[0,29.9],true);
 disk(16.7,.53,12,(x,z)=>crystal(0,0,x,z),[0,29.9],true);

 // A braided loop and rolled keeper lie flat alongside the torch. The
 // shader hinges the loose section down from the eyelet when carried.
 function tube(points,r,w,segments,sides,tex){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const axis=new T.Vector3(0,0,1),tangent=new T.Vector3(),normal=new T.Vector3(),bitangent=new T.Vector3();
  let prev;
  for(let i=0;i<=segments;i++){
   const p=curve.getPoint(i/segments),row=[];
   curve.getTangent(i/segments,tangent);
   normal.crossVectors(tangent,axis).normalize();bitangent.crossVectors(tangent,normal);
   for(let j=0;j<=sides;j++){
    const a=tau*j/sides;
    const v=p.clone().addScaledVector(normal,r*cos(a)).addScaledVector(bitangent,w*sin(a));
    row.push(vertex(v.toArray(),tex(j/sides,i/segments)));
   }
   seams.push([row[0],row[sides]]);
   if(prev)bridge(prev,row);
   prev=row;
  }
 }
 group=groups[0];
 tube([[-12,-64,0],[-15,-64.7,0],[-16.9,-66.8,0],[-16.75,-69,0],[-14,-70.8,0],[-12,-71,0]],1.15,1.2,far?7:16,8,metal);
 group=groups[4];
 tube([[-15.6,-68,1.4],[-20,-71,-4],[-26,-69,-10],[-32,-64,-13]],.98,.97,9,6,braid);
 tube([[-15.6,-68,1.4],[-15.2,-67,-1],[-20,-70,-6],[-26,-68,-10],[-32,-63,-13]],.83,.83,9,6,braid);
 tube([[-30,-66,-12],[-43,-59,-13.7],[-51,-34,-14.5],[-54,1,-16],[-50,24,-17.5],
  [-40,30,-17.9],[-30,23,-17.6],[-28,-5,-16.3],[-31,-36,-14.6],[-30,-66,-12]],2.16,.94,far?32:86,far?6:10,braid);
 group=groups[0];
 tube([[-27,-69,-10.7],[-29,-66.4,-12],[-33,-60,-13.2]],4.29,2.08,8,10,metal);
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

import * as T from './vendor/three.js';

// Only the portions of the operator's gloves inside the view frustum.
// Sections follow the asymmetric flexed joints in the meter's local mm space.
// Width, depth and the pressure creases vary independently along each digit.
export function makeGrip(light,fibre,model='emf-05'){
 const vertices=[],st=[],ids=[],ambient=[];
 const axis=new T.Vector3(),side=new T.Vector3(),upper=new T.Vector3();
 const ringSize=28,tau=2*Math.PI;
 function pad(points,guide,length,knuckle,thumb){
  const first=vertices.length/3,rows=(points.length-1)*3;
  const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)),false,'catmullrom',.46);
  const sizes=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(v[3],v[4],0)),false,'catmullrom',.45);
  const guideVector=new T.Vector3(...guide);
  for(let i=0;i<=rows;i++){
   const k=i/rows,c=path.getPoint(k),width=sizes.getPoint(k);
   path.getTangent(k,axis);
   side.crossVectors(axis,guideVector).normalize();
   upper.crossVectors(side,axis).normalize();
   const s=k*length;
   for(let j=0;j<=ringSize;j++){
    const a=tau*j/ringSize,dx=Math.cos(a),dy=Math.sin(a);
    const falloff=Math.exp(-((s-knuckle)**2)/37);
    const fold=falloff*Math.sin(1.43*s+2.6*dx+.72*dy);
    const rim=Math.exp(-((Math.abs(dx)-.78)**2)*180)*Math.max(dy,0);
    const d=1-.036*falloff+.035*fold+.034*rim;
    const w=width.x*d*Math.sign(dx)*Math.abs(dx)**.89;
    const h=width.y*d*Math.sign(dy)*Math.abs(dy)**.87;
    const p=c.clone().addScaledVector(side,w).addScaledVector(upper,h);
    vertices.push(p.x*.001,p.y*.001,p.z*.001);
    st.push((length-s)*.001,a);
    const contact=thumb?Math.min(1,.34+Math.max(0,p.z-23)*.052):Math.min(1,.31+Math.max(0,-p.x-18)*.048);
    ambient.push(contact);
    if(i===rows||j===ringSize)continue;
    const b=first+i*(ringSize+1)+j;
    ids.push(b,b+ringSize+1,b+1,b+1,b+ringSize+1,b+ringSize+2);
   }
  }
 }
 if(model==='uv-365'){
  // Hold the knurled barrel low, thumb beside the recessed switch.
  pad([[103,-152,-42,33,32],[77,-111,-32,34,32],[52,-77,-19,31,29],
   [37,-53,-9,25,24],[31,-29,-3,21,19],[27,-12,-6,15,14],
   [24,-4,-10,8,8],[23,1,-11,.2,.2]],[1,0,0],150,75,false);
  for(let i=0;i<4;i++){
   const y=-18-i*16,r=1-i*.035;
   pad([[31,y-6,-8,8,8],[19,y-5,-16,10,10],[3,y-3,-22,10,9],
    [-11*r,y,-19,9.5,9],[-21*r,y+1,-9,9,9],[-21*r,y+2,4,9,9],
    [-16*r,y+2,14,8,8],[-9*r,y+1,19,6,6],[-5*r,y,20,.2,.2]],
    [0,1,0],84,46,false);
  }
  pad([[51,-75,-13,.3,.3],[44,-61,-6,16,14],[38,-42,7,18,17],[32,-23,15,16,14],
   [26,-11,17,13,12],[21,-1,18,11,11],[17,7,19,10,10],
   [14,12,19,8,8],[12,15,19,5,5],[11,16.5,19,.2,.2]],
   [0,0,1],108,65,true);
 }else if(model==='tonic'){
  pad([[124,-139,1,29,30],[76,-83,3,33,28],[49,-53,0,29,26],
   [37,-32,-6,24,21],[32,-14,-9,16,16],[29,-3,-12,10,9],[26,1,-14,.2,.2]],[1,0,0],149,96,false);
  for(let i=0;i<3;i++){
   const y=1-i*16;
   pad([[33,y-6,-9,.2,.2],[24,y-6,-18,10,10],[9,y-4,-26,10,9],
    [-10,y,-26,9,9],[-23,y+1,-16,9,9],[-27,y+2,-3,8.5,8],
    [-26,y+3,6,8,7.5],[-24,y+3,11,7,6],[-22,y+3,14,4.7,4.2],[-21,y+3,15.4,.3,.3]],
    [0,1,0],86,48,false);
  }
  pad([[49,-55,4,19,19],[43,-39,12,17,17],[36,-29,14,15,14],
   [31,-21,15,12,12],[26,-16,16,11,11],[22,-11,19,9,10],[17,-10,21,6,7],[14,-10,22,.2,.2]],
   [0,0,1],81,51,true);
 }else if(model==='tonic-cap'){
  // Left hand, around the lid's local spindle. Thumb in front, index
  // and middle finger curled over the reverse side of the cap.
  pad([[-490,-215,9,38,38],[-302,-115,15,31,34],[-171,-43,12,33,30],[-94,-4,6,31,28],
   [-61,11,-4,27,26],[-47,14,-9,21,21],[-34,16,-14,13,16],[-24,16,-16,.2,.2]],
   [0,0,1],242,165,false);
  pad([[-65,3,7,18,19],[-52,2,13,16,16],[-42,2,14,13,14],
   [-34,1,14,12,12],[-29,1,15,10,11],[-25,0,16,9,9],[-21,-1,18,7,6],
   [-17,-1,19,.2,.2]],[0,0,1],54,30,true);
  pad([[-42,15,-9,11,12],[-26,18,-16,11,11],[-8,16,-24,10,10],
   [9,13,-24,10,9],[22,9,-15,9,9],[29,5,-4,8,8],[28,3,5,7,7],
   [26,2,9,.2,.2]],[0,1,0],89,57,false);
  for(let i=0;i<3;i++){
   const h=i*14;
   pad([[-68-i*5,8-h*.47,-3,.4,.4],[-57-i*5,9-h*.73,-9,10,10],[-45-i*5,6-h,-17,10,11],[-29-i*6,4-h,-26,10,10],
    [-11-i*8,2-h,-30,9,9],[1-i*9,1-h,-26,8,8],[8-i*10,1-h,-24,.2,.2]],
    [0,1,0],68,42,false);
  }
 }else if(model==='incense'){
  // Grip the exposed stems just below the stamp.
  pad([[81,-158,20,34,32],[56,-114,12,34,31],[41,-87,0,31,29],
   [33,-63,-4,25,24],[28,-43,-8,19,17],[25,-32,-11,11,12],
   [23,-24,-12,.2,.2]],[1,0,0],146,62,false);
  for(let i=0;i<4;i++){
   const y=-28-i*17,r=1-i*.035;
   pad([[27,y-7,-9,9,10],[14,y-5,-19,10,10],[0,y-3,-23,10,9],
    [-16*r,y,-17*r,10,10],[-23*r,y+1,-6,9,9],[-22*r,y+2,7,9,9],
    [-16*r,y+2,16,8,8],[-9*r,y+2,20,6,6],[-5*r,y+1,20,.2,.2]],
    [0,1,0],85,46,false);
  }
  pad([[44,-76,12,21,21],[38,-57,19,18,16],[31,-41,22,14,14],
   [25,-32,23,12,12],[13,-26,24,11,11],[4,-23,24,10,10],
   [-4,-22,23,8,8],[-9,-23,22,5,5],[-11,-23,21,.2,.2]],
   [0,0,1],92,60,true);
 }else if(model==='salt'){
  pad([[161,-220,12,34,32],[82,-136,12,32,31],[63,-91,5,33,32],[44,-61,-6,32,32],
   [34,-44,-16,26,25],[28,-27,-25,19,19],[24,-9,-33,8,11],[21,-7,-37,.2,.2]],[1,0,0],146,81,false);
  pad([[50,-67,6,21,21],[49,-48,19,20,19],[42,-38,30,17,15],[33,-33,37,14,13],
   [23,-32,41,12,10],[13,-32,42,10,9],[7,-33,42,7,6],[4,-34,42,.2,.2]],[0,0,1],90,58,true);
  for(let i=0;i<3;i++){
   const y=-6-i*18;
   pad([[43,y-15,-19,.3,.3],[37,y-7,-28,11,13],[15,y-4,-40,11,10],[-8,y-2,-42,10,10],
    [-29,y,-38,10,10],[-39,y,-24,9,9],[-40,y,-9+i*4,9,8],
    [-39,y,1+i*3,7,7],[-38,y,5+i*3,.2,.2]],[0,1,0],99,63,false);
  }
 }else if(model==='l-96'){
  // The thumb lies on the collar and the fingers wrap the folded legs.
  pad([[72,-142,25,32,34],[51,-116,15,34,32],[37,-88,5,30,30],
   [31,-65,0,24,24],[29,-49,-4,19,18],[28,-39,-7,11,13],
   [26,-34,-10,.2,.2]],[1,0,0],118,47,false);
  pad([[41,-86,14,20,20],[39,-70,18,18,16],[32,-56,21,15,14],
   [24,-47,22,12,12],[13,-42,21,11,11],[4,-39,20,10,9],
   [-3,-38,18,9,8],[-8,-37,16,6.6,6.5],[-11,-36,15,.1,.1]],
   [0,0,1],90,52,true);
  for(let i=0;i<4;i++){
   const y=-41-i*18,r=1-i*.045;
   pad([[31,y-4,-6,9,9],[20,y-3,-14,11,10],[4,y-2,-19,10.6,10],
    [-11*r,y,-17*r,10,10],[-21*r,y+1,-9,10,9.3],[-24*r,y+1.5,3,9,9.5],
    [-20*r,y+2,12,8,9],[-14*r,y+2,17,6.8,7.6],[-9*r,y+2,19,.1,.1]],
    [0,1,0],96,54,false);
  }
 }else if(model==='folio'){
  // Hold the lower fore-edge. The thumb rests against the woven strap,
  // four fingers curl around the board from behind.
  pad([[103,-145,8,31,34],[97,-111,3,33,33],[85,-83,-2,32,28],
   [78,-60,-8,29,25],[74,-40,-10,24,21],[70,-25,-14,18,15],
   [67,-15,-18,9,10],[66,-10,-20,.1,.1]],[1,0,0],143,89,false);
  pad([[88,-88,7,23,20],[82,-67,12,19,17],[73,-53,16,16,14],
   [65,-42,19,13,12],[55,-36,20.8,11,11],[46,-31,20,11,10.7],
   [38,-25,19,10.3,9.7],[33,-21,18,8,8.5],[30,-19,17,5,5],
   [28,-18,16,.1,.1]],[0,0,1],99,61,true);
  for(let i=0;i<4;i++){
   const y=-14-i*20;
   pad([[81,y-12,-4,.1,.1],[78,y-9,-6,9,9],[72,y-4,-11,11,11],[62,y,-19,10.7,10],
    [42,y+2,-20,9.7,10],[26,y+3,-19,9,9],[17+i*3,y+1,-18,7,8],
    [13+i*3,y+1,-18,.1,.1]],[0,1,0],72,38,false);
  }
 }else if(model==='v-124'){
  // Right palm supports the barrel; thumb rests beside the record key.
  pad([[65,-95,67,31,32],[56,-70,43,33,32],[48,-47,26,32,31],
   [44,-31,17,28,28],[41,-20,12,23,25],[40,-8,8,17,19],
   [39,3,7,10,14],[38,11,6,.1,.1]],[1,0,0],121,54,false);
  pad([[53,-58,42,26,24],[46,-36,43,21,21],[38,-22,46,16,16],
   [34,-11,48,13,14],[32,-4,50,12,12],[31,2,52,10,10],
   [30,7,54,8.4,8.5],[29,10,55,6,6],[28,12,55,.1,.1]],
   [1,0,0],86,48,true);
  for(let i=0;i<4;i++){
   const z=24-15*i,h=i===0?5:1-i;
   pad([[44,-25,z+7,15,12],[42,-4,z+3,11,10],[37,12,z,9,9],
    [30,22+h,z,8.2,8.4],[24,27+h,z,8,8],[18,30+h,z,7,7],
    [14,31+h,z,6,6],[12,31+h,z,4,4],[11,31+h,z,.1,.1]],
    [0,0,1],76,43,false);
  }
 }else if(model==='tr-204'){
  // Support the set from below, with the thumb resting on its right cheek.
  pad([
   [86,-105,1,32,32],[72,-78,-1,36,32],[63,-68,-5,37,26],
   [59,-61,-6,36,19],[58,-57,-8,32,14],[57,-56,-9,25,11],
   [54,-56,-9,16,8],[49,-56,-9,.1,.1]
  ],[0,0,1],92,46,false);
  pad([
   [83,-79,6,26,23],[81,-64,10,23,20],[81,-54,16,17,17],
   [85,-46,19,14,14],[88,-38,22,12,12],[88,-30,24,10.6,11],
   [86,-24,26,10,10],[84,-20,29,9.3,9],[82,-16,30,7,7],
   [81,-13,30,4.6,4.7],[81,-11.8,30,.1,.1]
  ],[1,0,0],81,51,true);
  for(let i=0;i<4;i++){
   const x=17+i*17.4;
   pad([
    [x+17,-66,-3,13,13],[x+5,-56,-10,11,11],[x,-54,-21,9,10],
    [x-2,-51,-29,9,10],[x-3,-43,-36,8.7,9],[x-3,-33,-38,8.4,8.8],
    [x-3,-22+i*1.6,-38,8.2,8.3],[x-3,-15+i*1.9,-37,7,7.7],
    [x-3,-11+i*2,-36,5,5],[x-3,-9+i*2,-36,.1,.1]
   ],[1,0,0],86,46,false);
  }
 }else if(model==='vesper'){
  // Pinch below the feet. The narrow stem rests between the thumb pad
  // and the first finger, leaving both horizontal ends visible.
  pad([
   [44,-106,19,30,27],[36,-86,16,30,26],[28,-73,14,24,20],
   [23,-64,12,17,14],[16,-57,11,13,11.8],[10,-53,11,11.7,10.5],
   [3,-50,11,10.1,10],[-2,-49,10.8,8.4,8.6],
   [-5,-48,10.7,6,6.7],[-7,-47,10.7,3,3.8],[-7.6,-47,10.7,.1,.1]
  ],[.12,.02,1],88,61,true);
  for(let i=0;i<3;i++){
   const y=-42-i*19;
   pad([
    [35,y-30,-6,19,15],[24,y-15,-13,15,12],[12,y-7,-16,11,10.6],
    [0,y-3,-15,10.4,10.2],[-10,y,-13,9.8,9.4],[-16,y,-9,9.4,8.5],
    [-19,y-1,-3,8.9,8.9],[-19.5,y-2,2,7.8,8.2],[-18,y-3,6,6.4,6.4],
    [-16,y-4,9,4,4],[-15,y-4,10,.1,.1]
   ],[0,1,0],81,54,false);
  }
 }else if(model==='ir-550'){
  // The palm rises behind the pistol grip. The thumb curls round the
  // left cheek while the index rests on the red trigger under the barrel.
  pad([
   [44,-77,28,32,28],[39,-50,21,32,27],[34,-32,12,30,24],
   [30,-23,7,26,21],[29,-17,4,22,18],[27,-12,1,17,14],
   [26,-9,-2,10,9],[26,-7,-3,.1,.1]
  ],[1,0,0],84,29,false);
  pad([
   [44,-81,59,32,28],[32,-60,46,34,32],[22,-43,35,34,29],
   [13,-34,29,31,23],[6,-26,26,25,19],[0,-21,24,20,17],
   [-6,-17,23,16,15],[-12,-13,20,13,13],[-17,-9,16,11.4,11.3],
   [-20,-5,11,10.7,10.3],[-22,-1.5,6,10.5,9.4],[-22,1,1,9.6,9.3],
   [-21,3,-4,7.8,7.3],[-20,4,-7,4.8,4.8],[-19.7,4,-8.5,.1,.1]
  ],[.04,1,.1],130,94,true);
  pad([
   [31,-22,14,22,18],[29,-14,2,18,15],[24,-9,-9,14,13],
   [22,-4,-27,11,11],[16,-1,-37,10,10],[6,1,-41,10,10],
   [-4,1,-40,9.6,9.4],[-11,1,-36,8.5,8],[-14,1,-31,6.3,6],
   [-15,1,-28,.1,.1]
  ],[0,1,0],81,49,false);
  for(let i=0;i<3;i++){
   const y=-18-i*19;
   pad([
    [35,y-11,13,17,14],[26,y-6,-4,14,12],[18,y-5,-19,12,11],
    [5,y-3,-26,11,10.7],[-9,y-2,-26,10.5,10.2],[-19,y,-20,10.3,10],
    [-23,y,-11,10,9.7],[-23,y,-3,9,9],[-22,y,3,7.5,7.5],
    [-21,y,7,5.6,5.6],[-20,y,9,.1,.1]
   ],[0,1,0],92,60,false);
  }
 }else{
 pad([
  [64,-85,8,26,22],[57,-65,11,26.8,22],[51,-51,14,24,21],[46,-41,18,18.3,18.6],
  [41,-32,23,14.7,14.5],[35,-26.4,28.6,12.7,12.3],[30,-22.3,31.8,11.3,11.05],
  [25.2,-19.2,33.1,11.51,10.8],[19,-16.2,33.6,11.22,10.3],[14.5,-14.4,33.18,10.43,9.71],
  [11.6,-13.6,33,8.82,8.51],[9,-13,32.87,6.11,6.04],[7.54,-12.94,32.91,3.54,3.81],
  [6.9,-12.95,32.83,.08,.08]
 ],[.11,.16,1],90,43,true);
 // Index and middle fingers wrap round the back. The fingertips stop at
 // the bevel instead of lying over the front-panel speaker vents.
 for(let i=0;i<2;i++){
  const y=-18.7-i*20.8,d=i*2.35;
  pad([
   [43,y-22,-11,15,12],[23,y-13,-17.4,13,12],[4,y-8.5,-20.3,11,10.3],
   [-13+d,y-4,-19.36,10.49,10.8],[-23+d,y-2.6,-15.21,10,10.6],
   [-28.8+d,y-1.6,-8.25,9.78,10.38],[-30.5+d,y,.1,9.64,10.24],
   [-30.21+d,y+1.6,6.1,9.85,9.76],[-28.8+d,y+2.88,12.4,9.2,9.11],
   [-26.1+d,y+3.6,17.4,7.88,7.04],[-23.89+d,y+4.12,19.93,5.91,5.54],
   [-22.63+d,y+4.33,21.5,3.65,3.5],[-21.45+d,y+4.49,22.17,.08,.08]
  ],[0,1,-.05],87,50,false);
 }
 }
 const geometry=new T.BufferGeometry();
 geometry.setIndex(ids);
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(st,2));
 geometry.setAttribute('contact',new T.Float32BufferAttribute(ambient,1));
 geometry.computeVertexNormals();
 const norm=geometry.attributes.normal;
 for(let a=0;a<norm.count;a+=ringSize+1){
  const b=a+ringSize;
  axis.fromBufferAttribute(norm,a).add(side.fromBufferAttribute(norm,b)).normalize();
  norm.setXYZ(a,axis.x,axis.y,axis.z);norm.setXYZ(b,axis.x,axis.y,axis.z);
 }
 const material=new T.ShaderMaterial({
  defines:model==='tonic-cap'?{TWIST:1}:model==='uv-365'?{UV365:1}:{},
  uniforms:{light,fibre:{value:fibre},wrist:{value:0}},
  vertexShader:`
   attribute float contact;
   #ifdef UV365
   uniform float push;
   #endif
   #ifdef TWIST
   uniform float wrist;
   #endif
   varying vec2 coord;
   varying float shade;
   varying vec3 nrm,p;
   void main(){
    shade=contact;
    p=position;
    coord=uv;
    vec3 surface=position,n=normal;
    #ifdef UV365
    float thumb=smoothstep(-.017,.014,p.y)*smoothstep(.005,.016,p.z);
    surface+=thumb*push*vec3(-.010,.005,-.0017);
    #endif
    #ifdef TWIST
    // Let the fingers turn around the cap without swinging the elbow
    // around its axis. Blend out that rotation beyond the wrist.
    float a=wrist*smoothstep(.058,.136,-position.x);
    mat2 bend=mat2(cos(a),sin(a),-sin(a),cos(a));
    vec2 joint=vec2(-.063,.004);
    surface.xz=joint+bend*(position.xz-joint);
    n.xz=bend*n.xz;
    #endif
    nrm=normalize(normalMatrix*n);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(surface,1.);
   }`,
  fragmentShader:`
   uniform sampler2D fibre;
   uniform float light;
   #ifdef UV365
   uniform float lit;
   #endif
   varying vec2 coord;
   varying float shade;
   varying vec3 nrm,p;
   void main(){
    float u=coord.x*1000.,a=coord.y;
    float dist=abs(cos(a))-.76+.13*exp(-u*.26)+.036*sin(u*.174);
    float face=1.-smoothstep(-.02,.054,dist);
    float line=smoothstep(.006,.057,abs(dist));
    float tooth=sin(3.21*u+.1*sin(u));
    float stitch=(1.-smoothstep(.004,.033,abs(dist+.071)))*smoothstep(-.68,.016,tooth);
    float edge=exp(-abs(dist-.055)*28.);
    vec3 n=normalize(nrm);
    vec3 f=texture2D(fibre,vec2(.34,.26)+vec2(p.x-p.z*.44,p.y+p.z*.31)*3.95).rgb-.5;
    n=normalize(n+vec3(f.xy*1.17,0.));
    float weave=.51+.49*sin(u*9.+a*28.)*sin(u*8.6-a*33.);
    float grit=dot(f.xy,vec2(.99,1.33));
    vec3 base=mix(vec3(.019,.02,.02),vec3(.0127,.0132,.014),face);
    base*=1.+grit+.18*weave;
    base*=.43+.57*line;
    base+=vec3(.04,.035,.027)*stitch+vec3(.005)*edge;
    float wrap=.35+.7*max(0.,dot(n,normalize(vec3(-.6,.93,.8))));
    float shine=pow(max(0.,dot(n,normalize(vec3(-.33,.46,.88)))),16.)*.009;
    float rim=pow(1.-clamp(n.z,0.,1.),3.)*.017;
    vec3 color=(base*wrap+shine+rim)*light*shade;
    #ifdef UV365
    color+=lit*vec3(.013,.003,.038)*smoothstep(-.029,.025,p.y)*(.24+.76*max(n.y,0.));
    #endif
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`
 });
 const glove=new T.Mesh(geometry,material);
 glove.name='Glove';
 return glove;
}

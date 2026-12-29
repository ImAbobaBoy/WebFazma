import * as T from './vendor/three.js';

// Only the portion of the operator's right glove inside the view frustum.
// Sections follow the asymmetric flexed joints in the meter's local mm space.
// Width, depth and the pressure creases vary independently along each digit.
export function makeGrip(light,fibre){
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
  uniforms:{light,fibre:{value:fibre}},
  vertexShader:`
   attribute float contact;
   varying vec2 coord;
   varying float shade;
   varying vec3 nrm,p;
   void main(){
    shade=contact;
    p=position;
    coord=uv;
    nrm=normalize(normalMatrix*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform sampler2D fibre;
   uniform float light;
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
    gl_FragColor=vec4((base*wrap+shine+rim)*light*shade,1.);
    #include <colorspace_fragment>
   }`
 });
 const glove=new T.Mesh(geometry,material);
 glove.name='Glove';
 return glove;
}

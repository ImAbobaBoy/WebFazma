import * as T from './vendor/three.js';
import {smoulder} from './incense.mjs';

// Authored near and distant glTF scenes. Each scene shares vertex streams
// across materials so an instrument can draw in one call.
export async function decodeMeter(bytes){
 const file=new DataView(bytes);
 if(file.getUint32(0,true)!==0x46546c67||file.getUint32(4,true)!==2||file.getUint32(8,true)!==bytes.byteLength)
  throw new Error('Invalid equipment glTF');
 const length=file.getUint32(12,true),offset=28+length;
 const data=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,length)));
 function slice(index){
  const v=data.bufferViews[index];
  return new Uint8Array(bytes,offset+(v.byteOffset||0),v.byteLength);
 }
 function attribute(index){
  const a=data.accessors[index],v=slice(a.bufferView);
  const Typed=a.componentType===5126?Float32Array:Uint16Array;
  const n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
  return new T.BufferAttribute(new Typed(bytes,v.byteOffset+(a.byteOffset||0),a.count*n),n,!!a.normalized);
 }
 const maps=await Promise.all(data.images.map(async(image,i)=>{
  const bitmap=await createImageBitmap(new Blob([slice(image.bufferView)],{type:image.mimeType}),
   {colorSpaceConversion:'none',premultiplyAlpha:'none'});
  const map=new T.Texture(bitmap);
  map.flipY=false;map.anisotropy=4;
  if(i===0)map.colorSpace=T.SRGBColorSpace;
  map.needsUpdate=true;
  return map;
 }));
 const geometry=data.scenes.map(({nodes})=>{
  const {primitives}=data.meshes[data.nodes[nodes[0]].mesh];
  const geo=new T.BufferGeometry(),a=primitives[0].attributes;
  for(const [key,name] of Object.entries({POSITION:'position',NORMAL:'normal',TANGENT:'tangent',TEXCOORD_0:'uv'})){
   geo.setAttribute(name,attribute(a[key]));
  }
  const channels=new Uint8Array(geo.attributes.position.count);
  const count=primitives.reduce((n,p)=>n+data.accessors[p.indices].count,0);
  const indices=new Uint16Array(count);
  let from=0;
  for(const p of primitives){
   const index=attribute(p.indices).array,channel=data.materials[p.material].extras.channel;
   indices.set(index,from);from+=index.length;
   for(const v of index)channels[v]=channel;
  }
  geo.setIndex(new T.BufferAttribute(indices,1));
  geo.setAttribute('channel',new T.BufferAttribute(channels,1));
  geo.computeBoundingSphere();
  return geo;
 });
 return {geometry,maps};
}

const vertexShader=`
 attribute vec4 tangent;
 attribute float channel;
 uniform float press;
 uniform float level;
 #ifdef TONIC
 uniform mat4 motion[11];
 #endif
 #if defined(VIDEO) || defined(UV365)
 uniform float fold;
 #endif
 varying vec2 coord;
 varying vec3 localPos,viewPos,viewNormal;
 varying vec4 viewTangent;
 varying float part;
 void main(){
  part=channel;
  coord=uv;
  localPos=position;
  #ifdef UV365
  if(channel>2.5&&channel<3.5)localPos.z-=press*.0011;
  if(channel>3.5&&channel<4.5){
   // The wrist loop hangs down when lifted. Its eye stays in the end cap.
   float angle=-fold*smoothstep(-.064,-.054,position.y);
   float cs=cos(angle),sn=sin(angle);
   vec2 anchor=vec2(-.064,-.013);
   localPos.yz=anchor+mat2(cs,sn,-sn,cs)*(position.yz-anchor);
  }
  #endif
  #ifdef INCENSE
  if(level>0.&&position.y>.029){
   float loss=clamp((position.y-.029)/.036,0.,1.);
   localPos.y-=loss*level*(.016+.0011*sin(position.x*1256.+position.z*471.));
   localPos.xz*=1.-.078*level*loss;
  }
  #endif
  #ifdef SALT
  if(channel>.5&&channel<1.5){
   // As the bottle inverts, the bed slides to the neck and funnels out.
   float lift=smoothstep(.5,.91,press);
   float line=.008-position.y;
   float bias=clamp(.65+12.*position.x+8.*position.z,.18,1.);
   localPos.y=mix(position.y,.033-line*level*bias,lift);
   localPos.xz*=1.-.45*smoothstep(.002,.026,localPos.y);
  }
  #endif
  #ifdef TR204
  if(channel>1.5)localPos.z-=press*.0012;
  #endif
  #ifdef VESPER
  coord.x+=(2.-level)/3.;
  // The scorched frame cracks and curls. Keep the casting rigid.
  float tip=max(abs(position.x)-.0368,max(position.y-.0678,-position.y-.059));
  float burn=level<.5?1.:level<1.5?smoothstep(-.005,.005,tip):0.;
  if(channel<.5){
   float split=sin(position.y*881.+position.x*912.)*sin(position.x*527.-position.y*433.);
   localPos.z+=burn*(.00048*split-.00065);
   localPos.xy+=burn*vec2(.00039*split,.00021*sin(position.x*661.));
  }
  #endif
  localPos.z-=step(5.5,channel)*press*.00167;
  vec4 v=modelViewMatrix*vec4(localPos,1.);
  viewPos=v.xyz;
  viewNormal=normalMatrix*normal;
  viewTangent=vec4(normalMatrix*tangent.xyz,tangent.w);
  #ifdef TONIC
  if(level>0.&&channel>.5&&channel<11.5){
   mat4 pose=motion[int(channel)-1];
   localPos=(pose*vec4(position,1.)).xyz;
   v=modelViewMatrix*vec4(localPos,1.);
   viewPos=v.xyz;
   viewNormal=normalMatrix*mat3(pose)*normal;
   viewTangent.xyz=normalMatrix*mat3(pose)*tangent.xyz;
  }
  #endif
  #ifdef VIDEO
  if(channel>1.5&&channel<3.5){
   vec2 pivot=vec2(-.0317,-.029);
   float cs=cos(fold),sn=sin(fold);
   mat2 hinge=mat2(cs,-sn,sn,cs);
   vec3 shifted=position,n=normal,t=tangent.xyz;
   shifted.xz=pivot+hinge*(position.xz-pivot);
   n.xz=hinge*n.xz;t.xz=hinge*t.xz;
   viewNormal=normalMatrix*n;viewTangent.xyz=normalMatrix*t;
   v=modelViewMatrix*vec4(shifted,1.);
   viewPos=v.xyz;
  }
  #endif
  gl_Position=projectionMatrix*v;
 }
`;

// A small local reflection rig. Brushed hardware, smoked acrylic and the
// diffuse housing respond differently as the operator walks and turns.
const fragmentShader=`
 uniform sampler2D finishMap,ormMap,grainMap;
 uniform float level,illumination,night,swing;
 #ifdef VIDEO
 uniform sampler2D capture;
 uniform float signal;
 #endif
 #ifdef TR204
 uniform float needle,reply;
 #endif
 #ifdef IR
 uniform sampler2D lcd;
 #endif
 varying vec2 coord;
 varying vec3 localPos,viewPos,viewNormal;
 varying vec4 viewTangent;
 varying float part;
 float sat(float x){return clamp(x,0.,1.);}
 float strip(vec3 r,vec3 axis,float span,float rough){
  float w=span+rough*rough*.71;
  float t=dot(r,axis);
  return smoothstep(1.-w,1.-w*.085,t)*span/w;
 }
 void main(){
  vec3 A=texture2D(finishMap,coord).rgb;
  vec3 orm=texture2D(ormMap,coord).rgb;
  float ao=mix(.28,1.,orm.r),rough=clamp(orm.g,.15,.96),metal=orm.b;
  vec3 D=texture2D(grainMap,coord).rgb*2.-1.;
  vec3 base=normalize(viewNormal);
  vec3 T=normalize(viewTangent.xyz-base*dot(viewTangent.xyz,base));
  vec3 B=cross(base,T)*viewTangent.w;
  vec3 N=normalize(mat3(T,B,base)*vec3(.69*D.xy,max(D.z,.2)));
  #if defined(SALT) || defined(TONIC)
  if(!gl_FrontFacing)N=-N;
  #endif
  vec3 V=normalize(-viewPos),R=reflect(-V,N);
  vec3 key=normalize(vec3(-.66+swing,.72,.95));
  float nv=sat(dot(N,V));
  float side=1.-nv;
  vec3 F=mix(vec3(.032),A,metal);
  F+=(1.-F)*side*side*side*side*side*(1.-rough*.62);
  float soft=strip(R,key,.139,rough);
  float edge=strip(R,normalize(vec3(.98,.25,.06)),.089,rough);
  float upper=strip(R,normalize(vec3(.01,.95,-.47)),.155,rough);
  float small=strip(R,normalize(vec3(.27+swing,-.42,1.)),.021,rough);
  vec3 sky=mix(vec3(.028,.024,.021),vec3(.119,.135,.16),R.y*.5+.5);
  vec3 refl=sky+soft*vec3(2.4,2.25,2.1)+edge*vec3(1.47,1.79,2.14)+upper*vec3(2.9,2.62,2.26)+small*vec3(1.45);
  vec3 ambient=vec3(.274,.285,.32)+.86*sat(dot(key,N))*vec3(1.,.945,.862)+.23*max(N.x,0.)*vec3(.72,.86,1.);
  vec3 c=(A*ambient*(1.-metal*.92)+F*refl)*illumination*ao;
  float alpha=1.;
  #ifdef UV365
  float mm=localPos.y*1000.;
  vec3 violet=vec3(.32,.048,1.);
  if(part>4.5){
   c+=level*vec3(.8,.52,1.8);
  }else if(part>1.5&&part<2.5){
   float r=length((coord*1024.-vec2(638.,895.))/106.);
   float core=1.-smoothstep(.15,.82,r);
   c+=vec3(.086,.045,.13)*illumination*(.56+.44*nv);
   c+=level*(violet*(1.12+1.6*core)+vec3(1.,.79,.95)*core*core);
  }else if(part>.5&&part<1.5){
   c+=level*violet*(.4+.88*side);
  }else if(part<.5){
   float bore=1.-smoothstep(.0165,.0179,length(localPos.xz));
   float mouth=smoothstep(64.,67.,mm)*bore;
   c+=violet*(mouth*(.05*illumination+.57*level));
   // Narrow reflected spill over the lip and around the pilot window.
   float rim=smoothstep(69.,74.,mm);
   vec3 pin=localPos*1000.-vec3(0.,29.9,16.3);
   c+=level*violet*(.29*rim+.25*exp(-dot(pin,pin)*.102));
  }
  #elif defined(TONIC)
  if(part>11.5){
   float wall=pow(side,2.4);
   float rim=smoothstep(.018,.029,localPos.y)+1.-smoothstep(-.037,-.032,localPos.y);
   float sheen=soft+edge+upper+small;
   float inner=1.-smoothstep(.017,.019,length(localPos.xz));
   vec3 tint=A*vec3(1.,.98,.49)*(.55+.55*ambient);
   alpha=clamp(.42+.35*wall+.15*rim+.35*sheen,.39,.95);
   c=(tint*(1.-.56*wall)+refl*(.087+.15*wall))*illumination;
   c*=1.-.44*inner;
  }else if(part>1.5){
   c*=mix(.9,1.13,smoothstep(.012,.034,localPos.y));
  }else if(part<.5&&!gl_FrontFacing){
   c=vec3(.44,.298,.148)*illumination;
  }
  #elif defined(INCENSE)
  if(part>.5){
   vec3 mm=localPos*1000.;
   float r=length(mm.xz);
   float cavity=smoothstep(8.7,13.4,r);
   c*=mix(.32,1.,max(cavity,step(1.5,part)));
   if(level>0.&&mm.y>21.){
    float clock=level*5.;
    float tip=71.-16.*level;
    float fleck=D.r*.67+D.g*.44+orm.g-.79;
    vec2 irregular=texture2D(grainMap,vec2(.26,.26)+mm.xy*vec2(.017,.008)+mm.z*.004).rg;
    float grain=clamp(dot(irregular-.5,vec2(4.,3.))+fleck,-1.,1.);
    float jagged=2.9*sin(mm.x*.74+mm.z*.36)+1.8*grain+3.1*fleck;
    float depth=mm.y-tip+jagged;
    float scorched=smoothstep(-6.,1.,depth+24.*level+4.);
    float ignition=smoothstep(0.,.16,clock);
    float ash=smoothstep(-5.,3.,depth+grain*1.4)*(.52+.3*grain+.5*fleck);
    vec3 coal=mix(vec3(.014,.011,.01),vec3(.36,.34,.31),clamp(ash,0.,1.));
    c=mix(c,coal*ambient*illumination*(.86+.44*grain),scorched*ignition);
    float heat=exp(-abs(depth+2.6)*.38)+.27*smoothstep(-3.,2.,depth);
    float spark=clamp(.65+.4*sin(clock*13.+mm.x+mm.z*.43)+1.63*fleck+.52*grain,.04,1.9);
    heat*=spark*ignition*(1.-smoothstep(.82,.99,level));
    c+=vec3(1.8,.13,.009)*heat+vec3(.47,.33,.046)*heat*heat;
   }
  }else if(level>0.){
   c+=vec3(.055,.008,.001)*smoothstep(.007,.022,localPos.y)*sin(level*3.14159);
  }
  #elif defined(SALT)
  if(part>1.5){
   float heel=1.-smoothstep(-.049,-.042,localPos.y);
   float rim=pow(side,3.)+.32*heel+.25*smoothstep(.019,.028,localPos.y);
   float highlight=soft+edge+upper+small;
   alpha=clamp(.065+rough*.36+rim*.59+.42*highlight,.08,.91);
   c=(A*(.19+.23*rim)+refl*(.41+.34*rim))*illumination;
   if(!gl_FrontFacing)alpha*=.54;
  }else if(part>.5){
   c=mix(c,A*illumination,.36);
  }
  #elif defined(TR204)
  vec3 honey=vec3(1.,.419,.085);
  if(part>.5&&part<1.5){
   vec2 mm=localPos.xy*vec2(1000.,978.261);
   vec2 d=(mm-vec2(34.9,21.1))/vec2(41.4,13.4);
   float hot=1.-.52*dot(d,d);
   float ink=smoothstep(.04,.44,A.r);
   float aa=clamp(fwidth(mm.x),.08,1.3);
   float offset=abs(mm.x-needle);
   float line=(1.-smoothstep(.26,.26+aa,offset))*(1.-smoothstep(10.,11.,abs(mm.y-20.8)));
   vec3 lamp=vec3(.22,.073,.014)*max(.035,hot)+honey*(ink*1.42+.32*exp(-abs(mm.y-20.5)*.8));
   c=mix(c,c*.38+lamp*(1.+.38*reply),level);
   c=mix(c,vec3(.53,.014,.006)*(.5*illumination+level),line);
   c+=refl*.014+.045*illumination*smoothstep(.55,1.,d.y);
  }else if(part>2.5){
   c=honey*(.10*illumination+.93*level+2.7*reply);
  }else if(part>1.5){
   vec2 v=(localPos.xy-vec2(.0577,-.03332))*600.;
   c+=honey*(.24*level+1.84*reply)*exp(-dot(v,v)*.38);
  }
  #elif defined(LASER)
  vec3 radial=(localPos-vec3(.024,0.,.037))/.00716;
  float radius=length(radial.xy);
  float spill=exp(-dot(radial,radial)*.48);
  c+=A*metal*illumination*.19;
  c+=level*vec3(.007,.31,.014)*spill;
  if(part>.5&&part<1.5){
   vec2 spec=radial.xy+vec2(.34,-.32)+V.xy*.3;
   c+=illumination*(vec3(.038,.071,.061)*exp(-dot(spec,spec)*8.)+
    vec3(.55,.65,.71)*exp(-dot(spec,spec)*99.)+refl*.014);
   c+=level*(vec3(.15,1.66,.08)*exp(-radius*radius*3.1)
           +vec3(1.,1.,.62)*exp(-radius*radius*18.));
  }else if(part>1.5){
   c+=vec3(.042,1.,.08)*level;
  }
  #elif defined(FOLIO)
  if(coord.x<.655&&coord.y<.5){
   // Matching paper UVs in both halves. Ink appears progressively by page.
   vec3 blank=texture2D(finishMap,coord+vec2(0.,.5)).rgb;
   vec2 q=(coord*2048.-vec2(16.))/vec2(1312.,992.);
   float time=q.x<.5?.45*q.y:.49+.45*q.y;
   time+=.016*sin(q.y*112.+q.x*21.)+.018*sin(q.x*83.)+.024*sin(q.x*11.+q.y*18.);
   float ink=smoothstep(time-.028,time+.028,level*1.16-.11);
   A=mix(blank,A,ink);
   c=(A*ambient+.006*refl)*illumination*ao;
  }else if(coord.x>.655&&coord.y<.5){
   c=(A*ambient+.019*refl)*illumination*ao;
  }
  #elif defined(VIDEO)
  // Multi-coated objective, milled metal, fold-out LCD and tally light.
  c+=A*(metal*.1+.21*nv*ao)*illumination;
  if(part>.5&&part<1.5){
   vec2 uv=(localPos.xy-vec2(0.,.0055))/.0122;
   float s=length(uv);
   vec2 flare=uv+vec2(.34,-.39)+V.xy*.41;
   c=(A*.8+vec3(.074,.042,.093)*exp(-dot(flare,flare)*8.)
      +vec3(.38,.47,.56)*exp(-dot(flare,flare)*115.)
      +vec3(.03,.06,.073)*exp(-pow(abs(s-.69)*34.,2.)))*(.23+.88*illumination);
   c+=refl*.048*illumination;
  }else if(part>2.5&&part<3.5){
   vec2 uv=(localPos.xy+vec2(.073,.002))/vec2(.0662,.0374)+.5;
   vec3 src=texture2D(capture,uv).rgb;
   float luma=dot(src,vec3(.23,.66,.11));
   vec3 film=vec3(.37,1.,.34)*(.013+luma*luma*1.29);
   film*=.96+.04*cos(uv.y*310.);
   film*=1.-.6*dot(uv-.5,uv-.5);
   film=mix(film,vec3(1.,.012,.003),A.r);
   film=mix(film,vec3(.61,.95,.46),A.g);
   c=mix(vec3(.006,.009,.009)*illumination,film,signal)+refl*.009;
  }else if(part>3.5){
   c+=vec3(.95,.017,.004)*level;
  }
  #elif defined(VESPER)
  // Keep the detail of the casting under the flashlight at arm's length.
  c+=A*metal*illumination*ao*(.065+.135*sat(dot(key,N)));
  c*=1.-.24*metal;
  c/=1.+.66*c;
  #elif defined(IR)
  if(part>.5&&part<1.5&&level>-900.){
   vec2 st=(localPos.xy-vec2(0.,.0524))/.0316+.5;
   vec3 panel=texture2D(lcd,st).rgb;
   float margin=max(abs(st.x-.5),abs(st.y-.5));
   c=panel*(.64+.24*nv)*(1.-.33*smoothstep(.405,.50,margin))+F*refl*.22;
  }
  #else
  if(level>.5){
   // The wells and nearby housing catch a little green light, even with
   // the flashlight switched off. Positions are in metres, local to the mesh.
   float j=clamp(floor(localPos.x/.00969+2.5),0.,level-1.)-2.;
   vec3 led=vec3(.00969*j,.06049-.00032*j*j,.01603-.000355*j*j);
   vec3 v=(localPos-led)*100.;
   float glow=exp(-dot(v,v)*2.65);
   c+=vec3(.041,.248,.007)*glow*ao*(.44+.56*nv);
   if(part>.5&&part<level+.5){
    float core=smoothstep(.57,1.,nv);
    vec3 shine=mix(vec3(.077,.73,.011),vec3(.81,1.5,.25),core);
    c+=shine*(.68+.46*nv);
   }
  }
  #endif
  c=mix(c,dot(c,vec3(.262,.644,.094))*vec3(.64,1.25,.84),night);
  gl_FragColor=vec4(c,alpha);
  #include <colorspace_fragment>
 }
`;
function screen(m){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d'),tex=new T.CanvasTexture(canvas);
 tex.colorSpace=T.SRGBColorSpace;
 m.uniforms.lcd={value:tex};
 let last;
 m.userData.display=t=>{
  m.uniforms.level.value=t;
  if(t<-900)return;
  const value=t.toFixed(1);
  if(last===value)return;
  last=value;
  const wash=ctx.createRadialGradient(114,132,34,126,126,166);
  wash.addColorStop(0,'#dbefd6');wash.addColorStop(1,'#93aa98');
  ctx.fillStyle=wash;ctx.fillRect(0,0,256,256);
  ctx.strokeStyle=ctx.fillStyle='#182820';ctx.lineWidth=5;
  ctx.strokeRect(171,33,51,25);ctx.fillRect(223,40,6,11);
  for(let i=0;i<4;i++)ctx.fillRect(177+i*11,38,8,15);
  ctx.beginPath();ctx.roundRect(35,25,11,38,6);ctx.stroke();
  ctx.beginPath();ctx.arc(40,64,9,0,Math.PI*2);ctx.fill();
  ctx.font='bold 34px Arial';ctx.fillText('°C',201,174);
  ctx.save();ctx.translate(191,104);ctx.transform(1,0,-.055,1,0,0);
  for(const ch of [...value].reverse()){
   if(ch==='.'){ctx.translate(-11,0);ctx.fillRect(1,76,8,8);continue}
   ctx.translate(-43,0);
   const mask=ch==='-'?64:[63,6,91,79,102,109,125,7,127,111][+ch];
   [[4,0,0],[32,4,1],[32,45,1],[4,81,0],[1,45,1],[1,4,1],[4,40,0]].forEach(([x,y,r],j)=>{
    ctx.save();ctx.translate(x,y);if(r)ctx.rotate(Math.PI/2);
    ctx.globalAlpha=mask&(1<<j)?1:.042;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(4,-4);ctx.lineTo(25,-4);ctx.lineTo(29,0);ctx.lineTo(25,4);ctx.lineTo(4,4);ctx.fill();ctx.restore();
   });
  }
  ctx.restore();tex.needsUpdate=true;
 };
}
export function meterMesh(asset,detail=0){
 const [finish,orm,grain]=asset.maps;
 const m=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
  finishMap:{value:finish},ormMap:{value:orm},grainMap:{value:grain},
  illumination:{value:1},night:{value:0},swing:{value:0},
  level:{value:0},press:{value:0}
 }});
 if(asset.laser)m.defines={LASER:1};
 if(asset.uvLamp){m.defines={UV365:1};m.uniforms.fold={value:0}}
 if(asset.salt)m.defines={SALT:1};
 if(asset.incense)m.defines={INCENSE:1};
 if(asset.tonic){
  m.defines={TONIC:1};m.side=T.DoubleSide;
  m.uniforms.motion={value:Array.from({length:11},()=>new T.Matrix4())};
  const {opaque,amber}=asset.layers[detail];
  const bottle=new T.Mesh(opaque,m),wall=new T.Mesh(amber,m.clone());
  bottle.name='Tonic';wall.name='Amber';
  wall.material.uniforms=m.uniforms;
  wall.material.side=T.FrontSide;
  wall.material.transparent=true;wall.material.depthWrite=false;
  wall.userData.meter=bottle.userData.meter=true;
  bottle.add(wall);
  return bottle;
 }
 if(asset.book)m.defines={FOLIO:1};
 if(asset.ir){m.defines={IR:1};screen(m)}
 if(asset.cross)m.defines={VESPER:1};
 if(asset.video){
  m.defines={VIDEO:1};
  m.uniforms.fold={value:Math.PI/2};
  m.uniforms.capture={value:null};
  m.uniforms.signal={value:0};
 }
 if(asset.radio){
  m.defines={TR204:1};
  m.uniforms.needle={value:24};
  m.uniforms.reply={value:0};
 }
 if(asset.salt){
  const {full,glass}=asset.layers[detail];
  const jar=new T.Mesh(full,m),shell=new T.Mesh(glass,m.clone());
  m.side=T.DoubleSide;
  jar.name='Salt';shell.name='Glass';
  shell.material.uniforms=m.uniforms;
  shell.material.transparent=true;shell.material.depthWrite=false;
  shell.material.side=T.DoubleSide;
  jar.userData.meter=shell.userData.meter=true;
  jar.add(shell);return jar;
 }
 const meter=new T.Mesh(asset.geometry[detail],m);
 meter.name=asset.uvLamp?'UV 365':asset.incense?'Incense':asset.laser?'L-96':asset.book?'Folio':asset.video?'V-124':asset.radio?'TR-204':asset.cross?'Vesper':asset.ir?'IR-550':'EMF-05';
 return meter;
}
const pose=-Math.PI*.5+.068;
import {makeGrip} from './grip.mjs';
const worldScale=2.69;
// The measurement in the asset is 145 mm. On the station, all tools have
// larger interaction proxies. Rest on both ends of the sloped battery cover.
function standHeight(geometry){
 const points=geometry.attributes.position;
 let bottom=0;
 for(let i=0;i<points.count;i++){
  const y=points.getY(i)*Math.cos(pose)-points.getZ(i)*Math.sin(pose);
  bottom=Math.min(bottom,y);
 }
 return .0008-worldScale*bottom;
}
// A soft footprint follows the shoulder and the taper. It stays on the
// receiving surface and is disabled in flight.
function softContact(ir,cross,radio,book,salt,incense,uvLamp){
 const mesh=new T.Mesh(book?new T.PlaneGeometry(.96,.72):radio?new T.PlaneGeometry(.57,.30):cross?new T.PlaneGeometry(.52,.74):ir?new T.PlaneGeometry(.54,.42):new T.PlaneGeometry(.325,.555),new T.ShaderMaterial({
  defines:uvLamp?{UV365:1}:incense?{INCENSE:1}:salt?{SALT:1}:book?{FOLIO:1}:radio?{TR204:1}:cross?{VESPER:1}:ir?{IR:1}:{},
  depthWrite:false,transparent:true,
  vertexShader:`
   varying vec2 at;
   void main(){
    at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 at;
   float rounded(vec2 p, vec2 extent){
    vec2 d=abs(p)-extent+.026;
    return length(max(d,0.))+min(max(d.x,d.y),0.)-.026;
   }
   void main(){
    #ifdef UV365
    float d=rounded(at,vec2(.036+.018*smoothstep(-.1,-.068,at.y),.204));
    #elif defined(INCENSE)
    float d=rounded(at,vec2(.036,.202));
    #elif defined(SALT)
    float d=rounded(at,vec2(.079));
    #elif defined(FOLIO)
    float d=rounded(at,vec2(.385,.268));
    #elif defined(TR204)
    float d=rounded(at,vec2(.198,.064));
    #elif defined(VESPER)
    vec2 p=at-vec2(0.,.132);
    float d=min(rounded(p,vec2(.182,.033)),rounded(at,vec2(.033,.295)));
    d=min(d,min(length(vec2(abs(p.x)-.146,p.y)),length(vec2(at.x,abs(at.y)-.258)))-.044);
    #elif defined(IR)
    vec2 p=mat2(.9928,.1197,-.1197,.9928)*at;
    float d=min(rounded(p-vec2(-.109,.007),vec2(.068,.108)),
                rounded(p-vec2(.064,-.048),vec2(.114,.042)));
    #else
    float width=.043+.014*smoothstep(-.19,0.,at.y)+.025*smoothstep(-.019,.063,at.y);
    vec2 delta=abs(at+vec2(.004,.004))-vec2(width,.191)+.017;
    float d=length(max(delta,0.))+min(max(delta.x,delta.y),0.)-.017;
    #endif
    float tight=1.-smoothstep(-.012,.013,d);
    float spread=1.-smoothstep(-.014,.067,d);
    gl_FragColor=vec4(0.,0.,0.,.42*tight+.44*spread);
   }`
 }));
 mesh.rotation.x=-Math.PI*.5;mesh.name='emf-contact';
 return mesh;
}
export async function loadAsset(name){
 const address=new URL('./assets/'+name+'.glb',import.meta.url);
 const res=await fetch(address);
 if(!res.ok)throw Error(address.pathname+' '+res.status);
 return decodeMeter(await res.arrayBuffer());
}
function tune(m,item,t,fail){
 const u=m.material.uniforms;
 const on=item.on&&!fail;
 u.level.value=+on;
 // FM band spans 52 mm. The three pulses follow the audio response.
 u.needle.value=on&&item.scanUntil>t?8+52*((2.8+t-item.scanUntil)%1):24;
 const age=2.3+t-item.replyUntil;
 u.reply.value=on&&item.replyUntil>t
  ? .32+(age>.42&&age<1.2?.68*Math.sin((age-.42)*Math.PI/.26)**2:0)
  : 0;
}
// Share the GPU buffers between full and empty jars. Only glass blends.
function saltLayers(geo){
 const {index,attributes}=geo;
 const first=part=>index.array.findIndex(i=>attributes.channel.array[i]===part);
 const salt=first(1),glass=first(2);
 function range(start,end){
  const layer=new T.BufferGeometry();
  for(const [name,a] of Object.entries(attributes))layer.setAttribute(name,a);
  layer.setIndex(index);layer.setDrawRange(start,end-start);
  layer.boundingSphere=geo.boundingSphere;
  return layer;
 }
 return {full:range(0,glass),empty:range(0,salt),glass:range(glass,index.count)};
}
function pour(jar,asset,detail,item,time){
 const age=item.spill?(item.state==='hand'?time-item.spill.at:2):-1;
 const curve=(a,b)=>T.MathUtils.smoothstep(age,a,b);
 const tilt=curve(0,.35)-curve(.84,1.21);
 const level=age<0?1:1-curve(.23,.84);
 const layers=asset.layers[detail];
 jar.geometry=level>0?layers.full:layers.empty;
 jar.children[0].geometry=layers.glass;
 jar.material.uniforms.level.value=level;
 jar.material.uniforms.press.value=tilt;
 return tilt;
}
export class MeterKit{
 constructor(name='emf-05'){
  const ir=this.ir=name==='ir-550',cross=this.cross=name==='vesper';
  const radio=this.radio=name==='tr-204',book=this.book=name==='folio';
  const laser=this.laser=name==='l-96';
  const salt=this.salt=name==='salt';
  const incense=this.incense=name==='incense';
  const uvLamp=this.uvLamp=name==='uv-365';
  this.scene=new T.Scene();
  this.camera=new T.PerspectiveCamera(33,1,.04,1.4);
  this.ready=loadAsset(name).catch(()=>loadAsset(name)).then(asset=>{
   asset.laser=laser;asset.book=book;asset.ir=ir;asset.cross=cross;asset.radio=radio;
   asset.incense=incense;
   asset.uvLamp=uvLamp;
   if(salt){asset.salt=true;asset.layers=asset.geometry.map(saltLayers)}
   this.asset=asset;this.hand=meterMesh(asset,laser?1:0);
   const grip=makeGrip(this.hand.material.uniforms.illumination,asset.maps[2],name);
   if(uvLamp){
    grip.material.uniforms.push=this.hand.material.uniforms.press;
    grip.material.uniforms.lit=this.hand.material.uniforms.level;
   }
   this.hand.add(grip);
   this.scene.add(this.hand);
   if(laser)return true;
   this.height=book?0:radio?.1152:cross?.0205:ir?.0474:standHeight(asset.geometry[0]);
   this.contact=softContact(ir,cross,radio,book,salt,incense,uvLamp);
   if(salt){
    this.stream=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),138);
    this.stream.frustumCulled=false;this.stream.visible=false;
    this.scene.add(this.stream);
   }
   return true;
  }).catch(err=>{this.failed=true;console.warn(name,err);return false});
 }
 prop(){
  const m=meterMesh(this.asset,this.book?0:1);
  m.userData.meter=true;
  const group=new T.Group();
  group.add(m);
  return group;
 }
 rest(group,item,fail,distance,zoom,time){
  const m=group.children[0];
  if(!group.children[1])group.add(this.contact.clone());
  const shadow=group.children[1];
  shadow.visible=!item.flight;
  const ground=item.state==='table'?0:item.z>5&&Math.abs(item.x)<1.29 ? .006 : .001;
  shadow.position.y=ground+.0006;
  if(this.book){
   const open=item.setup;
   m.geometry=this.asset.geometry[open?1:0];
   m.rotation.x=-Math.PI*.5;
   m.scale.setScalar(open?3:2.86);
   shadow.scale.x=open?1:.48;
   shadow.scale.y=open?1:.96;
   m.position.y=ground+(open?.001:.028);
   m.material.uniforms.level.value=item.written?T.MathUtils.clamp((time-(item.writtenAt??-5))/2,0,1):0;
   return;
  }
  const close=distance<(zoom?2.36:1.28);
  if(this.salt){
   m.scale.setScalar(2.6);m.rotation.y=.47;
   m.position.y=ground+.049*2.6;
   pour(m,this.asset,close?0:1,item,time);return;
  }
  m.geometry=this.asset.geometry[close?0:1];
  if(this.uvLamp){
   m.scale.setScalar(2.82);
   m.rotation.set(Math.PI/2-.043,-.27,0,'YXZ');
   m.rotateY(Math.PI);
   m.position.y=ground+.0487;
   shadow.rotation.set(-Math.PI/2,-.27,0,'YXZ');
   m.material.uniforms.level.value=+(item.on&&!fail);
   return;
  }
  if(this.incense){
   m.rotation.set(-Math.PI*.5,-.22,0,'YXZ');
   shadow.rotation.set(-Math.PI*.5,-.22,0,'YXZ');
   m.scale.setScalar(2.85);
   m.position.y=ground+.039;
   return;
  }
  if(this.radio){
   m.scale.setScalar(2.4);m.position.y=this.height+ground;
   tune(m,item,time,fail);return;
  }
  if(this.cross){
   m.scale.setScalar(3.43);
   m.rotation.x=-Math.PI*.5;
   m.position.y=this.height+ground+(item.charges<2?.0036:0);
   m.material.uniforms.level.value=item.charges;
   return;
  }
  if(this.ir){
   // The narrower grip and the shoulder both touch the table at this roll.
   m.scale.setScalar(2.42);
   m.rotation.set(0,-.12,Math.PI/2-.0625,'YXZ');
   m.position.set(0,this.height+ground,.04);
   m.material.userData.display(item.on&&!fail?item.temp:-999);
   return;
  }
  m.rotation.x=pose;
  m.position.y=this.height+ground;
  m.scale.setScalar(worldScale);
  m.material.uniforms.level.value=item.on&&!fail?item.level||1:0;
 }
 carried(body,emf,crouch,time,fail,pitch=0){
  const key=this.uvLamp?'uvLamp':this.incense?'incense':this.salt?'salt':this.laser?'projector':this.book?'folio':this.radio?'receiver':this.cross?'cross':this.ir?'ir':'emitter';
  let group=body.userData[key];
  if(group)group.visible=false;
  if((this.ir||this.cross||this.radio||this.salt?emf==null:emf<0)||!this.asset)return;
  if(!group){
   group=body.userData[key]=this.prop();
   body.add(group);
   group.position.set(-.31,1.345,.677);
   group.rotation.set(-.54,Math.PI,.05,'YXZ');
   if(this.book){group.rotation.x=-.96;group.position.set(-.2,1.32,.68)}
   if(this.laser){group.rotation.set(.16,-.26,0);group.position.set(-.27,1.39,.65)}
   if(this.salt){group.rotation.set(.16,-.32,0);group.position.set(-.27,1.38,.68)}
   if(this.incense){group.rotation.set(.41,-.09,.24);group.position.set(-.31,1.40,.71)}
   if(this.cross){group.rotation.x=-.19;group.position.y+=.078}
   if(this.radio){group.rotation.x=.14;group.position.x+=.085}
   group.scale.setScalar(1.63);
  }
  group.scale.y=1.63/(crouch ? .7 : 1);
  if(this.uvLamp){
   group.position.set(-.31,1.33,.704);
   group.rotation.set(Math.PI/2-pitch,0,0);
   group.children[0].material.uniforms.fold.value=-Math.PI/2-pitch;
  }
  if(this.incense)smoulder(group.children[0],emf,false);
  else if(this.salt)group.children[0].rotation.z=-2.45*pour(group.children[0],this.asset,1,emf,time);
  else if(this.radio)tune(group.children[0],emf,time,fail);
  else if(this.ir)group.children[0].material.userData.display(emf);
  else group.children[0].material.uniforms.level.value=emf;
  group.visible=true;
  body.userData.arms[0].rotation.x=-1.35;
 }
 draw(renderer,aspect,p,now,dt,level,power,brightness,time){
  if((this.ir||this.cross||this.radio||this.salt?level==null:level<0)||!this.hand){this.active=false;return}
  const camera=this.camera,m=this.hand,u=m.material.uniforms;
  if(!this.active){
   this.yaw=p.yaw;this.pitch=p.pitch;this.sway=0;this.bob=0;this.lean=0;
   this.pressTime=-1;this.previous=power;this.active=true;
  }
  if(power!==this.previous){this.pressTime=now;this.previous=power}
  const decay=Math.exp(-dt*12);
  const yaw=p.yaw-this.yaw,pitch=p.pitch-this.pitch;
  this.sway=T.MathUtils.clamp(this.sway*decay+Math.atan2(Math.sin(yaw),Math.cos(yaw))*.17,-.135,.135);
  this.lean=T.MathUtils.clamp(this.lean*decay+pitch*.19,-.091,.091);
  this.bob+=((p.walk?1:0)-this.bob)*(1-decay);
  this.yaw=p.yaw;this.pitch=p.pitch;
  const amp=this.book?Math.min(aspect/1.26,1):this.radio?Math.min(aspect/1.53,1):T.MathUtils.clamp(aspect/.99,.62,1);
  if(aspect!==this.aspect){
   this.aspect=aspect;
   const shift=this.book?.247:this.radio?.214:Math.min(.299,.19+aspect*.056);
   camera.setViewOffset(aspect,1,-shift*aspect,-.5+(this.salt?.243:this.book?.213:this.radio?.243:.135)*amp,aspect,1);
  }
  const beat=Math.sin(now*1.73),walk=this.bob*Math.sin(now*11);
  m.rotation.set(-.255+this.lean+walk*.013,.306+this.sway+.017*beat,.122+this.sway*.27+.009*beat+this.bob*.021*Math.sin(now*5.5),'ZXY');
  m.position.set(this.sway*.026+.00081*beat,this.lean*.027+walk*.0016+.00088*beat,-.42/amp);
  if(this.uvLamp){
   m.rotation.set(-.85+this.lean+walk*.016,.15+this.sway*.58,.742+this.sway*.37+.014*beat,'ZXY');
   m.position.x-=.017;
   m.position.y+=.009;
   m.position.z=-.341/amp;
   u.fold.value=2.14+.078*walk+.035*beat;
  }
  if(this.laser){
   m.rotation.set(.31+this.lean+walk*.014,-.52+this.sway+.016*beat,.028+.18*this.sway+.01*beat,'ZXY');
   m.position.z=-.406/amp;
   m.position.y+=.044;
  }
  if(this.book){
   m.rotation.set(-.63+this.lean+walk*.014,-.41+this.sway+.016*beat,.125+this.sway*.18+.011*beat,'ZXY');
   m.position.z=-.558/amp;
  }
  if(this.cross){
   m.rotation.set(-.07+this.lean+walk*.009,-.205+this.sway,.121+this.sway*.29+.009*beat,'ZXY');
   m.position.y+=.031;
   m.position.x-=.006;
  }
  if(this.ir){
   m.rotation.y=.454+this.sway*.75;
   m.rotation.x=.114+this.lean+walk*.009;
   m.rotation.z-=.054;
   m.position.x+=.005;
   m.position.y+=.006;
   m.position.z+=.038;
   m.material.userData.display(level);
  }
  u.swing.value=.14*Math.sin(p.yaw)+this.sway;
  u.press.value=Math.sin(Math.PI*Math.min((now-this.pressTime)/.18,1));
  u.illumination.value=brightness;
  if(this.incense){
   const dip=T.MathUtils.smoothstep(level,.92,1);
   m.rotation.set(.404+this.lean+walk*.016,-.1+this.sway+.021*beat,.39+.025*beat+.25*this.sway+.16*dip,'ZXY');
   m.position.z=-.394/amp;
   m.position.y+=.018-.158*dip;
   m.position.x-=.014;
   smoulder(m,level,true);
  }else if(this.salt){
   const tilt=pour(m,this.asset,0,level,time);
   const age=level.spill?time-level.spill.at:-1;
   const shake=Math.sin(age*39)*tilt;
   m.rotation.set(.35+this.lean+walk*.014-.53*tilt,.54+this.sway+.016*beat-3.13*tilt,.05+1.93*tilt+.046*shake+.01*beat,'ZXY');
   m.position.z=(-.416-.05*tilt)/amp;
   m.position.x+=tilt*(-.055+.043*(age-.55));
   m.position.y+=.009+tilt*.015+.002*shake;
   const stream=this.stream;
   stream.visible=age>.28&&age<1.04;
   if(stream.visible){
    const point=new T.Vector3(),mat=new T.Matrix4();
    stream.material.color.setRGB(.94*brightness,.89*brightness,.8*brightness);
    let count=0;
    for(let i=0;i<stream.instanceMatrix.count;i++){
     const t=(age-.28+i*.00163)%.214;
     if(age-t<.28||age-t>.84)continue;
     const angle=i*Math.PI/4;
     point.set(.0124*Math.cos(angle),.049,.0124*Math.sin(angle)).applyQuaternion(m.quaternion).add(m.position);
     point.x-=t*(.15+.056*Math.sin(i*17));point.y-=t*(.18+4.9*t);point.z+=t*.08*Math.sin(i);
     const r=.00048+.00027*Math.sin(i*53);
     stream.setMatrixAt(count++,mat.makeScale(r,1.78*r,r).setPosition(point));
    }
    stream.count=count;stream.instanceMatrix.needsUpdate=true;
   }
  }else if(this.radio){
   m.rotation.set(.185+this.lean+walk*.01,.36+this.sway*.73,.061+this.sway*.21+.008*beat,'ZXY');
   m.position.z=-.514/amp;
   tune(m,level,time,!power);
  }else u.level.value=level;
  // Same context and depth buffer as the station. No separate render target
  // or post-process pass, and no colour clear over the environment.
  const prev=renderer.autoClear;
  renderer.autoClear=false;
  renderer.clearDepth();
  renderer.render(this.scene,camera);
  renderer.autoClear=prev;
 }
}

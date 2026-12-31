import * as T from './vendor/three.js';
import {size,charts} from './charts.mjs';
import {elevations,rails} from './linings.mjs';
import {dims,rects} from './wall-charts.mjs';
import {overhead} from './overhead.mjs';
import {grounds,deckHalf} from './station.mjs';
import {detailStation,makeGear} from './models.mjs';
import {MeterKit} from './emf.mjs';
import {Camcorder} from './camcorder.mjs';
import {Projector} from './projector.mjs';
import {Tonic} from './tonic.mjs';
import {incenseState,hand,protectedAt,placement,protection,norm,grace,zones,arches,floors,wallColors,interference,reading,rooms,doors,switches,wall,props,dist,room,inside,clamp,leaf,along,lockers,windows,powered,lockerOf,gear,sees} from './logic.mjs';
const PI=Math.PI;
const vec=(...p)=>new T.Vector3(...p);
const where=vec(),delta=vec(),shade=new T.Color(),direction=new T.Euler();
const basic=(c,o={})=>new T.MeshBasicMaterial({color:c,...o});
const cube=new T.BoxGeometry();
const ball=new T.SphereGeometry(1,14,10);
function mesh(parent,geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);parent.add(m);m.position.set(x,y,z);return m;
}
function block(parent,x,y,z,w,h,d,color){
 const m=mesh(parent,cube,color.isMaterial?color:basic(color),x,y,z);m.scale.set(w,h,d);return m;
}
function rect(parent,x,y,z,w,h,mat,yaw=0){
 const m=mesh(parent,new T.PlaneGeometry(w,h),mat,x,y,z);m.rotation.y=yaw;return m;
}
function canvasMat(w,h,fn,lit=true){
 const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return basic(0xffffff,{map,transparent:true,depthWrite:false,side:T.DoubleSide});
}
function plaque(parent,x,y,z,w,h,word,yaw=0,bg='#192d2b',ink='#d2cca2'){
 const mat=canvasMat(768,160,(c,W,H)=>{
  c.fillStyle=bg;c.fillRect(0,0,W,H);c.strokeStyle=ink;c.lineWidth=4;c.strokeRect(9,9,W-18,H-18);
  c.fillStyle=ink;c.font='bold 87px Bahnschrift, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(word,W/2,H*.52,W-60);
  for(const x of [25,W-25])for(const y of [26,H-26]){c.beginPath();c.arc(x,y,6,0,PI*2);c.fill()}
  for(let i=0;i<2300;i++){c.fillStyle='rgba(0,0,0,.23)';c.fillRect(Math.random()*W,Math.random()*H,Math.random()*8,2)}
 });
 return rect(parent,x,y,z,w,h,mat,yaw);
}
// A spotlight can hit part of a notice. Sampling at its centre would
// brighten the whole board when the beam crossed the middle.
function printedSurface(map,lights,index){
 return new T.ShaderMaterial({
  uniforms:{art:{value:map},zone:{value:index},look:lights.look,torch:lights.torch,
   night:lights.night,uvLight:lights.uv,activeLight:lights.activeLight,
   teamRoom:lights.teamRoom,team:lights.team,heading:lights.heading},
  vertexShader:`
   varying vec2 coord;varying vec3 pos;
   void main(){
    coord=uv;
    vec4 p=modelMatrix*vec4(position,1.);
    pos=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:`
   varying vec2 coord;varying vec3 pos;
   uniform sampler2D art;
   uniform vec3 look,teamRoom,team[3],heading[3];
   uniform int zone;
   uniform float torch,night,uvLight,activeLight[${rooms.length}];
   void main(){
    vec3 dir=pos-cameraPosition;
    float dd=dot(dir,dir);
    float cone=smoothstep(.91,.995,dot(normalize(dir),look));
    float glow=zone<0?.29:mix(.002,.38,activeLight[max(zone,0)]);
    for(int i=0;i<3;i++){
     if(int(teamRoom[i])!=zone)continue;
     vec3 q=pos-team[i];
     glow+=.56*smoothstep(.89,.985,dot(normalize(q),heading[i]))/(1.+.085*dot(q,q));
    }
    vec3 col=texture2D(art,coord).rgb;
    vec3 light=vec3(glow)+cone*(torch*vec3(1.,.96,.89)+uvLight*vec3(.39,.17,.97))/(1.+.072*dd);
    col=night>.5?vec3(.5,.95,.66)*(.02+dot(col,vec3(.26,.57,.17))):col*light;
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 });
}
const vert=`
invariant gl_Position;
#if defined(PAVING) || defined(LINING)
varying vec2 chart;
#endif
attribute vec3 tint;
attribute float surface;
varying vec3 localPoint;
varying vec3 pos,N,C;
varying float mode;
void main(){
 vec4 w=modelMatrix*vec4(position,1.);
 localPoint=position;
 #if defined(PAVING) || defined(LINING)
 chart=uv;
 #endif
 pos=w.xyz; N=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);C=tint;mode=surface;
 gl_Position=projectionMatrix*viewMatrix*w;
}`;
// Both ends of a light ray lie in the same rectangular room. Shadow
// casters outside that room cannot intersect it. Allow for the surface
// normal offset and soft edge of the box shadow, even at grazing angles.
const blockers=[],panels=[];
const spans=zones.map(([a,b,c,d])=>{
 const start=blockers.length,first=panels.length;
 const pad=.03+.012*Math.hypot(c-a,d-b,3);
 for(const prop of props){
  const [,x,z,w,h]=prop;
  if(x+w*.5>=a-pad&&x-w*.5<=c+pad&&z+h*.5>=b-pad&&z-h*.5<=d+pad)blockers.push(prop);
 }
 for(const [i,{x,z,nx,nz}] of doors.entries()){
  const x1=x+nx*1.47,z1=z+nz*1.47;
  if(Math.max(x,x1)+Math.abs(nz)*.74>=a-.03&&Math.min(x,x1)-Math.abs(nz)*.74<=c+.03&&
     Math.max(z,z1)+Math.abs(nx)*.74>=b-.03&&Math.min(z,z1)-Math.abs(nx)*.74<=d+.03)panels.push(i);
 }
 return new T.Vector4(start,blockers.length,first,panels.length);
});
const frag=`
uniform vec3 look;
uniform vec3 bMin[${blockers.length}], bMax[${blockers.length}];
uniform vec4 doorLines[${panels.length}];
uniform vec4 ranges[${zones.length}];
float occlusion(vec3 p,vec3 source,int idx){
 if(idx<0)return 1.;
 ivec4 span=ivec4(ranges[idx]);
 vec3 ray=source-p;
 vec3 inv=1.0/(ray+vec3(.000013));
 float occ=1.;
 for(int i=span.x;i<span.y;i++){
  vec3 a=(bMin[i]-p)*inv,b=(bMax[i]-p)*inv;
  vec3 m=min(a,b),M=max(a,b);
  float nearT=max(m.x,max(m.y,m.z)),farT=min(M.x,min(M.y,M.z));
  occ*=1.-.88*smoothstep(-.012,.025,min(1.,farT)-max(.0,nearT));
 }
 for(int i=span.z;i<span.w;i++){
  vec2 a=doorLines[i].xy-p.xz,l=doorLines[i].zw;
  float det=ray.x*l.y-ray.z*l.x;
  vec2 hit=vec2(a.x*l.y-a.y*l.x,a.x*ray.z-a.y*ray.x)/(det+.000001);
  if(min(hit.x,hit.y)>.002&&max(hit.x,hit.y)<1.&&p.y+ray.y*hit.x<2.22)occ*=.07;
 }
 return occ;
}
uniform vec3 bulbs[${rooms.length}];
uniform float activeLight[${rooms.length}];
uniform vec3 team[3],heading[3],teamRoom;
float zone(vec3 p){
 if(p.y>3.1)return -1.;
 ${zones.map(([a,b,c,d],i)=>'if(p.x>='+a.toFixed(3)+'&&p.x<='+c.toFixed(3)+'&&p.z>='+b.toFixed(3)+'&&p.z<='+d.toFixed(3)+')return '+i+'.;').join('\n ')}
 return -1.;
}
uniform sampler2D grain;
uniform sampler2D joinery;
#ifdef RIG
uniform sampler2D iron;
#endif
varying vec3 localPoint;
#if defined(PAVING) || defined(LINING)
varying vec2 chart;
uniform sampler2D finishMap,reliefMap;
uniform bool mapped;
// Broad lamp reflections stretch at grazing angles. The beam itself shares
// the eye position, so only very steep angles return a concentrated highlight.
float sheen(vec3 n,vec3 eyeDir,vec3 l,float rough){
 float h=max(dot(n,normalize(l-eyeDir)),0.);
 float f=1.-clamp(-dot(eyeDir,n),0.,1.);
 return (.10+.31*f*f)*(1.-rough)*pow(h,mix(105.,7.,rough));
}
#endif
uniform float torch,night,uv,seconds;
varying vec3 pos,N,C;
varying float mode;
vec3 light(vec3 p,vec3 n,vec3 at,vec3 hue,float power){
 vec3 delta=at-p;float q=dot(delta,delta);
 return hue*power*(.25+.75*max(0.,dot(n,normalize(delta))))/(1.+q);
}
void main(){
 vec3 n=normalize(N);
 vec3 dir=pos-cameraPosition;
 float d=length(dir);
 #if defined(PAVING) || defined(LINING)
 vec3 v=dir/d;
 vec3 micro=texture2D(reliefMap,chart).rgb;
 float rough=mapped?clamp(micro.b,.18,.94):.72;
 vec3 paint=mapped?texture2D(finishMap,chart).rgb:C;
 #ifdef LINING
 // U runs along increasing world X or Z, V runs from the ceiling down.
 vec3 tangent=abs(n.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.);
 vec2 local=vec2(dot(pos,tangent),pos.y);
 float grit=texture2D(joinery,local*.93).g;
 paint*=1.+(grit-.5)*.36;
 if(mapped)n=normalize(n+tangent*((micro.r-.502)*2.)+vec3(0.,(micro.g-.502)*2.,0.));
 #else
 float grit=texture2D(grain,pos.xz*1.94).r;
 paint*=1.+(grit-.5)*.084;
 if(mapped)n=normalize(vec3((micro.r-.502)*2.,n.y,(micro.g-.502)*2.));
 #endif
 vec3 gloss=vec3(0.);
 #elif defined(RIG)
 // World-scale patina over turned and swept surfaces. Blend projections
 // at grazing angles to keep elbows seamless.
 vec3 v=dir/d,weight=n*n;
 vec3 st=pos*.87;
 vec3 pat=weight.x*texture2D(iron,st.zy).rgb+weight.y*texture2D(iron,st.xz).rgb+weight.z*texture2D(iron,st.xy).rgb;
 float grit=pat.r;
 vec3 paint=C*(.74+.52*grit);
 float spec=.0;
 if(mode<9.5){
  paint=mix(paint,vec3(.255,.109,.051),pat.g*(mode<8.5?.94:.47));
  paint=mix(paint,vec3(.54,.51,.43),pat.b*.85);
  spec=(mode<8.5?.125:.27)*(1.-pat.g*.7);
 }else if(mode<10.5){
  paint*=.56+.84*texture2D(joinery,vec2(pos.x+pos.y,pos.z)*.65).r;
 }else spec=.09;
 vec3 glint=vec3(0.);
 #else
 vec2 tc=abs(n.y)>.55?pos.xz:(abs(n.x)>.55?pos.zy:pos.xy);
 float grit=texture2D(grain,tc*.27).r;
 vec3 paint;
 float rain=0.;
 if(mode>2.5){
  // 3 trim, 4 timber doors, 5 enamel doors, 6 glass, 7 woodwork.
  // Door coatings must stay attached to their hinges as the leaf rotates.
  bool leaf=mode>3.5&&mode<5.5;
  vec2 st=leaf?localPoint.xy:tc;
  vec3 detail=texture2D(joinery,st*vec2(.82,.61)).rgb;
  bool wood=mode>6.5||(leaf&&mode<4.5);
  paint=C*(1.+(wood?detail.r-.5:detail.g-.5)*(wood?.92:.53));
  if(leaf){
   vec2 panel=abs(st-vec2(.735,st.y>1.11?1.62:.6));
   float edge=min(.591-panel.x,.395-panel.y);
   float wear=(1.-smoothstep(.0,.034,abs(edge)))*smoothstep(.43,.69,detail.g);
   paint=mix(paint,vec3(.57,.46,.31),.48*wear);
   if(edge>0.)paint*=.70+.30*smoothstep(0.,.048,edge);
   paint*=.72+.28*smoothstep(0.,.29,st.y);
  }
  if(mode>5.5&&mode<6.5)rain=detail.b;
 }else{
  float stains=texture2D(grain,tc*.093).g;
  paint=C*(.68+grit*.31+stains*.25);
  if(mode>.5&&mode<1.5)paint*=.66+texture2D(grain,tc*vec2(.31,3.2)).g*.64;
 }
 #endif
 float beam=smoothstep(.91,.995,dot(normalize(dir),look));
 float disk=smoothstep(.937,.97,dot(normalize(dir),look));
 int idx=int(zone(pos));bool outside=idx<0;
 vec3 lum=outside?vec3(.112,.165,.247):vec3(.021,.036,.061);
 lum*=.8+.19*n.y-.1*n.x;
 if(!outside){
  if(activeLight[idx]>.0){
    vec3 at=bulbs[idx];
    if(idx==9)at.x+=clamp(floor(pos.x/5.+.5),-1.,1.)*5.;
    if(idx==4)at.z+=sign(pos.z+6.8)*3.;
    if(idx==6)at.x+=sign(pos.x-4.35)*.96;
    float shade=occlusion(pos+n*.027,at,idx);
    vec3 hue=(idx==1||idx==5||idx==9)?vec3(.67,.89,.98):(idx==4||idx==2)?vec3(1.,.61,.3):vec3(1.,.81,.59);
    #ifdef SOFFIT
    // Opaque shades direct the lamp downwards. Only bounced light reaches
    // the ceiling, with contact shade from the baked service geometry.
    lum+=light(pos,n,at,hue,1.56)*shade;
    #elif defined(RIG)
    vec3 l=at-pos;
    float falloff=1./(1.+dot(l,l));
    lum+=light(pos,n,at,hue,2.1)*shade;
    glint+=hue*spec*shade*falloff*pow(max(0.,dot(n,normalize(normalize(l)-v))),28.)*2.;
    #else
    lum+=light(pos,n,at,hue,5.25)*shade;
    #endif
    #if defined(PAVING) || defined(LINING)
    gloss+=hue*shade*sheen(n,v,normalize(at-pos),rough)*1.48;
    #endif
  }
  lum+=light(pos,n,vec3(0.,1.7,5.4),vec3(.36,.54,.58),.32);
  lum+=vec3(.022,.035,.057)*smoothstep(4.,12.,abs(pos.x));
 }
 for(int i=0;i<3;i++){
  if(int(teamRoom[i])!=idx)continue;
  float cone=smoothstep(.89,.985,dot(normalize(pos-team[i]),heading[i]));
  if(cone>.002)lum+=light(pos,n,team[i],vec3(.92,.9,.82),cone*5.2*occlusion(pos+n*.027,team[i],idx));
 }
 lum+=light(pos,n,vec3(0.,2.57,5.84),vec3(1.,.6,.23),outside?3.5:.25);
 if(outside){
  lum+=light(pos,n,vec3(-3.75,1.56,5.8),vec3(.94,.52,.19),.4);
  lum+=light(pos,n,vec3(5.65,3.,5.6),vec3(.8,.22,.09),2.4);
  lum+=light(pos,n,vec3(-3.65,3.8,8.6),vec3(.97,.89,.73),2.95);
 }
 lum+=(beam*.8+disk*.2)*(.22+.78*abs(dot(n,normalize(dir))))*(torch*vec3(.98,.96,.89)*1.69+uv*vec3(.53,.18,1.9))/(1.+.074*d*d);
 vec3 col=paint*lum;
 #if defined(PAVING) || defined(LINING)
 if(outside)gloss+=vec3(.93,.68,.38)*sheen(n,v,normalize(vec3(0.,2.57,5.84)-pos),rough);
 col+=gloss+sheen(n,v,-v,rough)*beam*(torch*vec3(1.,.98,.93)+uv*vec3(.37,.13,.8));
 // Roll off bright ceramic highlights without flattening the dark parts.
 vec3 excess=max(col-.68,0.);
 col=min(col,vec3(.68))+excess/(1.+excess*3.125);
 #elif defined(RIG)
 float facing=max(0.,dot(n,-v));
 col+=glint+spec*beam*pow(facing,22.)*(torch*vec3(1.,.92,.8)+uv*vec3(.32,.08,.72));
 bool lit=outside||activeLight[max(idx,0)]>.5;
 if(mode>11.5){
  float fres=1.-facing;
  vec3 gas=mode>12.5?vec3(.78,.952,1.08):vec3(1.19,.88,.51);
  if(lit)col=gas*(1.09-.4*fres*fres+.07*grit);
  else col=col*.56+vec3(.014,.019,.025)*fres;
 }else{
  if(mode>10.5&&lit)col+=vec3(.24,.205,.157)*(.18+.82*max(0.,-n.y));
  vec3 excess=max(col-.66,0.);
  col=min(col,vec3(.66))+excess/(1.+excess*2.94);
 }
 #else
 if(mode>1.5&&mode<2.5)col=C;
 if(mode>5.5&&mode<6.5){
  float fog=.42*(1.-smoothstep(.83,1.39,pos.y))+.21*smoothstep(2.12,2.52,pos.y);
  col=C*.63+vec3(.28,.36,.41)*(.18+rain+.54*fog)*(.12+lum*.46);
 }
 #endif
 col=mix(col,vec3(.067,.115,.155),smoothstep(8.,32.,d)*.94);
 if(night>.5){
  float exposure=dot(col+paint*.27,vec3(.43,1.19,.37));
  col=vec3(.61,1.,.74)*(.035+exposure/(.77+1.12*exposure)+grit*.039);
 }
 gl_FragColor=vec4(col,1.);
}`;
// Follow only openings whose screen rectangles overlap. Near-plane
// crossings deliberately keep the entire previous rectangle. Doors are
// treated as open so that swinging leaves, gaps and moving cameras are safe.
const yard=zones.length,shared=yard+1;
function sector(p){const i=room(p);return i<0?yard:i}
const exits=Array.from({length:yard+1},()=>[]);
for(const {x,z,nx=0,nz=0,w} of [...doors,...arches]){
 const r=w*.5+.09,dx=nz*r,dz=nx*r;
 const a=sector({x:x-nx*.22,z:z-nz*.22}),b=sector({x:x+nx*.22,z:z+nz*.22});
 const corners=[vec(x-dx,-.06,z-dz),vec(x+dx,-.06,z+dz),vec(x-dx,3.04,z-dz),vec(x+dx,3.04,z+dz)];
 exits[a].push({to:b,corners});exits[b].push({to:a,corners});
}
const clip=new T.Matrix4(),corner=new T.Vector4();
function visibleSectors(cam){
 // The yard can see the sides of the wings and over the eaves as well
 // as through the entrance. Include the threshold in this fallback.
 if(sector(cam.position)===yard||cam.position.z>arches[0].z-.25)return -1;
 cam.updateMatrixWorld();
 clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 let visible=1<<shared;
 function visit(i,path,left,right,bottom,top){
  path|=1<<i;visible|=path;
  for(const {to,corners} of exits[i]){
   if(path&(1<<to))continue;
   let x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity,behind=0;
   for(const p of corners){
    corner.set(p.x,p.y,p.z,1).applyMatrix4(clip);
    if(corner.w<=.001){behind++;continue}
    const x=corner.x/corner.w,y=corner.y/corner.w;
    x1=Math.min(x1,x);x2=Math.max(x2,x);y1=Math.min(y1,y);y2=Math.max(y2,y);
   }
   if(behind===4)continue;
   if(behind){visit(to,path,left,right,bottom,top);continue}
   x1=Math.max(left,x1);x2=Math.min(right,x2);y1=Math.max(bottom,y1);y2=Math.min(top,y2);
   if(x1<=x2&&y1<=y2)visit(to,path,x1,x2,y1,y2);
  }
 }
 visit(sector(cam.position),0,-1.01,1.01,-1.01,1.01);
 return visible;
}
// Assign a piece only if its entire extent fits one room. Structural
// geometry spanning multiple rooms is always drawn, including the ground.
const bounds=new T.Box3();
function pieceSector(geo,matrix){
 if(!geo.boundingBox)geo.computeBoundingBox();
 const {min,max}=bounds.copy(geo.boundingBox).applyMatrix4(matrix);
 if(min.y>3.1)return yard;
 if(max.y<=.01)return shared; // Floor seams are visible beneath door leaves and skirting.
 let touches=false;
 for(let i=0;i<zones.length;i++){
  const [a,b,c,d]=zones[i];
  if(min.x>=a&&max.x<=c&&min.z>=b&&max.z<=d)return i;
  if(max.x>=a&&min.x<=c&&max.z>=b&&min.z<=d)touches=true;
 }
 return touches?shared:yard;
}
// Reuse each primitive's indexed vertices. Bake parts with the same
// transform together, including all trim and hardware of each moving leaf.
class Builder{
 constructor(batches=null){this.batches=batches}
 pos=[];norm=[];color=[];surface=[];indices=[];
 add(geo,x,y,z,w,h,d,c,s=0,rx=0,ry=0,rz=0){
  let mat=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
  mat.scale(vec(w,h,d));mat.setPosition(x,y,z);
  const batch=this.batches?this.batches[pieceSector(geo,mat)]:this;
  batch.append(geo,mat,c,s);
 }
 append(geo,mat,c,s){
  const normal=new T.Matrix3().getNormalMatrix(mat);
  const p=new T.Vector3(),nn=new T.Vector3();
  const r=c>>16,g=(c>>8)&255,b=c&255,base=this.surface.length;
  for(let i=0;i<geo.index.count;i++)this.indices.push(base+geo.index.getX(i));
  for(let j=0;j<geo.attributes.position.count;j++){
   p.fromBufferAttribute(geo.attributes.position,j).applyMatrix4(mat);
   nn.fromBufferAttribute(geo.attributes.normal,j).applyMatrix3(normal);
   this.pos.push(p.x,p.y,p.z);this.norm.push(nn.x,nn.y,nn.z);this.color.push(r,g,b);this.surface.push(s);
  }
 }
 done(parent,material){
  const geo=new T.BufferGeometry();
  geo.setIndex(this.indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(this.norm,3));
  geo.setAttribute('tint',new T.Uint8BufferAttribute(this.color,3,true));
  geo.setAttribute('surface',new T.Uint8BufferAttribute(this.surface,1));
  return mesh(parent,geo,material);
 }
}
// Each pair shares one UV layout. Keep the vertex colors as a fallback
// until both maps are decoded, so a slow load doesn't change the normals.
function atlasUniforms(lights,finish,relief){
 const loader=new T.TextureLoader(),mapped={value:false};
 let count=0;
 const load=name=>{
  const map=loader.load('./assets/'+name+'.webp',()=>{mapped.value=++count===2});
  map.flipY=false;map.anisotropy=4;
  return {value:map};
 };
 return {...lights,mapped,finishMap:load(finish),reliefMap:load(relief)};
}
// One draw for all floor surfaces. Chart borders are dilated during baking.
function paving(parent,lights){
 const geo=new T.BufferGeometry(),points=[],coords=[],indices=[],normals=[],tints=[];
 [...zones,grounds].forEach(([a,b,c,d],i)=>{
  const [x,y,w,h]=charts[i],color=floors[i]??0x403d31;
  function panel(left,right,front,back,y0=.0004,y1=y0){
   const j=points.length/3;
   for(const [px,pz,py] of [[left,front,y0],[left,back,y1],[right,back,y1],[right,front,y0]]){
    points.push(px,py,pz);
    coords.push((x+w*(px-a)/(c-a))/size,(y+h*(pz-b)/(d-b))/size);
    normals.push(0,1,0);
    tints.push(color>>16,(color>>8)&255,color&255);
   }
   indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  if(i!==yard)return panel(a,c,b,d);
  panel(a,-deckHalf,b,d);panel(deckHalf,c,b,d);
  for(let z=b;z<d;z+=.28){
   const end=Math.min(d,z+.28);
   panel(-deckHalf,deckHalf,z,z+.012,.0004,.0055);
   panel(-deckHalf,deckHalf,z+.012,end-.012,.0055);
   panel(-deckHalf,deckHalf,end-.012,end,.0055,.0004);
  }
 });
 geo.setIndex(indices);
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geo.setAttribute('tint',new T.Uint8BufferAttribute(tints,3,true));
 geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
 const uniforms=atlasUniforms(lights,'station','relief');
 const mat=new T.ShaderMaterial({defines:{PAVING:1},uniforms,vertexShader:vert,fragmentShader:frag});
 const ground=mesh(parent,geo,mat);
 ground.matrixAutoUpdate=false;
 return ground;
}
// Roof, services and lamps all share the station light state. The room
// elevation is fixed at three metres; spans use the floor atlas coordinates.
function ceilings(parent,lights){
 const positions=[],uv=[],normals=[],tints=[],indices=[];
 zones.forEach(([a,b,c,d],i)=>{
  const [x,y,w,h]=charts[i],j=i*4;
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
   positions.push(u?c:a,3,v?d:b);
   uv.push((x+w*u)/size,(y+h*v)/size);
   normals.push(0,-1,0);tints.push(124,118,104);
  }
  indices.push(j,j+1,j+2,j,j+2,j+3);
 });
 const roof=new T.BufferGeometry();
 roof.setIndex(indices);
 roof.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 roof.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 roof.setAttribute('tint',new T.Uint8BufferAttribute(tints,3,true));
 roof.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const uniforms=atlasUniforms(lights,'ceilings','ceilings-n');
 const surface=mesh(parent,roof,new T.ShaderMaterial({defines:{PAVING:1,SOFFIT:1},uniforms,vertexShader:vert,fragmentShader:frag}));
 surface.name='Ceilings';surface.matrixAutoUpdate=false;
 const iron=new T.TextureLoader().load('./assets/iron.webp');
 iron.wrapS=iron.wrapT=T.RepeatWrapping;
 const material=new T.ShaderMaterial({defines:{RIG:1},uniforms:{...lights,iron:{value:iron}},vertexShader:vert,fragmentShader:frag});
 return Array.from({length:yard+1},(_,i)=>{
  const near=overhead(i),far=overhead(i,true);
  const object=mesh(parent,near,material);
  object.matrixAutoUpdate=false;
  object.name='Overhead '+i;
  object.renderOrder=-1;
  return {near,far,object};
 });
}
// The depth pre-pass already contains the wall cores. One additional draw
// skins both sides, including the beam over each door. Coordinates on the
// opposite side of any wall always belong to a different atlas chart.
function lineStation(parent,lights,box){
 const positions=[],uv=[],normals=[],tints=[],indices=[];
 const timber=[0x563824,0x353c3a,0x432919,0x4b4534,0x273431,0x30473f,0x3e3530,0x533728,0x244640,0x2a403b,0x2a3336,0x433831];
 for(const [j,{horizontal:hor,i,start,end,sign,at,spans}] of elevations.entries()){
  if(!spans.length)continue;
  const [u,v,w,h]=rects[j],color=wallColors[i]??0x48605a;
  const exterior=i===11,front=exterior&&at===5,off=front?.204:.089;
  const point=(s,y,r)=>hor?[s,y,at+sign*r]:[at+sign*r,y,s];
  const trim=(s,y,r,length,height,depth,c)=>box(...point(s,y,r),hor?length:depth,height,hor?depth:length,c,3);
  const rail=rails[i],wood=timber[i];
  for(const [a,d,low] of spans){
   const base=positions.length/3,mid=(a+d)*.5,len=d-a;
   for(const [s,y] of [[a,low],[d,low],[d,3],[a,3]]){
    positions.push(...point(s,y,off));
    normals.push(hor?0:sign,0,hor?sign:0);
    tints.push(color>>16,(color>>8)&255,color&255);
    uv.push((u+w*(s-start)/(end-start))/dims[0],(v+h*(1-y/3))/dims[1]);
   }
   if((sign>0)===hor)indices.push(base,base+1,base+2,base,base+2,base+3);
   else indices.push(base,base+2,base+1,base,base+3,base+2);
   if(exterior){
    if(front){
     if(!low)trim(mid,.082,.182,len,.164,.073,0x312c24);
     trim(mid,2.947,.183,len,.106,.08,0x40342a);
     for(let q=1;q<17;q++){
      const y=q*.175;
      if(y>low)trim(mid,y,.204,len,.014,.014,0x374b40);
     }
    }
    continue;
   }
   if(!low){
    // Stepped base, rolled lip and dado, fitted between openings.
    trim(mid,.053,.099,len,.106,.034,wood);
    trim(mid,.102,.107,len,.018,.026,wood+0x100e0b);
    trim(mid,.118,.098,len,.013,.024,wood);
    if(rail){
     trim(mid,rail-.024,.098,len,.051,.035,wood);
     trim(mid,rail+.014,.102,len,.024,.054,wood+0x15120c);
     trim(mid,rail-.056,.094,len,.012,.024,wood+0x090806);
    }
    if(i===0){
     for(let s=start+.74;s<end;s+=.74)if(s>a+.05&&s<d-.05){
      trim(s,1.936,.097,.046,1.751,.028,0x543b2b);
      trim(s,1.926,.111,.008,1.698,.006,0x977446);
     }
    }
   }
   const industrial=[1,4,6,10].includes(i);
   if(!industrial){
    trim(mid,2.941,.108,len,.095,.073,wood);
    trim(mid,2.882,.099,len,.029,.043,wood+0x120f09);
    trim(mid,2.863,.091,len,.012,.023,wood);
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setIndex(indices);
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geo.setAttribute('tint',new T.Uint8BufferAttribute(tints,3,true));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const uniforms=atlasUniforms(lights,'lining','lining-n');
 const mat=new T.ShaderMaterial({defines:{LINING:1},uniforms,vertexShader:vert,fragmentShader:frag});
 const skin=mesh(parent,geo,mat);
 skin.name='Station walls';
 skin.renderOrder=-1;
 skin.matrixAutoUpdate=false;
}
function landscape(parent,mat){
 const batches=Array.from({length:shared+1},()=>new Builder());
 const b=new Builder(batches),box=(...a)=>b.add(cube,...a),cone=new T.ConeGeometry(1,1,8),pipe=new T.CylinderGeometry(1,1,1,10);
 const cyl=(x,y,z,r,h,c,mode=0,rot=0)=>b.add(pipe,x,y,z,r,h,r,c,mode,rot);
 function sign(parent,x,y,z,w,h,word,yaw=0,bg,ink){
  const front=plaque(parent,x,y,z,w,h,word,yaw,bg,ink);
  box(x-.047*Math.sin(yaw),y,z-.047*Math.cos(yaw),w+.025,h+.025,.087,0x4b5148,0,0,yaw);
  return front;
 }
 let n=80271;const rnd=()=>((n=n*16807%2147483647)/2147483647);
 // Leave the central ground open under the station to avoid overdraw.
 for(const side of [-1,1])box(side*33.9,-.13,0,52.2,.2,120,0x38423e);
 box(0,-.13,36.2,15.6,.2,47.6,0x38423e);
 box(0,-.13,-27.5,15.6,.2,65,0x38423e);
 for(let i=0;i<104;i++){
  const ang=rnd()*PI*2,r=10+rnd()*19,x=Math.cos(ang)*r,z=Math.sin(ang)*r,h=5+10*rnd();
  if((Math.abs(x)<11&&z>5&&z<21)||(x>-16&&x<17&&z<6))continue;
  cyl(x,h*.38,z,.11,h*.78,0x272520);
  for(let k=0;k<5;k++)b.add(cone,x,h*(.33+k*.138),z,(1.72-.24*k),h*.45,1.72-.24*k,0x142522+k*0x010201,0,0,k);
 }
 for(let i=0;i<380;i++){
  const x=rnd()*21-10.5,z=rnd()*14;
  if(Math.abs(x)<1.47||z<5.42)continue;
  for(let k=0;k<3;k++)box(x,.06,z,.032,rnd()*.43+.2,.016,0x47513a,0,.2,rnd()*3,rnd()*2-1);
 }
 for(const [x,z,w,d] of wall)box(x,1.5,z,w,3,d,0x857a63,3);
 lineStation(parent,mat.uniforms,box);
 for(const [i,{x,z,nx,nz}] of doors.entries()){
  box(x,2.68,z,nx?.16:1.53,.81,nx?1.53:.16,0xa89b83);
  const casing=i>=4?0x394444:0x593e2c;
  for(const q of [-1,1]){
   box(x+(nz?q*.75:0),1.16,z+(nx?q*.75:0),nx?.25:.09,2.32,nx?.09:.25,casing,7);
   box(x+(nz?q*.787:0),1.116,z+(nx?q*.787:0),nx?.268:.025,2.232,nx?.025:.268,casing+0x100d09,3);
   box(x+(nz?q*.713:0),1.116,z+(nx?q*.713:0),nx?.257:.017,2.232,nx?.017:.257,casing-0x100d09,3);
  }
  box(x,2.29,z,nx?.269:1.64,.12,nx?1.64:.269,casing,3);
  box(x,2.216,z,nx?.183:1.48,.031,nx?1.48:.183,casing-0x100d09,3);
  box(x,2.351,z,nx?.29:1.675,.023,nx?1.675:.29,casing+0x110e09,3);
  sign(parent,x-nx*.106,2.57,z-nz*.106,1.3,.235,rooms[i][2].toUpperCase(),Math.atan2(-nx,-nz));
  const leaf=new T.Group();leaf.position.set(x,0,z-.735);parent.add(leaf);
  const panel=new Builder(),part=(...a)=>panel.add(cube,...a,i>=4?5:4);
  part(.735,1.1,0,1.47,2.2,.07,i>=4?0x35565a:0x594334);
  for(const sign of [-1,1]){
   for(let y of [.6,1.62])part(.735,y,.046*sign,1.21,.83,.026,i>=4?0x33474a:0x392b24);
   for(const y of [.6,1.62]){
    for(const t of [-1,1]){
     part(.735,y+.416*t,.06*sign,1.246,.039,.022,0x765844);
     part(.735+.607*t,y,.06*sign,.035,.83,.022,0x684d3c);
    }
   }
   part(1.26,1,.095*sign,.214,.047,.061,0xcba770);
   part(1.34,1,.059*sign,.069,.203,.065,0x746347);
  }
  panel.done(leaf,mat).renderOrder=-1;
  leaf.name='door'+i;
 }
 for(const side of [-1,1]){
  box(side*.949,1.16,5,.12,2.32,.439,0x594736,7);
  box(3.54*side,1.548,5.128,5.03,3.096,.137,0x344a43,3);
  for(let j of [1.14,5.95])box(j*side,1.6,5.2,.16,3.2,.21,0x775942,7);
  windowBox(3.65*side,5.235,0,1,side<0?0x29251f:0x172233);
 }
 for(const {x,z,nx,nz} of windows)windowBox(x-.15*nx,z-.15*nz,nx,nz,0x101d30);
 function windowBox(x,z,nx,nz,color){
  const part=(dx,y,w,h,d,c,m=0,front=0)=>box(x+nx*front+nz*dx,y,z+nz*front+nx*dx,nx?d:w,h,nx?w:d,c,m);
  part(0,1.67,2.2,1.79,.08,0x453529,7);
  part(0,1.67,1.99,1.6,.09,color,6,.025);
  for(let i of [-.97,-.33,.33,.97]){
   part(i,1.67,.069,1.64,.045,0x262724,3,.064);
   part(i,1.67,.046,1.64,.047,0x4c4336,7,.087);
  }
  part(0,1.89,2.1,.063,.13,0x383633,3,.056);
  part(0,2.515,2.24,.104,.146,0x574533,3,.023);
  part(0,.798,2.37,.09,.33,0x604631,3,.068);
  part(0,.738,2.22,.037,.234,0x412f22,3,.055);
 }
 box(0,2.75,5.035,1.92,.92,.24,0x364f4a,3);
 box(0,2.27,5,1.97,.13,.34,0x4a352a);
 sign(parent,0,2.65,5.24,1.74,.342,'ПОСТ   04',0,'#27322d','#f7d095');
 for(let i=0;i<14;i++)box(0,3.19+i*.147,5.03,12.1-i*.86,.144,.16,0x594737,1);
 for(const q of [-1,1]){
  box(q*3.25,4.09,0,6.95,.19,11.84,0x222a2b,0,0,0,-q*.308);
  box(q*3.25,4.08,5.94,6.92,.16,.13,0x493f35,1,0,0,-q*.308);
  for(let j=0;j<36;j++)box(q*3.25,4.215,5.86-j*.33,6.92,.045,.055,0x465259,0,0,0,-q*.308);
 }
 box(0,3,5.85,3.42,.15,1.8,0x354044,0,.07);
 for(let q of [-1,1])box(q*1.46,1.48,6.46,.126,2.96,.126,0x694939,1);
 // Signal mast, chimney and overhead wires.
 box(-4.84,4.36,1,.69,2.4,.74,0x5b3b2a);
 box(-4.84,5.61,1,.88,.19,.9,0x2e2f30);
 // Antenna legs start at the sloped roof, clear of the workshop below.
 for(let q of [-1,1])box(3.4+q*.32,6.31,2,.054,5.20,.054,0x273137);
 for(let i=0;i<9;i++)box(3.4,4.2+i*.53,2,.82,.034,.04,0x282e32,0,0,0,i%2?.68:-.68);
 cyl(3.4,9.11,2,.032,2.3,0x303837);cyl(3.4,10.27,2,.084,.11,0xff4525,2);
 for(let q of [-1,1]){
  cyl(q*7.52,3.34,7,.122,6.68,0x342c23);box(q*7.52,6.17,7,1.4,.12,.13,0x392d21);
  for(let j=0;j<18;j++)box(q*(j+.5)*.42,5.08+1.18*(j/18)**2,7,.433,.024,.021,0x172227,0,0,0,q*j*.019);
 }
 for(const [kind,x,z,w,d] of props){
  const wood=0x785139,oak=0x493321,metal=0x435453;
  if(kind==='desk'){
   box(x,.807,z,w,.098,d,wood,1);
   for(let a of [-1,1])for(let b of [-1,1])box(x+a*(w*.5-.08),.39,z+b*(d*.5-.09),.1,.79,.1,oak);
   const side=d>w;
   for(let j=0;j<4;j++)box(x+(side?0:w*.3),.87+j*.029,z+(side?d*.25:0),.31,.03,.235,j%2?0x978967:0x653927,1,0,rnd()*.25);
   if(z>0&&x<0){
    box(x-.52,1.14,z,.94,.57,.47,0x2b3631);box(x-.52,1.15,z-.241,.83,.46,.033,0x797a68);
    box(x-.52,1.243,z-.268,.61,.14,.033,0xe59938,2);
    for(let i=0;i<5;i++)cyl(x-.81+i*.15,1.046,z-.283,.052,.085,0x282929,0,PI/2);
    cyl(x-.77,1.78,z,.012,.82,metal);
    sign(parent,x,1.947,4.9,1.66,.36,'УКВ   /   77.5',PI,'#272c27','#b9b590');
   }else{
    box(x,1.03,z,.31,.35,.31,0x484537);
    for(let j=0;j<6;j++)cyl(x+rnd()*.24-.12,1.31,z+rnd()*.24-.12,.015,.44,0x977448);
   }
  }else if(kind==='shelf'){
   box(x-.29,1.1,z,.08,2.2,d,oak);
   for(let a of [-1,1])box(x,1.1,z+(d*.5-.03)*a,w,2.2,.07,wood,1);
   for(let i=0;i<6;i++){
    box(x,.144+i*.413,z,w,.065,d,wood,1);
    if(i<5)for(let k=0;k<Math.floor((d-.16)/.144);k++)if(rnd()>.165){
     let y=.24+rnd()*.12,zz=z-d/2+.15+k*.144;
     box(x,.18+i*.413+y/2,zz,.44,y,.124,[0x786450,0x7c4037,0x2c4547,0x424636][Math.floor(rnd()*4)],1);
     box(x+.224,.275+i*.413,zz,.012,.044,.104,0xc2b491);
    }
   }
  }else if(kind==='locker'){
   box(x,1.13,z-d/2,w,2.26,.045,0x253939);
   box(x,2.26,z,w,.06,d,0x303f40);
   for(const a of [-1,1])box(x+a*w*.49,1.13,z,.042,2.26,d,0x344c48);
  }else if(kind==='crate'){
   box(x,.5,z,w,1,d,wood,1);
   for(let a of [-1,1]){
    box(x,.52+a*.38,z,w+.055,.1,d+.055,oak,1);
    box(x+a*w*.39,.49,z,.102,1.01,d+.025,oak,1);
   }
  }else if(kind==='bed'){
   box(x,.36,z,w,.36,d,0x807566,1);box(x,.566,z+.31,w+.04,.13,d-.6,0x3b504a);
   box(x,.62,z-d/2+.31,w-.1,.21,.47,0xbeb8a1);
   for(let a of [-1,1])box(x,.43,z+a*d*.5,w,.85,.074,metal);
  }
 }
 detailStation({parent,box,cyl,mesh,block,rect,basic,canvasMat,plaque:sign,rnd});
 for(const {x:a,z:c,nz} of switches){
  box(a,1.39,c,nz?.15:.068,.2,nz?.07:.15,0xc2b48c);
  box(a,1.39,c,.089,.102,.09,0x32342d);
  box(a,1.46,c,.09,.019,.084,0xcb863c,2);
 }
 box(-1.1,1.51,4.15,.29,.82,.53,0x273334);
 box(-.935,1.52,4.15,.05,.644,.436,0x737567);
 box(-.877,1.56,4.15,.11,.24,.173,0x682e21);
 sign(parent,-.882,2.027,4.15,.65,.159,'СЕТЬ',PI/2,'#8b4927','#edc391');
 // Remnants of the previous watch.
 for(const [x,z,dir] of [[-3.7,-.14,PI],[2.84,-2.16,PI],[.02,-8.6,0]]){
  const mat=canvasMat(512,420,(c,w,h)=>{
   c.fillStyle='#776344';c.fillRect(0,0,w,h);c.fillStyle='#57452d';c.fillRect(11,11,w-22,h-22);
   for(let i=0;i<7;i++){
    c.save();c.translate(36+i%4*109,40+Math.floor(i/4)*179);c.rotate(rnd()*.22-.09);
    c.fillStyle=i===4?'#a2966e':'#8c8775';c.fillRect(0,0,98,135);
    c.fillStyle='#473b32';for(let j=0;j<14;j++)c.fillRect(8,12+j*8,rnd()*37+38,2);
    c.fillStyle='#772921';c.fillRect(38,2,7,6);c.restore();
   }
  });
  box(x,1.74,z-.044*Math.cos(dir),1.389,1.051,.078,0x4f3724,1);
  rect(parent,x,1.74,z,1.34,1,mat,dir);
 }
 // Hide occluded pixels before running the lighting shader, even for
 // overlapping trim and furniture that share one vertex buffer.
 const depth=new T.ShaderMaterial({vertexShader:vert,colorWrite:false});
 return batches.map(b=>{
  const base=b.done(parent,mat),pre=mesh(parent,base.geometry,depth);
  pre.renderOrder=-2;
  base.matrixAutoUpdate=pre.matrixAutoUpdate=false;
  return {base,pre};
 });
}
const sculpted=new WeakMap();
function sculpt(geo){
 if(sculpted.has(geo))return sculpted.get(geo);
 const g=geo.clone(),n=g.attributes.normal,c=[];
 for(let i=0;i<n.count;i++){
  const l=.28+.73*clamp(.24+.54*n.getY(i)+.51*n.getZ(i)-.28*n.getX(i),0,1);
  c.push(l*.96,l,l*1.03);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));
 sculpted.set(geo,g);return g;
}
function figure(ghost,look=0){
 const body=new T.Group(),coat=ghost?[0x151919,0x453b36,0x22252c][look]:[0x845233,0x345463,0x4c5a39,0x60516d][look%4];
 const skin=ghost?0x9a9787:0x967658;
 function oval(x,y,z,w,h,d,c){let ob=mesh(body,ball,basic(c),x,y,z);ob.scale.set(w,h,d);return ob}
 const limbs=[],arms=[];
 oval(0,1.08,0,.245,.41,.16,coat);oval(0,1.38,0,.266,.16,.158,coat);
 oval(0,1.57,.02,.093,.151,.1,skin);
 oval(0,1.707,.038,.134,.187,.145,skin);
 oval(0,1.786,-.005,.141,.142,.149,ghost?0x121519:0x242927);
 for(let sign of [-1,1]){
  oval(.054*sign,1.709,.162,.036,.027,.016,0x101212);
  const arm=new T.Group();body.add(arm);arm.position.set(.248*sign,1.404,.02);arm.rotation.z=.09*sign;
  mesh(arm,ball,basic(coat),0,-.272,0).scale.set(.069,.347,.086);
  mesh(arm,ball,basic(skin),0,-.611,.015).scale.set(.052,.134,.054);arms.push(arm);
  const leg=new T.Group();body.add(leg);leg.position.set(.125*sign,.844,0);
  const limb=mesh(leg,ball,basic(0x1e2627),0,-.375,0);limb.scale.set(.108,.434,.109);
  block(leg,0,-.769,.032,.173,.138,.296,0x15191a);limbs.push(leg);
 }
 if(ghost){
  mesh(body,new T.CylinderGeometry(.195,.36,.69,12),basic(coat),0,.65,0);
  for(let i=0;i<19;i++)block(body,Math.sin(i)*.127,1.58+Math.sin(i*8)*.061,Math.cos(i)*.133,.041,.48,.05,0x17191b);
  body.rotation.z=.065;
 }else{
  block(body,0,1.22,-.157,.366,.486,.173,0x2a3734);
  block(body,0,1.299,-.252,.32,.055,.026,0xb4b187);
  block(body,0,1.38,.158,.36,.052,.027,0xc1ad75);
 }
 body.userData.legs=limbs;body.userData.arms=arms;
 body.traverse(m=>{
  if(!m.material)return;
  m.geometry=sculpt(m.geometry);m.material.vertexColors=true;
  m.material.transparent=ghost;
 });
 return body;
}
function printMat(){
 return canvasMat(128,170,(c)=>{
  c.fillStyle='#84ffae';c.shadowBlur=6;c.shadowColor='#59ff91';
  for(const [x,y,a,b,r] of [[64,111,39,42,0],[22,97,11,31,-.63],[38,57,8,39,-.13],[60,47,8,42,0],[82,55,8,37,.08],[101,69,7,27,.2]]){
   c.beginPath();c.ellipse(x,y,a,b,r,0,PI*2);c.fill();
  }
  c.globalCompositeOperation='destination-out';c.shadowBlur=0;
  for(let i=0;i<650;i++)c.fillRect(Math.random()*128,Math.random()*170,Math.random()*5,2);
 });
}
function floorItem(o){
 return makeGear(o,{mesh,block,rect,basic,canvasMat,plaque});
}
// The printed mat and contact shadows are a single draw. All tools now use
// their own glTF meshes, shared with the floor and first-person views.
class Workbench{
 constructor(scene,station){
  this.station=station;this.root=new T.Group();scene.add(this.root);
 }
 build({x,y,z,w,d,rows}){
  if(this.frame){
   this.frame.removeFromParent();this.frame.geometry.dispose();
   this.mat.removeFromParent();this.mat.geometry.dispose();
   this.mat.material.map.dispose();this.mat.material.dispose();
  }
  this.rows=rows;this.previous='';
  const b=new Builder(),box=(...a)=>b.add(cube,...a),steel=0x46534c,oak=0x88694a;
  box(x,y-.07,z,w,.12,d,oak,1);
  for(const a of [-1,0,1]){
   const px=x+a*(w*.5-.13);
   for(const dir of [-1,1]){
    const pz=z+dir*(d*.5-.102);
    box(px,.37,pz,.072,.817,.086,steel);
    box(px,.049,pz,.104,.116,.11,0x272d2c);
    box(px,y-.158,pz,.16,.152,.108,0x41494b);
   }
   box(px,.21,z,.064,.076,d-.17,steel);
  }
  for(const dir of [-1,1]){
   box(x,y-.078,z+dir*(d*.5-.022),w+.061,.164,.043,0x977044,1);
   box(x+dir*w*.5,y-.084,z,.055,.168,d,steel);
   box(x,y-.18,z+dir*(d*.5-.171),w-.225,.102,.056,steel);
   for(let i=0;i<12;i++)box(x+(i-5.5)*.51,y-.071,z+dir*d*.5,.028,.03,.019,0x3c3933);
  }
  box(x,.214,z,w-.184,.118,.074,steel);
  this.frame=b.done(this.root,this.station);
  const surface=canvasMat(2464,Math.round(2464*(d-.09)/w),()=>{});
  surface.side=T.FrontSide;surface.transparent=false;surface.depthWrite=true;
  this.mat=rect(this.root,x,y-.002,z,w,d-.09,surface);this.mat.rotation.x=-PI/2;
 }
 update(s){
  const b=s.table;
  if(this.rows!==b.rows)this.build(b);
  const items=s.items.filter(o=>o.state==='table');
  const current=items.map(o=>o.id+'@'+o.x+','+o.z+':'+o.charges+Number(o.on)).join('|');
  if(this.previous===current)return;
  this.previous=current;
  const map=this.mat.material.map,canvas=map.image,c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#374d47';c.fillRect(0,0,w,h);
  c.fillStyle='#ffffff0a';
  for(let i=0;i<h;i+=6)c.fillRect(0,i,w,2);
  c.strokeStyle='#c1ba8d68';c.lineWidth=3;
  const scale=w/b.w;
  for(let i=0;i<b.rows;i++)for(let n=0;n<11;n++){
   const x=w/2+(n-5)*scale*.53,y=h/2+(i-(b.rows-1)*.5)*.77*scale;
   c.strokeRect(x-scale*.255,y-scale*.376,scale*.51,scale*.75);
  }
  for(const o of items){
   c.setTransform(1,0,0,1,w/2+(o.x-b.x)*scale,h/2+(o.z-b.z)*scale);
   c.rotate(o.yaw);
   c.save();c.scale(1,1.51);
   const spot=c.createRadialGradient(0,1,0,0,1,100);
   spot.addColorStop(0,'#000f');spot.addColorStop(1,'#0000');c.fillStyle=spot;
   c.fillRect(-102,-102,204,204);c.restore();
   c.fillStyle='#c9c19e';c.fillRect(-96,131,192,34);
   c.fillStyle='#212d26';c.font='700 25px Bahnschrift, sans-serif';c.textAlign='center';
   c.fillText(gear[o.gear].toUpperCase(),0,157,181);
  }
  map.needsUpdate=true;
 }
}
// Preview the real placement surface while the button is down. The extra
// crucifix perimeter uses the same walls, doors and distance as the hunt.
class Footprint{
 constructor(scene){
  this.points=new T.BufferAttribute(new Float32Array(126*6),3);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',this.points);
  this.line=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xf9cb88,transparent:true,opacity:.8,depthWrite:false}));
  this.line.frustumCulled=false;this.line.visible=false;scene.add(this.line);
 }
 draw(s,p,t){
  const item=p.preview&&hand(s,p),q=item&&item.id+1===p.preview&&placement(s,p,item);
  this.line.visible=!!q;
  if(!q||this.last&&t-this.last<.03&&this.tool===item.gear)return;
  this.last=t;this.tool=item.gear;
  const u=Math.cos(q.yaw),v=Math.sin(q.yaw);
  let n=0;
  const mark=(x,z)=>this.points.setXYZ(n++,q.x+x*u+z*v,q.y+.035,q.z+z*u-x*v);
  const edge=(x,z,a,b)=>{mark(x,z);mark(a,b)};
  const box=(x,z)=>{edge(-x,-z,x,-z);edge(x,-z,x,z);edge(x,z,-x,z);edge(-x,z,-x,-z)};
  if(q.state==='table'){box(.228,.34)}
  else if(item.gear===3){
   edge(-.218,-.125,.218,-.125);edge(-.218,-.125,0,.25);edge(.218,-.125,0,.25);
   edge(-.13,-.25,0,-.43);edge(.13,-.25,0,-.43);
  }else if(item.gear===5){box(.39,.27);edge(0,-.27,0,.27)}
  else if(item.gear===9)q.setup?box(.33,.041):box(.09,.09);
  else if(item.gear===6){
   for(let j=0;j<32;j++)for(const a of [j,j+1])mark(.141*Math.cos(a*PI/16),.141*Math.sin(a*PI/16));
  }else if(item.gear===7){
   box(.043,.301);
   for(const side of [-1,1]){
    edge(side*.043,-.156,side*.216,-.156);edge(side*.043,-.064,side*.216,-.064);
    edge(side*.216,-.156,side*.216,-.064);
   }
   if(item.charges&&inside(q))for(let i=0;i<96;i++){
    const angle=i*PI/48,x=Math.sin(angle),z=Math.cos(angle);
    let lo=0,hi=protection-.002;
    if(protectedAt(s,q,{x:q.x+x*hi,z:q.z+z*hi}))lo=hi;
    else for(let j=0;j<7;j++){
     const d=(lo+hi)/2;
     if(protectedAt(s,q,{x:q.x+x*d,z:q.z+z*d}))lo=d;else hi=d;
    }
    for(let j=0;j<2;j++){
     const a=angle+(j-.5)*.043,r=Math.max(.035,lo-.022);
     this.points.setXYZ(n++,q.x+Math.sin(a)*r,.035,q.z+Math.cos(a)*r);
    }
   }
  }
  this.line.geometry.setDrawRange(0,n);this.points.needsUpdate=true;
 }
}
export class World{
 constructor(el){
  this.r=new T.WebGLRenderer({canvas:el,antialias:true,alpha:false,powerPreference:'high-performance'});
  this.cam=new T.PerspectiveCamera(73,1,.045,115);this.cam.rotation.order='YXZ';
  this.scene=new T.Scene();const sc=this.scene;
  sc.background=new T.Color(0x344f60);
  const sky=new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
  varying vec3 dir;void main(){vec3 d=normalize(dir);float moon=distance(d,normalize(vec3(-.15,.49,-.87)));
  vec3 c=mix(vec3(.105,.163,.245),vec3(.012,.024,.065),smoothstep(.0,.65,d.y));
  c+=.14*exp(-moon*7.)+.53*(1.-smoothstep(.048,.049,moon));gl_FragColor=vec4(c,1.);}`});
  mesh(sc,new T.SphereGeometry(75,32,24),sky);
  const noise=new Uint8Array(256*256*4);
  for(let i=0;i<65536;i++){noise[4*i]=255*Math.random();noise[4*i+1]=128+40*Math.sin(i*.025)+45*Math.sin(i*3.13)+Math.random()*40;noise[4*i+3]=255}
  const tex=new T.DataTexture(noise,256,256);tex.needsUpdate=true;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;tex.generateMipmaps=true;
  const u=this.u={look:{value:vec()},bulbs:{value:rooms.map(([x,z])=>vec(x,2.38,z))},activeLight:{value:rooms.map(()=>0)},team:{value:[vec(),vec(),vec()]},grain:{value:tex},torch:{value:0},night:{value:0},uv:{value:0},seconds:{value:0}};
  u.bMin={value:blockers.map(([k,x,z,w,d])=>vec(x-w/2,k==='desk'?.74:0,z-d/2))};
  u.bMax={value:blockers.map(([k,x,z,w,d])=>vec(x+w/2,({desk:.86,bed:.68,crate:1.04,shelf:2.22,locker:2.26,radio:2.2,pump:2.22,turbine:2.17,bench:.91,galley:1.18,lab:.93,console:1.75})[k],z+d/2))};
  u.ranges={value:spans};
  u.teamRoom={value:vec(-2,-2,-2)};
  const edges=doors.map(()=>new T.Vector4());
  this.edges=edges;
  u.doorLines={value:panels.map(i=>edges[i])};
  u.heading={value:[vec(),vec(),vec()]};
  const joinery=new T.TextureLoader().load('./assets/joinery.webp');
  joinery.wrapS=joinery.wrapT=T.RepeatWrapping;
  joinery.anisotropy=4;u.joinery={value:joinery};
  const station=new T.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:frag});
  this.paving=paving(sc,u);
  this.batches=landscape(sc,station);
  this.bench=new Workbench(sc,station);
  this.meters=new MeterKit();this.ir=new MeterKit('ir-550');this.cross=new MeterKit('vesper');
  this.receiver=new MeterKit('tr-204');
  this.video=new Camcorder();
  this.book=new MeterKit('folio');
  this.projector=new Projector();
  this.salt=new MeterKit('salt');
  this.incense=new MeterKit('incense');
  this.tonic=new Tonic();
  this.uvLamp=new MeterKit('uv-365');
  this.equipment=[this.meters,this.uvLamp,this.ir,this.video,this.receiver,this.book,this.projector,this.cross,this.incense,this.salt,this.tonic];
  this.footprint=new Footprint(sc);
  function fitting(x,y,z,w,h,d,color){
   const b=new Builder();b.add(cube,0,0,0,w,h,d,color);
   const m=b.done(sc,station);m.position.set(x,y,z);return m;
  }
  this.papers=sc.children.filter(m=>m.material?.map);
  for(const m of this.papers)m.material=printedSurface(m.material.map,u,room(m.position));
  this.handle=fitting(-.776,1.56,4.15,.168,.069,.209,0xb04725);
  this.pilot=block(sc,-.901,1.769,4.15,.035,.045,.045,0xff4619);
  this.keys=switches.map(({x,z,nx,nz})=>fitting(x+.05*nx,1.39,z+.05*nz,nz?.078:.034,.086,nz?.033:.076,0xcebb95));
  this.rigs=ceilings(sc,u);
  this.gate=fitting(0,1.09,5,1.784,2.28,.114,0x322b23);this.gate.visible=false;
  this.doors=doors.map((_,i)=>sc.getObjectByName('door'+i));
  this.doorUV=this.doors.map(door=>[-1,1].map(side=>rect(door,1.117,1.38,side*.064,.265,.33,printMat(),side<0?PI:0)));
  this.glassUV=windows.map(({x,z,nx,nz})=>rect(sc,x,1.56,z,.27,.325,printMat(),Math.atan2(nx,nz)));
  [...this.doorUV.flat(),...this.glassUV].forEach(m=>{m.visible=false;m.name='uvPrint'});
  this.cupModels=[];
  this.cabinets=lockers.map(l=>[-1,1].map(side=>{
   const hinge=new T.Group();hinge.position.set(l.x+side*l.w/2,0,l.z+l.d/2);sc.add(hinge);
   const cx=-side*l.w/4,w=l.w*.498;
   const panel=new Builder(),part=(...a)=>panel.add(cube,...a);
   part(cx,.71,0,w,1.42,.045,0x435453);
   part(cx,2.04,0,w,.44,.045,0x435453);
   for(let n=0;n<6;n++)part(cx,1.44+n*.071,0,w,.039,.061,0x3c4748);
   part(cx*1.66,1.07,.05,.046,.183,.072,0xb89762);
   panel.done(hinge,station).renderOrder=-1;
   return hinge;
  }));
  this.orb=mesh(sc,new T.SphereGeometry(.035,10,8),basic(0xe7fff3));this.orb.visible=false;
  this.figures=[0,1,2].map(i=>{const m=figure(true,i);m.visible=false;sc.add(m);return m});
  this.dots=figure(true,1);
  // The pattern stays in the room as the figure moves through it.
  this.gridLight=new T.ShaderMaterial({
   transparent:true,uniforms:{strength:{value:1}},
   vertexShader:`
    varying vec3 pos;
    void main(){
     vec4 p=modelMatrix*vec4(position,1.);pos=p.xyz;
     gl_Position=projectionMatrix*viewMatrix*p;
    }`,
   fragmentShader:`
    uniform float strength;varying vec3 pos;
    void main(){
     vec2 grid=vec2(pos.x+.71*pos.z,pos.y+.13*pos.z)*19.;
     float r=length(fract(grid)-.5);
     float aa=min(.24,.01+fwidth(r)*.6);
     float light=1.-smoothstep(.17-aa,.17+aa,r);
     gl_FragColor=vec4(.34,1.,.53,(.046+.86*light)*strength);
    }`
  });
  this.dots.traverse(m=>{if(m.material)m.material=this.gridLight});
  sc.add(this.dots);this.dots.visible=false;
  this.people=new Map();this.objects=new Map();
  const line=[];
  for(let i=0;i<1250;i++){
   let x=Math.random()*34-17,y=Math.random()*14,z=5.4+Math.random()*21;
   line.push(x,y,z,x+.018,y+.17,z+.022);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(line,3));
  this.rain=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xa0bbc6,transparent:true,opacity:.2}));sc.add(this.rain);
  this.resize();window.addEventListener('resize',()=>this.resize());
 }
 resize(){this.r.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(2150000/(innerWidth*innerHeight))));this.r.setSize(innerWidth,innerHeight,false);this.cam.aspect=innerWidth/innerHeight;this.cam.updateProjectionMatrix()}
 visibility(camera=this.cam){
  const mask=visibleSectors(camera);
  for(let i=0;i<this.batches.length;i++){
   const {base,pre}=this.batches[i];
   base.visible=pre.visible=!!(mask&(1<<i));
  }
  this.rain.visible=this.bench.root.visible=!!(mask&(1<<yard));
  for(const m of this.papers)m.visible=!!(mask&(1<<sector(m.position)));
  for(const m of this.keys)m.visible=!!(mask&(1<<sector(m.position)));
  const {x,z}=camera.position;
  for(let i=0;i<this.rigs.length;i++){
   const {object,near,far}=this.rigs[i];
   object.visible=!!(mask&(1<<i));
   const rect=zones[i];
   const dx=rect?Math.max(0,rect[0]-x,x-rect[2]):Math.abs(x);
   const dz=rect?Math.max(0,rect[1]-z,z-rect[3]):Math.abs(z-5.84);
   object.geometry=dx*dx+dz*dz<4?near:far;
  }
  for(let i=0;i<this.cabinets.length;i++){
   const pair=this.cabinets[i];
   pair[0].visible=pair[1].visible=!!(mask&(1<<sector(lockers[i])));
  }
  for(const cup of this.cupModels)cup.visible=!!(mask&(1<<sector(cup.position)));
  if(camera===this.cam)for(const m of this.objects.values())if(m.visible&&!(mask&(1<<sector(m.position))))m.visible=false;
 }
 menu(t){
  this.cam.position.set(6.65+Math.sin(t*.1)*.33,1.62,15.86);
  const fov=innerWidth>800?54:65;
  if(this.cam.fov!==fov){this.cam.fov=fov;this.cam.updateProjectionMatrix()}
  this.cam.lookAt(innerWidth>800?-4.28:0,2.63,5.48);
  this.rain.position.y=-(t*5.7)%3.4;
  this.u.night.value=this.u.torch.value=this.u.uv.value=0;
  this.u.activeLight.value.fill(0);
  this.u.teamRoom.value.set(-2,-2,-2);
  this.visibility();
  this.footprint.line.visible=this.bench.root.visible=false;
  for(const m of [this.gate,this.orb,this.dots,...this.figures,...this.objects.values(),...this.people.values(),...this.cupModels,...this.doorUV.flat(),...this.glassUV])m.visible=false;
  this.r.render(this.scene,this.cam);
 }
 draw(s,p,id,t,feed=null){
  const me=p;
  const night=!!feed||(p.tool===3&&powered(s,p));
  if(feed)p={...feed,tool:3,lamp:false};
  const {u,cam,scene}=this;
  const fov=feed?82:me.focus?36:night?64:74;
  if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
  const dt=clamp(t-(this.lastDraw??t),0,.1);this.lastDraw=t;
  const target=p.crouch?.98:1.63;
  this.height=dt===0?target:(this.height??target)+(target-(this.height??target))*(1-Math.exp(-dt*17));
  this.bob=(this.bob||0)+((p.walk?1:0)-(this.bob||0))*(1-Math.exp(-dt*16));
  cam.position.set(p.x,feed?1.02:this.height+this.bob*.022*Math.sin(t*11),p.z);
  cam.rotation.set(p.pitch,p.yaw,0,'YXZ');cam.getWorldDirection(u.look.value);
  const spirit=s.ghost;
  const flicker=interference(s,p);
  u.torch.value=p.dead?.48:p.lamp&&!flicker?1:0;u.uv.value=p.tool===1&&powered(s,p)&&!flicker?1:0;u.night.value=night?1:0;
  this.rain.position.y=-(t*5.7)%3.4;
  this.gate.visible=!!s.hunt;
  this.handle.rotation.z=s.power?.62:-.62;
  this.handle.position.y=s.power?1.62:1.50;
  this.pilot.material.color.setHex(s.power?0x96ed88:0xdc3c15);
  for(let i=0;i<rooms.length;i++){
   const on=s.power&&s.lights[i]&&!flicker;
   this.keys[i].rotation[switches[i].nz?'x':'z']=(s.lights[i]?1:-1)*.39;
   u.activeLight.value[i]=+on;
  }
  this.doors.forEach((m,i)=>{
    const l=leaf(i,s.doors[i].at);m.position.set(l.x,0,l.z);m.rotation.y=-Math.atan2(l.dz,l.dx);
    this.edges[i].set(l.x,l.z,l.dx,l.dz);
    if(!u.uv.value){
     this.doorUV[i][0].visible=this.doorUV[i][1].visible=this.glassUV[i].visible=false;
     return;
    }
    for(const surface of ['door','glass']){
     const point=surface==='door'?along(l,.76):windows[i];
     const d=delta.set(point.x,1.48,point.z).sub(cam.position);
     const visible=d.length()<3.35&&d.normalize().dot(u.look.value)>.87&&s.marks.some(v=>v.surface===surface&&v.index===i&&v.uv&&s.t-v.t<70);
     for(const uv of surface==='door'?this.doorUV[i]:[this.glassUV[i]])uv.visible=!!visible;
    }
  });
  this.cabinets.forEach((pair,i)=>pair.forEach((h,j)=>{
   h.rotation.y=(s.cabinets[i].at||0)*(j?1:-1)*1.47;
  }));
  s.clutter.forEach((o,i)=>{
   let model=this.cupModels[i];
   if(!model){
    model=this.cupModels[i]=new T.Group();scene.add(model);
    const color=[0xb2aba0,0x718577,0x7d5037][o.kind];
    mesh(model,new T.CylinderGeometry(.078,.06,.17,14),basic(color),0,.085,0);
    mesh(model,new T.CylinderGeometry(.07,.07,.008,14),basic(0x191715),0,.17,0);
    mesh(model,new T.TorusGeometry(.051,.012,6,12),basic(color),.073,.092,0);
   }
   model.position.set(o.x,o.y+(o.tilt?.075:0),o.z);
   model.rotation.z=o.flight?(s.t-o.flight.at)*9:o.tilt?PI/2:0;
  });
  this.orb.visible=!!s.orb&&night&&!flicker;
  if(s.orb){
   const f=s.t-s.orb.at;
   this.orb.position.set(s.orb.x+.55*Math.sin(f),s.orb.y+.22*Math.cos(f*1.6),s.orb.z+.38*Math.sin(f*.82));
  }
  for(const [i,m] of this.figures.entries()){
   const previous=m.visible;
   m.visible=!!spirit&&i===s.look;
   if(!m.visible)continue;
   const age=s.t-s.hunt.start-grace;
   const duration=s.hunt.end-s.t;
   const phase=.5+.5*Math.sin(age*7.7+Math.sin(age*3.23));
   const pulse=.2+.8*phase*phase*(3-2*phase);
   const opacity=clamp(Math.min(age/.31,duration/.34),0,1)*pulse;
   const motion=m.userData;
   if(!previous||dist(m.position,spirit)>1.25){
    m.position.set(spirit.x,0,spirit.z);motion.stride=0;motion.swing=0;
   }
   const k=1-Math.exp(-dt*26),dx=(spirit.x-m.position.x)*k,dz=(spirit.z-m.position.z)*k;
   const length=Math.hypot(dx,dz);
   motion.stride+=length*5.7;
   motion.swing+=(clamp(length/(dt*1.35||1),0,1)-motion.swing)*(1-Math.exp(-dt*10));
   m.position.set(m.position.x+dx,.012*Math.sin(age*3)+.033*Math.abs(Math.sin(motion.stride))*motion.swing,m.position.z+dz);
   const to=spirit.yaw;
   m.rotation.y=previous?m.rotation.y+norm(to,m.rotation.y)*(1-Math.exp(-dt*11)):to;
   m.rotation.z=.044+.032*Math.sin(age*3.6);
   motion.legs.forEach((leg,j)=>{
    const swing=(j===0?1:-1)*Math.sin(motion.stride)*motion.swing;
    leg.rotation.x=.52*swing;
    motion.arms[j].rotation.x=-.37*swing-.14+.08*Math.sin(age*2.7+j);
   });
   m.traverse(o=>{if(o.material)o.material.opacity=opacity});
  }
  this.dots.visible=!!s.dots&&!flicker;
  if(s.dots){
   const q=s.dots,remaining=q.until-s.t;
   this.gridLight.uniforms.strength.value=clamp(Math.min(remaining,1.94-remaining)*4,0,1);
   this.dots.position.set(q.x,0,q.z);this.dots.rotation.y=q.yaw;
   this.dots.userData.legs.forEach((leg,j)=>{
    leg.rotation.x=Math.sin(t*7)*(j?-.36:.36);
    this.dots.userData.arms[j].rotation.x=-leg.rotation.x*.74;
   });
  }
  this.bench.update(s);
  this.footprint.draw(s,p,t);
  for(const m of this.objects.values())m.visible=false;
  for(const o of s.items){
   if(o.spill){
    const q=o.spill,key='salt:'+o.id;
    let trail=this.objects.get(key);
    if(!trail){
     trail=floorItem({gear:9,setup:true});
     this.objects.set(key,trail);scene.add(trail);
    }
    trail.visible=true;trail.position.set(q.x,0,q.z);trail.rotation.y=q.yaw;
    trail.userData.update(q,s.t);
   }
   const kit=o.gear===3&&this.video.failed?null:this.equipment[o.gear];
   if((o.state!=='floor'&&!(o.state==='table'&&(kit||o.on||o.charges!==2)))||feed?.id===o.id)continue;
   if(kit&&!kit.asset)continue;
   const key=o.id+':'+o.setup;
   let m=this.objects.get(key);
   if(!m){
    m=kit?kit.prop(o.setup):floorItem(o);
    this.objects.set(key,m);scene.add(m);
   }
   m.visible=true;m.position.set(o.x,o.y||0,o.z);m.rotation.set(0,o.yaw,0);
   if(o.flight){
    const f=o.flight,v=clamp((s.t-f.at)/.38,0,1);
    m.position.set(f.x+(o.x-f.x)*v,f.y*(1-v)+v*(1-v)*1.48,f.z+(o.z-f.z)*v);
    m.rotation.x=(1-v)*PI*2;
   }
   if(kit)kit.rest(m,o,interference(s,o),m.position.distanceTo(cam.position),p.focus,s.t,s);
   else m.userData.update?.(s,o,interference(s,o));
  }
  let count=0;u.teamRoom.value.set(-2,-2,-2);
  for(let f of this.people.values())f.visible=false;
  for(const [key,q] of Object.entries(s.players)){
   if(key===id&&!feed||lockerOf(s,q)>=0)continue;
   let f=this.people.get(key);
   if(!f){f=figure(false,this.people.size);scene.add(f);this.people.set(key,f)}
   f.visible=true;f.position.set(q.x,q.dead?.25:0,q.z);f.rotation.y=q.yaw+PI;f.rotation.x=q.dead?-PI*.5:0;
   f.scale.y=q.crouch?.7:1;
   f.userData.legs.forEach((leg,j)=>{
    leg.rotation.x=q.walk&&!q.dead?(j===0?1:-1)*.45*Math.sin(t*10):0;
    f.userData.arms[j].rotation.x=-leg.rotation.x*.62;
   });
   this.tonic.carried(f,q,s.t);
   this.uvLamp.carried(f,!q.dead&&q.tool===1&&!(q.smoke>s.t)?+(powered(s,q)&&!interference(s,q)):-1,q.crouch,s.t,false,q.pitch);
   this.ir.carried(f,!q.dead&&q.tool===2&&!(q.smoke>s.t)?(reading(s,q).temp??-999):null,q.crouch);
   this.cross.carried(f,!q.dead&&q.tool===7&&!(q.smoke>s.t)?hand(s,q)?.charges??null:null,q.crouch);
   this.receiver.carried(f,!q.dead&&q.tool===4&&!(q.smoke>s.t)?hand(s,q):null,q.crouch,s.t,q.tool===4&&interference(s,q));
   this.book.carried(f,!q.dead&&q.tool===5&&!(q.smoke>s.t)?0:-1,q.crouch);
   this.projector.carried(f,!q.dead&&q.tool===6&&!(q.smoke>s.t)?0:-1,q.crouch);
   this.salt.carried(f,!q.dead&&q.tool===9&&!(q.smoke>s.t)?hand(s,q):null,q.crouch,s.t);
   this.incense.carried(f,incenseState(q,s.t),q.crouch);
   this.video.carried(f,!q.dead&&q.tool===3&&!(q.smoke>s.t)?hand(s,q):null,q.crouch,q.tool===3&&interference(s,q));
   this.meters.carried(f,!q.dead&&q.tool===0&&!(q.smoke>s.t)?reading(s,q).emf:-1,q.crouch);
   if(!q.dead&&q.lamp&&!interference(s,q)&&count<3){
    u.teamRoom.value.setComponent(count,room(q));
    u.team.value[count].set(q.x,q.crouch?.94:1.45,q.z);
    u.heading.value[count++].set(0,0,-1).applyEuler(direction.set(q.pitch,q.yaw,0,'YXZ'));
   }
  }
  this.visibility();
  // Movable surfaces use the same local light sources as the static shell.
  const levelAt=point=>{
   if(night)return .48;
   delta.subVectors(point,cam.position);
   const dd=delta.lengthSq(),d=Math.sqrt(dd),i=room(point);
   const hit=Math.max(clamp((delta.dot(u.look.value)/(d||1)-.82)*6,0,1),clamp(1.3-d,0,1));
   return (i<0?.32:u.activeLight.value[i]?.37:.002)+hit*(u.torch.value+.38*u.uv.value)/(1+.077*dd);
  };
  const tint=m=>{
   if(!m.material||m.name==='led'||m.name==='uvPrint'||m.name==='emf-contact')return;
   if(m.userData.meter){
    const u=m.material.uniforms;
    u.illumination.value=levelAt(where.setFromMatrixPosition(m.matrixWorld))*1.34+.006;
    u.night.value=+night;
    return;
   }
   if(m.isInstancedMesh&&m.userData.samples){
    const samples=m.userData.samples;
    for(let i=0;i<samples.length;i++){
     const level=levelAt(where.copy(samples[i]).applyMatrix4(m.matrixWorld));
     m.setColorAt(i,shade.setScalar(level));
    }
    m.instanceColor.needsUpdate=true;
    return;
   }
   if(!m.userData.pigment)m.userData.pigment=m.material.color.clone();
   if(m.name==='plus'||m.name==='minus')m.userData.pigment.copy(m.material.color);
   m.material.color.copy(m.userData.pigment).multiplyScalar(levelAt(where.setFromMatrixPosition(m.matrixWorld)));
  };
  for(const root of [...this.cupModels,...this.objects.values(),...this.figures,...this.people.values()]){
   if(!root.visible)continue;
   root.updateWorldMatrix(false,true);
   root.traverseVisible(tint);
  }
  if(this.video.asset&&!feed){
   this.video.hasOrb=!!s.orb;
   for(const o of s.items)if(o.gear===3&&o.on){
    if(o.state==='floor'||o.state==='table')this.video.monitor(this,this.objects.get(o.id+':'+o.setup),o.id,t);
   }
   for(const [key,f] of this.people)if(f.visible&&f.userData.video?.visible){
    const item=hand(s,s.players[key]);
    if(item?.on)this.video.monitor(this,f.userData.video,item.id,t);
   }
  }
  this.r.render(scene,cam);
  const held=!feed&&!me.focus&&!me.dead&&me.tool===0&&!(me.smoke>s.t);
  const light=inside(me)?(u.activeLight.value[room(me)] ? .62 : .074):.51;
  const uvHeld=!feed&&!me.focus&&!me.dead&&me.tool===1&&!(me.smoke>s.t);
  this.uvLamp.draw(this.r,cam.aspect,me,t,dt,uvHeld?u.uv.value:-1,uvHeld&&powered(s,me),light+u.torch.value*.56+.12*u.uv.value);
  this.tonic.draw(this.r,cam.aspect,me,t,dt,light+u.torch.value*.56,s.t,feed||me.focus);
  const saltHeld=!feed&&!me.focus&&!me.dead&&me.tool===9&&!(me.smoke>s.t);
  this.incense.draw(this.r,cam.aspect,me,t,dt,feed||me.focus?-1:incenseState(me,s.t),false,light+u.torch.value*.56);
  this.salt.draw(this.r,cam.aspect,me,t,dt,saltHeld?hand(s,me):null,false,light+u.torch.value*.56,s.t);
  const irHeld=!feed&&!me.focus&&!me.dead&&me.tool===2&&!(me.smoke>s.t);
  const crossHeld=!feed&&!me.focus&&!me.dead&&me.tool===7&&!(me.smoke>s.t);
  const radioHeld=!feed&&!me.focus&&!me.dead&&me.tool===4&&!(me.smoke>s.t);
  const videoHeld=!feed&&!me.focus&&!me.dead&&me.tool===3&&!(me.smoke>s.t);
  const bookHeld=!feed&&!me.focus&&!me.dead&&me.tool===5&&!(me.smoke>s.t);
  const projectorHeld=!feed&&!me.focus&&!me.dead&&me.tool===6&&!(me.smoke>s.t);
  this.projector.draw(this.r,cam.aspect,me,t,dt,projectorHeld?0:-1,false,light+u.torch.value*.56,s.t);
  this.book.draw(this.r,cam.aspect,me,t,dt,bookHeld?0:-1,false,light+u.torch.value*.56,s.t);
  this.video.draw(this.r,cam.aspect,me,t,dt,videoHeld?hand(s,me):null,flicker,light+u.torch.value*.56);
  this.receiver.draw(this.r,cam.aspect,me,t,dt,radioHeld?hand(s,me):null,radioHeld&&powered(s,me)&&!flicker,light+u.torch.value*.56,s.t);
  this.cross.draw(this.r,cam.aspect,me,t,dt,crossHeld?hand(s,me)?.charges??null:null,false,light+u.torch.value*.56);
  this.ir.draw(this.r,cam.aspect,me,t,dt,irHeld?(reading(s,me).temp??-999):null,irHeld&&powered(s,me),light+u.torch.value*.56);
  this.meters.draw(this.r,cam.aspect,me,t,dt,held?reading(s,me).emf:-1,held&&powered(s,me),light+u.torch.value*.56);
 }
}

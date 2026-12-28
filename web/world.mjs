import * as T from './vendor/three.js';
import {detailStation,makeGear} from './models.mjs';
import {zones,arches,floors,wallColors,interference,reading,rooms,doors,switches,wall,props,dist,room,inside,clamp,leaf,along,lockers,windows,powered,lockerOf,gear,sees} from './logic.mjs';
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
  c.fillStyle=ink;c.font='bold 87px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(word,W/2,H*.52,W-60);
  for(let i=0;i<2300;i++){c.fillStyle='rgba(0,0,0,.23)';c.fillRect(Math.random()*W,Math.random()*H,Math.random()*8,2)}
 });
 return rect(parent,x,y,z,w,h,mat,yaw);
}
const vert=`
invariant gl_Position;
attribute vec3 tint;
attribute float surface;
varying vec3 pos,N,C;
varying float mode;
void main(){
 vec4 w=modelMatrix*vec4(position,1.);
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
 vec2 tc=abs(n.y)>.55?pos.xz:(abs(n.x)>.55?pos.zy:pos.xy);
 float grit=texture2D(grain,tc*.27).r;
 float wood=texture2D(grain,tc*vec2(.31,3.2)).g;
 float stains=texture2D(grain,tc*.093).g;
 vec3 paint=C*(.68+grit*.31+stains*.25);
 if(mode>.5&&mode<1.5)paint*=.66+wood*.64;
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
    lum+=light(pos,n,at,hue,5.25)*shade;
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
  lum+=light(pos,n,vec3(2.,1.5,10.8),vec3(.66,.87,1.),.92);
 }
 lum+=(beam*.8+disk*.2)*(.22+.78*abs(dot(n,normalize(dir))))*(torch*vec3(.98,.96,.89)*1.69+uv*vec3(.53,.18,1.9))/(1.+.074*d*d);
 vec3 col=paint*lum;
 if(mode>1.5)col=C;
 if(pos.y<.01&&outside)col+=vec3(.42,.19,.055)*pow(max(0.,1.-abs(pos.x)*.54+grit*.15),4.)*.34;
 col=mix(col,vec3(.067,.115,.155),smoothstep(8.,32.,d)*.94);
 if(night>.5)col=vec3(.61,1.,.74)*(.043+dot(col+paint*.30,vec3(.52,1.38,.43))+grit*.07);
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
const lamps=rooms.flatMap(([x,z],i)=>(i===4?[-3,3]:i===6?[-.96,.96]:i===9?[-5,0,5]:[0]).map(offset=>({x:x+(i===4?0:offset),z:z+(i===4?offset:0),i})));
function landscape(parent,mat){
 const batches=Array.from({length:shared+1},()=>new Builder());
 const b=new Builder(batches),box=(...a)=>b.add(cube,...a),cone=new T.ConeGeometry(1,1,8),pipe=new T.CylinderGeometry(1,1,1,10);
 const cyl=(x,y,z,r,h,c,mode=0,rot=0)=>b.add(pipe,x,y,z,r,h,r,c,mode,rot);
 let n=80271;const rnd=()=>((n=n*16807%2147483647)/2147483647);
 box(0,-.13,0,120,.2,120,0x38423e);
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
 for(let i=0;i<24;i++)box(0,-.012,5.15+i*.28,2.55,.035,.267,0x635742+Math.floor(rnd()*16)*0x010101,1);
 // Each wing has its own floor finish and ceiling joists.
 zones.forEach(([a,b,c,d],i)=>{
  const w=c-a,h=d-b,x=(a+c)*.5,z=(b+d)*.5,boards=[0,2,3,8].includes(i);
  box(x,3.085,z,w+.14,.17,h+.14,0x928875);
  for(let n=a+.42;n<c;n+=1.55)box(n,2.966,z,.119,.162,h,boards?0x392d24:0x303b40,1);
  const rows=Math.ceil(h/(boards?.2:i===5||i===7?.44:1.04)),cols=boards?1:Math.ceil(w/(i===5||i===7?.44:1.1));
  for(let r=0;r<rows;r++)for(let j=0;j<cols;j++){
   const k=i===7&&(r+j)%2===0?0xb7aa8c:floors[i];
   box(a+(j+.5)*w/cols,-.033,b+(r+.5)*h/rows,w/cols-.005,.067,h/rows-.004,k+Math.floor(rnd()*10)*0x010101,boards?1:0);
  }
  if(i>=4&&i!==8){
   for(const side of [-1,1])box(x+side*(w/2-.36),.006,z,.068,.005,h-.4,i===5?0xddd4b2:0xb38a43);
  }
 });
 for(const [x,z,w,d] of wall){
  const hor=w>d;
  box(x,1.51,z,w,3,d,0x9e9a87);
  for(const sign of [-1,1]){
   const i=room({x:x+(hor?0:sign*.12),z:z+(hor?sign*.12:0)});
   if(i<0)continue;
   const steel=i===4||i===6||i>=9;
   const strip=(y,h,t,col,mode=0)=>box(x+(hor?0:sign*.083),y,z+(hor?sign*.083:0),hor?w:t,h,hor?t:d,col,mode);
   strip(.558,1.108,.019,wallColors[i],steel?0:1);
   strip(2.07,1.9,.012,steel?0x777d78:i===5?0xc1cfbf:i===3?0xb39c84:0xb6ab91);
   strip(1.13,.08,.05,steel?0xb47c32:0x463626);strip(.07,.12,.064,0x292925);strip(2.93,.134,.05,0x392d24);
   for(let j=.24;j<(hor?w:d);j+=steel?1.31:.24)
    box(hor?x-w/2+j:x+sign*.106,steel?1.48:.58,hor?z+sign*.106:z-d/2+j,hor?.018:.025,steel?2.79:1.02,hor?.025:.018,steel?0x383c39:0x303735);
  }
 }
 for(const [i,{x,z,nx,nz}] of doors.entries()){
  box(x,2.68,z,nx?.16:1.53,.81,nx?1.53:.16,0xa89b83);
  for(const q of [-1,1])box(x+(nz?q*.75:0),1.16,z+(nx?q*.75:0),nx?.25:.09,2.32,nx?.09:.25,0x5b4432,1);
  box(x,2.29,z,nx?.25:1.64,.12,nx?1.64:.25,0x503828);
  plaque(parent,x-nx*.106,2.57,z-nz*.106,1.3,.235,rooms[i][2].toUpperCase(),Math.atan2(-nx,-nz));
  const leaf=new T.Group();leaf.position.set(x,0,z-.735);parent.add(leaf);
  const panel=new Builder(),part=(...a)=>panel.add(cube,...a,1);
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
  box(side*.949,1.16,5,.12,2.32,.36,0x594736,1);
  for(let i=0;i<18;i++)box(3.54*side,.092+i*.175,5.12,5.03,.168,.07,0x48605a+Math.floor(rnd()*14)*0x010101,1);
  for(let j of [1.14,5.95])box(j*side,1.6,5.2,.16,3.2,.21,0x775942,1);
  windowBox(3.65*side,5.235,0,1,side<0?0x29251f:0x172233);
 }
 for(const {x,z,nx,nz} of windows)windowBox(x-.15*nx,z-.15*nz,nx,nz,0x101d30);
 function windowBox(x,z,nx,nz,color){
  const part=(dx,y,w,h,d,c,m=0,front=0)=>box(x+nx*front+nz*dx,y,z+nz*front+nx*dx,nx?d:w,h,nx?w:d,c,m);
  part(0,1.67,2.2,1.79,.08,0x453529);
  part(0,1.67,1.99,1.6,.09,color,2,.025);
  for(let i of [-.97,-.33,.33,.97])part(i,1.67,.058,1.64,.11,0x373739,1,.058);
  part(0,1.89,2.1,.063,.13,0x383633,1,.056);
  part(0,.798,2.37,.09,.33,0x604631,1,.068);
  for(let i=0;i<18;i++)part(rnd()*1.89-.945,.96+rnd()*1.39,.009,rnd()*.37,.014,0x505f57,0,.085);
 }
 box(0,2.75,5,1.92,.92,.26,0x364f4a);
 box(0,2.27,5,1.97,.13,.34,0x4a352a);
 plaque(parent,0,2.65,5.158,1.74,.342,'ПОСТ   04',0,'#27322d','#f7d095');
 for(let i=0;i<14;i++)box(0,3.19+i*.147,5.03,12.1-i*.86,.144,.16,0x594737,1);
 for(const q of [-1,1]){
  box(q*3.25,4.09,0,6.95,.19,11.84,0x222a2b,0,0,0,-q*.308);
  box(q*3.25,4.08,5.94,6.92,.16,.13,0x493f35,1,0,0,-q*.308);
  for(let j=0;j<36;j++)box(q*3.25,4.215,5.86-j*.33,6.92,.045,.055,0x465259,0,0,0,-q*.308);
 }
 box(0,3,5.85,3.42,.15,1.8,0x354044,0,.07);
 cyl(0,2.849,5.8,.158,.155,0xffdb8d,2);
 for(let q of [-1,1])box(q*1.46,1.48,6.46,.126,2.96,.126,0x694939,1);
 // Signal mast, chimney and overhead wires.
 box(-4.84,4.36,1,.69,2.4,.74,0x5b3b2a);
 box(-4.84,5.61,1,.88,.19,.9,0x2e2f30);
 for(let q of [-1,1])box(3.4+q*.32,5.41,2,.054,7,.054,0x273137);
 for(let i=0;i<9;i++)box(3.4,4.2+i*.53,2,.82,.034,.04,0x282e32,0,0,0,i%2?.68:-.68);
 cyl(3.4,9.11,2,.032,2.3,0x303837);cyl(3.4,10.27,2,.084,.11,0xff4525,2);
 for(let q of [-1,1]){
  cyl(q*7.52,3.34,7,.122,6.68,0x342c23);box(q*7.52,6.17,7,1.4,.12,.13,0x392d21);
  for(let j=0;j<18;j++)box(q*(j+.5)*.42,5.08+1.18*(j/18)**2,7,.433,.024,.021,0x172227,0,0,0,q*j*.019);
 }
 // Terminal station outside.
 for(let q of [-1,1])box(q*1.48,1.29,10.95,.11,2.58,1.2,0x334043);
 box(0,1.33,11.46,3,.1+2.56,.12,0x26353a);
 box(0,.78,10.93,3,.12,1.05,0x634a34);
 box(0,2.57,10.86,3.2,.14,1.4,0x283332);
 box(0,2.461,10.83,1.33,.055,.13,0xc8f6fd,2);
 plaque(parent,0,2.06,11.346,2.32,.43,'СНАРЯЖЕНИЕ',PI);
 for(let i=0;i<8;i++){box(i*.36-1.25,1.125,10.84,.24,.55,.2,0x212925);box(i*.36-1.25,1.19,10.72,.16,.09,.022,0x90ac8a,2)}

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
    plaque(parent,x,1.947,4.9,1.66,.36,'УКВ   /   77.5',PI,'#272c27','#b9b590');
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
 detailStation({parent,box,cyl,mesh,block,rect,basic,canvasMat,plaque,rnd});
 for(const {x,z} of lamps){
  cyl(x,2.716,z,.018,.51,0x1d2725);
  cyl(x,2.49,z,.286,.1,0x2b383a);cyl(x,2.56,z,.143,.12,0x343f3e);
 }
 for(const {x:a,z:c,nz} of switches){
  box(a,1.39,c,nz?.15:.068,.2,nz?.07:.15,0xc2b48c);
  box(a,1.39,c,.089,.102,.09,0x32342d);
  box(a,1.46,c,.09,.019,.084,0xcb863c,2);
 }
 box(-1.1,1.51,4.15,.29,.82,.53,0x273334);
 box(-.935,1.52,4.15,.05,.644,.436,0x737567);
 box(-.877,1.56,4.15,.11,.24,.173,0x682e21);
 plaque(parent,-.882,2.027,4.15,.65,.159,'СЕТЬ',PI/2,'#8b4927','#edc391');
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
  });rect(parent,x,1.74,z,1.34,1,mat,dir);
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
function figure(ghost,look=0){
 const body=new T.Group(),coat=ghost?[0x151919,0x453b36,0x22252c][look]:[0x845233,0x345463,0x4c5a39,0x60516d][look%4];
 const skin=ghost?0x9a9787:0x967658;
 function oval(x,y,z,w,h,d,c){let ob=mesh(body,ball,basic(c),x,y,z);ob.scale.set(w,h,d);return ob}
 const limbs=[];
 oval(0,1.08,0,.245,.41,.16,coat);oval(0,1.38,0,.266,.16,.158,coat);
 oval(0,1.57,.02,.093,.151,.1,skin);
 oval(0,1.707,.038,.134,.187,.145,skin);
 oval(0,1.786,-.005,.141,.142,.149,ghost?0x121519:0x242927);
 for(let sign of [-1,1]){
  oval(.054*sign,1.709,.162,.036,.027,.016,0x101212);
  let arm=oval(.272*sign,1.13,.02,.069,.347,.086,coat);arm.rotation.z=.12*sign;
  oval(.312*sign,.784,.035,.052,.134,.054,skin);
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
 body.userData.legs=limbs;return body;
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
  const station=new T.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:frag});
  this.batches=landscape(sc,station);
  function fitting(x,y,z,w,h,d,color){
   const b=new Builder();b.add(cube,0,0,0,w,h,d,color);
   const m=b.done(sc,station);m.position.set(x,y,z);return m;
  }
  this.papers=sc.children.filter(m=>m.material?.map);
  this.handle=fitting(-.776,1.56,4.15,.168,.069,.209,0xb04725);
  this.pilot=block(sc,-.901,1.769,4.15,.035,.045,.045,0xff4619);
  this.keys=switches.map(({x,z,nx,nz})=>fitting(x+.05*nx,1.39,z+.05*nz,nz?.078:.034,.086,nz?.033:.076,0xcebb95));
  this.bulbs=lamps.map(({x,z})=>mesh(sc,new T.SphereGeometry(.091,8,8),basic(0x514632),x,2.417,z));
  this.gate=fitting(0,1.09,5,1.784,2.28,.114,0x322b23);this.gate.visible=false;
  this.doors=doors.map((_,i)=>sc.getObjectByName('door'+i));
  this.doorUV=this.doors.map(door=>[-1,1].map(side=>rect(door,1.117,1.38,side*.064,.265,.33,printMat(),side<0?PI:0)));
  this.glassUV=windows.map(({x,z,nx,nz})=>rect(sc,x,1.56,z,.27,.325,printMat(),Math.atan2(nx,nz)));
  [...this.doorUV.flat(),...this.glassUV].forEach(m=>{m.visible=false;m.name='uvPrint'});
  this.cupModels=[];
  this.cabinets=lockers.map(l=>[-1,1].map(side=>{
   const hinge=new T.Group();hinge.position.set(l.x+side*l.w/2,0,l.z+l.d/2);sc.add(hinge);
   const cx=-side*l.w/4,w=l.w*.49;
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
  this.dots=figure(true,1);this.dots.traverse(m=>{if(m.material){m.material=basic(0x52ff8d,{wireframe:true,opacity:.37,transparent:true})}});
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
 visibility(){
  const mask=visibleSectors(this.cam);
  for(let i=0;i<this.batches.length;i++){
   const {base,pre}=this.batches[i];
   base.visible=pre.visible=!!(mask&(1<<i));
  }
  this.rain.visible=!!(mask&(1<<yard));
  for(const m of this.papers)m.visible=!!(mask&(1<<sector(m.position)));
  for(const m of this.keys)m.visible=!!(mask&(1<<sector(m.position)));
  for(const m of this.bulbs)m.visible=!!(mask&(1<<sector(m.position)));
  for(let i=0;i<this.cabinets.length;i++){
   const pair=this.cabinets[i];
   pair[0].visible=pair[1].visible=!!(mask&(1<<sector(lockers[i])));
  }
  for(const cup of this.cupModels)cup.visible=!!(mask&(1<<sector(cup.position)));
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
  cam.position.set(p.x,feed?1.02:lockerOf(s,p)>=0?1.619:(p.crouch?.98:1.63)+(p.walk?.032*Math.sin(t*11):0),p.z);
  cam.rotation.set(p.pitch,p.yaw,0,'YXZ');cam.getWorldDirection(u.look.value);
  const spirit=s.ghost||s.manifest;
  const flicker=interference(s,p);
  u.torch.value=p.dead?.48:p.lamp&&!flicker?1:0;u.uv.value=p.tool===1&&powered(s,p)&&!flicker?1:0;u.night.value=night?1:0;
  this.rain.position.y=-(t*5.7)%3.4;
  this.gate.visible=!!s.hunt;
  this.handle.rotation.z=s.power?.62:-.62;
  this.handle.position.y=s.power?1.62:1.50;
  this.pilot.material.color.setHex(s.power?0x96ed88:0xdc3c15);
  for(const [j,bulb] of this.bulbs.entries()){
   const {i}=lamps[j];
   const on=s.power&&s.lights[i]&&!flicker;
   this.keys[i].rotation[switches[i].nz?'x':'z']=(s.lights[i]?1:-1)*.39;
   bulb.material.color.setHex(on?0xffd795:0x141619);u.activeLight.value[i]=+on;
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
   m.visible=!!(spirit&&i===s.look&&(!s.ghost||Math.sin(t*14)>-.36));
   if(m.visible){m.position.set(spirit.x,0,spirit.z);m.rotation.y=Math.atan2(p.x-spirit.x,p.z-spirit.z);m.userData.legs.forEach((leg,j)=>leg.rotation.x=s.ghost?(j===0?1:-1)*Math.sin(t*10)*.54:0)}
  }
  this.dots.visible=!!s.dots&&!flicker;if(s.dots)this.dots.position.set(s.dots.x,0,s.dots.z);
  for(const m of this.objects.values())m.visible=false;
  for(const o of s.items){
   if(o.state!=='floor'||feed?.id===o.id)continue;
   let key=o.id+':'+o.setup,m=this.objects.get(key);if(!m){m=floorItem(o);this.objects.set(key,m);scene.add(m)}
   m.visible=true;m.position.set(o.x,0,o.z);m.rotation.y=o.yaw;
   m.userData.update?.(s,o,interference(s,o));
   for(const child of m.children){
    if(child.name==='ink')child.visible=!!o.written;
    if(child.name==='plus'||child.name==='minus')child.material.color.setHex(o.charges>(child.name==='plus'?1:0)?0xd0ab68:0x291912);
    if(child.name==='middle')child.visible=!o.broken;
   }
  }
  let count=0;u.teamRoom.value.set(-2,-2,-2);
  for(let f of this.people.values())f.visible=false;
  for(const [key,q] of Object.entries(s.players)){
   if(key===id&&!feed||lockerOf(s,q)>=0)continue;
   let f=this.people.get(key);
   if(!f){f=figure(false,this.people.size);scene.add(f);this.people.set(key,f)}
   f.visible=true;f.position.set(q.x,q.dead?.25:0,q.z);f.rotation.y=q.yaw+PI;f.rotation.x=q.dead?-PI*.5:0;
   f.scale.y=q.crouch?.7:1;
   f.userData.legs.forEach((leg,j)=>leg.rotation.x=q.walk&&!q.dead?(j===0?1:-1)*.45*Math.sin(t*10):0);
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
   if(!m.material||m.name==='led'||m.name==='uvPrint')return;
   if(m.isInstancedMesh){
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
  for(const root of [...this.papers,...this.cupModels,...this.objects.values(),...this.figures,...this.people.values()]){
   if(!root.visible)continue;
   root.updateWorldMatrix(false,true);
   root.traverseVisible(tint);
  }
  this.r.render(scene,cam);
 }
}

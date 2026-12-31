import * as T from './vendor/three.js';
import {rooms,zones} from './station.mjs';

// Signed axes in world metres. The same indexed meshes drive the offline
// contact-shadow bake and the per-room batches in the game.
const V=(...a)=>new T.Vector3(...a),X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1);
const TAU=Math.PI*2;
const offset=(p,d,s)=>p.clone().addScaledVector(d,s);
const soot=0x262a29,iron=0x424844,steel=0x797c73,zinc=0xb3ada0,brass=0xb38951,
 oxide=0x904932,green=0x31534f,ivory=0xc6bea2,red=0x922e20,oak=0x60432f;
const painted=8,metal=9,wood=10,porcelain=11,bulb=12,strip=13;
export const lights=rooms.map(([x,z],i)=>
 (i===4?[-3,3]:i===6?[-.96,.96]:i===9?[-5,0,5]:[0]).map(d=>[x+(i===4?0:d),z+(i===4?d:0)]));
lights.push([[0,5.84]]);

export function overhead(i,far=false){
 const positions=[],normals=[],tints=[],modes=[],indices=[];
 const vert=(p,n,c,m)=>{
  positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
  tints.push(c>>16,c>>8&255,c&255);modes.push(m);
 };
 function bridge(start,n,wrap=true){
  for(let j=0;j<(wrap?n:n-1);j++){
   const a=start+j,b=start+(j+1)%n;
   indices.push(a,b,a+n,b,b+n,a+n);
  }
 }
 // Revolve a turned section, bottom to top, about an arbitrary axis.
 // Also used for rings, rubber seals and the rolled inner lip of the shade.
 function turn(at,axis,profile,c,m=metal,segments=16){
  const n=far?Math.max(6,segments>>1):segments;
  const u=Math.abs(axis.y)>.99?X:Y,v=V().crossVectors(axis,u);
  const radials=Array.from({length:n},(_,j)=>u.clone().multiplyScalar(Math.cos(j*TAU/n)).addScaledVector(v,Math.sin(j*TAU/n)));
  for(let k=0;k<profile.length;k++){
   const [y,r]=profile[k],p=offset(at,axis,y);
   const [y0,r0]=profile[k-1]||profile[k],[y1,r1]=profile[k+1]||profile[k];
   const start=modes.length;
   for(const dir of radials){
    const norm=dir.clone().multiplyScalar(y1-y0).addScaledVector(axis,r0-r1).normalize();
    vert(offset(p,dir,r),norm,c,m);
   }
   if(k)bridge(start-n,n);
  }
 }
 function sleeve(p,axis,l,r,c,m=metal,n=12){
  const e=l*.5,h=Math.min(.005,r*.18,e*.39);
  turn(p,axis,[[-e,.001],[-e,r-h],[-e+h,r],[e-h,r],[e,r-h],[e,.001]],c,m,n);
 }
 function rod(a,b,r,c,m=metal,n=10){
  const length=a.distanceTo(b);
  turn(a,b.clone().sub(a).normalize(),[[0,r],[length,r]],c,m,n);
 }
 function ring(p,axis,r,t,c,m=metal,n=24){
  const profile=[],s=far?4:6;
  for(let j=0;j<=s;j++)profile.push([Math.sin(j*TAU/s)*t,r+Math.cos(j*TAU/s)*t]);
  turn(p,axis,profile,c,m,n);
 }
 // Sweep a circular section with a parallel-transport frame. Corners are
 // short quadratic elbows with straight tangents at the couplings.
 function run(path,r,c,bend=.16,m=painted,count=16){
  const knots=path.map(p=>V(...p)),points=[knots[0]];
  for(let j=1;j<knots.length-1;j++){
   const q=knots[j],a=knots[j-1],b=knots[j+1];
   const span=Math.min(bend,q.distanceTo(a)*.48,q.distanceTo(b)*.48);
   const left=q.clone().lerp(a,span/q.distanceTo(a)),right=q.clone().lerp(b,span/q.distanceTo(b));
   points.push(...new T.QuadraticBezierCurve3(left,q,right).getPoints(far?3:7));
  }
  points.push(knots.at(-1));
  let u=null;
  const n=far?Math.max(5,count>>1):count;
  points.forEach((p,k)=>{
   const prev=points[k-1]||p,next=points[k+1]||p;
   const axis=p.clone().sub(prev).normalize().add(next.clone().sub(p).normalize()).normalize();
   if(!u)u=(Math.abs(axis.y)>.94?X:Y).clone();
   u.addScaledVector(axis,-u.dot(axis)).normalize();
   const v=V().crossVectors(axis,u),start=modes.length;
   for(let j=0;j<n;j++){
    const normal=u.clone().multiplyScalar(Math.cos(j*TAU/n)).addScaledVector(v,Math.sin(j*TAU/n));
    vert(offset(p,normal,r),normal,c,m);
   }
   if(k)bridge(start-n,n);
  });
 }
 // Profiled rails, reflectors and rolled beams. Coordinates describe the
 // transverse section; end caps are triangulated even for concave profiles.
 function section(p,axis,l,shape,c,m=metal){
  const u=axis===X?Z.clone().negate():X,v=Y;
  const points=shape.map(([x,y])=>new T.Vector2(x,y));
  if(T.ShapeUtils.isClockWise(points))points.reverse();
  const face=T.ShapeUtils.triangulateShape(points,[]);
  const at=(s,t)=>offset(p,axis,s).addScaledVector(u,t.x).addScaledVector(v,t.y);
  for(const sign of [-1,1]){
   const start=modes.length;
   for(const t of points)vert(at(sign*l/2,t),axis.clone().multiplyScalar(sign),c,m);
   for(const [a,b,d] of face)indices.push(start+a,start+(sign>0?b:d),start+(sign>0?d:b));
  }
  points.forEach((a,j)=>{
   const b=points[(j+1)%points.length],n=u.clone().multiplyScalar(b.y-a.y).addScaledVector(v,a.x-b.x).normalize();
   const start=modes.length;
   for(const s of [-l/2,l/2])for(const t of [a,b])vert(at(s,t),n,c,m);
   bridge(start,2,false);
  });
 }
 function rail(p,axis,l,w,h,c,m=metal){
  const a=w/2,b=h/2,t=Math.min(a*.36,b*.36,.009);
  section(p,axis,l,[[-a+t,-b],[a-t,-b],[a,-b+t],[a,b-t],[a-t,b],[-a+t,b],[-a,b-t],[-a,-b+t]],c,m);
 }
 function flange(p,axis,r){
  const size=r*1.52;
  if(far){sleeve(p,axis,.104,size,iron);return}
  turn(p,axis,[[-.067,r*.97],[-.059,r*1.13],[-.042,r*1.2],[-.039,size-.005],[-.034,size],[-.006,size],[-.004,r*1.26],[.004,r*1.26],[.006,size],[.034,size],[.039,size-.005],[.042,r*1.2],[.059,r*1.13],[.067,r*.97]],steel,metal,18);
  rod(offset(p,axis,-.006),offset(p,axis,.006),size*.97,soot,metal,18);
  const side=axis===X?Z:X;
  for(let j=0;j<6;j++){
   const a=j*TAU/6,bolt=offset(p,side,r*1.31*Math.cos(a)).addScaledVector(Y,r*1.31*Math.sin(a));
   for(const sign of [-1,1]){
    const q=offset(bolt,axis,sign*.044);
    turn(q,axis,[[-.01,.001],[-.009,.013],[.009,.013],[.01,.001]],j%3?iron:brass,metal,6);
   }
  }
 }
 function hanger(p,axis,r){
  const across=axis===X?Z:X;
  if(!far)ring(p,axis,r+.008,.012,iron);
  rod(offset(p,axis,-.024),offset(p,axis,.024),r+.011,steel,metal,16);
  for(const side of [-1,1]){
   const q=offset(p,across,side*(r+.013));
   const top=V(q.x,2.983,q.z);
   rod(q,top,.009,steel,metal,6);
   if(!far)sleeve(top,Y,.031,.029,iron,metal,8);
  }
 }
 function collar(p,axis,r,c=brass){
  rod(offset(p,axis,-.022),offset(p,axis,.022),r+.006,c,metal,16);
  if(!far)for(const d of [-.023,.023])ring(offset(p,axis,d),axis,r+.005,.004,iron,metal,16);
 }
 function pendant(x,z,marine){
  const porch=i===11,joist=i===0||i===3||i===7;
  const top=porch?2.936:joist?2.865:3,center=V(x,porch?2.606:2.398,z);
  if(joist)rail(V(x,2.877,z),Z,.305,.259,.034,0x493122,wood);
  const at=t=>offset(center,Y,t),coat=marine?0x424e4b:i===7?0x813e29:i===2?0x503b2a:green;
  const neck=marine?.207:.252;
  const mount=V(x,top,z);
  turn(mount,Y,[[-.085,.024],[-.064,.04],[-.04,.057],[-.024,.112],[-.007,.115],[0,.109]],iron,metal,22);
  if(!far){
   ring(offset(mount,Y,-.024),Y,.11,.0045,steel);
   for(const sign of [-1,1])sleeve(V(x+sign*.084,top-.036,z),Y,.019,.009,brass,metal,6);
  }
  rod(at(neck-.012),V(x,top-.073,z),.015,soot);
  sleeve(at(neck+.005),Y,.046,.031,brass);
  turn(center,Y,[[.064,.092],[.084,.109],[.127,.106],[neck-.03,.078],[neck,.055],[neck,.015]],coat,painted,24);
  if(!far)for(let k=0;k<4;k++)ring(at(.127+k*.021),Y,.109-k*.005,.008,steel,metal,20);
  if(!marine){
   // Spun enamel reflector. Different inner and outer finishes meet at a rolled edge.
   turn(center,Y,[[.022,.324],[.043,.324],[.069,.264],[.122,.16],[.159,.11],[.17,.071]],coat,painted,40);
   turn(center,Y,[[.152,.061],[.12,.112],[.085,.17],[.038,.276],[.022,.319]],ivory,porcelain,40);
   ring(at(.027),Y,.321,.01,iron,metal,40);
  }else{
   turn(center,Y,[[.061,.091],[.061,.156],[.074,.167],[.088,.169],[.119,.145],[.127,.093]],coat,painted,28);
   ring(at(.077),Y,.162,.009,steel);
  }
  // Fluted opal jar inside the protective wire basket.
  const R=marine?.112:.089;
  turn(center,Y,[[-.117,.0002],[-.114,R*.32],[-.104,R*.65],[-.081,R*.91],[-.058,R],[.035,R],[.075,R*.89],[.086,R*.79]],0xb4ac92,bulb,26);
  {
   if(!far)ring(at(.055),Y,R*.98,.008,brass);
   const count=far?4:marine?8:6;
   for(let j=0;j<count;j++){
    const d=V(Math.cos(j*TAU/count),0,Math.sin(j*TAU/count));
    const nodes=[[.104,R+.021],[-.055,R+.021],[-.102,R+.008],[-.142,R*.53],[-.146,.018]];
    if(far){
     const q=offset(at(-.081),d,R+.021);
     rod(offset(q,Y,.18),q,.006,iron,metal,6);
     rod(q,at(-.146),.006,iron,metal,6);
    }else run(nodes.map(([y,r])=>offset(at(y),d,r).toArray()),.0054,iron,.033,metal,6);
   }
   for(const [y,r] of [[-.028,R+.024],[-.104,R+.008]])ring(at(y),Y,r,.0058,steel);
   sleeve(at(-.146),Y,.011,.028,iron);
  }
 }
 function fluorescent(x,z,axis){
  const p=V(x,2.573,z),side=axis===X?Z:X;
  const at=(s,t,y)=>offset(p,axis,s).addScaledVector(side,t).addScaledVector(Y,y);
  const l=i===9?1.56:1.28;
  for(const s of [-l*.36,l*.36]){
   sleeve(at(s,0,.409),Y,.037,.057,iron);
   rod(at(s,0,.18),at(s,0,.4),.011,steel);
  }
  rail(at(0,0,.157),axis,l,.173,.089,0x596562,painted);
  section(at(0,0,0),axis,l,[[-.2,.005],[-.164,.111],[-.128,.134],[.128,.134],[.164,.111],[.2,.005],[.19,.001],[.152,.104],[.12,.119],[-.12,.119],[-.152,.104],[-.19,.001]],0xa8aaa0,porcelain);
  for(const end of [-1,1])rail(at(end*l*.492,0,.066),axis,.027,.384,.132,0x556263,painted);
  for(const side of [-.088,.088]){
   const a=l*.5-.071;
   rod(at(-a,side,.05),at(a,side,.05),.026,0xd4e1cf,strip,14);
   for(const sign of [-1,1]){
    sleeve(at(sign*a,side,.05),axis,.038,.03,iron);
    rail(at(sign*(a+.026),side,.063),axis,.045,.086,.093,0x948e76,painted);
   }
  }
  for(const t of [-.194,.194])rail(at(0,t,0),axis,l,.022,.026,steel);
  if(!far){
   for(const t of [-.132,0,.132])rod(at(-l/2,t,-.009),at(l/2,t,-.009),.004,steel,metal,6);
   for(let k=-4;k<=4;k++){
    const s=k*l/9.3;
    rod(at(s,-.197,-.012),at(s,.197,-.012),.005,steel,metal,6);
   }
   run([at(l*.22,0,.2),at(l*.24,.06,.33),at(l*.36,0,.36),at(l*.36,0,.426)].map(v=>v.toArray()),.008,soot,.055,metal,6);
  }
 }
 function beam(p,axis,l){
  section(p,axis,l,[[-.08,-.088],[.08,-.088],[.08,-.072],[.017,-.064],[.011,-.051],[.011,.052],[.024,.068],[.081,.075],[.081,.09],[-.081,.09],[-.081,.075],[-.024,.068],[-.011,.052],[-.011,-.051],[-.017,-.064],[-.08,-.072]],0x434d4a,painted);
 }
 function vent(x,z){
  const p=V(x,2.965,z);
  rail(p,Z,.658,.589,.063,iron);
  rail(offset(p,Y,-.031),Z,.606,.54,.021,soot);
  for(const t of [-1,1]){
   rail(offset(p,X,t*.271).addScaledVector(Y,-.016),Z,.67,.053,.117,steel);
   rail(offset(p,Z,t*.322),X,.565,.031,.083,steel);
  }
  const fins=far?7:13;
  for(let k=0;k<fins;k++){
   const q=offset(p,Z,(k-(fins-1)/2)*.58/fins);
   section(q,X,.518,[[-.02,-.039],[.009,-.071],[.015,-.069],[-.014,-.037]],0x878477);
  }
 }
 function valve(p,r){
  // Bonnet, gland, stem, hand wheel and spoke hub. Shaft points downward.
  const at=y=>offset(p,Y,y);
  turn(p,Y,[[-r-.1,.032],[-r-.079,.049],[-r-.05,.062],[-r-.046,.091],[-r-.02,.091],[-r,.087],[-r+.048,.08],[0,.063]],0x595c4e,metal,18);
  sleeve(at(-r-.095),Y,.034,.052,brass,metal,8);
  rod(at(-r-.21),at(-r-.1),.015,zinc);
  const q=at(-r-.2);
  ring(q,Y,.133,.012,red,painted,28);
  for(let j=0;j<5;j++){
   const dir=V(Math.cos(j*TAU/5),0,Math.sin(j*TAU/5));
   rod(q,offset(q,dir,.133),.008,red,painted,6);
  }
  sleeve(q,Y,.033,.03,red);
  sleeve(offset(q,Y,-.021),Y,.018,.016,brass,metal,6);
 }
 function header(x,z,axis,l,r,c,supports,stop=false){
  const p=V(x,2.666,z),at=d=>offset(p,axis,d);
  rod(at(-l*.5),at(l*.5),r,c,painted,20);
  for(const sign of [-1,1]){
   sleeve(at(sign*(l*.5-.065)),axis,.108,r+.035,iron,metal,18);
   collar(at(sign*(l*.5-.133)),axis,r);
  }
  for(let j=0;j<supports;j++){
   const t=l*((j+.5)/supports-.5);
   hanger(at(t),axis,r);
   if(j===0||j===supports-1||j%3===1)flange(at(t+.32),axis,r);
   if(!far)collar(at(t+.487),axis,r,j%2?0xd39a49:0x988560);
  }
  if(stop)valve(at(-l*.242),r);
 }
 if(i<11){
  const [a,b,c,d]=zones[i],x=(a+c)*.5,z=(b+d)*.5,w=c-a,h=d-b;
  // A continuous return loop, formed corners rather than pipe ends in midair.
  if([1,4,6,10].includes(i)){
   const y=2.836,r=.022;
   run([[a+.24,y,z],[a+.24,y,b+.24],[c-.24,y,b+.24],[c-.24,y,d-.24],[a+.24,y,d-.24],[a+.24,y,z]],r,steel,.17,metal,12);
   for(const side of [-1,1]){
    for(let k=a+.54;k<c-.43;k+=1.72)hanger(V(k,y,z+side*(h*.5-.24)),X,r);
    for(let k=b+.56;k<d-.43;k+=1.72)hanger(V(x+side*(w*.5-.24),y,k),Z,r);
   }
   sleeve(V(a+.24,y,z),Z,.087,.033,iron);
  }
  if([0,2,3,7].includes(i)){
   const n=i===2?4:3;
   for(let j=0;j<n;j++){
    const u=j===1&&n===3?rooms[i][0]:a+(j+.5)*w/n;
    rail(V(u,2.95,z),Z,h-.16,.132,.105,oak,wood);
    rail(V(u,2.897,z),Z,h-.16,.165,.029,0x493122,wood);
    for(const t of [b+.234,d-.234]){
     rail(V(u,2.925,t),Z,.059,.171,.143,iron);
     if(!far)for(const s of [-1,1])sleeve(V(u+s*.052,2.848,t),Y,.018,.014,brass,metal,6);
    }
   }
   if(i===0||i===7)vent(a+.82,b+1.062);
  }
  if(i===1||i===4||i===6){
   const spans=i===1?3:5;
   for(let j=0;j<spans;j++)beam(V(x,2.91,b+h*(j+.5)/spans),X,w-.16);
  }
  if(i===1){
   header(a+.8,z,Z,h-.18,.064,green,3,true);
   vent(c-1.17,d-2.23);
  }
  if(i===5||i===7){
   // Folded galvanized extraction duct. The grille has individual slats.
   const u=i===5?c-.88:a+1.42;
   rail(V(u,2.86,z),Z,h-.18,.405,.261,0x828983);
   for(let k=b+.62;k<d-.28;k+=1.37){
    rail(V(u,2.853,k),X,.461,.043,.294,0x505751);
    if(!far)for(const side of [-1,1])sleeve(V(u+side*.17,2.704,k),Y,.02,.018,zinc,metal,6);
   }
   vent(c-2.05,b+1.115);
  }
  if(i===4){
   for(const u of [-12.91,-10.06]){
    header(u,z,Z,h-.18,.112,u<-11?oxide:green,5,u>-11);
    for(const t of u<-11?[-9.31,-3.03]:[-4.4]){
     sleeve(V(u,2.636,t),Y,.166,.154,iron,metal,22);
     collar(V(u,2.566,t),Y,.145);
    }
   }
   // Swept bypass with a gland and hand wheel.
   run([[-12.91,2.666,-7.3],[-12.91,2.422,-7.3],[-10.06,2.422,-7.3],[-10.06,2.666,-7.3]],.066,oxide,.154);
   for(const u of [-12.43,-10.55])flange(V(u,2.422,-7.3),X,.066);
  }
  if(i===6){
   for(const u of [1.18,7.05]){
    header(u,z,Z,h-.18,.089,oxide,4,true);
    sleeve(V(u,2.626,-13.36),Y,.19,.147,steel,metal,20);
    collar(V(u,2.56,-13.36),Y,.145);
   }
   for(const t of [b+1.04,d-1.08])vent(x,t);
  }
  if(i===8){
   for(const s of [-1,1]){
    header(s*.94,z,Z,h-.16,.074,s<0?green:oxide,4,s>0);
    run([[s*1.16,2.8,b+.12],[s*1.16,2.8,d-.56],[s*1.16,3,d-.56]],.034,steel,.14);
    for(let k=b+.65;k<d-.63;k+=1.91)hanger(V(s*1.16,2.8,k),Z,.034);
   }
   for(const t of [-4.54,-1.7,1.3,3.8])rail(V(0,2.938,t),X,w-.2,.096,.11,oak,wood);
  }
  if(i===9||i===10){
   const axis=i===9?X:Z,len=i===9?w:h;
   for(const [k,r] of [.088,.054,.037].entries()){
    const s=.393+.208*k;
    header(i===9?x:a+s,i===9?b+s:z,axis,len-.16,r,[oxide,green,steel][k],i===9?6:3,k===0);
   }
   const n=i===9?8:4;
   for(let j=0;j<n;j++){
    const t=len*(j+.5)/n;
    beam(V(i===9?a+t:x,2.91,i===9?z:b+t),i===9?Z:X,(i===9?h:w)-.18);
   }
  }
 }
 for(const [x,z] of lights[i]){
  if([1,5,9].includes(i))fluorescent(x,z,i===1?Z:X);
  else pendant(x,z,[4,6,8,10,11].includes(i));
 }
 const geo=new T.BufferGeometry();
 geo.setIndex(indices);
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geo.setAttribute('tint',new T.Uint8BufferAttribute(tints,3,true));
 geo.setAttribute('surface',new T.Uint8BufferAttribute(modes,1));
 return geo;
}

import {rooms,inside,room,homes,spawns,doors,switches,wall,furniture,lockers,windows,leaf,props,panel,tall,grace,pursuit,worktable,berth} from './station.mjs';
export * from './station.mjs';
export const clues=['ЭМП-5','След УФ','Мороз','Огонёк','Голос','Письмо','Силуэт'];
export const kinds=[
 {name:'Банши',e:[3,4,6]},
 {name:'Мираж',e:[1,3,6]},
 {name:'Полтергейст',e:[0,1,5]},
 {name:'Ревенант',e:[0,2,4]},
 {name:'Демон',e:[0,2,5]}
];
export const possible=(k,marks)=>marks.every((v,i)=>!v||k.e.includes(i)===(v===1));
export const gear=['Измеритель ЭМП','УФ-фонарь','Термометр','Видеокамера','Радиоприёмник','Блокнот','Проектор','Распятие','Благовоние','Соль','Тоник'];
export const slotsCount=4;
export const protection=3;
export const sprintSpeed=3.35;
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const norm=(x,y)=>Math.atan2(Math.sin(x-y),Math.cos(x-y));
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
// The navigation grid keeps the ghost outside a cabinet. People and sight rays
// collide with the three panels and the two moving leaves, never a solid volume.
const blocks=[...wall,...furniture];
const shell=[...wall,...furniture.filter(v=>v[4]!=='locker')];
for(const {x,z,w,d} of lockers){
 shell.push([x,z-d/2,w,.045,'locker']);
 for(const side of [-1,1])shell.push([x+side*w*.49,z,.042,d,'locker']);
}
const overTable=(b,x,z,r=0)=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r;
export const eye=p=>p.crouch?.98:1.63;
export const hand=(s,p)=>s.items[p.slots[p.slot]];
export const powered=(s,p)=>!!hand(s,p)?.on;
export const cabinetAt=p=>lockers.findIndex(l=>Math.abs(p.x-l.x)<l.w*.47&&Math.abs(p.z-l.z)<l.d*.5);
export function lockerOf(s,p){
 const i=cabinetAt(p);
 return i>=0&&s.cabinets[i].at<.08?i:-1;
}
export const deployables=[3,5,6,7,9];
export function along(line,v=.5){return{x:line.x+v*line.dx,z:line.z+v*line.dz}}
export function lockerPanel(i,at,side){
 const l=lockers[i],a=at*1.47;
 return {x:l.x+side*l.w/2,z:l.z+l.d/2,dx:-side*l.w*.5*Math.cos(a),dz:l.w*.5*Math.sin(a)};
}
function hitsPanel(s,test,ignore=-1){
 return s.cabinets.some((c,i)=>i!==ignore&&(test(lockerPanel(i,c.at,-1))||test(lockerPanel(i,c.at,1))));
}
function lineDist(p,l){return dist(p,along(l,clamp(((p.x-l.x)*l.dx+(p.z-l.z)*l.dz)/(l.dx*l.dx+l.dz*l.dz),0,1)))}
function through(a,b,l){
 const x=b.x-a.x,z=b.z-a.z,det=x*l.dz-z*l.dx;
 if(Math.abs(det)<.00001)return false;
 const u=((l.x-a.x)*l.dz-(l.z-a.z)*l.dx)/det,v=((l.x-a.x)*z-(l.z-a.z)*x)/det;
 // Shared hinge endpoints can differ by one rounding step in world coordinates.
 return u>.002&&u<.998&&v>=-1e-8&&v<=1+1e-8;
}
export function clear(x,z,hunt=false,r=.21,s=null){
 if(z<5?!inside({x,z}):Math.abs(x)>6.9||z>11.5)return false;
 if(hunt&&z>4.81)return false;
 if(z>=5&&z<5.32&&Math.abs(x)>5.76)return false;
 if(s&&(s.doors.some((d,i)=>lineDist({x,z},leaf(i,d.at))<r+.034)||hitsPanel(s,l=>lineDist({x,z},l)<r+.023)))return false;
 if(z>5&&(s?.table&&overTable(s.table,x,z,r)||Math.abs(z-6.46)<.063+r&&Math.abs(Math.abs(x)-1.46)<.063+r))return false;
 return !(s?shell:blocks).some(([a,b,w,d])=>Math.abs(x-a)<w*.5+r&&Math.abs(z-b)<d*.5+r);
}
export function move(p,x,z,locked=false,s=null){
 // A gate closing at the threshold must leave a route back into the corridor.
 if(locked&&p.z>4.81&&inside(p))p.z=4.81;
 const steps=Math.ceil(Math.hypot(x,z)/.083);
 for(let i=0;i<steps;i++){
  const a=p.x+x/steps,b=p.z+z/steps;
  if(clear(a,p.z,locked,.21,s))p.x=a;
  if(clear(p.x,b,locked,.21,s))p.z=b;
 }
}
export function sees(a,b,crouch=false,s=null,ignore=-1,ignoreLocker=-1){
 if(s){
  if(s.hunt&&inside(a)!==inside(b))return false;
  if(s.doors.some((d,i)=>i!==ignore&&through(a,b,leaf(i,d.at))))return false;
  if(hitsPanel(s,l=>through(a,b,l),ignoreLocker))return false;
 }
 for(const [x,z,w,d,k] of shell){
  if(k&&!crouch&&!tall.has(k))continue;
  const dx=b.x-a.x||1e-8,dz=b.z-a.z||1e-8;
  const u=(x-w/2-a.x)/dx,v=(x+w/2-a.x)/dx,l=(z-d/2-a.z)/dz,h=(z+d/2-a.z)/dz;
  if(Math.max(.002,Math.min(u,v),Math.min(l,h))<Math.min(.998,Math.max(u,v),Math.max(l,h)))return false;
 }
 return true;
}
export function acoustic(s,a,b){
 if(!a||!b)return 0;
 const direct=sees(a,b,false,s);
 let gain=direct?1:.52;
 const i=room(a),j=room(b);
 if(!direct&&i!==j){
  const u=doors[i]||a,v=doors[j]||b;
  gain/=1+.28*Math.max(0,dist(a,u)+dist(u,v)+dist(v,b)-dist(a,b));
 }
 if(i!==j)for(const k of [i,j])if(doors[k])gain*=.31+.69*s.doors[k].at;
 if(s.hunt&&inside(a)!==inside(b))gain*=.18;
 if(a.id&&lockerOf(s,a)>=0||b.id&&lockerOf(s,b)>=0)gain*=.34;
 return gain;
}
// Static walkable grid. Closed doors are traversable by the ghost, swung leaves block the route.
const stride=129,rows=94,grid=new Uint8Array(stride*rows);
const point=n=>({x:(n%stride)/4-16,z:Math.floor(n/stride)/4-18.25});
const index=p=>Math.round((p.z+18.25)*4)*stride+Math.round((p.x+16)*4);
for(let n=0;n<grid.length;n++){const q=point(n);grid[n]=+clear(q.x,q.z,true,.19)}
const neighbors=[-1,1,-stride,stride,-stride-1,-stride+1,stride-1,stride+1];
const prev=new Int32Array(grid.length),queue=new Int32Array(grid.length);
function waypoint(a,b,s){
 if(dist(a,b)<.012)return b;
 const walk=grid.slice(),lines=[];
 s.doors.forEach((d,i)=>{if(d.at>.92)lines.push(leaf(i,d.at))});
 s.cabinets.forEach((c,i)=>{if(c.at>.1)for(const side of [-1,1])lines.push(lockerPanel(i,c.at,side))});
 for(const line of lines){
  for(let k=0;k<=12;k++){
   const n=index(along(line,k/12));
   for(const j of [n,...neighbors.map(o=>n+o)])if(lineDist(point(j),line)<.215)walk[j]=0;
  }
 }
 const pass=q=>{
  const ix=1/(q.x-a.x||1e-8),iz=1/(q.z-a.z||1e-8);
  for(const [x,z,w,d] of blocks){
   const l=(x-w/2-.181-a.x)*ix,r=(x+w/2+.181-a.x)*ix;
   const t=(z-d/2-.181-a.z)*iz,u=(z+d/2+.181-a.z)*iz;
   if(Math.max(0,Math.min(l,r),Math.min(t,u))<Math.min(1,Math.max(l,r),Math.max(t,u)))return false;
  }
  const ray={x:a.x,z:a.z,dx:q.x-a.x,dz:q.z-a.z};
  for(const l of lines){
   if(through(a,q,l))return false;
   if(lineDist(a,l)>.18&&(lineDist(q,l)<.18||lineDist(l,ray)<.18||lineDist(along(l,1),ray)<.18))return false;
  }
  return true;
 };
 if(pass(b))return b;
 prev.fill(-1);
 const nearest=index(a),end=index(b);
 let start=[nearest,...neighbors.map(o=>nearest+o)].filter(n=>walk[n]&&pass(point(n))).sort((i,j)=>dist(point(i),a)-dist(point(j),a))[0];
 if(start==null)return a;
 let len=1,best=start,bestD=Infinity;queue[0]=start;prev[start]=start;
 for(let pos=0;pos<len;pos++){
  const n=queue[pos],d=dist(point(n),b);
  if(d<bestD){bestD=d;best=n}
  if(n===end)break;
  for(const off of neighbors){
   const j=n+off;if(!walk[j]||prev[j]>=0)continue;
   if(Math.abs(off)>stride-2&&Math.abs(off)!==stride){
    const row=Math.sign(off)*stride;
    if(!walk[n+row]||!walk[j-row])continue;
   }
   prev[j]=n;queue[len++]=j;
  }
 }
 while(best!==start){
  const q=point(best);if(pass(q))return q;
  best=prev[best];
 }
 return point(start);
}
const choose=a=>a[Math.floor(Math.random()*a.length)];

export function createGame(list,type=choose([0,1,2,3,4]),home=choose(homes)){
 const players={},items=[],table=worktable(list.length);
 list.forEach(({id,name},i)=>{
  gear.forEach((_,gear)=>{
   const item={id:items.length,gear,state:'table',setup:false,on:false,charges:2,...berth(table,gear,i)};
   if(gear===2)item.temp=9;
   items.push(item);
  });
  const x=table.x+(i-(list.length-1)*.5)*.81;
  players[id]={id,name,x,z:Math.min(11.34,table.z+table.d/2+2.18),yaw:Math.atan((x-table.x)/3),pitch:-.268,san:100,dead:false,tool:-1,lamp:true,crouch:false,voice:false,slots:Array(slotsCount).fill(-1),slot:0,pick:-1,walk:false,ack:0};
 });
 const clutter=[];
 for(const [,x,z,w,d] of props.filter(v=>v[0]==='desk')){
  for(let k=0;k<3;k++){
   const off=[-.38,-.24,.15][k];
   const u=w>d?x+w*off:x-.2,v=w>d?z+(z>0?-.23:.23):z+d*off;
   clutter.push({x:u,z:v,y:.86,kind:k,base:{x:u,z:v}});
  }
 }
 const s={t:0,players,lights:Array(rooms.length).fill(false),power:false,marks:[],items,table,events:[],hunt:null,manifest:null,ghost:null,look:choose([0,1,2]),done:null,temps:rooms.map(()=>10+Math.random()*4),entered:false,doors:doors.map((_,i)=>({at:i===0?1:0,to:i===0?1:0})),cabinets:lockers.map(()=>({at:0,open:false})),clutter};
 return {s,type,home,e:kinds[type].e,ambient:s.temps.slice(),g:{...spawns[home],yaw:0},target:spawns[home],linger:12,action:4,pulse:16,swap:115,attempt:5,blocked:0,blind:0,seen:0,seq:0,focus:choose(Object.keys(players)),last:null,pathAt:0,noise:[],huntCount:0};
}
// Failures are driven by world time, so camera feeds and held devices agree across peers.
export function interference(s,p){
 if(!p||p.dead||!inside(p))return false;
 const source=s.ghost||s.hunt?.origin||s.manifest;
 if(!source)return false;
 const age=s.hunt?s.t-s.hunt.start:2.65-(s.manifest.end-s.t);
 if(!s.hunt&&dist(source,p)>7.5)return false;
 if(s.hunt&&age>=grace&&dist(source,p)>10)return false;
 if(age<.29)return true;
 const t=Math.floor(age*8);
 return [1,0,1,1,0,0,1,0,0,0,1,1,0,1,0,0,0][t%17]===1;
}
const has=(game,index)=>game.e.includes(index);
function emit(game,k,pos,extra={}){
 let s=game.s;s.events.push({k,x:pos.x,z:pos.z,id:++game.seq,t:s.t,...extra});
}
function noise(game,p,power,reason){
 const {s}=game;game.noise.push({x:p.x,z:p.z,power,reason,t:s.t,who:p.id});
}
export function ready(s){return s.entered&&!s.hunt&&Object.values(s.players).every(q=>q.dead||!inside(q))}
export function finish(game){
 const {s,type}=game;
 if(!ready(s)&&Object.values(s.players).some(q=>!q.dead))return false;
 s.done={type,home:game.home,e:game.e,hunts:game.huntCount,time:Math.floor(s.t-(game.begin||0))};
 s.ghost=s.manifest=s.hunt=null;return true;
}
export function aim(s,p){
 if(!p||p.dead)return null;
 const within=cabinetAt(p);
 const dx=-Math.sin(p.yaw),dz=-Math.cos(p.yaw);
 const targets=[];
 function add(what,i,q,y,r,hh,reach=2.42){
  const px=q.x-p.x,pz=q.z-p.z,forward=px*dx+pz*dz;
  if(forward<-.06||Math.hypot(px,pz,y-eye(p))>reach)return;
  const miss=Math.abs(px*dz-pz*dx);
  const dy=what==='item'?Math.abs((eye(p)-y)*Math.cos(p.pitch)+Math.sin(p.pitch)*forward)
   :Math.abs(eye(p)+Math.tan(p.pitch)*forward-y);
  if(miss>r||dy>hh||!sees(p,q,false,s,what==='door'?i:-1,what==='locker'?i:-1))return;
  targets.push({what,i,score:miss/r*.4+dy/hh*.3+forward*.17-(what==='item'?.28:what==='switch'?.16:0)});
 }
 s.doors.forEach((d,i)=>{const line=leaf(i,d.at);for(let n=0;n<10;n++)add('door',i,along(line,.05+n*.1),1.1,.145,1.14)});
 switches.forEach((q,i)=>add('switch',i,q,1.39,.24,.31));
 add('power',0,panel,1.54,.34,.51);
 lockers.forEach((l,i)=>{
  const at=s.cabinets[i].at;
  // From inside, the frame is within reach even without turning around.
  if(within===i){targets.push({what:'locker',i,score:-1});return}
  add('locker',i,{x:l.x,z:l.z+l.d/2+.03},1.13,l.w/2,1.12,1.95);
  if(at>0)for(const side of [-1,1]){
   const leaf=lockerPanel(i,at,side);
   for(const v of [.12,.39,.66,.93])add('locker',i,along(leaf,v),1.13,.16,1.12,1.95);
  }
 });
 s.items.forEach(o=>{
  if(o.state==='table')add('item',o.id,o,o.y+.09,.267,.225,3.15);
  if(o.state==='floor'&&!o.flight)add('item',o.id,o,o.gear===3&&o.setup?.51:.09,o.gear===5&&o.setup?.46:.34,o.gear===3&&o.setup?.72:.36,3.05);
 });
 s.clutter.forEach((o,i)=>add('cup',i,o,o.y+.11,.17,.19));
 windows.forEach((o,i)=>add('glass',i,o,1.55,.64,.76,1.75));
 return targets.sort((a,b)=>a.score-b.score)[0]||null;
}
function toggle(game,i,to){
 const d=game.s.doors[i];if(d.to===to)return;
 d.to=to;emit(game,'hinge',doors[i]);
}
function swing(game,dt){
 const {s}=game;
 const bodies=Object.values(s.players).filter(p=>!p.dead);
 s.cabinets.forEach((c,i)=>{
  const at=c.at||0;
  if(at===+c.open)return;
  const next=at+clamp(+c.open-at,-2.8*dt,2.8*dt);
  if(!bodies.some(p=>[-1,1].some(side=>lineDist(p,lockerPanel(i,next,side))<.233)))c.at=next;
 });
 s.doors.forEach((d,i)=>{
  if(d.to===d.at)return;
  const next=d.at+clamp(d.to-d.at,-1.7*dt,1.7*dt);
  const path=leaf(i,next);
  if(bodies.some(p=>lineDist(p,path)<.244))return;
  d.at=Math.abs(next-d.to)<.001?d.to:next;
  if(d.at===0)emit(game,'click',along(path,.9));
 });
}
function throwCup(game,i,byGhost){
 const {s}=game,o=s.clutter[i];
 if(!o||o.flight)return;
 const dest=spawns[room(o)]||spawns[0],d=Math.max(.1,dist(o,dest));
 const k=Math.min(1,(o.y>.5?1.43:.8)/d);
 let x=o.x+(dest.x-o.x)*k,z=o.z+(dest.z-o.z)*k;
 if(o.y===0){x+=Math.random()-.5;z+=Math.random()-.5}
 if(!clear(x,z,false,.07,s)||!sees(o,{x,z},false,s)){x=dest.x;z=dest.z}
 o.flight={x,z,from:{x:o.x,y:o.y,z:o.z},at:s.t,byGhost};
}
function animateCups(game){
 const {s}=game;
 for(const o of s.clutter){
  let f=o.flight;if(!f)continue;
  const t=clamp((s.t-f.at)/.54,0,1);
  o.x=f.from.x+(f.x-f.from.x)*t;o.z=f.from.z+(f.z-f.from.z)*t;o.y=f.from.y*(1-t)+1.55*t*(1-t);
  if(t===1){o.flight=null;o.tilt=true;emit(game,'clink',o);if(f.byGhost)trace(game,o,'cup',s.clutter.indexOf(o));else noise(game,o,7,'грохот предмета')}
 }
}
function setSlot(s,p,n){
 p.slot=n;p.tool=hand(s,p)?.gear??-1;
}
function remove(s,p,o,where){
 o.state=where;p.slots[p.slot]=-1;setSlot(s,p,p.slot);
}
function pickUp(game,p,item){
 const s=game.s;
 if(!['floor','table'].includes(item.state)||item.flight)return;
 let n=p.slots[p.slot]<0?p.slot:p.slots.indexOf(-1);
 if(n<0){
  // A swap uses exactly the spot that was just vacated.
  n=p.slot;const old=hand(s,p);if(!old)return;
  const {x,y,z,yaw,state}=item;
  Object.assign(old,{state,setup:false,x,y,z,yaw,at:s.t});
  if(old.gear===6)old.on=false;
 }
 p.slots[n]=item.id;item.state='hand';item.setup=false;setSlot(s,p,n);
 if(item.gear===6)item.on=false;
 emit(game,'click',item);
}
export function placement(s,p,item,drop=false){
 const radius=!drop&&item.gear===5?.4:(item.gear===3||item.gear===7?.29:.21);
 const dx=-Math.sin(p.yaw),dz=-Math.cos(p.yaw);
 const d=drop?clamp(1.7+p.pitch, .42,2.1):clamp(eye(p)/Math.max(.15,-Math.tan(p.pitch)),.38,1.52);
 // Empty spaces on the bench can be reused. No equipment exists off-map.
 const b=s.table;
 if(p.z>5&&p.pitch<-.02){
  const reach=(eye(p)-b.y)/-Math.tan(p.pitch),x=p.x+dx*reach,z=p.z+dz*reach;
  if(reach<=3.1&&overTable(b,x,z,.05)){
   const col=clamp(Math.round((x-b.x)/.53)+5,0,10),row=clamp(Math.round((b.z-z-.035)/.77+(b.rows-1)*.5),0,b.rows-1);
   const spot=berth(b,col,row);
   if(!s.items.some(o=>o.state==='table'&&dist(spot,o)<.25))return {...spot,state:'table',setup:false};
  }
 }
 for(const angle of [0,-.32,.32,-.63,.63]){
  for(let r=d;r>=.27;r-=.1){
   const q={x:p.x-Math.sin(p.yaw+angle)*r,z:p.z-Math.cos(p.yaw+angle)*r};
   if(!clear(q.x,q.z,false,radius,s)||!sees(p,q,true,s)||s.hunt&&inside(q)!==inside(p))continue;
   if(p.z>5&&[.25,.5,.75].some(f=>overTable(b,p.x+(q.x-p.x)*f,p.z+(q.z-p.z)*f)))continue;
   if(s.items.some(o=>o.state==='floor'&&dist(q,o)<radius+(o.gear===5&&o.setup?.39:.22)))continue;
   return {...q,state:'floor',y:0,yaw:p.yaw,setup:!drop&&deployables.includes(item.gear)};
  }
 }
 return null;
}
function lay(game,p,item,drop=false){
 const s=game.s,q=placement(s,p,item,drop);
 if(!q)return;
 Object.assign(item,q,{pitch:clamp(p.pitch,-.32,.32),at:s.t});
 if(q.setup&&[3,6].includes(item.gear))item.on=true;
 if(drop&&q.state==='floor')item.flight={x:p.x,z:p.z,y:eye(p)-.38,at:s.t};
 remove(s,p,item,q.state);
 if(!item.flight)emit(game,'click',q);
}
export function disconnect(game,id){
 const {s}=game,p=s.players[id];
 if(!p)return;
 for(const n of p.slots){
  const item=s.items[n];if(!item)continue;
  const q=placement(s,p,item,true)||{x:p.x,y:0,z:p.z,yaw:p.yaw,state:'floor',setup:false};
  Object.assign(item,q,{on:false,at:s.t});
 }
 delete s.players[id];
}
export function act(game,id,m){
 const {s,g,type}=game,p=s.players[id];if(!p||s.done)return;
 const t=s.t,here=room(p);
 if(m.a==='pick'&&Number.isInteger(m.v)&&(m.v===-1||kinds[m.v]))p.pick=m.v;
 if(p.dead)return;
 if(m.a==='slot'&&Number.isInteger(m.v)&&m.v>=0&&m.v<slotsCount){setSlot(s,p,m.v);return}
 const item=hand(s,p);
 if(m.a==='toggle'&&item&&[0,1,2,3,4].includes(item.gear)){
  item.on=!item.on;emit(game,'click',p);return;
 }
 if(m.a==='interact'){
  const target=aim(s,p);if(!target)return;
  const {what,i}=target;
  if(what==='item'){pickUp(game,p,s.items[i]);return}
  if(what==='door'){toggle(game,i,s.doors[i].to>.5?0:1);noise(game,doors[i],4,'скрип двери')}
  if(what==='switch'){s.lights[i]=!s.lights[i];emit(game,'click',switches[i]);noise(game,p,2,'щелчок выключателя')}
  if(what==='power'){s.power=!s.power;emit(game,'power',panel);noise(game,p,5,'электрощит')}
  if(what==='cup')throwCup(game,i,false);
  if(what==='glass'){emit(game,'glass',windows[i]);noise(game,windows[i],8,'стук по стеклу')}
  if(what==='locker'){
   const c=s.cabinets[i];c.open=!c.open;
   emit(game,'hinge',p);
  }
  return;
 }
 if(!item)return;
 if(m.a==='drop'||m.a==='place'){lay(game,p,item,m.a==='drop');return}
 if(m.a!=='use'||p.cool>t||deployables.includes(p.tool))return;
 p.cool=t+.35;
 if(p.tool<3){item.on=!item.on;emit(game,'click',p)}
 if(p.tool===4&&!(p.radio>t)){
  item.on=true;item.scanUntil=p.radio=t+2.8;emit(game,'static',p);noise(game,p,7,'запрос приёмника');
  if(has(game,4)&&!interference(s,p)&&room(g)===here&&!s.hunt&&!(s.power&&s.lights[here])&&dist(g,p)<3.15&&sees(g,p,false,s)){
    emit(game,'answer',p);item.replyUntil=p.answer=t+2.3;
  }
 }
 if(p.tool===10&&p.san<100){p.san=Math.min(100,p.san+30);remove(s,p,item,'spent');emit(game,'click',p)}
 if(p.tool===8&&!(p.smoke>t)){p.smoke=t+5;remove(s,p,item,'spent');emit(game,'smoke',p)}
}

export function input(game,id,m,local=false){
 const {s}=game,p=s.players[id];if(!p||p.dead||s.done)return;
 if(![m.x,m.z,m.yaw,m.pitch].every(Number.isFinite))return;
 if(local){
  // This player's individual steps were already collision tested by the render loop.
  p.x=m.x;p.z=m.z;
 }else{
  if(!Number.isSafeInteger(m.seq)||m.seq<=p.ack)return;
  // Switching between the relay and P2P can skip samples. Only allow extra
  // distance for actual elapsed simulation time, never for a sequence jump alone.
  const times=game.motionAt??=new Map();
  const gap=m.seq>p.ack+1?clamp(s.t-(times.get(id)??0),0,1.5):0;
  times.set(id,s.t);
  p.ack=m.seq;
  if(dist(m,p)<Math.max(1.9,sprintSpeed*gap+.15)&&(!s.hunt||inside(m)===inside(p)))move(p,m.x-p.x,m.z-p.z,!!s.hunt&&inside(p),s);
 }
 p.yaw=m.yaw;p.pitch=clamp(m.pitch,-1.5,1.5);p.crouch=!!m.crouch;p.lamp=!!m.lamp;
 p.voice=!!m.voice;p.radioTalk=!!m.radioTalk;p.walk=!!m.walk;p.run=p.walk&&!!m.run;
}
export function eventPos(s,m){
 if(m.surface==='door')return along(leaf(m.index,s.doors[m.index].at),.76);
 return m;
}
function field(s,p){
 let emf=1;
 for(const mark of s.marks){
  const pos=eventPos(s,mark);
  if(s.t-mark.t<20&&dist(p,pos)<1.78&&sees(p,pos,false,s,mark.surface==='door'?mark.index:-1))emf=Math.max(emf,mark.emf);
 }
 return emf;
}
export function reading(s,p){
 const on=powered(s,p)&&!interference(s,p);
 return {emf:on&&p.tool===0?field(s,p):0,temp:on&&p.tool===2?hand(s,p).temp:null};
}
// The sensing element belongs to the individual thermometer, even on the ground.
function sample(s,o,p,dt){
 if(!o.on)return;
 if(o.gear===0)o.level=field(s,p);
 if(o.gear!==2)return;
 const i=room(p),air=s.temps[i]??9,spot=s.trail?.[i];
 const gradient=spot?Math.min(2.1,Math.max(0,12-air)*.2)*clamp((dist(spot,p)-.8)/4,0,1):0;
 const target=air+gradient+.21*Math.sin(s.t*1.17+p.x*.87);
 o.temp+=(target-o.temp)*(1-Math.exp(-dt*.68));
}
function trace(game,pos,surface,index){
 const {s}=game;
 s.marks.push({x:pos.x,z:pos.z,t:s.t,surface,index,emf:has(game,0)&&Math.random()<.43?5:surface==='cup'?3:2,uv:has(game,1)&&['door','glass'].includes(surface)});
}
function chooseWork(game,alive){
 const {s,g,type,home}=game;
 const i=room(g);if(!doors[i])return;
 const people=alive.filter(p=>room(p)===i);
 if(type===1&&people.length&&Math.random()<.52)return;
 const candidates=[];
 function offer(k,n,pos,w){
  if(dist(pos,g)>(k==='write'?2.35:3.3)||!sees(g,pos,false,s,k==='door'?i:-1))return;
  const recent=game.work===k?.22:1;
  candidates.push({k,n,pos,weight:w*recent/(.5+dist(g,pos))});
 }
 offer('door',i,along(leaf(i,s.doors[i].at),.76),4);
 offer('glass',i,windows[i],4);
 if(s.lights[i]&&s.power)offer('switch',i,switches[i],type===4?12:3);
 s.clutter.forEach((o,j)=>{if(room(o)===i&&!o.flight)offer('cup',j,o,type===2?3:.8)});
 for(const o of s.items)if(o.state==='floor'&&o.setup&&o.gear===5&&!o.written&&room(o)===i&&has(game,5))offer('write',o.id,o,Math.min(15,Math.max(0,(s.t-o.at-5)/2.8)));
 if(!candidates.some(c=>c.weight>0))return;
 let v=Math.random()*candidates.reduce((t,c)=>t+c.weight,0);
 const {k,n,pos}=candidates.find(c=>(v-=c.weight)<=0)||candidates.at(-1);
 game.work=k;
 if(k==='cup'){
  throwCup(game,n,true);
  if(type===2&&Math.random()<.63)for(const obj of candidates)if(obj.k==='cup'&&obj.n!==n)throwCup(game,obj.n,true);
 }else{
  if(k==='door')toggle(game,i,s.doors[i].at>.5?0:1);
  if(k==='glass')emit(game,'glass',pos);
  if(k==='write'){pos.written=true;pos.writtenAt=s.t;emit(game,'pencil',pos)}
  if(k==='switch'){s.lights[i]=false;emit(game,'click',pos)}
  trace(game,pos,k,n);
 }
 if(type===0&&Math.random()<.25)emit(game,'sing',g);
}
export function protectedAt(s,centre,point){
 return dist(centre,point)<=protection&&sees(centre,point,false,s);
}
function preventHunt(game,alive){
 const {s,g}=game;
 // A passive crucifix works wherever it lands. Prioritize a placed one
 // over a teammate's held one and consume exactly one charge per attempt.
 function burn(o,source){
  if(o?.gear!==7||o.charges<=0||!inside(source)||!protectedAt(s,source,g))return false;
  o.charges--;game.blocked=s.t+25;emit(game,'burn',source);
  return true;
 }
 return s.items.some(o=>o.state==='floor'&&!o.flight&&burn(o,o))||
  alive.some(p=>burn(hand(s,p),p));
}
function attempt(game,alive){
 const {s,g,type}=game,t=s.t;
 if(t<game.blocked||!alive.some(inside))return;
 let avg=alive.reduce((a,p)=>a+p.san,0)/alive.length;
 const near=alive.some(p=>lockerOf(s,p)<0&&room(p)===room(g)&&sees(g,p,p.crouch,s));
 const threshold=[50,40,50,50,70][type];
 if(avg>threshold||type===1&&near||Math.random()>.48)return;
 if(preventHunt(game,alive))return;
 game.huntCount++;game.cause='';game.chased='';
 for(const p of alive)if(inside(p)&&p.z>4.81)p.z=4.81;
 s.hunt={start:t,end:t+grace+pursuit,origin:{x:g.x,z:g.z}};game.last=null;game.seen=0;s.manifest=null;game.pathAt=0;emit(game,'slam',{x:0,z:5});
 emit(game,'inhale',g);
 game.noise.length=0;game.target=null;game.linger=0;game.visited=[];
 game.heard=t+grace;game.step=t+grace;
}
function endHunt(game,hit=null){
 const {s,home}=game;
 if(hit)hit.cause=game.cause||'Близкий контакт';
 s.hunt=null;s.lights.fill(false);game.blocked=Math.max(game.blocked,s.t+25);game.g={...spawns[home],yaw:0};game.target=spawns[home];game.linger=s.t+6;game.pathAt=0;emit(game,'unlatch',{x:0,z:5});
}
function travel(game,target,speed,dt){
 const {s,g}=game;
 if(dist(g,target)<.01)return;
 if(game.pathAt<=s.t||!game.next||dist(g,game.next)<.01&&!game.stalled){
  game.next={...waypoint(g,target,s)};game.stalled=dist(game.next,g)<.01;game.pathAt=s.t+.32;
 }
 const n=game.next,l=dist(g,n),k=Math.min(1,speed*dt/Math.max(.001,l));
 if(l>.01)g.yaw=Math.atan2(n.x-g.x,n.z-g.z);
 const ahead={x:g.x+(n.x-g.x)*k,z:g.z+(n.z-g.z)*k};
 if(!clear(ahead.x,ahead.z,true,.17)){game.pathAt=0;return}
 for(let i=0;i<doors.length;i++){
  const d=s.doors[i],line=leaf(i,d.at);
  if(lineDist(ahead,line)>.17&&!through(g,ahead,line))continue;
  if(d.at<.94){if(d.to!==1)toggle(game,i,1);return}
  game.pathAt=0;
  if(lineDist(g,line)<.181&&lineDist(ahead,line)>lineDist(g,line))continue;
  return;
 }
 g.x=ahead.x;g.z=ahead.z;
}
function chase(game,alive,dt){
 const {s,g,type}=game,t=s.t;
 if(t>=s.hunt.end||!alive.some(inside)){endHunt(game);return}
 if(t<s.hunt.start+grace){game.noise.length=0;return}
 if(!s.hunt.released){s.hunt.released=true;emit(game,'release',g)}
 const victims=alive.filter(inside).sort((a,b)=>dist(g,a)-dist(g,b));
 const blind=t<game.blind;
 const canSee=p=>lockerOf(s,p)<0&&sees(g,p,p.crouch,s)&&(dist(g,p)<1.22||Math.abs(norm(Math.atan2(p.x-g.x,p.z-g.z),g.yaw))<1.38);
 let prey=blind?null:victims.find(canSee);
 const focus=s.players[game.focus];
 if(prey&&type===0&&victims.includes(focus)&&canSee(focus))prey=focus;
 game.seen=prey?Math.min(12,game.seen+dt):Math.max(0,game.seen-dt*1.5);
 if(prey){
  if(game.chased!==prey.id)game.cause='Погиб в поле зрения призрака';
  game.chased=prey.id;
  game.last={x:prey.x,z:prey.z,who:prey.id,until:t+6};
 }else if(!blind){
  const clue=game.noise.findLast(n=>n.t>=(game.heard??0)&&t-n.t<.31&&
   (n.reason!=='работающий прибор'||room(g)===room(n)||sees(g,n,false,s))&&dist(g,n)<n.power*acoustic(s,g,n));
  if(clue){
   game.heard=t+.01;game.last={...clue,until:t+5};game.cause='Призрак услышал '+clue.reason+'.';game.chased='';
  }
 }
 if(!blind)for(const [i,c] of s.cabinets.entries()){
  const l=lockers[i],entry={x:l.x,z:l.z+l.d/2+.38};
  if(c.open||dist(entry,g)>1.24||!sees(g,entry,false,s))continue;
  const p=victims.find(q=>cabinetAt(q)===i);
  if(!p)continue;
  const saw=game.last?.who===p.id&&game.last.until>t&&dist(game.last,entry)<1.38;
  if(saw||p.lamp||p.voice||p.radioTalk||p.tool<5&&powered(s,p)){
   game.cause=saw?'Призрак видел вход в шкаф':p.lamp?'Свет в шкафу':p.voice||p.radioTalk?'Голос в шкафу':'Включённый прибор в шкафу';
   c.open=true;c.check=t;emit(game,'hinge',entry);
   game.last={...entry,until:t+4};game.chased=p.id;
  }
 }
 if(game.last&&(dist(game.last,g)<.25||game.last.until<t)){game.last=null;game.linger=0}
 if(!game.last&&(!game.target||dist(g,game.target)<.4||game.linger<t)){
  // Search adjacent rooms first, remembering the previous sweep even when sight is lost.
  const visited=game.visited??=[];
  if(room(g)>=0&&doors[room(g)]&&!visited.includes(room(g)))visited.push(room(g));
  if(visited.length>=homes.length-1)visited.splice(0,visited.length-2);
  const options=homes.filter(n=>!visited.includes(n)).sort((a,b)=>dist(g,spawns[a])-dist(g,spawns[b]));
  game.target=spawns[choose(options.slice(0,3))];game.linger=t+Math.max(7,dist(g,game.target)*.92);
 }
 const lit=s.power&&s.lights[room(g)];
 let speed=1.7+game.seen*.081;
 if(type===0&&lit)speed+=.8;
 if(type===3)speed=prey?2.95:game.last?2.15:1.04;
 if(type===4&&!lit)speed+=.38;
 travel(game,game.last||game.target,blind?.65:speed,dt);
 if((game.step||0)<t){emit(game,'step',g);game.step=t+.66/speed}
 const hit=victims.find(p=>{
  const c=s.cabinets[cabinetAt(p)];
  if(c&&(c.at<.74||t-c.check<.72))return false;
  return dist(p,g)<(c?1.14:.61)&&sees(g,p,p.crouch,s);
 });
 if(!blind&&hit&&t>=s.hunt.start+grace+.45){
  hit.dead=true;hit.lamp=false;hit.voice=false;emit(game,'death',hit);
  for(let i=0;i<slotsCount;i++){setSlot(s,hit,i);const item=hand(s,hit);if(item){Object.assign(item,{x:hit.x+.1*(i-1.5),z:hit.z,y:0,yaw:hit.yaw,setup:false,at:t});remove(s,hit,item,'floor')}}
  endHunt(game,hit);
 }
}

export function tick(game,dt){
 let {s,g,type}=game;if(s.done)return;
 s.t+=dt;const t=s.t;
 const alive=Object.values(s.players).filter(p=>!p.dead);
 if(!alive.length){finish(game);return}
 s.events=s.events.filter(e=>t-e.t<2);s.marks=s.marks.filter(m=>t-m.t<75);
 game.noise=game.noise.filter(n=>t-n.t<1);
 swing(game,dt);animateCups(game);
 for(const o of s.items){
  if(o.flight&&t-o.flight.at>=.38){delete o.flight;emit(game,'click',o);noise(game,o,3,'падение прибора')}
  if(o.state==='floor'||o.state==='table')sample(s,o,o,dt);
 }
 for(const p of alive){
  const i=room(p),hidden=lockerOf(s,p)>=0;
  if(p.walk&&!(p.nextStep>t)){
   emit(game,'walk',p,{who:p.id});p.nextStep=t+(p.run?.32:p.crouch?.79:.54);
   if(p.run)noise(game,p,4.4,'бег');
  }
  if(!(p.nextNoise>t)){
   if(p.voice||p.radioTalk)noise(game,p,hidden?3.5:9,p.radioTalk?'рацию':'голос');
   else if(p.lamp||powered(s,p)&&p.tool<5)noise(game,p,hidden?1.9:4.65,'работающий прибор');
   p.nextNoise=t+.62;
  }
  if(i>=0&&!(s.lights[i]&&s.power))p.san=Math.max(0,p.san-dt*(Object.keys(s.players).length===1?.24:.31));
  if(p.tool===2)sample(s,hand(s,p),p,dt);
  if(p.smoke>t&&p.smoked!==p.smoke&&dist(g,p)<3.8&&sees(p,g,false,s)){
   p.smoked=p.smoke;game.blocked=t+(type===4?60:90);game.blind=t+5;game.last=null;
  }
 }
 if(!s.entered){
  if(!alive.some(inside))return;
  s.entered=true;game.begin=t;game.action=t+3;game.pulse=t+22;game.swap=t+150;game.linger=t+16;game.orbAt=t+9;
 }
 const where=room(g);
 s.trail??={};
 if(where>=0&&!s.hunt){
  const c=s.trail[where]??={x:g.x,z:g.z};
  c.x+=(g.x-c.x)*dt*.12;c.z+=(g.z-c.z)*dt*.12;
 }
 // Roaming can leave a slight chill. When home changes, let the old room
 // warm back up before the new one can dip below the roaming range.
 const mild=9.5,relocating=s.temps.some((v,i)=>i!==game.home&&v<mild);
 s.temps=s.temps.map((v,i)=>{
  const home=i===game.home,present=i===where&&!s.hunt;
  const goal=present?(home&&!relocating?(has(game,2)?-4:2.4):mild):game.ambient[i]+(s.power?4:0);
  const warming=home?.018:v<mild?.65:.065;
  return v+clamp(goal-v,-dt*.105,dt*warming);
 });
 if(s.manifest?.end<t)s.manifest=null;
 if(s.hunt)chase(game,alive,dt);
 else{
  if(t>game.swap){game.swap=t+145;if(Math.random()<.17){game.home=choose(homes);game.target=spawns[game.home];game.linger=t+16}}
  if(t>game.linger){
   const away=room(g)===game.home&&Math.random()<(type===3?.54:.27);
   const home=spawns[game.home];
   const dest=away?choose(spawns.filter(q=>q!==home&&dist(home,q)<(type===3?16:10))):home;
   const index=spawns.indexOf(dest);
   // Patrol work surfaces and windows, including the far ends of the industrial halls.
   let anchor=choose([dest,dest,windows[index],doors[index],...s.clutter.filter(o=>room(o)===index)]);
   game.target=dest;
   for(let j=0;j<12;j++){
    const q={x:anchor.x+(Math.random()-.5)*3.9,z:anchor.z+(Math.random()-.5)*3.9};
    if(room(q)===index&&clear(q.x,q.z,true,.34,s)){game.target=q;break}
   }
   game.linger=t+(away?9:13)+Math.random()*7;
  }
  const call=game.noise.findLast(n=>n.power>=7&&inside(n)&&(room(n)===room(g)||
   type===0&&n.who===game.focus&&(n.reason==='голос'||n.reason==='рацию')&&dist(g,n)<14*acoustic(s,g,n)));
  if(call&&!(game.respond>t)){game.respond=t+9;game.target={x:call.x,z:call.z};game.linger=t+5;game.action=Math.min(game.action,t+1.6)}
  travel(game,game.target,type===3?1.59:.94,dt);
  if(t>game.action){chooseWork(game,alive);game.action=t+6+Math.random()*(type===2?6:11)}
  if(t>game.pulse){
   game.pulse=t+21+Math.random()*24;
   if(alive.some(p=>inside(p)&&dist(p,g)<5.4&&sees(p,g,false,s))){
    s.manifest={...g,end:t+2.65};emit(game,'breath',g);
    for(const p of alive)if(dist(p,g)<3&&inside(p)&&sees(p,g,false,s))p.san=Math.max(0,p.san-9);
   }
  }
  if(t>game.attempt){game.attempt=t+3;attempt(game,alive)}
 }
 g=game.g;
 for(const o of s.items){
  if(o.state!=='floor')continue;
  if(!o.setup)continue;
  if(o.gear===9&&!o.broken&&dist(o,g)<.77&&sees(o,g,false,s)){o.broken=true;emit(game,'scratch',o)}
 }
 if(t>=game.orbAt){
  game.orbAt=t+15+Math.random()*14;
  if(has(game,3)&&room(g)===game.home&&!s.hunt)s.orb={x:g.x,z:g.z,y:1.04+Math.random()*.93,at:t};
 }
 if(s.orb&&(t-s.orb.at>3.2||s.hunt))s.orb=null;
 const proj=s.items.find(o=>o.state==='floor'&&o.setup&&o.gear===6&&o.on&&dist(g,o)<2.23&&room(g)===room(o)&&sees(o,g,false,s));
 if(proj&&has(game,6)&&!s.hunt&&!s.manifest&&!(game.nextDots>t)&&dist(game.target,g)>.29){
  game.nextDots=t+14+Math.random()*11;game.showDots=t+1.94;
 }
 s.dots=proj&&game.showDots>t&&!s.hunt?{...g,until:game.showDots}:null;
 s.ghost=s.hunt&&t>=s.hunt.start+grace?{...g}:null;
 if(!alive.some(p=>!p.dead))finish(game);
}

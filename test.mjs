import assert from 'node:assert/strict';
import {Link} from './web/link.mjs';
import {MotionLog} from './web/motion.mjs';
import {Controls,actions} from './web/controls.mjs';
import {surfaceAt,rooms,floorTypes} from './web/station.mjs';
import {incenseState,cabinetAt,disconnect,input,interference,grace,kinds,possible,spawns,doors,lockers,createGame,tick,act,clear,move,inside,room,reading,finish,hand,aim,sees,acoustic,lockerOf,ready} from './web/logic.mjs';
let seed=622419;
Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
const list=[{id:'a',name:'Первый'}];
const action=(g,a,v)=>act(g,'a',{a,v});
function advance(g,t){for(let i=0;i<Math.round(t*20);i++)tick(g,.05)}
function face(p,q,y=1.5){
 p.yaw=Math.atan2(p.x-q.x,p.z-q.z);
 p.pitch=Math.atan2(y-1.63,Math.hypot(p.x-q.x,p.z-q.z));
}
function take(g,...tools){
 const s=g.s,p=s.players.a;
 for(const i of tools){
  const o=s.items[i];assert.equal(o.state,'table');
  Object.assign(p,{x:o.x,z:s.table.z+s.table.d/2+.63});
  face(p,o,o.y+.09);
  assert.equal(aim(s,p)?.i,o.id);
  action(g,'interact');
  assert.equal(hand(s,p),o);
 }
}
const triples=kinds.map(k=>k.e);
assert.equal(new Set(triples.map(e=>e.join())).size,5);
for(let i=0;i<7;i++)assert(triples.filter(e=>e.includes(i)).length>=2,'single clue identifies ghost '+i);
for(const e of triples){
 const marks=Array(7).fill(0);
 assert.equal(new Set(e).size,3);
 for(const i of e)marks[i]=1;
 assert.equal(kinds.filter(k=>possible(k,marks)).length,1);
 marks[e[0]]=2;
 assert(!kinds.some(k=>k.e===e&&possible(k,marks)));
}
const skins=kinds.map(()=>new Set());
for(let i=0;i<250;i++){
 const g=createGame(list);skins[g.type].add(g.s.look);assert.deepEqual(g.e,kinds[g.type].e);
}
for(const v of skins)assert.equal(v.size,3);
console.log('5 fixed triples, 7 clues, independent looks');
for(let type=0;type<5;type++)for(let home=0;home<spawns.length;home++){
 const g=createGame(list,type,home),s=g.s,p=s.players.a,got=new Set();
 // Isolate evidence production from deaths, relocation and random interruptions.
 g.blocked=500;
 take(g,5,6,4);
 Object.assign(p,spawns[home]);tick(g,.05);g.swap=500;
 for(let n=0;n<3;n++){
  action(g,'slot',n);p.pitch=-1;p.yaw=n?1:-1;action(g,n===2?'use':'place');advance(g,.5);
 }
 assert.equal(s.items.filter(o=>o.state==='floor').length,2);
 if(p.answer)got.add(4);
 let orbIntervals=0;
 for(let n=0;n<4750;n++){
  const orb=s.orb;
  tick(g,.1);
  if(s.orb){if(!orb)orbIntervals++;got.add(3)}
  if(s.dots)got.add(6);
  if(s.temps[home]<1)got.add(2);
  if(s.marks.some(x=>x.uv))got.add(1);
  if(s.marks.some(x=>x.emf===5))got.add(0);
  if(s.items.some(x=>x.written))got.add(5);
  assert(clear(g.g.x,g.g.z,true,.17),'ghost crossed wall');
 }
 if(g.e.includes(3))assert(orbIntervals>1);
 assert.deepEqual([...got].sort(),g.e,'evidence '+type+' '+home);
}
console.log('40 room and evidence combinations');
{
 const g=createGame(list,0,2),s=g.s,p=s.players.a;
 assert(!ready(s));assert.equal(finish(g),false);
 move(p,-p.x,0,false,s);move(p,0,2.2-p.z,false,s);tick(g,.05);assert(inside(p));assert(!ready(s));
 face(p,doors[1]);assert.equal(aim(s,p)?.what,'door');
 const far={x:2,z:2.2};
 assert(!sees(p,far,false,s));const muffled=acoustic(s,p,far);
 move(p,2,0,false,s);assert.equal(room(p),8);
 action(g,'interact');advance(g,.9);
 assert(sees(p,far,false,s));assert(acoustic(s,p,far)>muffled);
 move(p,2,0,false,s);assert.equal(room(p),1);
 move(p,-p.x,0,false,s);move(p,0,5,false,s);
 assert(ready(s));assert(finish(g));
}
{
 const g=createGame(list,0,2),s=g.s,p=s.players.a;
 take(g,0);Object.assign(p,{x:-2.7,z:.39});s.marks.push({x:-2.7,z:-.4,t:0,surface:'cup',emf:5});
 assert(!hand(s,p).on);action(g,'toggle');
 assert.equal(reading(s,p).emf,1);
 p.z=-1.25;assert.equal(reading(s,p).emf,5);
 action(g,'toggle');assert.equal(reading(s,p).emf,0);
 action(g,'toggle');s.t=21;assert.equal(reading(s,p).emf,1);
}
{
 const g=createGame(list,0,3),s=g.s,p=s.players.a;
 take(g,5);Object.assign(p,spawns[0]);
 action(g,'place');advance(g,.5);const book=s.items[5];
 assert.equal(book.state,'floor');const original={...book};
 Object.assign(p,spawns[1]);action(g,'use');action(g,'interact');assert.deepEqual(book,original);
 Object.assign(p,spawns[0]);face(p,book,.09);action(g,'interact');assert.equal(hand(s,p),book);
 action(g,'place');assert.equal(book.state,'floor');
}
{
 const g=createGame(list,0,0),s=g.s,p=s.players.a;
 take(g,7,8,10);action(g,'slot',0);
 Object.assign(p,spawns[0],{san:0});action(g,'place');const cross=s.items[7];
 tick(g,.05);g.linger=200;
 for(let n=0;n<1400&&cross.charges===2;n++)tick(g,.05);
 assert.equal(cross.charges,1);assert(!s.hunt);
 face(p,cross,.1);action(g,'interact');assert.equal(hand(s,p),cross);
 assert.equal(cross.charges,1);action(g,'place');assert.equal(cross.charges,1);
 advance(g,.5);action(g,'slot',1);action(g,'use');tick(g,.05);assert(g.blocked>s.t+89);
 advance(g,.5);action(g,'slot',2);p.san=20;action(g,'use');assert.equal(p.san,50);
}
console.log('departure, door collision, sound, EMF, pickup, charges and consumables');
{
 // Keep a ghost far from its home long enough for the old cooling model
 // to create a second cold room, then move the home itself.
 const g=createGame(list,3,0),s=g.s,p=s.players.a;
 Object.assign(p,spawns[0]);tick(g,.05);
 g.action=g.swap=g.linger=g.attempt=g.pulse=Infinity;
 s.temps[0]=-3;s.temps[7]=10;
 g.target=spawns[7];Object.assign(g.g,g.target);
 advance(g,30);
 assert(s.temps[7]>=9.5,'secondary cold room '+s.temps[7]);
 assert(s.temps[0]<0);
 g.home=7;
 for(let i=0;i<3200;i++){
  tick(g,.05);
  assert(s.temps.filter(v=>v<9.5).length<=1,'two cold rooms after relocation');
 }
 assert(s.temps[0]>=9.5&&s.temps[7]<0);
}
{
 // Test the same hunt roll across storage, flight, hand and floor states.
 const random=Math.random;
 try{
  for(const mode of ['held','dropped','pocket','air','far','wall']){
   Math.random=random;
   const g=createGame(list,0,0),s=g.s,p=s.players.a,o=s.items[7];
   take(g,7);Object.assign(p,spawns[0],{san:0,yaw:0,pitch:-1.25});
   tick(g,.05);g.linger=Infinity;
   if(mode==='pocket')action(g,'slot',1);
   if(mode==='dropped'||mode==='air')action(g,'drop');
   if(mode==='far')Object.assign(p,spawns[7]);
   if(mode==='wall'){
    Object.assign(p,{x:-.98,z:1});Object.assign(g.g,{x:-1.75,z:1});g.target={...g.g};
   }
   if(mode!=='air')advance(g,.5);
   Math.random=()=>.1;
   g.attempt=0;tick(g,.05);
   const protectedNow=mode==='held'||mode==='dropped';
   assert.equal(!!s.hunt,!protectedNow,mode);
   assert.equal(o.charges,protectedNow?1:2,mode);
   if(protectedNow){
    const burn=s.events.find(e=>e.k==='burn'),source=mode==='held'?p:o;
    assert.equal(burn.x,source.x);assert.equal(burn.z,source.z);
    g.attempt=0;tick(g,.05);assert.equal(o.charges,1);
   }
  }
 }finally{Math.random=random}
}
{
 const g=createGame(list,0,0),s=g.s,p=s.players.a,cross=s.items[7];
 take(g,7);action(g,'slot',0);
 Object.assign(p,spawns[0],{san:0});action(g,'place');
 tick(g,.05);g.linger=200;
 for(const remaining of [1,0]){
  for(let n=0;n<1400&&cross.charges>remaining;n++)tick(g,.05);
  assert.equal(cross.charges,remaining);assert(!s.hunt);
  face(p,cross,.1);action(g,'interact');
  assert.equal(hand(s,p),cross);assert.equal(cross.charges,remaining);
  action(g,'place');assert.equal(cross.charges,remaining);assert(cross.setup);
 }
 for(let n=0;n<1400&&!s.hunt;n++)tick(g,.05);
 assert(s.hunt,'a fully burnt crucifix must allow the next hunt');
}
{
 const g=createGame(list,0,1),p=g.s.players.a;
 Object.assign(p,{x:0,z:4.96});move(p,0,-.04,true,g.s);assert(p.z<4.81);
 move(p,0,.8,true,g.s);assert(inside(p));move(p,0,-1,true,g.s);assert(p.z<3.82);
}
for(const [i,l] of lockers.entries()){
 const g=createGame(list,0,1),s=g.s,p=s.players.a;
 Object.assign(p,{x:l.x,z:l.z+1.52,lamp:false});face(p,l);
 assert(clear(p.x,p.z,false,.21,s),'blocked approach '+i);
 assert.equal(aim(s,p)?.what,'locker','no target on cabinet '+i);
 move(p,0,-1.52,false,s);assert(p.z>l.z+l.d/2,'closed doors must block entry');
 p.z=l.z+1.52;
 action(g,'interact');advance(g,.6);assert.equal(s.cabinets[i].at,1);
 assert(!clear(l.x+l.w*.46,l.z+.72,false,.21,s));
 const outside=p.z;
 action(g,'interact');advance(g,.6);
 assert.equal(s.cabinets[i].at,0);assert.equal(p.z,outside);
 action(g,'interact');advance(g,.6);move(p,0,-1.52,false,s);
 assert.equal(cabinetAt(p),i);assert.equal(lockerOf(s,p),-1);
 const pos=[p.x,p.z,p.yaw,p.pitch];
 action(g,'interact');advance(g,.6);
 assert.equal(lockerOf(s,p),i);
 assert.deepEqual([p.x,p.z,p.yaw,p.pitch],pos);
 assert(!sees({x:l.x,z:outside},p,false,s));
 move(p,0,1.52,false,s);assert.equal(lockerOf(s,p),i);
 action(g,'interact');advance(g,.6);
 move(p,0,1.2,false,s);assert.equal(cabinetAt(p),-1,'cannot leave cabinet '+i);
}
for(const cause of ['quiet','powered','seen']){
 const g=createGame(list,0,0),s=g.s,p=s.players.a,l=lockers[0];
 take(g,0);Object.assign(p,{x:l.x,z:l.z+1.6,lamp:false});face(p,l);
 if(cause==='powered')action(g,'toggle');
 action(g,'interact');advance(g,.6);
 move(p,0,-1.6,false,s);action(g,'interact');advance(g,.6);
 assert.equal(lockerOf(s,p),0);
 g.g={x:l.x,z:l.z+1.23,yaw:Math.PI};
 if(cause==='seen')g.last={x:l.x,z:l.z,who:'a',until:s.t+4};
 s.hunt={start:s.t-3,end:s.t+33};tick(g,.05);
 assert.equal(s.cabinets[0].open,cause!=='quiet');
 if(cause==='quiet'){
  advance(g,33);assert(!s.hunt&&!p.dead);assert(s.events.some(e=>e.k==='unlatch'));
  action(g,'interact');advance(g,.6);assert.equal(lockerOf(s,p),-1);
 }else{
  advance(g,.45);assert(!p.dead);
  advance(g,1.35);assert(p.dead,'escaped despite '+cause);
 }
}
{
 const g=createGame(list,3,0),s=g.s,p=s.players.a;
 Object.assign(p,{x:-3,z:.42,lamp:true});
 tick(g,.05);g.g={x:-3,z:-1.45,yaw:0};s.hunt={start:-4,end:31};tick(g,.05);
 assert.equal(g.last,null);assert(!p.dead);
}
{
 const g=createGame(list,4,0),s=g.s,p=s.players.a;
 take(g,0);Object.assign(p,spawns[0],{san:0});action(g,'toggle');
 tick(g,.05);g.linger=g.pulse=g.action=200;
 for(let n=0;n<800&&!s.hunt;n++)tick(g,.05);
 assert(s.hunt);assert(interference(s,p));assert(!interference(s,{x:0,z:8.5}));
 assert(spawns.every(q=>interference(s,q)),'the initial dropout must reach every room');
 const origin={...g.g};
 let pulses=0;
 for(let n=1;n<60;n++){
  tick(g,.05);assert.deepEqual(g.g,origin);assert(!p.dead&&!s.ghost);
  assert.equal(interference(s,p),interference(s,spawns[6]),'distant cameras share the first pulses');
  if(interference(s,p)){pulses++;assert.equal(reading(s,p).emf,0)}
 }
 assert(pulses>5&&pulses<55);
 advance(g,.2);assert(s.ghost&&!p.dead);
 advance(g,.5);assert(p.dead);
}
{
 const [near,far]=[spawns[0],spawns[6]];
 const s={t:4,ghost:near,hunt:{start:0,origin:near}};
 let local=false;
 for(let i=0;i<42;i++){
  s.t+=.05;
  assert(!interference(s,far),'distant signals must recover once the ghost is moving');
  if(interference(s,near))local=true;
 }
 assert(local);
 const visit={t:0,manifest:{...near,end:2.65}};
 assert(interference(visit,near)&&!interference(visit,far),'manifestation interference is local');
}
// The new wings are out of earshot from the entrance. Test actual audible targets in
// every room and through every open doorway. Searching across the station is tested separately.
let hits=0;
for(let home=0;home<spawns.length;home++)for(const throughDoor of [false,true]){
 const g=createGame(list,1,home),s=g.s,p=s.players.a;
 const d=doors[home];
 s.doors[home]={at:1,to:1};
 Object.assign(p,spawns[home],{voice:true,lamp:false});
 if(throughDoor)Object.assign(g.g,{x:d.x-d.nx*.82,z:d.z-d.nz*.82,yaw:Math.atan2(-d.nx,-d.nz)});
 else Object.assign(g.g,{x:p.x+.66,z:p.z,yaw:Math.PI/2});
 tick(g,.05);s.hunt={start:s.t,end:s.t+33,origin:{...g.g}};
 advance(g,grace-.1);assert(!p.dead);assert(!s.ghost);
 advance(g,12);assert(p.dead,'unreached voice in room '+home+' through door '+throughDoor);hits++;
}
console.log('locker, line of sight, grace period, audible targets reached',hits,'of 16');
{
 const g=createGame(list,2,6),s=g.s,p=s.players.a;
 Object.assign(p,spawns[0],{voice:true,lamp:false});
 tick(g,.05);s.hunt={start:s.t-4,end:s.t+30,origin:{...g.g}};
 advance(g,.5);assert(!g.last,'voice passed through multiple closed rooms');
}
{
 const g=createGame(list,2,7),s=g.s,p=s.players.a;
 take(g,5);
 Object.assign(p,spawns[0]);p.pitch=-.96;
 action(g,'drop');advance(g,.55);const book=s.items[5];assert(!book.setup);
 take(g,0,1,2,4);assert(!p.slots.includes(-1));
 Object.assign(p,spawns[0]);face(p,book,.078);
 action(g,'interact');assert.equal(hand(s,p),book);assert.equal(s.items[4].state,'floor');
 assert.equal(new Set(p.slots).size,4);
}
{
 const previous={WebSocket:globalThis.WebSocket,location:globalThis.location};
 const sockets=[],events=[];
 globalThis.location={protocol:'https:',host:'example.test'};
 globalThis.WebSocket=class{
  constructor(){sockets.push(this);this.readyState=1}
  send(raw){this.packet=JSON.parse(raw)}
  close(){this.readyState=3;this.onclose()}
 };
 const link=new Link(k=>events.push(k));
 link.join('Test','ABCD1234');
 sockets[0].close();assert.equal(sockets.length,2);
 sockets[0].onmessage({data:'{"k":"roster","list":[],"code":"wrong"}'});
 assert(!link.code);
 sockets[1].onopen();assert.equal(sockets[1].packet.code,'ABCD1234');
 await sockets[1].onmessage({data:'{"k":"roster","list":[],"code":"ABCD1234"}'});
 sockets[1].close();assert.equal(sockets.length,2);
 assert.deepEqual(events,['connecting','connecting','roster','error']);
 link.join('Test','ABCD1234');sockets[2].close();sockets[3].close();
 assert.equal(sockets.length,4);assert.equal(events.at(-1),'error');
 Object.assign(globalThis,previous);
 console.log('Lobby retry is bounded, ignores stale connections and never recreates a live room');
}

// Attach all four kits, one per player. Each row is reachable from a real edge of
// the common bench and no two people can own the same physical object.
for(let count=1;count<=4;count++){
 const g=createGame(Array.from({length:count},(_,i)=>({id:String(i),name:'guest'})));
 const {s}=g,p=s.players[0];
 for(const q of Object.values(s.players)){
  assert(clear(q.x,q.z,false,.21,s));assert.deepEqual(q.slots,[-1,-1,-1,-1]);
 }
 assert.equal(s.items.length,11*count);
 for(const o of s.items){
  const front=o.z>=s.table.z-.04;
  Object.assign(p,{x:o.x,z:s.table.z+(front?1:-1)*(s.table.d/2+.39)});
  assert(clear(p.x,p.z,false,.21,s));
  face(p,o,o.y+.09);
  assert.equal(aim(s,p)?.i,o.id,'unreachable table item '+o.id+' for '+count+' players');
 }
 assert(!clear(s.table.x,s.table.z,false,.21,s));
}
{
 const g=createGame(list,2,0),{s}=g,p=s.players.a;
 take(g,2,0,1,7);assert.equal(p.slot,3);
 action(g,'slot',0);action(g,'toggle');
 const sensor=hand(s,p);sensor.temp=3.45;
 Object.assign(p,spawns[1],{yaw:0,pitch:-.88});action(g,'drop');
 assert.equal(sensor.temp,3.45);assert(sensor.flight);advance(g,.55);assert(!sensor.flight);
 const old=sensor.temp;face(p,sensor,.1);action(g,'interact');
 assert.equal(hand(s,p),sensor);assert.equal(reading(s,p).temp,old);
 action(g,'slot',3);action(g,'drop');assert(!s.items[7].setup,'unused crucifix deployed by throw');
 disconnect(g,'a');assert(!s.players.a);
 assert(!s.items.some(o=>o.state==='hand'));
}
{
 // Over 300 ms of outstanding sprint moves. Old snapshots and reordered
 // movement packets must not pull the camera back or rotate it.
 const g=createGame(list),s=g.s,p=s.players.a;
 Object.assign(p,{x:0,z:10,yaw:0,pitch:0});
 const me={...p},history=new MotionLog(),states=[];
 for(let n=0;n<60;n++){
  move(me,0,-.1675,false,s);
  const packet={...me,seq:history.record(me)};
  input(g,'a',packet);
  input(g,'a',{...packet,seq:packet.seq-1,x:.7,yaw:2});
  states.push({...p});
  const old=states.at(-9);
  if(!old)continue;
  const before=[me.x,me.z,me.yaw];
  history.receive(s,me,old,false);
  history.correct(s,me,.05);
  assert.deepEqual([me.x,me.z,me.yaw],before);
 }
 assert(Math.abs(me.z-p.z)<1e-8);assert.equal(p.yaw,0);
 assert.equal(p.x,0);
 const barrier={...me,x:0,z:4.81,ack:61};
 s.hunt={start:1};me.z=5.1;history.receive(s,me,barrier,false);assert.equal(me.z,4.81);
}
{
 // After a gap in motion packets the host can still validate a legal sprint.
 const g=createGame(list),s=g.s,p=s.players.a;
 Object.assign(p,{x:0,z:10});
 const me={...p},history=new MotionLog();
 input(g,'a',{...me,seq:history.record(me)});
 for(let i=0;i<14;i++){
  s.t+=.05;move(me,0,-.1675,false,s);
  const seq=history.record(me);
  if(i===13)input(g,'a',{...me,seq});
 }
 history.receive(s,me,p,false);history.correct(s,me,.05);
 assert(Math.abs(me.z-7.655)<1e-6&&Math.abs(p.z-me.z)<1e-6,'late sprint was rolled back to '+me.z);
 input(g,'a',{...me,seq:history.record(me),z:4});
 assert(Math.abs(p.z-7.655)<1e-6,'instant teleport accepted');
}
{
 // A large correction along one axis must retain later movement along the other.
 const s=createGame(list).s,me={x:1.5,z:10},history=new MotionLog();
 const ack=history.record(me);
 me.z-=.18;history.record(me);me.z-=.1;
 history.receive(s,me,{ack,x:0,z:10},false);
 assert(Math.abs(me.z-9.72)<1e-6,'lost steps since acknowledged turn');
 assert.equal(me.x,0);
}
{
 const saved=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const db=new Map();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem:(k,v)=>db.set(k,v),getItem:k=>db.get(k)}});
 const prefs=new Controls(),initial={...prefs.keys};
 for(const [id,,code] of actions){
  assert.equal(prefs.action(code),id);
  const other=id==='place'?'drop':'place';
  assert.equal(prefs.bind(other,code).other,id);
 }
 assert.deepEqual(prefs.keys,initial);
 assert(prefs.bind('talk','WheelUp').error);
 assert(prefs.bind('place','Escape').error);
 prefs.bind('drop','KeyZ');prefs.bind('place','KeyG');prefs.bind('lamp','KeyF');
 assert.deepEqual(new Controls().keys,prefs.keys);
 const bad={...prefs.keys,forward:'KeyS'};
 db.set('zaton.controls.v1',JSON.stringify({keys:bad}));
 assert.deepEqual(new Controls().keys,initial);
 if(saved)Object.defineProperty(globalThis,'localStorage',saved);else delete globalThis.localStorage;
}
console.log('Table reach, thermal inertia, physical drops, motion history and input assignments OK');
{
 const game=createGame([...list,{id:'b',name:'Второй'}],0,6);
 const {s}=game,{a,b}=s.players,jar=s.items[9];
 take(game,9);
 action(game,'place');
 assert.equal(jar.state,'table');assert(!jar.spill);
 take(game,9);
 Object.assign(a,{x:4.15,z:-10.44,yaw:0,pitch:-1.08});
 action(game,'drop');advance(game,.45);
 assert(!jar.spill);
 face(a,jar,.09);action(game,'interact');
 assert.equal(hand(s,a),jar);
 Object.assign(a,{x:40,z:40});action(game,'place');
 assert(!jar.spill);
 Object.assign(a,{x:4.15,z:-10.44,yaw:0,pitch:-1.08});
 action(game,'place');action(game,'place');
 assert.equal(hand(s,a),jar);
 const spill={...jar.spill};
 assert.equal(spill.broken,false);
 advance(game,1.3);
 assert.notEqual(aim(s,a)?.what,'item');
 a.pitch=-1.35;
 action(game,'place');
 assert.equal(jar.state,'floor');assert.equal(jar.setup,false);
 Object.assign(b,{x:a.x,z:a.z});face(b,jar,.09);
 act(game,'b',{a:'interact'});
 assert.equal(hand(s,b),jar);
 assert.deepEqual(hand(JSON.parse(JSON.stringify(s)),b).spill,spill);
 disconnect(game,'b');
 assert.deepEqual(jar.spill,spill);
 assert(!s.items.find(o=>o.gear===9&&o!==jar).spill);
 Object.assign(game.g,{x:spill.x,z:spill.z});tick(game,.025);
 assert(jar.spill.broken);
 assert.equal(s.events.filter(e=>e.k==='pour').length,1);
 console.log('One salt measure, bench, invalid placement, drop, handoff, disconnect and ghost crossing OK');
}
{
 const game=createGame(list,0,6),{s}=game,p=s.players.a;
 take(game,8);
 assert.equal(incenseState(p,s.t),0);
 Object.assign(p,{x:4.15,z:-10.44});
 Object.assign(game.g,{x:p.x,z:p.z-.5});
 action(game,'use');
 assert.equal(s.items[8].state,'spent');
 assert.equal(p.smoke,s.t+5);
 assert(incenseState(p,s.t)>0);
 tick(game,.05);
 const until=game.blind;
 assert.equal(until,s.t+5);
 action(game,'slot',1);
 advance(game,2.4);
 assert.equal(game.blind,until);
 assert(Math.abs(incenseState(p,s.t)-.49)<.001);
 assert.equal(incenseState({...p,dead:true},s.t),-1);
 advance(game,2.6);
 assert.equal(incenseState(p,s.t),-1);
 assert(!p.slots.includes(8));
 console.log('Incense consumed once, continues after slot change, expires after five seconds');
}
{
 const game=createGame(list,0,6),{s}=game,p=s.players.a;
 take(game,10);
 const vial=hand(s,p);
 action(game,'use');
 assert.equal(vial.state,'hand');
 assert.equal(p.tonicUntil,undefined);
 advance(game,.4);
 p.san=85;action(game,'use');
 const end=p.tonicUntil;
 assert(end>s.t+2.4&&end<s.t+3);
 assert.equal(p.san,100);assert.equal(vial.state,'spent');
 assert.equal(JSON.parse(JSON.stringify(s)).players.a.tonicUntil,end);
 advance(game,.45);
 action(game,'use');action(game,'drop');
 assert.equal(vial.state,'spent');assert.equal(p.tonicUntil,end);
 assert.equal(s.events.filter(e=>e.k==='tonic').length,1);
 take(game,9);
 assert.equal(p.tonicUntil,undefined);
 assert.equal(hand(s,p).gear,9);
 console.log('Tonic respects full sanity, caps at 100, consumes once and yields to newly equipped gear');
}
{
 // The pump room's map pin sits just inside the drain.
 assert.deepEqual(rooms.map(([x,z])=>surfaceAt({x:x+.25,z})),floorTypes);
 for(const [x,z,expected] of [[0,8,'wood'],[1.32,8,'earth'],[-11.33,-7,'metal'],[-11.15,-7,'concrete'],[0,-6.02,'tile'],[0,-5.98,'wood']])
  assert.equal(surfaceAt({x,z}),expected);
 const g=createGame(list,1,6),p=g.s.players.a;
 const motion=(seq,walk,run=false)=>input(g,'a',{seq,x:p.x,z:p.z-(walk?.04:0),yaw:0,pitch:0,walk,run});
 motion(1,true,true);motion(2,false);tick(g,.025);
 motion(3,true);motion(4,false);tick(g,.025);
 const steps=g.s.events.filter(e=>e.k==='walk');
 assert.equal(steps.length,1);assert.equal(steps[0].gait,'run');
 assert.equal(g.noise.filter(n=>n.reason==='бег').length,1);
 console.log('Floor boundaries, short network steps and sprint cooldown OK');
}

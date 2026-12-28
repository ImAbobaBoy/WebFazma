import assert from 'node:assert/strict';
import {Link} from './web/link.mjs';
import {interference,grace,kinds,possible,spawns,doors,lockers,createGame,tick,act,clear,move,inside,room,reading,finish,hand,aim,sees,acoustic,lockerOf,ready} from './web/logic.mjs';
let seed=622419;
Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
const list=[{id:'a',name:'Первый'}];
const action=(g,a,v,slot=0)=>act(g,'a',{a,v,slot});
function advance(g,t){for(let i=0;i<Math.round(t*20);i++)tick(g,.05)}
function face(p,q,y=1.5){
 p.yaw=Math.atan2(p.x-q.x,p.z-q.z);
 p.pitch=Math.atan2(y-1.63,Math.hypot(p.x-q.x,p.z-q.z));
}
const triples=kinds.flatMap(k=>k.sets);
assert.equal(new Set(triples.map(e=>e.join())).size,10);
assert.equal(new Set(triples.flat()).size,7);
const pairs=new Set();
for(const e of triples){
 const marks=Array(7).fill(0);
 for(const i of e)marks[i]=1;
 assert.equal(kinds.filter(k=>possible(k,marks)).length,1);
 for(const i of e){
  marks[i]=0;pairs.add(marks.join());
  assert.equal(kinds.filter(k=>possible(k,marks)).length,2);
  marks[i]=1;
 }
}
assert.equal(pairs.size,15);
const skins=kinds.map(()=>new Set());
for(let i=0;i<250;i++){const g=createGame(list);skins[g.type].add(g.s.look)}
for(const v of skins)assert.equal(v.size,3);
console.log('10 distinct triples, all 15 viable pairs ambiguous, independent looks');
for(let type=0;type<5;type++)for(let home=0;home<spawns.length;home++)for(let set=0;set<2;set++){
 const g=createGame(list,type,home,set),s=g.s,p=s.players.a,got=new Set();
 // Isolate evidence production from deaths, relocation and random interruptions.
 g.blocked=500;
 [5,6,4].forEach((gear,n)=>action(g,'equip',gear,n));
 Object.assign(p,spawns[home]);tick(g,.05);g.swap=500;
 for(let n=0;n<3;n++){
  action(g,'slot',n);p.pitch=-1;p.yaw=n?1:-1;action(g,'use');advance(g,.5);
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
 assert.deepEqual([...got].sort(),g.e,'evidence '+type+' '+home+' '+set);
}
console.log('80 room and evidence combinations');
{
 const g=createGame(list,0,2),s=g.s,p=s.players.a;
 assert(!ready(s));assert.equal(finish(g),false);
 move(p,0,-6.3,false,s);tick(g,.05);assert(inside(p));assert(!ready(s));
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
 Object.assign(p,{x:-2.7,z:.39});s.marks.push({x:-2.7,z:-.4,t:0,surface:'cup',emf:5});
 assert(!hand(s,p).on);action(g,'toggle');
 assert.equal(reading(s,p).emf,1);
 p.z=-1.25;assert.equal(reading(s,p).emf,5);
 action(g,'toggle');assert.equal(reading(s,p).emf,0);
 action(g,'toggle');s.t=21;assert.equal(reading(s,p).emf,1);
}
{
 const g=createGame(list,0,3),s=g.s,p=s.players.a;
 action(g,'equip',5);Object.assign(p,spawns[0]);
 action(g,'use');advance(g,.5);const book=s.items[5];
 assert.equal(book.state,'floor');const original={...book};
 Object.assign(p,spawns[1]);action(g,'use');action(g,'interact');assert.deepEqual(book,original);
 Object.assign(p,spawns[0]);face(p,book,.09);action(g,'interact');assert.equal(hand(s,p),book);
 action(g,'use');assert.equal(book.state,'floor');
}
{
 const g=createGame(list,0,0),s=g.s,p=s.players.a;
 action(g,'equip',7);action(g,'equip',8,1);action(g,'equip',10,2);action(g,'slot',0);
 Object.assign(p,spawns[0],{san:0});action(g,'use');const cross=s.items[7];
 tick(g,.05);g.linger=200;
 for(let n=0;n<1400&&cross.charges===2;n++)tick(g,.05);
 assert.equal(cross.charges,1);assert(!s.hunt);
 face(p,cross,.1);action(g,'interact');assert.equal(hand(s,p),cross);
 assert.equal(cross.charges,1);action(g,'use');assert.equal(cross.charges,1);
 advance(g,.5);action(g,'slot',1);action(g,'use');tick(g,.05);assert(g.blocked>s.t+89);
 advance(g,.5);action(g,'slot',2);p.san=20;action(g,'use');assert.equal(p.san,50);
}
console.log('departure, door collision, sound, EMF, pickup, charges and consumables');
{
 const g=createGame(list,0,1),p=g.s.players.a;
 Object.assign(p,{x:0,z:4.96});move(p,0,-.04,true,g.s);assert(p.z<4.81);
 move(p,0,.8,true,g.s);assert(inside(p));move(p,0,-1,true,g.s);assert(p.z<3.82);
}
for(const powered of [false,true]){
 const g=createGame(list,0,0),s=g.s,p=s.players.a,l=lockers[0];
 Object.assign(p,{x:l.x,z:l.z+1.6,lamp:false});face(p,l);
 if(powered)action(g,'toggle');
 action(g,'interact');advance(g,.6);assert(s.cabinets[0].open);
 assert(!clear(l.x+.54,l.z+.72,false,.21,s));
 action(g,'interact');assert.equal(lockerOf(s,p),0);
 g.g={x:l.x,z:l.z+1.23,yaw:Math.PI};
 s.hunt={start:s.t-3,end:s.t+33};tick(g,.05);
 assert.equal(lockerOf(s,p),powered?-1:0);
 if(!powered){
  advance(g,33);assert(!s.hunt&&!p.dead);assert(s.events.some(e=>e.k==='unlatch'));
  action(g,'interact');assert.equal(lockerOf(s,p),-1);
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
 Object.assign(p,spawns[0],{san:0});action(g,'toggle');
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
 action(g,'equip',5);
 Object.assign(p,spawns[0]);p.pitch=-.96;
 action(g,'drop');const book=s.items[5];assert(book.setup);
 Object.assign(p,{x:0,z:7});action(g,'equip',4);assert(!p.slots.includes(-1));
 Object.assign(p,spawns[0]);face(p,book,.078);
 action(g,'interact');assert.equal(hand(s,p),book);assert.equal(s.items[4].state,'floor');
 assert.equal(new Set(p.slots).size,3);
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

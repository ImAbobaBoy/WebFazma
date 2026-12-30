import assert from 'node:assert/strict';
import {createGame,tick,room,dist,spawns,sees} from './web/logic.mjs';
import {Radio} from './web/radio.mjs';

let seed=784115;
const random=()=>((seed=seed*16807%2147483647)/2147483647);
Math.random=random;
function fixture(type,home=6){
 const g=createGame([{id:'a'}],type,home);
 Object.assign(g.s.players.a,{x:0,z:3.5});
 g.blocked=Infinity;
 tick(g,.1);
 g.swap=Infinity;
 return g;
}

// The same five-minute observation window for every room and type.
let trips=0,returns=0,homeTicks=0,throws=0,remote=0,first=Infinity,otherRoom=0;
for(let type=0;type<5;type++)for(let home=0;home<8;home++){
 const g=fixture(type,home),s=g.s;
 let away=false,last=-Infinity,still=0;
 for(let i=1;i<3000;i++){
  const prev={...g.g};
  tick(g,.1);
  assert(!s.ghost&&!s.hunt);
  const step=dist(g.g,prev);
  assert(step<.16,'wander teleport');
  still=step<.001?still+.1:0;
  assert(still<26,'stuck in room '+room(g.g));
  if(room(g.g)===home){homeTicks++;if(away)returns++;away=false}
  else if(!away){trips++;away=true}
  for(const o of s.clutter)if(o.flight?.at===s.t){
   const local=room(o)===room(g.g)&&dist(o,g.g)<=1.4&&sees(g.g,o,false,s);
   if(!local){assert.equal(type,2);remote++}
   if(room(o)!==home&&local)otherRoom++;
   assert(s.t-g.begin>=25);
   if(s.t!==last)assert(s.t-last>=(type===2?26:44));
   last=s.t;throws++;first=Math.min(first,s.t);
  }
 }
}
assert(remote&&otherRoom&&returns>80&&homeTicks>60000&&throws<200);
console.log({throws,first:+first.toFixed(1),remote,otherRoom,trips,returns,homePercent:Math.round(homeTicks/1200)});

// A door swung over the ghost in the turbine hall. It must back out
// from the leaf before travelling through the gallery to the laboratory.
{
 const g=fixture(3,5);
 Object.assign(g.g,{x:4.14298665,z:-9.49885383});
 g.s.doors[6]={at:1,to:1};
 g.target=spawns[5];g.action=g.linger=Infinity;
 for(let i=0;i<200;i++)tick(g,.1);
 assert.equal(room(g.g),5);
}
// Projection follows the moving ghost. A missed roll is not repeated
// every frame, and a wall blocks even a successful roll.
for(const [type,roll,visible] of [[0,.1,true],[1,.95,false],[2,.1,false]]){
 const g=fixture(type),s=g.s,beam=s.items[6];
 g.linger=g.action=Infinity;
 Object.assign(beam,g.g,{setup:true,on:true,state:'floor'});
 g.target={x:g.g.x,z:g.g.z+1};
 Math.random=()=>roll;
 tick(g,.05);
 assert.equal(!!s.dots,visible);
 Math.random=()=>.01;
 tick(g,.05);
 assert.equal(!!s.dots,visible);
 if(visible)assert.equal(dist(s.dots,g.g),0);
 g.target={...g.g};tick(g,.05);assert(!s.dots);
 Object.assign(g.g,{x:-1.85,z:1.2});Object.assign(beam,{x:-.9,z:1.2});
 g.target={x:-1.85,z:1.5};g.pathAt=g.nextDots=0;g.inBeam=false;
 tick(g,.05);assert(!s.dots);
 Math.random=random;
}
// Test the actual audio mixer without needing an audio device.
{
 const s=fixture(0).s,radio=new Radio(),ear={id:'a',x:0,z:2.2,yaw:0};
 radio.ctx={};
 function volume(k,x,z){
  let peak=0;radio.source=(_f,_t,_l,v)=>{peak=Math.max(v,peak)};
  radio.play({k,x,z},ear,s);return peak;
 }
 const near=volume('clink',0,1.2);
 assert(near>volume('clink',0,-2)&&volume('clink',0,-2)>0);
 assert.equal(volume('clink',0,-4),0);
 const closed=volume('clink',2.2,2.2);
 s.doors[1].at=1;
 assert(closed<volume('clink',2.2,2.2));
 assert(volume('slam',0,-10)>0);
}
console.log('Door recovery, projector crossings, throws and sound attenuation OK');

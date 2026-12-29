import {inside,move,dist,clamp,clear} from './logic.mjs';

// Several consecutive packets can describe the same closed door. Never
// apply a correction twice or move back past a barrier already cleared.
const remaining=(error,delta)=>error>0?clamp(delta,0,error):clamp(delta,error,0);

// Compare snapshots with the sample they actually acknowledge. The difference
// between an old position and the current position is mostly network latency.
export class MotionLog{
 constructor(){
  this.seq=0;this.ack=0;this.samples=new Map();
  this.dx=0;this.dz=0;
 }
 record(p){
  const seq=++this.seq;
  this.samples.set(seq,{x:p.x,z:p.z});
  this.samples.delete(seq-160);
  return seq;
 }
 receive(s,p,acknowledged,local){
  if(p.dead)return;
  const gate=s.hunt&&inside(p)!==inside(acknowledged);
  if(local||gate){
   if(gate||dist(p,acknowledged)>.0001){
    p.x=acknowledged.x;p.z=acknowledged.z;
   }
   this.dx=this.dz=0;
   return;
  }
  const {ack}=acknowledged;
  if(!ack||ack<=this.ack)return;
  this.ack=ack;
  const sent=this.samples.get(ack);
  if(!sent)return;
  const dx=remaining(acknowledged.x-sent.x,acknowledged.x-p.x);
  const dz=remaining(acknowledged.z-sent.z,acknowledged.z-p.z);
  const error=Math.hypot(dx,dz);
  if(error<.025){this.dx=this.dz=0;return}
  // A changed door or a collision may invalidate a step. Only a genuinely
  // rejected move across a barrier requires resynchronising both sides.
  if(error>1.15||!clear(p.x,p.z,false,.21,s)&&clear(acknowledged.x,acknowledged.z,false,.21,s)){
   // Keep movement made since this sample, including the unsent part of
   // the current frame. Trace from the valid side of any changed barrier.
   const x=p.x+dx,z=p.z+dz;
   p.x=acknowledged.x;p.z=acknowledged.z;
   move(p,x-p.x,z-p.z,!!s.hunt&&inside(p),s);
   this.dx=this.dz=0;
  }else{
   this.dx=dx;this.dz=dz;
  }
 }
 correct(s,p,dt){
  if(!this.dx&&!this.dz)return;
  const f=clamp(1-Math.exp(-dt*13),0,1);
  move(p,this.dx*f,this.dz*f,!!s.hunt&&inside(p),s);
  this.dx*=1-f;this.dz*=1-f;
  if(Math.abs(this.dx)+Math.abs(this.dz)<.001)this.dx=this.dz=0;
 }
}

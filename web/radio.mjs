import {clamp,dist,acoustic,surfaceAt} from './logic.mjs';
const bank={wood:0,concrete:1,tile:2,metal:3,earth:4};
const reach={clink:6,hinge:6.5,glass:7,pencil:4.5,click:4.5,pour:3.5,tonic:2.7,scratch:5,breath:5.4,sing:7};
export class Radio{
 steps=new Map();
 bootData=fetch('./assets/boots.wav').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
 async loadSteps(){
  const data=await this.bootData||await fetch('./assets/boots.wav').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
  if(!data){console.warn('Missing boots.wav');return}
  try{
   const decoded=await this.ctx.decodeAudioData(data);
   if(Math.abs(decoded.duration-12.5)<.01)this.boots=decoded;
  }catch{console.warn('Failed to decode boots.wav')}
 }
 footfall(e,me,wall,d,pan){
  if(!this.boots)return;
  const ghost=e.k==='step',self=!ghost&&e.who===me.id;
  const run=e.gait==='run',soft=e.gait==='crouch';
  const radius=(ghost?18:run?12:soft?4.5:8.5)*(.62+.38*wall);
  if(!self&&d>=radius)return;
  const level=self?1:Math.pow(wall,.78)*(1-(d/radius)**2)**2/(1+(ghost?.042:.13)*d*d);
  if(level<.005)return;
  const key=ghost?'hunt':e.who,previous=this.steps.get(key);
  const take=previous?(previous.take+1+Math.floor(Math.random()*4))%5:Math.floor(Math.random()*5);
  const side=previous?-previous.side:1;
  const material=surfaceAt(e);
  this.steps.set(key,{take,side,material});
  const a=this.ctx,source=a.createBufferSource(),filter=a.createBiquadFilter(),g=a.createGain(),p=a.createStereoPanner();
  source.buffer=this.boots;
  source.playbackRate.value=(ghost?.68:run?1.06:soft?.88:.94)+side*.012+(Math.random()-.5)*.045;
  filter.type='lowpass';filter.Q.value=-3;
  filter.frequency.value=(ghost?2900:soft?2100:run?7600:6200)*(.09+.91*wall)/(1+d*.095);
  g.gain.value=(ghost?.84:run?.49:soft?.125:.335)*level*(.93+Math.random()*.12);
  p.pan.value=self?side*.075:clamp(pan,-1,1);
  source.connect(filter).connect(g).connect(p).connect(this.gain);
  source.start(a.currentTime,(bank[material]*5+take)*.5,.5);
 }
 volume(prefs){
  this.prefs=prefs;
  if(!this.ctx)return;
  const now=this.ctx.currentTime;
  this.master.gain.setTargetAtTime(.62*prefs.master/100,now,.018);
  this.gain.gain.setTargetAtTime(prefs.effects/100,now,.018);
  this.ambience.gain.setTargetAtTime(prefs.ambience/100,now,.045);
 }
 environment(indoors){
  if(!this.ctx||this.indoors===indoors)return;
  this.indoors=indoors;
  this.distance.gain.setTargetAtTime(indoors?.17:1,this.ctx.currentTime,.51);
 }
 start(){
  if(this.ctx){this.ctx.resume();return}
  const a=this.ctx=new AudioContext();
  this.loadSteps();
  const bus=(output,level=0)=>{
   const node=a.createGain();node.gain.value=level;node.connect(output);return node;
  };
  this.master=bus(a.destination);this.gain=bus(this.master);
  this.ambience=bus(this.master);this.distance=bus(this.ambience,1);
  this.volume(this.prefs??{master:85,effects:90,ambience:55});
  this.noise=a.createBuffer(1,a.sampleRate*4,a.sampleRate);
  const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  // Independent, slowly rising and falling washes of water. No continuous tone.
  for(const [pan,cut,depth,speed] of [[-.58,245,.096,.117],[.43,420,.058,.164],[.07,1020,.016,.229]]){
   const waves=a.createBufferSource(),filter=a.createBiquadFilter(),stereo=a.createStereoPanner();
   waves.buffer=this.noise;waves.loop=true;waves.playbackRate.value=.75+speed;
   filter.type='lowpass';filter.frequency.value=cut;filter.Q.value=-3;
   stereo.pan.value=pan;stereo.connect(this.distance);
   const env=bus(stereo,depth*.62);
   const lfo=a.createOscillator(),breath=a.createOscillator();
   lfo.frequency.value=speed;breath.frequency.value=speed*.36;
   lfo.connect(bus(env.gain,depth*.36));breath.connect(bus(env.gain,depth*.24));
   waves.connect(filter);filter.connect(env);
   waves.start(0,speed*7);lfo.start();breath.start();
  }
 }
 source(freq,delay,length,volume,pan,loop=false,filter=1000,end=0){
  const a=this.ctx;if(!a)return;
  const t=a.currentTime+delay,node=freq?a.createOscillator():a.createBufferSource();
  const g=a.createGain(),f=a.createBiquadFilter(),p=a.createStereoPanner();
  p.pan.value=clamp(pan,-1,1);
  if(freq){node.frequency.setValueAtTime(freq,t);if(end)node.frequency.exponentialRampToValueAtTime(end,t+length)}
  else{node.buffer=this.noise;node.loop=true}
  f.frequency.value=filter;f.type=freq?'lowpass':'bandpass';f.Q.value=.8;
  node.connect(f);f.connect(g);g.connect(p);p.connect(this.gain);
  if(loop)g.gain.value=volume;
  else{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume,t+Math.min(.04,length/5));g.gain.exponentialRampToValueAtTime(.0001,t+length)}
  node.start(t);if(!loop)node.stop(t+length+.01);
  return g.gain;
 }
 play(e,me,state){
  if(!this.ctx||!me)return;
  let dx=e.x-me.x,dz=e.z-me.z,d=dist(e,me),pan=(dx*Math.cos(me.yaw)-dz*Math.sin(me.yaw))/Math.max(1,d);
  let wall=state&&(e.who==null||e.who!==me.id)?acoustic(state,me,e):1;
  if(e.k==='slam'||e.k==='unlatch'){wall=Math.max(.56,wall);d=Math.min(d,6.1)}
  const radius=reach[e.k];
  let gain=Math.sqrt(wall)*Math.min(1,2.7/(d+.6));
  if(radius){
   const range=radius*(.54+.46*wall);
   if(d>=range)return;
   gain=wall*(1-(d/range)**2)**2/(1+.14*d*d);
   if(gain<.006)return;
  }
  const hit=(f,time,len,v,cut=1200,drop=0)=>this.source(f,time,len,v*gain,pan,false,cut*(.29+.71*wall),drop);
  switch(e.k){
   case 'glass':for(const n of [0,.16]){hit(1250,n,.43,.22,2400);hit(923,n,.21,.25);hit(0,n,.09,.43,2900)}break;
   case 'clink':for(const n of [0,.128,.2]){hit(465,n,.39,.37);hit(1030,n,.12,.17);hit(0,n,.145,.49,1877)}break;
   case 'hinge':hit(164,0,.68,.26,900,326);hit(0,.01,.58,.41,391);hit(776,.06,.36,.078,1240,260);break;
   case 'power':hit(61,.1,.86,.54);hit(0,.04,.16,.78,410);break;
   case 'knock': for(let n of e.double?[0,.18]:[0]){hit(114,n,.38,.68,500,46);hit(0,n,.22,.92,511);hit(259,n+.04,.18,.18)}break;
   case 'step':case 'walk':
    if(this.boots)this.footfall(e,me,wall,d,pan);
    else if(e.k==='step'){hit(82,0,.29,.53,450,29);hit(0,.03,.29,.56,420)}
    else{hit(0,0,.23,.24,345);hit(62,0,.12,.21)}
    break;
   case 'click':hit(0,0,.14,.42,2350);hit(372,.02,.065,.17);break;
   case 'tonic':
    for(const n of [.36,.76]){
     hit(0,n,.23,.095,2100);hit(490,n+.04,.12,.026,1450,270);
     hit(0,n+.21,.06,.15,3350);
    }
    hit(690,1.08,.067,.067,2530,480);
    for(let i=0;i<10;i++){
     const n=1.69+i*.049;
     hit(0,n,.059,.11,3900);hit(1030+i%3*192,n,.05,.024,3150);
    }
    hit(0,2.29,.21,.16,545);hit(129,2.31,.13,.06,670,77);break;
   case 'pour':for(let i=0;i<12;i++)hit(0,.27+i*.049,.14,.12-.005*i,2600+Math.random()*1800);break;
   case 'static':hit(0,0,1.55,.32,1800);hit(890,0,.09,.15);break;
   case 'answer':for(const i of [0,1,2]){hit(112+i*28,.47+i*.26,.46,.34,900,53);hit(343+i*48,.48+i*.26,.44,.13,600,114);hit(0,.46+i*.26,.4,.42,658+i*190)}break;
   case 'sing': [264,225,176].forEach((f,i)=>{hit(f,i*.42,1.2,.3,500,f-6);hit(f*2.02,i*.42,1,.08)});break;
   case 'slam':hit(0,0,.64,1.2,342);hit(90,0,1,1.3,300,25);hit(0,.25,.14,.8,2111);break;
   case 'inhale':
    hit(0,0,2.9,.94,530);hit(75,0,2.9,.76,580,32);
    for(let i=0;i<4;i++){hit(0,i*.68,.66,.54+i*.08,1080-i*112);hit(190-i*16,i*.68,.53,.27,580,65)}
    break;
   case 'release':hit(0,0,.44,.74,710);hit(141,0,.57,.49,600,46);break;
   case 'pencil':
    for(let i=0;i<12;i++){
     hit(0,i*.16,.105+.032*(i%3),.28,2890+i%3*340);
     hit(1144+i*43,i*.16,.081,.071,2400,712);
    }
    hit(0,2,.09,.26,590);break;
   case 'buzz':hit(0,0,.17,.13,2380);hit(92,0,.21,.076,490,46);break;
   case 'unlatch':
    hit(0,0,.23,.95,1820);hit(332,0,.28,.66,1550,137);
    hit(0,.18,.51,.73,780);hit(0,.63,.24,1.05,1250);
    hit(176,.64,.44,.74,1000,79);hit(676,.65,.58,.21,1800);break;
   case 'breath':case 'death':hit(0,0,2.2,1,1020);hit(188,0,2.3,.4,600,32);hit(196,.1,1.8,.33,450,36);break;
   case 'burn':case 'smoke':case 'scratch':for(let i=0;i<6;i++)hit(0,.15*i,.25,.4,600+Math.random()*2800);break;
   case 'beep':hit(1120,0,.11,.13);break;
  }
 }
}

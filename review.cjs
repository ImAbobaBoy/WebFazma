// Local visual fixtures, never served to players.
const {chromium}=require('playwright'),path=require('path');
process.env.PORT='18624';require('./server.cjs');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--enable-gpu']});
 const p=await browser.newPage({viewport:{width:1160,height:752},deviceScaleFactor:.85});
 let errors=0;
 p.on('pageerror',e=>{errors++;console.log(e.message)});
 p.on('console',m=>{if(m.type()==='error'){errors++;console.log(m.text().slice(-1100))}});
 await p.goto('http://127.0.0.1:18624/health');
 await p.evaluate(async()=>{
  const {World}=await import('/world.mjs'),{createGame,tick,act,spawns,rooms,interference}=await import('/logic.mjs'),{device}=await import('/instruments.mjs');
  document.body.innerHTML='<link rel="stylesheet" href="/ui.css"><canvas id="view"></canvas><div id="weather"></div><canvas id="device" width="920" height="780"></canvas>';
  const w=new World(document.querySelector('#view'));
  const game=createGame([{name:'QA',id:'a'}],2,0),s=game.s,p=s.players.a;
  p.tool=0;s.items[0].on=true;
  const draw=(x,z,toX,toZ,toY=1.22,light=true,focus=false,tool=0)=>{
   s.power=light;s.lights.fill(light);s.t+=.025;
   Object.assign(p,{x,z,yaw:Math.atan2(x-toX,z-toZ),pitch:Math.atan2(toY-1.63,Math.hypot(x-toX,z-toZ)),focus,tool});
   p.slots[0]=tool;s.items[tool].on=true;
   w.draw(s,p,'a',s.t);
   document.querySelector('#device').hidden=focus;
   document.querySelector('#weather').className=tool===3?'camera'+(interference(s,p)?' dropout':''):'';
   device(document.querySelector('#device'),s,p,s.t);
  };
  window.qa={draw,game,s,p,act,tick,spawns};
 });
 const shot=async(name,args)=>{
  await p.evaluate(args=>window.qa.draw(...args),args);
  await p.screenshot({path:path.join(__dirname,'proof-'+name+'.jpg'),quality:96});console.log(name);
 };
 await shot('exposure',[12.7,-7.12,12.7,-8.12,1.45,false,false,3]);
 await shot('pump-pass',[-10.89,-11.2,-13,-11.2,1.16]);
 for(const [name,...args] of [
  ['sign',7.61,-15.82,8.17,-16.75,2.13,false],['slots',3.3,-16.27,1.03,-17.21,1.62],['hall',0,3.8,0,-6,1.76],['gallery',-5.8,-7.41,6,-7.41,1.5],['turbines',3.3,-9.6,4.45,-13.6,1.55],['pump',-8.67,-7.32,-12.5,-8.25,1.35],
  ['archive',-1.95,-2.62,-6.11,-3.18,1.33],['lab',-4.1,-9.27,-3.9,-12.45,1.33],['kitchen',10.36,-4.24,13.61,-6.89,1.14],['radio',-3.1,3.42,-3.29,.5,1.22],['workshop',5.75,2.1,3.48,-1.34,1.32]
 ])await shot(name,args);
 await p.evaluate(()=>{
  const {s}=qa;
  for(let i=0;i<11;i++){
   const j=i<6?i:i-6;
   Object.assign(s.items[i],{x:(j-(i<6?2.5:2))*.76,z:i<6?-8.07:-7.05,y:0,yaw:0,setup:i===5,state:'floor',on:true,level:3});
  }
 });
 await shot('gear',[0,-5.43,0,-7.42,0,true,false,0]);
 await p.evaluate(()=>{
  const {s,game,p,act}=qa;
  s.items.forEach(o=>o.state='spent');
  p.slots=[5,0,2,-1];Object.assign(p,{x:-3.85,z:3.58,yaw:0,pitch:-.93,slot:0,tool:5});
  s.items[5].state='hand';act(game,'a',{a:'place'});
  if(!s.items[5].setup)throw Error('placed book is not open');
 });
 const book=[-3.85,3.58,-3.85,2.365,.08,false];
 await shot('empty',book);
 await p.evaluate(()=>{
  const {s,game,tick}=qa;s.entered=true;game.g={x:-3.65,z:2.55};game.linger=game.attempt=game.swap=game.pulse=999;
  game.action=0;
  for(let i=0;i<1400&&!s.items[5].written;i++)tick(game,.05);
  if(!s.items[5].written)throw Error('no writing');
  for(let i=0;i<45;i++)tick(game,.05);
 });
 await shot('ink',book);await shot('focus',[...book,true]);
 await p.evaluate(()=>{
  const {game,s,p,tick}=qa;
  p.san=0;game.attempt=0;
  for(let i=0;i<1000&&!s.hunt;i++)tick(game,.05);
  if(!s.hunt)throw Error('no hunt');
 });
 await shot('flicker',[...book,false,2]);
 await shot('noise',[...book,false,3]);
 await p.evaluate(()=>{for(let i=0;i<11;i++)qa.tick(qa.game,.05)});
 await shot('recover',[...book,false,2]);
 await p.evaluate(()=>{const {s}=qa;s.t=s.hunt.start+3.68;s.ghost={x:-3.67,z:1.55,yaw:0}});
 await shot('hunt',[-3.61,3.8,-3.67,1.55,1.22,true]);
 await p.evaluate(()=>{const {s}=qa;s.t+=.25;s.ghost.z+=.34});
 await shot('hunt-step',[-3.61,3.8,-3.67,1.55,1.22,true]);
 await browser.close();process.exit(errors?1:0);
})().catch(err=>{console.error(err);process.exit(1)});

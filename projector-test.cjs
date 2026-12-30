const {launch,testPage}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
const site=process.argv.find(v=>/^https?:/.test(v));
if(!site){process.env.PORT='18649';require('./server.cjs')}
(async()=>{
 const browser=await launch(site?['--no-proxy-server']:[]);
 const p=await testPage(browser);
 try{
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||/l-96|WebGL:|GL_INVALID/.test(m.text())){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('game=createGame(net.list)','game=createGame(net.list,0,6)')+`
  window.takeInstrument=(i)=>{
   const item=s.items[i],eye=1.63;
   Object.assign(me,{x:item.x,z:s.table.z+s.table.d/2+.63,yaw:0,pitch:Math.atan2(item.y+.09-eye,s.table.z+s.table.d/2+.63-item.z)});
   window.advance(50,true);
  };
  window.ready=()=>!!world.projector.asset;
  window.pick=()=>{
   actHere('interact');if(me.tool!==6)throw Error('pickup');
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-1.08});motion();
   window.advance(100,true);game.linger=game.swap=game.pulse=game.action=Infinity;
  };
  window.state=()=>{
   const o=s.items[6],g=world.objects.get('6:'+o.setup),m=g?.children[0],grid=g?.children[2];
   return [o.state,o.setup,!!world.projector.active,m?.material.uniforms.level.value,grid?.visible?grid.count:0];
  };
  window.fail=()=>{s.manifest={...s.items[6],end:s.t+2.65}};
  window.closeUp=()=>{
   const o=s.items[6];
   Object.assign(me,{x:o.x,z:o.z+.65,yaw:0,pitch:-.87,crouch:true});motion();
   keys.focus=true;
   for(let j=0;j<4;j++)window.advance(100,true);
  };
  window.profile=()=>{
   const o=s.items[6];
   Object.assign(me,{x:o.x-.16,z:o.z+1.47,yaw:-.108,pitch:-.5,crouch:true});motion();
   keys.focus=true;
   for(let j=0;j<4;j++)window.advance(100,true);
  };
  window.look=()=>{
   keys.focus=false;
   const o=s.items[6];Object.assign(me,{x:o.x,z:o.z+.87,yaw:0,pitch:-.71,crouch:true});motion();
   for(let j=0;j<4;j++)window.advance(100,true);
  };
  window.passage=()=>{
   const o=s.items[6];
   Object.assign(me,{x:o.x,z:o.z+2.45,yaw:0,pitch:-.24,crouch:false});motion();
   Object.assign(game.g,{x:o.x-1.08,z:o.z-.9});
   game.target={x:o.x+1.12,z:o.z-.9};
   game.inBeam=false;game.pathAt=game.nextDots=0;
   const rnd=Math.random;
   try{Math.random=()=>.05;window.advance(25,true)}
   finally{Math.random=rnd}
   for(let i=0;i<5;i++)window.advance(100,true);
   return world.dots.visible&&world.dots.position.x===game.g.x;
  };
  window.testWall=()=>{
   const o=s.items[6];
   Object.assign(o,{x:1.9,z:2.2,yaw:0,at:s.t});
   Object.assign(s.doors[1],{at:0,to:0});window.advance(200,true);
   const closed=window.state()[4];
   Object.assign(s.doors[1],{at:1,to:1});window.advance(200,true);
   return [closed,window.state()[4]];
  };
  window.peer=()=>{
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-.12,crouch:false});motion();
   const o=s.items[6];o.state='hand';o.setup=false;
   s.players.friend={...me,id:'friend',z:me.z-1.42,yaw:Math.PI,tool:6,slot:0,slots:[6,-1,-1,-1]};
   for(let j=0;j<4;j++)window.advance(100,true);
   return world.people.get('friend').userData.projector.visible;
  };
  window.videoGLError=()=>world.r.getContext().getError();
`});
 });
 await p.addInitScript(()=>{
  const native=window.setInterval, frames=[];
  let now=125,step;
  window.setInterval=(cb,ms,...a)=>{if(ms===25){step=cb;return 0}return native(cb,ms,...a)};
  window.requestAnimationFrame=cb=>frames.push(cb);
  Object.defineProperty(performance,'now',{value:()=>now});
  window.advance=(ms,draw)=>{for(let i=0;i<ms;i+=25){now+=25;step?.()}if(draw)frames.splice(0).forEach(cb=>cb(now))};
 });
 await p.goto(site||'http://127.0.0.1:18649/');
 await p.click('#solo');await p.waitForFunction(()=>window.ready(),null,{polling:100});
 const shot=async(name,dt=50,full=false)=>{
  const v=await p.evaluate(dt=>{window.advance(dt,true);return window.state()},dt);
  console.log(name,v);
  const clip=name==='profile'?{x:620,y:269,width:680,height:542}:full?{x:410,y:139,width:1100,height:840}:{x:940,y:300,width:980,height:780};
  await p.screenshot({path:path.join(__dirname,'projector-'+name+'.jpg'),quality:98,clip});
  return v;
 };
 await p.evaluate(()=>window.takeInstrument(6));
 assert.deepEqual(await shot('table',100,true),['table',false,false,0,0]);
 await p.evaluate(()=>window.pick());
 assert((await shot('held',150))[2]);
 await p.keyboard.press('f');
 const on=await shot('grid',300,true);
 assert.equal(on[3],1);assert(on[4]>250);
 await p.evaluate(()=>window.profile());await shot('profile',100,true);
 await p.evaluate(()=>window.closeUp());await shot('detail',150,true);
 await p.evaluate(()=>window.look());await shot('on',100,true);
 await p.evaluate(()=>window.fail());
 assert.deepEqual(await shot('fault',50,true),['floor',true,false,0,0]);
 assert.equal((await shot('restored',2950,true))[3],1);
 await p.keyboard.press('e');assert((await shot('pickup',150))[2]);
 await p.keyboard.press('g');
 assert.deepEqual(await shot('drop',500,true),['floor',false,false,0,0]);
 await p.keyboard.press('e');await p.evaluate(()=>window.advance(100,true));
 await p.keyboard.press('f');
 await p.evaluate(()=>window.advance(150,true));
 assert(await p.evaluate(()=>window.passage()));
 await shot('silhouette',120,true);
 const [closed,opened]=await p.evaluate(()=>window.testWall());
 console.log('spot counts',closed,opened);
 assert(closed>0&&closed<opened);
 assert(await p.evaluate(()=>window.peer()));await shot('peer',200,true);
 assert.equal(await p.evaluate(()=>window.videoGLError()),0);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().then(()=>process.exit()).catch(e=>{console.error(e.stack);process.exit(1)});

const {launch,testPage}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
const site=process.argv.find(v=>/^https?:/.test(v));
if(!site){process.env.PORT='18629';require('./server.cjs')}
(async()=>{
 const browser=await launch(site?['--no-proxy-server']:[]);
 const p=await testPage(browser);
 try{
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||/v-124|WebGL:|GL_INVALID/.test(m.text())){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('game=createGame(net.list)','game=createGame(net.list,0,6)')+`
  window.takeInstrument=(i)=>{
   const item=s.items[i],eye=1.63;
   Object.assign(me,{x:item.x,z:s.table.z+s.table.d/2+.63,yaw:0,pitch:Math.atan2(item.y+.09-eye,s.table.z+s.table.d/2+.63-item.z)});
   window.advance(50,true);
  };
  window.pick=()=>{actHere('interact');if(me.tool!==3)throw Error('pickup');
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-.13});motion();
   Object.assign(game.g,{x:4.15,z:-12.25});game.target={...game.g};
   window.advance(100,true);game.linger=game.swap=game.pulse=game.action=Infinity;
  };
  window.placed=()=>world.objects.get('3:true')?.children[0].material.uniforms.signal.value;
  window.turn=()=>{me.yaw+=.63;motion()};
  window.outside=()=>{Object.assign(me,{x:0,z:7.78,yaw:0,pitch:0});motion()};
  window.live=()=>feed===3&&!world.video.active;
  window.videoGLError=()=>world.r.getContext().getError();
  window.ready=()=>!!world.video.asset;
  window.values=()=>{
   const u=world.video.hand.material.uniforms;
   return [u.level.value,u.fold.value,u.signal.value,document.getElementById('device').hidden];
  };
  window.fail=()=>{s.manifest={...me,end:s.t+2.65}};
  window.floor=()=>{me.pitch=-.27;me.focus=false;me.z-=.32;motion()};
  window.reverse=()=>{
   const item=s.items[3],angle=item.yaw+.55;
   me.x=item.x-.64*Math.sin(angle);me.z=item.z-.64*Math.cos(angle);
   me.yaw=angle+Math.PI;me.pitch=-.16;me.focus=true;me.crouch=true;motion();
  };
  window.peer=()=>{
   const item=s.items[3];
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-.12,crouch:false});motion();
   item.state='hand';
   s.players.friend={...me,id:'friend',z:me.z-1.42,yaw:Math.PI,tool:3,slot:0,slots:[3,-1,-1,-1]};
   window.advance(350,true);
   return world.people.get('friend').userData.video.visible;
  };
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
 await p.goto(site||'http://127.0.0.1:18629/');
 await p.click('#solo');await p.waitForFunction(()=>window.ready(),null,{polling:100});
 const shot=async(name,dt=50,full=false)=>{
  const v=await p.evaluate(dt=>{window.advance(dt,true);return window.values()},dt);
  console.log(name,v);
  const clip=full?{x:520,y:190,width:880,height:780}:{x:944,y:404,width:976,height:676};
  await p.screenshot({path:path.join(__dirname,'v124-'+name+'.jpg'),quality:98,clip});
  return v;
 };
 await p.evaluate(()=>window.takeInstrument(3));await shot('table',100,true);
 await p.evaluate(()=>window.pick());
 const off=await shot('off',300);
 assert.deepEqual(off,[0,Math.PI/2,0,true]);
 const toggle=async()=>{await p.mouse.down({button:'right'});await p.mouse.up({button:'right'})};
 await toggle();
 const moving=await shot('hinge',100);
 assert(moving[1]>.09&&moving[1]<off[1]);
 for(let i=0;i<4;i++)await p.evaluate(()=>window.advance(65,true));
 const on=await shot('on',100);
 assert(on[0]===1&&Math.abs(on[1]-.082)<1e-6&&on[2]===1&&on[3]);
 await p.evaluate(()=>window.turn());await shot('turned',100,true);
 await p.evaluate(()=>window.fail());
 const fail=await shot('fail');assert.equal(fail[2],0);assert.equal(fail[1],on[1]);
 await p.evaluate(()=>{window.advance(3000,true);window.turn();});
 await toggle();await p.evaluate(()=>{for(let i=0;i<5;i++)window.advance(100,true)});
 assert.deepEqual(await p.evaluate(()=>window.values()),off);
 await p.keyboard.press('f');await p.evaluate(()=>window.floor());
 await shot('tripod',350,true);
 assert.equal(await p.evaluate(()=>window.placed()),1);
 await p.evaluate(()=>{window.reverse();window.advance(100,true)});await shot('front',100,true);
 await p.evaluate(()=>window.outside());await p.keyboard.press('m');await shot('feed',250,true);
 assert(await p.evaluate(()=>window.live()));
 await p.keyboard.press('m');
 assert(await p.evaluate(()=>window.peer()));await shot('peer',200,true);
 assert.equal(await p.evaluate(()=>window.videoGLError()),0);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().then(()=>process.exit()).catch(e=>{console.error(e.stack);process.exit(1)});

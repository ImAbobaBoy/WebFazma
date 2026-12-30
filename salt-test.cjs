const {launch,testPage}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
const site=process.argv.find(v=>/^https?:/.test(v));
if(!site){process.env.PORT='18653';require('./server.cjs')}
(async()=>{
 const browser=await launch(site?['--no-proxy-server']:[]);
 const p=await testPage(browser);
 try{
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||/salt|WebGL:|GL_INVALID/.test(m.text())){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('game=createGame(net.list)','game=createGame(net.list,0,6)')+`
  window.takeInstrument=(i)=>{
   const item=s.items[i],eye=1.63;
   Object.assign(me,{x:item.x,z:s.table.z+s.table.d/2+.63,yaw:0,pitch:Math.atan2(item.y+.09-eye,s.table.z+s.table.d/2+.63-item.z)});
   window.advance(50,true);
  };
  window.ready=()=>!!world.salt.asset;
  window.pick=()=>{
   actHere('interact');if(me.tool!==9)throw Error('pickup');
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-1.08});motion();
   window.advance(100,true);game.linger=game.swap=game.pulse=game.action=Infinity;
  };
  window.state=()=>{
   const o=s.items[9],jar=world.salt.hand,trail=world.objects.get('salt:9');
   const peer=world.people.get('friend')?.userData.salt;
   return [o.state,!!o.spill,!!world.salt.active,jar.material.uniforms.level.value,
    trail?.children.filter(m=>m.visible).length||0,peer?.children[0].material.uniforms.level.value];
  };
  window.peer=()=>{
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-.12,crouch:false});motion();
   s.items[9].state='hand';
   s.players.friend={...me,id:'friend',z:me.z-1.42,yaw:Math.PI,tool:9,slot:0,slots:[9,-1,-1,-1]};
   me.slots=[-1,-1,-1,-1];me.tool=-1;
  };
  window.crossTrail=()=>{
   const o=s.items[9].spill;
   Object.assign(game.g,{x:o.x,z:o.z});
   window.advance(25,true);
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
 await p.goto(site||'http://127.0.0.1:18653/');
 await p.click('#solo');await p.waitForFunction(()=>window.ready(),null,{polling:100});
 const shot=async(name,dt=50,full=false)=>{
  const v=await p.evaluate(dt=>{window.advance(dt,true);return window.state()},dt);
  console.log(name,v);
  const clip=name==='pour'?{x:810,y:0,width:1110,height:1080}:full?{x:600,y:235,width:720,height:610}:{x:1120,y:405,width:800,height:675};
  await p.screenshot({path:path.join(__dirname,'salt-'+name+'.jpg'),quality:98,clip});
  return v;
 };

 await p.evaluate(()=>window.takeInstrument(9));
 assert.equal((await shot('table',100,true))[0],'table');
 await p.evaluate(()=>window.pick());
 assert.deepEqual((await shot('held',150)).slice(0,4),['hand',false,true,1]);
 await p.keyboard.press('f');
 const v=await shot('pour',550);
 assert(v[1]&&v[3]>0&&v[3]<1);
 assert.deepEqual((await shot('empty',800)).slice(0,5),['hand',true,true,0,3]);
 await p.keyboard.press('g');
 assert.equal((await shot('drop',500,true))[0],'floor');
 await p.evaluate(()=>window.crossTrail());
 assert.equal((await shot('broken',50,true))[4],2);
 await p.evaluate(()=>window.peer());
 assert.equal((await shot('peer',150,true))[5],0);
 assert.equal(await p.evaluate(()=>window.videoGLError()),0);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().then(()=>process.exit()).catch(e=>{console.error(e.stack);process.exit(1)});

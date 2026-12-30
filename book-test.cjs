const {launch,testPage}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
const site=process.argv.find(v=>/^https?:/.test(v));
if(!site){process.env.PORT='18645';require('./server.cjs')}
(async()=>{
 const browser=await launch(site?['--no-proxy-server']:[]);
 const p=await testPage(browser);
 try{
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||/folio|WebGL:|GL_INVALID/.test(m.text())){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('game=createGame(net.list)','game=createGame(net.list,2,6)')+`
  window.takeInstrument=(i)=>{
   const item=s.items[i],eye=1.63;
   Object.assign(me,{x:item.x,z:s.table.z+s.table.d/2+.63,yaw:0,pitch:Math.atan2(item.y+.09-eye,s.table.z+s.table.d/2+.63-item.z)});
   window.advance(50,true);
  };
  window.ready=()=>!!world.book.asset;
  window.pick=()=>{
   actHere('interact');if(me.tool!==5)throw Error('pickup');
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-1.08});motion();
   window.advance(100,true);game.linger=game.swap=game.pulse=game.action=Infinity;
  };
  window.state=()=>{
   const o=s.items[5],g=world.objects.get('5:'+o.setup),m=g?.children[0];
   return [o.state,o.setup,!!o.written,!!world.book.active,
    !!(g?.visible&&m.geometry===world.book.asset.geometry[+o.setup]),m?.material.uniforms.level.value];
  };
  window.write=()=>{
   const o=s.items[5];Object.assign(game.g,{x:o.x,z:o.z});
   game.target={...game.g};
   window.advance(6100,true);
   const rnd=Math.random;
   try{Math.random=()=>.99999;game.action=0;window.advance(25,true)}
   finally{Math.random=rnd;game.action=Infinity}
   if(!o.written)throw Error('No ghost ink, action '+game.work);
  };
  window.look=()=>{
   const o=s.items[5];me.x=o.x;me.z=o.z+.31;me.yaw=0;
   me.pitch=-1.24;me.crouch=true;motion();
   for(let j=0;j<4;j++)window.advance(100,true);
  };
  window.angle=()=>{
   const o=s.items[5];
   Object.assign(me,{x:o.x+.34,z:o.z+.65,yaw:.48,pitch:-.9});
   motion();
  };
  window.peer=()=>{
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-.12,crouch:false});motion();
   const o=s.items[5];o.state='hand';o.setup=false;
   s.players.friend={...me,id:'friend',z:me.z-1.42,yaw:Math.PI,tool:5,slot:0,slots:[5,-1,-1,-1]};
   for(let j=0;j<4;j++)window.advance(100,true);
   return world.people.get('friend').userData.folio.visible;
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
 await p.goto(site||'http://127.0.0.1:18645/');
 await p.click('#solo');await p.waitForFunction(()=>window.ready(),null,{polling:100});
 const shot=async(name,dt=50,full=false)=>{
  const v=await p.evaluate(dt=>{window.advance(dt,true);return window.state()},dt);
  console.log(name,v);
  const clip=full?{x:410,y:139,width:1100,height:840}:{x:940,y:300,width:980,height:780};
  await p.screenshot({path:path.join(__dirname,'folio-'+name+'.jpg'),quality:98,clip});
  return v;
 };
 await p.evaluate(()=>window.takeInstrument(5));
 assert.deepEqual(await shot('table',100,true),['table',false,false,false,true,0]);
 await p.evaluate(()=>window.pick());
 assert((await shot('held',150))[3]);
 await p.keyboard.press('f');
 assert.deepEqual(await shot('empty',300,true),['floor',true,false,false,true,0]);
 await p.evaluate(()=>window.write());
 const progress=await shot('forming',960,true);
 assert(progress[2]&&progress[5]>.4&&progress[5]<.6);
 assert.deepEqual(await shot('ink',1200,true),['floor',true,true,false,true,1]);
 await p.evaluate(()=>window.look());await shot('near',100,true);
 await p.evaluate(()=>window.angle());await shot('angle',100,true);
 await p.evaluate(()=>window.look());
 await p.keyboard.press('e');assert((await shot('pickup',150))[3]);
 await p.keyboard.press('g');const drop=await shot('drop',500,true);
 assert.deepEqual(drop.slice(0,5),['floor',false,true,false,true]);
 await p.keyboard.press('e');await p.evaluate(()=>window.advance(100,true));
 await p.keyboard.press('f');
 assert.deepEqual(await shot('again',100,true),['floor',true,true,false,true,1]);
 assert(await p.evaluate(()=>window.peer()));await shot('peer',200,true);
 assert.equal(await p.evaluate(()=>window.videoGLError()),0);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().then(()=>process.exit()).catch(e=>{console.error(e.stack);process.exit(1)});

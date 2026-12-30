const {launch,testPage,testContext}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
const site=process.argv.find(v=>/^https?:/.test(v));
if(!site){process.env.PORT='18656';require('./server.cjs')}
async function twoPlayers(browser){
 const context=await testContext(browser,{deviceScaleFactor:.5});
 await context.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:await response.text()+`
   window.takeBundle=()=>{
    const o=s.items[8],z=s.table.z+s.table.d/2+.63;
    Object.assign(me,{x:o.x,z,yaw:0,pitch:Math.atan2(o.y+.09-1.63,z-o.z)});
    actHere('interact');return me.tool;
   };
   window.partner=()=>{
    if(!s||!world.incense.asset)return 'waiting';
    const other=Object.values(s.players).find(q=>q.id!==net.id);
    if(!other)return 'waiting';
    const group=world.people.get(other.id)?.userData.incense;
    if(!group?.visible)return s.items[8].state==='spent'&&other.smoke<=s.t?'spent':'waiting';
    return group.children[0].userData.plume?.visible?'burning':'held';
   };
  `});
 });
 const [a,b]=await Promise.all([context.newPage(),context.newPage()]);
 const url='http://127.0.0.1:18656/';
 await Promise.all([a.goto(url),b.goto(url)]);
 await a.fill('#name','Один');await a.click('#create');
 await b.fill('#name','Два');await b.fill('#code',await a.innerText('#copy b'));await b.click('#join');
 await a.waitForFunction(()=>document.querySelectorAll('#crew div').length===2);
 await a.click('#begin');
 await b.waitForFunction(()=>window.partner()!=='waiting'||document.querySelector('#modal').hidden);
 assert.equal(await a.evaluate(()=>window.takeBundle()),8);
 await b.waitForFunction(()=>window.partner()==='held');
 if(!await a.evaluate(()=>!!document.pointerLockElement))await a.mouse.click(960,540);
 await a.mouse.click(960,540);
 await b.waitForFunction(()=>window.partner()==='burning',null,{timeout:8000});
 await b.waitForFunction(()=>window.partner()==='spent',null,{timeout:9000});
 console.log('Second client received the bundle, ignition and expiry');
 await context.close();
}
(async()=>{
 const browser=await launch(site?['--no-proxy-server']:[]);
 const p=await testPage(browser);
 try{
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||/incense|WebGL:|GL_INVALID/.test(m.text())){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('game=createGame(net.list)','game=createGame(net.list,0,6)')+`
  window.takeInstrument=(i)=>{
   const item=s.items[i],eye=1.63;
   Object.assign(me,{x:item.x,z:s.table.z+s.table.d/2+.63,yaw:0,pitch:Math.atan2(item.y+.09-eye,s.table.z+s.table.d/2+.63-item.z)});
   window.advance(50,true);
  };
  window.ready=()=>!!world.incense.asset;
  window.pick=()=>{
   actHere('interact');if(me.tool!==8)throw Error('pickup');
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-1.08});motion();
   window.advance(100,true);game.linger=game.swap=game.pulse=game.action=Infinity;
  };
  window.state=()=>{
   const o=s.items[8],kit=world.incense,mesh=kit.hand;
   const peer=world.people.get('friend')?.userData.incense;
   return [o.state,!!kit.active,mesh.material.uniforms.level.value,
    !!(kit.active&&mesh.userData.plume?.visible),!!(peer?.visible&&peer.children[0].userData.plume?.visible)];
  };
  window.peer=()=>{
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-.12,crouch:false});motion();
   s.players.friend={...me,id:'friend',z:me.z-1.42,yaw:Math.PI};
   s.players[net.id].smoke=me.smoke=0;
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
 await p.goto(site||'http://127.0.0.1:18656/');
 await p.click('#solo');await p.waitForFunction(()=>window.ready(),null,{polling:100});
 const shot=async(name,dt=50,full=false)=>{
  const v=await p.evaluate(dt=>{window.advance(dt,true);return window.state()},dt);
  console.log(name,v);
  const clip=full?{x:460,y:210,width:880,height:705}:{x:1130,y:name==='held'?310:40,width:790,height:name==='held'?770:1040};
  await p.screenshot({path:path.join(__dirname,'incense-'+name+'.jpg'),quality:98,clip});
  return v;
 };


 await p.evaluate(()=>window.takeInstrument(8));
 assert.equal((await shot('table',100,true))[0],'table');
 await p.evaluate(()=>window.pick());
 assert.deepEqual((await shot('held',150)).slice(0,4),['hand',true,0,false]);
 await p.keyboard.press('g');
 assert.equal((await shot('drop',500,true))[0],'floor');
 await p.keyboard.press('e');
 await p.evaluate(()=>window.advance(100,true));
 if(!await p.evaluate(()=>!!document.pointerLockElement))await p.mouse.click(960,540);
 await p.mouse.click(960,540);
 const lit=await shot('lit',480);
 assert(lit[0]==='spent'&&lit[1]&&lit[2]>0&&lit[3]);
 const burn=await shot('burn',2130);
 assert(burn[2]>.5&&burn[2]<.6);
 await shot('ash',1920);
 await p.evaluate(()=>window.peer());
 assert.equal((await shot('peer',60,true))[4],true);
 assert.deepEqual((await shot('spent',600,true)).slice(3),[false,false]);
 assert.equal(await p.evaluate(()=>window.videoGLError()),0);
 assert.deepEqual(errors,[]);
 if(!site){await p.close();await twoPlayers(browser)}
 }finally{await browser.close()}
})().then(()=>process.exit()).catch(e=>{console.error(e.stack);process.exit(1)});

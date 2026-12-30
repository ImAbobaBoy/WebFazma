const {launch,testPage,testContext}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
const site=process.argv.find(v=>/^https?:/.test(v));
if(!site){process.env.PORT='18658';require('./server.cjs')}
async function twoPlayers(browser){
 const context=await testContext(browser,{deviceScaleFactor:.5});
 await context.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:await response.text()+`
   window.takeBottle=()=>{
    const o=s.items[10],z=s.table.z+s.table.d/2+.63;
    Object.assign(me,{x:o.x,z,yaw:0,pitch:Math.atan2(o.y+.09-1.63,z-o.z)});
    s.players[net.id].san=35;actHere('interact');return me.tool;
   };
   window.partner=()=>{
    if(!s||!world.tonic.asset)return 'waiting';
    const other=Object.values(s.players).find(q=>q.id!==net.id);
    if(!other)return 'waiting';
    const group=world.people.get(other.id)?.userData.tonic;
    if(!group?.visible)return s.items[10].state==='spent'&&other.tonicUntil<=s.t?'spent':'waiting';
    return group.children[0].material.uniforms.level.value>0?'drinking':'held';
   };
  `});
 });
 const [a,b]=await Promise.all([context.newPage(),context.newPage()]);
 const url='http://127.0.0.1:18658/';
 await Promise.all([a.goto(url),b.goto(url)]);
 await a.fill('#name','Один');await a.click('#create');
 await b.fill('#name','Два');await b.fill('#code',await a.innerText('#copy b'));await b.click('#join');
 await a.waitForFunction(()=>document.querySelectorAll('#crew div').length===2,null,{polling:100});
 await a.click('#begin');
 await b.waitForFunction(()=>window.partner()!=='waiting'||document.querySelector('#modal').hidden,null,{polling:100});
 assert.equal(await a.evaluate(()=>window.takeBottle()),10);
 await b.waitForFunction(()=>window.partner()==='held',null,{polling:100});
 if(!await a.evaluate(()=>!!document.pointerLockElement))await a.mouse.click(960,540);
 await a.mouse.click(960,540);
 await b.waitForFunction(()=>window.partner()==='drinking',null,{timeout:8000,polling:100});
 await b.waitForFunction(()=>window.partner()==='spent',null,{timeout:9000,polling:100});
 console.log('Second client received the bottle, drinking and expiry');
 await context.close();
}
(async()=>{
 const browser=await launch(site?['--no-proxy-server']:[]);
 const p=await testPage(browser);
 try{
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||/tonic|WebGL:|GL_INVALID/.test(m.text())){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('game=createGame(net.list)','game=createGame(net.list,0,6)')+`
  window.takeInstrument=(i)=>{
   const item=s.items[i],eye=1.63;
   Object.assign(me,{x:item.x,z:s.table.z+s.table.d/2+.63,yaw:0,pitch:Math.atan2(item.y+.09-eye,s.table.z+s.table.d/2+.63-item.z)});
   window.advance(50,true);
  };
  window.ready=()=>!!world.tonic.asset;
  window.pick=()=>{
   actHere('interact');if(me.tool!==10)throw Error('pickup');
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-1.08});motion();
   window.advance(100,true);game.linger=game.swap=game.pulse=game.action=Infinity;
  };
  window.state=()=>{
   const o=s.items[10],kit=world.tonic,mesh=kit.hand;
   const u=mesh.material.uniforms;
   const gone=u.motion.value.slice(1).filter(m=>m.elements[0]===0&&m.elements[5]===0).length;
   return [o.state,!!kit.active,u.level.value,kit.left.visible,gone,me.san];
  };
  window.setSan=()=>s.players[net.id].san=35;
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
 await p.goto(site||'http://127.0.0.1:18658/');
 await p.click('#solo');await p.waitForFunction(()=>window.ready(),null,{polling:100});
 const shot=async(name,dt=50,full=false)=>{
  const v=await p.evaluate(dt=>{window.advance(dt,true);return window.state()},dt);
  console.log(name,v);
  const clip=full?{x:510,y:204,width:880,height:685}:name==='held'?{x:1110,y:300,width:810,height:780}:{x:384,y:60,width:1536,height:1020};
  await p.screenshot({path:path.join(__dirname,'tonic-'+name+'.jpg'),quality:98,clip});
  return v;
 };


 await p.evaluate(()=>window.takeInstrument(10));
 assert.equal((await shot('table',100,true))[0],'table');
 await p.evaluate(()=>window.pick());
 assert.deepEqual((await shot('held',150)).slice(0,4),['hand',true,0,false]);
 await p.keyboard.press('g');
 assert.equal((await shot('drop',500,true))[0],'floor');
 await p.keyboard.press('e');
 await p.evaluate(()=>{window.setSan();window.advance(100,true)});
 if(!await p.evaluate(()=>!!document.pointerLockElement))await p.mouse.click(960,540);
 await p.mouse.click(960,540);
 const turn=await shot('twist',475);
 assert(turn[0]==='spent'&&turn[1]&&turn[3]&&turn[5]>64);
 await shot('regrip',250);
 assert((await shot('open',550))[3]);
 await shot('away',150);
 assert(!(await shot('tilt',300))[3]);
 const v=await shot('pour',400);
 assert(v[4]>0&&v[4]<10);
 assert.equal((await shot('empty',325))[4],10);
 assert.equal((await shot('spent',425))[1],false);
 assert.equal(await p.evaluate(()=>window.videoGLError()),0);
 assert.deepEqual(errors,[]);
 if(!site){await p.close();await twoPlayers(browser)}
 }finally{await browser.close()}
})().then(()=>process.exit()).catch(e=>{console.error(e.stack);process.exit(1)});

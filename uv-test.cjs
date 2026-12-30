const {launch,testPage,testContext}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
const site=process.argv.find(v=>/^https?:/.test(v));
if(!site){process.env.PORT='18660';require('./server.cjs')}
async function twoPlayers(browser){
 const context=await testContext(browser,{deviceScaleFactor:.5});
 await context.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:await response.text()+`
   window.takeLight=()=>{
    const o=s.items[1],z=s.table.z+s.table.d/2+.63;
    Object.assign(me,{x:o.x,z,yaw:0,pitch:Math.atan2(o.y+.09-1.63,z-o.z)});
    actHere('interact');return me.tool;
   };
   window.partner=()=>{
    if(!s||!world.uvLamp.asset)return 'waiting';
    const other=Object.values(s.players).find(q=>q.id!==net.id);
    if(!other)return 'waiting';
    const group=world.people.get(other.id)?.userData.uvLamp;
    const item=s.items[1],prop=world.objects.get('1:false');
    if(!group?.visible)return (item.state==='floor'||item.state==='table')&&prop?.visible&&
     prop.children[0].material.uniforms.level.value===1?'placed':'waiting';
    return group.children[0].material.uniforms.level.value>0?'lit':'held';
   };
  `});
 });
 const [a,b]=await Promise.all([context.newPage(),context.newPage()]);
 const url='http://127.0.0.1:18660/';
 await Promise.all([a.goto(url),b.goto(url)]);
 await a.fill('#name','Один');await a.click('#create');
 await b.fill('#name','Два');await b.fill('#code',await a.innerText('#copy b'));await b.click('#join');
 await a.waitForFunction(()=>document.querySelectorAll('#crew div').length===2,null,{polling:100});
 await a.click('#begin');
 await b.waitForFunction(()=>window.partner()!=='waiting'||document.querySelector('#modal').hidden,null,{polling:100});
 assert.equal(await a.evaluate(()=>window.takeLight()),1);
 await b.waitForFunction(()=>window.partner()==='held',null,{polling:100});
 if(!await a.evaluate(()=>!!document.pointerLockElement))await a.mouse.click(960,540);
 await a.mouse.click(960,540);
 await b.waitForFunction(()=>window.partner()==='lit',null,{timeout:8000,polling:100});
 await a.keyboard.press('g');
 await b.waitForFunction(()=>window.partner()==='placed',null,{timeout:9000,polling:100});
 console.log('Second client saw the flashlight in hand, lit, and set down while lit');
 await context.close();
}
(async()=>{
 const browser=await launch(site?['--no-proxy-server']:[]);
 const p=await testPage(browser);
 try{
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||/uv-365|WebGL:|GL_INVALID/.test(m.text())){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('game=createGame(net.list)','game=createGame(net.list,1,6)')+`
  window.takeInstrument=(i)=>{
   const item=s.items[i],eye=1.63;
   Object.assign(me,{x:item.x,z:s.table.z+s.table.d/2+.63,yaw:0,pitch:Math.atan2(item.y+.09-eye,s.table.z+s.table.d/2+.63-item.z)});
   window.advance(50,true);
  };
  window.ready=()=>!!world.uvLamp.asset;
  window.pick=()=>{
   actHere('interact');if(me.tool!==1)throw Error('pickup');
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-1.08});motion();
   window.advance(100,true);game.linger=game.swap=game.pulse=game.action=Infinity;
  };
  window.state=()=>{
   const o=s.items[1],kit=world.uvLamp;
   const obj=world.objects.get('1:false');
   return [o.state,o.on,kit.active?kit.hand.material.uniforms.level.value:-1,world.u.uv.value,
    world.doorUV[1][0].visible,world.glassUV[1].visible,obj?.visible?obj.children[0].material.uniforms.level.value:-1];
  };
  window.mark=()=>{
   Object.assign(me,{x:-.54,z:2.58,yaw:-Math.PI/2,pitch:-.13,lamp:false});motion();
   Object.assign(s.doors[1],{at:0,to:0});
   s.marks=['door','glass'].map(surface=>({surface,index:1,uv:true,t:s.t}));
  };
  window.glass=()=>{
   Object.assign(me,{x:4.63,z:2.84,yaw:Math.PI,pitch:-.05});motion();
  };
  window.fault=()=>{s.manifest={x:me.x,z:me.z,end:s.t+2.65}};
  window.floor=()=>{
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-1.08,lamp:true});motion();
  };
  window.front=()=>{
   const item=s.items[1];
   Object.assign(me,{x:item.x-.27,z:item.z+.97,yaw:-.27,pitch:-.845,crouch:true});motion();
   keys.focus=true;
   for(let j=0;j<5;j++)window.advance(100,true);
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
 await p.goto(site||'http://127.0.0.1:18660/');
 await p.click('#solo');await p.waitForFunction(()=>window.ready(),null,{polling:100});
 const shot=async(name,dt=50,full=false)=>{
  const v=await p.evaluate(dt=>{window.advance(dt,true);return window.state()},dt);
  console.log(name,v);
  const clip=full?{x:524,y:202,width:880,height:685}:{x:1100,y:300,width:820,height:780};
  await p.screenshot({path:path.join(__dirname,'uv-'+name+'.jpg'),quality:98,clip});
  return v;
 };


 await p.evaluate(()=>window.takeInstrument(1));
 assert.equal((await shot('table',100,true))[6],0);
 await p.evaluate(()=>window.pick());
 assert.deepEqual((await shot('held',150)).slice(0,4),['hand',false,0,0]);
 if(!await p.evaluate(()=>!!document.pointerLockElement))await p.mouse.click(960,540);
 const toggle=()=>p.mouse.click(960,540);
 await toggle();
 assert.deepEqual((await shot('on',475)).slice(0,4),['hand',true,1,1]);
 await p.evaluate(()=>window.mark());
 assert((await shot('door',200,true))[4]);
 await p.evaluate(()=>window.fault());
 assert.deepEqual((await shot('fault',50,true)).slice(1,5),[true,0,0,false]);
 await p.evaluate(()=>window.glass());
 assert((await shot('glass',2950,true))[5]);
 await toggle();
 assert.deepEqual((await shot('off',450,true)).slice(2,6),[0,0,false,false]);
 await p.evaluate(()=>window.floor());
 await toggle();await p.evaluate(()=>window.advance(450,true));
 await p.keyboard.press('g');
 assert.equal((await shot('drop',500,true))[6],1);
 await p.evaluate(()=>window.front());
 assert.equal((await shot('lens',100,true))[6],1);
 assert.equal(await p.evaluate(()=>window.videoGLError()),0);
 assert.deepEqual(errors,[]);
 if(!site){await p.close();await twoPlayers(browser)}
 }finally{await browser.close()}
})().then(()=>process.exit()).catch(e=>{console.error(e.stack);process.exit(1)});

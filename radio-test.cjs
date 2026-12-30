const {launch,testPage}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
process.env.PORT='18624';require('./server.cjs');
(async()=>{
 const browser=await launch();
 const p=await testPage(browser);
 try{
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('tr-204')){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('game=createGame(net.list)','game=createGame(net.list,0,6)')+`
  window.takeInstrument=(i)=>{
   const item=s.items[i],eye=1.63;
   Object.assign(me,{x:item.x,z:s.table.z+s.table.d/2+.63,yaw:0,pitch:Math.atan2(item.y+.09-eye,s.table.z+s.table.d/2+.63-item.z)});
   window.advance(50,true);
  };
  window.pick=()=>{actHere('interact');if(me.tool!==4)throw Error('pickup');
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-.42});motion();
   Object.assign(game.g,{x:4.15,z:-12.25});game.target={...game.g};
   window.advance(100,true);game.linger=game.swap=game.pulse=game.action=Infinity;
  };
  window.scan=()=>[me.radio>s.t,me.answer>s.t,s.events.some(e=>e.k==='answer')];
  window.ready=()=>!!world.receiver.asset;
  window.values=()=>{
   const u=world.receiver.hand.material.uniforms;
   return [u.level.value,u.needle.value,u.reply.value,document.getElementById('device').hidden];
  };
  window.fail=()=>{s.manifest={...me,end:s.t+2.65}};
  window.floor=()=>{me.pitch=-.82;me.focus=false;me.crouch=true;me.z-=.48;motion()};
  window.reverse=()=>{const item=s.items[4];me.z=item.z-.84;me.yaw=Math.PI;motion()};
  window.peer=()=>{
   const item=s.items[4];
   Object.assign(me,{x:4.15,z:-10.44,yaw:0,pitch:-.12,crouch:false});motion();
   item.state='hand';
   s.players.friend={...me,id:'friend',z:me.z-1.42,yaw:Math.PI,tool:4,slot:0,slots:[4,-1,-1,-1]};
   window.advance(350,true);
   return world.people.get('friend').userData.receiver.visible;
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
 await p.goto('http://127.0.0.1:18624/');
 await p.click('#solo');await p.waitForFunction(()=>window.ready(),null,{polling:100});
 const shot=async(name,dt=50,full=false)=>{
  const v=await p.evaluate(dt=>{window.advance(dt,true);return window.values()},dt);
  console.log(name,v);
  await p.screenshot({path:path.join(__dirname,'tr204-'+name+'.jpg'),quality:98,...(full?{}:{clip:{x:944,y:404,width:976,height:676}})});
  return v;
 };
 await p.evaluate(()=>window.takeInstrument(4));
 await shot('table',100,true);
 await p.evaluate(()=>window.pick());
 assert.deepEqual(await shot('off',300),[0,24,0,true]);
 await p.mouse.down({button:'right'});await p.mouse.up({button:'right'});
 assert.deepEqual(await shot('on',300,true),[1,24,0,true]);
 await p.mouse.down();await p.mouse.up();
 const a=await shot('answer',400);
 assert.deepEqual(await p.evaluate(()=>window.scan()),[true,true,true]);
 assert(a[2]>0);
 await p.keyboard.press('t');
 const b=await shot('dark',300);
 assert.notEqual(a[1],b[1]);
 await p.keyboard.press('t');
 await p.evaluate(()=>window.fail());
 assert.equal((await shot('fail'))[0],0);
 await p.evaluate(()=>window.advance(3000,true));
 await p.keyboard.press('g');await p.evaluate(()=>window.floor());
 await shot('floor',680,true);
 await p.evaluate(()=>window.reverse());await shot('back',300,true);
 assert(await p.evaluate(()=>window.peer()));await shot('peer',200,true);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().then(()=>process.exit()).catch(e=>{console.error(e.stack);process.exit(1)});

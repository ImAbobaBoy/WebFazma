// End-to-end controls and movement. Clock is stepped only to avoid timing differences
// on software graphics. Test observation never changes scene or player state.
const {launch,testPage}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
process.env.PORT='18622';require('./server.cjs');
(async()=>{
 const browser=await launch();
 const p=await testPage(browser);
 p.setDefaultTimeout(7500);
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text())+'\nwindow.readScene=()=>({me,s,open,feed,prefs,ambience:radio.indoors,voice:net.volume});'});
 });
 await p.addInitScript(()=>{
  const native=window.setInterval, frames=[];
  let now=125,step;
  window.setInterval=(cb,ms,...a)=>{if(ms===25){step=cb;return 0}return native(cb,ms,...a)};
  window.requestAnimationFrame=cb=>frames.push(cb);
  Object.defineProperty(performance,'now',{value:()=>now});
  window.advance=(ms,draw)=>{
   for(let i=0;i<ms;i+=25){now+=25;step?.()}
   if(draw)frames.splice(0).forEach(cb=>cb(now));
  };
 });
 const advance=(ms,draw=false)=>p.evaluate(([ms,draw])=>window.advance(ms,draw),[ms,draw]);
 const state=()=>p.evaluate(()=>window.readScene());
 const pic=async name=>{await advance(25,true);await p.screenshot({path:path.join(__dirname,'shift-'+name+'.jpg'),quality:95})};
 const press=key=>p.keyboard.press(key);
 const button=act=>p.click('[data-do="'+act+'"]');
 const hold=async(key,ms)=>{await p.keyboard.down(key);await advance(ms);await p.keyboard.up(key)};
 const locked=async()=>{if(!await p.evaluate(()=>!!document.pointerLockElement))await p.mouse.click(640,380);await advance(100)};
 const turn=async(yaw,pitch=0)=>{
  await locked();
  const {me,prefs}=await state();
  const d=yaw-me.yaw,dx=Math.atan2(Math.sin(d),Math.cos(d)),dy=pitch-me.pitch;
  const scale=prefs.sensitivity*.000021;
  await p.evaluate(([x,y])=>{
   const n=Math.max(1,Math.ceil(Math.hypot(x,y)/90));
   for(let i=0;i<n;i++)window.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',movementX:Math.round((i+1)*x/n)-Math.round(i*x/n),movementY:Math.round((i+1)*y/n)-Math.round(i*y/n)}));
  },[-dx/scale,-dy/scale]);
 };
 const face=async(x,z,y=1.5)=>{
  const {me}=await state();
  await turn(Math.atan2(me.x-x,me.z-z),Math.atan2(y-(me.crouch?.98:1.63),Math.hypot(me.x-x,me.z-z)));
 };
 const walk=async(x,z)=>{
  const {me}=await state();
  await face(x,z,1.63);
  await hold('w',Math.round(Math.hypot(me.x-x,me.z-z)/1.75*40)*25);
  const a=(await state()).me;
  assert(Math.hypot(a.x-x,a.z-z)<.075,'Blocked walking to '+[x,z]+', got '+[a.x,a.z]);
 };
 const pickup=async gear=>{
  const q=(await state()).s.items[gear];
  await face(q.x,q.z,q.y+.075);
  await press('e');
  assert.equal((await state()).me.tool,gear,'wrong item '+gear);
 };
 await p.goto('http://127.0.0.1:18622/');
 await pic('menu');
 await p.click('#solo');await locked();await pic('yard');
 assert.deepEqual(await p.evaluate(()=>{
  const native=Object.getOwnPropertyDescriptor(Document.prototype,'pointerLockElement').get;
  return [innerWidth,innerHeight,document.pointerLockElement?.id,native.call(document)===null];
 }),[1920,1080,'view',true],'test input must not lock the desktop cursor');
 assert.equal((await state()).open,'');assert((await state()).me.slots.every(n=>n<0));
 await p.keyboard.down('w');
 const {start,walked,swept,fast}=await p.evaluate(()=>{
  const pose=()=>{const {x,z,yaw,pitch}=window.readScene().me;return {x,z,yaw,pitch}};
  const start=pose();
  const mouse=(x,y)=>new PointerEvent('pointermove',{pointerType:'mouse',movementX:x,movementY:y});
  // Isolated recenter events well after pointer lock, while walking.
  for(const [x,y] of [[830,0],[0,-384],[170,0]]){
   window.dispatchEvent(mouse(x,y));
   window.advance(50,true);
  }
  const walked=pose();
  // A fast sweep batched by the browser must retain every real report.
  const sweep=mouse(830,0);
  sweep.getCoalescedEvents=()=>Array.from({length:10},()=>mouse(83,0));
  window.dispatchEvent(sweep);
  const swept=pose();
  for(let i=0;i<10;i++)window.dispatchEvent(mouse(-83,0));
  window.dispatchEvent(mouse(145,0));window.dispatchEvent(mouse(150,0));
  const fast=pose();
  window.dispatchEvent(mouse(-145,0));window.dispatchEvent(mouse(-150,0));
  return {start,walked,swept,fast};
 });
 await p.keyboard.up('w');
 assert.deepEqual([walked.yaw,walked.pitch],[start.yaw,start.pitch]);
 assert(Math.abs(walked.x-start.x+.2625*Math.sin(start.yaw))<1e-6);
 assert(Math.abs(walked.z-start.z+.2625*Math.cos(start.yaw))<1e-6);
 assert(Math.abs(swept.yaw-start.yaw+830*.0021)<1e-6);
 assert(Math.abs(fast.yaw-start.yaw+295*.0021)<1e-6);
 await hold('s',150);
 await p.mouse.move(640,380);
 const yaw=(await state()).me.yaw;
 await p.mouse.move(653,380);
 const delta=(await state()).me.yaw-yaw;
 assert(Math.abs(delta+13*.0021)<1e-6,'mouse lost or double-counted');
 console.log('Desktop cursor free, recenter rejection, fast sweep and mouse delta OK');
 await press('Escape');await p.waitForSelector('[data-do="controls"]');
 await pic('settings');
 await p.click('[data-bind=lamp]');await press('f');
 assert.equal(await p.locator('.conflict').count(),2);assert.equal((await state()).prefs.keys.lamp,'KeyT');
 await pic('duplicate');
 await press('l');assert.equal((await state()).prefs.keys.lamp,'KeyL');
 await p.click('[data-bind=power]');await p.mouse.click(100,300,{button:'left'});
 assert.equal(await p.locator('.conflict').count(),2);assert.equal((await state()).prefs.keys.power,'Mouse2');
 await press('Escape');assert.equal((await state()).open,'settings');
 await p.click('[data-bind=power]');await p.mouse.click(100,300,{button:'middle'});
 assert.equal((await state()).prefs.keys.power,'Mouse1');
 await button('sound');await pic('sound');
 await p.locator('[name=voice]').press('Home');assert.equal((await state()).voice,0);
 await button('back');await locked();
 await press('t');assert((await state()).me.lamp);
 await press('l');assert(!(await state()).me.lamp);await press('l');
 await press('c');await advance(220);assert((await state()).me.crouch);await press('c');assert(!(await state()).me.crouch);
 await press('j');await pic('journal');await press('j');await locked();
 await p.reload();await p.click('#solo');await locked();
 assert(await p.evaluate(()=>!!document.pointerLockElement),'pointer lock failed');
 assert.equal((await state()).prefs.keys.lamp,'KeyL');
 assert.equal((await state()).voice,0);
 await press('Escape');await p.waitForSelector('[data-do="controls"]');await button('controls');await button('reset');await button('back');
 await locked();
 console.log('Settings, conflict resolution, persistence, sound, keyboard and crouch OK');
 await walk(-3.33,9.21);await face(-3.6,8.2,.89);await pic('table');
 await walk(-6.31,9.21);await pickup(0);await advance(160,true);
 assert(await p.isHidden('#device'),'the EMF meter renders in 3D');
 await p.mouse.click(660,370,{button:'right'});await advance(235,true);
 assert((await state()).s.items[0].on);
 await turn(0,0);await pic('meter-on');
 await p.mouse.click(660,370,{button:'right'});await advance(220,true);
 assert(!(await state()).s.items[0].on);
 await face(-6.32,8.245,.87);await press('f');await advance(110,true);
 assert.equal((await state()).s.items[0].state,'table');
 await walk(-3.33,9.21);
 for(const k of [3,2,7,5])await pickup(k);
 await pic('belt');
 assert.deepEqual((await state()).me.slots,[3,2,7,5]);
 await press('1');assert.equal((await state()).me.tool,3);
 await press('4');assert.equal((await state()).me.tool,5);
 await p.mouse.wheel(0,100);await p.waitForTimeout(70);assert.equal((await state()).me.tool,3);
 await walk(0,9.21);await walk(0,3.8);await turn(0);await pic('hall');
 await press('f');assert((await state()).s.items[3].setup);
 await press('4');await turn(-.85,-.91);await press('g');await advance(550);await pic('throw');
 const book=(await state()).s.items[5];
 assert(!book.setup&&book.state==='floor');await pickup(5);
 await p.keyboard.down('f');await advance(90);await pic('placement');
 assert.equal((await state()).s.items[5].state,'hand');
 await p.keyboard.up('f');
 assert((await state()).s.items[5].setup);
 await p.keyboard.down('q');await pic('inspect');
 assert(await p.isHidden('#device'));await p.keyboard.up('q');
 await press('2');await p.mouse.down({button:'right'});await p.mouse.up({button:'right'});await advance(1000);
 assert((await state()).s.items[2].on);await pic('thermometer');
 await press('3');await turn(.63,-.69);await p.keyboard.down('f');await advance(160);await pic('cross');
 assert((await state()).me.preview);assert.equal((await state()).s.items[7].state,'hand');
 await p.keyboard.up('f');assert.equal((await state()).s.items[7].setup,true);await pic('cross-down');
 await walk(0,2.2);await face(-1.35,2.2,1.35);
 if(!(await state()).s.doors[0].to){await press('e');await advance(750)}
 await walk(-2.55,2.2);await face(-2.55,.69);await pic('locker');
 await press('e');await advance(600);await pic('wardrobe');assert.equal((await state()).s.cabinets[0].at,1);
 await walk(-2.55,.69);await turn(Math.PI);
 const before=(await state()).me;
 await press('e');await advance(500);await pic('hidden');
 const after=await state();
 assert.equal(after.s.cabinets[0].at,0);assert.deepEqual([after.me.x,after.me.z,after.me.yaw],[before.x,before.z,before.yaw]);
 await hold('w',750);assert((await state()).me.z<1.2);
 await press('e');await advance(600);await walk(-2.55,2.2);
 await face(-1.35,2.2,1.35);
 if(!(await state()).s.doors[0].to){await walk(-3.17,2.2);await face(-1.35,2.2);await press('e');await advance(750)}
 await walk(0,2.2);await walk(0,6.99);
 await press('m');await pic('feed');
 assert(await p.isVisible('#monitor'),'installed camera must be accessible from outside');
 await press('m');await press('p');await pic('plan');
 assert(await p.locator('#sheet').evaluate(el=>el.scrollHeight<=el.clientHeight&&el.scrollTop===0));
 await press('p');await press('j');await button('pick2');await button('return');await pic('result');
 assert(await p.isVisible('[data-do=again]'));
 await button('again');await pic('restart');
 assert.equal((await state()).open,'');assert.equal((await state()).s.entered,false);assert.equal((await state()).me.tool,-1);
 assert.deepEqual(errors,[]);
 console.log('Table, four slots, throwing, deployment, cabinet, video feed, exit and solo restart OK');
 await browser.close();process.exit();
})().catch(e=>{console.error(e.stack);process.exit(1)});

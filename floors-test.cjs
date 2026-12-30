const {launch,testPage,testContext}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
const site=process.argv.find(v=>/^https?:/.test(v));
if(!site){process.env.PORT='18664';require('./server.cjs')}
async function online(browser){
 const context=await testContext(browser,{deviceScaleFactor:.5});
 await context.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:await response.text()+`
   const play=radio.footfall.bind(radio);
   window.heard=[];
   radio.footfall=(e,me,...args)=>{
    play(e,me,...args);
    if(e.k==='walk')window.heard.push([e.who===me.id,e.gait,radio.steps.get(e.who)?.material]);
   };
   window.loaded=()=>!!s&&s.t>1.3&&!!me&&!!radio.boots&&world.paving.material.uniforms.mapped.value;
  `});
 });
 try{
  const [a,b]=await Promise.all([context.newPage(),context.newPage()]);
  for(const p of [a,b])p.on('pageerror',e=>console.log(e.message));
  await Promise.all([a,b].map(p=>p.goto('http://127.0.0.1:18664/')));
  await a.fill('#name','Один');await a.click('#create');
  await b.fill('#name','Два');await b.fill('#code',await a.innerText('#copy b'));await b.click('#join');
  await a.waitForFunction(()=>document.querySelectorAll('#crew div').length===2,null,{polling:100});
  await a.click('#begin');
  await Promise.all([a,b].map(p=>p.waitForFunction(()=>window.loaded(),null,{polling:100})));
  if(!await b.evaluate(()=>!!document.pointerLockElement))await b.mouse.click(960,540);
  await b.keyboard.down('w');
  await b.waitForFunction(()=>window.heard.length>0,null,{polling:25,timeout:5000});
  await b.waitForTimeout(115);
  await b.keyboard.up('w');
  await a.waitForFunction(()=>window.heard.length>0,null,{polling:50,timeout:5000});
  await b.waitForTimeout(650);
  const [peer,self]=await Promise.all([a,b].map(p=>p.evaluate(()=>window.heard)));
  assert.equal(peer.length,1);assert.equal(self.length,1);
  assert.deepEqual(self[0],[true,'walk','earth']);assert.deepEqual(peer[0],[false,'walk','earth']);
  console.log('One step on the client and one on the host');
 }finally{await context.close()}
}
(async()=>{
 const browser=await launch(site?['--no-proxy-server']:[]);
 const p=await testPage(browser);
 try{
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||/station.webp|relief.webp|WebGL:|GL_INVALID/.test(m.text())){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('game=createGame(net.list)','game=createGame(net.list,1,6)')+`

   window.ready=()=>!!world.paving.material.uniforms.mapped.value&&!!radio.boots;
   window.roomShot=([x,z,yaw,pitch])=>{
    Object.assign(me,{x,z,yaw,pitch,lamp:true});
    s.power=true;s.lights.fill(true);
    motion();window.advance(75,true);
    const r=world.r;
    return [r.getContext().getError(),r.info.render.calls,r.info.render.triangles];
   };
   window.checkSteps=()=>{
    const result=[];
    const id=me.id;
    radio.gain.gain.value=0;
    for(const [x,z] of [[0,2],[4,2],[-5,-12],[4,-12],[5,11],[-11.33,-7]]){
     for(const gait of ['walk','run','crouch']){
      radio.play({k:'walk',x,z,who:id,gait},{...me,x,z},s);
      result.push({...radio.steps.get(id)});
     }
    }
    const p={...me,x:0,z:1};
    radio.play({k:'step',x:0,z:2},p,s);
    radio.play({k:'walk',x:0,z:2,who:'peer',gait:'walk'},p,s);
    return [result,radio.steps.get('hunt'),radio.steps.get('peer')];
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
 await p.goto(site||'http://127.0.0.1:18664/');
 await p.click('#solo');await p.waitForFunction(()=>window.ready(),null,{polling:100});

 const views=[[0,4.52,0,-.8],[-3.4,3.55,.14,-.96],[-4.8,-9.6,.1,-.82],[12.35,-4.18,-.21,-.74],[4.28,-9.53,.1,-.63],[-11.41,-5.7,0,-.67],[3.93,3.77,-.32,-.78],[1,-7.34,1.57,-.62],[.25,10,0,-.71],[-4.41,-.89,0,-.82],[3.7,-3.3,0,-.96],[8.65,.25,0,-.67]];
 for(const [i,view] of views.entries()){
  const metrics=await p.evaluate(v=>window.roomShot(v),view);
  assert.equal(metrics[0],0);
  if(!site)await p.screenshot({path:path.join(__dirname,'surface-'+i+'.jpg'),quality:94});
  if(!i)console.log('Draw calls, triangles',metrics.slice(1));
 }
 const [steps,ghost,peer]=await p.evaluate(()=>window.checkSteps());
 assert.equal(ghost.material,'wood');assert.equal(peer.material,'wood');
 assert.deepEqual(steps.map(v=>v.material),['wood','concrete','tile','metal','earth','metal'].flatMap(v=>[v,v,v]));
 for(let i=1;i<steps.length;i++){
  assert.notEqual(steps[i].take,steps[i-1].take);assert.notEqual(steps[i].side,steps[i-1].side);
 }
 assert.deepEqual(errors,[]);
 console.log('12 views, all surfaces, foot alternation, walk, sprint, crouch, peer and hunt OK');
 await p.close();
 if(!site)await online(browser);
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});

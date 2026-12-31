const {launch,testPage}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
const site=process.argv.find(v=>/^https?:/.test(v));
if(!site){process.env.PORT='18666';require('./server.cjs')}
(async()=>{
 const browser=await launch(site?['--no-proxy-server']:[]);
 const p=await testPage(browser);
 try{
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||/ceilings.*webp|iron\.webp|WebGL:|GL_INVALID/.test(m.text())){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('game=createGame(net.list)','game=createGame(net.list,1,6)')+`

   window.ready=()=>world.scene.getObjectByName('Ceilings')?.material.uniforms.mapped.value&&world.rigs[0].object.material.uniforms.iron.value.image&&world.scene.getObjectByName('Station walls')?.material.uniforms.mapped.value&&world.paving.material.uniforms.mapped.value&&!!world.u.joinery.value.image;
   window.roomShot=([x,z,yaw,pitch,on=true])=>{
    Object.assign(me,{x,z,yaw,pitch,lamp:true});
    s.power=on;s.lights.fill(on);
    motion();window.advance(75,true);
    if(!world.u.activeLight.value.every(v=>!!v===on))throw Error('Incorrect overhead light state');
    const r=world.r;
    return [r.getContext().getError(),r.info.render.calls,r.info.render.triangles];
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
 await p.goto(site||'http://127.0.0.1:18666/');
 await p.click('#solo');await p.waitForFunction(()=>window.ready(),null,{polling:100});

 const views=[[0,4.52,0,0.39],[-0.38,1.05,-0.35,0.67],[-3.61,4,-0.01,0.71],[2.25,2.52,-1.2,0.48],[-4.47,-1.31,0,0.52],[2.49,-4.17,-1.6,0.64],[-11.36,-5.22,0.33,0.41],[-4.87,-9.6,-0.12,0.54],[4.32,-10.51,0.19,0.49],[11,-4.5,-1.22,0.62],[-2.1,-7.3,-1.43,0.37],[8.46,0.75,0,0.37],[0.18,7.23,0,0.55],[-0.39,0.38,-0.31,1.07],[-5.74,-11.46,-1.78,0.74],[-4.04,-7.21,1.35,0.47],[3.46,-13.68,0.56,0.81],[0,2.35,0.03,0.54,false],[-10.8,-9.6,1.3,0.52,false],[1.41,-6.79,-1.65,0.44,false]];
 for(const [i,view] of views.entries()){
  const metrics=await p.evaluate(v=>window.roomShot(v),view);
  assert.equal(metrics[0],0);
  if(!site)await p.screenshot({path:path.join(__dirname,'ceiling-'+i+'.jpg'),quality:94});
  if(i===0||i===6||i===10)console.log('Draw calls, triangles',metrics.slice(1));
 }
 assert.deepEqual(errors,[]);
 console.log(views.length,'views under room lights and torch OK');
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});

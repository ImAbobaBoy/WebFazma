const {launch,testPage}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
const site=process.argv.find(v=>/^https?:/.test(v));
if(!site){process.env.PORT='18665';require('./server.cjs')}
(async()=>{
 const browser=await launch(site?['--no-proxy-server']:[]);
 const p=await testPage(browser);
 try{
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 p.on('console',m=>{if(m.type()==='error'||/lining.*webp|WebGL:|GL_INVALID/.test(m.text())){errors.push(m.text());console.log(m.text().slice(-800))}});
 await p.route('**/app.mjs',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,body:(await response.text()).replace('game=createGame(net.list)','game=createGame(net.list,1,6)')+`

   window.ready=()=>world.scene.getObjectByName('Station walls')?.material.uniforms.mapped.value&&world.paving.material.uniforms.mapped.value&&!!world.u.joinery.value.image;
   window.roomShot=([x,z,yaw,pitch,on=true])=>{
    Object.assign(me,{x,z,yaw,pitch,lamp:true});
    s.power=on;s.lights.fill(on);
    motion();window.advance(75,true);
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
 await p.goto(site||'http://127.0.0.1:18665/');
 await p.click('#solo');await p.waitForFunction(()=>window.ready(),null,{polling:100});

 const views=[[0,4.81,0,-0.07],[-0.45,0.42,-0.57,-0.015],[-2.25,1.67,1.08,-0.09],[2.46,3.8,-1.15,-0.08],[-3.65,-2.46,1.71,0.02],[4.4,-3.66,1.1,-0.05],[-10.37,-7.77,1.78,0.05],[-5.48,-9.6,-0.84,-0.09],[4.22,-12.68,1.69,0.06],[11.28,-4.18,-0.34,-0.07],[-2.24,-7.61,-1.18,0],[8.46,-3.7,2.77,0.04],[-0.1,10.6,0.01,0.067],[-0.13,-1.25,1.03,-0.05],[-2.45,-11.66,2.62,-0.13],[-5.12,-7.47,-1.36,-0.03],[3.56,-14.79,0.05,0.024],[0.11,4.14,0,0.03,false],[-4.2,-2.4,-0.9,0,false],[0.81,-7.12,-1.71,-0.1,false]];
 for(const [i,view] of views.entries()){
  const metrics=await p.evaluate(v=>window.roomShot(v),view);
  assert.equal(metrics[0],0);
  if(!site)await p.screenshot({path:path.join(__dirname,'wall-'+i+'.jpg'),quality:94});
  if(!i)console.log('Draw calls, triangles',metrics.slice(1));
 }
 assert.deepEqual(errors,[]);
 console.log(views.length,'views under room lights and torch OK');
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});

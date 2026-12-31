const {launch,testPage}=require('./test-browser.cjs'),assert=require('node:assert/strict'),path=require('path');
const site=process.argv.find(v=>/^https?:/.test(v)),start=process.argv.find(v=>v.startsWith('views='));
const filter=start?start.slice(6).split(',').map(Number):null;
if(!site){process.env.PORT='18667';require('./server.cjs')}
(async()=>{
 const browser=await launch(site?['--no-proxy-server']:[]),page=await testPage(browser);
 try{
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 page.on('console',m=>{if(m.type()==='error'||/WebGL:|GL_INVALID/.test(m.text())){errors.push(m.text());console.log(m.text().slice(-800))}});
 await page.goto(new URL('/health',site||'http://127.0.0.1:18667/').href);
 await page.evaluate(async()=>{
  const {World}=await import('/world.mjs'),{createGame,aim}=await import('/logic.mjs');
  document.body.innerHTML='<link rel="stylesheet" href="/ui.css"><canvas id="view"></canvas>';
  const w=new World(document.querySelector('#view')),game=createGame([{id:'a',name:'A'}],1,6),{s}=game,p=s.players.a;
  const gl=w.r.getContext();
  w.r.setDrawingBufferSize(1920,1080,1);
  w.r.info.autoReset=false;
  await w.meters.ready;
  window.ready=()=>['foundry','letters','mist','recess'].every(k=>w.doors[0].material.uniforms[k].value.image)&&w.scene.getObjectByName('Ceilings').material.uniforms.mapped.value&&w.scene.getObjectByName('Station walls').material.uniforms.mapped.value&&w.u.joinery.value.image&&w.paving.material.uniforms.mapped.value;
  window.fixture={w,p,s,game,aim};
  window.inspect=([x,z,tx,tz,y,at=0,on=true,focus=false,torch=true,hunt=false])=>{
   const yaw=Math.atan2(x-tx,z-tz),pitch=Math.atan2(y-1.63,Math.hypot(x-tx,z-tz));
   Object.assign(p,{x,z,yaw,pitch,lamp:torch,focus});
   s.power=on;s.lights.fill(on);
   s.doors.forEach(d=>d.to=d.at=at);
   s.cabinets.forEach(c=>{c.at=at;c.open=at===1});
   s.hunt=hunt?{start:-5,end:30}:null;s.ghost=hunt?{x:-9,z:-5}:null;
   s.t+=1;
   w.draw(s,p,'a',s.t);
   s.t+=.42;
   w.r.info.reset();w.draw(s,p,'a',s.t);
   return [gl.getError(),w.r.info.render.calls,w.r.info.render.triangles,aim(s,p)?.what];
  };
 });
 await page.waitForFunction(()=>window.ready(),null,{polling:100});
 const views=[
  [.5,2.52,-1.35,2.2,1.31],[-.65,1.69,-1.35,1.6,1.06,0,true,true],
  [-.57,3.54,-.86,4.15,1.55,0,false],[-.18,4.29,-.86,4.15,1.55,0,true],
  [-2.04,1.32,-1.51,1.21,1.39,0,true,true],[.58,4.1,.99,4.85,1.39,0,false,true],
  [.05,4.7,0,-1,1.53],[.08,-3.35,0,-6,2.56],
  [1.32,-6.76,3.3,-8.75,1.43],[-4.8,-6.79,-4.45,-8.75,1.48],
  [-5.47,-7.21,-7.8,-7.37,1.47],[-2.8,3.2,-2.55,1.19,1.29],
  [-2.64,.63,-2.55,1.2,1.61],[.51,2.94,-1.35,2.2,1.29,.5],[.49,2.22,-1.6,2.2,1.41,1],
  [.19,7.56,0,5,1.62],[.06,2.78,0,5,1.42,0,true,false,true,true],
  [-.08,-2.36,-1.35,-2.36,1.31],[8.05,-6.8,9.8,-7.25,1.41],[.45,-3.93,1.35,-4.01,1.57],
  [-.46,2.76,-1.35,2.2,2.57,0,true,true],[2.2,2.95,1.51,3.19,1.39,0,true,true],
  [-2.85,2.69,-2.55,1.19,1.29,1],[.11,4.48,-.86,4.15,1.54,0,false,true],
  [-.2,2.08,1.35,2.2,1.37,0,true,false,false],[.03,4.18,-.86,4.15,1.54,0,true,false,false],
  [-4.7,-10,-4.9,-14.5,2.12],[3.58,-10.51,1.28,-11.33,1.24],[2.62,-9.6,2.31,-8.91,1.39,0,true,true],
  [2.83,-7.93,2.71,-8.75,1.03,0,true,true],[.07,-1.7,-1.35,-2.36,1.47,0,false],
  [-2.56,1.99,-2.55,1.2,1.07,0,true,true],[.02,6.6,0,5,2.65,0,false,true],[.3,1.65,-1.35,2.2,1.38,0,false,false,false],
  [-3.88,2.69,-6,3,1.52],[-5.21,3.54,-6,3.3,1.49,0,true,true],
  [-4.62,-3.56,-5.27,-6,1.73],[4.13,7.44,4.63,5,1.55],[4.42,2.44,4.63,5,1.62,0,false],
  [4.1,3.8,4.63,5,1.67,0,true,false,false],[1.83,-7.2,0,-6,2.48],[-4.92,2.11,-6,3,1.63,0,false,false,false],
  [.2,-7.07,.02,-8.6,1.74],[-.2,-7.35,-.15,-8.6,1.76,0,true,true],[-3.61,-2.12,-3.7,-.14,1.62],
  [2.4,-3.86,2.84,-2.16,1.74],[.15,-4.01,0,-6,2.75,0,true,true]
 ];
 for(const [i,view] of views.entries()){
  if(filter&&!filter.includes(i))continue;
  const metrics=await page.evaluate(v=>window.inspect(v),view);
  assert.equal(metrics[0],0);
  if(!site)await page.screenshot({path:path.join(__dirname,'fitting-'+i+'.jpg'),quality:95});
  if(i<6)console.log(i,...metrics.slice(1));
 }
 const evidence=await page.evaluate(async()=>{
  const {w,s,p,game,aim}=window.fixture;
  const {act,tick,doors,windows,switches,clear,sees,along,leaf,panel}=await import('/logic.mjs');
  const gl=w.r.getContext();
  const check=(v,desc)=>{if(!v)throw Error(desc)};
  const pose=(x,z,tx,tz,h)=>{
   Object.assign(p,{x,z,yaw:Math.atan2(x-tx,z-tz),pitch:Math.atan2(h-1.63,Math.hypot(x-tx,z-tz))});
  };
  s.hunt=s.ghost=null;s.power=false;s.lights.fill(false);
  s.doors.forEach(d=>d.to=d.at=0);
  s.cabinets.forEach(c=>{c.at=0;c.open=false});
  let points=0;
  function inspect(k,i,x,z,nx,nz,h,offset,r){
   for(const a of [-.8,-.4,0,.4,.8]){
    pose(x+nx*r+nz*a*r,z+nz*r-nx*a*r,x+nx*offset,z+nz*offset,h);
    if(!clear(p.x,p.z,false,.21,s)||!sees(p,{x,z},false,s,k==='door'?i:-1))continue;
    const v=aim(s,p);
    check(v?.what===k&&v.i===i,'Aim '+k+' '+i+' '+a+' '+r);
    points++;
   }
  }
  for(const r of [.35,.75,1.3]){
   for(const [i,{x,z,nx,nz}] of switches.entries())inspect('switch',i,x,z,nx,nz,1.36,i===8?.154:.086,r);
   for(const [i,{x,z,nx,nz}] of windows.entries())inspect('glass',i,x,z,nx,nz,1.54,-.166,r);
   inspect('power',0,panel.x,panel.z,1,0,1.47,.06,r);
   for(const [i,{nx,nz}] of doors.entries()){
    const l=along(leaf(i,0),.85);
    for(const t of [1,-1])inspect('door',i,l.x,l.z,t*nx,t*nz,1.04,.12,r);
   }
  }
  check(!clear(panel.x-.07,panel.z,false,.21,s),'Cannot walk through the switchboard');
  const draw=dt=>{s.t+=dt;w.draw(s,p,'a',s.t)};
  const use=()=>act(game,'a',{a:'interact'});
  pose(0,4.15,panel.x,panel.z,1.53);
  draw(.4);draw(.3);
  const handle=w.fittings.handle;
  check(handle.rotation.x>0&&!w.fittings.power.value,'Lever down');
  use();draw(.01);draw(.08);
  check(s.power&&Math.abs(handle.rotation.x)<.01,'Lever in motion');
  draw(.1);check(handle.rotation.x<0&&w.fittings.power.value,'Lever up');
  for(const [i,q] of switches.entries()){
   pose(q.x+q.nx*.38,q.z+q.nz*.38,q.x,q.z,1.39);
   use();
   check(s.lights[i],'Light switch '+i);
  }
  draw(.01);draw(.12);
  check(w.fittings.keys.every(m=>m.rotation.x<0)&&w.u.activeLight.value.every(Boolean),'All circuits on');
  pose(0,4.15,panel.x,panel.z,1.53);
  use();draw(.01);draw(.2);
  check(!s.power&&handle.rotation.x>0&&w.fittings.keys.every(m=>m.rotation.x<0)&&!w.u.activeLight.value.some(Boolean),'Mains disconnected');
  pose(.46,2.52,1.35,2.52,1.05);use();
  game.action=game.pulse=game.attempt=game.swap=Infinity;
  for(let n=0;n<4;n++)tick(game,.025);
  draw(.01);check(w.fittings.levers[1].rotation.z>.09,'Spring lever');
  p.tool=1;p.slots[0]=1;p.lamp=false;p.focus=true;
  Object.assign(s.items[1],{state:'hand',on:true,owner:'a'});
  const bright=()=>{
   const pixels=new Uint8Array(144*144*4);
   gl.readPixels(888,468,144,144,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   let count=0;
   for(let j=0;j<pixels.length;j+=4)if(pixels[j+1]>175&&pixels[j+1]-pixels[j]>45)count++;
   return count;
  };
  const exposed=[];
  for(const [i,at,side] of [[0,0,1],[1,0,-1],[1,.5,-1],[1,1,1]]){
   const line=leaf(i,at),q=along(line,1.092/1.47);
   s.doors[i].at=s.doors[i].to=at;
   pose(q.x-line.dz*side*.54,q.z+line.dx*side*.54,q.x,q.z,1.38);
   s.marks=[{surface:'door',index:i,uv:true,t:s.t}];
   draw(.07);exposed.push(bright());
  }
  const q=windows[1];pose(q.x,q.z-1,q.x,q.z+.164,1.56);
  s.marks=[{surface:'glass',index:1,uv:true,t:s.t}];
  draw(.07);exposed.push(bright());
  check(exposed.every(c=>c>750),'UV coverage '+exposed);
  s.marks=[];draw(.07);check(bright()<300,'UV mark removed');
  check(!gl.getError(),'WebGL error');
  return {points,exposed};
 });
 console.log('Live controls, aim points, UV pixels',evidence);
 assert.deepEqual(errors,[]);
 console.log(filter?.length??views.length,'views OK');
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});

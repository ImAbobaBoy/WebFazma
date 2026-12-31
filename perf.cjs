// Browser benchmarks and pixel comparisons, excluded from the game server.
// Examples: npm run bench, npm run test:visibility, node perf.cjs scenes=gear,team,hunt
const {launch,testPage}=require('./test-browser.cjs'),fs=require('fs'),path=require('path');
const args=process.argv.slice(2),has=x=>args.includes(x),opt=(key,fallback)=>args.find(s=>s.startsWith(key+'='))?.split('=')[1]||fallback;
const name=opt('id','scenes');
if(!/^[a-z0-9_-]+$/i.test(name))throw Error('Use a simple filename for id');
const width=+opt('w',1920),height=+opt('h',1080),duration=+opt('ms',2800),warmup=+opt('warm',800);
const url=opt('site','http://127.0.0.1:18628');
if(!args.some(s=>s.startsWith('site='))){process.env.PORT='18628';require('./server.cjs')}
(async()=>{
 const options=[];
 if(has('--direct'))options.push('--no-proxy-server');
 if(has('swift'))options.push('--enable-unsafe-swiftshader','--use-angle=swiftshader');
 if(has('d3d'))options.push('--use-angle=d3d11');
 if(has('low'))options.push('--force_low_power_gpu');
 const browser=await launch(options);
 try{
  const page=await testPage(browser,{viewport:{width,height}});
  let error=false;
  page.on('pageerror',err=>{error=true;console.error(String(err).slice(-2000))});
  page.on('console',m=>{if(['error','warning'].includes(m.type())){if(m.type()==='error')error=true;console.error(m.text().slice(-1200))}});
  await page.addInitScript(()=>{
   let n=71076;Math.random=()=>((n=n*16807%2147483647)/2147483647);
  });
  if(has('full')){
   // Count the actual WebGL clears, not animation callbacks skipped by the application.
   await page.addInitScript(()=>{
    const clear=WebGL2RenderingContext.prototype.clear;
    window.historyMs=[];
    WebGL2RenderingContext.prototype.clear=function(mask){
     if(mask&this.COLOR_BUFFER_BIT)window.historyMs.push(performance.now());
     return clear.call(this,mask);
    };
   });
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.historyMs.length>=4);
   const env=await page.evaluate(()=>{
    const gl=document.querySelector('#view').getContext('webgl2');
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    return {renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'hidden',
     samples:gl.getParameter(gl.SAMPLES),size:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
   });
   const rows=[];
   console.log(name,env);
   async function observe(scene,ms=duration){
    const row=await page.evaluate(async({scene,ms})=>{
     window.historyMs=[];
     await new Promise(resolve=>setTimeout(resolve,ms));
     const a=window.historyMs,dt=a.slice(1).map((t,i)=>t-a[i]).sort((a,b)=>a-b);
     if(dt.length<1)throw Error('Missing frames in '+scene);
     const mean=(a.at(-1)-a[0])/dt.length;
     const v=document.querySelector('#view');
     return {scene,fps:+(1000/mean).toFixed(1),ms:+mean.toFixed(2),p95:+dt[Math.floor(.95*dt.length)].toFixed(1),worst:+dt.at(-1).toFixed(1),over33:dt.filter(t=>t>33.34).length,frames:a.length,size:[v.width,v.height]};
    },{scene,ms});
    console.log(JSON.stringify(row));rows.push(row);
    fs.writeFileSync(path.join(__dirname,'perf-'+name+'.json'),JSON.stringify({name,env,width,height,duration,warmup,rows},null,2));
   }
   await page.click('#solo');
   await page.waitForTimeout(warmup);
   await observe('yard');
   if(!await page.evaluate(()=>!!document.pointerLockElement))throw Error('Missing pointer lock');
   const turn=async(deg,y=0)=>page.evaluate(([x,y])=>{
    const n=Math.ceil(Math.hypot(x,y)/80);
    for(let i=0;i<n;i++)window.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',movementX:Math.round((i+1)*x/n)-Math.round(i*x/n),movementY:Math.round((i+1)*y/n)-Math.round(i*y/n)}));
   },[Math.round(deg*8.311),Math.round(y*8.311)]);
   const walk=async (key,ms)=>{await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key)};
   await walk('w',540);
   await turn(-42,2);await page.keyboard.press('e');await turn(42,-17.35);
   await walk('d',2100);
   await page.keyboard.down('w');await observe('walking',3340);await page.keyboard.up('w');
   await page.waitForTimeout(300);
   await observe('inside');
   await turn(-90,5);await page.keyboard.press('e');await turn(215,6);await page.keyboard.press('e');await turn(-125,-11);
   await page.waitForTimeout(350);
   await observe('switch');
   await page.screenshot({path:path.join(__dirname,'perf-'+name+'-switch.jpg'),quality:92});
   await page.keyboard.press('1');await page.dispatchEvent('#view','mousedown',{button:2});
   await page.keyboard.down('w');await observe('thermometer',6460);await page.keyboard.up('w');
   await turn(90);
   await observe('gallery');
   await page.screenshot({path:path.join(__dirname,'perf-'+name+'-gallery.jpg'),quality:92});
   await page.keyboard.press('j');
   if(!await page.isVisible('[data-do=return]'))throw Error('Journal unavailable');
   if(error)throw Error('Gameplay error');
   return;
  }
  await page.goto(url+'/health');
  const env=await page.evaluate(async({fixed})=>{
   const {World}=await import('/world.mjs'),{createGame,aim}=await import('/logic.mjs'),{device}=await import('/instruments.mjs');
   document.body.innerHTML='<link rel="stylesheet" href="/ui.css"><canvas id="view"></canvas><div id="weather"></div><canvas id="device" width="920" height="780"></canvas>';
   const view=document.querySelector('#view'),hand=document.querySelector('#device');
   const start=performance.now(),w=new World(view),gl=w.r.getContext();
   if(!await w.meters.ready)throw new Error('EMF-05 unavailable');
   w.r.info.autoReset=false;
   if(fixed)w.r.setDrawingBufferSize(innerWidth,innerHeight,1);
   const renderer=gl.getExtension('WEBGL_debug_renderer_info');
   const env={renderer:renderer?gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL):'hidden',size:[gl.drawingBufferWidth,gl.drawingBufferHeight],samples:gl.getParameter(gl.SAMPLES),setupMs:Math.round(performance.now()-start)};
   const scenes={
    yard:[0,8.4,0,4,.03,false],dark:[0,3.8,0,-6,.013,false],hall:[0,3.8,0,-6,.013,true],
    lab:[-4.1,-9.27,-3.9,-12.45,-.08,true],machine:[3.3,-9.6,4.45,-13.6,-.05,true],
    team:[3.3,-9.6,4.45,-13.6,-.05,true],archive:[-1.95,-2.62,-6.11,-3.18,-.07,true],
    gear:[0,-5.43,0,-7.42,-.57,true],hunt:[0,3.8,0,-6,.013,true],
    open:[0,3.8,0,-6,.013,true],feed:[-3.1,3.42,-3.29,.5,-.05,false],
   };
   window.fixture={w,gl,createGame};
   window.run=async function run({scene,duration,warmup,still}){
    const game=createGame((['team','gear','hunt'].includes(scene)?['a','b','c','d']:['a']).map(id=>({name:id,id})),0,0),s=game.s,p=s.players.a;
    const [x,z,tx,tz,pitch,lit]=scenes[scene];
    Object.assign(p,{x,z,pitch,lamp:true,walk:!still,tool:0});
    p.slots[0]=0;s.items[0].state='hand';s.items[0].on=true;s.power=lit;s.lights.fill(lit);
    if(scene==='open')s.doors.forEach(d=>d.at=1);
    if(scene==='gear'){
     for(let i=0;i<11;i++)Object.assign(s.items[i],{x:((i%6)-(i<6?2.5:2))*.78,z:i<6?-8.07:-7.05,y:0,yaw:0,setup:true,state:'floor',on:true,level:3,written:true});
     for(let i=1;i<=3;i++)Object.assign(s.items[11*i+9],{x:(i-2)*.92,z:-6.39,y:0,yaw:0,setup:true,state:'floor'});
    }
    if(scene==='hunt'){
     s.hunt={start:-4,end:30};s.ghost={x:0,z:-2};
     for(const [i,id] of ['b','c','d'].entries())Object.assign(s.players[id],{x:(i-1)*.86,z:1.55-i*.45,pitch:-.1,yaw:.2-i*.2,lamp:true,walk:true});
    }
    if(scene==='team')for(const [i,id] of ['b','c','d'].entries())Object.assign(s.players[id],{x:2.86+i*1.04,z:-10.49-i*.06,pitch:-.1,yaw:.2-i*.2,lamp:true,walk:true});
    const base=Math.atan2(x-tx,z-tz),feed=scene==='feed'?{x,z,yaw:base,pitch,id:3}:null;
    hand.hidden=!!feed;
    const frame=t=>{
     w.r.info.reset();
     p.yaw=base+(still?0:.28*Math.sin(t*2.7));s.t=t;
     w.draw(s,p,'a',t,feed);
     if(!feed&&p.tool!==0)device(hand,s,p,t);
     aim(s,p);
    };
    const rgba=new Uint8Array(4);
    const drain=()=>gl.readPixels(2,2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    frame(0);drain();
    if(still)return;
    const ready=performance.now()+warmup;
    while(performance.now()<ready){await next();frame(.04)}
    drain();await next();
    const from=performance.now(),dur=[],cpu=[],calls=[],tris=[];
    let before=from;
    do{
     const t0=performance.now();
     frame((t0-from)*.001);cpu.push(performance.now()-t0);
     calls.push(w.r.info.render.calls);tris.push(w.r.info.render.triangles);
     await next();const now=performance.now();dur.push(now-before);before=now;
    }while(before-from<duration&&dur.length<600);
    const avg=a=>+(a.reduce((s,n)=>s+n,0)/a.length).toFixed(2);
    const perc=(a,k)=>+a.slice().sort((x,y)=>x-y)[Math.floor(a.length*k)].toFixed(2);
    return {scene,fps:+(dur.length*1000/(before-from)).toFixed(1),ms:avg(dur),p95:perc(dur,.95),cpu:avg(cpu),calls:Math.round(avg(calls)),tris:Math.round(avg(tris)),frames:dur.length};
   };
   return env;
  },{fixed:!has('auto')});
  console.log(name,env);
  if(has('visibility')){
   const results=await page.evaluate(async()=>{
    const {w,gl,createGame}=window.fixture;
    const {doors,arches,rooms,clear}=await import('/logic.mjs');
    const {s}=createGame([{id:'a',name:'A'}],1,2),p=s.players.a;
    s.power=true;s.lights.fill(true);
    const test=w.visibility.bind(w);
    const renderAll=w.fittings.parts.map(v=>v.mesh).filter(m=>m!==w.gate);
    const forced=camera=>{
     test(camera); // Select the same overhead LOD before bypassing visibility.
     for(const m of w.batches)m.base.visible=m.pre.visible=true;
     for(const m of [...w.cupModels,...renderAll,...w.rigs.map(r=>r.object),w.rain,w.bench.root])m.visible=true;
    };
    const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
    const a=new Uint8Array(width*height*4),b=new Uint8Array(a.length);
    const capture=(visibility,buf,feed)=>{
     w.visibility=visibility;
     w.draw(s,p,'a',1.125,feed);
     gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buf);
    };
    const bad=[];let checked=0;
    const check=(x,z,yaw,pitch,feed=false)=>{
     Object.assign(p,{x,z,yaw,pitch,crouch:checked%7===1,focus:checked%9===1});
     s.t=1.125;
     for(const door of s.doors)door.at=checked%3*.5;
     for(const c of s.cabinets)c.at=checked%2;
     const camera=feed?{x,z,yaw,pitch,id:3}:null;
     capture(forced,a,camera);capture(test,b,camera);
     let changes=0,maximum=0;
     for(let i=0;i<a.length;i+=4){
      const e=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
      maximum=Math.max(maximum,e);if(e>1)changes++;
     }
     if(changes){
      const causes=[];
      if(bad.length<8){
       const extras=[...w.batches.map(({base,pre},i)=>['chunk '+i,()=>{base.visible=pre.visible=true}]),
        ['rain',()=>w.rain.visible=true],['props',()=>{for(const m of [...w.cupModels,...renderAll,...w.rigs.map(r=>r.object),w.bench.root])m.visible=true}]];
       for(const [label,extra] of extras){
        capture(()=>{test();extra()},b,camera);
        if(!a.some((n,i)=>Math.abs(n-b[i])>1))causes.push(label);
       }
      }
      bad.push({id:checked,x,z,yaw,pitch,feed,changes,maximum,causes});
     }
     checked++;
    };
    for(const [x,z] of [...rooms,[0,8.5],[6.4,6],[-6.3,7],[0,5.01],[0,4.99],[6.65,15.86]]){
     for(let i=0;i<12;i++)check(x,z,i*Math.PI/6,[-.84,0,.49][i%3],i%4===0);
    }
    for(const {x,z,nx=0,nz=0} of [...doors,...arches]){
     for(const n of [-1.52,-.32,-.01,.01,.32,1.52]){
      check(x+nx*n,z+nz*n,Math.atan2(nx*n,nz*n),.07);
      check(x+nx*n,z+nz*n,Math.atan2(nx*n,nz*n)+.78,-.29,true);
     }
    }
    for(let i=0;i<150;i++){
     let x,z;do{x=Math.random()*31-15;z=Math.random()*29-18}while(!clear(x,z));
     check(x,z,Math.random()*6.28,Math.random()*2.9-1.45,i%4===2);
    }
    return {checked,bad};
   });
   console.log(results.checked,'views, different:',results.bad.length,results.bad.slice(0,5));
   fs.writeFileSync(path.join(__dirname,'perf-'+name+'.json'),JSON.stringify(results,null,2));
   if(results.bad.length||error)throw Error('Visibility mismatch');
   return;
  }
  const rows=[];
  for(const scene of opt('scenes','yard,dark,hall,lab,machine,team,open,archive,feed').split(',')){
   if(!/^[a-z]+$/i.test(scene))throw Error('Invalid scene');
   const r=await page.evaluate(o=>run(o),{scene,duration,warmup,still:has('shot')});
   if(has('shot')){await page.screenshot({path:path.join(__dirname,'perf-'+name+'-'+scene+'.jpg'),quality:96});continue}
   console.log(JSON.stringify(r));rows.push(r);
   fs.writeFileSync(path.join(__dirname,'perf-'+name+'.json'),JSON.stringify({name,env,width,height,duration,warmup,rows},null,2));
  }
  if(error)throw Error('Browser errors');
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});

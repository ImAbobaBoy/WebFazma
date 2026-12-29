// Exercise the real WebGL meter with known world events. Sensor values are
// obtained through the game's field/visibility logic, never set on a shader.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const address=process.argv.find(v=>/^https?:/.test(v));
if(!address){process.env.PORT='18647';require('./server.cjs')}
const site=address||'http://127.0.0.1:18647';
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--enable-gpu',...(process.argv.includes('--direct')?['--no-proxy-server']:[])]});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const response=await p.request.get(site+'/assets/emf-05.glb');
  assert.equal(response.status(),200);
  assert.equal(response.headers()['content-type'],'model/gltf-binary');
  const again=await p.request.get(site+'/assets/emf-05.glb',{headers:{'If-None-Match':response.headers().etag}});
  assert.equal(again.status(),304);
  await p.goto(site+'/health',{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{
   document.body.innerHTML='<canvas id="view" style="position:fixed;inset:0;width:100%;height:100%"></canvas>';
   const {World}=await import('/world.mjs'),T=await import('/vendor/three.js');
   const {createGame,tick,act}=await import('/logic.mjs');
   const w=new World(document.querySelector('#view'));
   if(!await w.meters.ready)throw Error('Missing EMF-05');
   if(!await w.ir.ready)throw Error('Missing IR-550');
   if(!await w.cross.ready)throw Error('Missing crucifix');
   const gl=w.r.getContext();
   window.inspectMeter=(scene,level,tool=0)=>{
    const g=createGame([{id:'self',name:'А'}],2,2),s=g.s,user=s.players.self,item=s.items[tool];
    const t=4.2;
    s.t=t;
    Object.assign(user,{x:.12,z:3.72,pitch:0,yaw:0,tool,slots:[tool,-1,-1,-1]});
    item.state='hand';item.on=level>0;
    if(tool===2){item.temp=level;item.on=scene!=='off'}
    if(tool===7){item.charges=level;item.on=false}
    s.power=true;s.lights.fill(true);
    function mark(pos){
     s.marks=[{x:pos.x,z:pos.z-.09,surface:'cup',index:0,t:t-2,emf:level}];
    }
    mark(user);
    if(scene==='off'||scene==='black'){s.power=false;user.lamp=false}
    if(scene==='interference')s.hunt={start:t,end:t+33,origin:{x:.13,z:2.73}};
    if(scene==='expired')s.marks[0].t=-25;
    if(scene==='focus')user.focus=true;
    if(scene==='dead'){user.dead=true;user.tool=-1}
    if(scene==='table'){
     user.x=item.x+.083;user.z=item.z+.628;user.yaw=.132;user.pitch=-.86;user.focus=true;
     item.state='table';item.on=false;user.slots[0]=-1;user.tool=-1;
    }
    if(scene==='ground'||scene==='floor'){
     user.x=.13;user.z=3.72;user.pitch=-.95;user.crouch=true;user.focus=scene==='ground';
     act(g,'self',{k:'action',a:'place'});mark(item);tick(g,.025);
     user.pitch=-Math.atan2(.89,user.z-item.z);
    }
    if(scene==='peer'){
     s.players.friend={...user,id:'friend',name:'Б',x:-.32,z:1.75,yaw:1.2};
     user.slots=[-1,-1,-1,-1];user.tool=-1;
     mark(s.players.friend);user.pitch=-.08;
    }
    const feed=scene==='feed'?{x:-1,z:4.1,pitch:0,yaw:0,id:3}:null;
    w.height=user.crouch?.98:1.63;
    w.draw(s,user,'self',t,feed);
    if(tool===7){
     const kit=w.cross,m=kit.hand;
     const luminance=(x,y,z)=>{
      const v=new T.Vector3(x,y,z).applyMatrix4(m.matrixWorld).project(kit.camera);
      if(Math.abs(v.x)>.99||Math.abs(v.y)>.99)throw Error('Cross outside viewport');
      const buf=new Uint8Array(4*7*7);
      gl.readPixels(Math.round((v.x+1)*gl.drawingBufferWidth/2)-3,Math.round((v.y+1)*gl.drawingBufferHeight/2)-3,7,7,gl.RGBA,gl.UNSIGNED_BYTE,buf);
      return buf.reduce((sum,n,i)=>sum+(i%4===3?0:n),0)/147;
     };
     const placed=w.objects.get('7:'+item.setup);
     return {active:kit.active,level:m.material.uniforms.level.value,
      tips:kit.active?[luminance(-.045,.038,.0016),luminance(.045,.038,.0016),luminance(0,.077,.0016)]:[],
      core:kit.active?luminance(.003,.028,.008):null,
      peer:w.people.get('friend')?.userData.cross?.visible,
      placed:!!placed?.visible,reading:placed?.children[0].material.uniforms.level.value};
    }
    if(tool===2){
     const kit=w.ir,m=kit.hand;
     const project=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(m.matrixWorld).project(kit.camera);
     const glass=project(0,.0524,.0212),nose=project(0,.045,-.068);
     const placed=w.objects.get('2:false'),peer=w.people.get('friend');
     return {active:kit.active,left:nose.x<glass.x,
      visible:Math.abs(glass.x)<.96&&Math.abs(glass.y)<.96,
      level:m.material.uniforms.level.value,placed:!!placed?.visible,
      peer:peer?.userData.ir?.visible,reading:placed?.children[0].material.uniforms.level.value};
    }
    const kit=w.meters,m=kit.hand;
    function lightPixels(x,y){
     const n=7,buf=new Uint8Array(4*n*n);
     if(x<=4||y<=4||x>=gl.drawingBufferWidth-4||y>=gl.drawingBufferHeight-4)throw Error('Light outside viewport');
     gl.readPixels(x-3,y-3,n,n,gl.RGBA,gl.UNSIGNED_BYTE,buf);
     let vivid=0;
     for(let i=0;i<buf.length;i+=4)if(buf[i+1]>175&&buf[i+1]-buf[i+2]>55&&buf[i+1]-buf[i]>9)vivid++;
     return vivid;
    }
    const lit=[];
    if(kit.active){
     for(let i=-2;i<=2;i++){
      const v=new T.Vector3(.00969*i,.06049-.00032*i*i,.0172-.000355*i*i).applyMatrix4(m.matrixWorld).project(kit.camera);
      const n=lightPixels(Math.round((v.x+1)*gl.drawingBufferWidth/2),Math.round((v.y+1)*gl.drawingBufferHeight/2));
      lit.push(n);
     }
    }
    const placed=w.objects.get('0:false'),peer=w.people.get('friend');
    return {active:kit.active,lit,state:item.state,placed:!!placed?.visible,level:item.level,
     peer:peer?.userData.emitter?.visible,reading:placed?.children[0].material.uniforms.level.value};
   };
  });
  async function shot(scene,level,pic=true){
   const result=await p.evaluate(([scene,level])=>inspectMeter(scene,level),[scene,level]);
   if(pic)await p.screenshot({path:path.join(__dirname,'meter-'+scene+'-'+level+(p.viewportSize().width===390?'-narrow':'')+'.jpg'),quality:97});
   return result;
  }
  for(const [width,height] of [[1440,900],[1920,1080],[1024,768],[640,360],[390,844]]){
   await p.setViewportSize({width,height});
   await p.waitForTimeout(100);
   for(let i=0;i<=5;i++){
    const result=await shot('held',i,width===1440||width===390&&i===5);
    assert(result.active);
    assert.deepEqual(result.lit.map(n=>n>1),[0,1,2,3,4].map(n=>n<i),JSON.stringify({width,height,i,result}));
   }
   console.log(width+'x'+height+' all six states visibly correct');
   const ir=await p.evaluate(()=>inspectMeter('held',-12.4,2));
   assert(ir.active&&ir.left&&ir.visible&&ir.level===-12.4,JSON.stringify(ir));
   if(width===1440||width===390)await p.screenshot({path:path.join(__dirname,'ir-'+width+'.jpg'),quality:98});
   const states=[];
   for(const charges of [2,1,0]){
    const r=await p.evaluate(n=>inspectMeter('held',n,7),charges);
    assert(r.active&&r.level===charges);
    states.push(r);
    if(width===1440||width===390)await p.screenshot({path:path.join(__dirname,'cross-'+width+'-'+charges+'.jpg'),quality:98});
   }
   const [whole,edges,spent]=states;
   console.log(width,'crucifix',states.map(r=>[r.core,...r.tips].map(Math.round)));
   assert(edges.core>spent.core*1.35&&edges.core>whole.core*.82);
   assert(whole.tips.reduce((a,b)=>a+b)>edges.tips.reduce((a,b)=>a+b)*1.15);
  }
  await p.setViewportSize({width:1440,height:900});await p.waitForTimeout(100);
  for(const scene of ['black','off','interference','expired']){
   const {lit}=await shot(scene,scene==='off'?0:5);
   assert.equal(lit.filter(n=>n>1).length,{black:5,off:0,interference:0,expired:1}[scene],scene);
  }
  for(const scene of ['dead','focus','feed','table','ground','floor','peer']){
   const r=await shot(scene,5);
   assert(!r.active,scene);
   if(scene==='table')assert(r.placed&&r.reading===0,scene);
   if(['ground','floor'].includes(scene))assert(r.placed&&r.reading===5,scene+' '+JSON.stringify(r));
   if(scene==='peer')assert(r.peer);
  }
  for(const scene of ['off','interference','table','floor','peer','feed','focus','held']){
   const r=await p.evaluate(scene=>inspectMeter(scene,18.3,2),scene);
   if(scene==='off'||scene==='interference')assert(r.active&&r.level===-999,scene);
   else if(scene==='held')assert(r.active&&r.level===18.3);
   else assert(!r.active);
   if(scene==='table')assert(r.placed&&r.reading===-999);
   if(scene==='floor')assert(r.placed&&r.reading>0);
   if(scene==='peer')assert(r.peer);
   await p.screenshot({path:path.join(__dirname,'ir-'+scene+'.jpg'),quality:96});
  }
  for(const scene of ['table','floor','ground','peer','dead','feed','focus','off']){
   const r=await p.evaluate(scene=>inspectMeter(scene,1,7),scene);
   if(scene!=='off')assert(!r.active);
   if(['table','floor','ground'].includes(scene))assert(r.placed&&r.reading===1,JSON.stringify(r));
   if(scene==='peer')assert(r.peer);
   await p.screenshot({path:path.join(__dirname,'cross-'+scene+'.jpg'),quality:96});
  }
  assert.deepEqual(errors,[]);
  console.log('Interference, expiry, camera, hiding, table, floor and teammate OK');
 }finally{await browser.close()}
})().then(()=>process.exit()).catch(e=>{console.error(e);process.exit(1)});

const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('path');
process.env.PORT='18622';require('./server.cjs');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 const p=await browser.newPage({viewport:{width:1080,height:710},deviceScaleFactor:.81});
 p.setDefaultTimeout(16000);
 p.on('pageerror',e=>console.log('Error',e.message));
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-800))});
 // Run normal input and simulation ticks. Draw only the moments being inspected on software WebGL.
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
 await p.goto('http://127.0.0.1:18622/');
 await p.click('#solo');await p.waitForTimeout(360);
 const pic=async name=>{await advance(25,true);await p.screenshot({path:path.join(__dirname,'shift-'+name+'.jpg'),quality:94})};
 await pic('brief');
 async function step(cmd){
  for(const item of cmd.trim().split(/ +/)){
   let [key,n,v]=item.split(':');
   if(key==='pic'){await pic(n);continue}
   if(key==='press'){await p.keyboard.press(n);continue}
   if(key==='btn'){await p.click('[data-do="'+n+'"]');continue}
   if(key==='start'){await p.click('#solo');continue}
   if(key==='wait'){await advance(+n);continue}
   if(key==='turn'){
    await p.evaluate(([x,y])=>window.dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y})),[Math.round(n*8.311),Math.round((v||0)*8.311)]);
    continue;
   }
   if(key==='left'||key==='right'){await p.dispatchEvent('#view','mousedown',{button:key==='left'?0:2});continue}
   if(n){await p.keyboard.down(key);await advance(+n);await p.keyboard.up(key)}
   else if(key)await p.keyboard.press(key);
  }
 }
 // No input from the terminal. Use only visible UI, keyboard and pointer events.
 await step('btn:back right pic:yard w:2500 pic:hall f pic:dark f turn:-90:5 e pic:power turn:215:6 e turn:-125:-11 f pic:lit');
 await step('f w:1100 turn:-90:0 w:1225 turn:90:0 pic:locker e wait:500 pic:wardrobe e wait:400 f right pic:hidden');
 await step('wait:362000 j pic:late');
 console.log((await p.innerText('#sheet')).match(/Наблюдатель.*?%/)?.[0]||'inspect late frame');
 // Exercise leaving the locker and the station after a prolonged stay. No evidence is pre-filled.
 await step('btn:back e wait:250 w:300 turn:-90:0 f pic:leaving');
 if(await p.isVisible('#reticle.reach'))await step('e wait:750');
 await step('w:1225 turn:90:0 w:2575 pic:after j');
 if(await p.isVisible('[data-do=return]:enabled')){
  await step('btn:return pic:survival');
  console.log('Timed shelter drill:',await p.innerText('#sheet'));
 }else if(await p.isVisible('[data-do=again]')){
  console.log('Shelter drill ended during a hunt:',await p.innerText('#sheet'));
 }else console.log('Shelter drill: inspect exit frame for closed gate or obstruction');
 await p.reload();await p.click('#solo');
 await step('btn:rack btn:slot1 wait:400 btn:gear3 btn:back 2 w:2530 left wait:650 s:2400 m pic:feed');
 assert(await p.isVisible('#monitor'),'installed camera must be accessible from outside');
 await step('m j btn:pick1 btn:return pic:report');
 assert(await p.isVisible('[data-do=again]'));
 assert(!await p.isVisible('#monitor'));
 console.log('Camera, outside monitor and return OK');
 await p.reload();await p.click('#solo');
 await step('btn:rack btn:slot0 btn:gear5 btn:back w:2900 turn:0:53 g wait:250 pic:ground');
 assert(await p.isVisible('#reticle.reach'),'must be possible to pick up the open book');
 await p.keyboard.down('q');await pic('inspect');
 assert(await p.isHidden('#device'),'Q should hide gear while inspecting');
 await p.keyboard.up('q');await step('e wait:150 pic:pickup');
 assert(!await p.isVisible('#reticle.reach'),'book should no longer be on the ground');
 await step('p pic:plan');
 assert((await p.innerText('#sheet')).includes('План станции'));
 assert(await p.locator('#sheet').evaluate(el=>el.scrollHeight<=el.clientHeight&&el.scrollTop===0),'plan fits on a laptop screen');
 console.log('Drop, examine, pick up and map OK');
 await browser.close();process.exit();
})().catch(e=>{console.error(e.message);process.exit(1)});

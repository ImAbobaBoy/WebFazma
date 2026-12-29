const {chromium}=require('playwright'), assert=require('assert'), path=require('path');
const remote=process.argv.find(v=>/^https?:/.test(v)),relay=process.argv.includes('--relay');
const url=remote||'http://127.0.0.1:18787';
if(!remote){process.env.PORT='18787';require('./server.cjs')}
const errors=[];
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:[...(process.argv.includes('--direct')?['--no-proxy-server']:[]),'--disable-background-networking','--enable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 try{
  const netOnly=process.argv.includes('net');
  const context=await browser.newContext({viewport:{width:1080,height:710},deviceScaleFactor:netOnly?.32:.6});
  async function client(name){
   const p=await context.newPage();
   p.on('requestfailed',r=>console.log('network failure',r.url(),r.failure()?.errorText));
   await p.addInitScript(({relay,netOnly})=>{
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=cb=>setTimeout(()=>raf(cb),netOnly?1600:380);
    if(netOnly){
     const construct=window.WebSocket;
     window.WebSocket=class extends construct{
      constructor(...args){
       super(...args);const t=Date.now();
       this.addEventListener('open',()=>console.log('ws connected',Date.now()-t,'ms'));
      }
     }
    }
    window.voicePackets=0;
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
     if(this.buffer?.length===512)window.voicePackets++;
     return start.apply(this,args);
    };
    // Observe normal outgoing state to stop holding a key when the player
    // reaches the corner, regardless of browser or GPU speed.
    for(const ctor of [WebSocket,window.RTCDataChannel]){
     if(!ctor)continue;
     const send=ctor.prototype.send;
     ctor.prototype.send=function(data){
      const packet=JSON.parse(data),msg=packet.k==='relay'?packet.data:packet,s=msg?.s;
      if(window.dropSprint&&!window.dropSprint.resumed&&msg?.k==='motion'&&msg.run){
       if(msg.x-window.dropSprint.x<2.2){window.dropSprint.skipped++;return}
       window.dropSprint.resumed=true;
      }
      if(s?.players)window.guestPosition=Object.values(s.players).find(p=>p.name==='Июнь');
      if(s?.players)window.hostPosition=Object.values(s.players).find(p=>p.name==='Май');
      return send.apply(this,arguments);
     };
    }
    if(relay){window.RTCPeerConnection=undefined;return}
    const PC=window.RTCPeerConnection;
    window.pcs=[];window.RTCPeerConnection=class extends PC{constructor(config){super(config);window.pcs.push(this)}};
   },{relay,netOnly});
   p.on('console',m=>{if(m.text().startsWith('ws connected'))console.log(name,m.text())});
   p.on('pageerror',e=>errors.push(e.message));
   p.on('console',m=>{if(m.type()==='error'||/^RTC |^WebRTC /.test(m.text())){console.log(m.text().slice(0,1500));errors.push(m.text())}});
   p.setDefaultTimeout(35000);
   await p.goto(url,{timeout:90000,waitUntil:'domcontentloaded'});await p.fill('#name',name);return p;
  }
  const a=await client('Май');
  const pic=async tag=>a.screenshot({path:path.join(__dirname,'check-'+tag+'.jpg'),quality:85});
  if(!netOnly){await a.waitForTimeout(850);await pic('menu')}
  if(process.argv.includes('menu'))return;
  if(!process.argv.includes('net')){
  await a.click('#solo');await a.waitForTimeout(900);await pic('yard');
  await a.keyboard.press('j');assert(await a.isDisabled('[data-do=return]'));await a.keyboard.press('j');
  await a.keyboard.down('d');await a.waitForTimeout(2100);await a.keyboard.up('d');
  await a.keyboard.down('w');await a.waitForTimeout(4550);await a.keyboard.up('w');await pic('hall');
  await a.keyboard.down('s');await a.waitForTimeout(4400);await a.keyboard.up('s');
  await a.keyboard.press('Escape');await a.click('[data-do="sound"]');await a.click('[data-do="back"]');
  await a.keyboard.press('Tab');await a.click('[data-do="pick2"]');await pic('book');
  await a.click('[data-do="return"]');await a.waitForSelector('[data-do="again"]');console.log('solo result ok');
  await a.reload();}
  await a.click('#create');await a.waitForSelector('#copy');
  const code=await a.innerText('#copy b');
  const b=await client('Июнь');await b.fill('#code',code);await b.click('#join');
  await a.waitForFunction(()=>document.querySelectorAll('#crew div').length===2,null,{polling:100});
  await a.click('#mic');await b.click('#mic');
  if(!relay)await a.waitForFunction(()=>document.querySelector('#crew').innerText.includes('P2P'),null,{timeout:22000});
  console.log('lobby',await a.innerText('#crew'),await b.innerText('#crew'));
  await a.click('#begin');await b.waitForSelector('#device');
  for(const p of [a,b])assert(await p.isHidden('#modal'));
  await a.keyboard.down('v');await b.keyboard.down('r');await a.waitForTimeout(2300);
  for(const p of [a,b]){
   const packets=await p.evaluate(async relay=>{
    if(relay)return window.voicePackets;
    const pc=window.pcs.at(-1);
    const audio=[...(await pc.getStats()).values()].filter(v=>v.type==='inbound-rtp'&&v.kind==='audio');
    return audio.reduce((n,t)=>n+t.packetsReceived,0);
   },relay);
   console.log(relay?'decoded speech buffers':'audio packets',packets);assert(packets>0);
  }
  await a.keyboard.up('v');await b.keyboard.up('r');await b.keyboard.press('j');
  await b.click('[data-do=pick3]');await b.click('[data-do=back]');await a.waitForTimeout(800);
  await a.keyboard.press('j');assert((await a.innerText('#sheet')).includes('Июнь · 100% · Ревенант'));
  assert(await a.isDisabled('[data-do=return]'));await a.keyboard.press('j');
  if(process.argv.includes('--gap')){
   const x=await a.evaluate(()=>window.guestPosition.x);
   await b.evaluate(x=>window.dropSprint={x,skipped:0},x);
   await b.keyboard.down('Shift');await b.keyboard.down('d');
   try{
    await b.waitForFunction(()=>window.dropSprint.resumed,null,{timeout:3500,polling:20});
    await a.waitForFunction(x=>window.guestPosition.x-x>=2.2,x,{timeout:2000,polling:20});
   }finally{await b.keyboard.up('d');await b.keyboard.up('Shift')}
   const skipped=await b.evaluate(()=>window.dropSprint.skipped);
   assert(skipped>1);console.log('Guest sprint accepted after skipped packets:',skipped);
  }
  async function drive(key,arrived){
   await a.keyboard.down(key);
   try{await a.waitForFunction(arrived,null,{timeout:8500,polling:30})}
   finally{
    await a.keyboard.up(key);
    console.log(key,await a.evaluate(()=>{const q=window.hostPosition;return q?[q.x,q.z,q.yaw]:null}));
   }
  }
  await drive('d',()=>window.hostPosition?.x>-.95);
  await drive('w',()=>window.hostPosition?.z<3.96);
  await drive('s',()=>window.hostPosition?.z>6.27);
  await a.keyboard.press('j');
  await a.click('[data-do=return]');await b.waitForSelector('[data-do=exit]');assert((await b.innerText('#sheet')).includes('Ревенант'));
  await a.click('[data-do=again]');await b.waitForSelector('#crew');
  console.log('multiplayer result and restart ok');
  assert(!errors.length,errors.join('\n').slice(0,800));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>process.exit(process.exitCode||0));

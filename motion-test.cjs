// Two browsers exchange real game packets on the local relay. Delay and
// re-order snapshots and input artificially, without changing game state.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
process.env.PORT='18631';require('./server.cjs');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking','--enable-gpu']});
 const errors=[];
 try{
  async function client(){
   const page=await browser.newPage({viewport:{width:720,height:460},deviceScaleFactor:.55});
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
   await page.route('**/app.mjs',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text())+
     '\nwindow.readScene=()=>({me,s,open});window.track=[];setInterval(()=>{if(me)track.push([performance.now(),me.x,me.z,me.yaw,s.players[net.id].ack])},15);'});
   });
   await page.addInitScript(()=>{
    window.RTCPeerConnection=undefined;
    const native=WebSocket.prototype.send;
    let states=0,commands=0;
    WebSocket.prototype.send=function(data){
     const m=JSON.parse(data);
     const delay=m.data?.k==='state'?[470,350,460,380][states++%4]:
      m.data?.k==='motion'?(++commands%8===0?145:45):m.data?.k==='action'?45:0;
     if(!delay)return native.call(this,data);
     setTimeout(()=>{if(this.readyState===1)native.call(this,data)},delay);
    };
   });
   await page.goto('http://127.0.0.1:18631/');
   return page;
  }
  const a=await client();await a.click('#create');await a.waitForSelector('#copy');
  const code=await a.innerText('#copy b');
  const b=await client();await b.fill('#code',code);await b.click('#join');
  await a.waitForFunction(()=>document.querySelectorAll('#crew div').length===2);
  await a.click('#begin');await b.waitForSelector('#device');
  const read=p=>p.evaluate(()=>window.readScene());
  const peer=(await read(b)).me.id;
  await Promise.all([a.keyboard.press('e'),b.keyboard.press('e')]);
  await b.waitForTimeout(900);
  const both=await read(b),host=await read(a);
  const held=Object.values(both.s.players).flatMap(p=>p.slots).filter(n=>n>=0);
  assert(held.length>0&&held.length<=2);assert.equal(new Set(held).size,held.length);
  assert.deepEqual(both.s.items.filter(o=>o.state==='hand').map(o=>o.id).sort(),held.sort());
  for(const id of held)assert.equal(host.s.items[id].state,'hand');
  await b.evaluate(()=>window.track.length=0);
  await b.keyboard.down('ShiftLeft');await b.keyboard.down('d');
  await b.waitForTimeout(1970);await b.keyboard.up('d');await b.keyboard.up('ShiftLeft');
  await b.waitForTimeout(950);
  const log=await b.evaluate(()=>window.track);
  const back=Math.max(0,...log.slice(1).map((v,i)=>log[i][1]-v[1]));
  const travelled=log.at(-1)[1]-log[0][1],last=await read(b),confirmed=(await read(a)).s.players[peer];
  console.log('Relay, delayed snapshots, shared pickup',held,'samples',log.length,'distance',travelled.toFixed(3),'max backwards',back.toFixed(4));
  assert(travelled>5.1&&back<.001);
  assert(Math.abs(confirmed.x-last.me.x)<.001);assert(Math.abs(confirmed.z-last.me.z)<.001);
  assert(log.every(q=>q[3]===log[0][3]),'camera yaw changed');
  assert.equal(errors.length,0,errors.join('\n'));
 }finally{await browser.close()}
})().then(()=>process.exit()).catch(e=>{console.error(e);process.exit(1)});

const WebSocket=require('ws'),assert=require('assert');
const site=process.argv[2]||'http://127.0.0.1:8787';
const pool=[];
async function join(code,protocol=2){
 return new Promise((ok,fail)=>{
  const s=new WebSocket(site.replace('http','ws')+'/signal',{origin:site,handshakeTimeout:18000});
  const t=setTimeout(()=>fail(Error('timeout')),20000);
  s.on('error',fail);s.on('open',()=>s.send(JSON.stringify({k:'join',protocol,code,name:'Тест '+pool.length})));
  s.once('message',raw=>{clearTimeout(t);const res=JSON.parse(raw);s.data=res;pool.push(s);ok(s)});
 })
}
(async()=>{
 const host=await join('');const code=host.data.code;
 const stale=await join(code,1);assert.equal(stale.data.k,'error');assert.match(stale.data.message,/Обнови страницу/);
 const b=await join(code),c=await join(code),d=await join(code);
 assert.equal(d.data.list.length,4);
 const e=await join(code);assert.equal(e.data.k,'error');
 const relay=new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('relay timeout')),8000);
  d.on('message',raw=>{const m=JSON.parse(raw);if(m.k==='relay'&&m.from===host.data.id&&m.data.test===true){clearTimeout(timer);resolve()}});
 });
 host.send(JSON.stringify({k:'relay',to:d.data.id,data:{test:true}}));await relay;
 console.log('4 members, stale version and overflow rejection, relay OK');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>pool.forEach(s=>s.close()));

'use strict';
const {createServer} = require('http');
const {readFile,readFileSync} = require('fs');
const {randomBytes,createHash} = require('crypto');
const {WebSocketServer,WebSocket} = require('ws');
const files={'/':'text/html','/ui.css':'text/css','/vendor/three.js':'text/javascript','/vendor/LICENSE.txt':'text/plain'};
for(const name of ['app','world','radio','logic','link','instruments','station','models','controls','motion','emf','grip','camcorder','projector','incense','tonic','tonic-pose']) files['/'+name+'.mjs']='text/javascript';
files['/charts.mjs']='text/javascript';
files['/linings.mjs']=files['/wall-charts.mjs']='text/javascript';
for(const name of ['overhead','mill','plates','fittings']) files['/'+name+'.mjs']='text/javascript';
const assets=new Map();
const models=['emf-05','ir-550','vesper','tr-204','v-124','folio','l-96','salt','incense','tonic','uv-365'];
const mime={glb:'model/gltf-binary',webp:'image/webp',wav:'audio/wav'};
for(const name of [...models.map(n=>n+'.glb'),'station.webp','relief.webp','boots.wav','lining.webp','lining-n.webp','joinery.webp','ceilings.webp','ceilings-n.webp','iron.webp','plates.webp','foundry.webp','mist.webp','recess.webp']){
 const path='/assets/'+name;
 const data=readFileSync(__dirname+'/web'+path);
 const tag='"'+createHash('sha256').update(data).digest('hex')+'"';
 assets.set(path,{data,tag,type:mime[name.split('.').pop()]});
}
const srv=createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Permissions-Policy','microphone=(self),camera=(),geolocation=()');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' wss: ws:; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
  let url=req.url.split('?')[0];
  if(url==='/favicon.ico'){res.writeHead(204);res.end();return}
  if(url==='/health'){res.end('zaton-ok');return}
  if(assets.has(url)){
    const {data,tag,type}=assets.get(url);
    res.setHeader('Cache-Control','public, no-cache');
    res.setHeader('ETag',tag);
    if(req.headers['if-none-match']===tag){res.writeHead(304);res.end();return}
    res.setHeader('Content-Type',type);
    res.setHeader('Content-Length',data.length);
    res.end(req.method==='HEAD'?undefined:data);return;
  }
  if(!Object.prototype.hasOwnProperty.call(files,url)){res.writeHead(404);res.end();return}
  readFile(__dirname+'/web/'+(url==='/'?'index.html':url.slice(1)),(err,data)=>{
    if(err){res.writeHead(404);res.end();return}
    res.setHeader('Content-Type',files[url]+'; charset=utf-8');
    res.end(data);
  });
});
const wss=new WebSocketServer({noServer:true,maxPayload:32768,perMessageDeflate:false});
srv.on('upgrade',(req,sock,head)=>{
  let origin;
  try{origin=new URL(req.headers.origin)}catch{return sock.destroy()}
  if(req.url!='/signal'||origin.host!==req.headers.host||wss.clients.size>=100)return sock.destroy();
  wss.handleUpgrade(req,sock,head,s=>wss.emit('connection',s));
});
const rooms=new Map();
const send=(s,m)=>{if(s.readyState===WebSocket.OPEN&&s.bufferedAmount<262144)s.send(JSON.stringify(m))};
function roster(r){
  const list=[...r.clients.values()].map(s=>({id:s.id,name:s.user}));
  for(const s of r.clients.values())send(s,{k:'roster',id:s.id,code:r.code,host:r.host,list});
}
wss.on('connection',s=>{
  s.id=randomBytes(6).toString('hex');s.alive=true;s.count=0;
  const timeout=setTimeout(()=>{if(!s.room)s.close()},12000);
  s.on('error',()=>{});s.on('pong',()=>s.alive=true);
  s.on('message',(raw,binary)=>{
    if(binary||++s.count>240)return s.close(1008);
    let m;try{m=JSON.parse(raw.toString())}catch{return}
    if(!m||typeof m!=='object')return;
    let r=s.room;
    if(!r){
      if(m.k!=='join')return;
      // Older clients have three slots and no movement acknowledgements.
      if(m.protocol!==2){send(s,{k:'error',message:'Версия игры изменилась. Обнови страницу.'});return s.close()}
      s.user=String(m.name||'Гость').replace(/[<>\x00-\x1F]/g,'').trim().slice(0,18)||'Гость';
      if(m.code){
        r=rooms.get(m.code);
        if(!r||r.lock||r.clients.size>=4){send(s,{k:'error',message:!r?'Комната не найдена':r.lock?'Группа уже выехала':'В комнате уже четверо'});return s.close()}
      }else{
        let code;do{code=randomBytes(4).toString('hex').toUpperCase()}while(rooms.has(code));
        r={code,host:s.id,clients:new Map(),lock:false};rooms.set(code,r);
      }
      clearTimeout(timeout);s.room=r;r.clients.set(s.id,s);roster(r);return;
    }
    if(m.k==='lock'&&s.id===r.host){r.lock=!!m.value;return}
    const peer=r.clients.get(m.to);
    if(!peer||peer===s||!['ice','sdp','relay'].includes(m.k))return;
    send(peer,{k:m.k,from:s.id,data:m.data});
  });
  s.on('close',()=>{
    clearTimeout(timeout);
    const r=s.room;if(!r)return;
    r.clients.delete(s.id);
    if(s.id===r.host){rooms.delete(r.code);for(const p of r.clients.values()){send(p,{k:'error',message:'Ведущий отключился'});p.close()}r.clients.clear()}
    else if(r.clients.size)roster(r);
  });
});
setInterval(()=>{for(const s of wss.clients)s.count=0},1000).unref();
setInterval(()=>{for(const s of wss.clients){if(!s.alive){s.terminate();continue}s.alive=false;s.ping()}},20000).unref();
srv.listen(Number(process.env.PORT||8787),'127.0.0.1',()=>console.log('Затон · http://127.0.0.1:'+srv.address().port));

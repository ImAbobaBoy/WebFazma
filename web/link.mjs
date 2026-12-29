import {acoustic,dist} from './logic.mjs';
export class Link{
 constructor(callback){
  this.on=callback;this.peers=new Map();this.list=[];this.id='local';this.host='local';this.volume=1;
 }
 join(name,code,attempt=1){
  const ws=this.ws=new WebSocket((location.protocol==='https:'?'wss':'ws')+'://'+location.host+'/signal');
  let joined=false;
  const failed=()=>{
   clearTimeout(timer);
   if(this.ws!==ws||this.error)return;
   this.ws=null;
   if(ws.readyState<2)ws.close();
   if(joined){this.on('error','Связь с сервером потеряна');return}
   if(attempt<2){this.join(name,code,attempt+1);return}
   this.on('error','Не удалось подключиться к комнате. Попробуй ещё раз.');
  };
  const timer=setTimeout(failed,9000);
  this.on('connecting',attempt===1?'Подключение…':'Сервер не ответил. Повторное подключение…');
  ws.onopen=()=>{if(ws===this.ws)this.send({k:'join',protocol:2,name,code})};
  ws.onclose=failed;
  ws.onmessage=async e=>{
   if(this.ws!==ws)return;
   const m=JSON.parse(e.data);
   if(m.k==='error'){clearTimeout(timer);this.error=true;this.on('error',m.message);return}
   if(m.k==='roster'){
    joined=true;clearTimeout(timer);
    Object.assign(this,{list:m.list,id:m.id,host:m.host,code:m.code});
    for(const [id,p] of this.peers)if(!m.list.some(u=>u.id===id)){p.pc?.close();p.audio?.pause();this.peers.delete(id)}
    for(const u of m.list)if(u.id!==this.id&&!this.peers.has(u.id))this.connect(u.id);
    this.on('roster');return;
   }
   let peer=this.peers.get(m.from);if(!peer)return;
   if(m.k==='relay'&&m.data?.k==='speech'){this.playPacket(peer,m.data);return}
   if(m.k==='relay'){this.on('data',m.data,m.from);return}
   const pc=peer.pc;if(!pc)return;
   try{
    if(m.k==='ice'){if(pc.remoteDescription)await pc.addIceCandidate(m.data);else peer.pending.push(m.data)}
    if(m.k==='sdp'){
     await pc.setRemoteDescription(m.data);
     if(m.data.type==='offer'){
      const tx=pc.getTransceivers().find(t=>t.receiver.track.kind==='audio');
      tx.direction='sendrecv';peer.sender=tx.sender;
      if(this.track)await peer.sender.replaceTrack(this.track);
     }
     for(const candidate of peer.pending.splice(0))await pc.addIceCandidate(candidate);
     if(m.data.type==='offer'){
      await pc.setLocalDescription(await pc.createAnswer());
      this.send({k:'sdp',to:m.from,data:pc.localDescription});
     }
    }
   }catch(e){console.warn('RTC',e.message)}
  }
 }
 send(m){if(this.ws?.readyState===1)this.ws.send(JSON.stringify(m))}
 async connect(id){
  const p={pending:[]};this.peers.set(id,p);
  if(!window.RTCPeerConnection)return;
  try{
   const pc=p.pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
   pc.onicecandidate=e=>{if(e.candidate)this.send({k:'ice',to:id,data:e.candidate})};
   const offer=this.id<id;
   const attach=ch=>{
    p.ch=ch;ch.onmessage=e=>{try{this.on('data',JSON.parse(e.data),id)}catch(err){console.warn(err)}};
    ch.onopen=ch.onclose=()=>this.on('status');
   };
   pc.ondatachannel=e=>attach(e.channel);
   pc.ontrack=e=>{
    const audio=p.audio=new Audio();audio.volume=p.gain||0;audio.autoplay=true;audio.srcObject=new MediaStream([e.track]);audio.play().catch(()=>{});
   };
   if(offer){
    p.sender=pc.addTransceiver('audio',{direction:'sendrecv'}).sender;
    if(this.track)await p.sender.replaceTrack(this.track);
    attach(pc.createDataChannel('game'));
    await pc.setLocalDescription(await pc.createOffer());
    this.send({k:'sdp',to:id,data:pc.localDescription});
   }
  }catch(e){console.warn('WebRTC недоступен',e.message)}
 }
 post(id,data){
  const p=this.peers.get(id);if(!p)return;
  if(p.ch?.readyState==='open'&&p.pc.connectionState!=='disconnected'){
   if(p.ch.bufferedAmount<65536||data.k!=='state')try{p.ch.send(JSON.stringify(data));return}catch{}
   else return;
  }
  this.send({k:'relay',to:id,data});
 }
 broadcast(data){for(const id of this.peers.keys())this.post(id,data)}
 async mic(){
  if(this.track){this.track.stop();this.track=null;this.rec?.disconnect();this.source?.disconnect()}
  else{
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
   this.track=stream.getAudioTracks()[0];this.track.enabled=false;
   // Send only while the talk key is down and only to peers without an RTC path.
   const a=this.ctx;
   if(a){
    this.source=a.createMediaStreamSource(stream);
    this.rec=a.createScriptProcessor(2048,1,1);
    this.rec.onaudioprocess=e=>{
     if(!this.track?.enabled||!this.active)return;
     const waiting=[...this.peers].filter(([,p])=>p.pc?.connectionState!=='connected');
     if(!waiting.length)return;
     const pcm=e.inputBuffer.getChannelData(0);let bytes='';
     for(let i=0;i<pcm.length;i+=4){
      const x=Math.min(1,Math.max(-1,(pcm[i]+pcm[i+1]+pcm[i+2]+pcm[i+3])*.25));
      bytes+=String.fromCharCode(128+Math.round(Math.sign(x)*Math.sqrt(Math.abs(x))*127));
     }
     const data={k:'speech',samples:btoa(bytes),hz:a.sampleRate/4};
     if(this.ws?.bufferedAmount<48000)for(const [to] of waiting)this.send({k:'relay',to,data});
    };
    this.source.connect(this.rec);this.rec.connect(a.destination);
   }
  }
  for(const p of this.peers.values())if(p.sender)await p.sender.replaceTrack(this.track);
 }
 speak(enabled){if(this.track)this.track.enabled=enabled}
 playPacket(peer,packet){
  const a=this.ctx;
  if(!a||!this.active||peer.pc?.connectionState==='connected'||!peer.gain||typeof packet.samples!=='string'||packet.samples.length>750||!Number.isFinite(packet.hz)||packet.hz<8000||packet.hz>48000)return;
  let str;try{str=atob(packet.samples)}catch{return}
  if(str.length!==512)return;
  const buffer=a.createBuffer(1,str.length,packet.hz),pcm=buffer.getChannelData(0);
  for(let i=0;i<str.length;i++){let x=(str.charCodeAt(i)-128)/127;pcm[i]=x*Math.abs(x)}
  const source=a.createBufferSource(),gain=a.createGain();source.buffer=buffer;gain.gain.value=peer.gain;
  source.connect(gain);gain.connect(a.destination);
  if(!peer.cursor||peer.cursor<a.currentTime||peer.cursor>a.currentTime+.27)peer.cursor=a.currentTime+.052;
  source.start(peer.cursor);peer.cursor+=buffer.duration;
 }
 listen(state){
  this.active=!!state&&!state.done;
  const me=state?.players[this.id];
  for(const [id,p] of this.peers){
    const q=state?.players[id];
    p.gain=me&&q?(q.dead&&!me.dead?0:q.radioTalk?1:Math.sqrt(acoustic(state,me,q))*Math.min(1,2.7/(.01+dist(q,me)))):0;
    p.gain*=this.volume;
    if(p.audio&&p.audio.volume!==p.gain)p.audio.volume=p.gain;
  }
 }
 resume(){for(const p of this.peers.values())p.audio?.play().catch(()=>{})}
}

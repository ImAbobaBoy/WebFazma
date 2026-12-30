import {zones,wall,doors,props,interference,clues,kinds,powered,aim,rooms,ready,possible,createGame,finish,tick,act,input,move,inside,reading,clamp,disconnect,placement,hand,deployables,sprintSpeed} from './logic.mjs';
import {World} from './world.mjs';
import {Radio} from './radio.mjs';
import {gaitOf,stepPeriod} from './logic.mjs';
import {Link} from './link.mjs';
import {device,pockets} from './instruments.mjs';
import {Controls,Settings} from './controls.mjs';
import {MotionLog} from './motion.mjs';
const $=s=>document.getElementById(s),canvas=$('view'),sheet=$('sheet'),modal=$('modal'),radio=new Radio();
const net=new Link(handle),prefs=new Controls(),settings=new Settings(sheet,prefs,applyAudio);
let world,game,s,me,open='',log=Array(7).fill(0),choice=-1,serverTime=-1;
let feed=null,history,locked=false,lookDrag=false;
let lastEvent=0,lastBeep=0,run=3,recover=0,keys={},lastMove=0,blockedUntil=0;
const solo=()=>net.id==='local',lead=()=>net.host===net.id;
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const name=()=>$('name').value.trim()||'Наблюдатель';
const msg=v=>$('error').textContent=v;
const btn=(id,title,cls='',off=false)=>'<button data-do="'+id+'" class="'+cls+'" '+(off?'disabled':'')+'>'+title+'</button>';
const heading=title=>'<h2>'+title+'</h2>';
function applyAudio(){
 radio.volume(prefs);
 net.volume=prefs.master*prefs.voice/10000;
 net.listen(s);
}
applyAudio();
function handle(kind,m,id){
 if(kind==='connecting'){msg(m);return}
 if(kind==='error'){
  if(s){show('problem',heading('Связь прервана')+'<p>'+esc(m)+'</p>'+btn('exit','Вернуться','dark'))}
  else{msg(m);$('front').hidden=false;$('lobby').hidden=true;$('create').disabled=$('join').disabled=$('solo').disabled=false}
  return;
 }
 if(kind==='roster'||kind==='status'){
  if(game&&!game.s.done){
    for(const who of Object.keys(game.s.players))if(!net.list.some(q=>q.id===who)){
      disconnect(game,who);
    }
  }
  if(!s)lobby();
  return;
 }
 if(!m||typeof m!=='object')return;
 if(lead()&&game&&kind==='data'){
  if(m.k==='motion')input(game,id,m);
  if(m.k==='action')act(game,id,m);
 }else if(id===net.host&&kind==='data'){
  if(m.k==='state'&&m.s?.players?.[net.id]&&m.s.t>serverTime){
   serverTime=m.s.t;
   if(!s)enter(m.s);
   else{s=m.s;updateLocal()}
   if(s.done&&open!=='result')endScreen();
  }
  if(m.k==='lobby')resetLobby();
 }
}
function lobby(){
 msg('');
 $('front').hidden=true;$('lobby').hidden=false;$('copy').querySelector('b').textContent=net.code;
 $('crew').innerHTML=net.list.map(p=>'<div>'+esc(p.name)+'<small>'+(p.id===net.host?'ведущий · ':'')+(p.id===net.id?'вы':net.peers.get(p.id)?.ch?.readyState==='open'?'P2P':'сервер')+'</small></div>').join('');
 $('begin').disabled=!lead();$('begin').textContent=lead()?'Выехать →':'Ждём ведущего';
}
function connect(code){
 if(!world)return;
 radio.start();net.ctx=radio.ctx;msg('');$('create').disabled=$('join').disabled=$('solo').disabled=true;
 localStorage.setItem('zatonName',name());
 net.error=false;net.join(name(),code);
}
$('name').value=localStorage.getItem('zatonName')||'';
$('code').value=location.hash.slice(1,9).toUpperCase();
$('create').onclick=()=>connect('');
$('join').onclick=()=>{const code=$('code').value.trim().toUpperCase();if(!/^[A-F0-9]{8}$/.test(code))return msg('Нужен код комнаты из восьми символов');connect(code)};
$('code').onkeydown=e=>{if(e.key==='Enter')$('join').click()};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(location.origin+'/#'+net.code);$('copy').querySelector('small').textContent='Ссылка скопирована'}catch{msg('Передай друзьям код комнаты')}};
$('mic').onclick=toggleMic;
async function toggleMic(){
 try{
  await net.mic();
  $('mic').textContent=net.track?'Микрофон включён':'Микрофон выключен';msg('');
  if(open==='settings')preferences('sound');
 }catch{
  const warning='Микрофон недоступен';
  if(open==='settings')settings.warn(warning);else msg(warning);
 }
}
$('leave').onclick=()=>{location.hash='';location.reload()};
$('how').onclick=()=>preferences();
$('solo').onclick=()=>{if(!world)return;localStorage.setItem('zatonName',name());net.list=[{name:name(),id:net.id}];start()};
$('begin').onclick=start;
function start(){
 if(!lead()||!world)return;
 radio.start();net.ctx=radio.ctx;net.resume();
 game=createGame(net.list);net.send({k:'lock',value:true});
 enter(game.s);sendState();
}
function sendState(){if(!solo())net.broadcast({k:'state',s:game.s})}
function enter(state){
 movedAt=stamp=performance.now();
 lastFoot=-Infinity;radio.steps.clear();
 run=3;recover=lastBeep=lastEvent=lastMove=0;
 s=state;me={...s.players[net.id]};choice=-1;log.fill(0);history=new MotionLog();
 $('menu').hidden=true;$('device').hidden=$('reticle').hidden=false;
 feed=null;back();
}
function resetLobby(){
 net.listen(null);feed=null;s=null;game=null;me=null;serverTime=-1;open='';modal.hidden=true;document.exitPointerLock?.();
 $('menu').hidden=false;$('weather').className='';$('monitor').hidden=$('device').hidden=$('belt').hidden=$('reticle').hidden=true;
 net.send({k:'lock',value:false});lobby();
}
function updateLocal(){
 const a=s.players[net.id];if(!a)return;
 Object.assign(me,{san:a.san,dead:a.dead,slots:a.slots,slot:a.slot,tool:a.tool,smoke:a.smoke,tonicUntil:a.tonicUntil,radio:a.radio,answer:a.answer});
 history.receive(s,me,a,lead());
 if(me.dead){me.tool=-1;me.lamp=false;feed=null}
 if(open==='journal'&&!s.done&&journalKey()!==journalStamp)journal();
}
function endScreen(){
 net.speak(false);net.listen(null);feed=null;
 const mine=s.players[net.id];
 $('monitor').hidden=$('device').hidden=$('belt').hidden=$('reticle').hidden=true;
 $('weather').className='';
 const person=p=>'<div class="article"><b>'+esc(p.name)+'</b> · '+(p.dead?'погиб':'жив')+' · '+(kinds[p.pick]?.name||'без версии')+(p.pick===s.done.type?' ✓':'')+'</div>';
 show('result',heading(kinds[s.done.type].name)+
 '<h3>'+s.done.e.map(i=>clues[i]).join(' · ')+'</h3>'+
 '<p class="sub">'+clock(s.done.time)+' · '+rooms[s.done.home][2]+' · Охот '+s.done.hunts+'</p>'+
 Object.values(s.players).map(person).join('')+
 (mine.dead&&mine.cause?'<p>'+esc(mine.cause)+'</p>':'')+
 '<div class="bar">'+(lead()?btn('again',solo()?'Новый выезд':'В комнату','dark'):'<p>Ждём ведущего</p>')+btn('exit','В меню')+'</div>');
}
function actHere(a,v){
 if((a==='place'||a==='drop')&&hand(s,me)&&!placement(s,me,hand(s,me),a==='drop'))blockedUntil=performance.now()+410;
 const m={k:'action',a,v};
 motion();
 if(lead()){act(game,net.id,m);updateLocal()}else net.post(net.host,m);
}
function lock(){
 if(!s||s.done||open||document.pointerLockElement===canvas)return;
 try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
}
document.addEventListener('pointerlockchange',()=>{
 const was=locked;
 locked=document.pointerLockElement===canvas;
 lastLook=-Infinity;
 if(locked)lookDrag=false;
 if(was&&!locked&&s&&!s.done&&!open)preferences();
});
function release(){
 keys={};lookDrag=false;lastLook=-Infinity;net.speak(false);
 if(me)me.preview=me.voice=me.radioTalk=me.walk=me.run=me.focus=false;
}
function back(){
 open='';modal.hidden=true;settings.binding='';release();
 if(s){movedAt=stamp=performance.now();net.resume();lock()}
}
function show(kind,html){
 release();
 const changed=open!==kind;
 open=kind;sheet.dataset.screen=kind;sheet.innerHTML=html;modal.hidden=false;
 if(changed)sheet.scrollTop=0;
 if(document.pointerLockElement)document.exitPointerLock();
}
function preferences(tab=settings.tab){
 show('settings',settings.html(tab,!!s,!solo(),!!net.track));sheet.scrollTop=0;
}
function clock(t){return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}
function plan(){
 const box=(x,z,w,d,c)=>'<rect x="'+(x-w/2)+'" y="'+(z-d/2)+'" width="'+w+'" height="'+d+'" fill="'+c+'"/>';
 return '<figure class="plan"><svg viewBox="-16 -19 33 27" aria-label="План помещений станции">'+
  zones.map(([a,b,c,d],i)=>box((a+c)/2,(b+d)/2,c-a,d-b,i<8?'#d5c9ab':'#c3c6aa')).join('')+
  props.map(([,x,z,w,d])=>box(x,z,w,d,'#afa789')).join('')+
  wall.map(([x,z,w,d])=>box(x,z,Math.max(w,.205),Math.max(d,.205),'#3b4339')).join('')+
  doors.map(({x,z,nx})=>box(x,z,nx?.155:1.32,nx?1.32:.155,'#9b522a')).join('')+
  rooms.slice(0,8).map(([x,z],i)=>'<circle cx="'+x+'" cy="'+z+'" r="1.02" fill="#263e38"/><text x="'+x+'" y="'+(z+.51)+'" text-anchor="middle" fill="#fff4d8" font-size="1.45" font-weight="bold">'+(i+1)+'</text>').join('')+
  '<text x="0" y="7.18" font-size="1.32" font-weight="bold" text-anchor="middle" fill="#39433a">↑ ВХОД</text></svg><figcaption>'+
  rooms.slice(0,8).map(([, ,name],i)=>'<span><b>'+(i+1)+'</b> '+name+'</span>').join('')+'</figcaption></figure>';
}
function mapView(){
 show('plan',heading('План станции')+plan()+btn('back','Закрыть','dark'));
}
function cameras(){return s.items.filter(o=>o.gear===3&&o.state==='floor'&&o.setup&&o.on)}
function watch(){
 if(inside(me)||me.dead)return;
 const cams=cameras();
 if(!cams.length){show('cameras',heading('Видеопост')+'<p>Нет сигнала</p>'+btn('back','Назад','dark'));return}
 feed=cams[0].id;back();
}
let journalStamp;
function journalKey(){return JSON.stringify([s.entered,ready(s),Object.values(s.players).map(v=>[v.id,v.dead,Math.ceil(v.san),v.pick])])}
function journal(){
 if(!s)return;
 journalStamp=journalKey();
 const can=ready(s);
 const take=btn('return','Завершить выезд','dark',!can);
 const rows=kinds.map((g,i)=>{
  const valid=possible(g,log);
  return btn('pick'+i,'<b>'+g.name+(choice===i?' ✓':'')+'</b><span>'+g.e.map(n=>clues[n]).join(' · ')+'</span>',
   'version'+(choice===i?' selected':'')+(valid?'':' reject'));
 }).join('');
 const roster=Object.entries(s.players).map(([id,v])=>esc(v.name)+' · '+(v.dead?'погиб':Math.ceil(v.san)+'%')+' · '+(kinds[id===net.id?choice:v.pick]?.name||'—')).join('<br>');
 show('journal',heading('Журнал')+'<div class="columns"><div><h3>Улики</h3>'+
 clues.map((c,i)=>btn('clue'+i,c+'<span>'+(log[i]===1?'✓':log[i]===2?'×':'○')+'</span>',log[i]===1?'selected':log[i]===2?'struck':'')).join('')+
 '</div><div><h3>Версия</h3>'+rows+'</div></div><div class="article">'+roster+'</div><div class="bar">'+btn('back','Закрыть','dark')+btn('plan','План')+(!inside(me)&&!me.dead?btn('watch','Камеры'):'')+(lead()?take:'')+'</div>');
}
sheet.onclick=e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.dataset.bind){settings.capture(b.dataset.bind);return}
 const a=b.dataset.do,n=+a.match(/[0-9]+$/)?.[0];
 if(a==='controls'||a==='sound'){preferences(a);return}
 if(a==='reset'){
  const ok=prefs.reset(settings.tab);applyAudio();preferences();
  if(!ok)settings.warn('Сохранить настройки не удалось');
 }
 if(a==='plan')mapView();
 if(a==='watch')watch();
 if(a==='back')back();
 if(a==='mic')toggleMic();
 if(a==='again'){if(solo())start();else{net.broadcast({k:'lobby'});resetLobby()}}
 if(a==='return'&&lead()&&finish(game)){s.t+=.001;sendState();endScreen()}
 if(a==='exit'){
   if(s&&!s.done&&open!=='problem'&&!confirm(lead()&&!solo()?'Завершить игру для всех?':'Покинуть игру?'))return;
   if(solo()){
    resetLobby();$('front').hidden=false;$('lobby').hidden=true;return;
   }
   location.replace(location.origin+'/');if(location.pathname==='/'&&!location.hash)location.reload();
 }
 if(a.startsWith('clue')){log[n]=(log[n]+1)%3;journal()}
 if(a.startsWith('pick')){choice=choice===n?-1:n;actHere('pick',choice);journal()}
};
function select(i){if(me&&!me.dead)actHere('slot',i)}
function motion(){
 if(!me||me.dead)return;
 const {x,z,yaw,pitch,crouch,lamp,voice,walk,radioTalk,run}=me;
 const m={k:'motion',x,z,yaw,pitch,crouch,lamp,voice,walk,radioTalk,run};
 if(lead())input(game,net.id,m,true);
 else{m.seq=history.record(me);net.post(net.host,m)}
}
function cycle(dir){
 if(feed!==null){
  const cams=cameras();
  feed=cams[(cams.findIndex(o=>o.id===feed)+dir+cams.length)%cams.length]?.id??null;return;
 }
 const count=me.slots.length;
 for(let i=1;i<=count;i++){
  const n=(me.slot+i*dir+count)%count;
  if(me.slots[n]>=0){select(n);break}
 }
}
function press(code){
 if(open==='problem'||open==='result')return;
 if(open==='settings'&&settings.binding){settings.assign(code);return}
 if(code==='Escape'){if(open)back();else preferences();return}
 if(!s||s.done||open==='settings')return;
 const a=prefs.action(code);if(!a)return;
 if(a==='journal'||a==='journalAlt'){if(open)back();else journal();return}
 if(a==='map'){if(open==='plan')back();else if(!open||open==='journal')mapView();return}
 if(a==='monitor'){
  if(open==='cameras')back();
  else if(!open){if(feed===null)watch();else feed=null}
  return;
 }
 if(open)return;
 if(a==='next'||a==='prev'){cycle(a==='next'?1:-1);return}
 if(feed!==null){
  if(a==='left'||a==='right')cycle(a==='right'?1:-1);
  if(a==='talk'||a==='radio')keys[a]=true;
  return;
 }
 keys[a]=true;
 if(a==='crouch')me.crouch=!me.crouch;
 if(a==='lamp'&&!me.dead)me.lamp=!me.lamp;
 if(a.startsWith('slot'))select(+a.slice(-1));
 if(a==='use')actHere('use');
 if(a==='power')actHere('toggle');
 if(a==='place'&&deployables.includes(me.tool)&&!code.startsWith('Wheel')){me.preview=me.slots[me.slot]+1;return}
 if(['interact','drop','place'].includes(a))actHere(a);
}
window.addEventListener('keydown',e=>{
 const capturing=open==='settings'&&settings.binding;
 if((e.metaKey||e.ctrlKey||e.altKey)&&!capturing&&!prefs.action(e.code)&&e.code!=='Escape')return;
 if(capturing||e.code==='Escape'||s&&!s.done&&open!=='settings'&&prefs.action(e.code))e.preventDefault();
 if(!e.repeat)press(e.code);
});
function lift(code){
 const a=prefs.action(code);if(a)keys[a]=false;
 if(a==='place'&&me?.preview){
  if(me.slots[me.slot]+1===me.preview&&!open&&!me.dead&&feed===null)actHere('place');
  me.preview=false;
 }
}
window.addEventListener('keyup',e=>lift(e.code));
window.addEventListener('blur',release);
let wheelAt=-Infinity;
window.addEventListener('wheel',e=>{
 if(!e.deltaY||!(s&&!open||open==='settings'&&settings.binding))return;
 e.preventDefault();
 if(performance.now()-wheelAt<135)return;
 wheelAt=performance.now();press(e.deltaY<0?'WheelUp':'WheelDown');
},{passive:false});
window.addEventListener('contextmenu',e=>{if(s||open==='settings')e.preventDefault()});
window.addEventListener('mousedown',e=>{
 if(open==='settings'&&settings.binding){
  if(!e.button&&e.target.closest('button,input'))return;
  e.preventDefault();press('Mouse'+e.button);return;
 }
 if(!me||open)return;
 e.preventDefault();radio.start();net.resume();
 if(!document.pointerLockElement){
  lock();lookDrag=true;
  if(e.button===0)return;
 }
 press('Mouse'+e.button);
});
window.addEventListener('mouseup',e=>{lookDrag=false;lift('Mouse'+e.button)});
// Inspect individual mouse reports. A fast sweep may cover the whole screen
// in one rendered frame, whereas a cursor warp arrives as one large jump.
let lastLook=-Infinity,lastX=0,lastY=0,pendingLook=false;
function look({movementX:x,movementY:y,timeStamp:t}){
 if(!Number.isFinite(x)||!Number.isFinite(y)||(!x&&!y))return;
 const size=Math.max(Math.abs(x),Math.abs(y));
 if(size>320){lastLook=-Infinity;return}
 // A low polling rate can also produce large reports. Only defer the first
 // suspect one, and restore it if a similar report immediately follows.
 const previous=Math.max(Math.abs(lastX),Math.abs(lastY));
 const follows=t-lastLook<=32&&x*lastX+y*lastY>0&&size<=previous*3;
 const defer=size>100&&!follows;
 if(pendingLook&&follows&&size>=previous*.6)rotate(lastX,lastY);
 pendingLook=defer;
 lastLook=t;lastX=x;lastY=y;
 if(!defer)rotate(x,y);
}
function rotate(x,y){
 const amount=(me.focus?.00105:.0021)*prefs.sensitivity/100;
 me.yaw-=x*amount;me.pitch=clamp(me.pitch-y*amount,-1.48,1.48);
}
window.addEventListener(window.PointerEvent?'pointermove':'mousemove',e=>{
 if(!me||open||feed!==null||(!locked&&!lookDrag)||!document.hasFocus())return;
 if(e.pointerType&&e.pointerType!=='mouse')return;
 const samples=e.getCoalescedEvents?.();
 if(samples?.length){for(const sample of samples)look(sample)}
 else look(e);
});
// Position is local. Consume elapsed time once, whether the next consumer
// is a rendered frame or a simulation tick. Only the tick sends movement.
let movedAt=0,lastFoot=-Infinity;
function moveLocal(ms){
 if(ms<=movedAt)return;
 const dt=Math.min(.21,(ms-movedAt)/1000),now=ms/1000;
 movedAt=ms;
 const a=me;
 a.focus=!!keys.focus;
 if(!lead()&&!a.dead)history.correct(s,a,dt);
 let x=(+!!keys.right)-(+!!keys.left),z=(+!!keys.backward)-(+!!keys.forward);
 const len=feed!==null?0:Math.hypot(x,z);a.walk=!!len;
 const sprint=len&&!a.crouch&&keys.sprint&&run>0;
 a.run=!!sprint;
 if(sprint){run=Math.max(0,run-dt);recover=now+(run<=0?5:2)}
 else if(now>=recover){run=run<=0?3:Math.min(3,run+dt)}
 if(len){
  const amount=(a.dead?4:a.crouch?1.13:sprint?sprintSpeed:1.75)*dt/len;
  const old={x:a.x,z:a.z};
  move(a,(x*Math.cos(a.yaw)+z*Math.sin(a.yaw))*amount,(z*Math.cos(a.yaw)-x*Math.sin(a.yaw))*amount,!!s.hunt&&inside(a)&&!a.dead,a.dead?null:s);
  if(!a.dead&&s.hunt&&!inside(old)&&inside(a))Object.assign(a,old);
  if(a.x===old.x&&a.z===old.z)a.walk=a.run=false;
  // Play the local heel at the point of contact. The host still controls AI
  // hearing and broadcasts steps for the other players.
  if(a.walk&&!a.dead&&now-lastFoot>=stepPeriod(a)){
   radio.play({k:'walk',who:a.id,x:a.x,z:a.z,gait:gaitOf(a)},a,s);
   lastFoot=now;
  }
 }
}
function advance(dt,now){
 const a=me;
 a.voice=!!(keys.talk&&net.track);a.radioTalk=!!(keys.radio&&net.track);
 net.speak(a.voice||a.radioTalk);
 if(lead()||now-lastMove>.05){motion();lastMove=now}
 if(lead()){tick(game,dt);updateLocal();if(s.done){sendState();endScreen()}}
 net.listen(s);
 radio.environment(inside(a));
 const fail=interference(s,a);
 if(fail&&!a.failed&&(a.lamp||powered(s,a)&&a.tool<5))radio.play({...a,k:'buzz'},a);
 a.failed=fail;
 for(const event of s.events)if(event.id>lastEvent){
  if(event.k!=='walk'||event.who!==a.id)radio.play(event,a,s);
  lastEvent=event.id;
 }
 if(a.tool===0&&!a.dead){
  const {emf}=reading(s,a);
  if(emf>1&&now-lastBeep>1/emf){radio.play({...a,k:'beep'},a);lastBeep=now}
 }
}
let stamp=performance.now(),lastFrame=0;
function simulate(){
 const now=performance.now();const dt=Math.min(.21,(now-stamp)/1000);stamp=now;
 if(s&&!s.done&&!(solo()&&open==='settings')){moveLocal(now);advance(dt,now/1000)}
}
setInterval(()=>{if(s&&!s.done&&lead()&&!solo())sendState()},80);
setInterval(simulate,25);
function frame(now){
 requestAnimationFrame(frame);
 if(!world||(!s&&now-lastFrame<33))return;lastFrame=now;
 if(!s){world.menu(now/1000);return}
 if(s.done||solo()&&open==='settings')return;
 moveLocal(performance.now());
 const cam=feed===null?null:cameras().find(o=>o.id===feed);
 if(!cam)feed=null;
 world.draw(s,me,net.id,now/1000,cam);
 const optic=cam||me.tool===3&&powered(s,me);
 const screen=$('device'),dot=$('reticle'),weather=$('weather'),monitor=$('monitor');
 const hide=!!cam||me.focus;
 const hideFlat=hide||me.smoke>s.t||me.tonicUntil>s.t||!!world.equipment[me.tool]&&!(me.tool===3&&world.video.failed);
 if(screen.hidden!==hideFlat)screen.hidden=hideFlat;
 if(dot.hidden!==!!cam)dot.hidden=!!cam;
 if(!hideFlat)device(screen,s,me,now/1000);
 const belt=$('belt'),off=hide||me.dead||!!open;
 if(belt.hidden!==off)belt.hidden=off;
 if(!off)pockets(belt,s,me);
 const effect=me.dead?'dead':optic?('camera'+(interference(s,cam||me)?' dropout':'')):'';
 if(weather.className!==effect)weather.className=effect;
 if(monitor.hidden!==!cam)monitor.hidden=!cam;
 if(cam){
  const feeds=cameras();
  const caption='CAM '+String(feeds.indexOf(cam)+1).padStart(2,'0')+' / '+feeds.length;
  if(monitor.textContent!==caption)monitor.textContent=caption;
  return;
 }
 const target=aim(s,me);
 const invalid=now<blockedUntil||me.preview&&hand(s,me)&&!placement(s,me,hand(s,me));
 const state=invalid?'blocked':target?(target.what==='item'&&!me.slots.includes(-1)?'full':'reach'):'';
 if(dot.className!==state)dot.className=state;
}
try{world=new World(canvas);requestAnimationFrame(frame)}
catch(e){msg('Не удалось запустить WebGL 2. Нужен браузер с аппаратным ускорением.');console.error(e)}

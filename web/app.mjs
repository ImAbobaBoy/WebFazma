import {zones,wall,doors,props,interference,clues,kinds,gear,instructions,hand,powered,lockerOf,aim,rooms,ready,possible,createGame,finish,tick,act,input,move,dist,inside,reading,clamp} from './logic.mjs';
import {World} from './world.mjs';
import {Radio} from './radio.mjs';
import {Link} from './link.mjs';
import {device} from './instruments.mjs';
const $=s=>document.getElementById(s),canvas=$('view'),sheet=$('sheet'),modal=$('modal'),radio=new Radio();
const net=new Link(handle);
let world,game,s,me,open='',page='',log=Array(7).fill(0),choice=-1,slot=0,serverTime=-1;
let feed=null,armed=false;
let lastEvent=0,lastStep=0,lastBeep=0,run=3,recover=0,keys={},lastMove=0,lookDrag=false;
const solo=()=>net.id==='local',lead=()=>net.host===net.id;
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const name=()=>$('name').value.trim()||'Наблюдатель';
const msg=v=>$('error').textContent=v;
const btn=(id,title,cls='',off=false)=>'<button data-do="'+id+'" class="'+cls+'" '+(off?'disabled':'')+'>'+title+'</button>';
const heading=title=>'<div class="kicker">Гидропост 04 &nbsp; / &nbsp; Северная протока</div><h2>'+title+'</h2>';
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
      for(const c of game.s.cabinets)if(c.by===who){c.by=null;c.open=true}
      for(const i of game.s.players[who].slots)if(game.s.items[i])game.s.items[i].state='stock';
      delete game.s.players[who];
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
   else{s=m.s;updateLocal();if(open==='rack'&&rackKey()!==rackStamp)rack()}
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
 try{await net.mic();$('mic').textContent=net.track?'Микрофон · V рядом / R рация':'Микрофон выключен';msg('');page=''}
 catch{msg('Нет доступа к микрофону. Проверь разрешения браузера.');if(s)page='Микрофон недоступен'}
 if(open==='journal')journal();
}
$('leave').onclick=()=>{location.hash='';location.reload()};
$('how').onclick=help;
$('solo').onclick=()=>{if(!world)return;localStorage.setItem('zatonName',name());net.list=[{name:name(),id:net.id}];start()};
$('begin').onclick=start;
function start(){
 if(!lead()||!world)return;
 radio.start();net.resume();
 game=createGame(net.list);net.send({k:'lock',value:true});
 enter(game.s);sendState();
}
function sendState(){if(!solo())net.broadcast({k:'state',s:game.s})}
function enter(state){
 movedAt=performance.now();
 run=3;recover=0;lastStep=0;lastBeep=0;
 s=state;me={...s.players[net.id]};lastEvent=0;run=3;choice=-1;log.fill(0);slot=0;page='';
 $('menu').hidden=true;$('device').hidden=$('reticle').hidden=false;
 net.resume();feed=null;brief();
}
function resetLobby(){
 net.listen(null);feed=null;s=null;game=null;me=null;serverTime=-1;open='';modal.hidden=true;document.exitPointerLock?.();
 $('menu').hidden=false;$('weather').className='';$('device').hidden=$('reticle').hidden=true;
 if(solo()){location.reload();return}
 net.send({k:'lock',value:false});lobby();
}
function updateLocal(){
 const a=s.players[net.id];
 if(!a)return;
 const before=me.hidden;const hidden=lockerOf(s,a);
 Object.assign(me,{san:a.san,dead:a.dead,slots:a.slots,slot:a.slot,tool:a.tool,scan:a.scan,smoke:a.smoke,radio:a.radio,answer:a.answer,hidden});
 if(open!=='rack')slot=a.slot;
 if(!a.dead&&(before!==hidden||dist(me,a)>.94||s.hunt&&inside(me)!==inside(a))){
  me.x=a.x;me.z=a.z;
  if(before!==hidden){me.yaw=a.yaw;me.pitch=a.pitch}
 }
 if(me.dead){me.tool=-1;me.lamp=false;feed=null}
 if(open==='journal'&&!s.done&&journalKey()!==journalStamp)journal();
}
function endScreen(){
 net.speak(false);net.listen(null);feed=null;const mine=s.players[net.id];let correct=mine.pick===s.done.type;
 $('monitor').hidden=$('device').hidden=$('reticle').hidden=true;
 $('weather').className='';
 const person=(p)=>'<div class="article"><b>'+esc(p.name)+'</b> · '+(p.dead?'погиб':'жив')+' · '+(kinds[p.pick]?.name||'без версии')+(p.pick===s.done.type?' ✓':'')+'</div>';
 show('result',heading(correct?'Версия подтверждена':'Расследование завершено')+
 '<h3>'+kinds[s.done.type].name+'</h3><p>'+s.done.e.map(i=>clues[i]).join(' · ')+'</p>'+Object.values(s.players).map(person).join('')+
 '<p class="sub">С начала расследования '+clock(s.done.time)+' · '+rooms[s.done.home][2]+' · Охот '+s.done.hunts+'</p>'+
 s.done.report.map(r=>'<div class="article">'+clock(r.time)+' &nbsp; '+esc(r.reason)+'</div>').join('')+
 '<div class="bar">'+(lead()?btn('again',solo()?'Новый выезд':'В комнату','dark'):'<p>Ждём ведущего</p>')+btn('exit','В меню')+'</div>');
}
function actHere(a,v){
 const m={k:'action',a,v,slot};
 if(lead()){motion();act(game,net.id,m);updateLocal()}else{motion();net.post(net.host,m)}
}
function lock(){
 if(!s||open||document.pointerLockElement===canvas)return;
 try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
}
function back(){
 open='';modal.hidden=true;keys={};
 if(s){net.resume();lock()}
}
function show(kind,html){
 keys={};net.speak(false);if(me)me.voice=false;
 const changed=open!==kind;
 open=kind;sheet.innerHTML=html;modal.hidden=false;
 if(changed)sheet.scrollTop=0;
 if(document.pointerLockElement)document.exitPointerLock();
}

function clock(t){return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}
const controls=[
 ['WASD · мышь','Движение и обзор'],['Shift / C','Бежать / присесть'],['1 2 3 · колесо','Сменить предмет'],['F / ПКМ','Фонарь / питание прибора'],['E','Дверь, выключатель, шкаф, предмет под прицелом. С полными руками меняет выбранную вещь на лежащую.'],['ЛКМ','Применить предмет или установить перед собой'],['G','Положить. Блокнот раскроется сам.'],['Q','Удерживай, чтобы рассмотреть предмет'],['P','План станции'],['B / M','Снаружи — склад / видеопост'],['V / R','Говорить рядом / передавать по рации'],['J / Tab','Журнал, улики, выбор версии и отъезд']
];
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
function brief(){
 show('brief',heading('Ночная смена')+'<div class="columns"><div>'+plan()+'<p class="sub">План по P. Щит слева от входа.</p></div><div><h3>Определи, кто остался на посту</h3><p>Возьми термометр <b>3</b> и включи его <b>ПКМ</b>. Найди самую холодную комнату. Проверь задетые вещи измерителем ЭМП <b>1</b>, двери и окна освети УФ <b>2</b>.</p><p><b>B</b> открывает склад снаружи. Ставь приборы левой кнопкой. Блокнот раскрывается и на <b>G</b>. Зажми <b>Q</b>, чтобы рассмотреть страницы. Камеры с улицы — <b>M</b>.</p><p>Наведи прицел и нажми <b>E</b>, чтобы открыть дверь или шкаф. Нажми ещё раз, чтобы спрятаться в шкафу. Погаси фонарь <b>F</b>, выключи прибор и молчи.</p><p>Отмечай улики в <b>J</b>. Выбери версию и выйди из здания.</p></div></div><div class="bar">'+btn('back','К станции →','dark')+btn('rack','Снаряжение')+btn('help','Все клавиши')+'</div>');
}
function mapView(){
 show('plan',heading('План станции')+plan()+btn('back','Закрыть','dark'));
}
function help(){
 show('help',heading('Справочник смены')+'<div class="columns"><div>'+plan()+'<p>Щит включается по E. Фонарь не защищает рассудок. Когда дверь на улицу заперлась, у тебя три секунды на отрыв.</p><p>Разорви линию видимости до укрытия. Чтобы спрятаться, открой шкаф и нажми E ещё раз. Для выхода нажми E изнутри. Не выдавай себя светом и разговором.</p><p class="sub">До четырёх игроков. Ведущий держит вкладку открытой. Если прямой канал недоступен, голос при нажатии V или R передаётся через сервер.</p></div><div>'+
 controls.map(([a,b])=>'<div class="article"><b>'+a+'</b> · '+b+'</div>').join('')+'</div></div>'+btn(s?'journal':'back','Назад','dark'));
}
function rackKey(){return JSON.stringify([me.slots,s.items.map(o=>o.state)])}
let rackStamp;
function rack(){
 if(!s||inside(me)||me.dead)return;
 rackStamp=rackKey();
 show('rack',heading('Снаряжение')+'<div class="radio">'+me.slots.map((k,i)=>btn('slot'+i,(i+1)+' · '+(gear[s.items[k]?.gear]||'Свободно'),i===slot?'selected':'')).join('')+
 '</div><p class="sub">Выбери место и прибор. Установленные вещи остаются на станции. Чтобы вернуть их, наведи прицел и нажми E.</p><div class="gear">'+gear.map((g,i)=>{
  const present=me.slots.some(n=>s.items[n]?.gear===i),left=s.items.filter(o=>o.state==='stock'&&o.gear===i).length;
  return btn('gear'+i,'<b>'+g+'</b> · '+(present?'в руках':left?'осталось '+left:'нет на складе')+'<span class="sub">'+instructions[i]+'</span>',present?'selected':'',!present&&!left);
 }).join('')+'</div><div class="bar">'+btn('back','Закрыть','dark')+'</div>');
}
function cameras(){return s.items.filter(o=>o.gear===3&&o.state==='floor'&&o.setup&&o.on)}
function watch(){
 if(inside(me)||me.dead)return;
 const cams=cameras();
 if(!cams.length){show('cameras',heading('Видеопост')+'<p>Нет сигнала. Возьми камеру на складе, направь её на нужный участок комнаты и установи левой кнопкой.</p>'+btn('rack','Снаряжение')+btn('back','Назад','dark'));return}
 feed=cams[0].id;back();
}
let journalStamp;
function journalKey(){return JSON.stringify([s.entered,ready(s),Object.values(s.players).map(v=>[v.id,v.dead,Math.ceil(v.san),v.pick])])}
function journal(){
 if(!s)return;
 journalStamp=journalKey();
 const can=ready(s);
 const take=btn('return','Завершить выезд','dark',!can||!lead());
 const names=e=>e.map(i=>clues[i]).join(' · ');
 const rule=page||(!s.entered?'Группа ещё не входила на станцию.':!can?'Для отъезда все выжившие должны выйти на улицу.':!lead()?'Отъезд подтверждает ведущий.':'Проверь, выбрана ли твоя версия.');
 const status=me.slots.map((n,i)=>'<div class="desc"><b>'+(i+1)+' '+(gear[s.items[n]?.gear]||'—')+'</b> '+(instructions[s.items[n]?.gear]||'')+'</div>').join('');
 const rows=kinds.map((g,i)=>{
   const valid=possible(g,log);
   return '<div class="'+(valid?'':'reject')+'">'+btn('pick'+i,g.name+(choice===i?' ✓':''),choice===i?'selected':'')+
    g.sets.map(e=>'<div class="signature '+(possible({sets:[e]},log)?'':'excluded')+'">'+names(e)+'</div>').join('')+
    '<p class="desc">'+g.note+'</p></div>';
 }).join('');
 const roster=Object.entries(s.players).map(([id,v])=>esc(v.name)+' · '+(v.dead?'погиб':Math.ceil(v.san)+'%')+' · '+(kinds[id===net.id?choice:v.pick]?.name||'—')).join('<br>');
 show('journal',heading('Полевой журнал')+'<div class="columns"><div><h3>Мои улики</h3><p class="sub">Первое нажатие подтверждает, второе исключает, третье сбрасывает.</p>'+
 clues.map((c,i)=>btn('clue'+i,c+'<span>'+(log[i]===1?'✓':log[i]===2?'×':'○')+'</span>',log[i]===1?'selected':log[i]===2?'struck':'')).join('')+
 '<div class="article"><b>Группа</b><div class="sub">'+roster+'</div></div>'+status+'</div><div><h3>Моя версия</h3><p class="sub">У каждого типа два возможных набора. В этом выезде верен один ряд из трёх улик.</p>'+rows+'</div></div><div class="bar">'+btn('back','Закрыть','dark')+btn('plan','План')+btn('help','Управление')+(!inside(me)&&!me.dead?btn('rack','Склад')+btn('watch','Камеры'):'')+(solo()?'':btn('mic',net.track?'Откл. микрофон':'Вкл. микрофон'))+(lead()?take:'')+btn('exit','Выйти из игры')+'</div><p class="sub">'+rule+'</p>');
}
sheet.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const a=b.dataset.do,n=+a.match(/[0-9]+$/)?.[0];
 if(a==='plan')mapView();if(a==='rack')rack();if(a==='watch')watch();if(a==='back')back();if(a==='help')help();if(a==='journal')journal();if(a==='mic')toggleMic();
 if(a==='again'){if(solo())location.reload();else{net.broadcast({k:'lobby'});resetLobby()}}
 if(a==='return'&&lead()&&finish(game)){s.t+=.001;sendState();endScreen()}
 if(a==='exit'){
   if(s&&!s.done&&open!=='problem'&&!confirm('Покинуть расследование?'+(lead()?' Смена завершится для всей группы.':'')))return;
   location.href=location.origin+'/';location.reload();
 }
 if(a.startsWith('clue')){log[n]=(log[n]+1)%3;journal()}
 if(a.startsWith('pick')){choice=choice===n?-1:n;actHere('pick',choice);journal()}
 if(a.startsWith('slot')){slot=n;rack()}
 if(a.startsWith('gear')){
  const index=me.slots.findIndex(k=>s.items[k]?.gear===n);
  if(index>=0)select(index);else actHere("equip",n);
  rack();
 }
};

function select(i){if(!me||me.dead)return;slot=i;actHere('slot',i)}
function motion(){
 if(!me||me.dead)return;
 const {x,z,yaw,pitch,crouch,lamp,tool,voice,walk,radioTalk,run}=me;
 const m={k:'motion',x,z,yaw,pitch,crouch,lamp,tool,voice,walk,radioTalk,run};
 if(lead())input(game,net.id,m);else net.post(net.host,m);
}
window.addEventListener('keydown',e=>{
 if(e.code==='Tab'&&s)e.preventDefault();
 if(e.repeat||open==='result'||open==='problem')return;
 if(e.code==='Escape'&&open){back();return}
 if(!s||s.done)return;
 if(feed!==null){
  if(e.code==='KeyM'||e.code==='Escape'){feed=null;return}
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'||e.code==='KeyD'||e.code==='KeyA')cycleCam(['KeyD','ArrowRight'].includes(e.code)?1:-1);
  if(['KeyV','KeyR'].includes(e.code))keys[e.code]=true;
  return;
 }
 if(e.code==='KeyP'){if(open==='plan')back();else if(!open||open==='journal')mapView();return}
 if(e.code==='KeyM'&&!open){watch();return}
 if(e.code==='F1'){e.preventDefault();help();return}
 if(['KeyJ','Tab'].includes(e.code)){if(open)back();else journal();return}
 if(e.code==='KeyB'){if(open==='rack')back();else if(!open)rack();return}
 if(open)return;
 keys[e.code]=true;
 if(e.code==='KeyF'&&!me.dead)me.lamp=!me.lamp;
 if(/^Digit[123]$/.test(e.code))select(Number(e.code.slice(-1))-1);
 if(e.code==='KeyE')actHere('interact');
 if(e.code==='KeyG')actHere('drop');
});
window.addEventListener('keyup',e=>{keys[e.code]=false});
window.addEventListener('blur',()=>{keys={};net.speak(false);if(me)me.voice=false});
function cycleCam(dir){const cams=cameras();feed=cams[(cams.findIndex(o=>o.id===feed)+dir+cams.length)%cams.length]?.id??null}
let wheelAt=-Infinity;
window.addEventListener('wheel',e=>{
 if(!s||open||!e.deltaY||performance.now()-wheelAt<135)return;
 wheelAt=performance.now();
 const dir=Math.sign(e.deltaY);
 if(feed!==null){cycleCam(dir);return}
 for(let i=1;i<=3;i++){
  const n=(slot+i*dir+3)%3;
  if(me.slots[n]>=0){select(n);break}
 }
});
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onmousedown=e=>{
 if(!me||open||feed!==null)return;
 radio.start();net.resume();
 if(!document.pointerLockElement){lock();lookDrag=true;if(e.button===0)return}
 if(e.button===2)actHere('toggle');
 if(e.button===0)actHere(hand(s,me)?'use':'interact');
};
window.onmouseup=()=>lookDrag=false;
window.onmousemove=e=>{
 if(!me||open||feed!==null||(document.pointerLockElement!==canvas&&!lookDrag))return;
 const amount=me.focus?.00105:.0021;
 me.yaw-=e.movementX*amount;me.pitch=clamp(me.pitch-e.movementY*amount,-1.48,1.48);
 if(me.hidden>=0)me.yaw=clamp(me.yaw,Math.PI-1.08,Math.PI+1.08);
};
// Position is local. Consume elapsed time once, whether the next consumer
// is a rendered frame or a simulation tick. Only the tick sends movement.
let movedAt=0;
function moveLocal(ms){
 if(ms<=movedAt)return;
 const dt=Math.min(.21,(ms-movedAt)/1000),now=ms/1000;
 movedAt=ms;
 const a=me;
 a.focus=!!keys.KeyQ;a.crouch=!!(keys.ControlLeft||keys.KeyC);
 let x=(+!!keys.KeyD)-(+!!keys.KeyA),z=(+!!keys.KeyS)-(+!!keys.KeyW);
 const len=lockerOf(s,a)>=0||feed!==null?0:Math.hypot(x,z);a.walk=!!len;
 const sprint=len&&!a.crouch&&keys.ShiftLeft&&run>0;
 a.run=!!sprint;
 if(sprint){run=Math.max(0,run-dt);recover=now+(run<=0?5:2)}
 else if(now>=recover){run=run<=0?3:Math.min(3,run+dt)}
 if(len){
  const amount=(a.dead?4:a.crouch?1.13:sprint?3.35:1.75)*dt/len;
  const old={x:a.x,z:a.z};
  move(a,(x*Math.cos(a.yaw)+z*Math.sin(a.yaw))*amount,(z*Math.cos(a.yaw)-x*Math.sin(a.yaw))*amount,!!s.hunt&&inside(a)&&!a.dead,a.dead?null:s);
  if(!a.dead&&s.hunt&&!inside(old)&&inside(a))Object.assign(a,old);
 }
}
function advance(dt,now){
 const a=me;
 a.voice=!!(keys.KeyV&&net.track);a.radioTalk=!!(keys.KeyR&&net.track);
 net.speak(a.voice||a.radioTalk);
 if(lead()||now-lastMove>.05){motion();lastMove=now}
 if(lead()){tick(game,dt);updateLocal();if(s.done){sendState();endScreen()}}
 net.listen(s);
 const fail=interference(s,a);
 if(fail&&!a.failed&&(a.lamp||powered(s,a)&&a.tool<5))radio.play({...a,k:'buzz'},a);
 a.failed=fail;
 for(const event of s.events)if(event.id>lastEvent){radio.play(event,a,s);lastEvent=event.id}
 if(a.tool===0&&!a.dead){
  const {emf}=reading(s,a);
  if(emf>1&&now-lastBeep>1/emf){radio.play({...a,k:'beep'},a);lastBeep=now}
 }
}
let stamp=performance.now(),lastFrame=0;
function simulate(){
 const now=performance.now();const dt=Math.min(.21,(now-stamp)/1000);stamp=now;
 if(s&&!s.done){moveLocal(now);advance(dt,now/1000)}
}
setInterval(()=>{if(s&&!s.done&&lead()&&!solo())sendState()},80);
setInterval(simulate,25);
function frame(now){
 requestAnimationFrame(frame);
 if(!world||(!s&&now-lastFrame<33))return;lastFrame=now;
 if(!s){world.menu(now/1000);return}
 if(s.done)return;
 moveLocal(performance.now());
 const cam=feed===null?null:cameras().find(o=>o.id===feed);
 if(!cam)feed=null;
 world.draw(s,me,net.id,now/1000,cam);
 const optic=cam||me.tool===3&&powered(s,me);
 const screen=$('device'),dot=$('reticle'),weather=$('weather'),monitor=$('monitor');
 const hide=!!cam||me.focus;
 if(screen.hidden!==hide)screen.hidden=hide;
 if(dot.hidden!==!!cam)dot.hidden=!!cam;
 if(!hide)device(screen,s,me,now/1000);
 const effect=me.dead?'dead':optic?('camera'+(interference(s,cam||me)?' dropout':'')):'';
 if(weather.className!==effect)weather.className=effect;
 if(monitor.hidden!==!cam)monitor.hidden=!cam;
 if(cam){
  const feeds=cameras();
  const caption='CAM '+String(feeds.indexOf(cam)+1).padStart(2,'0')+' / '+feeds.length+'     ◀  A   D  ▶     M  ВЫХОД';
  if(monitor.textContent!==caption)monitor.textContent=caption;
  return;
 }
 const target=aim(s,me);
 const state=target?(target.what==='item'&&!me.slots.includes(-1)?'full':'reach'):'';
 if(dot.className!==state)dot.className=state;
}
try{world=new World(canvas);requestAnimationFrame(frame)}
catch(e){msg('Не удалось запустить WebGL 2. Нужен браузер с аппаратным ускорением.');console.error(e)}

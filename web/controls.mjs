export const actions=[
 ['forward','Вперёд','KeyW','hold'],
 ['backward','Назад','KeyS','hold'],
 ['left','Влево','KeyA','hold'],
 ['right','Вправо','KeyD','hold'],
 ['sprint','Бег','ShiftLeft','hold'],
 ['crouch','Присесть / встать','KeyC'],
 ['interact','Взять / открыть / закрыть','KeyE'],
 ['lamp','Фонарь','KeyT'],
 ['focus','Приблизить','KeyQ','hold'],
 ['use','Применить предмет','Mouse0'],
 ['power','Питание прибора','Mouse2'],
 ['place','Установить / радиус распятия','KeyF'],
 ['drop','Выбросить','KeyG'],
 ['slot0','Слот 1','Digit1'],
 ['slot1','Слот 2','Digit2'],
 ['slot2','Слот 3','Digit3'],
 ['slot3','Слот 4','Digit4'],
 ['prev','Пред. предмет / камера','WheelUp'],
 ['next','След. предмет / камера','WheelDown'],
 ['journal','Журнал','KeyJ'],
 ['journalAlt','Журнал (доп.)','Tab'],
 ['map','План','KeyP'],
 ['monitor','Видеопост','KeyM'],
 ['talk','Говорить рядом','KeyV','hold'],
 ['radio','Рация','KeyR','hold']
];
export const levels=[
 ['master','Общая громкость',85],
 ['ambience','Окружение',55],
 ['effects','Звуки игры',90],
 ['voice','Голоса игроков',100]
];
const names={
 Mouse0:'ЛКМ',Mouse1:'СКМ',Mouse2:'ПКМ',Mouse3:'Мышь 4',Mouse4:'Мышь 5',
 WheelDown:'Колесо ↓',WheelUp:'Колесо ↑',ShiftLeft:'Лев. Shift',ShiftRight:'Прав. Shift',
 ControlLeft:'Лев. Ctrl',ControlRight:'Прав. Ctrl',AltLeft:'Лев. Alt',AltRight:'Прав. Alt',
 Space:'Пробел',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',
 Escape:'Esc',Backquote:'`',BracketLeft:'[',BracketRight:']',Backslash:'\\',Minus:'−',Equal:'=',
 Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/'
};
export const keyName=code=>names[code]||code.replace(/^Key|^Digit/,'').replace(/^Numpad/,'Num ');
const codes=/^(?:(?:Key[A-Z]|Digit\d|F(?:[1-9]|1\d|2[0-4])|Numpad(?:\d|Add|Subtract|Multiply|Divide|Enter|Decimal)|Tab|Backspace|Enter|PageUp|PageDown|Home|End|Insert|Delete|CapsLock|Pause|ScrollLock|NumLock|IntlBackslash))$/;
const valid=(code,mode)=>typeof code==='string'&&code!=='Escape'&&(Object.hasOwn(names,code)||codes.test(code))&&!(mode==='hold'&&code.startsWith('Wheel'));
export const defaults=()=>Object.fromEntries(actions.map(([id,,code])=>[id,code]));
const storageKey='zaton.controls.v1';
export class Controls{
 constructor(){
  let saved;
  try{saved=JSON.parse(localStorage.getItem(storageKey))}catch{}
  this.keys=defaults();
  const keys=new Set();
  if(actions.every(([id,,,mode])=>{
   const code=saved?.keys?.[id];
   if(!valid(code,mode)||keys.has(code))return false;
   keys.add(code);return true;
  }))for(const [id] of actions)this.keys[id]=saved.keys[id];
  const level=(key,fallback,min=0,max=100)=>{
   const n=saved?.[key];
   return Number.isInteger(n)&&n>=min&&n<=max?n:fallback;
  };
  this.sensitivity=level('sensitivity',100,10,250);
  for(const [id,,value] of levels)this[id]=level(id,value);
 }
 save(){
  try{localStorage.setItem(storageKey,JSON.stringify(this));return true}catch{return false}
 }
 action(code){return actions.find(([id])=>this.keys[id]===code)?.[0]}
 bind(id,code){
  const [, , ,mode]=actions.find(a=>a[0]===id)||[];
  const other=this.action(code);
  if(other&&other!==id)return {other,error:keyName(code)+' уже используется для «'+actions.find(a=>a[0]===other)[1]+'»'};
  if(!valid(code,mode))return {error:code.startsWith('Wheel')?'Для удержания нужна кнопка':'Выбери другую клавишу'};
  this.keys[id]=code;
  return {saved:this.save()};
 }
 reset(tab){
  if(tab==='controls'){this.keys=defaults();this.sensitivity=100}
  else for(const [id,,value] of levels)this[id]=value;
  return this.save();
 }
}

export class Settings{
 constructor(sheet,prefs,apply){
  this.sheet=sheet;this.prefs=prefs;this.apply=apply;
  this.tab='controls';this.binding='';
  sheet.addEventListener('input',e=>{
   const range=e.target;
   if(range.type!=='range')return;
   prefs[range.name]=range.valueAsNumber;
   range.nextElementSibling.textContent=range.value+'%';
   this.apply();if(!prefs.save())this.warn('Сохранить настройки не удалось');
  });
 }
 html(tab,game,network,mic){
  this.tab=tab;this.binding='';
  const p=this.prefs;
  const slider=(id,label,min=0,max=100)=>'<label class="volume">'+label+
   '<input type="range" min="'+min+'" max="'+max+'" name="'+id+'" value="'+p[id]+'"><output>'+p[id]+'%</output></label>';
  const list=actions.map(([id,label,,mode])=>'<button data-bind="'+id+'"><span>'+label+
   (mode?' <small>держать</small>':'')+'</span><kbd>'+keyName(p.keys[id])+'</kbd></button>');
  const button=(act,text,css='')=>'<button data-do="'+act+'" class="'+css+'">'+text+'</button>';
  const keys=tab==='controls';
  return '<header><h2>Настройки</h2><nav>'+button('controls','Управление',keys?'selected':'')+
   button('sound','Звук',keys?'':'selected')+'</nav></header>'+
   (keys?slider('sensitivity','Чувствительность мыши',10,250)+
    '<div class="bindings"><div>'+list.slice(0,13).join('')+'</div><div>'+list.slice(13).join('')+
    '<div class="fixed">Настройки / назад <kbd>Esc</kbd></div></div></div>':
    '<div class="sound">'+levels.map(([id,label])=>slider(id,label)).join('')+
    (network?button('mic',mic?'Микрофон включён':'Микрофон выключен',mic?'selected':''):'')+'</div>')+
    '<div class="settingsFoot"><div id="bindingNote" aria-live="polite"></div><div class="bar">'+button('back',game?'Продолжить':'Назад','dark')+
    button('reset','По умолчанию')+(game?button('exit','Выйти из игры'):'')+'</div></div>';
 }
 warn(text,error=true){
  const note=this.sheet.querySelector('#bindingNote');
  if(note){note.textContent=text;note.classList.toggle('danger',error)}
 }
 capture(id){
  this.binding=id;
  for(const b of this.sheet.querySelectorAll('[data-bind]')){
   const current=b.dataset.bind;
   b.classList.remove('conflict');b.classList.toggle('capturing',current===id);
   b.querySelector('kbd').textContent=current===id?'…':keyName(this.prefs.keys[current]);
  }
  this.warn(id?'Нажми клавишу или кнопку мыши. Esc для отмены.':'',false);
 }
 assign(code){
  const id=this.binding;
  if(code==='Escape'){this.capture('');return}
  const {other,error,saved}=this.prefs.bind(id,code);
  this.capture(error?id:'');
  if(error){
   for(const action of [id,other])if(action)this.sheet.querySelector('[data-bind="'+action+'"]').classList.add('conflict');
   this.warn(error);
  }else if(!saved)this.warn('Сохранить настройки не удалось');
 }
}

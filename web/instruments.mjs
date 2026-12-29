import {reading,powered,interference} from './logic.mjs';
const displays=new WeakMap();
export function device(canvas,s,p,time){
 const smoking=p.smoke>s.t,tool=p.dead?-1:smoking?8:p.tool;
 if(tool===0||tool===2||tool===7)return; // Drawn in WebGL.
 const {temp}=reading(s,p),active=powered(s,p);
 const failed=active&&interference(s,p),on=active&&!failed;
 // Sway moves the composited layer. Only the digits, lights, charges,
 // radio scan and smoke can change the pixels of a held object.
 if(tool>=0){
  const x=Math.sin(time*1.7)*3,y=p.walk?Math.sin(time*11)*7:x;
  canvas.style.transform='translate3d('+x*100/460+'%,'+y*100/390+'%,0)';
 }
 const value=tool===2&&on?temp.toFixed(1):tool===4&&p.answer>s.t;
 const old=displays.get(canvas);
 if(!smoking&&!(tool===4&&p.radio>s.t)&&old&&old.tool===tool&&old.on===on&&old.failed===failed&&old.value===value)return;
 if(smoking||tool===4&&p.radio>s.t)displays.delete(canvas);
 else displays.set(canvas,{tool,on,failed,value});
 const c=canvas.getContext('2d');
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,460,390);
 if(tool<0)return;
 c.save();c.translate(220,92);c.rotate(.105);
 const grad=(x,w,colors)=>{
  let g=c.createLinearGradient(x,0,x+w,0);colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a));return g;
 };
 const rect=(x,y,w,h,r,color,stroke)=>{
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  if(stroke){c.lineWidth=1.6;c.strokeStyle=stroke;c.stroke()}
 };
 const label=(v,x,y,size=12,color='#c4c3ac')=>{c.font='bold '+size+'px Consolas,monospace';c.fillStyle=color;c.textAlign='center';c.fillText(v,x,y)};
 const shell=grad(-87,174,['#080c0c','#283134','#171e20','#32373a','#0c1013']);
 const rubber=grad(-110,270,['#070909','#25272a','#141617','#090d10']);
 const rim='#4b4b40',orange='#bc6a32';
 if(tool===8){
  for(let j=-3;j<4;j++){rect(j*8,-8+Math.abs(j)*8,7,239,2,'#6c4931','#342417');rect(j*8,36,7,140,1,'#96765d')}
  for(let j=0;j<12;j++)rect(-28,56+j*4,62,4,1,'#664b30','#302212');
  if(p.smoke>s.t)for(let j=0;j<25;j++){let f=(time*.7+j/25)%1;c.fillStyle='rgba(204,206,187,'+(.13*(1-f))+')';c.beginPath();c.arc(Math.sin(f*11+time)*f*74,-f*218,12+f*30,0,7);c.fill();rect(-21,0,47,5,2,'#ee6931')}
 }else if(tool===5){
  rect(-108,0,211,290,6,'#34241c','#8f6d4c');rect(-90,11,184,269,3,'#74533c','#321e19');rect(-74,28,152,233,1,'#493627','#bb9961');
  label('БЛОКНОТ',2,97,18,'#c2a275');label('№ 04',2,123,15,'#c2a275');label('✧',2,173,40,'#bba278');
  for(let j=0;j<12;j++)rect(-115,14+j*22,25,5,2,'#9d9276');
 }else if(tool===9||tool===10){
  rect(-37,-28,75,48,8,shell);rect(-62,5,123,282,21,tool===9?'#908a72':'#58351c','#a3947f');
  rect(-61,50,121,119,5,'#afa98d');rect(-60,69,119,7,0,'#79362a');label(tool===9?'NaCl':'ТОНИК',0,114,26,'#302923');
 }else if(tool===3){
  rect(-110,55,202,237,31,shell,rim);rect(-181,89,167,100,12,'#1e2220',rim);
  rect(-169,100,141,78,6,'#0e211b','#050a09');label(failed?'/////':on?'◉  NIGHT':'OFF',-99,131,15,'#b5e69a');label(on?'12 : 1':'',-99,157,12,'#acd29b');
  rect(-85,74,135,88,15,rubber,'#474e47');rect(-72,86,109,65,7,'#11211a','#090908');
  for(let j=0;j<12;j++)rect(-72+9*j,179,4,57,2,'#0d1010');
 }else{
  if(tool===4){rect(42,-101,12,137,5,'#151719','#373938');rect(36,-11,24,22,4,shell)}
  if(tool===1||tool===6){
   rect(-55,28,110,285,26,rubber,rim);
   rect(-73,0,146,82,16,shell,rim);
   for(let j=0;j<5;j++)rect(-78,12+j*11,156,8,2,rubber);
   rect(-70,0,140,7,3,tool===1?(on?'#a967ff':'#211633'):'#4bd15c');label(tool===1?'UV • 365':'D / 06',0,122,16);
  }else{
   rect(-92,-10,184,336,23,'#090c0b','#393c35');rect(-85,-7,166,331,19,shell,rim);
   rect(-74,5,144,216,11,'#1e2729','#08090b');
   label(tool===2?'ТМ — 03':'R • 104',0,32,14);
   rect(-66,45,132,71,5,'#040906','#485753');rect(-60,52,120,55,2,'#96aa83');
   label(failed?'— —':!on?'OFF':tool===2?temp.toFixed(1)+'°':(p.radio>s.t?(87+(time*21)%21).toFixed(1):'88.0'),0,91,31,'#182b20');
   label(tool===2?'°C  /  AIR':'FM  /  MHz',0,136,12);
   for(let j=-1;j<=1;j++)rect(j*39-15,154,31,32,7,j===0?orange:'#101417','#4c504c');
   if(tool===4){rect(-57,200,14,7,3,on&&p.answer>s.t?'#f69438':'#443b26');label('RX',-25,207,10)}
   for(const x of [-77,70])for(const y of [12,234])rect(x,y,7,7,4,'#080a0c',rim);
  }
 }
 // Gloved hand.
 rect(27,189,137,198,49,rubber,'#323231');rect(-29,217,142,55,25,rubber,'#303432');
 for(let j=0;j<3;j++)rect(62+j*24,237,21,64,8,'#181c1c','#282d2c');
 c.restore();
}

// A brief view of the four pockets. No item names, key labels or event messages.
const outlines=[
 'M7 5Q7 2 14 2T21 5V11L18 16L17 25H11L10 16L7 11ZM9 6H9.2M11.5 6H11.7M14 6H14.2M16.5 6H16.7M19 6H19.2M11 10V11M16 10H17V11H16ZM13 14H15M13 18H15M13 21H15',
 'M8 3H20V9L17 13V25H11V13L8 9ZM9 7H19M12 17H16M12 20H16',
 'M11 16V5A3 3 0 0 1 17 5V16A5 5 0 1 1 11 16ZM14 11V21M21 5H24M21 10H23',
 'M2 7H18V22H2ZM18 12L26 8V21L18 17M6 4H14M6 18H9',
 'M4 8H24V24H4ZM8 8L20 2M8 12H20M8 16H13V20H8ZM19 18H20',
 'M6 3H23V25H6ZM3 8H8M3 14H8M3 20H8M12 9H19M12 13H18',
 'M3 12A11 6 0 1 0 25 12A11 6 0 1 0 3 12M3 12V17A11 6 0 0 0 25 17V12M13 12H15M9 2L10 3M19 2L18 3',
 'M11 2H17V8H24V14H17V26H11V14H4V8H11Z',
 'M6 4L10 25H18L22 4M11 3L13 14M17 3L15 14M7 14H21M9 18H19',
 'M9 3H19V7L22 10V25H6V10L9 7ZM9 7H19M7 13H21M7 21H21M12 17H13M16 17H17',
 'M10 3H18V8L21 11V25H7V11L10 8ZM10 7H18M10 17H18M14 13V21'
];
let lastBelt='',fade;
export function pockets(canvas,s,p){
 const signature=p.slot+'|'+p.slots.join();
 if(lastBelt===signature)return;
 lastBelt=signature;fade?.cancel();
 if(p.dead||p.slots.every(i=>i<0)&&!p.slot)return;
 const c=canvas.getContext('2d');
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,212,55);
 for(let i=0;i<p.slots.length;i++){
  const x=1+i*54,active=p.slot===i,gear=s.items[p.slots[i]]?.gear;
  c.fillStyle=active?'#e7d6ae':'#09110edb';c.strokeStyle=active?'#fff5d5':'#e4d8c17a';
  c.lineWidth=1;c.beginPath();c.roundRect(x,3,47,47,4);c.fill();c.stroke();
  if(gear==null)continue;
  c.save();c.translate(x+9.5,12);c.lineWidth=1.9;c.lineJoin=c.lineCap='round';
  c.strokeStyle=active?'#1e2c29':'#ece7d7';
  c.stroke(new Path2D(outlines[gear]));c.restore();
 }
 fade=canvas.animate([{opacity:1},{opacity:1,offset:.67},{opacity:0}],{duration:1720});
}

import {reading,powered,hand,interference} from './logic.mjs';
const displays=new WeakMap();
export function device(canvas,s,p,time){
 const smoking=p.smoke>s.t,tool=p.dead?-1:smoking?8:p.tool;
 const {emf,temp}=reading(s,p),active=powered(s,p);
 const failed=active&&interference(s,p),on=active&&!failed;
 // Sway moves the composited layer. Only the digits, lights, charges,
 // radio scan and smoke can change the pixels of a held object.
 if(tool>=0){
  const x=Math.sin(time*1.7)*3,y=p.walk?Math.sin(time*11)*7:x;
  canvas.style.transform='translate3d('+x*100/460+'%,'+y*100/390+'%,0)';
 }
 const value=tool===0?emf:tool===2&&on?temp.toFixed(1):tool===7?hand(s,p)?.charges:tool===4&&p.answer>s.t;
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
 }else if(tool===7){
  rect(-12,-41,24,370,4,'#7d5e3a','#b89257');rect(-90,42,181,24,4,'#775a3a','#b88652');rect(-6,-33,12,242,2,'#47331f');rect(-76,49,153,10,1,'#4e361f');for(let i=0;i<2;i++)rect(i?12:-92,40,80,25,2,i<hand(s,p).charges?'#af8451':'#221713');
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
  if(tool===4||tool===0){rect(42,-101,12,137,5,'#151719','#373938');rect(36,-11,24,22,4,shell)}
  if(tool===1||tool===6){
   rect(-55,28,110,285,26,rubber,rim);
   rect(-73,0,146,82,16,shell,rim);
   for(let j=0;j<5;j++)rect(-78,12+j*11,156,8,2,rubber);
   rect(-70,0,140,7,3,tool===1?(on?'#a967ff':'#211633'):'#4bd15c');label(tool===1?'UV • 365':'D / 06',0,122,16);
  }else{
   rect(-92,-10,184,336,23,'#090c0b','#393c35');rect(-85,-7,166,331,19,shell,rim);
   rect(-74,5,144,216,11,'#1e2729','#08090b');
   label(['МАЯК • 5','','ТМ — 03','','R • 104'][tool],0,32,14);
   if(tool===0){
    rect(-66,45,132,54,7,'#0b1010',rim);
    for(let j=0;j<5;j++){
     let color=['#79ed8f','#bddf62','#f6db51','#f78232','#fc3e2c'][j];
     c.shadowBlur=j<emf?15:0;c.shadowColor=color;
     rect(-57+j*24,58,17,25,7,j<emf?color:'#373d36');
     c.shadowBlur=0;label(j+1,-49+j*24,118,13);
    }
    for(let j=0;j<7;j++)rect(-51,140+8*j,103,4,2,'#101313');
    label(failed?'':on?'ВКЛ':'ВЫКЛ',0,211,12,on?'#9ac490':'#928678');
   }else{
    rect(-66,45,132,71,5,'#040906','#485753');rect(-60,52,120,55,2,'#96aa83');
    label(failed?'— —':!on?'OFF':tool===2?temp.toFixed(1)+'°':(p.radio>s.t?(87+(time*21)%21).toFixed(1):'88.0'),0,91,31,'#182b20');
    label(tool===2?'°C  /  AIR':'FM  /  MHz',0,136,12);
    for(let j=-1;j<=1;j++)rect(j*39-15,154,31,32,7,j===0?orange:'#101417','#4c504c');
    if(tool===4){rect(-57,200,14,7,3,on&&p.answer>s.t?'#f69438':'#443b26');label('RX',-25,207,10)}
   }
   for(const x of [-77,70])for(const y of [12,234])rect(x,y,7,7,4,'#080a0c',rim);
  }
 }
 // Gloved hand.
 rect(27,189,137,198,49,rubber,'#323231');rect(-29,217,142,55,25,rubber,'#303432');
 for(let j=0;j<3;j++)rect(62+j*24,237,21,64,8,'#181c1c','#282d2c');
 c.restore();
}

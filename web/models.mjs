import * as T from './vendor/three.js';
import {props,arches,room,clamp} from './logic.mjs';
const PI=Math.PI;

function pages(c,w,h,ink){
 c.fillStyle='#dfcfaa';c.fillRect(0,0,w,h);
 const l=c.createLinearGradient(0,0,w,0);
 ['#b7a481','#f1e2bb','#e7d8af','#b7a37a','#806b4e','#d7c6a4','#f2e3bf','#e3d1a7','#b8a783'].forEach((col,i)=>l.addColorStop([0,.08,.42,.49,.5,.518,.62,.94,1][i],col));
 c.fillStyle=l;c.fillRect(0,0,w,h);
 c.fillStyle='#65523120';for(let i=0;i<4800;i++)c.fillRect(Math.random()*w,Math.random()*h,2,1.8);
 for(const offset of [0,w/2]){
  c.fillStyle='#788d8859';
  for(let y=72;y<h-16;y+=31)c.fillRect(offset+13,y,w/2-26,1.6);
  c.fillStyle='#973a2866';c.fillRect(offset+57,10,1.5,h-25);
 }
 if(!ink)return;
 // Several rough strokes give the two pages one continuous, hand-drawn mark.
 function line(pts,size=6,colour='#281f1b',reps=2){
  c.strokeStyle=colour;c.lineCap='round';c.lineJoin='round';
  for(let r=0;r<reps;r++){
   c.lineWidth=r?size*.42:size;c.beginPath();let last;
   for(const [x,y] of pts){
    if(last){
     const n=Math.max(1,Math.hypot(last[0]-x,last[1]-y)/16);
     for(let j=1;j<=n;j++){
      const d=(Math.random()-.5)*(r?15:5);
      c.lineTo(last[0]+(x-last[0])*j/n+d,last[1]+(y-last[1])*j/n+d);
     }
    }else c.moveTo(x,y);
    last=[x,y];
   }c.stroke();
  }
 }
 for(let n=0;n<27;n++){
  const pts=[];
  for(let j=0;j<=48;j++){
   const a=j*PI/24,r=1+Math.random()*.23;
   pts.push([249+Math.cos(a)*(152-n*2.7)*r,288+Math.sin(a)*(202-n*3)*r]);
  }
  line(pts,3,'#211d19b0',1);
 }
 for(const x of [196,292]){
  for(let i=0;i<14;i++){
   const dx=Math.random()*52-26;
   line([[x+dx,236+Math.random()*26],[x+dx*.6,280+Math.random()*42],[x+dx*.77,310+Math.random()*64]],5);
  }
 }
 for(let j=0;j<20;j++)line([[202+Math.random()*92,411],[217+Math.random()*70,346+Math.random()*20]],3);
 for(let j=0;j<15;j++){
  const x=72+Math.random()*354;
  line([[x,430+Math.random()*125],[x+Math.random()*118-51,570+Math.random()*48]],3);
 }
 const strokes=[[[548,126],[665,107]],[[609,119],[596,317]],[[688,120],[680,302],[759,113],[754,304]],[[795,102],[786,294],[913,272],[922,84]],[[851,108],[842,278]],[[1000,79],[950,93],[935,271],[999,252]],[[948,171],[994,161]],[[550,364],[997,314],[650,389]]];
 for(const p of strokes)line(p,12,'#721f17',4);
 for(let y=424;y<595;y+=36){
  const pts=[];for(let x=552;x<966;x+=8)pts.push([x,y+.068*(820-x)+Math.random()*38]);
  line(pts,5);
 }
}
export function makeGear(o,{mesh,block,rect,basic,canvasMat,plaque}){
 const root=new T.Group(),k=o.gear;
 const box=(...v)=>block(root,...v);
 function cylinder(x,y,z,r,h,color,lying=false,r2=r){
  const m=mesh(root,new T.CylinderGeometry(r,r2,h,20),basic(color),x,y,z);
  if(lying)m.rotation.x=PI/2;return m;
 }
 const face=(x,y,z,w,h,mat)=>{let m=rect(root,x,y,z,w,h,mat);m.rotation.x=-PI/2;return m};
 const ink=0x141b1d,metal=0x848582,rubber=0x262b2c,brass=0xb48a4a;
 const light=(x,y,z,w,h,d,col)=>{const m=box(x,y,z,w,h,d,col);m.name='led';return m};
 const mode=0x526265;
 if(k===5&&!o.setup){
  box(0,.046,0,.371,.073,.49,0xceb98a);
  for(const h of [.014,.088])box(0,h,0,.399,.018,.508,0x5d3527);
  box(-.17,.102,0,.043,.012,.508,0x42241b);
  for(let j=-5;j<=5;j++)box(-.193,.103,.042*j,.052,.015,.008,brass);
  box(.012,.099,-.078,.238,.008,.113,0xe3ce9e);
  box(.012,.105,-.078,.212,.008,.014,0x93724f);
  box(.142,.106,0,.018,.012,.517,0x34251c);
 }else if(k===5){
  box(0,.026,0,.81,.049,.537,0x522d20);
  box(0,.058,0,.781,.025,.507,0xceb98a);
  face(0,.073,0,.78,.505,canvasMat(1024,654,(c,w,h)=>pages(c,w,h,false)));
  const marks=face(0,.075,0,.78,.505,canvasMat(1024,654,(c,w,h)=>pages(c,w,h,true)));
  for(let j=-5;j<=5;j++){
   const ring=mesh(root,new T.TorusGeometry(.022,.003,6,12),basic(0x483524),0,.072,j*.042);
  }
  const pen=new T.Group();root.add(pen);
  block(pen,0,0,0,.016,.018,.246,0xbf7026);
  block(pen,0,0,-.116,.018,.019,.018,0x383633);
  block(pen,0,0,.132,.011,.014,.025,0x1d1b19);
  root.userData.update=(s,item)=>{
   const f=item.written?clamp((s.t-(item.writtenAt??-5))/2,0,1):0;
   marks.visible=f>.01;
   if(marks.visible){
    marks.geometry.setDrawRange(0,6);
    marks.scale.x=f;marks.position.x=.39*(f-1);marks.material.map.repeat.x=f;
   }
   if(f>0&&f<1){
    pen.position.set(.77*f-.37,.159,Math.cos(f*51)*.12-.07);
    pen.rotation.set(.63+Math.sin(f*22)*.16,.33,.15);
   }else{
    pen.position.set(f?.33:.31,.09,f?.225:0);pen.rotation.set(0,f?1.13:.14,0);
   }
  };
 }else if(k===0||k===2||k===4){
  const body=k===2?0xd39b32:k===4?0x4d6355:0x343d41;
  box(0,.058,0,.217,.106,.362,ink);box(0,.111,0,.203,.038,.342,body);
  for(const a of [-1,1])box(a*.109,.073,0,.018,.085,.275,rubber);
  box(0,.134,-.067,.181,.019,.106,ink);
  if(k===0){
   const lights=[0x65ef72,0xa9d747,0xf2d13d,0xf48e30,0xed492d].map((c,j)=>light((j-2)*.034,.149,-.068,.022,.015,.069,c));
   for(let j=0;j<6;j++)box(0,.135,.023+j*.018,.137,.012,.008,ink);
   for(let j=0;j<5;j++)box((j-2)*.034,.145,-.068,.022,.008,.069,[0x267d4a,0x5c7738,0xc0a63e,0x9d552b,0x873632][j]);
   root.userData.update=(s,item,fail)=>lights.forEach((m,j)=>m.visible=item.on&&!fail&&j<(item.level||1));
  }else{
   const lcd=face(0,.147,-.067,.154,.073,canvasMat(216,88,c=>{}));lcd.name='led';
   let previous='';
   root.userData.update=(s,item,fail)=>{
    const value=!item.on?'OFF':fail?'--':k===2?(item.temp??12).toFixed(1)+'°':'88.0';
    if(value===previous)return;
    previous=value;
    const map=lcd.material.map,c=map.image.getContext('2d');
    c.fillStyle=item.on?'#b4c797':'#465047';c.fillRect(0,0,216,88);c.fillStyle='#182219';
    c.font='bold 64px Consolas, monospace';c.textAlign='center';c.fillText(value,108,66);map.needsUpdate=true;
   };
   for(let i=-1;i<2;i++)cylinder(i*.052,.145,.041,.018,.024,i===0?0xab4121:ink);
   if(k===4)for(let i=-3;i<4;i++)box(.022*i,.137,.113,.009,.009,.061,ink);
   if(k===2)cylinder(0,.079,-.199,.045,.089,metal,true);
  }
  if(k!==2)cylinder(.08,.063,-.265,.011,.216,ink,true);
 }else if(k===1){
  cylinder(0,.077,.038,.059,.324,0x373341,true);
  cylinder(0,.077,-.122,.062,.1,0x242126,true,.087);
  for(let i=0;i<4;i++)cylinder(0,.077,-.139-i*.019,.083,.012,ink,true);
  cylinder(0,.077,-.19,.075,.033,0x9056b8,true);
  const lens=cylinder(0,.077,-.21,.059,.019,0xc378ff,true);lens.name='led';
  for(let i=0;i<6;i++)cylinder(0,.077,.069+i*.021,.062,.01,rubber,true);
  root.userData.update=(s,item,fail)=>lens.visible=item.on&&!fail;
 }else if(k===3){
  const y=o.setup?1.01:.115;
  if(o.setup)for(let i=0;i<3;i++){
   const dir=i*PI*2/3,a=Math.sin(dir),b=Math.cos(dir);
   const rod=box(a*.126,.465,b*.126,.032,.968,.032,0x717271);
   rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-a*.25,.93,-b*.25).normalize());
   box(a*.25,.03,b*.25,.057,.06,.057,ink);
  }
  box(0,y,0,.247,.202,.31,rubber);
  box(-.154,y+.09,0,.21,.023,.153,ink);
  box(-.196,y+.1,0,.132,.014,.112,0x3e5548);
  cylinder(0,y,-.185,.092,.146,ink,true);
  cylinder(0,y,-.264,.081,.021,metal,true);
  cylinder(0,y,-.278,.068,.011,0x1b403e,true);
  box(0,y,.163,.163,.12,.02,ink);
  const rec=light(.09,y+.064,.166,.024,.021,.015,0xff3514);
  root.userData.update=(s,item,fail)=>rec.visible=item.on&&!fail;
 }else if(k===6){
  cylinder(0,.069,0,.139,.129,ink);
  cylinder(0,.143,0,.112,.037,0x42594e);
  cylinder(0,.164,0,.075,.018,0x31794d);
  const dots=canvasMat(512,512,c=>{
   c.fillStyle='#57ff83';c.shadowColor='#36ff69';c.shadowBlur=4;
   for(let i=12;i<512;i+=15)for(let j=12;j<512;j+=15)if(Math.hypot(i-256,j-256)<249)c.fillRect(i,j,3.8,3.8);
  });
  const mat=face(0,.019,0,4.6,4.6,dots);mat.name='led';
  const bulb=light(0,.178,0,.054,.021,.052,0x52ed8a);
  root.userData.update=(s,item,fail)=>bulb.visible=mat.visible=item.setup&&item.on&&!fail;
 }else if(k===7){
  const wood=0x5d3823;
  box(0,.038,0,.091,.065,.601,wood);box(0,.075,0,.049,.015,.575,brass);
  box(0,.04,-.11,.434,.062,.092,wood);
  for(const x of [-1,1]){
   box(x*.123,.077,-.11,.18,.019,.052,brass).name=x>0?'plus':'minus';
   box(x*.207,.063,-.11,.027,.072,.113,brass);
   cylinder(x*.204,.102,-.11,.012,.011,0x35261b);
  }
  for(const z of [-.282,.282])box(0,.061,z,.107,.068,.025,brass);
  cylinder(0,.1,-.11,.058,.035,0x684d2f);
  cylinder(0,.123,-.11,.044,.014,0xd3ac68);
  cylinder(0,.136,-.11,.027,.013,0x704022);
  for(let i=0;i<6;i++)box(0,.077,.112+i*.017,.097,.012,.009,0x36251b);
 }else if(k===8){
  for(let i=-4;i<5;i++){
   const twig=box(i*.013,.056+.01*(i%3),i*.008,.028,.034,.34+Math.abs(i)*.019,i%2?0x897040:0x5c6239);
   twig.rotation.y=i*.049;
  }
  for(const q of [-1,1])for(let n=0;n<4;n++)cylinder(0,.06,q*.059+n*.009,.066,.007,0xb9976c,true);
 }else if(k===9&&o.setup){
  // Two draws for the entire trail. Its middle can still disappear independently.
  const grains={middle:[],end:[]},matrix=new T.Matrix4(),grain=new T.BoxGeometry(.026,.032,.024);
  for(let i=-15;i<=15;i++)for(let j=0;j<3;j++)
   grains[Math.abs(i)<6?'middle':'end'].push(new T.Vector3(i*.021,.026,Math.sin(i*7+j)*.04));
  for(const [name,positions] of Object.entries(grains)){
   const strip=new T.InstancedMesh(grain,basic(0xeee7d6),positions.length);
   strip.name=name;strip.userData.samples=positions;
   positions.forEach((v,i)=>strip.setMatrixAt(i,matrix.makeTranslation(v.x,v.y,v.z)));
   root.add(strip);
  }
 }else{
  const salt=k===9,r=salt?.102:.065;
  cylinder(0,r,0,r,.262,salt?0xe1d7b4:0x70422b,true);
  cylinder(0,r,-.145,r*.69,.077,salt?0x425472:0x39211b,true);
  cylinder(0,r,-.187,r*.71,.04,salt?0x7d969c:0xc7933b,true);
  cylinder(0,r,0,r+.002,.151,salt?0x476c84:0xd9c699,true);
  if(!salt){box(0,r*2+.004,0,.078,.014,.022,0x9b2f26);box(0,r*2+.005,0,.021,.015,.076,0x9b2f26)}
  else face(0,r*2+.006,0,.127,.072,canvasMat(180,92,c=>{c.fillStyle='#eee6cc';c.font='bold 55px Georgia';c.fillText('NaCl',18,64)}));
 }
 return root;
}

// Bake pipework, gauges, laboratory glass and the kitchen into the static station mesh.
export function detailStation({parent,box,cyl,mesh,block,rect,basic,canvasMat,plaque,rnd}){
 const dark=0x252f30,rust=0x8c4f30,bronze=0xae8550,steel=0x42565a,red=0x943124,cream=0xd0bea0;
 const pipe=(x,y,z,r,len,c)=>cyl(x,y,z,r,len,c,0,PI/2);
 const cross=(x,y,z,r,len,c)=>box(x,y,z,len,r,r,c);
 function dial(x,y,z,r){
  pipe(x,y,z,r,.07,dark);pipe(x,y,z+.04,r*.88,.013,cream);
  for(let n=0;n<11;n++){
   const a=(n-5)*.436;
   box(x+r*Math.sin(a)*.69,y+r*Math.cos(a)*.69,z+.049,.011,r*.17,.01,dark,0,0,0,-a);
  }
  const a=rnd()*2.5-1.25;
  box(x+Math.sin(a)*r*.31,y+Math.cos(a)*r*.31,z+.056,.019,r*.76,.013,0x762619,0,0,0,-a);
  pipe(x,y,z+.067,r*.09,.03,dark);
 }
 function valve(x,y,z,r){
  for(let k=0;k<16;k++){
   let a=PI*k/8;
   box(x+Math.sin(a)*r,y+Math.cos(a)*r,z,r*.42,.041,.046,red,0,0,0,-a);
  }
  for(let k=0;k<3;k++)box(x,y,z,r*1.94,.027,.039,red,0,0,0,k*PI/3);
  pipe(x,y,z-.07,.055,.23,bronze);
 }
 function panel(x,y,z,w,h){
  box(x,y,z,w,h,.23,steel);box(x,y,z+.122,w*.95,h*.93,.04,0x697568);
  for(const a of [-1,1])dial(x+a*w*.233,y+h*.176,z+.158,Math.min(w*.16,h*.177));
  for(let j=0;j<6;j++){
   const px=x+w*(j-2.5)*.136;
   box(px,y-h*.13,z+.16,w*.105,.086,.029,dark);
   pipe(px,y-h*.29,z+.165,.041,.056,j%3?dark:red);
  }
 }
 function hazard(x,y,z,w){
  box(x,y,z,w,.16,.017,0x191f1e);
  for(let t=-w/2+.11;t<w/2-.04;t+=.19)box(x+t,y,z+.018,.081,.178,.017,0xdda642,0,0,0,-.55);
 }
 function bottle(x,y,z,r,h,c){
  cyl(x,y+h*.35,z,r,h*.7,c);cyl(x,y+h*.75,z,r*.43,h*.39,c);
  cyl(x,y+h*.97,z,r*.48,.03,dark);cyl(x,y+h*.39,z,r+.003,h*.22,cream);
 }
 let machine=0;
 for(const [kind,x,z,w,d] of props){
  const front=z+d/2,i=room({x,z});
  if(kind==='pump'){
   const r=w*.334;
   box(x,.17,z,w,.34,d,0x484742);box(x,.36,z,w*.94,.14,d*.91,steel);
   pipe(x,.95,z,r,d*.68,0x385b56);
   pipe(x,.95,z+d*.365,r*.87,d*.16,steel);
   for(let j=0;j<10;j++)pipe(x,.95,z+d*(j-4)*.053,r+.033,.037,dark);
   pipe(x,.95,z+d*.45,r*.69,.1,dark);
   for(let j=-4;j<=4;j++)box(x+j*r*.13,.95,z+d*.45+.06,.022,r*1.04,.02,steel);
   cyl(x,1.88,z-.22,.191,1.9,rust);
   for(const y of [1.73,2.52])cyl(x,y,z-.22,.263,.102,bronze);
   valve(x,1.92,z+.17,.24);dial(x,2.36,z+.014,.163);
   hazard(x,.26,front+.017,w*.88);
  }
  if(kind==='turbine'){
   machine++;box(x,.22,z,w,.44,d,0x514f48);
   for(const [r,h,y,c] of [[1.25,.25,.52,dark],[1.13,1.06,1.15,0x3e7168],[1.27,.14,1.73,bronze],[1.18,.19,1.89,steel],[.91,.16,2.05,dark],[.52,.23,2.23,0x615245],[.34,.5,2.58,steel]])
    cyl(x,y,z,r,h,c);
   for(let j=0;j<24;j++){
    const a=PI*j/12,dx=Math.sin(a),dz=Math.cos(a);
    box(x+dx*1.112,1.11,z+dz*1.112,.105,.924,.12,0x284740,0,0,a);
    cyl(x+dx*1.18,1.825,z+dz*1.18,.046,.09,dark);
   }
   for(const side of [-1,1]){
    const a=x+side*w*.427;
    for(const dz of [-1.77,0,1.77])cyl(a,.842,z+dz,.032,1.04,bronze);
    for(const y of [.86,1.334])pipe(a,y,z,.035,3.55,0xd29730);
   }
   box(x,.926,front-.22,1.14,.99,.3,steel);panel(x,.985,front-.124,1.05,.86);
   hazard(x,.25,front+.017,w*.964);
   box(x,1.493,front-.116,1.018,.323,.114,steel);
   plaque(parent,x,1.518,front-.041,.95,.247,'ГТ   /   0'+machine,0,'#2d3634','#dfce92');
  }
  if(kind==='console'||kind==='radio'){
   box(x,.951,z,w,1.9,d,dark);box(x,1.941,z,w+.038,.074,d+.03,steel);
   if(kind==='console'){
    box(x,2.1,front-.117,1.87,.39,.173,steel);
    plaque(parent,x,2.1,front-.01,1.782,.26,x<3?'ГЕНЕРАТОР   I':'ГЕНЕРАТОР   II');
   }
   const count=kind==='console'?3:2;
   for(let j=0;j<count;j++){
    const px=x+w*((j+.5)/count-.5);
    panel(px,1.299,front-.105,w/count-.036,1.07);
    for(let n=0;n<8;n++)box(px,.14+n*.064,front+.012,.59*w/count,.032,.03,0x121818);
   }
  }
  if(kind==='galley'||kind==='lab'||kind==='bench'){
   const wood=i===1||i===7;
   box(x,.431,z,w,.862,d,wood?0x67503b:0x5e756e,1);
   box(x,.91,z,w+.03,.096,d+.027,wood?0x977044:0xb8c1ad,1);
   if(kind==='lab'){
    for(let j=0;j<7;j++){
     const zz=z+(j-3)*.51;
     box(x-w/2-.012,.48,zz,.034,.69,.478,0x94a093);
     box(x-w/2-.038,.664,zz,.045,.045,.198,dark);
     bottle(x-.13,.96,zz,.073,.245+rnd()*.136,j%2?0x4c766b:0x704830);
    }
    for(const y of [1.56,2.17]){
     box(x+.175,y,z,.64,.058,d,steel);
     for(let j=0;j<16;j++)bottle(x+.08,y+.03,z+(j-8)*.21,.055,.16+rnd()*.24,[0x704830,0x57766c,0x405352][j%3]);
    }
   }else if(kind==='galley'){
    for(let j=0;j<5;j++){
     const px=x+(j-2)*.798;
     box(px,.46,front,.765,.69,.049,0x8d765b);
     box(px,1.924,z-.17,.743,.7,.526,0x7d8c77);
     box(px+.271,1.854,z+.116,.033,.146,.039,bronze);
    }
    for(let j=0;j<4;j++)cyl(x-1.51+(j%2)*.47,.972,z+(j<2?-.22:.22),.18,.03,dark);
    cyl(x-1.51,1.096,z+.22,.15,.25,steel);
    box(x-1.29,1.14,z+.22,.24,.046,.048,dark);
    for(let j=0;j<9;j++)cyl(x+1.23,.979+j*.027,z,.214,.022,cream);
   }else if(i===1){
    box(x-.36,1.05,z,.44,.199,.32,steel);
    cross(x-.36,1.16,z,.076,.57,dark);
    for(let j=0;j<4;j++)box(x+.5+j*.15,.986,z,.051,.056,.376,j%2?red:dark,0,0,-.22);
   }else if(i===7){
    for(let j=0;j<4;j++)cyl(x,.991+j*.042,z,.248,.041,cream);
    bottle(x,.96,z-.45,.083,.4,0x4a4b2a);
   }else{
    for(let j=0;j<3;j++){
     const xx=x-.83+j*.85;
     box(xx,1.168,z,.62,.369,.65,0x8f9e94);dial(xx,1.18,z+.331,.14);
    }
   }
  }
  if(kind==='bed'){
   for(let j=0;j<4;j++)box(x,.64,z+.15+j*.095,w*.91,.026,.046,0x8b9480);
  }
 }
 // The pipe gallery and its wayfinding boards are visible from the vestibule.
 for(const side of [-1,1]){
  for(let j=0;j<2;j++){
   const x=side*(.91+j*.223);
   pipe(x,2.68,-.71,.075,10.36,j?rust:steel);
   for(let t=0;t<6;t++)pipe(x,2.68,4.03-t*1.73,.107,.079,bronze);
  }
 }
 for(let i=0;i<4;i++){
  const z=-8.43+i*.205;
  box(1,2.694,z,17.41,.117,.127,i%2?rust:steel);
  for(let n=0;n<13;n++)box(-7.3+n*1.349,2.69,z,.072,.191,.193,dark);
 }
 for(const a of arches.slice(1)){
  const {x,z,w,nx}=a;
  box(x,2.778,z,nx?.26:w,.44,nx?w:.26,steel);
  for(const side of [-1,1])box(x+(nx?0:w*.49*side),1.31,z+(nx?w*.49*side:0),.118,2.62,.118,steel);
 }
 plaque(parent,0,2.773,-5.854,2.318,.314,'←  НАСОСНАЯ     /     ТУРБИНЫ  →');
 plaque(parent,0,2.777,-6.146,1.75,.313,'К   ВЫХОДУ',PI,'#315245');
 plaque(parent,-7.642,2.75,-2.65,1.52,.26,'НАСОСНАЯ',PI/2);
 plaque(parent,6.845,2.75,.4,1.62,.26,'В   ГАЛЕРЕЮ',-PI/2);
 plaque(parent,9.64,2.75,-3.35,1.47,.26,'СТОЛОВАЯ',-PI/2);
 plaque(parent,-4.85,2.762,-14.421,1.87,.28,'АНАЛИЗ   ВОДЫ');
 for(const x of [-12.7,-10.16])pipe(x,2.73,-6.4,.112,12.28,rust);
 for(const z of [-2,-4,-6,-8,-10,-12])cross(-11.31,2.88,z,.146,6.69,dark);
 // Workshop tool board, with silhouettes of the missing tools.
 box(3.622,1.651,-1.827,2.84,1.103,.091,0x55452f);
 for(let j=0;j<11;j++){
  const x=2.412+j*.241;
  box(x,1.68,-1.737,.039,.41+rnd()*.38,.048,j%3?0x7e7765:rust);
  box(x,1.93,-1.722,j%2?.166:.099,.068,.071,steel);
 }
}

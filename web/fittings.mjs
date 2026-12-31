import * as T from './vendor/three.js';
import {plates} from './plates.mjs';
import {doors,switches,lockers,windows,panel,arches,room,zones,leaf} from './station.mjs';
import {Mill,oak,across,enamel,alloy,brass,resin,transfer,rain,frost,pilot,locator,wired,outer} from './mill.mjs';
const pi=Math.PI,half=pi/2;
const brassTone=0xb48b4b,gold=0xd4ac65,zinc=0x9b9e91,iron=0x505751,black=0x1d1c18,rubber=0x191c1b,
 oxblood=0x92351e,cream=0xbeb395;
const designs=[
 [oak,0x71442b,0x482b1b],[enamel,0x465755,0x313e3d],
 [oak,0x5c3320,0x372319],[oak,0x705238,0x473324],
 [enamel,0x365450,0x2a403b],[enamel,0x748783,0x435758],
 [enamel,0x414f55,0x303a3e],[oak,0x75452a,0x53311f]
];
// Folded rim, enamel face, insulating washers and flat-head screws.
function sign(b,key,x,y,z,w,h,depth=16){
 const s=Math.min(h/160,1.25),r=15*s,d=depth;
 b.press(x,y,z,w,h,d,r,0x4d4839,alloy,3*s);
 b.profile(x,y,z+d,w-4*s,h-4*s,r-2*s,[[0,-3,.1,.4],[0,0,.7],[2*s,2*s,.92],[5*s,2*s,.44],[7*s,0,0,.7]],0x947b54,alloy);
 b.print(x,y,z+d+.22,w-17*s,h-17*s,r-8*s,key);
 for(const side of [-1,1])for(const dy of [-1,1]){
  const u=x+side*(w*.5-29*s),v=y+dy*(h*.5-30*s);
  b.screw(u,v,z+d+.3,5.9*s,0xc0ad81);
 }
}
function hinge(b,x,y,z,c,m){
 b.at(x,y,z,()=>{
  const ends=[-86,-32,32,86];
  for(let i=0;i<3;i++){
   const h=ends[i+1]-ends[i];
   b.turn(0,0,ends[i],[[0,10,0,.34],[1,13,.44],[h-3,13,.25],[h-1,11,.7]],c,m,14);
  }
  for(const s of [-1,1])b.at(0,0,s*86,()=>{
   b.turn(0,0,0,[[0,10,0,.6],[2,14,.62],[6,14,.47],[8,11,.61],[10,9],[13,10],[18,8,.6],[20,5]],c,m,14);
  },s===1?0:pi);
 },-half);
}
function trimPanel(b,x,y,w,h,arch,col,dark){
 // Raised floating panel, a recessed quirk and two beads of different radii.
 const shape=b.far?[[0,33],[5,46,.65],[21,47,.23],[34,35,0,.56],[48,42,.35]]:
  [[0,33,0,.53],[1,38,0,.69],[5,41,.52],[10,42,.25],[13,44,.26],[15,48,.58],
   [18,49,.92],[21,48,.34],[24,45],[25,39,0,.52],[29,36,0,.45],[34,36,.12,.65],[47,41,.25],[51,42,.5]];
 b.profile(x,y,0,w,h,14,shape,col,oak,3,arch);
 const s=shape.at(-1)[0];
 b.face(x,y,42,w-2*s,h-2*s,.35,dark,oak,false,null,arch);
}
function timber(b,i,col,dark){
 for(const x of [450,1020]){
  const a=i===0||i===7?83:0;
  trimPanel(b,x,1481-a*.5,516,1002-a,a,col,dark);
  trimPanel(b,x,519,516,650,0,col,dark);
 }
 for(const [y,h] of [[109,144],[920,118],[2086,151]]){
  b.press(735,y,33.6,1172,h,2,3,col,across,.8);
 }
 if(i!==3){
  b.press(735,99,36,1120,93,4,10,i===2?0x624a30:0x805f39,brass,1.6);
  for(const x of [198,514,956,1272])for(const y of [65,133])b.screw(x,y,40,4.2);
 }
}
function steelDoor(b,i,col,dark){
 // Swaged perimeter, reinforcement ribs and a wired, obscure inspection light.
 b.profile(735,1100,0,1350,2094,62,[[0,33,0,.6],[3,37,.62],[8,40,.84],[26,40,.15],[31,38],[38,33,0,.58]],col,enamel);
 const pane=i===5?658:528,paneH=i===5?358:303;
 b.profile(735,1750,0,pane+90,paneH+90,73,
  [[0,33,0,.28],[4,43,.4],[11,49,.88],[25,49,.12],[30,47,.54],[36,39,0,.54]],dark,enamel,5);
 b.profile(735,1750,0,pane+20,paneH+20,38,[[0,36],[2,42],[8,42,.3],[12,37]],rubber,resin,4);
 b.face(735,1750,38,pane,paneH,28,0x343e3b,wired,false,null,0,1,4);
 for(const t of [-1,1])for(const q of [-1,0,1])b.screw(735+q*pane*.47,1750+t*(paneH*.5+26),49,5);
 b.profile(735,1194,0,1070,590,39,[[0,33,0,.44],[8,39,.63],[21,41,.85],[26,40,.43],[32,35,.07,.63]],col,enamel);
 for(const y of [369,557,745]){
  b.profile(735,y,0,1130,104,51,[[0,33,0,.56],[9,39,.64],[20,47,.43],[25,48,.35]],col,enamel,5);
  b.face(735,y,48,1080,54,26,col,enamel,false,null,0,1,5);
 }
 b.press(735,177,34,1200,123,6,9,0x56574e,alloy,2);
 for(const t of [-1,1])for(const q of [-1,0,1])b.screw(735+q*574,177+t*42,40,6);
 for(let y=228;y<=2022;y+=296)for(const x of [81,1389]){
  if(b.far)continue;
  b.turn(x,y,39,[[0,11,0,.47],[3,10,.64],[6,7,.38],[7,4]],zinc,alloy,10);
 }
}
const spindle=1332,gripHeight=1042;
function escutcheon(b,wood){
 const c=wood?brassTone:zinc,m=wood?brass:alloy;
 b.at(spindle,gripHeight,0,()=>{
  b.press(0,-39,34,96,274,6,41,black,resin,2,false,8);
  b.press(0,-39,39,89,266,10,38,c,m,3,false,8);
  b.profile(0,-39,49,78,255,31,[[0,-1],[1,1,.48],[3,2,.77],[5,0,.1,.65]],c,m,8);
  b.turn(0,0,48,[[0,34,0,.38],[3,35,.51],[6,33,.74],[8,28,.23],[11,27,.56],[12,24,.46],[14,24],[15,21,0,.6]],c,m,24);
  b.turn(0,-102,49,[[0,23,0,.44],[3,23,.71],[5,20,.67],[7,18,.21]],c,m,18);
  b.turn(0,-102,56,[[0,16,.22],[1.5,15]],wood?gold:brassTone,brass,16);
  b.press(0,-104,57.5,5,21,1,2,black,resin,.4);
  b.turn(0,-99,57.5,[[0,5],[1,5]],black,resin,12);
  for(const y of [59,-139])b.screw(0,y,49.5,5.5,c,m);
 });
}
function doorLeaf(b,i){
 const [m,c,dark]=designs[i],wood=m===oak;
 b.press(735,1105,-34,1458,2180,68,14,c,m,6,true);
 for(const s of [-1,1])b.at(0,0,0,()=>{
  if(wood)timber(b,i,c,dark);else steelDoor(b,i,c,dark);
  escutcheon(b,wood);
  for(const y of [239,1120,1972]){
   b.press(40,y,34,64,140,4,8,wood?0x735532:iron,wood?brass:alloy,1.5);
   for(const h of [-45,0,45])b.screw(47,y+h,38,5);
  }
 },0,s===1?0:pi,0,s);
 for(const y of [239,1120,1972]){
  hinge(b,0,y,0,wood?brassTone:zinc,wood?brass:alloy);
  b.press(4,y,-32,23,133,64,5,wood?0x67472d:iron,wood?brass:alloy,3,true);
 }
 b.at(1463,gripHeight,0,()=>{
  b.press(0,-41,0,47,251,3,7,zinc,alloy,1);
  for(const h of [61,-144])b.screw(0,h,3,4);
  b.press(0,-4,3,25,48,6,5,brassTone,brass,2);
  b.press(0,-99,3,27,42,2,4,iron,alloy,1);
 },0,half);
}
// Both levers turn together about a single spindle. The return is swept
// back towards the door so a coat cannot catch on a sharp end.
function levers(b,wood){
 const c=wood?brassTone:zinc,m=wood?brass:alloy;
 for(const s of [-1,1])b.at(0,0,0,()=>{
  b.turn(0,0,61,[[0,18,0,.5],[3,21,.41],[7,21,.7],[9,16],[15,15],[19,17,.4],[22,16]],c,m);
  b.sweep([[0,0,79,15],[0,0,91,14],[-1,0,100,14],[-4,0,107,14],[-10,0,113,14],[-18,0,117,14],
   [-29,0,118,14],[-42,0,118,15],[-85,1,118,16],[-127,4,115,17],[-149,6,111,17],[-158,7,107,16],
   [-163,7,103,12],[-166,7,99,7],[-167,7,96,.2]],c,m,16,.79);
  if(wood){
   b.at(-36,0,118,()=>{
    b.turn(0,0,0,[[0,15,.7],[4,17,.73],[7,17,.45],[9,14],[93,14],[95,17,.7],[99,17,.51],[102,15]],gold,brass);
    b.turn(0,0,8,[[0,16],[5,17,.36],[21,16],[62,17],[83,18,.32],[86,16]],0x42281b,resin,18);
   },0,-half);
  }
 },0,s===1?0:pi,0,s);
}
function frame(b,i){
 const [m,c,dark]=designs[i],wood=m===oak;
 // Jamb and architrave straddle the wall lining. The hinge posts stay
 // outside the swing envelope, rather than narrowing the opening.
 for(const side of [-1,1]){
  b.press(798*side,1112,-97,102,2224,194,8,dark,m,5,true);
  const {nx,nz,hinge:pin}=doors[i];
  if(side===pin*(nx||-nz)){
   for(const y of [239,1120,1972])b.press(746*side,y,-14,22,121,28,5,iron,alloy,3,true);
  }else{
   b.press(746*side,1000,-24,14,252,48,5,iron,alloy,3,true);
  }
  b.at(0,0,0,()=>{
   for(const t of [-1,1]){
    b.press(t*805,1117,92,113,2234,31,8,c,m,5);
    b.press(t*805,125,108,124,249,31,6,dark,m,3);
    b.press(t*805,246,123,127,23,18,7,c,m,4);
    b.press(t*805,1232,121,68,1950,12,6,c,m,5);
    b.press(t*841,1234,119,14,1954,13,6,dark,m,5);
    if(!wood)for(const y of [140,601,1573,2088])b.screw(t*805,y,y===140?139:133,8);
   }
   b.press(0,2261,89,1726,110,43,9,c,wood?across:m,6);
   b.press(0,2326,89,1760,28,60,8,dark,wood?across:m,6);
   b.press(0,2307,125,1731,16,15,7,c,wood?across:m,5);
   b.press(0,2223,115,1532,27,23,8,dark,wood?across:m,5);
   if(side===1)sign(b,'room'+i,0,2566,88,1300,235,21);
  },0,side===1?0:pi);
 }
 b.press(0,2243,-97,1500,82,194,9,dark,m,6,true);
}

// Pulled conduit, cable glands, and two-hole saddles around the tube.
function conduit(b,x,a,end,z,r){
 const length=end-a;
 b.at(x,a,z,()=>{
  b.turn(0,0,0,[[0,r],[length,r]],0x625e4f,alloy,12);
  for(const off of [0,length-52]){
   b.turn(0,0,off,[[0,1.52*r,0,.4],[5,r*1.6,.6],[15,r*1.6,.42],[18,r*1.3],[42,r*1.3],[46,r*1.53,.61],[51,r*1.52],[52,r]],iron,alloy,14);
   b.turn(0,0,19,[[0,r*1.5],[3,r*1.68,.7],[16,r*1.68],[18,r*1.5]],0x856545,brass,6);
  }
 },-half);
 for(let y=a+164;y<end-54;y+=495){
  b.press(x,y,z-r-6,r*5,19,9,5,iron,alloy);
  b.at(x,y,z,()=>b.turn(0,0,-10,[[0,r],[2,r+3,.7],[18,r+3,.5],[20,r]],zinc,alloy,12),-half);
  for(const t of [-1,1])b.screw(x+t*r*1.86,y,z-r+3,4);
 }
}
function breaker(b){
 // Local origin is the wall finish, Y zero is the shaft height.
 for(const x of [-173,-104,104,173])conduit(b,x,393,1450,22,17);
 for(const x of [-152,152])conduit(b,x,-1550,-387,23,18);
 for(const x of [-255,255]){
  b.press(x,0,-7,84,750,31,22,0x35403d,enamel,6);
  for(const y of [-341,341])b.screw(x,y,24,12);
 }
 b.press(0,0,20,532,794,268,38,0x384843,enamel,15);
 b.press(0,0,272,542,800,31,36,rubber,resin,6);
 b.press(0,0,294,546,803,36,37,0x55625b,enamel,10);
 b.profile(0,0,330,531,788,36,[[0,-5,0,.66],[3,0,.87],[7,3,.43],[20,3,.2],[26,1,.65],[30,-1,0,.41]],0x646e63,enamel,5);
 for(const x of [-242,242])for(const y of [-353,0,353]){
  b.turn(x,y,331,[[0,15,0,.39],[4,14,.62],[6,12]],iron,alloy,12);
  b.turn(x,y,337,[[0,11],[7,11,.59],[10,9,.83]],zinc,alloy,6);
 }
 for(const y of [-243,243])hinge(b,-266,y,309,iron,alloy);
 for(const x of [-239,239])b.press(x,518,-5,37,110,56,6,iron,alloy);
 sign(b,'supply',0,518,49,621,153,17);
 // Ribbed porcelain insulators under the twin ceramic fuse caps.
 for(const x of [-161,161]){
  b.turn(x,267,329,[[0,51,0,.32],[7,54,.31],[15,51],[19,44,.4],[24,43]],black,resin,24);
  b.turn(x,267,352,[[0,42],[8,43,.32],[14,36],[16,34],[20,35],[22,40,.35],[39,40,.42],[47,34],[51,24]],cream,resin,24);
  if(!b.far)for(let k=0;k<16;k++){
   const a=k*pi/8;
   b.turn(x+Math.cos(a)*39,267+Math.sin(a)*39,374,[[0,1.5],[3,3],[16,3],[18,1]],cream,resin,6);
  }
  b.turn(x,267,403,[[0,15],[3,14,.71],[5,11]],brassTone,brass,16);
  b.turn(x,267,408,[[0,9],[3,7]],0x512719,resin,14);
 }
 b.turn(0,276,330,[[0,47,0,.35],[4,48,.65],[7,46],[9,39],[15,39],[19,42,.53],[23,42,.95],[26,33,.43]],black,resin,26);
 b.turn(0,276,355,[[0,35,.48],[4,36,.79],[7,32,.48],[8,30]],brassTone,brass,28);
 b.turn(0,276,363,[[0,30],[7,29],[12,24],[16,17],[18,9]],0x76351d,pilot,28);
 sign(b,'breaker',0,189,330,184,47,5);
 b.press(0,-2,330,401,310,12,24,black,resin,5);
 b.press(0,-2,341,389,295,13,19,0x948878,enamel,5);
 for(const x of [-169,169])for(const y of [-122,122])b.screw(x,y,354,7.5);
 for(const x of [-93,93]){
  b.press(x,0,353,86,262,22,32,0x403f34,alloy,7);
  b.profile(x,0,374,78,248,32,[[0,0],[4,7,.82],[8,8,.35],[15,3,.46],[18,-6,0,.28]],zinc,alloy);
  b.press(x,0,374,48,222,2,16,black,resin,.9);
 }
 for(const t of [-1,1]){
  sign(b,t===1?'on':'off',0,t*69,354,82,28,5);
  for(const x of [-161,161])b.press(x,t*62,353,11,45,7,5,t===1?0x375142:oxblood,enamel,3);
 }
 b.at(-139,0,387,()=>b.turn(0,0,0,[[0,20],[4,23,.64],[13,23],[16,17],[262,17],[266,23],[274,23,.69],[278,19]],iron,alloy),0,half);
 b.press(-122,-261,330,165,146,7,8,iron,enamel);
 b.print(-122,-261,337.3,159,140,6,'shock');
 sign(b,'stamp',89,-282,330,196,85,6);
 if(!b.far)for(let y of [-187,-207,-227]){
  b.press(90,y,330,174,11,4,5,black,resin,2);
  b.press(90,y+4,334,176,7,6,3,0x677164,enamel);
 }
}
function knife(b){
 for(const x of [-93,93]){
  b.at(x,0,0,()=>{
   b.press(0,57,-15,28,118,30,13,iron,alloy,6,true);
   b.press(0,57,14,21,107,4,9,0x886635,brass);
  },half);
  b.at(x-19,0,0,()=>b.turn(0,0,0,[[0,24],[4,28,.76],[32,28],[38,24,.62]],zinc,alloy),0,half);
  b.at(x-24,0,118,()=>b.turn(0,0,0,[[0,28,.61],[6,32],[44,32],[49,27,.73]],iron,alloy),0,half);
 }
 b.at(-151,0,118,()=>{
  b.turn(0,0,0,[[0,18],[4,24],[9,27,.69],[293,27],[298,24,.63],[302,18]],oxblood,resin,24);
  for(const x of [18,284])b.turn(0,0,x-4,[[0,27],[2,28,.59],[6,28,.56],[8,27]],brassTone,brass,24);
  b.turn(0,0,79,[[0,26],[4,32],[10,34,.5],[136,34,.12],[142,32,.34],[146,26]],0xb8361d,resin,26);
  if(!b.far)for(let k=0;k<11;k++)b.turn(0,0,96+11*k,[[0,33],[2,35,.47],[5,35],[7,33]],0x922714,resin,20);
  for(const d of [0,302])b.at(0,0,d,()=>b.screw(0,0,0,11),d===0?pi:0);
 },0,half);
}
function wallKey(b,industrial,entrance){
 // The back of the switch seats against the high point of each dado.
 const dz=entrance?69:0;
 if(industrial){
  conduit(b,0,102,1610,-41,12);
  b.press(0,0,-73,155,220,68,31,0x405450,enamel,11);
  b.press(0,0,-13,161,217,14,28,black,resin,5);
  b.press(0,0,-5,164,218,23,28,0x6a7165,enamel,8);
  for(const t of [-1,1])for(const j of [-1,1])b.screw(t*59,j*86,18,6);
 }else{
  b.turn(0,0,dz-77,[[0,89,0,.35],[8,95,.47],[32,94],[39,91,.61],[42,82],[47,81]],0x432d20,oak,32);
  b.turn(0,0,dz-31,[[0,77,.2,.39],[6,80],[17,79,.2],[35,75,.38],[44,70],[49,62]],cream,resin,36);
  for(const s of [-1,1])b.screw(s*55,0,dz+18,5);
 }
 const d=industrial?18:dz+18;
 b.turn(0,0,d,[[0,51,0,.34],[2,52,.49],[7,47,.32],[10,43,.87],[12,39]],industrial?iron:brassTone,industrial?alloy:brass,24);
 b.turn(0,0,d+11,[[0,40],[5,40,.39],[9,36],[11,32]],black,resin,28);
 b.press(0,0,d+20,26,54,4,12,0x0d0e0e,resin);
 const top=industrial?79:60;
 b.turn(0,top,d-2,[[0,9],[3,9,.57],[5,7]],brassTone,brass,16);
 b.turn(0,top,d+3,[[0,6],[2,6],[4,4]],0xce7b2c,locator,16);
}
function toggle(b,industrial){
 b.turn(0,0,-7,[[0,10],[5,13,.4],[12,12,.45],[16,8],[40,7,.5],[45,9,.61]],zinc,alloy,18);
 b.turn(0,0,32,[[0,10],[3,12,.57],[9,11],[25,14,.34],[29,14],[32,11,.47],[34,6]],
  industrial?oxblood:0x44291d,resin,22);
}

// Meeting rails, bottom drip and the glazing rebate are separate profiles.
// All panes share a continuous sheet behind the muntins and the UV mark.
function sash(b,i,exterior){
 const workshop=[1,4,5,6].includes(i),inside=i===2||i===3;
 const wood=workshop?0x54605a:i===7?0x805637:0x684630,shade=workshop?0x343d3a:0x402a1d;
 const m=workshop?enamel:oak,h=workshop?enamel:across;
 b.press(0,0,-6,2228,1808,54,23,shade,m,6);
 b.profile(0,0,44,2224,1806,22,[[0,-31,0,.39],[0,9,.57],[5,18,.84],[13,21,.43],[17,17,.4],[28,14,.32],[45,16],[55,14,.55],[60,8,0,.41]],wood,m);
 b.face(0,0,50,2072,1642,8,0x26303b,exterior?outer:inside?frost:rain);
 // The inner stile has a stepped fillet against each pane.
 function strip(x,y,len,w,flat,centre){
  b.at(x,y,0,()=>{
   const mat=flat?h:m;
   b.press(0,0,49,w+30,len,10,5,shade,mat,3);
   b.press(0,0,58,w+16,len,13,5,wood,mat,4);
   b.press(0,0,67,w,len,centre?40:32,6,wood,mat,5);
   if(!b.far)for(const t of [-1,1])b.press(t*(w*.5-6),0,centre?106:98,6,len-3,4,2,shade,mat,1.5);
  },0,0,flat?half:0);
 }
 for(const s of [-1,1]){
  strip(s*1013,0,1670,80,false);
  strip(0,s*832,2109,61,true);
  strip(s*327,0,1607,46,false);
 }
 strip(0,298,1948,55,true,true);
 b.press(0,886,26,2270,64,78,10,wood,h,8);
 b.press(0,921,11,2300,21,106,7,shade,h,5);
 b.press(0,-920,0,2143,100,60,8,wood,h,6);
 b.press(0,-893,-2,2342,50,156,10,wood,h,8);
 b.press(0,-920,115,2330,17,36,7,shade,h,5);
 for(const t of [-1,1]){
  for(const y of [-639,120])hinge(b,1002*t,y,101,workshop?zinc:brassTone,workshop?alloy:brass);
  // Surface-mounted bolts on the two casements, with guides and thumb levers.
  b.at(327*t,-182,102,()=>{
   b.press(0,0,-6,47,251,11,8,iron,alloy,3);
   for(const y of [-90,90]){
    b.press(0,y,5,45,38,19,7,brassTone,brass,4);
    for(const s of [-1,1])b.screw(15*s,y,24,4);
   }
   b.at(0,-134,17,()=>b.turn(0,0,0,[[0,5],[2,8],[255,8,.28],[257,11,.6],[270,11],[275,7]],zinc,alloy,12),-half);
   b.sweep([[0,0,18,8],[0,0,38,9],[0,-3,44,9],[0,-10,49,9],[0,-44,50,11],[0,-57,50,10],[0,-61,49,5],[0,-63,49,.3]],brassTone,brass,12);
   for(const y of [-116,116])b.screw(12,y,5,4);
  });
 }
}
function lockerBody(b,w,d){
 // The interior is open; rear folds, kick rail and roof support the hinges.
 b.press(0,1129,-d-21,w,2258,44,9,0x253432,enamel,6,true);
 for(const x of [-.32*w,0,.32*w])b.press(x,1105,-d+20,61,2067,14,9,0x324342,enamel,6);
 for(const t of [-1,1]){
  b.at(t*(w/2-14),1130,-d/2,()=>b.press(0,0,-21,d,2260,42,12,0x3e504b,enamel,6,true),0,half);
  b.press(t*(w/2-15),1130,-51,53,2225,44,8,iron,enamel,6);
 }
 b.at(0,2260,-d/2,()=>b.press(0,0,-22,w+32,d+43,52,17,0x3a4945,enamel,8,true),-half);
 b.press(0,39,-60,w-24,78,66,8,0x2d3b39,enamel,6);
 b.press(0,2242,-20,w+31,45,62,7,0x41544f,enamel,6);
}
function lockerDoor(b,w,side,i){
 // Local X increases away from the hinge. Form the louvres from returned
 // edges, preserving sight lines from a standing player's eye inside.
 const c=[0x455b53,0x505c5b,0x37534f,0x475357,0x4f5548,0x3b4e50][i];
 const mid=w*.5,edge=w-2;
 b.at(0,0,0,()=>{
  for(const [y,h] of [[750,1340],[2025,401]])b.press(mid,y,-22,w-5,h,44,10,c,enamel,6,true);
  for(const x of [30,w-30])b.press(x,1622,-22,54,416,44,7,c,enamel,4,true);
  b.profile(mid,1622,21,w-41,471,32,[[0,-2,0,.53],[6,2,.75],[11,4,.34],[20,4,.44],[25,0,.6],[28,-3,0,.47]],c,enamel);
  for(let k=0;k<6;k++){
   b.at(mid,1443+k*71,0,()=>{
    b.press(0,0,-24,w-87,34,48,5,0x364945,enamel,4,true);
    b.press(0,3,21,w-96,30,9,4,c,enamel,3);
   },-.21);
  }
  for(const y of [327,1165,2091])hinge(b,3,y,18,zinc,alloy);
  b.profile(mid,739,21,w-99,1205,40,[[0,0,0,.46],[4,6,.86],[15,9,.48],[22,9,.46],[30,0,0,.65]],c,enamel);
  for(const k of [-1,1])b.press(mid+105*k,736,21,38,897,12,18,c,enamel,5,true,5);
  const x=edge-81;
  b.press(x,1090,22,90,284,12,33,iron,alloy,4);
  for(const y of [989,1191]){
   b.turn(x,y,33,[[0,30,0,.4],[3,30,.57],[7,26],[10,19,.78]],brassTone,brass);
   for(const t of [-1,1])b.screw(x+t*30,y+t*20,34,5);
  }
  b.sweep([[x,989,42,14],[x,989,66,13],[x,993,75,13],[x,1001,81,13],[x,1010,83,13],
   [x,1170,83,13],[x,1179,81,13],[x,1187,75,13],[x,1191,66,13],[x,1191,42,14]],brassTone,brass);
  b.at(x,1090,83,()=>b.turn(0,0,-73,[[0,13],[4,16,.47],[12,16],[18,14],[128,14],[134,16],[142,16,.48],[146,13]],0x382a1e,resin),-half);
  b.at(x,1090,-22,()=>b.sweep([[0,-59,0,8],[0,-59,22,8],[0,-52,32,8],[0,-40,34,8],[0,40,34,8],[0,52,32,8],[0,59,22,8],[0,59,0,8]],iron,alloy,10),0,pi);
  if(side<0)sign(b,'id'+i,mid,2011,22,220,105,9);
  else for(const y of [1991,2011,2031])b.press(mid,y,22,205,10,3,4,0x303f3c,enamel,1.4);
 },0,0,0,-side);
}
function archFrame(b,w,entry){
 const y=entry?2200:2558,depth=entry?226:131;
 const c=entry?0x63482e:0x3f5150,m=entry?oak:enamel;
 for(const t of [-1,1]){
  const x=(w/2+(entry?56:-14))*t;
  b.press(x,y/2,-depth,entry?134:119,y,2*depth,9,c,m,7,true);
  for(const s of [-1,1])b.at(0,0,0,()=>{
   b.press(x,174,depth-12,139,348,30,13,iron,alloy,6);
   b.press(x,y-142,depth-11,139,284,28,12,iron,alloy,5);
   b.press(x,y/2,depth-7,73,y-65,14,7,c,m,5);
   for(const h of [61,305,y-225,y-49])b.screw(x,h,depth+18,10);
  },0,s===1?0:pi);
 }
 if(!entry)b.press(0,y+221,-130,w+80,442,260,14,0x364745,enamel,9,true);
 for(const t of [-1,1])b.at(0,0,0,()=>{
  b.press(0,y+12,depth-10,w+162,52,26,8,c,entry?across:m,5);
  if(entry){
   for(const s of [-1,1])b.press(873*s,1110,18,47,2220,46,6,iron,alloy,5);
   b.press(0,2312,51,1841,174,151,35,0x3f4741,enamel,11);
   b.press(0,2247,193,1774,18,18,6,zinc,alloy,4);
   if(t===1)sign(b,'post',0,2643,210,1740,338,28);
  }
 },0,t===1?0:pi);
}
function shutter(b){
 for(let k=0;k<20;k++){
  const y=k*110+55;
  b.press(0,y,-32,1770,110,64,6,0x303530,alloy,4,true);
  for(const s of [-1,1])b.at(0,0,0,()=>{
   b.profile(0,y,32,1764,107,9,[[0,-3,0,.41],[4,2,.78],[9,4,.36],[21,13,.44],[24,14,.39]],
    k===1||k===18?0x9d6721:0x525a52,enamel);
   b.face(0,y,46,1716,59,.35,k===1||k===18?0x9d6721:0x454c46,enamel);
  },0,s===1?0:pi);
 }
 b.press(0,53,-55,1763,101,110,14,0x363933,alloy,9,true);
}

// The last shift's paper records. Each pinned sheet lifts at its bottom
// corners. The gallery drawing uses the station plan and door numbers.
function notice(b,i){
 b.press(0,0,-75,1389,1051,60,14,0x513321,oak,6);
 b.press(0,0,-17,1342,1004,14,7,0x63442d,enamel,4);
 b.profile(0,0,0,1390,1052,14,[[0,-28,0,.4],[0,-4,.71],[5,4,.93],[12,7,.64],
  [28,7,.13],[35,4,.57],[40,1,.62],[44,-4,0,.54]],0x684329,oak);
 for(const x of [-672,672])for(const y of [-504,504])b.screw(x,y,7,7,brassTone,brass);
 function tacks(x,y,z,c){
  b.turn(x,y,z,[[-4,8,0,.46],[0,10,.39],[4,10],[6,7],[10,7],[14,9,.36],[17,7],[18,4]],c,resin,12);
 }
 function sheet(key,x,y,w,h,angle,c,depth=0){
  b.at(x,y,depth,()=>{
   const [u,v,du,dv]=plates[key],cols=b.far?2:8,rows=b.far?2:9;
   b.face(4,-6,-2,w,h,2,0x3f281b,resin);
   const start=b.surface.length;
   for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
    const a=k/cols,l=j/rows,t=1-l,corner=a*2-1;
    const rise=15*t**4*corner**2;
    b.vertex((a-.5)*w,(l-.5)*h,rise+2*t,-60*corner*t**4/w,(60*t**3*corner**2+2)/h,1,
     0xffffff,transfer,0,.92+.08*l,(u+a*du)/2048,(v+t*dv)/2048);
    if(k&&j){
     const n=start+(cols+1)*j+k;
     b.tri(n-cols-2,n-cols-1,n-1);b.tri(n-1,n-cols-1,n);
    }
   }
   for(const t of [-1,1])tacks(t*(w/2-24),h/2-19,1,c);
  },0,0,angle);
 }
 if(i===2){
  sheet('plan',-185,28,720,616,.016,oxblood);
  sheet('roster',391,134,351,459,-.047,black);
  sheet('river',378,-245,407,244,.054,cream);
 }else{
  sheet('roster',i===0?314:-341,29,403,526,i===0?-.065:.038,cream);
  sheet(i===0?'drawing':'river',i===0?-270:187,173,525,315,.044,oxblood);
  sheet(i===0?'river':'drawing',i===0?-178:263,-189,478,287,-.061,black);
 }
 for(const [x,y] of [[-569,403],[-374,-404],[211,398],[512,-379]])tacks(x,y,0,brassTone);
}

// Front elevation charts shared with the ambient-occlusion bake. Opposite
// door faces have the same relief. Locker leaves are mirrored at the hinge.
// [atlas origin, dimensions, local bounds in mm].
export function cavityChart(name){
 if(name.startsWith('door')){
  const slot=[0,2,1,1,2,3,2,0][+name.slice(4)];
  return [slot*510+6,5,497,750,0,0,1470,2210];
 }
 if(name==='Switchboard')return [6,773,775,1258,-323,-430,646,1049];
 if(name.startsWith('Sash ')||name.startsWith('Outer sash '))return [793,773,852,690,-1180,-952,2360,1911];
 if(name.startsWith('Locker ')){
  const [i,s]=name.slice(7).split('/').map(Number);
  return [1657,773,377,1258,0,0,-s*lockers[i].w*500,2250];
 }
 if(name.startsWith('Cut-out ')){
  const ind=[1,4,5,6,9,10].includes(+name.slice(8));
  return [ind?1221:793,1475,414,531,-103,-132,206,264];
 }
 return null;
}
function attachShade(g,name){
 const rect=cavityChart(name),v=g.attributes.position;
 const data=new Uint16Array(v.count*2);
 if(rect){
  const [u,v0,w,h,x0,y0,dx,dy]=rect;
  for(let i=0;i<v.count;i++){
   const x=(1000*v.getX(i)-x0)/dx,y=(1000*v.getY(i)-y0)/dy;
   data[2*i]=Math.round(32*(u+w*T.MathUtils.clamp(x,0,1)));
   data[2*i+1]=Math.round(32*(v0+h*T.MathUtils.clamp(y,0,1)));
  }
 }
 g.setAttribute('cavity',new T.Uint16BufferAttribute(data,2,true));
 return g;
}

// Separate moving pieces only where there is a real pivot. Reuse shared
// handles and switches, and exchange distant meshes without rebuilding them.
export class Fittings{
 constructor(sc,material,signs){
  this.parts=[];
  const shapes=new Map();
  const zoneBit=(x,z)=>{
   const i=room({x,z});
   return 1<<(i<0?zones.length:i);
  };
  const part=(name,x,y,z,yaw,build,key=name,host=sc,mask=zoneBit(x,z))=>{
   if(!shapes.has(key)){
    const bake=far=>{const b=new Mill(far);build(b);return attachShade(b.done(),name)};
    shapes.set(key,[bake(false),bake(true)]);
   }
   const [near,far]=shapes.get(key);
   const mesh=new T.Mesh(near,material);
   mesh.name=name;mesh.position.set(x,y,z);mesh.rotation.y=yaw;
   mesh.renderOrder=-1;host.add(mesh);
   this.parts.push({mesh,near,far,mask:host===sc?mask:-1});
   return mesh;
  };
  this.levers=[];
  this.doors=doors.map(({x,z,nx,nz},i)=>{
   const mask=zoneBit(x+.22*nx,z+.22*nz)|zoneBit(x-.22*nx,z-.22*nz);
   part('Jamb '+i,x,0,z,Math.atan2(-nx,-nz),b=>frame(b,i),undefined,sc,mask);
   const p=leaf(i,i===0?1:0);
   const door=part('door'+i,p.x,0,p.z,-Math.atan2(p.dz,p.dx),b=>doorLeaf(b,i),undefined,sc,mask);
   const wood=designs[i][0]===oak;
   this.levers.push(part('Lever '+i,spindle*.001,gripHeight*.001,0,0,b=>levers(b,wood),'lever'+wood,door));
   return door;
  });
  const a=panel.x-.4;
  part('Switchboard',a,panel.y,panel.z,half,breaker);
  this.handle=part('Isolator',a+.387,panel.y,panel.z,half,knife);
  this.handle.rotation.order='YXZ';
  this.keys=switches.map(({x,z,nx,nz},i)=>{
   const industrial=[1,4,5,6,9,10].includes(i),entry=i===8;
   const body=part('Cut-out '+i,x,1.39,z,Math.atan2(nx,nz),b=>wallKey(b,industrial,entry),'base'+industrial+entry);
   return part('Switch '+i,0,0,entry?.106:.037,0,b=>toggle(b,industrial),'button'+industrial,body);
  });
  this.cabinets=lockers.map(({x,z,w,d},i)=>{
   part('Cabinet '+i,x,0,z+d/2,0,b=>lockerBody(b,w*1000,d*1000));
   return [-1,1].map(side=>part('Locker '+i+'/'+side,x+side*w/2,0,z+d/2,0,b=>lockerDoor(b,w*500,side,i)));
  });
  windows.forEach(({x,z,nx,nz},i)=>{
   part('Sash '+i,x-.216*nx,1.67,z-.216*nz,Math.atan2(nx,nz),b=>sash(b,i,false),'sash'+[0,1,2,2,1,1,1,7][i]);
  });
  for(const [i,[x,z,yaw]] of [[-3.65,5.206,0],[4.63,5.206,0],[-6.09,3,-half]].entries()){
   part('Outer sash '+i,x,1.67,z,yaw,b=>sash(b,i,true),'outside'+(i===1));
  }
  arches.forEach(({x,z,w,nx},i)=>part('Arch '+i,x,0,z,nx?half:0,b=>archFrame(b,w*1000,i===0),undefined,sc,-1));
  for(const [i,[x,z,yaw]] of [[-3.7,-.14,pi],[2.84,-2.16,pi],[.02,-8.6,0]].entries()){
   part('Bulletin '+i,x,1.74,z,yaw,b=>notice(b,i));
  }
  this.gate=part('Storm shutter',0,0,5,0,shutter);
  this.gate.visible=false;
  for(const {key,x,z,y,w,h,yaw} of signs)part('Enamel '+key,x,y,z,yaw,b=>sign(b,key,0,0,-18,w*1000,h*1000,18));
  this.power=material.uniforms.power;
 }
 detail(camera,visible){
  // Use world-space centres, including the levers that move with their door.
  for(const {mesh,near,far,mask} of this.parts){
   if(mesh!==this.gate)mesh.visible=!!(visible&mask);
   mesh.updateWorldMatrix(true,false);
   centre.copy(near.boundingSphere.center).applyMatrix4(mesh.matrixWorld);
   const r=near.boundingSphere.radius+2.55;
   mesh.geometry=camera.position.distanceToSquared(centre)<r*r?near:far;
  }
 }
 animate(s,t){
  this.gate.visible=!!s.hunt;
  this.power.value=+s.power;
  const set=(p,on,limit,duration)=>{
   const data=p.userData;
   const target=on?-limit:limit;
   if(data.on!==on||data.since>t){
    data.from=data.on===undefined||data.since>t?target:p.rotation.x;
    data.on=on;data.since=t;
   }
   const u=Math.min(1,Math.max(0,(t-data.since)/duration));
   p.rotation.x=data.from+(target-data.from)*(u*u*(3-2*u));
  };
  set(this.handle,s.power,.92,.16);
  this.keys.forEach((key,i)=>set(key,!!s.lights[i],.57,.087));
  this.levers.forEach((lever,i)=>{
   const d=s.doors[i],a=d.at;
   lever.rotation.z=d.to===1?.36*Math.min(1,a*16)*Math.max(0,1-a*2.7):0;
  });
 }
}
const centre=new T.Vector3();

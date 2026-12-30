// One floor plan drives collisions, lighting, signage, the field map and pathfinding.
// [west, north, east, south]. Positive Z faces the river.
export const zones=[
 [-6,0,-1.35,5],[1.35,-2,7,5],[-7.8,-6,-1.35,0],[1.35,-6,7,-2],
 [-14.8,-12.75,-7.8,0],[-7.8,-14.6,-1.4,-8.75],[-1.4,-17.85,9.8,-8.75],[9.8,-8.75,15.8,-2],
 [-1.35,-6,1.35,5],[-7.8,-8.75,9.8,-6],[7,-6,9.8,2.5]
];
export const rooms=[
 [-3.65,2.53,'Радиоузел'],[4.15,1.85,'Мастерская'],[-4.45,-3,'Архив'],[4,-4.06,'Караулка'],
 [-11.2,-6.8,'Насосная'],[-4.75,-11.63,'Лаборатория'],[4.35,-13.1,'Машинный зал'],[12.64,-5.4,'Столовая'],
 [0,-.52,'Вестибюль'],[.03,-7.37,'Галерея'],[8.41,-1.78,'Переход']
];
export function room(p){
 for(let i=0;i<zones.length;i++){
  const [a,b,c,d]=zones[i];
  if(p.x>=a&&p.x<=c&&p.z>=b&&p.z<d)return i;
 }
 return -1;
}
export const inside=p=>room(p)>=0;
// The baker and footstep picker share the deck edges and the steel drain.
export const grounds=[-7.8,5,7.8,12.4],deckHalf=1.275;
export const drain={x:-11.33,z:-6.38,halfWidth:.136,length:11.44};
export const floorTypes=['wood','concrete','wood','wood','concrete','tile','metal','tile','wood','tile','metal'];
export function surfaceAt(p){
 const i=room(p);
 if(i<0)return Math.abs(p.x)<deckHalf&&p.z>=grounds[1]&&p.z<=grounds[3]?'wood':'earth';
 if(i===4&&Math.abs(p.x-drain.x)<drain.halfWidth&&Math.abs(p.z-drain.z)<drain.length/2)return 'metal';
 return floorTypes[i];
}
export const panel={x:-.86,z:4.15,y:1.55};
export const doors=[
 [-1.35,2.2,-1,0,1],[1.35,2.2,1,0,-1],[-1.35,-2.36,-1,0,1],[1.35,-4.01,1,0,-1],
 [-7.8,-7.37,-1,0,-1],[-4.45,-8.75,0,-1,-1],[3.3,-8.75,0,-1,1],[9.8,-7.25,1,0,-1]
].map(([x,z,nx,nz,hinge])=>({x,z,nx,nz,hinge,w:1.5}));
export const homes=doors.map((_,i)=>i);
export const spawns=homes.map(i=>({x:rooms[i][0],z:rooms[i][1]}));
export const arches=[
 {x:0,z:5,nz:1,w:1.8},{x:0,z:-6,nz:1,w:2.7},
 {x:-7.8,z:-2.65,nx:1,w:1.97},{x:8.4,z:-6,nz:1,w:2.8},
 {x:7,z:.4,nx:1,w:1.87},{x:9.8,z:-3.35,nx:1,w:1.75}
];
export const switches=doors.map(({x,z,nx,nz,hinge})=>({
 x:x+nx*.16-(nz?hinge*.99:0),z:z+nz*.16-(nx?hinge*.99:0),nx,nz
})).concat([{x:.99,z:4.85,nx:0,nz:-1},{x:-1.71,z:-6.16,nx:0,nz:-1},{x:7.16,z:1.62,nx:1,nz:0}]);
export const windows=[
 [-6,3,1,0],[4.63,5,0,-1],[-5.28,-6,0,1],[4.75,-6,0,1],
 [-14.8,-6.8,1,0],[-4.85,-14.6,0,1],[4.4,-17.85,0,1],[15.8,-4.61,-1,0]
].map(([x,z,nx,nz])=>({x:x+.305*nx,z:z+.305*nz,nx,nz,y:1.54}));
export function leaf(i,open){
 const {x,z,nx,nz,hinge}=doors[i],a=open*Math.PI*.5;
 const tx=nx?0:hinge,tz=nz?0:hinge;
 return {x:x+tx*.735,z:z+tz*.735,dx:1.47*(nx*Math.sin(a)-tx*Math.cos(a)),dz:1.47*(nz*Math.sin(a)-tz*Math.cos(a))};
}
// Union shared edge intervals, then cut apertures only once.
const edges=new Map();
function edge(vertical,pos,start,end){
 const key=Number(vertical)+':'+pos;
 if(!edges.has(key))edges.set(key,{vertical,pos,span:[]});
 edges.get(key).span.push([start,end]);
}
for(const [a,b,c,d] of zones){
 for(const x of [a,c])edge(true,x,b,d);
 for(const z of [b,d])edge(false,z,a,c);
}
export const wall=[];
for(const {vertical,pos,span} of edges.values()){
 const cuts=[...doors,...arches].filter(o=>vertical?o.nx&&o.x===pos:o.nz&&o.z===pos).map(o=>{
  const mid=vertical?o.z:o.x;return [mid-o.w/2,mid+o.w/2];
 });
 const stops=[...new Set([...span,...cuts].flat())].sort((a,b)=>a-b);
 for(let i=1;i<stops.length;i++){
  let a=stops[i-1],b=stops[i],m=(a+b)/2;
  const covers=([l,h])=>m>=l&&m<=h;
  if(!span.some(covers)||cuts.some(covers)||b-a<.01)continue;
  wall.push(vertical?[pos,m,.16,b-a]:[m,pos,b-a,.16]);
 }
}
export const props=[
 ['desk',-4.05,4.42,2.65,.88],['shelf',-5.57,1.07,.7,1.64],['locker',-2.55,.69,1.24,1.02],
 ['radio',-4.22,.49,1.78,.71],
 ['desk',6.43,2.95,.85,3.06],['crate',2.24,4.29,1.16,1.03],['locker',5.81,-1.33,1.35,1.02],
 ['bench',3.3,-.67,2.45,1.1],
 ['shelf',-6.25,-4.65,.76,2.13],['shelf',-3.33,-4.71,.78,2.13],
 ['shelf',-5.44,-1.02,.76,1.54],['desk',-3.2,-.54,2.54,.81],['crate',-7.02,-.64,1,.97],
 ['bed',6.28,-4.43,1,2.67],['bed',4.72,-2.75,1,1.29],['desk',2.74,-2.5,2.24,.79],
 ['pump',-12.91,-9.09,2.05,3.37],['pump',-10.06,-4.18,1.87,2.2],['pump',-12.91,-2.81,1.78,2.78],
 ['locker',-8.78,-12.08,1.32,1.02],['desk',-10.65,-12.15,2.29,.87],['crate',-9.16,-.84,1.67,1.14],
 ['desk',-7.21,-11.96,.81,3.4],['lab',-2.05,-11.38,.98,3.75],['bench',-5.35,-13.9,2.63,.98],
 ['turbine',1.18,-13.36,2.85,4.08],['turbine',7.05,-13.36,2.85,4.08],
 ['desk',4.24,-17.24,3.15,.84],['locker',-.44,-17.17,1.38,1.02],['crate',8.55,-9.81,1.8,1.3],
 ['console',1.45,-17.2,2.02,.89],['console',8.11,-17.2,2.93,.89],
 ['galley',13.37,-8.14,4.14,.98],['desk',12.15,-3.01,3.18,.97],['bench',14.32,-5.57,1.27,1.87],
 ['locker',-2.14,-5.3,1.16,1.02],['crate',5.94,-6.51,1.65,.71],['locker',7.81,-4.96,1.28,1.02],
 ['crate',9.21,1.64,.86,1.23]
];
export const tall=new Set(['shelf','locker','radio','pump','turbine','console']);
export const furniture=props.map(([k,x,z,w,d])=>[x,z,w,d,k]);
export const lockers=props.filter(v=>v[0]==='locker').map(([,x,z,w,d])=>({x,z,w,d}));
// The same counter dimensions drive placement, collision and rendering. One row per kit.
export function worktable(rows){
 return {x:-3.67,z:8.28+Math.max(0,rows-2)*.24,w:5.94,d:rows*.77+.12,y:.87,rows};
}
export function berth(table,gear,row){
 const rear=row>=Math.ceil(table.rows/2);
 return {x:table.x+(gear-5)*.53,z:table.z+((table.rows-1)*.5-row)*.77+(rear?.035:-.035),y:table.y,yaw:rear?Math.PI:0};
}
export const wallColors=[0x486658,0x40525c,0x6a4834,0x665342,0x2d5454,0x618587,0x3e5158,0x8c583d,0x395854,0x48524d,0x584940];
export const floors=[0x796450,0x655f57,0x5c4832,0x77533a,0x374245,0x667574,0x424a4d,0x985e42,0x746352,0x5d645e,0x564f46];
export const grace=3;
export const pursuit=30;

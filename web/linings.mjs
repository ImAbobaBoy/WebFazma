import {zones,wall,doors,room} from './station.mjs';

// Each room has a continuous chart per elevation. The collider partitions
// and door heads below cut into those same coordinates without resetting UVs.
export const elevations=[];
for(const [i,[a,b,c,d]] of zones.entries()){
 for(const [horizontal,at,sign] of [[false,a,1],[true,b,1],[false,c,-1],[true,d,-1]]){
  elevations.push({i,horizontal,at,sign,start:horizontal?a:b,end:horizontal?c:d,spans:[]});
 }
}
function span(x,z,w,d,bottom=0){
 const horizontal=w>d,mid=horizontal?x:z,r=(horizontal?w:d)*.5;
 for(const sign of [-1,1]){
  const i=room({x:x+(horizontal?0:sign*.12),z:z+(horizontal?sign*.12:0)});
  if(i<0)continue;
  const e=elevations[4*i+(horizontal?1:0)+(sign<0?2:0)];
  if(Math.abs(e.at-(horizontal?z:x))>.001)throw Error('Wall lies off room perimeter');
  e.spans.push([mid-r,mid+r,bottom]);
 }
}
for(const v of wall)span(...v);
for(const {x,z,nx} of doors)span(x,z,nx?.16:1.5,nx?1.5:.16,2.275);
span(0,5,1.8,.16,2.29);
// River facade, the outer entrance and exposed return on the west wing.
for(const [horizontal,at,sign,start,end] of [[true,5,1,-6.055,7.06],[false,-6,-1,0,5.08],[true,0,1,-14.8,-6]]){
 const spans=at===5?[[start,-.9,0],[-.9,.9,2.29],[.9,end,0]]:[[start,end,0]];
 elevations.push({i:11,horizontal,at,sign,start,end,spans});
}
export const rails=[1.06,0,1.03,1.17,0,0,0,1.42,1.15,1.28,0];

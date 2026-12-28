import {createGame,tick,dist,spawns,room,clear} from './web/logic.mjs';
let n=0;
for(let i=0;i<spawns.length;i++)for(let j=0;j<spawns.length;j++){
 const g=createGame([{id:'a',name:'test'}],0,i,0);
 g.s.entered=true;g.s.t=1;g.linger=g.swap=g.action=g.pulse=999;
 g.target=spawns[j];
 for(let k=0;k<560&&dist(g.g,g.target)>.21;k++){
  tick(g,.1);if(!clear(g.g.x,g.g.z,true,.17))throw Error('wall collision');
 }
 if(dist(g.g,g.target)>.21)console.log('blocked',i,j,'at',g.g.x.toFixed(2),g.g.z.toFixed(2),'next',g.next.x.toFixed(2),g.next.z.toFixed(2),'zone',room(g.g));
 else n++;
}
console.log(n,'of',spawns.length**2,'paths reached');
if(n!==spawns.length**2)process.exitCode=1;

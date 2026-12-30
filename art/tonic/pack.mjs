import {pack} from '../pack.mjs';
import {generate} from './model.mjs';
import {tablets} from '../../web/tonic-pose.mjs';
await pack(import.meta.url,generate,'Tonic','tonic',['Printed paper','Screw cap',
 ...tablets.map((_,i)=>'Tablet '+(i+1)),{name:'Amber PET',alpha:.48}]);

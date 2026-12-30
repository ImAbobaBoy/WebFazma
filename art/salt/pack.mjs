import {pack} from '../pack.mjs';
import {generate} from './model.mjs';
await pack(import.meta.url,generate,'Salt','salt',['Pewter and paper','Crystals',{name:'Bottle glass',alpha:.24}]);

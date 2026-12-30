import {generate} from './model.mjs';
import {pack} from '../pack.mjs';
await pack(import.meta.url,generate,'Folio','folio',['Binding and leaves'],['closed','open']);

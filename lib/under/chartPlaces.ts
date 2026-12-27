/** The places of the sea's large map and how far you are with them: the sea's page asks, and on land the island's map with its other side up (chartOnLand.ts). */
import {BALLS_IN_ALL,SEA_FINDS,SEA_NAMES} from './seaFinds';
import {ORIGIN,REEF_FINDS} from './stretch';
import type {ChartPlace} from './seaChart';
/** What the lost football of a place teaches. */
export const lessonOf=(id:string)=>SEA_FINDS.find(f=>f.ball&&f.id.startsWith(id+':'))?.title;
/** `been` = you have been to this place, `got` = you have found this football. The first reef is always known. */
export const chartPlaces=(been:(id:string)=>boolean,got:(id:string)=>boolean):ChartPlace[]=>[{id:'ball-crate',name:'Ball Crate Reef',x:ORIGIN.x,z:ORIGIN.z,seen:true,ball:got('hidden-ball'),lesson:REEF_FINDS.find(f=>f.id==='hidden-ball')?.title},
 ...SEA_NAMES.map(p=>({id:p.id,name:p.name,x:p.x+ORIGIN.x,z:p.z+ORIGIN.z,seen:been(p.id),ball:got(p.id+':ball')||got(p.id+':hidden-ball'),lesson:lessonOf(p.id)}))];
export const chartTally=(been:(id:string)=>boolean,found:number)=>({places:[1+SEA_NAMES.filter(p=>been(p.id)).length,1+SEA_NAMES.length],balls:[found,BALLS_IN_ALL]} as const);

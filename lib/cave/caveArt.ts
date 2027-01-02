/** The cave's animals for their drawings in the sea book (bookArt.ts fetches this only for an animal of the cave, so only with the switch on): one of each, looking along +z. */
import type {Life,LifeOptions} from '../under/life/kit';
import {createCardinals,createCombJellies,createComets,createPineapples,createSoldiers,createSweeperPose,type CaveOptions} from './caveFish';
import {createBanded,createBaskets,createClams,createCleaners,createEpaulettes,createSwells} from './caveFloor';
import type {CaveId} from './caveIds';
type Make=(o:LifeOptions)=>Life;
const one=(f:(o:CaveOptions)=>Life,scale?:number):Make=>o=>{const a=o.at??[0,-3,0];return f({...o,floor:()=>a[1],n:undefined,scale:o.scale??scale,spots:[[a[0],a[1],a[2],0]]});},few=(f:(o:CaveOptions)=>Life,scale?:number):Make=>o=>{const a=o.at??[0,-3,0];return f({...o,n:1,scale:o.scale??scale,spots:[[a[0],a[1],a[2],0]]});};
const ALL:Record<CaveId,Make>={'disco-clam':one(createClams),'banded-shrimp':one(createBanded),'cleaner-shrimp':one(createCleaners),pineapplefish:few(createPineapples,2),sweeper:o=>createSweeperPose({...o,n:3}),comet:few(createComets,1.5),soldierfish:few(createSoldiers,1.6),cardinalfish:few(createCardinals,2),'swell-shark':one(createSwells),'epaulette-shark':one(createEpaulettes),'basket-star':one(createBaskets),'comb-jelly':few(createCombJellies)};
export const ART:Readonly<Record<string,Make|undefined>>=ALL;

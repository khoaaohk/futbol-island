/** The third cast's bodies and minds (who lives where: ../castThird.ts). A file of its own: it comes when the first two casts are awake. Twenty kinds, seven programs. */
import type {Built,Life,LifeOptions} from './kit';
import {createManatee,createOrca,createSeaLion,manateeModel,orcaModel,seaLionModel} from './great';
import {blueTangModel,createBlueTang,createFlyingFish,createTuna,flyingFishModel,tunaModel} from './schools';
import {createSawfish,createTigerShark,sawfishModel,tigerSharkModel} from './saws';
import {boxfishModel,createBoxfish,createGrouper,createSeaDragon,createTrumpetfish,grouperModel,seaDragonModel,trumpetfishModel} from './still';
import {createDumbo,createGiantSquid,createOarfish,dumboModel,giantSquidModel,oarfishModel} from './deep';
import {createHermitCrab,createMantisShrimp,hermitCrabModel,mantisShrimpModel} from './house';
import {createGiantClam,createSeaSlug,createSeaUrchin,giantClamModel,seaSlugModel,seaUrchinModel} from './slow';
import type {ThirdKind} from '../castThird';
export type ThirdOptions=LifeOptions&{range?:number};
/** The shapes by the names their makers ask for (`once`). */
export const MODELS:readonly (readonly [ThirdKind,()=>Built])[]=[['orca',orcaModel],['manatee',manateeModel],['sea-lion',seaLionModel],['tuna',tunaModel],['blue-tang',blueTangModel],['flying-fish',flyingFishModel],['tiger-shark',tigerSharkModel],['sawfish',sawfishModel],['grouper',grouperModel],['boxfish',boxfishModel],['trumpetfish',trumpetfishModel],['sea-dragon',seaDragonModel],['giant-squid',giantSquidModel],['dumbo',dumboModel],['oarfish',oarfishModel],['hermit-crab',hermitCrabModel],['mantis-shrimp',mantisShrimpModel],['sea-slug',seaSlugModel],['giant-clam',giantClamModel],['sea-urchin',seaUrchinModel]];
export const CREATE:Readonly<Record<ThirdKind,(o:ThirdOptions)=>Life>>={orca:createOrca,manatee:createManatee,'sea-lion':createSeaLion,tuna:createTuna,'blue-tang':createBlueTang,'flying-fish':createFlyingFish,'tiger-shark':createTigerShark,sawfish:createSawfish,grouper:createGrouper,boxfish:createBoxfish,trumpetfish:createTrumpetfish,'sea-dragon':createSeaDragon,'giant-squid':createGiantSquid,dumbo:createDumbo,oarfish:createOarfish,'hermit-crab':createHermitCrab,'mantis-shrimp':createMantisShrimp,'sea-slug':createSeaSlug,'giant-clam':createGiantClam,'sea-urchin':createSeaUrchin};

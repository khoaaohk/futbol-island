/** The second cast's bodies and minds (who lives where: ../castMore.ts). A file of its own: it comes when the first animals are awake. Twelve kinds, five programs. */
import type {Built} from './kit';
import {createSharks,hammerheadModel,reefSharkModel,type SharkOptions} from './sharks';
import {barracudaModel,createBarracuda,createSailfish,createSunfish,sailfishModel,sunfishModel} from './blue';
import {anglerModel,createAngler,createLionfish,createPuffers,lionfishModel,pufferModel} from './hover';
import {createCuttlefish,createNautilus,cuttlefishModel,nautilusModel} from './ink';
import {createLobsters,createStarfish,lobsterModel,starfishModel,type StarOptions} from './bottom';
export type MoreOptions=Omit<SharkOptions,'kind'>&StarOptions;
/** The shapes by the names their makers ask for (`once`). */
export const MODELS:readonly (readonly [string,()=>Built])[]=[['reef-shark',reefSharkModel],['hammerhead',hammerheadModel],['barracuda',barracudaModel],['sailfish',sailfishModel],['sunfish',sunfishModel],['puffer',pufferModel],['lionfish',lionfishModel],['angler',anglerModel],['cuttlefish',cuttlefishModel],['nautilus',nautilusModel],['lobster',lobsterModel],['starfish',starfishModel]];
export const CREATE={'reef-shark':(o:MoreOptions)=>createSharks({...o,kind:'reef-shark'}),hammerhead:(o:MoreOptions)=>createSharks({...o,kind:'hammerhead'}),barracuda:createBarracuda,sailfish:createSailfish,sunfish:createSunfish,puffer:createPuffers,lionfish:createLionfish,angler:createAngler,cuttlefish:createCuttlefish,nautilus:createNautilus,lobster:createLobsters,starfish:createStarfish} as const;

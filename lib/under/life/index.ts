/** Every detailed animal by name (the picture tools and the tests read this; the game should import only the ones it places). */
import {createTurtle} from './turtle';
import {createDolphins} from './dolphin';
import {createOctopus} from './octopus';
import {createJellies} from './jelly';
import {createEagleRays,createStingray} from './rays';
import {createSeahorses} from './seahorse';
import {createEels} from './eel';
import {createMoray} from './moray';
import {createSchool} from './fish';
import {createCrabs} from './crab';
import {createSharks} from './sharks';
import {createBarracuda,createSailfish,createSunfish} from './blue';
import {createAngler,createLionfish,createPuffers} from './hover';
import {createCuttlefish,createNautilus} from './ink';
import {createLobsters,createStarfish} from './bottom';
import {createManatee,createOrca,createSeaLion} from './great';
import {createBlueTang,createFlyingFish,createTuna} from './schools';
import {createSawfish,createTigerShark} from './saws';
import {createBoxfish,createGrouper,createSeaDragon,createTrumpetfish} from './still';
import {createDumbo,createGiantSquid,createOarfish} from './deep';
import {createHermitCrab,createMantisShrimp} from './house';
import {createGiantClam,createSeaSlug,createSeaUrchin} from './slow';
import type {LifeOptions} from './kit';
export const LIFE={turtle:createTurtle,dolphin:createDolphins,octopus:createOctopus,jelly:createJellies,'eagle-ray':createEagleRays,stingray:createStingray,seahorse:createSeahorses,eel:createEels,moray:createMoray,crab:createCrabs,
 angelfish:(o:LifeOptions)=>createSchool({...o,kind:'angel'}),parrotfish:(o:LifeOptions)=>createSchool({...o,kind:'parrot'}),clownfish:(o:LifeOptions)=>createSchool({...o,kind:'clown'}),lanternfish:(o:LifeOptions)=>createSchool({...o,kind:'lantern'}),
 'reef-shark':(o:LifeOptions)=>createSharks({...o,kind:'reef-shark'}),hammerhead:(o:LifeOptions)=>createSharks({...o,kind:'hammerhead'}),barracuda:createBarracuda,sailfish:createSailfish,sunfish:createSunfish,
 puffer:createPuffers,lionfish:createLionfish,angler:createAngler,cuttlefish:createCuttlefish,nautilus:createNautilus,
 lobster:createLobsters,starfish:createStarfish,
 orca:createOrca,manatee:createManatee,'sea-lion':createSeaLion,tuna:createTuna,'blue-tang':createBlueTang,'flying-fish':createFlyingFish,'tiger-shark':createTigerShark,sawfish:createSawfish,grouper:createGrouper,boxfish:createBoxfish,trumpetfish:createTrumpetfish,'sea-dragon':createSeaDragon,'giant-squid':createGiantSquid,dumbo:createDumbo,oarfish:createOarfish,'hermit-crab':createHermitCrab,'mantis-shrimp':createMantisShrimp,'sea-slug':createSeaSlug,'giant-clam':createGiantClam,'sea-urchin':createSeaUrchin};

/**
 * What waits at a place, as one tiny picture in its sign on the sea's large map (owner, Dec 29 2026: "things that can show better where to go under water. keep it simple"). The same kind of place has
 * the same picture; the places the island's side knows too have the one they have there (lib/town/mapSheet.ts BELOW). A sign shows it until its football is found. In the format of BELOW: s = a line,
 * f = a filled shape, after `~` what is cut out of it, after `~~` a part of the other kind; some 14 units wide. The two that fill the sign's lower half end on its rim (9.05 units).
 */
import {BELOW} from '../town/mapSheet';
import {BAY} from './coveBay';
const there=(id:string)=>BELOW.find(b=>b.id===id)!.glyph;
const P={
 /** A coral. */coral:'sM0 6.6V-.6C0-3-1.6-3.8-1.4-6.4M0 4.4C-3.6 3.8-4.8 2-4.8-.8M-4.8.6C-6.4-.4-6.8-1.8-6.6-3.6M0 2.4C3 1.8 4 .2 4-2.6M4-1.2C5.6-2.2 6.2-3.4 6-5.2',
 /** A crate with a football in it (a football alone means here: found). */crate:there('ball-crate'),
 ship:there('captains-cup'),
 /** The octopus of the old pitch. */octopus:'fM-4.8-2.4a4.8 4.6 0 0 1 9.6 0C4.8-.4 3.8.6 3.4 2H-3.4C-3.8.6-4.8-.4-4.8-2.4z~M-2.8-2a1.05 1.05 0 1 0 2.1 0 1.05 1.05 0 1 0-2.1 0M.7-2a1.05 1.05 0 1 0 2.1 0 1.05 1.05 0 1 0-2.1 0~~sM-2.7 2C-3 4.4-4.8 5-6.6 3.8M-.9 2.4C-1 4.8-1.6 6-3 6.6M.9 2.4C1 4.8 1.6 6 3 6.6M2.7 2C3 4.4 4.8 5 6.6 3.8',
 ray:there('ray-meadow'),
 arch:there('lantern-caves'),
 /** A turtle. */turtle:'fM0-3.8C3.4-3.8 4.9-1.2 4.9 1.4 4.9 4.2 2.8 6.4 0 6.4S-4.9 4.2-4.9 1.4C-4.9-1.2-3.4-3.8 0-3.8zM-1.7-4.6a1.7 2.4 0 1 1 3.4 0zM4.4-2.6 7.6-4.2 6.4.2 5.2.2zM-4.4-2.6-7.6-4.2-6.4.2-5.2.2zM4.6 4.2 6.6 6.8 3.2 6.2zM-4.6 4.2-6.6 6.8-3.2 6.2z',
 goal:there('old-ground'),
 /** Two walls and the way between them. */canyon:'fM-7.85-4.5H-3.9C-2.7-4.5-2.9 3.6 0 3.6S2.7-4.5 3.9-4.5H7.85A9.05 9.05 0 1 1-7.85-4.5z',
 /** Kelp. */kelp:'sM-4.6 6.6C-7 4-2.2 1.4-4.6-1.2-5.6-2.4-5.4-3.6-4.8-4.6M0 6.6C-2.4 3.8 2.4 1 0-2-1.2-3.6-1-5.2 0-6.6M4.6 6.6C2.2 4 7 1.4 4.6-1.2 3.6-2.4 3.8-3.6 4.4-4.6',
 /** Waves in the sand. */sand:'sM-6.6-3.6q3.3-3.4 6.6 0t6.6 0M-6.6 1q3.3-3.4 6.6 0t6.6 0M-6.6 5.6q3.3-3.4 6.6 0t6.6 0',
 roots:there('mangrove-roots'),
 /** The reef ends, the deep begins. */drop:'fM-8.3-3.6H-1.6C1-3.6.2 4.6 3 4.6H7.8A9.05 9.05 0 0 1-8.3-3.6z',
 /** A starfish. */star:'fM0-7.2C.9-7.2 1.3-2.8 1.9-2.5S7-2.8 7.2-1.9 3.6 1 3.4 1.7 5.2 5.9 4.5 6.4.6 4 0 4-3.8 7-4.5 6.4-3.2 2.4-3.4 1.7-7.4-1-7.2-1.9-2.5-2.2-1.9-2.5-.9-7.2 0-7.2z',
 claw:there('lobster-rocks'),
 /** A shoal of small fish. */shoal:'fM-7.6-3.4C-6-5.8-2.6-6-.8-3.9L1.8-6V-.8L-.8-2.9C-2.6-.8-6-1-7.6-3.4zM-4 3.8C-2.4 1.4 1.4 1.2 3.2 3.3L6.4.8V6.8L3.2 4.3C1.4 6.4-2.4 6.2-4 3.8z',
 /** A big fish, waiting to be cleaned. */fish:'fM-7.2 0C-4.8-4.2.4-4.8 3.4-1.2L7.2-4.2V4.2L3.4 1.2C.4 4.8-4.8 4.2-7.2 0z~M-4.8-.7a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0',
 /** A jellyfish. */jelly:'fM-6 .2a6 6.4 0 0 1 12 0C4.4 1.4 3 .2 2 1 .8 1.8-.8 1.8-2 1-3 .2-4.4 1.4-6 .2z~~sM-3.6 3.2V6.2M0 3.6V7M3.6 3.2V6.2',
 /** Hot water out of the ground. */vent:'fM-4.4 6.8C-2.6 5-2.4 3-2.2 1H2.2C2.4 3 2.6 5 4.4 6.8z~~sM-2.2-1.6C-3.8-3.2-.8-4.4-2.2-6.6M2.2-1.6C.6-3.2 3.6-4.4 2.2-6.6',
 /** Garden eels. */eel:'sM-6 6.2H6M-2.6 6V.4C-2.6-2.4-5.6-1.2-5.6-3.6M2.6 6V-2C2.6-5.2 5.6-4 5.6-6.4',
};
/** By the id of the place (chartPlaces.ts); tests/sea-shapes.cjs: every place has one. */
export const PLACE_PICTURE:Record<string,string>={'ball-crate':P.crate,'captains-cup':P.ship,'pauls-grotto':P.octopus,'kelp-trawler':P.ship,'ray-meadow':P.ray,'moon-arch':P.arch,'turtle-pool':P.turtle,'old-ground':P.goal,'lantern-caves':P.arch,'long-canyon':P.canyon,trench:P.canyon,'kelp-forest':P.kelp,dunes:P.sand,'quiet-canyon':P.canyon,'mangrove-roots':P.roots,'drop-off':P.drop,'starfish-flats':P.star,'lobster-rocks':P.claw,'open-blue':P.shoal,'night-garden':P.jelly,'deep-vents':P.vent,'cleaning-station':P.fish,'eel-garden':P.eel,nursery:P.shoal,'sand-waves':P.sand};
/* ?cove=1: the bay has a name of its own (seaFinds.ts) */if(BAY)PLACE_PICTURE['south-cove']=P.coral;

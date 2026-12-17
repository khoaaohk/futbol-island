'use client';
import Town from '@/components/Town';
import DevUnlock from '@/components/DevUnlock';
import SaveSync from '@/components/saves/LazySaveSync';

/** The game at `/` (what app/page.tsx, now app/play/page.tsx, rendered before the title screen moved there): its own chunk, loaded on demand by
 *  gameLoader.ts, so a title-screen visitor's first load carries none of it. /?from= (app/island-return) renders this chunk's Town (CAM-P0g). */
export default function Game(){return <><Town/><DevUnlock/><SaveSync/></>;}
/** The title screen's island warm-up (components/root/islandPreload.ts drives it; Town takes the result on mount). */
export {warmIslandSteps,disposeWarmIsland,warmIslandInfo} from '@/lib/town/islandWarm';
/** CAM-P0g (owner Dec 16, "the stadium is missing" after /play?from=resume): the room-trip / resume return (components/IslandReturnWarm.tsx)
 *  takes Town through this chunk too, so gameLoader's stadium entry (s2Enter) and bake Math run BEFORE the island's modules evaluate. */
export {default as Town} from '@/components/Town';

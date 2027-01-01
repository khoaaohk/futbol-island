/**
 * SEA-RETURN (Dec 24 2026, the owner on /play?from=resume: "doesn't look right"): the return page's SECOND import. The surf's sea, the surf deck and the tropical reef are handed over by
 * components/root/gameLoader.ts before the island's modules evaluate; /play?from=... (app/island-return) never runs that file, so everyone put straight back in, or back from the arcade or a shop, got the old dark
 * sea with no surf deck (the same hole as the stadium's, s2Return.ts). Here the same hand-overs with the same switches (Dec 25 2026: the walls' light too), synchronously: this page carries its game code itself. Not part of /play's first-load JS.
 * A NEW HAND-OVER IN gameLoader.ts BELONGS HERE TOO: tests/return-sea.cjs compares the two.
 */
import * as sea from '@/lib/graphics/seaSurfText';
import * as reef from '@/lib/town/water/reefTropical';
import * as surf from '@/lib/surf/islandArea';
import {SEA_SURF,seaSurfWanted} from '@/lib/graphics/seaSurf';
import {REEF_ON} from '@/lib/town/water/reefSwitch';
import {surfWanted} from '@/lib/surf/islandSwitch';
import * as walls from '@/lib/town/wallArt';
import {WALLS} from '@/lib/town/walls';
import {lagOn} from '@/lib/lagSwitches';
import * as animals from '@/lib/town/animals';
import {animalsGive,animalsWanted} from '@/lib/town/animals/gate';
if(typeof window!=='undefined'){const q=location.search;if(surfWanted(q))(globalThis as {__fiSurf?:unknown}).__fiSurf=surf;if(seaSurfWanted(q)){SEA_SURF.m=sea;REEF_ON.m=reef;}if(lagOn('walls')){walls.own.w=WALLS;WALLS.m=walls;}if(animalsWanted(q))animalsGive(animals);}

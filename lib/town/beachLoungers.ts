// Beach loungers and the islanders who sunbathe on them (Nov 13 2026, owner: "NPCs lying on bare sand look dead"). Every lying
// townsperson lies ON a lounger UNDER an umbrella, on the back, reclined against the backrest (lib/graphics/npcSeatPose.ts 'lie').
// The umbrella sets are the ones the beaches already build (world.ts North Beach and Palm Coast, coralCayWorld.ts umbrella());
// Luana moved off the cay lawn onto the south beach's ring umbrella. Pure data, no three.js: the builders, the cast and tests/beach-npcs.cjs
// read the same numbers, so a sunbather always lands on the pad, head at the backrest.
import {NORTH_BEACH_UMBRELLAS} from './shoreline';

/** A lounger: pad top height, the pad's north (head) end from the umbrella, and where the lying body goes on it. The backrest
 *  rises from the pad toward the head end (tilt rad about x, + = high end north), its centre BACK_DZ in from the head end. */
export const LOUNGER={backDz:.35,backDy:.21,backTilt:.55,backLen:.75,rootDz:.65} as const;
/** North Beach and Coral Cay sets (world.ts, coralCayWorld.ts umbrella()): two loungers at x ± 1.1, pads .8 × .18 × 2.2 at y .12
 *  centred z + 1.2 (head end z + .1). */
export const SET_LOUNGER={dx:[-1.1,1.1],padY:.12,padH:.18,padLen:2.2,padDz:1.2,top:.21} as const;
/** Palm Coast sets (world.ts): one lounger at x + 1.4, pad .85 × .22 × 2.4 at y .16 centred z + 1 (head end z - .2). */
export const PALM_LOUNGER={dx:1.4,padY:.16,padH:.22,padLen:2.4,padDz:1,top:.27} as const;
/** QA Nov 14 2026: the third set stood at (32, 116), ~7 m inland on the lawn (the sand ribbon here ends near x 21); now on the
 *  sand, down the beach from Tama's (tests/beach-npcs.cjs: every set's umbrella and lounger on dry sand). */
export const PALM_COAST_UMBRELLAS=[{x:-19.5,z:109.3},{x:2,z:119},{x:12,z:127}] as const;// Nov 23 2026: moved 5.7-7.7 m seaward of the Island Line (they stood on it: owner "this area is glitchy"); was (-18,101),(8,108),(17,122)
/** The Coral Cay beach-ring umbrella on the south sand (coralCayWorld.ts ring, every 17th shore point; tests/beach-npcs.cjs checks
 *  it is still built there): Luana's set. */
export const CAY_SUNBATHER_UMBRELLA={x:599.4993,z:-247.887} as const;
/** Dec 6 2026 (benches2, owner: seats face the view): the North Beach sets are mirrored about the umbrella (sign -1): pads north of
 *  it, the backrest at the south (head) end, so a sunbather lies looking north out to sea. The Coral Cay sets keep sign +1. */
export const NORTH_SET_SIGN=-1 as const;
/** benches3 (Dec 6 2026, independent bench audit S121-S124): four Coral Cay beach-ring sets on the south sand looked inland at the grass
 *  and huts with the sea behind them; mirrored like North Beach (sign -1: pads north of the umbrella, sunbathers look north to sea).
 *  Umbrella positions as the ring builds them (coralCayWorld.ts, every 17th shore point), matched within 0.5 m. Luana's set is one. */
export const CAY_MIRRORED_SETS:readonly {x:number;z:number}[]=[{x:543.7193,z:-244.2929},{x:599.4993,z:-247.887},{x:651.6145,z:-253.2785},{x:662.1979,z:-219.8287}];
/** The lounger-set sign for a Coral Cay umbrella at (x, z): -1 = mirrored (looks north), 1 = as built. */
export const caySetSign=(x:number,z:number):1|-1=>CAY_MIRRORED_SETS.some(u=>Math.hypot(u.x-x,u.z-z)<.5)?-1:1;
/** benches3: Coral Cay sets moved a little (umbrella as built -> + dx, dz; the scatter passes keep the old footprint):
 *  S117 out from under the Island Line viaduct (a trestle post stood 1.5 m in front), S119 off the court scoreboard's back wall,
 *  S124 clear of the palm its mirrored pads would have stood on. */
export const CAY_SET_NUDGE:readonly {x:number;z:number;dx:number;dz:number}[]=[{x:344,z:-218.5,dx:-1.5,dz:-2},{x:687,z:-198,dx:1.5,dz:0},{x:662.1979,z:-219.8287,dx:2.5,dz:0},/* Jan 1 2027: its left bed looked at a palm trunk three metres off */{x:709.2846,z:-196.7112,dx:1.5,dz:0}];
export const caySetNudge=(x:number,z:number)=>CAY_SET_NUDGE.find(u=>Math.hypot(u.x-x,u.z-z)<.5)??{dx:0,dz:0};
/** Every Coral Cay lounger set as built (umbrella x, z after any nudge; s = its sign): tests/seat-view.cjs. */
export const CAY_SET_SEATS:{x:number;z:number;s:1|-1}[]=[];
/** The backrest centre (y, z) for a pad whose head end is at `headZ` with its top at `top`; `s` -1 = a mirrored set (foot to the north). */
export const loungerBack=(headZ:number,top:number,s:1|-1=1)=>({y:top+LOUNGER.backDy,z:headZ+s*LOUNGER.backDz});
type Spot={x:number;z:number;yaw:number;top:number};
const onSet=(u:{x:number;z:number},side:0|1,s:1|-1=1):Spot=>({x:u.x+SET_LOUNGER.dx[side],z:u.z+s*(SET_LOUNGER.padDz-SET_LOUNGER.padLen/2+LOUNGER.rootDz),yaw:s<0?Math.PI:0,top:SET_LOUNGER.top});
const onPalm=(u:{x:number;z:number}):Spot=>({x:u.x+PALM_LOUNGER.dx,z:u.z+PALM_LOUNGER.padDz-PALM_LOUNGER.padLen/2+LOUNGER.rootDz,yaw:0,top:PALM_LOUNGER.top});
/** Where each sunbather lies: root on the pad's centre line, facing +z (feet toward the pad's foot), `top` the pad's height. */
export const SUNBATHERS={
 aroha:onSet(NORTH_BEACH_UMBRELLAS[1],0,NORTH_SET_SIGN),
 fatou:onSet(NORTH_BEACH_UMBRELLAS[3],0,NORTH_SET_SIGN),
 tama:onPalm(PALM_COAST_UMBRELLAS[1]),
 luana:onSet(CAY_SUNBATHER_UMBRELLA,0,caySetSign(CAY_SUNBATHER_UMBRELLA.x,CAY_SUNBATHER_UMBRELLA.z)),
} as const satisfies Record<string,Spot>;
/** Every bed's foot on the sand (centre, half sizes of its frame: loungerGeo.ts makes it 4 cm wider than the pad), from the umbrellas the sets were built with. */
export const bedFeet=(sets:readonly {x:number;z:number}[])=>[...PALM_COAST_UMBRELLAS.map(u=>({x:u.x+PALM_LOUNGER.dx,z:u.z+PALM_LOUNGER.padDz,hw:.445,hd:PALM_LOUNGER.padLen/2+.02})),
 ...sets.flatMap(u=>{const cay=CAY_SET_SEATS.find(c=>c.x===u.x&&c.z===u.z);return SET_LOUNGER.dx.map(dx=>({x:u.x+dx,z:u.z+(cay?cay.s:NORTH_SET_SIGN)*SET_LOUNGER.padDz,hw:.42,hd:SET_LOUNGER.padLen/2+.02}));})];

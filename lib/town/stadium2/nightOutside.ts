// night-n3 (Dec 12 2026, NIGHT-SPEC N3; owner's picture N6: "the shop fronts are dark as well and not lit up"). PURE (no three, no DOM):
// the shop fronts' (and the globe kiosks' screens') night colour. At night their ONE cloned island material's colour rises from white to
// `S2N.shop` x `k` by the island's night factor (0 by Day AND at Sunset: no change there). `k` is spec R6's cap: the share of the spec's
// lift at which the awning's cream stripe stays under 245 on the night frame (measured on :10073, NIGHT-N3.md). One uniform, set only
// when the night factor changes: +0 programs / materials / draws. storeFronts.ts / globe/globe.ts apply it; tests read it here.
import {S2N} from './night';
import {s2LawBoards,LAW_BOARD} from './dress';

/** k (build 1 on :10073, Club Shop front at night, desktop): k 1 = the spec's lift: the window cards read 86 vs the facade wall's 66 (luma),
 *  barely lit (the comic grade compresses it); k 2.5: cards 125, name board 116, the awning's cream stripe peaks at 223 (< 245: R6 holds; k 4 = 234). */
export const SHOP_NIGHT={k:2.5} as const;
/** The lamp pools (NIGHT-SPEC S2N.lampPool start value r 5.2 read as a small dot at the post's foot on the open plaza, build 1): r 7.6 (the
 *  park's classic pools' reach), the head halo as specified. */
export const LAMP_POOL={r:12,halo:.85,core:6} as const;/* night-merge: x1.4 (r 7.6 still read as a modest disc at the post's foot: the comic
 *  pool's soft profile shows ~.3 r) -> r 12 + a second, stacked pool r 6 (`core`) on the same spot (build 1: r 10.6 alone still read small):
 *  a lit circle round each post with dark between; +1 instance a lamp in the island's ONE glow draw (+0 draws), baked with the region */
/** The shops' spill (spec: 3 spots r 3.2 read as three separate dots, build 1): 5 overlapping spots along the window (fractions of its
 *  width), r 4.2, 1.6 m out from the glazing. */
export const SHOP_SPILL_SPOTS={along:[-.36,-.18,0,.18,.36],r:8.4,out:1} as const;/* night-merge: the 5 r 4.2 spots read as a row of dots
 *  (each shows ~1 m): r 8.4 at .18 w spacing overlap into ONE even wash along the front (~1.4 x one pool's peak, flat to +-5 %), centred
 *  1 m out so the half behind the glazing is hidden by the wall and the wash reaches ~3 m onto the paving; same 5 instances a shop */
/** The fronts' colour multiplier at night factor n (0..1), per channel (linear). */
export function shopNightColor(n:number):[number,number,number]{const v=Math.max(0,Math.min(1,n));return S2N.shop.map(c=>+(1+(c*SHOP_NIGHT.k-1)*v).toFixed(4)) as [number,number,number];}

/** week-W3 (WEEK-AUDIT-DEC14 fix 7, A-04: "no lamp or light pool on three sides: a long dim strip"): THE PERIMETER WALK'S POOLS on the
 *  north, west and south sides, one under each Laws of the Game board's WASHER (dress.ts LAW_BOARD.light: the fitting under the ground
 *  glazing's sill whose underside glows warm at night = the pool's believable source), so the walk reads as a lit route and every board is
 *  readable. The pools are the land's own glow spots (comicProps glowSpot: the island's ONE instanced pool draw, Night only, baked with the
 *  region: +0 draws / programs; Sunset = paint only, as every glow spot) at the east lamps' size + strength (LAMP_POOL r / core: matched
 *  brightness), centred `out` m from the wall on the walk (5.6 m wide). Rhythm = the boards' (the band-mark bays: north / south +-4, +-20,
 *  +-35; west +-12, +-28, +-44): mirrored about each side's centre line, 16 m apart (15 m at the north / south end bays, 8 m across the
 *  north / south centre pier under the name board). Placed by landscapeBuild.ts (W4's file: the 2-line loop in WEEK-W3.md). */
export const PERIM_POOL={out:2.2,r:LAMP_POOL.r,core:LAMP_POOL.core,halo:0} as const;
export type PerimPool={side:'north'|'west'|'south';a:number;law:number;x:number;z:number;/** the source fitting's world height (the washer's underside) */head:number;r:number;core:number;halo:number};
export function s2PerimPools():PerimPool[]{const L=LAW_BOARD.light;return s2LawBoards().map(b=>{const k=PERIM_POOL.out-LAW_BOARD.face;
 return {side:b.side,a:b.a,law:b.n,x:b.x+b.nx*k,z:b.z+b.nz*k,head:b.y-(LAW_BOARD.h0+LAW_BOARD.h1)/2+L.h0,r:PERIM_POOL.r,core:PERIM_POOL.core,halo:PERIM_POOL.halo};});}

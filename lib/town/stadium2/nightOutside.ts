// night-n3 (Dec 12 2026, NIGHT-SPEC N3; owner's picture N6: "the shop fronts are dark as well and not lit up"). PURE (no three, no DOM):
// the shop fronts' (and the globe kiosks' screens') night colour. At night their ONE cloned island material's colour rises from white to
// `S2N.shop` x `k` by the island's night factor (0 by Day AND at Sunset: no change there). `k` is spec R6's cap: the share of the spec's
// lift at which the awning's cream stripe stays under 245 on the night frame (measured on :10073, NIGHT-N3.md). One uniform, set only
// when the night factor changes: +0 programs / materials / draws. storeFronts.ts / globe/globe.ts apply it; tests read it here.
import {S2N} from './night';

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

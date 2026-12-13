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
export const LAMP_POOL={r:7.6,halo:.85} as const;
/** The shops' spill (spec: 3 spots r 3.2 read as three separate dots, build 1): 5 overlapping spots along the window (fractions of its
 *  width), r 4.2, 1.6 m out from the glazing. */
export const SHOP_SPILL_SPOTS={along:[-.4,-.2,0,.2,.4],r:4.2} as const;
/** The fronts' colour multiplier at night factor n (0..1), per channel (linear). */
export function shopNightColor(n:number):[number,number,number]{const v=Math.max(0,Math.min(1,n));return S2N.shop.map(c=>+(1+(c*SHOP_NIGHT.k-1)*v).toFixed(4)) as [number,number,number];}

// night-n3 (Dec 12 2026, NIGHT-SPEC N3; owner's picture N6: "the shop fronts are dark as well and not lit up"). PURE (no three, no DOM):
// the shop fronts' (and the globe kiosks' screens') night colour. At night their ONE cloned island material's colour rises from white to
// `S2N.shop` x `k` by the island's night factor (0 by Day AND at Sunset: no change there). `k` is spec R6's cap: the share of the spec's
// lift at which the awning's cream stripe stays under 245 on the night frame (measured on :10073, NIGHT-N3.md). One uniform, set only
// when the night factor changes: +0 programs / materials / draws. storeFronts.ts / globe/globe.ts apply it; tests read it here.
import {S2N} from './night';

export const SHOP_NIGHT={k:1} as const;
/** The fronts' colour multiplier at night factor n (0..1), per channel (linear). */
export function shopNightColor(n:number):[number,number,number]{const v=Math.max(0,Math.min(1,n));return S2N.shop.map(c=>+(1+(c*SHOP_NIGHT.k-1)*v).toFixed(4)) as [number,number,number];}

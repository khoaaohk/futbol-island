/**
 * DRIP FC Stadium (Nov 13 2026, owner): the west stadium is named after Drip FC (a real club), its built-in naming sponsor.
 * Their wordmark and crest live in public/stadium/dripfc (small WebP copies, never hotlinked). Like every stadium sponsor they are
 * pictures only (lib/site/safety.ts SPONSOR_BOARDS_LINE): no links, no tracking, no call to action, and they carry the small
 * "Sponsor" tag. An admin-uploaded sponsor still replaces any slot (lib/stadium/sponsors/slots.ts pickSlots).
 *
 * Pure: no three.js, no DOM at import time (the sign helper takes a context and an already decoded picture).
 */
// Dec 11 2026 (owner): the west stadium is now "MLS GO Stadium" (the team Drip FC still plays there: kits, wraps, crest unchanged).
export const STADIUM_NAME='MLS GO Stadium';
/** Upper-case form for screen headers and bars. */
export const STADIUM_NAME_CAPS='MLS GO STADIUM';
/** The stadium's mark (Dec 11 2026, owner-supplied art, used as is: never recoloured or redrawn): the MLS shield + "GO", 902 x 476,
 *  transparent ground, black outline. Shown on a white plate on dark boards so the outline keeps its contrast. */
export const MLS_GO_ART='/stadium/mlsgo/logo.webp';
export const MLS_GO_ASPECT=902/476;
/** The roof band's four colour variants (Dec 11 2026, owner: "place the different variations where the footy access is", green the
 *  primary): one strip, 4 cells of 321 x 176 in the order green, blue, yellow, purple, each the mark with a white keyline for the black
 *  band. Derived from the green file by swapping only the green fill (blue #7eddfb, yellow #f0fe88, purple #b390f8, sampled from the
 *  owner's pictures); black lines, the white half shield and the proportions unchanged. */
export const MLS_GO_BAND={url:'/stadium/mlsgo/band.webp',cellW:321,cellH:176,order:['green','blue','yellow','purple']} as const;

/** The club's art, same origin. Wordmark: 800 × 197, with the water drop under the i; crest: the white "DFC" drop, 179 × 226. */
export const DRIP_FC_ART={
 wordmarkLight:'/stadium/dripfc/wordmark-light.webp',
 wordmarkDark:'/stadium/dripfc/wordmark-dark.webp',
 crest:'/stadium/dripfc/crest-light.webp',
} as const;
/** The white drop + DFC monogram keyed out of the club's blue icon (217 × 273, alpha mask): painted on the pitch centre. */
export const PITCH_DROP='/stadium/dripfc/pitch-drop.webp';
export const WORDMARK_ASPECT=800/197,CREST_ASPECT=179/226;
export type DripArtKey=keyof typeof DRIP_FC_ART;

type SignCtx=Pick<CanvasRenderingContext2D,'fillStyle'|'fillRect'|'drawImage'|'font'|'textAlign'|'textBaseline'|'fillText'|'measureText'>;
const SIGN_FONT='italic 900 {}px system-ui,-apple-system,"Segoe UI",sans-serif';
/** The logo's height as a multiple of the "Stadium" cap height (the mark stands taller than the letters, like a club badge). */
export const SIGN_LOGO_K=1.7;
/**
 * The gate's facade sign (stadiumWorld.ts) and the big screen's idle card (stadiumFeed.ts), one line that reads as one name: the
 * MLS GO mark on a white plate (its own colours, its own proportions), then "Stadium" in heavy italic letters, centred on the dark
 * board. Without the picture (still loading, or it failed) "MLS GO" is lettered in its place, so the sign always reads
 * "MLS GO Stadium".
 */
export function drawGateSign(c:SignCtx,w:number,h:number,logo:(CanvasImageSource&{width:number;height:number})|null,bg='#244d49',ink='#ffffff'){
 c.fillStyle=bg;c.fillRect(0,0,w,h);
 c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=ink;
 // Sizes for a cap height `cap`; then shrink everything to fit 90% of the width.
 const lay=(cap:number)=>{const fs=cap/.72;c.font=SIGN_FONT.replace('{}',String(fs));const tw=c.measureText('Stadium').width;
  const lh=cap*SIGN_LOGO_K,pad=lh*.08;let lead:number;if(logo)lead=lh*MLS_GO_ASPECT+pad*2;else{lead=c.measureText('MLS GO').width;}
  return {fs,tw,lead,lh,pad,gap:cap*.45,total:lead+cap*.45+tw};};
 let cap=h*.44,L=lay(cap);if(L.total>w*.9){cap*=w*.9/L.total;L=lay(cap);}
 const x0=(w-L.total)/2,base=h*.5+cap/2;
 if(logo){const top=h*.5-L.lh/2;c.fillStyle='#ffffff';c.fillRect(x0,top-L.pad,L.lead,L.lh+L.pad*2);
  c.drawImage(logo,x0+L.pad,top,L.lh*MLS_GO_ASPECT,L.lh);c.fillStyle=ink;}
 else c.fillText('MLS GO',x0,base);
 c.fillText('Stadium',x0+L.lead+L.gap,base);
}

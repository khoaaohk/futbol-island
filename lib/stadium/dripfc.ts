/**
 * DRIP FC Stadium (Nov 13 2026, owner): the west stadium is named after Drip FC (a real club), its built-in naming sponsor.
 * Their wordmark and crest live in public/stadium/dripfc (small WebP copies, never hotlinked). Like every stadium sponsor they are
 * pictures only (lib/site/safety.ts SPONSOR_BOARDS_LINE): no links, no tracking, no call to action, and they carry the small
 * "Sponsor" tag. An admin-uploaded sponsor still replaces any slot (lib/stadium/sponsors/slots.ts pickSlots).
 *
 * Pure: no three.js, no DOM at import time (the sign helper takes a context and an already decoded picture).
 */
// Dec 11 2026 (owner): the west stadium was "MLS GO Stadium"; Dec 14 2026: "Futbol Island Stadium" until clearance (the switch: brand.ts).
// The team Drip FC still plays there: kits, wraps, crest unchanged.
import {MLSGO} from './brand';
export {STADIUM_NAME,STADIUM_NAME_CAPS} from './brand';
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
/** The mark's height as a share of the board's height (Dec 11 2026 review: "MLS GO" reads first, ~1.6x the first try). */
export const SIGN_MARK_H=.9;
/** "Stadium"'s cap height as a share of the board's height. */
export const SIGN_CAP_H=.3;
/**
 * The gate's facade sign (stadiumWorld.ts) and the big screen's idle card (stadiumFeed.ts), one line that reads as one name: the
 * green MLS GO mark with its white keyline (MLS_GO_BAND cell 0: the owner's file, untouched, outlined), straight on the dark board,
 * then "Stadium" in heavy italic letters, the lock-up centred with even margins. `band` = the decoded band strip; without it (still
 * loading, or it failed) "MLS GO" is lettered in its place, so the sign always reads "MLS GO Stadium".
 */
export function drawGateSign(c:SignCtx,w:number,h:number,band:BrandArt|null,bg='#244d49',ink='#ffffff'){
 c.fillStyle=bg;c.fillRect(0,0,w,h);
 c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=ink;
 if(!MLSGO){if(band?.fi)band.fi(c as CanvasRenderingContext2D,w,h,ink);else{const t='Futbol Island Stadium';let px=h*.5;c.font=SIGN_FONT.replace('{}',String(px));const tw=c.measureText(t).width;if(tw>w*.92){px*=w*.92/tw;c.font=SIGN_FONT.replace('{}',String(px));}c.textAlign='center';c.fillText(t,w/2,h*.5+px*.36);}return;}/* fi: the wordmark lock-up once fiMark.ts is in (brandArt), plain lettering until then */
 const B=MLS_GO_BAND,aspect=B.cellW/B.cellH;
 // Sizes for a mark height `mh`; then shrink everything to fit 92% of the width.
 const lay=(mh:number)=>{const cap=mh*SIGN_CAP_H/SIGN_MARK_H,fs=cap/.72;c.font=SIGN_FONT.replace('{}',String(fs));const tw=c.measureText('Stadium').width;
  const lead=band?mh*aspect:c.measureText('MLS GO').width;return {cap,mh,lead,gap:cap*.5,total:lead+cap*.5+tw};};
 let L=lay(h*SIGN_MARK_H);if(L.total>w*.92)L=lay(L.mh*w*.92/L.total);
 const x0=(w-L.total)/2,base=h*.5+L.cap/2;
 if(band)c.drawImage(band,0,0,B.cellW,B.cellH,x0,(h-L.mh)/2,L.lead,L.mh);
 else c.fillText('MLS GO',x0,base);
 c.fillText('Stadium',x0+L.lead+L.gap,base);
}

/** The stadium's mark as a picture, for every consumer of the MLS GO files: 'band' = the 4-cell strip (MLS_GO_BAND's layout and cell
 *  size), 'logo' = the single mark (MLS_GO_ART's 902 x 476). 'mlsgo': the file itself (an Image, as before; null if it fails). 'fi': a
 *  canvas of the same layout with the game's wordmark lettered in it (fiMark.ts, a small lazy module: first-load bytes), so no picture
 *  is downloaded. A 'fi' band canvas carries its sign painter (`fi`): drawGateSign letters the wordmark lock-up with it. */
export type BrandArt=CanvasImageSource&{width:number;height:number;fi?:(c:CanvasRenderingContext2D,w:number,h:number,ink:string)=>void};
export function brandArt(kind:'band'|'logo',cb:(a:BrandArt|null)=>void){
 if(MLSGO){const im=new Image();im.decoding='async';im.onload=()=>cb(im);im.onerror=()=>cb(null);im.src=kind==='band'?MLS_GO_BAND.url:MLS_GO_ART;return;}
 if(typeof document==='undefined'){cb(null);return;}import('./fiMark').then(m=>m.fiArt(kind,cb),()=>cb(null));}

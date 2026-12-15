/**
 * DRIP FC Stadium (Nov 13 2026, owner): the west stadium is named after Drip FC (a real club), its built-in naming sponsor.
 * Their wordmark and crest live in public/stadium/dripfc (small WebP copies, never hotlinked). Like every stadium sponsor they are
 * pictures only (lib/site/safety.ts SPONSOR_BOARDS_LINE): no links, no tracking, no call to action, and they carry the small
 * "Sponsor" tag. An admin-uploaded sponsor still replaces any slot (lib/stadium/sponsors/slots.ts pickSlots).
 *
 * Pure: no three.js, no DOM at import time (the sign helper takes a context and an already decoded picture).
 */
// ---- THE STADIUM BRAND SWITCH (owner Dec 14 2026: "swap out all the MLS GO Stadium Branding to be called 'Futbol Island Stadium'. Save
// the MLS GO Stadium changes until we get final clearance"). Every player-visible stadium name, line and mark in BOTH worlds (the new
// stadium and the old one) reads from here. 'fi' = "Futbol Island Stadium" with the game's own wordmark lettered where the MLS GO mark sat
// (fiMark.ts; no MLS GO file is downloaded); 'mlsgo' = the Dec 11-14 MLS GO Stadium name + marks exactly as they were.
// TO BRING MLS GO BACK: change 'fi' to 'mlsgo' on the next line (tests/brand-fi.cjs pins both). (The team Drip FC still plays there.)
export const STADIUM_BRAND=('fi') as 'fi'|'mlsgo';
export const MLSGO=STADIUM_BRAND==='mlsgo';
export const STADIUM_NAME=MLSGO?'MLS GO Stadium':'Futbol Island Stadium';
/** Upper-case form for screen headers, bars, murals and the map label. */
export const STADIUM_NAME_CAPS=STADIUM_NAME.toUpperCase();
/** The mark's words, lettered where a mark is drawn as text (fallbacks, murals): "MLS GO" | "FUTBOL ISLAND". */
export const BRAND_WORD=STADIUM_NAME.slice(0,-8).toUpperCase();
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
export const SIGN_FONT='italic 900 {}px system-ui,-apple-system,"Segoe UI",sans-serif';
/** The stadium's mark as a picture (brandArt), with its name-sign painter `fi` when it is the band strip. */
export type BrandArt=CanvasImageSource&{width:number;height:number;fi?:(c:CanvasRenderingContext2D,w:number,h:number,ink:string)=>void};
/**
 * The name signs (the new east fascia + W / N / S boards, the old gate sign) and the big screen's idle card: the board in `bg`; once
 * brandArt's band strip is in, its painter letters the lock-up (fiMark.ts: 'mlsgo' = the green MLS GO mark + "Stadium" exactly as on
 * Dec 11; 'fi' = the Futbol Island wordmark + "Stadium"), centred with even margins; until then (or if it failed) the name lettered plain,
 * centred. Dec 14 2026 (brand-fi): the lock-ups live in the lazy fiMark.ts (first-load bytes).
 */
export function drawGateSign(c:SignCtx,w:number,h:number,band:BrandArt|null,bg='#244d49',ink='#ffffff'){
 c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=ink;
 if(band?.fi){band.fi(c as CanvasRenderingContext2D,w,h,ink);return;}
 let px=h*.5;c.font=SIGN_FONT.replace('{}',String(px));const tw=c.measureText(STADIUM_NAME).width;if(tw>w*.92){px*=w*.92/tw;c.font=SIGN_FONT.replace('{}',String(px));}
 c.textAlign='center';c.textBaseline='alphabetic';c.fillText(STADIUM_NAME,w/2,h*.5+px*.36);}
/** The stadium's mark as a picture, for every consumer of the MLS GO files: 'band' = the 4-cell strip (MLS_GO_BAND's layout and cell
 *  size), 'logo' = the single mark (MLS_GO_ART's 902 x 476). 'mlsgo': the file itself (an Image, as before; null if it fails); 'fi': a
 *  canvas of the same layout with the game's wordmark lettered in it (nothing downloaded). Made by the small lazy fiMark.ts. */
export function brandArt(kind:'band'|'logo',cb:(a:BrandArt|null)=>void){
 if(typeof document==='undefined'){cb(null);return;}import('./fiMark').then(m=>m.brandArtNow(kind,cb),()=>cb(null));}

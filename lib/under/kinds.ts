import {ISLE_HUES} from './isleHues';
/** The things that grow and lie on the sea floor, by number (the pieces store the number). `see` = how far they are drawn (m),
 *  `near` = under this distance the full model is used, `r` = how wide one is at scale 1. No three.js: the bake reads this too. */
export const KINDS=[
 {id:'rock',see:66,near:11,r:1.05},{id:'heap',see:62,near:12,r:1.35},{id:'bouquet',see:62,near:12,r:1.35},{id:'stag',see:42,near:8,r:.8},
 {id:'table',see:50,near:9,r:1},{id:'tubes',see:42,near:9,r:.55},{id:'fan',see:50,near:12,r:.7},{id:'brain',see:42,near:9,r:.75},
 {id:'lettuce',see:44,near:12,r:.75},{id:'anemone',see:32,near:9,r:.45},{id:'grass',see:24,near:0,r:.4},{id:'kelp',see:62,near:8.5,r:.6},
 {id:'star',see:15,near:0,r:.2},{id:'glow',see:58,near:12,r:.5},{id:'buds',see:22,near:0,r:.4},{id:'crate',see:46,near:19,r:.6},
 {id:'shell',see:13,near:0,r:.3},{id:'spar',see:44,near:13,r:1.1},{id:'turf',see:32,near:7,r:.85},
] as const;
export type KindId=(typeof KINDS)[number]['id'];
export const kindOf=(id:KindId)=>KINDS.findIndex(k=>k.id===id);
/** A piece stores two of these numbers per plant. The corals wear the island's own paints (reefTropical.ts, through isleHues.ts), so the reef you see from the beach and the one you swim through are one family; plants, living lamps, shells and bone have their own. */
const OWN=['#f04068','#ff7a30','#ffa43c','#ff74b8','#b48cf0','#8068ee','#2fbfae','#9060ee','#ee4a80','#ffb890','#8ccf62','#ffa876','#f6ead6','#4f9a48','#3f9f78','#5fffe0','#a97bff','#8f7fd0','#f0906c','#e6d3b0'] as const;
export const HUES:readonly string[]=[...OWN,...ISLE_HUES],OWN_HUES=OWN.length;
export const H={red:0,orange:1,gold:2,pink:3,lilac:4,violet:5,teal:6,sky:7,rose:8,lemon:9,lime:10,peach:11,cream:12,kelp:13,olive:14,glow:15,glowViolet:16,moss:17,clay:18,bone:19} as const;
/** The island's own greens are its sea grass: never a coral. */
const PLANT=HUES.map((h,i)=>{const [r,g,b]=[1,3,5].map(k=>parseInt(h.slice(k,k+2),16));return i>=OWN_HUES&&g>r&&g>b;});
/** Corals are never the green of plants or the teal of the water (the places are kept in files with some of both): violet, peach, rose and lilac instead. Grass, kelp and the living lamps keep theirs. */
export const coralHue=(kind:string,h:number,/** Metres down: from 7 on yellow turns lime in the green light, so it is peach there. */deep=0)=>kind==='grass'||kind==='turf'||kind==='kelp'||kind==='glow'?h:PLANT[h]?H.peach:h===H.teal?H.violet:h===H.lime||h===H.lemon&&deep>7?H.peach:h===H.gold&&deep>7?H.orange:h===H.kelp?H.rose:h===H.olive?H.lilac:h;

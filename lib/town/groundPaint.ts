import {comicOn} from '../graphics/lookFlag';import {PITCH_GREEN} from './pitchPaint';
/** The island's ground paints (Dec 28 2026; owner: separate colours for walls, roofs, stone and sand, pitches that stand out from the lawns).
 *  The builders name a ground by the hex it has had since October; this is what it is painted with now, in ONE place for every builder, the
 *  ready-made island and its far stand-ins (world.ts mat()); the stadium's walks and the square's slab tiles hold theirs themselves (stadium2/landscape.ts LAND_C, comicPlaza.ts PLAZA_PAINT). Stone and roads went cool: under the golden sun they were the walls' and the sand's peach. */
export const STONE='#cfd6e4',ROAD='#667594',COURT='#5f7fa6';
const PAINT:Record<string,string>={
 /* paving, kerbs and ramps, trail rims, the ring round the stadium's pitch */'#eddfbb':STONE,'#eddfbc':'#cfd6e5'/* the shuttle road's own pavement (shuttleBuild.ts RL_PAVE) */,'#d2bc94':'#c3cad8','#cdbb93':'#b7bfcd','#c9b892':'#bcc4d2','#c1b699':'#b0b8c7','#bfae87':'#b3bac7',
 /* the sea walls, the causeway's banks and the lighthouse jetty (with the caps' own tint the wall's top comes out as the paving's stone) */'#bca987':'#a4a2a6','#e2d5b5':'#c9d0dd',
 /* painted iron: lamp posts, signal poles, arms, brackets. Mid tones (Dec 28 2026, owner: fences, wires and lamp posts not black against the pale town): a thin dark stick is what looks jagged from far */'#384443':'#6b7982','#2f4a3c':'#5b7c6f','#22302a':'#46635a','#202c2b':'#3a474e','#526b5e':'#8a9c92','#315b50':'#5c8579',
 /* roads; the konbini's car park (it came out olive brown under the golden sun); grass pitches (the coaches' practice ground) */'#737c75':ROAD,'#65716e':'#5b6a8a','#7ba476':PITCH_GREEN};
export const groundPaint=(hex:string)=>comicOn()&&PAINT[hex]||hex;
/** The builders' name of a paint (no #): what reads a piece by its colour (wallArt.ts RETONE) knows the names. */
export const paintName=(hex:string)=>{for(const k in PAINT)if(PAINT[k].slice(1)===hex)return k.slice(1);return hex;};

/**
 * The south cove under water (?cove=1, Dec 30 2026; owner: "The coves under water scene doesn't match with the surface"). One place for everything that differs from the sea without the switch:
 *   the bay      a coral bay instead of the mangrove wood: the corals one sees from above (coveReef.ts, written from the surface's own rule), its pale sand and depth, the headland's rock (coveMarks.ts)
 *   the wood     the Mangrove Roots stand whole in the strait between Coral Cay and Summit Isle, MOVE metres from here: sheltered water with a beach on both sides. Id, ball, words and page stay the same
 *   the files    the pieces of the sea that differ lie in public/under/cove; inside `changed` they are baked anew, outside they are the shipped piece's own bytes
 * Without the switch nothing here has an effect. Island metres. No three.js.
 */
import {cove} from '../town/shoreHills/gate';
const C=cove();
export const BAY=!!C;
/** From the cove to the strait (m); tests/cove-under.cjs holds the island's map (mapSheet.ts) to it. */
export const WOOD={x:556,z:-193} as const;
const MX=BAY?WOOD.x:0,MZ=BAY?WOOD.z:0;
/** Whatever belongs to the wood, where it stands now. */
export const inWood=<T extends {x:number;z:number}>(l:readonly T[]):T[]=>l.map(e=>({...e,x:e.x+MX,z:e.z+MZ}));
export const woodX=(x:number)=>x+MX,woodZ=(z:number)=>z+MZ;
const sm=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** 1 = the bay, 0 = the sea as it was: softly over the last metres before the cove's limit (shoreHills/bay.ts COVE_LIMIT). */
export const bayAt=(x:number,z:number)=>BAY?sm(-130,-104,x)*sm(60,46,x)*sm(85,97,z)*sm(245,235,z):0;
/** Metres of water in the bay, `d` metres off the sand: as deep as the floor one sees from above (4.2 m: coveWords.ts coveBed, reefTropical.ts REEF.floor), then the blue pool in the middle. */
export const bayDepth=(d:number,/** soft hills, -1..1 */h:number)=>4.2+3.1*sm(25,45,d)+(.14+.30*sm(24,40,d))*h;
/** Off the headland's rock the floor falls as quickly as it is seen to from above (fishing/underwater.ts uwDepthAt); off sand it is the beach's own. 0..1. */
export const rockBy=(x:number,z:number)=>{if(!C||x<-46||x>34||z<194||z>242)return 0;let n=0;for(let k=0;k<8;k++)if(C.atRock(x+2.5*Math.sin(k*.785),z+2.5*Math.cos(k*.785)))n++;return n/8;};
/** Gardens in the blue of the bay (place.ts), where nobody sees the floor from above: x, z, seed, look. Nearer to the shore stand only the corals the surface shows. */
export const BAY_GARDENS:readonly (readonly [number,number,number,number])[]=BAY?[[-45,154,11,0],[-24,162,37,3],[-63,168,52,2],[-41,176,5,5],[-72,193,44,4],[-50,199,18,0]]:[];
/** Small things by hand on the sand one swims out over from the three beaches (place.ts): x, z, 0 a shell and stars, 1 a tuft of short sea grass, 2 a small stone with a star. */
export const BAY_SAND:readonly (readonly [number,number,0|1|2])[]=[/* west */[-58.6,128.2,0],[-55.4,126.6,2],[-60.2,125.4,0],[-53.2,122.6,0],[-57,131,1],/* headland */[-9.6,190.2,0],[-7.4,189.3,1],[-5.4,193.4,2],[-10.6,192.6,1],/* town */[-11.2,156.4,0],[-6.6,154.8,0]];
/** Where the sea with the switch differs from the shipped one: the cove, and the ground of the wood. */
export const changed=(x:number,z:number)=>!!C&&(C.inLimit(x,z)||x>478&&x<612&&z>-93&&z<40);
/** The strait's pieces and the steps of the shipped ones: their neighbours are stitched to these. */
const STRAIT:Readonly<Record<string,number>>={'5_-2':34,'6_-2':40,'5_-1':40,'6_-1':44,'5_0':34,'6_0':40};
export const ownSteps=(i:number,j:number):number|undefined=>C?C.floorSteps(i,j)??STRAIT[i+'_'+j]:undefined;
export const pieceDir=(i:number,j:number)=>C&&ownSteps(i,j)?C.floorDir(i,j)||'cove/'/* the strait */:'';/* C.floorDir says 'west/' under the west cliffs (?shore=1: shoreWest/join.ts) */
/** The whole sea in 8 m steps, for the round map and the far shore (?cove=1: with the cove's new shore and floor and the wood's strait; FI_COVE=1 node scripts/bake-under.cjs list). */
export const SEA_FILE=BAY?'cove/sea.bin':'sea.bin';

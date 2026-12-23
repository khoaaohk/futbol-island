// CONTACT-1 (Dec 22 2026; owner: "things were floating ... throughout the island", "walking and riding are foundational"). The walk height
// (venues.ts fieldSurfaceHeight) is one smooth level; the lawn is DRAWN 11 cm under it, sand 10.5 cm, paths 4 cm, streets 1-2 cm (so that the
// flat layers never flicker in each other), and everybody who stood at the walk height hung in the air. Physics keeps that height. Whatever
// is drawn standing on natural ground takes its y from here: one function, so that everybody on a spot stands at the same height.
// The drop itself is groundDrop.ts (Town.tsx registers it, switch lag_contact). Unset (bakes, tests, other pages): y is returned as it is.
import {fieldSurfaceHeight} from './venues';
type At=(x:number,z:number)=>number;
/** How far (m) the local player is drawn under the walk height this frame (Town.tsx): the cameras add it, so that they do not nod at a path's edge. */
export const standing={drop:0};
let drop:At|null=null,built:((x:number,z:number,from:number)=>number)|null=null;
/** Is it on? (Tests, bakes, other pages and lag_contact=0: no.) */
export const dropOn=()=>!!drop;
/** `floor`: the floor under a point for somebody at height `from` (rooftopTravel.ts surface): who stands on a deck or a stair is on it, not on the ground. */
export function setGroundDrop(f:At|null,floor:typeof built=null){drop=f;built=floor;}
/** How far over the ground (m) a body is off it: from here up it keeps its own height, so a jump keeps its shape and a landing meets the grass. */
export const AIR=.5;
/** Share of the drop for a body `h` m over the walk height: all of it on the ground, none half a metre up, none below it (wading, the sea, the tunnel). */
export const groundShare=(h:number)=>{if(h<=0)return h>-.05?1:h<-.12?0:(h+.12)/.07;const t=1-h/AIR;return t<=0?0:t*t*(3-2*t);};
/** Where to draw what stands, rolls, lands or flies low at height y at (x, z). */
export function drawnY(x:number,z:number,y:number){if(!drop)return y;const g=fieldSurfaceHeight(x,z),h=y-g;if(h>=AIR||h<-.12)return y;
 let k=groundShare(h);if(h>.005&&built){const f=built(x,z,y+.02)-g;if(f>.005&&f<AIR+.2)k*=Math.max(0,1-h/f);}/* over a low deck: none of it once the step up is done */
 return y-drop(x,z)*k;}
/** Where the floor of height `floor` at (x, z) is drawn: natural ground by its drop, a deck, a stair or a roof where it is. */
export function drawnFloor(x:number,z:number,floor:number){if(!drop)return floor;const g=fieldSurfaceHeight(x,z);return Math.abs(floor-g)<.005?g-drop(x,z):floor;}

// The cove's headland (Dec 30 2026): the south cove's south-east corner grows out into the sea, west along z 200..232, so the beach bends
// round into a bay. Towards the bay a sandy foot and a green slope, towards the open sea and at the point layered rock, 9 to 10 m high; the
// way up runs along the back, the lookout is on the point. New land only: up to 50 m from the old water's edge, all of it inside the
// cove's box (x -130..60, z 85..245). It leaves the old shore at NORTH_JOIN and meets it again at SOUTH_JOIN.
// Clear of: the rails (6.5 m and more), Mangrove Roots (habitats.ts: -12,166, r 27), the fishing post at (63, 234.5).
import {loft,type Crag,type Edge,type Ridge,type Loft,type LoftSpec} from './loft';
export const NORTH_JOIN={x:17,z:181} as const,SOUTH_JOIN={x:36,z:234.4} as const;
/** Round the hill: the bay's side, the point, the open sea's side, then the foot along the rails (dry sand, level). */
export const HEADLAND_EDGE:readonly Edge[]=[
 {x:17.4,z:181,sand:2},{x:15.4,z:187.4,sand:4},{x:11.4,z:193.2,sand:5.6},{x:5.6,z:197.4,sand:6},{x:-1.4,z:200,sand:5.4},{x:-8.4,z:201.6,sand:4.2},{x:-14.6,z:203,sand:2.2,rock:1},
 {x:-20,z:204.8,rock:3.2},{x:-25.6,z:207.8,rock:5.6},{x:-30.2,z:212.4,rock:7.8},{x:-32.8,z:218.2,rock:9.2},{x:-32.6,z:224,rock:9.8},{x:-28.4,z:228.8,rock:9.4},{x:-21.4,z:230.9,rock:8},{x:-13,z:231.6,rock:6},{x:-4.4,z:232,rock:4.4},
 {x:4.2,z:232,rock:3.6},{x:12.6,z:231.8,rock:3.2},{x:20.6,z:231.8,rock:2.3},{x:27.6,z:232.4,rock:1.1,sand:1.6},{x:33.4,z:233.6,sand:3},
 {x:38.4,z:233.6,land:0,sand:.8},{x:37,z:229.8,land:0,sand:.8},{x:33,z:224.4,land:0,sand:.8},{x:29.6,z:218,land:0,sand:.8},{x:26.8,z:210.6,land:0,sand:.8},{x:24.6,z:202.6,land:0,sand:.8},{x:22.8,z:194.4,land:0,sand:.8},{x:20.6,z:186.6,land:0,sand:.8},
];
/** A shoulder, a saddle, then the rise to the point. */
export const HEADLAND_RIDGE:readonly Ridge[]=[
 {x:31,z:229,h:1.1},{x:25.4,z:226.4,h:2.4},{x:18.8,z:224.4,h:3.9},{x:11.6,z:222.8,h:5},{x:4,z:222.4,h:4.9},{x:-3.6,z:222.2,h:5.8},{x:-11,z:222,h:7.3},{x:-17.6,z:221.6,h:8.8},{x:-23,z:220.6,h:10},{x:-26.4,z:219.8,h:10.1}];
/** Columns of the south side where the rock is open: a sandy gully goes up to the ridge there (ground.ts), and a swimmer gets ashore. */
export const GAP:readonly number[]=[35,36,37];
/** Columns where a rock face ends in sand: it is drawn down to a line from the top of the face to the foot of the beach, and the sand begins there (ground.ts). */
export const ENDS=[12,GAP[0],GAP[GAP.length-1],45];
export const rocky=(i:number)=>i>=12&&i<=45&&!GAP.includes(i)||ENDS.includes(i);
/** There is rock between columns i and i + 1: what is drawn (loft.ts layRock) and what nobody gets through (bay.ts) ask the same question. */
export const rockPair=(i:number)=>rocky(i)&&rocky(i+1)&&!(i>=GAP[0]&&i<GAP[GAP.length-1]);
/** The lookout: a level round of trodden ground on the point, the horn of rock behind it. */
export const LOOKOUT={x:-24.4,z:220.2,y:10.05,r:2.8} as const;
export const HEADLAND:LoftSpec={edge:HEADLAND_EDGE,ridge:HEADLAND_RIDGE,rings:6,layers:6,seed:3,hollow:.4};
let shape:Loft|null=null;
export const headland=()=>shape??=loft(HEADLAND);
/** The crag on the point, out of the sea and 5 m over the lookout, with a lower tooth beside it; both stand clear of the lookout and its view
 *  of the bay, the town and the open sea in the west. SOLID: the ground they take, for walkers. */
export const CRAGS:readonly Crag[]=[
 {x:-27.8,z:224.8,sides:9,seed:31,rows:[[-.95,5,0,0],[2.6,4.9,-.2,.1],[6.4,4.3,-.6,.2],[9.6,3.3,-1,.3],[12.4,2,-1.4,.4],[14.4,.8,-1.7,.5]]},
 {x:-22.2,z:228,sides:7,seed:12,rows:[[-.95,3.6,0,0],[3.2,3.3,0,.1],[6.8,2.8,.1,.2],[9.2,1.8,.3,.3]]}];
export const SOLID:readonly (readonly [number,number,number])[]=[[-28.8,225.1,3.7],[-22.4,228.3,2.6]];
/** [x, z, y, radius, seed, height]: stones in the water at its foot, in groups. All inside the box. */
export const HEADLAND_STONES:readonly (readonly [number,number,number,number,number,number])[]=[
 [-37,212.8,-.45,1.9,1,.8],[-39.6,217.6,.2,2.6,8,1.3],[-38,222.6,-.5,1.3,2,.72],[-35.4,208.6,-.5,1,4,.72],[-33,233.2,-.45,1.6,3,.8],[-29.6,235.2,-.55,.8,6,.72],
 [-6.6,235.4,-.5,1.2,7,.72],[-3.8,236.4,-.6,.65,10,.72],[-17.4,200.4,-.45,1.05,5,.75],[-14.6,199,-.5,.55,9,.72],[-20.6,201.8,-.4,.7,11,.8],
 // where the south side's rock runs out in sand: half buried and low, a big one, a small one on either side
 [.9,232.8,-.45,1.2,31,.64],[2,233.7,-.55,.6,22,.72],[-.3,231.9,.1,.75,23,.62],[7.6,232.7,-.45,1.25,34,.66],[6.5,233.8,-.55,.55,25,.72],[9.1,232.3,-.1,.8,26,.6],[27,232.7,-.45,1.1,33,.6],[28.3,233.6,-.55,.6,28,.7],[25.5,232.9,-.3,.7,29,.6]];
/** The big ones of these stop a walker and a swimmer: [x, z, r]. */
export const BIG_STONES:readonly (readonly [number,number,number])[]=[[.9,232.8,.95],[7.6,232.7,1],[27,232.7,.85]];
/** Where a palm can hang over the shallows: its foot on the sand 2.2 m from the water, and the way it leans (unit x, z), out over the bay. */
export const PALM_SPOTS:readonly {id:string;x:number;z:number;leanX:number;leanZ:number}[]=[
 {id:'bay-corner',x:10.2,z:197.2,leanX:-.62,leanZ:-.78},{id:'headland-beach',x:-3.4,z:203,leanX:-.22,leanZ:-.98},{id:'town-beach',x:2.5,z:128.1,leanX:-.6,leanZ:.8},{id:'west-beach',x:-46.4,z:110.1,leanX:.2,leanZ:.98}];

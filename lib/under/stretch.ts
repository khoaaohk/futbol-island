/** The first stretch, round Ball Crate Reef: where things are. LOCAL metres: x, z from the reef's middle (349, 222), y from the water line. */
import {SEA_EDGE} from './seaRegions';
export const ORIGIN={x:349,z:222} as const;
/** The nine pieces (the reef's own first). */
export const STRETCH_PIECES:readonly [number,number][]=[[3,2],[2,3],[3,3],[4,2],[4,3],[2,2],[3,1],[4,1],[2,1]];
/** Where the first dive begins (on the reef's south side, looking over the garden) and how far this stretch goes: past it the water carries you back. */
export const START={x:3.5,z:15,yaw:Math.PI*1.13} as const;
export const LIMIT={x:-6,z:22,rx:72,rz:76} as const;
/** The whole sea (seaRegions.ts SEA_EDGE), in local metres; 80 m further north than that, so that you can dive beside the surf deck too (The Point, z -430: the pieces reach z -538). */
const NORTH=40;
export const SEA_LIMIT={x:SEA_EDGE.x-349,z:SEA_EDGE.z-NORTH-222,rx:SEA_EDGE.rx,rz:SEA_EDGE.rz+NORTH,box:true} as const;
/** The bow of the cargo ship, stranded on the reef (diveSpots.ts: room 3, -13), and the little ball boat that came to help, whole, down in the bay. */
export const BOW={x:2.4,z:-10.3,yaw:-1.79,pitch:-.14,roll:.18} as const;
export const STERN={x:-21,z:61,yaw:1.42,roll:-.20,pitch:-.05} as const;
export const GOAL={x:1,z:35.5,yaw:2.7} as const;
export const GLOW={x:-57,z:64} as const;
export const VENTS:readonly {x:number;z:number}[]=[{x:-7,z:55},{x:-47,z:57},{x:33,z:18}];
/** Five training balls that rolled down the slope into the dark, too heavy to carry: work for the submarine. They lie so that from each you see
 *  the shine of the next, from the foot of the garden to the deepest corner. `up` = its middle over the floor. */
export const DEEP:readonly {x:number;z:number;up:number}[]=[{x:-4,z:30,up:1.9},{x:-15,z:43,up:1.9},{x:-33,z:49,up:1.9},{x:-47,z:55,up:2},{x:-57,z:67,up:2.1}];
export const DEEP_NEAR=2.9;
/** The three lost footballs. */
export type FindId='scan'|'pace'|'team'|'goal'|ReefFindId;
export const LOST:readonly {id:FindId;x:number;z:number;up:number;title:string;line:string}[]=[
 {id:'scan',x:-9.5,z:-6.5,up:.75,title:'Look around first',line:'Turn left and right before you swim on. On the pitch, look over both shoulders before the ball comes.'},
 {id:'pace',x:43,z:9,up:1.5,title:'Pace your breath',line:'Glide and one breath takes you further. In a match, save some runs for the end.'},
 {id:'team',x:-19.4,z:60.4,up:3.5,title:'Move together',line:'The fish turn as one. When your team moves together, there is no gap to pass through.'},
];
export const GOAL_FIND={id:'goal' as FindId,title:'The sunken goal',line:'Look for the space, then go. You just swam through it like a perfect pass.'};
/** Names shown as you arrive: the first that fits. */
export const NAMES:readonly {id:string;name:string;x:number;z:number;r:number}[]=[
 {id:'glow',name:'Glow Corner',x:-57,z:65,r:15},{id:'stern',name:'Stern Bay',x:-22,z:63,r:31},{id:'kelp',name:'Kelp Steps',x:44,z:10,r:20},{id:'reef',name:'Ball Crate Reef',x:0,z:0,r:24},
];

/** What today's dive at Ball Crate Reef holds, at the same places and with the same words (diveSpots.ts; tests/under-dive.cjs pins them
 *  equal). Local metres; `up` = its middle over the sand. */
export type ReefFindId='relic'|'coral'|'clam'|'hidden-ball';
export const REEF_FINDS:readonly {id:ReefFindId;x:number;z:number;up:number;near:number;title:string;line:string;credit?:string}[]=[
 {id:'relic',x:2.6,z:-10.1,up:.9,near:3.4,title:'The two-ball final',line:'At the first World Cup final in 1930, Argentina and Uruguay each wanted their own ball, so they used one in each half!',credit:'Wikipedia, “1930 FIFA World Cup final”'},
 {id:'coral',x:-7.1,z:4.8,up:1,near:2.2,title:'Close the space',line:'The fish shut every gap at once. Step up together and the space is gone.'},
 {id:'clam',x:7.1,z:6.3,up:.6,near:2.4,title:'Patience on the ball',line:'A clam opens slowly. Keep the ball and wait for a gap.'},
 {id:'hidden-ball',x:-6.3,z:-12.7,up:.6,near:2.4,title:'The football city',line:'Most of the world’s hand-stitched footballs come from one city: Sialkot in Pakistan. Skilled stitchers sew the panels together by hand, and the official ball of the 2026 World Cup was made in Sialkot too.',credit:'LUMS, “Stitching the World’s Game: Inside Sialkot’s Football Industry”'},
];
export const REEF_STORY='Crates of footballs spilled from a cargo ship, now a reef.';
/** Loose footballs of today's reef, and the four that float over it. */
export const REEF_BALLS:readonly (readonly [number,number])[]=[[10.6,6.6],[-5.5,-6.6],[9.9,-11.9],[-3.1,-4.6],[2.9,8.1],[8.3,-6.3],[8.5,4.5],[6.2,2.4],[-6.9,-8.9],[10.7,-1.3]];
export const FLOATING_BALLS:readonly (readonly [number,number])[]=[[2.6,7.2],[6.3,7.9],[-9.4,7.7],[-8.6,-18.7]];

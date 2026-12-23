/** The first stretch, round Ball Crate Reef: where things are. LOCAL metres: x, z from the reef's middle (349, 222), y from the water line. */
export const ORIGIN={x:349,z:222} as const;
/** The nine pieces (the reef's own first). */
export const STRETCH_PIECES:readonly [number,number][]=[[3,2],[2,3],[3,3],[4,2],[4,3],[2,2],[3,1],[4,1],[2,1]];
/** Where the first dive begins (on the reef's south side, looking over the garden) and how far this stretch goes: past it the water carries you back. */
export const START={x:3.5,z:15,yaw:Math.PI*1.03} as const;
export const LIMIT={x:-6,z:22,rx:72,rz:76} as const;
/** The bow of the cargo ship, stranded on the reef (diveSpots.ts: room 3, -13), and its other half, down in Stern Bay. */
export const BOW={x:2.4,z:-10.3,yaw:-1.79,pitch:-.14,roll:.18} as const;
export const STERN={x:-21,z:61,yaw:2.25,roll:-.24,pitch:.06} as const;
export const GOAL={x:1,z:35.5,yaw:2.7} as const;
export const GLOW={x:-57,z:64} as const;
export const VENTS:readonly {x:number;z:number}[]=[{x:-7,z:55},{x:-47,z:57},{x:33,z:18}];
/** The three lost footballs. */
export type FindId='scan'|'pace'|'team'|'goal';
export const LOST:readonly {id:FindId;x:number;z:number;up:number;title:string;line:string}[]=[
 {id:'scan',x:-9.5,z:-6.5,up:.75,title:'Look around first',line:'Turn left and right before you swim on. On the pitch, look over both shoulders before the ball comes.'},
 {id:'pace',x:43,z:9,up:1.5,title:'Pace your breath',line:'Glide and one breath takes you further. In a match, save some runs for the end.'},
 {id:'team',x:-19.6,z:59.9,up:1.55,title:'Move together',line:'The fish turn as one. When your team moves together, there is no gap to pass through.'},
];
export const GOAL_FIND={id:'goal' as FindId,title:'The sunken goal',line:'Look for the space, then go. You just swam through it like a perfect pass.'};
/** Names shown as you arrive: the first that fits. */
export const NAMES:readonly {id:string;name:string;x:number;z:number;r:number}[]=[
 {id:'glow',name:'Glow Corner',x:-57,z:65,r:15},{id:'stern',name:'Stern Bay',x:-22,z:63,r:31},{id:'kelp',name:'Kelp Steps',x:44,z:10,r:20},{id:'reef',name:'Ball Crate Reef',x:0,z:0,r:24},
];

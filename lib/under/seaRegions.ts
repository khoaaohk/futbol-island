/**
 * The under-water sea: the numbers everybody shares (no three.js, no DOM, no imports). Island metres: x east, z south, y up.
 * The sea floor itself is seaFloor.ts; what is drawn comes from ready-made pieces (tile.ts, baked by scripts/bake-under.cjs).
 */
/** The water line (= waterDepth.ts WATER_LEVEL; tests/sea-floor.cjs pins them equal). */
export const SEA_LEVEL=-.43;
/** Pieces of 80 x 80 m. The grid is laid so that Ball Crate Reef sits in the middle of one piece (3_2). */
export const PIECE=80,PIECE_X0=69,PIECE_Z0=22;
export const pieceOf=(x:number,z:number)=>({i:Math.floor((x-PIECE_X0)/PIECE),j:Math.floor((z-PIECE_Z0)/PIECE)});
/** Deep water north of this line belongs to the surf coast: one plain flat floor. */
export const SURF_Z=-340,SURF_DEPTH=14;

/** The whole grid: pieces i, j from .. to (the ones that hold water are in seaPieces.ts). */
export const GRID={i0:-8,i1:12,j0:-7,j1:6} as const;
/** How far the sea goes: a round-cornered box. Past it the water turns you round. Island metres. */
export const SEA_EDGE={x:290,z:40,rx:740,rz:440} as const;
export type SeaPlaceKind='bay'|'canyon'|'kelp'|'flat'|'dunes';
/** A named place of the deep floor: an ellipse (rx along yaw, rz across) whose floor goes to `depth` metres under the surface. */
export type SeaPlace={id:string;name:string;kind:SeaPlaceKind;x:number;z:number;rx:number;rz:number;yaw:number;depth:number};
export const SEA_PLACES:readonly SeaPlace[]=[
 {id:'stern-bay',name:'Stern Bay',kind:'bay',x:326,z:287,rx:38,rz:31,yaw:1.35,depth:23},
 {id:'glow-corner',name:'Glow Corner',kind:'bay',x:293,z:287,rx:17,rz:15,yaw:0,depth:28},
 {id:'kelp-forest',name:'Kelp Forest',kind:'kelp',x:846,z:-232,rx:70,rz:50,yaw:.4,depth:13},
 {id:'long-canyon',name:'Long Canyon',kind:'canyon',x:640,z:332,rx:120,rz:25,yaw:1.45,depth:30},
 {id:'quiet-canyon',name:'Quiet Canyon',kind:'canyon',x:906,z:86,rx:84,rz:24,yaw:.1,depth:28},
 {id:'trench',name:'The Trench',kind:'canyon',x:806,z:404,rx:86,rz:32,yaw:1.35,depth:38},
 {id:'old-ground',name:'The Old Ground',kind:'flat',x:446,z:372,rx:33,rz:25,yaw:.42,depth:16},
 {id:'lantern-caves',name:'Lantern Caves',kind:'flat',x:232,z:352,rx:44,rz:36,yaw:.9,depth:17},
 {id:'dunes',name:'Golden Dunes',kind:'dunes',x:556,z:438,rx:58,rz:40,yaw:1.4,depth:12},
];

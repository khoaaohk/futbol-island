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

export type SeaPlaceKind='bay'|'canyon'|'kelp';
/** A named place of the deep floor: an ellipse (rx along yaw, rz across) whose floor goes to `depth` metres under the surface. */
export type SeaPlace={id:string;name:string;kind:SeaPlaceKind;x:number;z:number;rx:number;rz:number;yaw:number;depth:number};
export const SEA_PLACES:readonly SeaPlace[]=[
 {id:'stern-bay',name:'Stern Bay',kind:'bay',x:326,z:287,rx:38,rz:31,yaw:1.35,depth:23},
 {id:'glow-corner',name:'Glow Corner',kind:'bay',x:293,z:287,rx:17,rz:15,yaw:0,depth:28},
 {id:'kelp-forest',name:'Kelp Forest',kind:'kelp',x:846,z:-232,rx:64,rz:44,yaw:.4,depth:13},
 {id:'long-canyon',name:'Long Canyon',kind:'canyon',x:640,z:332,rx:120,rz:20,yaw:1.45,depth:30},
 {id:'quiet-canyon',name:'Quiet Canyon',kind:'canyon',x:906,z:86,rx:84,rz:18,yaw:.1,depth:28},
];

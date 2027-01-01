// Stadium 2 landscape (stadium-dress, Dec 10 2026): THE PLAN (pure data + rules, no three.js) for the land round the new bowl: the
// forecourt's paving pattern, trees, planters, benches and lamps; perimeter hedges; a ring of trees between the bowl and the terrace's
// edge; groves; the West station walk; palms and rocks on the new shore; a kerb + low shrubs where the forecourt paving meets the grass.
// landscapeBuild.ts places it with the island's own builders (broadleaf trees / palms / benches / planters / lamp posts / hedge clumps)
// before the batch pass, so it is baked into the switch-on island (FI_BAKE_S2) and joins the chunk batches: no new material, texture or
// program, nothing built on the phone at load on the pre-built path. Every candidate passes `s2KeepClear` (walk lines, gate mouths,
// store walk-ups, machines, arrival, the station strip) here, and the world's own checks (colliders, track, shore, terrace) at build.
import {S2_FORECOURT,S2_ARRIVAL_KEEP,S2_GATE_WALK,S2_STATION_PIN,S2_TERRACE,S2_CROSSINGS,S2_STADIUM} from '../stadium2Land';
import {s2Gates,s2Footprint} from './layout';
import {onS2Walk,s2WalkStrip,S2_WALK,type WalkPair} from './perimeterWalk';
import {parkPathLines,segDistance,TRAIL_WIDTH,STADIUM2,onApron,BOWL_APRON} from '../westParkLayout';
import {globePlace} from './globe/placement';import {shore} from '../shoreAll/gate';
import {S2C_DRESS} from './palette';/* polish2-merge: the dress roles */

export type LTree={x:number;z:number;s:number;kind:'broad'|'pine';zone:string;/** ROUND4-Q7: a fixed species + a size that ignores the spot's height hash (the plaza grove) */sp?:'shade'|'blossom';even?:boolean};
export type LFlat={x:number;z:number;w:number;d:number;c:string;y:number;zone:string};
export type LHedge={x:number;z:number;w:number;d:number;zone:string};
export type LSeat={x:number;z:number;face:'N'|'S'|'E'|'W'};
export type LPoint={x:number;z:number;zone:string};
export type LSeg={a:[number,number];b:[number,number];zone:string};
export type LandscapePlan={trees:LTree[];flats:LFlat[];hedges:LHedge[];planters:LPoint[];benches:LSeat[];lamps:LPoint[];shrubs:LPoint[];
 palmSpots:{z:number;h:number}[];kerb:LSeg[];
 /** night-n3: the plaza's border course (PLAZA_BORDER), inside the apron kerb */border:LSeg[];
 /** stadium-ground2: the perimeter walk's cross-sections (perimeterWalk.ts) and the arc ranges not laid (the shop walk already paves them) */
 walk:WalkPair[];walkSkip:[number,number][]};

/** Colours (vertex paint on the shared batch paint). Paving tones sit between the apron's '#eddfbb' and the trails' rim '#cdbb93'. */
/** polish2-P3 (audit A5: the forecourt's joints were lighter than the field AND lay under the apron's surface: invisible): the visible
 *  joint grid is drawn by the bowl's dress (runtime, dress.ts s2Dress 12.) in this darker tone just over the apron; the baked joints are
 *  left as they were, so the forecourt tile that rides in the global pack (loaded at the town square) stays byte-identical */
export const PLAZA_JOINT={c:S2C_DRESS.plazaJoint,y:-.03/* ROUND3-R3: 20 mm over the apron (was -.038: 12 mm, the phone's depth buffer let it shimmer) */,w:.14} as const;
/** night-n3 (Dec 12 2026, owner's N3 picture: "the south half is a huge blank slab, no border along the plaza's edge"): the 5 m joint
 *  grid carried over the REST of the plaza (baked land flats, plan zone 'plaza-joint': the dress draws the forecourt + the globe's square)
 *  and a border course (`w` m, `in` m inside the apron's kerb line, the perimeter walk's edge stone and level). Neither is laid in the
 *  forecourt's 100 m tile (GLOBAL_TILE: its land batch rides in the global pack loaded at the town square: left byte-identical), on a
 *  walk, a trail or a gate walk. */
export const PLAZA_BORDER={in:.82/* ROUND3-R3: 0.47..1.17 m in: clear of the kerb strip (-0.05..0.42), no overlap (was .6: it lay on the kerb's inner half) */,w:.7,step:4/* sample step along the edge (m; the land cap) */} as const;
/** ROUND3-R3 (owner Dec 12: "lines are going into the grass", "this area is glitching"): ONE height stack for the plaza's flat layers
 *  (m over the datum; the apron paving lies at -0.05 with elevation on), and NO two of them overlap in plan: the kerb strip -0.05..0.42 m
 *  inside the kerb line, the border course 0.47..1.17 m, the joints and the pits only inside the border's inner line (JOINT_IN). */
export const KERB_STRIP={o0:-.05,o1:.42} as const;
/** The border course's inner line, m in from the kerb line. */
export const PLAZA_BORDER_IN_W=PLAZA_BORDER.in+PLAZA_BORDER.w/2;
export const JOINT_IN=PLAZA_BORDER.in+PLAZA_BORDER.w/2-.1;/* ROUND4-Q3 (T3: a line ends ON its host): the joints run 10 cm UNDER the border course (25 mm over them) instead of stopping 2 cm short of it (on the arcs a joint met it obliquely and ended up to 5 cm off it) */
/** The land tile ('-4:-2' = x -200..-100, z -100..0) whose batch is in the GLOBAL pack: nothing new is laid there (landscapeBuild GLOBAL_TILES). */
export const GLOBAL_TILE='-4:-2';
/** landscapeBuild s2LandZoneCell (100 m pack tile key), repeated here (landscapeBuild imports this file). */
export const landTile=(x:number,z:number)=>Math.floor(x/100)*2+':'+Math.floor(z/100)*2;
/** night-n3 (NIGHT-SPEC N3.2: "<= 6 new posts where the plaza is blank"): park lamps on the south plaza's open paving (along its curved
 *  edge), at the pond stair's top and on the Gate B walk. Each is ~512 triangles with its far twin (LAND batches, not the bowl). */
/** ROUND4-Q7 (owner Dec 13, the south plaza: "do you see what's wrong with these trees?": one ragged diagonal-looking row of mixed kinds
 *  across the middle of the square, pits at random spots in the slabs): THE PLAZA GROVE, one rule for the whole plaza. Every tree pit is
 *  centred on a PANEL CENTRE of the 5 m joint grid (x -190 + 5k + 2.5, z -103.5 + 5k + 2.5: no joint within 2.5 m, so no pit cuts a line),
 *  in four straight rows parallel to the grid at ONE spacing (10 m = 2 panels), the same four columns in every row (x -182.5 .. -152.5,
 *  centred on the plaza between the shop walk and the east kerb), the rows MIRRORED about the central walk's axis (z -53.5): -71 / -36
 *  (17.5 m off it: the inner avenue either side of the walk, green 'shade' trees) and -131 / 24 (77.5 m off it: behind the globe /
 *  along the south edge, pink 'blossom' trees); one size (`s`, the spot's height hash removed), trunks upright. The north row replaces
 *  the forecourt rows (z -99.5 / -7.5, 8 m rhythm, off the grid) and the globe's arc of frame trees (globe/placement.ts frame: kept as
 *  data, not planted). The centre of each half stays open. Pinned by tests/stadium2-plaza-grid.cjs. */
export const PLAZA_GROVE={xs:[-182.5,-172.5,-162.5,-152.5] as readonly number[],rows:[{z:-131,sp:'blossom'},{z:-71,sp:'shade'},{z:-36,sp:'shade'},{z:24,sp:'blossom'}] as readonly {z:number;sp:'shade'|'blossom'}[],s:1.45,
 /** the south rows' gaps: tree, LAMP, tree, BENCH (facing the open centre), tree, LAMP, tree */lampXs:[-177.5,-157.5] as readonly number[],benchX:-167.5,grid:{x0:-190,z0:-103.5,step:5}} as const;
export const N3_LAMPS:readonly (readonly [number,number,string])[]=[[-177.5,24,'south-plaza'],[-157.5,24,'south-plaza'],[-177.5,-36,'south-plaza'],[-157.5,-36,'south-plaza']/* ROUND4-Q7: on the grove's rows, between the trees (were -196,28 / -176,31 / -157,24 / -143,10 along the curved edge) */,[-178.5,58,'pond-stair'],[-197,55,'gate-b-walk']];
export const LAND_C={walk:'#bac2d0',walkEdge:'#949cab',joint:'#c8cfdc'/* cool stone since Dec 28 2026 (groundPaint.ts); the walls and the sand keep the warm colours */,pitPave:'#7a6650'/* round3-merge (R3: the pit soil reads as paving): darker soil (was #a8977a) */,pitGrass:'#5f7f52',kerb:'#b3bac7',hedge:'#5d8a4f',gateWalk:'#d8dde8'} as const;
/** Heights of the flat layers over the apron (-0.05: -0.08 + its 3 cm lift with elevation on) / the trails (-0.015) / the ground: joints < walks < edges (each a few cm above the one under it). */
/** A forecourt-row tree's paved pit (stadium-ground: r 1.5). */
export const FC_PIT={r:1.5,/* ROUND3-R3 (owner: "the trees are not connected"): a SQUARE pit set in the paving: soil `half` m each side of the trunk, a stone frame
 `frame` m wide round it; the joints stop on the frame's outer edge (square, never in mid-air) */half:.9,frame:.12} as const;
/** The pit frame's outer half size (where the joints stop). */
export const PIT_OUT=FC_PIT.half+FC_PIT.frame;
export const LAND_Y={joint:-.062,/* fix5: 12 mm under the kerb (-.05; was 6 mm: the coplanar sweep) */walk:-.025/* ROUND3-R3 stack: 25 mm over the apron, 20 mm over a trail ribbon (-.045) (was -.032) */,edge:-.005/* ROUND3-R3: 20 mm over the walks (was -.018: 14 mm) */,pit:-.03/* ROUND3-R3: 20 mm over the apron (-0.05): it lay 18 mm UNDER it, unseen (the trunk stood on the bare floor) *//* stadium-ground2: in the paving: 12 mm over the apron (-.08), under the joints (-.062), which stop at its rim (was -.044, 3.6 cm proud) */,kerb:-.018/* ROUND3-R3: 32 mm over the apron, 12 mm over the joint level (never overlapping it): at -0.05 it was coplanar with the apron paving (the owner's comb of stripes) */,grassPit:-.092/* ROUND3-R3: 20 mm over the lawn (was 14 mm) *//* stadium-ground: 14 mm over the lawn (-.112; was -.07: a disc hanging 4 cm up) */,gateWalk:-.008} as const;/* stadium-fix2 (VERIFY-DEC11 #9): the overlapping flats were 3-6 mm apart and striped (z-fighting) at the game camera's 45 m: now >= 12 mm */
/** ROUND3-R3: the pit's stone frame (12 mm over the soil, no overlap with it or the joints). */
export const PIT_FRAME_Y=-.01;
/** ROUND3-R3 (audit #5, A-02 / R-02: "the south half is an empty slab"): a 5-A-SIDE COURT painted on the south plaza (football purpose:
 *  a small-sided pitch kids can read and play on: flat paint, walkable, the ball rolls on it), two rows of low step seats behind its west
 *  goal (solid: landscapeBuild adds their colliders), six trees in paved pits round it. The paint and seats are the bowl's DRESS (dress.ts
 *  13., runtime, 0 draws, nothing baked in the forecourt tile); the trees are land (baked). `x`/`z` centre, `w` along x, `d` along z;
 *  `seats`: the step seats' footprint (2 rows, `rise` m each, `row` m deep). `keep`: the court's walk-clear rect (nothing stands there). */
/* ROUND4-Q3 (audit EL-01 / TD-plaza-4: "the court has no visible outline", "plaza lines end in mid-air beside it"): a `border` m course
   round the green (the walk edge's stone, at the edge band's level; the plaza joints end ON its outer line), and the court moved
   (-158,-23 -> -157.5,-25) so no 5 m plaza joint runs within 1.6 m alongside the border (each border edge sits 2.15 m off the grid) */
/** ROUND4-Q5 (owner Dec 13: "for now remove the field and keep the square how it was"): the 5-a-side court (paint, border, goals, step seats
 *  + their collider, its six trees in pits, the joints' cuts round it) is OFF: the south plaza is the plain slab + 5 m joint grid it was
 *  before round 3 (497ab6658). S2_COURT stays defined for when the owner decides; true brings it all back. */
export const S2_COURT_ON=false;
export const S2_COURT={x:-157.5,z:-25,w:30,d:18,line:.12,border:.35,circleR:3,circleSides:24,box:{d:6,w:9},goal:{w:5,h:2,depth:1.1},seats:{x0:-177.6,x1:-175.8,z0:-35,z1:-15,rise:.45,row:.9},
 keep:{minX:-178.2,maxX:-141.5,minZ:-35.6,maxZ:-14.4},trees:[[-170,-37],[-158,-37],[-146,-37],[-138.5,-29],[-138.5,-17],[-181.5,-23]] as readonly (readonly [number,number])[]} as const;
/** Inside the court's keep-clear rect (+ m). */
export const inS2Court=(x:number,z:number,m=0)=>{const K=S2_COURT.keep;return x>K.minX-m&&x<K.maxX+m&&z>K.minZ-m&&z<K.maxZ+m;};
/** ROUND3-R3 (A-02-phone: "a blank tan slab"): the central walk's joints (dress.ts 13.): two long joints 5 m apart on the walk's axis and a
 *  0.7 m border course inside each edge strip, in the edge tone, 12 mm over the baked edge strips (y over the apron datum). */
export const WALK_JOINT={y:.035/* ROUND4-Q3 (T2): the land flats ride 20 mm over their design level (the drape): the edge strips draw at +.015 and the Main Entrance's floor apron at +.011, so 20 mm over both (was .015: coplanar with the edge strips, 4 mm over that floor) */,w:.14,border:.7,lines:[-2.5,2.5]} as const;
/** The forecourt's central walk (Main Entrance -> the park walk) and the shop walk along the east facade (the Main Entrance -> both shops). */
export const FC_WALK={minX:-205,maxX:-131,minZ:S2_STADIUM.z-6,maxZ:S2_STADIUM.z+6} as const;
/** ROUND4-Q3 (audit EL-05: "where the plaza grid meets the small-tile paving there is no border; a line just stops"; T2: the central walk lay
 *  13 mm over the stadium plaza's paving from x -140 to -131): the forecourt ends at the STADIUM PLAZA's paving (westParkLayout STADIUM_PLAZA,
 *  switch on: x -140..-74, z S2z-22..S2z+22) on a `band` m course in the walk edge's stone along its west edge and its two ends (the
 *  forecourt side), at the edge band's level; the central walk's paving, edges and joints stop on it (drawn walk x minX..`walkEnd`) and the
 *  joints, kerb strip and border course stay off the plaza's paving. */
/*  ROUND4-Q5 (owner Dec 13: "the bricks on the left need to be reduced more to line up with the large panel edge"; "the two lines on the
 *  edge of the large panel go into the bricks ... end it where the grass is"): the square's brick starts on the large panels' straight east
 *  edge, the kerb line x -132.5 (-205 + 145/2), for its full height: slabs (+ their 5 m joints, which run right up to it) west of the line,
 *  brick east; no band on the join (band 0); the central walk ends square ON the line; the kerb strip + border course end at the two grass
 *  corners (z S2z-22 / S2z+22) with square ends (onSquareRows). westParkLayout STADIUM_PLAZA follows (stadium2Land s2Plaza). */
export const S2_INLAY={minX:-132.5,maxX:-74,minZ:S2_STADIUM.z-22,maxZ:S2_STADIUM.z+22,band:0,walkEnd:-132.5} as const;
/** ROUND4-Q5: the rows of the brick square's full height next to its west edge (where the kerb strip / border course must not run). */
export const onSquareRows=(x:number,z:number)=>x>S2_INLAY.minX-3&&x<S2_INLAY.maxX&&z>S2_INLAY.minZ&&z<S2_INLAY.maxZ;
/** ROUND4-Q5: the large panels' strip x -134.6..-132.5 in the square's rows (inside the kerb line's border zone elsewhere): joints run on to the brick's edge. */
const inSquareSlab=(x:number,z:number)=>z>=S2_INLAY.minZ&&z<=S2_INLAY.maxZ&&x<=S2_INLAY.minX&&x>S2_INLAY.minX-8;
/** On the stadium plaza's paving (+ m round it). */
export const onS2Inlay=(x:number,z:number,m=0)=>x>S2_INLAY.minX-m&&x<S2_INLAY.maxX+m&&z>S2_INLAY.minZ-m&&z<S2_INLAY.maxZ+m;
/** ROUND4-Q3 (audit EL-03 / TD-plaza-5: the pond-stair trail ran its ragged end onto the plaza's clean paving; the kerb and border
 *  stopped early in stubs): the square landing Gates A / B have (landscapeBuild TRAIL_LANDING), here where the 'pond-stair-top' trail
 *  leaves the plaza's south edge (x -182, kerb line z S2z+92.5): the trail's width, from the joint at z 36.5 (over the trail's start)
 *  to 0.35 m past the kerb line; the kerb strip and the border course end square on its two sides. */
export const S2_SOUTH_LANDING={x:-182,w:4.5,z0:S2_STADIUM.z+89.93/* its north edge on the 5 m joint at z 36.5's north edge (the trail starts at z 37) */,z1:S2_STADIUM.z+92.5+.35} as const;
/** On the south landing (+ m). */
/** Close to the south landing (where it, not the trail it covers, cuts the border course and the joints). */
export const nearSouthLanding=(x:number,z:number)=>Math.abs(x-S2_SOUTH_LANDING.x)<S2_SOUTH_LANDING.w/2+3&&z>S2_SOUTH_LANDING.z0-1&&z<S2_SOUTH_LANDING.z1+1;
export const onS2SouthLanding=(x:number,z:number,m=0)=>Math.abs(x-S2_SOUTH_LANDING.x)<S2_SOUTH_LANDING.w/2+m&&z>S2_SOUTH_LANDING.z0-m&&z<S2_SOUTH_LANDING.z1+m;/* stadium-fix2: on the entrance axis (the arrival moved off it) */
/* stadium-shape (Dec 11 2026, owner: the shops live in the east facade's store bays, not on the plaza): the cross walk between the two
   kiosks became the SHOP WALK, a 5.5 m paved strip along the facade from the central walk to the far end of each bay (layout.ts s2Stores:
   north bay z -100.5..-74.5 = Club Shop, south bay z -32.5..-6.5 = Matchday Store; facade x -205) */
export const FC_SHOP_WALK={minX:-204.9,maxX:-199.4,minZ:S2_STADIUM.z-47,maxZ:S2_STADIUM.z+47} as const;
/** The 6 m strips in front of the two shop bays (from the bay back x -206.5 to 6 m out of the facade): nothing stands there. */
export const S2_SHOP_STRIPS:readonly {minX:number;maxX:number;minZ:number;maxZ:number}[]=[{minX:-206.5,maxX:-199,minZ:-100.5,maxZ:-74.5},{minX:-206.5,maxX:-199,minZ:-32.5,maxZ:-6.5}];
/** The shop fronts' walk-ups (the middle of each bay's walk-up line, storeFronts.ts STORE_FRONT.walk; tests/island-connectivity.cjs points) and the vending machines (Town.tsx) */
export const S2_WALKUPS:readonly (readonly [number,number])[]=[[-203.7,-87.5],[-203.7,-19.5]];
/* stadium-join2: the machines moved into the north ring's bay (concourseData CONCOURSE_BAY; stadiumShops.ts): no forecourt row is kept clear any more */
export const S2_MACHINES:readonly (readonly [number,number])[]=[];

const segDist=(x:number,z:number,pts:readonly (readonly [number,number])[])=>{let best=Infinity;for(let i=0;i+1<pts.length;i++){const [ax,az]=pts[i],[bx,bz]=pts[i+1],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(x-ax-t*dx,z-az-t*dz));}return best;};
/** Inside the new terrace (y 4.2), `margin` m in from its rounded edge. */
export function onS2Terrace(x:number,z:number,margin=0){const R=S2_TERRACE,qx=Math.abs(x-R.x)-(R.w/2-R.r),qz=Math.abs(z-R.z)-(R.d/2-R.r);
 return Math.hypot(Math.max(qx,0),Math.max(qz,0))+Math.min(Math.max(qx,qz),0)-R.r<=-margin;}

/** Why a prop / collider of radius r may NOT stand at (x, z) (null = it may). Walk lines and doorways only: the world's own colliders,
 *  the track, the shore and the terrace's wall are checked by the builder. `flat` pieces (paving) skip this. */
export function s2KeepClear(x:number,z:number,r:number):string|null{
 if(shore()?.onSteps(x,z,r))return 'west-steps';
 const W=S2_GATE_WALK;if(segDist(x,z,W.path)<W.half+.6+r)return 'gate-walk';
 for(const g of s2Gates()){const dx=x-g.x,dz=z-g.z,out=dx*g.outX+dz*g.outZ,along=dx*g.alongX+dz*g.alongZ;if(out>-1-r&&out<10+r&&Math.abs(along)<g.width/2+3+r)return 'gate-mouth:'+g.id;}
 for(const b of S2_SHOP_STRIPS)if(x>b.minX-r&&x<b.maxX+r&&z>b.minZ-r&&z<b.maxZ+r)return 'store-walkup';
 for(const [mx,mz] of S2_MACHINES)if(Math.hypot(x-mx,z-mz)<4+r)return 'machines';
 if(Math.hypot(x-S2_ARRIVAL_KEEP.x,z-S2_ARRIVAL_KEEP.z)<6+r)return 'arrival';/* round4-Q8: the old spot's ring (the bake unchanged) */
 if(x>FC_WALK.minX-1-r&&x<FC_WALK.maxX+3+r&&z>FC_WALK.minZ-1-r&&z<FC_WALK.maxZ+1+r)return 'central-walk';
 if(x>FC_SHOP_WALK.minX-1-r&&x<FC_SHOP_WALK.maxX+.5+r&&z>FC_SHOP_WALK.minZ-1-r&&z<FC_SHOP_WALK.maxZ+1+r)return 'shop-walk';
 const P=S2_STATION_PIN;if(Math.abs(x-P.x)<P.w/2+2+r&&Math.abs(z-P.z)<P.d/2+2+r)return 'station';
 for(const [cx,cz] of Object.values(S2_CROSSINGS))if(Math.hypot(x-cx,z-cz)<9+r)return 'crossing';
 const f=s2Footprint();if(x>f.minX-.5-r&&x<f.maxX+.5+r&&z>f.minZ-.5-r&&z<f.maxZ+.5+r)return 'bowl';
 /* stadium-ground2: nothing stands on the perimeter walk / a gate apron (the walking width) or on a park trail */
 if(onS2Walk(x,z,r+.4))return 'perimeter-walk';
 if(S2_COURT_ON&&inS2Court(x,z,r))return 'court';/* ROUND3-R3: the 5-a-side court + its step seats */
 if(STADIUM2)for(const l of (trailLines??=parkPathLines()))if(segDistance(x,z,l)<TRAIL_WIDTH/2+.4+r)return 'trail';
 return null;}
let trailLines:ReturnType<typeof parkPathLines>|null=null;
/** ROUND3-R3: the plaza's kerb line (the apron's east half: the drawn paving's outline, west end on the facade line x -205), north end first. */
export function kerbLine():[number,number][]{const A={x:-205,z:S2_STADIUM.z,w:145,d:185,r:42.5},a=A.w/2-A.r,b=A.d/2-A.r,pts:[number,number][]=[[A.x-1.8/* ROUND3-R3: on to the corner apron's edge (the notch fill) */,A.z-A.d/2],[A.x+a,A.z-A.d/2]];
 for(let k=1;k<=8;k++){const t=-Math.PI/2+k/8*Math.PI/2;pts.push([A.x+a+Math.cos(t)*A.r,A.z-b+Math.sin(t)*A.r]);}
 pts.push([A.x+A.w/2,A.z+b]);for(let k=1;k<=8;k++){const t=k/8*Math.PI/2;pts.push([A.x+a+Math.cos(t)*A.r,A.z+b+Math.sin(t)*A.r]);}pts.push([A.x-1.8,A.z+A.d/2]);return pts;}
let borderTrails:ReturnType<typeof parkPathLines>|null=null;
/** Where the plaza's border course may lie (its centreline point): off the walks, the trails, the gate walk, the south landing and the
 *  stadium plaza's paving (ROUND4-Q3: next to the south landing only the landing decides, so the border ends square on its sides). */
export function s2BorderKeep(x:number,z:number){const nearL=nearSouthLanding(x,z);
 if(x>FC_WALK.minX-.3&&x<FC_WALK.maxX+.3&&z>FC_WALK.minZ-.3&&z<FC_WALK.maxZ+.3)return false;if(onS2Walk(x,z,.5))return false;
 if(onSquareRows(x,z))return false;/* ROUND4-Q5: ends at the grass corner */if(nearL)return !onS2SouthLanding(x,z);
 if((borderTrails??=parkPathLines()).some(p=>segDistance(x,z,p)<TRAIL_WIDTH/2+.6))return false;return segDist(x,z,S2_GATE_WALK.path)>S2_GATE_WALK.half+.6;}
/** A polyline offset `d` m to its inside (the kerb line's inward side), MITRED at every vertex (no gap / overlap at a bend). */
export function s2Offset(pts:readonly (readonly [number,number])[],d:number):[number,number][]{const n=pts.length,nr=(i:number)=>{const [ax,az]=pts[i],[bx,bz]=pts[i+1],l=Math.hypot(bx-ax,bz-az)||1;return [-(bz-az)/l,(bx-ax)/l];};
 return pts.map((p,i)=>{let mx:number,mz:number;if(i===0)[mx,mz]=nr(0);else if(i===n-1)[mx,mz]=nr(n-2);else{const [ux,uz]=nr(i-1),[vx,vz]=nr(i),sx=ux+vx,sz=uz+vz,l=Math.hypot(sx,sz)||1,c=(sx*ux+sz*uz)/l;mx=sx/l/(c||1);mz=sz/l/(c||1);}return [p[0]+mx*d,p[1]+mz*d];});}
let kerbMemo:[number,number][]|null=null;
/** Inside the plaza's paving AND at least JOINT_IN m in from its kerb line (inside the border course's inner line): where joints may lie. */
export function plazaInner(x:number,z:number){const P=kerbMemo??=kerbLine();if(x<-205)return false;let inside=false;
 for(let i=0,j=P.length-1;i<P.length;j=i++){const [xi,zi]=P[i],[xj,zj]=P[j];if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;}if(!inside)return false;
 return segDist(x,z,P)>=JOINT_IN;}
/** ROUND3-R3: a joint rect cut to the parts that lie wholly in plazaInner (along its axis, ends refined to 1 cm). */
export function clipJoint(r:{x0:number;x1:number;z0:number;z1:number},ok:(x:number,z:number)=>boolean=plazaInner){const alongX=r.x1-r.x0>r.z1-r.z0,c=alongX?(r.z0+r.z1)/2:(r.x0+r.x1)/2,h=alongX?(r.z1-r.z0)/2:(r.x1-r.x0)/2,a0=alongX?r.x0:r.z0,a1=alongX?r.x1:r.z1;
 const good=(a:number)=>{const x=alongX?a:c,z=alongX?c:a;return alongX?ok(x,z-h)&&ok(x,z+h):ok(x-h,z)&&ok(x+h,z);};
 const edge=(lo:number,hi:number)=>{/* lo good, hi bad */for(let k=0;k<12;k++){const m=(lo+hi)/2;if(good(m))lo=m;else hi=m;}return lo;};
 const out:typeof r[]=[];const st=.25;let run:number|null=null,prev=a0;
 for(let a=a0;;a=Math.min(a1,a+st)){const g=good(a);if(g&&run===null)run=a===a0?a0:edge(a,prev);if(!g&&run!==null){const e=edge(prev,a);if(e-run>.3)out.push(alongX?{...r,x0:run,x1:e}:{...r,z0:run,z1:e});run=null;}prev=a;if(a>=a1)break;}
 if(run!==null&&a1-run>.3)out.push(alongX?{...r,x0:run,x1:a1}:{...r,z0:run,z1:a1});return out;}

export function s2LandscapePlan():LandscapePlan{
 const F=S2_FORECOURT,C=LAND_C,Y=LAND_Y,plan:LandscapePlan={trees:[],flats:[],hedges:[],planters:[],benches:[],lamps:[],shrubs:[],palmSpots:[],kerb:[],border:[],walk:[],walkSkip:[]};
 const flat=(x0:number,x1:number,z0:number,z1:number,c:string,y:number,zone:string)=>plan.flats.push({x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,c,y,zone});
 const tree=(x:number,z:number,s:number,zone:string,kind:'broad'|'pine'='broad')=>{if(!s2KeepClear(x,z,.6*s))plan.trees.push({x,z,s,kind,zone});};
 // ---- 2. THE FORECOURT -------------------------------------------------------------------------------------------------------------
 // joints every 5 m (a paving grid on the apron), the central walk with darker edges, the shop walk along the facade
 /* stadium-ground2 (owner: the paved pits read raised): the pits lie in the paving (LAND_Y.pit 12 mm over the apron, under the joint
    level), so every joint line stops at the pit's rim (cut round each forecourt-row pit, + 0.12 m) */
 const rowPits:[number,number][]=[];for(const r of PLAZA_GROVE.rows)for(const x of PLAZA_GROVE.xs)if(!s2KeepClear(x,r.z,.6*PLAZA_GROVE.s))rowPits.push([x,r.z]);/* ROUND4-Q7: the grove */
 if(S2_COURT_ON)for(const [x,z] of S2_COURT.trees)if(!s2KeepClear(x,z,.6*1.55))rowPits.push([x,z]);/* ROUND3-R3: the court trees' pits cut the joints too */
 const jointRuns=(c:number,a0:number,a1:number,acrossX:boolean)=>{const cuts:[number,number][]=[];for(const [px,pz] of rowPits){const d=Math.abs((acrossX?px:pz)-c);if(d<PIT_OUT+.07){const m=acrossX?pz:px;cuts.push([m-PIT_OUT,m+PIT_OUT]);}/* ROUND3-R3: square pits */}
  cuts.sort((p,q)=>p[0]-q[0]);const out:[number,number][]=[];let at=a0;for(const [u0,u1] of cuts){if(u0>at)out.push([at,Math.min(u0,a1)]);at=Math.max(at,u1);}if(at<a1)out.push([at,a1]);return out.filter(([u0,u1])=>u1-u0>.05);};
 for(let x=F.minX+5;x<F.maxX-.1;x+=5)for(const [z0,z1] of jointRuns(x,F.minZ,F.maxZ,true))flat(x-.07,x+.07,z0,z1,C.joint,Y.joint,'forecourt-joint');
 for(let z=F.minZ+5;z<F.maxZ-.1;z+=5)for(const [x0,x1] of jointRuns(z,F.minX,F.maxX,false))flat(x0,x1,z-.07,z+.07,C.joint,Y.joint,'forecourt-joint');
 /* ROUND4-Q3 (audit #9 EL-04 / TD-plaza-3: "two sets of cross lines, one half drawn"): the baked 6 m cross bands (they lay at the walk's own
    height: 39 coplanar pairs) are gone: the dress's joints are the walk's one line set. The paving and edges stop on the stadium plaza's
    west band (S2_INLAY.walkEnd: they ran on 9 m over the plaza's own paving, 13 mm over it) */
 const Wk=FC_WALK,Sh=FC_SHOP_WALK,wEnd=S2_INLAY.walkEnd;flat(Wk.minX,wEnd,Wk.minZ,Wk.maxZ,C.walk,Y.walk,'central-walk');
 for(const z of [Wk.minZ,Wk.maxZ])flat(Wk.minX,wEnd,z-.3,z+.3,C.walkEdge,Y.edge,'central-walk-edge');
 flat(Sh.minX,Sh.maxX,Sh.minZ,Wk.minZ,C.walk,Y.walk,'shop-walk');flat(Sh.minX,Sh.maxX,Wk.maxZ,Sh.maxZ,C.walk,Y.walk,'shop-walk');
 for(const [z0,z1] of [[Sh.minZ,Wk.minZ],[Wk.maxZ,Sh.maxZ]])flat(Sh.maxX-.25,Sh.maxX+.25,z0,z1,C.walkEdge,Y.edge,'shop-walk-edge');// the plaza-side edge (the facade is the other)
 // tree rows along both long edges (x: 8 m rhythm), each in a paved pit
 /* ROUND4-Q7: THE PLAZA GROVE (PLAZA_GROVE; zone kept 'forecourt-row' = a paved pit), a bench pair's place on each south row's middle gap */
 for(const r of PLAZA_GROVE.rows)for(const x of PLAZA_GROVE.xs)if(!s2KeepClear(x,r.z,.6*PLAZA_GROVE.s))plan.trees.push({x,z:r.z,s:PLAZA_GROVE.s,kind:'broad',zone:'forecourt-row',sp:r.sp,even:true});
 plan.benches.push({x:PLAZA_GROVE.benchX,z:24,face:'N'},{x:PLAZA_GROVE.benchX,z:-36,face:'S'});
 if(S2_COURT_ON)for(const [x,z] of S2_COURT.trees)tree(x,z,1.55,'court');/* ROUND3-R3: round the 5-a-side court, the forecourt row's tree + paved pit */
 // the shops' setting (stadium-shape): per bay a bench pair facing the shop window (west) just off the shop walk, a planter between
 // them and one at the bay's far end: all east of the 6 m strip in front of the bay (S2_SHOP_STRIPS) and the walk's edge
 for(const [,wz] of S2_WALKUPS){const far=wz<S2_STADIUM.z?-1:1;
  plan.planters.push({x:-195.5,z:wz,zone:'store'},{x:-196,z:wz+far*11.5,zone:'store'});
  for(const dz of [-6,6])plan.benches.push({x:-195.5,z:wz+dz,face:'W'});}
 // planters either side of the Main Entrance's mouth; lamps along the central walk (the -189 pair marks where the shop walk branches off it)
 for(const z of [Wk.minZ-4.4,Wk.maxZ+4.4])plan.planters.push({x:-196.5,z,zone:'entrance'});// clear of the 4 m walk round the bowl (x -201) and the shop walk (stadium-shape: -198.4 -> -197.9)
 for(const x of [-189,-145])for(const z of [Wk.minZ-2.1,Wk.maxZ+2.1])/* 4 (a lamp post is ~500 triangles with its far twin: Dec 10 measure) */if(!s2KeepClear(x,z,.3))plan.lamps.push({x,z,zone:'forecourt'});
 for(const [x,z,zone] of N3_LAMPS)if(!s2KeepClear(x,z,.3))plan.lamps.push({x,z,zone});/* night-n3 */
 // ---- 3. THE SURROUNDINGS ------------------------------------------------------------------------------------------------------------
 // stadium-ground2: the perimeter hedges that hugged the walls stood in the new perimeter walk's width: gone (plan.hedges stays empty);
 // the walk's outer edge is planted instead (low shrubs, below), so the planting is outside the walk all the way round
 // the ring of trees between the bowl and the terrace's edge (west strip x -387..-370, north z -175..-156, south z 49..63)
 const f=s2Footprint();
 for(let z=f.minZ+6;z<=f.maxZ-4;z+=19)if(!s2KeepClear(-378.5,z,.6))/* the old spot's keep-clear: no new tree by the West Gate */tree(-380.5/* polish2-merge: 2 m further out (was -378.5): the wall-walk camera passed through their crowns */,z,1,'ring-west',Math.abs(z+100)<20?'pine':'broad');
 for(let x=f.minX+12;x<=f.maxX-6;x+=19)tree(x,-165.8,1.05,'ring-north',(Math.round(x/15)%3===0)?'pine':'broad');
 for(let x=f.minX+14;x<=f.maxX-6;x+=24)tree(x,57.6/* stadium-ground2: 3 m off the perimeter walk's edge (z 54.6; was 55.6) */,.85,'ring-south');
 // groves at the open corners east of the bowl (few, larger trees; the builder drops any that miss the terrace or touch a collider)
 for(const [x,z,s] of [[-180,-166,1.3],[-168,-170,1.2],[-157,-163,1.35],[-188,-152,1.15],[-139,-167,1.25],[-131,-155,1.2],
  [-189,56,1.2],[-174,55,1.05],[-140,48,1.25],[-131,40,1.15]] as const)tree(x,z,s,'grove');// stadium-plaza: the two west ones step off the pond-stair walk (x -182)
 // the West station walk: a paved strip on the terrace (stair top -> gate), low shrubs lining both sides, two lamps at the stair top
 {/* stadium-ground2: the stair-top -> gate strip is the West Gate's apron of the perimeter walk now (perimeterWalk.ts: it reaches the stair
     top): its own lighter strip is not laid (it lay over the apron as a second kind of paving) */
  /* stadium-merge2 (owner view): the low shrubs that lined this walk read as small pyramids close up (hedgeClump): dropped (no new kind) */
  for(const sg of [-1,1])plan.lamps.push({x:-380.5,z:-42+sg*4.7,zone:'stair-top'});}
 // the new shore: palm spots every 24 m (the builder finds the sand line and keeps clear of the track, crossings and fishing spots)
 for(let z=-176;z<=124;z+=24)plan.palmSpots.push({z,h:5.6+((z+176)/24%3)*.6});
 // the forecourt paving's edge (the old apron's east half): a kerb round it and low shrubs on the grass side (the builder skips trails)
 {const A={x:-205,z:S2_STADIUM.z/* stadium-plaza: the apron moved onto the entrance axis (westParkLayout BOWL_APRON) */,w:145,d:185,r:42.5},a=A.w/2-A.r,b=A.d/2-A.r,pts:[number,number][]=[[A.x,A.z-A.d/2],[A.x+a,A.z-A.d/2]];
  for(let k=1;k<=8;k++){const t=-Math.PI/2+k/8*Math.PI/2;pts.push([A.x+a+Math.cos(t)*A.r,A.z-b+Math.sin(t)*A.r]);}
  pts.push([A.x+A.w/2,A.z+b]);for(let k=1;k<=8;k++){const t=k/8*Math.PI/2;pts.push([A.x+a+Math.cos(t)*A.r,A.z+b+Math.sin(t)*A.r]);}pts.push([A.x,A.z+A.d/2]);
  for(let i=0;i+1<pts.length;i++)plan.kerb.push({a:pts[i],b:pts[i+1],zone:'apron-kerb'});
  /* ROUND3-R3 (owner: the border's stripes, its stub, the gaps at its bends): ONE continuous border course along the kerb line, mitred at
     every bend (s2Offset), sampled every PLAZA_BORDER.step m and broken only where a walk / trail / the gate walk crosses it (no
     global-tile gap: that tile's land is a west pack); each run = consecutive centreline segments (zone 'plaza-border:<run>') */
  {const B=PLAZA_BORDER,line=kerbLine(),cl=s2Offset(line,B.in),keep=s2BorderKeep;
   const smp:[number,number][]=[];for(let i=0;i+1<cl.length;i++){const [ax,az]=cl[i],[bx,bz]=cl[i+1],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/B.step));for(let k=0;k<n;k++)smp.push([ax+(bx-ax)*k/n,az+(bz-az)*k/n]);}smp.push(cl[cl.length-1]);
   let run:[number,number][]=[],id=0;const flush=()=>{if(run.length>1){for(let i=0;i+1<run.length;i++)plan.border.push({a:run[i],b:run[i+1],zone:'plaza-border:'+id});id++;}run=[];};
   /* ROUND4-Q3 (audit EL-03: "the border course ends in a chopped stub"): a run ends EXACTLY where it meets a walk / trail / landing / the
      stadium plaza (the boundary found to 1 cm between the two samples), not at the last 4 m sample before it */
   const cut=(p:[number,number],q:[number,number])=>{let lo=0,hi=1;const at=(t:number):[number,number]=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],pk=keep(p[0],p[1]);for(let k=0;k<12;k++){const m=(lo+hi)/2,mm=at(m);if(keep(mm[0],mm[1])===pk)lo=m;else hi=m;}return at(pk?lo:hi);};
   let prev:[number,number]|null=null;for(const q of smp){const k=keep(q[0],q[1]);if(prev&&k!==keep(prev[0],prev[1])){const b=cut(prev,q);if(k)run.push(b);else{run.push(b);flush();}}if(k)run.push(q);else flush();prev=q;}flush();}}
  for(const r of s2PlazaJointsRest())flat(r.x0,r.x1,r.z0,r.z1,PLAZA_JOINT.c,PLAZA_JOINT.y,'plaza-joint');
 // stadium-ground2: THE PERIMETER WALK (perimeterWalk.ts) round the whole outer wall; on the east side the shop walk (FC_SHOP_WALK) already
 // paves the facade's foot, so the walk is laid north and south of it only (flush: same paving, edge and line). Its planting: low shrubs
 // (no collider) 1.6 m outside the walk's outer edge every ~12 m all the way round (was: hedges against the walls + shrubs round the corners),
 // open at trails, gate aprons and every other keep-clear
 {const Sh=FC_SHOP_WALK,br:[number,number][]=[[-205,Sh.minZ],[-205,Sh.maxZ]];plan.walk=s2WalkStrip(br);const at=(z:number)=>plan.walk.find(p=>Math.abs(p.x+205)<.2&&Math.abs(p.z-z)<.05&&Math.abs(p.nx-1)<1e-6)!.s;
  const s0=at(Sh.maxZ),s1=at(Sh.minZ);plan.walkSkip.push([Math.min(s0,s1),Math.max(s0,s1)]);
  let last=-1e9;for(const p of s2WalkStrip(br,true)/* polish2-P3: the drawn strip is coarse on the straights; planting keeps the 3 m sampling */){if(p.s-last<12)continue;const o=p.out+S2_WALK.edge+1.35,x=p.x+p.nx*o,z=p.z+p.nz*o;if(plan.walkSkip.some(([a,b])=>p.s>a-1&&p.s<b+1))continue;
   if(s2KeepClear(x,z,.6))continue;if(NW_GROUPS.skipShrub(p))continue;if(onApron(x,z,.3))continue;/* ROUND3-R3 (A-02 / A-20: loose shrubs on the plaza's open paving read as litter): none on the apron */last=p.s;plan.shrubs.push({x,z,zone:'walk-edge'});}}
 // polish2-P3 (audit A3, "the back of the stadium looks like the back of a model"): the NORTH and WEST straights' planting in GROUPS: the
 // ring row's trees in pairs (a second, smaller tree behind every other one), clipped hedge blocks in the gaps, a bench pair facing the
 // sea in the north's middle gap (its view kept open); the walk-edge shrubs on those two straights give way to them (they paid for it)
 {const G=NW_GROUPS;
  for(let x=f.minX+12,i=0;x<=f.maxX-6;x+=19,i++){if(i%2)tree(x+G.pair.dx,G.pair.zN,G.pair.s,'north-pair','broad');
   if(i&&G.northHedgeGaps.includes(i-1))plan.hedges.push({x:x-9.5,z:G.hedgeN,w:G.hedge.len,d:G.hedge.depth,zone:'north-hedge'});
   if(i-1===G.benchGap)for(const dx of [-2.6,2.6])plan.benches.push({x:x-9.5+dx,z:G.hedgeN,face:'N'});}
  const zs:number[]=[];for(let z=f.minZ+6;z<=f.maxZ-4;z+=19)zs.push(z);
  zs.forEach((z,i)=>{if(i%2&&!s2KeepClear(-378.5,z,.6))tree(G.pair.xW,z+G.pair.dz,G.pair.s,'west-pair','broad');
   if(i+1<zs.length&&G.westHedgeGaps.includes(i))plan.hedges.push({x:G.hedgeW,z:(z+zs[i+1])/2,w:G.hedge.depth,d:G.hedge.len,zone:'west-hedge'});});
  plan.hedges=plan.hedges.filter(h=>{const lx=h.w>h.d,L=Math.max(h.w,h.d)/2,r=Math.min(h.w,h.d)/2;return [-1,0,1].every(k=>!s2KeepClear(h.x+(lx?k*L:0),h.z+(lx?0:k*L),r));});}
 return plan;}
/** ROUND3-R3 (owner Dec 12: "the joint lines stop short of each trunk in broken dashes", "lines are going into the grass"): THE plaza's
 *  joint grid, ONE function for the whole plaza (the forecourt, the globe's square, the rest: was three pieces that met with gaps),
 *  drawn by the dress (runtime, 0 draws). Every 5 m line (the forecourt's rhythm) is cut to the paving inside the border course's inner
 *  line (plazaInner) and off the walks, the plinth + kiosks, the trails, the court; at a paved tree it stops ON the pit's frame (square).
 *  Ends are refined to 1 cm (clipJoint). Rects in world x / z. */
let jointMemo:{x0:number;x1:number;z0:number;z1:number}[]|null=null;
export function s2PlazaJoints(){if(jointMemo)return jointMemo;const g=s2PlazaJoints__steps();let r=g.next();while(!r.done)r=g.next();return r.value;}
/** calm-start (Dec 26 2026): the browser's build takes them from a table (plazaJoints.ts, made by scripts/gen-plaza-joints.cjs): the ends' search cost 258 ms of small steps on a slow phone, in every visit's first
 *  seconds. Node (the bakes, the tests) computes them as before, and tests/stadium2-joints-baked.cjs compares the two. */
export function s2PlazaJointsFrom(t:readonly number[]){if(!jointMemo){jointMemo=[];for(let i=0;i+3<t.length;i+=4)jointMemo.push({x0:t[i],x1:t[i+1],z0:t[i+2],z1:t[i+3]});}}
/** night-E (BUILD 2 measured: this first, memoised call was ONE ~100 ms step of the deferred bowl build on WebKit, the only task > 50 ms
 *  after control): the same grid as a generator, a yield between the joint lines (W2b's rule: the steps only gain yields; the output is
 *  the same, s2PlazaJoints drains it; dress.ts yield*s it inside s2Dress__steps). */
export function* s2PlazaJoints__steps():Generator<void,{x0:number;x1:number;z0:number;z1:number}[],unknown>{if(jointMemo)return jointMemo;const F=S2_FORECOURT,h=PLAZA_JOINT.w/2,G=globePlace(),trails=parkPathLines(),K=S2_COURT.keep,P=kerbLine(),plan=s2LandscapePlan();
 const pits=[...plan.trees.filter(t=>t.zone==='forecourt-row'||t.zone==='court')/* ROUND4-Q7: the globe's frame arc is not planted (the grove's north row) */],O=PIT_OUT,W={...FC_WALK,maxX:S2_INLAY.walkEnd},S=FC_SHOP_WALK;
 /* ROUND4-Q3 (T3: every line ends on an edge): the walks' edge bands are 0.3 / 0.25 m wide: the joints end 0.1 m UNDER them (was 0.3 m
    out: on the band's outer line, or 5 cm short of it) */
 const KB=S2_COURT,bo=KB.border-.1,NO={x0:0,x1:0,z0:0,z1:0},CB=!S2_COURT_ON?NO:{x0:KB.x-KB.w/2-bo,x1:KB.x+KB.w/2+bo,z0:KB.z-KB.d/2-bo,z1:KB.z+KB.d/2+bo},SE=!S2_COURT_ON?NO:{x0:KB.seats.x0,x1:KB.seats.x1,z0:KB.seats.z0,z1:KB.seats.z1};
 const ok=(x:number,z:number)=>(plazaInner(x,z)||inSquareSlab(x,z))&&!(x>W.minX-.2&&x<W.maxX+.2&&z>W.minZ-.2&&z<W.maxZ+.2)&&!(x>S.minX-.15&&x<S.maxX+.15&&z>S.minZ-.15&&z<S.maxZ+.15)
  &&!(x>CB.x0&&x<CB.x1&&z>CB.z0&&z<CB.z1)&&!(x>SE.x0&&x<SE.x1&&z>SE.z0&&z<SE.z1)/* ROUND4-Q3: they end ON the court's border course (10 cm under its outer line) and on the step seats' faces */
  &&!onS2Inlay(x,z)/* ROUND4-Q5: they end ON the brick's edge (the brick lies under the joints' level: no run-under) */&&!onS2SouthLanding(x,z,-.1)&&pits.every(t=>Math.max(Math.abs(x-t.x),Math.abs(z-t.z))>=O-h-.005)/* a line's edges: it ends ON the frame (and a line grazing the frame is not cut) */&&Math.hypot(x-G.x,z-G.z)>G.R+.4&&G.kiosks.every(k=>Math.hypot(x-k.x,z-k.z)>1.1)/* the kiosk body (1.8 x 0.5) + 10 cm */
  &&!onS2Walk(x,z,S2_WALK.edge-.1)&&(nearSouthLanding(x,z)/* ROUND4-Q3: there the landing decides */||!trails.some(t=>segDistance(x,z,t)<TRAIL_WIDTH/2+.3));
 let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const [x,z] of P){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}x0=Math.max(x0,-205);
 const out:{x0:number;x1:number;z0:number;z1:number}[]=[];
 yield;for(let x=F.minX+5*Math.ceil((x0-F.minX)/5);x<x1;x+=5){out.push(...clipJoint({x0:x-h,x1:x+h,z0,z1},ok));yield;}
 for(let z=F.minZ+5*Math.ceil((z0-F.minZ)/5);z<z1;z+=5){out.push(...clipJoint({x0,x1,z0:z-h,z1:z+h},ok));yield;}
 return jointMemo=out.filter(r=>Math.max(r.x1-r.x0,r.z1-r.z0)>=1.5/* ROUND4-Q3 (audit: a < 1.5 m stub by the globe ring): no piece shorter than 1.5 m */);}
/** night-n3's baked "rest" joints: ROUND3-R3: none (s2PlazaJoints draws the whole plaza's grid in one piece). */
export function s2PlazaJointsRest():{x0:number;x1:number;z0:number;z1:number}[]{return [];}
/** polish2-P3: the north + west straights' groups (see s2LandscapePlan): the pair trees' offsets and scale, the hedge blocks (4.5 x 0.9 m,
 *  their near face 1.85 m outside the walk's edge band), the gaps between the ring row's trees that carry a hedge (index from the row's
 *  first tree), the north gap that keeps the sea view and a bench pair. */
export const NW_GROUPS={pair:{dx:4.5,zN:-170,xW:-383.5/* polish2-merge: with the ring row (was -381) */,dz:6,s:.85},hedge:{len:4.5,depth:.9},hedgeN:-164.55,hedgeW:-378.85/* polish2-merge: 0.9 m further out: clear of the wall-walk camera's track (2 m outside the walk's outer edge + the block's half depth + 0.5) */,northHedgeGaps:[0,1,2,4,5,6] as readonly number[],benchGap:3,westHedgeGaps:[0,1,2,4,6,7] as readonly number[],
 /** a walk-edge shrub on the north / west straight (not round a corner): the groups replace it */
 skipShrub:(p:{nx:number;nz:number})=>p.nz<-.999||p.nx<-.999} as const;

/** The bowl's centre (tests: the ring is measured from it). */
export const S2_LAND_CENTRE={x:S2_STADIUM.x,z:S2_STADIUM.z} as const;

// ---- WEEK-W4 (audit fix 5 / C-01, Dec 14 2026: "nothing at child height says where to go: the name board is 20 m up and off screen in the
// game camera; 60 x 45 m panels of blank paving"): WAYFINDING PAINT on the paving. Words + arrows inlaid in a dark stone of the paving's
// own family (S2_WAYFIND.c), one level over the joints, drawn by the bowl's DRESS (runtime: 0 draws, 0 materials, nothing baked in a pack):
// dress.ts pushes s2WayfindParts() as 'outer' meshes (one line there). The letters are a 5 x 7 block font; each pixel 0.15 m across x 0.32 m
// along the view (the fixed follow camera looks down ~32 deg: the 2.24 m letter reads ~1.2 m tall on screen, 16-30 px on the phone profile);
// they read upright from the fixed camera (baseline along +x, up = -z: the camera's view runs 26 deg off -z). Cells are 1 m (0.75 m letter
// + 0.25 m gap) and every line starts 0.125 m past a 5 m joint, so every joint falls in a gap between two letters (never through one);
// each line's 2.24 m band lies 0.2 / 0.16 m inside its panel row. Arrows point at their target in the world (a rotated arrow inside its 2-cell box).
// Football (AGENTS.md): the south plaza's open centre carries a pitch's CENTRE CIRCLE at its true size (r 9.15 m) and centre spot, inlaid
// in the same stone, with "9.15 M" on its radius: the benches of the south rows already face it. Pinned by tests/stadium2-wayfinding.cjs.
/** y2-arrival (owner Dec 15 2026: "let's remove the text that's on the ground outside of the stadium"): false = no painted ground words
 *  (GLOBE / TRAINS / BEACH / CLUB SHOP / ENTRANCE / STORE / STADIUM, their arrows, the circle's "9.15 M"); the centre circle, its spot and
 *  radius stay. true brings them back as week-W4 built them. */
export const S2_GROUND_WORDS:boolean=false;
export const S2_WAYFIND={c:'#7a6648',px:.15,pz:.32,cell:1,glyph:.75,band:2.24,lift:.02,rows:[.2,2.6] as readonly number[]} as const;
/** 5 x 7, row 0 = the top (north). */
const WF_FONT:Readonly<Record<string,string>>={
 A:'.###.#...##...#######...##...##...#',B:'####.#...##...#####.#...##...#####.',C:'.#####....#....#....#....#.....####',D:'####.#...##...##...##...##...#####.',
 E:'######....#....####.#....#....#####',G:'.#####....#....#..###...##...#.####',H:'#...##...##...#######...##...##...#',I:'#####..#....#....#....#....#..#####',
 L:'#....#....#....#....#....#....#####',M:'#...###.###.#.##...##...##...##...#',N:'#...###..##.#.##..###...##...##...#',O:'.###.#...##...##...##...##...#.###.',
 P:'####.#...##...#####.#....#....#....',R:'####.#...##...#####.#.#..#..#.#...#',S:'.#####....#.....###.....#....#####.',T:'#####..#....#....#....#....#....#..',
 U:'#...##...##...##...##...##...#.###.',Y:'#...##...#.#.#...#....#....#....#..',
 '1':'..#...##....#....#....#....#...###.','5':'######....####.....#....##...#.###.','9':'.###.#...##...#.####....#....#.###.','.':'..............................##...'};
/** A glyph's rectangles (col, row, w, h in pixels): runs per row, merged down while the run repeats (shuttleBuild.ts glyphRects' rule). */
export function wfRects(g:string):[number,number,number,number][]{const out:[number,number,number,number][]=[],used=new Set<number>(),on=(c:number,r:number)=>g[r*5+c]==='#';
 for(let r=0;r<7;r++)for(let c=0;c<5;c++){if(!on(c,r)||used.has(r*5+c))continue;let w=1;while(c+w<5&&on(c+w,r)&&!used.has(r*5+c+w))w++;
  let h=1;grow:while(r+h<7){for(let k=0;k<w;k++)if(!on(c+k,r+h)||used.has((r+h)*5+c+k))break grow;if(c+w<5&&on(c+w,r+h)&&!on(c+w,r))break;if(c>0&&on(c-1,r+h)&&!on(c-1,r))break;h++;}
  for(let i=0;i<w;i++)for(let j=0;j<h;j++)used.add((r+j)*5+c+i);out.push([c,r,w,h]);}
 return out;}
/** The signs: `x0` a 5 m joint's x (the line's cells start 0.125 m past it), `zj` the joint z of its panel row, `half` 0 / 1 = the row's north
 *  / south line, `to` the arrow's target (x, z) (its 2-cell box after one blank cell, kept inside one panel), `on` the paving it lies on. */
export type WFSign={id:string;text:string;x0:number;zj:number;half:0|1;to?:readonly [number,number];on:'plaza'|'square'};
/** Where they point: the Main Entrance's mouth, the Club Shop / Matchday Store walk-ups, the World Globe, the Kick-about Sands halt (the
 *  north footpath's end), the north beach (the Gate A trail's sand end), the bowl (from the square). */
export const WF_TO={entrance:[-205,-53.5],clubShop:[-203.7,-87.5],matchday:[-203.7,-19.5],globe:[-164,-106],trains:[-99.5,-199],beach:[-152,-200],stadium:[-205,-53.5]} as const;
export const S2_WAYFIND_SIGNS:readonly WFSign[]=[
 // the arrival block (the player lands at (-184, -95) facing the facade): two lines a panel row, north first, from the joint x -195
 {id:'globe',text:'GLOBE',x0:-195,zj:-108.5,half:0,to:WF_TO.globe,on:'plaza'},{id:'trains',text:'TRAINS',x0:-195,zj:-108.5,half:1,to:WF_TO.trains,on:'plaza'},
 {id:'beach',text:'BEACH',x0:-195,zj:-103.5,half:0,to:WF_TO.beach,on:'plaza'},{id:'club-shop',text:'CLUB SHOP',x0:-195,zj:-103.5,half:1,to:WF_TO.clubShop,on:'plaza'},
 {id:'entrance',text:'ENTRANCE',x0:-190,zj:-98.5,half:0,to:WF_TO.entrance,on:'plaza'},
 // south of the central walk, out of the Main Entrance: the Matchday Store's bay (z -32.5 .. -6.5)
 {id:'store',text:'STORE',x0:-195,zj:-43.5,half:0,to:WF_TO.matchday,on:'plaza'},
 // the east square, where the town street's walkers step onto the brick (x -100 .. -90, south of the axis)
 {id:'stadium',text:'STADIUM',x0:-100,zj:-53.5,half:0,to:WF_TO.stadium,on:'square'}];
/** The centre circle (football: a pitch's centre circle is 9.15 m round the spot: no opponent inside it at kick-off). */
export const S2_CENTRE_CIRCLE={x:-167.5,z:-6,r:9.15,line:.14,segs:32,spot:.28,label:'9.15 M',labelX0:-175,labelZ:-3.2} as const;
/** The brick square's top over the datum (shuttleBuild.ts PAVE_TOP), the plaza joints' level (PLAZA_JOINT.y). */
/* night-B: the square's paint lies over the town chunk's pale strip at x -100..-97 (up to ~20 mm over the brick): +35 mm so it clears it by >= 15 mm (flat-stack T2) */
const WF_LEVEL={plaza:PLAZA_JOINT.y,square:-.0175+.035} as const;
export type WFBox={id:string;x0:number;x1:number;z0:number;z1:number;on:'plaza'|'square';kind:'glyph'|'arrow'|'circle'};
/** Plan-view triangles (x, z), CCW from above, and the boxes they lie in (tests). */
export function s2Wayfinding(){const W=S2_WAYFIND,tris:{t:[number,number][];on:'plaza'|'square'}[]=[],boxes:WFBox[]=[];
 const quad=(a:[number,number],b:[number,number],c:[number,number],d:[number,number],on:'plaza'|'square')=>{tri(a,b,c,on);tri(a,c,d,on);};
 function tri(a:[number,number],b:[number,number],c:[number,number],on:'plaza'|'square'){const cy=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);tris.push({t:cy>=0?[a,b,c]:[a,c,b],on});}
 const text=(s:string,x0:number,zTop:number,on:'plaza'|'square',id:string)=>{let k=0;for(const ch of s){if(ch!==' '){const g=WF_FONT[ch];if(!g)throw new Error('wayfinding: no glyph '+ch);
   const X=x0+k*W.cell+(W.cell-W.glyph)/2;for(const [c,r,w,h] of wfRects(g)){const a=X+c*W.px,b=X+(c+w)*W.px,z0=zTop+r*W.pz,z1=zTop+(r+h)*W.pz;quad([a,z0],[a,z1],[b,z1],[b,z0],on);}
   boxes.push({id,x0:X,x1:X+W.glyph,z0:zTop,z1:zTop+W.band,on,kind:'glyph'});}k++;}return k;};
 if(S2_GROUND_WORDS)for(const s of S2_WAYFIND_SIGNS){const zTop=s.zj+W.rows[s.half];let n=text(s.text,s.x0,zTop,s.on,s.id);
  if(s.to){let a=n+1;if((a+1)%5===0)a++;const bx0=s.x0+a*W.cell+(W.cell-W.glyph)/2,bx1=s.x0+(a+1)*W.cell+(W.cell+W.glyph)/2,cx=(bx0+bx1)/2,cz=zTop+W.band/2;
   const dx=s.to[0]-cx,dz=s.to[1]-cz,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l,P=(u:number,v:number):[number,number]=>[cx+ux*u-uz*v,cz+uz*u+ux*v];
   quad(P(-.8,-.15),P(.12,-.15),P(.12,.15),P(-.8,.15),s.on);tri(P(.12,-.52),P(.82,0),P(.12,.52),s.on);boxes.push({id:s.id,x0:bx0,x1:bx1,z0:zTop,z1:zTop+W.band,on:s.on,kind:'arrow'});}}
 {const C=S2_CENTRE_CIRCLE,h=C.line/2;for(let i=0;i<C.segs;i++){const a=i/C.segs*Math.PI*2,b=(i+1)/C.segs*Math.PI*2,p=(r:number,t:number):[number,number]=>[C.x+Math.cos(t)*r,C.z+Math.sin(t)*r];quad(p(C.r-h,a),p(C.r+h,a),p(C.r+h,b),p(C.r-h,b),'plaza');}
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2,b=(i+1)/8*Math.PI*2;tri([C.x,C.z],[C.x+Math.cos(a)*C.spot,C.z+Math.sin(a)*C.spot],[C.x+Math.cos(b)*C.spot,C.z+Math.sin(b)*C.spot],'plaza');}
  /* the radius west from the spot to the ring, "9.15 M" under it in the next panel row (its cells from the joint x -175: the joint x -170
     in a gap), inside the ring */quad([C.x-C.r+h,C.z-h],[C.x-C.spot-.3,C.z-h],[C.x-C.spot-.3,C.z+h],[C.x-C.r+h,C.z+h],'plaza');
  if(S2_GROUND_WORDS)text(C.label,C.labelX0,C.labelZ,'plaza','circle-label');
  boxes.push({id:'circle',x0:C.x-C.r-h,x1:C.x+C.r+h,z0:C.z-C.r-h,z1:C.z+C.r+h,on:'plaza',kind:'circle'});}
 return {tris,boxes};}
/** The dress's parts: absolute world triangles (x, y, z) per paint, y = the ground + the paving's level + lift (circle: + 2 lifts: over the joints it crosses). */
export function s2WayfindParts(ground:(x:number,z:number)=>number):{c:string;pos:number[]}[]{const {tris}=s2Wayfinding(),pos:number[]=[];
 for(const {t,on} of tris){const cx=(t[0][0]+t[1][0]+t[2][0])/3,cz=(t[0][1]+t[1][1]+t[2][1])/3,inC=Math.hypot(cx-S2_CENTRE_CIRCLE.x,cz-S2_CENTRE_CIRCLE.z)<S2_CENTRE_CIRCLE.r+1;
  const y=ground(cx,cz)+WF_LEVEL[on]+S2_WAYFIND.lift*(inC?2:1);for(const p of t)pos.push(p[0],y,p[1]);}
 return [{c:S2_WAYFIND.c,pos}];}

// ---- WEEK-W4 (known open since ROUND4-Q7: "two west rail crossings with no path"; audit C5-west-1 park-north / park-south): the Island Line's
// two footpath decks below the terrace wall ('west-beach' 3 m, 'park-west-trail' 9.6 m skewed: trainTrack.ts S2_CROSSINGS) had a deck and
// no path. A path leaves each END of West station's platform (the station is the walk hub below the wall: the ramp / stair to the West
// Gate), runs along the lower lawn clear of the line and turns onto the deck's own path line (the line the deck's posts are set for:
// 'west-beach' square across, 'park-west-trail' at its skew), straight over the deck to its far foot and on to the sand (`sand` m past the
// track's centre). `w` 2.6 m: inside the 3 m deck with its posts clear (a 4.5 m trail does not fit: ROUND4-Q7). Laid as LAND (baked, the west
// tiles' batches: t-4 / t-5 packs, none in the square or global set), in the trails' gravel at the trails' level (westPark.ts PATH_C, -0.045,
// + 3 cm on raised ground), draped per vertex, off the deck's sloped top (the path stops at each deck foot, 2 m off the track's centre,
// and carries on past it). Pinned by tests/stadium2-path-ends.cjs 6-8.
export const S2_WEST_PATHS={w:2.6,c:'#eddfbb',foot:2/* trainLayout XING_FOOT */,sand:6.5,step:2.5,
 routes:[{id:'west-beach',start:[-399.3,-57.85],dir0:[0,-1],deck:[-403.51,-95.01],line:[1,0],lead:6,b:16,c:7},
  {id:'park-west-trail',start:[-399.3,-37.79],dir0:[0,1],deck:[-402.02,5],line:[.5429,-.8398],lead:8.8,b:12,c:8}] as readonly {id:string;start:readonly [number,number];dir0:readonly [number,number];deck:readonly [number,number];
  /** the deck's path line, unit, pointing away from the beach (inland) */line:readonly [number,number];/** m along the line from the deck's centre to the curve's end (the straight's start) */lead:number;b:number;c:number}[]} as const;
/** Each west path as a centreline (x, z) from the platform's end to the sand, and the s-ranges (m along) where it is ON the deck (not drawn). */
export function s2WestPaths(){const P=S2_WEST_PATHS;return P.routes.map(r=>{const [lx,lz]=r.line,end:[number,number]=[r.deck[0]+lx*r.lead,r.deck[1]+lz*r.lead];
  const A=r.start,B:[number,number]=[A[0]+r.dir0[0]*r.b,A[1]+r.dir0[1]*r.b],C:[number,number]=[end[0]+lx*r.c,end[1]+lz*r.c],pts:[number,number][]=[];
  let len=0;{let q=A as readonly number[];for(let i=1;i<=60;i++){const t=i/60,u=1-t,p=[u*u*u*A[0]+3*u*u*t*B[0]+3*u*t*t*C[0]+t*t*t*end[0],u*u*u*A[1]+3*u*u*t*B[1]+3*u*t*t*C[1]+t*t*t*end[1]];len+=Math.hypot(p[0]-q[0],p[1]-q[1]);q=p;}}
  const n=Math.max(2,Math.ceil(len/P.step));for(let i=0;i<=n;i++){const t=i/n,u=1-t;pts.push([u*u*u*A[0]+3*u*u*t*B[0]+3*u*t*t*C[0]+t*t*t*end[0],u*u*u*A[1]+3*u*u*t*B[1]+3*u*t*t*C[1]+t*t*t*end[1]]);}
  /* the straight: deck near foot, (deck), far foot, the sand */const across=Math.abs(lx*1+lz*0)>.99?1:Math.abs(lx);/* the line's share across the track (the track runs ~north-south here) */const f=P.foot/across;
  const near:[number,number]=[r.deck[0]+lx*f,r.deck[1]+lz*f],far:[number,number]=[r.deck[0]-lx*f,r.deck[1]-lz*f],sea:[number,number]=[r.deck[0]-lx*P.sand/across,r.deck[1]-lz*P.sand/across];
  pts.push(near);return {id:r.id,inland:pts,beach:[far,sea] as [number,number][],deck:r.deck,line:r.line};});}

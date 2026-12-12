// Stadium 2, stadium-ball (Dec 12 2026; owner: "while standing on top of the stadium and in the stands, i'm unable to kick the ball").
// THE PLAYER'S BALL IN THE NEW BOWL (lazy chunk; lag_stadium2 only). The island's ball (walkBall.ts, driven by Town.tsx) asks the floor
// with the ground's view (rooftopTravel surface(x, z, -Infinity): canopies never count, the stands field only gives the LOWER deck) and
// treats every plain 2-D collider as a wall at every height. Up on the bowl's raised floors (the rim, the upper rows, the cross aisle,
// the mid concourse, the skybox terrace: all canopies or the upper field) the kicked ball therefore fell through to the terrace inside
// the structure, and on the rim it was also INSIDE the outer block's ground collider, so it bounced in place: "unable to kick".
//
// Here, once per frame and only while the ball is at the bowl, Town hands its ball environment over (S2RT.ball) and these three stable
// functions stand in for its floor / blocked / bound (no allocation; the island's own functions are kept and called for everything else):
//  - FLOOR = the walker's own surface function (Town's rooftop.surface: ground, roofs, canopies within CANOPY_STEP over the height asked)
//    asked from the ball's height, with the stands field swapped for a height-aware one (the highest lower / upper row at or below it):
//    ONE "floor under this point at or below this height" query from the same providers the walker uses. Asked from the higher of this
//    and the last sub-step's height, so a fast drop never skips a row.
//  - SOLID (a sideways step into it is a wall, an upward one a ceiling): a floor within a ball's height over the ball's bottom (a row's
//    riser, a slab's edge or underside), a non-overhead block over it, or the stands' mass (the lower deck from the ground to its row,
//    the upper deck from its soffit to its row).
//  - The island's plain colliders are ground-level walls (the walker's own rule, rooftopTravel `elevated`): over a raised floor inside
//    the bowl, or over LOW in the open air (no ceiling: flight's s2CeilingAt), only the banded walk rails (roofObstacles: parapets, aisle
//    rails) stop the ball (Town skips the plain ones while flag.g).
//    Crossing the outer wall line: below the mid slab the island's rule (gates, colliders), up to the rim a wall, over it the parapets.
// Heights are read through the layout's functions (s2Params, standAt) and the walker's surface every call: nothing is copied.
import {S2RT} from '../stadium2Land';
import {s2Params,inS2Bowl} from './layout';
import {standAt,S2_STANDS_WALK} from './standsWalk';
import type {BoundHit} from '../walkBall';
import type {FramePoint} from '../goalCollisions';

type Surface=(x:number,z:number,from?:number,deckFrom?:number)=>number;
/** Town's ball environment (walkBall.ts Environment): the three slots this module stands in for while the ball is at the bowl. */
export type S2BallEnv={floor:(x:number,z:number)=>number;blocked:(x:number,z:number,y:number)=>boolean;bound?:(from:FramePoint,to:FramePoint)=>BoundHit|null};
export type S2BallState={x:number;y:number;z:number;vx:number;vz:number;mode:string};
/** = walkBall ISLAND_SHOT.radius (pinned by tests/stadium2-ball.cjs). */
export const S2_BALL_R=.2;
/** rooftopTravel CANOPY_STEP: the walker's surface counts a canopy as a floor from this far under it. */
const STEP=.4;
/** The ball takes a floor up to this far over its bottom (a real ball does not hop a 0.25 m step); a floor higher than that within
 *  REACH over its bottom is a riser / slab in its way. Non-overhead blocks (the ground stairs' treads) count at any height, as on the
 *  island (rooftopTravel roofAt). */
const UP=.1,REACH=.8;
/** Under open sky over the bowl's ground the plain colliders (the boards, the stands' ground masses) stop a ball up to this high. */
const LOW=1.0;/* verify Dec 12: the pitch-side boards are 0.92 m tall (stadiumSeats.ts H): a ball whose bottom is over 1.0 m clears them (was 1.5: an invisible 0.6 m over the boards turned a lofted kick from the pitch side back into the stands) */

let floor0:S2BallEnv['floor']=()=>0,blocked0:S2BallEnv['blocked']=()=>false,bound0:S2BallEnv['bound']=undefined;
let ball:S2BallState={x:0,y:0,z:0,vx:0,vz:0,mode:''},surf:Surface=()=>0,flag={g:0},lastB=-Infinity;
/** The stands field for the ball: the highest lower / upper row (or step) at or within STEP over `from` (world), 0 = none. */
function standsF(x:number,z:number,from=-Infinity){const P=s2Params(),B=P.baseY,lf=from-B,cut=P.concourse.top+1.5;let best=0;
 const lo=standAt(x,z,Math.min(lf,cut-.1));if(lo&&lo.in&&lo.h>0&&lo.h<=lf+STEP)best=lo.h;
 if(lf>=cut){const up=standAt(x,z,lf);if(up&&up.in&&up.h>0&&up.h<=lf+STEP&&up.h>best)best=up.h;}
 return best>0?B+best:0;}
const BALL_WALK={...S2_STANDS_WALK,f:standsF};
/** THE ball's floor query: world y of the floor under (x, z) at or within UP over height h (the walker's surface asked from h + UP - STEP). */
export function s2BallFloorAt(x:number,z:number,h:number,surface:Surface=surf){const w=S2RT.walk,f=h+UP-STEP;S2RT.walk=BALL_WALK;try{return surface(x,z,f,f);}finally{S2RT.walk=w;}}
/** The ball's body (bottom b, world) at (x, z): -1 = inside built structure, else the floor under it (= s2BallFloorAt(x, z, b): with
 *  nothing between b + UP and b + REACH the two queries agree, so one walker query serves both). */
function solidOrFloor(x:number,z:number,b:number,surface:Surface){const P=s2Params(),B=P.baseY,r=S2_BALL_R,lb=b-B;
 const f=s2BallFloorAt(x,z,b+REACH-UP,surface);if(f>b+UP+1e-3)return -1;/* a riser / slab edge / underside within the ball, or a block over it */
 const lo=standAt(x,z,Math.min(lb,P.concourse.top+1.4));if(lo&&lo.in&&(lo.kind==='row'||lo.kind==='step')&&lb<lo.h-UP)return -1;/* the lower deck's mass */
 if(lb+2*r>P.upper.soffit){const up=standAt(x,z,Math.max(lb,P.concourse.top+1.5));if(up&&up.in&&(up.kind==='row'||up.kind==='step')&&lb<up.h-UP)return -1;}/* the upper deck's */
 return f;}
/** Is the ball's body (bottom b, world) at (x, z) inside built structure? */
export const s2BallSolid=(x:number,z:number,b:number,surface:Surface=surf)=>solidOrFloor(x,z,b,surface)<0;
/** The ball step to (x, z) at height y from the ball's current spot: 0 = the island's rule, 1 = a wall, 2 = the walk rails only. */
export function s2BallStep(x:number,z:number,y:number,px:number,pz:number,surface:Surface=surf){const P=s2Params(),B=P.baseY,b=y-S2_BALL_R,inN=inS2Bowl(x,z,0),inP=inS2Bowl(px,pz,0);
 if(!inN||!inP){if(!inS2Bowl(x,z,-2)&&!inS2Bowl(px,pz,-2))return 0;
  /* at / across the outer wall: over the rim only its parapet (a rail) stops it; below, a wall up to the rim; under the mid slab and
     outside it, the island's rule (the gates, the facade's colliders) */
  return b-B>=P.outer.top?2:inN!==inP&&b-B>=P.concourse.top-.5?1:0;}
 const f=solidOrFloor(x,z,b,surface);if(f<0)return 1;
 if(f>B+1||b-B>LOW&&!S2RT.flight?.ceilingAt?.(x,b,z))return 2;/* over a raised floor, or in the open air over the rows / pitch */
 return 0;}
function floorW(x:number,z:number){if(!inS2Bowl(x,z,0))return floor0(x,z);const b=ball.y-S2_BALL_R,h=Math.max(b,lastB);lastB=b;return s2BallFloorAt(x,z,h);}
/** A wall step of a free ball into the structure is soaked up like the sweep's (walkBall then reverses that axis at its wallBounce:
 *  0.45 x 0.78 = 0.35, the riser's restitution), never a 78 % rebound out of the stands. */
const SOAK=.45;
function blockedW(x:number,z:number,y:number){const k=s2BallStep(x,z,y,ball.x,ball.z);if(k===1){if(ball.mode==='shot'){if(z===ball.z)ball.vx*=SOAK;else if(x===ball.x)ball.vz*=SOAK;}return true;}flag.g=k===2?1:0;const v=blocked0(x,z,y);flag.g=0;return v;}
const HIT:BoundHit={x:0,y:0,z:0,nx:0,ny:-1,nz:0,e:.35};
/** The free ball's sweep (walkBall calls it before its own wall / floor steps): a step INTO built structure is a hit with a low
 *  restitution (a seat row's riser, a slab's edge: they soak up the ball, as the island's walls do not): from below = the ceiling
 *  (the soffit, a slab), sideways = back off the face it ran into. A step down into a floor is left to the floor. */
function boundW(from:FramePoint,to:FramePoint){const h=bound0?bound0(from,to):null;if(h)return h;
 if(!inS2Bowl(to.x,to.z,0))return null;const r=S2_BALL_R;
 if(!s2BallSolid(to.x,to.z,to.y-r)||s2BallSolid(from.x,from.z,from.y-r))return null;
 if(s2BallSolid(from.x,from.z,to.y-r)){if(to.y<=from.y)return null;HIT.nx=HIT.nz=0;HIT.ny=-1;}/* a ceiling over the ball */
 else{const dx=to.x-from.x,dz=to.z-from.z,l=Math.hypot(dx,dz);if(l<1e-9)return null;HIT.nx=-dx/l;HIT.nz=-dz/l;HIT.ny=0;}/* a face in its way */
 HIT.x=from.x;HIT.y=from.y;HIT.z=from.z;return HIT;}
/** Town, once per frame before the ball's update: at the bowl, stand in for the environment's floor / blocked / bound. Nothing runs
 *  away from it (one rounded-rectangle test), nor while the ball is at the feet (dribbling: walkBall's attach keeps it at the player's
 *  own height, which the walker already found) or flying home. */
export function s2BallEnv(e:S2BallEnv,st:S2BallState,surface:Surface,f:{g:number}){f.g=0;const m=st.mode;if(m==='attached'||m==='charging'||m==='return'||!inS2Bowl(st.x,st.z,-8))return;
 floor0=e.floor;blocked0=e.blocked;bound0=e.bound;ball=st;surf=surface;flag=f;lastB=st.y-S2_BALL_R;
 e.floor=floorW;e.blocked=blockedW;e.bound=boundW;}
export function installStadium2Ball(){S2RT.ball=s2BallEnv;}

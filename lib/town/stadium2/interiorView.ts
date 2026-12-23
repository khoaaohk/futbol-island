// stadium-interior (Dec 11 2026; owner, walking inside the new bowl: "fix the interior view when entering this view. maybe this is more
// like the arcade view and it changes perspective to see the inside? right now it's very confusing to walk around the inside").
//
// The island's follow camera never turns: it sits ~23 m up behind the walker on a fixed heading (-16, -23, -33). Inside the bowl that
// put the camera outside the stands, high, looking DOWN THROUGH them: the stand over you dropped out (mount.ts) and what was left was a
// jumble of slab tops, wall stubs and stair voids. Here the camera changes perspective by ZONE (lazy chunk; switch lag_stadium2 only):
//  - ENCLOSED walks (the ground concourse ring under the mid slab, the Main Entrance / West Gate passages and the corner tunnels A-D, the
//    two ground -> mid stairs): a CORRIDOR camera INSIDE the space, low (under the 7 m ceiling) and close behind the walker, looking along
//    the corridor (round the ring it turns with the curve), wider lens. Walls and ceiling draw normally: nothing is cut.
//  - OPEN parts of the bowl (pitch side, the lower deck, the mid concourse balcony, vomitories, the upper aisle, the rim): a STADIUM
//    camera behind the walker on the OUTER side, lower than the follow camera, looking IN at the pitch (from any side). The stand behind /
//    over you drops out as ONE piece (mount.ts's side drop-out: unchanged); nothing between camera and walker is cut into fragments.
//  - The pitch itself, the forecourt and the rest of the island: the normal follow camera (this view's weight eases to 0).
// Everything here is the camera's own pose from the walker's position, eased (heading, distance, height: no straight-line jumps through
// walls; the camera orbits the walker), blended with the follow camera by a 0.5 s weight on entering / leaving, and the stick is mapped
// to the view (Up = away from the camera) with the tunnel's no-reversal rule (lib/town/tunnelWalk.ts steer: a HELD direction keeps the
// frame it started in until the stick is let go). Town.tsx calls `cam.steer` (walk input) and `cam.apply` (after the follow camera) through
// the S2RT global (no import: first-load JS). No allocation per frame; FOV / far restored exactly on leaving.
import type * as T from 'three';
import type {LowCam} from '../camViews/ownCams';
import {inS2Skybox,S2_SKYBOX} from './skybox';
import {s2World,s2Params,sideById,sideDepths,deckFrame,deckSides,s2Gates,cornerOf,cornerRing,s2Corners,cornerAxis as cornerAxisOf,inCornerCorridor,inS2Bowl,standAisles,inCornerAisle,cornerDeltas,upperRowTop,type S2Gate,type CornerQ} from './layout';
import {s2WallLoop} from './perimeterWalk';
import {WEST_SCREEN,S2_WEST_SCREEN} from './entrances';

export const VIEW={OUT:0,STAND:1,RING:2,PASS:3,STAIR:4,WALL:5} as const;
export type ViewKind=typeof VIEW[keyof typeof VIEW];
/** Camera recipe per view: B = behind (m, horizontal), H = over the floor, A = look point ahead, LH = look point height, fov (desktop /
 *  portrait), far plane (m; corridors see < 140 m: everything past it is not drawn). */
export const CAM:Record<1|2|3|4|5,{B:number;H:number;A:number;LH:number;fov:number;fovP:number;far:number}>={
 1:{B:10,H:9,A:7,LH:.6,fov:44,fovP:50,far:300},
 /* polish2-P4 (audit C3: the ring's straights ended in a sky-blue rectangle: the far plane at 90 m cut the 112 m east / west straights) */
 2:{B:7,H:3.9,A:7,LH:1.1,fov:54,fovP:62,far:110/* polish2-merge: 130 cost +5..+11 draws on the iPhone profile (limit +4): 110 = +0..+3; the corridor colour (P4) keeps the end free of sky */},
 3:{B:7,H:3.9,A:7,LH:1.1,fov:54,fovP:62,far:140},
 4:{B:6,H:4.6,A:4,LH:.9,fov:54,fovP:62,far:90},
 /* polish2-P4 (audit A1 / A2 / G1: on the north + west perimeter walk the follow camera's fixed offset (+16, +23, +33) sat INSIDE the
    building: one flat beige screen): the WALL-WALK camera: on the outer side, behind the walker along the wall, low; far = the island's */
 5:{B:9,H:5.5,A:8,LH:1.2,fov:50,fovP:58,far:Infinity}};
/** polish2-P4 wall walk: the camera this far further out from the wall than the walker; the zone: the line from the walker toward the
 *  follow camera's offset, extended WALL_EXT x (so the view is in before the follow camera reaches the wall), comes within WALL_M m of it */
export const WALL_OUT=2,WALL_EXT=1.3,WALL_M=3;
/** polish2-P4 (G2): a stair camera clamped at a stair's end never closer than STAIR_MIN m (horizontal) to the walker: it slides sideways
 *  toward the landing's open side (the pitch side) instead; pitch caps (deg) for the stair cameras and the upper levels */
export const STAIR_MIN=4,PITCH_STAIR=40,PITCH_RADIAL=30,PITCH_AISLE=30,AISLE_HMAX=7;
/** round3-R4 (audit #7, D-10: at the vomitory top going up the camera dropped to 0.66 m over the walker; going down its yaw swung ~230 deg
 *  in 0.25 s and its pitch reached -49): on a stair the camera stays >= STAIR_HMIN m over the walker, its view turns at most
 *  STAIR_YAW_RATE deg/s (yaw) and STAIR_PITCH_RATE deg/s (pitch), and on the vomitories + the ground stairs it looks down between
 *  STAIR_PITCH_LO and STAIR_PITCH_HI deg */
export const STAIR_HMIN=2.4,/** the vomitory slot's end wall over the foot (m along the stair) */SLOT0=.6,STAIR_YAW_RATE=240,STAIR_PITCH_RATE=60,STAIR_PITCH_LO=-40,STAIR_PITCH_HI=-12;
/** Zone hysteresis (m): a walker keeps the zone they are in while any point this far round them is still in it. */
export const HYST=.9;
/** stadium-fix11: a portrait phone's look-ahead share (the corridor cameras) */
export const PORTRAIT_LEAD=.4;
/** Blend in / out with the follow camera (s); a corridor's camera end turns round after walking back toward it for REVERSE_HOLD s. */
export const BLEND_S=.6,REVERSE_HOLD=.6,CTL_BLEND=.3,CTL_TURN=2.5;
/** The gate lead-in: this far outside a gate's mouth (on its axis) the corridor view already starts (the camera is behind you). */
export const LEAD=4;
/** The camera's spring (rad/s): settles in ~0.5 s, trails a walker by ~0.2 s. */
export const SPRING=9;
/** Y4: the frame length whose spring trail every view is drawn with (the phone's 30-fps cap; the tests' step). */
export const TRAIL_DT=1/30;
/** The island's own stick frame (Town: Up = (-.515, -.857)): the heading a frozen outdoor frame maps with (= Town's mapping exactly). */
const ISLAND_UP=Math.atan2(-.515,-.857);

declare const R4DBG:unknown;
const P=s2Params(),C0=P.centre,E=sideById('east'),N=sideById('north');
/** The corner centres (local, unsigned) = the straight stands' ends; the ring depth `d` = the corner family's delta from the front row. */
const CX=N.span,CZ=E.span,LB=P.lower.rows*P.lower.rowDepth,OS_EW=sideDepths(E).outerStart-E.inner,OS_NS=sideDepths(N).outerStart-N.inner,
 SLAB=P.concourse.top-P.concourse.thick,VOM_BRIDGE=Math.ceil(P.corner.vomCeil/P.lower.rise)*P.lower.rowDepth,HIGH=5,RIM=P.outer.top-2,AISLE_BACK=sideDepths(E).upperFront-E.inner+P.decks.aisle.depth;
/** stadium-fix9: the mid concourse's zone index (RING*16+MID), its floor band's top (local) and its corridor camera's ceiling (world) */
const MID=8,MID_TOP=P.concourse.top+2.2,MID_CEIL=P.baseY+P.upper.soffit-.45,AISLE_H=upperRowTop(0);
/** stadium-open: the mid concourse's corridor camera (6 m clear now): higher (MID_H over the floor), looking at MID_LH over the floor
 *  ahead and turned MID_IN rad toward the pitch (the balcony side in view while moving along it); the ceiling <= ~25 % of the frame */
export const MID_H=4.8,MID_LH=1.2,MID_IN=.3;
/** week-W1: the stand camera's nearest (horizontal, m) when it comes in to clear the concourse rail; the clearance over the rail's top */
/** week-W1 (F2): the VIP terrace's camera: height over the floor, nearest horizontal distance, farthest straight back, clearance from the
 *  box's side walls, look-ahead, the walker's height on the screen (0 top .. 1 bottom); the terrace's outward normal / along vectors */
/* x2 (f, TWEAK-2 "the terrace view is steep"): SKY_H 6 -> 5.3 (4.5 / 5.0 put the camera 3.3 / 3.8 m from the chest in the terrace's back corners: under the 4 m head-fill floor of stadium2-camera-clear) */
export const SKY_H=5.3,SKY_D=4.5,SKY_BMAX=6.5,SKY_SIDE=.8,SKY_A=10,SKY_Y=.66;
const SKY_S=sideById(S2_SKYBOX.side),SKY_N=SKY_S.axis==='x'?{x:SKY_S.out,z:0}:{x:0,z:SKY_S.out},SKY_T=SKY_S.axis==='x'?{x:0,z:1}:{x:1,z:0};
/** week-W1 (gates): where the camera's line to the walker is checked against the ceilings, the lintel's depth, the clearance kept */
const LINE_T=[.15,.3,.45,.6,.75,.9,1];export const LINTEL_M=1.5,LINE_GAP=.35;
export const STAND_MIN=2.5,RAIL_M=.15,/** the rail's pitch-side face: this far in front of the lower deck's back (parts.ts) */RAIL_F=.14;
/** stadium-open: the stair zones' indices (VIEW.STAIR*16 + i): 0..1 the ground -> mid stairs, VOM0.. the vomitories, RADIAL every radial aisle */
const VOM0=2,RADIAL=15;
const gates:S2Gate[]=s2Gates(),corners=s2Corners(),gateQ:(CornerQ|null)[]=gates.map(g=>g.corner?corners.find(q=>q.sx===g.corner![0]&&q.sz===g.corner![1])!:null);
/** stadium-fix12 (interior "west phone": 6 frames inside the West Gate's rim): at a gate whose mouth faces AWAY from the follow camera's
 *  fixed offset (+16, +23, +33: West Gate, Gates A + D) that camera hangs over the outer block, and a 0.6 s blend from it down into the
 *  passage crossed the block. There the corridor view starts LEAD_FAR m out (the blend runs while the follow camera is still clear of the
 *  wall), and a walker that spawns in that lead-in gets the corridor camera at once (step's spawn rule). */
export const LEAD_FAR=20;
/** stadium-open (owner Dec 12: "going up and down the stairs is very confusing with the camera angles changing"): the stair camera starts
 *  this far before a vomitory's first tread (on its strip along the parapet) */
export const LEAD_STAIR=2.5;
const gateLead=gates.map(g=>g.outX*16+g.outZ*33<0?LEAD_FAR:LEAD);
/** x2-gate-cameras (Dec 15 audit B2: walking out of / in through the West Gate the phone screen was 60-100 % the gate's own glazed screen
 *  for ~12 m, both lanes: the passage camera 7 m behind the walker, 3.9 m up, sat on the OTHER side of the screen (entrances.ts WEST_SCREEN:
 *  a full-width plane 1 m inside the facade, doorways a 2..4.6 either side of a solid centre panel, clear to 2.8 m, glass transom over them)
 *  until the walker was ~7 m past it. The Main Entrance and the corner gates have no such screen: their camera crosses an open mouth. There
 *  the follow camera cannot take over at the gate line (its fixed offset +16 / +33 hangs it over the west stand: that is why the West Gate's
 *  lead-in is LEAD_FAR), so the passage camera itself goes THROUGH the doorway the walker uses: in the walker's lane (never behind the centre
 *  panel or a jamb) and, while the screen is between them, low enough that its line to the walker's head passes under the door head
 *  (SCREEN_GAP under it): a short dip through the door, then up again on the walker's side. Analytic (one plane), no scene raycast. */
export const SCREEN_GAP=.4,SCREEN_HEAD=1.9,SCREEN_SIDE=.55;
/** ... but through a 2.6 x 2.8 m door the screen still filled 60 % of a phone's view (the camera 1-6 m behind it): so the camera is never on
 *  the other side of the screen from the walker. Walking up to a doorway it closes in (SCREEN_B m behind the walker at the screen, eased
 *  over the last SCREEN_APP m); when the walker crosses, it cuts through the doorway (one ~2.5 m step, the corridor's 'cut' instead of
 *  0.3 s of flat panel) to the walker's side and waits at the screen's face (SCREEN_FACE m off it) until its 7 m trail fits again; while it
 *  is close it is lower (SCREEN_LOW m + SCREEN_LOW_K x its distance over the floor: under the door head, never straight over the head). */
export const SCREEN_B=2.2,SCREEN_APP=4,SCREEN_FACE=.6,SCREEN_LOW=2.4,SCREEN_LOW_K=.25;
/** the walker's signed distance (m) from gate gi's screen (+ = outside), or NaN when the gate has none or (x, z) is not in a doorway's lane */
function screenS(gi:number,x:number,z:number){const q=screenOf(gi);if(!q)return NaN;const g=gates[gi],a=Math.abs((x-g.x)*g.alongX+(z-g.z)*g.alongZ);if(a<q.a0-.2||a>q.a1+.2)return NaN;return (x-g.x)*g.outX+(z-g.z)*g.outZ-q.o;}
type ScreenQ={i:number;o:number;a0:number;a1:number;clear:number};
const screens:ScreenQ[]=S2_WEST_SCREEN?gates.map((g,i):ScreenQ|null=>g.id==='gate-w'?{i,o:WEST_SCREEN.d,a0:WEST_SCREEN.panel,a1:WEST_SCREEN.door,clear:WEST_SCREEN.clear}:null).filter((q):q is ScreenQ=>!!q):[];
const screenOf=(gi:number)=>screens.find(q=>q.i===gi)??null;
/** the highest camera (world y) at (cx, cz) whose line to the walker (px, floor, pz) passes the gate's screen under its door head (Infinity:
 *  the screen is not between them) */
function screenCap(gi:number,px:number,pz:number,floor:number,cx:number,cz:number){const q=screenOf(gi);if(!q)return Infinity;const g=gates[gi],op=(px-g.x)*g.outX+(pz-g.z)*g.outZ,oc=(cx-g.x)*g.outX+(cz-g.z)*g.outZ;
 if((op-q.o)*(oc-q.o)>=0)return Infinity;const t=(q.o-op)/(oc-op),top=P.baseY+q.clear-SCREEN_GAP;let lim=Infinity;
 for(const hh of [1.2,SCREEN_HEAD]){const yw=floor+hh;lim=Math.min(lim,yw+(top-yw)/Math.max(t,.05));}return Math.max(floor+.9,lim);}
/** x2 (Gates B / C / Main walking out: 1-3 frames, up to the whole neighbourhood, blocked by the facade over the mouth): the hand-over to the
 *  follow camera began when the walker was LEAD + 0.9 m out, with the passage camera still 7 m behind, under the lintel: the 0.6 s blend
 *  up to the follow camera passed through the wall over the mouth. Walking OUT, the passage camera now keeps the view until the walker is
 *  LEAD_OUT m out (the camera is then clear of the mouth's frame), so the blend runs outside. */
export const LEAD_OUT=10.5;
/** night-H: a gate passage's camera end turns round as a CUT (step()); it waits PASS_HOLD x REVERSE_HOLD s of walking back toward it (a
 *  walker heading at the camera end of a 7 m-trail passage camera, e.g. after a spawn facing in, walked out of the side of a phone's
 *  narrow portrait frame before the 0.6 s hold ran out: West Gate lanes, 2-9 frames) */
export const PASS_HOLD=.5;
/** x2 (walking IN through the Main Entrance / Gates B / C at a sprint: the 0.6 s blend from the follow camera (12 m to the side of the
 *  gate's axis, 23 m up) ran while the walker crossed the mouth: the facade beside the mouth covered 30-50 % of a phone's view): heading
 *  in along a gate's axis the passage view starts LEAD_IN m out (+ LEAD_IN_V x the speed), so the blend is done before the mouth. */
export const LEAD_IN=6,LEAD_IN_V=.9;
const stairs=deckSides().map(s=>({s,F:deckFrame(s)})).filter(x=>x.F.stairs).map(({s,F})=>{const S=F.stair;
 return {x0:C0.x+s.out*S.d0,x1:C0.x+s.out*S.d1,xc:C0.x+s.out*(S.d0+S.d1)/2,z0:C0.z+S.a0,z1:C0.z+S.a1,zFoot:C0.z+S.t0,zTop:C0.z+S.t1,id:s.id};});

/** The ring position of a world point (no allocation: `R`): d = depth from the front row (negative on the pitch), oS = the outer
 *  block's inner face there, q = the corner (or null). */
const R={d:0,oS:0,q:null as CornerQ|null};
export function ringAt(x:number,z:number){const lx=x-C0.x,lz=z-C0.z,ax=Math.abs(lx),az=Math.abs(lz);R.q=null;
 if(ax>CX&&az>CZ){const q=cornerOf(x,z);if(q){R.q=q;R.d=cornerRing(q,x,z).u;R.oS=OS_EW;return R;}}
 if(az<=CZ&&ax>CX){R.d=ax-E.inner;R.oS=OS_EW;return R;}
 if(ax<=CX&&az>CZ){R.d=az-N.inner;R.oS=OS_NS;return R;}
 R.d=Math.max(ax-E.inner,az-N.inner);R.oS=OS_EW;return R;}
/** The bowl's outward direction at (x, z) (unit, world; continuous everywhere but the centre spot): perpendicular to a straight stand,
 *  radial round a corner (from the corner centre), and turning gently toward the centre spot over the pitch side. */
const NV={x:1,z:0};
export function outward(x:number,z:number){const lx=x-C0.x,lz=z-C0.z,vx=lx-Math.max(-CX,Math.min(CX,lx))+.05*lx,vz=lz-Math.max(-CZ,Math.min(CZ,lz))+.05*lz,l=Math.hypot(vx,vz)||1;
 NV.x=vx/l;NV.z=vz/l;return NV;}
/** polish2-P4 wall walk: the bowl's outer wall (perimeterWalk.ts's loop: convex, the corners' facets + the straights; read once, lazily).
 *  wallD = signed distance (> 0 outside): the largest edge half-plane distance (exact off a straight; a little short off a vertex) */
let WL:ReturnType<typeof s2WallLoop>|null=null;const wl=()=>WL??=s2WallLoop();
export function wallD(x:number,z:number){const W=wl();let m=-Infinity;for(let i=0;i<W.pts.length;i++){const a=W.pts[i],n=W.nrm[i],d=(x-a.x)*n.x+(z-a.z)*n.z;if(d>m)m=d;}return m;}
/** the outward normal at the wall's nearest point (into WN, no allocation; outside it turns round a vertex smoothly) */
const WN={x:1,z:0};
export function wallNormal(x:number,z:number){const W=wl(),n=W.pts.length;let best=Infinity,bx=0,bz=0,bi=0;
 for(let i=0;i<n;i++){const a=W.pts[i],b=W.pts[(i+1)%n],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l2)),qx=a.x+dx*t,qz=a.z+dz*t,d=Math.hypot(x-qx,z-qz);if(d<best){best=d;bx=qx;bz=qz;bi=i;}}
 if(best>.05&&wallD(x,z)>0){WN.x=(x-bx)/best;WN.z=(z-bz)/best;}else{WN.x=W.nrm[bi].x;WN.z=W.nrm[bi].z;}return WN;}
/** the follow camera's offsets (Town: portrait 16 / 33, landscape 18 / 30; both 23 up) */
const WOFF=[16,33,18,30];
/** (x, z) outside on the ground where the line toward the follow camera (extended WALL_EXT x) meets the wall: the wall-walk zone */
export function wallZone(x:number,z:number){for(let k=0;k<4;k+=2)for(let t=.2;t<=WALL_EXT+1e-6;t+=.1)if(wallD(x+WOFF[k]*t,z+WOFF[k+1]*t)<WALL_M)return true;return false;}

/** deck-occl (owner Dec 14, release build, pitch level by the south-west corner during an exhibition: "the top is blocking the player"):
 *  the island's follow camera never turns: it hangs FOLLOW_OFS (+16..18, +23, +30..33) from the walker, i.e. always over the SOUTH
 *  (+z) stand. On the pitch's south end the line from it to the walker crossed the lower bowl's back, the mid concourse slab + its fascia
 *  band and the corner stands ('inner' / 'outer': shared meshes, never dropped; mount.ts drops only the side's upper tier) from 7.5 m
 *  inside the pitch zone's south edge (desktop 6 m) to the goal line, across its whole width. So the follow camera keeps the pitch only
 *  up to FOLLOW_BAND m short of that edge (5.5 m of margin: the 0.6 s blend at a sprint); the south band is the STAND camera's (as the
 *  apron round it already is: behind the walker on the outer side, 9 m up, looking in at the pitch, inside the bowl under the decks).
 *  North + west: the camera hangs over the pitch there: unchanged. tests/stadium2-deck-occlusion.cjs pins it. */
export const FOLLOW_BAND=13,/** the east (+x) end: steady views are clear, but the 0.6 s hand-over from the follow camera (then over the east lower stand) into the
 apron's stand camera passed through the upper tier for 8 frames: the hand-over starts this much sooner (on the pitch) */FOLLOW_BAND_E=7;
const PITCH_S=CZ-5-FOLLOW_BAND,PITCH_E=CX-5-FOLLOW_BAND_E;
/** The zone (VIEW kind * 16 + index: the gate / stair) at a walker's spot; h = the floor's height over the stadium ground (local). */
/** stadium-fix10: the vomitory slots (ramp + landing, d0..d1 x a0..a1 of each deck side), world rects. */
const voms=deckSides().flatMap(s=>deckFrame(s).voms.map(v=>{const c=[s2World(s,v.d0,v.a0),s2World(s,v.d1,v.a1)],m=s2World(s,(v.d0+v.d1)/2,0),al=s2World(s,0,1),o=s2World(s,0,0);
 /* stadium-open (stair cameras): the stair's axis (world, unit, pointing UP the stair), its centre line, its a range (foot -> top) and the
    lead-in strip before its foot (LEAD_STAIR m along the parapet strip: the stair camera is in place before the first tread) */
 const ux=(al.x-o.x)*v.dir,uz=(al.z-o.z)*v.dir,f=s2World(s,v.d0,v.af),t=s2World(s,v.d0,v.ae),lf=s2World(s,v.d0,v.af-v.dir*LEAD_STAIR),lc=[lf,s2World(s,v.d1,v.af)];
 return {x0:Math.min(c[0].x,c[1].x),x1:Math.max(c[0].x,c[1].x),z0:Math.min(c[0].z,c[1].z),z1:Math.max(c[0].z,c[1].z),u1:v.d1-s.inner,ux,uz,mx:m.x,mz:m.z,fx:f.x,fz:f.z,len:Math.hypot(t.x-f.x,t.z-f.z),lr:(v.d0+v.d1)/2-deckFrame(s).aisleBack-.6/* round3-R4: the landing's room toward the pitch (m from the centre line) */,
  lx0:Math.min(lc[0].x,lc[1].x),lx1:Math.max(lc[0].x,lc[1].x),lz0:Math.min(lc[0].z,lc[1].z),lz1:Math.max(lc[0].z,lc[1].z),hw:(v.d1-v.d0)/2/* x2: half its width */};}));
const vomAt=(x:number,z:number)=>voms.find(v=>x>v.x0-.3&&x<v.x1+.3&&z>v.z0-.3&&z<v.z1+.3);
/** x2 (audit B6: walking along the east mid concourse beside the upper-deck stair's high end, (-230.5, -87.5): the walker stood inside
 *  the vomitory's zone by its 0.2-0.3 m tolerance, so the STAIR camera took over and sat over the treads 6 m above them: the screen was
 *  treads and a slab, only the foot ring showed): a vomitory's zone (and the 'not the mid concourse' cut-out) holds only where the walker's
 *  floor (local h) is within VOM_LEVEL m of the stair's own surface there (the foot + lead-in at the concourse, the treads, the landing at
 *  the aisle): beside its high part on the concourse floor the walker is on the mid concourse. */
export const VOM_LEVEL=1.2;
const vomSurf=(i:number,x:number,z:number)=>{const v=voms[i],al=(x-v.fx)*v.ux+(z-v.fz)*v.uz,run=P.decks.vom.treads*P.decks.vom.tread;return P.concourse.top+(AISLE_H-P.concourse.top)*Math.max(0,Math.min(1,al/run));};
const inVom=(x:number,z:number,h=NaN)=>voms.some((v,i)=>x>v.x0-.3&&x<v.x1+.3&&z>v.z0-.3&&z<v.z1+.3&&!(Math.abs(h-vomSurf(i,x,z))>VOM_LEVEL));
/** ... and, on the concourse floor, only BETWEEN its side rails' lines (its lead-in strip included: walking along the concourse beside its foot, outside them, the
 *  stair camera on its centre line saw the walker through the side cap / the upper rows) */
const vomOn=(i:number,x:number,z:number,h:number)=>{if(Math.abs(h-vomSurf(i,x,z))>VOM_LEVEL)return false;const v=voms[i],lat=Math.abs((x-v.mx)*-v.uz+(z-v.mz)*v.ux);return h>P.concourse.top+VOM_LEVEL||lat<=v.hw-.1;};
/** stadium-fix12: the mid concourse ring (local floor height h): the corridor camera's zone, and mount.ts's "the deck over it never drops" */
export function onMid(x:number,z:number,h:number){if(h<HIGH||h>=MID_TOP||!inS2Bowl(x,z,0)||inVom(x,z,h))return false;const r=ringAt(x,z);return r.d>=LB-.2&&r.d<=r.oS+.6;}
/** stadium-fix12: mount.ts keeps the deck over the mid concourse drawn while the walker is on it, except within 3 m of a vomitory (there the
 *  stand camera eases down from over the deck: dropping it for that ~0.5 s keeps the walker in view; the corridor camera is under the
 *  soffit everywhere else, where the deck is the ceiling) */
export function midKeepsDeck(x:number,z:number,h:number){return onMid(x,z,h)||h>=HIGH&&h<AISLE_H+1&&vomZone(x,z)>=0;}
/* stadium-open: fix12's "within 3 m of a vomitory the deck drops while the stand camera eases down" is gone: a vomitory is a STAIR zone
   (its camera stays in the stair's slot / under the soffit, on the stair's axis), so the deck over the concourse never drops there */
/** stadium-open: the vomitory (index into voms) whose stair, landing or lead-in strip holds (x, z), or -1 */
export function vomZone(x:number,z:number){for(let i=0;i<voms.length;i++){const v=voms[i];if(x>v.x0-.2&&x<v.x1+.2&&z>v.z0-.2&&z<v.z1+.2||x>v.lx0-.2&&x<v.lx1+.2&&z>v.lz0-.2&&z<v.lz1+.2)return i;}return -1;}
/** stadium-open (stair cameras): a RADIAL stair under the walker: the lower deck's aisles, the upper deck's aisles up to the rooftop, the
 *  rim stairs and the corner aisles (their axis = the stand's outward normal). Heights: local. */
const SD=P.sides.map(s=>{const D=sideDepths(s),F=deckFrame(s),A=standAisles(s),O=P.outer;return {s,D,F,lower:A.lower,upper:[...A.upper,...(F.stairs?[[O.stairA-O.stairW/2,O.stairA+O.stairW/2] as [number,number]]:[])]};});
const CORNER_AISLE_U=cornerDeltas().upperFront+P.decks.aisle.depth;
/** stadium-open: the stand's walk surface height (local) under (x, z) for the radial stair camera: the lower rows (lowDeck) or the cross
 *  aisle, the upper rows, the rim stair's slot (rim: its steps climb aisle -> row 8 over 5 m), the rim parapet and the rooftop */
const UF=LB-P.upper.overhang,SLOT_TOP=upperRowTop(Math.round(P.decks.aisle.depth/P.upper.rowDepth)+5),LIFT_T=[.15,.25,.35,.45,.55,.65,.75,.85,1];
function standTop(x:number,z:number,rim:boolean,lowDeck:boolean){const r=ringAt(x,z),d=r.d;
 if(lowDeck)return d<0?0:d<LB?P.lower.rise*(Math.min(P.lower.rows-1,Math.floor(d/P.lower.rowDepth))+1):P.concourse.top;
 if(d>=r.oS-.15)return d<r.oS+.35?P.outer.top+P.outer.parapet:P.outer.top;const off=d-UF,K=P.decks.aisle.depth;
 if(off<K)return AISLE_H;if(rim&&off<K+5)return AISLE_H+(SLOT_TOP-AISLE_H)*(off-K)/5;return upperRowTop(Math.min(P.upper.rows-1,Math.floor(off/P.upper.rowDepth)));}
/** stadium-open: (x, z) on an E / W rim stair's strip */
function rimStairAt(x:number,z:number){const lx=x-C0.x,lz=z-C0.z;if(Math.abs(lz)>CZ||Math.abs(lx)<=CX)return false;const O=P.outer;return Math.abs(lz-O.stairA)<O.stairW/2+.3;}
export function radialAt(x:number,z:number,h:number):boolean{const lx=x-C0.x,lz=z-C0.z,ax=Math.abs(lx),az=Math.abs(lz);
 if(h>=P.outer.top-.15)return false;/* stadium-open: up to the rooftop's own level (the top rows are part of the run) */
 if(ax>CX&&az>CZ){const q=cornerOf(x,z);if(!q)return false;return h>=AISLE_H-.3&&inCornerAisle(q,x,z,.15)&&cornerRing(q,x,z).u>=CORNER_AISLE_U-1.3;}
 const ew=az<=CZ&&ax>CX,ns=ax<=CX&&az>CZ;if(!ew&&!ns)return false;
 const id=ew?(lx>0?'east':'west'):(lz<0?'north':'south'),T=SD.find(t=>t.s.id===id)!,d=ew?ax:az,a=ew?lz:lx,inA=(sp:[number,number][])=>sp.some(([a0,a1])=>a>a0-.15&&a<a1+.15);
 if(h<P.concourse.top+.1&&d>T.s.inner+.4&&d<T.D.lowerBack-.2&&inA(T.lower))return true;
 return h>=AISLE_H-.3&&d>T.F.aisleBack-1.3&&d<T.D.outerStart&&inA(T.upper);}
/** week-W1: (x, z) within a straight stand's LOWER aisle's width (+ tol m; along the side only, any depth) */
function inLowAisle(x:number,z:number,tol:number){const lx=x-C0.x,lz=z-C0.z,ax=Math.abs(lx),az=Math.abs(lz),ew=az<=CZ&&ax>CX,ns=ax<=CX&&az>CZ;if(!ew&&!ns)return false;
 const id=ew?(lx>0?'east':'west'):(lz<0?'north':'south'),a=ew?lz:lx;return SD.find(t=>t.s.id===id)!.lower.some(([a0,a1])=>a>a0-tol&&a<a1+tol);}
/** stadium-open (tests): the stair axis of a zone key at (x, z) (unit, world), and whether (x, z, h) is ON a stair's run (the treads, not
 *  its lead-in or landings): the vomitories' treads, every radial aisle */
export function stairAxis(key:number,x:number,z:number){const o={x:0,z:0};return axisOf(key,x,z,o);}
export function stairCore(x:number,z:number,h:number){if(radialAt(x,z,h))return true;const i=vomZone(x,z);if(i<0)return false;const v=voms[i],al=(x-v.fx)*v.ux+(z-v.fz)*v.uz;return al>.5&&al<v.len-P.decks.vom.landing-.5&&h>P.concourse.top+.2;}
/** CAM-P0i (camera views, lag_camviews; audit 5 / 14): in Behind you / Eye level the views' director decides when the bowl's camera
 *  takes over (>= 1.5 m inside the outline, given back >= 3 m outside, 0.6 s dwell: camViews/index.ts ST_HYST) and publishes it here;
 *  until then this view stays out (its outside zones were made for Original's fixed camera). No global (switch off / Original) = as before. */
const camLow=()=>(globalThis as {__fiCamLow?:LowCam}).__fiCamLow;
export function classify(x:number,z:number,h:number):number{
 {const G=camLow();if(G&&G.on&&!G.allow)return VIEW.OUT*16;}
 if(!inS2Bowl(x,z,0)){if(h<3)for(let i=0;i<gates.length;i++){const g=gates[i],o=(x-g.x)*g.outX+(z-g.z)*g.outZ,a=(x-g.x)*g.alongX+(z-g.z)*g.alongZ;
   if(o>-1&&o<gateLead[i]&&Math.abs(a)<g.width/2-.3)return VIEW.PASS*16+i;}
  if(h>-3&&h<3&&wallZone(x,z))return VIEW.WALL*16;/* polish2-P4: the wall walk */
  return VIEW.OUT*16;}
 const lx=x-C0.x,lz=z-C0.z;if(lx>5-CX&&lx<PITCH_E&&lz>5-CZ&&lz<PITCH_S)return VIEW.OUT*16;// the pitch: the follow camera (deck-occl: not its south band)
 if(h>=RIM&&!radialAt(x,z,h))return VIEW.OUT*16;/* stadium-open: a radial stair keeps its camera up to the rooftop *//* the top rim ring (stadium-shape2: walkable, its 'air' view) and anything over the stands: the follow camera */
 for(let j=0;j<stairs.length;j++){const s=stairs[j];if(x>Math.min(s.x0,s.x1)-.2&&x<Math.max(s.x0,s.x1)+.2&&z>s.z0+.3&&z<s.z1+.2)return VIEW.STAIR*16+j;}
 /* stadium-fix9 (owner F, Dec 11: "shouldn't be able to see through here"): the MID CONCOURSE is a covered space (the upper deck is its
    ceiling, 2.5 m over the floor): the CORRIDOR camera inside it, along the concourse, under the soffit (key RING*16+MID). The stand
    camera sat 10 m back / 9 m up = inside the outer block, which dropped out with the side: sky, trees and lamps through the shell. */
 {const vi=h>=HIGH&&h<AISLE_H+.3?vomZone(x,z):-1;if(vi>=0&&vomOn(vi,x,z,h))return VIEW.STAIR*16+VOM0+vi;}/* x2 (B6): on the stair's own level only *//* stadium-open: a vomitory (+ its lead-in) = ONE stair camera */
 if(onMid(x,z,h))return VIEW.RING*16+MID;
 if(radialAt(x,z,h))return VIEW.STAIR*16+RADIAL;/* stadium-open: a radial aisle / the rim stairs: ONE stair camera along the aisle *//* stadium-fix12 (owner F: the corners / north / south read open-air): the WHOLE mid ring (all four sides + the corner facets; the same 2.5 m headroom everywhere), not the east / west straights only *//* stadium-fix10: a vomitory's ramp + landing keep the stand camera (the corridor camera along the concourse sat inside its landing block) */
 if(h>=HIGH)return VIEW.STAND*16;
 const r=ringAt(x,z),d=r.d,oS=r.oS,q=r.q;
 if(d>-3&&(d>=oS-.2||d<LB))for(let i=0;i<gates.length;i++){const g=gates[i],gq=gateQ[i];
  if(gq){if(d>.3&&inCornerCorridor(gq,x,z,d>=oS-.2?P.corner.tunnelHalf:P.corner.vomHalf)&&(q?.id===gq.id||d<LB))return VIEW.PASS*16+i;}
  else if(Math.abs((x-g.x)*g.alongX+(z-g.z)*g.alongZ)<g.width/2&&(x-g.x)*g.outX+(z-g.z)*g.outZ<.5&&(x-g.x)*g.outX+(z-g.z)*g.outZ>-(E.wall-E.inner+3))return VIEW.PASS*16+i;}
 if(d>=LB-.2&&d<=oS+.6){JG=-1;for(let i=0;i<gates.length&&JG<0;i++){const g=gates[i],gq=gateQ[i];
   if(gq?q?.id===gq.id&&inCornerCorridor(gq,x,z,P.corner.tunnelHalf):Math.abs((x-g.x)*g.alongX+(z-g.z)*g.alongZ)<g.width/2&&Math.abs((x-g.x)*g.outX+(z-g.z)*g.outZ)<E.wall-E.inner+3)JG=i;}
  return VIEW.RING*16;}
 return VIEW.STAND*16;}
/** The gate whose corridor crosses the ring at the last RING answer (-1: none): there the walker keeps the view they came with (walking
 *  straight through a gate = one corridor view; walking round the ring past a gate = the ring view). */
let JG=-1;
/** With hysteresis: the zone the walker had stays while the spot or any point HYST m round it is still in it. */
export function zoneAt(x:number,z:number,h:number,prev:number){JG=-1;const k=classify(x,z,h);if(k===prev||prev<0)return k;
 if(k===VIEW.RING*16&&JG>=0&&prev===VIEW.PASS*16+JG)return prev;
 for(const [dx,dz] of OFFS)if(classify(x+dx*HYST,z+dz*HYST,h)===prev)return prev;return k;}
const OFFS:readonly (readonly [number,number])[]=[[1,0],[-1,0],[0,1],[0,-1]];

/** The ceiling (world y) over a camera spot at ground level (the mid slab's underside over the ring and the passages, the corner vomitory's
 *  bridging rows), or Infinity (open sky). */
export function ceilingAt(x:number,z:number){return P.baseY+ceilingLocal(x,z);}
function ceilingLocal(x:number,z:number){if(!inS2Bowl(x,z,0))return Infinity;
 for(const s of stairs)if(x>Math.min(s.x0,s.x1)&&x<Math.max(s.x0,s.x1)&&z>s.z0&&z<s.z1)return Infinity;/* the stair shafts are open to the sky */const r=ringAt(x,z);
 if(r.d>=LB-.05)return SLAB;if(r.d>=VOM_BRIDGE-.05)for(const q of corners)if(inCornerCorridor(q,x,z,P.corner.vomHalf+.3)&&cornerIn(q,x,z)<60)return P.corner.vomCeil;/* the corner vomitory (bridged and its trench: low, to see through the ~2.5 m gap at the pitch) */return Infinity;}
/** Solid at ground level (the outer block's ground floor, except the passages, tunnels and stair shafts): the camera never moves into it. */
export function solidAt(x:number,y:number,z:number){if(y-P.baseY>SLAB+.5||!inS2Bowl(x,z,0))return false;const r=ringAt(x,z);if(r.d<r.oS+.1)return false;
 for(const s of stairs)if(x>Math.min(s.x0,s.x1)&&x<Math.max(s.x0,s.x1)&&z>s.z0-6&&z<s.z1)return false;
 for(let i=0;i<gates.length;i++){const g=gates[i],gq=gateQ[i];if(gq?inCornerCorridor(gq,x,z,P.corner.tunnelHalf-1.1):Math.abs((x-g.x)*g.alongX+(z-g.z)*g.alongZ)<g.width/2-.2)return false;}
 return true;}
const cornerIn=(q:CornerQ,x:number,z:number)=>{const A=cornerAxisOf(q);return -((x-A.x)*A.nx+(z-A.z)*A.nz);};

/** The corridor's axis (unit, the camera's "dir +1" heading) of a zone, into `o`; STAND: the inward normal. */
function axisOf(key:number,x:number,z:number,o:{x:number;z:number}){const k=key>>4,i=key&15;
 if(k===VIEW.STAND){const n=outward(x,z);o.x=-n.x;o.z=-n.z;}
 else if(k===VIEW.RING){const n=outward(x,z);o.x=n.z;o.z=-n.x;}
 else if(k===VIEW.PASS){o.x=-gates[i].outX;o.z=-gates[i].outZ;}
 else if(k===VIEW.WALL){const n=wallNormal(x,z);o.x=-n.z;o.z=n.x;}/* polish2-P4: along the wall (its tangent) */
 else if(k===VIEW.STAIR){if(i<VOM0){o.x=0;o.z=1;}else if(i<RADIAL){const v=voms[i-VOM0];o.x=v.ux;o.z=v.uz;}
  else{const q=cornerOf(x,z),lx=Math.abs(x-C0.x),lz=Math.abs(z-C0.z);if(q&&lx>CX&&lz>CZ){const A=cornerAxisOf(q);o.x=A.nx;o.z=A.nz;}else if(lx>CX){o.x=Math.sign(x-C0.x);o.z=0;}else{o.x=0;o.z=Math.sign(z-C0.z);}}}/* a straight stand's aisle runs exactly along its normal (outward() leans toward the centre spot: the camera sat off the aisle's line) *//* stadium-open: a vomitory's axis up its treads; a radial aisle's = the stand's outward normal (up the rake) */
 return o;}

/** polish2-P4: a stair camera's side step (see sideStep): the stair's axis (u), the side toward the pitch (s), a point on its centre line,
 *  the camera height (local) over which it may leave the stair's width (free), the room inside it, the distance kept */
const SD2={on:false,ux:0,uz:1,sx:1,sz:0,ox:0,oz:0,free:0,wfree:0,room:1,froom:99,min:STAIR_MIN,step:Infinity},SC={x:0,z:0};
/** X moved sideways (toward the pitch) until it is >= SD2.min (horizontal) from the walker; inside the stair's width unless the camera is
 *  higher than SD2.free and the walker's floor (local, h) at least SD2.wfree (on the landing: no rail between them) */
function sideStep(X:{x:number;z:number},px:number,pz:number,y:number,h:number){const a=(X.x-px)*SD2.ux+(X.z-pz)*SD2.uz,q=SD2.min*SD2.min-a*a;if(q<=0)return;
 const lw=(px-SD2.ox)*SD2.sx+(pz-SD2.oz)*SD2.sz,lc=(X.x-SD2.ox)*SD2.sx+(X.z-SD2.oz)*SD2.sz,want=Math.min(y-P.baseY>SD2.free&&h>=SD2.wfree?SD2.froom:SD2.room,Math.max(lc,lw+Math.sqrt(q)));
 if(want>lc){const m=Math.min(want-lc,SD2.step);X.x+=SD2.sx*m;X.z+=SD2.sz*m;}}
/** OWN-CAM (Dec 23 2026; owner: "there seems to be issues when turning and the camera changes and is glitchy"): in a gate passage the view CUT by 178 deg
 *  in one frame 0.3 s after the stick was pulled back, round the ring it waited 0.6 s and then swung with up to 17 deg a frame while the lens passed the
 *  player. Now it turns as it does everywhere else (camViews lag_turnback, same switch): it starts with the pull, at <= max rad/s and acc rad/s^2,
 *  round the side with more room, on an arm that is short enough for the walls BEFORE it gets there (in / out: m/s). A new zone's swing stays as it was: slower, it met the tunnels' lintels. trail: how fast the camera's lag behind a walker comes round (1/s). */
export const TURN={acc:24,max:5.8,in:13,out:9,near:2.2,go:.7,trail:6,phone:145*Math.PI/180,keys:2.3} as const;
export function turnWanted(q=typeof location==='undefined'?'':location.search){try{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&p.get('lag_turnback')!=='0';}catch{return true;}}
/** the stick pulled toward the camera (keys: S, S + A, S + D; a thumb: within 35 deg of straight down) */
export const pullsBack=(sx:number,sy:number)=>Math.abs(Math.atan2(sx,-sy))>=(sx===0||Math.abs(Math.abs(sx)-Math.abs(sy))<1e-6?TURN.keys:TURN.phone);
/** open floor for the turning camera (ground passages + ring, mid concourse, the wall walk) */
function roomy(kind:ViewKind,key:number,px:number,pz:number,x:number,z:number,h:number){
 if(kind===VIEW.WALL)return wallD(x,z)>=.8;const r=ringAt(x,z),d=r.d,oS=r.oS;
 if(kind===VIEW.RING&&(key&15)===MID)return d>=LB+.6&&d<=oS-.6&&!voms.some(v=>x>v.x0-.3&&x<v.x1+.3&&z>v.z0-.3&&z<v.z1+.3);
 if(d>=LB+.6&&d<=oS-.6)return true;
 for(let i=0;i<gates.length;i++){const g=gates[i],gq=gateQ[i],o=(x-g.x)*g.outX+(z-g.z)*g.outZ,a=Math.abs((x-g.x)*g.alongX+(z-g.z)*g.alongZ);if(o>LEAD_OUT||o< -45)continue;
  if(gq?inCornerCorridor(gq,x,z,(d<LB?P.corner.vomHalf:P.corner.tunnelHalf)-.7):a<g.width/2-.7){const q=screenOf(i);return !q||((px-g.x)*g.outX+(pz-g.z)*g.outZ-q.o)*(o-q.o)>0;}}
 return kind===VIEW.PASS&&!inS2Bowl(x,z,0)&&wallD(x,z)>1||h<1&&d<-.5;}
function roomAt(kind:ViewKind,key:number,px:number,pz:number,yaw:number,max:number,h:number){const fx=Math.sin(yaw),fz=Math.cos(yaw);let t=.6;
 for(;t<max;t+=.5)if(!roomy(kind,key,px,pz,px-fx*t,pz-fz*t,h)){let a=t-.5,b=t;for(let i=0;i<4;i++){const m=(a+b)/2;if(roomy(kind,key,px,pz,px-fx*m,pz-fz*m,h))a=m;else b=m;}return a;}
 return max;}
export type InteriorState={/** OWN-CAM: the view is on its way round */turning?:boolean;/** probes: true = the follow camera keeps it (A/B cost at one spot) */off:boolean;key:number;kind:ViewKind;w:number;dir:1|-1;yaw:number;flips:number;cam:{x:number;y:number;z:number};look:{x:number;y:number;z:number};fov:number;far:number;ctl:number;/** round3-merge: the far limit for the ISLAND in this view (mount.ts hides island meshes past it; the bowl keeps `far`) */islandFar?:number};
/** The view's whole state machine (pure: Node tests run it on scripted walks). step(): the walker at (px, floor y, pz), facing `yaw`
 *  (the game's: +z at 0); busy = flying / seated / a lesson / a live match / an emote's camera: the follow camera keeps it. */
export function createInteriorView(soft=turnWanted()){
 let key=-1,dir:1|-1=1,flips=0,revT=0,w=0,yawE=Math.atan2(-16,-33),B=0,H=0,A=0,LH=0,floorE=NaN,lastX=NaN,lastZ=NaN,vx=0,vz=0,fovK=40,farK=500,synced=false;
 let skyS:0|1|-1=0;/* week-W1: the terrace camera's side (0 = not chosen yet) */let ctlYaw=0,ctlKey=-1,ctlFlips=0,ctlW=0,ctlOn=false,held=false,gripA=0,outT=0,leftWall=false,leftOrbit=false,lvY=0,lvP=0,lvOK=false;/* round3-R4: the view's last yaw / pitch (rad) */
 const st:InteriorState={off:false,key:VIEW.OUT*16,kind:VIEW.OUT,w:0,dir:1,yaw:0,flips:0,cam:{x:0,y:0,z:0},look:{x:0,y:0,z:0},fov:40,far:500,ctl:0};
 /* OWN-CAM: the turn: on, its rate (rad/s), side, goal; the arm short of its length; the lag it starts with; the stick's pull */let tn=false,circ=false,tw=0,ts:0|1|-1=0,tg=0,short=false,ex=0,ez=0,pulled=false,pWas=false,pAng=0,pT=0;
 const ax={x:0,z:0},cv={x:0,y:0,z:0},/* Y4: the spring on its own fixed clock: the drawn offset last added to st.cam (taken off again before the spring steps), the target
    last frame, the time since the last step */off={x:0,y:0,z:0},tp={x:0,y:0,z:0},pv={x:0,y:0,z:0};let acc=0;
 const ang=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
 function pickDir(k:number,px:number,pz:number,face:number,h:number){axisOf(k,px,pz,ax);
  if(tn&&k>>4!==VIEW.STAIR){const c=Math.sin(tg)*ax.x+Math.cos(tg)*ax.z;if(Math.abs(c)>.35)return c>=0?1:-1;}/* OWN-CAM: a turn on its way keeps its goal into the next zone */const sp=Math.hypot(vx,vz),al=(vx*ax.x+vz*ax.z);
  if(sp>.6&&Math.abs(al)>.5*sp)return al>=0?1:-1;
  /* stadium-open: stepping onto a stair from its side (a landing): from the top it looks DOWN the stair, from the foot UP it */
  /* week-W1 (audit F3: on the east lower stand's aisle at +21 the camera looked UP the steps, at the seats): stepping onto a RADIAL aisle
     from its side (walking along a row, standing, a spawn / teleport) looks DOWN it, toward the pitch, as the stand camera round it does
     (no swing to the seats and back crossing an aisle); only walking up its line turns the camera to look up it (the velocity rule above) */
  if(k===VIEW.STAIR*16+RADIAL)return -1;
  if(k>>4===VIEW.STAIR&&(k&15)>=VOM0){const lo=(k&15)===RADIAL?(h<P.concourse.top?0:AISLE_H):P.concourse.top,hi=(k&15)===RADIAL?(h<P.concourse.top?P.concourse.top:P.outer.top):AISLE_H;return h>(lo+hi)/2?-1:1;}
  /* week-W1 (audit A-09: after a teleport / spawn at Gate A / C's threshold the camera stood inside the tunnel looking OUT at the walker,
     who then walked toward the screen): a walker standing in a gate's zone (a spawn, a teleport, a stop) gets the camera behind them
     looking IN, toward the pitch; walking (the velocity rule above) still picks the way they go */
  if(k>>4===VIEW.PASS&&sp<.3)return 1;
  const cf=Math.sin(yawE)*ax.x+Math.cos(yawE)*ax.z;if(Math.abs(cf)>.35)return cf>=0?1:-1;// keep the way the camera already looks
  return Math.sin(face)*ax.x+Math.cos(face)*ax.z>=0?1:-1;}
 return {state:st,
  /** One frame. cam0 / look0 = the follow camera's pose (for the blend); aspect (portrait lens). */
  step(px:number,floor:number,pz:number,face:number,dt:number,busy:boolean,reduced:boolean,cam0:{x:number;y:number;z:number},aspect:number,/** OWN-CAM: the pose Behind you / Eye level drew last: the view goes on from it */last:LowCam['last']=null){
   /* stadium-fix12 (interior "west phone": a walker that SPAWNS in a zone (a load / respawn / teleport at a gate) started the 0.6 s blend
      from the follow camera's fixed offset, which there sat inside the West Gate's rooftop parapet for 6 frames): a spawn (first frame, or
      a > 8 m jump) places this view's camera at once (weight 1, no easing) when its zone is an inside one */
   const spawn=!(lastX===lastX)||Math.hypot(px-lastX,pz-lastZ)>8;if(spawn){reduced=true;vx=vz=0;}
   const d=Math.min(.1,Math.max(0,dt));if(lastX===lastX&&d>0&&!spawn){const k=1-Math.exp(-d*8);vx+=((px-lastX)/d-vx)*k;vz+=((pz-lastZ)/d-vz)*k;}lastX=px;lastZ=pz;
   const h=floor-P.baseY;let nk=zoneAt(px,pz,h,key);
   /* polish2-P4: walking PAST a gate's apron along the wall keeps the wall (or follow) camera: only heading in (or standing on its lead-in
      after a spawn) turns to the gate's corridor view */
   if(((key>>4)===VIEW.WALL||(key>>4)===VIEW.OUT&&key>=0)&&(nk>>4)===VIEW.PASS&&!inS2Bowl(px,pz,0)){const g=gates[nk&15],sp=Math.hypot(vx,vz);if(sp<.3||-(vx*g.outX+vz*g.outZ)<.6*sp)nk=key;}
   /* deck-occl: the same inside: walking ALONG the pitch-side apron past a gate's mouth (the Main Entrance / West Gate trench through the
      lower rows) keeps the stand camera; only heading in (or standing on it after a spawn) turns to the passage camera (it sat in the
      trench, low, and saw the walker who had stepped past its mouth through the rows' end faces for ~0.6 s) */
   if(h<.3&&ringAt(px,pz).d<0){const sp=Math.hypot(vx,vz);
    if((key>>4)===VIEW.STAND&&(nk>>4)===VIEW.PASS){const g=gates[nk&15];if(sp<.3||vx*g.outX+vz*g.outZ<.6*sp)nk=key;}
    /* and stepping off a mouth sideways (along the apron) hands back at once (the zone's 0.9 m hysteresis kept the trench camera) */
    else if((key>>4)===VIEW.PASS&&nk===key&&sp>=.3){const g=gates[key&15],raw=classify(px,pz,h);if((raw>>4)===VIEW.STAND&&Math.abs(vx*g.outX+vz*g.outZ)<.6*sp)nk=raw;}}
   /* x2: heading IN along a gate's axis outside the bowl: the passage view a little sooner (LEAD_IN) */
   if((nk>>4)!==VIEW.PASS&&h<3&&!inS2Bowl(px,pz,0)){const sp=Math.hypot(vx,vz);if(sp>.6)for(let i=0;i<gates.length;i++){const g=gates[i],o=(px-g.x)*g.outX+(pz-g.z)*g.outZ,a=(px-g.x)*g.alongX+(pz-g.z)*g.alongZ;
     if(o>-1&&o<Math.max(gateLead[i],LEAD_IN+LEAD_IN_V*sp)&&Math.abs(a)<g.width/2-.3&&-(vx*g.outX+vz*g.outZ)>.8*sp){nk=VIEW.PASS*16+i;break;}}}
   /* x2: walking OUT through a gate the passage camera (behind, inside the mouth) keeps the view until it is out of the mouth too */
   if((key>>4)===VIEW.PASS&&(nk>>4)!==VIEW.PASS&&dir<0&&w>0&&!inS2Bowl(px,pz,0)){const g=gates[key&15],o=(px-g.x)*g.outX+(pz-g.z)*g.outZ,a=(px-g.x)*g.alongX+(pz-g.z)*g.alongZ;if(o<Math.max(LEAD_OUT,gateLead[key&15])&&Math.abs(a)<g.width/2+1)nk=key;}
   {const G=camLow();if(G&&G.on&&!G.allow)nk=VIEW.OUT*16;}/* CAM-P0i: the gate lead-in / walk-out rules above wait for the views' hand-over too */
   /* week-W1 (F3): at a lower aisle's head (rows 13-14) the concourse rail stands either side of the aisle's gap: a walker kept on the aisle's
      camera by the zone's 0.9 m hysteresis but standing beside the gap was hidden by the rail from that camera (it looks through the gap):
      there the stand camera (which clears the rail) takes over at once */
   if(nk===VIEW.STAIR*16+RADIAL&&h<P.concourse.top&&ringAt(px,pz).d>LB-2&&!inLowAisle(px,pz,-.1))nk=VIEW.STAND*16;
   const kind=(nk>>4) as ViewKind;
   if(nk!==key){const was=key;key=nk;if(kind===VIEW.RING||kind===VIEW.PASS||kind===VIEW.STAIR||kind===VIEW.WALL)dir=(was>>4)===kind&&kind===VIEW.RING?dir:pickDir(nk,px,pz,face,h);revT=0;leftWall=(was>>4)===VIEW.WALL&&kind===VIEW.OUT;leftOrbit=leftWall||was===VIEW.STAIR*16+RADIAL&&kind===VIEW.OUT;outT=0;}
   const active=kind!==VIEW.OUT&&!busy&&!st.off;
   /* polish2-P4: leaving the wall walk (the follow camera is clear of the wall again) or a rim / upper stair onto the rooftop, this view
      first ORBITS to the follow camera's pose (round the open side, rising and pulling back), then hands over: a straight blend between the
      two (they look 120-150 deg apart) dipped to -71 deg (wall) / -47 deg (rim top) and grazed the wall */
   const fhx=px-cam0.x,fhz=pz-cam0.z,fyT=Math.atan2(fhx,fhz),fB=Math.hypot(fhx,fhz),fH=cam0.y-floor;
   const orbitOut=kind===VIEW.OUT&&leftOrbit&&!busy&&!st.off&&w>0&&outT<1.6,aligned=Math.abs(ang(fyT-yawE))<.25&&Math.abs(B-fB)<4&&Math.abs(H-fH)<3;if(orbitOut)outT+=d;
   floorE=floorE===floorE&&Math.abs(floor-floorE)<6?floorE+(floor-floorE)*(reduced?1:1-Math.exp(-d*7)):floor;
   if(!active&&w===0){// the follow camera's pose read as this view's numbers: entering starts from where the camera is (no swing)
    const hx=px-cam0.x,hz=pz-cam0.z;yawE=Math.atan2(hx,hz);B=Math.hypot(hx,hz);H=cam0.y-floorE;A=2;LH=.8;synced=true;}
   // the corridor's camera end: walking back toward it for REVERSE_HOLD s turns it round (once; a held stick keeps its frame)
   if(active&&kind!==VIEW.STAND){axisOf(key,px,pz,ax);const al=(vx*ax.x+vz*ax.z)*dir,sp=Math.hypot(vx,vz);
    /* polish2-P4 (G2): on a stair's top landing the camera end turns round sooner (the walker is still on the landing: room beside them) */
    const si0=key&15,rh=kind===VIEW.STAIR&&si0<RADIAL&&h>=(si0<VOM0?P.concourse.top:AISLE_H)-.3?REVERSE_HOLD*.4:kind===VIEW.PASS?REVERSE_HOLD*PASS_HOLD:REVERSE_HOLD;
    if(al< -1&&-al>.7*sp)revT+=d;else revT=Math.max(0,revT-2*d);/* OWN-CAM: pulled back = round at once, not after rh s of walking at the lens */
    const pb=pulled&&kind!==VIEW.STAIR;/* a stair keeps its own turn (after rh, at most 240 deg/s): at once it looked down 43 deg from over the walker */if(revT>=rh||pb){dir=-dir as 1|-1;revT=0;flips++;tn=false;circ=soft&&(kind===VIEW.PASS||kind===VIEW.RING||kind===VIEW.WALL);
     /* night-H (NIGHT-G strips: walking OUT of Main / Gate B / C after standing in the passage (a spawn / teleport puts the camera on the
        outer side looking IN, week-W1 A-09) or after walking in and turning round: this camera end turned round by easing its yaw ~180 deg
        about the walker, so for ~1/3 s it stood beside the walker looking at the passage's side wall: the wall filled the phone screen and
        the walker was off it (7-10 frames per turn, every gate, phone): in a gate passage / tunnel (no room to orbit) the new end is a CUT
        (as the West Gate's doorway cut): yaw, distance and camera placed at the new end's clamped target this frame */
     const s0=screenS(key&15,px,pz),s1=screenS(key&15,px+vx*TURN.go,pz+vz*TURN.go);if(kind===VIEW.PASS&&(!soft||Math.min(Math.abs(s0),Math.abs(s1))<TURN.near||s0*s1<0)){reduced=true;circ=false;}/* (OWN-CAM: only when the turn would end in or past the West Gate's glass doors, where no arm fits, it is still a cut) */}}
   pulled=false;if(!active&&!(w>0)||reduced||kind===VIEW.OUT||kind===VIEW.STAIR){tn=circ=short=false;tw=0;}
   if(active&&w===0&&last&&!spawn){w=1;const q=last,l=Math.hypot(q.lx-q.dx,q.lz-q.dz)||1;B=Math.hypot(q.dx,q.dz);yawE=Math.atan2(q.lx-q.dx,q.lz-q.dz);H=floor+q.dy-floorE;A=CAM[kind as 1].A;LH=H+(q.ly-q.dy)/l*(B+A);
    st.cam.x=px+q.dx;st.cam.y=floor+q.dy;st.cam.z=pz+q.dz;off.x=off.y=off.z=0;cv.x=pv.x=vx;cv.z=pv.z=vz;cv.y=pv.y=0;tp.x=px-Math.sin(yawE)*B;tp.y=st.cam.y;tp.z=pz-Math.cos(yawE)*B;acc=0;tn=short=false;tw=0;}
   w=active?(spawn?1:Math.min(1,w+d/BLEND_S)):orbitOut&&!aligned?w:Math.max(0,w-d/BLEND_S);
   const k=kind===VIEW.OUT?(orbitOut?5:1):kind as 1|2|3|4|5,R0=CAM[k],wk=kind===VIEW.WALL||orbitOut&&leftWall;
   if(w>0||active){
    const sdOn=SD2.on;SD2.on=false;axisOf(key,px,pz,ax);const isMid=kind===VIEW.RING&&(key&15)===MID,si=key&15,vomI=kind===VIEW.STAIR&&si>=VOM0&&si<RADIAL?si-VOM0:-1,radial=kind===VIEW.STAIR&&si===RADIAL;
    let hx=ax.x*(kind===VIEW.STAND?1:dir),hz=ax.z*(kind===VIEW.STAND?1:dir);
    if(isMid){const n=outward(px,pz);hx-=n.x*MID_IN;hz-=n.z*MID_IN;}/* stadium-open: the corridor camera turned toward the pitch (the balcony side in view) */
    let yT=orbitOut?fyT:kind===VIEW.OUT?yawE:Math.atan2(hx,hz);
    const ky=reduced?1:1-Math.exp(-d*5),kp=reduced?1:1-Math.exp(-d*4);
    let Bt:number=R0.B;if(kind===VIEW.STAND&&h>=HIGH){const r=ringAt(px,pz),gap=(h>P.concourse.top+2?AISLE_BACK:r.oS)-r.d;Bt=Math.max(4,R0.B-Math.max(0,3.5-gap)*2);}
    let Ht:number=isMid?MID_H:R0.H;if(kind===VIEW.STAND&&Bt<R0.B)Ht+=(R0.B-Bt)*.5;/* near a deck's back wall band: closer and steeper (over the band: the 'hidden' arrow reads it) */
    /* week-W1 (audit F3: the lower stand's top rows): in front of the mid concourse's front rail the camera behind is under the upper deck's
       soffit (below), so its line to the walker's chest crossed the rail (1.1 m over the concourse, i.e. over a top-row walker's chest):
       the camera comes in until that line clears the rail's top (row 14: ~3.2 m back + 4.9 m up; row 13 ~6.5 m; rows <= 12 unchanged) */
    if(kind===VIEW.STAND&&h<P.concourse.top){const dw=ringAt(px,pz).d,ch=h+1.2,rt=P.concourse.top+P.decks.rail.h+RAIL_M;
     if(dw<LB-RAIL_F&&rt>ch){const cyl=Math.min(h+Ht,MID_CEIL-P.baseY),m=(cyl-ch)*(LB-RAIL_F-dw)/(rt-ch);if(m<Bt)Bt=Math.max(STAND_MIN,m);}}
    if(kind===VIEW.STAND&&h>=AISLE_H-.3)Ht=Math.min(Ht,AISLE_HMAX);/* polish2-P4 (G3: the upper aisle's camera sat 10-12 m over the walker, looking down on steps): <= 7 m */
    let At=R0.A*Bt/R0.B,LHt=isMid?MID_LH:R0.LH;const sky=kind===VIEW.STAND&&inS2Skybox(px,pz,P.baseY+h);
    /* week-W1 (audit F2, the "upper aisle, east stand" = the VIP terrace + the cross aisle in front of it: the camera 1-2 m behind the walker
       at 3 m, the head filling a third to half of the screen; the north / south / west aisles are not in a skybox and were right): the
       terrace is open to the sky (no roof), so the camera goes UP (SKY_H over the floor, over the back wall's top: the wall is behind it),
       stays in front of the back wall, and is at least SKY_D m from the walker (horizontal): when the room behind is shorter it moves along
       the terrace toward the box's nearer end (so it always looks in toward the pitch's middle; kept within 1 m of the centre line),
       inside the box's side walls (in a back corner it is closer and steeper: >= 4.8 m from the chest); it looks past the walker so the
       walker sits at ~SKY_Y of the screen height (the pitch over them) */
    if(sky){const dW=(px-C0.x)*SKY_N.x+(pz-C0.z)*SKY_N.z,aW=(px-C0.x)*SKY_T.x+(pz-C0.z)*SKY_T.z,rb=Math.max(.5,S2_SKYBOX.back-.5-dW),fit=S2_SKYBOX.a-SKY_SIDE;
     if(aW>1)skyS=1;else if(aW< -1)skyS=-1;else if(!skyS)skyS=aW>=0?1:-1;let sd=0;if(rb<SKY_D){const want=Math.sqrt(SKY_D*SKY_D-rb*rb);sd=skyS*Math.max(0,Math.min(want,fit-skyS*aW));}
     const bx=Math.min(rb,SKY_BMAX),D=Math.hypot(bx,sd);yT=Math.atan2(-(SKY_N.x*bx+SKY_T.x*sd),-(SKY_N.z*bx+SKY_T.z*sd));Bt=D;Ht=SKY_H;At=SKY_A;
     const hv=((aspect<.85?R0.fovP:R0.fov)/2)/57.29578,pw=Math.atan2(Ht-1.2,D),pl=pw-Math.atan(2*(SKY_Y-.5)*Math.tan(hv));LHt=Ht-(D+At)*Math.tan(pl);}
    else skyS=0;/* (was stadium-join2 / polish2-P4: 3 m up, in front of the back wall, 12 m ahead at 26 deg down) */
    if(kind===VIEW.PASS&&gateQ[key&15]&&ringAt(px,pz).d<VOM_BRIDGE)Ht=6.5;/* the corner vomitory's open trench (rows <= 3.5 m cut): look down into it over its walls */
    if(orbitOut){Bt=fB;Ht=fH;At=2;LHt=.8;}
    if(kind!==VIEW.OUT||orbitOut){let dy=ang(yT-yawE);
     if(soft&&kind===VIEW.STAIR&&sdOn&&Math.abs(dy)>2.95){const q=Math.sin(yawE)*SD2.sz-Math.cos(yawE)*SD2.sx;if(Math.abs(q)>.3&&q*dy<0)dy-=2*Math.PI*Math.sign(dy);}/* OWN-CAM: half a circle: round by the side the camera steps to (sideStep below). Which way was a matter of a millimetre, and the wrong one looked down 52 deg from over the walker */
     /* polish2-P4: the wall camera turning round (walked back along the wall) swings round the walker's OPEN side (never through the wall) */
     if(wk&&Math.abs(dy)>1.6){const n=wallNormal(px,pz),di=ang(Math.atan2(-n.x,-n.z)-yawE);if(Math.sign(di)!==Math.sign(dy))dy-=2*Math.PI*Math.sign(dy);}
     /* OWN-CAM: a big swing: the shared turn */
     const orb=circ&&(kind===VIEW.PASS||kind===VIEW.RING||kind===VIEW.WALL);
     if(soft&&!reduced&&kind!==VIEW.STAIR&&!orbitOut){if(!tn&&circ){tn=true;ts=0;if(orb){short=true;ex=st.cam.x-off.x-tp.x;ez=st.cam.z-off.z-tp.z;const l=Math.hypot(ex,ez);if(l>2.5){ex*=2.5/l;ez*=2.5/l;}
       if(Math.abs(dy)>1.6){const a=roomAt(kind,key,px,pz,yawE+Math.PI/2,Bt,h),b=roomAt(kind,key,px,pz,yawE-Math.PI/2,Bt,h);ts=Math.abs(a-b)<.4?(dy>=0?1:-1):a>b?1:-1;}}}
      if(tn){tg=yT;if(ts&&Math.abs(dy)>1.6&&Math.sign(dy)!==ts)dy+=2*Math.PI*ts;if(Math.abs(dy)<1.2)ts=0;}}
     if(tn){const v=Math.sign(dy)*Math.min(TURN.max,Math.sqrt(2*TURN.acc*.8*Math.abs(dy)),Math.abs(dy)/Math.max(d,1e-3)),m=TURN.acc*d;tw+=Math.max(-m,Math.min(m,v-tw));yawE+=tw*d;
      if(orb){/* the arm the walls leave on the way round, seen ahead */let r=Bt;const go=dy-tw*d,n=Math.ceil(Math.abs(go)/.2);for(let i=0;i<=n;i++){const a=n?go*i/n:0;r=Math.min(r,roomAt(kind,key,px,pz,yawE+a,Bt,h)+Math.abs(a)/TURN.max*TURN.in*.7);}
       r=Math.max(TURN.near,r);B+=Math.max(-TURN.in*d,Math.min(TURN.out*d,r-B));}else B+=(Bt-B)*kp;
      if(Math.abs(dy-tw*d)<.004&&Math.abs(tw)<.5){tn=circ=false;tw=0;}H+=(Ht-H)*kp;A+=(At-A)*kp;LH+=(LHt-LH)*kp;}
     else{
     let yd=dy*ky;if(kind===VIEW.STAIR&&(key&15)!==RADIAL&&!reduced){const m=STAIR_YAW_RATE/57.29578*d;yd=Math.max(-m,Math.min(m,yd));}/* round3-R4: the stair camera's end turns round at <= 240 deg/s (it swung 230 deg in 0.25 s at the vomitory top) */
     yawE+=yd;B+=short?Math.min(TURN.out*d,(Bt-B)*(1-Math.exp(-d*8))):(Bt-B)*kp;H+=(Ht-H)*kp;A+=(At-A)*kp;LH+=(LHt-LH)*kp;if(short&&(B>Bt*.98||!orb))short=false;}}
    const fx=Math.sin(yawE),fz=Math.cos(yawE);const rho=short?Math.min(1,B/Math.max(1,Bt)):1,rigid=tn&&circ&&(kind===VIEW.PASS||kind===VIEW.RING||kind===VIEW.WALL);let cx=px-fx*B,cz=pz-fz*B,cy=floorE+1.2+(H-1.2)*rho;
    if(rigid){const k=1-Math.exp(-d*TURN.trail),t=2/SPRING-TRAIL_DT;ex+=(-vx*t-ex)*k;ez+=(-vz*t-ez)*k;cx+=ex;cz+=ez;}/* OWN-CAM: on the turn's circle, with the trail the spring has behind a walker (it cut the circle's corner, past the player) */
    // keep the camera in the walker's space: round the ring between the lower deck's back and the outer block; across a passage /
    // tunnel inside its walls; over a stair inside its shaft; always under a ceiling at ground level
    if(kind===VIEW.RING){const r=ringAt(cx,cz),lo=LB+.6,hi=r.oS-.6,want=Math.max(lo,Math.min(hi,r.d));if(want!==r.d){const n=outward(cx,cz);cx+=n.x*(want-r.d);cz+=n.z*(want-r.d);}
     if((key&15)===MID){cy=Math.min(cy,MID_CEIL);/* stadium-fix12: no end clamp (the ring runs on through the corners: the camera follows it round) */
      /* stadium-fix10: behind the walker along the concourse, never into a vomitory's ramp / landing: closer behind the walker (in line: it stays in frame) */
      /* x2 (B6): 'in a vomitory' for the walker = on its level (beside its high part on the concourse floor is not); the camera: its strict rect */
      const vc=(x:number,z:number)=>voms.some(v=>x>v.x0-.05&&x<v.x1+.05&&z>v.z0-.05&&z<v.z1+.05);
      if(vc(cx,cz)&&!inVom(px,pz,h)){const x0=cx,z0=cz;for(let t=.1;t<=1.001&&vc(cx,cz);t+=.1){cx=x0+(px-x0)*t;cz=z0+(pz-z0)*t;}}}}/* stadium-fix9: the mid concourse: between its end walls, under the upper deck's soffit */
    else if(kind===VIEW.STAND){const r=ringAt(cx,cz);if(r.d>r.oS-.6&&cy<P.baseY+P.outer.top+.5){const n=outward(cx,cz),dd=r.oS-.6-r.d;cx+=n.x*dd;cz+=n.z*dd;}
     /* week-W1 (audit F3, "a blank back wall from the top row"): a walker on the LOWER rows whose camera is back under the upper deck's
        overhang: the camera stays under its soffit (over the rows / the mid concourse floor, looking out at the pitch under the deck's
        edge); it sat 9 m up, inside the upper deck's underside (the deck never drops over a walker under it) */
     if(h<P.concourse.top+.5&&ringAt(cx,cz).d>UF-.5)cy=Math.min(cy,MID_CEIL);
     /* week-W1: and never into a vomitory's slot (its side walls rise from the concourse to the upper aisle beside it: they hid the walker on
        rows 6-9 by the vomitories): in along the line toward the walker until clear */
     if(h<P.concourse.top&&vomAt(cx,cz)){const x0=cx,z0=cz;for(let t=.05;t<=1.001&&vomAt(cx,cz);t+=.05){cx=x0+(px-x0)*t;cz=z0+(pz-z0)*t;}}}/* stadium-fix9 (HARD RULE): the stand camera never goes into the outer block (the shell is never seen from inside) */
    else if(kind===VIEW.PASS){const g=gates[key&15],gq=gateQ[key&15],ra=ringAt(cx,cz),half=(gq&&ra.d<LB?P.corner.vomHalf:g.width/2)-.7,
      across=(cx-g.x)*g.alongX+(cz-g.z)*g.alongZ,pa=(px-g.x)*g.alongX+(pz-g.z)*g.alongZ,want=gq&&ra.d<LB?Math.max(-1.2,Math.min(1.2,pa))/* the corner vomitory narrows to ~2.5 m at the pitch: in line with the walker, near its axis */:Math.max(-half,Math.min(half,pa*.5+(rigid?0:across-pa)));
     /* x2 (B2): a gate with a glazed screen: the camera in the walker's doorway (its line never behind the centre panel or a jamb) */
     /* (eased in over the last 3 m to the screen: elsewhere the usual framing, off the passage's side wall) */
     const sq=screenOf(key&15),lk=sq?Math.max(0,Math.min(1,(3-Math.abs((px-g.x)*g.outX+(pz-g.z)*g.outZ-sq.o))/2)):0,wantS=sq?want+((pa>=0?1:-1)*Math.max(sq.a0+SCREEN_SIDE,Math.min(sq.a1-SCREEN_SIDE,Math.abs(pa)))-want)*lk*lk*(3-2*lk):want;
     /* OWN-CAM: across the passage in mid-turn the arm itself keeps inside the walls */
     const mv0=rigid?(wantS-pa)*(fx*g.outX+fz*g.outZ)**2:wantS-across;
     cx+=g.alongX*mv0;cz+=g.alongZ*mv0;
     /* a walker standing in front of the centre panel / a jamb (a spawn, a stop off the lanes): no doorway between them: the camera stays on
        the walker's side of the screen (closer behind them) */
     if(sq){const op=(px-g.x)*g.outX+(pz-g.z)*g.outZ,oc=(cx-g.x)*g.outX+(cz-g.z)*g.outZ;if((op-sq.o)*(oc-sq.o)<0&&Math.abs(op-sq.o)>.3){const t=(sq.o-op)/(oc-op),ac=Math.abs(pa+(wantS-pa)*t);
      if(ac<sq.a0+.3||ac>sq.a1-.3){const to=sq.o+Math.sign(op-sq.o)*.6-oc;cx+=g.outX*to;cz+=g.outZ*to;}}}
     /* the walker in a doorway's lane: close in toward the screen, never on its other side (SCREEN_B / SCREEN_FACE above) */
     const ss=screenS(key&15,px,pz);if(ss===ss){const sg=ss>=0?1:-1,as=Math.abs(ss),oc=(cx-g.x)*g.outX+(cz-g.z)*g.outZ-sq!.o,dc=oc*sg;let wantD:number;
      if(dc>as){const t=Math.min(1,as/(SCREEN_APP+.6*Math.hypot(vx,vz))),/* a sprint closes in sooner (the spring's lag) */be=SCREEN_B+(dc-as-SCREEN_B)*t*t*(3-2*t);wantD=as+Math.min(dc-as,Math.max(SCREEN_B,be));}/* approaching: the screen ahead of the walker */
      else wantD=Math.max(Math.min(SCREEN_FACE,as/2),dc);/* crossed: between the walker and the screen */
      const mv=(wantD-dc)*sg;cx+=g.outX*mv;cz+=g.outZ*mv;}}
    else if(vomI>=0){/* stadium-open: a vomitory: the camera on the stair's centre line, never past its top end (the rows there), and under
       the soffit wherever it is not over the stair's open slot (behind the foot, on the concourse) */
     const v=voms[vomI],along=(cx-v.fx)*v.ux+(cz-v.fz)*v.uz;let al=Math.min(v.len-.3,along);
     /* round3-R4 (D-10: climbing, the camera behind the foot stayed under the concourse's soffit while the walker rose past it: 0.66 m over
        the walker): once the walker's floor + STAIR_HMIN (+ the spring's lag) nears the soffit, the camera moves up to the stair's foot line,
        into the open slot over the treads, where it can stay over the walker */
     if(al<SLOT0+.2){const need=floorE+STAIR_HMIN+.6-P.baseY,t=Math.max(0,Math.min(1,(need-(MID_CEIL-P.baseY-1.2))/1.2));al+=(SLOT0+.2-al)*t;}
     {const ox=v.fx+v.ux*al,oz=v.fz+v.uz*al,nx=-v.uz,nz=v.ux,off=(v.mx-v.fx)*nx+(v.mz-v.fz)*nz;cx=ox+nx*off;cz=oz+nz*off;}
     /* polish2-P4 (G2): never over the walker (the top end's clamp; a camera end turning round): sideways toward the pitch; out of the trench
        only near the top (over the rows there), inside it elsewhere */
     {const n=outward(v.mx,v.mz);let sx=-n.x,sz=-n.z;const sd=sx*v.ux+sz*v.uz;sx-=v.ux*sd;sz-=v.uz*sd;const sl=Math.hypot(sx,sz)||1;
      SD2.on=true;SD2.ux=v.ux;SD2.uz=v.uz;SD2.sx=sx/sl;SD2.sz=sz/sl;SD2.ox=v.mx;SD2.oz=v.mz;SD2.free=AISLE_H+1.2;SD2.wfree=AISLE_H-1.5;SD2.room=al>v.len-P.decks.vom.landing-.3?Math.max(P.decks.vom.width/2-.6,v.lr):P.decks.vom.width/2-.6;/* round3-R4 (D-10): on the top LANDING (6 m wide, open over it: the rows are cut there) the camera may stand beside the walker toward the aisle (it passed over the head at the 3 m trench's end: -82 deg) */SD2.froom=SD2.room;/* never out of its trench: over the rows beside it the view was all close-up steps (build 1's G-02 frames) */const bx=cx;SC.x=cx;SC.z=cz;sideStep(SC,px,pz,cy,h);cx=SC.x;cz=SC.z;if(typeof R4DBG!=='undefined'&&Math.abs(pz+17.5)<.6&&Math.abs(px+232)<1)console.log('DBG al',al.toFixed(2),'len',v.len.toFixed(2),'room',SD2.room.toFixed(2),'lr',v.lr,'bx',bx.toFixed(2),'cx',cx.toFixed(2),'cz',cz.toFixed(2),'p',px.toFixed(2),pz.toFixed(2),'yawE',(yawE*57.3).toFixed(0));}
     /* lifted so the line from the walker's chest to it clears the treads / the landing (descending: the camera is uphill; it sat level
        with the landing slab and hid the walker) */
     const run=P.decks.vom.treads*P.decks.vom.tread,surf=(q:number)=>q<=0?P.concourse.top:q>=run?AISLE_H:P.concourse.top+(AISLE_H-P.concourse.top)*q/run,aw=(px-v.fx)*v.ux+(pz-v.fz)*v.uz,yw=floorE+1.2;
     for(const t of LIFT_T){const need=P.baseY+surf(aw+(al-aw)*t)+(t<1?.45:2.2);if(need>yw+(cy-yw)*t)cy=yw+(need-yw)/t;}
     if(al<SLOT0)cy=Math.min(cy,MID_CEIL);/* round3-R4: the slot's end wall over the foot stands to SLOT0 (was 0: the camera sat in it) */
     /* polish2-P4 (G2): at the top end the camera stays in the trench just behind / beside the walker, LOW (an over-the-shoulder view down the
        stair): never higher than the walker's chest + 1.43 x its distance (the walker <= ~55 deg under it: the view looks down the stair) */
     if(aw>v.len-STAIR_MIN-1){const cdv=Math.max(.9,Math.hypot(cx-px,cz-pz));cy=Math.min(cy,floorE+1+cdv*1.43);}
     if(al>=SLOT0||floorE+STAIR_HMIN<=MID_CEIL)cy=Math.max(cy,floorE+STAIR_HMIN);/* round3-R4: never lower than STAIR_HMIN over the walker */}
    else if(radial){/* stadium-open: a radial aisle: on its line (the yaw); lifted so the line from the walker's chest to it clears the
       stand's surface (rows, the rim stair's steep slot, the rim parapet); never into the outer block under the rim; never past the lower
       deck's back under the upper deck (the mid slab) */
     const lowDeck=h<AISLE_H-.5,rim=rimStairAt(px,pz),yw=floorE+1.2,lift=()=>{for(const t of LIFT_T){const x=px+(cx-px)*t,z=pz+(cz-pz)*t,need=P.baseY+standTop(x,z,rim,lowDeck)+(t<1?.45:2.2);if(need>yw+(cy-yw)*t)cy=yw+(need-yw)/t;}};
     /* week-W1 (F3): a lower aisle runs on through the concourse rail's gap onto the mid concourse: its camera may follow it back there (under
        the soffit, out of the vomitories' slots) instead of stopping at the lower deck's back over a top-row walker's head (3.4 m, -80 deg) */
     lift();const r=ringAt(cx,cz),lim=lowDeck?r.oS-.6:r.oS-.6;if(r.d>lim&&(lowDeck||cy<P.baseY+P.outer.top+P.outer.parapet+.6)){const n=outward(cx,cz),dd=lim-r.d;cx+=n.x*dd;cz+=n.z*dd;lift();}
     if(lowDeck&&vomAt(cx,cz)){const x0=cx,z0=cz;for(let t=.05;t<=1.001&&vomAt(cx,cz);t+=.05){cx=x0+(px-x0)*t;cz=z0+(pz-z0)*t;}lift();}
     if(lowDeck&&ringAt(cx,cz).d>LB-P.upper.overhang-.5)cy=Math.min(cy,MID_CEIL);/* under the upper deck's overhang */}
    else if(wk){/* polish2-P4: the wall walk: WALL_OUT m further out than the walker, never closer to the wall than the walker + 1 m */
     const n=wallNormal(px,pz),nx=n.x,nz=n.z,want=Math.max(0,wallD(px,pz))+1;cx+=nx*WALL_OUT;cz+=nz*WALL_OUT;const dc=wallD(cx,cz);if(dc<want){const m=wallNormal(cx,cz);cx+=m.x*(want-dc);cz+=m.z*(want-dc);}}
    else if(kind===VIEW.STAIR){const s=stairs[key&15];cx=s.xc;cz=Math.min(s.z1-.6,cz);/* over the passage the lintel caps it; into the shaft a ramp (no step) */cy=Math.min(cy,P.baseY+SLAB-.7+2*Math.max(0,cz-s.z0),MID_CEIL);/* stadium-fix10: under the soffit line too: the shaft's bowl-side wall above the concourse opening hid the walker at the stair head */
     /* polish2-P4 (G2: turning round at the top, the camera clamped at the shaft's end hung over the walker: -84 to -89 deg while the key was
        held): never closer than STAIR_MIN m: it slides sideways toward the pitch (over the mid concourse once it is above its floor; inside
        the shaft's width below that) */
     /* polish2-P4: uphill of a walker who stopped at the foot the camera was under the treads (floor + 4.6 m < the stair 6 m up): lifted so the
        line from the walker's chest to it clears the treads (the vomitories' rule), then under the ceilings again */
     {const yw=floorE+1.2,surf=(z:number)=>P.baseY+P.concourse.top*Math.max(0,Math.min(1,(z-s.zFoot)/(s.zTop-s.zFoot)));for(const t of LIFT_T){const need=surf(pz+(cz-pz)*t)+(t<1?.45:1.8);if(need>yw+(cy-yw)*t)cy=yw+(need-yw)/t;}
      cy=Math.min(cy,P.baseY+SLAB-.7+2*Math.max(0,cz-s.z0),MID_CEIL);
      cy=Math.max(cy,Math.min(floorE+STAIR_HMIN,P.baseY+SLAB-.7+2*Math.max(0,cz-s.z0),MID_CEIL));/* round3-R4: >= STAIR_HMIN over the walker where the ceilings allow */}
     SD2.on=true;SD2.ux=0;SD2.uz=1;SD2.sx=-Math.sign(s.xc-C0.x);SD2.sz=0;SD2.ox=s.xc;SD2.oz=pz;SD2.free=P.concourse.top+1.4;SD2.wfree=P.concourse.top-2;SD2.room=P.decks.stair.width/2-.6;SD2.froom=P.decks.stair.width/2+1.25;/* just over the concourse's edge (further in, the shaft's undrawn back faces showed: stadium2-solid) */SC.x=cx;SC.z=cz;sideStep(SC,px,pz,cy,h);cx=SC.x;cz=SC.z;}
    if(h<HIGH&&(kind===VIEW.RING||kind===VIEW.PASS)){const c=Math.min(ceilingAt(cx,cz),ceilingAt(px,pz));if(cy>c-.7)cy=c-.7;
     /* week-W1 (gates: walking in through tunnels A-D, the walker stepping out of the bridged part into the open trench: its camera, still
        under the 4.5 m bridge / the 7 m slab behind, rose toward the trench's 6.5 m and its line to the walker crossed the bridge's ceiling
        and then the pitch-side lintel for 9 + 7 frames): the LINE to the walker's chest stays under every ceiling it passes (+ the
        lintel's depth on the camera's side of each point) */
     const ch=floorE+1.2,ll=Math.hypot(cx-px,cz-pz)||1,ux=(cx-px)/ll,uz=(cz-pz)/ll;
     for(const t of LINE_T){const x=px+(cx-px)*t,z=pz+(cz-pz)*t,cc=Math.min(ceilingAt(x,z),ceilingAt(x+ux*LINTEL_M,z+uz*LINTEL_M));if(cc<Infinity){const lim=ch+(cc-LINE_GAP-ch)/t;if(cy>lim)cy=lim;}}}/* under a low bridge the camera comes down to see under it */
    if(kind===VIEW.PASS){const cap=screenCap(key&15,px,pz,floorE,cx,cz);if(cy>cap)cy=cap;/* x2 (B2): through the screen's doorway, under its head */
     if(screenS(key&15,px,pz)===screenS(key&15,px,pz)){const lo=floorE+SCREEN_LOW+SCREEN_LOW_K*Math.hypot(cx-px,cz-pz);if(cy>lo)cy=lo;}}
    // the clamps above move the target with the zone (a ring's outer face changes depth at a corner, a stair's shaft): the camera eases
    // to it (no jump), and starts there when the view comes in from the follow camera (the blend weight does that ease)
    // a critically damped spring (smooth start and stop: no step in the camera's speed at a zone change or a clamp)
    st.cam.x-=off.x;st.cam.y-=off.y;st.cam.z-=off.z;off.x=off.y=off.z=0;/* Y4: the spring's own state (below) */
    if(rigid&&w>d/BLEND_S+1e-6){if(d>0){cv.x=pv.x=(cx-st.cam.x)/d;cv.y=pv.y=(cy-st.cam.y)/d;cv.z=pv.z=(cz-st.cam.z)/d;}st.cam.x=cx;st.cam.y=cy;st.cam.z=cz;acc=0;}
    else if(w<=d/BLEND_S+1e-6||reduced){st.cam.x=cx;st.cam.y=cy;st.cam.z=cz;cv.x=cv.y=cv.z=0;pv.x=pv.y=pv.z=0;acc=0;}
    else{const O=SPRING,c=st.cam,ox=c.x,oz=c.z,a0=acc,hs=TRAIL_DT;acc+=d;
     /* Y4: fixed TRAIL_DT steps, each with the target where it was at that instant (on the line from last frame's target to this one) */
     for(let t=hs-a0;acc>=hs-1e-9;t+=hs){const u=d>0?Math.min(1,t/d):1,tx=u>=1?cx:tp.x+(cx-tp.x)*u,ty=u>=1?cy:tp.y+(cy-tp.y)*u,tz=u>=1?cz:tp.z+(cz-tp.z)*u;/* (the frame's own target exactly at its end) */
      pv.x=cv.x;pv.y=cv.y;pv.z=cv.z;      cv.x+=(O*O*(tx-c.x)-2*O*cv.x)*hs;cv.y+=(O*O*(ty-c.y)-2*O*cv.y)*hs;cv.z+=(O*O*(tz-c.z)-2*O*cv.z)*hs;c.x+=cv.x*hs;c.y+=cv.y*hs;c.z+=cv.z*hs;acc-=hs;}
     // never slide in under a ceiling lower than the camera (it comes down first, then moves in: no clipping, no snap)
     if(kind!==VIEW.STAND&&kind!==VIEW.STAIR&&h<HIGH&&c.y>ceilingAt(c.x,c.z)-.6&&!(c.y>ceilingAt(ox,oz)-.6)){c.x=ox;c.z=oz;cv.x=cv.z=0;}
     // stadium-fix10: easing in to a stair camera from the mid concourse, the camera never crosses the outer block: inside the block it stays in the shaft's footprint
     if(kind===VIEW.STAIR&&(key&15)<VOM0){const sh=stairs[key&15],xa=Math.min(sh.x0,sh.x1)-.7,xb=Math.max(sh.x0,sh.x1)+.7,ok=(x:number,z:number)=>{const r3=ringAt(x,z);return r3.d<=r3.oS-.6||x>=xa&&x<=xb&&z<=sh.z1-.6;};
      if(!ok(c.x,c.z)&&ok(ox,oz)){if(ok(c.x,oz)){c.z=oz;cv.z=0;}else if(ok(ox,c.z)){c.x=ox;cv.x=0;}else{c.x=ox;c.z=oz;cv.x=cv.z=0;}}
      if(c.z>sh.z1-.6){c.z=Math.max(sh.z1-.6,c.z-.15);if(cv.z>0)cv.z=0;}}
     /* polish2-P4: the spring cuts the corner of a camera end's half-turn: the same side step on the camera itself (it never passes over the head) */
     if(SD2.on){SD2.min=STAIR_MIN*.85;SD2.step=20*d;
      sideStep(c,px,pz,c.y,h);SD2.min=STAIR_MIN;SD2.step=Infinity;}/* <= 20 m/s (no jump) *//* slides along the block's face (no jump); in line with the shaft at <= 4.5 m/s (past its end the block's face hid the walker) */
     /* x2 (B2): the spring's lag never carries the camera over the screen's door head while the screen is between it and the walker */
     if(kind===VIEW.PASS){/* the walker crossed the screen: the camera cuts through the doorway to its target on the walker's side */
      const sp=screenS(key&15,px,pz),sc=screenS(key&15,c.x,c.z),so=screenS(key&15,ox,oz),st2=screenS(key&15,cx,cz),side=(v:number,w2:number)=>v===v?v:w2;
      if(sp===sp&&side(sc,side(so,0))*sp<0&&side(st2,sp)*sp>=0){c.x=cx;c.y=cy;c.z=cz;cv.x=cv.y=cv.z=0;}
      const cap=screenCap(key&15,px,pz,floorE,c.x,c.z);if(c.y>cap){c.y=cap;if(cv.y>0)cv.y=0;}}
     // never into the outer block's solid ground floor: slide along it (x alone, z alone, else stay)
     if(solidAt(c.x,c.y,c.z)&&!solidAt(ox,c.y,oz)){if(!solidAt(c.x,c.y,oz)){c.z=oz;cv.z=0;}else if(!solidAt(ox,c.y,c.z)){c.x=ox;cv.x=0;}else{c.x=ox;c.z=oz;cv.x=cv.z=0;}}}
    if(vomI>=0){const v=voms[vomI],ca=(st.cam.x-v.fx)*v.ux+(st.cam.z-v.fz)*v.uz,lo=floor+STAIR_HMIN;if(st.cam.y<lo&&(ca>=SLOT0-.05||lo<=MID_CEIL)){st.cam.y=lo;if(cv.y<0)cv.y=0;}}/* round3-R4: the spring's lag on a climb never takes the camera under STAIR_HMIN over the walker (open slot / room under the soffit only) */
    /* polish2-P4: the wall camera's spring never carries it into the bowl's outer wall (pushed back out along the wall's normal) */
    if(wk&&st.cam.y<P.baseY+P.outer.top+P.outer.parapet+1){const dc=wallD(st.cam.x,st.cam.z);if(dc<1){const m=wallNormal(st.cam.x,st.cam.z);st.cam.x+=m.x*(1-dc);st.cam.z+=m.z*(1-dc);}}
    /* Y4 (owner Dec 15, iPhone: "when walking the view from the back is jittery"): the spring was stepped once per FRAME with the
       frame's dt; its semi-implicit step trails a walker by v x (2/SPRING - dt), so the trail changed with every frame's length: a phone's
       uneven frames (the 30-fps cap's 33 ms slots with a 50 / 17 ms one between) moved the camera ~6 cm toward / away from the walker
       on that frame and back after it, and with the look held on the walker the near passage walls and the scenery jumped (~20 px on a
       portrait lens; the island camera, 43 m off with a fixed heading, shows none of it). Now the spring steps on its OWN clock
       (TRAIL_DT, the 30-fps cap: at dt = 1/30 it is the old step exactly, every framing tuned at 30 fps unchanged), each step fed the
       target at that instant, and the drawn camera is the state carried forward (velocity + last step's change of it) over the time since the last step
       (off, taken off again before the next step). tests/stadium2-cam-jitter.cjs. */
    tp.x=cx;tp.y=cy;tp.z=cz;if(acc>0){const q=acc*acc*.5/TRAIL_DT;off.x=cv.x*acc+(cv.x-pv.x)*q;off.y=cv.y*acc+(cv.y-pv.y)*q;off.z=cv.z*acc+(cv.z-pv.z)*q;st.cam.x+=off.x;st.cam.y+=off.y;st.cam.z+=off.z;}
    const near=Math.min(1,Math.hypot(st.cam.x-px,st.cam.z-pz)/Math.max(1,B));/* clamped in close (a shaft's end): look nearer the walker */
    /* stadium-fix11 (interior: out of frame on phone corners / the concourse): a portrait lens is narrow (~18 deg each side): its look point
       stays nearer the walker (PORTRAIT_LEAD of the look-ahead), so a camera the ring's walls push sideways in a turn keeps them in frame */
    const lead=kind===VIEW.OUT&&!orbitOut?0:wk||sky?1:aspect<.85&&kind!==VIEW.PASS?(radial?.15:PORTRAIT_LEAD):1;/* stadium-open: a radial stair on a phone (the lifted camera over a steep run): look nearly at the walker */st.look.x=px+fx*A*near*lead*rho;st.look.y=floorE+LH;st.look.z=pz+fz*A*near*lead*rho;
    /* polish2-P4: the wall camera aims along its own line through the walker (its spring trails a half-turn: the walker stays mid-frame on a
       narrow portrait lens) */
    if(wk){const ex=px-st.cam.x,ez=pz-st.cam.z,el=Math.hypot(ex,ez);if(el>.5){st.look.x=px+ex/el*A;st.look.z=pz+ez/el*A;}}
    /* polish2-P4 (G2 / G3): pitch caps: a stair camera looks down <= PITCH_STAIR deg (radial stairs and the upper levels PITCH_RADIAL),
       steeper only as far as it takes to keep the walker's chest 7 deg inside the lens */
    {const pc=kind===VIEW.STAIR?(radial?PITCH_RADIAL:PITCH_STAIR):sky?0/* week-W1: the terrace sets its own look (SKY_Y) */:kind===VIEW.STAND&&h>=AISLE_H-.3?PITCH_AISLE:0;
     if(pc){const c=st.cam,hd=Math.hypot(st.look.x-c.x,st.look.z-c.z),wh=Math.max(.05,Math.hypot(px-c.x,pz-c.z)),hv=(aspect<.85?R0.fovP:R0.fov)/2-7,
       lim=Math.max(pc,Math.atan2(c.y-floorE-1,wh)*57.29578-hv),tl=Math.tan(lim/57.29578);if(hd>.05&&c.y-st.look.y>hd*tl)st.look.y=c.y-hd*tl;
      /* the VIP terrace: its camera is close (the box's back wall): steeper when it must be, so the walker stays in frame */
      else if(sky&&hd>.05&&c.y-st.look.y<hd*tl)st.look.y=c.y-hd*tl;}}
    /* round3-R4 (audit #7): a stair camera's VIEW turns smoothly: yaw <= STAIR_YAW_RATE, pitch <= STAIR_PITCH_RATE deg/s (pitch faster only
       as far as it takes to keep the walker's chest 4 deg inside the lens); on the vomitories and the ground stairs pitch stays in
       [STAIR_PITCH_LO, STAIR_PITCH_HI]. The look point is turned about the camera (its distance kept). */
    {const c=st.cam,lx=st.look.x-c.x,ly=st.look.y-c.y,lz=st.look.z-c.z,hd=Math.hypot(lx,lz),dist=Math.hypot(hd,ly);
     if(dist>.05){let vy=Math.atan2(lx,lz),vp=Math.atan2(ly,hd);const stair=kind===VIEW.STAIR&&active&&!radial/* the radial aisles + rim stairs keep P4's camera (its turn at the rim foot crosses the side rails: slower = longer) */,LO=STAIR_PITCH_LO/57.29578,HI=STAIR_PITCH_HI/57.29578,band=(q:number)=>stair&&!radial?Math.max(LO,Math.min(HI,q)):q;
      vp=band(vp);
      if(stair&&lvOK&&!reduced&&w>=1){const my=STAIR_YAW_RATE/57.29578*d,mp=STAIR_PITCH_RATE/57.29578*d;if(Math.hypot(px-c.x,pz-c.z)>=3)vy=lvY+Math.max(-my,Math.min(my,ang(vy-lvY)));/* the view's yaw limit while the camera stands off the walker (closer, its own yaw limit above rules: a view held back there tipped the pitch to -80) */vp=band(lvP+Math.max(-mp,Math.min(mp,vp-lvP)));}
      if(stair){/* the walker's chest stays 4 deg inside the lens: only this may turn the view faster or steeper (the camera passing close over the
        walker while it changes side on a landing) */
       const fv=((aspect<.85?R0.fovP:R0.fov)/2)/57.29578,tv=Math.tan(fv-4/57.29578),th=Math.tan(Math.atan(Math.tan(fv)*Math.max(.3,aspect))-2.5/57.29578),tx=px-c.x,ty=floor+1-c.y,tz=pz-c.z;
       for(let it=0;it<3;it++){const cp=Math.cos(vp),fx=Math.sin(vy)*cp,fy=Math.sin(vp),fz=Math.cos(vy)*cp,rx=-Math.cos(vy),rz=Math.sin(vy),ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy,zf=tx*fx+ty*fy+tz*fz;
        if(zf<=.05){vp=Math.min(vp,Math.atan2(ty,Math.hypot(tx,tz))+tv*.5);if(it<2)continue;break;}/* behind the lens plane (the camera over the walker): steeper first */
        const xr=(tx*rx+tz*rz)/zf,yr=(tx*ux+ty*uy+tz*uz)/zf;let ok=true;
        if(Math.abs(xr)>th){vy-=Math.sign(xr)*(Math.atan(Math.abs(xr))-Math.atan(th))*1.05;ok=false;}/* faster only past the lens edge */
        if(Math.abs(yr)>tv){vp+=Math.sign(yr)*(Math.atan(Math.abs(yr))-Math.atan(tv))*1.05;ok=false;}
        if(ok)break;}
       const cq=Math.cos(vp);st.look.x=c.x+Math.sin(vy)*cq*dist;st.look.z=c.z+Math.cos(vy)*cq*dist;st.look.y=c.y+Math.sin(vp)*dist;}
      lvY=vy;lvP=vp;lvOK=true;}}
    fovK=aspect<.85?R0.fovP:R0.fov;farK=kind===VIEW.PASS&&dir<0||radial?Infinity:vomI>=0?CAM[1].far:kind===VIEW.PASS||isMid?bowlFarFrom(st.cam.x,st.cam.z)/* round3-R4 (owner, mid concourse at night: a black void over the far stand): a view open to the bowl (the mid concourse, a passage / tunnel looking in at the pitch) sees the whole bowl: far = the seat view's limit, never the corridor's */:kind===VIEW.RING&&h>P.concourse.top-1?90/* polish2-merge: the mid concourse at the old 90 (its P1 dressing draws upstairs: +4 at 90) */:R0.far;}/* stadium-open: a radial aisle sees the whole bowl */
   else lvOK=false;
   st.key=key;st.kind=kind;st.w=w;st.turning=tn;st.dir=dir;st.yaw=yawE;st.flips=flips;st.fov=fovK;st.far=farK;st.islandFar=farK!==Infinity&&(kind===VIEW.PASS||kind===VIEW.RING)&&farK>BOWL_FAR-1?(kind===VIEW.PASS?R0.far:90):Infinity;void synced;return st;},
  /** The walk input (Town's sx right +, sy down +, and its screen-mapped ix / iz) mapped to this view: Up = the camera's heading, Right
   *  = its right. A held stick keeps the frame it started in while the view changes kind or a corridor's camera turns round (never a
   *  reversal); round the ring / the bowl the frame follows the curve. Same length as Town's (speeds untouched). */
  /** OWN-CAM: the picture is given back whole (Behind you / Eye level draws from here in the same frame) */
  drop(){w=0;key=VIEW.OUT*16;tn=short=false;tw=0;lvOK=false;st.key=key;st.kind=VIEW.OUT;st.w=0;},
  steer(sx:number,sy:number,ix:number,iz:number,dt:number,out:{x:number;z:number}){
   out.x=ix;out.z=iz;const on=w>0&&st.kind!==VIEW.OUT,hold=Math.hypot(sx,sy)>.12,/* OWN-CAM */was=pWas,a0=Math.atan2(sx,-sy),back=hold&&pullsBack(sx,sy);
   if(soft){if(on&&back&&!(held&&(was||pT>.3&&Math.abs(ang(a0-pAng))<.6)))pulled=true;/* a fresh pull, not a sweep round the rim (camViews core.ts) */pWas=back;pAng=a0;pT=hold?pT+dt:0;}const keep=!on&&hold&&held&&ctlW>0&&Math.abs(ang(Math.atan2(sx,-sy)-gripA))<=.55;
   /* stadium-open: leaving the bowl's views with the stick HELD (a stair's top onto the rooftop) keeps the frame the hold started in until
      the stick is let go or re-aimed (the island's frame turned a held climb up to 180 deg on the rooftop) */
   ctlW=on?Math.min(1,ctlW+dt/CTL_BLEND):keep?ctlW:Math.max(0,ctlW-dt/CTL_BLEND);st.ctl=ctlW;
   const sa=Math.atan2(sx,-sy),want=on?yawE:keep?ctlYaw:ISLAND_UP;
   // a new grip (or a held stick / key set turned > ~30 deg: the player re-aimed from what they see) takes the view's frame at once; a held
   // one follows the view at most CTL_TURN rad/s (a zone change turns it with the camera, smoothly); a corridor camera turning ROUND
   // (a new camera end) never turns a held stick: that frame waits for the next grip (no reversal)
   if(soft&&on&&hold&&held&&!ctlOn&&Math.hypot(ix,iz)>.05){/* OWN-CAM: coming in with the stick held, they walk on the way they go (a thumb still down after a pull back outside turned round in the gate) */
    ctlYaw=ang(Math.atan2(ix,iz)+sa);ctlKey=key;gripA=sa;ctlFlips=Math.abs(ang(want-ctlYaw))>1.6?flips-1:flips;}
   else if(!hold||!held||Math.abs(ang(sa-gripA))>.55){ctlYaw=want;ctlKey=key;ctlFlips=flips;gripA=sa;}
   else if(ctlFlips===flips){const dd=ang(want-ctlYaw),mx=CTL_TURN*dt;ctlYaw+=Math.max(-mx,Math.min(mx,dd));}
   held=hold;ctlOn=on;
   if(ctlW<=0)return out;
   const fx=Math.sin(ctlYaw),fz=Math.cos(ctlYaw);let tx=-fz*sx-fx*sy,tz=fx*sx-fz*sy;
   const il=Math.hypot(ix,iz),tl=Math.hypot(tx,tz);if(tl>1e-6){tx*=il/tl;tz*=il/tl;}
   let ox=ix+(tx-ix)*ctlW,oz=iz+(tz-iz)*ctlW;const ol=Math.hypot(ox,oz);if(ol>1e-6){ox*=il/ol;oz*=il/ol;}out.x=ox;out.z=oz;return out;}};
}

/** The camera half (browser): Town passes the camera after the follow camera has placed it. Saves fov / far on the first frame the
 *  view has a weight and restores them exactly when the weight is back to 0. */
/** polish2-P4 corridor end (owner Dec 12, east ground ring looking south at sunset: "at the end, it shouldn't show the sky"): the scene's
 *  background Color is ALSO the horizon haze's fog colour and the sky dome's horizon (lib/graphics/horizonHaze.ts, skyDome.ts: one shared
 *  object), so past ~60 % of a corridor camera's far plane the far end faded into the sky's colour and the cut showed it flat. While a
 *  corridor view (ring, mid concourse, passages, tunnels) holds the camera that Color is eased to the corridor's own shade (CORR_TONE x the
 *  sky's brightness: day / sunset / night), so the far end fades into shade, never sky; restored exactly on leaving. No draw, no material:
 *  longer far planes cost +5 to +9 draws on the iPhone profile (ringcost-*.json). */
export const CORR_TONE='#958b93',CORR_EASE=.5;
/** round3-R4: the far plane of a view open to the bowl (the far stand across the bowl; the seat view's 260 cost +33 draws on the mid concourse) and the open ring key (mid concourse) */
/** round3-merge (owner picture 2 (c): "the dark void at the far corners" = the far plane cutting the far corner / end's upper tier at 170 m
 *  from a corner tunnel; 231 m across): a view open to the bowl reaches its farthest footprint corner (+8 m), at least BOWL_FAR. The island
 *  past the view's old limit (InteriorState.islandFar) is hidden by mount.ts's corridor rule, so only the bowl gains draws. */
export const bowlFarFrom=(x:number,z:number)=>{const P=s2Params(),c=P.centre,hx=P.footprint.halfX,hz=P.footprint.halfZ;return Math.max(BOWL_FAR,Math.hypot(Math.abs(x-c.x)+hx,Math.abs(z-c.z)+hz)+8);};
export const BOWL_FAR=170;/* across the bowl from any mid-concourse / tunnel spot (153 m straight over, the far stand's fascia in); 260 cost +33 draws at the south mid concourse on the iPhone profile */export const corridorOpen=(key:number)=>(key>>4)===VIEW.RING&&(key&15)===MID;
const lin=(c:number)=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4),TONE=[1,3,5].map(i=>lin(parseInt(CORR_TONE.slice(i,i+2),16)/255));
type RGB={r:number;g:number;b:number};
/** round3-R4: the installed view's state (mount.ts's corridor hide list reads it: kind, key, dir, weight); null before the install */
let LIVE:InteriorState|null=null;export const s2ViewState=()=>LIVE;
/** x6-majors (NIGHT-F M2, Dec 15 2026: 12 m out of Gate B the walker sat under the dash button, out of Gate C only his shadow showed, at the
 *  Main Entrance he was top-left, for ~1 s after the stop): Town's follow camera EASES its position from camera.position (rate FOLLOW_RATE,
 *  Town.tsx `camera.position.lerp(camTarget, 1 - exp(-dt * 4))` on foot) with a FIXED heading. While this view held the camera it wrote that
 *  position every frame, so Town's follow pose was dragged to the passage camera (low, 7 m behind the walker): the blend's follow end was a
 *  polluted pose and, at weight 0, the follow camera still had ~1 s of easing up from it with its fixed heading = the walker off-centre.
 *  Now this view keeps Town's OWN follow pose (`fp`: Town's step undone from what this view wrote last frame: fp' = cam0 + (fp - wrote) x
 *  exp(-dt x FOLLOW_RATE), exact for the walk ease), blends against it, and on the hand-back frame puts the camera there: from then on the
 *  follow camera continues exactly as if this view had never written (the walker centred, its usual small ease). Rides ease faster on phones
 *  (rate 20 + a 1.2 m bound): there fp errs short and is re-synced the frame the view lets go. No allocation; three numbers a frame. */
export const FOLLOW_RATE=4;
/** x6 M2 (the stop 12 m out of Gate B / C lands in the 0.6 s hand-over: the camera half-way between the passage camera (low, behind) and
 *  the follow camera (23 m up, the other side) looked at the blend of two look POINTS 20-40 m apart: the walker left the frame for up to
 *  ~0.5 s, model: off-screen at the stop). During any blend the look point is pulled toward the walker's chest just enough to keep it in
 *  this NDC box (x left..right, y bottom..top): clear of the phone's thumb stick, four buttons and mini-map (W6: the map's left edge is
 *  ndc x +0.25, its top y -0.29 on 390 x 844; the passage views hold the walker at ndc y -0.33, so the floor sits just under it: no jump
 *  when a blend starts). Pure; a few multiplies, only while 0 < weight < 1. */
export const BLEND_FRAME={x0:-.4,x1:.24,y0:-.34,y1:.4} as const;
export const TURN_FRAME={x0:-.8,x1:.8,y0:-.75,y1:.6} as const;/* OWN-CAM: a walker beside a passage's wall while the view comes round */
export function keepInFrame(c:{x:number;y:number;z:number},look:{x:number;y:number;z:number},wx:number,wy:number,wz:number,vfovDeg:number,aspect:number,B:{x0:number;x1:number;y0:number;y1:number}=BLEND_FRAME){
 const ldx=look.x-c.x,ldy=look.y-c.y,ldz=look.z-c.z,dl=Math.hypot(ldx,ldy,ldz),dx=wx-c.x,dy=wy-c.y,dz=wz-c.z,dw=Math.hypot(dx,dy,dz);if(dl<1e-6||dw<1e-6)return look;
 const tv=Math.tan(vfovDeg/2/57.29578),th=tv*aspect,Wx=c.x+dx/dw*dl,Wy=c.y+dy/dw*dl,Wz=c.z+dz/dw*dl;
 const ok=(s:number)=>{let fx=ldx+(Wx-c.x-ldx)*s,fy=ldy+(Wy-c.y-ldy)*s,fz=ldz+(Wz-c.z-ldz)*s;const fl=Math.hypot(fx,fy,fz);fx/=fl;fy/=fl;fz/=fl;
  let rx=-fz,rz=fx;const rl=Math.hypot(rx,rz);if(rl<1e-6)return false;rx/=rl;rz/=rl;const ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy,zf=dx*fx+dy*fy+dz*fz;if(zf<=.05)return false;
  const x=(dx*rx+dz*rz)/zf/th,y=(dx*ux+dy*uy+dz*uz)/zf/tv;return x>=B.x0&&x<=B.x1&&y>=B.y0&&y<=B.y1;};
 if(ok(0))return look;let lo=0,hi=1;for(let i=0;i<10;i++){const m=(lo+hi)/2;if(ok(m))hi=m;else lo=m;}
 look.x+=(Wx-look.x)*hi;look.y+=(Wy-look.y)*hi;look.z+=(Wz-look.z)*hi;return look;}
export function installInteriorView(){const v=createInteriorView();LIVE=v.state;const cam0={x:0,y:0,z:0},fp={x:0,y:0,z:0},wrote={x:0,y:0,z:0},bl={x:0,y:0,z:0};let fpOn=false,fov0=0,far0=0,near0=1;/* OWN-CAM: taken over from Behind you / Eye level: its lens, how far this view's has come (0 .. 1) */let lent=false,lw=1,lf=0,lr=0;
 let scene:{background?:unknown}|null=null,ov=0,lensWas=false;const sky={r:0,g:0,b:0},set={r:-1,g:-1,b:-1};
 /** the corridor shade over the shared background Color (k 0..1): the sky's own value is kept whenever anything else wrote it */
 const tone=(bg:RGB|null,k:number)=>{if(!bg)return;if(bg.r!==set.r||bg.g!==set.g||bg.b!==set.b){sky.r=bg.r;sky.g=bg.g;sky.b=bg.b;}
  if(k<=0){if(set.r>=0&&bg.r===set.r&&bg.g===set.g&&bg.b===set.b){bg.r=sky.r;bg.g=sky.g;bg.b=sky.b;}set.r=-1;return;}
  const L=Math.max(.06,Math.min(1,(.2126*sky.r+.7152*sky.g+.0722*sky.b)*1.6));bg.r=sky.r+(TONE[0]*L-sky.r)*k;bg.g=sky.g+(TONE[1]*L-sky.g)*k;bg.b=sky.b+(TONE[2]*L-sky.b)*k;set.r=bg.r;set.g=bg.g;set.b=bg.b;};
 const ease=(t:number)=>t*t*(3-2*t);
 const api={view:v,
  /** Town's ONE call (first-load bytes: objects, not their fields): the walker's eased spot, its floor, its rig (facing), and what keeps
   *  the follow camera in charge: flying, a stadium seat, a coach lesson, a live match, an emote's camera. */
  apply(camera:T.PerspectiveCamera,dt:number,at:{x:number;z:number},floor:number,root:{rotation:{y:number}},flying:boolean,sit:{seated:boolean;phase?:string},lesson:{current:unknown},live:{joined:boolean},emote:{active:boolean},reduced:boolean){
   const px=at.x,pz=at.z,face=root.rotation.y,busy=flying||sit.seated||!!lesson.current||live.joined||emote.active,p=camera.position;
   if(fpOn&&Math.hypot(p.x-wrote.x,p.y-wrote.y,p.z-wrote.z)>8)fpOn=false;/* Town placed the camera itself (a teleport / respawn): in sync again */
   if(fpOn){const r=reduced?0:Math.exp(-Math.max(0,dt)*FOLLOW_RATE);fp.x=p.x+(fp.x-wrote.x)*r;fp.y=p.y+(fp.y-wrote.y)*r;fp.z=p.z+(fp.z-wrote.z)*r;}else{fp.x=p.x;fp.y=p.y;fp.z=p.z;}
   cam0.x=fp.x;cam0.y=fp.y;cam0.z=fp.z;/* x6 M2: Town's own follow pose (above) */
   const G=camLow(),L=G?.soft&&!reduced?G.last:null;
   if(lent&&G&&!G.allow){v.drop();lent=false;fpOn=false;fov0=far0=0;ov=0;const b=scene?.background as RGB|undefined;if(b&&typeof b.r==='number')tone(b,0);return;}
   const w0=v.state.w,s=v.step(px,floor,pz,face,dt,busy,reduced,cam0,camera.aspect,L);if(w0===0&&s.w===1&&L){lent=true;lw=0;lf=L.fov;lr=L.far;}else if(s.w<=0)lent=false;if(lw<1)lw=Math.min(1,lw+dt/BLEND_S);
   {if(!scene){let o=root as unknown as {parent?:unknown;isScene?:boolean};while(o&&!o.isScene&&o.parent)o=o.parent as typeof o;if(o&&o.isScene)scene=o as {background?:unknown};}
    const want=s.w>.5&&!busy&&s.kind===VIEW.RING&&!corridorOpen(s.key)?1:0;/* round3-R4 (owner, mid concourse night: black void + white halos over the far stand): the corridor shade ONLY in the enclosed ground ring; the mid concourse and the passages / tunnels see the bowl or the plaza: real sky / haze */ov=reduced?want:want>ov?Math.min(1,ov+dt/CORR_EASE):Math.max(0,ov-dt/CORR_EASE);
    const bg=scene&&scene.background&&typeof (scene.background as RGB).r==='number'?scene.background as RGB:null;if(ov>0||set.r>=0)tone(bg,ov*ov*(3-2*ov));}
   /* sit-restore (Dec 14, owner's iPhone: "after sitting and watching the stadium game and flying again it's zoomed out, the globe is
      stretched"): the lens (fov / far / near) has ONE owner at a time. While anything else holds the camera (busy) or the stadium seat's
      own lens is still easing out (stadiumSit 'rising': sit.seated is already false) or put its saved lens back only this frame (lensWas:
      it restores AFTER this call), this view hands its saved lens back once and leaves fov / far / near alone. It used to keep writing
      them while busy (the seat's far plane undone) and, on the rise, saved the seat's 72-degree portrait lens as its "base" and later put
      THAT back when the view let go (take-off): the island camera stayed at fov 72 for good (40 is the island's). */
   const lensNow=busy||!!sit.phase&&sit.phase!=='standing',lens=lensNow||lensWas;lensWas=lensNow;
   if(fov0&&(s.w<=0||lens)){camera.fov=fov0;camera.far=far0;camera.near=near0;fov0=far0=0;camera.updateProjectionMatrix();}
   if(s.w<=0){if(fpOn){p.set(fp.x,fp.y,fp.z);fpOn=false;}/* x6 M2: hand back at the follow camera's own pose */return;}
   if(!fov0&&!lens){fov0=camera.fov;far0=camera.far;near0=camera.near;}
   const k=ease(s.w);
   // the follow camera's look point at the same distance as ours (its heading, from its quaternion): the blend of the two looks
   const q=camera.quaternion,dx=-2*(q.x*q.z+q.w*q.y),dy=-2*(q.y*q.z-q.w*q.x),dz=-(1-2*(q.x*q.x+q.y*q.y)),dist=Math.hypot(s.look.x-s.cam.x,s.look.y-s.cam.y,s.look.z-s.cam.z);
   const lx=fp.x+dx*dist,ly=fp.y+dy*dist,lz=fp.z+dz*dist;
   p.set(fp.x+(s.cam.x-fp.x)*k,fp.y+(s.cam.y-fp.y)*k,fp.z+(s.cam.z-fp.z)*k);wrote.x=p.x;wrote.y=p.y;wrote.z=p.z;fpOn=true;
   bl.x=lx+(s.look.x-lx)*k;bl.y=ly+(s.look.y-ly)*k;bl.z=lz+(s.look.z-lz)*k;
   const fb=lent&&lw<1?lf:fov0,f=lens?camera.fov:fb+(s.fov-fb)*(lent&&lw<1?ease(lw):k);if(k<1)keepInFrame(p,bl,px,floor+1,pz,f,camera.aspect);/* x6 M2: the walker stays in frame through a blend */
   else if(s.turning)keepInFrame(p,bl,px,floor+1,pz,f,camera.aspect,TURN_FRAME);
   camera.lookAt(bl.x,bl.y,bl.z);
   if(lens)return;
   const fr=lent&&lw<.5?Math.min(far0,Math.max(lr,1)):s.w>.5?Math.min(far0,s.far):far0;
   /* stadium-fix13 (owner picture 10-phone: a sky strip at the top of the mid concourse behind the HUD): the island camera's 1 m near plane
      reached up through the 0.5 m slab over a corridor camera 0.45 m under the soffit (portrait lens: the near plane's top edge is ~0.6 m
      over the axis), so the band above the slab (sky, palms) showed through. Inside a corridor view the near plane is 0.25 m. */
   const nr=s.w>.5?Math.min(near0,.25):near0;
   if(Math.abs(camera.fov-f)>.01||camera.far!==fr||camera.near!==nr){camera.fov=f;camera.far=fr;camera.near=nr;camera.updateProjectionMatrix();}},
  /** Town's walk-input call: `io` holds the island's (and the tunnel's) mapped move and gets this view's. */
  steer(sx:number,sy:number,dt:number,io:{x:number;z:number}){return v.steer(sx,sy,io.x,io.z,dt,io);}};
 if(typeof window!=='undefined')(window as unknown as {__s2cam?:unknown}).__s2cam=v.state;// headless probes (switch on only)
 return api;}

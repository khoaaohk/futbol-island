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
import {inS2Skybox,S2_SKYBOX} from './skybox';
import {s2World,s2Params,sideById,sideDepths,deckFrame,deckSides,s2Gates,cornerOf,cornerRing,s2Corners,cornerAxis as cornerAxisOf,inCornerCorridor,inS2Bowl,standAisles,inCornerAisle,cornerDeltas,upperRowTop,type S2Gate,type CornerQ} from './layout';

export const VIEW={OUT:0,STAND:1,RING:2,PASS:3,STAIR:4} as const;
export type ViewKind=typeof VIEW[keyof typeof VIEW];
/** Camera recipe per view: B = behind (m, horizontal), H = over the floor, A = look point ahead, LH = look point height, fov (desktop /
 *  portrait), far plane (m; corridors see < 140 m: everything past it is not drawn). */
export const CAM:Record<1|2|3|4,{B:number;H:number;A:number;LH:number;fov:number;fovP:number;far:number}>={
 1:{B:10,H:9,A:7,LH:.6,fov:44,fovP:50,far:300},
 2:{B:7,H:3.9,A:7,LH:1.1,fov:54,fovP:62,far:90},
 3:{B:7,H:3.9,A:7,LH:1.1,fov:54,fovP:62,far:140},
 4:{B:6,H:4.6,A:4,LH:.9,fov:54,fovP:62,far:90}};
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
/** The island's own stick frame (Town: Up = (-.515, -.857)): the heading a frozen outdoor frame maps with (= Town's mapping exactly). */
const ISLAND_UP=Math.atan2(-.515,-.857);

const P=s2Params(),C0=P.centre,E=sideById('east'),N=sideById('north');
/** The corner centres (local, unsigned) = the straight stands' ends; the ring depth `d` = the corner family's delta from the front row. */
const CX=N.span,CZ=E.span,LB=P.lower.rows*P.lower.rowDepth,OS_EW=sideDepths(E).outerStart-E.inner,OS_NS=sideDepths(N).outerStart-N.inner,
 SLAB=P.concourse.top-P.concourse.thick,VOM_BRIDGE=Math.ceil(P.corner.vomCeil/P.lower.rise)*P.lower.rowDepth,HIGH=5,RIM=P.outer.top-2,AISLE_BACK=sideDepths(E).upperFront-E.inner+P.decks.aisle.depth;
/** stadium-fix9: the mid concourse's zone index (RING*16+MID), its floor band's top (local) and its corridor camera's ceiling (world) */
const MID=8,MID_TOP=P.concourse.top+2.2,MID_CEIL=P.baseY+P.upper.soffit-.45,AISLE_H=upperRowTop(0);
/** stadium-open: the mid concourse's corridor camera (6 m clear now): higher (MID_H over the floor), looking at MID_LH over the floor
 *  ahead and turned MID_IN rad toward the pitch (the balcony side in view while moving along it); the ceiling <= ~25 % of the frame */
export const MID_H=4.8,MID_LH=1.2,MID_IN=.3;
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
const stairs=deckSides().map(s=>({s,F:deckFrame(s)})).filter(x=>x.F.stairs).map(({s,F})=>{const S=F.stair;
 return {x0:C0.x+s.out*S.d0,x1:C0.x+s.out*S.d1,xc:C0.x+s.out*(S.d0+S.d1)/2,z0:C0.z+S.a0,z1:C0.z+S.a1,zFoot:C0.z+S.t0,id:s.id};});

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

/** The zone (VIEW kind * 16 + index: the gate / stair) at a walker's spot; h = the floor's height over the stadium ground (local). */
/** stadium-fix10: the vomitory slots (ramp + landing, d0..d1 x a0..a1 of each deck side), world rects. */
const voms=deckSides().flatMap(s=>deckFrame(s).voms.map(v=>{const c=[s2World(s,v.d0,v.a0),s2World(s,v.d1,v.a1)],m=s2World(s,(v.d0+v.d1)/2,0),al=s2World(s,0,1),o=s2World(s,0,0);
 /* stadium-open (stair cameras): the stair's axis (world, unit, pointing UP the stair), its centre line, its a range (foot -> top) and the
    lead-in strip before its foot (LEAD_STAIR m along the parapet strip: the stair camera is in place before the first tread) */
 const ux=(al.x-o.x)*v.dir,uz=(al.z-o.z)*v.dir,f=s2World(s,v.d0,v.af),t=s2World(s,v.d0,v.ae),lf=s2World(s,v.d0,v.af-v.dir*LEAD_STAIR),lc=[lf,s2World(s,v.d1,v.af)];
 return {x0:Math.min(c[0].x,c[1].x),x1:Math.max(c[0].x,c[1].x),z0:Math.min(c[0].z,c[1].z),z1:Math.max(c[0].z,c[1].z),u1:v.d1-s.inner,ux,uz,mx:m.x,mz:m.z,fx:f.x,fz:f.z,len:Math.hypot(t.x-f.x,t.z-f.z),
  lx0:Math.min(lc[0].x,lc[1].x),lx1:Math.max(lc[0].x,lc[1].x),lz0:Math.min(lc[0].z,lc[1].z),lz1:Math.max(lc[0].z,lc[1].z)};}));
const vomAt=(x:number,z:number)=>voms.find(v=>x>v.x0-.3&&x<v.x1+.3&&z>v.z0-.3&&z<v.z1+.3);
const inVom=(x:number,z:number)=>voms.some(v=>x>v.x0-.3&&x<v.x1+.3&&z>v.z0-.3&&z<v.z1+.3);
/** stadium-fix12: the mid concourse ring (local floor height h): the corridor camera's zone, and mount.ts's "the deck over it never drops" */
export function onMid(x:number,z:number,h:number){if(h<HIGH||h>=MID_TOP||!inS2Bowl(x,z,0)||inVom(x,z))return false;const r=ringAt(x,z);return r.d>=LB-.2&&r.d<=r.oS+.6;}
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
/** stadium-open (tests): the stair axis of a zone key at (x, z) (unit, world), and whether (x, z, h) is ON a stair's run (the treads, not
 *  its lead-in or landings): the vomitories' treads, every radial aisle */
export function stairAxis(key:number,x:number,z:number){const o={x:0,z:0};return axisOf(key,x,z,o);}
export function stairCore(x:number,z:number,h:number){if(radialAt(x,z,h))return true;const i=vomZone(x,z);if(i<0)return false;const v=voms[i],al=(x-v.fx)*v.ux+(z-v.fz)*v.uz;return al>.5&&al<v.len-P.decks.vom.landing-.5&&h>P.concourse.top+.2;}
export function classify(x:number,z:number,h:number):number{
 if(!inS2Bowl(x,z,0)){if(h<3)for(let i=0;i<gates.length;i++){const g=gates[i],o=(x-g.x)*g.outX+(z-g.z)*g.outZ,a=(x-g.x)*g.alongX+(z-g.z)*g.alongZ;
   if(o>-1&&o<gateLead[i]&&Math.abs(a)<g.width/2-.3)return VIEW.PASS*16+i;}
  return VIEW.OUT*16;}
 const lx=x-C0.x,lz=z-C0.z;if(Math.abs(lx)<CX-5&&Math.abs(lz)<CZ-5)return VIEW.OUT*16;// the pitch: the follow camera
 if(h>=RIM&&!radialAt(x,z,h))return VIEW.OUT*16;/* stadium-open: a radial stair keeps its camera up to the rooftop *//* the top rim ring (stadium-shape2: walkable, its 'air' view) and anything over the stands: the follow camera */
 for(let j=0;j<stairs.length;j++){const s=stairs[j];if(x>Math.min(s.x0,s.x1)-.2&&x<Math.max(s.x0,s.x1)+.2&&z>s.z0+.3&&z<s.z1+.2)return VIEW.STAIR*16+j;}
 /* stadium-fix9 (owner F, Dec 11: "shouldn't be able to see through here"): the MID CONCOURSE is a covered space (the upper deck is its
    ceiling, 2.5 m over the floor): the CORRIDOR camera inside it, along the concourse, under the soffit (key RING*16+MID). The stand
    camera sat 10 m back / 9 m up = inside the outer block, which dropped out with the side: sky, trees and lamps through the shell. */
 {const vi=h>=HIGH&&h<AISLE_H+.3?vomZone(x,z):-1;if(vi>=0)return VIEW.STAIR*16+VOM0+vi;}/* stadium-open: a vomitory (+ its lead-in) = ONE stair camera */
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
 else if(k===VIEW.STAIR){if(i<VOM0){o.x=0;o.z=1;}else if(i<RADIAL){const v=voms[i-VOM0];o.x=v.ux;o.z=v.uz;}
  else{const q=cornerOf(x,z),lx=Math.abs(x-C0.x),lz=Math.abs(z-C0.z);if(q&&lx>CX&&lz>CZ){const A=cornerAxisOf(q);o.x=A.nx;o.z=A.nz;}else if(lx>CX){o.x=Math.sign(x-C0.x);o.z=0;}else{o.x=0;o.z=Math.sign(z-C0.z);}}}/* a straight stand's aisle runs exactly along its normal (outward() leans toward the centre spot: the camera sat off the aisle's line) *//* stadium-open: a vomitory's axis up its treads; a radial aisle's = the stand's outward normal (up the rake) */
 return o;}

export type InteriorState={/** probes: true = the follow camera keeps it (A/B cost at one spot) */off:boolean;key:number;kind:ViewKind;w:number;dir:1|-1;yaw:number;flips:number;cam:{x:number;y:number;z:number};look:{x:number;y:number;z:number};fov:number;far:number;ctl:number};
/** The view's whole state machine (pure: Node tests run it on scripted walks). step(): the walker at (px, floor y, pz), facing `yaw`
 *  (the game's: +z at 0); busy = flying / seated / a lesson / a live match / an emote's camera: the follow camera keeps it. */
export function createInteriorView(){
 let key=-1,dir:1|-1=1,flips=0,revT=0,w=0,yawE=Math.atan2(-16,-33),B=0,H=0,A=0,LH=0,floorE=NaN,lastX=NaN,lastZ=NaN,vx=0,vz=0,fovK=40,farK=500,synced=false;
 let ctlYaw=0,ctlKey=-1,ctlFlips=0,ctlW=0,held=false,gripA=0;
 const st:InteriorState={off:false,key:VIEW.OUT*16,kind:VIEW.OUT,w:0,dir:1,yaw:0,flips:0,cam:{x:0,y:0,z:0},look:{x:0,y:0,z:0},fov:40,far:500,ctl:0};
 const ax={x:0,z:0},cv={x:0,y:0,z:0};
 const ang=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
 function pickDir(k:number,px:number,pz:number,face:number,h:number){axisOf(k,px,pz,ax);const sp=Math.hypot(vx,vz),al=(vx*ax.x+vz*ax.z);
  if(sp>.6&&Math.abs(al)>.5*sp)return al>=0?1:-1;
  /* stadium-open: stepping onto a stair from its side (a landing): from the top it looks DOWN the stair, from the foot UP it */
  if(k>>4===VIEW.STAIR&&(k&15)>=VOM0){const lo=(k&15)===RADIAL?(h<P.concourse.top?0:AISLE_H):P.concourse.top,hi=(k&15)===RADIAL?(h<P.concourse.top?P.concourse.top:P.outer.top):AISLE_H;return h>(lo+hi)/2?-1:1;}
  const cf=Math.sin(yawE)*ax.x+Math.cos(yawE)*ax.z;if(Math.abs(cf)>.35)return cf>=0?1:-1;// keep the way the camera already looks
  return Math.sin(face)*ax.x+Math.cos(face)*ax.z>=0?1:-1;}
 return {state:st,
  /** One frame. cam0 / look0 = the follow camera's pose (for the blend); aspect (portrait lens). */
  step(px:number,floor:number,pz:number,face:number,dt:number,busy:boolean,reduced:boolean,cam0:{x:number;y:number;z:number},aspect:number){
   /* stadium-fix12 (interior "west phone": a walker that SPAWNS in a zone (a load / respawn / teleport at a gate) started the 0.6 s blend
      from the follow camera's fixed offset, which there sat inside the West Gate's rooftop parapet for 6 frames): a spawn (first frame, or
      a > 8 m jump) places this view's camera at once (weight 1, no easing) when its zone is an inside one */
   const spawn=!(lastX===lastX)||Math.hypot(px-lastX,pz-lastZ)>8;if(spawn){reduced=true;vx=vz=0;}
   const d=Math.min(.1,Math.max(0,dt));if(lastX===lastX&&d>0&&!spawn){const k=1-Math.exp(-d*8);vx+=((px-lastX)/d-vx)*k;vz+=((pz-lastZ)/d-vz)*k;}lastX=px;lastZ=pz;
   const h=floor-P.baseY,nk=zoneAt(px,pz,h,key),kind=(nk>>4) as ViewKind;
   if(nk!==key){const was=key;key=nk;if(kind===VIEW.RING||kind===VIEW.PASS||kind===VIEW.STAIR)dir=(was>>4)===kind&&kind===VIEW.RING?dir:pickDir(nk,px,pz,face,h);revT=0;}
   const active=kind!==VIEW.OUT&&!busy&&!st.off;
   floorE=floorE===floorE&&Math.abs(floor-floorE)<6?floorE+(floor-floorE)*(reduced?1:1-Math.exp(-d*7)):floor;
   if(!active&&w===0){// the follow camera's pose read as this view's numbers: entering starts from where the camera is (no swing)
    const hx=px-cam0.x,hz=pz-cam0.z;yawE=Math.atan2(hx,hz);B=Math.hypot(hx,hz);H=cam0.y-floorE;A=2;LH=.8;synced=true;}
   // the corridor's camera end: walking back toward it for REVERSE_HOLD s turns it round (once; a held stick keeps its frame)
   if(active&&kind!==VIEW.STAND){axisOf(key,px,pz,ax);const al=(vx*ax.x+vz*ax.z)*dir,sp=Math.hypot(vx,vz);
    if(al< -1&&-al>.7*sp)revT+=d;else revT=Math.max(0,revT-2*d);if(revT>=REVERSE_HOLD){dir=-dir as 1|-1;revT=0;flips++;}}
   w=active?(spawn?1:Math.min(1,w+d/BLEND_S)):Math.max(0,w-d/BLEND_S);
   const k=kind===VIEW.OUT?1:kind as 1|2|3|4,R0=CAM[k];
   if(w>0||active){
    axisOf(key,px,pz,ax);const isMid=kind===VIEW.RING&&(key&15)===MID,si=key&15,vomI=kind===VIEW.STAIR&&si>=VOM0&&si<RADIAL?si-VOM0:-1,radial=kind===VIEW.STAIR&&si===RADIAL;
    let hx=ax.x*(kind===VIEW.STAND?1:dir),hz=ax.z*(kind===VIEW.STAND?1:dir);
    if(isMid){const n=outward(px,pz);hx-=n.x*MID_IN;hz-=n.z*MID_IN;}/* stadium-open: the corridor camera turned toward the pitch (the balcony side in view) */
    const yT=kind===VIEW.OUT?yawE:Math.atan2(hx,hz);
    const ky=reduced?1:1-Math.exp(-d*5),kp=reduced?1:1-Math.exp(-d*4);
    let Bt:number=R0.B;if(kind===VIEW.STAND&&h>=HIGH){const r=ringAt(px,pz),gap=(h>P.concourse.top+2?AISLE_BACK:r.oS)-r.d;Bt=Math.max(4,R0.B-Math.max(0,3.5-gap)*2);}
    let Ht:number=isMid?MID_H:R0.H;if(kind===VIEW.STAND&&Bt<R0.B)Ht+=(R0.B-Bt)*.5;/* near a deck's back wall band: closer and steeper (over the band: the 'hidden' arrow reads it) */
    if(kind===VIEW.STAND&&inS2Skybox(px,pz,P.baseY+h)){const n=outward(px,pz),dW=(px-C0.x)*n.x+(pz-C0.z)*n.z;Bt=Math.max(1.5,Math.min(Bt,S2_SKYBOX.back-.5-dW));Ht=Math.min(Ht,4.4);}/* stadium-join2: in the skybox the camera stays in front of its back wall (d 55.5) and under its top (4.9 m) */
    if(kind===VIEW.PASS&&gateQ[key&15]&&ringAt(px,pz).d<VOM_BRIDGE)Ht=6.5;/* the corner vomitory's open trench (rows <= 3.5 m cut): look down into it over its walls */
    if(kind!==VIEW.OUT){yawE+=ang(yT-yawE)*ky;B+=(Bt-B)*kp;H+=(Ht-H)*kp;A+=(R0.A*Bt/R0.B-A)*kp;LH+=((isMid?MID_LH:R0.LH)-LH)*kp;}
    const fx=Math.sin(yawE),fz=Math.cos(yawE);let cx=px-fx*B,cz=pz-fz*B,cy=floorE+H;
    // keep the camera in the walker's space: round the ring between the lower deck's back and the outer block; across a passage /
    // tunnel inside its walls; over a stair inside its shaft; always under a ceiling at ground level
    if(kind===VIEW.RING){const r=ringAt(cx,cz),lo=LB+.6,hi=r.oS-.6,want=Math.max(lo,Math.min(hi,r.d));if(want!==r.d){const n=outward(cx,cz);cx+=n.x*(want-r.d);cz+=n.z*(want-r.d);}
     if((key&15)===MID){cy=Math.min(cy,MID_CEIL);/* stadium-fix12: no end clamp (the ring runs on through the corners: the camera follows it round) */
      /* stadium-fix10: behind the walker along the concourse, never into a vomitory's ramp / landing: closer behind the walker (in line: it stays in frame) */
      if(vomAt(cx,cz)&&!vomAt(px,pz)){const x0=cx,z0=cz;for(let t=.1;t<=1.001&&vomAt(cx,cz);t+=.1){cx=x0+(px-x0)*t;cz=z0+(pz-z0)*t;}}}}/* stadium-fix9: the mid concourse: between its end walls, under the upper deck's soffit */
    else if(kind===VIEW.STAND){const r=ringAt(cx,cz);if(r.d>r.oS-.6&&cy<P.baseY+P.outer.top+.5){const n=outward(cx,cz),dd=r.oS-.6-r.d;cx+=n.x*dd;cz+=n.z*dd;}}/* stadium-fix9 (HARD RULE): the stand camera never goes into the outer block (the shell is never seen from inside) */
    else if(kind===VIEW.PASS){const g=gates[key&15],gq=gateQ[key&15],ra=ringAt(cx,cz),half=(gq&&ra.d<LB?P.corner.vomHalf:g.width/2)-.7,
      across=(cx-g.x)*g.alongX+(cz-g.z)*g.alongZ,pa=(px-g.x)*g.alongX+(pz-g.z)*g.alongZ,want=gq&&ra.d<LB?Math.max(-1.2,Math.min(1.2,pa))/* the corner vomitory narrows to ~2.5 m at the pitch: in line with the walker, near its axis */:Math.max(-half,Math.min(half,pa*.5+(across-pa)));
     cx+=g.alongX*(want-across);cz+=g.alongZ*(want-across);}
    else if(vomI>=0){/* stadium-open: a vomitory: the camera on the stair's centre line, never past its top end (the rows there), and under
       the soffit wherever it is not over the stair's open slot (behind the foot, on the concourse) */
     const v=voms[vomI],along=(cx-v.fx)*v.ux+(cz-v.fz)*v.uz,al=Math.min(v.len-.3,along);
     {const ox=v.fx+v.ux*al,oz=v.fz+v.uz*al,nx=-v.uz,nz=v.ux,off=(v.mx-v.fx)*nx+(v.mz-v.fz)*nz;cx=ox+nx*off;cz=oz+nz*off;}
     /* lifted so the line from the walker's chest to it clears the treads / the landing (descending: the camera is uphill; it sat level
        with the landing slab and hid the walker) */
     const run=P.decks.vom.treads*P.decks.vom.tread,surf=(q:number)=>q<=0?P.concourse.top:q>=run?AISLE_H:P.concourse.top+(AISLE_H-P.concourse.top)*q/run,aw=(px-v.fx)*v.ux+(pz-v.fz)*v.uz,yw=floorE+1.2;
     for(const t of LIFT_T){const need=P.baseY+surf(aw+(al-aw)*t)+(t<1?.45:2.2);if(need>yw+(cy-yw)*t)cy=yw+(need-yw)/t;}
     if(al<0)cy=Math.min(cy,MID_CEIL);}
    else if(radial){/* stadium-open: a radial aisle: on its line (the yaw); lifted so the line from the walker's chest to it clears the
       stand's surface (rows, the rim stair's steep slot, the rim parapet); never into the outer block under the rim; never past the lower
       deck's back under the upper deck (the mid slab) */
     const lowDeck=h<AISLE_H-.5,rim=rimStairAt(px,pz),yw=floorE+1.2,lift=()=>{for(const t of LIFT_T){const x=px+(cx-px)*t,z=pz+(cz-pz)*t,need=P.baseY+standTop(x,z,rim,lowDeck)+(t<1?.45:2.2);if(need>yw+(cy-yw)*t)cy=yw+(need-yw)/t;}};
     lift();const r=ringAt(cx,cz),lim=lowDeck?LB-.4:r.oS-.6;if(r.d>lim&&(lowDeck||cy<P.baseY+P.outer.top+P.outer.parapet+.6)){const n=outward(cx,cz),dd=lim-r.d;cx+=n.x*dd;cz+=n.z*dd;lift();}
     if(lowDeck&&ringAt(cx,cz).d>LB-P.upper.overhang-.5)cy=Math.min(cy,MID_CEIL);/* under the upper deck's overhang */}
    else if(kind===VIEW.STAIR){const s=stairs[key&15];cx=s.xc;cz=Math.min(s.z1-.6,cz);/* over the passage the lintel caps it; into the shaft a ramp (no step) */cy=Math.min(cy,P.baseY+SLAB-.7+2*Math.max(0,cz-s.z0),MID_CEIL);/* stadium-fix10: under the soffit line too: the shaft's bowl-side wall above the concourse opening hid the walker at the stair head */}
    if(h<HIGH&&(kind===VIEW.RING||kind===VIEW.PASS)){const c=Math.min(ceilingAt(cx,cz),ceilingAt(px,pz));if(cy>c-.7)cy=c-.7;}/* under a low bridge the camera comes down to see under it */
    // the clamps above move the target with the zone (a ring's outer face changes depth at a corner, a stair's shaft): the camera eases
    // to it (no jump), and starts there when the view comes in from the follow camera (the blend weight does that ease)
    // a critically damped spring (smooth start and stop: no step in the camera's speed at a zone change or a clamp)
    if(w<=d/BLEND_S+1e-6||reduced){st.cam.x=cx;st.cam.y=cy;st.cam.z=cz;cv.x=cv.y=cv.z=0;}
    else{const O=SPRING,c=st.cam,ox=c.x,oz=c.z;cv.x+=(O*O*(cx-c.x)-2*O*cv.x)*d;cv.y+=(O*O*(cy-c.y)-2*O*cv.y)*d;cv.z+=(O*O*(cz-c.z)-2*O*cv.z)*d;c.x+=cv.x*d;c.y+=cv.y*d;c.z+=cv.z*d;
     // never slide in under a ceiling lower than the camera (it comes down first, then moves in: no clipping, no snap)
     if(kind!==VIEW.STAND&&kind!==VIEW.STAIR&&h<HIGH&&c.y>ceilingAt(c.x,c.z)-.6&&!(c.y>ceilingAt(ox,oz)-.6)){c.x=ox;c.z=oz;cv.x=cv.z=0;}
     // stadium-fix10: easing in to a stair camera from the mid concourse, the camera never crosses the outer block: inside the block it stays in the shaft's footprint
     if(kind===VIEW.STAIR&&(key&15)<VOM0){const sh=stairs[key&15],xa=Math.min(sh.x0,sh.x1)-.7,xb=Math.max(sh.x0,sh.x1)+.7,ok=(x:number,z:number)=>{const r3=ringAt(x,z);return r3.d<=r3.oS-.6||x>=xa&&x<=xb&&z<=sh.z1-.6;};
      if(!ok(c.x,c.z)&&ok(ox,oz)){if(ok(c.x,oz)){c.z=oz;cv.z=0;}else if(ok(ox,c.z)){c.x=ox;cv.x=0;}else{c.x=ox;c.z=oz;cv.x=cv.z=0;}}
      if(c.z>sh.z1-.6){c.z=Math.max(sh.z1-.6,c.z-.15);if(cv.z>0)cv.z=0;}}/* slides along the block's face (no jump); in line with the shaft at <= 4.5 m/s (past its end the block's face hid the walker) */
     // never into the outer block's solid ground floor: slide along it (x alone, z alone, else stay)
     if(solidAt(c.x,c.y,c.z)&&!solidAt(ox,c.y,oz)){if(!solidAt(c.x,c.y,oz)){c.z=oz;cv.z=0;}else if(!solidAt(ox,c.y,c.z)){c.x=ox;cv.x=0;}else{c.x=ox;c.z=oz;cv.x=cv.z=0;}}}const near=Math.min(1,Math.hypot(st.cam.x-px,st.cam.z-pz)/Math.max(1,B));/* clamped in close (a shaft's end): look nearer the walker */
    /* stadium-fix11 (interior: out of frame on phone corners / the concourse): a portrait lens is narrow (~18 deg each side): its look point
       stays nearer the walker (PORTRAIT_LEAD of the look-ahead), so a camera the ring's walls push sideways in a turn keeps them in frame */
    const lead=kind===VIEW.OUT?0:aspect<.85&&kind!==VIEW.PASS?(radial?.15:PORTRAIT_LEAD):1;/* stadium-open: a radial stair on a phone (the lifted camera over a steep run): look nearly at the walker */st.look.x=px+fx*A*near*lead;st.look.y=floorE+LH;st.look.z=pz+fz*A*near*lead;
    fovK=aspect<.85?R0.fovP:R0.fov;farK=kind===VIEW.PASS&&dir<0||radial?Infinity:vomI>=0?CAM[1].far:R0.far;}/* stadium-open: a radial aisle sees the whole bowl */
   st.key=key;st.kind=kind;st.w=w;st.dir=dir;st.yaw=yawE;st.flips=flips;st.fov=fovK;st.far=farK;void synced;return st;},
  /** The walk input (Town's sx right +, sy down +, and its screen-mapped ix / iz) mapped to this view: Up = the camera's heading, Right
   *  = its right. A held stick keeps the frame it started in while the view changes kind or a corridor's camera turns round (never a
   *  reversal); round the ring / the bowl the frame follows the curve. Same length as Town's (speeds untouched). */
  steer(sx:number,sy:number,ix:number,iz:number,dt:number,out:{x:number;z:number}){
   out.x=ix;out.z=iz;const on=w>0&&st.kind!==VIEW.OUT,hold=Math.hypot(sx,sy)>.12,keep=!on&&hold&&held&&ctlW>0&&Math.abs(ang(Math.atan2(sx,-sy)-gripA))<=.55;
   /* stadium-open: leaving the bowl's views with the stick HELD (a stair's top onto the rooftop) keeps the frame the hold started in until
      the stick is let go or re-aimed (the island's frame turned a held climb up to 180 deg on the rooftop) */
   ctlW=on?Math.min(1,ctlW+dt/CTL_BLEND):keep?ctlW:Math.max(0,ctlW-dt/CTL_BLEND);st.ctl=ctlW;
   const sa=Math.atan2(sx,-sy),want=on?yawE:keep?ctlYaw:ISLAND_UP;
   // a new grip (or a held stick / key set turned > ~30 deg: the player re-aimed from what they see) takes the view's frame at once; a held
   // one follows the view at most CTL_TURN rad/s (a zone change turns it with the camera, smoothly); a corridor camera turning ROUND
   // (a new camera end) never turns a held stick: that frame waits for the next grip (no reversal)
   if(!hold||!held||Math.abs(ang(sa-gripA))>.55){ctlYaw=want;ctlKey=key;ctlFlips=flips;gripA=sa;}
   else if(ctlFlips===flips){const dd=ang(want-ctlYaw),mx=CTL_TURN*dt;ctlYaw+=Math.max(-mx,Math.min(mx,dd));}
   held=hold;
   if(ctlW<=0)return out;
   const fx=Math.sin(ctlYaw),fz=Math.cos(ctlYaw);let tx=-fz*sx-fx*sy,tz=fx*sx-fz*sy;
   const il=Math.hypot(ix,iz),tl=Math.hypot(tx,tz);if(tl>1e-6){tx*=il/tl;tz*=il/tl;}
   let ox=ix+(tx-ix)*ctlW,oz=iz+(tz-iz)*ctlW;const ol=Math.hypot(ox,oz);if(ol>1e-6){ox*=il/ol;oz*=il/ol;}out.x=ox;out.z=oz;return out;}};
}

/** The camera half (browser): Town passes the camera after the follow camera has placed it. Saves fov / far on the first frame the
 *  view has a weight and restores them exactly when the weight is back to 0. */
export function installInteriorView(){const v=createInteriorView(),cam0={x:0,y:0,z:0};let fov0=0,far0=0,near0=1;
 const ease=(t:number)=>t*t*(3-2*t);
 const api={view:v,
  /** Town's ONE call (first-load bytes: objects, not their fields): the walker's eased spot, its floor, its rig (facing), and what keeps
   *  the follow camera in charge: flying, a stadium seat, a coach lesson, a live match, an emote's camera. */
  apply(camera:T.PerspectiveCamera,dt:number,at:{x:number;z:number},floor:number,root:{rotation:{y:number}},flying:boolean,sit:{seated:boolean},lesson:{current:unknown},live:{joined:boolean},emote:{active:boolean},reduced:boolean){
   const px=at.x,pz=at.z,face=root.rotation.y,busy=flying||sit.seated||!!lesson.current||live.joined||emote.active,p=camera.position;cam0.x=p.x;cam0.y=p.y;cam0.z=p.z;
   const s=v.step(px,floor,pz,face,dt,busy,reduced,cam0,camera.aspect);
   if(s.w<=0){if(fov0){camera.fov=fov0;camera.far=far0;camera.near=near0;fov0=far0=0;camera.updateProjectionMatrix();}return;}
   if(!fov0){fov0=camera.fov;far0=camera.far;near0=camera.near;}
   const k=ease(s.w);
   // the follow camera's look point at the same distance as ours (its heading, from its quaternion): the blend of the two looks
   const q=camera.quaternion,dx=-2*(q.x*q.z+q.w*q.y),dy=-2*(q.y*q.z-q.w*q.x),dz=-(1-2*(q.x*q.x+q.y*q.y)),dist=Math.hypot(s.look.x-s.cam.x,s.look.y-s.cam.y,s.look.z-s.cam.z);
   const lx=p.x+dx*dist,ly=p.y+dy*dist,lz=p.z+dz*dist;
   p.set(p.x+(s.cam.x-p.x)*k,p.y+(s.cam.y-p.y)*k,p.z+(s.cam.z-p.z)*k);
   camera.lookAt(lx+(s.look.x-lx)*k,ly+(s.look.y-ly)*k,lz+(s.look.z-lz)*k);
   const f=busy?fov0:fov0+(s.fov-fov0)*k,fr=s.w>.5&&!busy?Math.min(far0,s.far):far0;
   /* stadium-fix13 (owner picture 10-phone: a sky strip at the top of the mid concourse behind the HUD): the island camera's 1 m near plane
      reached up through the 0.5 m slab over a corridor camera 0.45 m under the soffit (portrait lens: the near plane's top edge is ~0.6 m
      over the axis), so the band above the slab (sky, palms) showed through. Inside a corridor view the near plane is 0.25 m. */
   const nr=s.w>.5?Math.min(near0,.25):near0;
   if(Math.abs(camera.fov-f)>.01||camera.far!==fr||camera.near!==nr){camera.fov=f;camera.far=fr;camera.near=nr;camera.updateProjectionMatrix();}},
  /** Town's walk-input call: `io` holds the island's (and the tunnel's) mapped move and gets this view's. */
  steer(sx:number,sy:number,dt:number,io:{x:number;z:number}){return v.steer(sx,sy,io.x,io.z,dt,io);}};
 if(typeof window!=='undefined')(window as unknown as {__s2cam?:unknown}).__s2cam=v.state;// headless probes (switch on only)
 return api;}

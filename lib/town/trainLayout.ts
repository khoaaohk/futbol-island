/**
 * The Island Line's layout on the real island (train Phase 1, Nov 23 2026): trainTrack.ts's pure line plus the land test, worked
 * out once on first use and shared by the 3D build (trainWorld.ts) and the swim rule (Town.tsx: swimmers can't pass through the
 * trestle's piers or the south sea wall). No three.js, no DOM, nothing per frame.
 */
import {onLand} from './landmass';
import type {LandableDeck} from './landableDecks';
import {TRACK,TRACK_DS,TrackKind,TRAIN_STATIONS,TRAIN_CROSSINGS,STATION_HALF,STATION_PLATFORM_Y,SOUTH_BRIDGE,SANDBAR_HUMP,inSandbarHumpS,trackProfile,trackNearest,trackAt,leftNormal,inTunnelS,onSummitTrackS,wrapS,type TrackProfile,type TrainStation} from './trainTrack';

/** Trestle piers: one every PIER_STEP m of sea; each stands on two columns PIER_COLUMN_OFFSET m either side of the centre line. */
export const PIER_STEP=8,PIER_COLUMN_OFFSET=1.1,PIER_COLUMN_HALF=.24;
/** The first pier of each trestle stands FIRST_PIER m past the first sea row, just beyond the bridge head (Nov 23 2026: was 4 m). */
export const FIRST_PIER=2;
/** The Starfish Sandbar hump: no bent closer than this (m along the line) to the boardwalk's centre (its rails at 2 m). */
export const HUMP_PIER_CLEAR=4.5;
/** A swimmer's reach round a column (its half width plus the body), and the sea wall's half width. */
export const SWIM_PIER_REACH=.75,SEA_WALL_HALF=2.3;
/** South Bridge (Nov 24 2026): the main span's two piers have thicker columns (half MAIN_COLUMN_HALF, swim reach MAIN_PIER_REACH)
 *  and nothing stands between them: the boat channel. */
export const MAIN_COLUMN_HALF=.42,MAIN_PIER_REACH=.95;
export type TrainPier={s:number;x:number;z:number;tx:number;tz:number;bed:number;main?:boolean;/** the s it stood at before the Starfish Sandbar hump moved it */was?:number};
export type TrainLayout={profile:TrackProfile;piers:TrainPier[];columns:Float64Array};
let layout:TrainLayout|null=null;
export function trainLayout():TrainLayout{
 if(layout)return layout;
 const profile=trackProfile(onLand),piers:TrainPier[]=[];
 let next=-1;
 for(let i=0;i<TRACK.n;i++){const s=i*TRACK_DS;if(profile.kind[i]!==TrackKind.Sea){next=-1;continue;}
  // South Bridge: a pier exactly at each end of the main span, none over the channel between them; the 8 m rhythm restarts after it.
  const main=Math.abs(s-SOUTH_BRIDGE.spanA)<TRACK_DS/2||Math.abs(s-SOUTH_BRIDGE.spanB)<TRACK_DS/2;
  if(!main&&s>SOUTH_BRIDGE.spanA&&s<SOUTH_BRIDGE.spanB)continue;
  if(next<0)next=s+FIRST_PIER;if(!main&&(s<next||(s<SOUTH_BRIDGE.spanA&&SOUTH_BRIDGE.spanA-s<PIER_STEP*.6)))continue;next=s+PIER_STEP;
  piers.push({s,x:TRACK.x[i],z:TRACK.z[i],tx:TRACK.tx[i],tz:TRACK.tz[i],bed:profile.bed[i],...(main?{main:true}:{})});}
 // The Starfish Sandbar hump (trainTrack.ts SANDBAR_HUMP): no bent within HUMP_PIER_CLEAR m (along the line) of the boardwalk's
 // centre line; one that was moves out to the first row past it, away from the boardwalk. Every other pier is where it was.
 {const H=SANDBAR_HUMP;for(const p of piers){const d=p.s-H.mid;if(Math.abs(d)>=HUMP_PIER_CLEAR)continue;
  const i=Math.round((H.mid+Math.sign(d||1)*HUMP_PIER_CLEAR)/TRACK_DS+Math.sign(d||1)*.5)%TRACK.n;Object.assign(p,{was:p.s,s:i*TRACK_DS,x:TRACK.x[i],z:TRACK.z[i],tx:TRACK.tx[i],tz:TRACK.tz[i],bed:profile.bed[i]});}}
 const columns=new Float64Array(piers.length*4);
 piers.forEach((p,k)=>{for(const [j,side] of [[0,1],[1,-1]] as const){columns[k*4+j*2]=p.x+p.tz*PIER_COLUMN_OFFSET*side;columns[k*4+j*2+1]=p.z-p.tx*PIER_COLUMN_OFFSET*side;}});
 layout={profile,piers,columns};return layout;
}
// A 12 m hash of the columns for the swim test (built with the layout, on the first swim check).
let colGrid:Map<number,number[]>|null=null;const CG=12,ck=(a:number,b:number)=>a*100003+b;
/** Swim rule: true where a swimmer would be inside a trestle column or the south sea wall. Cheap: one hash lookup, then the
 *  track's own hash only within 3 m of the line. */
export function trainSwimBlocked(x:number,z:number){
 const L=trainLayout();
 if(headRocks(x,z)||lowDeckOver(x,z))return true;// POLISH 4: the abutment's front + rip-rap, and a low deck near a head (no swimming inside the girders)
 if(!colGrid){colGrid=new Map();for(let k=0;k<L.columns.length/2;k++){const a=Math.floor(L.columns[k*2]/CG),b=Math.floor(L.columns[k*2+1]/CG),key=ck(a,b);const l=colGrid.get(key);if(l)l.push(k);else colGrid.set(key,[k]);}}
 const a=Math.floor(x/CG),b=Math.floor(z/CG);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=colGrid.get(ck(a+i,b+j));if(!l)continue;for(const k of l){const r=L.piers[k>>1].main?MAIN_PIER_REACH:SWIM_PIER_REACH;if(Math.abs(L.columns[k*2]-x)<r&&Math.abs(L.columns[k*2+1]-z)<r)return true;}}
 const hit=trackNearest(x,z,SEA_WALL_HALF+.6);if(!hit)return false;return L.profile.kind[hit.i]===TrackKind.Wall&&hit.d<SEA_WALL_HALF+.4;
}

/** Clearance from the centre line kept free of props (m), and on a station's house side the platform and house strip. */
export const TRACK_CLEAR=3.4;
/** How far to push a prop of radius `r` at (x, z) so it clears the line (and a station's platform and house): null when clear.
 *  Build-time only (world.ts moves the ~95 small beach props, lamps and their colliders with it). */
export function trackPushOut(x:number,z:number,r:number):{dx:number;dz:number}|null{
 const hit=trackNearest(x,z,14+r);if(!hit||inTunnelS(hit.s))return null;
 const st=TRAIN_STATIONS.find(t=>Math.abs(wrapS(hit.s-t.s+TRACK.length/2)-TRACK.length/2)<STATION_HALF+1.5);
 const clear=st&&hit.side===st.side?(st.id==='south'?8.2:st.halt?6.5/* rail-stops: a halt's platform + shelter end at 5.45 m */:11):TRACK_CLEAR;
 if(hit.d>=clear+r)return null;
 const p=trackAt(hit.s);let ux=x-p.x,uz=z-p.z,l=Math.hypot(ux,uz);if(l<1e-3){ux=p.tz*hit.side;uz=-p.tx*hit.side;l=1;}
 const k=(clear+r+.05-hit.d)/l;return {dx:ux*k,dz:uz*k};
}

/** Clearance envelope (Nov 24 2026, owner shot 34: a palm through a moving car's roof): a car is 2.8 m wide, + 0.6 m each side;
 *  from the rail top to the pantograph (bed + 4.95 m), the catenary zone above the middle to bed + 5.8 m. The 3D check of every
 *  island mesh against it: scripts/train-clearance.cjs (tests/train-clearance.cjs). */
export const ENVELOPE_HALF=2,ENVELOPE_LOW=.45,ENVELOPE_ROOF=4.95,ENVELOPE_WIRE_HALF=1.2,ENVELOPE_WIRE_TOP=5.8;
/** A palm's fronds reach 3.25 m from the trunk top and droop to ~1 m under it (world.ts palmParts): its base keeps this far off
 *  the centre line (the envelope + the crown + 0.35 m), and its trunk leans away from the line. */
export const PALM_LINE_CLEAR=ENVELOPE_HALF+3.25+.35;
/** Where a crowned plant at (x, z) must stand to keep its crown (`reach` m from the trunk) out of the envelope: null when it
 *  already does (or the line is in the tunnel there); else the spot pushed straight away from the line on its own side, and the
 *  outward direction (ux, uz) so the caller can lean it away. Build-time only. */
export function lineClearSpot(x:number,z:number,reach=PALM_LINE_CLEAR):{x:number;z:number;ux:number;uz:number}|null{
 const hit=trackNearest(x,z,reach);if(!hit||inTunnelS(hit.s))return null;
 const p=trackAt(hit.s),n=leftNormal(p.tx,p.tz),ux=n.x*hit.side,uz=n.z*hit.side;
 return {x:p.x+ux*(reach+.05),z:p.z+uz*(reach+.05),ux,uz};
}

/** Walk height on the line (Nov 23 2026, owner: "going through the tracks"; a player on the line stood in the ballast). Feet rest
 *  on the sleepers (bed + TRAIN_WALK_TOP) across the ballast top, the ballast's sides slope down to the ground, and the crossing
 *  decks are at deck height across the rails, sloping to the ground XING_FOOT m out (trainWorld.ts builds the same shapes: BALLAST
 *  half-width 1.45, foot 1.9 m + 1.4 per metre of embankment, deck top RAIL_TOP - .03). Owner, Nov 24 2026 ("allow riding on the
 *  tracks on the water"): the trestle / bridge deck is a walk too, its whole length incl. the raised South Bridge: the sleeper top
 *  within DECK_HALF m of the centre line on every sea row (and the bridge-head joint rows), nothing beyond it (the sea).
 *  One hash lookup (trackNearest within 3.6 m): rooftopTravel's surface() takes the max with the ground, so 0 means "no line here". */
export const TRAIN_WALK_TOP=.22;
const XING_TOP=.31;
/** Where a crossing deck's side ramps meet the ground (m from the centre line). Nov 24 2026: 2.0, just past the ballast's foot (was
 *  2.6: the long dark ramps lying on the grass read as a skewed slab at West Beach, owner 13.png). */
export const XING_FOOT=2;
export const DECK_HALF=1.3;
/** `from` (optional): the walker's / ball's current height. Under the Starfish Sandbar hump (trainTrack.ts SANDBAR_HUMP) the deck is
 *  overhead to anyone more than HUMP_UNDER m below its walk top (the boardwalk and the sand under it): 0 there, so nobody is lifted
 *  onto the track from below; on the deck (or with no `from`: the old answer) it is the floor as everywhere else. */
export function trainWalkHeight(x:number,z:number,from?:number):number{const h=headTop(x,z),l=lineWalkHeight(x,z,from);return h>l?h:l;}
export const HUMP_UNDER=1.5;
/** Is (x, z, y) under the Starfish Sandbar hump's deck (within its run, near the line, more than HUMP_UNDER m below the walk top)? */
export function underSandbarHump(x:number,z:number,y:number){
 const hit=trackNearest(x,z,DECK_HALF+.6);if(!hit||!inSandbarHumpS(hit.s))return false;
 const P=trainLayout().profile,i=Math.floor(hit.s/TRACK_DS)%TRACK.n,k=(i+1)%TRACK.n,t=hit.s/TRACK_DS-Math.floor(hit.s/TRACK_DS);
 return y<P.bed[i]+(P.bed[k]-P.bed[i])*t+TRAIN_WALK_TOP-HUMP_UNDER;}
// ---- Bridge heads (POLISH 4, Nov 24 2026, owner shots 71 / 72: "can't walk or ride on it"): trainWorld.ts bridgeHead's stone abutment
// at each of the 6 land / trestle joints, in its own frame (u: metres from the land row into the sea, v: across). Its top is a floor
// (the back wall at bed + 0.09 to the seat, the bearing seat 0.42 under the bed to the front face), so a walker or a ride that comes
// onto the head a little off the centre line stands on the stone instead of dropping into the water beside the 2.6 m deck; a swimmer
// meets the abutment's front and the rip-rap round its foot as a wall (trainSwimBlocked) and climbs out only onto the top.
export const HEAD_BACK=-1.1,HEAD_SEAT=.35,HEAD_FRONT=1.25,HEAD_HW=2.3,HEAD_ROCKS=1.4,HEAD_ROCKS_HW=HEAD_HW+1.2;
type BridgeHead={s:number;x:number;z:number;tx:number;tz:number;bed:number};
let heads:BridgeHead[]|null=null;
export function bridgeHeads():readonly BridgeHead[]{
 if(heads)return heads;const P=trainLayout().profile;heads=[];
 for(let i=0;i<TRACK.n;i++){const k=(i+1)%TRACK.n,a=P.kind[i]!==TrackKind.Sea,b=P.kind[k]!==TrackKind.Sea;if(a===b)continue;
  const land=a?i:k,dir=a?1:-1;heads.push({s:land*TRACK_DS,x:TRACK.x[land],z:TRACK.z[land],tx:TRACK.tx[land]*dir,tz:TRACK.tz[land]*dir,bed:P.bed[land]});}
 return heads;
}
const HF={u:0,v:0,bed:0};
/** (x, z) in the nearest bridge head's frame (HF), false when no head is within 7 m. Six box tests. */
function headFrame(x:number,z:number){for(const h of bridgeHeads()){const dx=x-h.x,dz=z-h.z;if(dx>7||dx<-7||dz>7||dz<-7)continue;HF.u=dx*h.tx+dz*h.tz;HF.v=Math.abs(dx*h.tz-dz*h.tx);HF.bed=h.bed;return true;}return false;}
/** The abutment's top under (x, z) (at least 0.05), 0 off it. */
export function headTop(x:number,z:number){if(!headFrame(x,z)||HF.u<HEAD_BACK||HF.u>HEAD_FRONT||HF.v>HEAD_HW)return 0;return Math.max(.05,HF.u<=HEAD_SEAT?HF.bed+.09:HF.bed-.42);}/* a beach-level head (bed 0): its seat is at the waterline, still stone */
/** The abutment's front face and the rip-rap round its foot in the water (a swimmer's wall), not its top. */
function headRocks(x:number,z:number){return headFrame(x,z)&&HF.u>HEAD_BACK&&HF.u<HEAD_FRONT+HEAD_ROCKS&&HF.v<HEAD_ROCKS_HW&&!(HF.u<=HEAD_FRONT&&HF.v<=HEAD_HW);}
function lineWalkHeight(x:number,z:number,from?:number):number{
 const hit=trackNearest(x,z,3.6);if(!hit)return 0;
 const P=trainLayout().profile,i=Math.floor(hit.s/TRACK_DS)%TRACK.n,k=(i+1)%TRACK.n;
 const t=hit.s/TRACK_DS-Math.floor(hit.s/TRACK_DS),bed=P.bed[i]+(P.bed[k]-P.bed[i])*t,ground=onSummitTrackS(hit.s)?bed:0,d=hit.d;
 const xing=TRAIN_CROSSINGS.some(c=>Math.abs(wrapS(hit.s-c.s+TRACK.length/2)-TRACK.length/2)<c.width/2+.6);
 if(!xing&&(P.kind[i]===TrackKind.Sea||P.kind[k]===TrackKind.Sea))return d>DECK_HALF||from!==undefined&&Number.isFinite(from)&&from<bed+TRAIN_WALK_TOP-HUMP_UNDER&&inSandbarHumpS(hit.s)?0:bed+TRAIN_WALK_TOP;// the trestle / bridge deck (overhead under the hump)
 if(!xing&&(P.kind[i]!==TrackKind.Land||P.kind[k]!==TrackKind.Land))return 0;
 if(xing){const top=bed+XING_TOP;return d<=1?top:d>=XING_FOOT?0:top+(ground+.01-top)*(d-1)/(XING_FOOT-1);}
 const top=bed+TRAIN_WALK_TOP,foot=1.9+(bed-ground)*1.4;
 return d<=1.45?top:d>=foot?0:top+(ground-top)*(d-1.45)/(foot-1.45);
}

// ---- The deck's kerb (GROUND-CAM-3, Dec 23 2026; drawn by trainWorld.ts): one low beam along both edges of every sea deck and round each
// bridge head's shoulders. It ALWAYS holds a walker and a ride that is on the deck (a jump goes over it). Before, the edge held or let go
// by the push: steeper than 37 deg to the edge = into the sea, at once on a ride, after .35 s on foot, never at a flatter angle; beside the
// beach the 0.6 m step down to the sand was open as well.
export const KERB=1.12,KERB_W=.16,KERB_H=.2;const KP={x:0,z:0,d:0};
/** m past the kerb's inner line (<= 0: inside; Infinity: no kerb here) for a body of radius r; KP = the way back, of length 1 */
function pastKerb(x:number,z:number,r:number){
 const h=trackNearest(x,z,3.6),P=trainLayout().profile;let d=Infinity;
 if(h){const i=Math.floor(h.s/TRACK_DS)%TRACK.n,k=(i+1)%TRACK.n;if(P.kind[i]===TrackKind.Sea||P.kind[k]===TrackKind.Sea){const t=h.s/TRACK_DS-Math.floor(h.s/TRACK_DS),l=h.d||1;KP.x=(TRACK.x[i]+(TRACK.x[k]-TRACK.x[i])*t-x)/l;KP.z=(TRACK.z[i]+(TRACK.z[k]-TRACK.z[i])*t-z)/l;d=h.d-(KERB-r);}}
 if(d>0)for(const b of bridgeHeads()){const X=x-b.x,Z=z-b.z,u=X*b.tx+Z*b.tz,q=X*b.tz-Z*b.tx,v=Math.abs(q);if(u<HEAD_BACK||u>HEAD_SEAT+1||v>HEAD_HW+1)continue;
  const a=v-(HEAD_HW-r),e=v>KERB-r?u-(HEAD_SEAT-r):-1,m=Math.max(a,e);if(m>=d)continue;d=m;if(a>=e){const n=q>0?-1:1;KP.x=b.tz*n;KP.z=-b.tx*n;}else{KP.x=-b.tx;KP.z=-b.tz;}}
 return d;}
/** A step from `a` to `p` (moved in place) by a body on the deck at height y: held by the kerb. True = it was held. */
export function kerbHold(a:{x:number;z:number},p:{x:number;z:number},y:number,r:number){
 if(!trackNearest(p.x,p.z,3.6)&&!trackNearest(a.x,a.z,3.6))return false;
 const top=trainWalkHeight(a.x,a.z,y),from=pastKerb(a.x,a.z,r);if(!top||y<top-.5||y>top+.15||from>r)return false;
 const ok=Math.max(0,from);let held=false;for(let n=0;n<3;n++){const d=pastKerb(p.x,p.z,r);if(d===Infinity||d<=ok+1e-4)break;p.x+=KP.x*(d-ok);p.z+=KP.z*(d-ok);held=true;}
 return held;}
/** Whoever falls past the deck's edge comes up beside it, never under it: (x, z) moved out from under a sea deck and off a head's rocks. */
export function besideDeck(p:{x:number;z:number}){
 const h=trackNearest(p.x,p.z,DECK_HALF+.9);if(!h)return;const i=Math.floor(h.s/TRACK_DS)%TRACK.n,k=(i+1)%TRACK.n,P=trainLayout().profile;if(P.kind[i]!==TrackKind.Sea&&P.kind[k]!==TrackKind.Sea)return;
 const nx=TRACK.tz[i],nz=-TRACK.tx[i],t=h.s/TRACK_DS-Math.floor(h.s/TRACK_DS),cx=TRACK.x[i]+(TRACK.x[k]-TRACK.x[i])*t,cz=TRACK.z[i]+(TRACK.z[k]-TRACK.z[i])*t,o=(p.x-cx)*nx+(p.z-cz)*nz<0?-1:1;
 for(let d=DECK_HALF+.9;d<4.2;d+=.3){p.x=cx+nx*o*d;p.z=cz+nz*o*d;if(!headRocks(p.x,p.z))break;}}

/** Is (x, z) on a trestle / bridge deck (a sea row, within DECK_HALF m of the centre line)? One hash lookup. */
export function trainDeckAt(x:number,z:number){
 const hit=trackNearest(x,z,DECK_HALF+.05);if(!hit||hit.d>DECK_HALF)return false;
 const P=trainLayout().profile,i=Math.floor(hit.s/TRACK_DS)%TRACK.n,k=(i+1)%TRACK.n;return P.kind[i]===TrackKind.Sea||P.kind[k]===TrackKind.Sea;}
/** Swimmers vs decks (Nov 24 2026, coordinator default while the owner tests): the decks are land for walking, riding and landing, but a
 *  SWIMMER may climb out onto one only where its top is within DECK_CLIMB_H m of the water, or within DECK_HEAD_S m (along the line)
 *  of a bridge head (where the deck meets the land); elsewhere the deck is overhead and the swimmer stays in the water under or beside
 *  it (no 3-6 m pop up onto the trestle). True at (x, z) when that point is deck a swimmer may NOT climb onto. One hash lookup. */
export const DECK_CLIMB_H=.8,DECK_HEAD_S=4;
/** POLISH 4: the sea's surface (waterDepth.ts WATER_LEVEL; not imported: no import cycle) and the lowest deck top a swimmer passes
 *  under: the girders hang ~0.62 m under the walk top, so under a deck lower than DECK_SWIM_UNDER over the water the swimmer would be
 *  inside them. Between DECK_CLIMB_H (climb out) and that, the deck's footprint is a wall to a swimmer. */
const SEA_Y=-.43,DECK_SWIM_UNDER=1.45;
function lowDeckOver(x:number,z:number){
 const hit=trackNearest(x,z,DECK_HALF+.4);if(!hit||hit.d>DECK_HALF+.35)return false;
 const P=trainLayout().profile,i=Math.floor(hit.s/TRACK_DS)%TRACK.n,k=(i+1)%TRACK.n;if(P.kind[i]!==TrackKind.Sea&&P.kind[k]!==TrackKind.Sea)return false;
 const t=hit.s/TRACK_DS-Math.floor(hit.s/TRACK_DS),top=P.bed[i]+(P.bed[k]-P.bed[i])*t+TRAIN_WALK_TOP-SEA_Y;return top>DECK_CLIMB_H&&top<DECK_SWIM_UNDER;}
export function swimDeckBlocked(x:number,z:number,waterY:number){
 const hit=trackNearest(x,z,DECK_HALF+.05);if(!hit||hit.d>DECK_HALF)return false;
 const P=trainLayout().profile,i=Math.floor(hit.s/TRACK_DS)%TRACK.n,k=(i+1)%TRACK.n;if(P.kind[i]!==TrackKind.Sea&&P.kind[k]!==TrackKind.Sea)return false;
 const r=Math.round(DECK_HEAD_S/TRACK_DS),c=Math.round(hit.s/TRACK_DS);for(let j=-r;j<=r;j++)if(P.kind[(c+j+TRACK.n)%TRACK.n]!==TrackKind.Sea)return false;// a bridge head
 return trainWalkHeight(x,z)-waterY>DECK_CLIMB_H;}
/** Nov 24 2026: the trestle / bridge decks as landable decks (landableDecks.ts: walkable ground for simulation.blocked, land for the
 *  landing search and the water system), one per sea run: its bounding box (the cheap first test) and trainDeckAt (the real shape).
 *  `floating`: no wading shelf beside them (the sea beside a trestle is deep). Height 0: the floor itself is trainWalkHeight. */
/** The land approach to each trestle run treated as a deck (m along the line from its bridge head). */
export const APPROACH=24;
export function trestleDecks():LandableDeck[]{
 const P=trainLayout().profile,out:LandableDeck[]=[];let a=-1;
 const flush=(b:number)=>{let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(let j=a;j<=b;j++){const i=j%TRACK.n;x0=Math.min(x0,TRACK.x[i]);x1=Math.max(x1,TRACK.x[i]);z0=Math.min(z0,TRACK.z[i]);z1=Math.max(z1,TRACK.z[i]);}
  const pad=HEAD_HW+1.5;out.push({id:'trestle-'+out.length,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0+pad*2,d:z1-z0+pad*2,yaw:0,height:0,floating:true,contains:(x:number,z:number)=>trainDeckAt(x,z)||headTop(x,z)>0/* POLISH 4: the abutment top too */,
   distance:(x:number,z:number)=>{const h=trackNearest(x,z,12);return h&&(P.kind[h.i]===TrackKind.Sea)?Math.max(0,h.d-DECK_HALF):12;}});};
 // Nov 27 2026 (owner 191: "unable to walk and ride on this section of the track. when landing on this, it treats it like water"): the
 // land rows that carry the line from the beach out to a bridge head (an embankment / a beach-level head's approach over the wet sand)
 // were not a deck, so where the water system reads the sand there as sea the walker / ride / a landing dropped into the water on the
 // track itself. Each sea run's two approaches (APPROACH m of land rows) are fixed decks too: the track's own walk top (trainWalkHeight,
 // the ballast + its banks), nothing beside it (off the bank the sea is the sea).
 const approach=(i0:number,i1:number)=>{let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(let j=i0;j<=i1;j++){const i=((j%TRACK.n)+TRACK.n)%TRACK.n;x0=Math.min(x0,TRACK.x[i]);x1=Math.max(x1,TRACK.x[i]);z0=Math.min(z0,TRACK.z[i]);z1=Math.max(z1,TRACK.z[i]);}
  const pad=4,lo=i0*TRACK_DS,hi=i1*TRACK_DS,inS=(sv:number)=>{const a=wrapS(sv-lo),b=wrapS(hi-lo);return a<=b+TRACK_DS;};
  out.push({id:'trestle-approach-'+out.length,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0+pad*2,d:z1-z0+pad*2,yaw:0,height:0,
   contains:(x:number,z:number)=>{const h=trackNearest(x,z,4);return !!h&&inS(h.s)&&trainWalkHeight(x,z)>0;},
   distance:(x:number,z:number)=>{const h=trackNearest(x,z,12);return h&&inS(h.s)?Math.max(0,h.d-1.45):12;}});};
 const runEnds:[number,number][]=[];
 // walk the loop from a non-sea row so a run never wraps unseen
 let start=0;while(start<TRACK.n&&P.kind[start]===TrackKind.Sea)start++;
 for(let j=start;j<start+TRACK.n;j++){const sea=P.kind[j%TRACK.n]===TrackKind.Sea;if(sea&&a<0)a=j-1;else if(!sea&&a>=0){runEnds.push([a,j]);flush(j);a=-1;}}
 const EXT=Math.round(APPROACH/TRACK_DS);for(const [a0,b0] of runEnds){approach(a0-EXT,a0+1);approach(b0-1,b0+EXT);}
 return out;
}

// ---- Station spots (train Phase 4, Nov 23 2026): the vending machines and the station NPCs stand in each station's own frame.
/** The station house's platform-side wall, as trainWorld.ts buildStation lays it out (v: metres out from the line's centre toward
 *  the house; the platform runs from STATION_PLATFORM_V0 to the house, the South one with its house on the platform). */
export const STATION_PLATFORM_V0=1.45;
export const stationHouseFront=(st:Pick<TrainStation,'id'>)=>st.id==='south'?8.1-3.8:5.45;
/** A spot in station st's frame (u along the line, v out toward its house) on the platform top, and the yaw that faces the line. */
export function stationSpot(st:TrainStation,u:number,v:number){
 const c=trackAt(st.s),n=leftNormal(c.tx,c.tz),bed=trainLayout().profile.bed[Math.round(wrapS(st.s)/TRACK_DS)%TRACK.n];
 return {x:c.x+c.tx*u+n.x*st.side*v,z:c.z+c.tz*u+n.z*st.side*v,y:bed+STATION_PLATFORM_Y,yaw:Math.atan2(-n.x*st.side,-n.z*st.side),
  /** the yaw along the line toward +u */along:Math.atan2(c.tx,c.tz)};
}
/** The station drink machine: against the house front in the bay between the doorway post (u 2.4) and the corner post (u 4), over
 *  that bay's small pane, its back 3 cm off the pane (cabinet half depth 0.559 + 0.06). Never near the platform edge or the track. */
export const STATION_VENDING_U=3.25,STATION_VENDING_BACK=.62;
/** The island's follow camera is fixed (it looks along −(16, 23, 33)), so a glass front must face toward (16, 33) to be seen (the
 *  vending rule, tests/vending-machines.cjs). North and West Beach face their line AWAY from the camera: there the machine stands
 *  against the house's back (town-side) wall instead, centred, on the ground the station's visitors walk up from. */
export const STATION_HOUSE_DEPTH=(st:Pick<TrainStation,'id'>)=>st.id==='south'?3.8:4.6;
/** The Island stamp book's stamp stand (Nov 24 2026, owner: "a small physical stamp stand on the platform"): a wooden desk with an
 *  ink pad, the stamp on a chain and a little roofed sign, on the platform past the house's up-line end (u STAMP_STAND_U, clear of
 *  the drink machine at u 3.25 and the name board's posts at u 8.3), its middle STAMP_STAND_BACK m in front of the house line.
 *  Built in trainWorld.ts buildStation; lib/graphics/stationStampPrompt.ts hovers / reaches it like the house. */
export const STAMP_STAND_U=6,STAMP_STAND_BACK=.75;
export const stampStandSpot=(st:TrainStation)=>stationSpot(st,STAMP_STAND_U,stationHouseFront(st)-STAMP_STAND_BACK);
export const readsFromCamera=(yaw:number)=>(Math.sin(yaw)*16+Math.cos(yaw)*33)/Math.hypot(16,33)>.3;
export function stationVendingSpot(id:TrainStation['id']){
 const st=TRAIN_STATIONS.find(s=>s.id===id)!,r=(v:number)=>Math.round(v*100)/100,front=stationSpot(st,STATION_VENDING_U,stationHouseFront(st)-STATION_VENDING_BACK);
 if(readsFromCamera(front.yaw))return {x:r(front.x),z:r(front.z),y:r(front.y),yaw:front.yaw,wall:'front' as const};
 const back=stationSpot(st,0,stationHouseFront(st)+STATION_HOUSE_DEPTH(st)+STATION_VENDING_BACK),bed=back.y-STATION_PLATFORM_Y;
 return {x:r(back.x),z:r(back.z),y:r(bed),yaw:back.yaw+Math.PI,wall:'back' as const};
}

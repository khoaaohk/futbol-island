/**
 * stadium-land-b (Dec 10 2026; _recovery-nov20/stadium/MEMORY-RULES.md R4 / R8 / R11, plan L1-L3): the west extension's residency
 * wiring. Loaded ONLY with lag_stadium2 on and the pre-built area path running (prebuiltIsland.ts imports it lazily after
 * beginAreaResidency), so the default page never fetches or runs it.
 *  - R8 / L1: registers the west area (areaWestRect): on a release-mode (low-memory) device the west packs go 30 s after the player is
 *    away; a beacon line `s2w:+n / -n r<MB> p<west packs>` on each west fill / release.
 *  - R4: stadiumView 'inside' (stadium-S1 sets it) -> areaFocus(bowl, gates): after 10 s everything but the bowl, the gate rings and the
 *    player's keep ring releases; any other view -> areaFocus(null): the usual paced refill.
 *  - L2: approaching the West station on the train (within TRAIN_LEAD_S of it at the train's speed) or choosing the stadium / West station
 *    on the travel map (Town.tsx) = stadiumPrepare('outside') once (stadium-S1's prepareStadium, guarded if absent) + an area viewer
 *    at the station so its packs fill (paced, by the plan) before arrival; the viewer goes when the player is there or has turned away.
 */
import {areaFocus,areaWestRect,areaPlanHook,areaViewer,type FocusRect,type AreaPlanState} from './areaResidency';
import {onStadiumView,stadiumShape,stadiumPrepare,type S2Land} from './stadium2Gate';

export const S2_PREP_LEAD_S=12,S2_PREP_R=120,S2_PREP_DONE_M=60,S2_PREP_FAR_M=520;
/** The west area (R8): everything west of the terrace's east edge (x -128) out to the chunk region's west edge. */
export function westRect(L:Pick<S2Land,'S2_TERRACE'|'S2_WEST_REGION_MIN_X'>):FocusRect{const T=L.S2_TERRACE;return {x0:L.S2_WEST_REGION_MIN_X,z0:-330,x1:T.x+T.w/2,z1:240};}
/** The bowl footprint (S2_ALLOWED) and its 6 gates (A-D at the corners, the Main Entrance east, the West Gate): the defaults until S1 hands
 *  over its own (stadium2Gate setStadiumShape). */
export function bowlShape(L:Pick<S2Land,'S2_ALLOWED'|'S2_STADIUM'|'S2_WEST_GATE'>):{rect:FocusRect;gates:{x:number;z:number}[]}{
 const A=L.S2_ALLOWED,S=L.S2_STADIUM,hx=S.bowlW/2,hz=S.bowlL/2;
 return {rect:{x0:A.x-A.w/2,z0:A.z-A.d/2,x1:A.x+A.w/2,z1:A.z+A.d/2},gates:[{x:S.x-hx,z:S.z-hz},{x:S.x+hx,z:S.z-hz},{x:S.x+hx,z:S.z+hz},{x:S.x-hx,z:S.z+hz},{x:S.x+hx,z:S.z},{x:L.S2_WEST_GATE.x,z:L.S2_WEST_GATE.z}]};
}
/** L2 (pure): the player (on the train, or walking) is due at the station within leadS seconds at the current speed, heading for it. */
export function approachDue(p:{x:number;z:number;vx:number;vz:number},st:{x:number;z:number},leadS=S2_PREP_LEAD_S):boolean{
 const dx=st.x-p.x,dz=st.z-p.z,d=Math.hypot(dx,dz),v=Math.hypot(p.vx,p.vz);if(d<=S2_PREP_DONE_M)return false;
 const closing=(p.vx*dx+p.vz*dz)/Math.max(d,1e-6);return closing>.5&&d<Math.max(v,1)*leadS+40/* the line curves: a little slack */;
}
let installed:(()=>void)|null=null;
/** Map travel (Town.tsx go): the stadium / West station chosen = prepare now (once per trip). */
export function stadium2TravelPrepare(to:string){if(!installed)return;if(to==='stadium'||to==='station-west'){stadiumPrepare('outside');}}
export function installStadium2Area(L:S2Land):()=>void{
 installed?.();
 const west=westRect(L),st={x:L.S2_WEST_STATION.x,z:L.S2_WEST_STATION.z};areaWestRect(west,(stadiumShape()??bowlShape(L)).rect);/* away = farther than AWAY_R from the bowl */
 const unView=onStadiumView(v=>{const sh=stadiumShape()??bowlShape(L);areaFocus(v==='inside'?sh.rect:null,sh.gates);});
 let prepping=false;
 areaPlanHook((s:AreaPlanState)=>{
  const d=Math.hypot(st.x-s.x,st.z-s.z);
  if(!prepping&&approachDue(s,st)){prepping=true;areaViewer('s2-west',{x:st.x,z:st.z,r:S2_PREP_R});stadiumPrepare('outside');}
  else if(prepping&&(d<=S2_PREP_DONE_M||d>S2_PREP_FAR_M)){prepping=false;areaViewer('s2-west',null);}
 });
 installed=()=>{unView();areaPlanHook(null);areaViewer('s2-west',null);areaWestRect(null);areaFocus(null);installed=null;};
 return installed;
}

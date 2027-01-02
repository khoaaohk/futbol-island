/**
 * The water state machine (P0, Oct 15 2026; docs/swimming-research.md §2.1–2.3): land → wade (ankle / knee / waist, with
 * hysteresis) → swim → back out, plus the splash-down sequence from a fall or the jetpack "Drop in" (under → surface → swim),
 * Dive (tap: under; tap again: back up; Oct 19 2026, it replaced the Float toggle and its lazy circle), the Swim fast hold, the parked ball (decision 3) and the rig's pose
 * descriptor. Getting out of the sea is swimming to a beach or the jetpack (the host's ride switcher): there is no auto-swim.
 *
 * Pure: no three.js, no DOM, no timers; `step` allocates nothing (one events object is reused and cleared each tick). The host
 * (components/Town.tsx) owns movement and the rig; this only decides what the water is doing to the player.
 * Tests: tests/water-swim.cjs, tests/heat-water.cjs.
 */
import {DEPTH_MAX,WATER_LEVEL,SWIM_ROOT_DEPTH,SWIM_ROOT_Y,SWIM_SPEED,WATER_ROOT_BLEND,WADE_FOOT_Y,wadeSpeedScale,wadeZone,waterDepthAt,type WadeZone,type WaterProbe} from './waterDepth';
import type {SwimRigPose,EntryStyle} from '../../graphics/swimPose';
import {pondDepthAt,POND_DEPTH,POND_Y} from '../westParkLayout';
import {bankFor,buoyancyRate,climbPitch,diveArcPitch,pitchToward,strokeRate,surfaceBob,wrapAngle} from './swimMotion';

export type WaterPhase='land'|'wade'|'swim'|'under'|'surface';
/** Where a splash-down came from (analytics ids wa:splash_<source>, lib/analytics/waterEvents.ts). */
export type SplashSource='fall'|'roof'|'launch'|'dropin';
/** The dip: the root sinks UNDER_DOWN s, rises UNDER_UP s (the opaque sea hides the body: "under" without an underwater render),
 *  then a SURFACE_TIME s head-shake into treading water. Reduced motion: no dip, a UNDER_REDUCED s cross-fade instead. */
export const UNDER_DOWN=.35,UNDER_UP=.5,UNDER_DEPTH=1.2,UNDER_REDUCED=.3,SURFACE_TIME=.4;
/** The on-screen aqua tint for the "under" moment (CSS, opacity only; none with reduced motion). */
export const UNDER_TINT_MS=450;
/** The follow camera's target eases down this far with the dip and back; a belly-flop adds a short shake. */
export const CAM_DIP=1.2,BELLY_SHAKE=.08,BELLY_SHAKE_TIME=.12,BELLY_DAZED=.4;
/** Ripple cadence (s between rings) by what the body is doing; sizes are the ring pool's `power`. */
export const RIPPLE={ankle:.7,knee:.45,waist:.5,crawl:.8,fast:.55,tread:1.6,float:2.4,circle:1.1} as const;
/** The wake while swimming (user, Oct 15 2026: "add animation for the water moving"): a bow ripple ahead and a V pair behind every
 *  WAKE_STEP s (quicker on Swim fast), and a small splash from each arm as it enters (one per stroke). All from the ring pool. */
export const WAKE_STEP=.38,WAKE_STEP_FAST=.26;
/** Entry styles: a jetpack drop from this high enters clean (streamlined); a roof fall from this high belly-flops. */
export const CLEAN_ENTRY_HEIGHT=12,BELLY_FALL_HEIGHT=2.5;
/**
 * Dive (Oct 19 2026, user: "change the float on your back action to dive down into the water"; it replaced the Float toggle and
 * its lazy circle). A tap of Dive eases the swimmer down over DIVE.ease s to DIVE.depth m under the surface, head down on the way
 * in, then level, swimming with the stick as at the surface (Sprint works too); a tap of Surface (the same button) eases back up,
 * head up, with the surfacing head-shake. The depth is bounded by the seabed (diveRoom) and, in the shallows, by the shelf
 * (waterDepth.ts waterDepthAt via the probe: under DIVE.minWater the button is greyed). Auto-surface (no failure states, a heat
 * bound): after DIVE.maxTime s, when the shelf gets too shallow (a shore), and when a ride grab or the jetpack starts (quick:
 * DIVE.quick s). Bubbles: one small surface ring every DIVE.bubble s while under (the host's ring pool).
 */
export const DIVE={depth:1.6,/* was 2.2 (user, Oct 19 2026: the body could not be seen that deep) */ease:1.2,quick:.5,minWater:1.2,maxTime:45,deepSea:1.1,clearance:.45,bed:4.2,tilt:.6,bubble:.45,body:.4,minRoom:.2,ahead:1.2,bedNear:2.9,bedFar:3.9} as const;
/** How deep the body may dive at shore distance d (m): the clear water window's seabed curve (clearWindow.ts CLEAR_BED.floor 4.2,
 *  the fishing uwDepthAt shape; tests/water-dive.cjs pins it) less DIVE.clearance, at most DIVE.depth. The analytic shelf
 *  (waterDepthAt) stops at DEPTH_MAX 1.6 m, so it only bounds the dive in the shallows (diveShore). Out past the clear shallows
 *  (8 → 20 m off the shore) the cap eases to DIVE.deepSea m: the open sea's water is less see-through (waterSurface deepAlpha). */
export const diveRoom=(d:number)=>{const far=Math.max(0,Math.min(1,(d-8)/12)),deep=DIVE.depth-(DIVE.depth-DIVE.deepSea)*far*far*(3-2*far);
 return Math.max(0,Math.min(deep,.05+DIVE.bed*(1-Math.exp(-Math.max(d,0)/3.4))-DIVE.clearance));};
/** The dive the drawn seabed allows (Oct 19 2026, user: "when diving and headed to the shore, diver goes missing"): `bed` is the seabed
 *  depth under the water line at the body (the clear window's bed mesh as drawn, Town.tsx via clearWindow.ts clearBedDepthAt); the
 *  root (the body's lowest point) keeps DIVE.body m above it. The analytic shelf / probe distance alone let the body sink into the
 *  bed where the drawn waterline runs further out than the logical land (Coral Cay's Sharks Beach). The bed shelves steeply, so the
 *  body also rises as the bed comes up from DIVE.bedFar to DIVE.bedNear m (≈ 9 → 4 m off the drawn waterline): the paler, more
 *  opaque shore band of the water hid a diver still deep under it. Under DIVE.minRoom the dive surfaces (and Dive is greyed). */
export const diveBedRoom=(bed:number)=>{const t=Math.max(0,Math.min(1,(bed-DIVE.bedNear)/(DIVE.bedFar-DIVE.bedNear)));
 return Math.max(0,Math.min(bed-SWIM_ROOT_DEPTH-DIVE.body,DIVE.depth*t*t*(3-2*t)));};
/** The park pond's dive (Nov 13 2026): only over its deep middle (POND_DEPTH.dive m of water and more; 0 over the shelf and the
 *  drop-off, so Dive greys there and a dive surfaces as the bed comes up), the root keeping DIVE.body m above the pond bed (drawn at
 *  -depth under the bank's level) and at most DIVE.depth. Host: createWaterState's roomAt while the probe is in the pond. */
export const pondDiveRoomFor=(depth:number)=>depth<POND_DEPTH.dive?0:Math.max(0,Math.min(DIVE.depth,depth+POND_Y-SWIM_ROOT_DEPTH-DIVE.body));
export const pondDiveRoom=(x:number,z:number)=>pondDiveRoomFor(pondDepthAt(x,z));
/** The shelf's share of the dive (0 at DIVE.minWater − 0.1 m of water, 1 at the shelf's DEPTH_MAX): the diver rises toward a shore. */
export const diveShore=(depth:number)=>{const t=Math.max(0,Math.min(1,(depth-(DIVE.minWater-.1))/(DEPTH_MAX-(DIVE.minWater-.1))));return t*t*(3-2*t);};
/** The surface glide's ease in / out (per s) and how much it slows the stroke clock (the arms hold ahead, the kick eases). */
export const GLIDE={in:3,out:7,slow:.8} as const;
/** Catching a breath after coming up (Oct 25 2026): two deep breaths over GASP.time s (the chest heaves, the chin lifts), after a
 *  duck-dive of at least GASP.minDive s or a reef dive (the host calls gasp()). None with reduced motion. */
export const GASP={time:1.4,breaths:2,minDive:1.5} as const;
/** How big a splash-down is by the entry style (× the drop's power): feet first < a belly-flop < a clean dive from high up. */
export const SPLASH_SCALE={feet:.8,belly:1,clean:1.25} as const;
/** Time-in-the-water buckets for analytics (upper bounds, seconds; the last is "longer"). */
export const SWIM_TIME_BUCKETS=[10,30,60,120] as const;

export type WaterEvents={
 /** The feet just went into the sea / just came back onto dry land. */
 entered:boolean;left:boolean;
 /** Swimming just started (from wading in, or surfacing after a splash). */
 swimStarted:boolean;
 /** A ripple ring is due at the body (0 = none, else its power). */
 ripple:number;
 /** The splash-down just hit the water (power 0..1) / the head just broke the surface. */
 splash:number;surfaced:boolean;
 /** The under tint should flash now. */
 tint:boolean;
 /** Seconds spent swimming in the swim that just ended (0 otherwise). */
 swimSeconds:number;
 /** Dive / Swim fast were just used (once per use, for analytics). */
 dived:boolean;sped:boolean;
 /** Back at the surface after a dive (the drips, the plip, the head-shake) / a bubble ring is due over the diver. */
 rose:boolean;bubble:boolean;
 /** An arm just entered the water (−1 left, +1 right; 0 none) / the wake pair is due. */
 stroke:number;wake:boolean;
 /** The jetpack just took off out of the water (the host switches the ride). */
 flew:boolean;
};
export type WaterStepInput={
 /** Stick length 0..1 (any input, including keys) and whether the body is really moving (> 0.15 m/s). */
 stick:number;moving:boolean;speed:number;
 /** The walker's ground height on land (seeds the root blend when the feet go in). */
 landY:number;
 /** The player's facing (for the parked ball). */
 yaw:number;
 /** Airborne (a fall, a jump, a hop): the water is ignored until the landing. */
 airborne:boolean;
};

/** `seabed` (optional): the drawn seabed's depth under the water line at (x, z), m (Infinity / omitted = no bound but the shelf).
 *  `roomAt` (optional, Nov 13 2026: the park pond): the dive's room at (x, z) where the water is not the sea's (m; NaN = use the
 *  seabed rule), e.g. 0 over the pond's shelf, so Dive greys and a dive surfaces there. The surface height and the wading feet follow
 *  the probe (`level`, `foot`: the sea's or the pond's). */
/**
 * The beach skirt (Nov 25 2026, owner's shot: the player at the water's edge "buried to the chest in sand"; "the body shouldn't go
 * that deep in the sand"). The depth model is a made-up shelf, .45 m per metre from the beach outline: waist deep 1.3 m out and
 * swimming 2.2 m out. But the drawn beach runs on past the outline as a sand skirt that only dips under the sea 1.1 m (main coast)
 * to 2.9 m (Coral Cay, the sandbars) out, so on the gentle coasts the body sank through sand that is still above the water; the
 * opaque turquoise strip used to hide it, the clear shallows show it. Now, in the sea:
 *  - over drawn sand that stands above the water (`skirt(x, z)`, the shore field's height there; only within `reach` m of the
 *    outline) the depth is capped so the feet stay on that sand (`sink` m into it): ankle deep on the skirt, never a swim pose on it;
 *  - past it, a WADER's depth grows no faster than `slope` m per metre walked (the made-up shelf jumped to its own value at the
 *    skirt's end): knee, then waist over the next metres, swimming about 3 m beyond the waterline, where the water has its colour.
 *    Standing still never sinks; splash-downs, dives and a swimmer coming in are not limited (only the cap applies to them).
 * No allocation, one field lookup per step while in the water near the shore.
 */
export const WADE_SKIRT={reach:4,sink:.12,slope:.22} as const;
export function createWaterState(probe:WaterProbe,reduced:()=>boolean,seabed?:(x:number,z:number)=>number,roomAt?:(x:number,z:number)=>number,skirt?:(x:number,z:number)=>number){
 let skX=NaN,skZ=NaN;
 /** The depth the body uses: the probe's, capped on the skirt and (wading deeper) limited by the distance walked. */
 const shoreDepth=(raw:number,x:number,z:number,prev:number,wading:boolean)=>{
  let dep=raw;
  if(skirt&&!probe.pond&&probe.d<WADE_SKIRT.reach){const g=skirt(x,z);if(g>WATER_LEVEL)dep=Math.min(dep,Math.max(0,WADE_FOOT_Y-g)+WADE_SKIRT.sink);}
  if(skirt&&wading&&!probe.pond&&dep>prev&&skX===skX&&!Number.isNaN(skirt(x,z))/* NaN = no beach here (the sea cave's pools): as deep as the probe says */)dep=Math.min(dep,prev+WADE_SKIRT.slope*Math.hypot(x-skX,z-skZ));
  skX=x;skZ=z;return dep;};
 /** The swimming root height here (the sea's SWIM_ROOT_Y, or under the pond's surface) and the wading root at a depth. */
 const swimY=()=>probe.level===undefined?SWIM_ROOT_Y:probe.level-SWIM_ROOT_DEPTH,wadeY=(depth:number)=>(probe.foot??WADE_FOOT_Y)-depth;
 const state={phase:'land' as WaterPhase,zone:'none' as WadeZone,depth:0,rootY:0,fast:false,
  entry:'feet' as EntryStyle,source:'fall' as SplashSource,
  /** Dive: `diving` = wants to be under; `under` the eased 0..1 progress; `dive` the body's depth under its surface place (m);
   *  `room` the eased bound (diveRoom × diveShore); `diveFor` seconds in this dive; `tilt` the body pitch (rad, + = head down). */
  diving:false,under:0,dive:0,room:0,diveFor:0,tilt:0,
  /** The dive the drawn seabed allows here and just ahead (diveBedRoom; 9 = unbounded). */
  bedRoom:9,
  /** Where the ball waits on the sand (decision 3): the last dry spot and a facing whose 0.56 m lead stays on land. */
  park:null as {x:number;z:number;y:number;yaw:number}|null,
  /** Time in the current phase, in the water altogether, in this swim; the surfacing head-shake and the belly-flop shake left (s). */
  age:0,wet:0,swimFor:0,bob:0,shake:0,dazed:0,tintLeft:0,
  /** The camera's eased dip offset (m, ≤ 0) and the dip's current depth (m, ≥ 0). */
  camDip:0,dip:0,/** Dec 25 2026 (owner: "jumping off the platform needs to be a smoother transition"): the height the follow camera keeps in a splash-down */eyeY:0};
 const events:WaterEvents={entered:false,left:false,swimStarted:false,ripple:0,splash:0,surfaced:false,tint:false,swimSeconds:0,dived:false,sped:false,rose:false,bubble:false,stroke:0,wake:false,flew:false};
 const pose:SwimRigPose={w:0,kind:'tread',phase:0,effort:0,fast:0,entry:'feet',shake:0,under:0,tilt:0,glide:0,gasp:0,bob:0,bank:0};
 /** Natural swimming (Oct 27 2026, swimMotion.ts): the bob's clock (s), the last facing and the smoothed turn rate (rad/s) for the bank,
  *  the last root height for the climb pitch. */
 let bobT=0,lastYaw=NaN,yawRate=0,lastRootY=NaN;
 /* QA Nov 14 2026: an idle duck-dive never ended: the island rests (capped / clamped frames, or no frames at all while the tab
    sleeps), so diveFor, counted from frame dt, barely moved and DIVE.maxTime never came. The dive also keeps a wall-clock start;
    diveFor is never less than the real time under, so the first frame after a long rest brings the kid up. */
 const wallNow=()=>typeof performance!=='undefined'?performance.now()/1000:Date.now()/1000;let diveWallAt=0;
 const lastLand={x:NaN,z:NaN,y:0,yaw:0};
 let from=0,deep=1,gaspLeft=0,rippleClock=0,wakeClock=0,bubbleClock=0,strokeIndex=0,splashPower=0,pendDive=false,pendSped=false,pendSplash=0,pendTint=false,pendFly=false,diveRate=1/DIVE.ease,riseShake=0,lastX=NaN,lastZ=NaN;
 /** diveBedRoom at (x, z) and DIVE.ahead m along the travel (the slope ahead), the lower; 9 without a seabed. */
 let bedHere=9;const bedRoomAt=(x:number,z:number)=>{if(roomAt){const r=roomAt(x,z);if(r===r)return bedHere=Math.min(9,r);}if(!seabed)return bedHere=9;let b=seabed(x,z);bedHere=Math.min(9,diveBedRoom(b));const mx=x-lastX,mz=z-lastZ,m=Math.hypot(mx,mz);
  if(m>1e-4&&m<2){const k=DIVE.ahead/m;b=Math.min(b,seabed(x+mx*k,z+mz*k));}return Math.min(9,diveBedRoom(b));};
 const clear=()=>{events.entered=events.left=events.swimStarted=events.surfaced=events.tint=events.dived=events.sped=events.rose=events.bubble=events.wake=events.flew=false;events.ripple=events.splash=events.swimSeconds=events.stroke=0;};
 /** Drop the dive at once (leaving the swim: the wade blend, a splash-down, the jetpack); `rose` when the body was under. */
 const endDive=()=>{if(state.under>0)events.rose=true;state.diving=false;state.under=0;state.dive=0;state.diveFor=0;state.tilt=0;riseShake=0;bubbleClock=0;pose.under=0;pose.tilt=0;lastRootY=NaN;};
 const leaveWater=()=>{if(state.phase==='swim'||state.phase==='surface'||state.phase==='under'){events.swimSeconds=state.swimFor;}
  state.phase='land';state.zone='none';state.depth=0;state.fast=false;endDive();state.park=null;state.swimFor=0;state.wet=0;state.bob=0;state.dip=0;state.tintLeft=0;pose.bob=0;pose.bank=0;yawRate=0;lastYaw=NaN;pose.w=0;pose.glide=0;gaspLeft=0;pose.gasp=0;events.left=true;};
 const enterWater=(x:number,z:number,yaw:number)=>{
  // Park the ball on the last dry spot (decision 3): lead the facing that keeps its 0.56 m lead on land (else turn it round).
  // (No dry spot known yet, e.g. a splash-down straight from the jetpack: the host parks it at the nearest landing.)
  const lead=.56,ahead=Number.isFinite(lastLand.x)&&probe.isLand(lastLand.x+Math.sin(yaw)*lead,lastLand.z+Math.cos(yaw)*lead);
  state.park=Number.isFinite(lastLand.x)?{x:lastLand.x,z:lastLand.z,y:lastLand.y,yaw:ahead?yaw:yaw+Math.PI}:null;
  state.phase='wade';state.age=0;state.wet=0;rippleClock=0;events.entered=true;void x;void z;};
 const startSwim=()=>{if(state.phase==='swim')return;state.phase='swim';state.age=0;state.swimFor=0;pose.kind='tread';pose.shake=0;events.swimStarted=true;};
 function step(dt:number,x:number,z:number,input:WaterStepInput):WaterEvents{
  clear();dt=Math.max(0,Math.min(dt,.25));
  // Presses land between ticks: their events are raised on the next step so the host sees them once.
  if(pendDive){events.dived=true;pendDive=false;}if(pendSped){events.sped=true;pendSped=false;}
  if(pendSplash>0){events.splash=pendSplash;events.tint=pendTint;pendSplash=0;}
  if(pendFly){pendFly=false;if(state.phase!=='land'){leaveWater();events.flew=true;return events;}}
  const r=reduced();
  if(state.phase==='land'){
   // Dry feet: remember the spot (the ball parks there). Airborne over anything: wait for the landing (the host decides a splash).
   if(probe.isLand(x,z)){lastLand.x=x;lastLand.z=z;lastLand.y=input.landY;lastLand.yaw=input.yaw;state.rootY=input.landY;probe.sample(x,z,dt);return events;}
   if(input.airborne){state.rootY=input.landY;return events;}
   // The feet crossed the coast: into the shallows.
   state.depth=probe.sample(x,z,dt,true);state.zone=wadeZone(state.depth,'none');state.rootY=Math.min(input.landY,lastLand.y<0?lastLand.y:input.landY)/* off steps under water: from there */;enterWater(x,z,input.yaw);
  }
  state.age+=dt;state.wet+=dt;
  if(state.phase==='under'){
   // The dip: down, then up; the tint flashes at the hit; reduced motion is a short cross-fade with no dip at all.
   const total=r?UNDER_REDUCED:UNDER_DOWN+UNDER_UP;
   state.dip=r?0:state.age<UNDER_DOWN?UNDER_DEPTH*Math.sin(state.age/UNDER_DOWN*Math.PI/2):UNDER_DEPTH*Math.max(0,Math.cos((state.age-UNDER_DOWN)/UNDER_UP*Math.PI/2));
   state.dip*=deep;{const y=swimY(),e=r?1:Math.min(1,Math.sin(Math.min(1,state.age/UNDER_DOWN)*Math.PI/2)),u=1-Math.min(1,state.age/total);state.rootY=y-state.dip+(from-y)*(1-e);state.eyeY=y+(from-y)*u*u*u;}state.camDip=r?0:-CAM_DIP*state.dip/UNDER_DEPTH;
   if(state.shake>0)state.shake=Math.max(0,state.shake-dt);if(state.dazed>0)state.dazed=Math.max(0,state.dazed-dt);
   pose.w=1;pose.kind='entry';pose.entry=state.entry;pose.phase=state.age;pose.effort=0;pose.fast=0;pose.shake=0;
   if(state.age>=total){state.phase='surface';state.age=0;state.dip=0;state.rootY=swimY();events.surfaced=true;events.ripple=.35;}
   return events;
  }
  if(state.phase==='surface'){
   state.camDip*=Math.exp(-dt*8);if(Math.abs(state.camDip)<1e-3)state.camDip=0;
   if(state.dazed>0)state.dazed=Math.max(0,state.dazed-dt);
   state.rootY=swimY();pose.w=1;pose.kind='entry';pose.entry=state.entry;pose.phase=UNDER_DOWN+UNDER_UP+state.age;pose.shake=r?0:1-state.age/SURFACE_TIME;
   if(state.age>=(r?.1:SURFACE_TIME)){startSwim();}
   return events;
  }
  // Wading or swimming: read the depth (the probe asks distanceToLand at most 10× a second) and the zone with hysteresis.
  state.depth=shoreDepth(probe.sample(x,z,dt),x,z,state.depth,state.phase==='wade');
  const zone=wadeZone(state.depth,state.zone);
  if(zone==='none'){leaveWater();lastLand.x=x;lastLand.z=z;lastLand.y=input.landY;lastLand.yaw=input.yaw;state.rootY=input.landY;return events;}
  if(zone!==state.zone){state.zone=zone;rippleClock=0;}
  if(zone==='swim')startSwim();else if(state.phase==='swim'){events.swimSeconds=state.swimFor;state.phase='wade';state.age=0;state.fast=false;endDive();state.bob=0;state.swimFor=0;pose.w=0;}
  if(state.camDip)state.camDip*=Math.exp(-dt*8);
  const k=1-Math.exp(-dt/WATER_ROOT_BLEND);
  if(state.phase==='wade'){
   state.rootY+=(wadeY(state.depth)-state.rootY)*k;
   const cadence=zone==='ankle'?RIPPLE.ankle:zone==='knee'?RIPPLE.knee:RIPPLE.waist;
   if(input.moving){rippleClock+=dt;if(rippleClock>=cadence){rippleClock=0;events.ripple=zone==='ankle'?.12:zone==='knee'?.2:.28;}}
   pose.w=0;return events;
  }
  // Swimming.
  state.swimFor+=dt;
  // Dive: the clock and the auto-surface (time, a shore), the eased progress, the seabed / shelf bound, the pitch.
  state.bedRoom=bedRoomAt(x,z);lastX=x;lastZ=z;
  if(state.diving){state.diveFor=Math.max(state.diveFor+dt,diveWallAt?wallNow()-diveWallAt:0);if(state.diveFor>=DIVE.maxTime||state.depth<DIVE.minWater-.05||state.bedRoom<DIVE.minRoom){state.diving=false;diveRate=1/DIVE.ease;}}
  const goal=state.diving?1:0,was=state.under;
  // Natural swimming (Oct 27 2026): buoyancy brings the body up briskly from the bottom of the dive and eases as the head nears the top.
  if(was!==goal){state.under=goal>was?Math.min(1,was+dt*diveRate):Math.max(0,was-dt*diveRate*buoyancyRate(was));
   if(was>0&&state.under===0){events.rose=true;events.ripple=.3;riseShake=SURFACE_TIME;if(state.diveFor>=GASP.minDive)gaspLeft=GASP.time;state.diveFor=0;bubbleClock=0;}}
  // The bound eases (deeper slowly, shallower fast) and never passes the drawn seabed: the body glides up the slope to a shore.
  const roomTo=Math.min(diveRoom(probe.d)*diveShore(state.depth),state.bedRoom);state.room+=(roomTo-state.room)*(1-Math.exp(-dt*(roomTo<state.room?6:4)));
  if(state.room>bedHere)state.room=bedHere;
  const u=state.under,ue=u*u*(3-2*u);state.dive=state.room*ue;
  // The pitch (Oct 27 2026): the dive's arc (head down in, head up on the way back) plus the body following a climb or a dip of the
  // drawn seabed while under, rate-limited (swimMotion pitchToward) so it never snaps; flat when settled. Reduced motion: none.
  {const vy=Number.isFinite(lastRootY)&&dt>0?(swimY()-state.dive-lastRootY)/dt:0;lastRootY=swimY()-state.dive;
   const want=(u===goal?0:diveArcPitch(u,goal>u,DIVE.tilt))+(u>0&&u===goal&&Math.abs(vy)>.08?climbPitch(vy)*ue*.6:0);
   state.tilt=r?0:Math.abs(want)<1e-4&&Math.abs(state.tilt)<.01?0:pitchToward(state.tilt,want,dt);}
  if(riseShake>0)riseShake=Math.max(0,riseShake-dt);if(gaspLeft>0)gaspLeft=Math.max(0,gaspLeft-dt);pose.gasp=r?0:gaspLeft/GASP.time;
  if(state.bob>0)state.bob=Math.max(0,state.bob-dt);
  state.rootY+=(swimY()-state.dive-state.rootY)*k;if(state.rootY<swimY()-bedHere)state.rootY=swimY()-bedHere;
  const moving=input.moving||input.stick>.05;
  pose.w=1;pose.kind=u>0||moving?'crawl':'tread';pose.entry=state.entry;pose.shake=r?0:riseShake/SURFACE_TIME;
  pose.under=ue;pose.tilt=state.tilt;
  pose.effort=u>0?Math.max(.4,Math.min(1,input.speed/SWIM_SPEED)):Math.min(1,input.speed/SWIM_SPEED);pose.fast=state.fast&&moving?1:0;
  // The surface glide (Oct 25 2026, Explore audit): the stick let go while the body still carries (about a second), the arms reach
  // ahead together and the kick eases instead of the crawl churning on; any push of the stick takes the stroke back at once.
  const coast=u<.3&&input.moving&&input.stick<.05?1:0,g0=pose.glide??0;pose.glide=g0+(coast-g0)*(1-Math.exp(-dt*(coast?GLIDE.in:GLIDE.out)));if(pose.glide<1e-3)pose.glide=0;
  // The stroke clock (Oct 27 2026, swimMotion strokeRate): a light stick is a slow, lazy stroke, a full stick a brisk one, slower under.
  const rate=(r?0:strokeRate(input.stick,input.speed/SWIM_SPEED,pose.fast>0,u,pose.kind==='tread'))*(1-GLIDE.slow*pose.glide);
  pose.phase=(pose.phase+dt*rate)%(Math.PI*2*6);
  // The surface bob and the bank into a turn (Oct 27 2026, swimMotion.ts): the bob fades out going under; the bank follows the facing's
  // turn rate (smoothed) and the speed. Pose numbers only (the root and the camera stay level). Reduced motion: neither.
  bobT=(bobT+dt)%1000;pose.bob=r?0:surfaceBob(bobT,Math.min(1,input.speed/SWIM_SPEED),pose.phase)*(1-ue);
  {const yr=Number.isFinite(lastYaw)&&dt>0?wrapAngle(input.yaw-lastYaw)/dt:0;lastYaw=input.yaw;yawRate+=(Math.max(-6,Math.min(6,yr))-yawRate)*(1-Math.exp(-dt*6));
   const b0=pose.bank??0,bt=r?0:bankFor(yawRate,Math.min(1,input.speed/SWIM_SPEED),.28,2.4);pose.bank=b0+(bt-b0)*(1-Math.exp(-dt*5));}
  if(u>.3){
   // Under: no wake or arm splashes at the surface, only a small bubble ring over the diver now and then (≤ 1 / DIVE.bubble s).
   wakeClock=0;rippleClock=0;bubbleClock+=dt;if(bubbleClock>=DIVE.bubble){bubbleClock=0;events.bubble=true;}
  }else if(pose.kind==='crawl'){
   // The wake: a bow ripple + the V pair behind every WAKE_STEP (events.wake), and an arm splash as each arm enters (every π of
   // the stroke clock; none with reduced motion, where the clock stands still).
   wakeClock+=dt;if(wakeClock>=(pose.fast?WAKE_STEP_FAST:WAKE_STEP)){wakeClock=0;events.wake=true;}
   const idx=Math.floor(pose.phase/Math.PI);if(idx!==strokeIndex){strokeIndex=idx;events.stroke=idx%2?1:-1;}
  }else{
   wakeClock=0;rippleClock+=dt;if(rippleClock>=RIPPLE.tread){rippleClock=0;events.ripple=.15;}
  }
  return events;
 }
 /** A fall, a rooftop launch or the jetpack "Drop in" just hit the water at (x, z): the splash, the dip, the surface. `height`
  * is the drop (m) for the splash size and the entry style; `canopy` = the fall began with a cut parachute. */
 function splashDown(x:number,z:number,source:SplashSource,height:number,yaw:number,canopy=false){
  const r=reduced();
  if(state.phase==='land'){probe.sample(x,z,0,true);lastLand.yaw=yaw;enterWater(x,z,yaw);}
  state.source=source;
  // Entry style by how the body arrives (docs/swimming-research.md §2.2): a clean streamlined entry from a high jetpack drop,
  // a belly-flop from a cut canopy, a ride launch or a flat roof fall, feet first from a short drop.
  state.entry=canopy||source==='launch'?'belly':source==='dropin'?(height>=CLEAN_ENTRY_HEIGHT?'clean':'feet'):height>=BELLY_FALL_HEIGHT?'belly':'feet';
  splashPower=Math.min(1,.35+height/20);
  state.phase='under';state.age=0;state.zone='swim';state.fast=false;endDive();events.rose=false;state.swimFor=0;
  // The body goes on from where it is (no jump of 1.5 m at the hit); a low hop dips less than a fall from the sky, and flashes nothing.
  from=r?swimY():Math.max(swimY(),Math.min(state.rootY,(probe.level??WATER_LEVEL)+.7));deep=Math.min(1,.4+height/8);
  state.dip=0;state.rootY=state.eyeY=from;state.camDip=0;const low=height<2;state.tintLeft=r||low?0:UNDER_TINT_MS/1000;
  state.shake=state.entry==='belly'&&!r?BELLY_SHAKE_TIME:0;state.dazed=state.entry==='belly'?BELLY_DAZED:0;
  // Raised on the next step (the host calls splashDown mid-tick, before its water step): the ring, the sound, the tint.
  pendSplash=splashPower;pendTint=!r&&!low;
 }
 /** Swim fast (hold: `down` / `up`) and Dive (a tap: under, and again: back up). Dive is greyed in the shallows (canDive). */
 function press(id:'swimfast'|'dive',phase:'tap'|'down'|'up'){
  if(state.phase==='land')return false;
  if(id==='swimfast'){const on=phase==='down';if(on&&!state.fast&&state.phase==='swim')pendSped=true;state.fast=on&&state.phase==='swim';return true;}
  if(id==='dive'){
   if(phase==='up')return false;
   if(state.diving)return surfaceDive();
   if(!canDive())return false;
   state.diving=true;state.diveFor=0;diveWallAt=wallNow();diveRate=1/DIVE.ease;state.fast=false;if(state.under===0)state.room=Math.min(diveRoom(probe.d)*diveShore(state.depth),state.bedRoom);pendDive=true;return true;}
  return false;
 }
 /** Dive is live: swimming in at least DIVE.minWater of shelf water, over a drawn seabed with DIVE.minRoom of room. */
 function canDive(){return state.phase==='swim'&&state.depth>=DIVE.minWater&&state.bedRoom>=DIVE.minRoom;}
 /** Ease back up (Surface, a ride grab: `quick` for the jetpack). False when already at the surface. */
 function surfaceDive(quick=false){if(!state.diving&&state.under===0)return false;state.diving=false;diveRate=1/(quick?DIVE.quick:DIVE.ease);return true;}
 /** Seamless Explore (diveEdge.ts): back from a reef room across the zone's edge, already under. The duck-dive goes on at once (no
  *  ease down, no plunge): settled under at the dive the water here allows. False when not swimming or the water is too shallow
  *  (the host then lets the swimmer come up at the surface). */
 function underNow(){if(!canDive())return false;state.diving=true;state.under=1;state.diveFor=0;diveWallAt=wallNow();diveRate=1/DIVE.ease;state.fast=false;state.tilt=0;
  state.room=Math.min(diveRoom(probe.d)*diveShore(state.depth),state.bedRoom);state.dive=state.room;state.rootY=swimY()-state.dive;pose.under=1;pose.tilt=0;return true;}
 /** Seamless Explore: what the water at (x, z) allows for the way out of a reef room (once per crossing, never per frame): 'dive'
  *  (the duck-dive's shelf and drawn-seabed bounds), 'swim' (too shallow to stay under) or 'no' (land, a pier, past the swim range). */
 function edgeWaterAt(x:number,z:number):'dive'|'swim'|'no'{if(probe.isLand(x,z)||!probe.allowed(x,z))return 'no';
  return waterDepthAt(x,z)>=DIVE.minWater&&diveBedRoom(seabed?seabed(x,z):Infinity)>=DIVE.minRoom?'dive':'swim';}
 /** Fly up: the jetpack takes off straight out of the water (the host checks fuel, switches the ride and splashes). Raised on the
  *  next step as `flew`, like the presses; false when not in the water. */
 function takeOff(){if(state.phase==='land')return false;pendFly=true;return true;}
 /** Back at the surface from a reef dive (Town's surfaced port): the two deep breaths. */
 function gasp(){if(state.phase!=='land')gaspLeft=GASP.time;}
 return {state,events,pose,step,splashDown,press,takeOff,canDive,surfaceDive,underNow,edgeWaterAt,gasp,
  get inWater(){return state.phase!=='land';},
  get swimming(){return state.phase==='swim'||state.phase==='under'||state.phase==='surface';},
  /** Swimming (at the surface or settled under, not mid-dive): the 20 fps idle rule may apply once the stick has been still for 4 s
   *  (lib/town/idleRide.ts: it waits for no input and no travel on its own). */
  resting(){return state.phase==='swim'&&(state.under===0||state.under===1&&state.diving);},
  /** Under the surface or on the way (the HUD's Surface button, the camera, the bubbles). */
  get diveActive(){return state.diving||state.under>0;},
  /** Walking speed scale while wading (1 when not). */
  get speedScale(){return state.phase==='wade'?wadeSpeedScale(state.zone):1;},
  reset(){pendFly=pendDive=pendSped=false;pendSplash=0;endDive();state.room=0;state.phase='land';state.zone='none';state.depth=0;state.fast=false;state.park=null;state.swimFor=0;state.wet=0;state.bob=0;state.dip=0;state.camDip=0;state.shake=0;state.dazed=0;state.tintLeft=0;pose.w=0;probe.reset();},
 };
}
/** Which analytics bucket a swim's seconds fall in: 'time_10s' | 'time_30s' | 'time_60s' | 'time_120s' | 'time_long'. */
export function swimTimeBucket(seconds:number){
 for(const b of SWIM_TIME_BUCKETS)if(seconds<b)return `time_${b}s`;
 return 'time_long';
}

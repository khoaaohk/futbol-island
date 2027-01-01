import {recordExploreActivity} from './exploreActivity';
import {createObstacleGrid} from './obstacleGrid';
import {fieldSurfaceHeight} from './venues';
import {cove} from './shoreHills/gate';
import {goalBarriersAt} from './goalCollisions';
import {distanceToLand} from './landmass';
import {landableDeckHeight} from './landableDecks';
import {insideObstacle,groundBlocked,blocked,stepPlayer,rowNow,pushOutOf,landingSpot,FLIGHT_WATER_MARGIN,type Obstacle} from './simulation';
import {TRAVEL_MODES,type TravelMode} from './travelModes';
import {createRoofJump,planRoofJump,planRoofLaunch,type RoofJumpPlan} from './rooftopJump';
import {nearSummit,createHillAssist,climbCoast} from './rideSlope';
import {LIGHTHOUSE,lighthouseFloor,lighthouseLanding,lighthouseConstrain,nearLighthouse} from './lighthouseGallery';
import {createLadder} from './lighthouseLadder';
import {createSlopeHop} from './slopeHop';
import {SUMMIT_HUTS,HUT_CONE_RADIUS,HUT_LAND_RADIUS,hutRoofSteps} from './summitBalls';
/** Two strips of shore a ride never left again (Dec 31 2026): behind the East Pier's hut, between its posts and the sea, and beside the Seaside Café. Their ends are .4 to
 *  .7 m wide: whoever is on foot slips through, a ride is .8. Within a step of these three ends a ride squeezes past too. Middle and radius (m). */
const SQUEEZE:readonly (readonly [number,number,number])[]=[[349.9,65.5,1.5],[349.9,70.4,1.5],[714,-88,2]],SQUEEZED=.15;
const squeezeAt=(x:number,z:number)=>x>345&&SQUEEZE.some(([a,b,r])=>Math.hypot(x-a,z-b)<r);
/** The Summit station's house is a ring of walls round nothing and has no door: whoever landed through its roof stood in a room of 15 m2 for good. */
const SUMMIT_HOUSE={x:503.75,z:192.3,r:3} as const;
/** What a walker needs free round the middle on landing (m): its radius .32 and a hair. */
const BODY=.34;
/** So far (m) a landing is moved on the roof it was aimed at before the street beside it is a choice. */
const ROOF_KEEP=6;
/** Landing search bounds (findLanding): the arc aimed at the nearest land is ±LANDING_ARC m wide and LANDING_AIM_DEPTH rings
 *  deep; no ring ever does more than LANDING_RING_CAP canLand checks. */
export const LANDING_ARC=48,LANDING_AIM_DEPTH=40,LANDING_RING_CAP=64;
export const ROOF_HANG_TIME=1, ROOF_RECOVERY_TIME=4.2;
/** Dec 22 2026 (owner: a hidden object breaks the scooter): a floor could lift the player any height in one tick: 2.8 m up the side of the roof
 *  course's landing ramp (and off its other side: a crash), 2.3 m up the rail bank, 43.7 m onto the stadium's screen from the ground under it.
 *  A floor more than STEP_UP above the feet is now a wall to slide along (a fast ride's treads, up to TREAD m deep: STEP_UP_STAIR); what is left (a platform's
 *  0.55 m edge, a ramp's low side) is climbed over a few ticks instead of one (STEP_EASE; stair treads stay exact, slopes and ramps are followed
 *  exactly at any speed). A drop to under FALL_CRASH is a hop down, without the cartoon hang. */
export const STEP_UP=.6,STEP_UP_STAIR=1.05,TREAD=.9,STEP_EASE=.2,FALL_CRASH=1.5;
/** A ride's collision radius on and next to narrow stairs (stepAccess surfaces ≤ NARROW_STAIR wide): there it has no nose either. */
export const RIDE_STAIR_RADIUS=.4;
/** Dec 22 2026 (owner: "it's like there is a hidden object"): a ride is drawn 0.58 m wide (scooter -0.52..0.62 m long, bike -0.85..0.94, moped
 *  -0.77..0.86) and collided as a 1.6 m wide disc, so empty air beside posts, cars and walls stopped it. Now: the rider's circle, elbows and a
 *  few cm of margin included, and a second one RIDE_NOSE m ahead for the front wheel (simulation.ts stepPlayer `nose`). */
export const RIDE_RADIUS=.4,RIDE_NOSE:Record<TravelMode,number>={walk:0,scooter:.27,bike:.58,moped:.5,jetpack:0};
/** Stairs and landings this wide or less (m) take a ride without its nose. */
export const NARROW_STAIR=2.4;
/** overhead: a canopy over open ground (canopySurfaces.ts): a floor only from above (CANOPY_STEP), never a wall; steep: a pitched
 *  roof over open ground, never a floor: a landing from above is refused there (moved beside it), walking under is untouched. */
export type Roof=Obstacle&{height:number;/** a prop's underside: no floor for a rider who stands more than CANOPY_STEP below it (the stadium's screen, a parasol) */under?:number;overhead?:boolean;steep?:boolean;/** ROOF-1 (lazy roofSlope.ts, roofPlanes.ts): the roof's height at x, z (a slanted roof's plane); `from` as in surface() */s?:(x:number,z:number,from?:number)=>number;/** ROOF-2: its own landing rule (undefined: the rules below) */l?:(x:number,z:number,from:number)=>boolean|undefined;/** a Summit Isle hut's roof step: the hut's centre */hut?:{x:number;z:number}};
/** Summit Isle's hut roofs (summitBalls.ts hutRoofSteps, Oct 15 2026): stepped discs down each straw cone, built once. The outer
 *  step shares the drum collider's footprint, so the drum is that roof's building. */
const summitHutRoofs=():Roof[]=>SUMMIT_HUTS.flatMap(h=>hutRoofSteps(h).map(s=>({...s,hut:{x:h.x,z:h.z}})));
/** A canopy counts as the floor for a rider no more than this far below it (stepping onto one from a roof beside it). */
export const CANOPY_STEP=.4;
/** stadium-stands (lag_stadium2): the new bowl's walkable stands, handed over by its lazy chunk (stadium2Land.ts S2RT.walk). */
const s2w=()=>(globalThis as {__fiStadium2Land?:{S2RT:import('./stadium2Land').S2Runtime}}).__fiStadium2Land?.S2RT.walk;
const s2f=()=>(globalThis as {__fiStadium2Land?:{S2RT:import('./stadium2Land').S2Runtime}}).__fiStadium2Land?.S2RT.flight;
/** ROOF-2 (Dec 22 2026): what the lazy roofPlanes.ts adds to a walk on slanted roofs. tick: before a step (true: it moved the rider, down a
 *  face too steep to stand on; a plan: hop). edge: a step off something more than 0.35 m high (a plan: a soft hop down instead of the fall).
 *  `at`: is a rider of radius r blocked at x, z with the feet at height h. Until the camera views' chunk is in, tick and edge are unset. */
type RoofHooks={tick?:(dt:number,p:{x:number;z:number},v:{x:number;z:number},mode:TravelMode)=>RoofJumpPlan|true|null;edge?:(p:{x:number;z:number},v:{x:number;z:number},mode:TravelMode,floor:number)=>RoofJumpPlan|null;feet?:import('./footSlope').Feet;at:(x:number,z:number,h:number,r:number)=>boolean};
export function createRooftopTravel(roofs:Roof[],obstacles:Obstacle[],start:{x:number;z:number},roofProps:(Obstacle&{floor:number;top:number;noLanding?:boolean})[]=[],extraSurface:(x:number,z:number,from?:number)=>number=()=>0,landingExclusions:Obstacle[]=[],canopies:Roof[]=[]){
 roofs=[...roofs,...summitHutRoofs()];
 // air / landImpact: a hop off one of Summit Isle's crests (slopeHop.ts): airborne now; the touchdown's closing speed (m/s, on that
 // tick only); lastAir: how long the last hop lasted (s).
 const state={height:fieldSurfaceHeight(start.x,start.z),verticalSpeed:0,falling:false,hangTime:0,dropStart:0,recovery:0,impact:false,air:false,landImpact:0,lastAir:0,
  // ROOF-2, set only while the rider stands on a slanted roof: the floor under a point near the rider (the drawn body, the foot ring), the
  // ball's floor, and the slide down a steep face (its age and the roof's rise per metre toward +x and +z).
  sf:undefined as ((x:number,z:number)=>number)|undefined,bf:undefined as ((x:number,z:number,y?:number)=>number)|undefined,slide:undefined as {age:number;gx:number;gz:number}|undefined,
  // FEET-1: the slope the walker stands on, its rise per metre toward +x and +z (footSlope.ts sets the feet on it)
  tilt:undefined as {x:number;z:number}|undefined};
 let driftX=0,driftZ=0,collisionRadius=.32;
 const hooks:RoofHooks={at:(x,z,h,r)=>blocked(x,z,solidAt(x,z,h,r),r)};
 // Water (Oct 15 2026, lib/town/water): `canSplash` lets a ride launch end over water that is deep enough to splash into
 // (rooftopJump.ts planRoofLaunch); Town installs it with setSplashTest. Walking into the shallows is the `water` argument of update().
 let canSplash:((x:number,z:number)=>boolean)|null=null;
 const hill=createHillAssist(),ladder=createLadder(),steerInput={x:0,z:0,sprint:false},hop=createSlopeHop();
 // Roof-to-roof gap jumps (lib/town/rooftopJump.ts): planned only on the frame an edge fall would start.
 const jump=createRoofJump();
 // Buildings the rider was touching when the fall began (the roof just left) never block the drift; any other building
 // taller than the falling rider does, so a fall (or the end of an edge launch) cannot slide into a wall and pop onto it.
 let fallIgnore=new Set<Obstacle>();
 // Only dynamic props (ball-hunt boxes that open) need live getters; the obstacle grid scans every getter-backed entry on
 // every query, so static props are copied once and indexed (heat audit pass 2: roofAt was the largest NPC-walkability cost).
 const landingSurfaces:Roof[]=[...roofs,...canopies.filter(c=>!c.steep).map(c=>({...c,overhead:true})),...roofProps.filter(p=>p.w>=.9&&p.d>=.9).map(p=>p.dynamic||['x','z','w','d','top'].some(k=>Object.getOwnPropertyDescriptor(p,k)?.get)?{get x(){return p.x;},get z(){return p.z;},get w(){return p.w;},get d(){return p.d;},get height(){return p.top;},under:p.floor}:{x:p.x,z:p.z,w:p.w,d:p.d,height:p.top,under:p.floor})];
 const steepGrid=createObstacleGrid(canopies.filter(c=>c.steep)),groundGrid=createObstacleGrid(obstacles),roofGrid=createObstacleGrid(roofs),propGrid=createObstacleGrid(roofProps),surfaceGrid=createObstacleGrid(landingSurfaces);
 // A prop stops a rider whose feet are between its floor (less a 20 cm step) and its top. A record without any height (floor = top: the no-landing strips under
 // the strings of flags, a parasol's ring) is a mark for whoever comes down from the sky and never a wall: a carriageway lies 12-15 cm lower than the pavement it is
 // written at (townDepth.ts), so to everybody ON the street its "top" stood 15 cm up and each string was a wall across it (owner, Dec 31 2026: "stuck here
 // and can't move under those flags"; tests/street-ride.cjs).
 const inTheWay=(p:{floor:number;top:number},h:number)=>p.top-p.floor>.01&&h>=p.floor-.2&&h<p.top;
 const footprint=(o:Obstacle)=>[o.x,o.z,o.w,o.d].join(':');const buildingByFootprint=new Map(roofs.map(r=>[footprint(r),r]));
 const buildingFor=(o:Obstacle)=>buildingByFootprint.get(footprint(o));
 // `from`: the height a rider stands or falls at (Infinity: landing from the sky). Canopies (overhead) count only from at most
 // CANOPY_STEP below them; the default (-Infinity) is the ground's view (NPCs, balls, jobs: the porch under the canopy).
 const roofAt=(x:number,z:number,from=-Infinity)=>{let highest:Roof|undefined;for(const r of surfaceGrid.query(x,z,0))if((!r.overhead||r.height<=from+CANOPY_STEP)&&!(from>-Infinity&&r.under!==undefined&&r.under>from+CANOPY_STEP&&r.under>fieldSurfaceHeight(x,z)+CANOPY_STEP)&&insideObstacle(x,z,r,r.stepAccess||r.overhead?1e-4:0)&&(!highest||r.height>highest.height))highest=r;return highest;};
 // A narrow stair (its treads no wider than NARROW_STAIR m: the hostel's outside stair) within a ride's radius.
 const nearSteps=(x:number,z:number)=>{for(const r of surfaceGrid.query(x,z,.8))if(r.stepAccess&&Math.max(r.w,r.d)<=NARROW_STAIR&&insideObstacle(x,z,r,.8))return true;return false;};
 const onTread=(x:number,z:number)=>{const r=roofAt(x,z,state.height);return !!r?.stepAccess&&Math.min(r.w,r.d)<=TREAD;};
 // Registered floating decks (landableDecks.ts, e.g. a moored boat) are floors too; 0 when none are registered.
 // The East Jetty lighthouse's gallery (lighthouseGallery.ts): a floor only from its own height or the sky (-Infinity elsewhere).
 const surface=(x:number,z:number,from=-Infinity,deckFrom=from,r=roofAt(x,z,from))=>{const ground=(from===-Infinity&&deckFrom>-Infinity?cove()?.WEST?.groundFor(x,z,deckFrom):undefined)/* ?shore=1: the ball over or under the arch, by its own height */??fieldSurfaceHeight(x,z),built=Math.max(r?.s?r.s(x,z,from):r?.height??0/* ROOF-1: a pitched roof's plane (lib/town/roofSlope.ts, lag_camviews) */,extraSurface(x,z,deckFrom)/* deckFrom: the Island Line's hump is overhead from below (trainLayout trainWalkHeight) */,landableDeckHeight(x,z),lighthouseFloor(x,z,from),s2w()?.f(x,z,from)??0);if(!built){const d=landableDeckHeight(x,z);if(d<0)return d;}/* steps that go down into the sea (surf deck) */return built>0?Math.max(ground,built):ground;/* the ground may be BELOW the datum (townDepth.ts: the sunk carriageway); 0 = nothing built here */};
 function reset(x:number,z:number,height=surface(x,z)){collisionRadius=.32;jump.reset();hop.reset();ladder.cancel();Object.assign(state,{height,verticalSpeed:0,falling:false,hangTime:0,dropStart:height,recovery:0,impact:false,air:false,landImpact:0,sf:undefined,bf:undefined,slide:undefined,tilt:undefined});}
 function canLand(x:number,z:number,from=-Infinity){
  // Glazed interiors remain walkable through doors, but are never aerial destinations.
  if(landingExclusions.some(area=>insideObstacle(x,z,area,.8)))return false;
  if(Math.hypot(x-SUMMIT_HOUSE.x,z-SUMMIT_HOUSE.z)<SUMMIT_HOUSE.r)return false;
  // The lighthouse: only its gallery ring, from above (lighthouseGallery.ts); never in the tower or on the lantern.
  const lighthouse=lighthouseLanding(x,z,from);if(lighthouse!==null)return lighthouse;
  const bowl=from===Infinity?s2f()?.skyOk?.(x,z):null;if(bowl===false)return false;/* stadium-fix7: over the new bowl only its rim / aisle / rows take a landing from the sky (never the pitch) */
  // Up on the bowl nothing moves a lander out of a wall afterwards (Town.tsx landCheck leaves it out there), so its parapets, hedges and rails count here: whoever came
  // down inside the outer edge of the roof stood in its hedge for good (Dec 31 2026). The search then takes the nearest free spot, a step or two in from the edge.
  if(bowl){const h=surface(x,z,Infinity);if(h>fieldSurfaceHeight(x,z)+1&&propGrid.query(x,z,BODY).some(p=>p.top>p.floor&&h>=p.floor-.2&&h<p.top&&insideObstacle(x,z,p,BODY)))return false;}
  const stands=s2w()?.land(x,z,from);if(stands!=null)return stands;
  // A pitched roof over open ground at or below `from` (from the sky: any): the rider would slide off, so not here.
  if(from>-Infinity)for(const r of steepGrid.query(x,z,0))if(r.height<=from+CANOPY_STEP&&insideObstacle(x,z,r,.3))return false;
  const roof=roofAt(x,z,from),own=roof?.l?.(x,z,from);if(own!==undefined)return own;
  // A hut's straw cone: the apex disc (where its roof ball sits) is the landing; the steps lower down are walked, not landed on.
  if(roof?.hut)return Math.hypot(x-roof.hut.x,z-roof.hut.z)<=HUT_LAND_RADIUS;
  if(blocked(x,z,propGrid.query(x,z,1).filter(p=>p.noLanding&&p.w>0&&p.d>0),1))return false;
  if(blocked(x,z,goalBarriersAt(surface(x,z,from)),.8))return false;
  const clearance=roof?Math.min(.8,roof.w/4,roof.d/4):.8;
  if(!roof)return !blocked(x,z,groundGrid.query(x,z,1.2),1.2);
  // A canopy may be several level strips (a sloped one): the rider's whole footprint must be on canopy within a step of this one.
  if(roof.overhead){for(const [dx,dz] of [[-.4,-.4],[.4,-.4],[-.4,.4],[.4,.4]]){const r=roofAt(x+dx,z+dz,from);if(!r||!r.overhead||Math.abs(r.height-roof.height)>.35)return false;}
   return !blocked(x,z,roofGrid.query(x,z,.8).filter(r=>r.height>roof.height+.35),.8);}
  // A lower roof or stair tread does not make an overlapping taller wall safe.
  // Check the full rider footprint against barriers, even on narrow supports.
  const barriers=[...roofGrid.query(x,z,.8).filter(r=>r.height>roof.height+.35),...propGrid.query(x,z,.8).filter(p=>p.floor<=roof.height+.2&&p.top>roof.height+.2)];
  return insideObstacle(x,z,roof,-clearance)&&!blocked(x,z,barriers,.8);
 }
 let held=0,heldX=NaN,heldZ=NaN;const HELD=.35;
 /** `water` (wading, Oct 15 2026): which water the walker may step into, and the wade speed scale (waterDepth.ts). */
 function update(dt:number,p:{x:number;z:number},v:{x:number;z:number},input:{x:number;z:number;sprint:boolean},mode:TravelMode,water?:{allow:(x:number,z:number)=>boolean;speed:number},ground?:{speed:number;accel:number}){
  state.impact=false;state.landImpact=0;
  const jumpHeight=jump.step(dt,p,v);if(jumpHeight!==null){state.height=jumpHeight;if(jump.state.fall)startFall(p,v);return;}
  if(state.recovery>0){state.recovery=Math.max(0,state.recovery-dt);v.x=v.z=0;return;}
  if(state.falling){
   v.x=v.z=0;
   if(state.hangTime>0){state.hangTime=Math.max(0,state.hangTime-dt);return;}
   const ax=p.x,az=p.z;
   stepPlayer(p,{x:driftX,z:driftZ},{x:driftX/3,z:driftZ/3,sprint:false},dt,groundGrid.query(p.x,p.z,Math.hypot(driftX,driftZ)*dt+1).filter(o=>{const b=buildingFor(o);return !b||b.height>state.height&&!fallIgnore.has(o);}).concat(goalBarriersAt(state.height)),mode,mode==='walk'?.32:RIDE_RADIUS);
   let floor=surface(p.x,p.z,state.height);if(floor-state.height>STEP_UP){p.x=ax;p.z=az;driftX=driftZ=0;floor=surface(ax,az,state.height);}// drifted into a bank or a ramp: straight down beside it, never up onto it
   state.verticalSpeed-=65*dt;state.height+=state.verticalSpeed*dt;
   if(state.height<=floor){if(state.dropStart-floor>2)recordExploreActivity('roofDrop');state.height=floor;state.falling=false;state.verticalSpeed=0;
    if(state.dropStart-floor>FALL_CRASH){state.recovery=ROOF_RECOVERY_TIME;state.impact=true;}
   }
   return;
  }
  // The lighthouse ladder (lighthouseLadder.ts): getting on at its foot or the gallery's gate, climbing, sliding, stepping off.
  // While it owns the player the walk below is skipped (a few comparisons anywhere else).
  if(ladder.step(dt,p,v,input.x,input.z,mode,state.height,state.falling)){state.height=ladder.state.y;state.air=false;return;}
  const own=hooks.tick?.(dt,p,v,mode);if(own){if(own!==true)jump.start(own);return;}
  // A hop's rider is not up on a roof: the trees and props it flies at still stop it.
  const elevated=!state.air&&state.height>fieldSurfaceHeight(p.x,p.z)+1;
  const radius=Math.max(8,Math.max(Math.hypot(v.x,v.z),TRAVEL_MODES[mode].maxSpeed)*dt+2);
  // A rider standing on a wide stair (wider than NARROW_STAIR, so it keeps its nose) reaches the landing slab at the top
  // with its front before its wheels leave the treads below: on a stair it may step up to 0.8 m onto whatever it touches (owner,
  // Nov 13 2026: a scooter stopped three treads from the top of the stadium's 3 m back stairs, the concourse slab's edge in reach).
  const onStair=mode!=='walk'&&!state.air&&!!roofAt(p.x,p.z,state.height)?.stepAccess;
  const solids=groundGrid.query(p.x,p.z,radius).filter(o=>{
   const building=buildingFor(o);
   const stepHeight=building?.stepAccess&&mode!=='walk'&&Math.min(building.w,building.d)<=TREAD?1:onStair?.8:mode==='walk'&&building?.stepUp?building.stepUp:.35;// stepUp: the stadium's rows (stadiumSeats.ts)
   // A ride never rolls onto a seat row (noRide, the stadium's stands: QA Nov 14 2026); one already on it (mounted there) can roll off.
   if(building?.noRide&&mode!=='walk'&&mode!=='jetpack'&&!insideObstacle(p.x,p.z,building,0))return true;
   return building?building.height>state.height+stepHeight:!elevated;
  }).concat(propGrid.query(p.x,p.z,radius).filter(p=>inTheWay(p,state.height)));
  const barriers=solids.concat(goalBarriersAt(state.height));
  // Mounting beside a stair rail must not expand the rider into the barrier.
  // Retain walking clearance until the full riding footprint fits safely.
  // On a stair or step surface (stepAccess: the zipline's hostel stair, the school's and the arena's steps, the ferry ramp) a ride
  // narrows to RIDE_STAIR_RADIUS (Oct 14 2026, user: "riding gets stuck going down here": the hostel's outside stair is 1.6 m
  // wide between the wall and its handrail, exactly a ride's 0.8 m radius each side, so the ride wedged at the top, and its foot
  // beside the wall turned a ride away at the bottom). On the steps or within a ride's radius of them (now or two ticks on).
  let nose=RIDE_NOSE[mode];
  if(mode==='walk')collisionRadius=.32;
  else if(state.height>LIGHTHOUSE.top-1&&nearLighthouse(p.x,p.z))collisionRadius=Math.min(collisionRadius,RIDE_STAIR_RADIUS),nose=0;// the 2 m gallery ring
  else if(nearSteps(p.x,p.z)||nearSteps(p.x+v.x*dt*2,p.z+v.z*dt*2))collisionRadius=Math.min(collisionRadius,RIDE_STAIR_RADIUS),nose=0;
  else if(squeezeAt(p.x,p.z))collisionRadius=SQUEEZED,nose=0;
  else if(collisionRadius<RIDE_RADIUS&&!blocked(p.x,p.z,barriers,RIDE_RADIUS))collisionRadius=RIDE_RADIUS;
  // A wall that turned solid under the rider (a building beside a stair, once a few treads below its roof) pushes it clear first.
  // A walker is eased out at about walking pace (5 m/s, at most 0.15 m a tick: CONCOURSE Dec 7 2026, no stuck, no 0.34 m pop).
  if(mode!=='jetpack')pushOutOf(p,barriers,collisionRadius,mode==='walk'?Math.min(.15,5*dt):Infinity);
  // Held for good (Dec 31 2026): whoever's middle has got inside something solid (a planter at the stadium's wall) was refused every step, and the push above leaves them there. Pushing against it for HELD s puts them on the nearest free spot.
  if(mode!=='jetpack'&&!state.air&&Math.hypot(input.x,input.z)>.4&&Math.hypot(p.x-heldX,p.z-heldZ)<.02&&groundBlocked(p.x,p.z,barriers,.02)){if((held+=dt)>HELD){held=0;if(settle(p,collisionRadius+.02))v.x=v.z=0;}}else held=0;
  heldX=p.x;heldZ=p.z;
  const fromX=p.x,fromZ=p.z;
  // Summit Isle's slopes (rideSlope.ts createHillAssist): slower uphill but never stopped, a capped and braked roll downhill, and
  // a climb steeper than the limit taken across the slope. 1 and four comparisons anywhere else.
  // Arriving fast at a climb, the ride's momentum carries it up and it eases down to its climbing speed (RIDE_CLIMB_COAST).
  let slope=1,coast=0,steer=input;if(mode!=='jetpack'&&nearSummit(p.x,p.z)){const a=hill.steer(mode,p.x,p.z,input.x,input.z);slope=a.scale;coast=climbCoast(p.x,p.z,a.grade,a.x,a.z);steerInput.x=a.x;steerInput.z=a.z;steerInput.sprint=input.sprint;steer=steerInput;}
  // A ride on the lighthouse gallery (a 2 m ring) stays under LIGHTHOUSE.maxRideSpeed (a fast start brakes quickly to it).
  else if(mode!=='jetpack'&&mode!=='walk'&&state.height>LIGHTHOUSE.top-1&&nearLighthouse(p.x,p.z,.5)){slope=LIGHTHOUSE.maxRideSpeed/TRAVEL_MODES[mode].maxSpeed;
   const sp=Math.hypot(v.x,v.z),most=LIGHTHOUSE.maxRideSpeed*1.1;if(sp>most){const k=Math.max(most/sp,Math.exp(-dt*8));v.x*=k;v.z*=k;}}
  // `ground` (Nov 25 2026, rideSand.ts): a ride on sand, its eased top-speed and acceleration scales (1 and 1 off the sand).
  stepPlayer(p,v,steer,dt,barriers,mode,collisionRadius,(water?slope*water.speed:slope)*(ground&&mode!=='walk'&&mode!=='jetpack'?ground.speed:1),coast,mode==='walk'&&water?water.allow:undefined,ground&&mode!=='walk'&&mode!=='jetpack'?ground.accel:1,nose);
  // The lighthouse gallery's railing and lantern wall (lighthouseGallery.ts; a height test anywhere else).
  s2w()?.c(fromX,fromZ,p,v,state.height,mode,surface);
  if(mode!=='jetpack')lighthouseConstrain(fromX,fromZ,p,v,state.height,collisionRadius);
  // On or off steps under water (the surf deck's): a swimmer has no floor (0), so this is no climb and no fall.
  if(!wet(p.x,p.z)&&state.height<=.02&&landableDeckHeight(fromX,fromZ)<0)state.height=surface(p.x,p.z);
  let floor=surface(p.x,p.z,state.height);
  if(mode!=='jetpack'&&!state.air){
   // A ride's front wheel meets a ramp's side or a rail bank before its rider does.
   const s=nose?Math.hypot(v.x,v.z):0,reach=s>1e-3?(nose+collisionRadius)/s:0;
   if(floor-state.height>STEP_UP&&!(floor-state.height<=STEP_UP_STAIR&&onTread(p.x,p.z))||reach&&extraSurface(p.x+v.x*reach,p.z+v.z*reach,state.height)-state.height>STEP_UP){
    const h=state.height,open=(x:number,z:number)=>{if(blocked(x,z,barriers,collisionRadius)||surface(x,z,h)-h>STEP_UP)return false;const dx=x-fromX,dz=z-fromZ,l=Math.hypot(dx,dz);return !nose||l<1e-6||extraSurface(x+dx/l*(nose+collisionRadius),z+dz/l*(nose+collisionRadius),h)-h<=STEP_UP;};
    // Along it on the axis that is still free (the longer way first), else stand where this tick began.
    const alongX=Math.abs(p.x-fromX)>=Math.abs(p.z-fromZ),x=p.x,z=p.z;
    if(alongX?open(x,fromZ):!open(fromX,z)&&open(x,fromZ)){p.z=fromZ;v.z=0;}else if(open(fromX,z)){p.x=fromX;v.x=0;}else{p.x=fromX;p.z=fromZ;v.x=v.z=0;}
    floor=surface(p.x,p.z,h);if(floor-h>STEP_UP)floor=h;}
  }
  if(mode!=='jetpack'&&!state.air)rowNow?.()?.notch?.still(p,v,fromX,fromZ,input.x,input.z,dt,(x,z)=>blocked(x,z,barriers,collisionRadius));// thrown to and fro on the spot: rest
  // Hops off Summit Isle's crests (slopeHop.ts; a few comparisons anywhere else).
  if(mode!=='jetpack'&&(state.air||nearSummit(p.x,p.z))){const h=hop.step(dt,mode,p.x,p.z,v.x,v.z,state.height,floor);state.air=hop.state.air;
   if(state.air){state.height=Math.max(floor,h);return;}
   if(hop.state.landImpact>0){state.landImpact=hop.state.landImpact;state.lastAir=hop.state.lastAir;state.height=floor;return;}}
  const drop=state.height-floor;
  if(drop>1||drop>.35&&hooks.edge){
   const from=state.height;
   const query={x:p.x,z:p.z,vx:v.x,vz:v.z,height:state.height,mode,source:roofAt(fromX,fromZ,state.height),surface:(x:number,z:number)=>surface(x,z,from),ground:fieldSurfaceHeight,canLand:(x:number,z:number)=>canLand(x,z,from),blockedAt:(x:number,z:number)=>blocked(x,z,groundGrid.query(x,z,1).filter(o=>!buildingFor(o)),.8),canSplash:canSplash??undefined};
   const plan=(drop>1?planRoofJump(query):null)??hooks.edge?.(p,v,mode,floor)??(drop>1?planRoofLaunch(query,TRAVEL_MODES[mode].maxSpeed):null);
   if(plan){jump.start(plan);return;}
   if(drop>1){startFall(p,v);return;}
  }
  {
   // A step of more than STEP_EASE is a short climb or hop down (at least 4.5 m/s up, 6 m/s down, more with speed and with what is left).
   // A slope is no step, however steep: its rise is spread over the way, a step's is in one quarter of it. Over a slope the ride follows the
   // ground exactly and only what was left of an earlier step is still eased. Four floor queries, only on such a tick.
   const h=state.height,a=Math.abs(floor-h);let base=floor;
   if(a>STEP_EASE&&mode!=='jetpack'&&!(a<=.4&&onTread(p.x,p.z))){
    const from=surface(fromX,fromZ,h),rise=floor-from;let last=from,edge=0;
    for(let k=1;k<=4;k++){const g=k<4?surface(fromX+(p.x-fromX)*k/4,fromZ+(p.z-fromZ)*k/4,h):floor;edge=Math.max(edge,Math.abs(g-last));last=g;}
    base=edge>.05&&edge>.6*Math.abs(rise)?h:h+rise;}
   const left=floor-base,b=Math.abs(left);
   state.height=b>.02?base+Math.sign(left)*Math.min(b,Math.max((left>0?4.5:6)*dt,Math.hypot(v.x,v.z)*dt*.6,b*.25)):floor;
  }
 }
 /** What is solid within `reach` of x, z for a rider whose feet are at height h (as in update()). */
 function solidAt(x:number,z:number,h:number,reach:number){const up=h>fieldSurfaceHeight(x,z)+1;return [...groundGrid.query(x,z,reach).filter(o=>{const b=buildingFor(o);return b?b.height>h+.35:!up;}),...propGrid.query(x,z,reach).filter(q=>inTheWay(q,h))];}
 /** Any landing (Town.tsx landCheck): a rider who came down inside something solid (a station sign, owner 164) is moved to the nearest clear
  *  spot, at most 3 m away. Solid is what stops a walker at the rider's own height (as in update()): on a roof the building underneath is
  *  not. It used to be, so 46 % of the allowed spots on the island's roofs, everything within about 2.7 m of a wall, threw the player off
  *  the building and into the street (owner, Dec 22 2026: "fix the issue with landing ... on slanted roofs"). And the new spot is on the
  *  same floor. True when moved. */
 function settle(p:{x:number;z:number},radius:number){
  const h=state.height;return landingSpot(p,solidAt(p.x,p.z,h,3.5),radius,3,(x,z)=>Math.abs(surface(x,z,h)-h)<STEP_UP);
 }
 function startFall(p:{x:number;z:number},v:{x:number;z:number}){
  fallIgnore=new Set(groundGrid.query(p.x,p.z,1.2).filter(o=>buildingFor(o)&&insideObstacle(p.x,p.z,o,1.2)));
  state.falling=true;state.hangTime=state.height-surface(p.x,p.z,state.height)>FALL_CRASH?ROOF_HANG_TIME:0;state.dropStart=state.height;state.verticalSpeed=0;const speed=Math.hypot(v.x,v.z);driftX=speed?v.x/speed*3:0;driftZ=speed?v.z/speed*3:0;v.x=v.z=0;
 }
 /** Bearing from (x, z) toward the nearest land: minus the gradient of the distance field (4 distanceToLand calls, ~30 µs
  *  each on a desktop: the cay's shore test dominates). null where the gradient is ambiguous (about equally far from two
  *  shores), and the caller searches whole rings instead. */
 function nearestLandBearing(x:number,z:number){
  const gx=distanceToLand(x+1,z)-distanceToLand(x-1,z),gz=distanceToLand(x,z+1)-distanceToLand(x,z-1);
  return Math.hypot(gx,gz)<1.9?null:Math.atan2(-gz,-gx);
 }
 function findLanding(x:number,z:number,from=Infinity){
  // A landable point is its own landing. Off-island decks and piers skip the inner rings below (they start near the
  // shore distance), which made a parachute over a pier retarget in a loop instead of settling where it already was.
  if(canLand(x,z,from))return {x,z};
  // Over a Summit hut's roof: its apex (a steep straw cone, so the ring search below would only find the grass beside it).
  for(const h of SUMMIT_HUTS)if(Math.abs(x-h.x)<=HUT_CONE_RADIUS&&Math.abs(z-h.z)<=HUT_CONE_RADIUS&&Math.hypot(x-h.x,z-h.z)<=HUT_CONE_RADIUS&&canLand(h.x,h.z,from))return {x:h.x,z:h.z};
  // Over a roof with a bench or a planter where one aims (roofLife.ts): the nearest free place on that same roof, up to ROOF_KEEP m away, before
  // any place beside it. (Dec 29 2026: 8 % of the spots over the roofs ended down in the street, the furniture kept too much of them.)
  const own=roofAt(x,z,from);if(own&&!own.l&&!own.hut&&!own.overhead&&own.w>2&&own.d>2)for(let r=.6;r<=ROOF_KEEP;r+=.6){const n=Math.ceil(r*2*Math.PI/.9);
   for(let i=0;i<n;i++){const a=i/n*Math.PI*2,nx=x+Math.cos(a)*r,nz=z+Math.sin(a)*r;if(insideObstacle(nx,nz,own,0)&&Math.abs(surface(nx,nz,from)-own.height)<.1&&canLand(nx,nz,from))return {x:nx,z:nz};}}
  // distanceToLand covers both islands, the causeway, the sandbars and the registered decks (0 on land).
  const d=distanceToLand(x,z),startRadius=Math.max(0,Math.floor(d)-1),maxRadius=Math.max(780,FLIGHT_WATER_MARGIN+20);/* the open sea of Dec 25 2026: 727 m from land at most; the search begins at the shore, so a longer reach costs nothing */
  // Heat (code review Sep 29 2026, finding 2): full rings ≤3 m apart cost ~630 canLand checks per ring at 300 m. Far from land,
  // first search an arc aimed at the nearest land (±LANDING_ARC m wide, centre first, for LANDING_AIM_DEPTH rings); that is
  // where the nearest landable point almost always is (a small deck or the far water ~336 m out included).
  const aim=d>LANDING_ARC?nearestLandBearing(x,z):null;
  if(aim!==null){
   for(let r=Math.max(1,startRadius);r<=Math.min(maxRadius,startRadius+LANDING_AIM_DEPTH);r++){const half=Math.min(Math.PI,LANDING_ARC/r),n=Math.min(LANDING_RING_CAP,Math.max(8,Math.ceil(2*half*r/1.5)));
    for(let i=0;i<=n;i++){const k=i&1?(i+1)/2:-i/2,a=aim+k*2*half/n,nx=x+Math.cos(a)*r,nz=z+Math.sin(a)*r;if(canLand(nx,nz,from))return {x:nx,z:nz};}}}
  // Otherwise (near land, or the nearest land has no landable spot): whole rings, capped at LANDING_RING_CAP checks each
  // (3 m apart up to r ≈ 30 m, sparser beyond).
  for(let r=startRadius;r<=maxRadius;r++){const n=r?Math.min(LANDING_RING_CAP,Math.max(32,Math.ceil(r*2*Math.PI/3))):1;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,nx=x+Math.cos(a)*r,nz=z+Math.sin(a)*r;if(canLand(nx,nz,from))return {x:nx,z:nz};}}
  return null;
 }
 /** Steps under water: the feet are on them, also where the water itself carried a swimmer there (Town.tsx asks once more before the water does). */
 function wet(x:number,z:number){if(state.height<=.02&&!state.falling&&!state.air&&!jump.state.active&&landableDeckHeight(x,z)<0){state.height=surface(x,z);return true;}return false;}
 return {hooks,state,wet,ladder,jump:jump.state,hop:hop.state,spatialStats:groundGrid.stats,L:landingSurfaces/* ROOF-1: the landing surfaces (lib/town/roofSlope.ts) */,surface,canLand,findLanding,settle,reset,update,setSplashTest(test:((x:number,z:number)=>boolean)|null){canSplash=test;}};
}

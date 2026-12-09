import {onFerryBoarding} from './ferryBoarding';
import {onIsland} from './shoreline';
import {nearPond,pondDepthAt,POND_DEPTH} from './westParkLayout';
import {onCayLand,CAY_FLIGHT_BOUNDS} from './coralCay';
// Summit Isle (Oct 12 2026): walkable like the cay; its sea sets the world's south-east corner.
import {onSummitLand,onSummitGround,SUMMIT_FLIGHT_BOX} from './summitIsle';
import {onLandableDeck} from './landableDecks';
import './eastPier'; // Registers the East Pier's walkway and head as landable decks (static; eastPier.ts).
import { TRAVEL_MODES, type TravelMode } from './travelModes';
export const ISLAND_BOUNDS={minX:-336,maxX:250,minZ:-253,maxZ:250} as const;// Nov 23 2026: maxZ 226 → 250 (250 keeps the flight bounds and the analytics grid at z 300), the south beach outside the Island Line (shoreline.ts) is walkable
/** Offshore room round the main island (50 m since Sep 29 2026); it sets the world rectangle's west and north edges. Since Oct 12
 *  2026 the whole rectangle is flyable (flightBlocked). */
export const FLIGHT_WATER_MARGIN=50;
/** The main island's own flight rectangle (its coast plus the 35 m water margin). */
/** West Stadium (Nov 12 2026): a wider sea off the new West Beach, so the west coast's whale, rays and the West Cove float keep
 *  their open water between the coast (x ≈ -332) and the map edge. */
export const WEST_WATER_MARGIN=80;
export const MAIN_FLIGHT_BOUNDS={minX:ISLAND_BOUNDS.minX-WEST_WATER_MARGIN,maxX:ISLAND_BOUNDS.maxX+FLIGHT_WATER_MARGIN,minZ:ISLAND_BOUNDS.minZ-FLIGHT_WATER_MARGIN,maxZ:ISLAND_BOUNDS.maxZ+FLIGHT_WATER_MARGIN};
/** The playable world: the main island's rectangle joined with Coral Cay's and Summit Isle's seas. The maps use it as their extent. */
export const FLIGHT_BOUNDS={minX:Math.min(MAIN_FLIGHT_BOUNDS.minX,CAY_FLIGHT_BOUNDS.minX),maxX:Math.ceil(Math.max(MAIN_FLIGHT_BOUNDS.maxX,CAY_FLIGHT_BOUNDS.maxX,SUMMIT_FLIGHT_BOX.maxX)),minZ:Math.min(MAIN_FLIGHT_BOUNDS.minZ,CAY_FLIGHT_BOUNDS.minZ),maxZ:Math.ceil(Math.max(MAIN_FLIGHT_BOUNDS.maxZ,CAY_FLIGHT_BOUNDS.maxZ,SUMMIT_FLIGHT_BOX.maxZ))};
/** Soft corners of the flyable rectangle (m), so the edge nudge turns smoothly round them. */
export const FLIGHT_CORNER=60;
/** The playable world is the map's rectangle (Oct 12 2026, user: "the border is the edge of the map"): everywhere the travel map
 *  shows sea can be flown to, up to its frame (FLIGHT_BOUNDS, which the map draws with an 8 m rim), with rounded corners. Four
 *  comparisons and, near a corner, one distance. Walking still follows the coastlines (blocked). */
export function flightBlocked(x:number,z:number){
 const b=FLIGHT_BOUNDS;if(x<b.minX||x>b.maxX||z<b.minZ||z>b.maxZ)return true;
 const r=FLIGHT_CORNER,cx=Math.min(Math.max(x,b.minX+r),b.maxX-r),cz=Math.min(Math.max(z,b.minZ+r),b.maxZ-r);
 return (x-cx)**2+(z-cz)**2>r*r;
}
export type District = 'coast' | 'oldtown' | 'lights';
export type Obstacle = { x: number; z: number; w: number; d: number; /** a closed door across a building's doorway (the parking garage's barrier arm): blocks like any wall; the island audit counts a path ending at it as a doorstep (Nov 27 2026) */ door?:boolean; cornerRadius?:number; stepAccess?:boolean; /** a walker may step up onto this surface from this far below (default .35; the stadium's 0.5 m rows) */ stepUp?:number; /** rides never roll onto it (the stadium's seat rows, QA Nov 14 2026: bikes rode along a row through the fans) */ noRide?:boolean; dynamic?:boolean; /** an invisible bridge closing a walk pocket (pocketBridges.data.ts) */ pocket?:boolean };
export const DISTRICTS = {
  coast: { name: 'Palm Coast', subtitle: 'SALT IN THE AIR. BALL AT YOUR FEET.', x: -7, z: 14 },
  oldtown: { name: 'Old Town', subtitle: 'EVERY WALL HAS A STORY.', x: -6, z: -10 },
  lights: { name: 'After Hours', subtitle: 'THE SUN SETS. THE GAME DOESN’T.', x: -6, z: -37 },
};
export function districtAt(z: number): District { return z < -24 ? 'lights' : z < 1 ? 'oldtown' : 'coast'; }
/** Trees, palms and bushes are solid (Oct 13 2026, user: "don't allow going into trees and bushes"): round colliders (a box whose
 *  corner radius is half its size). A trunk's radius plus TRUNK_CLEARANCE; a bush at 70% of its canopy, fair to brush past. The
 *  walker's or ride's own radius is added on top by blocked(), and stepPlayer slides round them. */
export const TRUNK_CLEARANCE=.3;
export function trunkCollider(x:number,z:number,trunkRadius:number):Obstacle{const r=trunkRadius+TRUNK_CLEARANCE;return {x,z,w:2*r,d:2*r,cornerRadius:r};}
export function bushCollider(x:number,z:number,canopyRadius:number):Obstacle{const r=canopyRadius*.7;return {x,z,w:2*r,d:2*r,cornerRadius:r};}
export function insideObstacle(x:number,z:number,o:Obstacle,padding=0){
  if(o.w<=0||o.d<=0)return false;
  const dx=Math.abs(x-o.x),dz=Math.abs(z-o.z),r=o.cornerRadius??0;
  if(!r)return dx<o.w/2+padding&&dz<o.d/2+padding;
  const qx=Math.max(0,dx-(o.w/2-r)),qz=Math.max(0,dz-(o.d/2-r));
  return Math.hypot(qx,qz)<Math.max(0,r+padding);
}
export function blocked(x: number, z: number, obstacles: Obstacle[], radius = .32) {
  // Causeway, sandbar stops and Coral Cay (a single x comparison rejects this for every main-island point west of the beach).
  if(onCayLand(x,z)||onLandableDeck(x,z)||onSummitLand(x,z))return obstacles.some(o => insideObstacle(x,z,o,radius));
  return (!onIsland(x,z)&&!onFerryBoarding(x,z)) || x < ISLAND_BOUNDS.minX || x > ISLAND_BOUNDS.maxX || z < ISLAND_BOUNDS.minZ || z > ISLAND_BOUNDS.maxZ || obstacles.some(o => insideObstacle(x,z,o,radius));
}
/** blocked() for moving over the ground (walking and riding, stepPlayer): the same everywhere except Summit Isle, where the whole
 *  island inside its waterline is ground at any slope (onSummitGround; the hill assist in rideSlope.ts handles steep climbs), so
 *  the grass never walls anyone in. Only colliders (trees, bushes, rocks, the fence) and the sea stop a move there. */
export function groundBlocked(x:number,z:number,obstacles:Obstacle[],radius=.32){
  if(onSummitGround(x,z))return obstacles.some(o=>insideObstacle(x,z,o,radius));
  return blocked(x,z,obstacles,radius);
}
/** A travel arrival that is itself free (Oct 3 2026 play-through: map travel to 7v7 put the player inside the Old Town Ground
 *  vending machine, hidden and unable to move). Returns (x, z) when it is clear, else the nearest clear point on rings 0.75 m
 *  apart up to `maxRadius`, trying the camera side (+z, so the player stands in front of what was in the way) first. Called
 *  once per travel, never per frame. Falls back to (x, z) when nothing nearby is clear. */
export function clearSpotNear(x:number,z:number,obstacles:Obstacle[],radius=.5,maxRadius=8):{x:number;z:number}{
  if(!blocked(x,z,obstacles,radius))return {x,z};
  for(let r=.75;r<=maxRadius;r+=.75){const n=Math.max(8,Math.ceil(r*2*Math.PI/.75));
    for(let i=0;i<n;i++){const k=i&1?(i+1)/2:-i/2,a=Math.PI/2+k*2*Math.PI/n,nx=x+Math.cos(a)*r,nz=z+Math.sin(a)*r;if(!blocked(nx,nz,obstacles,radius))return {x:nx,z:nz};}}
  return {x,z};
}
/** Public island arrival (live QA Nov 12 2026): every kid spawned at exactly the same spot, so two kids landed inside each other
 *  and the other's name tag sat over your own avatar. A spot on a 1.5-4 m ring round (x, z) at the angle and distance picked by
 *  `rand` (0..1 twice); the first of 12 turns round the ring that is on land and clear of colliders (blocked(): no water, no
 *  building). Falls back to (x, z). Called once at boot, only in a public world. */
/** Nov 27 2026 (owner 164: landed inside a station sign, stuck): a landing spot inside a collider (centre within its outline + radius)
 *  moves to the nearest spot clear of every collider given, on rings 0.25 m apart out to `maxRadius`; true when moved. Obstacles only
 *  (no land / sea test: the landing already chose its ground). Called once per landing, never per frame. */
export function landingSpot(p:{x:number;z:number},obstacles:Obstacle[],radius=.34,maxRadius=3){
  const hit=(x:number,z:number)=>obstacles.some(o=>insideObstacle(x,z,o,radius));if(!hit(p.x,p.z))return false;
  for(let r=.25;r<=maxRadius+1e-6;r+=.25){const n=Math.max(8,Math.ceil(r*2*Math.PI/.25));for(let i=0;i<n;i++){const a=i/n*Math.PI*2,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(!hit(x,z)){p.x=x;p.z=z;return true;}}}
  return false;
}
/** lastspot2 (Dec 7 2026): `o.bad` = an extra test every ring point must also pass (Town: dry + off the rails everywhere; a resume
 *  also the resume check itself, groundBlocked r 0.5), `o.maxR` = the ring's outer radius (a resume: 2 m). Nothing passes = (x, z). */
export function publicArrivalSpot(x:number,z:number,obstacles:Obstacle[],rand:()=>number=Math.random,radius=.5,o:{bad?:(x:number,z:number)=>boolean;maxR?:number}={}):{x:number;z:number}{
  const maxR=Math.max(1.5,o.maxR??4),a0=rand()*2*Math.PI,r=1.5+rand()*(maxR-1.5),bad=o.bad;
  for(let i=0;i<12;i++){const a=a0+i*Math.PI/6;for(const d of [r,1.5]){const nx=x+Math.cos(a)*d,nz=z+Math.sin(a)*d;if(!blocked(nx,nz,obstacles,radius)&&!(bad&&bad(nx,nz)))return {x:nx,z:nz};}}
  return {x,z};
}
const RIDES_SLIDE:Record<TravelMode,boolean>={walk:false,scooter:true,bike:true,moped:true,jetpack:false};
const SLIDE_TURNS=[.5,-.5,1,-1,1.57,-1.57];
/** The ride's slide round a collider: the step turned 30°, 57° or 90° either side and slowed with the turn (at least 40%); a turn
 *  whose way on is also clear 0.8 m further is preferred (so it goes round the side that opens up, not into a corner). Only on a
 *  blocked step. */
function slideRound(position:{x:number;z:number},velocity:{x:number;z:number},px:number,pz:number,vx:number,vz:number,h:number,hit:(x:number,z:number)=>boolean){
  const sp=Math.hypot(vx,vz)||1;
  for (let pass=0; pass<2; pass++) for (const a of SLIDE_TURNS) {const c=Math.cos(a),s=Math.sin(a),k=Math.max(.4,c),rx=(vx*c-vz*s)*k,rz=(vx*s+vz*c)*k;
    if (hit(px+rx*h,pz+rz*h)) continue;
    if (!pass && hit(px+rx/(sp*k)*.8,pz+rz/(sp*k)*.8)) continue;
    position.x=px+rx*h;position.z=pz+rz*h;velocity.x=rx;velocity.z=rz;return true;}
  return false;
}
// Sliding round a round collider (Oct 14 2026, user: "when zooming fast to the mountain, it collides for a second, it should move
// smoothly up the mountain"). A ride that clipped a tree trunk or a rock used to grind round it: every blocked sub-step turned the
// step and cut the speed to 40–87% (slideRound), so a glancing touch at 20 m/s ended at walking pace or held for most of a second.
// Now a step blocked by round colliders (trees, palms, bushes, rocks, huts: cornerRadius) slides along their surface: the part of
// the step into them is dropped and the rest (the tangent) is taken. A walker meeting one keeps SLIDE_KEEP of its pace and
// steps round it, dead-on too since PLAY-SNAGS2 Dec 7 2026 (it used to stop dead; small boxes count as round for walkers); a ride keeps at least SLIDE_KEEP of its top
// speed (a dead-centre hit goes round one side), so it brushes past instead of grinding to a halt; wedged in a notch two of them
// make (two boulders), it works its way out along the "wall" the two make. Boxes (walls, nets, posts, fences) keep the axis
// slide and the ride's turn away (slideRound), exactly as before.
const SLIDE_KEEP:Record<TravelMode,number>={walk:.5,scooter:.7,bike:.7,moped:.7,jetpack:0};
/** Walkers only: a box this small or smaller on both sides (bins, bollards, posts, lamp and field-light poles, crates, the plaque) is slid round like a
 *  round collider, dead-on too (PLAY-SNAGS2 Dec 7 2026); bigger boxes (walls, fences, benches, kiosks) keep the axis response. */
export const SMALL_BOX=1.2;
/** Outward unit normal at (x, z) of the round colliders the circle of `radius` would overlap at the probe points (summed: in a notch
 *  between two rocks it points out of it, along the "wall" they make) and how many; null when a box (or a coast, or the island's
 *  bounds) is in the way too: those keep the old response. */
function contactNormal(x:number,z:number,probes:number[],obstacles:Obstacle[],radius:number,small=0){
  let sx=0,sz=0,count=0,A:Obstacle|null=null,B:Obstacle|null=null;
  for(const o of obstacles){let touch=false;for(let i=0;i<probes.length&&!touch;i+=2)touch=insideObstacle(probes[i],probes[i+1],o,radius);if(!touch)continue;
    if(count===0)A=o;else if(count===1)B=o;
    // A small box (a bin, a post, a lamp: both sides <= `small`, walkers only) counts as convex: its normal is from its nearest point.
    const r=Math.min(o.cornerRadius??0,o.w/2,o.d/2);if(!(r>0)&&!(o.w<=small&&o.d<=small))return null;
    const hx=o.w/2-r,hz=o.d/2-r,dx=x-o.x,dz=z-o.z;let nx=dx-Math.max(-hx,Math.min(hx,dx)),nz=dz-Math.max(-hz,Math.min(hz,dz));const l=Math.hypot(nx,nz);if(l<1e-6){nx=Math.sign(dx)||1;nz=0;}else{nx/=l;nz/=l;}
    sx+=nx;sz+=nz;count++;}
  // PLAY-SNAGS2 (Dec 7 2026): two overlapping round colliders (a curved bench's seats, 0.5 m apart) leave a V-shaped crease 22° deep
  // between them that caught a walker pushing into it (summed normals: the slide led back into the crease). Two touching discs of one
  // size that overlap are treated as the capsule round both: the normal is from the nearest point of the segment between their centres
  // (no crease), and `cap` lets slideAlong keep the step on the capsule's surface.
  const disc=(o:Obstacle|null)=>!!o&&o.w===o.d&&o.cornerRadius===o.w/2;
  // One disc touched, its overlapping twin right beside the walker (within 0.1 m): the same capsule (the walker sits by the crease).
  if(count===1&&disc(A)){const a=A as Obstacle;for(const o of obstacles)if(o!==a&&disc(o)&&o.w===a.w&&Math.hypot(o.x-a.x,o.z-a.z)<a.w&&insideObstacle(x,z,o,radius+.1)){B=o;break;}}
  if((count===2||count===1&&B)&&A&&B&&A.w===A.d&&B.w===B.d&&A.w===B.w&&A.cornerRadius===A.w/2&&B.cornerRadius===B.w/2){const ex=B.x-A.x,ez=B.z-A.z,e2=ex*ex+ez*ez;
    if(e2>1e-8&&e2<A.w*A.w){const t=Math.max(0,Math.min(1,((x-A.x)*ex+(z-A.z)*ez)/e2)),cx=A.x+ex*t,cz=A.z+ez*t,dx=x-cx,dz=z-cz,dl=Math.hypot(dx,dz);
      // Only when the walker is already at the capsule's surface (within CAP_NEAR): deep in the crease of two discs set wide apart (the
      // Drip FC ring's 1.7 m discs 1.47 m apart, 0.26 m inside the capsule) the step out to it was a visible pop (PLAY-SNAGS4); the summed
      // normals (live) slide along those smoothly.
      const R=A.w/2+radius+.005;if(dl>1e-6&&dl>R-CAP_NEAR)return {x:dx/dl,z:dz/dl,count,cap:{ax:A.x,az:A.z,ex,ez,e2,R}};}}
  const l=Math.hypot(sx,sz);return count&&l>1e-6?{x:sx/l,z:sz/l,count,cap:null}:null;
}
const CAP_NEAR=.08;
type Cap={ax:number;az:number;ex:number;ez:number;e2:number;R:number}|null;
/** Walkers: how close to straight into a small box (its nearest-point normal) the step must be to be slid round it (cos 45°), and how
 *  little of the step the old axis slide may make good for that (PLAY-SNAGS4 Dec 7 2026). */
const SMALL_DEAD_ON=Math.cos(45*Math.PI/180),SMALL_STUCK=.2;
/** True when the blocked step (px,pz)->(tx,tz) meets ONE small box (nothing else) dead-on and the old axis response (x, then z) would
 *  make good less than SMALL_STUCK of it. In a corner (a small box and another collider both in the way: the plaque by the fountain) it
 *  is false: the old response holds the walker still there, as live (PLAY-SNAGS3: the rounded one rocked it +-3 cm). */
function smallDeadOn(px:number,pz:number,tx:number,tz:number,vx:number,vz:number,sp:number,ix:number,iz:number,obstacles:Obstacle[],radius:number,hit:(x:number,z:number)=>boolean){
  const n=contactNormal(px,pz,[tx,tz],obstacles,radius,SMALL_BOX);if(!n||n.count!==1||n.cap)return false;
  if(-(vx*n.x+vz*n.z)<SMALL_DEAD_ON*sp)return false;
  const ox=hit(tx,pz)?px:tx,oz=hit(ox,tz)?pz:tz,step=Math.hypot(tx-px,tz-pz);
  if(step>1e-9&&((ox-px)*vx+(oz-pz)*vz)/sp>=SMALL_STUCK*step)return false;
  // ...and the way round is open: 0.3 and 0.6 m along the side slideAlong would take (the stick's lean, else the step's) are clear. A
  // post with an invisible pocket bridge or a bench beside it (PLAY-SNAGS4: rounded into that cluster's corner it stopped dead, where
  // live creeps along the face and gets past) keeps the old response.
  const along=-n.z*ix+n.x*iz,vt=-n.z*vx+n.x*vz,sides=Math.abs(along)>.15?[Math.sign(along)]:Math.abs(vt)>1e-3*sp?[Math.sign(vt)]:[1,-1];
  // Past it, on along the stick, nothing else is in the way either (0.3 and 0.6 m on from that point; the box itself not counted).
  const box=obstacles.find(o=>insideObstacle(tx,tz,o,radius)),other=(x:number,z:number)=>obstacles.some(o=>o!==box&&insideObstacle(x,z,o,radius));
  return sides.some(sd=>{const ax=px-n.z*sd*.6,az=pz+n.x*sd*.6;return !hit(px-n.z*sd*.3,pz+n.x*sd*.3)&&!hit(ax,az)&&!other(ax+ix*.3,az+iz*.3)&&!other(ax+ix*.6,az+iz*.6);});
}
/** (x, z) moved out to the capsule's surface when inside it (a step along a crease-free capsule round two discs). */
function onCap(c:Cap,x:number,z:number):[number,number]{if(!c)return [x,z];const t=Math.max(0,Math.min(1,((x-c.ax)*c.ex+(z-c.az)*c.ez)/c.e2)),px=c.ax+c.ex*t,pz=c.az+c.ez*t,dx=x-px,dz=z-pz,l=Math.hypot(dx,dz);
  return l<c.R&&l>1e-6?[px+dx/l*c.R,pz+dz/l*c.R]:[x,z];}
/** The blocked step into (tx, tz) taken round the round colliders in the way instead; false (nothing moved) when that is blocked
 *  too, or a box is in the way. (ix, iz): the stick's direction (unit, or 0); top: the top speed the stick asks for; was: the speed
 *  this tick began with. */
function slideAlong(position:{x:number;z:number},velocity:{x:number;z:number},tx:number,tz:number,h:number,obstacles:Obstacle[],radius:number,mode:TravelMode,top:number,was:number,ix:number,iz:number,hit:(x:number,z:number)=>boolean){
  const vx=velocity.x,vz=velocity.z,sp=Math.hypot(vx,vz);if(sp<1e-6)return false;
  const probes=[tx,tz],keep=SLIDE_KEEP[mode],take=(x:number,z:number,ux:number,uz:number)=>{if(hit(x,z))return false;position.x=x;position.z=z;velocity.x=ux;velocity.z=uz;return true;};
  // PLAY-SNAGS4 (Dec 7 2026): a small box is slid round only when met DEAD-ON (the step within SMALL_DEAD_ON of straight into it) and
  // the old axis slide would get nowhere (< SMALL_STUCK of the step). A glancing touch (a bin's corner on the Drip FC concourse, PLAY-SNAGS3:
  // rounded, it slid the walker up the stand's stairs) keeps the old face slide, exactly as live.
  const small=mode==='walk'&&!contactNormal(position.x,position.z,probes,obstacles,radius)&&smallDeadOn(position.x,position.z,tx,tz,vx,vz,sp,ix,iz,obstacles,radius,hit)?SMALL_BOX:0;
  for(let pass=0;pass<2;pass++){
    const n=contactNormal(position.x,position.z,probes,obstacles,radius,small);if(!n)return false;
    const into=vx*n.x+vz*n.z;if(into>=0)return false;
    let sx=vx-into*n.x,sz=vz-into*n.z,ts=Math.hypot(sx,sz);const square=ts<.35*sp,deadOn=ts<.08*sp;
    // The way round follows the stick where it leans along the surface (else the way already going).
    // Dead-on with nothing to lean on (PLAY-SNAGS2 Dec 7 2026: 8-way keys straight at a round bench stopped dead): the side whose way
    // round stays clear 0.8 m on (the nearer tangent when the step already leans a hair: sx/sz keep that sign below).
    const along=-n.z*ix+n.x*iz,leans=Math.abs(along)>.15,side=leans?Math.sign(along):hit(position.x-n.z*.8,position.z+n.x*.8)&&!hit(position.x+n.z*.8,position.z-n.x*.8)?-1:1;
    if(leans&&(sx*-n.z+sz*n.x)*along<0){sx=-sx;sz=-sz;}
    // The kept speed is a share of the top speed (never more than the speed this tick began with), not of the speed now, so
    // grinding round a collider tick after tick does not shrink it away. A walker dead into a round (or small convex) one keeps it
    // too and slides round (PLAY-SNAGS2 Dec 7 2026; it used to keep nothing and stop); boxes never get here (contactNormal null).
    let least=Math.min(Math.max(sp,was),keep*top),way=side;
    // ...but only round the OUTSIDE of something (convex): 0.6 m along the slide the stick must still lean the way of the slide. In
    // a cup (the inside of a curved bench, between two big rocks) it would lean back and the walker would rock to and fro: it stops.
    if(mode==='walk'&&deadOn&&(ix||iz)){let d=0;for(const sd of ts<1e-3*sp?[side,-side]:[Math.sign(sx*-n.z+sz*n.x)||side,0]){if(!sd)break;
        const ux=-n.z*sd,uz=n.x*sd,qx=position.x+ux*.6,qz=position.z+uz*.6,m=contactNormal(qx,qz,[qx+ix*.3,qz+iz*.3],obstacles,radius,small),dn=m?ix*m.x+iz*m.z:0;
        if(!m||(ix-dn*m.x)*ux+(iz-dn*m.z)*uz>0){d=sd;break;}}
      if(!d)least=0;else{way=d;if(Math.sign(sx*-n.z+sz*n.x)!==d){sx=sz=0;ts=0;}}}
    if(least>0&&ts<least){if(ts<1e-3*sp){sx=-n.z*way;sz=n.x*way;ts=1;}const k=least/ts;sx*=k;sz*=k;ts=least;}
    if(ts>=1e-4){
      const [nx,nz]=onCap(n.cap,position.x+sx*h,position.z+sz*h);if(take(nx,nz,sx,sz))return true;
      // Met nearly square on and that side is shut (the sea, another rock): the other way round.
      if(square&&(mode!=='walk'||deadOn)){const [bx,bz]=onCap(n.cap,position.x-sx*h,position.z-sz*h);if(take(bx,bz,-sx,-sz))return true;}
      probes.push(nx,nz);}
    // Wedged in a notch between two (the stick held into it): back out of it on the way along the wall the two make, so the rider
    // works its way out sideways (and round the end of the wall) instead of standing still.
    if(pass||n.count>1){const m=Math.max(ts,.35*Math.min(top,Math.max(sp,was)));if(m<1e-4)return false;
      let ux=ts>=1e-4?sx/ts:-n.z*side,uz=ts>=1e-4?sz/ts:n.x*side;ux+=n.x*.7;uz+=n.z*.7;const l=Math.hypot(ux,uz);ux*=m/l;uz*=m/l;
      if(take(position.x+ux*h,position.z+uz*h,ux,uz))return true;
      if(pass)return false;}
    if(ts<1e-4&&n.count<2)return false;
  }
  return false;
}
/** WALK-STOPS (Dec 9 2026): a ROW is three or more equal boxes in a line that is not along an axis: the posts of a diagonal post fence
 *  (0.24 m posts 0.53 m apart by the ride ramp, (235, 200-210)) or the cells a turned bench / planter is baked into (0.5 m cells by the café,
 *  (70.6-71.4, -46.2..-47.4)). The boxes' outline is a saw-tooth, and the axis response stopped a walker on every tooth (and every
 *  "wall" a townsperson made with it: the Amaka stop). A walker blocked by a row's boxes only (and the pocket bridges between them) slides
 *  along the row's own line instead: the capsule through the end boxes' centres with the radius of one box's half-diagonal, which holds
 *  every box of the row (so it never lets the walker through anything that blocked it). Its ends are round: met dead-on there, the walker
 *  goes round at SLIDE_KEEP like a round collider; dead-on into the middle it stops, as at any wall. The colliders themselves are not
 *  changed (blocked() is the same); only the response to a blocked step is. Rows are found from the colliders handed in (a local query). */
/** `rowsOn`: the row slide (default ON; tests flip it to compare). */
export let rowsOn=true;export function setRowSlide(on:boolean){rowsOn=on;}
const ROW_NEAR=.15,ROW_GAP=.7,ROW_DEV=.06,ROW_AXIS=Math.sin(8*Math.PI/180),ROW_MAX=1.5,ROW_EASE=.03;
type Row={ax:number;az:number;ex:number;ez:number;e2:number;rho:number;pad:number;members:Set<Obstacle>};
const rowBox=(o:Obstacle)=>!o.cornerRadius&&!o.pocket&&!o.stepAccess&&!o.dynamic&&o.w>0&&o.d>0&&Math.max(o.w,o.d)<=ROW_MAX;
export function rowOf(o:Obstacle,obstacles:Obstacle[]):Row|null{
  if(!rowBox(o))return null;const reach=Math.max(o.w,o.d)+ROW_GAP,same=obstacles.filter(q=>q!==o&&rowBox(q)&&Math.abs(q.w-o.w)<.02&&Math.abs(q.d-o.d)<.02&&Math.hypot(q.x-o.x,q.z-o.z)<=reach);
  for(const a of same){const dl=Math.hypot(a.x-o.x,a.z-o.z);if(dl<1e-3)continue;const ux=(a.x-o.x)/dl,uz=(a.z-o.z)/dl;
    if(Math.min(Math.abs(ux),Math.abs(uz))<ROW_AXIS)continue;// along an axis: the boxes' faces line up already
    const on=(q:Obstacle)=>Math.abs((q.x-o.x)*uz-(q.z-o.z)*ux)<ROW_DEV;
    if(same.filter(on).length<2)continue;
    // The whole chain on this line within the colliders handed in (each link no further apart than `reach`).
    const line=obstacles.filter(q=>(q===o||rowBox(q)&&Math.abs(q.w-o.w)<.02&&Math.abs(q.d-o.d)<.02)&&on(q)).map(q=>({q,t:(q.x-o.x)*ux+(q.z-o.z)*uz})).sort((p,q)=>p.t-q.t);
    let i0=line.findIndex(e=>e.q===o),i1=i0;while(i0>0&&line[i0].t-line[i0-1].t<=reach)i0--;while(i1<line.length-1&&line[i1+1].t-line[i1].t<=reach)i1++;
    if(i1-i0<2)continue;const A=line[i0].q,B=line[i1].q,ex=B.x-A.x,ez=B.z-A.z;
    // rho: how far the row's boxes reach across the line A-B (the farthest member centre off it + one box's half-extent along the line's
    // normal: the outermost corner of every box); pad: the walker's own reach across it (blocked() pads a box by the radius on each axis,
    // a square, so a walker of radius r reaches r(|nx|+|nz|) across a turned line).
    const el=Math.sqrt(ex*ex+ez*ez),lx=-ez/el,lz=ex/el,members=line.slice(i0,i1+1).map(e=>e.q);let off=0;for(const m of members)off=Math.max(off,Math.abs((m.x-A.x)*lx+(m.z-A.z)*lz));
    return {ax:A.x,az:A.z,ex,ez,e2:ex*ex+ez*ez,rho:off+o.w/2*Math.abs(lx)+o.d/2*Math.abs(lz),pad:Math.abs(lx)+Math.abs(lz),members:new Set(members)};}
  return null;
}
/** A clear walker step whose x-only or z-only half grazes nothing but one row's boxes (a tooth of the saw-tooth): taken whole, as a round
 *  collider's graze is (the axis response crept along the teeth at a few cm/s). */
function rowGraze(probes:number[],obstacles:Obstacle[],radius:number){
  let row:Row|null=null;
  for(const o of obstacles){let touch=false;for(let i=0;i<probes.length&&!touch;i+=2)touch=insideObstacle(probes[i],probes[i+1],o,radius);if(!touch)continue;
    if(o.pocket)continue;if(row){if(!row.members.has(o))return false;}else{row=rowOf(o,obstacles);if(!row)return false;}}
  return !!row;
}
/** The walker step into (tx, tz) taken along the row it is against instead: when the step is blocked by one row's boxes only (and the pocket
 *  bridges inside its envelope), or is free but would dip into the row's envelope (the notches between its boxes: in and out of them every
 *  tick it rocked). The walker keeps to the envelope: R from the line A-B. false (nothing moved): anything else in reach, moving away from
 *  the row, or the middle of the row met dead-on (a wall: the old response). */
function rowSlide(position:{x:number;z:number},velocity:{x:number;z:number},tx:number,tz:number,h:number,obstacles:Obstacle[],radius:number,top:number,was:number,ix:number,iz:number,hit:(x:number,z:number)=>boolean){
  const vx=velocity.x,vz=velocity.z,sp=Math.hypot(vx,vz);if(sp<1e-6)return false;
  let row:Row|null=null;const touched:Obstacle[]=[];
  for(const o of obstacles)if(insideObstacle(tx,tz,o,radius+ROW_NEAR))touched.push(o);
  for(const o of touched)if(!o.pocket){if(row){if(!row.members.has(o))return false;}else{row=rowOf(o,obstacles);if(!row)return false;}}
  if(!row)return false;
  const segD=(x:number,z:number)=>{const t=Math.max(0,Math.min(1,((x-row!.ax)*row!.ex+(z-row!.az)*row!.ez)/row!.e2));return [row!.ax+row!.ex*t,row!.az+row!.ez*t,t] as const;};
  {const el=Math.sqrt(row.e2),lx=-row.ez/el,lz=row.ex/el;// the line's normal: a bridge's reach across the line (centre off it + its half-extent along the normal)
  for(const o of touched)if(o.pocket){const [cx,cz]=segD(o.x,o.z);if(Math.abs((o.x-cx)*lx+(o.z-cz)*lz)+o.w/2*Math.abs(lx)+o.d/2*Math.abs(lz)>row.rho+.03)return false;}}
  const R=row.rho+radius*row.pad+.005,dist=(x:number,z:number)=>{const [cx,cz]=segD(x,z);return Math.hypot(x-cx,z-cz);};
  const free=!hit(tx,tz);if(free&&dist(tx,tz)>=R)return false;// a free step outside the envelope: the plain step
  const [cx,cz,t]=segD(position.x,position.z);let nx=position.x-cx,nz=position.z-cz;const dl=Math.hypot(nx,nz);if(dl<1e-6)return false;nx/=dl;nz/=dl;
  const into=vx*nx+vz*nz;if(into>=0)return false;
  let sx=vx-into*nx,sz=vz-into*nz,ts=Math.hypot(sx,sz);const cap=t<=0||t>=1;
  if(cap){// round end: dead-on too, at SLIDE_KEEP of the stick's pace, round the side the stick leans (else the way already going, else the open side)
    const least=Math.min(Math.max(sp,was),SLIDE_KEEP.walk*top);
    if(ts<least){const along=-nz*ix+nx*iz;let sd=Math.abs(along)>.15?Math.sign(along):ts>1e-3*sp?Math.sign(sx*-nz+sz*nx):0;
      if(!sd)sd=hit(position.x-nz*.8,position.z+nx*.8)&&!hit(position.x+nz*.8,position.z-nx*.8)?-1:1;sx=-nz*sd*least;sz=nx*sd*least;ts=least;}}
  else if(ts<.08*sp)return false;// dead-on into the middle: a wall
  // The step along the line, kept at the envelope (a walker inside it, in a notch, eased out by <= ROW_EASE a step).
  let px=position.x+sx*h,pz=position.z+sz*h;
  {const [qx,qz]=segD(px,pz),ux=px-qx,uz=pz-qz,ul=Math.hypot(ux,uz);if(ul>1e-6&&ul<R){const k=Math.min(R-ul,Math.max(0,dl+ROW_EASE-ul));px+=ux/ul*k;pz+=uz/ul*k;}}
  if(hit(px,pz))return false;
  position.x=px;position.z=pz;velocity.x=sx;velocity.z=sz;return true;
}
/** Out of a collider the rider already overlaps (one that turned solid under it: the hostel's wall once a ride on the outside
 *  stair is a few treads down; standing still it would never get free, every step "into" it). Moved off the nearest face of the
 *  padded outline (or the rounded edge) to just clear of it, when that spot is free; true when moved. Only colliders whose
 *  footprint the centre is outside of (inside one is not "touching" it).
 *  `maxStep` (walkers, CONCOURSE Dec 7 2026; stair treads, stepAccess, only): the most the walker is moved out of treads per call (eased out over a few ticks instead of one pop),
 *  and the push may then be the full radius + 1 cm. A walker stepping off the side of the Drip FC stands' low treads (4.7 -> the
 *  4.2 concourse) lands with its circle 0.32 m into the treads above, now solid; its centre 2 mm off their face, the push (0.328 m)
 *  was over `radius` and refused, and every step was "into" them: stuck for good (rc-26 browser play test), or, a hair further out,
 *  popped 0.34 m in one tick (live). Every other collider, and rides, keep the one-tick push (maxStep Infinity), exactly as before. */
export function pushOutOf(position:{x:number;z:number},obstacles:Obstacle[],radius:number,maxStep=Infinity){
  let moved=false,left=maxStep;
  for(const o of obstacles){if(!insideObstacle(position.x,position.z,o,radius)||insideObstacle(position.x,position.z,o,0))continue;
    const ease=maxStep<Infinity&&!!o.stepAccess,most=ease?radius+.011:radius;
    const r=Math.min(o.cornerRadius??0,o.w/2,o.d/2),dx=position.x-o.x,dz=position.z-o.z;let x=position.x,z=position.z;
    if(r>0){const hx=o.w/2-r,hz=o.d/2-r,qx=dx-Math.max(-hx,Math.min(hx,dx)),qz=dz-Math.max(-hz,Math.min(hz,dz)),l=Math.hypot(qx,qz);if(l<1e-6)continue;x+=qx/l*(r+radius+.01-l);z+=qz/l*(r+radius+.01-l);}
    else{const fx=o.x+Math.sign(dx)*(o.w/2+radius+.01),fz=o.z+Math.sign(dz)*(o.d/2+radius+.01),xFirst=Math.abs(dx)-o.w/2>Math.abs(dz)-o.d/2;
      if(xFirst)x=fx;else z=fz;
      // A walker whose nearest face is shut (the stand stair's bottom tread beside the corner post) leaves by the other face.
      if(ease&&groundBlocked(x,z,obstacles,radius)){const ax=xFirst?position.x:fx,az=xFirst?fz:position.z;if(Math.hypot(ax-position.x,az-position.z)<=most){x=ax;z=az;}}}
    const d=Math.hypot(x-position.x,z-position.z);if(d>most||groundBlocked(x,z,obstacles,radius))continue;
    if(ease&&d>left){if(left<=1e-6)continue;const k=left/d;x=position.x+(x-position.x)*k;z=position.z+(z-position.z)*k;}
    if(ease)left-=Math.min(d,left);position.x=x;position.z=z;moved=true;}
  return moved;
}
/** `speedScale` scales the top speed (rides on Summit Isle's slopes: rideSlope.ts rideSlopeScale); 1 everywhere else. `coast` (per
 *  second, 0 = off): speed above that top speed bleeds off at this rate instead of the acceleration's (a ride's momentum carrying it
 *  up a slope, easing down to its climbing speed rather than braking hard at the foot). */
/** `water` (Oct 15 2026, wading: lib/town/water/waterDepth.ts): a point test for water the walker may step into (the shallows and
 *  the swim zone); without it the coast stops the walker as before. Only ground modes read it. */
/** `accelScale` (Nov 25 2026, riding on sand: rideSand.ts RIDE_SAND.accel): scales the acceleration, never the braking; 1 elsewhere. */
export function stepPlayer(position: {x: number; z: number}, velocity: {x: number; z: number}, input: {x: number; z: number; sprint: boolean}, dt: number, obstacles: Obstacle[], mode: TravelMode = 'walk', collisionRadius = mode==='walk'?.32:.8, speedScale = 1, coast = 0, water?: (x:number,z:number)=>boolean, accelScale = 1) {
  dt = Math.max(0, Math.min(dt, .25));
  const settings = TRAVEL_MODES[mode];
  const length = Math.hypot(input.x, input.z), speed = (mode === 'walk' && input.sprint ? 6 : settings.maxSpeed)*speedScale;
  const blend = 1-Math.exp(-dt*(length ? settings.acceleration*accelScale : settings.braking)), was = Math.hypot(velocity.x,velocity.z), before = coast>0&&length ? was : 0;
  velocity.x += ((length ? input.x/Math.max(1,length)*speed : 0)-velocity.x)*blend;
  velocity.z += ((length ? input.z/Math.max(1,length)*speed : 0)-velocity.z)*blend;
  // The gentler rate only for a real excess (a quarter of the top speed and more), blending back to the acceleration's below that.
  if (before>speed) {const rate=coast+(settings.acceleration-coast)*Math.max(0,1-(before-speed)/(.25*speed)),after=Math.hypot(velocity.x,velocity.z),least=speed+(before-speed)*Math.exp(-dt*rate);if(after>1e-6&&after<least){velocity.x*=least/after;velocity.z*=least/after;}}
  // Sample the swept movement in steps smaller than the collision diameter.
  // Even a thin fence cannot be skipped at moped speed after a long frame.
  const steps = Math.max(1, Math.ceil(Math.hypot(velocity.x,velocity.z)*dt/.15));
  let normal:{x:number;z:number}|null|undefined;
  // A ground ride stops at the park pond's deep water (Nov 13 2026: past its wadeable shelf), as at the sea's edge; on foot you wade in.
  const hit=(x:number,z:number)=>mode==='jetpack'?flightBlocked(x,z):(groundBlocked(x,z,obstacles,collisionRadius)||mode!=='walk'&&nearPond(x,z)&&pondDepthAt(x,z)>POND_DEPTH.ride)&&!(water&&water(x,z));
  for (let i=0; i<steps; i++) {
    const nx = position.x+velocity.x*dt/steps, nz = position.z+velocity.z*dt/steps;
    if (mode==='jetpack') {
      if (!flightBlocked(nx,nz)) { position.x=nx; position.z=nz; continue; }
      // Blocked: slide along the flight edge. Axis-separated resolution alone sticks on curved or slanted outlines
      // (Coral Cay's corridor and margin), so project the step onto the edge tangent first (only on blocked steps).
      if (normal===undefined) normal=flightEdgeNormal(position.x,position.z);
      if (normal && slideAlongFlightEdge(position,velocity,normal,dt/steps)) continue;
    }
    // A clear step is taken whole (checking x then z alone would stop a diagonal step whose x-only half grazes a collider it
    // already clears, the turn straight after a slide); a blocked one slides along the collider first.
    if (mode!=='jetpack') {
      if (mode==='walk'&&rowsOn&&rowSlide(position,velocity,nx,nz,dt/steps,obstacles,collisionRadius,length?speed:0,was,length?input.x/length:0,length?input.z/length:0,hit)) continue;
      if (!hit(nx,nz)) {
        // Clear: the whole step. Where only one axis of it grazes a collider (a diagonal step past a round one, the turn straight
        // after a slide) the step is still taken when what it grazes is round; a box's corner keeps the axis response below.
        if (!hit(nx,position.z)&&!hit(position.x,nz) || contactNormal(position.x,position.z,[nx,position.z,position.x,nz],obstacles,collisionRadius) || mode==='walk'&&rowsOn&&rowGraze([nx,position.z,position.x,nz],obstacles,collisionRadius)) {position.x=nx;position.z=nz;continue;}
      }
      else if (slideAlong(position,velocity,nx,nz,dt/steps,obstacles,collisionRadius,mode,length?speed:0,was,length?input.x/length:0,length?input.z/length:0,hit)) continue;}
    const vx=velocity.x,vz=velocity.z,px=position.x,pz=position.z;
    if (!hit(nx,position.z)) position.x=nx; else velocity.x=0;
    if (!hit(position.x,nz)) position.z=nz; else velocity.z=0;
    // A walker held a whole step short by a stair's treads only (CONCOURSE Dec 7 2026: the Drip FC stands' 0.35 m treads, the next
    // tread up but one solid until the walker stands on the next: a 3 cm window a 30 fps step jumps over) takes a part of the step.
    // The blocked axis creeps on by part of its step when only treads are in the way.
    if (mode==='walk'){const treadsOnly=(x:number,z:number)=>{let tread=false;for(const o of obstacles)if(insideObstacle(x,z,o,collisionRadius)){if(!o.stepAccess)return false;
        // ...and only up the flight: the walker's circle wholly within the tread's length (skirting a flight's side, it keeps the old stop).
        if(o.d>=o.w?Math.abs(position.z-o.z)>o.d/2-collisionRadius:Math.abs(position.x-o.x)>o.w/2-collisionRadius)return false;tread=true;}return tread;};
      if(!velocity.x&&vx&&treadsOnly(position.x+vx*dt/steps,position.z))for(const k of [.5,.25,.125]){const qx=position.x+vx*dt/steps*k;if(!hit(qx,position.z)){position.x=qx;velocity.x=vx;break;}}
      if(!velocity.z&&vz&&treadsOnly(position.x,position.z+vz*dt/steps))for(const k of [.5,.25,.125]){const qz=position.z+vz*dt/steps*k;if(!hit(position.x,qz)){position.z=qz;velocity.z=vz;break;}}}
    // A ride stopped (or nearly) by a collider (a trunk, a bush, a rock, a wall) head-on slides round it instead (Oct 13 2026, user:
    // "still stuck"): the step turned up to 90° either side, slowed with the turn, the first free one taken. Only where the way
    // ahead is land (a coast or a deck edge still stops a ride, as before).
    if (RIDES_SLIDE[mode] && (vx||vz) && Math.hypot(position.x-px,position.z-pz)<Math.hypot(vx,vz)*dt/steps*.35 && !groundBlocked(nx,nz,[],collisionRadius)) slideRound(position,velocity,px,pz,vx,vz,dt/steps,hit);
  }
}

const EDGE_SAMPLES=8,EDGE_RADIUS=2,EDGE_REUSE=.75;
let edgeCache:{x:number;z:number;n:{x:number;z:number}|null}|null=null;
/** Outward normal of the flight edge near (x,z), estimated from a ring of flightBlocked samples (null when none are blocked).
 *  Only called on blocked jetpack steps; reused within 0.75 m so a long slide costs 8 samples every few frames. */
export function flightEdgeNormal(x:number,z:number){
  if(edgeCache&&Math.abs(edgeCache.x-x)<EDGE_REUSE&&Math.abs(edgeCache.z-z)<EDGE_REUSE)return edgeCache.n;
  let sx=0,sz=0;
  for(let i=0;i<EDGE_SAMPLES;i++){const a=i/EDGE_SAMPLES*Math.PI*2,cx=Math.cos(a),cz=Math.sin(a);if(flightBlocked(x+cx*EDGE_RADIUS,z+cz*EDGE_RADIUS)){sx+=cx;sz+=cz;}}
  const l=Math.hypot(sx,sz),n=l>1e-6?{x:sx/l,z:sz/l}:null;edgeCache={x,z,n};return n;
}
/** Moves along the edge tangent (pulled slightly inward on convex curves); drops the outward velocity so facing follows the slide. */
function slideAlongFlightEdge(position:{x:number;z:number},velocity:{x:number;z:number},n:{x:number;z:number},h:number){
  const out=velocity.x*n.x+velocity.z*n.z;if(out<=0)return false;
  const tx=velocity.x-out*n.x,tz=velocity.z-out*n.z,d=Math.hypot(tx,tz)*h;if(d<1e-4)return false;
  for(const pull of [0,.5,1]){
    const px=position.x+tx*h-n.x*d*pull,pz=position.z+tz*h-n.z*d*pull;
    if(!flightBlocked(px,pz)){position.x=px;position.z=pz;velocity.x=tx;velocity.z=tz;return true;}
  }
  return false;
}

export function crossedGoal(previous: {x:number;z:number}, current: {x:number;z:number}): boolean {
  for (const center of [15,-38]) for (const end of [-1,1]) {
    const plane=center+end*11.6;
    if ((previous.z-plane)*end >= 0 || (current.z-plane)*end < 0) continue;
    const t=(plane-previous.z)/(current.z-previous.z);
    const x=previous.x+(current.x-previous.x)*t;
    if(Math.abs(x-11)<1.91) return true;
  }
  return false;
}

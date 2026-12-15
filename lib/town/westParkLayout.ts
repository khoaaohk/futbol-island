// West Stadium layout (Nov 12 2026, docs/stadium/PLAN.md): the numbers shared by the 3D build (westPark.ts), the maps and later
// phases (stands, match venue, sponsor slots). Pure data, no three.js, so the map component can import it cheaply.
import {onIsland,distanceToShore,INTERIOR_GRASS} from './shoreline';
import {elevationOn} from './elevation';
const S2W=(globalThis as {__fiStadium2Land?:import('./stadium2Gate').S2Land|null}).__fiStadium2Land||null;
/** The stadium bowl: centre, outer size (x × z) and the full-size pitch inside (long axis north–south). */
// stadium-S1b (Dec 10 2026, INTEGRATION-CHECKLIST row Z1): ONE switched stadium origin, read once at module load. Switch OFF (default):
// today's bowl, byte-identical. `&lag_stadium2=1`: the new two-deck bowl (LAYOUT-CONTRACT S2_STADIUM; same 63 x 100 pitch, same
// stand inner lines 40 / 57.5 m from the centre), so every reader of STADIUM / STADIUM_GATE / STADIUM_ARRIVAL / inStadiumFootprint
// (the live venue, seats, screen, heat, sound, lights, flight, NPCs, explore, analytics: tests/stadium2-origin.cjs lists them) follows.
// The PARK frame (ring walk, apron, trails: owned by the land / C5 rows) stays on STADIUM_OLD.
/** Today's bowl (the park's frame: ring walk, apron, trails, terrain). */
export const STADIUM_OLD={x:-205,z:-30,bowlW:124,bowlL:164,pitchW:63,pitchL:100} as const;
/** True when the new stadium (lag_stadium2) is on: read once at load (stadium2Land.ts has no imports). */
export const STADIUM2=!!S2W;
export const STADIUM={x:-205,z:-30,bowlW:124,bowlL:164,pitchW:63,pitchL:100};
// (the literal above is today's, which tests read from this source; the switch re-centres it here, before any importer runs)
if(S2W)Object.assign(STADIUM,S2W.S2_STADIUM);
/** The gate on the bowl's east side, facing the plaza (switch on: the Main Entrance, 12 m clear). */
export const STADIUM_GATE:{readonly x:number;readonly z:number;readonly halfWidth:number}={x:STADIUM.x+STADIUM.bowlW/2,z:STADIUM.z,halfWidth:7};if(S2W)(STADIUM_GATE as {halfWidth:number}).halfWidth=6;
/** Stadium Plaza: the fan walk from Old Town's west street (x -45) to the gate. */
/** Map travel ("Stadium", phase 3): you land on the plaza just outside the gate, facing it. */
export const STADIUM_ARRIVAL:{readonly x:number;readonly z:number;readonly yaw:number}=S2W?S2W.S2_ARRIVAL:{x:STADIUM_GATE.x+8,z:STADIUM_GATE.z,yaw:-Math.PI/2};
// stadium-plaza (Dec 11 2026, owner: "shift up the plaza so it lines up with the entrance to the stadium"): with lag_stadium2 the park's
// east frame (the plaza, the apron, the trails off the plaza) sits on the Main Entrance axis z -53.5 (it was on the OLD bowl's z -30:
// 23.5 m south). Old Town's west row (x -71..-57: Makers House z -79.5..-66.5, The Grocer z -4..8) leaves a 62 m gap, so the 44 m plaza
// ends at x -74 and the last stretch to the x -45 street is the STADIUM ROAD band, 22 m wide, on the same axis (PLAZA_ROAD). The shuttle
// corridor x -114..-92 (RAIL-STUDY-DEC11.md: track on x -106) is kept free of props (SHUTTLE_CORRIDOR). Switch off: today's numbers.
/** The park frame's centre line in z: the Main Entrance axis with lag_stadium2, the old bowl's centre without. */
export const PLAZA_AXIS_Z:number=S2W?S2W.S2_STADIUM.z:STADIUM_OLD.z;
export const STADIUM_PLAZA:{readonly minX:number;readonly maxX:number;readonly minZ:number;readonly maxZ:number}={minX:-140,maxX:-52,minZ:STADIUM_OLD.z-22,maxZ:STADIUM_OLD.z+22};
/** lag_stadium2: the Stadium Road band from the plaza's east end to the street's west sidewalk (x -50.7), centred on the axis; null off. */
export const PLAZA_ROAD:{readonly minX:number;readonly maxX:number;readonly minZ:number;readonly maxZ:number}|null=S2W&&S2W.s2Plaza(STADIUM_PLAZA);/* stadium-fix13: the switch-on plaza (x -140..-74 on the axis) + the road band, from stadium2Land */
/** lag_stadium2: inside the Stadium Shuttle's corridor (stadium2Land S2_SHUTTLE_CORRIDOR): no props, trees, lamps or paving features. */
export const inShuttleCorridor=(x:number,z:number,margin=0)=>!!S2W&&S2W.inShuttleCorridor(x,z,margin);
/** The x of the 7 flag poles on each side of the plaza, west (the stadium apron) to east (owner, Nov 13 2026: no pole on a path):
 *  on the grass verge 0.8 m outside the plaza's long edges, clear of the apron (x < -132) and the trail mouths at x -106. */
export const PLAZA_FLAG_X:readonly number[]=S2W?S2W.S2_FLAG_X:[-129,-120,-111,-99,-88,-77,-66];
/** The plaza's player-facing name (Nov 13 2026, owner: "Plaza", not "Stadium Plaza"; analytics ids keep stadium_plaza). */
export const PLAZA_LABEL='PLAZA';
/** The park pond. Nov 13 2026 (owner): bigger, grown south toward the coast, away from the bowl's ring; its north edge stays where
 *  it was. Nov 13 2026, later (owner: "a little bigger and deeper, and allow swimming in it"; "an irregular, natural outline"): ~25%
 *  bigger again (rx 27 → 33, rz 20 → 25, the centre 5 m south so the north edge holds) and no longer a perfect oval: the edge is
 *  the ellipse scaled by pondShape(angle), a few low-frequency sine lobes (two gentle bays, a cove on the south-east, a wavy bank).
 *  EVERY pond test (the water, the rim, the bed, the depth, the walk mask, the map outline, the props-clear checks, ball skips,
 *  fishing casts, koi bounds) goes through pondQ / pondEdge below, so they all agree on the one shape. */
export const PARK_POND={x:-150,z:89,rx:33,rz:25} as const;
/** The stone rim's width (m) and the water's surface height (the pond is a decal pool over the lawn, its own level, not the sea's). */
export const POND_RIM=2.2,POND_Y=-.015;
/** The outline's lobes: [harmonic, amplitude, phase]. Smooth (≤ 5 per turn, the edge's radius changes < 4% per 10°), so the rim
 *  mesh and the shelf follow it cleanly. pondShape stays within 1 ± POND_LOBE_MAX. */
export const POND_LOBES:readonly (readonly [number,number,number])[]=[[2,.055,2.4],[3,.05,.3],[5,.02,1.1]];
export const POND_LOBE_MAX=POND_LOBES.reduce((s,l)=>s+l[1],0);
/** The edge's scale at angle a (the ellipse's own parametric angle: the point is (x + cos a·rx·s, z + sin a·rz·s)). */
export function pondShape(a:number){let s=1;for(let i=0;i<POND_LOBES.length;i++){const l=POND_LOBES[i];s+=l[1]*Math.sin(l[0]*a+l[2]);}return s;}
/** The pond's "radius" at (x, z): < 1 inside the water, 1 on the edge (margin m added along the radius; negative shrinks it).
 *  Linear along a ray from the centre (scaling a point toward the centre by 1/q puts it on the edge). An atan2 and 3 sines. */
export function pondQ(x:number,z:number,margin=0){
 const ux=(x-PARK_POND.x)/PARK_POND.rx,uz=(z-PARK_POND.z)/PARK_POND.rz,r=Math.hypot(ux,uz);if(r<1e-9)return 0;
 const a=Math.atan2(uz,ux),s=pondShape(a);if(!margin)return r/s;
 const l=Math.hypot(PARK_POND.rx*ux/r,PARK_POND.rz*uz/r);return r*l/Math.max(1e-6,s*l+margin);
}
export const inPond=(x:number,z:number,margin=0)=>pondQ(x,z,margin)<1;
/** The point on the edge at angle a, pushed `out` m further out along the radius (negative: in), written into `o`. */
export function pondEdge(a:number,out=0,o:{x:number;z:number}={x:0,z:0}){const c=Math.cos(a),n=Math.sin(a),l=Math.hypot(PARK_POND.rx*c,PARK_POND.rz*n),k=pondShape(a)+out/l;
 o.x=PARK_POND.x+c*PARK_POND.rx*k;o.z=PARK_POND.z+n*PARK_POND.rz*k;return o;}
/** Metres in from the water's edge at (x, z), along the radius (negative outside). */
export function pondInset(x:number,z:number){const ux=(x-PARK_POND.x)/PARK_POND.rx,uz=(z-PARK_POND.z)/PARK_POND.rz,r=Math.hypot(ux,uz);
 if(r<1e-9)return pondShape(0)*Math.min(PARK_POND.rx,PARK_POND.rz);const a=Math.atan2(uz,ux),l=Math.hypot(PARK_POND.rx*ux/r,PARK_POND.rz*uz/r);return (pondShape(a)-r)*l;}
/** The depth profile (m of water, the water model's "depth": lib/town/water/waterDepth.ts zones). A wadeable shelf round the rim
 *  (easing to POND_DEPTH.shelf over the first shelfIn m), then the drop-off (from dropIn to deepIn m in) to the deep middle. */
export const POND_DEPTH={shelf:.62,shelfIn:3.2,dropIn:5,deepIn:12,deep:3.2,
 /** Diving needs this much water (the duck-dive stays in the deep middle); rides stop where the water is deeper than `ride`. */
 dive:2.5,ride:.8} as const;
const ss=(a:number,b:number,v:number)=>{const k=Math.min(1,Math.max(0,(v-a)/(b-a)));return k*k*(3-2*k);};
export const pondDepthForInset=(i:number)=>i<=0?0:POND_DEPTH.shelf*ss(0,POND_DEPTH.shelfIn,i)+(POND_DEPTH.deep-POND_DEPTH.shelf)*ss(POND_DEPTH.dropIn,POND_DEPTH.deepIn,i);
/** The jetty (a low wooden dock beside the fishing stall, see POND_JETTY below) is dry: a walker on it is not in the water. */
export function pondDepthAt(x:number,z:number){if(!nearPond(x,z)||onPondJetty(x,z))return 0;return pondDepthForInset(pondInset(x,z));}
/** A cheap box reject: is (x, z) anywhere near the pond (its widest edge plus `pad` m)? Two compares off the pond. */
export const nearPond=(x:number,z:number,pad=0)=>Math.abs(x-PARK_POND.x)<PARK_POND.rx*(1+POND_LOBE_MAX)+pad&&Math.abs(z-PARK_POND.z)<PARK_POND.rz*(1+POND_LOBE_MAX)+pad;
/** Pond water at (x, z): inside the edge and not on the jetty. The water model's land test treats this as water. */
export const inPondWater=(x:number,z:number)=>nearPond(x,z)&&!onPondJetty(x,z)&&pondQ(x,z)<1;
/** How far a walker sinks at (x, z) (the shelf's depth; 0 on the bank). Kept for the pond's own splashes (parkPond.ts). */
export const pondWade=pondDepthAt;
/** The fishing stall's bearing round the pond (rad) and its distance out from the water's edge (m; clear of the rim walk). */
export const POND_STALL_BEARING=300*Math.PI/180,POND_STALL_OUT=3.4;
/** The pond's sandy shore (Nov 13 2026, owner): the rim and the shallows turn to sand on the side nearest the beach (south, +z),
 *  `half` rad either side of `bearing`. */
export const POND_SAND={bearing:Math.PI/2,half:.6} as const;
/** Where the reed and cattail clumps stand in the shallows (degrees round the pond; westPark.ts skips any near the walk, the jetty,
 *  the stall's cast line and the benches). */
export const POND_REED_BEARINGS=[10,52,132,170,196,222,250,318,338] as const;
/** The jetty: a low plank dock (deck at POND_JETTY.y, flush with the bank) running from the rim out over the water, beside the fishing
 *  stall (bearing `bearing`, so the stall's casts toward the middle pass clear of it). `len` m from the rim's outer edge, `w` m wide. */
export const POND_JETTY={bearing:282*Math.PI/180,len:9,w:1.8,y:.03} as const;
const jettyFrame=(()=>{const a=POND_JETTY.bearing,o=pondEdge(a,POND_RIM),dx=PARK_POND.x-o.x,dz=PARK_POND.z-o.z,l=Math.hypot(dx,dz);return {x:o.x,z:o.z,ux:dx/l,uz:dz/l};})();
/** The jetty's root (on the rim's outer edge), its unit direction (toward the pond's centre) and the far end. */
export const POND_JETTY_AT={x:jettyFrame.x,z:jettyFrame.z,ux:jettyFrame.ux,uz:jettyFrame.uz,endX:jettyFrame.x+jettyFrame.ux*POND_JETTY.len,endZ:jettyFrame.z+jettyFrame.uz*POND_JETTY.len} as const;
export function onPondJetty(x:number,z:number,margin=0){const J=POND_JETTY_AT,dx=x-J.x,dz=z-J.z,along=dx*J.ux+dz*J.uz,across=-dx*J.uz+dz*J.ux;
 return along>-margin&&along<POND_JETTY.len+margin&&Math.abs(across)<POND_JETTY.w/2+margin;}
/** Mown lawns (ellipses). Nov 13 2026 (owner): moved clear of every path, the bowl's apron and the pond (the middle one north). */
export const PARK_LAWNS=[{x:-260,z:-160,rx:19,rz:12},{x:-150,z:-150,rx:20,rz:11},{x:-290,z:-80,rx:10,rz:13}] as const;// Nov 23 2026 (owner: "move this patch of grass so it doesn't run into the tracks"): every lawn edge >= 4.9 m from the Island Line (ballast foot + 3 m); were (-262,-160,20x12) and (-300,-72,12x18)
export type P=readonly [number,number];
export type Curve=readonly [P,P,P,P];
const bezier=([a,b,c,d]:Curve,t:number):P=>{const u=1-t;return [u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]];};
/** The ring path round the bowl (a rounded rectangle, 8 m out from the stands). */
/** The stadium's pitch-level ring round the boards (m, centred on STADIUM; stadiumWorld.ts): the bowl's apron (westPark.ts) leaves a
 *  hole this size under the pitch (pitch flicker fix, Nov 29 2026). */
export const PITCH_RING={w:80,d:115} as const;
export const BOWL_RING={x:STADIUM_OLD.x,z:STADIUM_OLD.z,w:STADIUM_OLD.bowlW+16,d:STADIUM_OLD.bowlL+16,r:40,width:5} as const;
/** The bowl's apron (Nov 13 2026, owner: "a strip of grass separates the plaza from the gate"): one paved rounded rectangle from
 *  the stands out to the ring path's outer edge, under the bowl, so the gate, every back stair and the four open corners land on
 *  paving that runs on into the plaza and the trails. */
export const BOWL_APRON={x:STADIUM_OLD.x,z:PLAZA_AXIS_Z/* stadium-plaza: on the entrance axis with lag_stadium2 */,w:BOWL_RING.w+BOWL_RING.width,d:BOWL_RING.d+BOWL_RING.width,r:BOWL_RING.r+BOWL_RING.width/2} as const;
export function onApron(x:number,z:number,margin=0){const {w,d,r}=BOWL_APRON,ax=Math.abs(x-BOWL_APRON.x)-(w/2-r),az=Math.abs(z-BOWL_APRON.z)-(d/2-r);
 return Math.hypot(Math.max(ax,0),Math.max(az,0))+Math.min(Math.max(ax,az),0)<r+margin;}
/** Trail width (m), the same on every trail. */
/** stadium-ground2 (lag_stadium2): the perimeter walk's outer outline for the maps (the lazy stadium chunk's stadium2/perimeterWalk.ts hands
 *  its outline function in when it loads; null before / with the switch off: nothing drawn). */
let s2WalkSource:(()=>readonly (readonly [number,number])[])|null=null;
export const setS2WalkSource=(f:typeof s2WalkSource)=>{s2WalkSource=f;};
export const s2WalkOutlinePoints=()=>s2WalkSource?s2WalkSource():null;
export const TRAIL_WIDTH=4.5;
/** Where a trail starts and ends: 'ring' / 'plaza' / 'pond' (on that paving), 'trail' (on another trail's centreline: a junction)
 *  or 'beach' (it runs on onto the sand, its paving blending into the beach). */
export type TrailEnd='ring'|'plaza'|'pond'|'trail'|'beach'|'stair';
export type Trail={id:string;curve:Curve;from:TrailEnd;to:TrailEnd};
// Winding gravel trails (Nov 13 2026 rework, owner: no kinks, no stubs, every coast-bound trail runs onto the beach). Each is one
// cubic Bézier that leaves the ring (on a straight side) or the plaza edge square to it, so the join is tangent-smooth.
// Nov 13 2026 (owner: "extend the beach south of that to make room for the pond"): the south coast moved out ~20 m here, so the
// south-east and south-west trails run on further to reach the new sand.
const T_SOUTH_EAST:Curve=[[-106,-8.5],[-106,40],[-100,78],[-99,128]];
const SPUR_T=.69,spurStart:P=bezier(T_SOUTH_EAST,SPUR_T);
/** Where the pond walk meets the rim, on the pond's east side at z 86. Nov 13 2026 (owner: "the pathway is overlapping into the
 *  pond"): it used to end half way across the rim, so its round end (the map's line cap, the walk mask, the surface boxes) poked
 *  ~1.2 m past the rim into the shallows. It now ends a trail half-width out from the water's edge, at the rim's outer edge (the bank curves in a little either side, hence +10 cm): the
 *  cap just reaches the waterline across the rim sand and the walk runs straight on into the rim path. */
export const POND_WALK_OUT=TRAIL_WIDTH/2+.1;
let walkBearing=0;const POND_WALK_END=(()=>{let lo=-.7,hi=.7;for(let k=0;k<40;k++){const m=(lo+hi)/2;if(pondEdge(m,POND_WALK_OUT).z<86)lo=m;else hi=m;}walkBearing=(lo+hi)/2;return pondEdge(walkBearing,POND_WALK_OUT);})();
/** The walk's last stretch comes in square to the bank (along the rim's outward normal there), so the end meets the rim evenly. */
const POND_WALK_IN=(()=>{const a=pondEdge(walkBearing-.01,POND_WALK_OUT),b=pondEdge(walkBearing+.01,POND_WALK_OUT),tx=b.x-a.x,tz=b.z-a.z,l=Math.hypot(tx,tz);return {x:tz/l,z:-tx/l};})();
/** The bearing (rad, the pondEdge angle) where the pond walk meets the rim (edge detail keeps clear of it). */
export const POND_WALK_BEARING=walkBearing;
const POND_STAIR_WALK:Curve=(()=>{const fx=-182,fz=72.6;/* the flight ends at z 72.75 */let best=0,d=Infinity;for(let k=0;k<720;k++){const a=-Math.PI+k*Math.PI/360,e=pondEdge(a,POND_WALK_OUT),l=Math.hypot(e.x-fx,e.z-fz);if(l<d){d=l;best=a;}}
 const e=pondEdge(best,POND_WALK_OUT);return [[fx,fz],[fx+(e.x-fx)/3,fz+(e.z-fz)/3],[fx+(e.x-fx)*2/3,fz+(e.z-fz)*2/3],[e.x,e.z]];})();/* straight: the rim is ~4 m from the foot */
export const PARK_TRAILS:readonly Trail[]=[
 {id:'north',curve:[[-205,-120],[-205,-152],[-168,-165],[-152,-200]],from:'ring',to:'beach'},
 {id:'south-west',curve:[[-205,60],[-205,88],[-242,94],[-261,119]],from:'ring',to:'beach'},
 {id:'west',curve:[[-275,-30],[-293,-30],[-300,12],[-320,22]],from:'ring',to:'beach'},
 {id:'north-east',curve:[[-106,-51.5],[-106,-100],[-100,-150],[-99,-193]],from:'plaza',to:'beach'},
 {id:'south-east',curve:T_SOUTH_EAST,from:'plaza',to:'beach'},
 // The pond walk: off the south-east trail to the pond's east rim (its benches and sign).
 // paths-junctions (Nov 27 2026): the pond stair (westElevation.ts WEST_STAIRS 'pond', x -182, from the ring walk at z 63.5) came down onto
 // the grass 4 m short of the pond's rim: this short straight walk carries on from its foot to the rim.
 {id:'pond-stair',curve:POND_STAIR_WALK,from:'stair',to:'pond'},
 {id:'pond',curve:[spurStart,[spurStart[0]-5,spurStart[1]],[POND_WALK_END.x+POND_WALK_IN.x*5,POND_WALK_END.z+POND_WALK_IN.z*5],[POND_WALK_END.x,POND_WALK_END.z]],from:'trail',to:'pond'},
];
/* stadium-fix13 (first-load JS): lag_stadium2's trail changes (the shuttle's footpaths, the moved apron's walks, the west trail) from stadium2Land */
if(S2W)S2W.s2ParkTrails(PARK_TRAILS as Trail[],BOWL_APRON,S2W);
/** The trails' curves (the older name; the map and tests read either). */
export const PARK_PATHS:readonly Curve[]=PARK_TRAILS.map(t=>t.curve);
/** Groves: where the park's trees cluster (centre, radius); a few more trees stand alone between them. */
export const PARK_GROVES:readonly [number,number,number][]=[[-255,-185,30],[-160,-175,28],[-110,-120,22],[-290,-110,24],[-295,10,22],[-250,95,26],[-190,100,22],[-110,100,20],[-120,40,18],[-150,-80,16],[-280,-60,16]];
/** The LILY POND sign (Nov 13 2026, owner: it stood on the sandy path): on the grass verge north of the pond walk, facing walkers
 *  coming from the trail (east, rotation π/2), clear of the walk, the rim and the water. */
export const POND_SIGN={x:-110,z:80,rotation:Math.PI/2} as const;// Nov 13 2026: 6 m east (the bigger pond's rim reached x -116)
/** Signs that trees keep clear of: STADIUM PARK, LILY POND (westPark.ts's trees and the stadium orchards, stadiumOrchard.ts). */
export const PARK_SIGNS:readonly (readonly [number,number])[]=[[-114,30],[POND_SIGN.x,POND_SIGN.z]];
/** The pond's two benches, on the rim verge looking over the water (bearings in degrees, the pondEdge angle). */
export const POND_BENCH_BEARINGS=[150,35] as const;
export const POND_BENCHES:readonly P[]=POND_BENCH_BEARINGS.map(a=>{const p=pondEdge(a*Math.PI/180,POND_RIM+1.8);return [p.x,p.z] as P;});

const curveLength=(c:Curve)=>{let l=0,p=c[0];for(let i=1;i<=32;i++){const q=bezier(c,i/32);l+=Math.hypot(q[0]-p[0],q[1]-p[1]);p=q;}return l;};
/** A trail as a polyline, one point every ~1.2 m (smooth at the follow camera's distance; the map draws the same points). */
export const pathPoints=(curve:Curve,n=Math.max(12,Math.ceil(curveLength(curve)/1.2)))=>Array.from({length:n+1},(_,i)=>bezier(curve,i/n));
/** Elevation (Nov 26 2026, ships ON): the west terrace's retaining wall stands across the west trail's curve, so with the terrace the
 *  trail comes down the West station stair (westElevation.ts WEST_STAIRS 'station' is laid on `z`; its flight runs x -285 to -294):
 *  straight along the flight's axis from the ring walk (x0), a turn that starts on the lowest treads (bend; `lead` / `meet` are the
 *  join's handles) and the curve itself from t = `rejoin` on, unchanged, so the beach end and the level crossing (trainTrack.ts
 *  'park-west-trail', t ~0.69) stay where they were; the turn is no sharper than the 9° per 1.2 m rule, the centre line keeps
 *  2.01 m of the flight's 2.25 m slack on the treads, 2.3 m off the station building (x -303..-293, z -36..-20). ONE route: the ribbon (westPark.ts), the map, onWalkPath (footsteps, props and
 *  trees keep off it), the lamps along it and the tests all read trailPoints(). `?elev=0`: the curve alone, exactly as before. */
export const WEST_STAIR_TRAIL={x0:-275,z:-18.5,bend:-289,lead:8,meet:12,rejoin:.62} as const;
const lerpP=(a:P,b:P,t:number):P=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
/** The part of a cubic from t on (de Casteljau): the same points, so the rejoined tail is the old curve exactly. */
const curveFrom=([a,b,c,d]:Curve,t:number):Curve=>{const ab=lerpP(a,b,t),bc=lerpP(b,c,t),cd=lerpP(c,d,t),e=lerpP(ab,bc,t),f=lerpP(bc,cd,t);return [lerpP(e,f,t),f,cd,d];};
function westStairLegs(c:Curve):readonly Curve[]{
 const W=WEST_STAIR_TRAIL,tail=curveFrom(c,W.rejoin),[m,h]=tail,tx=h[0]-m[0],tz=h[1]-m[1],l=Math.hypot(tx,tz),dx=W.bend-W.x0;
 return [[[W.x0,W.z],[W.x0+dx/3,W.z],[W.x0+dx*2/3,W.z],[W.bend,W.z]],[[W.bend,W.z],[W.bend-W.lead,W.z],[m[0]-tx/l*W.meet,m[1]-tz/l*W.meet],m],tail];
}
/** A trail's route as cubic legs end to end: its curve, or (elevation on) the west trail's stair route. */
export const trailLegs=(t:Trail):readonly Curve[]=>elevationOn()&&t.id==='west'&&!S2W?westStairLegs(t.curve):[t.curve];
/** A trail as drawn, mapped and walked: its legs' points end to end (one point every ~1.2 m). */
export const trailPoints=(t:Trail):P[]=>{const pts=trailLegs(t).flatMap((c,i)=>i?pathPoints(c).slice(1):pathPoints(c));
 /* stadium-join (lag_stadium2): no trail runs through the new bowl (the old ring walk is gone): each ends at the stadium's wall */
 return S2W?S2W.s2TrailCut(pts):pts;};
/** The ring as a closed polyline (first point repeated last), 16 points per rounded corner. */
export const ringPoints=()=>{const {x,z,w,d,r}=BOWL_RING,a=w/2-r,b=d/2-r,pts:P[]=[];
 for(const [cx,cz,a0] of [[a,b,0],[-a,b,Math.PI/2],[-a,-b,Math.PI],[a,-b,Math.PI*1.5]] as const)for(let i=0;i<=16;i++){const t=a0+i/16*Math.PI/2;pts.push([x+cx+Math.cos(t)*r,z+cz+Math.sin(t)*r]);}
 pts.push(pts[0]);return pts;};
/* X3-load (N3, Dec 15 2026): segDistance ran ~250k times (ON build; 7 trails x the same points) at load: tree / lamp / border / prop
 * placement (228 ms self on a desktop CPU in the page profile). A polyline asked about a 2nd time gets a box tree over its segments
 * (runs of SEG_LEAF); boxes farther than the best so far are skipped, the nearer child first, and Math.hypot runs only where it can win.
 * Same expressions on the same doubles: the result is BIT-IDENTICAL to the plain loop (tests/x3-segdistance.cjs: every real call of the
 * ON + OFF builds + dense grids). SEG_FAST=false = the plain loop. */
const SEG_FAST=true,SEG_LEAF=4,SEG_EPS=1e-6;type SegIx={len:number;s:Float64Array;b:Float64Array;r:Int32Array}|null;const segIx=new WeakMap<readonly P[],SegIx>();let segStack=new Int32Array(64);
const segPlain=(x:number,z:number,pts:readonly P[])=>{let best=Infinity;for(let i=0;i<pts.length-1;i++){const [ax,az]=pts[i],[bx,bz]=pts[i+1],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(x-ax-t*dx,z-az-t*dz));}return best;};
function segIndex(pts:readonly P[]):SegIx{let ix=segIx.get(pts);if(ix!==undefined&&(!ix||ix.len===pts.length))return ix?ix:(segIx.set(pts,ix=segBuild(pts)),ix);segIx.set(pts,null);return null;}
function segBuild(pts:readonly P[]):SegIx{const n=pts.length-1,s=new Float64Array(n*5),N=2*n+1,b=new Float64Array(N*4),r=new Int32Array(N*4);let c=0;
 for(let i=0;i<n;i++){const [ax,az]=pts[i],[bx,bz]=pts[i+1],dx=bx-ax,dz=bz-az,k=i*5;s[k]=ax;s[k+1]=az;s[k+2]=dx;s[k+3]=dz;s[k+4]=dx*dx+dz*dz||1;}
 const node=(lo:number,hi:number):number=>{const id=c++,q=id*4;r[q]=lo;r[q+1]=hi;let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(let i=lo;i<=hi;i++){const [x,z]=pts[i];x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
  b[q]=x0;b[q+1]=z0;b[q+2]=x1;b[q+3]=z1;if(hi-lo<=SEG_LEAF){r[q+2]=r[q+3]=-1;}else{const m=(lo+hi)>>1;r[q+2]=node(lo,m);r[q+3]=node(m,hi);}return id;};
 node(0,n);return {len:pts.length,s,b,r};}
/** Squared distance from (x,z) to box q of b (0 inside). */
const boxD2=(b:Float64Array,q:number,x:number,z:number)=>{const ex=Math.max(0,b[q]-x,x-b[q+2]),ez=Math.max(0,b[q+1]-z,z-b[q+3]);return ex*ex+ez*ez;};
export const segDistance=(x:number,z:number,pts:readonly P[])=>{const ix=SEG_FAST&&pts.length>SEG_LEAF+1?segIndex(pts):null;if(!ix)return segPlain(x,z,pts);
 const {s,b,r}=ix;let best=Infinity,sp=0;if(segStack.length<r.length)segStack=new Int32Array(r.length);const st=segStack;st[sp++]=0;
 while(sp){const q=st[--sp]*4;let lim=best+SEG_EPS;if(boxD2(b,q,x,z)>lim*lim)continue;const L=r[q+2];
  if(L<0){for(let i=r[q],i1=r[q+1];i<i1;i++){const k=i*5,ax=s[k],az=s[k+1],dx=s[k+2],dz=s[k+3],t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/s[k+4])),ex=x-ax-t*dx,ez=z-az-t*dz;lim=best+SEG_EPS;
   if(ex*ex+ez*ez<=lim*lim)best=Math.min(best,Math.hypot(ex,ez));}continue;}
  const R=r[q+3];if(boxD2(b,L*4,x,z)<=boxD2(b,R*4,x,z)){st[sp++]=R;st[sp++]=L;}else{st[sp++]=L;st[sp++]=R;}}
 return best;};
/** segDistance(x,z,pts)<lim, with a whole-line box early-out (exact: the box is never farther than the line). */
const segNear=(x:number,z:number,pts:readonly P[],lim:number)=>{const ix=SEG_FAST&&pts.length>SEG_LEAF+1?segIx.get(pts):null;if(ix&&ix.len===pts.length){const m=lim+SEG_EPS;if(boxD2(ix.b,0,x,z)>m*m)return false;}return segDistance(x,z,pts)<lim;};
/** Every park path as a polyline (the trails, then the bowl's ring): the world's ribbons and the map draw these same points. */
export const parkPathLines=()=>[...PARK_TRAILS.map(trailPoints),...(S2W?[]:[ringPoints()])/* stadium-join: no old ring walk with lag_stadium2 */];
/** Inside the bowl's footprint (+ margin)? */
export const inStadiumFootprint=(x:number,z:number,margin=0)=>Math.abs(x-STADIUM.x)<STADIUM.bowlW/2+margin&&Math.abs(z-STADIUM.z)<STADIUM.bowlL/2+margin;
const inPoly=(poly:readonly {x:number;z:number}[],x:number,z:number)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)c=!c;}return c;};
/** On the island's lawn (not the beach sand)? */
export const onGrass=(x:number,z:number)=>inPoly(INTERIOR_GRASS,x,z);
let grassRing:P[]|null=null;
/** Distance (m) to the lawn's edge (the grass / sand line), either side of it. */
export const grassEdgeDistance=(x:number,z:number)=>{grassRing??=[...INTERIOR_GRASS.map(p=>[p.x,p.z] as P),[INTERIOR_GRASS[0].x,INTERIOR_GRASS[0].z]];return segDistance(x,z,grassRing);};
/** On the beach: land, off the lawn (the dry sand between the grass edge and the waterline). */
export const onBeach=(x:number,z:number)=>onIsland(x,z)&&!onGrass(x,z)&&distanceToShore(x,z)>=2;
let lines:P[][]|null=null,linesElev=false;
/** On a walk path: the bowl's apron, a trail, the ring path or the pond's stone rim (+ margin m), the plaza itself not included.
 *  The "no props on paths" check (tests/west-stadium.cjs) is built on this; a prop's half size goes in `margin`. */
export function onWalkPath(x:number,z:number,margin=0){
 if(onApron(x,z,margin))return true;
 const q=pondQ(x,z,POND_RIM+margin);if(q<1&&!inPond(x,z,-margin))return true;
 if(!lines||linesElev!==elevationOn()){lines=parkPathLines();linesElev=elevationOn();}for(const l of lines)if(segNear(x,z,l,TRAIL_WIDTH/2+margin))return true;return false;
}
/** On any park paving (the plaza or a walk path)? */
export function onParkPaving(x:number,z:number,margin=0){
 if(x>STADIUM_PLAZA.minX-margin&&x<STADIUM_PLAZA.maxX+margin&&z>STADIUM_PLAZA.minZ-margin&&z<STADIUM_PLAZA.maxZ+margin)return true;
 const R=PLAZA_ROAD;if(R&&x>R.minX-margin&&x<R.maxX+margin&&z>R.minZ-margin&&z<R.maxZ+margin)return true;
 return onWalkPath(x,z,margin);
}
/** How far a trail's paving point is past the lawn's edge onto the sand (m, 0 on the lawn): the blend runs on this. */
export function trailBeachRun(pts:readonly P[]){let s=0,out:number[]=[],start=-1;for(let i=0;i<pts.length;i++){if(i)s+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);if(start<0&&!onGrass(pts[i][0],pts[i][1]))start=s;out.push(start<0?0:s-start);}return out;}

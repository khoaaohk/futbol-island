/**
 * The STADIUM SHUTTLE's line (stage 1, Dec 11 2026; design: _recovery-nov20/stadium/RAIL-STUDY-DEC11.md; owner: "add a new train track to
 * cut through the plaza ... the track should take over the path ... this could be a shuttle service"). A short single-track line laid on
 * the two old park trails east of the stadium (westParkLayout PARK_TRAILS 'north-east' / 'south-east' as they were), straight through
 * the plaza on x -106, three stops (platforms on the WEST side), one level crossing on the plaza's axis (z -53.5, the Main Entrance's),
 * and a footpath 6.5 m east of the track for the whole length (the two trails' new curves).
 *
 * PURE DATA, NO IMPORTS (like trainTrack.ts): re-exported by ../stadium2Land.ts (the switch-on lazy chunk), so every island module reads
 * it through the handed-over global `__fiStadium2Land` and the default page carries none of it. NOT part of the Island Line's single
 * TRACK (trainTrack.ts): nothing that walks the loop (s along one closed line, the 360 s timetable, crossings, rider codes) sees it.
 * Stage 2's tram runs on shuttleAt(s) between the buffers (s 0 = north buffer, s grows southward); its stops are SHUTTLE_STOPS[].s0..s1
 * and the crossing it closes is SHUTTLE_CROSSING.s0..s1.
 *
 * Convention: metres, +x east, -x WEST, +z SOUTH.
 */
type C4=readonly [readonly [number,number],readonly [number,number],readonly [number,number],readonly [number,number]];
type Curve=[[number,number],[number,number],[number,number],[number,number]];
const bz=(c:C4,t:number):[number,number]=>{const u=1-t,a=u*u*u,b=3*u*u*t,d=3*u*t*t,e=t*t*t;return [a*c[0][0]+b*c[1][0]+d*c[2][0]+e*c[3][0],a*c[0][1]+b*c[1][1]+d*c[2][1]+e*c[3][1]];};
/** The old park trails' curves (switch OFF's PARK_TRAILS 'north-east' and 'south-east'): the track's centre line follows them. */
export const SHUTTLE_TRAIL_N:C4=[[-106,-51.5],[-106,-100],[-100,-150],[-99,-193]];
export const SHUTTLE_TRAIL_S:C4=[[-106,-8.5],[-106,40],[-100,78],[-99,128]];
/** The buffer stops' z (north on the sand inside the main loop, 14.5 m short of it; south 4 m short of the pond walk). */
export const SHUTTLE_BUFFER_Z={north:-190,south:80} as const;
/** Track table spacing (m). */
export const SHUTTLE_DS=2;
/** The plaza the track crosses with the switch on (westParkLayout STADIUM_PLAZA: the Main Entrance axis z -53.5 +- 22, x -140..-74;
 *  pinned by tests/stadium2-shuttle.cjs): the track is laid flush in the paving here (no ballast), the footpath IS the paving. */
export const SHUTTLE_PLAZA={minZ:-75.5,maxZ:-31.5,axisZ:-53.5} as const;
/** The level crossing: 16 m of flush deck on the plaza axis (Stadium Road's line from the town to the Main Entrance). */
export const SHUTTLE_XING_Z={z0:-61.5,z1:-45.5} as const;
/** The footpath's centre, east of the track (m), and its width (the park's one trail width: westParkLayout TRAIL_WIDTH). */
export const SHUTTLE_FOOT_OFFSET=6.5,SHUTTLE_FOOT_WIDTH=4.5;
/** Platforms: 16 m long, 3 m deep, the near edge 1.45 m off the centre line (the Island Line's STATION_PLATFORM_V0), WEST side,
 *  top y 0.55 above the ground (STATION_PLATFORM_Y). */
export const SHUTTLE_PLATFORM={len:14,depth:2.2,v0:3.05,y:.22} as const;
/** stadium-shuttle2 (owner Dec 12 2026: "the stadium shuttle shouldn't use tracks. it's like a little road. two way. for two shuttles"):
 *  the road's half width (6 m: two 3 m lanes) and each lane's centre off the centre line (keep RIGHT like the island's traffic:
 *  southbound = the WEST lane -lane, northbound = the EAST lane +lane). The stops above are bus-stop pads (kerb 0.22 m, ramps) on the
 *  WEST side, the southbound bays; the Stadium also has a northbound bay on the EAST side (the plaza paving: SHUTTLE_EAST_STOP). */
export const SHUTTLE_ROAD={half:3,lane:1.5} as const;
/** The Stadium's east waiting place (v metres east of the centre line: from the kerb to the shelter's back). */
export const SHUTTLE_EAST_STOP={v0:3,v1:8.6,back:7.9} as const;
/** Paved links from the two end stops toward the Island Line (where the "rail-stops" job puts a main-line platform): from, to (x, z),
 *  width, the "STADIUM SHUTTLE" sign's place and the way it faces (toward the train). North: the main loop runs at z -204.7 (heading
 *  west) 15 m north of the road's end. South: it runs at ~(-90, 112) heading ENE, ~30 m south-east of the road's end. */
export const SHUTTLE_LINKS:readonly {from:readonly [number,number];to:readonly [number,number];width:number;sign:readonly [number,number];face:readonly [number,number];step?:number}[]=[
 {from:[-103.9,-185],to:[-103.9,-199.1],width:3,sign:[-88.6,-196.6]/* WEEK-W4 (service on: the link at x -103.9 had it at (-107.2,-197.5)): with the service off the sign stands beside the halt path (roadLink.ts RL_HALT_PATH: the footpath arrives in the gap between the shelter and the lamp), where a rider stepping off the platform meets it (it stood 15 m west of any path) */,face:[0,-1],step:.55/* merge-a: the halt's platform top over the ground: a half-height step at the link's end */},
 {from:[-101.3,80.5],to:[-97.6,88.3],width:3,sign:[-105.5,108.2],face:[-.99,.13]}];
/* merge-a (Dec 12 2026, the "rail-stops" platforms as built: stadium2/railStops.ts S2_HALTS, back edge v 5.45 off the line): ONE link + ONE
 * sign at each end. North: to the Kick-about Sands halt's back edge (z -198.78 at x -103.9; the strip tucks 0.3 m under it), the sign
 * beside the link on the ground just off the platform (it stood ON the platform, legs sunk 0.55 m), facing the platform.
 * South: the Lily Pond halt was built WEST of the trail crossing (s 1100, not east at ~915). The straight line road end -> platform is
 * blocked by the pond's picnic set + benches (-105..-107, 91-95); the footpath (SHUTTLE_FOOT_BEACH) already runs from the pond walk's
 * junction (-94.2, 89.7) to the crossing, so the walk is: road end -> this 8.6 m link onto the pond walk by the junction -> the footpath
 * south -> rail-stops' 11 m link (S2_RAIL_LINKS[0]) off the platform's east end. The old link to (-91.5, 105.5) ended in the grass
 * east of the footpath (a stub) and rail-stops' 8 m second leg to it are gone. The sign stands where that rail link leaves the
 * platform end, beside it, facing a rider walking off the platform (east). */
/** Clear distance from the centre line kept free of props, trees and colliders (= trainLayout TRACK_CLEAR). */
export const SHUTTLE_CLEAR=3.4;
export type ShuttleStopId='sands'|'stadium'|'pond';
type StopDef={id:ShuttleStopId;name:string;z0:number;z1:number};
const STOP_DEFS:readonly StopDef[]=[{id:'sands',name:'Kick-about Sands',z0:-185,z1:-171},{id:'stadium',name:'Stadium',z0:-77,z1:-63},{id:'pond',name:'Lily Pond',z0:61,z1:75}];
/** The line's player-facing name. */
export const SHUTTLE_NAME='Stadium Shuttle';
/** ROUND4-Q10 (owner Dec 13 2026: "would it be easier to remove the buses and just connect the roads? no additional lanes added" ->
 *  "use existing and tweak it"): ONE switch for the whole bus service: the two shuttles and their riding / boarding / timetable
 *  (shuttleRide.ts is never imported), the stops (pads, shelters, benches, lamps, boards, the bay boxes, the east waiting place), the hedges,
 *  the map's stop pins / travel pin / line name and the halts' "Stadium Shuttle" boards. The DATA stays (the line is the road's centre
 *  line) so the service can come back: true = the Dec 12 shuttle exactly. Off: the road is an island street joined to the town
 *  (roadLink.ts). Mirrored in shuttleFirst.ts (pinned equal by tests/stadium2-shuttle-first.cjs). */
export const S2_SHUTTLE_ON=false;
/** The two links to the town on the map (roadLink.ts RL_MAP, pinned equal by tests/stadium2-road-joins.cjs). */
export const SHUTTLE_LINK_MAP=['-103.3,-159 -45,-159','-104.6,74 -45,74 -45,65'] as const;

// ---- the centre line: north buffer -> trail N (reversed) -> straight x -106 through the plaza -> trail S -> south buffer ----
const tAtZ=(c:C4,z:number)=>{let lo=0,hi=1;const up=c[3][1]>c[0][1];for(let k=0;k<50;k++){const m=(lo+hi)/2;if((bz(c,m)[1]<z)===up)lo=m;else hi=m;}return (lo+hi)/2;};
const dense:[number,number][]=(()=>{const out:[number,number][]=[],tn=tAtZ(SHUTTLE_TRAIL_N,SHUTTLE_BUFFER_Z.north),ts=tAtZ(SHUTTLE_TRAIL_S,SHUTTLE_BUFFER_Z.south),K=400;
 for(let i=0;i<=K;i++)out.push(bz(SHUTTLE_TRAIL_N,tn*(1-i/K)));
 const z0=SHUTTLE_TRAIL_N[0][1],z1=SHUTTLE_TRAIL_S[0][1];for(let z=z0+.5;z<z1;z+=.5)out.push([-106,z]);
 for(let i=0;i<=K;i++)out.push(bz(SHUTTLE_TRAIL_S,ts*i/K));return out;})();
/** The track table: one row every SHUTTLE_DS m from the north buffer (s 0) to the south buffer (s = length); unit tangent southward. */
export const SHUTTLE=(()=>{const cum=[0];for(let i=1;i<dense.length;i++)cum.push(cum[i-1]+Math.hypot(dense[i][0]-dense[i-1][0],dense[i][1]-dense[i-1][1]));
 const L=cum[cum.length-1],n=Math.round(L/SHUTTLE_DS),ds=L/n,x=new Float64Array(n+1),z=new Float64Array(n+1),tx=new Float64Array(n+1),tz=new Float64Array(n+1);let j=0;
 for(let i=0;i<=n;i++){const s=i*ds;while(j<cum.length-2&&cum[j+1]<s)j++;const f=(s-cum[j])/((cum[j+1]-cum[j])||1);x[i]=dense[j][0]+(dense[j+1][0]-dense[j][0])*f;z[i]=dense[j][1]+(dense[j+1][1]-dense[j][1])*f;}
 for(let i=0;i<=n;i++){const a=Math.max(0,i-1),b=Math.min(n,i+1),dx=x[b]-x[a],dz=z[b]-z[a],l=Math.hypot(dx,dz)||1;tx[i]=dx/l;tz[i]=dz/l;}
 return {n,ds,length:L,x,z,tx,tz};})();
export type ShuttlePoint={x:number;z:number;tx:number;tz:number};
/** Point + unit tangent (southward) at distance s (clamped to the buffers). Stage 2: the tram's position = shuttleAt(its s). */
export function shuttleAt(s:number,out:ShuttlePoint={x:0,z:0,tx:0,tz:1}):ShuttlePoint{const T=SHUTTLE,u=Math.max(0,Math.min(T.length,s))/T.ds,i=Math.min(T.n-1,Math.floor(u)),f=u-i;
 out.x=T.x[i]+(T.x[i+1]-T.x[i])*f;out.z=T.z[i]+(T.z[i+1]-T.z[i])*f;const ax=T.tx[i]+(T.tx[i+1]-T.tx[i])*f,az=T.tz[i]+(T.tz[i+1]-T.tz[i])*f,l=Math.hypot(ax,az)||1;out.tx=ax/l;out.tz=az/l;return out;}
/** The s where the line crosses world z (the line runs monotonically north -> south). */
export function shuttleSAtZ(z:number):number{const T=SHUTTLE;if(z<=T.z[0])return 0;if(z>=T.z[T.n])return T.length;let lo=0,hi=T.n;while(hi-lo>1){const m=(lo+hi)>>1;if(T.z[m]<=z)lo=m;else hi=m;}return (lo+(z-T.z[lo])/((T.z[hi]-T.z[lo])||1))*T.ds;}
/** Nearest point of the line within maxD m of (x, z): s, distance, side (+1 = EAST of the line, -1 = west), or null. Cheap: a box test,
 *  then a handful of rows around the same z. */
export function shuttleNearest(x:number,z:number,maxD:number):{s:number;d:number;side:1|-1}|null{
 const T=SHUTTLE;if(x<-106.5-maxD||x>-98.9+maxD||z<T.z[0]-maxD||z>T.z[T.n]+maxD)return null;
 const c=Math.round(shuttleSAtZ(z)/T.ds),r=Math.ceil(maxD/T.ds)+1;let best=Infinity,bs=0,side:1|-1=1;
 for(let i=Math.max(0,c-r);i<Math.min(T.n,c+r);i++){const ax=T.x[i],az=T.z[i],dx=T.x[i+1]-ax,dz=T.z[i+1]-az,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l2)),px=ax+dx*t,pz=az+dz*t,d=Math.hypot(x-px,z-pz);
  if(d<best){best=d;bs=(i+t)*T.ds;side=(dx*(z-az)-dz*(x-ax))>0?-1:1;/* tangent south (0,1): a point east (+x) gives dx*dz.. < 0 */}}
 return best<=maxD?{s:bs,d:best,side}:null;}
/** The three stops (north -> south): s0..s1 = the platform along the line (the tram stops with its middle at sMid). */
export const SHUTTLE_STOPS=STOP_DEFS.map(d=>{const s0=shuttleSAtZ(d.z0),s1=shuttleSAtZ(d.z1);return {...d,s0,s1,sMid:(s0+s1)/2,side:-1 as const};});
/** The level crossing's span along the line (stage 2: the tram closes it) and in z. */
export const SHUTTLE_XING={...SHUTTLE_XING_Z,s0:shuttleSAtZ(SHUTTLE_XING_Z.z0),s1:shuttleSAtZ(SHUTTLE_XING_Z.z1),width:SHUTTLE_XING_Z.z1-SHUTTLE_XING_Z.z0};
/** The plaza stretch along the line (track flush in the paving). */
export const SHUTTLE_PLAZA_S={s0:shuttleSAtZ(SHUTTLE_PLAZA.minZ),s1:shuttleSAtZ(SHUTTLE_PLAZA.maxZ)};
/** Point `v` m to the side of the line at s (+v = EAST: the footpath side; -v = WEST: the platforms). */
export function shuttleSide(s:number,v:number):{x:number;z:number}{const p=shuttleAt(s);return {x:p.x+p.tz*v,z:p.z-p.tx*v};}
/** Map travel "Stadium station": on the Stadium platform's middle, facing WEST across the plaza toward the Main Entrance. */
export const SHUTTLE_ARRIVAL=(()=>{const st=SHUTTLE_STOPS[1],p=shuttleSide(st.sMid,-(SHUTTLE_PLATFORM.v0+SHUTTLE_PLATFORM.depth/2));return {x:p.x,z:p.z,yaw:-Math.PI/2};})();

// ---- the footpath: the trails' new curves (westParkLayout PARK_TRAILS with the switch on keep their ids, so the walker NPCs, lamps
// and the map follow): the old curves moved SHUTTLE_FOOT_OFFSET m east (the line drifts < 7 deg from north: the gap stays 6.45-6.5 m),
// cut where they leave the plaza; the south one ends past the south buffer and a short stub carries on to the Island Line's existing
// 'park-south-east-trail' crossing (z 114.87) and the beach on the OLD trail's own curve. ----
const sub=(c:C4,t0:number):Curve=>{const L=(a:readonly number[],b:readonly number[],t:number):[number,number]=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 const [a,b,cc,d]=c,ab=L(a,b,t0),bc=L(b,cc,t0),cd=L(cc,d,t0),e=L(ab,bc,t0),f=L(bc,cd,t0);return [L(e,f,t0),f,[cd[0],cd[1]],[d[0],d[1]]];};
const east=(c:C4):C4=>c.map(p=>[p[0]+SHUTTLE_FOOT_OFFSET,p[1]] as const) as unknown as C4;
const r1=(c:Curve):Curve=>c.map(p=>[Math.round(p[0]*1000)/1000,Math.round(p[1]*1000)/1000]) as Curve;
/** North footpath: from the plaza's north edge to the north beach. */
export const SHUTTLE_FOOT_N:Curve=(()=>{const c=sub(east(SHUTTLE_TRAIL_N),tAtZ(SHUTTLE_TRAIL_N,SHUTTLE_PLAZA.minZ+.5));return r1(c);})();
/** South footpath: from the plaza's south edge, parallel to the line, to z ~90 (past the south buffer, where the pond walk can turn west
 *  round it). One cubic fitted to the true 6.5 m offset of the straight + the old south curve (_recovery-nov20/stadium/shuttle/fit.cjs:
 *  6.41-6.60 m from the centre line all the way to the buffer; pinned by tests/stadium2-shuttle.cjs). */
export const SHUTTLE_FOOT_S:Curve=[[-99.5,SHUTTLE_PLAZA.maxZ-.5],[-99.5,38],[-97.994,29.796],[-94.174,89.674]];
/** From the south footpath's end back onto the old trail's line: through the Island Line's existing 'park-south-east-trail' crossing
 *  (-99.36, 114.87: its deck stays where it is) and on to the beach (the old trail's end). */
export const SHUTTLE_FOOT_BEACH:Curve=[[-94.174,89.674],[-94.3,99],[-99.6,100],[-99,128]];

/** The pond walk's start with the switch on (westParkLayout's spur leaves the south footpath here, past the south buffer, and turns west
 *  4 m+ south of it: it never meets the track). */
export const SHUTTLE_POND_SPUR:[number,number]=[SHUTTLE_FOOT_S[3][0],SHUTTLE_FOOT_S[3][1]];

/** The map: the line as a points string (every 2nd row) and the stops' pins (west of the line, where the platforms are). */
export const SHUTTLE_MAP={points:(()=>{const T=SHUTTLE,o:string[]=[];for(let i=0;i<=T.n;i+=2)o.push(`${Math.round(T.x[i]*10)/10},${Math.round(T.z[i]*10)/10}`);if(T.n%2)o.push(`${Math.round(T.x[T.n]*10)/10},${Math.round(T.z[T.n]*10)/10}`);return o.join(' ');})(),
 pins:SHUTTLE_STOPS.map(st=>{const p=shuttleSide(st.sMid,-7),l=shuttleSide(st.sMid,-24);return {id:st.id,name:st.name,x:p.x,z:p.z,lx:l.x,lz:l.z};}),colour:'#2f9a5a'/* the stadium green */,on:S2_SHUTTLE_ON,links:SHUTTLE_LINK_MAP} as const;

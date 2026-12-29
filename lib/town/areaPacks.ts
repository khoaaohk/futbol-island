/**
 * Island AREA packs: what the camera can see and which packs to fetch next (Dec 1 2026, stage C "areas-c"; PREBUILT-AREAS-PLAN.md).
 * Pure math, no three.js, no DOM. Taken from branch areas-c (64745010) by area-packs (Dec 1 2026): today the bake's arrival sets
 * (scripts/island-area-plan.cjs via scripts/area-node.cjs) and tests/area-packs.cjs use it; the phone-side residency (P5b, not built
 * yet: AREA-PACKS-HANDOFF.md) must use the same functions so the device and the bake agree on what an arrival needs.
 *
 * The play camera never turns (Town.tsx: it looks along (-16,-23,-33), ~32° down, vertical FOV 40, far 500, from ~(+18,+23,+30) of
 * the player). The top edge of the view is ~12° below the horizon, so on flat ground it reaches ~110 m from the camera (~75 m past the
 * player); anything further is above the top of the picture unless the ground there is LOWER than the camera's (the summit looks
 * ~330 m out over the sea). So "what can be seen" is a frustum test on the chunks' bounding spheres, not a radius.
 *
 * R_see (the guarantee): every chunk whose bounding sphere intersects the play camera's frustum (FOV + FOV_PAD, the widest aspect
 * ASPECT_MAX, the real far plane) at the camera's position now OR `lead` seconds ahead along the player's velocity is resident before
 * it is drawn. When the network falls behind anyway (a take-off, a teleport before its tiles are in), `holeDepth` gives the view
 * depth of the nearest missing chunk and the horizon haze is pulled in to it (areaResidency.ts clampHaze): a missing chunk is always
 * inside the sky-coloured haze, never a hole.
 */
export const AREA_CAM={fov:40,near:1,far:500,dir:[-16,-23,-33] as const,walk:{x:18,y:23,z:30},fly:{x:16,y:23,z:33}};
/** Extra vertical FOV (degrees) and the widest aspect the frustum test assumes (a desktop window; phones are narrower). */
export const FOV_PAD=6,ASPECT_MAX=2.4;
/** Chunks this close to the player (horizontal, sphere surface) always count: the camera eases, the player turns and steps back. */
export const NEAR_RING=60;
/** Phase 2 prediction: the camera `LEAD_S` seconds ahead along the velocity. */
export const LEAD_S=4;

export type Vec3=[number,number,number];
export type Pose={at:{x:number;z:number};eye:Vec3;dir:Vec3;fov:number;far:number;aspect:number};
export type AreaChunk={key:string;sphere:[number,number,number,number]};
export type AreaPack={id:string;bytes:number;chunks:string[];tile?:string|null;tb?:[number,number,number,number];bounds?:[number,number,number,number]};

const norm=(v:readonly number[]):Vec3=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];};
const cross=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

/** The play camera's pose for a player at (px, pz) on ground `groundY` (Town.tsx camTarget: walk / fly offsets). */
export function followPose(px:number,pz:number,groundY:number,o:{fly?:boolean;aspect?:number;far?:number;lift?:number}={}):Pose{
 const off=o.fly?AREA_CAM.fly:AREA_CAM.walk;
 return {at:{x:px,z:pz},eye:[px+off.x,groundY+off.y+(o.lift??0),pz+off.z],dir:norm(AREA_CAM.dir),fov:AREA_CAM.fov,far:o.far??AREA_CAM.far,aspect:o.aspect??ASPECT_MAX};
}
/** A pose from a real camera (position + view direction), e.g. Town's camera each frame. */
export function cameraPose(px:number,pz:number,eye:Vec3,dir:Vec3,fov:number,far:number,aspect:number):Pose{return {at:{x:px,z:pz},eye,dir:norm(dir),fov,far,aspect};}

/** Six planes (nx, ny, nz, d; inside = n·p + d >= 0): near, far, left, right, top, bottom. */
export function frustumPlanes(p:Pose,o:{fovPad?:number;aspect?:number}={}):Float64Array{
 const f=p.dir,up0:Vec3=Math.abs(f[1])>.999?[0,0,-1]:[0,1,0],r=norm(cross(f,up0)),u=cross(r,f);
 const half=((p.fov+(o.fovPad??FOV_PAD))/2)*Math.PI/180,tv=Math.tan(half),th=tv*Math.max(p.aspect,o.aspect??0);
 const out=new Float64Array(24),e=p.eye;
 const set=(i:number,n:Vec3)=>{const m=norm(n);out[i*4]=m[0];out[i*4+1]=m[1];out[i*4+2]=m[2];out[i*4+3]=-(m[0]*e[0]+m[1]*e[1]+m[2]*e[2]);};
 set(0,f);// near (at the eye: near 1 m is negligible here)
 out[4]=-f[0];out[5]=-f[1];out[6]=-f[2];out[7]=f[0]*e[0]+f[1]*e[1]+f[2]*e[2]+p.far;// far
 // side planes: normals point inward
 set(2,[f[0]*th+r[0],f[1]*th+r[1],f[2]*th+r[2]]);// left  (n = f*th + r)
 set(3,[f[0]*th-r[0],f[1]*th-r[1],f[2]*th-r[2]]);// right
 set(4,[f[0]*tv-u[0],f[1]*tv-u[1],f[2]*tv-u[2]]);// top
 set(5,[f[0]*tv+u[0],f[1]*tv+u[1],f[2]*tv+u[2]]);// bottom
 return out;
}
export function sphereInFrustum(pl:Float64Array,x:number,y:number,z:number,r:number):boolean{
 for(let i=0;i<24;i+=4)if(pl[i]*x+pl[i+1]*y+pl[i+2]*z+pl[i+3]<-r)return false;return true;
}
/** View-space depth of a sphere's nearest point (what three's fog measures, near enough). */
export function sphereDepth(p:Pose,x:number,y:number,z:number,r:number):number{return (x-p.eye[0])*p.dir[0]+(y-p.eye[1])*p.dir[1]+(z-p.eye[2])*p.dir[2]-r;}
const ringDist=(c:AreaChunk,x:number,z:number)=>Math.hypot(c.sphere[0]-x,c.sphere[2]-z)-c.sphere[3];

/** The chunks a player arriving at `pose` can see: in the frustum (and within R of the player when R is finite), plus every chunk
 *  within NEAR_RING of the player. */
export function arrivalChunks(chunks:readonly AreaChunk[],pose:Pose,o:{R?:number;near?:number;fovPad?:number}={}):Set<string>{
 const pl=frustumPlanes(pose,{fovPad:o.fovPad}),R=o.R??Infinity,near=o.near??NEAR_RING,out=new Set<string>();
 for(const c of chunks){const d=ringDist(c,pose.at.x,pose.at.z),[x,y,z,r]=c.sphere;
  if(d<=near||(d<=R&&sphereInFrustum(pl,x,y,z,r)))out.add(c.key);}
 return out;
}
export function ringChunks(chunks:readonly AreaChunk[],x:number,z:number,R:number):Set<string>{const out=new Set<string>();for(const c of chunks)if(ringDist(c,x,z)<=R)out.add(c.key);return out;}
/** Packs that hold any of `keys`, global packs (no tile) always, in manifest order. */
export function packsFor(packs:readonly AreaPack[],keys:ReadonlySet<string>):string[]{
 return packs.filter(p=>!p.tile||p.chunks.some(k=>keys.has(k))).map(p=>p.id);
}
/** Horizontal distance from (x, z) to a pack's area (its tile, else its chunks' bounds); 0 inside; global packs 0. */
export function packDistance(p:AreaPack,x:number,z:number):number{
 if(!p.tile)return 0;const b=p.tb??p.bounds;if(!b)return 0;
 const dx=Math.max(b[0]-x,0,x-b[2]),dz=Math.max(b[1]-z,0,z-b[3]);return Math.hypot(dx,dz);
}
/**
 * Phase 2 order: the packs not in yet, nearest the player first, where "nearest" is the smaller of the distance from where the player
 * is and from where they will be `lead` seconds ahead (the tile ahead of their velocity wins a tie); packs holding a chunk the view
 * needs NOW (`urgent`) go first of all.
 */
export function phase2Order(packs:readonly AreaPack[],have:ReadonlySet<string>,px:number,pz:number,vx=0,vz=0,o:{lead?:number;urgent?:ReadonlySet<string>}={}):string[]{
 return rankMissing(packs,have,px,pz,vx,vz,o).map(r=>r.p.id);
}
// Keep the pack with its score. A running area plan already has the packs and should never have to index them again.
function rankMissing<T extends AreaPack>(packs:readonly T[],have:ReadonlySet<string>,px:number,pz:number,vx:number,vz:number,
 o:{lead?:number;urgent?:ReadonlySet<string>},pending?:ReadonlySet<string>){
 const lead=o.lead??LEAD_S,fx=px+vx*lead,fz=pz+vz*lead,still=fx===px&&fz===pz;
 const ranked:{p:T;d:number;s:number}[]=[];
 for(const p of packs){
  if(have.has(p.id)||pending?.has(p.id))continue;
  const now=packDistance(p,px,pz),ahead=still?now:packDistance(p,fx,fz),d=Math.min(now,ahead);
  ranked.push({p,d,s:(o.urgent?.has(p.id)?-1e6:0)+d+(ahead<now?-.5:0)});
 }
 return ranked.sort((a,b)=>a.s-b.s||(a.p.id<b.p.id?-1:1));
}
/** Missing chunks (not resident) that intersect the view: their keys. */
export function visibleMissing(missing:Iterable<AreaChunk>,pl:Float64Array):string[]{const out:string[]=[];for(const c of missing){const [x,y,z,r]=c.sphere;if(sphereInFrustum(pl,x,y,z,r))out.push(c.key);}return out;}
/** The view depth of the nearest missing chunk in view (Infinity when none): the haze must be fully opaque by then. */
export function holeDepth(missing:Iterable<AreaChunk>,pose:Pose,pl=frustumPlanes(pose,{fovPad:2})):number{
 let d=Infinity;for(const c of missing){const [x,y,z,r]=c.sphere;if(!sphereInFrustum(pl,x,y,z,r))continue;const k=sphereDepth(pose,x,y,z,r);if(k<d)d=k;}return d;
}
/** Haze range clamped so that it is fully opaque at `hole` (view depth): {near, far} unchanged when the hole is past the far. */
export function clampHazeRange(near:number,far:number,hole:number,band=60):{near:number;far:number}{
 if(!(hole<far))return {near,far};const f=Math.max(8,hole);return {near:Math.min(near,Math.max(1,f-band)),far:f};
}

/**
 * The network model the tests and the measurement use: packs arrive one after another at `mbps` (+ `rttMs` each) and each decode +
 * upload takes `decodeMsPerMB` per MB of raw bytes (serial, one at a time). Returns arrival times (s) by pack id, in `order`.
 */
export function simulateArrivals(order:readonly string[],packs:ReadonlyMap<string,{bytes:number;raw?:number}>,o:{mbps:number;rttMs?:number;decodeMsPerMB?:number;start?:number;parallel?:number}):Map<string,number>{
 const out=new Map<string,number>(),par=Math.max(1,o.parallel??2),lanes=new Array(par).fill(o.start??0);let dec=o.start??0;
 for(const id of order){const p=packs.get(id);if(!p)continue;let k=0;for(let i=1;i<par;i++)if(lanes[i]<lanes[k])k=i;
  // the lanes share the line: each pack's transfer time is bytes / (mbps / lanes busy) ~ bytes * par / mbps when all lanes run
  const t=lanes[k]+(o.rttMs??0)/1000+p.bytes*8/(o.mbps*1e6)*par;lanes[k]=t;dec=Math.max(dec,t)+((p.raw??p.bytes*8)/1048576)*(o.decodeMsPerMB??0)/1000;out.set(id,dec);}
 return out;
}

// ---- P5b (area-load, Dec 1 2026): the device side. Arrival choice, the phase-1 manifest view and the residency plan (pure). -------
/** A baked arrival point's set (manifest v3 `arrival`). */
export type ArrivalSet={x:number;z:number;packs:string[];bytes:number;raw:number;arr?:number};
/** The manifest fields the device side reads (islandPacks.ts IslandManifest has them all). */
export type AreaPackEntry={id:string;bytes:number;raw:number;chunks:string[];area?:string;tb?:[number,number,number,number]|null;bounds?:[number,number,number,number];arr?:number};
export type AreaManifestLike={packs:AreaPackEntry[];bytes:number;raw:number;arrival?:Record<string,ArrivalSet>;layout?:string};
/** A resume point within this of a baked arrival point uses that point's set; further away the set is computed (packsByRule). */
export const ARRIVAL_SNAP_M=60;
/** packsByRule: box distance slack for the near ring (a chunk's bounding sphere reaches up to ~40 m past its box). */
export const RULE_MARGIN=40;
/** Residency distances (PREBUILT-AREAS-PLAN.md): fill request radius, release radius, the ring never released, the near budget.
 *  NEAR_BUDGET counts a pack's unpacked bytes (manifest `arr`), not what the phone holds. 90 MB since Dec 29 2026, 100 before: the street fronts, the
 *  lawns and the roof things now arrive with equal corners joined, so the same tile counts for less, and 100 would have let a phone hold more than
 *  before. Owner's rule: rather load a pack again than hold memory. Not lower: in fast flight pieces of the ring would be missing longer than before
 *  (12 flights in all: 4.0 s before; 2.6 at 94, 3.7 at 90, 5.3 at 88, 6.5 at 86). The middle of town needs more than this by itself (95 MB counted). */
export const FILL_R=220,RELEASE_R=260,KEEP_R=150,NEAR_BUDGET=90*1048576;
/** Default spawn (Town.tsx INITIAL_SPAWN; the bake's `spawn` arrival point). */
export const SPAWN_POINT={x:103,z:-20};
/** Manifest pack entry -> the AreaPack the maths takes (tile = null for global packs). */
export function areaPack(p:AreaPackEntry):AreaPack{return {id:p.id,bytes:p.bytes,chunks:p.chunks,tile:!p.area||p.area==='global'?null:p.area,tb:p.tb??undefined,bounds:p.bounds};}
/** The arrival set by RULE from the manifest's tile boxes (no chunk data needed, e.g. on the title): global packs, every pack whose
 *  box is within `nearR` of the player, and every pack whose box (as a sphere around ground level) is in the walk camera's padded
 *  frustum within `far`. A superset of the chunk rule (a box holds its chunks), in manifest order. */
export function packsByRule(m:AreaManifestLike,x:number,z:number,o:{groundY?:number;nearR?:number;far?:number}={}):string[]{
 const g=o.groundY??0,nearR=o.nearR??150,far=o.far??500,pose=followPose(x,z,g,{far}),pl=frustumPlanes(pose);
 return m.packs.filter(p=>{const a0=areaPack(p);if(!a0.tile)return true;
  // the union of the tile box and the chunks' real boxes (a chunk keyed in a tile may reach past its edge)
  const t=a0.tb,c=a0.bounds,b:[number,number,number,number]|undefined=t&&c?[Math.min(t[0],c[0]),Math.min(t[1],c[1]),Math.max(t[2],c[2]),Math.max(t[3],c[3])]:t??c;
  if(!b)return true;/* lastspot2: a short reach (FILL_R, a resume) requires only packs whose TILE box is within it, the residency's fill rule (planResidency packDistance): a phone's visit there fetches + caches every one (harbour t0_2: a chunk reaching 60 m past its tile) */if(far<AREA_CAM.far&&packDistance(a0,x,z)>far)return false;const d=packDistance({...a0,tb:b},x,z);if(d<=nearR+RULE_MARGIN)return true;/* the chunk rule measures to bounding SPHERES (wider than boxes) */if(d>far)return false;const cx=(b[0]+b[2])/2,cz=(b[1]+b[3])/2,r=Math.hypot(b[2]-b[0],b[3]-b[1])/2+20;
  // no heights in the manifest: the box is tested at ground level and 40 / 120 m up (towers, the summit's slopes over the ground)
  return sphereInFrustum(pl,cx,g+10,cz,r)||sphereInFrustum(pl,cx,g+40,cz,r)||sphereInFrustum(pl,cx,g+120,cz,r);}).map(p=>p.id);
}
/** Which packs a player appearing at (x, z) needs before the first picture: the nearest baked arrival point within ARRIVAL_SNAP_M
 *  (its set, global packs included), else the rule. The rule's camera reach is FILL_R (lastspot2, Dec 7 2026): the residency's own
 *  urgent set (keep ring + the walk camera's view within FILL_R, areaResidency.ts urgentPacks), not 500 m, and (view packs) only within FILL_R
 *  of the player by tile box, the residency's fill rule: a phone (low-memory residency) never fetched the far view tiles (West Beach
 *  t-4_-2 at ~300 m, Summit t5_-2 at ~250 m), so those resumes always missed on iPhone WebKit. View packs past FILL_R stream after frame 0. `name` = the baked point used (null = computed). Packs in manifest order. */
export function pickArrival(m:AreaManifestLike,x:number,z:number,o:{groundY?:number;far?:number}={}):{name:string|null;packs:string[]}{
 let best:string|null=null,bd=Infinity;for(const [k,a] of Object.entries(m.arrival??{})){const d=Math.hypot(a.x-x,a.z-z);if(d<bd){bd=d;best=k;}}
 if(best&&bd<=ARRIVAL_SNAP_M){const want=new Set(m.arrival![best].packs);for(const p of m.packs)if(p.area==='global')want.add(p.id);return {name:best,packs:m.packs.filter(p=>want.has(p.id)).map(p=>p.id)};}
 return {name:null,packs:packsByRule(m,x,z,{far:FILL_R,...o})};
}
/** The phase-1 view of a manifest: the same object shape with only `ids` (bytes / raw re-summed) and `full` = the whole manifest
 *  (the Cache Storage clean-up and phase 2 read it). Everything that prices or streams "the island" (title prefetch, the network
 *  choice, the water fill, the stream) then sees only the arrival set. */
export function arrivalView<M extends AreaManifestLike>(m:M,ids:readonly string[],point:string|null):M&{full:M;areaPoint:string|null}{
 const want=new Set(ids),packs=m.packs.filter(p=>want.has(p.id));
 return {...m,packs,bytes:packs.reduce((s,p)=>s+p.bytes,0),raw:packs.reduce((s,p)=>s+p.raw,0),full:m,areaPoint:point};
}
/** Travel destinations (Town.tsx go()) -> their baked arrival point. */
export function travelArrivalPoint(to:string):string|null{
 if(to.startsWith('station-'))return 'st-'+to.slice(8);
 if(to==='store')return 'map-square';if(to==='summit')return 'st-summit';
 return ['square','coaches','cay','museum','shop','stadium'].includes(to)?'map-'+to:null;
}
export type ResidencyInput={packs:readonly (AreaPack&{arr?:number})[];resident:ReadonlySet<string>;pending:ReadonlySet<string>;
 px:number;pz:number;vx?:number;vz?:number;lead?:number;
 /** extra radius (flying: 0.5 x height) added to the fill / release radii */extraR?:number;
 /** other places that must be resident: extra viewers (big screen, easel), a travel hold; r = their own radius */points?:readonly {x:number;z:number;r:number}[];
 /** packs the view needs now (missing chunks in the frustum) */urgent?:ReadonlySet<string>;
 /** false = fill only (desktop: everything ends resident, nothing released) */release:boolean;fillR?:number;releaseR?:number;keepR?:number;budget?:number;
 /** churn fix (Dec 1 night): packs filled too recently to release (minimum residency) */young?:ReadonlySet<string>;
 /** churn fix: distance release only while the resident decoded bytes pass this fraction of the budget (undefined = always) */pressure?:number;
 /** area-refill (Dec 4 2026, AREA-REFILL-DEC4.md): nearest first under the budget: a pack within fillR that does not fit may release
  *  resident packs further than it by more than EVICT_MARGIN (never urgent / young, beyond keepR) to make room. Off while flying. */evict?:boolean;
 /** Dec 22 2026: packs the residency policy will not let be fetched now: they get no room (packs were released for them, not used, and
  *  filled again every 20 s, for good) */skip?:(id:string)=>boolean};
/** area-refill: a pack evicts only packs at least this much further than itself (no ping-pong between neighbours while walking). */
export const EVICT_MARGIN=20;
/**
 * One residency step: which packs to request (in order) and which to release. Fill: every pack within fillR (+extraR) of the player,
 * of the player `lead` s ahead, or within r of a point; with release off every pack is wanted (nearest first). Release (low-memory
 * only): resident tile packs beyond releaseR (+extraR) of all of those (hysteresis: 220 in / 260 out); then, while the resident
 * decoded bytes (`arr`) pass `budget`, the furthest resident packs beyond keepR. Fills stop at the budget (urgent packs excepted), so
 * a pack the budget squeezed out is not fetched again (no thrash). Urgent packs (the view needs them now) and global packs are never released.
 */
export function planResidency(i:ResidencyInput):{fetch:string[];release:string[]}{
 const lead=i.lead??LEAD_S,ex=i.extraR??0,fillR=(i.fillR??FILL_R)+ex,relR=(i.releaseR??RELEASE_R)+ex,keepR=i.keepR??KEEP_R,fx=i.px+(i.vx??0)*lead,fz=i.pz+(i.vz??0)*lead,pts=i.points??[];
 const still=fx===i.px&&fz===i.pz;
 const dist=(p:AreaPack,d?:number)=>{
  if(d===undefined){d=packDistance(p,i.px,i.pz);if(!still)d=Math.min(d,packDistance(p,fx,fz));}
  for(const q of pts)d=Math.min(d,Math.max(0,packDistance(p,q.x,q.z)-q.r));
  return d;
 };
 const order=rankMissing(i.packs,i.resident,i.px,i.pz,i.vx??0,i.vz??0,{lead,urgent:i.urgent},i.pending);
 const budget=i.budget??NEAR_BUDGET,urg=(id:string)=>!!i.urgent?.has(id);
 const release:string[]=[],fetch:string[]=[],near:string[]=[];
 // Keep travel and viewer requests first, preserving phase-2 order within each group.
 const add=(p:AreaPack)=>{
  if(pts.length&&pts.some(q=>packDistance(p,q.x,q.z)<=q.r))near.push(p.id);
  else fetch.push(p.id);
 };
 if(!i.release){for(const {p} of order)add(p);}
 else{
  // 1 distance release (hysteresis: fill at fillR, release past relR); never a pack the view needs now
  const yng=(id:string)=>!!i.young?.has(id),all=i.packs.reduce((s,p)=>s+(i.resident.has(p.id)?(p.arr??0):0),0);
  const lazy=i.pressure!==undefined&&all<=budget*i.pressure;// churn fix: nothing is released by distance while memory is not tight
  const res=i.packs.filter(p=>p.tile&&i.resident.has(p.id)&&!yng(p.id)).map(p=>({p,d:dist(p)}));
  if(!lazy)for(const r of res)if(r.d>relR&&!urg(r.p.id))release.push(r.p.id);
  let used=i.packs.reduce((s,p)=>s+(i.resident.has(p.id)&&!release.includes(p.id)?(p.arr??0):0),0);
  // 2 over the budget (urgent fills pushed it): the furthest resident packs beyond keepR that the view does not need
  if(used>budget)for(const r of res.filter(r=>!release.includes(r.p.id)&&r.d>keepR&&!urg(r.p.id)).sort((a,b)=>b.d-a.d)){if(used<=budget)break;release.push(r.p.id);used-=r.p.arr??0;}
  // 3 fill nearest first within fillR while the budget allows (urgent packs always): what the budget squeezed out is not refetched
  for(const {p,d} of order){const id=p.id,a=p.arr??0;if(i.skip?.(id))continue;
   if(!p.tile||urg(id)){add(p);used+=a;continue;}const dp=dist(p,d);if(dp>fillR)continue;
   if(used+a>budget&&i.evict){const take:{p:AreaPack&{arr?:number};d:number}[]=[];let free=0;
    for(const r of res.filter(r=>!release.includes(r.p.id)&&!urg(r.p.id)&&r.d>keepR&&r.d>dp+EVICT_MARGIN).sort((x,y)=>y.d-x.d)){if(used-free+a<=budget)break;take.push(r);free+=r.p.arr??0;}
    if(used-free+a<=budget)for(const r of take){release.push(r.p.id);used-=r.p.arr??0;}}
   if(used+a<=budget){add(p);used+=a;}}
 }
 return {fetch:near.length?near.concat(fetch):fetch,release};
}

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
 const lead=o.lead??LEAD_S,fx=px+vx*lead,fz=pz+vz*lead,urgent=o.urgent;
 return packs.filter(p=>!have.has(p.id)).map(p=>{const d0=packDistance(p,px,pz),d1=packDistance(p,fx,fz);return {id:p.id,s:(urgent?.has(p.id)?-1e6:0)+Math.min(d0,d1)+(d1<d0?-.5:0)};})
  .sort((a,b)=>a.s-b.s||(a.id<b.id?-1:1)).map(s=>s.id);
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

/**
 * CAM-P0g (owner Dec 16, 202 / 206: "a thick flat orange band between sea and sky", "two-thirds of the screen is flat orange",
 * "Coral Cay half dissolved"): the low views (Behind you / Eye level) used to pull the CAMERA's far plane in to 130 m (phone) / 190 m
 * (desktop) for heat (CAM-P0d). The far plane also cut the sea, the terrain and the sky's foot, and the haze (horizonHaze.ts: 0.68 of
 * the far plane -> the far plane) went fully opaque at 190 m: the sea ended in a straight line, the dome's flat below-horizon colour
 * filled the gap, a hill or a flight saw a wall of haze.
 *
 * Now the camera keeps the island's own far plane (Original's: 500 m) and the short distance is a CONTENT distance:
 *  - `contentDist`: 130 / 190 m at eye height, growing with the camera's height over the ground (+CONTENT.k m per m above CONTENT.from):
 *    from a hill or in flight the island beyond is there (a 40 m flight: ~260 / 320 m), never past the far plane (XS: never past XS_CAP);
 *  - island content (the baked buildings / trees / props batches, small scene groups and moving units: cars, rides, boats, birds, signs,
 *    lamp heads, flags, wires) is not drawn past it (judged by the nearest point of its bounding sphere);
 *  - the ground overlays (paths, sand, asphalt, trails, hills) are drawn to the haze's end (`fogFar`); the base land, shore, sea and sky
 *    (a handful of big draws) to the far plane;
 *  - the haze: from CONTENT.fogNear x the content distance to CONTENT.fogFar x it (capped at the far plane), in the scene's background
 *    colour, which IS the sky dome's horizon stop (comicSky.ts uHorizon = the background): content fades toward the sky's own horizon
 *    colour; nothing tall is drawn past the haze's end (a fully hazed silhouette would read as a flat cut-out against the gradient).
 *  - the stadium is ONE thing: everything whose centre is over the bowl's footprint (+ STADIUM_PAD) keeps the bowl's rule (big: drawn to
 *    the far plane, in the same haze), so the bowl and its dressing (boards, crowd, scoreboard, arch, screens) show or fade together;
 *    while the new bowl is not mounted / not drawn (`bowl()` false: a deferred mount, a region hide) its dressing is not drawn either.
 * Only for the length of one render of the island scene with the game camera (like lib/graphics/viewGate.ts): what is hidden is
 * restored after it, the fog's range too. The candidate lists are rebuilt every CONTENT.scan s (no per-object work per frame beyond one
 * flag per far object). Pure helpers first (tests/camviews-core.cjs).
 */
export const CONTENT={/** m of content distance per m of camera height above `from` */k:4,from:8,/** haze starts at this x the content distance */fogNear:.55,
 /** haze is full at this x the content distance (capped at the far plane) */fogFar:2.2,/** bounding radius (m) above which a group is not "content" (land, sea, the bowl) */big:60,
 /** s between list rebuilds */scan:.25,/** s between scene walks (new objects) */walk:4} as const;
export const STADIUM_PAD=24;
/** The content distance (m) for a camera `h` m over the ground. `base` = LOW_FAR for the device, `cap` = XS_CAP on the XS class. */
export function contentDist(base:number,h:number,far:number,cap=Infinity){return Math.max(1,Math.min(far,cap,base+CONTENT.k*Math.max(0,h-CONTENT.from)));}
/** The haze range for a content distance `D` under a far plane `far`. */
export function contentFog(D:number,far:number){const f=Math.min(far,D*CONTENT.fogFar);return {near:Math.min(f-1,D*CONTENT.fogNear),far:f};}
export type Kind=0/* keep: land, sea, sky, the bowl, the player */|1/* content */|2/* ground overlay */;
/** Hidden for this render? `edge` = distance (m) from the camera to the nearest point of the thing's bounding sphere. `stadium` = its
 *  centre is over the bowl's footprint (+ pad): it follows the bowl (never hidden here). */
export function hides(kind:Kind,edge:number,D:number,fogFar:number,stadium:boolean,bowl=true){if(stadium)return !bowl;if(kind===0)return false;return kind===1?edge>D:edge>fogFar;}

type V3={x:number;y:number;z:number};
type Geo={boundingSphere:{center:V3;radius:number}|null;computeBoundingSphere?():void};
export type Node={name:string;visible:boolean;isMesh?:boolean;isInstancedMesh?:boolean;isLight?:boolean;isCamera?:boolean;isSprite?:boolean;geometry?:Geo;material?:unknown;
 children:Node[];parent:Node|null;matrixWorld:{elements:ArrayLike<number>};userData:Record<string,unknown>};
/** Never content: the land / sea / sky / player / FX roots and the stadium bowl's own meshes (big anyway). */
const KEEP=/^(sky-dome|surrounding-ocean|island-shore-water|curved-island-foundation|interior-island-grass-tiles|continuous-sandy-shore|main-character|player-|night-atmosphere|flight-trails|jetpack-|ride-|landing-dust|ball-|island-boundary-feedback|hidden-player-pin|stadium2-|clear-water-window|swim-seabed)/;
const keyOf=(m:unknown)=>{const k=m as {customProgramCacheKey?:()=>string;name?:string}|undefined;if(!k||Array.isArray(m))return '';try{return (k.name||'')+'|'+(k.customProgramCacheKey?k.customProgramCacheKey():'');}catch{return '';}};
const GROUND=/ground-tint|summit-isle-(hill|sand|ground)|park-pond/;
type Item={o:Node;kind:Kind;r:number;ox:number;oy:number;oz:number;fixed:boolean;stadium:boolean|null};
/** Sphere of an object in world space: a mesh's own (static batches: fixed), a group's from its meshes (offset from its origin). */
function sphereOf(o:Node):{x:number;y:number;z:number;r:number}|null{
 const pts:{x:number;y:number;z:number;r:number}[]=[];
 const add=(n:Node,depth:number)=>{if(n.isMesh&&n.geometry){const g=n.geometry;if(!g.boundingSphere)g.computeBoundingSphere?.();const b=g.boundingSphere;if(b&&isFinite(b.radius)){const e=n.matrixWorld.elements,s=Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10]));
   pts.push({x:e[0]*b.center.x+e[4]*b.center.y+e[8]*b.center.z+e[12],y:e[1]*b.center.x+e[5]*b.center.y+e[9]*b.center.z+e[13],z:e[2]*b.center.x+e[6]*b.center.y+e[10]*b.center.z+e[14],r:b.radius*s});}}
  if(depth<4)for(const c of n.children)add(c,depth+1);};
 add(o,0);if(!pts.length)return null;let x=0,y=0,z=0;for(const p of pts){x+=p.x;y+=p.y;z+=p.z;}x/=pts.length;y/=pts.length;z/=pts.length;let r=0;for(const p of pts)r=Math.max(r,Math.hypot(p.x-x,p.y-y,p.z-z)+p.r);return {x,y,z,r};}
/** `bowl()`: the new bowl is drawn (true) / not (false: not mounted yet, hidden); null = no new stadium in this world (nothing to follow). */
export function createContentGate(o:{inStadium:(x:number,z:number)=>boolean;bowl?:()=>boolean|null}){
 let items:Item[]=[],walkT=0,scanT=0,scene:Node|null=null;const far:Node[]=[],hidden:Node[]=[];
 const S={on:false,cam:null as unknown,D:0,fogNear:0,fogFar:0,stats:{items:0,far:0,hid:0}};
 function walk(sc:Node){items=[];const put=(n:Node,kind:Kind,fixed:boolean)=>{const s=sphereOf(n);if(!s)return;const e=n.matrixWorld.elements;items.push({o:n,kind,r:s.r,ox:s.x-e[12],oy:s.y-e[13],oz:s.z-e[14],fixed,stadium:fixed?o.inStadium(s.x,s.z):null});};
  for(const c of sc.children){if(c.isLight||c.isCamera||KEEP.test(c.name))continue;
   if(c.name.startsWith('island-chunk')){if(c.isMesh)put(c,GROUND.test(keyOf(c.material))?2:1,true);continue;}
   const s=sphereOf(c);if(!s)continue;
   if(s.r<=CONTENT.big){put(c,1,false);continue;}
   /* a wide root (the cars, the townsfolk, the boats): its direct children are the units */
   for(const u of c.children){if(u.isLight||KEEP.test(u.name))continue;const su=sphereOf(u);if(su&&su.r<=CONTENT.big)put(u,1,false);}}
  S.stats.items=items.length;}
 function scan(cx:number,cy:number,cz:number){far.length=0;const bw=o.bowl?.()!==false;
  for(const it of items){const e=it.o.matrixWorld.elements,x=e[12]+it.ox,y=e[13]+it.oy,z=e[14]+it.oz;const st=it.stadium??o.inStadium(x,z);
   if(hides(it.kind,Math.hypot(x-cx,y-cy,z-cz)-it.r,S.D,S.fogFar,st,bw))far.push(it.o);}
  S.stats.far=far.length;}
 return {S,
  /** Per frame (camViews post): `on` = a low view is drawn; `D` its content distance; `far0` the camera's far plane. */
  frame(sc:Node,cam:{position:V3},on:boolean,D:number,far0:number,dt:number){S.on=on;S.cam=cam;if(!on)return;scene=sc;S.D=D;const f=contentFog(D,far0);S.fogNear=f.near;S.fogFar=f.far;
   walkT-=dt;if(walkT<=0||!items.length){walkT=CONTENT.walk;walk(sc);scanT=0;}
   scanT-=dt;if(scanT<=0){scanT=CONTENT.scan;scan(cam.position.x,cam.position.y,cam.position.z);}},
  /** Around one render of `target` with `camera`: hide the far list + set the haze; `after` restores both. */
  before(target:unknown,camera:unknown){if(!S.on||camera!==S.cam||target!==scene)return null;
   const fog=(target as {fog?:{near:number;far:number}|null}).fog,keep=fog?{near:fog.near,far:fog.far}:null;if(fog){fog.near=S.fogNear;fog.far=S.fogFar;}
   for(const n of far)if(n.visible){n.visible=false;if(n.userData)n.userData.viewGated=true;hidden.push(n);}S.stats.hid=hidden.length;
   return ()=>{for(const n of hidden){n.visible=true;if(n.userData)n.userData.viewGated=false;}hidden.length=0;if(fog&&keep){fog.near=keep.near;fog.far=keep.far;}};},
  /** test seam */_items:()=>items,_far:()=>far};
}

/**
 * CAM-P0g (owner Dec 16, 202 / 206: "a thick flat orange band between sea and sky", "two-thirds of the screen is flat orange",
 * "Coral Cay half dissolved"): the low views (Behind you / Eye level) used to pull the CAMERA's far plane in to 130 m (phone) / 190 m
 * (desktop) for heat (CAM-P0d). The far plane also cut the sea, the terrain and the sky's foot, and the haze (horizonHaze.ts: 0.68 of
 * the far plane -> the far plane) went fully opaque at 190 m: the sea ended in a straight line, the dome's flat below-horizon colour
 * filled the gap, a hill or a flight saw a wall of haze.
 *
 * Now the low views' camera reaches PAST the island's far plane (CAM_FAR: 1400 m desktop / 1000 m phone, more with height, at most
 * 2000 m: the sea plane is 2 km round) so the sea, the land and the sky dome reach (almost) the true horizon, and the short distance is
 * a CONTENT distance:
 *  - `contentDist`: 130 / 190 m at sea-level eye height, growing with the camera's height over the sea (+CONTENT.k m per m above
 *    CONTENT.from): from a hill or in flight the island beyond is there (40 m up: ~260 / 320 m), never past the far plane (XS: XS_CAP);
 *  - island content (the baked buildings / trees / props batches, small scene groups and moving units: cars, rides, boats, birds, signs,
 *    lamp heads, flags, wires) is not drawn past it (judged by the nearest point of its bounding sphere);
 *  - the ground overlays (paths, sand, asphalt, trails) to CONTENT.ground x it; the base land (the island's foundation, grass, shore,
 *    Summit Isle's hill), the sea and the sky (a handful of big draws) to the camera's far plane;
 *  - the haze: linear from CONTENT.fogNear x the content distance to the camera's far plane, in the scene's background colour, which IS
 *    the sky dome's horizon stop (comicSky.ts uHorizon = the background): a gentle tint near (7-12 % at the content distance), the sea
 *    melting into the sky's own horizon colour only at the far plane (a strip of ~1-2 deg from a flight, none on foot: was a flat band
 *    from 130-190 m out, ~8-12 deg from 40 m up);
 * Only for the length of one render of the island scene with the game camera (like lib/graphics/viewGate.ts): what is hidden is
 * restored after it, the fog's range too. The candidate lists are rebuilt every CONTENT.scan s (no per-object work per frame beyond one
 * flag per far object). Pure helpers first (tests/camviews-core.cjs).
 */
export const CONTENT={/** m of content distance per m of camera height above `from` */k:4,from:8,/** haze starts at this x the content distance */fogNear:.55,
 /** ground overlays drawn to this x the content distance */ground:2.2,/** bounding radius (m) above which a group is not "content" (land, sea, the bowl) */big:60,
 /** s between list rebuilds */scan:.25,/** s between scene walks (new objects) */walk:4} as const;
export const STADIUM_PAD=24;
/** The content distance (m) for a camera `h` m over the ground. `base` = LOW_FAR for the device, `cap` = XS_CAP on the XS class. */
export function contentDist(base:number,h:number,far:number,cap=Infinity){return Math.max(1,Math.min(far,cap,base+CONTENT.k*Math.max(0,h-CONTENT.from)));}
/** The haze range for a content distance `D` under a far plane `far`. */
export function contentFog(D:number,far:number){return {near:Math.min(far-1,D*CONTENT.fogNear),far,ground:Math.min(far,D*CONTENT.ground)};}
/** The low views' camera far plane (m): `base` (CAM_FAR for the device) + 10 m per m of height above 20 m, at most CAM_FAR_MAX, never under
 *  the island's own far plane `far0`. */
export const CAM_FAR={desktop:1400,phone:1000},CAM_FAR_MAX=2000;
export function camFar(base:number,h:number,far0:number){return Math.max(far0,Math.min(CAM_FAR_MAX,base+10*Math.max(0,h-20)));}
/** The far sea (owner 202: "the sea cut off"): the island's ocean is ONE 2100 x 1700 m quad round (350, -90) (world.ts: past the old
 *  500 m far plane from any playable edge): from the west beach it ended ~300 m out and the dome's flat horizon colour filled the rest.
 *  The low views add a frame round it out to OCEAN_RING m each side (same material + the same uv mapping: +0 programs / materials, +1
 *  draw, only while a low view draws; never overlapping the quad: no z-fight). Local plane space (x along the quad's width, y along its
 *  height); every triangle faces +z (the quad's own front). */
export const OCEAN_RING=6000;
export function oceanRing(iw:number,ih:number,ow:number,oh:number,tile:number){
 const P=[[-ow,oh],[ow,oh],[ow,-oh],[-ow,-oh],[-iw,ih],[iw,ih],[iw,-ih],[-iw,-ih]],pos:number[]=[],uv:number[]=[],nr:number[]=[];
 for(const [x,y] of P){pos.push(x,y,0);uv.push((x+iw)/tile,(y+ih)/tile);nr.push(0,0,1);}
 return {pos,uv,nr,idx:[0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0]};}
export type Kind=0/* keep: land, sea, sky, the bowl, the player */|1/* content */|2/* ground overlay */;
/** Hidden for this render? `edge` = distance (m) from the camera to the nearest point of the thing's bounding sphere. `stadium` = its
 *  centre is over the bowl's footprint (+ pad): it follows the bowl (never hidden here). */
export function hides(kind:Kind,edge:number,D:number,ground:number,stadium:boolean,bowl=true){if(stadium)return !bowl;if(kind===0)return false;return kind===1?edge>D:edge>ground;}

type V3={x:number;y:number;z:number};
type Geo={boundingSphere:{center:V3;radius:number}|null;computeBoundingSphere?():void};
export type Node={name:string;visible:boolean;isMesh?:boolean;isInstancedMesh?:boolean;isLight?:boolean;isCamera?:boolean;isSprite?:boolean;geometry?:Geo;material?:unknown;
 children:Node[];parent:Node|null;matrixWorld:{elements:ArrayLike<number>};userData:Record<string,unknown>};
/** Never content: the land / sea / sky / player / FX roots and the stadium bowl's own meshes (big anyway). */
const KEEP=/^(sky-dome|surrounding-ocean|surrounding-ocean-far|island-shore-water|curved-island-foundation|interior-island-grass-tiles|continuous-sandy-shore|main-character|player-|night-atmosphere|flight-trails|jetpack-|ride-|landing-dust|ball-|island-boundary-feedback|hidden-player-pin|stadium2-|clear-water-window|swim-seabed)/;
const keyOf=(m:unknown)=>{const k=m as {customProgramCacheKey?:()=>string;name?:string}|undefined;if(!k||Array.isArray(m))return '';try{return (k.name||'')+'|'+(k.customProgramCacheKey?k.customProgramCacheKey():'');}catch{return '';}};
const GROUND=/ground-tint|park-pond/,LAND=/summit-isle-(hill|sand|ground)|ground-tint-(land|grass-edge)\b/;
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
 let items:Item[]=[],walkT=0,scanT=0,scene:Node|null=null,ocean:Node|null=null,ring:Node|null=null;const far:Node[]=[],hidden:Node[]=[];
 const S={on:false,cam:null as unknown,D:0,fogNear:0,fogFar:0,ground:0,stats:{items:0,far:0,hid:0}};
 function makeRing(sc:Node){ocean=sc.children.find(c=>c.name==='surrounding-ocean'&&!!c.isMesh)??null;if(!ocean||ring)return;
  type G={constructor:new()=>G;attributes:Record<string,{constructor:new(a:Float32Array,n:number)=>unknown;itemSize:number}>;parameters?:{width?:number;height?:number};boundingBox?:{min:V3;max:V3}|null;computeBoundingBox?():void;setAttribute(n:string,a:unknown):unknown;setIndex(i:number[]):unknown;computeBoundingSphere():void};
  const g0=ocean.geometry as unknown as G;if(!g0.parameters?.width&&!g0.boundingBox)g0.computeBoundingBox?.();/* the pre-built path's sea is a plain BufferGeometry (no PlaneGeometry parameters): its box */
  const bb=g0.boundingBox,w=g0.parameters?.width??(bb?bb.max.x-bb.min.x:0),h=g0.parameters?.height??(bb?bb.max.y-bb.min.y:0);if(!(w>0)||!(h>0))return;const A=g0.attributes.position.constructor,r=oceanRing(w/2,h/2,OCEAN_RING,OCEAN_RING,1400);
  const g=new g0.constructor();g.setAttribute('position',new A(new Float32Array(r.pos),3));g.setAttribute('normal',new A(new Float32Array(r.nr),3));g.setAttribute('uv',new A(new Float32Array(r.uv),2));for(const [k,a] of Object.entries(g0.attributes))if(!(k in g.attributes))g.setAttribute(k,new A(new Float32Array(8*a.itemSize),a.itemSize));/* any extra attribute the sea's program reads: zeros */g.setIndex(r.idx);g.computeBoundingSphere();
  const m=(ocean as unknown as {clone(rec:boolean):Node}).clone(false);(m as unknown as {geometry:unknown}).geometry=g;m.name='surrounding-ocean-far';m.visible=false;(sc as unknown as {add(o:Node):void}).add(m);ring=m;}
 function walk(sc:Node){items=[];if(!ring)makeRing(sc);const put=(n:Node,kind:Kind,fixed:boolean)=>{const s=sphereOf(n);if(!s)return;const e=n.matrixWorld.elements;items.push({o:n,kind,r:s.r,ox:s.x-e[12],oy:s.y-e[13],oz:s.z-e[14],fixed,stadium:fixed?o.inStadium(s.x,s.z):null});};
  for(const c of sc.children){if(c.isLight||c.isCamera||KEEP.test(c.name))continue;
   if(c.name.startsWith('island-chunk')){if(c.isMesh){const k=keyOf(c.material);if(!LAND.test(k))put(c,GROUND.test(k)?2:1,true);}continue;}
   const s=sphereOf(c);if(!s)continue;
   if(s.r<=CONTENT.big){put(c,1,false);continue;}
   /* a wide root (the cars, the townsfolk, the boats): its direct children are the units */
   for(const u of c.children){if(u.isLight||KEEP.test(u.name))continue;const su=sphereOf(u);if(su&&su.r<=CONTENT.big)put(u,1,false);}}
  S.stats.items=items.length;}
 function scan(cx:number,cy:number,cz:number){far.length=0;const bw=o.bowl?.()!==false;
  for(const it of items){const e=it.o.matrixWorld.elements,x=e[12]+it.ox,y=e[13]+it.oy,z=e[14]+it.oz;const st=it.stadium??o.inStadium(x,z);
   if(hides(it.kind,Math.hypot(x-cx,y-cy,z-cz)-it.r,S.D,S.ground,st,bw))far.push(it.o);}
  S.stats.far=far.length;}
 return {S,
  /** Per frame (camViews post): `on` = a low view is drawn; `D` its content distance; `far0` the camera's far plane. */
  frame(sc:Node,cam:{position:V3},on:boolean,D:number,far0:number,dt:number){S.on=on;S.cam=cam;if(!on)return;scene=sc;S.D=D;const f=contentFog(D,far0);S.fogNear=f.near;S.fogFar=f.far;S.ground=f.ground;
   walkT-=dt;if(walkT<=0||!items.length){walkT=CONTENT.walk;walk(sc);scanT=0;}
   scanT-=dt;if(scanT<=0){scanT=CONTENT.scan;scan(cam.position.x,cam.position.y,cam.position.z);}},
  /** Around one render of `target` with `camera`: hide the far list + set the haze; `after` restores both. */
  before(target:unknown,camera:unknown){if(!S.on||camera!==S.cam||target!==scene)return null;
   const fog=(target as {fog?:{near:number;far:number}|null}).fog,keep=fog?{near:fog.near,far:fog.far}:null;if(fog){fog.near=S.fogNear;fog.far=S.fogFar;}
   for(const n of far)if(n.visible){n.visible=false;if(n.userData)n.userData.viewGated=true;hidden.push(n);}S.stats.hid=hidden.length;
   const sea=!!ring&&!!ocean&&ocean.visible&&!!ocean.parent;if(sea)ring!.visible=true;
   return ()=>{if(sea)ring!.visible=false;for(const n of hidden){n.visible=true;if(n.userData)n.userData.viewGated=false;}hidden.length=0;if(fog&&keep){fog.near=keep.near;fog.far=keep.far;}};},
  /** test seam */_items:()=>items,_far:()=>far};
}

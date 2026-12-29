import * as T from 'three';
import {comicOn,comicDevFlag,urlSearch} from './comicLook';

/**
 * Comic look heat trims (Nov 29 2026, HEAT-TRIM-NOV29.md). Budget: comic / current frame cost <= 0.82 at every place. Each trim
 * acts ONLY under `?look=comic` and is invisible up close (no colour, tone, palette, grading or water change).
 * Dev A/B (dev server only, comicDevFlag): `&dev_trim=0` turns every trim off (the "before" page); `&dev_trim_<name>=0` one trim.
 * Names: shadow (small dressing out of the shadow pass), fold (what does not cast shares its casting batch's draw: world.ts), people (far people), tunnel (island hidden in the bore), night (halo cost).
 * Nov 29 shadow-cache job (SHADOW-CACHE-NOV29.md): cache (static shadow reuse, scrollingShadowCache.ts), farcast (people further than
 * FAR_PEOPLE_SHADOW m from the camera do not cast, npcShadowBatch.ts).
 */
export function comicTrim(name:'shadow'|'people'|'tunnel'|'night'|'cache'|'farcast'|'fold'):boolean{
 if(!comicOn())return false;
 /* The static shadow cache (scrollingShadowCache.ts) cuts shadow triangles by 32-67 % but showed NO frame-time gain on the Mac and holds
    ~18 MB more on a phone: OFF by default until a real phone shows a gain (coordinator, Nov 29 2026). `&shcache=1` turns it on, on any
    build, for that A/B. */
 if(name==='cache'){try{if(new URLSearchParams(urlSearch()).get('shcache')!=='1')return false;}catch{return false;}}
 return comicDevFlag('trim')!=='0'&&comicDevFlag('trim_'+name)!=='0';
}

/** Trim 1, the shadow-pass rule: comic dressing pieces this small do not cast (they are still painted and still RECEIVE shadows).
 *  Small = no side over SMALL_CASTER.max m, or lower than SMALL_CASTER.low m whatever its footprint (towels, mats, crates on their
 *  side, kerb trim). Big forms (kiosks, stalls, parasols, trees, lamps, fences, arches, huts) keep casting. */
export const SMALL_CASTER={max:.9,low:.3} as const;
const box=new T.Box3(),size=new T.Vector3();
export function comicSmallCaster(mesh:T.Mesh,designed?:T.Box3/* its shape before a foot rule made it longer (elevationDrape.ts) */):boolean{
 const g=mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();box.copy(designed??g.boundingBox!);box.getSize(size);
 const s=mesh.scale,x=size.x*Math.abs(s.x),y=size.y*Math.abs(s.y),z=size.z*Math.abs(s.z);
 return Math.max(x,y,z)<=SMALL_CASTER.max||y<=SMALL_CASTER.low;
}

/** Trim 4, the bore: island chunks further than `mouth` m from both Summit tunnel mouths are not drawn while the camera is more than
 *  `depth` m inside the bore (world.ts updateSharks; trainWorld.ts boreDepth). */
export const BORE_HIDE={depth:10,mouth:45} as const;

/** Trim 3, shadow cut-off: a chunk batch of comic dressing (world.ts key `:cd`) is left out of the shadow pass while every piece in it is
 *  further than this from the camera (m, to the batch's bounding sphere). The play camera sits ~23 m from the player. */
export const DRESS_SHADOW_NEAR=45;


/** Saving 2 (SHADOW-CACHE-NOV29.md): townsfolk further than this from the camera (m, to the unit's origin) do not cast. */
export const FAR_PEOPLE_SHADOW=35;

/** Heat trim 2 (Nov 30 2026, HEAT-TRIM-2-NOV30.md), comic look only. `&trim2=0` turns them all off and `&trim2_<name>=0` one, on ANY
 *  build (like `&shcache=1`: the before / after A/B runs on a production build). Names: tiles (the island-wide lawn, contact shade and
 *  train wire split into tiles that frustum culling can drop), bore (deep in the Summit bore, the wire outside it is not drawn). */
export function comicTrim2(name:'tiles'|'bore'):boolean{
 if(!comicOn())return false;
 try{const q=new URLSearchParams(urlSearch());return q.get('trim2')!=='0'&&q.get('trim2_'+name)!=='0';}catch{return true;}
}

/** Tile sizes (m) for comicTiles: big enough that the play view meets a handful, small enough that most of the island is culled. */
export const TILE_CELL={lawn:200,grounding:200,wire:150} as const;
/**
 * Splits one island-wide mesh's geometry into tiles of `cell` m (each triangle goes to the tile holding its centroid, in the geometry's
 * own x / z). The tiles SHARE the source's attributes (no copy, one GPU buffer each): each has only its own index and a bounding sphere
 * over its own vertices, padded by `pad` m for a shader that moves vertices (the comic wire widens up to ~1.5 m). Frustum culling then
 * skips the tiles off screen. Opaque tiles never overlap, and the grounding's multiply blend is order free, so the picture is the same.
 * The source geometry is left as it is (callers stop drawing it).
 */
export function comicTiles(source:T.BufferGeometry,cell:number,pad=0):T.BufferGeometry[]{
 const pos=source.getAttribute('position'),index=source.getIndex(),count=index?index.count:pos.count;
 const at=(i:number)=>index?index.getX(i):i,buckets=new Map<string,number[]>();
 for(let t=0;t+2<count;t+=3){const a=at(t),b=at(t+1),c=at(t+2),x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3,z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3;
  const k=Math.floor(x/cell)+':'+Math.floor(z/cell);let list=buckets.get(k);if(!list){list=[];buckets.set(k,list);}list.push(a,b,c);}
 const out:T.BufferGeometry[]=[],v=new T.Vector3(),bb=new T.Box3();
 for(const list of buckets.values()){const g=new T.BufferGeometry();for(const name of Object.keys(source.attributes))g.setAttribute(name,source.getAttribute(name));
  let max=0;for(const i of list)if(i>max)max=i;g.setIndex(new T.BufferAttribute(max>65535?new Uint32Array(list):new Uint16Array(list),1));
  bb.makeEmpty();for(const i of list)bb.expandByPoint(v.fromBufferAttribute(pos,i));const sphere=new T.Sphere();bb.getCenter(sphere.center);
  let r2=0;for(const i of list)r2=Math.max(r2,sphere.center.distanceToSquared(v.fromBufferAttribute(pos,i)));sphere.radius=Math.sqrt(r2)+pad;
  g.boundingSphere=sphere;g.boundingBox=bb.clone().expandByScalar(pad);g.userData={...source.userData,tileOf:source.uuid};out.push(g);}
 return out;
}

import * as T from 'three';
import {comicOn,comicDevFlag,urlSearch} from './comicLook';

/**
 * Comic look heat trims (Nov 29 2026, HEAT-TRIM-NOV29.md). Budget: comic / current frame cost <= 0.82 at every place. Each trim
 * acts ONLY under `?look=comic` and is invisible up close (no colour, tone, palette, grading or water change).
 * Dev A/B (dev server only, comicDevFlag): `&dev_trim=0` turns every trim off (the "before" page); `&dev_trim_<name>=0` one trim.
 * Names: shadow (small dressing out of the shadow pass), people (far people), tunnel (island hidden in the bore), night (halo cost).
 * Nov 29 shadow-cache job (SHADOW-CACHE-NOV29.md): cache (static shadow reuse, scrollingShadowCache.ts), farcast (people further than
 * FAR_PEOPLE_SHADOW m from the camera do not cast, npcShadowBatch.ts).
 */
export function comicTrim(name:'shadow'|'people'|'tunnel'|'night'|'cache'|'farcast'):boolean{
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
export function comicSmallCaster(mesh:T.Mesh):boolean{
 const g=mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();box.copy(g.boundingBox!);box.getSize(size);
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

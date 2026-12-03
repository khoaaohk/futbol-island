import {CLEAR_WIN,DIVE_SHOAL} from '../../graphics/waterSurface';
import {DIVE_BLOB_MAX} from './diveSpots';

/**
 * A1 / A2: the world rectangle that holds every ocean pixel the clear window makes see-through (alpha < 1), i.e. where
 * waterSurface.ts clearWinMask > 0: within `r` of (cx, cz) AND drawn-waterline distance d with -0.6 < d and d x clearWinK < band[1]
 * (clearWinK >= 0.85, so d < band[1] / 0.85). Sampled on a STEP grid; a cell counts when its centre could be in (the distance
 * field changes by at most 1 m per m: + half a cell diagonal) with SAFE m more for the GPU field's filtering. Returns false when
 * nothing qualifies. Callers pass r with their own movement tolerance added.
 */
export const SEE_STEP=8,SEE_SAFE=3,SEE_D_MAX=CLEAR_WIN.band[1]/.85;
export function seeRect(distance:(x:number,z:number)=>number,cx:number,cz:number,r:number,out:{x0:number;x1:number;z0:number;z1:number}):boolean{
 const s=SEE_STEP,hd=s*.7072,n=Math.ceil(r/s);let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
 for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
  const x=cx+i*s,z=cz+j*s;if(Math.hypot(x-cx,z-cz)>r+hd)continue;
  const d=distance(x,z);if(!(d<SEE_D_MAX+hd+SEE_SAFE)||!(d>-.6-hd-SEE_SAFE))continue;
  if(x-s/2<x0)x0=x-s/2;if(x+s/2>x1)x1=x+s/2;if(z-s/2<z0)z0=z-s/2;if(z+s/2>z1)z1=z+s/2;
 }
 if(!(x1>x0))return false;
 out.x0=Math.max(x0,cx-r);out.x1=Math.min(x1,cx+r);out.z0=Math.max(z0,cz-r);out.z1=Math.min(z1,cz+r);return out.x1>out.x0&&out.z1>out.z0;
}
/** Grow `o` to hold the square of half-size `h` round (x, z). */
export function rectAdd(o:{x0:number;x1:number;z0:number;z1:number},x:number,z:number,h:number){o.x0=Math.min(o.x0,x-h);o.x1=Math.max(o.x1,x+h);o.z0=Math.min(o.z0,z-h);o.z1=Math.max(o.z1,z+h);}
/** A dive shoal's see-through reach (m) round its centre for a slot radius `r` (waterSurface.ts diveBlobQ: 2 = far beyond r x DIVE_BLOB_MAX x fade), + 2 m. */
export const diveSeeR=(r:number)=>r*DIVE_BLOB_MAX*DIVE_SHOAL.fade+2;

/**
 * Comic look plant library (Nov 27 2026 night; owner: "are we making sure all these are reusable throughout the island").
 * Same contract as comicProps.ts: a builder returns plain geometry data with a per-vertex tint, the caller makes ONE `put` into the
 * chunk's paint batch (no draw call, material, texture or light), and variants come from a seed (`seedAt(x,z)`), so the same spot
 * always grows the same plant and neighbours differ. Pure maths (no DOM, no three objects kept): safe to import from tests.
 *
 * palmFrond: every palm on the island is re-skinned from this one builder (world.ts palmParts, comic look only): a frond is a
 * drooping midrib with chunky leaflets down both sides instead of one plain strip. Each leaflet is a flat triangle with its own
 * normal, so the look's light bands give the crown a lit side and a shade side leaflet by leaflet; the underside is painted a
 * lighter yellow-green (a leaf lets light through), so a crown seen from below against a sunset is green, never a black blade.
 * Cost: `full` 19 triangles a side (38 with the underside) = 266 a palm, against ~2.4k for the shipped ribbed palm (56 midrib
 * cylinders) and no double-sided batch; `full:false` (the West Beach's many palms) 9 a side = 126 a palm, against 168.
 */
import {rnd} from './comicProps';

export type FrondData={positions:number[];tint:number[];triangles:number};
/** Tint multipliers on the frond's base paint (world.ts keeps the shipped greens): top leaflets alternate, the underside is lighter and warmer, the midrib pale. */
export const PALM_TINT={top:[[1.1,1.1,1],[1.22,1.2,.95],[1,1.06,1.04]],under:[1.42,1.4,.96],rib:[1.5,1.38,1.02]} as const;
export const PALM_FROND={length:3.25,leaflets:6,leafletsLite:4,rise:.45,droop:1.05} as const;
/**
 * One frond in the palm crown's own frame (the hub at x = z = 0, y = `height`), pointing along `angle`.
 * Non-indexed triangles (flat normals); the underside is a mirrored copy, so the mesh stays in the front-sided paint batch.
 */
export function palmFrond(angle:number,height:number,seed:number,full=true):FrondData{
 const F=PALM_FROND,L=F.length*(.86+.3*rnd(seed,1)),droop=F.droop*(.75+.6*rnd(seed,2)),rise=F.rise*(.7+.6*rnd(seed,3)),twist=(rnd(seed,4)-.5)*.5;
 const ux=Math.cos(angle),uz=Math.sin(angle),sx=-uz,sz=ux,n=full?F.leaflets:F.leafletsLite;
 // the midrib: out along u, up a little, then down; `bend` swings the tip sideways so no two fronds are the same arc
 const rib=(t:number):[number,number,number]=>{const r=t*L,side=twist*t*t*L*.35;return [ux*r+sx*side,height+rise*Math.sin(t*Math.PI)-t*t*droop,uz*r+sz*side];};
 const positions:number[]=[],tint:number[]=[];
 const tri=(a:readonly number[],b:readonly number[],c:readonly number[],col:readonly number[])=>{positions.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);for(let k=0;k<3;k++)tint.push(col[0],col[1],col[2]);};
 const both=(a:readonly number[],b:readonly number[],c:readonly number[],col:readonly number[])=>{tri(a,b,c,col);tri(a,c,b,PALM_TINT.under);};
 if(full)for(let j=0;j<3;j++){const a=rib(j/3),b=rib((j+1)/3),w=.07-.015*j,wa=[sx*w,0,sz*w];// a narrow midrib ribbon the leaflets hang from
  both([a[0]-wa[0],a[1]+.02,a[2]-wa[2]],[a[0]+wa[0],a[1]+.02,a[2]+wa[2]],[b[0]+wa[0],b[1]+.02,b[2]+wa[2]],PALM_TINT.rib);both([a[0]-wa[0],a[1]+.02,a[2]-wa[2]],[b[0]+wa[0],b[1]+.02,b[2]+wa[2]],[b[0]-wa[0],b[1]+.02,b[2]-wa[2]],PALM_TINT.rib);}
 for(let k=0;k<n;k++)for(const s of [-1,1]){
  const t0=(k+.25+(s>0?.32:0))/(n+.9),t1=t0+1.02/(n+.9),tt=t0+1.2/(n+.9),a=rib(t0),b=rib(Math.min(t1,1)),c=rib(Math.min(tt,1.08));
  const w=(Math.sin(Math.pow(t0,.8)*Math.PI)*.5+.2)*(.85+.3*rnd(seed,10+k*2+(s>0?1:0))),hang=.12+.4*w;// the leaflet's reach and how far its tip hangs under the midrib
  const tip=[c[0]+sx*s*w,c[1]-hang,c[2]+sz*s*w],col=PALM_TINT.top[(k+(s>0?1:0)+Math.floor(rnd(seed,5)*3))%3];
  if(s>0)both(a,tip,b,col);else both(a,b,tip,col);}
 {const a=rib(.86),e=rib(1.12),w=.16;both([a[0]-sx*w,a[1],a[2]-sz*w],[a[0]+sx*w,a[1],a[2]+sz*w],[e[0],e[1]-.12,e[2]],PALM_TINT.top[0]);}// the end leaflet
 return {positions,tint,triangles:positions.length/9};
}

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
import * as T from 'three';
import {rnd,KitBuilder,COMIC_PAINT,football,type Kit} from './comicProps';
import {heroTree,comicClump,type TreeSpecies} from './comicTrees';
const _lc=new T.Color();
/** A leafy bush for a comic kit: the island's mound (comicTrees comicClump: 20 triangles, its own leaf greens) in place of a clipped
 *  80-triangle ball. y = its centre, `foot` = the ground below it. */
export function leafMound(b:KitBuilder,x:number,y:number,z:number,r:number,sy:number,seed:number,foot=0){
 const g=comicClump(r,r*sy,r,seed,foot-y),c=g.userData.leafShade as Float32Array;let i=0;
 return b.add(g,()=>{const k=9*i++;return '#'+_lc.setRGB(Math.min(1,c[k]),Math.min(1,c[k+1]),Math.min(1,c[k+2])).getHexString();},x,y,z);}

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

export const SHADE_TREE={top:'#9ccf6a',mid:'#6fae5e',under:'#467f58',bark:'#8a6a4c',barkD:'#6f533b'} as const;
/**
 * The comic kits' tree (one put, the casting batch): the island's ONE tree builder (comicTrees.ts heroTree) at its crafted tier: a
 * bent, flared trunk, four boughs, a crown of separate leaf clusters with toothed rims and small satellite clusters, three tones a
 * cluster. The gaps let the sun through (a dappled shadow, no texture or pass). h = height in metres. opt.species: shade (default),
 * tall, blossom, fruit, street; opt.blossom: flame blossoms on a green crown; opt.ball: a football stuck in the crown.
 * ~330 to 420 triangles (was 812). Give the trunk a collider. Carries no-landing strips across the crown.
 */
export function shadeTree(seed:number,h=5,opt:{blossom?:boolean;ball?:boolean;species?:TreeSpecies}={}):Kit{const t=heroTree(seed,h,opt.species??'shade'),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(t.positions,3));g.computeVertexNormals();const b=new KitBuilder();b.kit({geometry:g,tint:new Float32Array(t.tint),triangles:t.triangles});g.dispose();
 if(opt.blossom)for(let i=0;i<9;i++){const m=t.masses[i%t.masses.length],a=rnd(seed,70+i)*6.28,rr=m[3]*(.3+.5*rnd(seed,80+i));b.add(new T.OctahedronGeometry(h*.03,0),i%3?COMIC_PAINT.coral:COMIC_PAINT.orange,m[0]+Math.cos(a)*rr,m[1]+m[3]*.5,m[2]+Math.sin(a)*rr);}
 if(opt.ball){const m=t.masses[1%t.masses.length],a=rnd(seed,6)*6.28;b.kit(football(.12),m[0]+Math.cos(a)*m[3]*.5,m[1]+m[3]*.52,m[2]+Math.sin(a)*m[3]*.5,seed);}
 // the crown is not a floor: three no-landing strips across it (canLand keeps 1 m off each)
 const k=b.done();k.noLand=[-.55,0,.55].map(f=>[0,f*t.reach,2.1*t.reach,.5,h*.4,t.top+.4]);return k;}

/**
 * Comic look plant library (Nov 27 2026 night; owner: "are we making sure all these are reusable throughout the island").
 * Same contract as comicProps.ts: a builder returns plain geometry data with a per-vertex tint, the caller makes ONE `put` into the
 * chunk's paint batch (no draw call, material, texture or light), and variants come from a seed (`seedAt(x,z)`), so the same spot
 * always grows the same plant and neighbours differ. Pure maths (no DOM, no three objects kept): safe to import from tests.
 * (The palms have a file of their own since Dec 29 2026: palmArt.ts.)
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

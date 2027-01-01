// Leaves as ONE face seen from both sides, for what grows on the raised shores (?shore=1): the cliffs' palms (palms.ts) and the green hills, banks and islets (../shoreAll/northGreen.ts).
// The island's paint shows one side only, so every leaf lay in the lists twice. Here the same paint is asked for both sides: half the faces, one program for all these meshes, lit alike on both sides as the twice laid leaves were.
import type * as THREE from 'three';
const made=new WeakMap<THREE.Material,THREE.Material>();
export function twoSided(T:typeof THREE,paint:THREE.Material):THREE.Material{let m=made.get(paint);if(m)return m;const data=paint.userData;paint.userData={};m=paint.clone();paint.userData=data;m.userData={};m.name='two-sided-leaves';m.side=T.DoubleSide;
 m.onBeforeCompile=(sh,r)=>{paint.onBeforeCompile.call(paint,sh,r);const F=sh.fragmentShader.replace('#include <normal_fragment_begin>',()=>T.ShaderChunk.normal_fragment_begin),o=F.replace(/gl_FrontFacing\s*\?\s*1\.0\s*:\s*-\s*1\.0/,'1.0');if(o===F)throw new Error('two-sided leaves: the paint has changed');sh.fragmentShader=o;};
 m.customProgramCacheKey=()=>paint.customProgramCacheKey.call(paint)+'-two1';made.set(paint,m);return m;}
/** A list without the second side of what lies in it twice (a, b, c and right behind it a, c, b: tropic.ts Maker.f). */
export function once(I:ArrayLike<number>):number[]{const o:number[]=[];for(let i=0;i<I.length;i+=3){o.push(I[i],I[i+1],I[i+2]);if(I[i+3]===I[i]&&I[i+4]===I[i+2]&&I[i+5]===I[i+1])i+=3;}return o;}

/**
 * Fewer shader programs, same picture (Dec 2 2026, `lag_progs`, plan: _recovery-nov20/FEWER-PROGRAMS-DEC2.md merge 6).
 * three r169 puts "this InstancedMesh has an instanceColor" into the program cache key, so one material drawn by a pool that
 * has per-instance colours and by one that has none links two programs. Giving every instanced draw of such a material a white
 * instanceColor (the value three itself fills a new one with) merges them: the shader multiplies the colour by exactly 1.0
 * (`vColor = vec3(1.0); vColor.xyz *= instanceColor.xyz; diffuseColor.rgb *= vColor`), and a depth shader never reads it.
 * Cost: one static 12-bytes-per-instance attribute, uploaded once.
 */
import * as T from 'three';
import {lagOn} from '../lagSwitches';

/** `lag_progs` (default on; `&lag_progs=0` = the old programs). */
export const progsOn=():boolean=>lagOn('progs');
/** Give an InstancedMesh a white instanceColor if it has none (three's own default fill). Returns true when one was added. */
export function whiteInstanceColor(mesh:T.InstancedMesh):boolean{
 if(mesh.instanceColor)return false;
 const n=(mesh.instanceMatrix.array as Float32Array).length/16;
 mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3).fill(1),3);return true;
}
/** Material hook: every InstancedMesh this material draws gets a white instanceColor before its first draw (so every instanced
 *  draw of it links the same program). Chains an existing onBeforeRender. */
export function instanceColorAlways<M extends T.Material>(m:M):M{
 const prev=m.onBeforeRender;
 m.onBeforeRender=function(renderer,scene,camera,geometry,object,group){
  const o=object as T.InstancedMesh;if(o.isInstancedMesh&&!o.instanceColor)whiteInstanceColor(o);
  prev.call(this,renderer,scene,camera,geometry,object,group);
 };
 m.userData.instanceColorAlways=true;return m;
}

import * as T from 'three';
import {lagOn} from '../lagSwitches';import {load2On} from './load2';
import {createPlayer} from './player';
import {defaultBeanLookFor,DEFAULT_CASUAL_OUTFIT} from './beanLook';
import {shoreWaterMaterial} from './islandShore';
import {beachFindsMaterial} from './beachFinds';
import {createTruckLandingGlowAssets} from './truckLandingGlow';
import {BeanDepthMaterial} from './beanSkin';
import {progsOn,whiteInstanceColor} from './progMerge';

/**
 * lag_warmmiss (Dec 3 2026, _recovery-nov20/WARM-MISS-DEC3.md; lib/lagSwitches.ts, DEFAULT OFF, `&lag_warmmiss=1` = on).
 *
 * The inventory (headless WebKit iPhone 13 + Chrome Pixel 7 4x, cold via ?shader_salt, a 60 s start-area script) of every program first
 * linked AFTER game:interactive with lag_loadwarm + lag_noblock on (live d0a5b7651). They were missed by the load warm for four reasons:
 *  1. MADE AFTER THE HOLD (not in the scene the warm walks): the shore water sheet (lambert 'island-shore-strip-v7', built by the shore
 *     bake ~1 s after interactive: the iPhone 13's `nb:block ? essential` + `lw:late lambert,highp,srgb,false`), the beach finds (lambert,
 *     flat shading + vertex colours), the townsfolk crowd's instanced bean batch (lib/graphics/playerBatch.ts: BEAN_ROW_TEXTURE body /
 *     hair / limbs / hat + their bean-depth twins: `warm:late depth,BEAN_ROW_TEXTURE`), the pickup truck's landing indicator (3 shader
 *     variants). Fix: their REAL factories build stand-ins here (same material code = same program source + key), compiled behind the
 *     title in the warm's first-after-tier-A queue.
 *  2. IN THE SET BUT TOO LATE (tier B is walk order; the first seconds of play reach it): the island trains (they drive into view 2 s in),
 *     the townsfolk sprites, the job badges, the foot ring, npc-shadow-batch. Fix: WARM_MISS_FIRST names go to that same queue.
 *  3. WRONG LIGHT SET: on the device-build path (fl_prelink off) the stadium spot pool is visible when the hold walks Town's scene, so ~57
 *     programs were linked with numSpotLights=1 that a day frame never draws (Chrome 4x run: 59 of the 133 programs at interactive).
 *     Fix: Town primes the pool's visibility before the hold whenever this switch is on (fields.primeLighting, as fl_prelink does).
 *  4. A ROOM JOB "STALL" CAUSED BY A FREEZE: lag_warm's stall timer (warmQueue.ts) fired right after any main-thread freeze > 600 ms (the
 *     island loop had not stepped because the thread was blocked, not paused) and compiled the rest of the room at once: the
 *     `warm:job arcade 38 694ms stall` second freeze. Fix (warmQueue.ts): a late timer tick means a blocked thread, not a paused loop.
 * Off: nothing here runs; the warm, the hold and the stall rule are byte-for-byte today's.
 */
export function warmMissOn():boolean{return lagOn('warmmiss')||load2On('b');}/* load2 b: lag_warmmiss v2 (lib/graphics/load2.ts) */
export {WARM_MISS_FIRST,warmMissFirst} from './loadWarm';
/** The stand-in recipes (real factories). Each returns objects whose programs equal the ones the game links later. */
export const WARM_MISS_RECIPES:readonly {id:string;make:()=>T.Object3D[]}[]=[
 {id:'shore-water',make:()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,0,1],3));g.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3));
  const m=new T.Mesh(g,shoreWaterMaterial(null));m.name='island-shore-water';return [m];}},
 {id:'beach-finds',make:()=>{const g=new T.BoxGeometry(.2,.2,.2);g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*3).fill(1),3));
  const m=new T.Mesh(g,beachFindsMaterial());m.name='beach-finds-main';return [m];}},
 {id:'bean-rows',make:()=>beanRowStandIns()},
 {id:'truck-landing',make:()=>{const a=createTruckLandingGlowAssets() as unknown as {create?:()=>{root:T.Object3D}};const r=a.create?a.create().root:null;if(r)r.visible=true;return r?[r]:[];}},
];
/** The townsfolk crowd's instanced bean batch as playerBatch builds it (lines ~100-104): per bean part a cloned material on an
 *  InstancedMesh with an instance colour, row textures set (BEAN_ROW_TEXTURE), the cloned custom depth material likewise. */
export function beanRowStandIns():T.Object3D[]{
 const rig=createPlayer('warm-miss','home',true,true);rig.setBeanLook(defaultBeanLookFor('warm-miss'),DEFAULT_CASUAL_OUTFIT);
 const out:T.Object3D[]=[];const tex=new T.DataTexture(new Float32Array(4),1,1,T.RGBAFormat,T.FloatType);const seen=new Set<string>();
 type BeanMat=T.Material&{setBeanData?:(t:T.Texture,d?:T.Texture)=>void;color?:T.Color};
 rig.root.updateMatrixWorld(true);
 rig.root.traverse(o=>{const mesh=o as T.Mesh&{customDepthMaterial?:T.Material};if(!mesh.isMesh||Array.isArray(mesh.material))return;const src=mesh.material as BeanMat;
  if(!mesh.userData.beanData||typeof src.setBeanData!=='function')return;const k=src.name+'|'+src.side;if(seen.has(k))return;seen.add(k);
  const mat=src.clone() as BeanMat;mat.color?.set('#ffffff');const inst=new T.InstancedMesh(mesh.geometry,mat,1);
  if(mesh.morphTargetInfluences?.length){inst.setMorphAt(0,mesh as never);}
  inst.setColorAt(0,new T.Color(1,1,1));mat.setBeanData!(tex,tex);
  if(mesh.customDepthMaterial){const d=mesh.customDepthMaterial.clone() as BeanMat;d.setBeanData?.(tex,tex);inst.customDepthMaterial=d;}
  inst.castShadow=mesh.userData.batchShadow!==false;inst.receiveShadow=true;inst.frustumCulled=false;inst.name='warm-miss-bean-row';out.push(inst);});
 out.push(...beanShadowBatchStandIns(rig.root,tex));
 return out;
}
/** Part 2 (open #3: `bean-depth-body/limbs/hat-v1` still linked at ~9.6 / ~17 s on WebKit cold): npcShadowBatch's shadow-only bean
 *  batch (npcShadowBatch.ts build(), ~lines 83-95) is a DIFFERENT kind from playerBatch's: the bean geometry with no instance morph, a
 *  colour-less basic material, a fresh BeanDepthMaterial(kind) with row textures and (lag_progs) a white instanceColor. Same recipe here,
 *  one per kind / side, so the load warm's depth twin (twinFor: the custom depth material) has the exact key the shadow pass draws. */
export function beanShadowBatchStandIns(root:T.Object3D,tex:T.Texture):T.Object3D[]{
 const out:T.Object3D[]=[];const seen=new Set<string>();
 root.traverse(o=>{const mesh=o as T.Mesh&{customDepthMaterial?:T.Material&{beanKind?:string}};
  if(!mesh.isMesh||mesh.userData.beanHidden||(o as T.InstancedMesh).isInstancedMesh||Array.isArray(mesh.material))return;
  const kind=mesh.customDepthMaterial?.beanKind;if(kind!=='body'&&kind!=='limbs'&&kind!=='hat')return;
  const m=mesh.material as T.Material,k=kind+'|'+m.side+'|'+m.shadowSide;if(seen.has(k))return;seen.add(k);
  const material=new T.MeshBasicMaterial({side:m.side,colorWrite:false});material.shadowSide=m.shadowSide;
  const inst=new T.InstancedMesh(mesh.geometry,material,1);inst.name='warm-miss-npc-shadow-batch';inst.castShadow=true;inst.receiveShadow=false;inst.frustumCulled=false;
  const depth=new BeanDepthMaterial(kind);(depth as unknown as {setBeanData:(a:T.Texture,b:T.Texture)=>void}).setBeanData(tex,tex);inst.customDepthMaterial=depth;
  if(progsOn())whiteInstanceColor(inst);out.push(inst);});
 return out;
}
/** All stand-ins (a failing recipe is skipped: that kind links at its first draw, as before). */
export function warmMissObjects():T.Object3D[]{const out:T.Object3D[]=[];for(const r of WARM_MISS_RECIPES){try{for(const o of r.make()){o.updateMatrixWorld(true);out.push(o);}}catch{/* skipped */}}return out;}
const added=new WeakSet<object>();
/** Queue the stand-ins on a load warm once (the title warm, or Town's own when the title warm did not run). True when queued now. */
export function addWarmMiss(lw:{add(objects:readonly T.Object3D[],tierA:boolean,first?:boolean):void}|null,on=warmMissOn()):boolean{
 if(!on||!lw||added.has(lw))return false;added.add(lw);try{lw.add(warmMissObjects(),false,!load2On('b'));/* load2 b: queued after what is already there (the world), never ahead of it */return true;}catch{return false;}
}

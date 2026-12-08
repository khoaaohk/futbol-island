import * as T from 'three';import {lagOn,lagLevel} from '../lagSwitches';
/**
 * lag_fv3 (Dec 7 2026, _recovery-nov20/FIRSTVISIT3-DEC7.md). DARK (LAG_DEFAULT_OFF): `&lag_fv3=1` turns every part on, `&fv3_off=dep,room`
 * turns single parts off again. From the real iPhone XS cold first visits on push 25 (REAL-XS-DEC2.md shifts 9 + 10): the first SHADOWED
 * render (`l2:prime1`, or fv2's `sh` frame) is one 2.2-2.8 s frame that does not scale with the shadow map size.
 *  dep    the shadow-depth programs become a FIXED small set. three (r169 WebGLShadowMap) draws every caster without a custom depth material
 *         with ONE shared MeshDepthMaterial and re-chooses its program only when a program-relevant object flag changes (instancing,
 *         instance colour, morph targets, skinning, batching: WebGLRenderer.setProgram's needsProgramChange); at that moment the key is
 *         built from the CURRENT caster's side / map, so the set depends on the draw order (Mac default: FLIP, DOUBLE, MAP, INSTANCING x4,
 *         INSTANCING+COLOR x3 variants by f0+1.6 s). With `dep` every plain caster (no alpha test / alpha map / displacement / clipping,
 *         not morphed / skinned / batched) gets one of three shared depth materials by its object flags (plain, instanced, instanced +
 *         colour): each keeps the program of its first compile for good. A depth draw without alpha test writes packDepthToRGBA(depth)
 *         whatever its side / map defines say, and three still sets side (culling) / map on the material per caster: the shadow map is
 *         identical. Alpha-tested casters keep three's per-material clones; custom depth materials (bean rig, far-fade) are untouched.
 *  early  those three materials + the title recipes' depth twins (bean rig, far-fade, the backpack's morph) are compiled on the TITLE
 *         (KHR_parallel_shader_compile, idle callbacks) and, once complete, first-used by one tiny draw each into a 16x16 render target of
 *         the shadow map's own format (RGBA8 + depth), one draw per idle tick, before the island's first shadowed render: the link, the
 *         uniform fetch and the driver's pipeline for that target format are paid on the title, not in prime 1. No hold / prime change.
 *  room   after the last prime slice (`l2:primef`) and before frame 0, behind the card: the Arcade room's own preparation (the module + its
 *         prepareGpu, as lib/rooms/titleRoomWarm.ts does on the title) runs once, so the room's glass / arcade-dress first draws (XS:
 *         0.75-1.7 s at ~f0+8 s on the walk) are paid behind the card. Costs load time: capped at FV3_ROOM_CAP_MS. Programs stay (roomkeep).
 *  pre2   fv2's `pre` without its prime cost: the dive preview kinds (shoal meshes, tells, decal) join the title's program set (compiled during
 *         the title + download, like PROG_RECIPES), and after frame 0 an essential decor / gear draw or the shore sheet SKIPS until complete
 *         (fv2 pre's soft essential rule) instead of blocking. Nothing is issued at the prime.
 * Beacons: `fv3:dep <plain>/<inst>/<instcol> k<kept> m<morph> a<alpha-test> c<custom kinds>` (at the first prime), `fv3:early <links> <drawn>/<n>
 * <ms>`, `fv3:room <ok|cap|fail> <ms> +<n>p`, `fv3:pre2 <n>`.
 * Default (no param): nothing here runs; every caller checks fv3On first (fv3IsClass is false for every material then).
 * fv3-pre2 (Dec 8 2026): on the XS class (375x812 / 414x896 @3, lagSwitches LAG_DEFAULT_ON_CLASS_XS fv3:'pre2') the default is pre2 ALONE
 * (= &lag_fv3=1&fv3_off=dep,early,room); &lag_fv3=0 / &lag=0 restore off there; &lag_fv3=1 still turns every part on. Other classes: dark.
 * room (fv3-pre2, option A): no longer behind the card: it starts FV3_ROOM_AFTER_MS after frame 0, one build part / GPU slice per calm
 * frame (lib/rooms/roomSlice.ts roomSliceStep: waits while flying, readiness-gated roomslice3 slices via arcadeRoomModule), capped at
 * FV3_ROOM_CAP_MS in the background (no load-time cost); beacon `fv3:room <ok|cap|fail|gone> <ms> +<n>p`.
 */
export type Fv3Part='dep'|'early'|'room'|'pre2';
export const FV3_PARTS:readonly Fv3Part[]=['dep','early','room','pre2'];
export const FV3_ROOM_CAP_MS=20000,FV3_ROOM_AFTER_MS=2500,FV3_EARLY_CAP_MS=12000,FV3_EARLY_POLL_MS=150,FV3_EARLY_RT=16,FV3_SWEEP_MS=[1000,3000,10000,30000] as const;
function search(q?:string):string{if(q!==undefined)return q;try{return typeof window!=='undefined'&&window.location&&typeof window.location.search==='string'?window.location.search:'';}catch{return '';}}
function param(name:string,q?:string):string|null{try{return new URLSearchParams(search(q)).get(name);}catch{return null;}}
const cache=new Map<string,boolean>();
/** True when lag_fv3 is on and `part` is not listed in `&fv3_off=`. `q`: test a given query string instead of the page's. */
export function fv3On(part:Fv3Part,q?:string):boolean{
 if(q===undefined){const c=cache.get(part);if(c!==undefined)return c;}
 let v=false;if(lagOn('fv3',q)){const off=(param('fv3_off',q)??'').split(',').map(s=>s.trim());v=!off.includes(part);
  /* fv3-pre2: the XS-class default level (LAG_DEFAULT_ON_CLASS_XS fv3:'pre2', no lag_fv3 in the URL) lists the parts it turns on */
  let lv:string|null=null;try{lv=typeof lagLevel==='function'?lagLevel('fv3',q):null;}catch{lv=null;}if(v&&lv!==null&&param('lag_fv3',q)===null)v=lv.split(',').map(s=>s.trim()).includes(part);}
 if(q===undefined&&typeof window!=='undefined')cache.set(part,v);return v;
}

// ---- dep: the shared depth classes ----
export type Fv3Class='p'|'i'|'ic';
let classes:Record<Fv3Class,T.MeshDepthMaterial>|null=null;const classSet=new WeakSet<T.Material>();
/** The three shared depth materials (made once; RGBA packing like three's own shadow depth material). */
export function fv3DepthClasses():Record<Fv3Class,T.MeshDepthMaterial>{
 if(!classes){const mk=(n:string)=>{const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});m.name=n;m.userData.fv3DepthClass=true;/* read inline by the shadow batches / caches (no import there) */classSet.add(m);return m;};
  classes={p:mk('fv3-depth'),i:mk('fv3-depth-i'),ic:mk('fv3-depth-ic')};}
 return classes;
}
/** True for one of fv3's shared depth materials (never true without lag_fv3 dep: no class material exists then). */
export function fv3IsClass(m:unknown):boolean{return !!m&&typeof m==='object'&&classSet.has(m as T.Material);}
/** A caster's REAL custom depth material (fv3's shared classes count as none: shadow batches / caches treat the caster as three's). */
export function realCustomDepth(o:{customDepthMaterial?:T.Material}):T.Material|undefined{const c=o.customDepthMaterial;return c&&!classSet.has(c)?c:undefined;}
type MatLike={alphaTest?:number;alphaMap?:unknown;displacementMap?:unknown;displacementScale?:number;clippingPlanes?:unknown[]|null;visible?:boolean};
type CasterLike={isMesh?:boolean;castShadow?:boolean;isSkinnedMesh?:boolean;isBatchedMesh?:boolean;isInstancedMesh?:boolean;instanceColor?:unknown;morphTexture?:unknown;
 geometry?:{morphAttributes?:Record<string,unknown[]>};material?:MatLike|MatLike[];customDepthMaterial?:T.Material};
/** Pure: three would draw this material's depth with its SHARED material (no per-material clone): no alpha test with a map / alpha map,
 *  no displacement, no clipping planes (WebGLShadowMap.getDepthMaterial's clone rule, plus any alpha test at all to stay on the safe side). */
export function plainDepthMat(m:MatLike|null|undefined):boolean{
 if(!m)return true;return !((m.alphaTest??0)>0)&&!m.alphaMap&&!(m.displacementMap&&m.displacementScale!==0)&&!(Array.isArray(m.clippingPlanes)&&m.clippingPlanes.length>0);
}
/** Pure: the class a caster belongs to, or null (three's own path: skinned, batched, morphed, instanced morph, alpha-tested, real custom). */
export function fv3ClassOf(o:CasterLike):Fv3Class|null{
 if(!o.isMesh||!o.castShadow||o.isSkinnedMesh||o.isBatchedMesh)return null;
 if(o.customDepthMaterial&&!classSet.has(o.customDepthMaterial))return null;
 if(o.geometry?.morphAttributes&&Object.keys(o.geometry.morphAttributes).some(k=>(o.geometry!.morphAttributes![k]?.length??0)>0))return null;
 if(o.isInstancedMesh&&o.morphTexture)return null;
 const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms)if(!plainDepthMat(m))return null;
 return o.isInstancedMesh?(o.instanceColor?'ic':'i'):'p';
}
export type DepStats={p:number;i:number;ic:number;kept:number;morph:number;alpha:number;custom:number;changed:number};
/** dep: give every plain caster under `root` its class material (and take it away again from one that stopped being plain). */
export function fv3ClassifyCasters(root:T.Object3D):DepStats{
 const C=fv3DepthClasses(),s:DepStats={p:0,i:0,ic:0,kept:0,morph:0,alpha:0,custom:0,changed:0};const customs=new Set<string>();
 root.traverse(x=>{const o=x as unknown as CasterLike&T.Object3D;if(!o.isMesh||!o.castShadow)return;
  const k=fv3ClassOf(o);
  if(k){s[k]++;const want=C[k];if(o.customDepthMaterial!==want){o.customDepthMaterial=want;s.changed++;}return;}
  if(o.customDepthMaterial&&classSet.has(o.customDepthMaterial)){(o as {customDepthMaterial?:T.Material}).customDepthMaterial=undefined;s.changed++;}
  const c=o.customDepthMaterial;if(c){s.custom++;customs.add(c.type+':'+c.name+':'+((c as {customProgramCacheKey?:()=>string}).customProgramCacheKey?.()??''));return;}
  s.kept++;if(o.geometry?.morphAttributes&&Object.keys(o.geometry.morphAttributes).length)s.morph++;else s.alpha++;});
 s.custom=customs.size;return s;
}
export function depBeacon(s:DepStats):string{return `fv3:dep ${s.p}/${s.i}/${s.ic} k${s.kept} m${s.morph} a${s.alpha} c${s.custom}`;}

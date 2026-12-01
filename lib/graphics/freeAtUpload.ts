import * as T from 'three';import {memOn} from '../memSwitches';import {geometryFreeEnabled,freeUploadedNow,isUploaded} from './geometryCopies';
import {isChunk,sharedBackdrop,sharedBackdropReady} from './fishingBackdrop';
/**
 * mem_freeup (Nov 30 2026; iPhone XS killed at Town's upload start with the island's CPU copies (~160 MB of chunks) AND their GPU
 * copies alive at once). An island chunk's CPU copy is freed right after ITS OWN upload slice (lib/graphics/uploadBudget.ts
 * `afterSlice`) and after the shore bake / the first frame for anything they uploaded, instead of 8–60 s later by the passes in Town.
 * Only the static island chunks (`island-chunk-*`, top level: the bulk of the bytes); everything else keeps the 12 s settle rule.
 * Readers of chunk CPU arrays after upload, and how each stays right:
 *  - the fishing backdrop copies from them: it is BUILT FIRST (sharedBackdrop, the same object focus mode then uses), before any
 *    chunk is freed; until it is ready nothing is freed here (the passes' old rule).
 *  - the static shadow proxies (staticShadowBatches.ts, Town's mount) copy chunk positions + index: the warm build frees with
 *    `keepShape` (normals, colours, uvs only); Town frees the rest after it has made the proxies, before the shore bake.
 *  - the shore bake, the upload gate and every later frame only DRAW them (three never re-reads an uploaded static array).
 *  - bounds (culling, picks) are computed before the free; ground height / lesson surround / raycasts do not read chunk arrays
 *    (the passes have freed chunks on phones since Nov 30 without a recorded reader).
 *  - a lost WebGL context: freedAny() is true, Town takes the resume path (a fresh page).
 * On where geometry freeing is on (geometryFreeEnabled: phones / tablets under comic, `&geofree=1`); `&mem_freeup=0` = the passes only.
 */
let on:boolean|null=null;
export function freeupEnabled(comic:boolean):boolean{
 if(on!==null)return on;
 try{const coarse=typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(pointer: coarse)').matches;
  on=memOn('freeup')&&geometryFreeEnabled(typeof location==='undefined'?'':location.search,{comic,coarse});}catch{on=false;}
 return on;
}
/** Build the scene's fishing backdrop now, `budgetMs` at a time (generator: one step per call); true when ready. */
export function prepareBackdropForFree(scene:T.Scene,budgetMs=8):boolean{return sharedBackdropReady(scene)||sharedBackdrop(scene).step(budgetMs);}// a lazy (streamed) backdrop: nothing to build now
/** Free the CPU copies of these (or all the scene's) chunks that are on the GPU, once the backdrop has copied them. Bytes freed. */
export function freeChunksAfterUpload(scene:T.Scene,objects?:readonly T.Object3D[],keepShape=false):number{
 if(!sharedBackdropReady(scene))return 0;
 const list=(objects??scene.children).filter(o=>o.parent===scene&&isChunk(o)&&isUploaded((o as T.Mesh).geometry?.attributes?.position));
 return list.length?freeUploadedNow(list,keepShape):0;
}

import * as T from 'three';import {beacon} from '../loadBeacon';import {loadDiag,DIAG_OBJECT_CAP} from './loadDiag';import {lagOn} from '../lagSwitches';import {load2On} from './load2';
/**
 * Budgeted GPU upload before the island's first frame (Nov 30 2026, lane B item 4, audit/MEMLOAD-NOV30.md "mem_upload").
 *
 * The first frame used to send ~178 MB of vertex / index buffers and 68–85 MB of textures to the GPU in ONE frame (three uploads a
 * geometry the first time it draws it, a texture the first time a draw samples it), plus ~33 shader programs. On an iPhone, WebKit's
 * GPU process stages all of that at once: the suspected load-peak kill on the iPhone XS.
 *
 * This gate runs while the loading fill still covers the canvas: each animation frame before the first real one uploads ONE slice of at
 * most `budget` bytes, nearest the spawn first, then flushes, so the GPU process receives the island in pieces. A slice is uploaded
 * with a draw of its meshes into a 1×1 target with one throwaway override material (three's own upload path: `objects.update` uploads
 * every attribute and fires the attributes' onUploadCallback, so geometryCopies' upload marks and its 12 s settle rule see a real
 * upload), plus `renderer.initTexture` for the textures those meshes' materials use. Town's gate also compiles each slice's
 * shader programs with `compileAsync` (KHR_parallel_shader_compile where available), one slice per frame: only the programs of what
 * it uploads (a whole-scene compile also builds every hidden object's programs: +200 programs measured, never drawn at load). Nothing is hidden and nothing on screen changes:
 * the first visible frame draws exactly what it drew before, the data is just already there (no pop-in by construction).
 * Two places run it: the warm build's last slices (lib/town/islandWarm.ts: the static island, BEFORE Town mounts and bakes the island
 * shore field, whose top-down render of every ground chunk was the real 165 MB one-task burst, measured Nov 30), and Town before its
 * first frame (whatever Town added, plus anything the warm slices did not reach). What one gate uploaded the next one skips.
 * Uploaded: every visible plain Mesh (not skinned, instanced, morphed or batched) in the scene and the static shadow proxies
 * (`static-shadow-batch`, drawn only into the sun's map) within PROXY_RADIUS of the spawn: the
 * sun's box only ever covers those at load; a far proxy uploads when the box first reaches it, as before (a few MB, not a burst). Same end state as the first frames before: three never uploads twice.
 */
export const UPLOAD_BUDGET_BYTES=12*1048576;
/** Static shadow proxies further than this from the spawn are left to upload when the sun's box reaches them (m). */
export const PROXY_RADIUS=150;
/** Upper bound on the wait for the shader compile after the last slice (a slow driver never holds the first frame longer). */
export const UPLOAD_COMPILE_WAIT_MS=2500;
export type UploadItem={id:number;dist:number;bytes:number};
/** Pure: the items in upload order (nearest first; ties by id) cut into slices of at most `budget` bytes. An item larger than the
 *  budget gets a slice of its own. Every item is in exactly one slice. */
export function planUploadSlices<I extends UploadItem>(items:readonly I[],budget=UPLOAD_BUDGET_BYTES):I[][]{
 const order=[...items].sort((a,b)=>a.dist-b.dist||a.id-b.id),out:I[][]=[];let cur:I[]=[],bytes=0;
 for(const it of order){if(cur.length&&bytes+it.bytes>budget){out.push(cur);cur=[];bytes=0;}cur.push(it);bytes+=it.bytes;}
 if(cur.length)out.push(cur);return out;
}
type Drawable=T.Mesh&{isSkinnedMesh?:boolean;isInstancedMesh?:boolean;isBatchedMesh?:boolean};
type Entry=UploadItem&{mesh:Drawable;textures:T.Texture[]};
const attrBytes=(g:T.BufferGeometry)=>{let b=g.index?.array.byteLength??0;for(const k in g.attributes){const a=g.attributes[k] as T.BufferAttribute;b+=a.array?.byteLength??0;}return b;};
const texBytes=(t:T.Texture)=>{/* tex-load: a compressed texture's levels are its real upload size */if((t as T.CompressedTexture).isCompressedTexture){let b=0;for(const m of (t.mipmaps??[]) as {data?:ArrayBufferView}[])b+=m?.data?.byteLength??0;return b;}const im=t.image as {width?:number;height?:number;depth?:number}|undefined;const w=im?.width??0,h=im?.height??0;return w*h*(im?.depth??1)*4*(t.generateMipmaps?1.34:1);};
function texturesOf(m:T.Material|T.Material[],seen:Set<T.Texture>):T.Texture[]{
 const out:T.Texture[]=[];const take=(v:unknown)=>{const t=v as T.Texture;if(t&&t.isTexture&&!seen.has(t)&&!(t as T.VideoTexture&{isVideoTexture?:boolean}).isVideoTexture&&!t.isRenderTargetTexture&&!(t as T.DepthTexture).isDepthTexture&&t.image){seen.add(t);out.push(t);}};
 for(const mat of Array.isArray(m)?m:[m]){if(!mat)continue;for(const k of Object.keys(mat))take((mat as unknown as Record<string,unknown>)[k]);
  const u=(mat as T.ShaderMaterial).uniforms;if(u)for(const k of Object.keys(u))take(u[k]?.value);}
 return out;
}
/** Collect what the first frames would upload, nearest `from` first. */
export type UploadScope={/** Upload textures too (Town). The warm build uploads geometry only: its materials' textures are not all sampled at
 *  load, and pre-uploading every one cost +41 MB of GPU memory (measured). */textures:boolean;/** Only what the first frame can draw:
 *  bounds within VIEW_NEAR of the spawn (the sun's box and the near view) or inside a widened spawn view (`camera`); the rest uploads
 *  when it first comes into view, as before (the same lazy end state, no extra resident memory). */view:T.Camera|null;
 /** Diagnostic (`&gate=notex`): draw the slices with their REAL materials (their programs link in the gate) while every texture they
  *  sample is held back (version 0 during the draw: three binds nothing and uploads it at the first real frame). */realMaterials?:boolean;
 /** Only these objects' meshes (their whole subtrees, visible or not: the shore bake's ground), instead of the visible scene. */only?:readonly T.Object3D[];
 /** Beacon prefix for this gate (default `gate`). */label?:string;
 /** prime-order tex (lib/graphics/primeOrder.ts; off: never set): textures only for what this camera's real first view needs; the others
  *  are handed to `onDefer` (uploaded after frame 0). */texView?:T.Camera|null;texRule?:{poViewFrustum(view:T.Camera):T.Frustum|null;poNeedsTextures(fr:T.Frustum|null,camPos:{x:number;z:number},centre:T.Vector3,radius:number,alphaCaster:boolean):boolean};onDefer?:(list:{t:T.Texture;bytes:number}[])=>void};
/** Near radius always uploaded by the view scope (m): the phone's sun box with its scrolling-cache padding sits well inside it. */
export const VIEW_NEAR=120;
/** True when a sphere (world centre, radius) can be drawn by the first frame: near the spawn, or inside the spawn camera's view widened
 *  to a 75° vertical field and a 2.2 aspect (covers portrait and landscape and the first frame's follow adjustment). */
export function spawnFrustum(view:T.Camera):T.Frustum|null{
 const src=view as T.PerspectiveCamera;if(!src.isPerspectiveCamera)return null;
 const cam=src.clone();cam.fov=Math.max(src.fov,75);cam.aspect=2.2;cam.far=src.far+50;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
}
const sphere=new T.Sphere();
export function inSpawnView(frustum:T.Frustum|null,from:{x:number;z:number},centre:T.Vector3,radius:number):boolean{
 if(!frustum||Math.hypot(centre.x-from.x,centre.z-from.z)-radius<=VIEW_NEAR)return true;
 sphere.center.copy(centre);sphere.radius=radius;return frustum.intersectsSphere(sphere);
}
function collect(scene:T.Scene,from:{x:number;z:number},scope:UploadScope):Entry[]{
 const frustum=scope.view?spawnFrustum(scope.view):null;
 const po=scope.textures&&scope.texView&&scope.texRule&&scope.onDefer?{rule:scope.texRule,fr:scope.texRule.poViewFrustum(scope.texView),cam:new T.Vector3().setFromMatrixPosition(scope.texView.matrixWorld),later:new Map<T.Texture,number>()}:null;
 const out:Entry[]=[],seenTex=new Set<T.Texture>(),seenGeo=new Set<T.BufferGeometry>(),seenSrc=new Set<unknown>(),c=new T.Vector3();let id=0;
 /* tex-load: clones of one baked atlas share its source and its single GPU upload: its bytes are counted once */
 const srcBytes=(t:T.Texture)=>{if(!(t as T.CompressedTexture).isCompressedTexture)return texBytes(t);if(seenSrc.has(t.source))return 0;seenSrc.add(t.source);return texBytes(t);};
 const add=(o:T.Object3D)=>{const m=o as Drawable;if(!m.isMesh||m.isSkinnedMesh||m.isInstancedMesh||m.isBatchedMesh)return;const g=m.geometry;
  if(!g?.isBufferGeometry||!g.attributes.position||Object.keys(g.morphAttributes).length)return;
  if(!g.boundingSphere)g.computeBoundingSphere();c.copy(g.boundingSphere?.center??c.set(0,0,0)).applyMatrix4(m.matrixWorld);
  if(scope.view&&!inSpawnView(frustum,from,c,(g.boundingSphere?.radius??0)*m.matrixWorld.getMaxScaleOnAxis()))return;
  const fresh=!seenGeo.has(g)&&!doneGeo.has(g);seenGeo.add(g);
  if(po&&!po.rule.poNeedsTextures(po.fr,po.cam,c,(g.boundingSphere?.radius??0)*m.matrixWorld.getMaxScaleOnAxis(),m.castShadow&&(Array.isArray(m.material)?m.material:[m.material]).some(x=>!!x&&x.alphaTest>0))){for(const t of texturesOf(m.material,new Set(seenTex)))if(!doneTex.has(t)&&!po.later.has(t))po.later.set(t,srcBytes(t));if(!fresh)return;out.push({id:id++,dist:Math.hypot(c.x-from.x,c.z-from.z),bytes:attrBytes(g),mesh:m,textures:[]});return;}/* prime-order tex: geometry as before, its textures after frame 0 */
  const textures=scope.textures?texturesOf(m.material,seenTex).filter(t=>!doneTex.has(t)):[];
  if(!fresh&&!textures.length)return;
  const bytes=(fresh?attrBytes(g):0)+textures.reduce((s,t)=>s+srcBytes(t),0);
  out.push({id:id++,dist:Math.hypot(c.x-from.x,c.z-from.z),bytes,mesh:m,textures});};
 scene.updateMatrixWorld();
 if(scope.only){for(const o of scope.only)o.traverse(add);return out;}
 scene.traverseVisible(add);
 for(const o of scene.children)if(o.name==='static-shadow-batch'&&!o.visible){const n=out.length;add(o);if(out.length>n&&out[n].dist>PROXY_RADIUS)out.pop();}// the phones' merged static depth proxies (shadow pass only)
 if(po&&scope.onDefer){const list:{t:T.Texture;bytes:number}[]=[];for(const [t,b] of po.later)if(!seenTex.has(t))list.push({t,bytes:b});/* a texture an in-view mesh also uses uploads in the gate */try{scope.onDefer(list);}catch{/* they upload at their first draw */}}
 return out;
}
const noop=()=>{};
/** Uploaded by a gate on this page (a later gate skips them; three would not upload them twice anyway). */
const doneGeo=new WeakSet<T.BufferGeometry>(),doneTex=new WeakSet<T.Texture>();
export type UploadGate={pending():boolean;step():void;/** fl_pace: bytes of the next slice (0 when none left) */nextBytes():number;stats:{slices:number;done:number;bytes:number;meshes:number;textures:number;compileMs:number;ms:number;freed:number;maxSlice:number};dispose():void};
/** Called right after each slice's upload with its meshes (mem_freeup: lib/graphics/freeAtUpload.ts frees their CPU copies before
 *  the next slice); returns the bytes it freed. */
/** warm-miss part 2 (lag_warmmiss, Dec 3 2026): every upload draw (the pack stream's `up`, the warm gate, Town's ground + upload gates)
 *  used its OWN colour-less MeshBasicMaterial and disposed it when done. three frees a program when its last material is disposed, so
 *  each new gate re-linked the identical `basic,highp,srgb-linear` key; on WebKit the post-interactive one (Town's gate, ~4-6 s after
 *  game:interactive) was the 1.2-2.7 s freeze of every cold run. With the switch: ONE shared override, never disposed (a material and a
 *  ~2 KB program), so the key links once per renderer per session. Off: a fresh material per gate, disposed as before. */
let sharedOverride:T.MeshBasicMaterial|null=null;
export function uploadOverrideShared():boolean{return lagOn('warmmiss')||load2On('b');}
export function uploadOverride(shared=uploadOverrideShared()):T.MeshBasicMaterial{
 if(!shared)return new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false});
 if(!sharedOverride){sharedOverride=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false});sharedOverride.name='upload-override';}
 return sharedOverride;}
/** Disposes an upload override unless it is the shared one (kept for the session). */
export function releaseUploadOverride(m:T.Material|null|undefined):void{if(m&&m!==sharedOverride)m.dispose();}
export type AfterSlice=(meshes:T.Object3D[])=>number;
/** `baseRender`: the renderer's own render, captured before any wrapper (the comic look, the view gate) replaced it. `camera`: the
 *  shader programs are compiled for it alongside the slices (null: no compile; the warm build compiled already). */
export function createUploadGate(renderer:T.WebGLRenderer,baseRender:(scene:T.Object3D,camera:T.Camera)=>void,scene:T.Scene,camera:T.Camera|null,from:{x:number;z:number},scope:UploadScope={textures:true,view:null},budget=UPLOAD_BUDGET_BYTES,afterSlice?:AfterSlice):UploadGate{
 const entries=collect(scene,from,scope),slices=planUploadSlices(entries,budget);let upMB=0;
 const stats={slices:slices.length,done:0,bytes:entries.reduce((s,e)=>s+e.bytes,0),meshes:entries.length,textures:entries.reduce((s,e)=>s+e.textures.length,0),compileMs:0,ms:0,freed:0,maxSlice:0};
 beacon(`${scope.label??'gate'}:begin ${stats.meshes}it ${(stats.bytes/1048576).toFixed(0)}MB ${slices.length}sl`);
 const holder=new T.Scene();holder.matrixWorldAutoUpdate=false;const override=uploadOverride();holder.overrideMaterial=override;
 const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false}),cam=new T.OrthographicCamera();
 const compileScene=new T.Scene();compileScene.matrixWorldAutoUpdate=false;
 let compiling=0,compileStart=0,lastSliceAt=0,disposed=false;
 /** This slice's programs, compiled against the real scene's lights (targetScene), polled without blocking. */
 function compileSlice(meshes:T.Object3D[]){if(!camera)return;if(!compiling)compileStart=performance.now();compiling++;
  const end=()=>{compiling--;stats.compileMs=Math.round(performance.now()-compileStart);};
  (compileScene as unknown as {children:T.Object3D[]}).children=meshes;
  try{renderer.compileAsync(compileScene,camera,scene).then(end,end);}catch{end();}
  finally{(compileScene as unknown as {children:T.Object3D[]}).children=[];}}
 function upload(slice:Entry[]){
  const meshes=slice.map(e=>e.mesh),saved=meshes.map(m=>({v:m.visible,f:m.frustumCulled,b:m.onBeforeRender,a:m.onAfterRender}));
  const prevTarget=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled,autoClear=renderer.autoClear;
  for(const m of meshes){m.visible=true;m.frustumCulled=false;m.onBeforeRender=noop;m.onAfterRender=noop;}
  (holder as unknown as {children:T.Object3D[]}).children=meshes;// drawn where they are (matrixWorld kept), never re-parented
  const held:[T.Texture,number][]=[];const real=!!scope.realMaterials;
  if(real){holder.overrideMaterial=null;const seen=new Set<T.Texture>();for(const m of meshes)for(const t of texturesOf(m.material,seen)){held.push([t,t.version]);t.version=0;}}
  const diag=stats.done===1?loadDiag():null;diag?.armObjects(DIAG_OBJECT_CAP);
  try{renderer.shadowMap.enabled=false;renderer.autoClear=false;renderer.setRenderTarget(target);baseRender.call(renderer,holder,cam);}
  finally{diag?.armObjects(0);for(const [t,v] of held)t.version=v;if(real)holder.overrideMaterial=override;(holder as unknown as {children:T.Object3D[]}).children=[];renderer.setRenderTarget(prevTarget);renderer.shadowMap.enabled=shadows;renderer.autoClear=autoClear;
   meshes.forEach((m,i)=>{const s=saved[i];m.visible=s.v;m.frustumCulled=s.f;m.onBeforeRender=s.b;m.onAfterRender=s.a;});}
  for(const e of slice){doneGeo.add(e.mesh.geometry);for(const t of e.textures){doneTex.add(t);try{renderer.initTexture(t);}catch{/* a texture the first frame would also skip */}}}
  try{renderer.getContext().flush();}catch{}
 }
 return {stats,
  nextBytes(){const sl=slices[stats.done];return sl?sl.reduce((s,e)=>s+e.bytes,0):0;},
  pending(){return !disposed&&(stats.done<slices.length||compiling>0&&performance.now()-lastSliceAt<UPLOAD_COMPILE_WAIT_MS);},
  step(){if(disposed)return;const t0=performance.now();
   if(stats.done<slices.length){const slice=slices[stats.done++],sb=slice.reduce((s,e)=>s+e.bytes,0);upMB+=sb/1048576;stats.maxSlice=Math.max(stats.maxSlice,sb);beacon(`up:${stats.done} ${upMB.toFixed(1)}MB`);upload(slice);
    if(afterSlice){try{stats.freed+=afterSlice(slice.map(e=>e.mesh));}catch{/* nothing freed */}}
    beacon(`${scope.label??'gate'}:${stats.done} end f${(stats.freed/1048576).toFixed(1)}MB`);compileSlice(slice.map(e=>e.mesh).filter(m=>m.name!=='static-shadow-batch'));lastSliceAt=performance.now();}
   stats.ms+=performance.now()-t0;},
  dispose(){disposed=true;target.dispose();releaseUploadOverride(holder.overrideMaterial);}};
}

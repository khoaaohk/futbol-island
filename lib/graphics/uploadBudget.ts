import * as T from 'three';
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
 * upload), plus `renderer.initTexture` for the textures those meshes' materials use. The remaining shader programs are compiled with
 * `compileAsync` (KHR_parallel_shader_compile where available) alongside the slices. Nothing is hidden and nothing on screen changes:
 * the first visible frame draws exactly what it drew before, the data is just already there (no pop-in by construction).
 * Two places run it: the warm build's last slices (lib/town/islandWarm.ts: the static island, BEFORE Town mounts and bakes the island
 * shore field, whose top-down render of every ground chunk was the real 165 MB one-task burst, measured Nov 30), and Town before its
 * first frame (whatever Town added, plus anything the warm slices did not reach). What one gate uploaded the next one skips.
 * Uploaded: every visible plain Mesh (not skinned, instanced, morphed or batched) in the scene and the static shadow proxies
 * (`static-shadow-batch`, drawn only into the sun's map). Same end state as the first frames before: three never uploads twice.
 */
export const UPLOAD_BUDGET_BYTES=12*1048576;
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
const texBytes=(t:T.Texture)=>{const im=t.image as {width?:number;height?:number;depth?:number}|undefined;const w=im?.width??0,h=im?.height??0;return w*h*(im?.depth??1)*4*(t.generateMipmaps?1.34:1);};
function texturesOf(m:T.Material|T.Material[],seen:Set<T.Texture>):T.Texture[]{
 const out:T.Texture[]=[];const take=(v:unknown)=>{const t=v as T.Texture;if(t&&t.isTexture&&!seen.has(t)&&!(t as T.VideoTexture&{isVideoTexture?:boolean}).isVideoTexture&&!t.isRenderTargetTexture&&!(t as T.DepthTexture).isDepthTexture&&t.image){seen.add(t);out.push(t);}};
 for(const mat of Array.isArray(m)?m:[m]){if(!mat)continue;for(const k of Object.keys(mat))take((mat as unknown as Record<string,unknown>)[k]);
  const u=(mat as T.ShaderMaterial).uniforms;if(u)for(const k of Object.keys(u))take(u[k]?.value);}
 return out;
}
/** Collect what the first frames would upload, nearest `from` first. */
function collect(scene:T.Scene,from:{x:number;z:number}):Entry[]{
 const out:Entry[]=[],seenTex=new Set<T.Texture>(),seenGeo=new Set<T.BufferGeometry>(),c=new T.Vector3();let id=0;
 const add=(o:T.Object3D)=>{const m=o as Drawable;if(!m.isMesh||m.isSkinnedMesh||m.isInstancedMesh||m.isBatchedMesh)return;const g=m.geometry;
  if(!g?.isBufferGeometry||!g.attributes.position||Object.keys(g.morphAttributes).length)return;
  if(!g.boundingSphere)g.computeBoundingSphere();c.copy(g.boundingSphere?.center??c.set(0,0,0)).applyMatrix4(m.matrixWorld);
  const fresh=!seenGeo.has(g)&&!doneGeo.has(g);seenGeo.add(g);const textures=texturesOf(m.material,seenTex).filter(t=>!doneTex.has(t));
  if(!fresh&&!textures.length)return;
  const bytes=(fresh?attrBytes(g):0)+textures.reduce((s,t)=>s+texBytes(t),0);
  out.push({id:id++,dist:Math.hypot(c.x-from.x,c.z-from.z),bytes,mesh:m,textures});};
 scene.updateMatrixWorld();
 scene.traverseVisible(add);
 for(const o of scene.children)if(o.name==='static-shadow-batch'&&!o.visible)add(o);// the phones' merged static depth proxies (shadow pass only)
 return out;
}
const noop=()=>{};
/** Uploaded by a gate on this page (a later gate skips them; three would not upload them twice anyway). */
const doneGeo=new WeakSet<T.BufferGeometry>(),doneTex=new WeakSet<T.Texture>();
export type UploadGate={pending():boolean;step():void;stats:{slices:number;done:number;bytes:number;meshes:number;textures:number;compileMs:number;ms:number};dispose():void};
/** `baseRender`: the renderer's own render, captured before any wrapper (the comic look, the view gate) replaced it. `camera`: the
 *  shader programs are compiled for it alongside the slices (null: no compile; the warm build compiled already). */
export function createUploadGate(renderer:T.WebGLRenderer,baseRender:(scene:T.Object3D,camera:T.Camera)=>void,scene:T.Scene,camera:T.Camera|null,from:{x:number;z:number},budget=UPLOAD_BUDGET_BYTES):UploadGate{
 const entries=collect(scene,from),slices=planUploadSlices(entries,budget);
 const stats={slices:slices.length,done:0,bytes:entries.reduce((s,e)=>s+e.bytes,0),meshes:entries.length,textures:entries.reduce((s,e)=>s+e.textures.length,0),compileMs:0,ms:0};
 const holder=new T.Scene();holder.matrixWorldAutoUpdate=false;holder.overrideMaterial=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false});
 const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false}),cam=new T.OrthographicCamera();
 let compile:'idle'|'running'|'done'='idle',compileStart=0,lastSliceAt=0,disposed=false;
 function startCompile(){compile='running';compileStart=performance.now();
  const end=()=>{compile='done';stats.compileMs=Math.round(performance.now()-compileStart);};
  if(!camera){end();return;}
  try{renderer.compileAsync(scene,camera).then(end,end);}catch{end();}}
 function upload(slice:Entry[]){
  const meshes=slice.map(e=>e.mesh),saved=meshes.map(m=>({v:m.visible,f:m.frustumCulled,b:m.onBeforeRender,a:m.onAfterRender}));
  const prevTarget=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled,autoClear=renderer.autoClear;
  for(const m of meshes){m.visible=true;m.frustumCulled=false;m.onBeforeRender=noop;m.onAfterRender=noop;}
  (holder as unknown as {children:T.Object3D[]}).children=meshes;// drawn where they are (matrixWorld kept), never re-parented
  try{renderer.shadowMap.enabled=false;renderer.autoClear=false;renderer.setRenderTarget(target);baseRender.call(renderer,holder,cam);}
  finally{(holder as unknown as {children:T.Object3D[]}).children=[];renderer.setRenderTarget(prevTarget);renderer.shadowMap.enabled=shadows;renderer.autoClear=autoClear;
   meshes.forEach((m,i)=>{const s=saved[i];m.visible=s.v;m.frustumCulled=s.f;m.onBeforeRender=s.b;m.onAfterRender=s.a;});}
  for(const e of slice){doneGeo.add(e.mesh.geometry);for(const t of e.textures){doneTex.add(t);try{renderer.initTexture(t);}catch{/* a texture the first frame would also skip */}}}
  try{renderer.getContext().flush();}catch{}
 }
 return {stats,
  pending(){return !disposed&&(stats.done<slices.length||compile==='running'&&performance.now()-lastSliceAt<UPLOAD_COMPILE_WAIT_MS);},
  step(){if(disposed)return;const t0=performance.now();if(compile==='idle')startCompile();
   if(stats.done<slices.length){upload(slices[stats.done++]);lastSliceAt=performance.now();}
   stats.ms+=performance.now()-t0;},
  dispose(){disposed=true;target.dispose();(holder.overrideMaterial as T.Material).dispose();}};
}

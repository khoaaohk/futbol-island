import * as T from 'three';
import {loadSwitchOff} from '../loadSwitches';
/**
 * Free the CPU copies of the island's geometry once the GPU has them (Nov 30 2026, the iPhone kick-out / memory job; handoffs
 * .claude/worktrees/_recovery-nov20/comic-look/audit/KICKOUT-MEMORY-NOV29.md and GEOFREE-NOV30.md). The island is built in code, so
 * every shape's vertex data lived twice: in a typed array on the JS heap (which counts against the tab's memory on an iPhone, where a
 * tab that grows too large is reloaded: the "kicked back to the title" report) and in a GPU buffer. three never reads a static
 * attribute's array again after uploading it unless someone changes it (needsUpdate) or the WebGL context is lost and rebuilt.
 *
 * What is freed: a mesh / line / points attribute or index that three has uploaded (the prototype onUploadCallback below marks it),
 * is a plain BufferAttribute (not interleaved, not instanced, not morph), static usage, never changed since it was made (version 0),
 * at least MIN_BYTES, and has had SETTLE_MS since its upload (anything animated has bumped its version by then).
 * What is KEPT (keepCpu): an object marked `keepCpu(object)` keeps its whole subtree (characters: tap-to-talk and hover raycast their
 * triangles), a geometry or attribute marked `keepCpu(geometry|attribute)` is kept, and an attribute shared with anything kept is kept
 * everywhere. Readers that only need a little of the data take it first through `onBeforeFree` (the vending close-up's occluder
 * triangles near each machine); the fishing backdrop is built from the chunks before the first pass (Town).
 * The geometry's bounding box / sphere are computed first (culling and bounds-only picks read them, not the vertices), and a later
 * computeBoundingBox / computeBoundingSphere on a freed geometry keeps those bounds instead of emptying them.
 * The array becomes an empty array of the same type (three's upload code checks the type). Every touch after that (a read, a clone,
 * a raycast, a later needsUpdate) is a trap: counted in stats.reads, the first READERS_MAX distinct places kept with a short stack in
 * stats.readers (the probe scripts/geofree-reads.cjs prints them), and in development one console warning. A needsUpdate on a freed
 * attribute is dropped (three would throw "size ... does not match"), so a missed writer draws stale, never crashes. After a lost WebGL context three cannot re-upload these: Town goes straight to the resume
 * path (a fresh page at the same spot) instead of waiting for a restore (freedAny()).
 * Default (geometryFreeDefault): ON for phones and tablets (coarse pointer) under the comic look; `&geofree=0` turns it off, `&geofree=1`
 * forces it on (desktop, classic).
 */
export const MIN_BYTES=4096,SETTLE_MS=12_000,READERS_MAX=24;
const uploadedAt=new WeakMap<object,number>();
const kept=new WeakSet<object>();
let installed=false;
type Reader={attr:string;where:string;stack:string;n:number};
/** keptBytes: what the keep marks hold back (attributes that would otherwise go), measured by the last pass. */
export const geometryFreeStats={uploads:0,freedAtUpload:0,freedBytes:0,freedAttributes:0,reads:0,passes:0,keptBytes:0,readers:[] as Reader[]};
const freed=new WeakSet<object>();
export const freedAny=()=>geometryFreeStats.freedAttributes>0;
export const isFreed=(a:unknown)=>!!a&&freed.has(a as object);
/** Never free this object's subtree, this geometry or this attribute (it is read after upload). Returns its argument. */
export function keepCpu<X extends T.Object3D|T.BufferGeometry|T.BufferAttribute|T.InterleavedBufferAttribute>(x:X):X{
 if((x as T.BufferAttribute).isBufferAttribute||(x as T.InterleavedBufferAttribute).isInterleavedBufferAttribute)kept.add(x);
 else (x as T.Object3D|T.BufferGeometry).userData.keepCpu=true;
 return x;
}
type Hook=(geometry:T.BufferGeometry,meshes:readonly T.Object3D[])=>void;
const hooks=new Set<Hook>();
/** flipfix (Dec 1 2026, verify V1): local-space triangles of geometries freed BEFORE their reader existed. The pre-built island frees each
 *  streamed chunk's arrays right after its upload, during the build, while the vending close-up's onBeforeFree reader (created after the
 *  build) does not exist yet: lib/town/prebuiltIsland.ts keeps the triangles near every machine here and the reader falls back to them. */
export const earlyKeptTris=new WeakMap<T.BufferGeometry,Float32Array>();
// kick-react3: the GPU buffer behind each float vec3 attribute (installUploadMarks), and the re-free of a freed attribute that got a
// new array (pre-built area-load refills a kept position attribute object).
let created:WebGL2RenderingContext|null=null,gpuCapture=false;
function gpuReadOff(){try{return typeof location!=='undefined'&&new URLSearchParams(location.search).get('gpuread')==='0';}catch{return false;}}
const glBuffers=new WeakMap<object,{gl:WebGL2RenderingContext;buffer:WebGLBuffer}>();
const refree=new WeakMap<object,()=>void>();
/** Is GPU vertex readback available (WebGL2, upload marks installed, `&gpuread=0` not set)? */
export const gpuReadbackOn=()=>gpuCapture;
/**
 * kick-react3 (Dec 6 2026, the dress props' memory job): read / write a vertex range of an uploaded float vec3 attribute directly on
 * its GPU buffer (WebGL2 getBufferSubData / bufferSubData), for attributes whose CPU array was freed. `first` and `n` are in floats.
 * read: one synchronous readback (the caller does it once per hit); false = no live buffer (not uploaded, disposed, context lost).
 */
export const gpuVertexAccess={
 read(a:object,first:number,dst:Float32Array,dstOffset:number,n:number):boolean{const e=glBuffers.get(a);if(!e||!e.gl.isBuffer(e.buffer))return false;
  const {gl}=e;gl.bindBuffer(gl.ARRAY_BUFFER,e.buffer);gl.getBufferSubData(gl.ARRAY_BUFFER,first*4,dst,dstOffset,n);return true;},
 write(a:object,first:number,src:Float32Array,srcOffset:number,n:number):boolean{const e=glBuffers.get(a);if(!e)return false;
  const {gl}=e;gl.bindBuffer(gl.ARRAY_BUFFER,e.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,first*4,src,srcOffset,n);return true;},
};
/** Free this uploaded attribute's CPU array now whatever its version (a kept-identity position the GPU path animates); a freed
 *  attribute that has been given a new array since (area-load refill) drops it again. No-op before its upload. Returns bytes freed. */
export function freeUploadedAttribute(a:T.BufferAttribute,label='prop-gpu'):number{
 const before=geometryFreeStats.freedBytes;
 if(freed.has(a))refree.get(a)?.();else if(uploadedAt.has(a)&&glBuffers.has(a)&&a.array&&a.array.byteLength>0)free(a as Attr,label);
 return geometryFreeStats.freedBytes-before;}
/** Called with each geometry (and the scene objects drawing it) just before its position / index arrays are freed: take what you need. */
export function onBeforeFree(fn:Hook):()=>void{hooks.add(fn);return ()=>{hooks.delete(fn);};}
/** Mark every attribute's first upload (instances that set their own onUploadCallback keep it and are never freed), and keep the
 *  bounds of a freed geometry when someone asks to recompute them. */
export function installUploadMarks(){
 if(installed||loadSwitchOff('marks'))return;installed=true;// ?marks=0 / ?bare=1: not installed (lib/loadSwitches.ts)
 const proto=T.BufferAttribute.prototype as unknown as {onUploadCallback:()=>void};
 // kick-react3 (GPU readback): three calls onUploadCallback right after its gl.bufferData with the new buffer still bound; a float vec3
 // attribute's (gl, buffer) pair is noted then (one getParameter per buffer creation, never per frame), so a prop reaction can read /
 // write a vertex range of a freed position attribute straight on the GPU (gpuVertexAccess below).
 const G2=(globalThis as {WebGL2RenderingContext?:{prototype:WebGL2RenderingContext}}).WebGL2RenderingContext;
 if(G2&&!gpuReadOff()){const P=G2.prototype as unknown as {bufferData:(...a:unknown[])=>void},bd=P.bufferData;
  P.bufferData=function(this:WebGL2RenderingContext,...a:unknown[]){created=this;return bd.apply(this,a);};gpuCapture=true;}
 proto.onUploadCallback=function(this:object){if(!uploadedAt.has(this)){uploadedAt.set(this,performance.now());geometryFreeStats.uploads++;}
  const gl=created;if(gl){created=null;const a=this as T.BufferAttribute;if(a.itemSize===3&&a.array instanceof Float32Array){const b=gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer|null;if(b)glBuffers.set(this,{gl,buffer:b});}}};
 (T.InterleavedBuffer.prototype as unknown as {onUploadCallback:()=>void}).onUploadCallback=function(this:object){created=null;if((this as {solo?:boolean}).solo&&!uploadedAt.has(this)){uploadedAt.set(this,performance.now());geometryFreeStats.uploads++;}};
 const G=T.BufferGeometry.prototype,box=G.computeBoundingBox,sphere=G.computeBoundingSphere;
 // A shape made later that shares freed corners (a copy of a mesh's geometry) has no bounds of its own and nothing to work them out from: it gets those of the corners (Dec 27: NaN before)
 G.computeBoundingBox=function(this:T.BufferGeometry){const p=this.attributes.position;if(freed.has(p)){if(this.boundingBox)return;const b=bounds.get(p)?.[0];if(b){this.boundingBox=b.clone();return;}}box.call(this);};
 G.computeBoundingSphere=function(this:T.BufferGeometry){const p=this.attributes.position;if(freed.has(p)){if(this.boundingSphere)return;const b=bounds.get(p)?.[1];if(b){this.boundingSphere=b.clone();return;}}sphere.call(this);};
}
/** The bounds of corners that were given back, kept with the corners themselves: several shapes can share them. */
const bounds=new WeakMap<object,[T.Box3,T.Sphere]>();
const keepBounds=(g:T.BufferGeometry,going:readonly object[])=>{const p=g.attributes.position;if(p&&g.boundingBox&&g.boundingSphere&&going.includes(p))bounds.set(p,[g.boundingBox,g.boundingSphere]);};
/** Coarse pointer (phones, tablets) under the comic look: on unless `&geofree=0`; `&geofree=1` forces it on anywhere. */
export function geometryFreeDefault(o:{comic:boolean;coarse:boolean}):boolean{return o.comic&&o.coarse;}
export function geometryFreeEnabled(search=typeof location==='undefined'?'':location.search,device:{comic:boolean;coarse:boolean}={comic:false,coarse:false}):boolean{
 let v:string|null=null;try{v=new URLSearchParams(search).get('geofree');}catch{/* default */}
 return v==='1'?true:v==='0'?false:geometryFreeDefault(device);
}
type Attr=T.BufferAttribute&{isInstancedBufferAttribute?:boolean;isInterleavedBufferAttribute?:boolean};
/** lag_vfmt (Dec 27 2026): a piece's colours lie in a list of their own with a 4th spare number per vertex (islandPacksThree.ts: an
 *  InterleavedBuffer with ONE attribute, `solo`): that list is what is uploaded, marked and freed. Any other interleaved list stays. */
const own=(a:unknown):Attr|null|undefined=>{const d=(a as {data?:{solo?:boolean}}|null|undefined)?.data;return (d&&d.solo&&(a as Attr).isInterleavedBufferAttribute?d:a) as Attr|null|undefined;};
function eligible(a:Attr|null|undefined,now:number,keep:Set<object>|null):a is Attr{
 if(!a||freed.has(a)||keep&&(kept.has(a)||keep.has(a))||a.isInterleavedBufferAttribute||a.isInstancedBufferAttribute||!((a as T.BufferAttribute).isBufferAttribute||(a as {solo?:boolean}).solo))return false;
 if(a.usage!==T.StaticDrawUsage||a.version!==0||!a.array||a.array.byteLength<MIN_BYTES)return false;
 if(Object.prototype.hasOwnProperty.call(a,'onUploadCallback'))return false;
 const t=uploadedAt.get(a);return t!==undefined&&now-t>=SETTLE_MS;
}
let warned=false;
/** A touch of a freed attribute: always counted; the first touch of each attribute records where (a short stack), one row per place. */
function trap(label:string,what:string,first:boolean){
 geometryFreeStats.reads++;if(!first)return;
 const stack=(new Error().stack??'').split('\n').slice(3,10).map(s=>s.trim().replace(/https?:\/\/[^/]+/,'')).join(' < ');
 const rs=geometryFreeStats.readers,place=what+' @ '+stack.split(' < ').slice(0,3).join(' < '),hit=rs.find(r=>r.where===place);
 if(hit){hit.n++;return;}
 if(rs.length<READERS_MAX)rs.push({attr:label,where:place,stack,n:1});
 if(!warned&&process.env.NODE_ENV!=='production'){warned=true;console.warn('[geometryCopies] freed geometry touched:',label,what,stack);}
}
function free(a:Attr,label:string){
 const Ctor=(a.array as unknown as {constructor:new(n:number)=>T.TypedArray}).constructor,empty=new Ctor(0),bytes=a.array.byteLength;
 freed.add(a);geometryFreeStats.freedBytes+=bytes;geometryFreeStats.freedAttributes++;
 let current:T.TypedArray=empty,touched=false;
 refree.set(a,()=>{if(current===empty)return;geometryFreeStats.freedBytes+=current.byteLength;current=empty;touched=false;});
 const touch=(what:string)=>{const first=!touched;touched=true;trap(label,what,first);};
 Object.defineProperty(a,'array',{configurable:true,enumerable:true,
  get(){if(current===empty)touch('read');return current;},
  set(v:T.TypedArray){current=v;}});
 // A later needsUpdate on the empty array is dropped (three would throw on the size change) and recorded; a new array uploads as usual.
 Object.defineProperty(a,'needsUpdate',{configurable:true,set(v:boolean){if(v===true){if(current===empty){touched=false;touch('needsUpdate');return;}a.version++;}}});
}
/** One pass over the scene (a traversal and a few comparisons per attribute, plus the bounds of geometries that lack them). Returns the
 *  bytes freed by this pass. Runs the sliceable job below to its end in one task. */
export function freeGeometryCopies(scene:T.Object3D,exclude:readonly T.Object3D[]=[],now=performance.now()):number{
 const job=freeGeometryCopiesJob(scene,exclude,now);let r=job.next();while(!r.done)r=job.next();return r.value;
}
/** lag_free (lib/lagSwitches.ts, HITCHES-DEC1 item 3): the same pass as a generator that yields every JOB_CHUNK nodes / geometries, so a
 *  driver (runIdleSlices) can spread it over idle slices of a few ms instead of one 350-480 ms task. The scene may change between slices:
 *  objects added after the walk are simply not looked at this pass (as with objects added after a one-task pass); an object removed
 *  after the walk can still have its static copies freed (it was drawn and settled; three keeps its GPU buffers until disposal). */
export const JOB_CHUNK=48;
export function* freeGeometryCopiesJob(scene:T.Object3D,exclude:readonly T.Object3D[]=[],now=performance.now()):Generator<void,number,void>{
 const before=geometryFreeStats.freedBytes;geometryFreeStats.passes++;
 const skip=new Set<T.Object3D>(exclude),keep=new Set<object>();
 const skipped=(o:T.Object3D)=>skip.has(o)||o.userData.keepCpu===true;
 const geoOf=(o:T.Object3D)=>{const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined;return g&&g.isBufferGeometry?g:null;};
 const keepAll=(g:T.BufferGeometry)=>{for(const k in g.attributes)keep.add(g.attributes[k]);if(g.index)keep.add(g.index);for(const k in g.morphAttributes)for(const a of g.morphAttributes[k])keep.add(a);};
 let n=0;
 // 1. Kept subtrees and kept / skinned / morphed geometries: their attributes stay everywhere (one attribute can be shared). The walk
 //    also lists every object outside a skipped subtree (step 2), depth first as before.
 const stack:[T.Object3D,boolean][]=[[scene,false]],walk:T.Object3D[]=[],all:T.Object3D[]=[];
 while(stack.length){
  const [o,inKept]=stack.pop()!;const k=inKept||skipped(o),g=geoOf(o);
  if(g&&(k||g.userData.keepCpu===true||(o as T.SkinnedMesh).isSkinnedMesh||Object.keys(g.morphAttributes).length))keepAll(g);
  all.push(o);if(!k)walk.push(o);// k: this node or an ancestor is skipped (the old visit() returned there)
  for(let i=o.children.length-1;i>=0;i--)stack.push([o.children[i],k]);
  if(++n%JOB_CHUNK===0)yield;
 }
 // 2. Bounds first, for every geometry (two geometries can share one attribute: neither may compute its bounds from a freed array).
 const users=new Map<T.BufferGeometry,{objects:T.Object3D[];list:Attr[]}>();
 for(const o of walk){
  const g=geoOf(o);
  if(g&&g.attributes.position&&!freed.has(g.attributes.position)){if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingSphere)g.computeBoundingSphere();}
  if(g){let u=users.get(g);if(!u){u={objects:[],list:[]};users.set(g,u);}u.objects.push(o);}
  if(++n%JOB_CHUNK===0)yield;
 }
 // What the keep marks hold back (each attribute once).
 const held=new Set<object>();for(const a of keep)if(eligible(a as Attr,now,null))held.add(a);
 for(const o of all){const g=geoOf(o);if(g){for(const k in g.attributes){const a=g.attributes[k];if(kept.has(a)&&eligible(a as Attr,now,null))held.add(a);}}}
 let heldBytes=0;for(const a of held)heldBytes+=(a as Attr).array.byteLength;geometryFreeStats.keptBytes=heldBytes;
 yield;
 // 3. Which attributes go (all users of a geometry are known before anything is freed), the readers' hooks, then the free.
 for(const [g,u] of users){
  for(const k in g.attributes){const a=own(g.attributes[k]) as Attr;if(eligible(a,now,keep))u.list.push(a);}
  if(eligible(g.index as Attr,now,keep))u.list.push(g.index as Attr);
  if(!u.list.length){users.delete(g);continue;}
  if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingSphere)g.computeBoundingSphere();
  if(++n%JOB_CHUNK===0)yield;
 }
 for(const [g,u] of users){for(const fn of hooks){try{fn(g,u.objects);}catch{/* a reader's snapshot failed: it falls back to its own path */}}if(++n%8===0)yield;}
 for(const [g,u] of users){
  keepBounds(g,u.list);const label=(u.objects[0]?.name||'(unnamed)')+':';
  // a later slice re-checks: an attribute changed (version bump) or newly kept since the walk is left alone
  for(const a of u.list)if(!freed.has(a)&&a.version===0&&!kept.has(a))free(a,label+(a===g.index?'index':Object.keys(g.attributes).find(k=>own(g.attributes[k])===a)??'?'));
  if(++n%JOB_CHUNK===0)yield;
 }
 return geometryFreeStats.freedBytes-before;
}
/** Uploaded so far (marked by installUploadMarks): an attribute three has sent to the GPU. */
export const isUploaded=(a:unknown)=>!!a&&uploadedAt.has(a as object);
/**
 * mem_freeup (Nov 30 2026, lib/graphics/freeAtUpload.ts): free these meshes' CPU copies NOW, right after their upload, without the
 * SETTLE_MS wait. The same eligibility as a pass otherwise (uploaded, plain static BufferAttribute, version 0, >= MIN_BYTES, no own
 * onUploadCallback, not keepCpu, not skinned / morphed, not in a keepCpu subtree: the caller passes only top-level static chunks).
 * `keepShape`: positions and the index stay (the static shadow proxies copy them at Town's mount). Bounds first, the onBeforeFree
 * readers next, then the free. An attribute not yet uploaded is never touched. Returns bytes freed.
 */
export function freeUploadedNow(meshes:readonly T.Object3D[],keepShape=false):number{
 const before=geometryFreeStats.freedBytes,none=new Set<object>();
 for(const o of meshes){
  const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined;
  if(!g?.isBufferGeometry||o.userData.keepCpu===true||g.userData.keepCpu===true||(o as T.SkinnedMesh).isSkinnedMesh||Object.keys(g.morphAttributes).length)continue;
  const list:Attr[]=[];
  for(const k in g.attributes){if(keepShape&&k==='position')continue;const a=own(g.attributes[k]) as Attr;if(eligible(a,Infinity,none))list.push(a);}
  if(!keepShape&&eligible(g.index as Attr,Infinity,none))list.push(g.index as Attr);
  if(!list.length)continue;
  if(g.attributes.position&&!freed.has(g.attributes.position)){if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingSphere)g.computeBoundingSphere();}
  keepBounds(g,list);for(const fn of hooks){try{fn(g,[o]);}catch{/* reader falls back */}}
  const label=(o.name||'(unnamed)')+':';
  for(const a of list)free(a,label+(a===g.index?'index':Object.keys(g.attributes).find(k=>own(g.attributes[k])===a)??'?'));
 }
 const n=geometryFreeStats.freedBytes-before;geometryFreeStats.freedAtUpload+=n;return n;
}
/** Drive a sliceable job in slices of at most `sliceMs`: requestIdleCallback where it exists (timeout `idleTimeoutMs`), otherwise a
 *  task just after an animation frame, skipped while that frame is already late (more than `lateMs` after the frame's start). Returns a
 *  cancel function; `done` gets the job's return value.
 *  lag-2 (Dec 1): Safari / iOS has no requestIdleCallback, so the frame path is the phone path; a phone frame is often "late", and the job
 *  could starve while the copies it frees stay in the JS heap. A late frame is now skipped at most `maxSkips` times in a row. `eager`:
 *  one slice after every frame (never idle-gated, never skipped), for the first pass, which frees the big copies and must not finish
 *  later than the old one-task pass did. */
export function runIdleSlices<R>(job:Generator<void,R,void>,done:(r:R)=>void=()=>{},sliceMs=4,idleTimeoutMs=500,lateMs=12,eager=false,maxSkips=8):()=>void{
 let cancelled=false,handle=0,kind:'idle'|'raf'|'timeout'='timeout';
 const ric=(globalThis as {requestIdleCallback?:(cb:(d:{timeRemaining:()=>number;didTimeout:boolean})=>void,o?:{timeout:number})=>number}).requestIdleCallback;
 const cic=(globalThis as {cancelIdleCallback?:(h:number)=>void}).cancelIdleCallback;
 const slice=(budget:number):boolean=>{const end=performance.now()+Math.max(1,Math.min(sliceMs,budget));let r=job.next();while(!r.done&&performance.now()<end)r=job.next();if(r.done){done(r.value);return true;}return false;};
 let skips=0;
 const next=()=>{
  if(cancelled)return;
  if(ric&&!eager){kind='idle';handle=ric(d=>{if(cancelled)return;if(!slice(d.didTimeout?sliceMs:d.timeRemaining()))next();},{timeout:idleTimeoutMs});return;}
  kind='raf';handle=requestAnimationFrame(t0=>{if(cancelled)return;kind='timeout';handle=window.setTimeout(()=>{if(cancelled)return;
   if(!eager&&performance.now()-t0>lateMs&&skips<maxSkips){skips++;next();return;}// the frame is late: leave it alone, try after the next one
   skips=0;if(!slice(sliceMs))next();},0);});
 };
 next();
 return ()=>{cancelled=true;if(kind==='idle')cic?.(handle);else if(kind==='raf')cancelAnimationFrame(handle);else clearTimeout(handle);};
}

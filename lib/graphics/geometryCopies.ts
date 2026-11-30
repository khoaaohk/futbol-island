import * as T from 'three';
/**
 * Free the CPU copies of the island's geometry once the GPU has them (Nov 30 2026, the iPhone kick-out / memory job; handoff
 * .claude/worktrees/_recovery-nov20/comic-look/audit/KICKOUT-MEMORY-NOV29.md). The island is built in code, so every shape's vertex
 * data lived twice: in a typed array on the JS heap (which counts against the tab's memory on an iPhone, where a tab that grows too
 * large is reloaded: the "kicked back to the title" report) and in a GPU buffer. three never reads a static attribute's array again
 * after uploading it unless someone changes it (needsUpdate) or the WebGL context is lost and rebuilt.
 *
 * What is freed: a mesh / line / points attribute or index that three has uploaded (the prototype onUploadCallback below marks it),
 * is a plain BufferAttribute (not interleaved, not instanced, not morph), static usage, never changed since it was made (version 0),
 * at least MIN_BYTES, and has had SETTLE_MS since its upload (anything animated has bumped its version by then). Excluded subtrees
 * (Town: the player, which the hover raycast reads) are skipped. The geometry's bounding box / sphere are computed first (culling
 * reads them, not the vertices). The array becomes an empty array of the same type (three's upload code checks the type); a read
 * after that is counted (stats.reads, a dev warning) so a session can prove nothing reads it. A changed attribute then uploads
 * nothing (a no-op, not a crash). After a lost WebGL context three cannot re-upload these: Town shows its "Back to the island" card
 * at once instead of waiting for a restore (freedAny()).
 * OFF by default, `&geofree=1` turns it on (Nov 30 2026 read probe, scripts/geofree-reads.cjs: the fishing backdrop, vending close-ups
 * and a clone while walking still read freed arrays; see KICKOUT-MEMORY-NOV29.md before turning it on).
 */
export const MIN_BYTES=4096,SETTLE_MS=12_000;
const uploadedAt=new WeakMap<object,number>();
let installed=false;
/** Mark every attribute's first upload (instances that set their own onUploadCallback keep it and are never freed). */
export function installUploadMarks(){
 if(installed)return;installed=true;
 const proto=T.BufferAttribute.prototype as unknown as {onUploadCallback:()=>void};
 proto.onUploadCallback=function(this:object){if(!uploadedAt.has(this))uploadedAt.set(this,performance.now());};
}
export const geometryFreeStats={freedBytes:0,freedAttributes:0,reads:0,passes:0};
const freed=new WeakSet<object>();
export const freedAny=()=>geometryFreeStats.freedAttributes>0;
export function geometryFreeEnabled(search=typeof location==='undefined'?'':location.search):boolean{
 try{return new URLSearchParams(search).get('geofree')==='1';}catch{return false;}
}
type Attr=T.BufferAttribute&{isInstancedBufferAttribute?:boolean;isInterleavedBufferAttribute?:boolean};
function eligible(a:Attr|null|undefined,now:number):a is Attr{
 if(!a||freed.has(a)||a.isInterleavedBufferAttribute||a.isInstancedBufferAttribute||!(a as T.BufferAttribute).isBufferAttribute)return false;
 if(a.usage!==T.StaticDrawUsage||a.version!==0||!a.array||a.array.byteLength<MIN_BYTES)return false;
 if(Object.prototype.hasOwnProperty.call(a,'onUploadCallback'))return false;
 const t=uploadedAt.get(a);return t!==undefined&&now-t>=SETTLE_MS;
}
function free(a:Attr){
 const Ctor=(a.array as unknown as {constructor:new(n:number)=>T.TypedArray}).constructor,empty=new Ctor(0),bytes=a.array.byteLength;
 freed.add(a);geometryFreeStats.freedBytes+=bytes;geometryFreeStats.freedAttributes++;
 let current:T.TypedArray=empty;let warned=false;
 Object.defineProperty(a,'array',{configurable:true,enumerable:true,
  get(){if(current===empty){geometryFreeStats.reads++;if(!warned&&process.env.NODE_ENV!=='production'){warned=true;console.warn('[geometryCopies] read after free:',a.name||'(unnamed)',new Error().stack?.split('\n')[2]?.trim());}}return current;},
  set(v:T.TypedArray){current=v;}});
}
/** One pass over the scene (cheap: a traversal and a few comparisons per attribute). Returns the bytes freed by this pass. */
export function freeGeometryCopies(scene:T.Object3D,exclude:readonly T.Object3D[]=[],now=performance.now()):number{
 const before=geometryFreeStats.freedBytes;geometryFreeStats.passes++;
 const skip=new Set(exclude);
 // bounds first, for every geometry (two geometries can share one attribute: neither may compute its bounds from a freed array)
 const bounds=(o:T.Object3D)=>{if(skip.has(o))return;const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined;
  if(g&&g.isBufferGeometry&&g.attributes.position&&!freed.has(g.attributes.position)){if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingSphere)g.computeBoundingSphere();}
  for(const c of o.children)bounds(c);};
 bounds(scene);
 const visit=(o:T.Object3D)=>{
  if(skip.has(o))return;
  const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined;
  if(g&&g.isBufferGeometry&&!(o as T.SkinnedMesh).isSkinnedMesh&&!Object.keys(g.morphAttributes).length){
   const list:Attr[]=[];for(const k in g.attributes){const a=g.attributes[k] as Attr;if(eligible(a,now))list.push(a);}
   if(eligible(g.index as Attr,now))list.push(g.index as Attr);
   if(list.length){if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingSphere)g.computeBoundingSphere();for(const a of list)free(a);}
  }
  for(const c of o.children)visit(c);
 };
 visit(scene);
 return geometryFreeStats.freedBytes-before;
}

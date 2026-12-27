import * as T from 'three';
/**
 * Opaque static scenery needs shape, not its many paint materials, in the depth pass.
 *
 * Per-chunk feed (Nov 30 2026, PREBUILT-ISLAND-PLAN.md section 4): a streamed island hands each chunk over once and frees its CPU arrays
 * right after. `planStaticShadowBatches` sizes every bucket from per-chunk metadata alone (no geometry), `beginStaticShadowBatches`
 * allocates each bucket once at its final size, `.addChunk` copies one chunk into its slot (any order; bit-identical to the
 * all-at-once build) and `.finish` returns what `createStaticShadowBatches` returns. That function is now a thin wrapper over them.
 */
/** Per-chunk metadata the plan needs (a pre-built manifest can carry it; `shadowChunkInfo` computes it from a live chunk). */
export type ShadowChunkInfo={
 /** `userData.mergeIndex` (the bake's chunk number), else the mesh name. */
 id:number|string;
 /** Bucket key `island-chunk-<cx>:<cz>:<side>:<shadowSide>`, or null when the chunk is not batched (casts no shadow, transparent,
  *  alpha-tested, alpha / displacement map, clipping planes, custom depth material, material array). */
 key:string|null;
 /** position.count */
 vertexCount:number;
 /** min(index.count (or position.count when unindexed), userData.shadowCount) */
 indexCount:number;
};
type PlanMember={id:number|string;vertex:number;index:number;vertexCount:number;indexCount:number};
export type StaticShadowPlan={groups:{key:string;vertexCount:number;indexCount:number;members:PlanMember[]}[]};
type Chunk=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;

export const shadowChunkId=(o:T.Object3D):number|string=>typeof o.userData.mergeIndex==='number'?o.userData.mergeIndex as number:o.name;
/** The plan metadata of one scene object, or null when it is not an island chunk (only the live object's counts are read, not its arrays). */
export function shadowChunkInfo(object:T.Object3D):ShadowChunkInfo|null{
 if(!(object instanceof T.Mesh)||!object.name.startsWith('island-chunk-'))return null;
 const g=object.geometry as T.BufferGeometry,count=g.getAttribute('position').count;
 const info:ShadowChunkInfo={id:shadowChunkId(object),key:null,vertexCount:count,indexCount:Math.min(g.index?.count??count,(object.userData.shadowCount as number|undefined)??Infinity)};/* shadowCount: world.ts, the kerb depth piece at the end of a chunk casts no shadow */
 if(!object.castShadow||Array.isArray(object.material))return info;
 const m=object.material as T.MeshStandardMaterial;
 if(m.transparent||m.alphaTest>0||m.alphaMap||m.displacementMap||m.clippingPlanes?.length||object.customDepthMaterial&&!object.customDepthMaterial.userData.fv3DepthClass/* lag_fv3 dep's shared depth classes count as none */)return info;
 info.key=object.name.split(':').slice(0,2).join(':')+':'+m.side+':'+m.shadowSide;
 return info;
}
/** Buckets in first-seen order of `infos` (pass them in scene order = mergeIndex order), members in that order, buckets of one dropped. */
export function planStaticShadowBatches(infos:Iterable<ShadowChunkInfo|null|undefined>):StaticShadowPlan{
 const buckets=new Map<string,ShadowChunkInfo[]>();
 for(const info of infos){if(!info||info.key===null)continue;const b=buckets.get(info.key)??[];b.push(info);buckets.set(info.key,b);}
 const groups:StaticShadowPlan['groups']=[];
 for(const [key,list] of buckets){
  if(list.length<2)continue;
  let vertex=0,index=0;const members:PlanMember[]=[];
  for(const i of list){members.push({id:i.id,vertex,index,vertexCount:i.vertexCount,indexCount:i.indexCount});vertex+=i.vertexCount;index+=i.indexCount;}
  groups.push({key,vertexCount:vertex,indexCount:index,members});
 }
 return {groups};
}

export type StaticShadowBatches={stats:{groups:number;casters:number;savedCalls:number};setEnabled(value:boolean):void;dispose():void};
const disabled=():StaticShadowBatches=>({stats:{groups:0,casters:0,savedCalls:0},setEnabled(_value:boolean){},dispose(){}});

/** Allocates every bucket at its final size; feed chunks with `addChunk` (any order), then `finish`. */
const IDENTITY=new T.Matrix4();
/** `fast` (pack-place, lag_packfast): memcpy path for identity-matrix Float32 chunks (see addChunk). */
export function beginStaticShadowBatches(plan:StaticShadowPlan,fast=false){
 const groups=plan.groups.map(g=>({positions:new Float32Array(g.vertexCount*3),indices:new Uint32Array(g.indexCount),members:new Array<Chunk|undefined>(g.members.length),counts:new Int32Array(g.members.length)/* corners each chunk really brought */,left:g.members.length}));
 const slots=new Map<number|string,{group:number;member:number}>();
 plan.groups.forEach((g,gi)=>g.members.forEach((m,mi)=>slots.set(m.id,{group:gi,member:mi})));
 let pending=slots.size;
 return {
  /** Chunks still to come. */
  get pending(){return pending;},
  /** Copies one chunk's world positions + shadow index into its slot; false when the chunk is not batched (nothing to copy).
   *  After it returns, the caller may free the chunk's CPU arrays (the mesh itself stays: the render hook toggles its castShadow). */
  addChunk(mesh:T.Mesh,id:number|string=shadowChunkId(mesh)):boolean{
   const slot=slots.get(id);if(!slot)return false;
   const pm=plan.groups[slot.group].members[slot.member],group=groups[slot.group];
   if(group.members[slot.member])throw new Error('static shadow batches: chunk '+id+' added twice');
   const p=mesh.geometry.getAttribute('position'),idx=mesh.geometry.index,n=Math.min(idx?.count??p.count,(mesh.userData.shadowCount as number|undefined)??Infinity);
   if(p.count>pm.vertexCount||n!==pm.indexCount)throw new Error(`static shadow batches: chunk ${id} counts ${p.count}/${n} differ from the plan ${pm.vertexCount}/${pm.indexCount}`);
   mesh.updateMatrixWorld(true);const v=new T.Vector3(),out=group.positions;
   const pa=(p as T.BufferAttribute).array as ArrayLike<number>|undefined,ia=idx?.array as ArrayLike<number>|undefined;
   // pack-place (lag_packfast): a plain Float32 xyz attribute on an identity world matrix (every pre-built chunk: the slots sit at the
   // scene origin) is copied as is (one memcpy), and the index read straight from its array: the same numbers, no per-vertex Vector3 work
   if(fast&&pa instanceof Float32Array&&p.itemSize===3&&!p.normalized&&!(p as unknown as {isInterleavedBufferAttribute?:boolean}).isInterleavedBufferAttribute&&mesh.matrixWorld.equals(IDENTITY)&&pa.length>=p.count*3)out.set(pa.subarray(0,p.count*3),pm.vertex*3);
   else for(let i=0,o=pm.vertex*3;i<p.count;i++,o+=3){v.fromBufferAttribute(p as T.BufferAttribute,i).applyMatrix4(mesh.matrixWorld);out[o]=v.x;out[o+1]=v.y;out[o+2]=v.z;}
   const ix=group.indices;
   if(fast&&ia&&(ia instanceof Uint16Array||ia instanceof Uint32Array)){const b=pm.vertex;for(let i=0,k=pm.index;i<n;i++)ix[k++]=b+ia[i];}
   else for(let i=0,k=pm.index;i<n;i++)ix[k++]=pm.vertex+(idx?idx.getX(i):i);
   group.counts[slot.member]=p.count;group.members[slot.member]=mesh as Chunk;group.left--;pending--;return true;
  },
  /** Builds the proxies and wraps the shadow render: the same object `createStaticShadowBatches` returns. Throws if a chunk is missing. */
  finish(renderer:T.WebGLRenderer,scene:T.Scene,enabled=true):StaticShadowBatches{
   if(!enabled)return disabled();
   if(pending)throw new Error('static shadow batches: '+pending+' planned chunks never added');
   const stats={groups:0,casters:0,savedCalls:0};
   const built:{members:Chunk[];proxy:T.Mesh;material:T.MeshBasicMaterial;geometry:T.BufferGeometry}[]=[];
   for(let gi=0;gi<groups.length;gi++){
    const g=groups[gi],members=g.members as Chunk[],{positions,indices}=g,to=plan.groups[gi].members;let used=0;
    // PLAY (Dec 27 2026): a welded chunk (WELD-1: fewer corners, same triangles) fills less than its planned slot. The spare room goes, in plan
    // order (so the result does not depend on the order in which the chunks came), and up to 65,535 corners the index takes 2 bytes, not 4:
    // the whole island's copies 23.4 -> 14.1 MB (tests/static-shadow-batches.cjs).
    for(let k=0;k<to.length;k++){const {vertex,index,indexCount}=to[k],n=g.counts[k],d=vertex-used;if(d){positions.copyWithin(used*3,vertex*3,(vertex+n)*3);for(let i=index,e=index+indexCount;i<e;i++)indices[i]-=d;}used+=n;}
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(used*3<positions.length?positions.slice(0,used*3):positions,3));geometry.setIndex(new T.BufferAttribute(used<65536?new Uint16Array(indices):indices,1));geometry.computeBoundingSphere();
    const material=new T.MeshBasicMaterial({side:members[0].material.side});material.shadowSide=members[0].material.shadowSide;
    const proxy=new T.Mesh(geometry,material);proxy.name='static-shadow-batch';proxy.castShadow=true;proxy.visible=false;proxy.matrixAutoUpdate=false;scene.add(proxy);proxy.updateMatrixWorld(true);proxy.matrixWorldAutoUpdate=false;
    built.push({members,proxy,material,geometry});stats.casters+=members.length;
   }
   groups.length=0;
   stats.groups=built.length;
   const original=renderer.shadowMap.render;
   renderer.shadowMap.render=function(...args){
    stats.savedCalls=0;if(!enabled||this.enabled===false||(this.autoUpdate===false&&this.needsUpdate===false))return original.apply(this,args);// a frame that reuses the map: nothing to batch
    // Heat pass 6: a member culled by shadowVisibility (`userData.shadowCulled`, its shadow cannot reach the view) no longer breaks the
    // group into one depth draw per remaining member; the proxy draws it too, which adds only shadow texels nothing on screen samples.
    for(const group of built){let live=0;for(const m of group.members){if(!m.visible||!m.material.visible||!(m.castShadow||m.userData.shadowCulled===true)){live=-1;break;}if(m.castShadow)live++;}
     if(live<2)continue;/* one surviving member: its own draw is the same single call with fewer triangles */group.proxy.visible=true;for(const m of group.members)m.castShadow=false;stats.savedCalls+=live-1;}
    try{return original.apply(this,args);}finally{for(const group of built)if(group.proxy.visible){group.proxy.visible=false;for(const m of group.members)m.castShadow=m.userData.shadowCulled!==true;}}
   };
   return {stats,setEnabled(value:boolean){enabled=value;},dispose(){renderer.shadowMap.render=original;for(const {proxy,geometry,material} of built){proxy.removeFromParent();geometry.dispose();material.dispose();}}};
  },
 };
}

/** All at once from the chunks in the scene (the device-built path): plan from the live chunks, feed them in scene order, finish. */
export function createStaticShadowBatches(renderer:T.WebGLRenderer,scene:T.Scene,enabled:boolean):StaticShadowBatches{
 if(!enabled)return disabled();
 const builder=beginStaticShadowBatches(planStaticShadowBatches(scene.children.map(shadowChunkInfo)));
 for(const object of scene.children)if(object instanceof T.Mesh&&object.name.startsWith('island-chunk-'))builder.addChunk(object);
 return builder.finish(renderer,scene,true);
}

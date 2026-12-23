import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
import {fixIsland} from './colliderFixes';import {pocketBridgesNow} from './pocketBridges';
import * as T from 'three';
import {CHUNK_PREFIX} from './prebuiltMeta';
import {clothWindState,setClothWindState} from '../graphics/clothWind';
import {islandGashaponMachines} from '../gashapon/machines';
import {packWeld} from './islandPacks';
/**
 * Prebuilt island, GAMEPLAY DATA (Nov 30 2026, lane "bake-data"; PREBUILT-ISLAND-PLAN.md §1b, §5).
 *
 * The world image mode skips the build steps that only turn geometry into data (elev-drape's piece work, town-depth, the canopies
 * traverse, batch, merge). Every array those steps would have produced comes from the bake instead, from the SAME Node run that baked
 * the chunks (the scatter is sin-hash based: never recompute it on the device).
 *
 *   serializeWorldData(world, ctx)  bake side: buildTown's returned world → plain JSON (WorldDataV1).
 *   applyWorldData(target, data, ctx)  device side: overwrites the arrays IN PLACE (same array identities; an element whose content
 *     already matches keeps its identity, so references the builders handed out stay valid; aliases between fields, e.g. walls ⊃
 *     roofObstacles, are kept). Two stages:
 *       'pre'   at batch-prep (where image mode resumes after the skipped steps), onto world.ts's LOCAL arrays: the plain data as it
 *               stands before cleanup (obstacles without the Island Line's cleanup-time posts, no walls, no prop specs);
 *       'final' onto the returned world: everything, incl. propSpecs (re-linked to the baked chunks / leftover meshes), the gashapon
 *               swap's vertex runs and the cloth-wind registry.
 */
export const WORLD_DATA_VERSION=1;
/** Class (a), plain data, in apply order (an alias always points to an earlier field). `walls` = buildings' boxes + roofObstacles. */
export const DATA_FIELDS=['buildings','roofObstacles','obstacles','walkSurfaces','canopies','landingExclusions','surfaceAreas','roads','roadJunctions','destinations','assets','signalHeads','walls'] as const;
/** Class (a), small plain objects, written in place. */
export const DATA_OBJECTS=['squareArrival','arcadeDoor','storeDoor','railAudit'] as const;
type Row=Record<string,unknown>;
/** One array of plain rows, by column: `shapes` = the distinct key orders, `s[i]` the row's shape (-1: an alias), `cols[k]` the values
 *  of key k for the rows that have it, in row order; `alias` = [row, field index, index in that field]. */
export type TableV1={n:number;shapes:string[][];s:number[];cols:Record<string,unknown[]>;alias?:[number,number,number][]};
/** A buffer reference: a baked chunk's position attribute (stable chunk key) or a leftover object's (name#rank path from the scene). */
export type RefV1={c:string}|{o:string[]};
export type PropSpecV1=Record<string,unknown>;
export type WorldDataV1={
 v:1;
 fields:Record<string,TableV1>;objects:Record<string,unknown>;
 /** obstacles pushed during cleanup (trainRunning.ts crossings / boards): the last N rows, left out of the 'pre' stage */
 cleanupObstacles:number;
 propSpecs:PropSpecV1[];
 gashapon:[string,{r:RefV1;s:number;n:number}[]][];
 cloth:{nextId:number;seeds:[string,number[]][]};
};
export type SerializeCtx={
 scene:T.Object3D;
 /** stable key of a chunk mesh (prebuiltMeta.chunkKeyOf with the bake's KeyCtx) */
 chunkKey:(mesh:T.Mesh)=>string;
 /** obstacles.length right before createTrainRunning (the bake wraps it); default: no cleanup rows */
 obstaclesBeforeCleanup?:number;
};
export type ApplyCtx={
 scene:T.Object3D;
 /** the device's chunk meshes by stable key (prebuiltIsland: after applyChunkMeta) */
 chunks:ReadonlyMap<string,T.Mesh>;
};

// ---- tables ----------------------------------------------------------------------------------------------------------------------
/** plain: a primitive, an array or an object literal (any realm: Node's vm sandboxes have their own Object.prototype) */
const isPlain=(v:unknown)=>{if(v===null||typeof v!=='object'||Array.isArray(v))return true;const p=Object.getPrototypeOf(v);return p===null||Object.getPrototypeOf(p)===null&&p.constructor?.name==='Object';};
function encodeTable(rows:readonly Row[],fi:number,seen:Map<object,[number,number]>):TableV1{
 const shapes:string[][]=[],shapeIx=new Map<string,number>(),s:number[]=[],cols:Record<string,unknown[]>={},alias:[number,number,number][]=[];
 rows.forEach((r,i)=>{const at=seen.get(r);if(at&&at[0]!==fi){alias.push([i,at[0],at[1]]);s.push(-1);return;}if(!at)seen.set(r,[fi,i]);
  const keys=Object.keys(r).filter(k=>r[k]!==undefined),sig=keys.join(',');let k=shapeIx.get(sig);if(k===undefined){k=shapes.length;shapes.push(keys);shapeIx.set(sig,k);}s.push(k);
  for(const key of keys){const v=r[key];if(typeof v==='function'||!isPlain(v))throw new Error(`world data: ${key} is not plain data`);(cols[key]??=[]).push(v);}});
 return {n:rows.length,shapes,s,cols,...(alias.length?{alias}:{})};}
function decodeRows(t:TableV1,resolved:Row[][]):Row[]{const at:Record<string,number>={},out:Row[]=new Array(t.n),al=new Map((t.alias??[]).map(a=>[a[0],a] as const));
 for(let i=0;i<t.n;i++){const sh=t.s[i];if(sh<0){const a=al.get(i)!;out[i]=resolved[a[1]][a[2]];continue;}
  const r:Row={};for(const k of t.shapes[sh]){const j=at[k]??0;at[k]=j+1;r[k]=structuredClone(t.cols[k][j]);}out[i]=r;}
 return out;}
const sameRow=(a:Row,b:Row)=>{const ka=Object.keys(a).filter(k=>a[k]!==undefined),kb=Object.keys(b).filter(k=>b[k]!==undefined);if(ka.length!==kb.length)return false;
 for(const k of ka){const x=a[k],y=b[k];if(x===y)continue;if(typeof x==='object'&&typeof y==='object'&&JSON.stringify(x)===JSON.stringify(y))continue;if(Number.isNaN(x)&&Number.isNaN(y))continue;return false;}return true;};
const rowSig=(r:Row)=>JSON.stringify(Object.keys(r).sort().map(k=>[k,r[k]]));
/** Overwrite `arr` in place with `rows`: an existing element with equal content keeps its identity (written fresh only if changed). */
function writeInPlace(arr:Row[],rows:Row[]):Row[]{const pool=new Map<string,Row[]>();for(const o of arr){if(!o||typeof o!=='object')continue;const k=rowSig(o);const l=pool.get(k);if(l)l.push(o);else pool.set(k,[o]);}
 const out=rows.map(r=>{const l=pool.get(rowSig(r));if(l&&l.length){const o=l.shift()!;if(sameRow(o,r))return o;}return r;});
 arr.length=0;for(const r of out)arr.push(r);return arr;}
function writeObject(o:Record<string,unknown>,v:Record<string,unknown>){for(const k of Object.keys(o))if(!(k in v))delete o[k];
 for(const [k,x] of Object.entries(v)){const cur=o[k];if(Array.isArray(cur)&&Array.isArray(x)){cur.length=0;for(const e of x)cur.push(structuredClone(e));}else o[k]=structuredClone(x);}}

// ---- buffer references -----------------------------------------------------------------------------------------------------------
/** name#rank per level from `root` (rank among siblings of the same name): stable when unrelated siblings come and go. */
export function objectPath(root:T.Object3D,o:T.Object3D):string[]{const path:string[]=[];let c:T.Object3D|null=o;
 while(c&&c!==root){const p:T.Object3D|null=c.parent;if(!p)throw new Error('object not under the scene: '+o.name);let rank=0;for(const s of p.children){if(s===c)break;if(s.name===c.name)rank++;}path.push(c.name+'#'+rank);c=p;}
 return path.reverse();}
export function findByPath(root:T.Object3D,path:readonly string[]):T.Object3D|null{let c:T.Object3D|null=root;
 for(const step of path){const i=step.lastIndexOf('#'),name=step.slice(0,i),rank=+step.slice(i+1);let n=0,next:T.Object3D|null=null;
  {const kids:T.Object3D[]=(c as T.Object3D).children;for(const s of kids)if(s.name===name){if(n===rank){next=s;break;}n++;}}if(!next)return null;c=next;}
 return c;}
function refIndex(scene:T.Object3D){const byAttr=new Map<unknown,T.Object3D>();scene.traverse(o=>{const g=(o as T.Mesh).geometry;const p=g&&g.getAttribute?.('position');if(p&&!byAttr.has(p))byAttr.set(p,o);});return byAttr;}
function refOf(o:T.Object3D,ctx:SerializeCtx):RefV1{return o.name.startsWith(CHUNK_PREFIX)?{c:ctx.chunkKey(o as T.Mesh)}:{o:objectPath(ctx.scene,o)};}
function resolveObject(r:RefV1,ctx:ApplyCtx):T.Object3D{const o='c' in r?ctx.chunks.get(r.c):findByPath(ctx.scene,r.o);if(!o)throw new Error('world data: unresolved '+JSON.stringify(r));return o;}
const positionOf=(o:T.Object3D)=>(o as T.Mesh).geometry.getAttribute('position') as T.BufferAttribute;

// ---- serialise -------------------------------------------------------------------------------------------------------------------
type GashaponRun={attribute:T.BufferAttribute;start:number;count:number};
/** The gashapon swap's runs, read back from world.gashaponStatic (a closure): hide(id) records its update ranges, show(id) restores. */
function gashaponRuns(world:Record<string,unknown>):[string,GashaponRun[]][]{
 const gs=world.gashaponStatic as {hide(id:string):void;show(id:string):void;has(id:string):boolean}|undefined;if(!gs)return [];
 const proto=T.BufferAttribute.prototype,orig=proto.addUpdateRange,out:[string,GashaponRun[]][]=[];let log:GashaponRun[]=[];
 proto.addUpdateRange=function(this:T.BufferAttribute,start:number,count:number){log.push({attribute:this,start:start/3,count:count/3});return orig.call(this,start,count);};
 try{for(const m of islandGashaponMachines()){if(!gs.has(m.id))continue;log=[];gs.hide(m.id);const runs=log;log=[];gs.show(m.id);for(const r of runs)r.attribute.clearUpdateRanges();out.push([m.id,runs]);}}
 finally{proto.addUpdateRange=orig;}
 return out;}
export function serializeWorldData(world:Record<string,unknown>,ctx:SerializeCtx):WorldDataV1{
 const seen=new Map<object,[number,number]>(),fields:Record<string,TableV1>={};
 DATA_FIELDS.forEach((k,fi)=>{const v=world[k];if(!Array.isArray(v))throw new Error('world data: '+k+' missing');fields[k]=encodeTable(v as Row[],fi,seen);});
 const objects:Record<string,unknown>={};for(const k of DATA_OBJECTS)objects[k]=JSON.parse(JSON.stringify(world[k]));
 const obstacles=world.obstacles as Row[],cleanupObstacles=ctx.obstaclesBeforeCleanup===undefined?0:obstacles.length-ctx.obstaclesBeforeCleanup;
 const owners=refIndex(ctx.scene),refAttr=(a:unknown):RefV1=>{const o=owners.get(a);if(!o)throw new Error('world data: a prop buffer outside the scene');return refOf(o,ctx);};
 // stadium-join: lag_stadium2's cut (stadium2/mount.ts s2Cut) takes the old bowl's props out of the scene; their specs are not baked (default world: none skipped)
 const propSpecs=(world.propSpecs as Row[]).filter(spec=>!Array.isArray(spec.parts)||(spec.parts as {attribute:unknown}[]).every(p=>owners.has(p.attribute))).map(spec=>{const o:Row={};for(const [k,v] of Object.entries(spec)){if(v===undefined)continue;
   if(k==='parts')o.parts=(v as {attribute:unknown;start:number;count:number;gain?:number}[]).map(p=>{const q:Row={r:refAttr(p.attribute),s:p.start,n:p.count};for(const [pk,pv] of Object.entries(p))if(pk!=='attribute'&&pk!=='start'&&pk!=='count'&&pv!==undefined)q[pk]=pv;return q;});
   else if(k==='light'){const l=v as {mesh:T.Object3D;index:number};o.light={r:refOf(l.mesh,ctx),i:l.index};}
   else{if(!isPlain(v))throw new Error('world data: propSpec.'+k+' is not plain');o[k]=JSON.parse(JSON.stringify(v));}}return o;});
 const gashapon=gashaponRuns(world).map(([id,runs])=>[id,runs.map(r=>({r:refAttr(r.attribute),s:r.start,n:r.count}))] as [string,{r:RefV1;s:number;n:number}[]]);
 return {v:1,fields,objects,cleanupObstacles,propSpecs,gashapon,cloth:clothWindState()};}

// ---- apply -----------------------------------------------------------------------------------------------------------------------
/** The gashapon swap over the given runs: world.ts gashaponStatic's own code. */
export function makeGashaponStatic(byId:Map<string,{attribute:T.BufferAttribute;start:number;count:number;saved?:Float32Array}[]>){return {
 hide(id:string){for(const r of byId.get(id)??[]){if(r.saved)continue;const a=r.attribute.array as Float32Array,from=r.start*3,n=r.count*3;r.saved=a.slice(from,from+n);
  for(let i=from+3;i<from+n;i+=3){a[i]=a[from];a[i+1]=a[from+1];a[i+2]=a[from+2];}r.attribute.clearUpdateRanges();r.attribute.addUpdateRange(from,n);r.attribute.needsUpdate=true;}},
 show(id:string){for(const r of byId.get(id)??[]){if(!r.saved)continue;(r.attribute.array as Float32Array).set(r.saved,r.start*3);r.attribute.clearUpdateRanges();r.attribute.addUpdateRange(r.start*3,r.saved.length);r.attribute.needsUpdate=true;r.saved=undefined;}},
 has:(id:string)=>(byId.get(id)?.length??0)>0,
};}
/** WELD-1 (lag_weld, DARK): a vertex run of a baked chunk is handed to the weld (islandPackWeld.ts), which re-points its start / count
 *  when that chunk keeps each stored vertex once. Off: nothing. */
function weldRun<R>(q:R,ref:unknown):R{packWeld.r?.(q as {start:number;count:number},ref);return q;}/* a declaration: a generic arrow breaks the tests' TS loaders */
/**
 * Write the bake's data into `target`. 'pre': `target` holds world.ts's local arrays at batch-prep (any subset of DATA_FIELDS /
 * DATA_OBJECTS; `walls` is ignored: world.ts builds it at return). 'final': `target` is the returned world (needs `ctx`).
 */
export function* applyWorldData__steps(target:Record<string,unknown>,data:WorldDataV1,stage:'pre'|'final'='final',ctx?:ApplyCtx):Generator<unknown,void,unknown>{
 if(data.v!==1)throw new Error('world data: version '+data.v);if(paceDue())yield;
 const resolved:Row[][]=[];if(paceDue())yield;
 for(let fi=0;fi<DATA_FIELDS.length;fi++){if(paceDue())yield;const k=DATA_FIELDS[fi];let rows=decodeRows(data.fields[k],resolved);/* title-smooth: a loop (was forEach) so a title slice may stop between fields */
  if(k==='obstacles'&&stage==='pre'&&data.cleanupObstacles)rows=rows.slice(0,rows.length-data.cleanupObstacles);
  const arr=target[k];if(Array.isArray(arr)&&!(stage==='pre'&&k==='walls'))rows=writeInPlace(arr as Row[],rows).slice();
  resolved[fi]=rows;}if(paceDue())yield;
 for(const k of DATA_OBJECTS){if(paceDue())yield;const o=target[k];if(o&&typeof o==='object')writeObject(o as Record<string,unknown>,data.objects[k] as Record<string,unknown>);}if(paceDue())yield;
 if(stage==='pre')return;if(paceDue())yield;
 if(Array.isArray(target.obstacles)&&Array.isArray(target.assets))fixIsland(target.obstacles as {x:number;z:number;w:number;d:number}[],target.assets as {x:number;z:number}[],pocketBridgesNow);if(paceDue())yield;/* GROUND-FIX: the boxes as drawn, with today's pocket fills (colliderFixes.ts) */
 if(!ctx)throw new Error('world data: the final stage needs the scene and the chunks');if(paceDue())yield;
 const specs=target.propSpecs as Row[]|undefined;if(paceDue())yield;
 if(specs){const fresh=data.propSpecs.map(s=>{const o:Row={};for(const [k,v] of Object.entries(s)){
    if(k==='parts')o.parts=(v as Row[]).map(p=>{const q:Row={attribute:positionOf(resolveObject(p.r as RefV1,ctx)),start:p.s,count:p.n};for(const [pk,pv] of Object.entries(p))if(pk!=='r'&&pk!=='s'&&pk!=='n')q[pk]=pv;return weldRun(q,p.r);});
    else if(k==='light'){const l=v as {r:RefV1;i:number};o.light={mesh:resolveObject(l.r,ctx),index:l.i};}
    else o[k]=structuredClone(v);}return o;});
  // a spec the device already built over the same buffer run (plaza flags, stadium lamps) keeps its identity
  const key=(s:Row)=>{const p=(s.parts as {attribute:unknown;start:number;count:number}[])[0];return s.kind+':'+p.start+':'+p.count;},pool=new Map<string,Row[]>();
  for(const s of specs){if(paceDue())yield;const k=key(s);const l=pool.get(k);if(l)l.push(s);else pool.set(k,[s]);}
  const out=fresh.map(f=>{const l=pool.get(key(f));const i=l?l.findIndex(s=>(s.parts as {attribute:unknown}[])[0].attribute===(f.parts as {attribute:unknown}[])[0].attribute):-1;
   if(i<0)return f;const s=l!.splice(i,1)[0];for(const k of Object.keys(s))delete s[k];Object.assign(s,f);return s;});
  specs.length=0;for(const s of out)specs.push(s);}if(paceDue())yield;
 const gs=target.gashaponStatic as Record<string,unknown>|undefined;if(paceDue())yield;
 if(gs){const byId=new Map(data.gashapon.map(([id,runs])=>[id,runs.map(r=>weldRun({attribute:positionOf(resolveObject(r.r,ctx)),start:r.s,count:r.n},r.r))]));Object.assign(gs,makeGashaponStatic(byId));}if(paceDue())yield;
 setClothWindState(data.cloth);
}
/** title-smooth: the same build in one call (other callers, tests); the warm uses applyWorldData__steps. */
export function applyWorldData(...a:Parameters<typeof applyWorldData__steps>){return drainSteps(applyWorldData__steps(...a));}
/** Position attributes that the prop reactions and the gashapon swap will write (their chunks must keep CPU arrays). */
export function propBuffers(world:Record<string,unknown>):Set<unknown>{const s=new Set<unknown>();for(const spec of (world.propSpecs as {parts:{attribute:unknown}[]}[])??[])for(const p of spec.parts)s.add(p.attribute);return s;}

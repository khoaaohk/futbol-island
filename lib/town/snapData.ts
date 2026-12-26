import * as T from 'three';
import type {PackChunk} from './islandPacks';
import {chunkToGeometry} from './islandPacksThree';
import {findByPath} from './prebuiltData';
/**
 * Snapshot mode HANDLES + LEFTOVERS (Dec 1 2026, snap-bake, DOWNLOAD-ONLY-PLAN-DEC1.md P2a): the reference consumer of the bake's
 * `handles` file and `leftovers` pack (scripts/bake-island-snap.cjs). Not used by the game yet: P2b calls these from world.ts when
 * `pb_snap` skips the static builders. Checked in Node by tests/snap-bake.cjs.
 */
/** Typed arrays travel as {$ta: 'f32' | 'f64' | 'u32' | 'u16' | 'u8' | 'i32' | 'i16' | 'i8', b64} (little-endian bytes, exact). */
export type SnapTyped={$ta:string;b64:string};
export type LeftoverRecord={path:string;type:string;name:string;parent:string;pos:number[];quat:number[];scale:number[];world:number[];
 mat?:string|string[];cast?:boolean;recv?:boolean;vis:boolean;ro:number;fc:boolean;ud:string[];
 /** pack chunk key of its geometry ('lo:<n>'); absent for groups and LIVE objects */chunk?:string;
 /** set: made by a LIVE constructor at run time (handles.live[].id), never from the pack */live?:string;
 /** 'group': an Object3D the skipped builders made that holds leftovers; 'moved': an object made before the region, moved inside it */
 kind?:'mesh'|'group'|'moved';
 /** snap-load: the object's plain userData values (ownDraw, depthOwn, skipRoofObstacle ...) */udv?:Record<string,boolean|number|string>};
export type LiveObject={id:string;why:string;ctor:string;objects:string[]};
export type SnapHandlesV1={v:1;look:string;
 lampSites:{x:number;z:number;ground:number;poolWidth?:number;poolDepth?:number;chunk?:string}[];
 farmDecor:unknown[];
 /** world.westPark as built (orchard: the 30 orchard trees Town.tsx:1587 hands to createStadiumOrchard) */westPark:{orchard:unknown[]}&Record<string,unknown>;
 /** world.stadium (buildStadium stats) */stadium:Record<string,unknown>;summitTreeSites:unknown[];stationLanterns:unknown[];cayArchLanterns:unknown[];
 /** night-glow (Dec 6 2026): the comic glow spots the skipped builders registered (comicProps.glowSpot), in order */glowSpots?:{x:number;y:number;z:number;floor:number;r:number;halo:number}[];
 depthCrossings:{x:number;z:number;vertical:boolean}[];trainMoved:number;leftovers:LeftoverRecord[];live:LiveObject[];
 /** snap-load: umbrella registrations of the skipped builders, in order (leftover canopy path, floor, target boxes [min xyz, max xyz]) */umbrellas?:{path:string;floor:number|null;boxes:number[][];radius:number}[]};

const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function b64bytes(s:string):Uint8Array{const n=s.replace(/=+$/,'').length,out=new Uint8Array(Math.floor(n*3/4));let o=0,acc=0,bits=0;
 for(let i=0;i<n;i++){acc=acc<<6|B64.indexOf(s[i]);bits+=6;if(bits>=8){bits-=8;out[o++]=acc>>bits&255;}}return out;}
const CTORS:Record<string,{new(b:ArrayBuffer):ArrayLike<number>}>={f32:Float32Array,f64:Float64Array,u32:Uint32Array,u16:Uint16Array,u8:Uint8Array,i32:Int32Array,i16:Int16Array,i8:Int8Array};
/** A handles value with its typed arrays restored (deep; plain JSON otherwise). */
export function decodeSnapValue<V=unknown>(v:unknown):V{
 if(v===null||typeof v!=='object')return v as V;if(Array.isArray(v))return v.map(decodeSnapValue) as V;
 const o=v as Record<string,unknown>;if(typeof o.$ta==='string'&&typeof o.b64==='string'){const C=CTORS[o.$ta];if(!C)throw new Error('snap: typed '+o.$ta);const b=b64bytes(o.b64);return new C(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)) as V;}
 const out:Record<string,unknown>={};for(const k of Object.keys(o))out[k]=decodeSnapValue(o[k]);return out as V;}
/**
 * Re-creates the static leftover meshes under `scene` from the leftovers pack's chunks (`chunks` by key) and materials by table key;
 * groups first (parents before children, same names / transforms), LIVE records skipped (their constructors run instead).
 * Returns the created objects by path.
 */
export function placeLeftovers(scene:T.Object3D,h:SnapHandlesV1,chunks:ReadonlyMap<string,PackChunk>,materialByKey:(key:string)=>T.Material):Map<string,T.Object3D>{
 const made=new Map<string,T.Object3D>(),parentOf=(p:string)=>p===''?scene:made.get(p)??findByPath(scene,p.split('/'));
 for(const r of h.leftovers){if(r.live||r.kind==='moved')continue;let o:T.Object3D;
  if(r.kind==='group')o=new T.Group();else{const c=chunks.get(r.chunk!);if(!c)throw new Error('snap: leftover chunk missing '+r.chunk);const g=chunkToGeometry(c);
   const m=Array.isArray(r.mat)?r.mat.map(materialByKey):materialByKey(r.mat!);
   o=r.type==='LineSegments'?new T.LineSegments(g,m as T.Material):r.type==='Line'?new T.Line(g,m as T.Material):r.type==='Points'?new T.Points(g,m as T.Material):new T.Mesh(g,m);
   o.castShadow=!!r.cast;o.receiveShadow=!!r.recv;}
  o.name=r.name;o.position.fromArray(r.pos);o.quaternion.fromArray(r.quat);o.scale.fromArray(r.scale);o.visible=r.vis;o.renderOrder=r.ro;o.frustumCulled=r.fc;
  const parent=parentOf(r.parent);if(!parent)throw new Error('snap: leftover parent missing '+r.parent);parent.add(o);made.set(r.path,o);}
 // moved: objects the kept steps made, at the place the skipped steps moved them to
 for(const r of h.leftovers){if(r.kind!=='moved')continue;const o=findByPath(scene,r.path.split('/'));if(!o)throw new Error('snap: moved object missing '+r.path);o.position.fromArray(r.pos);o.quaternion.fromArray(r.quat);o.scale.fromArray(r.scale);}
 return made;}
/** One small array that points into the pack's unzipped block keeps all of it: 46 index lists of together 22 KB held 5.6 MB for the whole visit
 *  (Dec 26 2026). The small ones get a copy of their own; the big ones are let go when they are on the graphics card. */
function ownSmall(g:T.BufferGeometry):T.BufferGeometry{
 for(const a of [...Object.values(g.attributes),g.index] as (T.BufferAttribute|null)[]){const v=a?.array as T.TypedArray|undefined;if(a&&v?.length&&v.byteLength<=16384&&v.buffer.byteLength>v.byteLength)(a as {array:T.TypedArray}).array=v.slice();}
 return g;}
/**
 * snap-load (P2b): the device's placement, in RECORD order under the same parents (so every objectPath name rank is the final scene's):
 * baked groups and meshes from the pack (materials by table key, plain userData values restored), LIVE records from `live(record)`
 * (an object a LIVE constructor made: moved under its parent with the record's transform; 'skip' = placed by world.ts itself, e.g.
 * the ferry block / the train tube root). Throws on anything missing (the caller fails the pre-built load: never a half-built island).
 */
export function placeSnapLeftovers(scene:T.Object3D,h:SnapHandlesV1,chunks:ReadonlyMap<string,PackChunk>,materialByKey:(key:string)=>T.Material,live:(r:LeftoverRecord)=>T.Object3D|'skip'|null):Map<string,T.Object3D>{
 const made=new Map<string,T.Object3D>(),parentOf=(p:string)=>p===''?scene:made.get(p)??findByPath(scene,p.split('/'));
 for(const r of h.leftovers){if(r.kind==='moved')continue;let o:T.Object3D;
  if(r.live){const got=live(r);if(got==='skip')continue;if(!got)throw new Error('snap: LIVE object missing '+r.path);o=got;o.removeFromParent();}
  else if(r.kind==='group')o=new T.Group();
  else{const c=chunks.get(r.chunk!);if(!c)throw new Error('snap: leftover chunk missing '+r.chunk);const g=ownSmall(chunkToGeometry(c));
   const m=Array.isArray(r.mat)?r.mat.map(materialByKey):materialByKey(r.mat!);
   o=r.type==='LineSegments'?new T.LineSegments(g,m as T.Material):r.type==='Line'?new T.Line(g,m as T.Material):r.type==='Points'?new T.Points(g,m as T.Material):new T.Mesh(g,m);
   o.castShadow=!!r.cast;o.receiveShadow=!!r.recv;if(r.udv)Object.assign(o.userData,r.udv);}
  o.name=r.name;o.position.fromArray(r.pos);o.quaternion.fromArray(r.quat);o.scale.fromArray(r.scale);o.visible=r.vis;o.renderOrder=r.ro;o.frustumCulled=r.fc;
  if(!o.matrixAutoUpdate)o.updateMatrix();
  const parent=parentOf(r.parent);if(!parent)throw new Error('snap: leftover parent missing '+r.parent);parent.add(o);o.updateMatrixWorld(true);made.set(r.path,o);}
 for(const r of h.leftovers){if(r.kind!=='moved')continue;const o=findByPath(scene,r.path.split('/'));if(!o)throw new Error('snap: moved object missing '+r.path);o.position.fromArray(r.pos);o.quaternion.fromArray(r.quat);o.scale.fromArray(r.scale);}
 return made;}

import * as T from 'three';
import {bindFarFade} from '../graphics/farFade';
import {DRESS_SHADOW_NEAR} from '../graphics/comicHeatTrim';
import {lampNear2} from './lampPost';
import {palmsCast} from './shoreHills/palmCast';
import {TEX_SIG_AS} from './texSigAs';
/**
 * Prebuilt island, per-chunk metadata + stable material keys (Nov 30 2026, lane "bake-data"; PREBUILT-ISLAND-PLAN.md §1a, §3, §4).
 *
 * Today a merged chunk is named `island-chunk-<cellX>:<cellZ>:<material.uuid>:<castShadow>[:cd]` and `material.uuid` is random per
 * session, so a baked chunk cannot name its material. `stableMaterialKey` replaces the uuid with a key built only from what the
 * material IS (a fingerprint of its settings, textures by size + settings, its program cache key) plus an ordinal among materials
 * whose fingerprints are equal (in a deterministic order the caller gives: see `materialKeys`). The bake and the device compute the
 * same keys; a key the device cannot find means "this bake does not fit this build": fall back to the device build.
 *
 * `serializeChunkMeta` / `applyChunkMeta` carry everything the chunk merge (world.ts chunk-merge) puts on a chunk mesh besides its
 * geometry: userData (pieces, shadowCount, lampLod, mergeIndex), the lamp positions, cast / receive shadow, matrix flags, bounds,
 * the draw range, region membership, the arcade neon flag, keepCpu, and the hooks (shadow-pass draw range, far-lamp LOD, far fade,
 * comic-dressing shadow cut), re-bound with the SAME functions the merge uses (`bindShadowCount`, `bindLampLod`, `bindShadowCut`
 * below are the merge's own code moved here so world.ts can call them too; `bindFarFade` is farFade.ts's).
 */

// ---- hashing ---------------------------------------------------------------------------------------------------------------------
/** 64-bit FNV-1a over a string (two 32-bit halves), 16 hex. Deterministic in every engine. */
export function hash64(s:string):string{let h1=0x811c9dc5,h2=0xcbf29ce4;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,0x01000193)>>>0;h2=Math.imul(h2^(c+i*31&0xffff),0x01000193)>>>0;}
 return h1.toString(16).padStart(8,'0')+h2.toString(16).padStart(8,'0');}
const num=(v:number)=>Number.isFinite(v)?Math.round(v*1e6)/1e6:String(v);
/** A texture by its engine-independent settings only (lane "keys", Nov 30 2026: Chrome gave 417 of 977 chunks other keys than the
 *  bake). NOT its class name (minified in the browser bundle: "hl" vs "CanvasTexture"), NOT its image / canvas size (a canvas sized
 *  from font metrics differs between engines; the Node stubs fake it), NOT `anisotropy` (set from the renderer's capabilities). */
function textureSig(t:T.Texture):unknown{const f=t as T.Texture&{isCanvasTexture?:boolean;isDataTexture?:boolean;isVideoTexture?:boolean;isCompressedTexture?:boolean;isCubeTexture?:boolean};
 const kind=f.isCanvasTexture?'canvas':f.isDataTexture?'data':f.isVideoTexture?'video':f.isCompressedTexture?'compressed':f.isCubeTexture?'cube':'tex';
 return {tex:kind,name:t.name,mapping:t.mapping,wrap:[t.wrapS,t.wrapT],mag:t.magFilter,min:t.minFilter,
  fmt:t.format,type:t.type,cs:t.colorSpace,flipY:t.flipY,mips:t.generateMipmaps,pma:t.premultiplyAlpha,
  rep:[num(t.repeat.x),num(t.repeat.y)],off:[num(t.offset.x),num(t.offset.y)],ctr:[num(t.center.x),num(t.center.y)],rot:num(t.rotation),ud:plain(t.userData,2),
  ...TEX_SIG_AS.get(t)/* tex-load: a baked picture keys as the canvas texture it replaces (lib/town/texSigAs.ts) */};}
/** A JSON-able picture of a value: numbers rounded to 1e-6, colours as hex, vectors as arrays, textures by size + settings, no functions. */
function plain(v:unknown,depth:number):unknown{
 if(v===null||v===undefined)return null;const ty=typeof v;
 if(ty==='number')return num(v as number);if(ty==='string'||ty==='boolean')return v;if(ty==='function'||ty==='symbol'||ty==='bigint')return undefined;
 const o=v as Record<string,unknown>&{isColor?:boolean;isVector2?:boolean;isVector3?:boolean;isVector4?:boolean;isTexture?:boolean;isMatrix3?:boolean;isMatrix4?:boolean;isEuler?:boolean;isObject3D?:boolean};
 if(o.isColor)return '#'+(v as T.Color).getHexString();
 if(o.isVector2||o.isVector3||o.isVector4||o.isEuler)return (v as T.Vector3).toArray().map(x=>typeof x==='number'?num(x):x);
 if(o.isMatrix3||o.isMatrix4)return (v as T.Matrix4).elements.map(num);
 if(o.isTexture)return textureSig(v as T.Texture);
 if(o.isObject3D)return 'obj:'+(v as T.Object3D).type;
 if(ArrayBuffer.isView(v))return 'ta:'+(v as unknown as {length:number}).length;
 if(depth<=0)return '…';
 if(Array.isArray(v))return v.map(x=>plain(x,depth-1));
 const out:Record<string,unknown>={};for(const k of Object.keys(o).sort()){if(k==='uuid'||k==='id'||k==='version'||k==='defaultAttributeValues'||k.startsWith('_'))continue;/* defaultAttributeValues: set by the merge (dropped uv), after the device computes its keys */const p=plain(o[k],depth-1);if(p!==undefined)out[k]=p;}return out;}
/** What a material IS, as a stable string: every own setting (no uuid / id / version), textures by size + settings, the shaders of a
 *  ShaderMaterial (hashed), and `customProgramCacheKey()` (the far-fade / stadium-night / wind patches). */
export function materialSignature(m:T.Material):string{
 const s=plain(m,3) as Record<string,unknown>;
 const sh=m as T.ShaderMaterial;if(sh.isShaderMaterial){s.vertexShader=hash64(sh.vertexShader||'');s.fragmentShader=hash64(sh.fragmentShader||'');}
 return m.type+'|'+programKey(m)+'|'+JSON.stringify(s);}
/** `customProgramCacheKey()` without function SOURCE in it: three's default (and every custom key that calls it) returns
 *  `onBeforeCompile.toString()`, which is minified in the browser and not in the Node bake (the main cause of the 417 mismatches).
 *  The patch is reduced to "patched or not"; custom keys' own tags (far fade, wind, stadium night, ...) stay. */
function programKey(m:T.Material):string{const own=Object.prototype.hasOwnProperty.call(m,'onBeforeCompile'),obc=m.onBeforeCompile;
 const stub=function(){} as unknown as T.Material['onBeforeCompile'];stub.toString=()=>own?'obc':'-';
 let key='';try{m.onBeforeCompile=stub;key=m.customProgramCacheKey();}catch{key='!';}finally{if(own)m.onBeforeCompile=obc;else delete (m as {onBeforeCompile?:unknown}).onBeforeCompile;}
 return key;}
/** The fingerprint the device checks: type + a hash of the signature. */
export const materialFingerprint=(m:T.Material)=>m.type+':'+hash64(materialSignature(m));

// ---- stable keys -----------------------------------------------------------------------------------------------------------------
export type KeyCtx={
 /** Every material that can own a chunk, in a deterministic order (ties between equal fingerprints are numbered in this order).
  *  Use `chunkMaterialOrder` on the bake side and the same rule on the device. */
 order:readonly T.Material[];
 /** Filled by `materialKeys`: material → key (cache). */
 keys?:Map<T.Material,string>;
};
/** Keys for a list of materials: `<type>:<hash>` and, from the second material with the same fingerprint, `#<n>` (n = its rank among
 *  the equal ones in `order`). Equal fingerprints are materials with identical settings (e.g. two canvas sign textures of one size,
 *  drawn with different words): the rank keeps them apart. */
export function materialKeys(order:readonly T.Material[]):Map<T.Material,string>{const out=new Map<T.Material,string>(),seen=new Map<string,number>();
 for(const m of order){if(out.has(m))continue;const f=materialFingerprint(m),n=seen.get(f)??0;seen.set(f,n+1);out.set(m,n?f+'#'+n:f);}return out;}
/** The stable key of one material (paint batch materials, textured / special materials alike). */
export function stableMaterialKey(material:T.Material,ctx:KeyCtx):string{
 if(!ctx.keys)ctx.keys=materialKeys(ctx.order);let k=ctx.keys.get(material);
 if(k===undefined){k=materialFingerprint(material)+'#x'+ctx.keys.size;ctx.keys.set(material,k);}// not in `order`: still unique, but not portable
 return k;}
/** A chunk's stable key: `<cellX>:<cellZ>:<materialKey>:<castShadow>[:cd]` (the merge's batch key with the uuid replaced). */
export function chunkKey(cell:string,materialKey:string,castShadow:boolean,cd:boolean):string{return `${cell}:${materialKey}:${castShadow}${cd?':cd':''}`;}
export const CHUNK_PREFIX='island-chunk-';
/** Parse a chunk mesh's name (`island-chunk-<cx>:<cz>:<uuid>:<cast>[:cd]`). */
export function chunkNameParts(mesh:T.Mesh):{cell:string;cast:boolean;cd:boolean}{
 const rest=mesh.name.slice(CHUNK_PREFIX.length),uuid=(mesh.material as T.Material).uuid,i=rest.indexOf(':'+uuid+':');
 const cell=i>=0?rest.slice(0,i):rest.split(':').slice(0,2).join(':'),tail=i>=0?rest.slice(i+uuid.length+2):rest.split(':').slice(-2).join(':');
 return {cell,cast:tail.startsWith('true'),cd:tail.endsWith(':cd')};}
/** The stable key of an existing chunk mesh. */
export function chunkKeyOf(mesh:T.Mesh,ctx:KeyCtx):string{const p=chunkNameParts(mesh);return chunkKey(p.cell,stableMaterialKey(mesh.material as T.Material,ctx),p.cast,p.cd);}
/** Bake-side order: the chunks' materials in merge order (mergeIndex), first use. */
export function chunkMaterialOrder(chunks:readonly T.Mesh[]):T.Material[]{const out:T.Material[]=[],seen=new Set<T.Material>();
 for(const m of [...chunks].sort((a,b)=>(a.userData.mergeIndex as number)-(b.userData.mergeIndex as number))){const mat=m.material as T.Material;if(!seen.has(mat)){seen.add(mat);out.push(mat);}}return out;}

// ---- hooks: the chunk merge's own binders (world.ts chunk-merge; same code, moved here so the merge and the prebuilt path share it) ----
/** Kerb depth / near lamps: the shadow pass draws only the first `count` indices (userData.shadowCount, read by the shadow proxies). */
export function bindShadowCount(mesh:T.Mesh,count:number){const g=mesh.geometry;mesh.userData.shadowCount=count;
 mesh.onBeforeShadow=()=>{g.setDrawRange(0,count);};mesh.onAfterShadow=()=>{g.setDrawRange(0,Infinity);};}
/** Far lamps (lampPost.ts LAMP_LOD): the near range [farIdx, all] while a lamp of this chunk (`lamps`: x, y, z per lamp) is within
 *  lampNear2(), else [0, near lamps' start]. */
export function bindLampLod(mesh:T.Mesh,lamps:Float32Array,farIdx:number,nearIdx:number){const merged=mesh.geometry,L=lamps,total=merged.index!.count,farEnd=total-nearIdx;
 mesh.userData.lampLod={farIdx,nearIdx,lamps:L.length/3};mesh.userData.lampSpots=L;
 mesh.onBeforeRender=(_r,_s,camera)=>{const e=camera.matrixWorld.elements,r2=lampNear2();let near=false;for(let i=0;i<L.length;i+=3){const dx=L[i]-e[12],dy=L[i+1]-e[13],dz=L[i+2]-e[14];if(dx*dx+dy*dy+dz*dz<r2){near=true;break;}}
  if(near)merged.setDrawRange(farIdx,total-farIdx);else merged.setDrawRange(0,farEnd);};}
/** Heat trim 3 (comicHeatTrim.ts): a casting comic-dressing batch skips the shadow pass while all of it is past DRESS_SHADOW_NEAR m. */
export function bindShadowCut(mesh:T.Mesh){const g=mesh.geometry;if(!g.boundingSphere)g.computeBoundingSphere();const sp=g.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld),cx=sp.center.x,cy=sp.center.y,cz=sp.center.z,r=sp.radius;
 mesh.onBeforeShadow=(_r,_o,camera)=>{const e=camera.matrixWorld.elements,d=Math.hypot(e[12]-cx,e[13]-cy,e[14]-cz)-r;if(d>DRESS_SHADOW_NEAR)g.setDrawRange(0,0);};mesh.onAfterShadow=()=>{g.setDrawRange(0,Infinity);};}

// ---- regions (world.ts cleanup: the cay / isle / west sets used by setVisible and updateSharks) -----------------------------------
/** Same boxes and rule as world.ts cleanup (cayRegion / isleRegion / westRegion, `inside`, chunkCell). */
export const CHUNK_REGIONS={cay:[220,-330,800,20],isle:[440,-30,870,300],west:[((globalThis as {__fiStadium2Land?:{S2_WEST_REGION_MIN_X:number}|null}).__fiStadium2Land||{S2_WEST_REGION_MIN_X:-420}).S2_WEST_REGION_MIN_X/* lag_stadium2: the west extension (stadium2Land.ts; world.ts westRegion reads the same) */,-330,-100,300]} as const;
export function chunkRegion(mesh:T.Mesh):'cay'|'isle'|'west'|null{
 const [cx,cz]=chunkNameParts(mesh).cell.split(':').map(Number);if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
 mesh.updateMatrixWorld();const b=mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
 const inside=(r:readonly number[])=>b.min.x>=r[0]-1&&b.max.x<=r[2]+1&&b.min.z>=r[1]-1&&b.max.z<=r[3]+1;
 if(cx>=8&&cz>=0&&inside(CHUNK_REGIONS.isle))return 'isle';
 if(cx>=5&&!(cx<=7&&cz>=0&&cz<=2)&&inside(CHUNK_REGIONS.cay))return 'cay';
 if(cx<=-3&&inside(CHUNK_REGIONS.west))return 'west';
 return null;}

// ---- per-chunk metadata ----------------------------------------------------------------------------------------------------------
export type ChunkMetaV1={
 key:string;i:number;mat:string;fp:string;cast:boolean;recv:boolean;cd:boolean;
 pieces:{starts:number[];kinds:string[]};
 shadowCount?:number;
 lampLod?:{farIdx:number;nearIdx:number;lamps:number;spots:number[]};
 fade?:true;cut?:true;neon?:true;keepCpu?:true;
 sphere:[number,number,number,number];box:[number,number,number,number,number,number];
 /** draw range at rest: [start, count] (count -1 = Infinity) */
 draw:[number,number];
 region:'cay'|'isle'|'west'|null;
 /** Object3D flags as the merge leaves them */
 flags:{mAuto:boolean;mwAuto:boolean;vis:boolean;fc:boolean;ro:number};
};
export type MetaCtx=KeyCtx&{
 /** Lamp positions per chunk (bake: probed from the merge's hook, `probeLampSpots`; or mesh.userData.lampSpots when the merge uses bindLampLod). */
 lampSpots?:(mesh:T.Mesh)=>Float32Array|undefined;
 /** Position attributes the prop reactions / gashapon swap read (createPropReactions keepCpu's them): their chunks keep CPU arrays. */
 keepCpu?:ReadonlySet<unknown>;
 /** The arcade neon glass (world.ts arcadeNeonGlass); default: the one unlit vertex-colour MeshBasicMaterial without a map. */
 isNeon?:(m:T.Material)=>boolean;
};
const neonGuess=(m:T.Material)=>m.type==='MeshBasicMaterial'&&(m as T.MeshBasicMaterial).vertexColors&&!(m as T.MeshBasicMaterial).map&&m.toneMapped===false;
const isFadeMaterial=(m:T.Material)=>m.name==='far-fade'&&(()=>{try{return m.customProgramCacheKey()==='far-fade';}catch{return false;}})();
export function serializeChunkMeta(mesh:T.Mesh,ctx:MetaCtx):ChunkMetaV1{
 const g=mesh.geometry,mat=mesh.material as T.Material,p=chunkNameParts(mesh),mk=stableMaterialKey(mat,ctx);
 if(!g.boundingSphere)g.computeBoundingSphere();if(!g.boundingBox)g.computeBoundingBox();const s=g.boundingSphere!,b=g.boundingBox!;
 const pieces=mesh.userData.pieces as {starts:number[];kinds:string[]};
 const out:ChunkMetaV1={key:chunkKey(p.cell,mk,p.cast,p.cd),i:mesh.userData.mergeIndex as number,mat:mk,fp:materialFingerprint(mat),cast:mesh.castShadow&&p.cast/* not palmCast.ts's: the page's switch says that one */,recv:mesh.receiveShadow,cd:p.cd,
  pieces:{starts:[...pieces.starts],kinds:[...pieces.kinds]},sphere:[s.center.x,s.center.y,s.center.z,s.radius],box:[b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z],
  draw:[g.drawRange.start,g.drawRange.count===Infinity?-1:g.drawRange.count],region:chunkRegion(mesh),
  flags:{mAuto:mesh.matrixAutoUpdate,mwAuto:mesh.matrixWorldAutoUpdate,vis:mesh.visible,fc:mesh.frustumCulled,ro:mesh.renderOrder}};
 if(mesh.userData.shadowCount!==undefined)out.shadowCount=mesh.userData.shadowCount as number;
 const ll=mesh.userData.lampLod as {farIdx:number;nearIdx:number;lamps:number}|undefined;
 if(ll){const spots=(mesh.userData.lampSpots as Float32Array|undefined)??ctx.lampSpots?.(mesh);if(!spots||spots.length!==ll.lamps*3)throw new Error('lamp positions unknown for '+out.key);out.lampLod={...ll,spots:Array.from(spots)};}
 if(isFadeMaterial(mat))out.fade=true;
 if(p.cd&&mesh.castShadow&&out.shadowCount===undefined)out.cut=true;
 if((ctx.isNeon??neonGuess)(mat))out.neon=true;
 if(ctx.keepCpu?.has(g.getAttribute('position')))out.keepCpu=true;
 return out;}
/** Put a chunk's metadata on a mesh built from baked geometry (material already set): name, userData, flags, bounds, draw range and
 *  the hooks, in the merge's order (shadow count, lamp LOD, far fade, shadow cut). Returns what world.ts keeps per chunk. */
export function applyChunkMeta(mesh:T.Mesh,meta:ChunkMetaV1):{neon:boolean;region:ChunkMetaV1['region'];keepCpu:boolean}{
 const g=mesh.geometry;mesh.name=CHUNK_PREFIX+meta.key;mesh.userData.mergeIndex=meta.i;mesh.userData.pieces={starts:meta.pieces.starts,kinds:meta.pieces.kinds};
 g.boundingSphere=new T.Sphere(new T.Vector3(meta.sphere[0],meta.sphere[1],meta.sphere[2]),meta.sphere[3]);
 g.boundingBox=new T.Box3(new T.Vector3(meta.box[0],meta.box[1],meta.box[2]),new T.Vector3(meta.box[3],meta.box[4],meta.box[5]));
 if(meta.shadowCount!==undefined)bindShadowCount(mesh,meta.shadowCount);
 if(meta.lampLod)bindLampLod(mesh,new Float32Array(meta.lampLod.spots),meta.lampLod.farIdx,meta.lampLod.nearIdx);
 mesh.castShadow=meta.cast||palmsCast(meta.pieces.kinds,meta.shadowCount);
 if(meta.fade)bindFarFade(mesh);
 if(meta.cut)bindShadowCut(mesh);
 mesh.receiveShadow=meta.recv;mesh.matrixAutoUpdate=meta.flags.mAuto;mesh.matrixWorldAutoUpdate=meta.flags.mwAuto;mesh.visible=meta.flags.vis;mesh.frustumCulled=meta.flags.fc;mesh.renderOrder=meta.flags.ro;
 g.setDrawRange(meta.draw[0],meta.draw[1]<0?Infinity:meta.draw[1]);
 return {neon:!!meta.neon,region:meta.region,keepCpu:!!meta.keepCpu};}
/** Bake helper: the lamp positions of a merged chunk whose merge did not keep them (world.ts today: a closure in onBeforeRender), read
 *  back exactly by asking the hook about each candidate lamp (every `userData.lampNear` the builders set) with a zero radius. `setR2`
 *  replaces lampNear2 for the probe. Node only. */
export function probeLampSpots(mesh:T.Mesh,candidates:readonly (readonly [number,number,number])[],setR2:(r2:number)=>void):Float32Array{
 const g=mesh.geometry,keep=[g.drawRange.start,g.drawRange.count],cam=new T.PerspectiveCamera(),out:number[]=[],seen=new Set<string>();
 const ll=mesh.userData.lampLod as {farIdx:number};setR2(1e-6);
 try{for(const c of candidates){const k=c[0]+':'+c[2];if(seen.has(k))continue;cam.matrixWorld.makeTranslation(c[0],c[1],c[2]);g.setDrawRange(0,0);
   mesh.onBeforeRender(null as unknown as T.WebGLRenderer,null as unknown as T.Scene,cam,g,mesh.material as T.Material,null as unknown as T.Group);
   if(g.drawRange.start===ll.farIdx&&g.drawRange.count===g.index!.count-ll.farIdx){seen.add(k);out.push(c[0],c[1],c[2]);}}}
 finally{g.setDrawRange(keep[0],keep[1]);}
 return new Float32Array(out);}
/** Device-side order (image mode, at batch-objects: the merged pieces' shells still carry their materials): every material of a mesh
 *  the batch pass would take (world.ts batchObject's test), first visit in `town.traverse` order. Append the batch-derived materials
 *  (shared paints, far-fade / stadium twins, windowPaint) after it; they never share a fingerprint with an own material. The bake's
 *  merge order (`chunkMaterialOrder`) gives the same keys (tests/prebuilt-data.cjs). */
export function traversalMaterialOrder(town:T.Object3D):T.Material[]{const out:T.Material[]=[],seen=new Set<T.Material>();
 town.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh||Array.isArray(m.material)||m.userData.umbrellaAnimated||m.userData.ownDraw||m.parent?.name==='southeast-ferry')return;const mat=m.material as T.Material;if(!seen.has(mat)){seen.add(mat);out.push(mat);}});
 return out;}

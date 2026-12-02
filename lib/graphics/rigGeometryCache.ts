import type * as T from 'three';
/**
 * mem_rigshare (Dec 1 2026, rig-share): character body-part geometries made ONCE and shared by every rig (createPlayer:
 * the player, townsfolk, match players, coaches, remote players), instead of a new SphereGeometry / CylinderGeometry per part
 * per character (~40 per rig, ~200 rigs at load). Reference-counted: a rig's dispose RELEASES what it acquired; the geometry is
 * disposed once, after its last user lets go: an entry with no users is kept IDLE for TRIM_MS (then trimRigGeometry disposes it), because
 * townsfolk / friends release their hidden classic body right after their build (islandNpcs / remoteAvatars releaseHiddenClassic), so
 * without the idle time every rig would re-make the set the previous one just let go (the shared set is ~2 MB of CPU arrays in all).
 * Key = geometry type + its exact parameters (or, for a merged joint mesh, the exact source keys and matrices: lib/graphics/batchMeshes.ts),
 * so two keys are equal only when the vertex data would be bit-identical.
 * Copy on write: nothing in the rig paths edits a shared geometry today (inventory Dec 1); a future per-character edit must first call
 * ownRigPart(root, mesh) (lib/graphics/player.ts) so the edit lands on the rig's own clone and the shared one keeps its other users.
 * A shared geometry carries userData.rigShareKey (its key); `&mem_rigshare=0` (lib/memSwitches.ts) = one geometry set per rig as before.
 */
/** users: rig uses (acquire / release); pins: merged entries made from this one (held while they exist). */
type Entry={geometry:T.BufferGeometry;users:number;pins:number;deps:string[]};
const cache=new Map<string,Entry>();
/** Stats for tests / probes: made = geometries constructed through the cache, disposed = disposed at the last release. */
export const rigGeometryStats={made:0,acquired:0,released:0,disposed:0};
/** The shared geometry for `key` (made with `make` the first time); every call must be matched by one release. `deps`: keys this one
 *  is made from (a merged joint's source parts) are held for as long as it lives, so the next rig's sources are not re-made each time
 *  their last other user lets go (they are small; the merge is what costs). */
export function acquireRigGeometry(key:string,make:()=>T.BufferGeometry,deps?:readonly string[]):T.BufferGeometry{
 let e=cache.get(key);
 if(!e){const geometry=make();geometry.userData.rigShareKey=key;const held=[...new Set(deps??[])].filter(k=>cache.has(k));for(const k of held)cache.get(k)!.pins++;
  e={geometry,users:0,pins:0,deps:held};cache.set(key,e);rigGeometryStats.made++;}
 e.users++;rigGeometryStats.acquired++;return e.geometry;
}
/** How long an entry nobody uses is kept for the next rig before it is disposed. */
export const TRIM_MS=30_000;
let trimTimer:ReturnType<typeof setTimeout>|null=null;
function scheduleTrim(){if(trimTimer!==null||typeof setTimeout!=='function')return;
 trimTimer=setTimeout(()=>{trimTimer=null;trimRigGeometry();},TRIM_MS);(trimTimer as {unref?:()=>void}).unref?.();}
/** Release one use of `key`; at zero users the entry goes idle (disposed by the next trim). False when the key is not held. */
export function releaseRigKey(key:string):boolean{
 const e=cache.get(key);if(!e||e.users<=0)return false;rigGeometryStats.released++;
 if(--e.users===0)scheduleTrim();
 return true;
}
/** Dispose every idle entry (no users) once and drop it; a merged entry's sources it held are released (and trimmed too). */
export function trimRigGeometry():number{let n=0;
 for(let again=true;again;){again=false;
  for(const [key,e] of cache){if(e.users>0||e.pins>0)continue;cache.delete(key);delete e.geometry.userData.rigShareKey;e.geometry.dispose();rigGeometryStats.disposed++;n++;
   for(const k of e.deps){const d=cache.get(k);if(d&&d.pins>0&&--d.pins===0&&d.users===0)again=true;}}}
 return n;
}
/** True when `g` is a live shared geometry of this cache. */
export function isSharedRigGeometry(g:T.BufferGeometry|null|undefined):boolean{
 const key=g?.userData?.rigShareKey;return typeof key==='string'&&cache.get(key)?.geometry===g;
}
/** Release `g` if it is a shared one (true), else false (the caller owns it and disposes it itself). */
export function releaseRigGeometry(g:T.BufferGeometry):boolean{
 return isSharedRigGeometry(g)?releaseRigKey(g.userData.rigShareKey as string):false;
}
/** Release a shared geometry, or dispose an owned one: what a rig's dispose does with each geometry in its list. */
export function releaseOrDispose(g:T.BufferGeometry){if(!releaseRigGeometry(g))g.dispose();}
/** Copy on write: give `mesh` its own clone of a shared geometry before an edit (no-op on an owned one). `list` (the rig's dispose
 *  list) has the shared entry swapped for the clone, so the rig disposes the clone and releases the shared one now. */
export function ownRigGeometry(mesh:T.Mesh,list:T.BufferGeometry[]):T.BufferGeometry{
 const g=mesh.geometry;if(!isSharedRigGeometry(g))return g;
 const own=g.clone();own.userData={...g.userData};delete own.userData.rigShareKey;mesh.geometry=own;// three's copy() shares the userData object
 const i=list.indexOf(g);if(i<0){list.push(own);return own;}// not this rig's use: nothing to release
 list[i]=own;releaseRigGeometry(g);return own;
}
/** Entries (live and idle): key -> users (tests / probes). */
export function rigGeometryEntries():Map<string,number>{const out=new Map<string,number>();for(const [k,e] of cache)out.set(k,e.users);return out;}

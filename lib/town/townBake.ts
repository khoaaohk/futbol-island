/**
 * Town bake (P3 of DOWNLOAD-ONLY-PLAN-DEC1, Dec 1 2026; scripts/bake-town.cjs writes it, TOWN-BAKE-HANDOFF.md). Behind `&pb_town=1`
 * (default OFF: ships dark). What the Town scene build computed from the world data alone now comes from the bake:
 *  - npc   townsfolk placement DECISIONS, 3 small ints per townsperson (index order of NPC_DIALOGUES):
 *          s = spot search: -1 none walkable (the authored spot) | radius*16 + angle step;
 *          m = which of the 4 wander points passed safeNpcPath (bit k = step k);
 *          t = traveller's best line: -1 none longer than 1 m | dir*256 + k0*16 + k1 (end steps of 0.5 m toward -1 / +1).
 *          The device rebuilds the floats with the same expressions (lib/graphics/islandNpcs.ts), so nothing is quantised.
 *  - ramps planRideRamps + planRoofRamps (exact JSON).
 *  - shore the top-down shore raster (lib/graphics/islandShore.ts sampleIslandHeights) as 4 byte planes, file `town-shore`.
 * Each part is checked before use (version, the gameplay file's sha1 = the bake it belongs to, NPC definition hash, obstacle count, raster
 * size); a part that fails is computed as before (beacon `town:fallback <part> <why>`). Light module: no three, no React. Never throws.
 */
import {beacon} from '../loadBeacon';import {pbSwitchDefault} from '../prebuiltPath';
export const TOWN_BAKE_V=1;
export type TownRamp={id:string;x:number;z:number;yaw:number;width:number;length:number;height:number;label:string;base?:number;cannon?:boolean;landingOnly?:boolean;target?:{x:number;z:number;height:number}};
export type TownBakeV1={v:number;gameplay:string;npcSig:string;npc:number[];ramps:TownRamp[];rampSig:{obstacles:number;roads:number;paths:number;buildings:number};shore?:{w:number;h:number;raw:number}};
export type NpcPlanCode={s:number;m:number;t:number};

/** `pb_town`: ON BY DEFAULT on the pre-built path (Dec 2 2026: on for everyone; owner tested everything-on on an iPhone XS on live;
 *  lib/prebuiltPath.ts pbSwitchDefault: the device-build path fetches no town file and places townsfolk as before); `&pb_town=0` = off
 *  everywhere (today's computation); `&pb_town=1` on; `&pb_town=check` on + the device also computes everything and reports the
 *  differences (verifier). */
function param():string|null{try{return typeof location==='undefined'?null:new URLSearchParams(location.search).get('pb_town');}catch{return null;}}
/** area-load: `&pb_area=1` ships with the town bake (its shore planes replace the GPU shore bake that needs every ground chunk); `&pb_town=0` still turns it off. */
function areaParam():boolean{try{return typeof location!=='undefined'&&new URLSearchParams(location.search).get('pb_area')==='1';}catch{return false;}}
export const townBakeOn=():boolean=>{const v=param();return v==='1'||v==='check'||(v===null&&(areaParam()||pbSwitchDefault()));};
export const townBakeCheck=():boolean=>param()==='check';

/** FNV-1a (32-bit) over a string. */
export function fnv(s:string):string{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}return (h>>>0).toString(16);}
type NpcDefLike={id:string;x:number;z:number;travel?:unknown;pose?:unknown;swim?:unknown;floor?:unknown;activity?:unknown;freestyle?:unknown};
/** What the placement depends on in each definition (ids, spots, the kinds that skip the search / the wander route). */
export function npcSig(defs:readonly NpcDefLike[]):string{return fnv(defs.map(d=>[d.id,d.x,d.z,String(d.travel??''),d.pose?1:0,d.swim?1:0,d.floor?1:0,d.activity?1:0,d.freestyle===undefined?'':String(d.freestyle)].join(',')).join(';'));}

let bake:TownBakeV1|null=null,shore:Uint8Array|null=null,later:(()=>Promise<Uint8Array>)|null=null,used=false;
/** prebuiltIsland.ts (manifest step): the block and the shore planes as fetched, with the gameplay file they must belong to. `get`: the planes were
 *  left where they are, the finished field is on its way; this fetches them if it does not come. */
export function setTownBake(b:unknown,gameplaySha:string|undefined,shoreBytes:Uint8Array|null,get:typeof later=null){
 bake=null;shore=null;later=null;
 try{const t=b as TownBakeV1;if(!t||typeof t!=='object'){beacon('town:fallback all missing');return;}
  if(t.v!==TOWN_BAKE_V){beacon('town:fallback all v'+t.v);return;}
  if(!gameplaySha||t.gameplay!==gameplaySha){beacon('town:fallback all bake-id');return;}
  bake=t;
  if(t.shore&&shoreBytes&&shoreBytes.length===t.shore.w*t.shore.h*4)shore=shoreBytes;else if(t.shore&&get)later=get;else if(t.shore)beacon('town:fallback shore bytes');
 }catch{bake=null;shore=null;}
}
/** Tests only. */
export function _townReset(){bake=null;shore=null;later=null;used=false;shoreFile=null;}
let shoreFile:Promise<Uint8Array|null>|null=null;
/** lag_shore (Dec 3 2026): the pre-built shore field file (`shore-field` in world-index.json, lib/graphics/shoreFieldCodec.ts), its
 *  download started by prebuiltIsland.ts beside the arrival set (never awaited there); islandShore.ts decodes it. */
export function setShoreFieldFile(p:Promise<Uint8Array|null>|null){shoreFile=p;if(p)p.catch(()=>{});}
/** The file's bytes (a promise), or null: only with the baked shore planes in use or within reach (the field was made from them). */
export function shoreFieldFile():Promise<Uint8Array|null>|null{return townShoreReady()?shoreFile:null;}
const off=()=>!townBakeOn()||!bake;
function once(){if(!used){used=true;beacon('town:baked');}}

/** The townsfolk plan for these definitions, or null (computed as today). */
export function townNpcPlan(defs:readonly NpcDefLike[]):Int32Array|null{
 if(off())return null;const b=bake!;
 try{if(!Array.isArray(b.npc)||b.npc.length!==defs.length*3){beacon('town:fallback npc count');return null;}
  if(b.npcSig!==npcSig(defs)){beacon('town:fallback npc sig');return null;}
  once();return Int32Array.from(b.npc);}catch{return null;}
}
/** The ride ramps, or null. `seen` = what Town has at that point (the counts the bake saw). */
export function townRamps(seen:{obstacles:number;roads:number;paths:number;buildings:number}):TownRamp[]|null{
 if(off())return null;const b=bake!;
 try{const s=b.rampSig;if(!s||s.obstacles!==seen.obstacles||s.roads!==seen.roads||s.paths!==seen.paths||s.buildings!==seen.buildings){beacon(`town:fallback ramps ${seen.obstacles}/${s?.obstacles}`);return null;}
  once();return JSON.parse(JSON.stringify(b.ramps)) as TownRamp[];}catch{return null;}
}
/** area-load: the baked shore planes are in and will be used (pb_town on, not the check mode), or the finished field is on its way and they can still be
 *  fetched: the GPU shore bake needs no ground chunks. */
export function townShoreReady():boolean{return !off()&&!!(shore||later)&&!townBakeCheck();}
/** The raster (townShore), fetched first if it was left out. Null when it does not come either; townShoreReady() says no from then on. */
export async function townShoreLoad(w:number,h:number):Promise<Uint8Array|null>{
 const get=later,of=bake;
 if(get&&!shore&&of?.shore){let b:Uint8Array|null=null;try{b=await get();}catch{/* said below */}
  if(bake===of&&later===get){later=null;if(b?.length===of.shore.w*of.shore.h*4)shore=b;beacon(shore?'town:shore late':'town:fallback shore late');}}
 return townShore(w,h);}
/** The shore raster (w*h*4 bytes, 4 planes R,G,B,A in readback row order), or null. */
export function townShore(w:number,h:number):Uint8Array|null{
 if(off()||!shore)return null;if(bake!.shore!.w!==w||bake!.shore!.h!==h){beacon('town:fallback shore size');return null;}once();return shore;}

/** The shore stands (islandShore.ts): the planes and the unzipped file it was made from (6.5 MB) are not kept for the rest of the visit. A second
 *  island on this page is built on the device and draws its shore there too (setTownBake again, or the GPU render). */
export function townShoreDone(){shore=later=null;shoreFile=null;}

/** Encode / decode one townsperson's plan code (tests, the bake). */
export const packNpc=(c:NpcPlanCode)=>[c.s,c.m,c.t];
export const travelCode=(dir:number,k0:number,k1:number)=>dir*256+k0*16+k1;

/** `&pb_town=check`: the device computed `part` as today; compare with the bake (JSON), beacon + window.__townCheck[part] for the verifier. */
export function townCheck(part:string,computed:unknown,baked:unknown,detail?:string){
 try{const a=JSON.stringify(computed),b=JSON.stringify(baked),ok=a===b;beacon(`town:check ${part} ${ok?'ok':'DIFF'}${detail?' '+detail:''}`.slice(0,72));
  const w=window as unknown as {__townCheck?:Record<string,unknown>};(w.__townCheck??={})[part]={ok,detail:detail??''};return ok;}catch{return false;}
}
/** The bake's townsfolk codes vs the computed ones, for the indices computed so far (`made`); null = no bake. */
export function townCheckNpc(defs:readonly NpcDefLike[],computed:Int32Array,made:readonly number[]){
 if(!bake)return null;const b=bake.npc;let diff=0;const bad:string[]=[];
 for(const i of made)for(let k=0;k<3;k++)if(b[i*3+k]!==computed[i*3+k]){diff++;if(bad.length<4)bad.push(defs[i].id+':'+k);break;}
 return townCheck('npc',diff,0,`${made.length} made ${diff} diff ${bad.join(' ')}`);
}

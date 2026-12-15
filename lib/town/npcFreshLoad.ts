/**
 * Y1 talk split (Dec 15 2026): the talk dialog loads ONE islander's fresh pool when a chat opens, instead of carrying the whole book
 * (lib/town/npcFresh.ts, ~950 KB) in its chunk. Files: public/npc-fresh/<FRESH_VER>/<id>.json or area-<area>.json (~4.6 KB, ~2 KB
 * gzip; immutable), written by scripts/gen-npc-fresh.cjs from the same source, so the text is unchanged. A failed / slow fetch
 * (FRESH_LOAD_MS) = no fresh pool: the chat runs on the islander's base content, as with an empty book. Each file is fetched once per page.
 */
import type {NpcDefinition} from './npcDialogues';
import type {NpcFresh} from './npcFreshTypes';
import {FRESH_AREA_IDS,FRESH_NPC_IDS,FRESH_VER} from './npcFreshIndex';
export const FRESH_LOAD_MS=8000;
const own=new Set(FRESH_NPC_IDS.split(',')),areas=new Set(FRESH_AREA_IDS.split(','));
const done=new Map<string,NpcFresh|null>(),busy=new Map<string,Promise<NpcFresh|null>>();
/** Which file holds this islander's pool (null = none: base content only, or `npc.fresh` inline). */
export function freshFile(npc:Pick<NpcDefinition,'id'|'area'|'fresh'>):string|null{
 if(npc.fresh)return null;if(own.has(npc.id))return npc.id;return npc.area&&areas.has(npc.area)?'area-'+npc.area:null;}
/** The pool if it is already here: undefined = still to load; null = none. */
export function freshNow(npc:Pick<NpcDefinition,'id'|'area'|'fresh'>):NpcFresh|null|undefined{const f=freshFile(npc);return f?done.get(f):null;}
export function loadFresh(npc:Pick<NpcDefinition,'id'|'area'|'fresh'>):Promise<NpcFresh|null>{
 const f=freshFile(npc);if(!f)return Promise.resolve(null);if(done.has(f))return Promise.resolve(done.get(f)!);
 let p=busy.get(f);if(p)return p;
 p=new Promise<NpcFresh|null>(resolve=>{const t=setTimeout(()=>resolve(null),FRESH_LOAD_MS);
  fetch(`/npc-fresh/${FRESH_VER}/${f}.json`).then(r=>r.ok?r.json() as Promise<NpcFresh>:null).catch(()=>null).then(v=>{clearTimeout(t);resolve(v&&Array.isArray(v.topics)?v:null);});})
  .then(v=>{busy.delete(f);if(v)done.set(f,v);return v;});/* a miss is retried on the next chat; this one runs on base content */
 busy.set(f,p);return p;}

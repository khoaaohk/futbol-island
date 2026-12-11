/**
 * Stadium stores (stadium upgrade S2, Dec 10 2026; research "Futbol Union Stadium research Dec 10" section 4, option C for the
 * weekend: BOTH entrance stores are shop fronts with a tap-to-view panel). DARK behind `&lag_stadium2=1`; this module is only
 * reached through lazy chunks (the store fronts and the panel), never from the first load.
 *
 * The stock lives in ./storeCatalog.json (data, no code): two stores, 4-6 items each, the game's OWN fictional gear (Kit Shop
 * presets and one gashapon picture), so stock changes are a data edit. Later the same shape can be served like
 * /api/stadium-sponsors with an /admin swap; `validateCatalog` is what any served copy must pass before it is shown.
 *
 * Kid-safe (research 0.7, lib/site/safety.ts promises "no links, no tracking, and they never ask kids to buy anything"):
 * VIEW-ONLY. No price, no buy, no link, no form. `partner` fields stay null: the "Store partner" frames show empty.
 */
import raw from './storeCatalog.json';

/** Kinds the game can already draw: jersey / ball / boots (the Kit Shop's own art); anything else is a flat picture card. */
export type StoreItemKind='jersey'|'ball'|'boots'|'scarf'|'cap';
export type StoreItem={id:string;name:string;kind:StoreItemKind;
 /** The existing art it shows: `jersey:<Kit Shop jersey preset>`, `ball:<ball preset>`, `boots:<boot preset>`, `toy:<gashapon toy icon>`. */
 asset:string;
 /** One or two kid-friendly sentences (<= DESCRIPTION_MAX characters). */
 text:string;
 /** A partner's slot for this item: always null in the neutral build. */
 partner:null};
export type Store={id:string;name:string;
 /** Where it stands (for people, not code). */
 zone:string;
 /** The store sign's colours (a different frame and colour from the stadium's own fascia name). */
 sign:{ground:string;ink:string};
 partner:null;
 /** 2-3 item ids shown in the 3D window display. */
 window:string[];
 items:StoreItem[]};
export type StoreCatalog={v:1;stores:Store[]};

export const DESCRIPTION_MAX=140,NAME_MAX=32,ITEMS_MIN=4,ITEMS_MAX=6;
export const DRAWN_KINDS:readonly StoreItemKind[]=['jersey','ball','boots'];
export const ASSET_RE=/^(jersey|ball|boots|toy):[a-z0-9-]+$/;
/** Words a kid-facing store may never show (purchase, price, ordering). Matched as whole words, case-insensitive; "$" anywhere. */
export const FORBIDDEN_WORDS:readonly string[]=['buy','price','$','shop now','order','checkout','cart','sale','discount','offer','deal'];
export function forbiddenIn(text:string):string|null{
 const t=text.toLowerCase();
 for(const w of FORBIDDEN_WORDS){if(w==='$'){if(t.includes('$'))return w;continue;}
  if(new RegExp('(^|[^a-z])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(s|es|ed|ing)?([^a-z]|$)').test(t))return w;}
 return null;
}

/** Every reason the catalogue is not showable (empty = fine). Pure: tests and any served copy run it. */
export function validateCatalog(c:unknown):string[]{
 const out:string[]=[];const cat=c as StoreCatalog;
 if(!cat||cat.v!==1||!Array.isArray(cat.stores)||cat.stores.length<1)return ['not a v1 catalogue with stores'];
 const ids=new Set<string>();
 for(const s of cat.stores){
  if(!s||typeof s.id!=='string'||!/^[a-z0-9-]+$/.test(s.id))out.push('bad store id');
  if(ids.has(s.id))out.push('duplicate id '+s.id);ids.add(s.id);
  if(typeof s.name!=='string'||!s.name||s.name.length>NAME_MAX)out.push(s.id+': bad name');
  if(s.partner!==null)out.push(s.id+': partner must stay empty');
  if(!Array.isArray(s.items)||s.items.length<ITEMS_MIN||s.items.length>ITEMS_MAX)out.push(s.id+': needs '+ITEMS_MIN+'-'+ITEMS_MAX+' items');
  const mine=new Map((s.items??[]).map(i=>[i.id,i] as const));
  if(!Array.isArray(s.window)||s.window.length<2||s.window.length>3||s.window.some(w=>!mine.has(w)||!DRAWN_KINDS.includes(mine.get(w)!.kind)))out.push(s.id+': window needs 2-3 of its own drawn items (jersey / ball / boots)');
  for(const w of [s.name,s.zone]){const f=forbiddenIn(String(w));if(f)out.push(s.id+': forbidden "'+f+'"');}
  for(const i of s.items??[]){
   if(typeof i.id!=='string'||!/^[a-z0-9-]+$/.test(i.id))out.push('bad item id');
   if(ids.has(i.id))out.push('duplicate id '+i.id);ids.add(i.id);
   if(typeof i.name!=='string'||!i.name||i.name.length>NAME_MAX)out.push(i.id+': bad name');
   if(typeof i.text!=='string'||i.text.length<20||i.text.length>DESCRIPTION_MAX)out.push(i.id+': description must be 20-'+DESCRIPTION_MAX+' characters');
   if(typeof i.text==='string'&&(i.text.match(/[.!?](\s|$)/g)??[]).length>2)out.push(i.id+': one or two sentences');
   if(!['jersey','ball','boots','scarf','cap'].includes(i.kind))out.push(i.id+': unknown kind');
   if(typeof i.asset!=='string'||!ASSET_RE.test(i.asset))out.push(i.id+': bad asset');
   else{const k=i.asset.split(':')[0];if(DRAWN_KINDS.includes(i.kind)?k!==i.kind:k!=='toy')out.push(i.id+': asset does not match kind');}
   if(i.partner!==null)out.push(i.id+': partner must stay empty');
   for(const w of [i.name,i.text]){const f=forbiddenIn(String(w));if(f)out.push(i.id+': forbidden "'+f+'"');}
  }
 }
 return out;
}

export const STORE_CATALOG=raw as StoreCatalog;
export const storeById=(id:string|null|undefined):Store|null=>STORE_CATALOG.stores.find(s=>s.id===id)??null;
/** The label on every partner frame / strip (never the "Sponsor" tag Drip FC uses). */
export const PARTNER_LABEL='Store partner';

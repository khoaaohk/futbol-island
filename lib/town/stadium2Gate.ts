/**
 * lag_stadium2's west extension, the FIRST-FRAME side (Dec 10 2026, stadium-land; LAYOUT-CONTRACT.md). NO imports (shoreline.ts and
 * trainTrack.ts read it at module load and must stay standalone) and tiny: the switch-on NUMBERS live in ./stadium2Land (a lazy chunk:
 * components/root/gameLoader.ts imports it before the game chunk only when the switch is on and hands it over with setS2Land), so the
 * default page's first-frame JavaScript grows by this file alone. With the switch off s2Land() is null and every caller keeps
 * today's tables byte for byte.
 */
export type S2Land=typeof import('./stadium2Land');
/** The global the numbers are handed over on (module-level tables read it INLINE, `globalThis.__fiStadium2Land`, so they need no runtime import). */
export const S2_LAND_KEY='__fiStadium2Land';const KEY=S2_LAND_KEY;
type G={[KEY]?:S2Land|null};
/** Same answer as lagOn('stadium2', q): ON only with `lag_stadium2=1` and no `lag=0` (tests/stadium2-contract.cjs checks they agree). */
export function stadium2On(q?:string):boolean{
 if(q===undefined&&(globalThis as {[S2_OFF_KEY]?:boolean})[S2_OFF_KEY])return false;// the page found no switch-on bake: the switch is ignored (stadium2BakeGate)
 let s=q;if(s===undefined){try{s=typeof window!=='undefined'&&window.location&&typeof window.location.search==='string'?window.location.search:'';}catch{s='';}}
 try{const p=new URLSearchParams(s);return p.get('lag')!=='0'&&p.get('lag_stadium2')==='1';}catch{return false;}
}
/** stadium-land-b (Dec 10 2026, bake safety): set on globalThis when the switch is on but the served site has NO switch-on bake
 *  (/island/current-s2.json missing / without a bake for the look: every release build made without FI_BAKE_S2=1). The page then
 *  IGNORES the switch (default world, default bake) instead of building the west extension on the phone (the Nov 30 iPhone-kill path). */
export const S2_OFF_KEY='__fiStadium2Off';
/** Decides once per page, BEFORE the island's modules evaluate: true = hand the west numbers over; false = ignore the switch (sets
 *  S2_OFF_KEY and returns the reason for one beacon line). `prebuilt=0` (explicit device build: dev / headless tests) skips the check. */
export async function stadium2BakeGate(fetchFn:(u:string)=>Promise<{ok:boolean;json:()=>Promise<unknown>}>,look='comic',q?:string):Promise<{on:boolean;why:string}>{
 let s=q;if(s===undefined){try{s=typeof window!=='undefined'&&window.location?window.location.search:'';}catch{s='';}}
 if(!stadium2On(s))return {on:false,why:'switch off'};
 let p:URLSearchParams;try{p=new URLSearchParams(s);}catch{p=new URLSearchParams('');}
 if(p.get('prebuilt')==='0')return {on:true,why:'prebuilt=0'};
 let why='no bake';
 try{const r=await fetchFn('/island/current-s2.json');if(r.ok){const j=await r.json() as Record<string,unknown>|null;if(j&&typeof j[look]==='string')return {on:true,why:'bake '+String(j[look]).slice(0,16)};why='no '+look+' bake';}else why='no pointer';}catch{why='fetch failed';}
 (globalThis as {[S2_OFF_KEY]?:boolean})[S2_OFF_KEY]=true;return {on:false,why};
}
/** The loaded west-extension numbers, or null (switch off, or the island's modules were evaluated before the loader handed them over). */
export const s2Land=():S2Land|null=>(globalThis as G)[KEY]??null;
/** gameLoader (page) / node gates (bake, headless tests): hand the numbers over BEFORE any island module is evaluated; null clears. */
export function setS2Land(m:S2Land|null){(globalThis as G)[KEY]=m;}
/** L3 (owner Dec 10: "make this load fast and not lag"): the shared stadium VIEW state. stadium-S1 owns it and sets it
 *  ('inside' = the player is past a gate: the rest of the island is not drawn or updated); the land's systems read it. Always 'away'
 *  with the switch off (nothing sets it). */
export type StadiumView='away'|'outside'|'inside';
let view:StadiumView='away';
export const stadiumView=():StadiumView=>view;
const viewFns=new Set<(v:StadiumView)=>void>();
export function setStadiumView(v:StadiumView){if(v===view)return;view=v;for(const f of [...viewFns])try{f(v);}catch{/* a listener never stops the view change */}}
/** stadium-land-b: the land's residency (lib/town/stadium2Area.ts: areaFocus on 'inside') listens here; returns the unsubscribe. */
export function onStadiumView(fn:(v:StadiumView)=>void):()=>void{viewFns.add(fn);return ()=>{viewFns.delete(fn);};}
/** stadium-land-b: S1 may hand over its real bowl footprint + gate points (world x, z); null = the land's defaults (S2_ALLOWED + 6 gates). */
export type StadiumShape={rect:{x0:number;z0:number;x1:number;z1:number};gates:readonly {x:number;z:number}[]};
let shape:StadiumShape|null=null;
export const stadiumShape=():StadiumShape|null=>shape;
export function setStadiumShape(s:StadiumShape|null){shape=s;}
/** L2 seam (arrival without a freeze): stadium-S1 registers its `prepareStadium(view)` here; the train approach (westApproachDue, N s
 *  before the West stop) and the travel map's stadium / West station choice call stadiumPrepare('outside') so S1's paced uploads start
 *  before arrival. Not wired into the ride / map yet (LAND-DEC10.md: seam only). */
let prep:((view:StadiumView)=>void)|null=null;
export function setStadiumPrepare(fn:((view:StadiumView)=>void)|null){prep=fn;}
export function stadiumPrepare(v:StadiumView){try{prep?.(v);}catch{/* a failed prepare never stops the ride */}}
/** True when a train front at track distance `s`, `v` m/s, reaches the stop at `stopS` (loop `length` m) within `leadSec` seconds. */
export function westApproachDue(s:number,v:number,stopS:number,length:number,leadSec=8):boolean{const d=((stopS-s)%length+length)%length;return d>0&&d<Math.max(v,1)*leadSec;}

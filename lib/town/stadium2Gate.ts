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
 let s=q;if(s===undefined){try{s=typeof window!=='undefined'&&window.location&&typeof window.location.search==='string'?window.location.search:'';}catch{s='';}}
 try{const p=new URLSearchParams(s);return p.get('lag')!=='0'&&p.get('lag_stadium2')==='1';}catch{return false;}
}
/** The loaded west-extension numbers, or null (switch off, or the island's modules were evaluated before the loader handed them over). */
export const s2Land=():S2Land|null=>(globalThis as G)[KEY]??null;
/** gameLoader (page) / node gates (bake, headless tests): hand the numbers over BEFORE any island module is evaluated; null clears. */
export function setS2Land(m:S2Land|null){(globalThis as G)[KEY]=m;}

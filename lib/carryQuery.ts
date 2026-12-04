// Per-device test switches ride along every page hop that leaves the island and comes back (Dec 3 2026, MU-RETURN-DEC3.md).
// The island, the Arcade / Konbini / Museum / Shop room pages and the arcade game pages are separate pages, and each switch is read
// from the URL. Before this file each hop kept its own short list (withComicQuery: look + time + mu_coop; ArcadeRoom: room_inpage +
// look), and the arcade page's own game URL rewrite (/arcade?game=<id> -> /arcade on the game's Back) dropped mu_coop, so a phone test
// with ?mu_coop=1 came back to /play WITHOUT it (the second island load got no fresh process). ONE allow-list here; every builder of a
// hop URL runs it. Light module (no three, no React): safe in the pre-game shells.
/** Exact keys carried. `lag` = the all-lag kill switch (`lag=0`); `time` = the comic review time (only read with look=comic). */
export const CARRY_KEYS:readonly string[]=['mu_coop','game_inpage','room_inpage','beacon','fps','shader_salt','look','time','lag'];
/** Key prefixes carried: the lag fixes (`lag_*`), the pre-built island (`pb_*`), memory switches (`mem_*`, and the mem_unload test knobs `mu_*`). */
export const CARRY_PREFIXES:readonly string[]=['lag_','pb_','mem_','mu_'];
export function carriedKey(k:string):boolean{return CARRY_KEYS.includes(k)||CARRY_PREFIXES.some(p=>k.startsWith(p)&&k.length>p.length);}
/**
 * `url` plus every allow-listed key of `from` (default: this page's query) that `url` does not already set. Order kept, the hash kept,
 * nothing else touched; no switch on the page = `url` unchanged. Pure apart from the default `from`.
 */
export function carryQuery(url:string,from?:string):string{
 let src=from;if(src===undefined){try{src=location.search;}catch{return url;}}
 if(!src||src==='?')return url;
 const h=url.indexOf('#'),base=h<0?url:url.slice(0,h),hash=h<0?'':url.slice(h),q=base.indexOf('?');
 let have:URLSearchParams,add:string[]=[];try{have=new URLSearchParams(q<0?'':base.slice(q+1));const s=new URLSearchParams(src);s.forEach((v,k)=>{if(carriedKey(k)&&!have.has(k)){have.append(k,v);add.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);}});}catch{return url;}
 if(!add.length)return url;
 return `${base}${q<0?'?':base.endsWith('?')||base.endsWith('&')?'':'&'}${add.join('&')}${hash}`;
}
/**
 * `lag_mureturn` (lib/lagSwitches.ts, DARK): the Exit from the arcade PAGE back to the island asks for the COOP path by itself
 * (`mu_coop=1` on the return URL: next.config.mjs sends Cross-Origin-Opener-Policy for that /play response = a fresh web process, so
 * the game page's heap cannot sit under the second island load). Only a /play destination; already set (either way) = unchanged.
 */
export function withMuReturn(url:string,on:boolean):string{
 if(!on||!/^\/play(?:[?#]|$)/.test(url)||/[?&]mu_coop=/.test(url))return url;
 const h=url.indexOf('#'),base=h<0?url:url.slice(0,h),hash=h<0?'':url.slice(h);return `${base}${base.includes('?')?'&':'?'}mu_coop=1${hash}`;
}

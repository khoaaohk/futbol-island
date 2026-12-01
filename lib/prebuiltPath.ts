/**
 * Pre-built island: is it WANTED on this page, and which PATH did the island actually take? (release-2, Dec 1 2026)
 *
 * One resolver decides "wanted" for every caller (loader, Town, world image mode, title prefetch, memory-switch defaults, gl diagnostics,
 * the return-warm wait). ROLLOUT (coordinator, Dec 1): the first push ships it DARK: PREBUILT_DEFAULT_ON=false, so only `?prebuilt=1`
 * (or a build with NEXT_PUBLIC_PREBUILT_DEFAULT=1) takes it and every other page is the live path. The flip is the one constant below
 * (`PREBUILT_DEFAULT_ON=true`; tests/prebuilt-path.cjs checks both states). With the default ON, it is wanted unless:
 *   - the look is classic (only the comic look is baked),
 *   - `?prebuilt=0`,
 *   - the build was made with NEXT_PUBLIC_PREBUILT_DEFAULT=0 (kill switch: a Vercel env change + redeploy, no code change; `=1` turns
 *     the default on without the code flip),
 *   - this browser recorded PB_FAIL_LIMIT pre-built failures in THIS build (`fi2-pb-fail-v1`; a new build id gets a fresh try),
 *   - the last pre-built load on this browser died before it was stable (`fi2-pb-loading-v1` left over): the device build ONCE.
 * `?prebuilt=1` forces it on (comic only), past the kill switch and the failure record. A missing manifest / current.json is the
 * loader's own fallback (`pb:fallback no-manifest`, not counted as a failure).
 *
 * PATH: 'undecided' until lib/town/prebuiltIsland.ts decides (the manifest + the slow-network choice, BEFORE any builder runs),
 * then 'packs' or 'device'; a later pre-built failure moves it to 'device' (that build is thrown away and the device builds it
 * again). The memory switches that were verified only with packs (mem_kit / freeup / slices / calm / links) default ON only while
 * the path is 'packs', so a device-built page (chosen, fallen back, killed) behaves like the live site.
 * Light module: no three, no React (the title screen imports it). Never throws.
 */
import {PB_LOADING_KEY,crashLevel,crashBuildReset,DIED_KEY,registerLighterPath,registerStableHook} from './playSession';
export {PB_LOADING_KEY};
export const PB_FAIL_KEY='fi2-pb-fail-v1',PB_FAIL_LIMIT=2;
/** Fallback reasons that are not this device's fault (never counted): the page left mid-stream, no bake in this deployment. */
export const PB_FAIL_IGNORED:readonly string[]=['aborted','no-manifest','slow'];
export type PbFailRecord={b:string;n:number;r:string};
export type PbWhy='forced'|'param'|'env'|'dark'|'classic'|'failed'|'died'|'default'|'rescue'|'rescued';
/** crashmark-fix (owner's iPhone XS, Dec 1 11:39: die -> rescue OK -> 120 s cleared the crash mark -> device build again -> died): a device
 *  that got in on the pre-built island BECAUSE of rescue stays on it for the rest of the build (value = build id). Cleared only by a new
 *  build id, the failure record (PB_FAIL_LIMIT) or ?prebuilt=0. */
export const PB_RESCUED_KEY='fi2-pb-rescued-v1';
/** THE ROLLOUT SWITCH: false = dark (only ?prebuilt=1 / NEXT_PUBLIC_PREBUILT_DEFAULT=1); true = the pre-built island for everyone. */
export const PREBUILT_DEFAULT_ON=false;
/** RESCUE (release-2, Dec 1): while the default is still off, true = pre-built wanted ONLY for a device that just failed on the device
 *  build (a crash mark, lib/playSession.ts crashLevel, or this tab's died-while-loading mark); not past ?prebuilt=0, the kill switch
 *  env or a pre-built failure record. Build env NEXT_PUBLIC_PREBUILT_RESCUE=1|0 overrides it. */
export const PREBUILT_RESCUE_ON=true;
export type PbInputs={search:string;env?:string;classic:boolean;build:string;fail?:PbFailRecord|null;died?:boolean;defaultOn?:boolean;rescueOn?:boolean;rescueEnv?:string;crashed?:boolean;rescued?:boolean};
export type PbDecision={on:boolean;why:PbWhy};

/** The pure rule (unit-tested: tests/prebuilt-path.cjs). */
export function resolvePrebuilt(i:PbInputs):PbDecision{
 if(i.classic)return {on:false,why:'classic'};
 let v:string|null=null;try{v=new URLSearchParams(i.search).get('prebuilt');}catch{v=null;}
 if(v==='1')return {on:true,why:'forced'};
 if(v==='0')return {on:false,why:'param'};
 const env=(i.env??'').trim();
 if(env==='0')return {on:false,why:'env'};
 if(env!=='1'&&!(i.defaultOn??PREBUILT_DEFAULT_ON)){// dark: off unless forced, or the rescue for a device that just failed
  const re=(i.rescueEnv??'').trim(),rescue=re==='1'||(re!=='0'&&(i.rescueOn??PREBUILT_RESCUE_ON));
  if(!rescue||!(i.crashed||i.rescued))return {on:false,why:'dark'};
  if(i.fail&&i.fail.b===i.build&&i.fail.n>=PB_FAIL_LIMIT)return {on:false,why:'failed'};
  if(i.died)return {on:false,why:'died'};
  return {on:true,why:i.crashed?'rescue':'rescued'};
 }
 if(i.fail&&i.fail.b===i.build&&i.fail.n>=PB_FAIL_LIMIT)return {on:false,why:'failed'};
 if(i.died)return {on:false,why:'died'};
 return {on:true,why:'default'};
}

/** A failure record for `build` after one more failure (a record of another build starts again at 0). */
export function bumpFailRecord(rec:PbFailRecord|null|undefined,build:string,reason:string):PbFailRecord{
 const n=rec&&rec.b===build&&Number.isFinite(rec.n)?rec.n:0;return {b:build,n:Math.min(99,n+1),r:String(reason).slice(0,24)};
}
export function parseFailRecord(raw:string|null|undefined):PbFailRecord|null{
 try{const r=JSON.parse(raw??'null');return r&&typeof r.b==='string'&&typeof r.n==='number'?{b:r.b,n:r.n,r:typeof r.r==='string'?r.r:''}:null;}catch{return null;}
}

// NEXT_PUBLIC_* are inlined at build time (literal process.env.X reads only).
let ENV='';try{ENV=process.env.NEXT_PUBLIC_PREBUILT_DEFAULT??'';}catch{ENV='';}
let BUILD='';try{BUILD=process.env.NEXT_PUBLIC_BUILD_ID??'';}catch{BUILD='';}
let RESCUE_ENV='';try{RESCUE_ENV=process.env.NEXT_PUBLIC_PREBUILT_RESCUE??'';}catch{RESCUE_ENV='';}
let LOOK_COMIC=false;try{LOOK_COMIC=process.env.NEXT_PUBLIC_LOOK_DEFAULT==='comic';}catch{LOOK_COMIC=false;}
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const local=():Store|null=>{try{return typeof window==='undefined'?null:window.localStorage;}catch{return null;}};
const search=():string=>{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}};
/** Same rule as lib/graphics/comicLook.ts comicOn (kept here so this module does not import three). */
function classicLook(q:string):boolean{try{const look=new URLSearchParams(q).get('look');return !(look==='comic'||(LOOK_COMIC&&look!=='classic'));}catch{return true;}}

let decided:PbDecision|null=null;
/** "Pre-built wanted?" for this page: read once (the first call consumes a died-in-pre-built mark), then fixed for the page. */
export function prebuiltDecision():PbDecision{
 if(decided)return decided;
 if(typeof window==='undefined')return {on:false,why:'classic'};
 const l=local(),q=search();let fail:PbFailRecord|null=null,died=false;
 try{fail=parseFailRecord(l?.getItem(PB_FAIL_KEY));}catch{fail=null;}
 try{const d=l?.getItem(PB_LOADING_KEY);if(d!==null&&d!==undefined){l?.removeItem(PB_LOADING_KEY);died=d===BUILD;}}catch{died=false;}
 // a death in pre-built mode also counts as a failure of this build (two = the device build until the next release)
 if(died){fail=bumpFailRecord(fail,BUILD,'died');try{l?.setItem(PB_FAIL_KEY,JSON.stringify(fail));}catch{}}
 // rescue input: a crash mark of THIS build (a new build clears older marks first, as the title does) or this tab's load death
 let crashed=false;const re=RESCUE_ENV.trim();if(re==='1'||(re!=='0'&&PREBUILT_RESCUE_ON))try{crashBuildReset(l);crashed=crashLevel(l)>0||window.sessionStorage.getItem(DIED_KEY)==='load';}catch{crashed=false;}/* rescue off: no storage touched (live) */
 let rescued=false;try{const r=l?.getItem(PB_RESCUED_KEY);if(r!==null&&r!==undefined){const keep=r===BUILD&&!(fail&&fail.b===BUILD&&fail.n>=PB_FAIL_LIMIT)&&!/[?&]prebuilt=0(&|$)/.test(q);if(keep)rescued=true;else l?.removeItem(PB_RESCUED_KEY);}}catch{rescued=false;}
 decided=resolvePrebuilt({search:q,env:ENV,classic:classicLook(q),build:BUILD,fail,died,rescueEnv:RESCUE_ENV,crashed,rescued});
 if(!decided.on)path='device';
 return decided;
}
export const prebuiltWanted=():boolean=>prebuiltDecision().on;
/* crashmark-fix (v): a crash-marked device whose next try is the pre-built island keeps normal graphics (lib/playSession.ts graphicsCrashLevel) */
if(typeof window!=='undefined')registerLighterPath(prebuiltWanted);
/** The load is stable (lib/playSession.ts markStable) on the pre-built island taken because of rescue: remember it for this build. */
export function notePrebuiltStable(l:Store|null=local()){try{if(path==='packs'&&decided&&(decided.why==='rescue'||decided.why==='rescued')&&BUILD)l?.setItem(PB_RESCUED_KEY,BUILD);}catch{}}
if(typeof window!=='undefined')registerStableHook(()=>notePrebuiltStable());

export type PbPath='undecided'|'packs'|'device';
let path:PbPath='undecided';
export const prebuiltPath=():PbPath=>path;
/** True only once lib/town/prebuiltIsland.ts has chosen the packs for this page (and while they have not failed). */
export const prebuiltPathPacks=():boolean=>path==='packs';
/** prebuiltIsland.ts at its decision points. 'packs' marks this browser "loading pre-built" until the game is stable or the page is
 *  left (lib/playSession.ts clears it with the load flag); 'device' clears that mark (a death now is a device-build death). */
export function setPrebuiltPath(p:'packs'|'device'){
 path=p;const l=local();
 try{if(p==='packs')l?.setItem(PB_LOADING_KEY,BUILD);else l?.removeItem(PB_LOADING_KEY);}catch{/* private mode: no mark */}
}
/** A pre-built failure on this page (`pb:fallback <reason>`): counted per build id unless the reason is in PB_FAIL_IGNORED. */
export function recordPrebuiltFailure(reason:string):PbFailRecord|null{
 if(PB_FAIL_IGNORED.includes(reason))return null;const l=local();
 try{const rec=bumpFailRecord(parseFailRecord(l?.getItem(PB_FAIL_KEY)),BUILD,reason);l?.setItem(PB_FAIL_KEY,JSON.stringify(rec));return rec;}catch{return null;}
}
/** Clear the "loading pre-built" mark (the game is stable, or the page is left on purpose / hidden). */
export function clearPrebuiltLoading(l:Store|null=local()){try{l?.removeItem(PB_LOADING_KEY);}catch{}}
/** Tests only. */
export function _resetPrebuiltPath(){decided=null;path='undecided';}

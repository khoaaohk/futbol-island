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
 *     flip-2 fix (verify S3 blocker): ONLY on that default-on path. Where the pre-built island is the SAFER path (the iOS default, rescue,
 *     rescued) a pre-built death is counted and the next load stays pre-built; the device build comes only at PB_FAIL_LIMIT.
 * `?prebuilt=1` forces it on (comic only), past the kill switch and the failure record. A missing manifest / current.json is the
 * loader's own fallback (`pb:fallback no-manifest`, not counted as a failure).
 *
 * PATH: 'undecided' until lib/town/prebuiltIsland.ts decides (the manifest + the slow-network choice, BEFORE any builder runs),
 * then 'packs' or 'device'; a later pre-built failure moves it to 'device' (that build is thrown away and the device builds it
 * again). The memory switches that were verified only with packs (mem_kit / freeup / slices / calm / links) default ON only while
 * the path is 'packs', so a device-built page (chosen, fallen back, killed) behaves like the live site.
 * Light module: no three, no React (the title screen imports it). Never throws.
 */
import {beacon} from './loadBeacon';import {PB_LOADING_KEY,crashLevel,crashBuildReset,DIED_KEY,registerLighterPath,registerStableHook,pageId,LOAD_LOCK,writePbLoading,dropPbStash} from './playSession';import {currentDeviceFamily,isIosFamily} from './analytics/deviceFamily';
export {PB_LOADING_KEY};
export const PB_FAIL_KEY='fi2-pb-fail-v1',PB_FAIL_LIMIT=2;
/** Fallback reasons that are not this device's fault (never counted): the page left mid-stream, no bake in this deployment; flipfix
 *  (verify S4): a bake this build cannot read (version-mismatch: the deployment's fault) and Town taking the island before the packs
 *  were in (taken-early: the load path's timing, not the device); packs-stable: a release mid-load (stale-bake). */
export const PB_FAIL_IGNORED:readonly string[]=['aborted','no-manifest','slow','version-mismatch','taken-early','stale-bake','snap'];/* snap-load: snapshot mode's failures count in their own record (recordSnapFailure) */
export type PbFailRecord={b:string;n:number;r:string};
export type PbWhy='forced'|'param'|'env'|'dark'|'classic'|'failed'|'died'|'default'|'rescue'|'rescued'|'ios'|'slow';
/** crashmark-fix (owner's iPhone XS, Dec 1 11:39: die -> rescue OK -> 120 s cleared the crash mark -> device build again -> died): a device
 *  that got in on the pre-built island BECAUSE of rescue stays on it for the rest of the build (value = build id). Cleared only by a new
 *  build id, the failure record (PB_FAIL_LIMIT) or ?prebuilt=0. */
export const PB_RESCUED_KEY='fi2-pb-rescued-v1';
/** THE ROLLOUT SWITCH: false = dark (only ?prebuilt=1 / NEXT_PUBLIC_PREBUILT_DEFAULT=1); true = the pre-built island for everyone. */
export const PREBUILT_DEFAULT_ON=true;
/** flipfix (Dec 1): the longest the Play fill / a return warm waits for a pre-built warm island before Town takes it (then 'taken-early':
 *  the device builds it). The loader bounds itself well inside this (manifest step 12 s, stall 15 s, stream budget 75 s of network
 *  time, then the device build); this is only the backstop (was 240 s). */
export const PB_WAIT_CAP_MS=120_000;
/** RESCUE (release-2, Dec 1): while the default is still off, true = pre-built wanted ONLY for a device that just failed on the device
 *  build (a crash mark, lib/playSession.ts crashLevel, or this tab's died-while-loading mark); not past ?prebuilt=0, the kill switch
 *  env or a pre-built failure record. Build env NEXT_PUBLIC_PREBUILT_RESCUE=1|0 overrides it. */
export const PREBUILT_RESCUE_ON=true;
/** flip-2 (owner, Dec 1: "all iphones"): while the default is off, true = the pre-built island by default on iPhone / iPad ONLY
 *  (lib/analytics/deviceFamily.ts isIosFamily, the memory rule's test; iPadOS as a Mac with touch included); Android and desktop stay
 *  on the device build. Every override still wins in the same order: classic, ?prebuilt=0 / =1, the kill switch
 *  NEXT_PUBLIC_PREBUILT_DEFAULT=0, 2 failures this build, a died-while-loading mark. Build env NEXT_PUBLIC_PREBUILT_IOS=1|0 overrides it. */
export const PREBUILT_IOS_ON=true;
/** P6 everyone (Dec 2 2026, `pb_all`): Android + desktop take the pre-built island too. DARK: `&pb_all=1` turns the default-ON state
 *  on for THIS page (the resolver's default branch + the P6 chooser in lib/town/islandPacks.ts choosePackPath `all`), `&pb_all=0`
 *  keeps today's dark rules even after the flip. THE FLIP is PREBUILT_DEFAULT_ON=true (+ its pin in tests/prebuilt-path.cjs). */
export function pbAllFor(search:string,defaultOn:boolean=PREBUILT_DEFAULT_ON):boolean{let v:string|null=null;try{v=new URLSearchParams(search).get('pb_all');}catch{v=null;}if(v==='1')return true;if(v==='0')return false;return defaultOn;}
export type PbInputs={search:string;env?:string;classic:boolean;build:string;fail?:PbFailRecord|null;died?:boolean;defaultOn?:boolean;rescueOn?:boolean;rescueEnv?:string;crashed?:boolean;rescued?:boolean;ios?:boolean;iosOn?:boolean;iosEnv?:string;slow?:string|null;lowMem?:boolean};
export type PbDecision={on:boolean;why:PbWhy};

/** The pure rule (unit-tested: tests/prebuilt-path.cjs). */
export function resolvePrebuilt(i:PbInputs):PbDecision{
 if(i.classic)return {on:false,why:'classic'};
 let v:string|null=null;try{const p=new URLSearchParams(i.search);v=p.get('prebuilt')??p.get('lag_walls');/* the ready-made island carries the walls' light (Dec 25 2026) */}catch{v=null;}
 if(v==='1')return {on:true,why:'forced'};
 if(v==='0')return {on:false,why:'param'};
 const env=(i.env??'').trim();
 if(env==='0')return {on:false,why:'env'};
 if(env!=='1'&&!(i.defaultOn??PREBUILT_DEFAULT_ON)){// dark: off unless forced, the iOS default, or the rescue for a device that just failed
  const ie=(i.iosEnv??'').trim();
  if(i.ios&&(ie==='1'||(ie!=='0'&&(i.iosOn??PREBUILT_IOS_ON)))){
   if(i.fail&&i.fail.b===i.build&&i.fail.n>=PB_FAIL_LIMIT)return {on:false,why:'failed'};
   return {on:true,why:'ios'};}// a death is already in `fail` (prebuiltDecision counts it): stay pre-built below the limit
  const re=(i.rescueEnv??'').trim(),rescue=re==='1'||(re!=='0'&&(i.rescueOn??PREBUILT_RESCUE_ON));
  if(!rescue||!(i.crashed||i.rescued))return {on:false,why:'dark'};
  if(i.fail&&i.fail.b===i.build&&i.fail.n>=PB_FAIL_LIMIT)return {on:false,why:'failed'};
  return {on:true,why:i.crashed?'rescue':'rescued'};// as iOS: a death is counted, not a switch to the heavier device build
 }
 if(i.fail&&i.fail.b===i.build&&i.fail.n>=PB_FAIL_LIMIT)return {on:false,why:'failed'};
 if(i.died){// P6: where the pre-built island is the SAFER path (an iPhone / iPad, a device that needed rescue) a death stays pre-built
  // (counted in `fail`; the device build only at PB_FAIL_LIMIT), as in the dark rules; elsewhere the device build ONCE (flip-2 S3)
  const ie=(i.iosEnv??'').trim(),re=(i.rescueEnv??'').trim();
  if(i.ios&&(ie==='1'||(ie!=='0'&&(i.iosOn??PREBUILT_IOS_ON))))return {on:true,why:'ios'};
  if((re==='1'||(re!=='0'&&(i.rescueOn??PREBUILT_RESCUE_ON)))&&(i.crashed||i.rescued))return {on:true,why:i.crashed?'rescue':'rescued'};
  return {on:false,why:'died'};}
 // P6: a first visit on a line too slow for the first-visit bytes (Save-Data / 2g at boot, else the measured line: lineKnown) = the device build from
 // the start, exactly the dark device path (no manifest wait, no pre-built-only switches); never where the pre-built island is the
 // SAFER path (iPhone / iPad, deviceMemory <= 4, a crash mark / rescue): those keep the memory rule in choosePackPath.
 if(i.slow&&!i.ios&&!i.lowMem&&!i.crashed&&!i.rescued)return {on:false,why:'slow'};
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
let IOS_ENV='';try{IOS_ENV=process.env.NEXT_PUBLIC_PREBUILT_IOS??'';}catch{IOS_ENV='';}
let LOOK_COMIC=false;try{LOOK_COMIC=process.env.NEXT_PUBLIC_LOOK_DEFAULT==='comic';}catch{LOOK_COMIC=false;}
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const local=():Store|null=>{try{return typeof window==='undefined'?null:window.localStorage;}catch{return null;}};
const session=():Store|null=>{try{return typeof window==='undefined'?null:window.sessionStorage??null;}catch{return null;}};
/** flipfix (Dec 1, verify S2): this tab's id (sessionStorage: survives a reload / an iOS discard-and-reload of THIS tab, not shared with
 *  another tab), written into the "loading pre-built" mark so a second tab's load is not read as this tab's death. Null: no storage. */
const TAB_KEY='fi2-tab-v1';
function tabId():string|null{const s=session();if(!s)return null;try{let t=s.getItem(TAB_KEY);if(!t){t=Math.random().toString(36).slice(2,10);s.setItem(TAB_KEY,t);}return t;}catch{return null;}}
/** A mark from ANOTHER tab counts as a death only when it is this old (that tab died with it set; a live load clears it in ~1-2 min). */
export const PB_MARK_STALE_MS=300_000;
/** The mark: `<build>`, `<build>|<tab>|<at>` or (flip-2) `<build>|<tab>|<at>|<page>` (lib/playSession.ts pageId: its Web Lock
 *  `fi2-load:<page>` is held while that page loads, so a duplicated tab, which copies sessionStorage and so the tab id, can check it). Did the page that wrote it die loading pre-built in THIS build, as seen from this tab? */
export function markIsDeath(v:string,build:string,tab:string|null,now:number):boolean{
 const [b,t,at]=String(v).split('|');if(b!==build)return false;if(!t||!tab||t===tab)return true;
 const n=Number(at);return !Number.isFinite(n)||now-n>PB_MARK_STALE_MS;}
const search=():string=>{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}};
/** Same rule as lib/graphics/comicLook.ts comicOn (kept here so this module does not import three). */
function classicLook(q:string):boolean{try{const look=new URLSearchParams(q).get('look');return !(look==='comic'||(LOOK_COMIC&&look!=='classic'));}catch{return true;}}

let decided:PbDecision|null=null,lastInputs:PbInputs|null=null,pathByLoader=false,pbDiedBuild=false,open:boolean|null=false;
/** flip-2 (verify S3 #2): a death read from a mark whose page still holds its Web Lock is not a death (a `window.open` duplicate while
 *  the opener loads). locks.query() is async and the decision is read at boot, so the death is counted first and given back here (as
 *  lib/playSession.ts CRASH_BOOT does): the mark is restored, the record un-counted, the decision re-made, 'fi2-crash-undo' fired so the
 *  title re-reads it. No Web Locks: counted as before. */
function confirmDeath(mark:string,page:string,before:string|null,after:string){
 try{const L=(typeof navigator!=='undefined'?(navigator as Navigator&{locks?:LockManager}).locks:undefined);if(!L||typeof L.query!=='function')return;
  L.query().then(q=>{const held=(q&&q.held)||[];if(!held.some(h=>h&&h.name===LOAD_LOCK+page))return;const l=local();
   try{if(l?.getItem(PB_LOADING_KEY)==null)l?.setItem(PB_LOADING_KEY,mark);if(l?.getItem(PB_FAIL_KEY)===after){if(before===null)l?.removeItem(PB_FAIL_KEY);else l?.setItem(PB_FAIL_KEY,before);}}catch{/* storage gone */}
   if(lastInputs){const fail=parseFailRecord(before);lastInputs={...lastInputs,died:false,fail};pbDiedBuild=!!(fail&&fail.b===BUILD&&fail.n>0);const d=resolvePrebuilt(lastInputs);
    if(d.on!==decided?.on||d.why!==decided?.why){decided=d;if(!d.on)path='device';else if(path==='device'&&!pathByLoader)path='undecided';}}
   try{window.dispatchEvent(new Event('fi2-crash-undo'));}catch{/* none */}},()=>{/* no answer: counted */});}catch{/* counted */}
}
/** "Pre-built wanted?" for this page: read once (the first call consumes a died-in-pre-built mark), then fixed for the page. */
/** rc-23: the early speed rule's answer behind a 'slow' decision (for the `pb:off slow <why>` beacon), or null. */
export function prebuiltSlowWhy():string|null{return lastInputs?.slow??null;}
export function prebuiltDecision():PbDecision{
 if(decided)return decided;
 if(typeof window==='undefined')return {on:false,why:'classic'};
 const l=local(),q=search();/* ?shore=1 has a bake of its own (scripts/bake-island.cjs FI_SHORE; islandPacks.ts resolveIslandBase): without it that page builds its island itself */let fail:PbFailRecord|null=null,died=false,deadMark='';
 try{fail=parseFailRecord(l?.getItem(PB_FAIL_KEY));}catch{fail=null;}
 try{const d=l?.getItem(PB_LOADING_KEY);if(d!==null&&d!==undefined){died=markIsDeath(d,BUILD,tabId(),Date.now());
  // another tab's fresh mark is left for that tab (it is still loading); ours, a stale one or another build's is consumed
  if(died||d.split('|')[0]!==BUILD||!d.includes('|'))l?.removeItem(PB_LOADING_KEY);if(died)deadMark=d;}}catch{died=false;}
 // a death in pre-built mode also counts as a failure of this build (two = the device build until the next release)
 if(died){let before:string|null=null;try{before=l?.getItem(PB_FAIL_KEY)??null;}catch{before=null;}fail=bumpFailRecord(fail,BUILD,'died');const after=JSON.stringify(fail);try{l?.setItem(PB_FAIL_KEY,after);}catch{}
  const pg=deadMark.split('|')[3];if(pg)confirmDeath(deadMark,pg,before,after);}
 // rescue input: a crash mark of THIS build (a new build clears older marks first, as the title does) or this tab's load death
 let crashed=false;const re=RESCUE_ENV.trim();if(re==='1'||(re!=='0'&&PREBUILT_RESCUE_ON))try{crashBuildReset(l);crashed=crashLevel(l)>0||window.sessionStorage.getItem(DIED_KEY)==='load';}catch{crashed=false;}/* rescue off: no storage touched (live) */
 let rescued=false;try{const r=l?.getItem(PB_RESCUED_KEY);if(r!==null&&r!==undefined){const keep=r===BUILD&&!(fail&&fail.b===BUILD&&fail.n>=PB_FAIL_LIMIT)&&!/[?&]prebuilt=0(&|$)/.test(q);if(keep)rescued=true;else l?.removeItem(PB_RESCUED_KEY);}}catch{rescued=false;}
 let ios=false;try{ios=isIosFamily(currentDeviceFamily().family);}catch{ios=false;}
 const all=pbAllFor(q);let slow:string|null=null,lowMem=false;
 if(all&&!ios)try{const dm=(navigator as unknown as {deviceMemory?:number}).deviceMemory;lowMem=typeof dm==='number'&&dm>0&&dm<=4;
  /* rc-23: a WARM device (this browser has had the packs: notePacksWarm) skips every early speed rule, not only the downlink one: the
     packs come from Cache Storage, so the line's speed is moot. rc-22's gate (and rc-lag18's) took the device build on the desktop
     OFFLINE reload after a warm visit ('pb:off slow'): Chrome's Network Information estimate (effectiveType) flips on a busy machine.
     choosePackPath still prices a cold cache at the manifest (a stale flag from an older bake costs only that wait). */
  if(!lowMem&&!packsWarmSeen()&&!/[?&]pb_choose=(0|speed)(&|$)/.test(q)){slow=connSaysDevice()??((l&&l.getItem(PB_LINE_KEY)||'').split(lineTag())[1]||null);/* SPEED-1: every other line is measured (lineKnown), or was, by this build: Chrome's own guess is not asked any more */open=!slow;}}catch{slow=null;}
 lastInputs={search:q,env:ENV,classic:classicLook(q),build:BUILD,fail,died,defaultOn:all,rescueEnv:RESCUE_ENV,crashed,rescued,ios,iosEnv:IOS_ENV,slow,lowMem};
 pbDiedBuild=!!(fail&&fail.b===BUILD&&fail.n>0);decided=resolvePrebuilt(lastInputs);
 if(!decided.on)path='device';
 return decided;
}
export const prebuiltWanted=():boolean=>prebuiltDecision().on;
/** P6: this page runs the everyone rules (`&pb_all=1`, or the flip): the P6 chooser prices the arrival set against a CPU-scaled device build. */
export const pbAllActive=():boolean=>{try{return typeof window!=='undefined'&&pbAllFor(search());}catch{return false;}};
/** A pre-built failure (death, wait cap, ...) of THIS build is on record (the title builds nothing extra before Play then). */
export const prebuiltFailedThisBuild=():boolean=>{prebuiltDecision();return pbDiedBuild;};
/* crashmark-fix (v): a crash-marked device whose next try is the pre-built island keeps normal graphics (lib/playSession.ts graphicsCrashLevel),
   until the pre-built path has failed in this build (flip-2: an iOS / rescue death stays pre-built; the crash-level settings then give
   the retry more room) */
export const prebuiltLighterPath=():boolean=>{const on=prebuiltDecision().on;return on&&!pbDiedBuild;};
if(typeof window!=='undefined')registerLighterPath(prebuiltLighterPath);
/** The load is stable (lib/playSession.ts markStable) on the pre-built island taken because of rescue: remember it for this build. */
export function notePrebuiltStable(l:Store|null=local()){try{if(path==='packs'&&decided&&(decided.why==='rescue'||decided.why==='rescued')&&BUILD)l?.setItem(PB_RESCUED_KEY,BUILD);}catch{}/* a phone on a slow line: the packs for its next visit */if(decided?.why==='slow')void import('./town/packsLater').then(m=>m.packsLater(),()=>{});}
if(typeof window!=='undefined')registerStableHook(()=>notePrebuiltStable());

export type PbPath='undecided'|'packs'|'device';
let path:PbPath='undecided';
export const prebuiltPath=():PbPath=>path;
/** True only once lib/town/prebuiltIsland.ts has chosen the packs for this page (and while they have not failed). */
export const prebuiltPathPacks=():boolean=>path==='packs';
/** rc-on (Dec 2 2026; on for everyone; owner tested everything-on on an iPhone XS on live): the DEFAULT of the pre-built-only
 *  switches (pb_snap / pb_tex / pb_town) when the address names none: on while this page is (or may still be) on the pre-built path,
 *  off on the device-build path (Android, desktop, classic, `?prebuilt=0`, a pre-built failure / fallback). Read live; never throws. */
export function pbSwitchDefault():boolean{try{return prebuiltWanted()&&path!=='device';}catch{return false;}}
/** prebuiltIsland.ts at its decision points. 'packs' marks this browser "loading pre-built" until the game is stable or the page is
 *  left (lib/playSession.ts clears it with the load flag); 'device' clears that mark (a death now is a device-build death). */
/** `slow`: sent to its own build by the loader because of the line, not by a failure: the packs come quietly behind it, as on the early answer (notePrebuiltStable). */
export function setPrebuiltPath(p:'packs'|'device',slow?:boolean){
 path=p;pathByLoader=true;if(slow&&decided)decided={...decided,why:'slow'};const l=local();
 try{if(p==='packs'){const t=tabId();writePbLoading(t?`${BUILD}|${t}|${Date.now()}|${pageId()}`:BUILD,l);watchHidden();}else{dropPbStash();clearOwnMark(l);}}catch{/* private mode: no mark */}/* fastload-2 fix: stashed while the title warm is idle (no Play) or the page is hidden (lib/playSession.ts writePbLoading) */
}
/** Removes the mark only when this tab wrote it (another tab's load keeps its own). */
function clearOwnMark(l:Store|null){try{const v=l?.getItem(PB_LOADING_KEY);if(v===null||v===undefined)return;const t=tabId(),mt=v.split('|')[1];if(!t||!mt||mt===t)l?.removeItem(PB_LOADING_KEY);}catch{/* none */}}
/** flipfix (verify S2): the tab going hidden (iOS may discard a background tab; a tab switch) is not a load death: the mark goes. */
let hiddenBound=false;
function watchHidden(){
 if(hiddenBound||typeof document==='undefined'||typeof document.addEventListener!=='function')return;hiddenBound=true;
 const off=()=>{if(document.visibilityState==='hidden')clearOwnMark(local());};
 document.addEventListener('visibilitychange',off);try{window.addEventListener('pagehide',()=>clearOwnMark(local()));}catch{/* none */}
}
/** flip-2 (verify W1): the Play fill / a return warm reached PB_WAIT_CAP_MS while the pre-built island was still loading: a COUNTED
 *  failure ('wait-cap'; it used to end as the ignored 'taken-early', so every visit waited 120 s again). lib/town/prebuiltIsland.ts
 *  registers the loader's fail(); before the game JS has arrived the record is written here. */
let capHook:((reason:string)=>void)|null=null;
export function onPrebuiltWaitCap(f:(reason:string)=>void){capHook=f;}
export function prebuiltWaitCap(){if(path==='device')return;if(capHook){try{capHook('wait-cap');}catch{/* the loader's own */}return;}recordPrebuiltFailure('wait-cap');setPrebuiltPath('device');}
/** snap-load (Dec 1 2026): snapshot mode's own failure record (same format and limit as the packs' one, its own key): a snapshot
 *  fallback (snapLoad.ts, reason 'snap <why>') loads today's image mode; PB_FAIL_LIMIT of them in one build turn `pb_snap` off for
 *  that build on this browser. Never counted against the packs (a snapshot failure falls back before any builder runs). */
export const PB_SNAP_FAIL_KEY='fi2-pb-snap-fail-v1';
export function recordSnapFailure(reason:string):PbFailRecord|null{const l=local();try{const rec=bumpFailRecord(parseFailRecord(l?.getItem(PB_SNAP_FAIL_KEY)),BUILD,reason);l?.setItem(PB_SNAP_FAIL_KEY,JSON.stringify(rec));return rec;}catch{return null;}}
export function snapFailedHere(l:Store|null=local()):boolean{try{const r=parseFailRecord(l?.getItem(PB_SNAP_FAIL_KEY));return !!r&&r.b===BUILD&&r.n>=PB_FAIL_LIMIT;}catch{return false;}}
/** A pre-built failure on this page (`pb:fallback <reason>`): counted per build id unless the reason is in PB_FAIL_IGNORED. */
export function recordPrebuiltFailure(reason:string):PbFailRecord|null{
 if(PB_FAIL_IGNORED.includes(reason))return null;const l=local();
 try{const rec=bumpFailRecord(parseFailRecord(l?.getItem(PB_FAIL_KEY)),BUILD,reason);l?.setItem(PB_FAIL_KEY,JSON.stringify(rec));return rec;}catch{return null;}
}
/** Clear the "loading pre-built" mark (the game is stable, or the page is left on purpose / hidden). */
export function clearPrebuiltLoading(l:Store|null=local()){try{l?.removeItem(PB_LOADING_KEY);}catch{}}
/** Tests only. */
export function _resetPrebuiltPath(){open=false;decided=null;lastInputs=null;pathByLoader=false;pbDiedBuild=false;path='undecided';}

/** P6 everyone (Dec 2 2026): a quick CPU probe for the packs-or-device choice (islandPacks.ts choosePackPath `all`). Counts how many
 *  iterations of a fixed float loop fit in CPU_PROBE_MS (bounded: never more than ~CPU_PROBE_MS of main thread, once per page) and
 *  divides the reference count by it: 1 = the reference desktop, 4 = four times slower. Timer coarsening (Safari / Firefox 1 ms) costs
 *  at most ~1 / CPU_PROBE_MS of error. `&pb_cpu=<n>` pins the factor (tests). Never throws; null when it cannot run. */
export const CPU_PROBE_MS=8,CPU_PROBE_REF_ITERS=900_000/* headless Chrome + WebKit on the reference Mac (M-series, 10 cores), Dec 2: 0.86-0.99 M; Chrome 2x 0.42 M, 4x 0.22 M, 6x 0.15 M */;
let cpuF:number|null|undefined;let probeSink=0;
export function cpuProbeIters(ms:number=CPU_PROBE_MS,now:()=>number=()=>performance.now()):number{
 const t0=now();let n=0,x=0.5;
 for(;;){for(let k=0;k<1024;k++){x=x*1.0000001+Math.sqrt(k+x)*1e-9;}n+=1024;if(now()-t0>=ms)break;if(n>1e9)break;}
 probeSink+=x;return n*ms/Math.max(ms,now()-t0);}
export function cpuFactor():number|null{
 if(cpuF!==undefined)return cpuF;
 try{const p=typeof location!=='undefined'?new URLSearchParams(location.search).get('pb_cpu'):null;if(p&&Number(p)>0)return cpuF=Number(p);
  if(typeof performance==='undefined')return cpuF=null;
  cpuProbeIters(1);/* warm the loop (JIT) first; the better of two halves (a GC / another task in one half) */const it=2*Math.max(cpuProbeIters(CPU_PROBE_MS/2),cpuProbeIters(CPU_PROBE_MS/2));cpuF=it>0?CPU_PROBE_REF_ITERS/it:null;}
 catch{cpuF=null;}
 return cpuF;}
export const _cpuReset=()=>{cpuF=undefined;};

/** SPEED-1 (Dec 29 2026, docs/performance-guide.md "Packs or the phone's own build: the line is measured"): the ready-made island is taken when
 *  its first area comes in within the time it saves over building it on this chip. PB_ALL_GAIN_MS = that time per step of chip slowness
 *  (cpuFactor; 1 = the reference desktop), from first visits through a real slow line: 8.5 s a step by the clock (7.7 s on a chip read as 1, 12 s at 1.3,
 *  21 s at 2.5) and 1.5 s for what the clock does not show: the build freezes the page for 1.3 to 5 s in one piece and needs twice the memory.
 *  (islandPacks.ts holds the same numbers.) */
export const PB_ALL_GAIN_MS=10000,PB_ALL_CPU_MIN=1,PB_ALL_CPU_MAX=8;
/** What a first visit downloads before the first picture on top of the arrival packs: the world's data and the snapshot. The pictures (4.8 MB) and
 *  the shore field come behind the packs and nobody waits for them (lib/town/dlArea.ts packFirst). */
export const PB_SMALL_BYTES=.72*1048576,PB_ALL_FIRST_BYTES=3.11*1048576+PB_SMALL_BYTES;
/** The answer 'line <Mbit/s> cpu <x>' of a phone that builds the island itself, kept for this build and this kind of connection (Android tells wifi from
 *  cellular). The way back to the island (/play?from=...), a reload and a second visit have the code in the browser's cache: nothing to measure there, and
 *  "nothing measured" = the packs, 5.6 MB on that same slow line (1.5 Mbit/s: 35 s instead of 9). They take this answer until the packs are in the cache
 *  (packsLater); a new build downloads its code and measures again. */
const PB_LINE_KEY='fi2-pb-line-v1',lineTag=()=>BUILD+'|'+(navigator as unknown as {connection?:{type?:string}}).connection?.type+'|';
/** A connection that says "build it on the phone" on its own, before anything of the island is asked for: Save-Data and 2g. SPEED-1 (Dec 29 2026):
 *  nothing else any more. Chrome's "3g" and its Mbit/s are guesses (on Wi-Fi it answers 2.7 before it has measured anything) that sent phones on good
 *  lines the slow way; the line is measured instead (lineKnown). Returns the reason, or null. Never throws. */
export function connSaysDevice():string|null{try{const c=(navigator as unknown as {connection?:{effectiveType?:string;saveData?:boolean}}).connection;if(!c||packsWarmSeen())return null;/* rc-23: a warm device takes the packs from Cache Storage, whatever the line says */
 return c.saveData?'savedata':c.effectiveType&&/2g$/.test(c.effectiveType)?'ect-'+c.effectiveType:null;}catch{return null;}}
/** The line is trusted from this many bytes on; an answer is given at the latest after LINE_MAX_MS. */
export const LINE_MIN_BYTES=400*1024,LINE_MAX_MS=15000;
/** What the line has carried so far (Mbit/s): the bytes of every file of this page that came over the network, by the time at least one of them was
 *  arriving. The game's own code (3.3 MB, needed whichever way is taken) is the sample. While files are still on their way it reads low (their
 *  bytes are not counted yet), so it is a floor until all are in. Null: no Resource Timing sizes (old Safari), or the code came from the cache.
 *  `&pb_line=<Mbit/s>` pins it (tests), as `&pb_cpu=` pins the chip. */
export function lineMbps(entries?:readonly {transferSize?:number;responseStart:number;responseEnd:number}[]):number|null{
 try{const pin=entries?0:Number(new URLSearchParams(search()).get('pb_line'));if(pin>0)return pin;
  const L=(entries??performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter(e=>(e.transferSize??0)>0&&e.responseStart>0).sort((a,b)=>a.responseStart-b.responseStart);
  let bytes=0,ms=0,end=0;for(const e of L){bytes+=e.transferSize!;if(e.responseEnd>end){ms+=e.responseEnd-Math.max(end,e.responseStart);end=e.responseEnd;}}
  return bytes>=LINE_MIN_BYTES&&ms>0?bytes*8/(ms*1000):null;}catch{return null;}}
/** The way was chosen on the title from the same line: the loader turns it round only when the rest would take this much longer than it may. Where
 *  nobody has asked (the packs of an older island in the cache, /play?panel=..., a restored save, the arcade opened first) its question is the first. */
export const PB_TURN_X=2,lineTurn=()=>open===null?PB_TURN_X:1;
export const lineWins=(mbps:number,bytes=PB_ALL_FIRST_BYTES):boolean=>bytes*8/(mbps*1000)<=pbAllAfford(cpuFactor());
/** The way is chosen once, on what the line really carried, before anything of the island is asked for and before its code runs (a phone that builds
 *  the island itself gets the lighter stadium, and that is fixed when the code runs). Resolves at once when nothing is open: a forced way, Save-Data
 *  or 2g, a browser that has the packs, an iPhone or a phone with little memory (they always take the packs: the build is what kills them).
 *  Otherwise as soon as the floor is high enough for the packs, or when all of the code (`allIn`) has arrived. No measure = the packs; no code wave to
 *  measure (`allIn` null: the game opened without its title) = left to the loader, which asks the same question later (islandPacks.ts choosePackPath). */
export async function lineKnown(allIn:Promise<unknown>|null):Promise<void>{
 if(!allIn||prebuiltDecision().why!=='default'||!open||path!=='undecided')return;
 let all=false;const end=()=>{all=true;};void allIn.then(end,end);await null;const t0=performance.now();
 for(;;){const r=lineMbps(),win=r===null||lineWins(r);
  if(r!==null&&win||all||performance.now()-t0>LINE_MAX_MS){open=null;const say=`line ${r===null?'?':r.toFixed(1)} cpu ${(cpuFactor()??0).toFixed(1)}`;
   if(win)beacon('pb:'+say);else if(lastInputs&&path==='undecided'){lastInputs={...lastInputs,slow:say};decided=resolvePrebuilt(lastInputs);if(!decided.on){path='device';try{local()!.setItem(PB_LINE_KEY,lineTag()+say);}catch{/* private mode */}}}
   return;}
  await new Promise(r=>setTimeout(r,150));}
}
/** set once this browser has had every arrival pack in its cache (title prefetch done, or a pre-built load ready): the early "device"
 *  answer below is never given then (a warm cache wins on any line: the manifest is asked). Value = when. */
export const PB_WARM_KEY='fi2-pb-warm-v1';
/** `later` (lib/town/packsLater.ts, a phone on a slow line): 'b<build>', good for this build only, and it stays of that kind. */
export const notePacksWarm=(later?:boolean)=>{try{const l=local();l?.setItem(PB_WARM_KEY,later||l.getItem(PB_WARM_KEY)?.[0]==='b'?'b'+BUILD:String(Date.now()));}catch{/* private mode: the manifest decides */}};
export const packsWarmSeen=()=>{try{const v=local()?.getItem(PB_WARM_KEY);return !!v&&(v[0]!=='b'||v==='b'+BUILD);}catch{return false;}};
export const pbAllAfford=(cpu:number|null|undefined)=>PB_ALL_GAIN_MS*Math.min(PB_ALL_CPU_MAX,Math.max(PB_ALL_CPU_MIN,typeof cpu==='number'&&cpu>0&&isFinite(cpu)?cpu:PB_ALL_CPU_MIN));

import {RESUME_OFF_ES5} from './loadSwitches';
/**
 * Back into the game after an unplanned reload (Nov 30 2026, owner: "sometimes after playing for a bit kicks me out of the game back
 * to the main play screen" on a real iPhone). Every reload of /play shows the title screen (lib/rootView.ts), so anything that reloads
 * the tab mid-game looked like a kick-out: iOS reloading a tab whose memory grew too large (its web process is killed and the page is
 * loaded again, with no pagehide), the "new update" reload (lib/buildUpdate.ts, only while the tab is hidden), or an edge-swipe back
 * from a room page to /play. Handoff: .claude/worktrees/_recovery-nov20/comic-look/audit/KICKOUT-MEMORY-NOV29.md.
 *
 * A per-tab marker (sessionStorage, never sent) says "this tab is playing": Town writes it on mount and every HEARTBEAT_MS, with the
 * player's spot in the island-return slot (lib/arcade/islandReturnPosition.ts, the same slot a room departure uses). `pagehide`
 * marks a deliberate leave (a reload the player asked for, a link, closing); a killed web process never gets to run it. On the next
 * load of /play the pre-paint script (RESUME_BOOT, inlined in ROOT_VIEW_BOOT) decides with the SAME rule as resumeKind():
 *   - marker, no leave            -> 'reload'  (the page died: memory, a lost GPU process): straight back in, at the player's spot
 *   - marker with update flag     -> 'update'  (our own new-release reload): straight back in
 *   - marker, left, back/forward  -> 'back'    (an edge swipe back from a room): straight back in
 *   - otherwise (a typed /play, the player's own reload, a stale marker, a loop) -> the title screen as before.
 * Straight back in = location.replace('/play?from=resume'), which next.config.mjs rewrites to /island-return (the room-return page:
 * the island with the player placed at the saved spot, no title, no arrival flight). Loop guard: at most RESUME_MAX resumes in
 * RESUME_WINDOW_MS. Town counts the kind once (lib/analytics/stabilityEvents.ts) and reads resumedThisSession() for its memory cap.
 */
export const PLAY_MARK_KEY='fi2-playing-v1';
/** The kind of the last resume, for Town to count (removed when counted). */
export const RESUME_KIND_KEY='fi2-resume-kind';
/** Times of this tab's resumes (loop guard; also "this tab already lost the page once": Town's memory cap). */
export const RESUME_LOG_KEY='fi2-resume-log';
export const HEARTBEAT_MS=10_000;
/** A marker older than this is not a resume (a tab woken the next morning starts at the title). */
export const MARK_MAX_AGE_MS=45*60_000;
export const RESUME_MAX=3,RESUME_WINDOW_MS=10*60_000;
export type ResumeKind='reload'|'update'|'back';
export type PlayMark={v:1;at:number;left?:number;update?:1;ok?:1};
/* Crash-loop guard (Nov 30 2026, a player on iPhone Safari: "A problem repeatedly occurred on /play"). A reload straight back into the
   heavy game is only safe if the last load had LIVED: `ok` is set once Town has run STABLE_MS. A page that died sooner (iOS killing a
   tab that grows too large while the island builds) comes back to the light title instead, and the device is marked (localStorage,
   so it survives a lost tab / sessionStorage): LOAD_KEY = "the game started loading at <time>" (Town mount; cleared once the game is
   stable, on pagehide and when the tab is hidden), CRASH_KEY = "N loads in a row died here" (set by the pre-paint boot when it finds a LOAD_KEY
   left over; cleared once a session survives CRASH_CLEAR_MS). While CRASH_KEY is set: phones draw at 1.5 with 1024 shadows
   (quality.ts), the title does not warm the island before a tap (islandPreload.ts 'returning'), and no step-up. */
export const STABLE_MS=60_000,CRASH_CLEAR_MS=120_000;
/** sessionStorage: what the pre-paint boot found ('load' | 'step'), for one ks:die_* count (takeDeath). */
export const DIED_KEY='fi2-died',ONCE_KEY='fi2-ks-once';
export const LOAD_KEY='fi2-loading-v1',CRASH_KEY='fi2-crash-v1';
/** release-2 (lib/prebuiltPath.ts): "this browser is loading the PRE-BUILT island" (build id); cleared with LOAD_KEY, so one left over at
 *  the next load = a death in pre-built mode (that load then uses the device build once). */
export const PB_LOADING_KEY='fi2-pb-loading-v1';
const clearPbLoading=(l:Store|null)=>{try{l?.removeItem(PB_LOADING_KEY);}catch{}};
const local=():Store|null=>{try{return typeof window==='undefined'?null:window.localStorage;}catch{return null;}};
/* crashmark-fix (Dec 1 2026; owner's iPhone 17 Pro Max sat at crash level 2 = 1.25 after a morning of QR-scanned test links, never
   killed). The old LOAD_KEY was ONE device-wide flag, judged by the next boot of ANY page: a second tab opened while the first was loading
   (or sitting on the title with its warm island) counted as a death, and the title warm never cleared it when hidden. Now:
   - one mark per PAGE (localStorage LOAD_PREFIX+page id: {v:2,tab,p,at,hb}); written only while the page is visible; removed on hidden
     and pagehide and re-armed when shown again (an iOS kill of a HIDDEN page is no longer counted: accepted; a visible one still is);
   - judged by the SAME tab's next load (TAB_KEY, sessionStorage: iOS reloads a killed tab in the same tab) or, from another tab, only once
     its heartbeat (every LOAD_BEAT_MS while visible) is older than LOAD_STALE_MS; while loading the page holds a Web Lock named after it,
     and the boot gives the death back if that lock is still held (the page is alive: a duplicated tab copies sessionStorage);
   - level 2 only when the two deaths are within CRASH_PAIR_MS; a load that reaches STABLE_MS drops the level by one (markStable). */
export const LOAD_PREFIX='fi2-ld2:',TAB_KEY='fi2-tab-v1',CRASH_AT_KEY='fi2-crash-at-v1',LOAD_LOCK='fi2-load:';
export const LOAD_BEAT_MS=5_000,LOAD_STALE_MS=30_000,CRASH_PAIR_MS=30*60_000;
const rid=()=>Math.random().toString(36).slice(2,10);
/** This tab's id (sessionStorage: survives a reload and an iOS tab restore; a new tab gets a new one). */
export function tabId(s:Store|null=store()):string{try{let t=s?.getItem(TAB_KEY);if(!t){t=rid();s?.setItem(TAB_KEY,t);}return t;}catch{return '';}}
/** This page's id (the Web Lock / load-mark name). Made on first use, not at module load (flip-2 verify S7: a Math.random() call at import
 *  shifted the seeded sequence tests/flight-turning.cjs shares with every module it loads). */
let PAGE_ID='';
export function pageId():string{if(!PAGE_ID){try{const c=(globalThis as {crypto?:Crypto}).crypto;if(c&&typeof c.getRandomValues==='function'){const a=new Uint32Array(2);c.getRandomValues(a);PAGE_ID=(a[0].toString(36)+a[1].toString(36)).slice(0,8);}}catch{PAGE_ID='';}if(!PAGE_ID)PAGE_ID=rid();}return PAGE_ID;}
const pageHidden=()=>{try{return typeof document!=='undefined'&&!!document.hidden;}catch{return false;}};
let armed=false,armedAt=0,beatT:ReturnType<typeof setInterval>|0=0,pbStash:string|null=null,bound=false,lStore:Store|null=null,sStore:Store|null=null;
/* fastload-2 fix (Dec 1 verify B2): `idle` = an island builds (or waits, built) behind the TITLE with no Play tap. The crash judge must ignore it:
   no page mark, no lock, and the pre-built loading mark is only stashed (writePbLoading); Play (markLoadStart) writes both at that moment. */
let idle=false;
/** A Web Lock this page holds while a mark is up (the boot gives a death back while it is held: the page is alive). One per mark kind. */
function pageLock(name:()=>string){let want=false,busy=false,end:(()=>void)|null=null;
 return {take(){want=true;if(busy)return;
  try{const L=(typeof navigator!=='undefined'?(navigator as Navigator&{locks?:LockManager}).locks:undefined);if(!L?.request)return;busy=true;
   L.request(name(),()=>{if(!want){busy=false;return undefined;}return new Promise<void>(r=>{end=()=>{end=null;busy=false;r();};});}).catch(()=>{busy=false;});}catch{busy=false;}},
  drop(){want=false;end?.();}};}
const loadLock=pageLock(()=>LOAD_LOCK+pageId());
function takeLock(){loadLock.take();}
function dropLock(){loadLock.drop();}
function writeLoad(now:number){try{lStore?.setItem(LOAD_PREFIX+pageId(),JSON.stringify({v:2,tab:tabId(sStore),p:pageId(),at:armedAt,hb:now}));}catch{}}
function stopBeat(){if(beatT){clearInterval(beatT);beatT=0;}}
function showLoad(now=Date.now()){if(!armed)return;writeLoad(now);if(pbStash!==null){try{lStore?.setItem(PB_LOADING_KEY,pbStash);}catch{}pbStash=null;}takeLock();
 if(!beatT&&typeof setInterval!=='undefined'&&typeof window!=='undefined')beatT=setInterval(()=>{if(armed&&!pageHidden())writeLoad(Date.now());},LOAD_BEAT_MS);}
function hideLoad(){try{lStore?.removeItem(LOAD_PREFIX+pageId());const pb=lStore?.getItem(PB_LOADING_KEY);if(pb!==null&&pb!==undefined){pbStash=pb;lStore?.removeItem(PB_LOADING_KEY);}}catch{}stopBeat();dropLock();}
function bindLoad(){if(bound||typeof window==='undefined'||!window.addEventListener||typeof document==='undefined')return;bound=true;
 document.addEventListener('visibilitychange',()=>{if(!armed){if(!document.hidden&&!idle&&pbStash!==null){try{lStore?.setItem(PB_LOADING_KEY,pbStash);}catch{}pbStash=null;}return;}if(document.hidden)hideLoad();else showLoad();});
 window.addEventListener('pagehide',()=>{if(armed)hideLoad();});
 window.addEventListener('pageshow',e=>{if((e as PageTransitionEvent).persisted&&armed&&!pageHidden())showLoad();});}
/** Town, before the renderer / island are built: this page load is starting the heavy game. A fresh `ok`-less mark for this tab. */
export function markLoading(now=Date.now(),s:Store|null=store(),l:Store|null=local()){writeMark({v:1,at:now},s);markLoadStart(now,l,s);}
/** Town after STABLE_MS of play: an unplanned reload may now come straight back in; the load did not die (and the crash level drops one). */
export function markStable(now=Date.now(),s:Store|null=store(),l:Store|null=local()){const m=readMark(s);writeMark({...(m??{v:1}),v:1,at:now,ok:1},s);clearLoading(l);decayCrashMark(l);try{stableHook?.();}catch{}}
/** The title's island warm-up started (components/root/islandPreload.ts), or Town's load (markLoading): this page is loading. The mark
 *  is written now if the page is visible, else when it is shown. */
export function markLoadStart(now=Date.now(),l:Store|null=local(),s:Store|null=store()){lStore=l;sStore=s;armed=true;idle=false;armedAt=now;bindLoad();if(!pageHidden())showLoad(now);}
/** fastload-2: the title's warm island is BUILT and waits for Play (components/root/islandPreload.ts): no load runs, so no mark, no heartbeat,
 *  no lock, no re-arm when shown; the pre-built mark is kept aside (as when hidden) and comes back with the next markLoadStart (Play). */
export function parkLoading(){idle=true;if(!armed)return;hideLoad();armed=false;}
/** fastload-2 fix: the TITLE's own warm started (no Play tap yet): an idle build, never a load mark (a death now is not a load death);
 *  a pre-built loading mark written meanwhile is stashed. Play's markLoadStart turns it into a counted load. */
export function markIdleLoad(l:Store|null=local(),s:Store|null=store()){if(armed)return;lStore=l;sStore=s;idle=true;bindLoad();}
/** True while an idle (title, no Play) build owns this page's load state. */
export const loadIdle=():boolean=>idle;
/* title-warm guard (Dec 1 2026, fastload-2 pre-push gap): the TITLE's own warm (no Play tap) is idle for the crash judge, so a phone that
   cannot hold it (iOS kills the page at the warm's peak) would be killed, reloaded, warm again, killed again: a loop on the title with no
   adaptation. A separate record ONLY for the title warm (never the crash level, sharpness, the card, the pre-built failure record or any
   death counter): one mark per PAGE (localStorage TW_PREFIX+page id {v,b,tab,p,at,hb}), written while the warm runs and the page is
   VISIBLE (heartbeat LOAD_BEAT_MS, removed on hidden / pagehide, back when shown), held under its own Web Lock, removed TW_SETTLE_MS after
   the warm finished alive, or at once when it stops / Play takes it. judgeTitleWarm (before the next title warm arms) counts a mark left
   by this tab's last page, or another tab's stale one, unless its lock is still held (a duplicated tab); a death switches the title warm
   off for this build ({b,n} in TW_OFF_KEY, n >= 1); a new build id clears it. */
export const TW_PREFIX='fi2-tw1:',TW_LOCK='fi2-tw:',TW_OFF_KEY='fi2-titleoff-v1',TW_SETTLE_MS=10_000;
let twOn=false,twAt=0,twBeat:ReturnType<typeof setInterval>|0=0,twT:ReturnType<typeof setTimeout>|0=0,twBound=false,twL:Store|null=null,twS:Store|null=null,twB='';
const twLock=pageLock(()=>TW_LOCK+pageId());
function twWrite(now:number){try{twL?.setItem(TW_PREFIX+pageId(),JSON.stringify({v:1,b:twB,tab:tabId(twS),p:pageId(),at:twAt,hb:now}));}catch{}}
function twShow(now=Date.now()){if(!twOn)return;twWrite(now);twLock.take();
 if(!twBeat&&typeof setInterval!=='undefined'&&typeof window!=='undefined')twBeat=setInterval(()=>{if(twOn&&!pageHidden())twWrite(Date.now());},LOAD_BEAT_MS);}
function twHide(){try{twL?.removeItem(TW_PREFIX+pageId());}catch{}if(twBeat){clearInterval(twBeat);twBeat=0;}twLock.drop();}
function twBind(){if(twBound||typeof window==='undefined'||!window.addEventListener||typeof document==='undefined')return;twBound=true;
 document.addEventListener('visibilitychange',()=>{if(!twOn)return;if(document.hidden)twHide();else twShow();});
 window.addEventListener('pagehide',()=>{if(twOn)twHide();});
 window.addEventListener('pageshow',e=>{if((e as PageTransitionEvent).persisted&&twOn&&!pageHidden())twShow();});}
/** The title's own warm started (components/root/islandPreload.ts): mark this page (while visible) until it has finished and lived. */
export function markTitleWarmStart(now=Date.now(),l:Store|null=local(),s:Store|null=store(),build=BUILD){twL=l;twS=s;twB=build;twOn=true;twAt=now;if(twT){clearTimeout(twT);twT=0;}twBind();if(!pageHidden())twShow(now);}
/** The title warm finished: the mark goes once the page has stayed alive TW_SETTLE_MS more (the kill comes at the peak or just after). */
export function markTitleWarmDone(ms=TW_SETTLE_MS){if(!twOn||twT)return;if(typeof setTimeout==='undefined'){clearTitleWarm();return;}twT=setTimeout(()=>{twT=0;clearTitleWarm();},ms);}
/** The title warm stopped (released, failed) or Play took it (then it is a load, judged by the crash marks): no title-warm mark. */
export function clearTitleWarm(){twOn=false;if(twT){clearTimeout(twT);twT=0;}twHide();}
/** Title-warm deaths recorded for this build (another build's record is cleared). */
export function titleWarmOffCount(l:Store|null=local(),build=BUILD):number{
 try{const r=JSON.parse(l?.getItem(TW_OFF_KEY)??'null') as {b?:string;n?:number}|null;if(r&&r.b===build&&typeof r.n==='number'&&r.n>0)return Math.floor(r.n);if(r!==null)l?.removeItem(TW_OFF_KEY);}catch{try{l?.removeItem(TW_OFF_KEY);}catch{}}return 0;}
type KeyStore=Store&{readonly length:number;key(i:number):string|null};
/** Before a title warm arms: judge title-warm marks left over (same rule as the crash boot: this tab's last page, or another tab's stale
 *  heartbeat; given back while that page's lock is held). Resolves to this build's title-warm death count (0 = the title may warm). */
export function judgeTitleWarm(now=Date.now(),l:Store|null=local(),s:Store|null=store(),build=BUILD):Promise<number>{
 const n0=titleWarmOffCount(l,build),D:[string,string,string][]=[];
 try{const L=l as KeyStore|null,T=tabId(s),me=pageId();
  if(L&&typeof L.length==='number')for(let i=L.length-1;i>=0;i--){const k=L.key(i);if(!k||k.indexOf(TW_PREFIX)!==0)continue;const r=L.getItem(k)??'';let m:{b?:string;tab?:string;p?:string;hb?:number}|null=null;try{m=JSON.parse(r);}catch{m=null;}
   if(!m||typeof m.hb!=='number'||now-m.hb>MARK_MAX_AGE_MS||now<m.hb-60_000||m.b!==build){L.removeItem(k);continue;}
   if(m.p===me)continue;
   if((T&&m.tab===T)||now-m.hb>LOAD_STALE_MS){D.push([k,r,m.p??'']);L.removeItem(k);}}}catch{/* storage gone: nothing judged */}
 if(!D.length)return Promise.resolve(n0);
 const count=(held:Set<string>):number=>{let d=0;for(const [k,r,p] of D){if(p&&held.has(TW_LOCK+p)){try{l?.setItem(k,r);}catch{}}else d++;}
  if(!d)return n0;const n=n0+d;try{l?.setItem(TW_OFF_KEY,JSON.stringify({b:build,n}));}catch{}return n;};
 try{const NL=typeof navigator!=='undefined'?(navigator as Navigator&{locks?:LockManager}).locks:undefined;
  if(NL?.query)return NL.query().then(q=>count(new Set((q?.held??[]).map(h=>h.name??''))),()=>count(new Set()));}catch{/* no lock manager */}
 return Promise.resolve(count(new Set()));
}
/** lib/prebuiltPath.ts: write the pre-built loading mark, or stash it while the load is idle (title warm, no Play) or the page is hidden
 *  (verify d'': a hidden page killed by iOS is not a load death). A stashed mark is written when a counted load is shown. */
export function writePbLoading(v:string,l:Store|null=local()){if(!lStore)lStore=l;if(idle||pageHidden()){pbStash=v;bindLoad();return;}try{l?.setItem(PB_LOADING_KEY,v);}catch{}}
/** The pre-built path was dropped for this page (device build): no stashed mark comes back. */
export function dropPbStash(){pbStash=null;}
/** The load is over (stable, stepping up, the warm released, Town gone): no mark, no re-arm. */
export function clearLoading(l:Store|null=local()){armed=false;idle=false;pbStash=null;stopBeat();dropLock();try{l?.removeItem(LOAD_PREFIX+pageId());l?.removeItem(LOAD_KEY);}catch{}clearPbLoading(l);}/* release-2: the pre-built "loading" mark (lib/prebuiltPath.ts) lives exactly as long as the load flag */
/** A load that lived STABLE_MS: one level less (a level does not outlive its cause). */
export function decayCrashMark(l:Store|null=local()){try{const c=crashLevel(l);if(c>1)l?.setItem(CRASH_KEY,String(c-1));else if(c===1){l?.removeItem(CRASH_KEY);l?.removeItem(CRASH_AT_KEY);}}catch{}}
/** A session survived CRASH_CLEAR_MS: the device is trusted with the full settings again. */
export function clearCrashMark(l:Store|null=local()){try{l?.removeItem(CRASH_KEY);l?.removeItem(CRASH_AT_KEY);}catch{}}
/** This device lost a page while the game was loading (and no session has survived CRASH_CLEAR_MS since). */
/* A new build gets one fresh try (Nov 30 2026): the crash mark belongs to the build it happened on, so a device that could not load
   the island is not held back (title notice, lower settings) once a fix ships. Call before reading the mark. */
export const CRASH_BUILD_KEY='fi2-crash-build-v1';
export function crashBuildReset(l:Store|null=local(),build=BUILD){try{if(!l||!build)return;if(l.getItem(CRASH_BUILD_KEY)!==build){l.setItem(CRASH_BUILD_KEY,build);l.removeItem(CRASH_KEY);l.removeItem(CRASH_AT_KEY);}}catch{}}
export function crashMarked(l:Store|null=local()):boolean{return crashLevel(l)>0;}
/** How many game loads in a row died on this device (0 = none): 1 -> the conservative start, 2+ -> the lowest settings (quality.ts). */
export function crashLevel(l:Store|null=local()):number{try{const v=Number(l?.getItem(CRASH_KEY)??0);return v>0&&v<1e6?Math.floor(v):0;}catch{return 0;}}
/** crashmark-fix (v): the level the GRAPHICS use. With rescue on, a crash-marked device takes the pre-built island (lib/prebuiltPath.ts
 *  registers its decision here), which ran at normal sharpness on a 4 GB iPhone XS: no ratio / shadow penalty until that path dies too
 *  (then prebuiltWanted() is false and the raw level applies). Without the pre-built path (rescue off, ?prebuilt=0, classic): the raw level. */
let lighterPath:(()=>boolean)|null=null,stableHook:(()=>void)|null=null;
/** lib/prebuiltPath.ts: told when a load is stable (a rescue that worked keeps the device on the pre-built island for the build). */
export function registerStableHook(f:(()=>void)|null){stableHook=f;}
export function registerLighterPath(f:(()=>boolean)|null){lighterPath=f;}
export function graphicsCrashLevel(l:Store|null=local()):number{const c=crashLevel(l);if(!c)return 0;try{if(lighterPath?.())return 0;}catch{}return c;}
/* Step-up guard (option B, Nov 30 2026; quality.ts COMIC_PHONE_CAP): STEPUP_KEY = {at,build} is written just BEFORE the 3.0 targets are
   allocated and cleared after STEPUP_SAFE_MS alive at 3.0. Left over at the next boot -> PIN_KEY (same value): the device stays at 2.0
   until PIN_MAX_AGE_MS pass or a new build ships. It is not a load death (no crash mark). */
export const STEPUP_KEY='fi2-stepup-v1',PIN_KEY='fi2-pin2x-v1',STEPUP_SAFE_MS=30_000,PIN_MAX_AGE_MS=7*24*3600_000;
const BUILD=(typeof process!=='undefined'&&process.env.NEXT_PUBLIC_BUILD_ID)||'';
export function markSteppingUp(now=Date.now(),l:Store|null=local(),build=BUILD){try{l?.setItem(STEPUP_KEY,JSON.stringify({at:now,build}));}catch{}clearLoading(l);}
export function clearSteppingUp(l:Store|null=local()){try{l?.removeItem(STEPUP_KEY);}catch{}}
export function stepUpPinned(now=Date.now(),l:Store|null=local(),build=BUILD):boolean{
 try{const p=JSON.parse(l?.getItem(PIN_KEY)??'null');if(!p||typeof p.at!=='number')return false;
  if(now-p.at>PIN_MAX_AGE_MS||(p.build||'')!==build){l?.removeItem(PIN_KEY);return false;}return true;}catch{return false;}
}
/** The death the boot found on this load (counted once: ks:die_load / ks:die_step), then forgotten. */
export function takeDeath(s:Store|null=store()):'load'|'step'|null{try{const v=s?.getItem(DIED_KEY);if(!v)return null;s!.removeItem(DIED_KEY);return v==='load'||v==='step'?v:null;}catch{return null;}}
/** True the first time `id` is asked in this tab session (each ks:q_* state counts at most once per session). */
export function firstThisSession(id:string,s:Store|null=store()):boolean{
 try{const l:string[]=JSON.parse(s?.getItem(ONCE_KEY)??'[]');if(!Array.isArray(l)||l.includes(id))return false;l.push(id);s?.setItem(ONCE_KEY,JSON.stringify(l.slice(-20)));return true;}catch{return false;}
}
/** Pre-paint (ES5): a STEPUP_KEY left over pins the device to 2.0 (not a crash); a load mark left over by THIS tab's last page, or one
 *  from another tab that stopped beating LOAD_STALE_MS ago, means a game load died before it was stable: mark the device (crashmark-fix:
 *  given back if the page's Web Lock is still held; level 2 only within CRASH_PAIR_MS). A new build clears the mark first. Runs on /play. */
export const CRASH_BOOT=`try{var LS=localStorage,SS=null;try{SS=sessionStorage}catch(e){}var n=Date.now(),B=${JSON.stringify(BUILD)};`
 +`if(B&&LS.getItem(${JSON.stringify(CRASH_BUILD_KEY)})!==B){LS.setItem(${JSON.stringify(CRASH_BUILD_KEY)},B);LS.removeItem(${JSON.stringify(CRASH_KEY)});LS.removeItem(${JSON.stringify(CRASH_AT_KEY)})}`
 +`var su=LS.getItem(${JSON.stringify(STEPUP_KEY)});if(su){LS.removeItem(${JSON.stringify(STEPUP_KEY)});LS.setItem(${JSON.stringify(PIN_KEY)},su);try{SS.setItem(${JSON.stringify(DIED_KEY)},'step')}catch(e){}}`
 +`LS.removeItem(${JSON.stringify(LOAD_KEY)});var T=null;try{T=SS.getItem(${JSON.stringify(TAB_KEY)});if(!T){T=Math.random().toString(36).slice(2,10);SS.setItem(${JSON.stringify(TAB_KEY)},T)}}catch(e){T=null}`
 +`var D=[];for(var i=LS.length-1;i>=0;i--){var k=LS.key(i);if(!k||k.indexOf(${JSON.stringify(LOAD_PREFIX)})!==0)continue;var r=LS.getItem(k),m=null;try{m=JSON.parse(r)}catch(e){}`
 +`if(!m||typeof m.hb!=='number'||n-m.hb>${MARK_MAX_AGE_MS}||n<m.hb-60000){LS.removeItem(k);continue}`
 +`if((T&&m.tab===T)||n-m.hb>${LOAD_STALE_MS}){D.push([k,r,m.p]);LS.removeItem(k)}}`
 +`if(D.length){var c=Number(LS.getItem(${JSON.stringify(CRASH_KEY)}))||0;if(c>1e5||c<0)c=0;var la=Number(LS.getItem(${JSON.stringify(CRASH_AT_KEY)}))||0,nc=c>0&&n-la<=${CRASH_PAIR_MS}?c+1:1;`
 +`LS.setItem(${JSON.stringify(CRASH_KEY)},String(nc));LS.setItem(${JSON.stringify(CRASH_AT_KEY)},String(n));if(!su)try{SS.setItem(${JSON.stringify(DIED_KEY)},'load')}catch(e){}`
 +`try{var NL=navigator.locks;if(NL&&NL.query)NL.query().then(function(q){var h={},a=0,j,H=(q&&q.held)||[];for(j=0;j<H.length;j++)h[H[j].name]=1;`
 +`for(j=0;j<D.length;j++)if(D[j][2]&&h[${JSON.stringify(LOAD_LOCK)}+D[j][2]]){a++;LS.setItem(D[j][0],D[j][1])}`
 +`if(a===D.length&&LS.getItem(${JSON.stringify(CRASH_KEY)})===String(nc)){if(c>0)LS.setItem(${JSON.stringify(CRASH_KEY)},String(c));else LS.removeItem(${JSON.stringify(CRASH_KEY)});`
 +`if(la)LS.setItem(${JSON.stringify(CRASH_AT_KEY)},String(la));else LS.removeItem(${JSON.stringify(CRASH_AT_KEY)});try{if(SS.getItem(${JSON.stringify(DIED_KEY)})==='load')SS.removeItem(${JSON.stringify(DIED_KEY)})}catch(e){}`
 +`try{window.dispatchEvent(new Event('fi2-crash-undo'))}catch(e){}}},function(){})}catch(e){}}}catch(e){}`;
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const store=():Store|null=>{try{return typeof window==='undefined'?null:window.sessionStorage;}catch{return null;}};

export function readMark(s:Store|null=store()):PlayMark|null{
 try{const m=JSON.parse(s?.getItem(PLAY_MARK_KEY)??'null');return m&&m.v===1&&typeof m.at==='number'?m:null;}catch{return null;}
}
const writeMark=(m:PlayMark,s:Store|null=store())=>{try{s?.setItem(PLAY_MARK_KEY,JSON.stringify(m));}catch{/* no marker: reloads show the title as before */}};
/** Town: this tab is in the game now (mount, heartbeat, tab shown again, a page restored from the back-forward cache). */
export function markPlaying(now=Date.now(),s:Store|null=store()){const m=readMark(s);writeMark(m?.ok&&!m.left?{v:1,at:now,ok:1}:{v:1,at:now},s);}
/**
 * visibilitychange (Nov 30 2026, audit/RIDE-RELOAD-NOV30.md): only a page that becomes VISIBLE is "playing" again. A leave fires
 * pagehide and THEN a hidden visibilitychange (Chrome, Safari); re-marking on that hidden event wiped `left`, so every deliberate
 * leave (a room, a link, the player's own reload) looked like a died page: the next plain /play load resumed as 'reload', counted
 * ks:reload_* and set the lower-ratio flag. A tab hidden without leaving keeps the last heartbeat (at most HEARTBEAT_MS old).
 */
export function markVisible(hidden:boolean,now=Date.now(),s:Store|null=store()){if(!hidden)markPlaying(now,s);}
/** pagehide: the page is going away on purpose (or into the back-forward cache). */
export function markLeft(now=Date.now(),s:Store|null=store()){const m=readMark(s);if(m&&!m.update)writeMark({...m,left:now},s);}
/** lib/buildUpdate.ts, just before its own reload: come straight back in. */
export function markUpdateReload(now=Date.now(),s:Store|null=store()){const m=readMark(s);if(m)writeMark({...m,at:now,update:1},s);}

export function resumeLog(s:Store|null=store()):number[]{try{const v=JSON.parse(s?.getItem(RESUME_LOG_KEY)??'[]');return Array.isArray(v)?v.filter(n=>typeof n==='number'):[];}catch{return [];}}
/** The rule (RESUME_BOOT below is the same rule in ES5; tests/play-resume.cjs checks they agree). */
export function resumeKind(m:PlayMark|null,navType:string,now:number,log:readonly number[]=[]):ResumeKind|null{
 if(!m||now-m.at>MARK_MAX_AGE_MS||now<m.at-60_000)return null;
 if(log.filter(t=>now-t<RESUME_WINDOW_MS).length>=RESUME_MAX)return null;
 if(m.update)return 'update';
 if(!m.left)return m.ok?'reload':null;// died before it was stable: the light title, never a loop
 return navType==='back_forward'?'back':null;
}
/** This tab already came back from an unplanned reload (a lost page or GPU): Town then holds a lower top render ratio. */
export function resumedThisSession(s:Store|null=store()):boolean{
 try{return s?.getItem(RESUME_LOG_KEY+'-lost')==='1';}catch{return false;}
}
/** Town on mount: the resume to count (once), if this page load was one. */
export function takeResumeKind(s:Store|null=store()):ResumeKind|null{
 try{const k=s?.getItem(RESUME_KIND_KEY);if(!k)return null;s!.removeItem(RESUME_KIND_KEY);return k==='reload'||k==='update'||k==='back'?k:null;}catch{return null;}
}
/** A WebGL context loss this tab could not ride out: later loads in this tab hold the lower ratio too. */
export function noteLostPage(s:Store|null=store()){try{s?.setItem(RESUME_LOG_KEY+'-lost','1');}catch{}}
/** The island at the saved spot (next.config.mjs rewrites it to /island-return), keeping the page's other query keys. */
export function resumeUrl(search=typeof location==='undefined'?'':location.search):string{
 let q='';try{const p=new URLSearchParams(search);p.delete('from');q=p.toString();}catch{}
 return '/play?from=resume'+(q?'&'+q:'');
}

/** Pre-paint (ES5, inline): when resumeKind() says so, log it and go straight back into the game. Runs on /play only. */
export const RESUME_BOOT=`try{var S=sessionStorage,m=JSON.parse(S.getItem(${JSON.stringify(PLAY_MARK_KEY)})||'null'),n=Date.now(),k=null;`
 +`if(m&&m.v===1&&typeof m.at==='number'&&n-m.at<=${MARK_MAX_AGE_MS}&&n>=m.at-60000&&!/[?&]from=/.test(location.search)&&!${RESUME_OFF_ES5}){`
 +`var L=[];try{L=JSON.parse(S.getItem(${JSON.stringify(RESUME_LOG_KEY)})||'[]')}catch(e){}if(!L||typeof L.push!=='function')L=[];`
 +`var c=0;for(var i=0;i<L.length;i++)if(typeof L[i]==='number'&&n-L[i]<${RESUME_WINDOW_MS})c++;`
 +`if(c<${RESUME_MAX}){var nt='';try{nt=performance.getEntriesByType('navigation')[0].type}catch(e){}`
 +`k=m.update?'update':!m.left?(m.ok?'reload':null):nt==='back_forward'?'back':null}`
 +`if(k){L.push(n);S.setItem(${JSON.stringify(RESUME_LOG_KEY)},JSON.stringify(L.slice(-8)));S.setItem(${JSON.stringify(RESUME_KIND_KEY)},k);`
 +`if(k==='reload')S.setItem(${JSON.stringify(RESUME_LOG_KEY+'-lost')},'1');S.removeItem(${JSON.stringify(PLAY_MARK_KEY)});`
 +`var q=location.search.replace(/^\\?/,'');location.replace('/play?from=resume'+(q?'&'+q:'')+location.hash)}}window.__fiResume=k}catch(e){}`;

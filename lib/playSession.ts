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
export type PlayMark={v:1;at:number;left?:number;update?:1};
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const store=():Store|null=>{try{return typeof window==='undefined'?null:window.sessionStorage;}catch{return null;}};

export function readMark(s:Store|null=store()):PlayMark|null{
 try{const m=JSON.parse(s?.getItem(PLAY_MARK_KEY)??'null');return m&&m.v===1&&typeof m.at==='number'?m:null;}catch{return null;}
}
const writeMark=(m:PlayMark,s:Store|null=store())=>{try{s?.setItem(PLAY_MARK_KEY,JSON.stringify(m));}catch{/* no marker: reloads show the title as before */}};
/** Town: this tab is in the game now (mount, heartbeat, tab shown again, a page restored from the back-forward cache). */
export function markPlaying(now=Date.now(),s:Store|null=store()){writeMark({v:1,at:now},s);}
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
 if(!m.left)return 'reload';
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
 +`if(m&&m.v===1&&typeof m.at==='number'&&n-m.at<=${MARK_MAX_AGE_MS}&&n>=m.at-60000&&!/[?&]from=/.test(location.search)){`
 +`var L=[];try{L=JSON.parse(S.getItem(${JSON.stringify(RESUME_LOG_KEY)})||'[]')}catch(e){}if(!L||typeof L.push!=='function')L=[];`
 +`var c=0;for(var i=0;i<L.length;i++)if(typeof L[i]==='number'&&n-L[i]<${RESUME_WINDOW_MS})c++;`
 +`if(c<${RESUME_MAX}){var nt='';try{nt=performance.getEntriesByType('navigation')[0].type}catch(e){}`
 +`k=m.update?'update':!m.left?'reload':nt==='back_forward'?'back':null}`
 +`if(k){L.push(n);S.setItem(${JSON.stringify(RESUME_LOG_KEY)},JSON.stringify(L.slice(-8)));S.setItem(${JSON.stringify(RESUME_KIND_KEY)},k);`
 +`if(k==='reload')S.setItem(${JSON.stringify(RESUME_LOG_KEY+'-lost')},'1');S.removeItem(${JSON.stringify(PLAY_MARK_KEY)});`
 +`var q=location.search.replace(/^\\?/,'');location.replace('/play?from=resume'+(q?'&'+q:'')+location.hash)}}window.__fiResume=k}catch(e){}`;

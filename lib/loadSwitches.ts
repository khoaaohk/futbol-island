/**
 * Load-crash kill switches (Nov 30 2026, audit/LOADCRASH-NOV30.md: an iPhone XS / iOS 18 Safari loses the /play page after Play,
 * in both looks, while /arcade and /museum work). Each switch removes ONE island-only system so a test link on the real phone can
 * tell which one it is. All default to the current behaviour; anything but the exact value is ignored. The page's first read is
 * kept (a later history.replaceState that drops the query, e.g. the save-code restore's '/play', does not turn a switch back on
 * mid-session); never throws (no window / location / search reads as "not set").
 *   ?mp=0      no multiplayer at all (no relay, no public world, no party socket): multiplayerEnabled() is false
 *   ?marks=0   no upload marks (installUploadMarks patches three's BufferAttribute / BufferGeometry prototypes: not installed)
 *   ?resume=0  no straight-back-in after an unplanned reload (RESUME_BOOT's location.replace to /play?from=resume)
 *   ?warm=0    no island build behind the title (islandPreload warmIsland: the island is built only by the game after Play)
 *   ?bare=1    all four of the above at once
 */
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
export type LoadSwitch='mp'|'marks'|'resume'|'warm';
const first=new Map<LoadSwitch,boolean>();
export function loadSwitchOff(name:LoadSwitch,q?:string):boolean{
 if(q===undefined){const c=first.get(name);if(c!==undefined)return c;const v=read(name,search());if(typeof window!=='undefined')first.set(name,v);return v;}
 return read(name,q);
}
function read(name:LoadSwitch,q:string):boolean{try{const p=new URLSearchParams(q);return p.get(name)==='0'||p.get('bare')==='1';}catch{return false;}}
/** The same test as loadSwitchOff('resume') in ES5 for the pre-paint boot (lib/playSession.ts RESUME_BOOT). */
export const RESUME_OFF_ES5=`/[?&](resume=0|bare=1)(&|$)/.test(location.search)`;

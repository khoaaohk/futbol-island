// stadium-S1 (Dec 10 2026): the stub that mounts the new two-deck stadium (lib/town/stadium2/) behind the DARK switch `lag_stadium2`
// (lib/lagSwitches.ts; `&lag_stadium2=1`). Same pattern as welcomeLazy.ts: with the switch off (the default for every device) nothing
// is fetched, nothing is built differently and every bridge returns null; with it on the chunk is fetched when this file is evaluated
// (long before the island's build reaches the stadium step, which waits for it in a sliced build).
// `&s1_platform=1` (with the switch): a flat stand-in platform at the stadium's ground height under the footprint, until the new
// west land (job stadium-land) exists in this branch.
import {lagOn} from '../lagSwitches';
import {setLastSpotGuard} from './lastSpot';
import {S2_STADIUM,S2_ARRIVAL} from './stadium2Land';
type S2=typeof import('./stadium2/mount');
let mod:S2|null=null,load:Promise<S2|null>|null=null;
/** True when the new stadium is asked for (default: false). */
export function stadium2On():boolean{return lagOn('stadium2');}
/** The stand-in platform (test flag, only with the switch). */
export function stadium2Platform():boolean{try{return stadium2On()&&typeof window!=='undefined'&&/[?&]s1_platform=1(&|$)/.test(window.location.search);}catch{return false;}}
function start():Promise<S2|null>{if(!load)load=!stadium2On()?Promise.resolve(null):import('./stadium2/mount').then(m=>{mod=m;return m;},()=>null);return load;}
if(typeof window!=='undefined'&&typeof document!=='undefined'&&stadium2On())void start();
/** The chunk once it is here (null: switch off, still loading, or failed). */
export const stadium2Mod=():S2|null=>mod;
/** True while the switch is on and the chunk has not landed or failed yet. */
let settled=false;
export function stadium2Loading():boolean{if(!stadium2On()||settled)return false;void start().then(()=>{settled=true;});return !mod;}
/** Tests (Node): hand the module in directly (no dynamic import there). */
export function setStadium2ModForTests(m:S2|null){mod=m;settled=true;}
/** stadium-S1b: the mounted stadium's view state for first-frame readers (crowd gate F7, updater gates F1, last spot R12a).
 *  null = switch off / not mounted. Set by world.ts when the new bowl is mounted. */
type S2View='away'|'outside'|'inside'|'air';
type S2Prep={prepareStep:(r:never,c:never,s:never)=>boolean;prepareCount:()=>{done:number;total:number}};
let mounted:({view:()=>S2View}&Partial<S2Prep>)|null=null;
export function setStadium2Mounted(m:({view:()=>S2View}&Partial<S2Prep>)|null){mounted=m;setLastSpotGuard(m?s2SpotGuard:null);
 /* headless probes (switch on only; counts, no control): the view, the F1 counters and the warm progress */
 if(m&&typeof window!=='undefined')(window as unknown as {__s2probe?:unknown}).__s2probe={view:()=>m.view(),f1:s2F1,prep:()=>m.prepareCount?.()??null};}
/** R12a + gate thresholds: inside the new bowl or within S2_THRESHOLD_M m outside its walls -> the Main Entrance plaza (S2_ARRIVAL). */
export const S2_THRESHOLD_M=2;
export function s2SpotGuard(p:{x:number;z:number;yaw:number}){const S=S2_STADIUM;
 return Math.abs(p.x-S.x)<S.bowlW/2+S2_THRESHOLD_M&&Math.abs(p.z-S.z)<S.bowlL/2+S2_THRESHOLD_M?{x:S2_ARRIVAL.x,z:S2_ARRIVAL.z,yaw:S2_ARRIVAL.yaw}:p;}
export const stadium2View=():S2View|null=>mounted?mounted.view():null;
/** F1: true while the player is INSIDE the new bowl (the rest of the island is not drawn / updated). */
export const stadium2Inside=():boolean=>mounted!==null&&mounted.view()==='inside';
/** F1 counters (stadium-S1b): frames inside, chunk meshes hidden now, and per-updater skips (by name) while inside. */
export const s2F1={inside:0,hidden:0,restored:0,skips:{trains:0,sharks:0,mantas:0,whaleShark:0,traffic:0,openSea:0,pondLife:0,orchard:0} as Record<string,number>};
/** F1: true while inside (counts the skip for `name`). Off / outside: false (the updater runs as today). */
export function s2Skip(name:string):boolean{if(!mounted||mounted.view()!=='inside')return false;s2F1.skips[name]=(s2F1.skips[name]??0)+1;return true;}
/** F8 (stadium-S1b): warm the new stadium's meshes + label texture before they are seen. `prepareStadium(why)` asks for ALL steps on the
 *  next tick (the travel map: they land behind the arrival pill); otherwise s2PrepareTick does ONE step a frame once the player (on foot,
 *  on the train toward West station, or flying) is within S2_PREP_RADIUS m of the bowl's centre. Beacon `s2p:<why> <done>/<total>`. */
export const S2_PREP_RADIUS=300;
let prepAll:string|null=null;
export function prepareStadium(why:string){if(mounted)prepAll=why;}
export function s2PrepareTick(renderer:unknown,camera:unknown,scene:unknown,px:number,pz:number,cx:number,cz:number,beacon?:(s:string)=>void):void{
 const m=mounted;if(!m||!m.prepareStep||!m.prepareCount)return;const c=m.prepareCount();if(c.done>=c.total){prepAll=null;return;}
 const near=Math.hypot(px-cx,pz-cz)<S2_PREP_RADIUS;if(!prepAll&&!near)return;const why=prepAll??'near';
 const step=m.prepareStep as unknown as (r:unknown,c:unknown,s:unknown)=>boolean;
 if(prepAll){while(!step(renderer,camera,scene)){/* all steps now (behind the pill) */}prepAll=null;}else step(renderer,camera,scene);
 const d=m.prepareCount();if(d.done>=d.total)beacon?.('s2p:'+why+' '+d.done+'/'+d.total);}

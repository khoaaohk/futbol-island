// stadium-S1 (Dec 10 2026): the stub that mounts the new two-deck stadium (lib/town/stadium2/) behind the DARK switch `lag_stadium2`
// (lib/lagSwitches.ts; `&lag_stadium2=1`). Same pattern as welcomeLazy.ts: with the switch off (the default for every device) nothing
// is fetched, nothing is built differently and every bridge returns null; with it on the chunk is fetched when this file is evaluated
// (long before the island's build reaches the stadium step, which waits for it in a sliced build).
// `&s1_platform=1` (with the switch): a flat stand-in platform at the stadium's ground height under the footprint, until the new
// west land (job stadium-land) exists in this branch.
import {lagOn} from '../lagSwitches';
import {setLastSpotGuard} from './lastSpot';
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
type S2Hooks={prepTick?:(r:unknown,c:unknown,s:unknown,px:number,pz:number,cx:number,cz:number,beacon?:(s:string)=>void)=>void;prepAsk?:(why:string)=>void;spotGuard?:(p:{x:number;z:number;yaw:number})=>{x:number;z:number;yaw:number}};
let mounted:({view:()=>S2View}&S2Hooks)|null=null;
/** world.ts: the mounted bowl (its view, warm steps and R12a spot guard live in the lazy chunk: stadium2/mount.ts). */
export function setStadium2Mounted(m:({view:()=>S2View}&S2Hooks)|null){mounted=m;setLastSpotGuard(m?.spotGuard??null);}
export const stadium2View=():S2View|null=>mounted?mounted.view():null;
/** F1: true while the player is INSIDE the new bowl (the rest of the island is not drawn / updated). */
export const stadium2Inside=():boolean=>mounted!==null&&mounted.view()==='inside';
/** F1 counters (stadium-S1b): frames inside, chunk meshes hidden now, and per-updater skips (by name) while inside. */
export const s2F1={inside:0,hidden:0,restored:0,skips:{trains:0,sharks:0,mantas:0,whaleShark:0,traffic:0,openSea:0,pondLife:0,orchard:0} as Record<string,number>};
/** F1: true while inside (counts the skip for `name`). Off / outside: false (the updater runs as today). */
export function s2Skip(name:string):boolean{if(!mounted||mounted.view()!=='inside')return false;s2F1.skips[name]=(s2F1.skips[name]??0)+1;return true;}
/** F8 (stadium-S1b): `prepareStadium(why)` (travel map) asks for every warm step on the next tick (behind the arrival pill);
 *  s2PrepareTick (every frame) does one step once the player is near the bowl (on foot, train or flight). Logic: stadium2/mount.ts. */
export function prepareStadium(why:string){mounted?.prepAsk?.(why);}
export function s2PrepareTick(r:unknown,c:unknown,s:unknown,px:number,pz:number,cx:number,cz:number,beacon?:(s:string)=>void){mounted?.prepTick?.(r,c,s,px,pz,cx,cz,beacon);}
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

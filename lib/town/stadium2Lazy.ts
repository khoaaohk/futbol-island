// stadium-S1 (Dec 10 2026): the stub that mounts the new two-deck stadium (lib/town/stadium2/) behind the DARK switch `lag_stadium2`
// (lib/lagSwitches.ts; `&lag_stadium2=1`). Same pattern as welcomeLazy.ts: with the switch off (the default for every device) nothing
// is fetched, nothing is built differently and every bridge returns null; with it on the chunk is fetched when this file is evaluated
// (long before the island's build reaches the stadium step, which waits for it in a sliced build).
// stadium-S1c (bundle budget): this file is FIRST-FRAME JS: only the loader and thin bridges live here. The view state, F1 counters,
// warm steps, spot guard, `&s1_platform=1` and the mount into the world are in the lazy chunk (stadium2/mount.ts s2World).
import {stadiumView} from './stadium2Gate';
type S2=typeof import('./stadium2/mount');
let mod:S2|null=null,load:Promise<S2|null>|null=null,settled=false;
/** True when the new stadium is asked for (default: false). Readers elsewhere use westParkLayout STADIUM2 (the same answer, read once). */
function stadium2On():boolean{return !!(globalThis as {__fiStadium2Land?:unknown}).__fiStadium2Land;}/* stadium-join: ONE switch: on = the land's numbers were handed over (stadium2Gate stadium2On + a switch-on bake: gameLoader) */
function start():Promise<S2|null>{if(!load)load=!stadium2On()?Promise.resolve(null):import('./stadium2/mount').then(m=>{mod=m;return m;},()=>null);return load;}
if(typeof window!=='undefined'&&typeof document!=='undefined'&&stadium2On())void start();
/** The chunk once it is here (null: switch off, still loading, or failed). */
export const stadium2Mod=():S2|null=>mod;
/** stadium-join: Node tools (bake, headless gates) hand the chunk in synchronously before the island builds. */
export function setStadium2Mod(m:S2|null){mod=m;load=Promise.resolve(m);settled=true;}
/** True while the switch is on and the chunk has not landed or failed yet. */
export function stadium2Loading():boolean{if(!stadium2On()||settled)return false;void start().then(()=>{settled=true;});return !mod;}
/** The mounted bowl's bridges for first-frame readers (crowd gate F7, updater gates F1, warm steps F8). null = switch off / not mounted.
 *  Set by the lazy chunk (stadium2/mount.ts s2World) when the new bowl is mounted. */
type S2View='away'|'outside'|'inside'|'air';
export type S2Mounted={view:()=>S2View;skip:(name:string)=>boolean;prepAsk:(why:string)=>void;
 prepTick:(r:unknown,c:unknown,s:unknown,px:number,pz:number,cx:number,cz:number,beacon?:(s:string)=>void)=>void};
let mounted:S2Mounted|null=null;
export function setStadium2Mounted(m:S2Mounted|null){mounted=m;}
export const stadium2View=():S2View|null=>mounted?stadiumView():null;/* stadium-join: the ONE view state lives in stadium2Gate.ts (the mount sets it) */
/** F1: true while inside (the lazy chunk counts the skip for `name`). Off / outside: false (the updater runs as today). */
export const s2Skip=(name:string):boolean=>!!mounted&&mounted.skip(name);
/** F8: `prepareStadium(why)` (travel map) asks for every warm step on the next tick; s2PrepareTick (every frame) does one near the bowl. */
export function prepareStadium(why:string){if(mounted)mounted.prepAsk(why);}
export function s2PrepareTick(r:unknown,c:unknown,s:unknown,px:number,pz:number,cx:number,cz:number,beacon?:(s:string)=>void){if(mounted)mounted.prepTick(r,c,s,px,pz,cx,cz,beacon);}
/** stadium-S1b flight: the new bowl's solids + roof ceiling, handed in by the lazy chunk (stadium2/flight.ts installStadium2Flight) and
 *  read by stadiumFlight.ts (which must not be imported by the lazy chunk: it would leave Town's module scope, +0.5 KB gzip first-frame). */
type S2Flight={solids:()=>unknown[];ceiling:(x:number,z:number,was:number)=>number};
let flight:S2Flight|null=null;
export function setStadium2Flight(h:S2Flight|null){flight=h;}
export const stadium2Flight=():S2Flight|null=>flight;

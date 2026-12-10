// stadium-S1 (Dec 10 2026): the stub that mounts the new two-deck stadium (lib/town/stadium2/) behind the DARK switch `lag_stadium2`
// (lib/lagSwitches.ts; `&lag_stadium2=1`). Same pattern as welcomeLazy.ts: with the switch off (the default for every device) nothing
// is fetched, nothing is built differently and every bridge returns null; with it on the chunk is fetched when this file is evaluated
// (long before the island's build reaches the stadium step, which waits for it in a sliced build).
// `&s1_platform=1` (with the switch): a flat stand-in platform at the stadium's ground height under the footprint, until the new
// west land (job stadium-land) exists in this branch.
import {lagOn} from '@/lib/lagSwitches';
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

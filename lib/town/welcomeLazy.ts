// rc-33 (Dec 8 2026, bundle trim): the welcome warm code (lib/town/welcomeWarm.ts: lag_welcomeprep =1/=2/=3/=4 and lag_welcomewarm,
// all DARK) loads as its own chunk, started when this file is evaluated and only with one of those switches on. Town calls these
// same-named bridges: with both switches off (default) nothing is loaded and each bridge does what welcomeWarm does with them off
// (start / frame-0 calls return, the open waits call `open` at once). With a switch on the chunk is fetched at Town's first evaluation,
// long before the island's frame 0; a bridge called before it lands runs as soon as it is here (calls keep their order).
// CharacterPreview / IslandOnboarding (lazy chunks themselves) still import welcomeWarm directly: one module instance, shared state.
import type {CharacterCustomization} from './customization';
import {lagLevel,lagOn} from '@/lib/lagSwitches';
type WW=typeof import('./welcomeWarm');
let load:Promise<WW|null>|null=null;
/** True when any welcome warm switch is on (default: false; the welcomeWarm chunk is never fetched). */
export function welcomeDark():boolean{return lagOn('welcomeprep')||lagOn('welcomewarm');}
/* welcome6 (DARK =6): nothing of the welcome before frame 0: the chunk is fetched only once welcomeAfterFrame0 ran */
const w6=():boolean=>lagOn('welcomeprep')&&lagLevel('welcomeprep')!>'5';/* =6, y3 =7 */let f0Go:(()=>void)|null=null,v6:CharacterCustomization|null=null;const f0Seen=new Promise<void>(r=>{f0Go=r;});
const ww=():Promise<WW|null>=>{if(!load)load=!welcomeDark()?Promise.resolve(null):w6()?f0Seen.then(()=>import('./welcomeWarm')).then(m=>m,()=>null):import('./welcomeWarm').then(m=>m,()=>null);return load;};
if(typeof window!=='undefined'&&welcomeDark()&&!w6())void ww();
/** Same as welcomeWarm.welcomePaced / welcomeLight (kept here so Town reads them without the chunk). */
export function welcomePaced():boolean{return lagOn('welcomeprep')&&lagLevel('welcomeprep')==='3';}
export function welcomeLight():boolean{if(!lagOn('welcomeprep'))return false;const v=lagLevel('welcomeprep');return !!v&&v>'3';/* phone-prep: =5 = =4 + the merged preview; welcome6: =6; y3: =7 (=6 with the full look) */}
export function startWelcomeWarm(value:CharacterCustomization):void{if(w6()){v6=value;return;}if(welcomeDark())void ww().then(m=>m?.startWelcomeWarm(value));}
export function welcomeAfterFrame0(islandBusy:()=>boolean):void{if(w6()){f0Go?.();const v=v6;void ww().then(m=>{m?.welcomeAfterFrame0(islandBusy);if(v)m?.arm6(v);});return;}if(welcomeDark())void ww().then(m=>m?.welcomeAfterFrame0(islandBusy));}
function bridge(open:()=>void,run:(m:WW)=>()=>void):()=>void{
 let gone=false,stop:(()=>void)|null=null;
 void ww().then(m=>{if(gone)return;if(!m){open();return;}stop=run(m);});
 return()=>{gone=true;stop?.();};
}
export function whenWelcomeWarm(open:()=>void,capMs?:number):()=>void{return bridge(open,m=>m.whenWelcomeWarm(open,capMs));}
export function whenWelcomeReady3(open:()=>void,calm:()=>boolean|string,capMs?:number,prompt?:()=>boolean):()=>void{return bridge(open,m=>m.whenWelcomeReady3(open,calm,capMs,prompt));}
export function whenWelcomeOpen4(open:()=>void,calm:()=>boolean|string,capMs?:number):()=>void{return bridge(open,m=>m.whenWelcomeOpen4(open,calm,capMs));}

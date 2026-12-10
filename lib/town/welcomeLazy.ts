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
const ww=():Promise<WW|null>=>{if(!load)load=welcomeDark()?import('./welcomeWarm').then(m=>m,()=>null):Promise.resolve(null);return load;};
if(typeof window!=='undefined'&&welcomeDark())void ww();
/** Same as welcomeWarm.welcomePaced / welcomeLight (kept here so Town reads them without the chunk). */
export function welcomePaced():boolean{return lagOn('welcomeprep')&&lagLevel('welcomeprep')==='3';}
export function welcomeLight():boolean{if(!lagOn('welcomeprep'))return false;const v=lagLevel('welcomeprep');return v==='4'||v==='5';/* phone-prep: =5 = =4 + the merged preview */}
export function startWelcomeWarm(value:CharacterCustomization):void{if(welcomeDark())void ww().then(m=>m?.startWelcomeWarm(value));}
export function welcomeAfterFrame0(islandBusy:()=>boolean):void{if(welcomeDark())void ww().then(m=>m?.welcomeAfterFrame0(islandBusy));}
function bridge(open:()=>void,run:(m:WW)=>()=>void):()=>void{
 let gone=false,stop:(()=>void)|null=null;
 void ww().then(m=>{if(gone)return;if(!m){open();return;}stop=run(m);});
 return()=>{gone=true;stop?.();};
}
export function whenWelcomeWarm(open:()=>void,capMs?:number):()=>void{return bridge(open,m=>m.whenWelcomeWarm(open,capMs));}
export function whenWelcomeReady3(open:()=>void,calm:()=>boolean|string,capMs?:number,prompt?:()=>boolean):()=>void{return bridge(open,m=>m.whenWelcomeReady3(open,calm,capMs,prompt));}
export function whenWelcomeOpen4(open:()=>void,calm:()=>boolean|string,capMs?:number):()=>void{return bridge(open,m=>m.whenWelcomeOpen4(open,calm,capMs));}

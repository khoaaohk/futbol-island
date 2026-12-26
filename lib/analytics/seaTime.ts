/** Time in the sea, added up on the device and handed over in whole units of five seconds just before a beat leaves (Dec 26 2026). No timer of its own. */
import {count,onBeforeBeat,onPageHide,timeActive} from './tracker';
import {SEA_LEN,SEA_UNIT_S} from './surfCountIds';
/** `sort(ms)` says what the active foreground time since the last look belongs to: ids without their prefix. `closing` = the page goes away: the last beat is about to leave. */
export function seaTime(prefix:'uw:'|'wv:',sort:()=>readonly string[],closing:()=>void){
 const left=new Map<string,number>(),unit=SEA_UNIT_S*1000;let total=0,banded=false;
 const hand=(last:boolean)=>{for(const [id,ms] of left){const n=last?Math.round(ms/unit):Math.floor(ms/unit);if(n)count(prefix+id,n);if(last)left.delete(id);else left.set(id,ms-n*unit);}};
 const clock=timeActive(ms=>{total+=ms;for(const id of sort())left.set(id,(left.get(id)??0)+ms);});
 const band=()=>{if(banded)return;banded=true;const s=total/1000;count(prefix+(SEA_LEN.find(l=>s<l[2])??SEA_LEN[SEA_LEN.length-1])[0]);};
 const offBeat=onBeforeBeat(()=>hand(false)),offHide=onPageHide(()=>{clock.settle();closing();hand(true);band();});
 return{/** The time up to now goes where `sort` says. */settle(){clock.settle();},get ms(){return total;},stop(){clock.stop();offBeat();offHide();hand(true);band();}};
}
export type SeaTime=ReturnType<typeof seaTime>;
/** The hooks lie in the middle of the sea's and the ride's own work: whatever goes wrong in counting stays here. */
export function quiet<T extends object>(o:T):T{for(const k of Object.keys(o) as (keyof T)[]){const f=o[k];if(typeof f==='function')o[k]=((...a:unknown[])=>{try{return f(...a);}catch{/* one visit counted wrong, nobody's game stopped */}}) as unknown as typeof f;}return o;}
/** A finger-first device: phone or tablet. */
export const onPhone=()=>{try{return matchMedia('(pointer: coarse)').matches;}catch{return false;}};

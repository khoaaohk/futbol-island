/**
 * load-time (Dec 3 2026, `&lag_townslice=1`, DARK: _recovery-nov20/LOAD-TIME-DEC3.md): Town's mount effect (components/Town.tsx) is one
 * synchronous build of 1.0-1.2 s on an iPhone XS (`town:effect` -> `town:built`, the longest freeze of the first 30 s: the loading
 * card's water stops). Its body is a generator with a `yield` between its build segments; this drives it.
 *   off (default): the generator is drained in the effect, in one task: exactly today's order and timing.
 *   on: slices of at most `ms` (a segment that runs over ends its slice), each slice its own task (a MessageChannel message), so the
 *       card animates and input is handled between them. An unmount before the end finishes the build at once, then tears down.
 *   A throw in a sliced step goes to `onError` (the effect's own throw would have reached React; here the page would stay on the card).
 * No three, no React.
 */
export const TOWN_SLICE_MS=40;
export type TownMount=Generator<void,(()=>void)|undefined|void,unknown>;
const now=()=>typeof performance!=='undefined'?performance.now():Date.now();
function nextTask(run:()=>void){try{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();run();};c.port2.postMessage(0);}catch{setTimeout(run,0);}}
/** `&ts_ms=<ms>` (measurements): the slice budget. */
export function townSliceMs():number{try{const v=Number(new URLSearchParams(location.search).get('ts_ms'));return v>0?v:TOWN_SLICE_MS;}catch{return TOWN_SLICE_MS;}}
/** Runs the mount; returns the effect's cleanup. `schedule` (tests): how the next slice is queued. */
export function runTownMount(g:TownMount,sliced:boolean,o:{ms?:number;onError?:(e:unknown)=>void;schedule?:(run:()=>void)=>void;onDone?:(slices:number)=>void}={}):()=>void{
 let cleanup:(()=>void)|undefined,done=false,gone=false,slices=0;
 const finish=(v:unknown)=>{cleanup=typeof v==='function'?v as ()=>void:undefined;done=true;try{o.onDone?.(slices);}catch{/* report only */}};
 const drain=()=>{for(;;){const r=g.next();if(r.done){finish(r.value);return;}}};
 if(!sliced){slices=1;drain();return()=>{cleanup?.();};}
 const ms=o.ms??TOWN_SLICE_MS,schedule=o.schedule??nextTask;
 const step=()=>{
  if(gone||done)return;slices++;const t=now();
  try{for(;;){const r=g.next();if(r.done){finish(r.value);return;}if(now()-t>=ms)break;}}
  catch(e){done=true;if(o.onError)o.onError(e);else throw e;return;}
  schedule(step);
 };
 step();
 return()=>{gone=true;if(!done){try{drain();}catch{/* torn down anyway */}}cleanup?.();};
}

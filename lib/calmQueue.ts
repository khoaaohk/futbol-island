/**
 * mem_calm (Nov 30 2026): the first seconds of play on a phone. An iPhone XS (4 GB) was killed within 5 s of play: right after frame 0
 * the game started everything it had deferred at once (train / splash program warm-ups, the fishing backdrop index, the step-up to the
 * sharp resolution, panel prefetches, the public world). With the switch on (phones / tablets by default, lib/memSwitches.ts
 * memPhoneOn('calm'); `&mem_calm=0` = today's timers), each optional system is ADMITTED here instead of on its own timer: nothing for
 * QUIET_MS after `game:interactive`, then one at a time with an idle gap between them (the mem_gap helper: an idle period of at most
 * GAP_MS). Each job writes `s:<name>` at its start and `e:<name>` at its end to the load beacon, so the phone's readout names what was
 * running if the page dies. A job may return a promise (a compileAsync): the next one waits for it (at most JOB_WAIT_MS).
 * Switch off: every job runs on its own timer (`delayMs` after its admission, as before), still with its beacons.
 */
export const QUIET_MS=10_000,JOB_WAIT_MS=8_000;
/** Town's geometry passes after frame 0 (mem_calm): for this long after frame 0, at most this many, this far apart. */
export const CALM_FREE_MS=40_000,CALM_FREE_GAP_MS=1_000,CALM_FREE_MAX=12;
export type CalmRun=()=>void|Promise<unknown>|undefined;
type Timer=unknown;
export type CalmDeps={
 calm:boolean;
 beacon:(step:string)=>void;
 /** Runs fn after an idle period (components/root/islandPreload.ts whenIdle(fn, GAP_MS)); returns a cancel. */
 gap:(fn:()=>void)=>()=>void;
 setTimer?:(fn:()=>void,ms:number)=>Timer;
 clearTimer?:(t:Timer)=>void;
 quietMs?:number;
 /** Called before each job starts (calm only): Town runs a geometry-freeing pass. */
 before?:(name:string)=>void;
 /** lag_calmsplit (lib/graphics/calmSplit.ts): beacon `cj:<name> <sync ms> <total ms>` per job (the run's synchronous part, then until it settles). */
 timing?:boolean;
 now?:()=>number;
};
type Job={name:string;run:CalmRun;delayMs:number;rank:number;cancelled:boolean;timer?:Timer};
export type CalmQueue=ReturnType<typeof createCalmQueue>;
export function createCalmQueue(d:CalmDeps){
 const setT=d.setTimer??((fn:()=>void,ms:number)=>setTimeout(fn,ms)),clearT=d.clearTimer??((t:Timer)=>clearTimeout(t as ReturnType<typeof setTimeout>));
 const pending:Job[]=[],log:{name:string;start:number;end:number}[]=[],t0=Date.now();
 let opened=false,draining=false,running:Job|null=null,cancelGap:(()=>void)|null=null,quiet:Timer|null=null,disposed=false;
 const safe=(f:()=>void)=>{try{f();}catch{/* a job's failure never stops the queue */}};
 // One job: beacons around it; a promise holds the queue until it settles (or JOB_WAIT_MS).
 const exec=(j:Job,done:()=>void)=>{
  const row={name:j.name,start:Date.now()-t0,end:-1};log.push(row);d.beacon('s:'+j.name);
  const clock=d.now??(()=>typeof performance!=='undefined'?performance.now():Date.now()),c0=clock();let sync=0;
  let finished=false;const fin=()=>{if(finished)return;finished=true;row.end=Date.now()-t0;d.beacon('e:'+j.name);if(d.timing)d.beacon(`cj:${j.name} ${Math.round(sync)} ${Math.round(clock()-c0)}`);done();};
  let r:unknown;try{r=j.run();}catch{r=undefined;}sync=clock()-c0;
  if(r&&typeof (r as Promise<unknown>).then==='function'){const t=setT(fin,JOB_WAIT_MS);(r as Promise<unknown>).then(()=>{clearT(t);fin();},()=>{clearT(t);fin();});}
  else fin();
 };
 const next=()=>{
  cancelGap=null;if(disposed||running)return;
  let k=-1;for(let i=0;i<pending.length;i++)if(k<0||pending[i].rank<pending[k].rank)k=i;// lowest rank first, admission order within a rank
  const j=k>=0?pending.splice(k,1)[0]:undefined;if(!j){draining=false;return;}
  if(j.cancelled){next();return;}
  running=j;if(d.before)safe(()=>d.before!(j.name));
  exec(j,()=>{running=null;if(disposed)return;cancelGap=d.gap(next);});
 };
 const drain=()=>{if(draining||disposed)return;draining=true;next();};
 return {
  get calm(){return d.calm;},
  get opened(){return opened;},
  /** Started jobs in order, ms since the queue was made. */
  get log(){return log.slice();},
  get pending(){return pending.filter(j=>!j.cancelled).map(j=>j.name);},
  /** Admit an optional system. Switch off: it runs `delayMs` from now on its own timer. `rank`: lower runs first (admission order
   *  within a rank). Returns a cancel (before it starts). */
  admit(name:string,delayMs:number,run:CalmRun,rank=0):()=>void{
   const j:Job={name,run,delayMs,rank,cancelled:false};
   if(disposed)return ()=>{};
   if(!d.calm){pending.push(j);j.timer=setT(()=>{j.timer=undefined;const i=pending.indexOf(j);if(i>=0)pending.splice(i,1);if(!j.cancelled&&!disposed)exec(j,()=>{});},delayMs);return ()=>{j.cancelled=true;if(j.timer!==undefined)clearT(j.timer);};}
   pending.push(j);if(opened&&quiet===null)drain();
   return ()=>{j.cancelled=true;};
  },
  /** `game:interactive`: the quiet window starts now; the queue drains after it. Calling it again does nothing. */
  open(){
   if(opened||disposed)return;opened=true;if(!d.calm)return;
   d.beacon('calm:quiet');
   quiet=setT(()=>{quiet=null;d.beacon('calm:admit');drain();},d.quietMs??QUIET_MS);
  },
  dispose(){disposed=true;if(quiet!==null)clearT(quiet);cancelGap?.();for(const j of pending){j.cancelled=true;if(j.timer!==undefined)clearT(j.timer);}pending.length=0;},
 };
}

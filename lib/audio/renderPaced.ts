/** perf-dec23: a room's music is synthesised on the phone. In one go it froze the room's opening (museum 1.2 s, konbini 0.3 s on a slow
 *  phone); here the same samples are made a few milliseconds at a time and `done` is called with them. Returns a cancel. No imports. */
export const PACED_RENDER={sliceMs:6,restMs:12} as const;
export function renderPaced<R>(steps:Generator<undefined,R,void>,done:(r:R)=>void):()=>void{
 let timer:ReturnType<typeof setTimeout>|null=null;
 const run=()=>{timer=null;const t0=performance.now();do{const r=steps.next();if(r.done){done(r.value);return;}}while(performance.now()-t0<PACED_RENDER.sliceMs);timer=setTimeout(run,PACED_RENDER.restMs);};
 timer=setTimeout(run,PACED_RENDER.restMs);
 return ()=>{if(timer!==null)clearTimeout(timer);timer=null;};
}
/** All in one go. */
export function renderNow<R>(steps:Generator<undefined,R,void>):R{for(;;){const r=steps.next();if(r.done)return r.value;}}

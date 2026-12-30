'use client';
import './root/s2Return';// CAM-P0g: FIRST: the new stadium's numbers handed over before Town's modules evaluate (s2Return.ts)
import './root/seaReturn';// SECOND: the new sea, the surf deck and the reef, before Town's modules evaluate (seaReturn.ts)
import {prebuiltWanted,prebuiltWaitCap,PB_WAIT_CAP_MS} from '@/lib/prebuiltPath';
import {useEffect,useState} from 'react';
import Town from './Town';
import IslandReturnLoading from './IslandReturnLoading';
import {disposeWarmIsland,warmIslandSteps} from '@/lib/town/islandWarm';
import {bootMark,warmError} from '@/lib/boot/perfMarks';
import {paceSlice} from '@/lib/fastload';
/**
 * The room-trip return (/play?from=arcade|konbini|museum|shop → /island-return; Nov 10 2026 heat pass, docs/performance-guide.md
 * "Room trips: warm return"). Before, Town mounted at once with no warm island, so it built the whole world in one main-thread task
 * and every shader compiled in the first frame. Now the return loading screen shows while the island is built in short task-sized
 * slices (lib/town/islandWarm.ts warmIslandSteps, the title screen's warm-up) and its shaders compile with renderer.compileAsync;
 * Town then mounts and takes the built island (takeWarmIsland). No requestAnimationFrame; no work while the tab is hidden.
 * Fallbacks: when no slice has ended for RETURN_WARM_MAX_MS (a wait that hangs), or after PB_WAIT_CAP_MS in all, Town mounts anyway
 * (takeWarmIsland finishes any slices left, or Town builds as before);
 * `?returnWarm=0` keeps the old path (A/B measurements).
 */
// SPEED-1 (Dec 29 2026): counted from the last slice that ended. It was 8 s for the whole build: an island built on the phone needs longer, and
// Town then did all that was left in one go.
export const RETURN_WARM_MAX_MS=8000;
/** Main-thread budget per task: slices run back to back until it is spent, then the page gets a turn (the loading screen animates). */
export const RETURN_SLICE_MS=24;
// A MessageChannel task, not setTimeout(0): nested timers are clamped to 4 ms each, which added ~0.5 s over the island's slices.
const nextSlice=()=>new Promise<void>(resolve=>{
 const go=()=>{const ch=new MessageChannel();ch.port1.onmessage=()=>{ch.port1.close();resolve();};ch.port2.postMessage(0);};
 if(!document.hidden){go();return;}
 const on=()=>{if(document.hidden)return;document.removeEventListener('visibilitychange',on);go();};document.addEventListener('visibilitychange',on);
});
export default function IslandReturnWarm(){
 const [mount,setMount]=useState(false);
 useEffect(()=>{
  let cancelled=false,taken=false;const done=()=>{if(cancelled||taken)return;taken=true;
   // Town renders its own copy of this loading screen: it must not replay the sign's arrival (IslandReturnLoading.module.css).
   document.documentElement.dataset.returnWarm='1';setMount(true);};
  try{if(new URLSearchParams(window.location.search).get('returnWarm')==='0'){done();return;}}catch{}
  bootMark('return-warm:start');
  // prebuilt-3: ?prebuilt=1 (a context-loss resume, an arcade return) waits for the streamed packs as the Play fill does
  // (components/landing/waterLaunch.ts waitForGame): Town taking the warm island early throws 'taken-early' and the device builds it all.
  let pb=false;try{pb=prebuiltWanted();}catch{}/* release-2: the resolver (lib/prebuiltPath.ts) */
  const began=performance.now(),cap=()=>setTimeout(()=>{if(pb)prebuiltWaitCap();/* flip-2 (verify W1): counted 'wait-cap' */done();},pb?PB_WAIT_CAP_MS:RETURN_WARM_MAX_MS);
  let timer=cap(),bad=0;
  void (async()=>{
   const steps=warmIslandSteps();
   for(;;){
    await nextSlice();if(cancelled||taken)return;
    if(!pb&&performance.now()-began<PB_WAIT_CAP_MS){clearTimeout(timer);timer=cap();}/* the phone builds and gets on: its time starts again */
    const t0=performance.now();let r:IteratorResult<void|Promise<unknown>,boolean>|null=null;
    // SPEED-1: paced as behind the title (islandPreload.ts): the build stops in the middle of a long step only when a pace is set (paceDue). Without it the
    // roofs of an island the phone builds itself were one piece of 1.6 s on a fast chip
    paceSlice(true,RETURN_SLICE_MS,false);
    try{do{r=steps.next();}while(!r.done&&!r.value&&performance.now()-t0<RETURN_SLICE_MS);}catch(e){warmError(e);break;}finally{paceSlice(false);}
    if(r.done)break;
    // a wait that fails is said and the next slice decides (islandPreload.ts does the same behind the title); it ended the preparation without a word
    if(r.value)try{await r.value;}catch(e){warmError(e);if(++bad>2)break;}
   }
   bootMark('return-warm:ready');clearTimeout(timer);done();
  })();
  // Unmounted before Town took it (navigating away): free the warm renderer and scene. After the hand-off this is a no-op.
  return()=>{cancelled=true;clearTimeout(timer);if(!taken)disposeWarmIsland();};
 },[]);
 return mount?<Town returningFromArcade/>:<IslandReturnLoading/>;
}

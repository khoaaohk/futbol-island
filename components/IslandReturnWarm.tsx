'use client';
import {prebuiltWanted,prebuiltWaitCap,PB_WAIT_CAP_MS} from '@/lib/prebuiltPath';
import {useEffect,useState,type ComponentType} from 'react';
import IslandReturnLoading from './IslandReturnLoading';
import type {GameModule} from './root/gameLoader';
import {bootMark} from '@/lib/boot/perfMarks';
/**
 * The room-trip return (/play?from=arcade|konbini|museum|shop → /island-return; Nov 10 2026 heat pass, docs/performance-guide.md
 * "Room trips: warm return"). Before, Town mounted at once with no warm island, so it built the whole world in one main-thread task
 * and every shader compiled in the first frame. Now the return loading screen shows while the island is built in short task-sized
 * slices (lib/town/islandWarm.ts warmIslandSteps, the title screen's warm-up) and its shaders compile with renderer.compileAsync;
 * Town then mounts and takes the built island (takeWarmIsland). No requestAnimationFrame; no work while the tab is hidden.
 * Fallbacks: after RETURN_WARM_MAX_MS Town mounts anyway (takeWarmIsland finishes any slices left, or Town builds as before);
 * `?returnWarm=0` keeps the old path (A/B measurements).
 * CAM-P0g (Dec 16, owner 200 / 201 / 204: "the stadium is missing"): Town and the warm-up came in with this page's own JS, so the
 * island's modules evaluated BEFORE the new stadium's entry (gameLoader -> stadium2Land.s2Enter) could hand its west numbers over:
 * the world was built without the bowl / west land while islandPacks streamed the switch-on bake (its dressing: boards, crowd, arch,
 * screens floating round an empty footprint). Now both come through the game's chunk (gameLoader.loadGameModule, the same entry as
 * /play: s2Enter + the bake Math first). tests/return-s2.cjs.
 */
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
 const [mount,setMount]=useState(false),[Town,setTown]=useState<ComponentType<{returningFromArcade?:boolean}>|null>(null);
 useEffect(()=>{
  let cancelled=false,taken=false,G:GameModule|null=null;const game=async()=>{for(let i=0;i<3&&!cancelled;i++){const m=await import('./root/gameLoader').then(L=>L.loadGameModule(),()=>null);/* a dynamic import: a static one put this file into a chunk /play's first frame loads (+0.7 KB gzip) */if(m){G=m;if(!cancelled)setTown(()=>m.Town);return m;}await new Promise(r=>setTimeout(r,800));}return null;};const done=()=>{if(cancelled||taken)return;taken=true;
   // Town renders its own copy of this loading screen: it must not replay the sign's arrival (IslandReturnLoading.module.css).
   document.documentElement.dataset.returnWarm='1';setMount(true);};
  try{if(new URLSearchParams(window.location.search).get('returnWarm')==='0'){void game().then(done);return;}}catch{}
  bootMark('return-warm:start');
  // prebuilt-3: ?prebuilt=1 (a context-loss resume, an arcade return) waits for the streamed packs as the Play fill does
  // (components/landing/waterLaunch.ts waitForGame): Town taking the warm island early throws 'taken-early' and the device builds it all.
  let maxMs=RETURN_WARM_MAX_MS,pb=false;try{pb=prebuiltWanted();if(pb)maxMs=PB_WAIT_CAP_MS;}catch{}/* release-2: the resolver (lib/prebuiltPath.ts) */
  const timer=setTimeout(()=>{if(pb)prebuiltWaitCap();/* flip-2 (verify W1): counted 'wait-cap' */done();},maxMs);
  void (async()=>{
   const m=await game();if(!m||cancelled)return;
   const steps=m.warmIslandSteps();
   for(;;){
    await nextSlice();if(cancelled||taken)return;
    const t0=performance.now();let r:IteratorResult<void|Promise<unknown>,boolean>|null=null;
    try{do{r=steps.next();}while(!r.done&&!r.value&&performance.now()-t0<RETURN_SLICE_MS);}catch{break;}
    if(r.done)break;
    if(r.value)await r.value;
   }
   bootMark('return-warm:ready');clearTimeout(timer);done();
  })();
  // Unmounted before Town took it (navigating away): free the warm renderer and scene. After the hand-off this is a no-op.
  return()=>{cancelled=true;clearTimeout(timer);if(!taken)G?.disposeWarmIsland();};
 },[]);
 return mount&&Town?<Town returningFromArcade/>:<IslandReturnLoading/>;
}

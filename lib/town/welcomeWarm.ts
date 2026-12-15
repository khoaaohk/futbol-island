import type {CharacterCustomization} from './customization';
import {lagLevel,lagOn} from '@/lib/lagSwitches';
import {bootMark} from '@/lib/boot/perfMarks';
/**
 * welcome-freeze (Dec 7 2026). The real iPhone XS (REAL-XS-DEC2.md shift 11, 6 / 6 first-ever sessions) froze for 3.1-3.5 s in the
 * frame the first-run welcome opened: its 3D character preview (components/CharacterPreview.tsx) is a SECOND WebGL renderer, and its
 * first draw made ~15 programs + ~27 textures in that context and read their link status synchronously (three's first-use uniform /
 * attribute lookups), which on WebKit waits for everything the GPU process has queued, the island's late links included.
 *
 * - startWelcomeWarm (DARK since rc-28b; `&lag_welcomeprep=1` on, `=2` without the off-screen draw): a first-ever session (Town, while the island downloads) builds that stage ahead,
 *   compiles its programs with KHR_parallel_shader_compile (completion polled, never a synchronous status read), uploads its textures a
 *   few per slice and draws it once off screen; the welcome's first opening takes the ready stage. Nothing the player sees changes.
 * - whenWelcomeWarm (DARK; `&lag_welcomewarm=1`): the welcome OPENS only when that warm has settled, at most WELCOME_WAIT_MS after it would
 *   have opened (the island keeps running meanwhile). Changes the welcome's timing: owner's call.
 * - welcome2 (Dec 8 2026, DARK; `&lag_welcomeprep=3`; _recovery-nov20/WELCOME2-DEC8.md): the real XS showed that ANY warm during the load
 *   queues behind / in front of the island's own compiles (prime1 2.1-2.5 -> 4.5-5.2 s, a 5 s loading-card frame). `=3` starts NOTHING
 *   before frame 0: startWelcomeWarm only arms it; welcomeAfterFrame0 (Town, right after `town:frame0-end`) starts the PACED warm
 *   (prewarmCharacterPreviewPaced: calm frames only, 1-2 programs in flight, 1-2 uploads a frame, first-use lookups one program a frame);
 *   the island's own first-seconds work (late links / load warm) has priority for WELCOME3_BUSY_MS. whenWelcomeReady3: the welcome opens
 *   when the warm is ready (`wl:open ready <ms after frame 0>`), at the latest WELCOME3_CAP_MS after frame 0 (`wl:open cap <ms>`),
 *   and only at a calm moment (Town's `calm`: not mid-air / in a room / at an interaction prompt). The Spend step's ball uses the baked
 *   picture (IslandOnboarding, welcomeBakedBall).
 */
export const WELCOME_WAIT_MS=3000;
type Mod=typeof import('@/components/CharacterPreview');
let mod:Promise<Mod|null>|null=null,started=false;
export const WELCOME3_CAP_MS=12_000,WELCOME3_BUSY_MS=8_000,WELCOME3_POLL_MS=200,WELCOME3_SOFT_MS=1_000;
/** `&lag_welcomeprep=3` (DARK): the warm starts after frame 0, paced; the welcome opens on `wl:ready` (cap 12 s after frame 0). */
export function welcomePaced():boolean{return lagOn('welcomeprep')&&lagLevel('welcomeprep')==='3';}
/** The Spend step's ball is the baked 2D picture (no third WebGL renderer): lag_welcomewarm, or lag_welcomeprep=3. */
export function welcomeBakedBall():boolean{return lagOn('welcomewarm')||welcomePaced()||welcomeLight()&&lagLevel('welcomeprep')!=='7';/* y3 =7: the default card, step 5 included */}
/** welcome3 (Dec 8 2026, DARK `&lag_welcomeprep=4`; _recovery-nov20/WELCOME3-DEC8.md): no warm at all; the welcome's preview is LIGHT
 *  (CharacterPreview `light`: no shadow pass, no ink pass, fewer programs, compiled with KHR and shown only once linked) and the welcome
 *  opens on the first calm island frame after frame 0 (late links / load warm idle), at the latest WELCOME4_CAP_MS after frame 0. */
export function welcomeLight():boolean{if(!lagOn('welcomeprep'))return false;const v=lagLevel('welcomeprep');return !!v&&v>'3';/* phone-prep: =5 = =4 + the merged preview; welcome6: =6; y3: =7 (=6 with the full look) */}
/** welcome6 (DARK `&lag_welcomeprep=6`): =5 + the stage linked before the open, the open on calm frame time, the room held (WELCOME6-DEC10.md). */
export function welcome6():boolean{return lagOn('welcomeprep')&&lagLevel('welcomeprep')!>'5';}/* =6, y3 =7 */
export const WELCOME4_CAP_MS=5_000;
let armed:CharacterCustomization|null=null,f0At=0,loaded:Mod|null=null,importFailed=false,busy4:(()=>boolean)|null=null;
/** First-ever sessions only (the caller decides); once per page. */
export function startWelcomeWarm(value:CharacterCustomization):void{
 if(started||!lagOn('welcomeprep'))return;started=true;
 if(welcomeLight())return;/* =4: no warm */
 if(welcomePaced()){armed=value;return;}/* =3: nothing before frame 0 (welcomeAfterFrame0) */
 const draw=lagLevel('welcomeprep')!=='2';/* =2: compile + uploads only, no off-screen draw (an A/B for the phone) */
 mod=import('@/components/CharacterPreview').then(m=>{m.prewarmCharacterPreview(()=>value,bootMark,draw);return m;},()=>null);
}
/** Calls `open` once the warm has settled (ready or failed), at once when no warm was started, or after `capMs` at the latest. */
export function whenWelcomeWarm(open:()=>void,capMs=WELCOME_WAIT_MS):()=>void{
 let done=false,unsub=()=>{};const t0=performance.now();
 const go=(why:string)=>{if(done)return;done=true;clearTimeout(cap);unsub();bootMark(`wl:gate ${why} ${Math.round(performance.now()-t0)}`);open();};
 const cap=setTimeout(()=>go('cap'),capMs);
 if(!mod){go('none');return()=>{done=true;clearTimeout(cap);};}
 void mod.then(m=>{if(done)return;if(!m){go('none');return;}unsub=m.characterPreviewWarm().onSettled(()=>go(m.characterPreviewWarm().state));});
 return()=>{done=true;clearTimeout(cap);unsub();};
}
/** =3: Town calls this right after `town:frame0-end` (every session; a no-op unless startWelcomeWarm armed it). `islandBusy`: the
 *  island's own first-seconds GPU work is still going (late links / load warm): the warm skips those frames for WELCOME3_BUSY_MS. */
export function welcomeAfterFrame0(islandBusy:()=>boolean):void{
 if(welcomeLight()){if(!f0At){f0At=performance.now();busy4=islandBusy;}return;}/* =4: only the frame-0 time + the island-busy probe */
 const value=armed;if(!value||f0At)return;armed=null;f0At=performance.now();
 mod=import('@/components/CharacterPreview').then(m=>{loaded=m;m.prewarmCharacterPreviewPaced(()=>value,bootMark,()=>performance.now()-f0At<WELCOME3_BUSY_MS&&islandBusy());return m;},()=>{importFailed=true;return null;});
}
/** =3: calls `open` once the paced warm settled (ready / failed) or WELCOME3_CAP_MS after frame 0, and then only when `calm()` (the
 *  player is standing or walking: not mid-air, not in a room / conversation / lesson). `prompt()`: an interaction prompt is showing (the
 *  Talk button): waited for too, but at most WELCOME3_SOFT_MS and never after the cap (the Mac runs: an NPC stands by the spawn, so the
 *  prompt shows at nearly every open; a 3 s wait only delayed the welcome).
 *  Opens at once when no warm was armed. */
export function whenWelcomeReady3(open:()=>void,calm:()=>boolean|string,capMs=WELCOME3_CAP_MS,prompt:()=>boolean=()=>false):()=>void{
 let done=false,timer:ReturnType<typeof setTimeout>|0=0,why='',soft=0;const held=new Set<string>();/* `calm` may name what holds it (true / '' = calm): `wl:hold <name>` once each */
 const tick=()=>{timer=0;if(done)return;
  if(!why){
   if(!mod&&!armed)why='none';/* no warm armed (not a first-ever session / switch off) */
   else if(f0At){const st=importFailed?'failed':loaded?loaded.characterPreviewWarm().state:'idle';
    if(st==='ready'||st==='failed')why=st;else if(performance.now()-f0At>=capMs)why='cap';}}
  let c=true;try{const r=calm();c=r===true||r==='';if(why&&!c&&typeof r==='string'&&!held.has(r)){held.add(r);bootMark(`wl:hold ${r}`);}
   if(c&&why&&why!=='cap'&&prompt()&&soft<WELCOME3_SOFT_MS){if(!soft)bootMark('wl:hold prompt');soft+=WELCOME3_POLL_MS;c=false;}}catch{/* a broken probe never blocks the welcome */}
  if(why&&c){done=true;bootMark(`wl:open ${why} ${f0At?Math.round(performance.now()-f0At):-1}`);open();return;}
  timer=setTimeout(tick,WELCOME3_POLL_MS);};
 tick();
 return()=>{done=true;if(timer)clearTimeout(timer);timer=0;};
}
/** =4: the island's own first-seconds GPU work is going (late links / load warm; WELCOME3_BUSY_MS after frame 0 at most). */
export function welcomeIslandBusy():boolean{if(!busy4||!f0At||performance.now()-f0At>=WELCOME3_BUSY_MS)return false;try{return busy4();}catch{return false;}}
/** =4: calls `open` on the first frame after frame 0 that follows two short frames (< 100 ms) with the island idle (welcomeIslandBusy), at
 *  the latest WELCOME4_CAP_MS after frame 0 (then on the first frame after a short one); `calm()` holds it like =3 (mid-air / a room).
 *  Line: `wl:open4 calm|cap <ms after frame 0>`. */
export function whenWelcomeOpen4(open:()=>void,calm:()=>boolean|string,capMs=WELCOME4_CAP_MS):()=>void{
 if(welcome6())return whenWelcomeOpen6(open,calm);
 let done=false,raf=0,last=0,quiet=0;const t0=performance.now(),held=new Set<string>();
 const tick=(t:number)=>{raf=0;if(done)return;
  const since=performance.now()-(f0At||t0),dt=last?t-last:0;last=t;const short=dt>0&&dt<100;
  let why='';if(since>=capMs){if(short)why='cap';}else if(short&&!welcomeIslandBusy()){if(++quiet>=2)why='calm';}else quiet=0;
  if(why){let c=true;try{const r=calm();c=r===true||r==='';if(!c&&typeof r==='string'&&!held.has(r)){held.add(r);bootMark(`wl:hold ${r}`);}}catch{/* never blocks */}
   if(c){done=true;bootMark(`wl:open4 ${why} ${Math.round(since)}`);open();return;}}
  raf=requestAnimationFrame(tick);};
 raf=requestAnimationFrame(tick);
 return()=>{done=true;if(raf)cancelAnimationFrame(raf);raf=0;};
}
/** welcome6: the light stage is built and linked after frame 0, on calm frames, before the card opens (CharacterPreview prelight6). */
export const WELCOME6_READY_MS=3_500,WELCOME6_CAP_MS=5_000;
let pre6:Mod|null=null;
export function arm6(value:CharacterCustomization):void{
 if(!welcome6()||typeof requestAnimationFrame==='undefined')return;
 let last=0,quiet=0;const t0=performance.now();
 const tick=(t:number)=>{const dt=last?t-last:0;last=t;if(dt>0&&dt<100)quiet++;else quiet=0;
  if(quiet<2&&performance.now()-t0<WELCOME6_READY_MS){requestAnimationFrame(tick);return;}
  bootMark(`wl:pre6 start ${Math.round(performance.now()-(f0At||t0))}`);
  void import('@/components/CharacterPreview').then(m=>{pre6=m;m.prelight6(()=>value,bootMark);},()=>{bootMark('wl:pre6 fail import');});};
 requestAnimationFrame(tick);
}
/** welcome6: opens on the first calm frame (two frames < 100 ms by frame TIME; never by the player's speed or the island's late links)
 *  once the light stage is linked, or WELCOME6_READY_MS after frame 0, whichever first; WELCOME6_CAP_MS = the first short frame.
 *  `calm()` still holds it (mid-air / a room / a lesson). Line `wl:open6 ready|time|cap <ms after f0>`. */
export function whenWelcomeOpen6(open:()=>void,calm:()=>boolean|string):()=>void{
 let done=false,raf=0,last=0,quiet=0;const t0=performance.now(),held=new Set<string>();
 const tick=(t:number)=>{raf=0;if(done)return;
  const since=performance.now()-(f0At||t0),dt=last?t-last:0;last=t;const short=dt>0&&dt<100;quiet=short?quiet+1:0;
  let ready=false;try{ready=!!pre6&&pre6.light6Ready();}catch{/* never blocks */}
  let why='';if(since>=WELCOME6_CAP_MS){if(short)why='cap';}else if(quiet>=2&&(ready||since>=WELCOME6_READY_MS))why=ready?'ready':'time';
  if(why){let c=true;try{const r=calm();c=r===true||r==='';if(!c&&typeof r==='string'&&!held.has(r)){held.add(r);bootMark(`wl:hold ${r}`);}}catch{/* never blocks */}
   if(c){done=true;bootMark(`wl:open6 ${why} ${Math.round(since)}`);open();return;}}
  raf=requestAnimationFrame(tick);};
 raf=requestAnimationFrame(tick);
 return()=>{done=true;if(raf)cancelAnimationFrame(raf);raf=0;};
}

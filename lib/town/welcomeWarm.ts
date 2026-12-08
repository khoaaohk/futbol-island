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
 */
export const WELCOME_WAIT_MS=3000;
type Mod=typeof import('@/components/CharacterPreview');
let mod:Promise<Mod|null>|null=null,started=false;
/** First-ever sessions only (the caller decides); once per page. */
export function startWelcomeWarm(value:CharacterCustomization):void{
 if(started||!lagOn('welcomeprep'))return;started=true;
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

/**
 * lag-pixels (Dec 2 2026, owner-approved; _recovery-nov20/LAG-PIXELS-DEC2.md). Two lag switches (lib/lagSwitches.ts) for the comic look's
 * phone step-up (quality.ts COMIC_PHONE_CAP 2.0 -> the screen's ratio, up to 3.0, after STEP_UP_AFTER_MS):
 *   lag_px (default ON)     PIXEL BUDGET: when the step-up fires on a phone / tablet, the drawn pixels (screen points x ratio^2) are kept
 *                           <= PX_BUDGET_MP: every ladder ratio (sharp and moving, every heat tier, the governor's steps included) is
 *                           clamped to the cap. Never raises anything, never below COMIC_PHONE_CAP (2.0) because of this rule, phones
 *                           whose top already fits are untouched. EXEMPT: a phone whose MEDIAN FRAME WORK at 2.0 (main-thread time of a
 *                           rendered frame, simulation + render submission: Town's heat.afterRender `work`) over the start period was
 *                           <= PX_FAST_WORK_MS across >= PX_MIN_SAMPLES frames: it has the headroom for the full ratio.
 *   lag_flyres (default ON) the step-up clock does not run (and no step-up fires) while the player flies, rides or moves faster than
 *                           FLY_FAST_MS; the step-up waits for FLY_CALM_MS of standing / walking (the "never still" 40 s path included).
 * Beacon: `px:cap <ratio> <MP>` once when the cap applies. Pure helpers + one module state (the cap); never throws.
 */
import {lagOn} from '../lagSwitches';
import {beacon} from '../loadBeacon';
/** Budget (megapixels drawn per frame) and the floor this rule never goes under. */
export const PX_BUDGET_MP=2.6,PX_FLOOR=2.0;
/** Exemption: median frame work at the 2.0 start cap at or under this (ms; a 33.3 ms slot at 30 fps: <= 12 ms leaves room for 2.25x the
 *  pixels), measured over at least PX_MIN_SAMPLES rendered frames (the last PX_KEEP are kept). */
export const PX_FAST_WORK_MS=12,PX_MIN_SAMPLES=150,PX_KEEP=600;
/** lag_flyres: faster than this (m/s, ground speed) is not calm (on-foot sprint is 6 m/s: still calm); calm needed before the step-up. */
export const FLY_FAST_MS=6.5,FLY_CALM_MS=2000;

/** The cap for a screen of `cssW` x `cssH` points whose top ratio is `top` (min of the screen's ratio and the 3.0 ladder): Infinity when
 *  the top already fits the budget or the cap would not be under the top; else the largest 0.05 step under the budget, >= PX_FLOOR. */
export function pxCapFor(cssW:number,cssH:number,top:number,budgetMp=PX_BUDGET_MP):number{
 const area=cssW*cssH;if(!(area>0)||!(top>0))return Infinity;
 if(area*top*top<=budgetMp*1e6)return Infinity;
 const cap=Math.max(PX_FLOOR,Math.floor(Math.sqrt(budgetMp*1e6/area)*20+1e-9)/20);
 return cap<top?cap:Infinity;
}
/** Exempt (strong phone, measured): median of the work samples <= PX_FAST_WORK_MS with enough samples. */
export function pxExempt(work:readonly number[]):boolean{
 if(work.length<PX_MIN_SAMPLES)return false;const s=[...work].sort((a,b)=>a-b);return s[s.length>>1]<=PX_FAST_WORK_MS;
}
/** Megapixels drawn at `ratio` on a `cssW` x `cssH` screen (2 decimals). */
export const pxMp=(cssW:number,cssH:number,ratio:number)=>Math.round(cssW*cssH*ratio*ratio/1e4)/100;

/** lag_pxmove (pace-real, Dec 2 2026; PACE-REAL-DEC2.md, READY 2). Frame WORK time cannot tell a strong GPU from a weak one on Safari (the
 *  GPU cost is not in it): the real iPhone XS (A12, the weakest phone supported) measured 11.0 ms and was judged fast (3.0, a 444 ms
 *  freeze at the step), the 17 Pro Max measured 12 ms and was capped. On:
 *   - iPhone: exempt (uncapped ladder) only by DEVICE CLASS: the screen (CSS points, either orientation) is one of PX_CLASS_SIZES
 *     (2024-and-later models), decided at once at the step-up (`px:fast class <w>x<h>`); every other iPhone is capped for good
 *     (`px:cap <ratio> <MP>`), whatever its work time. A class phone is WITHDRAWN one way (exempt -> capped, `px:slow <ms>`) when >= 150
 *     MOVING frames after the step-up have median work > PX_SLOW_WORK_MS (a hot / throttled new phone); never back.
 *   - iPad: capped (never exempt by work).
 *   - other phones (Android): the moving-frame rule: >= 150 moving frames (walk / fly / ride: Town's pxMoving) with median <= PX_MOVE_WORK_MS;
 *     too few at the step-up -> provisional cap (`px:cap ... wait`), lifted one way once proven fast (`px:fast <ms> move`).
 *  pxStrongNow() is the single "is this phone exempt" answer: lag_px's cap and lag_sharp's top (detailBudget.ts) both read it. */
export const PX_MOVE_WORK_MS=11,PX_SLOW_WORK_MS=14;
/** iPhone screens (CSS points, portrait w x h) that keep the uncapped ladder. 402x874: iPhone 16 Pro, 17, 17 Pro; 440x956: 16 Pro Max,
 *  17 Pro Max; 420x912: iPhone Air. Older sizes are CAPPED: 375x812 X / XS / 11 Pro / 12-13 mini, 414x896 XR / 11 / XS Max / 11 Pro Max,
 *  390x844 12 / 13 / 14 (+ Pro 12-13), 428x926 12-13 Pro Max / 14 Plus, 393x852 14 Pro / 15 / 15 Pro / 16, 430x932 14 Pro Max / 15 Plus /
 *  15 Pro Max / 16 Plus; and any size not listed. */
export const PX_CLASS_SIZES:readonly (readonly [number,number])[]=[[402,874],[440,956],[420,912]];
export function pxClassSize(w:number,h:number):boolean{const a=Math.min(w,h),b=Math.max(w,h);return PX_CLASS_SIZES.some(([x,y])=>x===a&&y===b);}
type Kind='iphone'|'ipad'|'other';
function pageKind():Kind{try{const n=typeof navigator!=='undefined'?navigator:null;const ua=n?.userAgent??'';if(/iPhone|iPod/.test(ua))return 'iphone';if(/iPad/.test(ua)||/Macintosh/.test(ua)&&(n?.maxTouchPoints??0)>1)return 'ipad';}catch{}return 'other';}
let moving=false,moveOn:boolean|null=null,provisional=false,lifted=0,changes=0,strong:boolean|null=null,classWatch=false,kindNow:Kind|null=null,sizeNow:[number,number]|null=null,pendingCap=Infinity,sinceCheck=0;const moveWork:number[]=[];
const pxMoveOn=()=>{if(moveOn===null){try{moveOn=lagOn('pxmove');}catch{moveOn=false;}}return moveOn;};
const kind=()=>kindNow??(kindNow=pageKind());
const size=():[number,number]=>sizeNow??[typeof screen!=='undefined'?screen.width:0,typeof screen!=='undefined'?screen.height:0];
/** Town, once per rendered island frame before heat.afterRender: is the player travelling (walk / fly / ride, play active)? */
export function pxMoving(on:boolean){moving=on;}
/** Moving-frame exemption (non-iPhone): median of >= PX_MIN_SAMPLES moving frames <= PX_MOVE_WORK_MS. */
export function pxMoveExempt(w:readonly number[]):boolean{if(w.length<PX_MIN_SAMPLES)return false;const s=[...w].sort((a,b)=>a-b);return s[s.length>>1]<=PX_MOVE_WORK_MS;}
const med=(w:readonly number[])=>{const s=[...w].sort((a,b)=>a-b);return s[s.length>>1];};
/** One-way lifts (provisional cap -> exempt; non-iPhones only). lag_sharp's sharpShiftNow reads it. */
export const pxLifted=()=>lifted;
/** Every change of the cap after the step-up (lift or withdrawal): Town re-applies the ladder once per change. */
export const pxChanges=()=>changes;
/** THE strong-phone answer (single source for lag_px and lag_sharp). null = lag_pxmove off (callers use pxWork + pxExempt). */
export const pxStrongNow=():boolean|null=>{if(!pxMoveOn())return null;if(strong!==null)return strong;const k=kind();if(k==='iphone'){const [w,h]=size();return pxClassSize(w,h);}if(k==='ipad')return false;return pxMoveExempt(moveWork);};
let cap=Infinity,decided=false;const work:number[]=[];
/** The cap in force (Infinity = none). quality.ts comicPhoneLadder clamps every ratio to it. */
export const pxCapNow=()=>cap;
/** Tests / lag_sharp with pxmove off: the start-period work samples. */
export const pxWork=():readonly number[]=>work;
/** islandHeat.afterRender (phones, real play frames): one rendered frame's work (ms). */
export function pxSample(ms:number){
 if(!(ms>=0))return;
 if(pxMoveOn()){if(!moving||decided&&!provisional&&!classWatch)return;moveWork.push(ms);if(moveWork.length>PX_KEEP)moveWork.shift();
  if(moveWork.length<PX_MIN_SAMPLES||++sinceCheck<15)return;sinceCheck=0;/* judged every 15th moving frame (a sort of <= 600) */
  if(provisional&&pxMoveExempt(moveWork)){provisional=false;strong=true;cap=Infinity;lifted++;changes++;try{beacon(`px:fast ${med(moveWork).toFixed(1)} move`);}catch{}}
  else if(classWatch){const m=med(moveWork);if(m>PX_SLOW_WORK_MS){classWatch=false;strong=false;cap=pendingCap;changes++;try{beacon(`px:slow ${m.toFixed(1)}`);}catch{}}}
  return;}
 if(decided)return;work.push(ms);if(work.length>PX_KEEP)work.shift();
}
/** quality.ts stepUpSharp (once, at the step-up): decide the cap. Inputs default to the page's (screen points: the largest the canvas can
 *  be; stable through rotation and toolbars). Returns the cap (Infinity = none). */
export function pxDecide(o:{on?:boolean;move?:boolean;kind?:Kind;cssW?:number;cssH?:number;dpr?:number;top?:number;work?:readonly number[]}={}):number{
 if(decided)return cap;decided=true;
 try{
  const on=o.on??lagOn('px');if(!on)return cap=Infinity;
  const w=o.cssW??(typeof screen!=='undefined'?screen.width:0),h=o.cssH??(typeof screen!=='undefined'?screen.height:0);
  const dpr=o.dpr??(typeof window!=='undefined'?window.devicePixelRatio||1:1),top=o.top??Math.min(dpr,3);
  if(o.kind)kindNow=o.kind;sizeNow=[w,h];
  const c=pxCapFor(w,h,top);if(c===Infinity)return cap=Infinity;
  if(o.move??pxMoveOn()){const k=kind(),capped=(s:string)=>{strong=false;cap=c;try{beacon(`px:cap ${c.toFixed(2)} ${pxMp(w,h,c).toFixed(2)}${s}`);}catch{}return cap;};
   if(k==='iphone'){if(pxClassSize(w,h)){strong=true;classWatch=true;pendingCap=c;moveWork.length=0;sinceCheck=0;try{beacon(`px:fast class ${Math.min(w,h)}x${Math.max(w,h)}`);}catch{}return cap=Infinity;}return capped('');}/* the class phone is judged again on moving frames AT the uncapped ratio */
   if(k==='ipad')return capped('');
   const mw=o.work??moveWork;if(pxMoveExempt(mw)){strong=true;try{beacon(`px:fast ${med(mw).toFixed(1)} move`);}catch{}return cap=Infinity;}
   provisional=mw.length<PX_MIN_SAMPLES;return capped(provisional?' wait':'');}/* other phones: moving frames only; too few yet -> provisional cap, lifted by pxSample once fast */
  const wk=o.work??work;if(pxExempt(wk)){try{const s=[...wk].sort((a,b)=>a-b);beacon(`px:fast ${s[s.length>>1].toFixed(1)} ms ${s.length}`);}catch{}return cap=Infinity;}/* rc-lag1: an exempt phone says so (median work, samples): the data to tune PX_FAST_WORK_MS */
  cap=c;try{beacon(`px:cap ${c.toFixed(2)} ${pxMp(w,h,c).toFixed(2)}`);}catch{}return cap;
 }catch{return cap=Infinity;}
}
/** Clamp a ladder rung (sharp + moving) to the cap. */
export function pxClamp(r:{sharp:number;moving:number},c=cap){return c===Infinity?r:{sharp:Math.min(r.sharp,c),moving:Math.min(r.moving,c)};}
/** Tests only. */
export function pxResetForTest(moveSwitch:boolean|null=null){cap=Infinity;decided=false;work.length=0;moveWork.length=0;moving=false;provisional=false;moveOn=moveSwitch;lifted=changes=sinceCheck=0;strong=null;classWatch=false;kindNow=null;sizeNow=null;pendingCap=Infinity;}
/** Tests / readout: the cap is provisional (lag_pxmove waiting for moving frames). */
export const pxProvisional=()=>provisional;

/** lag_flyres: the step-up clock. `play` = visible play counted toward STEP_UP_AFTER_MS, `calm` = standing / walking in a row. */
export type StepClock={play:number;calm:number};
/** One tick: busy (flying, riding, fast) with the switch on = the clock holds and the calm resets; else both advance. */
export function stepClockTick(c:StepClock,dt:number,busy:boolean,on:boolean){if(on&&busy){c.calm=0;return;}c.play+=dt;c.calm+=dt;}
/** The step-up may fire now (today's rule: after `afterMs` at a settled moment, or after 2x `afterMs` anyway; on: only after FLY_CALM_MS calm). */
export function stepUpDue(c:StepClock,settled:boolean,on:boolean,afterMs:number){return c.play>=afterMs&&(!on||c.calm>=FLY_CALM_MS)&&(settled||c.play>=2*afterMs);}
/** Busy for lag_flyres: Town's activity ('fly' = jetpack / parachute, 'ride' = any ride or a car) or ground speed over FLY_FAST_MS. */
export const stepBusy=(act:string,speed:number)=>act==='fly'||act==='ride'||speed>FLY_FAST_MS;
/** lag_hover (pace-real, Dec 2 2026; PACE-REAL-DEC2.md F4): after the title the player arrives HOVERING (~28 m up, readout "flying"); the real
 *  17 hovered 62 s and never got the step-up. On: for the step-up clock, airborne ('fly') but not travelling (ground speed under
 *  HOVER_SLOW_MS, by both the walk velocity and the position's own travel) for HOVER_CALM_MS counts as calm; real flight (moving) still blocks. `h.ms`: time hovering in a row. */
export const HOVER_SLOW_MS=2.5,HOVER_CALM_MS=2000;
export function stepBusyHover(h:{ms:number},act:string,speed:number,travel:number,dt:number,on:boolean):boolean{
 const busy=stepBusy(act,speed);if(!on)return busy;
 if(act==='fly'&&speed<HOVER_SLOW_MS&&travel<HOVER_SLOW_MS){h.ms+=dt;return h.ms<HOVER_CALM_MS;}/* travel: ground speed from the position itself (m/s), so a flight whose speed is not in `velocity` never reads as a hover */
 h.ms=0;return busy;
}

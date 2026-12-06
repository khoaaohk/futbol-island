/** lag_swimres (game-smalls, Dec 4 2026; _recovery-nov20/GAME-SMALLS-DEC4.md). ON since Dec 5 2026 (push 16) at 1.5 after the real iPhone XS.
 *  The real iPhone XS (A12, 4 GB, 375x812 @3) is PIXEL-bound in the water: swimming / duck-diving at the moving ratio 2.0 runs ~21 fps
 *  (beach 29.6); `res=1.75` in the water 24.7 fps, `res=1.5` ~29 fps (softer). An iPhone 13 (390x844) swims at 29.8 fps: untouched.
 *  So on the older @3 iPhones (375x812 / 414x896 points: X / XS / XS Max / 11 Pro / 11 Pro Max / 12 mini; NOT 390x844 and larger) the
 *  render ratio is capped at 1.5 (or `&lag_swimres=1.75`) while the player swims or dives (not while wading), and nowhere else.
 *  The change is ONE ratio switch each way, not a stepped ease: every distinct ratio is a canvas resize plus its own comic target set
 *  (lag_rt keeps at most 2 sets; a new size = 11-15 MB and 124-460 ms on a phone), so intermediate steps would cost several hitches.
 *  Instead the switch waits SWIM_RES_HOLD_MS (0.3 s) in / out of the water (no flapping at the shoreline; it lands under the splash), its
 *  target set is announced to lag_rt ahead (Town: comicRtWant), and it never happens in the first SWIM_RES_AFTER_LOAD_MS after load. */
import {lagOn} from '../lagSwitches';

/** Dec 5 2026 (push 16): ON at 1.5 on the class. Real iPhone XS, 6 interleaved runs: swim 21.0-21.5 fps at 2.0 -> 24.5 at 1.75 ->
 *  28.4-28.5 at 1.5 (77 % of frames on the 33 ms beat), no hitch at the switch. `&lag_swimres=1.75` = the milder cap, `=0` = off. */
export const SWIM_RES_DEFAULT=1.5,SWIM_RES_HOLD_MS=300,SWIM_RES_AFTER_LOAD_MS=8000;
/** The pixel-bound-in-water class: older @3 iPhones (CSS points, either orientation). */
export const SWIM_RES_CLASS_SIZES:readonly (readonly [number,number])[]=[[375,812],[414,896]];
export function swimResClass(o:{iphone:boolean;w:number;h:number;dpr:number}):boolean{
 if(!o.iphone||Math.round(o.dpr)!==3)return false;const a=Math.min(o.w,o.h),b=Math.max(o.w,o.h);
 return SWIM_RES_CLASS_SIZES.some(([x,y])=>x===a&&y===b);
}
/** The water ratio asked for by the URL: default / `&lag_swimres=1` -> 1.5 (ON since Dec 5 2026), `&lag_swimres=1.75` (any 1 < v < 2) -> v;
 *  `&lag_swimres=0` / `&lag=0` -> null (off). */
export function swimResTarget(q:string):number|null{
 let v:string|null=null;try{const p=new URLSearchParams(q);if(p.get('lag')==='0')return null;v=p.get('lag_swimres');}catch{return null;}
 const n=v===null?NaN:Number(v);if(Number.isFinite(n)&&n>1&&n<2)return n;
 return lagOn('swimres',q)?SWIM_RES_DEFAULT:null;
}
/** Dec 5 2026: the cap applies only while SWIMMING / diving (waterState phases swim, under, surface), not while wading: Town used
 *  water.inWater (true for 'wade' too), so the real XS kept the cap on a beach leg standing / walking at the waterline. */
export function swimResWater(phase:string):boolean{return phase==='swim'||phase==='under'||phase==='surface';}
/** Town's per-frame cap: Infinity (no cap) or the water ratio. `startMs` = load time (the first seconds never switch). */
export class SwimRes{
 private on=false;private since=-1;
 constructor(readonly target:number|null,private startMs:number){}
 get enabled(){return this.target!==null;}
 /** The ratio cap of the NEXT state (a pending switch counts, so lag_rt prepares that set first), else Infinity. */
 get want(){const next=this.since>=0?!this.on:this.on;return this.target!==null&&next?this.target:Infinity;}
 get active(){return this.on;}
 cap(now:number,inWater:boolean):number{
  if(this.target===null)return Infinity;
  if(now-this.startMs<SWIM_RES_AFTER_LOAD_MS){this.since=-1;return this.on?this.target:Infinity;}
  if(inWater!==this.on){if(this.since<0)this.since=now;if(now-this.since>=SWIM_RES_HOLD_MS){this.on=inWater;this.since=-1;}}
  else this.since=-1;
  return this.on?this.target:Infinity;
 }
}
/** The page's own answer (browser only): the water ratio for this device, or null (other classes, switch off). */
export function swimResForPage():number|null{
 try{const n=navigator,ua=n.userAgent||'',iphone=/iPhone|iPod/.test(ua);
  if(!swimResClass({iphone,w:screen.width,h:screen.height,dpr:window.devicePixelRatio||1}))return null;
  return swimResTarget(window.location.search);}catch{return null;}
}

/** lag_fishres (FISHRES-DEC5.md, Dec 5 2026; ON since Dec 6 2026 at 1.5, FLIPS-DEC6.md): the SECOND source of the same activity ratio cap
 *  (`SwimRes` is the generic cap-with-hold machinery; the water is source 1, the rod out is source 2). On the same device class, while
 *  the rod is out (cast -> waiting -> bite -> reel: `fishing.live`) the ratio is capped at 1.5 (default / `&lag_fishres=1`) or the given
 *  value (`&lag_fishres=1.75`, any 1 < v < 2; `=0` = off); one switch 0.3 s after the rod comes out / goes away, never in the first seconds after load.
 *  Town applies Math.min(water cap, fishing cap) and the lowest `want`; the swim behaviour is untouched. */
/** Dec 6 2026: ON at 1.5 on the swimres class. Real iPhone XS, rod out: 24.4 -> 29.0 fps, 90 % of frames on the 33 ms beat (16 % at
 *  2.0), the ratio back to normal on leaving with no hitch. `&lag_fishres=1.75` = the milder cap, `=0` = off. */
export const FISH_RES_DEFAULT=1.5;
export const ActivityRes=SwimRes;
export function fishResTarget(q:string):number|null{
 let v:string|null=null;try{const p=new URLSearchParams(q);if(p.get('lag')==='0')return null;v=p.get('lag_fishres');}catch{return null;}
 const n=v===null?NaN:Number(v);if(Number.isFinite(n)&&n>1&&n<2)return n;
 return lagOn('fishres',q)?FISH_RES_DEFAULT:null;
}
export function fishResForPage():number|null{
 try{const ua=navigator.userAgent||'',iphone=/iPhone|iPod/.test(ua);
  if(!swimResClass({iphone,w:screen.width,h:screen.height,dpr:window.devicePixelRatio||1}))return null;
  return fishResTarget(window.location.search);}catch{return null;}
}

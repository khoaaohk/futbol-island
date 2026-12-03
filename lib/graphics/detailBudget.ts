/**
 * detail-budget (Dec 2 2026, owner: "snappy, no lag; the comic look should cost a phone about what the original look cost";
 * _recovery-nov20/COVE-COST-DEC2.md plan, DETAIL-BUDGET-DEC2.md results). Switches in lib/lagSwitches.ts, all default ON:
 *   lag_sharp    (B1) after the step-up a phone / tablet tops out at SHARP_TOP still / SHARP_TOP_MOVING moving (was 3.0 / 2.5): the
 *                ladder (quality.ts comicPhoneLadder) moves one rung down, so every heat tier keeps its step below the one above
 *                (tier 0 2.5 / 2.0, tier 1 2.0 / 1.75, tier 2 1.5 / 1.25, tiers 3-4 1.25: the floor). Composed with lag_px's 2.6 MP cap
 *                (the lower wins). Never raises anything; only while the step-up is in force (the 2.0 start cap and the crash / resume
 *                caps are untouched); screens whose top is already <= SHARP_TOP (2x iPads) unchanged; EXEMPT: lag_px's strong-phone
 *                rule (median frame work at 2.0 <= PX_FAST_WORK_MS over the start period) keeps today's ladder. Beacon `sharp:top`.
 *   lag_shallows (B3) phones open the clear water window at its tier-1 size (CLEAR_TIERS[1]: 70 m, 70 coral) at heat tier 0 too.
 *   lag_seabed / lag_ocean (A1 / A2): lib/town/water/seeRect.ts + lib/graphics/oceanFrame.ts + clearWindow.ts.
 *   lag_inkfold  (A3) comicLook.ts: the phone smoother runs inside the ink pass (no second full-size target, no extra pass).
 * Pure helpers + one module state (the sharp decision); never throws.
 */
import {lagOn} from '../lagSwitches';
import {beacon} from '../loadBeacon';
import {pxExempt,pxWork,pxStrongNow} from './lagPixels';

export const SHARP_TOP=2.5,SHARP_TOP_MOVING=2.0;
let shift=0,decided=false,eligible=false;/* eligible: lag_sharp on and a > 2.5 screen (set at the step-up) */
/** quality.ts stepUpSharp (once, at the step-up): 1 = the ladder moves one rung down. */
export function sharpDecide(o:{on?:boolean;dpr?:number;work?:readonly number[]}={}):number{
 if(decided)return shift;decided=true;
 try{
  const on=o.on??lagOn('sharp');if(!on)return shift=0;
  const dpr=o.dpr??(typeof window!=='undefined'?window.devicePixelRatio||1:1);
  if(Math.min(dpr,3)<=SHARP_TOP)return shift=0;
  eligible=true;
  const strong=o.work===undefined&&typeof pxStrongNow==='function'?pxStrongNow():null;/* rc-lag2: with lag_pxmove the same moving-frame rule as lag_px */
  if(strong!==null){if(strong)return shift=0;}else{const w=o.work??(typeof pxWork==='function'?pxWork():[]);if(pxExempt(w))return shift=0;}
  shift=1;try{beacon(`sharp:top ${SHARP_TOP.toFixed(2)} ${SHARP_TOP_MOVING.toFixed(2)}`);}catch{}return shift;
 }catch{return shift=0;}
}
/** The rung shift in force (0 = today's ladder). */
export const sharpShiftNow=()=>{if(!eligible)return 0;const st=typeof pxStrongNow==='function'?pxStrongNow():null;return st===null?shift:st?0:1;};/* rc-lag2: with lag_pxmove the live single answer (class exempt / withdrawn / Android lift) decides the rung shift too */
/** Tests only. */
export function sharpResetForTest(){shift=0;decided=false;eligible=false;}

/** Phone / tablet (quality.ts dynamicResolutionEnabled's test). */
export function budgetPhone():boolean{try{return window.matchMedia('(pointer: coarse)').matches||(window.devicePixelRatio||1)>2;}catch{return false;}}
/** B3: the clear window's tier row for a heat tier (phones with lag_shallows: never the tier-0 row). */
export function shallowsTier(tier:number,phone=budgetPhone(),on=lagOn('shallows')):number{const t=Math.max(0,tier|0);return on&&phone?Math.max(1,t):t;}


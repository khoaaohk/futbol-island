/**
 * Game stability counters (Nov 30 2026; ids: countIds.ts STABILITY_EVENTS, `ks:<event>_<device>`). One map increment in the tracker
 * at the moment it happens; no-op when the tracker is off. The device class comes from the pointer, the screen's short side and
 * whether it is an Apple touch device (iPhone / iPad are where iOS reloads a tab that grows too large): no identifiers.
 */
import {count} from './tracker';
import {deviceOf} from './marketingIds';
import {currentDeviceFamily,familyCountId} from './deviceFamily';
import type {STABILITY_DEVICES} from './countIds';
import type {STABILITY_EVENTS} from './countNames';/* a type: none of its words come along */

export type StabilityEvent=typeof STABILITY_EVENTS[number][0];
export type StabilityDevice=typeof STABILITY_DEVICES[number];
export function stabilityDevice():StabilityDevice{
 try{
  const coarse=matchMedia('(pointer: coarse)').matches,short=Math.min(screen.width,screen.height),d=deviceOf(coarse,short);
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  return apple&&d==='phone'?'iphone':apple&&d==='tablet'?'ipad':d;
 }catch{return 'desktop';}
}
export const countStability=(e:StabilityEvent)=>count(`ks:${e}_${stabilityDevice()}`);
/** At most once per tab session (the once-list lives in lib/playSession.ts firstThisSession). */
export const countStabilityOnce=(e:StabilityEvent,first:(id:string)=>boolean)=>{if(first(e))countStability(e);};
/** dv:<family>_<os>, once per tab session (lib/analytics/deviceFamily.ts: two fixed words, nothing raw). */
export const countDeviceFamilyOnce=(first:(id:string)=>boolean)=>{if(first('dv'))count(familyCountId(currentDeviceFamily()));};

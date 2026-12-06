/** The 2024-and-later iPhone screen class (rc-lag2, Dec 2 2026: moved out of lagPixels.ts so lib/lagSwitches.ts can use it with no import
 *  cycle; lagPixels re-exports both names). No imports: test loaders stub nothing here.
 *
/** iPhone screens (CSS points, portrait w x h) that keep the uncapped ladder. 402x874: iPhone 16 Pro, 17, 17 Pro; 440x956: 16 Pro Max,
 *  17 Pro Max; 420x912: iPhone Air. Older sizes are CAPPED: 375x812 X / XS / 11 Pro / 12-13 mini, 414x896 XR / 11 / XS Max / 11 Pro Max,
 *  390x844 12 / 13 / 14 (+ Pro 12-13), 428x926 12-13 Pro Max / 14 Plus, 393x852 14 Pro / 15 / 15 Pro / 16, 430x932 14 Pro Max / 15 Plus /
 *  15 Pro Max / 16 Plus; and any size not listed. */
export const PX_CLASS_SIZES:readonly (readonly [number,number])[]=[[402,874],[440,956],[420,912]];
export function pxClassSize(w:number,h:number):boolean{const a=Math.min(w,h),b=Math.max(w,h);return PX_CLASS_SIZES.some(([x,y])=>x===a&&y===b);}
/** True on an iPhone (user agent iPhone / iPod) whose screen is in PX_CLASS_SIZES. Arguments for tests; default: this page. */
export function strongIphonePage(ua?:string,w?:number,h?:number):boolean{
 try{const u=ua??(typeof navigator!=='undefined'?navigator.userAgent:'')??'';if(!/iPhone|iPod/.test(u))return false;
  return pxClassSize(w??(typeof screen!=='undefined'?screen.width:0),h??(typeof screen!=='undefined'?screen.height:0));}catch{return false;}
}
/** roomtex (Dec 6 2026, ROOMTEX-DEC6.md): the older @3 iPhone class (375x812 X / XS / 11 Pro / 12-13 mini, 414x896 XS Max / 11 Pro Max:
 *  the swimres / fishres class, lib/graphics/swimRes.ts SWIM_RES_CLASS_SIZES, kept equal by tests/lag-switches.cjs). lib/lagSwitches.ts
 *  turns some dark switches on there by default (LAG_DEFAULT_ON_CLASS_XS). Arguments for tests; default: this page. */
export const XS_CLASS_SIZES:readonly (readonly [number,number])[]=[[375,812],[414,896]];
export function xsClassPage(ua?:string,w?:number,h?:number,dpr?:number):boolean{
 try{const u=ua??(typeof navigator!=='undefined'?navigator.userAgent:'')??'';if(!/iPhone|iPod/.test(u))return false;
  const d=dpr??(typeof window!=='undefined'?window.devicePixelRatio||1:1);if(Math.round(d)!==3)return false;
  const sw=w??(typeof screen!=='undefined'?screen.width:0),sh=h??(typeof screen!=='undefined'?screen.height:0),a=Math.min(sw,sh),b=Math.max(sw,sh);
  return XS_CLASS_SIZES.some(([x,y])=>x===a&&y===b);}catch{return false;}
}

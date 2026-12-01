/**
 * Coarse device family (Nov 30 2026, owner: crash reports need to say "which kind of phone" without identifying anyone). One fixed
 * word for the platform + screen class and one for the OS MAJOR version, computed on the device; the user agent, exact sizes, the
 * GPU string and model names are never stored or sent. Counted once per session as `dv:<family>_<os>` (countIds.ts) and copied into
 * the crash flight record (lib/crashRecord.ts).
 * iPhone screen classes from the logical portrait width (short side, css px): <=375 SE / mini; 376-399 the 6.1" models (390, 393);
 * 400-413 the 6.3" Pro (402); 414-450 the large ones (414 XR/11/Plus, 428, 430, 440). iPad: < 1000 short side, else ipad_large
 * (12.9"/13"). Android: phone / tablet (short side >= 600) only. OS: iOS from Safari's "Version/NN" (iOS 26 Safari freezes the
 * OS token at 18_6) else the "OS NN_" token; Android from "Android NN" (Chrome reduces it to 10 on many phones: read it as "10+").
 */
export const FAMILIES=['iphone_small','iphone_61','iphone_63','iphone_67','ipad','ipad_large','android_phone','android_tablet','desktop'] as const;
export const IOS_MAJORS=[15,16,17,18,19,20,21,22,23,24,25,26,27,28] as const;
export const ANDROID_MAJORS=[8,9,10,11,12,13,14,15,16,17,18] as const;
export type Family=typeof FAMILIES[number];
export const FAMILY_RE=/^(iphone_(small|61|63|67)|ipad|ipad_large|android_(phone|tablet)|desktop)$/;
export const OS_RE=/^(ios(1[5-9]|2[0-8])|android([89]|1[0-8])|ios_old|android_old|other)$/;
export type DeviceInput={ua:string;coarse:boolean;w:number;h:number;maxTouch?:number;platform?:string};
const iosMajor=(ua:string)=>{const v=ua.match(/Version\/(\d+)/),o=ua.match(/OS (\d+)_/);return Number(v?.[1]??o?.[1]??0);};
const osWord=(kind:'ios'|'android',n:number)=>{const list=(kind==='ios'?IOS_MAJORS:ANDROID_MAJORS) as readonly number[];
 return list.includes(n)?`${kind}${n}`:n>0&&n<list[0]?`${kind}_old`:'other';};
export function deviceFamily(d:DeviceInput):{family:Family;os:string}{
 const short=Math.min(d.w,d.h)||0,ua=d.ua||'';
 const ipadDesktop=/Macintosh/.test(ua)&&(d.maxTouch??0)>1;
 if(/iPhone|iPod/.test(ua))return {family:short<=375?'iphone_small':short<400?'iphone_61':short<414?'iphone_63':'iphone_67',os:osWord('ios',iosMajor(ua))};
 if(/iPad/.test(ua)||ipadDesktop)return {family:short>=1000?'ipad_large':'ipad',os:osWord('ios',iosMajor(ua))};
 const a=ua.match(/Android (\d+)/);
 if(a||/Android/.test(ua))return {family:short>=600?'android_tablet':'android_phone',os:osWord('android',Number(a?.[1]??0))};
 return {family:'desktop',os:'other'};
}
/** The counter id (always matches COUNT_KEY_RE). Desktop counts as one id. */
export const familyCountId=(f:{family:Family;os:string})=>f.family==='desktop'?'dv:desktop':`dv:${f.family}_${f.os}`;
/** Every id that can be counted (FIXED_COUNT_IDS): each phone / tablet family with each OS word of its platform. */
export const DEVICE_FAMILY_ROWS:readonly (readonly [string,string])[]=[
 ...FAMILIES.filter(f=>f!=='desktop').flatMap(f=>{const ios=!f.startsWith('android');const words=[...(ios?IOS_MAJORS:ANDROID_MAJORS).map(n=>(ios?'ios':'android')+n),(ios?'ios':'android')+'_old','other'];
  return words.map(w=>[`${f}_${w}`,`Device: ${f.replace('_',' ')}, ${w}`] as const);}),['desktop','Device: desktop'] as const];
/** In the browser (no value kept beyond the two words). */
/** iPhone / iPad (incl. iPadOS reporting as a Mac with touch): the pre-built island's memory rule (lib/town/prebuiltSignals.ts) and its
 *  iOS default (lib/prebuiltPath.ts PREBUILT_IOS_ON) use this one test. */
export const isIosFamily=(family:string):boolean=>/^(iphone|ipad)/.test(family);
export function currentDeviceFamily():{family:Family;os:string}{
 try{return deviceFamily({ua:navigator.userAgent,coarse:matchMedia('(pointer: coarse)').matches,w:screen.width,h:screen.height,maxTouch:navigator.maxTouchPoints,platform:navigator.platform});}
 catch{return {family:'desktop',os:'other'};}
}

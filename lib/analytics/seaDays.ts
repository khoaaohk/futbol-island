/**
 * Days with the sea in them (Dec 26 2026): does somebody who surfed or dived come back? Answered ON THE DEVICE, so nothing has to follow anybody:
 * one small key keeps this device's first island day, whether the sea was part of it, and the last day it surfed and dived. Only totals leave
 * (`bk:` and `wv:d1..d3`, `uw:d1..d3` in surfCountIds.ts / diveCountIds.ts), on the ordinary beat. The key itself is never sent and is in no save code.
 *
 * `bk:i`  a visit to the island: what "of all players" means in the sea's numbers.
 * `bk:n`  a device's first island day (it has no progress yet). `bk:b` = it came back on another day within a week, once. The same two with
 * `_sea`, `_dive`, `_surf` for those who dived or surfed on that FIRST day: so both groups are counted by the same rule, and those who
 * found the sea later are with the others. A device that asks not to be counted (Do Not Track, Global Privacy Control) keeps no key.
 */
import {count} from './tracker';
import {hasProgress} from '../saves/hasProgress';
import './surfCountIds';
export const SEA_DAYS_KEY='fi2-sea-days-v1';
/** f = first island day, u = the sea on that day (1 dived, 2 surfed), b = the way back is counted (or too late), d / w = last day dived / surfed, dn / wn = on how many days (3 = or more). */
export type SeaDays={f?:string;u?:number;b?:1;d?:string;dn?:number;w?:string;wn?:number};
export const BACK_WITHIN=7;
const DAY=/^\d{4}-\d\d-\d\d$/;
const today=()=>{const t=new Date();return new Date(Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())).toISOString().slice(0,10);};
const quiet=()=>{try{const n=navigator as Navigator&{globalPrivacyControl?:boolean};return n.doNotTrack==='1'||n.globalPrivacyControl===true;}catch{return true;}};
const read=():SeaDays|null=>{try{const o=JSON.parse(localStorage.getItem(SEA_DAYS_KEY)??'{}') as SeaDays;return o&&typeof o==='object'?o:{};}catch{return null;}};
const keep=(m:SeaDays)=>{try{localStorage.setItem(SEA_DAYS_KEY,JSON.stringify(m));return true;}catch{return false;}};
let told=false;
/** The island stands: once a page load, whichever of the two comes first (lib/under/isle.ts, lib/surf/islandPlace.ts). */
export function islandDay():void{
 if(told)return;told=true;count('bk:i');if(quiet())return;const m=read(),t=today();if(!m)return;
 if(!m.f||!DAY.test(m.f)){let last:string|null=null,old=true;try{last=localStorage.getItem('fi2-last-visit-day-v1');old=hasProgress(localStorage as unknown as Record<string,string>);}catch{/* no storage: not counted */}
  if(old||last!==null&&last!==t)return;/* it played here before this was counted */m.f=t;if(keep(m))count('bk:n');return;}
 if(m.b||m.f===t)return;m.b=1;if(!keep(m))return;
 if((Date.parse(t)-Date.parse(m.f))/864e5>BACK_WITHIN)return;
 count('bk:b');if(m.u){count('bk:b_sea');if(m.u&1)count('bk:b_dive');if(m.u&2)count('bk:b_surf');}
}
/** You dive or surf now. The first time today it says the how-manieth day with it this is (1, 2, 3 = or more), else 0; also marks the first island day. */
export function seaDay(what:'dive'|'surf'):0|1|2|3{
 if(quiet())return 0;const m=read(),t=today(),bit=what==='dive'?1:2;if(!m)return 0;
 if(m.f===t&&!((m.u??0)&bit)){const first=!m.u;m.u=(m.u??0)|bit;if(keep(m)){if(first)count('bk:n_sea');count('bk:n_'+what);}}
 const [l,n]=what==='dive'?['d','dn'] as const:['w','wn'] as const;if(m[l]===t)return 0;
 m[l]=t;m[n]=Math.min(3,(m[n]??0)+1);return keep(m)?m[n] as 1|2|3:0;
}

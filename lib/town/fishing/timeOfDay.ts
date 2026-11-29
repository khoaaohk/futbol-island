/**
 * The island's day clock for fishing content (Oct 15 2026; moved out of the removed weather.ts when the weather, the derby, photo
 * mode and the record boards were taken out: user decision, "too complicated"). Pure, safe anywhere (no window: sunset).
 *  - readTimeOfDay: the player's own Day / Sunset / Night setting (IslandSettings.tsx → localStorage `fi2-time-of-day`), never the
 *    real clock, so kids who only play after school still meet the night fish (nightFish.ts);
 *  - dayKey: the local day (YYYY-MM-DD) that the islander requests roll over on (requests.ts);
 *  - hash01: a small stable hash so every device sees the same requests on the same day.
 */
export type TimeOfDay='day'|'sunset'|'night';
export const TIME_KEY='fi2-time-of-day';
/** Nov 6 2026: other places (the Fishbook's night fish toggle) can switch the island's time: Town.tsx listens for this event and
 *  runs its own changeTime (the same setting IslandSettings writes). Saved here too, so it holds even before the island listens. */
export const SET_TIME_EVENT='fi2-set-time-of-day';
export function requestTimeOfDay(mode:TimeOfDay){migrate();try{localStorage.setItem(TIME_KEY,mode);}catch{/* no storage */}try{window.dispatchEvent(new CustomEvent(SET_TIME_EVENT,{detail:mode}));}catch{/* no window */}}
/** Owner Nov 27 2026: three times of day again. Day = true midday (the blue `day` preset), Sunset = the golden-hour preset (what
 *  Settings called "Day" from Nov 25 to Nov 27), Night. A 'day' saved BEFORE this ruling was showing golden hour, so it becomes
 *  'sunset' once (nobody's island changes look by surprise); TIME_MIGRATED_KEY marks a device as done, after which 'day' means midday.
 *  New players start on 'sunset' (the island's signature golden-hour look). */
export const TIME_MIGRATED_KEY='fi2-time-of-day-v2';
export const TIME_OPTIONS:readonly TimeOfDay[]=['day','sunset','night'];
/** Labels (the island's UI is English today; the Spanish row is ready for when /play is translated). */
export const TIME_LABELS:Readonly<Record<'en'|'es',Record<TimeOfDay,string>>>={en:{day:'Day',sunset:'Sunset',night:'Night'},es:{day:'Día',sunset:'Atardecer',night:'Noche'}};
/** What a saved value means (pure): before the migration mark a saved 'day' is the golden hour. */
export const migratedTime=(saved:string|null,migrated:boolean):TimeOfDay=>saved==='night'?'night':saved==='day'&&migrated?'day':'sunset';
function migrate(){try{if(localStorage.getItem(TIME_MIGRATED_KEY)==='1')return;if(localStorage.getItem(TIME_KEY)==='day')localStorage.setItem(TIME_KEY,'sunset');localStorage.setItem(TIME_MIGRATED_KEY,'1');}catch{/* no storage */}}
export function readTimeOfDay():TimeOfDay{migrate();try{const t=localStorage.getItem(TIME_KEY);if(t==='day'||t==='sunset'||t==='night')return t;}catch{/* no storage */}return 'sunset';}
/** Local day key (YYYY-MM-DD) for a timestamp. */
export const dayKey=(now:number)=>{const d=new Date(now);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
/** A small stable hash of a string (FNV-1a plus a final mix), 0..1. */
export function hash01(s:string){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}
 // A final avalanche (murmur3's), so nearby keys (consecutive days) spread evenly.
 h^=h>>>16;h=Math.imul(h,0x85ebca6b)>>>0;h^=h>>>13;h=Math.imul(h,0xc2b2ae35)>>>0;h^=h>>>16;return (h>>>0)/2**32;}

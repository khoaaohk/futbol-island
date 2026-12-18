// GLOBE-1 (Dec 18 2026, owner: "make sure the numbers for the globe are updated with every visit"): the server side of /api/globe,
// kept out of the route file so Node tests can run it against a fake store (tests/stadium2-globe-live.cjs).
// Was: only the FROZEN daily rollups up to yesterday, and the nightly cron freezes a Pacific day about two nights later, so a visit
// reached the globe 1.5-2.5 days late (then up to 15 min instance memo + 15 min CDN + a day of stale-while-revalidate + 5 min browser).
// Now: the frozen days PLUS the days not frozen yet up to today so far, computed from the raw rows by the same SQL the nightly freeze
// stores (analytics_pt_day_rollup via store.computeDays: the admin dashboard's path). Same rows in, same aggregateGlobe out: the privacy
// rules (>= 5 different players on one day for a place, totals rounded down to 5s, whole-degree places) are unchanged.
// Cache: the instance memo 15 s + the CDN 30 s + 15 s stale-while-revalidate = an answer at most ~60 s behind; browsers keep nothing.
import {RETENTION_DAYS,addDays,pacificDay} from '@/lib/analytics/core';
import type {AnalyticsStore} from '@/lib/analytics/store';
import {aggregateGlobe,type GlobeRollup,type GlobeSnapshot} from './globeData';

/** The first day the analytics counted anything (Oct 7 2026). */
export const GLOBE_SINCE='2026-10-07';
export const GLOBE_CACHE={memoMs:15_000,header:'public, max-age=0, s-maxage=30, stale-while-revalidate=15'} as const;
type Store=Pick<AnalyticsStore,'rollups'|'legacyRollups'|'computeDays'>;

/** Every day's rollup the globe sums: legacy UTC days the main table lacks + frozen Pacific days + the unfrozen days up to now (live). */
export async function globeRows(store:Store,now:number):Promise<GlobeRollup[]>{
 const today=pacificDay(now),rows=await store.rollups(GLOBE_SINCE,today) as unknown as GlobeRollup[];
 const have=new Set(rows.map(r=>r.day)),sorted=rows.map(r=>r.day).sort(),first=sorted[0]??today;
 // the days frozen on UTC before the Pacific clock (Oct 12 2026) live only in the legacy table: add the ones the main table lacks
 let old:GlobeRollup[]=[];if(first>GLOBE_SINCE){try{old=(await store.legacyRollups(GLOBE_SINCE,addDays(first,-1)) as unknown as GlobeRollup[]).filter(r=>!have.has(r.day));}catch{/* the main days still count */}}
 // the days after the last frozen one (the cron freezes a day ~2 nights later) up to today so far, from the raw rows (kept 13 Pacific days)
 const last=sorted[sorted.length-1],oldest=addDays(today,-(RETENTION_DAYS-1)),from=last&&addDays(last,1)>oldest?addDays(last,1):oldest;
 let live:GlobeRollup[]=[];
 if(from<=today){try{live=(await store.computeDays(from,today,new Date(now)) as unknown as GlobeRollup[]).filter(r=>r&&typeof r.day==='string'&&!have.has(r.day));}catch{/* the frozen days still answer */}}
 return [...old,...rows,...live];
}

let memo:{at:number;body:GlobeSnapshot}|null=null;
/** The route's answer: the snapshot (memo'd GLOBE_CACHE.memoMs per instance) with the short public cache, or 503 + no-store. */
export async function serveGlobe(store:Store|null,now:number=Date.now()):Promise<Response>{
 if(memo&&now-memo.at>=0&&now-memo.at<GLOBE_CACHE.memoMs)return answer(memo.body);
 if(!store)return unavailable();
 try{const body=aggregateGlobe(await globeRows(store,now),new Date(now));memo={at:now,body};return answer(body);}
 catch{return unavailable();}
}
/** tests only: forget the instance memo */
export const resetGlobeMemo=()=>{memo=null;};
function answer(body:GlobeSnapshot){return Response.json(body,{headers:{'Cache-Control':GLOBE_CACHE.header,'X-Robots-Tag':'noindex'}});}
function unavailable(){return Response.json({error:'unavailable'},{status:503,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});}

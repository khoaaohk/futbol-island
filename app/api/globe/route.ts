import {getStore} from '@/lib/analytics/store';
import {pacificDay,addDays} from '@/lib/analytics/core';
import {aggregateGlobe,type GlobeRollup,type GlobeSnapshot} from '@/lib/town/stadium2/globe/globeData';

/**
 * GET /api/globe (plaza-globe, Dec 12 2026): the World Globe's numbers (lib/town/stadium2/globe/globeData.ts): game-wide TOTALS and
 * coarse PLACES (country / US state / Canadian province middles; round4-Q6: a place only once >= 5 different players came from it on
 * the SAME day; counts rounded down to 5s), made from the analytics' frozen daily
 * rollups. Public and aggregate-only: no ids, no days of any one visit, no query parameters, nothing about the caller is read or kept.
 * Cached hard: the CDN keeps an answer 15 minutes and serves it stale for a day while it refreshes (one rollup read per region per
 * 15 minutes on the busiest day), and this instance keeps its last answer as long. No store / any error: 503 + no-store, and the
 * globe draws its bundled snapshot (public/globe/fallback.json).
 */
export const dynamic='force-dynamic';
export const runtime='nodejs';

/** The first day the analytics counted anything (Oct 7 2026). */
const SINCE='2026-10-07';
const TTL_MS=15*60_000;
let memo:{at:number;body:GlobeSnapshot}|null=null;

export async function GET(){
 const now=Date.now();
 if(memo&&now-memo.at<TTL_MS)return answer(memo.body);
 const store=getStore();
 if(!store)return Response.json({error:'unavailable'},{status:503,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
 try{
  const to=addDays(pacificDay(now),-1),rows=await store.rollups(SINCE,to) as unknown as GlobeRollup[];
  // the days frozen on UTC before the Pacific clock (Oct 12 2026) live only in the legacy table: add the ones the main table lacks
  const have=new Set(rows.map(r=>r.day)),first=rows.map(r=>r.day).sort()[0]??to;
  let old:GlobeRollup[]=[];if(first>SINCE){try{old=(await store.legacyRollups(SINCE,addDays(first,-1)) as unknown as GlobeRollup[]).filter(r=>!have.has(r.day));}catch{/* the main days still count */}}
  const body=aggregateGlobe([...old,...rows],new Date(now));memo={at:now,body};return answer(body);
 }catch{return Response.json({error:'unavailable'},{status:503,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});}
}
function answer(body:GlobeSnapshot){return Response.json(body,{headers:{'Cache-Control':'public, max-age=300, s-maxage=900, stale-while-revalidate=86400','X-Robots-Tag':'noindex'}});}

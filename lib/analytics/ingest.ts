/**
 * The ingest handler behind POST /api/visit. Framework-free so tests/admin-analytics.cjs can drive it directly.
 * Order matters: cheap refusals (not configured, preview, DNT/GPC, size, schema, bots, origin) come before the salt lookup,
 * the throttle and the single append-only store write. A beat for a beat with nothing in it is not written.
 */
import {createHash} from 'crypto';
import type {AnalyticsStore} from './store';
import {ACTIVITY_IDS,PLACE_IDS} from './islandIds';
import {MAX_BEAT_COUNTS,checkFlags,playModeId} from './countIds';
import {pageCountId,pageKeyOf} from './pageKeys';
import {beforeSeaStep,needsSeaStep} from './seaStep';
import {derivePlayerId,type PlayerSecrets} from './playerId';
import {addVisitGeo} from './marketingVisitGeo';
import {MAX_BEAT_PAGEVIEWS,MAX_BODY_BYTES,clampCells,clampCounts,clampEngaged,clampSplit,classifySource,deviceClass,isBot,sanitizeCountry,sanitizeHost,sanitizePath,sanitizeRegion,sanitizeUtm,dayIn,validateEvent,type CleanEvent} from './core';

export type HeaderBag={get(name:string):string|null};
export type IngestResult={status:204|400|403|413|429;reason:string};

/** sha256(daily salt + IP + UA + host), truncated. The inputs are discarded right after. The salt is per Pacific day (Oct 12 2026). */
export function visitorHash(salt:string,ip:string,ua:string,host:string):string{
 return createHash('sha256').update(salt).update('\u0000').update(ip).update('\u0000').update(ua).update('\u0000').update(host).digest('hex').slice(0,32);
}

export function clientIp(h:HeaderBag):string{
 return (h.get('x-vercel-forwarded-for')||h.get('x-forwarded-for')||h.get('x-real-ip')||'').split(',')[0].trim();
}

/**
 * A per-instance token bucket keyed by visitor hash: bursts of 60, then one event every 2 s. Bounded memory.
 * Oct 12 2026 (accuracy pass): the burst was 20. A classroom behind one school NAT shares one hash (same IP, same UA), and a
 * class of 25–30 iPads opening the game together sent 25–30 starts within seconds: everything past the 20th was refused, and
 * a refused start is never resent, so those sessions (and every beat after them) were lost. 60 covers two classes at once;
 * the day cap (SESSION_CAP_PER_VISITOR_DAY, also in SQL) still bounds what one hash can write.
 */
export function createLimiter({capacity=60,refillPerSec=0.5,maxKeys=20_000}={}){
 const buckets=new Map<string,{tokens:number;at:number}>();
 return {
  allow(key:string,nowMs:number):boolean{
   let b=buckets.get(key);
   if(!b){if(buckets.size>=maxKeys)buckets.delete(buckets.keys().next().value as string);b={tokens:capacity,at:nowMs};buckets.set(key,b);}
   b.tokens=Math.min(capacity,b.tokens+(nowMs-b.at)/1000*refillPerSec);b.at=nowMs;
   if(b.tokens<1)return false;b.tokens-=1;return true;
  },
  size:()=>buckets.size,
 };
}
export type Limiter=ReturnType<typeof createLimiter>;

export async function handleIngest({body,headers,store,limiter,now=new Date(),vercelEnv,secrets}:{body:string;headers:HeaderBag;store:AnalyticsStore|null;limiter:Limiter;now?:Date;vercelEnv?:string;secrets?:PlayerSecrets}):Promise<IngestResult>{
 if(!store)return {status:204,reason:'not-configured'};
 if(vercelEnv&&vercelEnv!=='production')return {status:204,reason:'non-production'};
 // Do-Not-Track and Global Privacy Control: nothing is read, hashed or stored.
 if(headers.get('dnt')==='1'||headers.get('sec-gpc')==='1')return {status:204,reason:'dnt'};
 const length=Number(headers.get('content-length')||0);
 if(length>MAX_BODY_BYTES)return {status:413,reason:'too-large'};
 const v=validateEvent(body);
 if(!v.ok)return {status:v.reason==='too-large'?413:400,reason:v.reason};
 const ua=headers.get('user-agent')||'';
 if(isBot(ua))return {status:204,reason:'bot'};
 const host=(headers.get('host')||'').toLowerCase();
 const origin=headers.get('origin');
 if(origin&&origin!=='null'){let oh='';try{oh=new URL(origin).host.toLowerCase();}catch{}if(!host||oh!==host)return {status:403,reason:'origin'};}
 // Oct 12 2026: the salt day (and the session's `day`) is the PACIFIC day once 20261012_admin_pacific_time.sql is installed,
 // so a visitor's hash is stable from Los Angeles midnight to midnight and the dashboard's Pacific days count unique visitors
 // exactly. Before that, the UTC day as always (timeMode() is cached; one RPC per instance every 10 minutes at most).
 const ev=v.event,day=dayIn(await store.timeMode(),now);
 const hash=visitorHash(await store.salt(day),clientIp(headers),ua,host);
 if(!limiter.allow(hash,now.getTime()))return {status:429,reason:'throttled'};
 const path=sanitizePath(ev.p),start=ev.t==='start';
 const referrerHost=start?sanitizeHost(ev.r,host):null;
 const utm=start?{source:sanitizeUtm(ev.u?.source),medium:sanitizeUtm(ev.u?.medium),campaign:sanitizeUtm(ev.u?.campaign)}:{source:null,medium:null,campaign:null};
 const {engagedMs,areaMs}=start?{engagedMs:0,areaMs:{}}:clampEngaged(ev.e,ev.a);
 const clean:CleanEvent={
  type:ev.t,session:ev.s,path,day,visitorHash:hash,
  country:sanitizeCountry(headers.get('x-vercel-ip-country')),region:sanitizeRegion(headers.get('x-vercel-ip-country-region')),
  device:deviceClass(ua,ev.tp===1),
  source:classifySource(referrerHost,{source:utm.source||undefined,medium:utm.medium||undefined,campaign:utm.campaign||undefined}),
  referrerHost,utmSource:utm.source,utmMedium:utm.medium,utmCampaign:utm.campaign,engagedMs,areaMs,pageviews:start?0:Math.min(ev.n||0,MAX_BEAT_PAGEVIEWS),
  // Where on the island: fixed ids only, each split scaled to at most the beat's (clamped) foreground time.
  placeMs:start?{}:clampSplit(ev.pl,PLACE_IDS,engagedMs),activityMs:start?{}:clampSplit(ev.ac,ACTIVITY_IDS,engagedMs),cells:start?{}:clampCells(ev.c,engagedMs),
  // Learning (Oct 9 2026): allowlisted counter ids on beats, coarse buckets on starts. Totals per fixed id only.
  counts:start?{}:clampCounts(ev.k),flags:start?(checkFlags(ev.f)||{}):{},
  // Live sessions (Oct 15 2026): two yes/no marks on a start (validateEvent refuses them on a beat). Never a code or an id.
  returning:start&&ev.rt!==undefined?ev.rt===1:null,hasCode:start&&ev.hc!==undefined?ev.hc===1:null,
  // Players (Oct 16 2026; Nov 10: device-made hash `ph` or install id, keyed again per 90-day period; lib/analytics/playerId.ts).
  playerId:start&&(ev.ph!==undefined||ev.pi!==undefined)?derivePlayerId({ph:ev.ph,pi:ev.pi},secrets,now.getTime()):null,
 };
 // Nov 5 2026: a /marketing visit's place (US state, else country) and Pacific weekday/hour become fixed counter ids here, from
 // the geo headers; the headers themselves are not kept (lib/analytics/marketingVisitGeo.ts).
 if(!start)clean.counts=addVisitGeo(clean.counts,{country:headers.get('x-vercel-ip-country'),region:headers.get('x-vercel-ip-country-region')},now);
 // A beat with no time, no page views and no counters is not written. (A count-only beat is a hide that drained leftovers.)
 if(!start&&!engagedMs&&!clean.pageviews&&!Object.keys(clean.counts).length)return {status:204,reason:'empty-beat'};
 // Nov 13 2026: how the island is being played (validateEvent kept only an allowlisted letter, on a beat) rides as the counter
 // pm:<letter> = 1 (countIds.ts PLAY_MODES; no migration). It never makes an empty beat worth writing on its own.
 if(!start&&ev.m&&Object.keys(clean.counts).length<MAX_BEAT_COUNTS)clean.counts={...clean.counts,[playModeId(ev.m)]:1};
 // Nov 13 2026: which page OFF the island (a fixed route family, pageKeys.ts; never the URL or a query) rides the same way as
 // pg:<key> = 1, so the live panel can say where an off-island visitor is ("Learn: 9v9 formations"). Island beats carry none (their
 // area already says island). Also never makes an empty beat worth writing.
 const pg=start?null:pageKeyOf(ev.p);
 if(pg&&pg!=='play'&&Object.keys(clean.counts).length<MAX_BEAT_COUNTS)clean.counts={...clean.counts,[pageCountId(pg)]:1};
 // Dec 26 2026: the surf deck, surfing and diving under their old names until the database knows the new ones (seaStep.ts).
 await store.track(needsSeaStep(clean)&&!await store.seaStep()?beforeSeaStep(clean):clean,now);
 return {status:204,reason:'ok'};
}

/**
 * "AI answers" (Nov 27 2026, ai-visibility): visits sent by AI assistants as their OWN source, on /admin's Marketing and SEO tabs
 * and in the daily CSV (section `ai`). Pure; tests/admin-analytics-ai.cjs drives it.
 *
 * Source "ai" = a session whose referring site or link tag names an AI assistant (searchIds.ts ENGINES of kind 'ai': ChatGPT
 * incl. utm_source=chatgpt.com, Claude, Perplexity, Gemini, Copilot / Bing chat, You.com, Meta AI). The stored session `source`
 * column keeps its five classes (the SQL check constraint is unchanged: no migration), and the class is derived here from what
 * the rollups already hold, per Pacific day and per assistant:
 *   a. the se:<landing>:<engine> counters (one per tab session whose first page came from that engine; they also name the page);
 *   b. the campaign dimension (sessions per "campaign · utm_source / utm_medium": ChatGPT tags its links utm_source=chatgpt.com);
 *   c. the referrer dimension (sessions per referring host).
 * A session can show up in a, b and c at once, so sessions per assistant = the LARGEST of the three (never double counted; a
 * lower bound when one assistant sends some visits tagged and others with a referrer only). Landing pages come from (a) only.
 * Privacy: day totals per assistant and per public page, nothing else (no search words, no URL, no id; the visitor hash stays
 * the one-way daily hash it always was).
 */
import type {DailyRollup} from './core';
import {ENGINES,SEARCH_SINCE,engineKind,engineLabel,engineOf,landingPath,parseSearchId} from './searchIds';

export const AI_ENGINES:readonly string[]=ENGINES.filter(e=>e[2]==='ai').map(e=>e[0]);
type Roll=Pick<DailyRollup,'day'|'sessions'|'counts'>&{dims?:Partial<Pick<DailyRollup['dims'],'referrer'|'campaign'>>};
export type AiDay={day:string;sessions:number;ai:number;share:number;byEngine:Record<string,number>;landings:Record<string,number>};
export type AiReport={hasData:boolean;since:string;sessions:number;ai:number;share:number;
 engines:{id:string;label:string;sessions:number}[];landings:{path:string;sessions:number;engines:{id:string;label:string;sessions:number}[]}[];daily:AiDay[]};

/** The AI assistant a campaign-dimension key ("camp · source / medium") names through its utm_source, or null. */
export function campaignEngine(key:string):string|null{
 const m=/ · (.*) \/ [^/]*$/.exec(key);const e=m?engineOf(m[1]):null;return e&&engineKind(e)==='ai'?e:null;
}
/** One day: AI sessions per assistant (max of counters, link tags and referrers) and AI landing pages (counters). */
export function aiDay(r:Roll):AiDay{
 const ctr:Record<string,number>={},tag:Record<string,number>={},ref:Record<string,number>={},landings:Record<string,number>={};
 for(const [id,n] of Object.entries(r.counts||{})){const p=n>0?parseSearchId(id):null;if(!p||engineKind(p.engine)!=='ai')continue;
  ctr[p.engine]=(ctr[p.engine]||0)+n;const path=landingPath(p.key);landings[path]=(landings[path]||0)+n;}
 for(const [k,c] of Object.entries(r.dims?.campaign||{})){const e=campaignEngine(k);if(e)tag[e]=(tag[e]||0)+(c?.s||0);}
 for(const [h,c] of Object.entries(r.dims?.referrer||{})){const e=engineOf(h);if(e&&engineKind(e)==='ai')ref[e]=(ref[e]||0)+(c?.s||0);}
 const byEngine:Record<string,number>={};let ai=0;
 for(const e of AI_ENGINES){const n=Math.max(ctr[e]||0,tag[e]||0,ref[e]||0);if(n>0){byEngine[e]=n;ai+=n;}}
 const sessions=r.sessions||0;
 return {day:r.day,sessions,ai,share:sessions?Math.min(1,ai/sessions):0,byEngine,landings};
}
const rows=(by:Record<string,number>)=>Object.entries(by).filter(([,n])=>n>0).map(([id,sessions])=>({id,label:engineLabel(id),sessions}))
 .sort((a,b)=>b.sessions-a.sessions||AI_ENGINES.indexOf(a.id)-AI_ENGINES.indexOf(b.id));

export function buildAi(rollups:readonly Roll[]):AiReport{
 const daily=[...rollups].sort((a,b)=>a.day<b.day?-1:1).map(aiDay);
 const by:Record<string,number>={},land=new Map<string,Record<string,number>>();let sessions=0,ai=0;
 for(const r of rollups){sessions+=r.sessions||0;
  for(const [id,n] of Object.entries(r.counts||{})){const p=n>0?parseSearchId(id):null;if(!p||engineKind(p.engine)!=='ai')continue;
   const path=landingPath(p.key),l=land.get(path)??land.set(path,{}).get(path)!;l[p.engine]=(l[p.engine]||0)+n;}}
 for(const d of daily){ai+=d.ai;for(const [e,n] of Object.entries(d.byEngine))by[e]=(by[e]||0)+n;}
 const landings=[...land].map(([path,l])=>({path,sessions:Object.values(l).reduce((a,b)=>a+b,0),engines:rows(l)})).sort((a,b)=>b.sessions-a.sessions||(a.path<b.path?-1:1));
 return {hasData:ai>0,since:SEARCH_SINCE,sessions,ai,share:sessions?ai/sessions:0,engines:rows(by),landings,daily};
}

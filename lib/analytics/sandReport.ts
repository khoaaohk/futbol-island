/**
 * The admin "Sand castles" section (Dec 22 2026), built on the SERVER from the range's merged counters, like fishingFunnel.ts. Ids:
 * countIds.ts SAND_COUNT_IDS, sent by sandEvents.ts. Pure (app/admin/SandSection.tsx imports the types only).
 *
 * People = tab sessions that opened a place at least once, the unit of Players in Live matches: the rollups link no device across
 * days, so someone who comes back another day counts again. Exact counts (owner, Nov 5 2026). Average = building time ÷ visits;
 * the median is read inside the length bands of the finished visits.
 */
import type {Merged} from './core';
import {SAND_SPOTS} from '../sand/sandSpots';
import {SAND_LEN_BANDS,SAND_PLACES,sandId,type SandPlace} from './countIds';
import {bandMedian} from './liveMatchReport';

/** The first day with numbers: the release that sends them. */
export const SAND_SINCE='2026-12-23';
const spotOf=(p:SandPlace)=>SAND_SPOTS.find(s=>s.id===p.replace(/_/g,'-'));
export const SAND_NAME=Object.fromEntries(SAND_PLACES.map(p=>{const s=spotOf(p);return [p,s?`${s.place}, ${s.title}`:p];})) as Record<SandPlace,string>;
export type SandRow={id:SandPlace;place:string;title:string;seconds:number;visits:number;people:number;avgSec:number|null;medianSec:number|null;waves:number;built:number};
export type SandReport={status:'not_yet'|'empty'|'ok';since:string;/** the range starts before counting did */partial:boolean;/** all eight, most time first */rows:SandRow[];
 totals:{seconds:number;visits:number;people:number;avgSec:number|null;medianSec:number|null;waves:number;built:number}};

/** A place's building time in whole seconds: the one rule for this section and the daily layer (daily.ts). */
export const sandSeconds=(c:Record<string,number>,p:SandPlace)=>60*(c[sandId(p,'min')]||0)+10*(c[sandId(p,'sec10')]||0)+(c[sandId(p,'sec1')]||0);

export function buildSand(m:Pick<Merged,'counts'|'countSessions'>,range:{from:string;to:string}):SandReport{
 const C=m.counts||{},S=m.countSessions||{},all=SAND_LEN_BANDS.map(()=>0);
 const rows=SAND_PLACES.map((p):SandRow=>{
  const c=(e:string)=>C[sandId(p,e)]||0,s=spotOf(p),seconds=sandSeconds(C,p),visits=c('open'),bands=SAND_LEN_BANDS.map(b=>c(b[0]));bands.forEach((n,i)=>all[i]+=n);
  return {id:p,place:s?.place??p,title:s?.title??'',seconds,visits,people:S[sandId(p,'open')]||0,avgSec:visits?seconds/visits:null,medianSec:bandMedian(bands,SAND_LEN_BANDS),waves:c('wave'),built:c('build')};
 }).sort((a,b)=>b.seconds-a.seconds||b.visits-a.visits);// equal rows keep the list's order
 const sum=(k:'seconds'|'visits'|'waves'|'built')=>rows.reduce((n,r)=>n+r[k],0),seconds=sum('seconds'),visits=sum('visits');
 return {status:range.to<SAND_SINCE?'not_yet':visits||seconds?'ok':'empty',since:SAND_SINCE,partial:range.from<SAND_SINCE&&range.to>=SAND_SINCE,rows,
  totals:{seconds,visits,people:S['sc:open']||0,avgSec:visits?seconds/visits:null,medianSec:bandMedian(all,SAND_LEN_BANDS),waves:sum('waves'),built:sum('built')}};
}

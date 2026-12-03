/**
 * "Smoothness" on /admin's Live now tab (Dec 2 2026, lag field): how smooth the island really runs on players' devices, from the
 * range's merged counters (`fs:` ids, lib/perf/frameStatIds.ts; sent by lib/perf/frameStats.ts). Built on the SERVER; pure, so
 * tests/lag-field.cjs drives it directly. Time is frame time in UNIT_MS units; a row's sessions are the sessions whose `t` added up
 * to at least one unit that day (core.ts countSessions), so a few seconds somewhere may not count as a session there.
 * Shares are of play TIME (frame time), not of frame count: "% > 36 ms" = the share of play spent in frames slower than 36 ms.
 */
import type {Merged} from './core';
import {BUCKET_LABELS,FS_PREFIX,MINUTES,MINUTE_LABEL,STATE_LABEL,UNIT_MS,WORST_LABELS,ZONE_LABEL,rowKind,type RowKind} from '../perf/frameStatIds';

export const SMOOTH_SINCE='2026-12-02';
export type SmoothRow={id:string;label:string;sessions:number;minutes:number;
 /** Shares (0..1) of play time in frames slower than 36 / 52 ms; null without time. */
 slow36:number|null;slow52:number|null;
 /** Freezes per minute of play; null without time. */
 freeze100:number|null;freeze250:number|null;
 /** Worst band reached by any session (0 none .. 4 > 2 s) and its words. */
 worst:number;worstLabel:string;
 /** Device rows: the share of time in each band (BUCKET_LABELS order). */
 bands?:number[]};
export type SmoothReport={hasData:boolean;since:string;unitMs:number;bucketLabels:readonly string[];
 devices:SmoothRow[];places:SmoothRow[];states:SmoothRow[];graphics:SmoothRow[];builds:SmoothRow[];
 /** Time shares by render sharpness ratio and heat tier (0..1), and governor steps. */
 sharpness:{id:string;label:string;share:number}[];heat:{id:string;label:string;share:number}[];governor:{up:number;down:number};
 /** first-step (Dec 2): rows by minutes played this session (bucket order), and the heat-tier shares within each bucket. */
 byMinutes:SmoothRow[];minuteHeat:{id:string;label:string;heat:{id:string;label:string;share:number}[]}[]};

const DEVICE_WORD:Record<string,string>={iphone:'iPhone',ipad:'iPad',android:'Android',desktop:'Desktop'};
const GFX_WORD:Record<string,string>={pb:'Pre-built island',dev:'Device build',und:'Not decided yet'};
function labelOf(kind:RowKind,row:string):string{
 const rest=row.slice(row.indexOf('_')+1);
 switch(kind){
  case 'd':{const [d,...s]=rest.split('_');const sc=s.join('_');return `${DEVICE_WORD[d]??d} · ${sc.startsWith('s')?'≈ '+sc.slice(1):sc}`;}
  case 'p':return ZONE_LABEL[rest]??rest;
  case 's':return STATE_LABEL[rest]??rest;
  case 'm':return MINUTE_LABEL[rest]??rest;
  case 'g':{const [p,l]=rest.split('_');return `${GFX_WORD[p]??p} · ${l}`;}
  case 'b':return 'Build '+rest;
  default:return rest;
 }
}

export function buildSmooth(merged:Pick<Merged,'counts'|'countSessions'>):SmoothReport{
 const counts=merged.counts||{},sess=merged.countSessions||{};
 const rows=new Map<string,{kind:RowKind;m:Record<string,number>}>();
 for(const [id,v] of Object.entries(counts)){
  if(!id.startsWith(FS_PREFIX))continue;const p=id.slice(3).split(':');if(p.length!==2)continue;
  const kind=rowKind(p[0]);if(!kind)continue;
  let r=rows.get(p[0]);if(!r){r={kind,m:{}};rows.set(p[0],r);}r.m[p[1]]=(r.m[p[1]]||0)+Math.max(0,Number(v)||0);
 }
 const n=(r:{m:Record<string,number>},k:string)=>r.m[k]||0;
 const toRow=(row:string,r:{kind:RowKind;m:Record<string,number>}):SmoothRow=>{
  const t=n(r,'t'),minutes=t*UNIT_MS/60000;
  const s36=r.kind==='d'?n(r,'b2')+n(r,'b3')+n(r,'b4')+n(r,'b5'):n(r,'s36'),s52=r.kind==='d'?n(r,'b3')+n(r,'b4')+n(r,'b5'):n(r,'s52');
  const has52=r.kind==='d'||r.kind==='p'||r.kind==='s'||r.kind==='g'||r.kind==='b';
  let worst=0;for(let w=4;w>=1;w--)if(n(r,'w'+w)>0){worst=w;break;}
  const out:SmoothRow={id:row,label:labelOf(r.kind,row),sessions:Math.max(0,Number(sess[FS_PREFIX+row+':t'])||0),minutes,
   slow36:t>0?Math.min(1,s36/t):null,slow52:t>0&&has52?Math.min(1,s52/t):null,
   freeze100:minutes>0?n(r,'z1')/minutes:null,freeze250:minutes>0?n(r,'z2')/minutes:null,worst,worstLabel:WORST_LABELS[worst]};
  if(r.kind==='d'){const b=[0,1,2,3,4,5].map(k=>n(r,'b'+k)),sum=b.reduce((a,x)=>a+x,0);out.bands=b.map(x=>sum>0?x/sum:0);}
  return out;
 };
 const of=(kind:RowKind)=>[...rows].filter(([,r])=>r.kind===kind).map(([row,r])=>toRow(row,r)).sort((a,b)=>b.minutes-a.minutes||(a.label<b.label?-1:1));
 const shares=(kind:'q'|'h',label:(v:string)=>string)=>{const list=[...rows].filter(([,r])=>r.kind===kind).map(([row,r])=>({id:row,label:label(row.slice(2)),t:n(r,'t')}));
  const sum=list.reduce((a,x)=>a+x.t,0);return list.map(x=>({id:x.id,label:x.label,share:sum>0?x.t/sum:0})).sort((a,b)=>a.id<b.id?1:-1);};
 const gv=rows.get('gv');
 const devices=of('d');
 return {hasData:devices.some(r=>r.minutes>0),since:SMOOTH_SINCE,unitMs:UNIT_MS,bucketLabels:BUCKET_LABELS,devices,places:of('p'),states:of('s'),graphics:of('g'),
  builds:of('b'),
  sharpness:shares('q',v=>'Sharpness '+v.replace('_','.').replace(/^(\d)\.(\d)$/,'$1.$2')),heat:shares('h',v=>'Heat tier '+v),
  governor:{up:gv?n(gv,'up'):0,down:gv?n(gv,'down'):0},
  byMinutes:of('m').sort((a,b)=>MINUTES.indexOf(a.id.slice(2) as typeof MINUTES[number])-MINUTES.indexOf(b.id.slice(2) as typeof MINUTES[number])),
  minuteHeat:MINUTES.map(b=>{const list=[...rows].filter(([row,r])=>r.kind==='mh'&&row.startsWith('mh_'+b+'_')).map(([row,r])=>({id:row,label:'Heat tier '+row.slice(-1),t:n(r,'t')}));
   const sum=list.reduce((a,x)=>a+x.t,0);return {id:b,label:MINUTE_LABEL[b],heat:list.map(x=>({id:x.id,label:x.label,share:sum>0?x.t/sum:0})).sort((a,c)=>a.id<c.id?-1:1)};}).filter(x=>x.heat.length>0)};
}

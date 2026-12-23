'use client';
/**
 * "Sand castles" (Dec 22 2026, Island and games): the time spent at each of the eight beaches with a sand castle, how often each was
 * opened and by how many. The totals with their comparison are the trend tiles passed in as children (AnalyticsDashboard.tsx, daily
 * series sand.*.all); the ranked list is report.sand (lib/analytics/sandReport.ts). Exact totals, never what anyone built.
 */
import type {ReactNode} from 'react';
import type {Report} from '@/lib/analytics/core';
import {ChartCard,fmtInt} from './charts';
import {fmtSec} from './LiveMatchesSection';
import a from './admin.module.css';
import s from './SandSection.module.css';

/** Minutes as "128", or "0.4" / "6.5" while under ten. */
export const fmtMin=(sec:number)=>{const m=sec/60;return m<9.95&&sec>0?Math.max(.1,m).toFixed(1).replace(/\.0$/,''):fmtInt(m);};
const dayText=(d:string)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));

export default function SandSection({report,children}:{report:Report;children?:ReactNode}){
 const r=report.sand,most=Math.max(1,...(r?.rows??[]).map(x=>x.seconds));
 return <section className={a.island} aria-labelledby="sand-heading">
  <div className={a.sectionHead}>
   <h2 id="sand-heading">Sand castles</h2>
   <p>Time spent building at the eight beaches. A hidden tab, or more than a minute without a touch, is not counted. People are browser tabs
    that opened a castle, as in Live matches, so someone who comes back another day counts again.</p>
  </div>
  {children}
  {r&&<p className={a.note} data-sand-since>Counted since {dayText(r.since)}. There are no numbers from before that day.</p>}
  {!r?<p className={a.empty}>The sand castle numbers did not load. Refresh to try again.</p>
   :r.status==='not_yet'?<p className={a.empty}>This range ends before counting began.</p>
   :<ChartCard wide title="Places by time spent" subtitle="Minutes building at each place, most first"
    table={{columns:['Place','Castle','Minutes','Visits','People','Average visit','Median visit','Waves sent','Pieces built'],
     rows:r.rows.map(x=>[x.place,x.title,fmtMin(x.seconds),x.visits,x.people,fmtSec(x.avgSec),fmtSec(x.medianSec),x.waves,x.built])}}>
    {r.status==='empty'&&<p className={a.note}>Nobody has opened a sand castle in this range yet.</p>}
    <ol className={s.list}>
     {r.rows.map(x=><li key={x.id} data-sand-place={x.id}>
      <p className={s.name}><b>{x.place}</b><span>{x.title}</span></p>
      <p className={s.min}><b>{fmtMin(x.seconds)}</b> min</p>
      <span className={s.track} aria-hidden="true"><i style={{width:`${100*x.seconds/most}%`}}/></span>
      <dl>
       <div><dt>Visits</dt><dd>{fmtInt(x.visits)}</dd></div>
       <div><dt>People</dt><dd>{fmtInt(x.people)}</dd></div>
       <div><dt>Per visit</dt><dd>{fmtSec(x.avgSec)}</dd></div>
      </dl>
     </li>)}
    </ol>
    {r.status==='ok'&&<p className={a.note}>A typical visit lasts about {fmtSec(r.totals.medianSec)} (the median). In all, {fmtInt(r.totals.waves)} waves sent and {fmtInt(r.totals.built)} pieces built.</p>}
   </ChartCard>}
 </section>;
}

'use client';
/**
 * "Smoothness" on the Live now tab (Dec 2 2026, the lag field): how smooth the island really runs on players' devices. Everything is
 * report.smooth, built on the server (lib/analytics/smoothReport.ts) from the `fs:` counters (lib/perf/frameStats.ts). Coarse rows
 * only: a device class with a screen class, a place, a state; never a player or a device. The header's range picks the day(s).
 * Same section head, card, table and note styles as the rest of /admin.
 */
import type {Report} from '@/lib/analytics/core';
import type {SmoothRow} from '@/lib/analytics/smoothReport';
import {fmtInt} from './charts';
import styles from './admin.module.css';

const pct=(v:number|null)=>v===null?'—':v>0&&v<.001?'< 0.1%':`${Math.round(v*1000)/10}%`;
const rate=(v:number|null)=>v===null?'—':v===0?'0':v<.01?'< 0.01':v<10?v.toFixed(2):v.toFixed(1);
const mins=(m:number)=>m<1?'< 1':fmtInt(Math.round(m));
const COLUMNS=['Sessions','Minutes','> 36 ms','> 52 ms','Freezes > 100 ms / min','Freezes > 250 ms / min','Worst'];

function Line({r,kind}:{r:SmoothRow;kind:string}){
 return <tr data-smooth-row={kind+':'+r.id}>
  <th scope="row" style={{fontWeight:400,fontSize:14,color:'inherit'}}>{r.label}</th>
  <td data-k="sessions">{fmtInt(r.sessions)}</td><td data-k="minutes">{mins(r.minutes)}</td>
  <td data-k="slow36">{pct(r.slow36)}</td><td data-k="slow52">{pct(r.slow52)}</td>
  <td data-k="freeze100">{rate(r.freeze100)}</td><td data-k="freeze250">{rate(r.freeze250)}</td><td data-k="worst">{r.worstLabel}</td>
 </tr>;
}
function Table({title,rows,kind,first}:{title:string;rows:SmoothRow[];kind:string;first:string}){
 if(!rows.length)return null;
 return <div className={`${styles.card} ${styles.wide}`} data-smooth-table={kind}>
  <h3 style={{margin:'0 0 8px'}}>{title}</h3>
  <div className={styles.tableScroll} style={{maxHeight:'none'}}><table className={styles.table}>
   <thead><tr><th scope="col">{first}</th>{COLUMNS.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
   <tbody>{rows.map(r=><Line key={r.id} r={r} kind={kind}/>)}</tbody>
  </table></div>
 </div>;
}

export default function SmoothnessSection({report,rangeText}:{report:Pick<Report,'smooth'>;rangeText:string}){
 const s=report.smooth;
 const head=<div className={styles.sectionHead}><h2 id="sec-smooth">Smoothness</h2>
  <p>For {rangeText}: how smooth the island runs on players’ own devices, measured while they play. “&gt; 36 ms” is the share of play time spent in
   frames slower than 36 ms (below about 28 frames a second: a stutter), “&gt; 52 ms” below about 19 a second. A freeze is one frame longer than 100 ms or
   250 ms. Counts only: a kind of device and a screen size class, never a player or a device.</p></div>;
 if(!s||!s.hasData)return <section className={styles.island} aria-labelledby="sec-smooth" data-smoothness>{head}
  <p className={styles.empty}>No smoothness counted in this range yet. These totals start with the Dec 2 2026 release; a count comes in when the player leaves the tab, or every few minutes.</p></section>;
 const shares=(list:{id:string;label:string;share:number}[])=>list.filter(x=>x.share>0).map(x=>`${x.label} ${pct(x.share)}`).join(' · ')||'—';
 return <section className={styles.island} aria-labelledby="sec-smooth" data-smoothness>
  {head}
  <Table title="By device and screen" rows={s.devices} kind="device" first="Device · screen"/>
  <Table title="By place" rows={s.places} kind="place" first="Place"/>
  <Table title="By what the player is doing" rows={s.states} kind="state" first="State"/>
  {s.byMinutes?.length>0&&<Table title="By minutes played (this session)" rows={s.byMinutes} kind="minutes" first="Minutes played"/>}
  <Table title="By graphics path" rows={s.graphics} kind="graphics" first="Path · look"/>
  <Table title="By build" rows={s.builds} kind="build" first="Build"/>
  <div className={`${styles.card} ${styles.wide}`} data-smooth-shares>
   <p className={styles.note} style={{margin:0}}>Time at each sharpness: {shares(s.sharpness)}.</p>
   <p className={styles.note} style={{margin:0}}>Time at each heat tier: {shares(s.heat)}. Heat governor steps: {fmtInt(s.governor.down)} down (less sharp), {fmtInt(s.governor.up)} up.</p>
   {s.minuteHeat?.map(m=><p key={m.id} className={styles.note} style={{margin:0}} data-smooth-minute-heat={m.id}>{m.label}: {shares(m.heat)}.</p>)}
   <p className={styles.note} style={{margin:0}}>Time is counted in {Math.round(s.unitMs/1000)}-second units; a session counts on a row once it has a unit there. Worst is the worst freeze any
    session reached on that row. Some phones show “≈” screens: a size bucket, not an exact screen. Daily raw totals are in the Export (counters named fs:).</p>
  </div>
 </section>;
}

'use client';
/**
 * "AI answers" on the Marketing and SEO tabs (Nov 27 2026, ai-visibility): visits sent by AI assistants (ChatGPT, Claude,
 * Perplexity, Gemini, Copilot / Bing chat, You.com, Meta AI) as their own source. Everything is report.ai, built on the server
 * (lib/analytics/aiReport.ts) from the daily rollups: sessions per assistant per day, the share of all sessions, and the pages
 * AI visitors landed on. Same tiles, cards, bars, columns and Table twins as SearchSection. The same numbers are in the daily CSV
 * (section "ai").
 */
import type {Report} from '@/lib/analytics/core';
import {BarList,ChartCard,DayColumns,fmtInt,fmtPct} from './charts';
import styles from './admin.module.css';

const EMPTY='No visit from an AI assistant in this range yet. Landing pages are counted from the Nov 10 2026 release; tagged links and referring sites from the first day.';

export default function AiSection({report,rangeText,dayLabel}:{report:Pick<Report,'ai'>;rangeText:string;dayLabel:(day:string)=>string}){
 const a=report.ai;
 const head=<div className={styles.sectionHead}><h2 id="sec-ai">AI answers</h2>
  <p>Sessions for {rangeText} sent by an AI assistant: its link tag (ChatGPT adds utm_source=chatgpt.com) or its site as the referrer. Each
   assistant counts the largest of three exact counts (arrival counters, tagged sessions, referred sessions), so no session is counted twice.</p></div>;
 if(!a||!a.hasData)return <section className={styles.island} aria-labelledby="sec-ai" data-ai>{head}<p className={styles.empty}>{EMPTY}</p></section>;
 const ids=a.engines.map(e=>e.id),top=a.landings[0],last=a.daily[a.daily.length-1];
 return <section className={styles.island} aria-labelledby="sec-ai" data-ai>
  {head}
  <div className={styles.startTiles} aria-label="AI answers headline">
   <div><span>AI sessions</span><b data-k="ai-total">{fmtInt(a.ai)}</b><small>{a.engines.map(e=>`${e.label} ${fmtInt(e.sessions)}`).join(', ')}</small></div>
   <div><span>Share of all sessions</span><b data-k="ai-share">{fmtPct(a.share)}</b><small>of {fmtInt(a.sessions)} sessions in the range</small></div>
   <div><span>Latest day</span><b data-k="ai-last">{fmtInt(last?.ai??0)}</b><small>{last?`${dayLabel(last.day)} · ${fmtPct(last.share)} of its sessions`:'—'}</small></div>
   <div><span>Landing pages</span><b data-k="ai-pages">{fmtInt(a.landings.length)}</b><small>{top?`most: ${top.path}`:'none counted yet'}</small></div>
  </div>
  <div className={styles.grid}>
   <ChartCard title="By assistant" subtitle="Sessions by the AI assistant they came from" empty={!a.engines.length}
    table={{columns:['Assistant','Sessions'],rows:a.engines.map(e=>[e.label,e.sessions])}}>
    <BarList rows={a.engines.map(e=>({key:e.id,label:e.label,value:e.sessions}))} unit="sessions"/>
   </ChartCard>
   <ChartCard title="By day" subtitle="Pacific days; the table splits each day by assistant and gives the share of all sessions" empty={!a.ai}
    table={{columns:['Day','AI sessions','All sessions','Share',...a.engines.map(e=>e.label)],rows:a.daily.map(d=>[dayLabel(d.day),d.ai,d.sessions,fmtPct(d.share),...ids.map(id=>d.byEngine[id]||0)])}}>
    <DayColumns unit="sessions" ariaLabel={`AI-assistant sessions by day, ${rangeText}`} rows={a.daily.map(d=>({key:d.day,label:dayLabel(d.day),value:d.ai,detail:`${fmtPct(d.share)} of ${fmtInt(d.sessions)} sessions`}))}/>
   </ChartCard>
   <ChartCard wide title="Top landing pages" subtitle="The public page an AI visitor opened first (from the arrival counters)" empty={!a.landings.length} emptyText="No AI landing page counted in this range yet."
    table={{columns:['Page','Sessions','Assistants'],rows:a.landings.map(l=>[l.path,l.sessions,l.engines.map(e=>`${e.label} ${e.sessions}`).join(', ')])}}>
    <BarList rows={a.landings.map(l=>({key:l.path,label:l.path,value:l.sessions,detail:l.engines.map(e=>`${e.label} ${e.sessions}`).join(', ')}))} unit="sessions" limit={20} share={false}/>
    {a.landings.length>20&&<p className={styles.note}>Top 20 of {a.landings.length}. The table shows all.</p>}
   </ChartCard>
  </div>
 </section>;
}

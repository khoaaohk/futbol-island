'use client';
/**
 * The admin tab "Surf and underwater" (Dec 26 2026): who finds the surf and the sea under the island, what they do there, where they go and where they stop.
 * Each card opens with one sentence that says what its numbers mean (made on the server from the same numbers: lib/analytics/seaReport.ts), then the chart,
 * then its table. The totals with their comparison to the period before are the trend tiles passed in (AnalyticsDashboard.tsx, daily series surf.* / dive.*).
 */
import type {ReactNode} from 'react';
import type {Report} from '@/lib/analytics/core';
import {SEA_STEP_FILE,SEA_STEP_OK} from '@/lib/analytics/seaStep';
import type {Row,Said,SeaReport} from '@/lib/analytics/seaReport';
import {lasts,one,pct,type Share} from '@/lib/analytics/seaShare';
import {BarList,ChartCard,Columns,fmtDuration,fmtInt,fmtPct,type BarRow,type TableSpec} from './charts';
import {Steps} from './StartSection';
import {fmtMin} from './SandSection';
import SeaHeatmap,{squareRows} from './SeaHeatmap';
import a from './admin.module.css';
import list from './SandSection.module.css';
import s from './SeaSection.module.css';

const dayText=(d:string)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
const total=(r:readonly {value:number}[])=>r.reduce((n,x)=>n+x.value,0);
const share=(n:number,of:number)=>of?fmtPct(n/of):'–';
/** "34 · 12%": the number with its part of `of`. */
const bars=(rows:readonly Row[],of:number,num:(n:number)=>string=fmtInt):BarRow[]=>rows.map(r=>({key:r.id,label:r.label,value:r.value,text:of?`${num(r.value)} · ${share(r.value,of)}`:num(r.value)}));
const table=(first:string,second:string,rows:readonly Row[],of:number,num:(n:number)=>string|number=n=>n):TableSpec=>({columns:[first,second,'Share'],rows:rows.map(r=>[r.label,num(r.value),share(r.value,of)])});
const time=(sec:number)=>fmtDuration(sec*1000);
const many=(n:number,one:string)=>`${fmtInt(n)} ${n===1?one:one+'s'}`;

/** One view: the finding, the chart, the table. With nothing behind it: only the sentence. */
const View=({title,v,t,wide,children}:{title:string;v:Said;t?:TableSpec;wide?:boolean;children:ReactNode})=><ChartCard title={title} lead={v.say} table={t} wide={wide} empty={!v.n} emptyText={v.say}>{children}</ChartCard>;
/** A few figures with their names under a chart. */
const Facts=({rows}:{rows:[string,string][]})=><dl className={s.facts}>{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
/** Two groups side by side. */
const Versus=({columns,rows}:{columns:string[];rows:string[][]})=><div className={a.tableScroll}><table className={`${a.table} ${s.versus}`}><thead><tr>{columns.map((c,i)=><th key={i} scope="col">{c}</th>)}</tr></thead>
 <tbody>{rows.map(r=><tr key={r[0]}><th scope="row">{r[0]}</th>{r.slice(1).map((c,i)=><td key={i}>{c}</td>)}</tr>)}</tbody></table></div>;
const Names=({title,names}:{title:string;names:readonly string[]})=>names.length?<p className={s.names}><b>{title}</b> {names.join(', ')}.</p>:null;
const ofText=(x:Share)=>`${pct(x)}% (${fmtInt(x.n)} of ${fmtInt(x.of)})`;

function Surfing({r}:{r:SeaReport['surf']}){
 const rides=total(r.ends.rows),visits=r.time.visits,steps=r.found.steps.map(x=>({id:x.id,label:x.label,sessions:x.value}));
 return <div className={a.grid}>
  <View wide title="From the island to a second ride" v={r.found} t={{columns:['Step','Players','Of the step before'],rows:r.found.steps.map((x,i)=>[x.label,x.value,i?share(x.value,r.found.steps[i-1].value):'–'])}}><Steps steps={steps} unit="players"/></View>
  <View title="Where a surf visit stops" v={r.stops} t={table('Stopped','Visits',r.stops.rows,visits)}><BarList wrap rows={bars(r.stops.rows,visits)} unit="visits" share={false}/></View>
  <View title="How a ride ends" v={r.ends} t={table('End','Rides',r.ends.rows,rides)}><BarList wrap rows={bars(r.ends.rows,rides)} unit="rides" share={false}/></View>
  <View title="Points of a ride" v={r.points} t={table('Points','Rides',r.points.rows,rides)}><Columns rows={r.points.rows} unit="rides"/></View>
  <View title="What they do on a wave" v={r.moves} t={{columns:['On the wave','Rides','Share'],rows:[...r.moves.rows,...r.moves.waves.map(w=>({...w,label:'Wave: '+w.label.toLowerCase()}))].map(x=>[x.label,x.value,share(x.value,rides)])}}>
   <BarList wrap rows={bars(r.moves.rows,rides)} unit="rides" share={false}/><Facts rows={r.moves.waves.map(w=>[w.label+' waves',share(w.value,total(r.moves.waves))])}/></View>
  <View title="How long they surf" v={r.time} t={table('Length of a visit','Visits',r.time.bands,visits)}><Columns rows={r.time.bands} unit="visits"/>
   <Facts rows={[['Typical visit',lasts(r.time.medianSec)],['Average visit',lasts(r.time.avgSec)],['Time standing, per ride',lasts(r.time.rideSec)],['Rides per surfer',r.time.perPlayer===null?'–':one(r.time.perPlayer)]]}/></View>
  <View title="Talks with the teachers" v={r.teachers} t={table('Teacher','Talks',r.teachers.rows,r.teachers.talks)}><BarList wrap rows={bars(r.teachers.rows,r.teachers.talks)} unit="talks" share={false}/>
   <Facts rows={[['Players on the balance board',fmtInt(r.teachers.drill.of)],['Held it for ten seconds',r.teachers.drill.of?ofText(r.teachers.drill):'–']]}/></View>
  <View title="Surfing on another day" v={r.again}><Versus columns={['','Devices']} rows={[['Surfed for the first time',fmtInt(r.again.share.of)],['Surfed on a second day',fmtInt(r.again.share.n)]]}/><p className={a.note}>Both are counted on the day they happen, so a short range shows fewer second days than there will be.</p></View>
  <View title="Surfing on a phone and on a computer" v={r.device}><Versus columns={['',...r.device.rows.map(x=>x.label)]} rows={[['Visits',...r.device.rows.map(x=>fmtInt(x.visits))],['Rides',...r.device.rows.map(x=>fmtInt(x.rides))],['Rides per visit',...r.device.rows.map(x=>x.visits?one(x.rides/x.visits):'–')]]}/></View>
 </div>;
}

function Underwater({r}:{r:SeaReport['dive']}){
 const {dives,divers}=r.who,sec=total(r.depth.rows),some=r.places.rows.filter(p=>p.visits),shown=some.slice(0,10),most=Math.max(1,...shown.map(p=>p.seconds)),animals=r.animals.rows.filter(x=>x.value);
 return <div className={a.grid}>
  <View wide title="Where they are" v={r.squares} t={{columns:['Square (island metres)','Where','Time','Share'],rows:squareRows(r.squares.cells.slice(0,60),r.places.rows,r.squares.seconds)}}><SeaHeatmap cells={r.squares.cells} places={r.places.rows}/></View>
  <View wide title="Places" v={r.places} t={{columns:['Place','Divers','Share of divers','Visits','Minutes','Finds','Chosen on the map'],rows:r.places.rows.map(p=>[p.name,p.divers,share(p.divers,divers),p.visits,fmtMin(p.seconds),p.finds,p.chosen])}}>
   {!!shown.length&&<ol className={list.list}>{shown.map(p=><li key={p.id} data-sea-place={p.id}>
    <p className={list.name}><b>{p.name}</b><span>{share(p.divers,divers)} of divers get here</span></p><p className={list.min}><b>{fmtMin(p.seconds)}</b> min</p>
    <span className={list.track} aria-hidden="true"><i style={{width:`${100*p.seconds/most}%`}}/></span>
    <dl><div><dt>Divers</dt><dd>{fmtInt(p.divers)}</dd></div><div><dt>Visits</dt><dd>{fmtInt(p.visits)}</dd></div><div><dt>Finds</dt><dd>{fmtInt(p.finds)}</dd></div></dl></li>)}</ol>}
   {some.length>shown.length&&<p className={a.note}>The ten places most divers get to, out of {some.length} with visitors. The table shows all.</p>}
   <Names title="No visitor in this range:" names={r.places.never}/><Names title="Hidden places found:" names={r.hidden.rows.filter(h=>h.divers).map(h=>h.name)}/><Names title="Hidden places not found:" names={r.hidden.rows.filter(h=>!h.divers).map(h=>h.name)}/></View>
  <View title="Who dives and how long" v={r.who} t={table('Length of a dive','Dives',r.who.bands,dives)}><Columns rows={r.who.bands} unit="dives"/><Facts rows={[['Typical dive',lasts(r.who.medianSec)],['Average dive',lasts(r.who.avgSec)],['Dives per diver',divers?one(dives/divers):'–']]}/></View>
  <View title="How a dive ends" v={r.leave} t={table('End','Dives',r.leave.rows,dives)}><BarList wrap rows={bars(r.leave.rows,dives)} unit="dives" share={false}/></View>
  <View title="How they travel" v={r.ways} t={{columns:['By','Time','Share of time','Divers who did','Dives with it','Boosts','Leaps'],rows:r.ways.rows.map(w=>[w.label,time(w.value),share(w.value,sec),w.divers,w.dives??'–',w.boosts??'–',w.leaps??'–'])}}><BarList wrap rows={r.ways.rows.map(w=>({key:w.id,label:w.label,value:w.value,text:`${time(w.value)} · ${share(w.value,sec)}`,detail:[many(w.divers,'diver'),w.boosts?many(w.boosts,'boost'):'',w.leaps?many(w.leaps,'leap'):''].filter(Boolean).join(', ')}))} unit="under water" share={false}/>
   <p className={a.note}>Dives, boosts and leaps of each ride are counted since the sailfish came.</p></View>
  <View title="How deep they go" v={r.depth} t={{columns:['Depth','Time','Share of time','Deepest point of so many dives'],rows:r.depth.rows.map(d=>[d.label,time(d.value),share(d.value,sec),d.deepest])}}><BarList wrap rows={bars(r.depth.rows,sec,time)} unit="at this depth" share={false}/></View>
  <View title="The Current" v={r.stream} t={{columns:['Ride in the Current','Rides','Share'],rows:[...r.stream.rows.map(x=>[x.label,x.value,share(x.value,r.stream.rides)]),...r.stream.out.map(x=>['Out near '+x.label,x.value,share(x.value,r.stream.rides)])]}}><BarList wrap rows={bars(r.stream.rows,r.stream.rides)} unit="rides" share={false}/>
   <Names title="They get out near:" names={r.stream.out.slice(0,5).map(x=>`${x.label} (${fmtInt(x.value)})`)}/></View>
  <View title="What they do down there" v={r.did} t={{columns:['Did it at least once','Divers','Share of divers','Times'],rows:r.did.rows.map(x=>[x.label,x.value,share(x.value,divers),x.times])}}><BarList wrap limit={14} rows={bars(r.did.rows,divers)} unit="divers" share={false}/></View>
  <View title="Animals and the Sea Book" v={r.animals} t={{columns:['Animal','Met for the first time by'],rows:r.animals.rows.map(x=>[x.label,x.value])}}><BarList wrap limit={8} rows={animals.map(x=>({key:x.id,label:x.label,value:x.value}))} unit="players met it for the first time" share={false}/>
   <Names title="Not met by anybody new in this range:" names={r.animals.never}/></View>
  <View title="First dive and later dives" v={r.first}><Versus columns={['',...r.first.rows.map(x=>x.label)]} rows={[['Dives',...r.first.rows.map(x=>fmtInt(x.dives))],['Average length',...r.first.rows.map(x=>lasts(x.avgSec))],['Out of air',...r.first.rows.map(x=>x.air.of?pct(x.air)+'%':'–')],['Places per dive',...r.first.rows.map(x=>x.places===null?'–':one(x.places))]]}/></View>
  <View title="Diving on a phone and on a computer" v={r.device}><Versus columns={['',...r.device.rows.map(x=>x.label)]} rows={[['Dives',...r.device.rows.map(x=>fmtInt(x.visits))],['Average length',...r.device.rows.map(x=>lasts(x.avgSec))]]}/></View>
  <View title="Diving on another day" v={r.again}><Versus columns={['','Devices']} rows={[['Dived for the first time',fmtInt(r.again.share.of)],['Dived on a second day',fmtInt(r.again.share.n)]]}/><p className={a.note}>Both are counted on the day they happen, so a short range shows fewer second days than there will be.</p></View>
 </div>;
}

export default function SeaSection({report,surf,dive}:{report:Report;/** The trend tiles of each half. */surf?:ReactNode;dive?:ReactNode}){
 const r=report.sea;
 if(!r)return <section className={a.island} aria-labelledby="surf-heading"><div className={a.sectionHead}><h2 id="surf-heading">Surfing</h2></div><p className={a.empty}>The numbers of the surf and the sea did not load. Refresh to try again.</p></section>;
 const none=r.status==='not_yet'?'This range ends before counting began.':r.status==='empty'?'Nobody has been on the surf deck or under water in this range yet.':null,back=r.back.rows;
 return <>
  {r.step==='waiting'&&<section className={`${a.banner} ${a.bannerWarn}`} role="status" aria-labelledby="sea-step" data-sea-step="waiting"><h2 id="sea-step">Waiting for the database step</h2>
   Everything on this tab is counted already. Only the lists of places and activities on Island and games still show this time as “Open sea &amp; sky” and “In the sea”. To give it its own names there, paste the <b>whole</b> of <code>{SEA_STEP_FILE}</code> into the Supabase SQL editor and run it.
   Its last result must be one row reading <code>{SEA_STEP_OK}</code>; anything else means it did not finish, and running the whole file again is safe. The names appear within ten minutes, from that moment on.</section>}
  <section className={a.island} aria-labelledby="surf-heading" data-metric="sea.surf"><div className={a.sectionHead}><h2 id="surf-heading">Surfing</h2>
    <p>The surf deck at The Point and the rides from it. Players are browser tabs that did a thing at least once, as in Live matches, so someone who comes back another day counts again.</p></div>
   {surf}
   <p className={a.note} data-sea-since>Counted since {dayText(r.since)}.{r.partial?' The part of this range before that day has no numbers.':' There are no numbers from before that day.'}</p>
   {none?<p className={a.empty}>{none}</p>:<Surfing r={r.surf}/>}</section>
  <section className={a.island} aria-labelledby="dive-heading" data-metric="sea.dive"><div className={a.sectionHead}><h2 id="dive-heading">Underwater</h2>
    <p>From the first metre under the surface until they are up again. Time is added up in steps of five seconds on the player’s own device; no way anybody swam is stored.</p></div>
   {dive}
   {none?<p className={a.empty}>{none}</p>:<Underwater r={r.dive}/>}</section>
  <section className={a.island} aria-labelledby="back-heading" data-metric="sea.back"><div className={a.sectionHead}><h2 id="back-heading">Do surfers and divers come back?</h2>
    <p>New players only, grouped by what they did on their first day on the island. Worked out on the player’s own device, so nobody is followed.</p></div>
   {none?<p className={a.empty}>{none}</p>:<View wide title="Back on another day within a week" v={r.back} t={{columns:['Group','New players','Came back','Share'],rows:back.map(g=>[g.label,g.share.of,g.share.n,share(g.share.n,g.share.of)])}}>
    <BarList wrap rows={back.map(g=>({key:g.id,label:g.label,value:pct(g.share),text:ofText(g.share)}))} unit="came back" share={false}/>
    <p className={a.note}>This shows a link, not a cause: a player who tries more on the first day may simply like the game more. Returns are counted on the day they happen, so the newest players still have days to come back.</p></View>}</section>
 </>;
}

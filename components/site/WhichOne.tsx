'use client';
import {useState} from 'react';
import type {Comparison} from '@/lib/site/comparisons';
import s from './whichOne.module.css';
/**
 * "Which one are you?" on an "A vs B" position page (Dec 27 2026; data: lib/site/comparisons.ts `pick`). One question at a time with
 * two answers; the gold player on the drawing takes a step toward the middle (a) or the sideline (b) with every answer, so the
 * reader sees the two places the page compares. Server-rendered at question one. No timers, nothing stored, nothing sent.
 */
const LINE='#fffdf6';
export default function WhichOne({pick}:{pick:NonNullable<Comparison['pick']>}){
 const [ans,setAns]=useState<('a'|'b')[]>([]);
 const n=pick.qs.length,i=ans.length,done=i>=n,lean=ans.reduce((t,x)=>t+(x==='b'?1:-1),0);
 const q=pick.qs[Math.min(i,n-1)],end=Math.abs(lean)<2?pick.both:lean<0?pick.a:pick.b;
 const x=68+lean*(18/n),y=27-Math.abs(lean)*.5;
 return <div className={s.panel} data-which-one="">
  <svg className={s.pitch} viewBox="0 0 100 46" role="img" aria-label="The attacking end of the field: the striker’s place in the middle, near the goal, and the winger’s place wide, near the sideline">
   <rect width="100" height="46" fill="#a9d39b"/>
   {[0,1,2].map(k=><rect key={k} y={k*16} width="100" height="8" fill="#ffffff1f"/>)}
   <g fill="none" stroke={LINE} strokeWidth=".7"><path d="M4 46V4H96V46"/><path d="M30 4V20H70V4M41 4V10H59V4"/><path d="M43 20A9 9 0 0 0 57 20"/><path d="M4 7A3 3 0 0 0 7 4M96 7A3 3 0 0 1 93 4"/></g>
   <path d="M44 4V1.2H56V4" fill="none" stroke="#14221d" strokeWidth=".9"/>
   <g fill="#86b7d3" stroke="#2f5a72" strokeWidth=".6"><circle cx="50" cy="6.4" r="2.6"/><circle cx="42" cy="16" r="2.6"/><circle cx="58" cy="16" r="2.6"/><circle cx="83" cy="18" r="2.6"/></g>
   <g fill="none" stroke="#14221d" strokeWidth=".5" strokeDasharray="1.6 1.2"><circle cx="50" cy="24.5" r="4.6"/><circle cx="86" cy="24.5" r="4.6"/></g>
   <g className={s.word} aria-hidden="true"><text x="50" y="35">Striker</text><text x="86" y="35">Winger</text></g>
   <g className={s.you} style={{transform:`translate(${x}px,${y}px)`}}><circle r="3.3" fill="#f7cb69" stroke="#8a6a1f" strokeWidth=".6"/><text className={s.youWord} y="1.2">You</text></g>
  </svg>
  {done?<div className={s.end} role="status">
    <h3 className={s.q}>{end.name}</h3><p>{end.say} <a href={end.link.path}>{end.link.name}</a></p>
    <button type="button" className={s.again} onClick={()=>setAns([])}>Play again</button></div>
   :<div className={s.step} aria-live="polite"><p className={s.count}>Question {i+1} of {n}</p><h3 className={s.q}>{q.q}</h3>
    <div className={s.choices}>{(['a','b'] as const).map(k=><button key={k} type="button" className={s.choice} onClick={()=>setAns(v=>v.length<n?[...v,k]:v)}>{q[k]}</button>)}</div></div>}
 </div>;
}

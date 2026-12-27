import type {CSSProperties} from 'react';
import {FORMATS,showGoal,type FormatId} from '@/lib/site/tools/fieldSizes';
import m from './moreTools.module.css';
/**
 * The goals of each format side by side at one scale, with a ball in front (Dec 27 2026; the Spanish field guide: most people who reach
 * it search for goal sizes for children). Every number is from lib/site/tools/fieldSizes.ts: the recommended goal where the source
 * gives one, else the largest allowed. A drawing only: static SVG, server-rendered, the sizes are written under each goal.
 */
const WHO:Partial<Record<FormatId,string>>={'4v4':'Hasta 8 años','7v7':'9 y 10 años','9v9':'11 y 12 años','11v11':'Desde 13 años',futsal:'Todas las edades'};
const BALL:Record<string,number>={'3':19,'4':21,'5':22,futsal:20};/* across, in cm (from the ball sizes' circumference) */
const es=(v:number)=>String(v).replace('.',',');
export default function GoalSizes(){
 return <figure className={m.goals} data-goal-sizes="">
  <div className={m.goalRow}>{FORMATS.filter(f=>WHO[f.id]).map(f=>{
   const w=showGoal(f.goalRec?.w??f.goal.w,f.goal.u,'m'),h=showGoal(f.goalRec?.h??f.goal.h,f.goal.u,'m'),W=Math.round(w*100),H=Math.round(h*100),P=12,d=BALL[f.ball];
   const net=[...Array.from({length:Math.floor(W/30)},(_,i)=>`M${P+(i+1)*W/(Math.floor(W/30)+1)} ${P}V${P+H}`),...Array.from({length:Math.floor(H/30)},(_,i)=>`M${P} ${P+(i+1)*H/(Math.floor(H/30)+1)}H${P+W}`)].join('');
   return <div key={f.id} className={m.goalItem} style={{'--w':(W+P*2)/100} as CSSProperties}>
    <svg viewBox={`0 0 ${W+P*2} ${H+P}`} aria-hidden="true">
     <path d={net} fill="none" stroke="#fbf7ee" strokeOpacity=".34" strokeWidth="2.4"/>
     <path d={`M${P/2} ${P+H}V${P/2}H${W+P*1.5}V${P+H}`} fill="none" stroke="#fbf7ee" strokeWidth={P}/>
     <circle cx={P+W*.68} cy={P+H-d/2} r={d/2} fill="#f7cb69" stroke="#14221d" strokeWidth="2"/>
    </svg>
    <p className={m.goalWords}><b>{f.id==='futsal'?'Futsal':f.id}</b><span>{es(w)} x {es(h)} m</span><small>{WHO[f.id]}</small></p></div>;})}</div>
  <figcaption>Los arcos a la misma escala, con el balón de cada edad. Ancho por alto, por dentro de los postes.</figcaption>
 </figure>;
}

'use client';
import {useEffect,useRef,useState} from 'react';
import {sandGoal,type SandGoalId,type SandGoalView} from '@/lib/sand/sandGoals';
import styles from './SandGoalCard.module.css';
/**
 * SANDCASTLE (SAND-7, `lag_sand`): the small football idea under the round buttons. The picture IS the progress: its towers, walls and
 * ditch are pale until built, then light up. A tap folds it to a small picture and back; the arrow brings another idea. On a phone it is one low row that shrinks to
 * the picture by itself: at the first touch of the sand, or once it was read. Half transparent, and no obstacle, while a stroke is drawn. Rules and texts: lib/sand/sandGoals.ts.
 */
type Pip={on:boolean};
const cls=(on:boolean)=>on?styles.lit:styles.pale;
function Tower({x,y,s=1,on}:Pip&{x:number;y:number;s?:number}){return <g transform={`translate(${x} ${y}) scale(${s})`}><g className={cls(on)}>
 <path className={styles.sand} d="M-8 0l1.6-13h-2V-19h4v2.4h2.6V-19h3.6v2.4h2.6V-19h4v6h-2L8 0z"/><path className={styles.shade} d="M2.6-13h3.8L8 0H3.6z"/>{on&&<><path className={styles.pole} d="M-.7-30h1.6v11.5H-.7z"/><path className={styles.flag} d="M.9-30l8 3.2-8 3.2z"/></>}</g></g>;}
function Wall({x,y,w,on}:Pip&{x:number;y:number;w:number}){const q=w/3;return <g transform={`translate(${x} ${y})`}><g className={cls(on)}><path className={styles.sand} d={`M0 0v-12h${q}v3.4h${q}V-12h${q}V0z`}/><path className={styles.shade} d={`M0-3.6h${w}V0H0z`}/></g></g>;}
function Ditch({x,y,on}:Pip&{x:number;y:number}){return <g transform={`translate(${x} ${y})`}><g className={cls(on)}><rect className={styles.shade} x="-12" y="-6" width="24" height="12" rx="6"/><rect className={styles.water} x="-9.5" y="-2.5" width="19" height="7" rx="3.5"/></g></g>;}
const Ball=({x,y,r=5}:{x:number;y:number;r?:number})=><g transform={`translate(${x} ${y}) scale(${r/5})`}><circle r="5" fill="#fff"/><path fill="#2b3a4d" d="M0-2.1l2 1.5-.8 2.3h-2.4L-2-.6zM-1.4-4.8h2.8L0-3.6zM4.8-1.2l-.5 2.6-1-1.6zM-4.8-1.2l.5 2.6 1-1.6z"/></g>;

function Pieces({id,mask}:{id:SandGoalId;mask:number}){const on=(i:number)=>(mask>>i&1)===1;
 switch(id){
  case 'keeper':return <Tower x={60} y={57} s={1.5} on={on(0)}/>;
  case 'back-four':return <>{[21,47,73,99].map((x,i)=><Tower key={x} x={x} y={57} s={1.12} on={on(i)}/>)}</>;
  case 'free-kick-wall':return <><Ball x={60} y={31}/>{[27,49,71].map((x,i)=><Wall key={x} x={x} y={58} w={22} on={on(i)}/>)}</>;
  case 'midfield-three':return <><path className={styles.pass} d="M31 44h58L60 66z"/><Tower x={31} y={48} on={on(0)}/><Tower x={89} y={48} on={on(1)}/><Tower x={60} y={70} on={on(2)}/></>;
  case 'low-block':return <><Wall x={29} y={56} w={31} on={on(1)}/><Wall x={60} y={56} w={31} on={on(3)}/>{[27,60,93].map((x,i)=><Tower key={x} x={x} y={57} s={1.12} on={on(i*2)}/>)}</>;
  case 'screen':return <><Tower x={42} y={50} on={on(0)}/><Tower x={78} y={50} on={on(1)}/>{[36,60,84].map((x,i)=><Ditch key={x} x={x} y={63} on={on(i+2)}/>)}</>;
  case 'banks-of-four':return <>{[24,48,72,96].map((x,i)=><Tower key={x} x={x} y={46} s={.86} on={on(i)}/>)}{[24,48,72,96].map((x,i)=><Tower key={-x} x={x} y={70} s={.86} on={on(i+4)}/>)}</>;
  case 'clean-sheet':return <><g className={cls(on(2))}><circle className={styles.halo} cx="60" cy="21" r="11"/></g><Ball x={60} y={21} r={6.5}/><Wall x={38} y={49} w={44} on={on(0)}/>
   <g className={cls(on(1))}>{/* the Wave button's own wave */}<path className={styles.water} transform="translate(43 52) scale(.7)" d="M2 36c7 0 9-6 11-13C16 11 24 4 34 4c7 0 12 5 12 11-3-4-8-5-11-2-4 4 0 13 11 14v9z"/></g></>;
 }}
function Picture({goal}:{goal:SandGoalView}){return <svg viewBox="0 0 120 78" aria-hidden="true"><rect width="120" height="78" rx="10" className={styles.beach}/>
 <path className={styles.net} d="M42 7h36v18H42z"/><path className={styles.posts} d="M42 26V7h36v19"/><Pieces id={goal.id} mask={goal.mask}/></svg>;}

/** The sizes that get the low row (the same query as the css). */
const COMPACT='(max-width:759px),(max-height:599px)',/** how long the open row stands before it shrinks (ms) */READ_MS=6000;
export function SandGoalCard({goal,onFold,onNext}:{goal:SandGoalView;onFold:(small:boolean)=>void;onNext:()=>void}){
 const [drawing,setDrawing]=useState(false),[compact,setCompact]=useState(false),/* the row on a phone; a new goal opens it, unless the player folded it */[open,setOpen]=useState(!goal.small),g=sandGoal(goal.id);
 useEffect(()=>{const q=matchMedia(COMPACT),f=()=>setCompact(q.matches);f();q.addEventListener('change',f);return()=>q.removeEventListener('change',f);},[]);
 const folded=useRef(goal.small);folded.current=goal.small;
 useEffect(()=>{setOpen(!folded.current);},[goal.id]);
 useEffect(()=>{if(!compact||!open)return;const t=setTimeout(()=>setOpen(false),READ_MS);return()=>clearTimeout(t);},[compact,open,goal.id]);
 // a finger on the sand (the HUD's input surface) shrinks the row and fades the card until it is lifted
 useEffect(()=>{const down=(e:Event)=>{if((e.target as Element|null)?.closest?.('[data-sand-surface]')){setDrawing(true);setOpen(false);}},up=()=>setDrawing(false);
  window.addEventListener('pointerdown',down,true);window.addEventListener('pointerup',up,true);window.addEventListener('pointercancel',up,true);
  return()=>{window.removeEventListener('pointerdown',down,true);window.removeEventListener('pointerup',up,true);window.removeEventListener('pointercancel',up,true);};},[]);
 let lit=0;for(let i=0;i<g.pips;i++)lit+=goal.mask>>i&1;
 const small=compact?!open:goal.small;
 return <><div className={styles.card} data-sand-goal={goal.id} data-lit={lit} data-done={goal.done} data-small={small} data-drawing={drawing}>
   <button type="button" className={styles.main} aria-expanded={!small} aria-label={`${g.title}. ${g.build} ${goal.done?'Done':`${lit} of ${g.pips}`}`} onClick={()=>{setOpen(small);onFold(!small);}}>
    <Picture goal={goal}/>{!small&&<span className={styles.text}><strong>{g.title}</strong><span>{g.build}</span></span>}</button>
   {!small&&<button type="button" className={styles.next} data-sand-goal-next="" aria-label="Next idea" onClick={onNext}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>}</div>
  <p className={styles.quiet} aria-live="polite">{goal.done?'':`${g.title}. ${g.build}`}</p></>;
}

'use client';
/**
 * The buttons of the ten-second balance drill on the surf deck (Dec 25 2026; lib/surf/deckPeople.ts runs it, lib/surf/deckBalance.ts has the rules and the words). The board is a
 * spirit level with a ball in it: keep the ball in the green. Each half of the screen is one button, the arrows do the same. Fetched when you come near Vasco.
 * The ball and the clock are written straight to the page, once a picture; React only sees the four states.
 */
import {useEffect,useRef,useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import {DoneButton} from '../DoneButton';
import type {DRILL_LINES} from '@/lib/surf/deckBalance';
import styles from './DeckDrill.module.css';
export type DrillPhase='in'|'ready'|'run'|'won'|'fell';
export type DrillHud={show(phase:DrillPhase,line?:string):void;set(tilt:number,held:number):void;paid(coins:number):void;close():void};
type Options={/** seconds */hold:number;/** -1 left, 0, 1 right */push(v:number):void;again():void;leave():void;lines:typeof DRILL_LINES};
type View={phase:DrillPhase;line:string;coins:number;cue:number};
const LEFT=['ArrowLeft','KeyA'],RIGHT=['ArrowRight','KeyD'];
/** The ball stays inside the glass: its middle travels this share of the half width. */
const TRAVEL=.86;
const Ball=()=><svg viewBox="-20 -20 40 40" aria-hidden="true"><circle r="18.5" fill="#fff" stroke="#244d40" strokeWidth="3"/><path fill="#244d40" d="M0-7.5 7.1-2.3 4.4 6.1h-8.8l-2.7-8.4zM-3.4-18.4h6.8L0-13.6zM17.6-8.7l1.5 6.6-5-2.4zM12.6 14.2l-5.8 3.4 1-5.6zM-17.6-8.7l-1.5 6.6 5-2.4zM-12.6 14.2l5.8 3.4-1-5.6z"/></svg>;
const Arrow=({right}:{right?:boolean})=><svg viewBox="0 0 40 40" aria-hidden="true"><path d={right?'M15 8l13 12-13 12':'M25 8L12 20l13 12'} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/></svg>;

function Drill({o,store,live}:{o:Options;store:{get():View;on(f:()=>void):()=>void};live:{ball:HTMLElement|null;clock:HTMLElement|null}}){
 const v=useSyncExternalStore(store.on,store.get,store.get),playing=v.phase==='ready'||v.phase==='run',over=v.phase==='won'||v.phase==='fell',again=useRef<HTMLButtonElement>(null),down=useRef(new Map<string,number>());
 const say=()=>{let s=0;for(const d of down.current.values())s+=d;o.push(Math.sign(s));},press=(id:string,d:number)=>{down.current.set(id,d);say();},lift=(id:string)=>{if(down.current.delete(id))say();};
 useEffect(()=>{const held=down.current,free=()=>{held.clear();o.push(0);},key=(e:KeyboardEvent)=>{if(e.code==='Escape'){if(e.type==='keydown'){e.preventDefault();o.leave();}return;}const d=LEFT.includes(e.code)?-1:RIGHT.includes(e.code)?1:0;if(!d)return;e.preventDefault();if(e.type==='keyup')lift(e.code);else if(!e.repeat)press(e.code,d);};
  addEventListener('keydown',key);addEventListener('keyup',key);addEventListener('blur',free);return()=>{removeEventListener('keydown',key);removeEventListener('keyup',key);removeEventListener('blur',free);};},[]);// eslint-disable-line react-hooks/exhaustive-deps
 /* with a keyboard the next key is Enter; a phone needs no ring round the button */useEffect(()=>{if(!over)down.current.clear();else if(matchMedia('(pointer: fine)').matches)again.current?.focus({preventScroll:true});},[over]);
 const side=(d:-1|1)=><button type="button" className={d<0?styles.left:styles.right} aria-label={d<0?'Push left':'Push right'} data-drill-side={d<0?'left':'right'} tabIndex={-1}
  onPointerDown={e=>{e.preventDefault();try{e.currentTarget.setPointerCapture(e.pointerId);}catch{/* the finger is gone already */}press('p'+e.pointerId,d);}} onPointerUp={e=>lift('p'+e.pointerId)} onPointerCancel={e=>lift('p'+e.pointerId)} onLostPointerCapture={e=>lift('p'+e.pointerId)} onContextMenu={e=>e.preventDefault()}><span className={styles.round}><Arrow right={d>0}/></span></button>;
 const fine=typeof matchMedia!=='undefined'&&matchMedia('(pointer: fine)').matches;
 return <section className={styles.root} data-room-layer="" data-deck-drill={v.phase} aria-label="Balance board">
  {playing&&<div className={styles.sides}>{side(-1)}{side(1)}</div>}
  <div className={styles.top}><DoneButton className={styles.done} onDone={o.leave} data-drill-done=""/></div>
  {v.phase!=='in'&&<div className={styles.plate} data-drill-plate="">
   {v.phase==='ready'?<h1 className={styles.title}>Ten seconds on the board</h1>:<p className={styles.clock} data-drill-clock=""><b ref={n=>{live.clock=n;}}>{v.phase==='won'?String(o.hold)+'.0':'0.0'}</b> seconds</p>}
   <div className={styles.glass} aria-hidden="true"><i/><span ref={n=>{live.ball=n;}}><Ball/></span></div>
   <p className={styles.line} role="status">{v.phase==='ready'?<>{o.lines.how} {fine?o.lines.keys:o.lines.touch}</>:v.phase==='run'?o.lines.cues[v.cue]:v.line}{v.coins>0&&<strong className={styles.coins}>+{v.coins} coins</strong>}</p>
  </div>}
  {over&&<div className={styles.choice}><button ref={again} type="button" onClick={o.again} data-drill-again="">{v.phase==='won'?'Go again':'Step back on'}</button></div>}
 </section>;}

export function mountDrill(o:Options):DrillHud{
 let view:View={phase:'in',line:'',coins:0,cue:0};const on=new Set<()=>void>(),live:{ball:HTMLElement|null;clock:HTMLElement|null}={ball:null,clock:null},put=(p:Partial<View>)=>{view={...view,...p};on.forEach(f=>f());};
 const host=document.createElement('div');host.setAttribute('data-room-layer','');(document.querySelector('.town-app')??document.body).appendChild(host);const root=createRoot(host);let tenths=-1,x=NaN;
 root.render(<Drill o={o} live={live} store={{get:()=>view,on:f=>{on.add(f);return()=>on.delete(f);}}}/>);
 return {show(phase,line=''){if(phase==='ready'||phase==='run')tenths=-1;put({phase,line,...(phase==='won'||phase==='fell'?{}:{coins:0,cue:0})});},
  set(tilt,held){if(live.ball&&tilt!==x){x=tilt;live.ball.style.setProperty('--at',(tilt*TRAVEL).toFixed(4));}const n=Math.floor(held*10);if(live.clock&&n!==tenths){tenths=n;live.clock.textContent=(n/10).toFixed(1);}
   if(view.phase==='run'){const c=Math.min(o.lines.cues.length-1,held<4?0:held<7.5?1:2);if(c!==view.cue)put({cue:c});}},
  paid(coins){put({coins});},close(){root.unmount();host.remove();}};}

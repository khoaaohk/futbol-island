'use client';
import {useEffect,useRef} from 'react';
import type {BestRide} from '@/lib/surf/rideSim';
import styles from './SurfEnd.module.css';
/** After Done on the surf page by itself (no island to go back to): the last picture, the best ride of this visit, one button. */
export default function SurfEnd({best,onAgain}:{best:BestRide;onAgain:()=>void}){
 const again=useRef<HTMLButtonElement>(null);useEffect(()=>{again.current?.focus({preventScroll:true});},[]);
 const rode=best.rides>0&&best.points>0;
 return <section className={styles.root} aria-labelledby="surf-end" data-surf-end=""><div className={styles.card}>
  <h1 id="surf-end">{rode?'Nice surfing!':'The waves will wait'}</h1>
  {rode&&<dl><div><dt>Best ride</dt><dd>{best.points.toLocaleString('en-US')} points</dd></div>{best.tunnel>=.5&&<div><dt>Longest tunnel</dt><dd>{best.tunnel.toFixed(1)} seconds</dd></div>}</dl>}
  <button ref={again} type="button" onClick={onAgain} data-surf-again="">Surf again</button>
 </div></section>;
}

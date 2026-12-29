'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import {CALM_MS} from './motion';

/**
 * The title screen's idle controller (Oct 9 2026). Everything visual is CSS; this only:
 *  - sets data-calm after CALM_MS without input (the ambient CSS loops pause) and data-hidden while the tab is hidden.
 * No parallax (owner, Dec 1 2026: "remove parallax for all. we will redo this screen"): the layers never move with the pointer,
 * a drag, the scroll position or device tilt; no orientation listener, no motion permission prompt, no frame loop, and nothing
 * marks the title as moving (islandPreload readers of the old moving attribute always see "not moving" here).
 *  - fetches the changing pictures after the page has loaded.
 * prefers-reduced-motion: nothing is attached; the first picture stays.
 */
export default function TitleScene({children,className}:{children:ReactNode;className?:string}){
 const root=useRef<HTMLElement>(null);
 // The changing pictures (titleShow.ts): their own small file, asked for once the page has loaded.
 useEffect(()=>{
  let gone=false,stop:(()=>void)|undefined;
  const go=()=>{void import('./titleShow').then(m=>{const el=root.current,box=el?.querySelector<HTMLElement>('[data-title-scenes]');if(!gone&&el&&box)stop=m.runTitleShow(el,box);},()=>{});};
  if(document.readyState==='complete')go();else window.addEventListener('load',go,{once:true});
  return()=>{gone=true;window.removeEventListener('load',go);stop?.();};
 },[]);
 useEffect(()=>{
  const el=root.current;if(!el)return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){el.dataset.calm='';return;}
  // Idle calm: one timer, re-armed by input at most once a second.
  let calmTimer:ReturnType<typeof setTimeout>|undefined,lastWake=0;
  const calm=()=>{el.dataset.calm='';};
  const wake=()=>{const now=performance.now();if(now-lastWake<1000&&!('calm' in el.dataset))return;lastWake=now;
   delete el.dataset.calm;clearTimeout(calmTimer);calmTimer=setTimeout(calm,CALM_MS);};
  // The entrance plays first; the calm countdown starts with it.
  calmTimer=setTimeout(calm,CALM_MS+1500);
  const onMove=(e:PointerEvent)=>{if(e.pointerType==='mouse')wake();};
  const onVisibility=()=>{if(document.hidden)el.dataset.hidden='';else delete el.dataset.hidden;};
  window.addEventListener('pointermove',onMove,{passive:true});el.addEventListener('pointerdown',wake,{passive:true});
  window.addEventListener('scroll',wake,{passive:true});window.addEventListener('keydown',wake);
  document.addEventListener('visibilitychange',onVisibility);
  return()=>{clearTimeout(calmTimer);
   window.removeEventListener('pointermove',onMove);el.removeEventListener('pointerdown',wake);
   window.removeEventListener('scroll',wake);window.removeEventListener('keydown',wake);document.removeEventListener('visibilitychange',onVisibility);};
 },[]);
 return <section ref={root} className={className} data-title-scene>
  {children}
 </section>;
}

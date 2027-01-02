'use client';
/**
 * One button for fishing anywhere and digging (Jan 1 2027, ?hands=1; store: lib/town/handTool.ts). Nothing to choose: beside a dig mark it is a shovel, by the
 * water a fishing pole, anywhere else it is not there. One tap digs or casts; while that runs it is gone. No words, as the buttons beside it.
 * It fills the one free cell of the island's action grid on phones (top, beside the ride button) and stands left of the grid on a computer: no other button moves.
 * Mounted by Town only with the switch.
 */
import {useRef,useSyncExternalStore} from 'react';
import {handTool,offer,type HandTool,type HandView} from '@/lib/town/handTool';
import s from './HandToolButton.module.css';

const LABEL:Record<HandTool,string>={rod:'Cast the fishing line',shovel:'Dig here'};
const server:HandView={tool:null,reach:{rod:false,shovel:false},busy:false};
const ICON:Record<HandTool,React.ReactNode>={
 rod:<><path d="M5 27 20 6"/><path d="M20 6c6-1 7 4 7 11"/><path d="M27 17v4a3 3 0 1 1-6 0"/><circle cx="10" cy="24" r="3"/></>,
 shovel:<><path d="M22 5l5 5"/><path d="M24.5 7.5 15 17"/><path d="M10.5 13.5l8 8-4 4.5c-2.5 2-6.5 2-9 .5-1.5-2.5-1.5-6.5.5-9z"/></>};

export default function HandToolButton(){
 const hand=handTool(),v=useSyncExternalStore(hand.subscribe,hand.view,()=>server),until=useRef(0),t=offer(v);
 if(!t)return null;
 /* A finger counts as it goes down (the other thumb is on the joystick, and a second finger gives no click on every phone); the click that may follow it is left out. */
 return <div className={s.root} data-hand-tool={t} onKeyDown={e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();}}>
  <button type="button" className={s.main} data-hand-main="" aria-label={LABEL[t]}
   onPointerDown={e=>{if(e.pointerType==='mouse')return;e.preventDefault();until.current=performance.now()+700;hand.use();}}
   onClick={e=>{if(performance.now()<until.current)return;hand.use();/* a mouse leaves no focus behind: the space bar is the kick */if(e.detail)e.currentTarget.blur();}}>
   <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{ICON[t]}</svg></button>
 </div>;
}

'use client';
import {useEffect,useRef,useState,useSyncExternalStore,type CSSProperties,type MouseEvent,type PointerEvent} from 'react';
import {DoneButton} from '../DoneButton';
import type {SandChoice,SandKit,SandRoom} from '@/lib/sand/sandRoom';
import {handLine} from '@/lib/sand/sandSpots';
import {nextLine} from '@/lib/sand/sandLines';
import styles from './SandHud.module.css';
/**
 * SANDCASTLE "Hold the Line" (Dec 21 2026, `lag_sand`): the building view's controls, over the island canvas (lib/sand/sandRoom.ts
 * draws; this layer is transparent). SAND-3, owner: "very intuitive for kids and easy to use": it works without reading. One row
 * at the top, the island's own buttons in the island's own places (SAND-26, owner, Dec 23: Camera left, Done right; in the middle Undo, the Wave bar (hold it for a bigger one) and Reset), five separate pictures of what each tool makes at the bottom, nothing else: no
 * title, no counters, no text over the sand. A first visit shows a hand drawing a wall until the first touch; each session opens with
 * one short football line (sandLines.ts), gone after a few seconds or on any touch (owner, Dec 22: no messages while building). One finger builds, two fingers move the camera (sandRoom.ts).
 */
const S='#f2cf8a',D='#cf9c50',L='#fbe6b4',I='#4a3520',SEA='#4fb0c6',F='#e5604d';
/** SAND-24 (owner, Dec 22): each tool makes two things; the button wears the picture of the one that is chosen. */
const TOOLS:{id:SandKit;label:string;of:readonly [{label:string;icon:JSX.Element},{label:string;icon:JSX.Element}]}[]=[
 {id:'wall',label:'Wall',of:[{label:'Castle wall',icon:<><path fill={D} d="M4 38h40v4H4z"/><path fill={S} d="M5 20h7v5h6v-5h7v5h6v-5h7v5h5v13H5z"/><path fill={L} d="M5 20h7v3H5zM18 20h7v3h-7zM31 20h7v3h-7z"/><path fill={D} d="M12 25h6v3h-6zM25 25h6v3h-6zM38 25h5v3h-5z"/></>},
  {label:'Big wall',icon:<><path fill={D} d="M1 40h46v4H1z"/><path fill={S} d="M2 7h11v7h6V7h10v7h6V7h11v33H2z"/><path fill={L} d="M2 7h11v4H2zM19 7h10v4H19zM35 7h11v4H35z"/><path fill={D} d="M9 19h9v4H9zM25 19h9v4h-9zM2 27h7v4H2zM17 27h9v4h-9zM34 27h9v4h-9zM9 35h9v3H9zM25 35h9v3h-9z"/></>}]},
 {id:'tower',label:'Tower',of:[{label:'Tower',icon:<><path fill={D} d="M7 40h34v3H7z"/><path fill={S} d="M13 40l3-19h-3v-7h5v3h4v-3h5v3h4v-3h4v7h-3l3 19z"/><path fill={D} d="M27 21h5l3 19h-6zM21 40v-6a3 3 0 016 0v6z"/><path fill={I} d="M23 3h2v14h-2z"/><path fill={F} d="M25 3l10 4-10 4z"/></>},
  {label:'Small tower',icon:<><path fill={D} d="M10 41h28v3H10z"/><path fill={S} d="M16 41l2-12h-2v-5h3.5v2H23v-2h3v2h3.5v-2H33v5h-2l2 12z"/><path fill={D} d="M27 29h4l2 12h-5zM22 41v-3.5a2 2 0 014 0V41z"/><path fill={I} d="M23.6 14h1.8v12h-1.8z"/><path fill={F} d="M25.4 14l7.6 3-7.6 3z"/></>}]},
 {id:'dig',label:'Dig',of:[{label:'Big shovel',icon:<><path fill={S} d="M3 28h42v14H3z"/><path fill={D} d="M8 28h26c-1 7-5 10-13 10S9 35 8 28z"/><path fill={SEA} d="M11 33h20c-2 4-5 5-10 5s-8-1-10-5z"/><path fill={I} d="M37 4l4 3-13 18-4-3z"/><path fill={I} d="M34 2l10 7-2 3-10-7z"/><path fill={F} d="M21 17l12 9-6 7c-5 2-10 0-13-5z"/></>},
  {label:'Small shovel',icon:<><path fill={S} d="M3 30h42v13H3z"/><path fill={D} d="M13 30h13c0 6-2 11-6.5 11S13 36 13 30z"/><path fill={I} d="M33.5 6.5l3.6 2.8-9.2 12-3.6-2.8z"/><path fill={F} d="M36 1.5a3 3 0 014.2-.5l1.4 1.1a3 3 0 01.5 4.2l-4.6 5.9-6-4.8z"/><path fill="#8fa3ad" d="M21.5 17l8 6.2-4.5 6.3c-2.5 3.5-6 6.2-8.5 6.7-.7-3 .6-8.5 2.5-12.2z"/></>}]},
 {id:'pile',label:'Pile',of:[{label:'Hill',icon:<><path fill={S} d="M3 42c7-3 9-20 19-20 11 0 14 17 23 20z"/><path fill={D} d="M22 22c11 0 14 17 23 20H29c-3-6-3-14-7-20z"/><g fill={S}><circle cx="22" cy="16" r="2.4"/><circle cx="17" cy="9" r="2"/><circle cx="26" cy="8" r="2.4"/><circle cx="22" cy="3" r="1.7"/></g></>},
  {label:'Handful',icon:<><path fill={S} d="M11 23c4-2 6-11 13-11s9 9 13 11z"/><path fill={D} d="M24 12c7 0 9 9 13 11h-9c-1-4-1-8-4-11z"/><g fill={S}><circle cx="20" cy="7" r="1.7"/><circle cx="27" cy="5" r="2"/></g><path fill="#fff8e6" stroke={I} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" d="M3 21c0-2.3 2.5-3 4.5-2l7 4h14c3 0 4 3.5 1 4.5l-6 1M29 26l6-6c2-1.8 5 0 3.8 2.5L35 30v8H18l-7-5-7-9c-.8-1-1-2-1-3z"/></>}]},
 {id:'smooth',label:'Smooth',of:[{label:'Smooth',icon:<><path fill={S} d="M3 30h42v12H3z"/><path fill={D} d="M26 30h19v12H26c4-3-4-6 0-12z" opacity=".55"/><path fill={L} d="M5 33h17v2H5zM5 38h20v2H5z"/><path fill={F} d="M17 23h26v7H17z"/><path fill={I} d="M23 14h14a3 3 0 013 3v6h-4v-5H24v5h-4v-6a3 3 0 013-3z"/></>},
  {label:'Rake',icon:<><path fill={S} d="M3 22h42v21H3z"/><path fill={D} d="M9 27h3v16H9zM16 27h3v16h-3zM23 27h3v16h-3zM30 27h3v16h-3zM37 27h3v16h-3z"/><path fill={I} d="M23 2h3v16h-3z"/><path fill={F} d="M7 16h35v5H7zM9 20h3v7H9zM16 20h3v7h-3zM23 20h3v7h-3zM30 20h3v7h-3zM37 20h3v7h-3z"/></>}]},
];
/** The island's own camera button's icon (TrainRideHud.tsx). */
const LINE={fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round'} as const;
const FINGER=28/* = FINGER_AHEAD in sandRoom.ts */;

function Hand({room}:{room:SandRoom}){
 const [at,setAt]=useState<CSSProperties|null>(null);
 useEffect(()=>{/* SAND-14: on free sand, whatever stands there */const shown=(x:number,z:number)=>{const p=room.screenOf(x,z);return !!p&&p.x>28&&p.x<innerWidth-52&&p.y>150&&p.y<innerHeight-170;},line=handLine(room.sim.towers,room.sim.walls,room.engine.ground,undefined,shown),place=()=>{const a=room.screenOf(line[0][0],line[0][1]),b=room.screenOf(line[1][0],line[1][1]);if(!a||!b)return;
   const l=a.x<=b.x?a:b,r=l===a?b:a,touch=matchMedia('(pointer:coarse)').matches?FINGER:0;// left to right, as you write
   setAt({left:l.x,top:l.y,'--dx':`${r.x-l.x}px`,'--dy':`${r.y-l.y}px`,'--len':`${Math.hypot(r.x-l.x,r.y-l.y)}px`,'--turn':`${Math.atan2(r.y-l.y,r.x-l.x)}rad`,'--finger':`${touch}px`} as CSSProperties);};
  place();window.addEventListener('resize',place);return()=>window.removeEventListener('resize',place);},[room]);
 return at&&<div className={styles.hand} style={at} aria-hidden="true" data-sand-hand=""><i/><svg viewBox="0 0 48 56"><path fill="#fff8e6" stroke={I} strokeWidth="2.6" strokeLinejoin="round" d="M13 4c3 0 5 2 5 5v15l3-1c2-1 4 0 5 2 2-1 5 0 5 3 3-1 6 1 6 4v9c0 8-5 13-13 13-6 0-9-3-12-8L4 33c-2-4 2-7 5-4l-1-20c0-3 2-5 5-5z"/></svg></div>;}

/** SAND-4: these buttons act when they go DOWN (a tap feels immediate). A keyboard's or a screen reader's press has no pointer: its click does it. */
let pressed=-1e4;const press=(f:()=>void)=>({onPointerDown:(e:PointerEvent)=>{if(e.button===0){pressed=e.timeStamp;f();}},/* a mouse never takes the focus: the ring is for the keyboard */onMouseDown:(e:MouseEvent)=>{e.preventDefault();},onClick:(e:MouseEvent)=>{if(e.detail===0&&e.timeStamp-pressed>700/* SAND-24: never both: a tool's button opens and closes */)f();}});
/** The opening line: LINE_MS long, or until the first touch anywhere (that touch builds as always). */
const LINE_MS=5000;
export default function SandHud({room}:{room:SandRoom}){
 const v=useSyncExternalStore(room.subscribe,()=>room.view,()=>room.view),surface=useRef<HTMLDivElement>(null);
 useEffect(()=>{room.attach(surface.current);return()=>room.attach(null);},[room]);
 const play=v.phase==='play',[line,setLine]=useState<string|null>(null);
 useEffect(()=>{if(!play)return;setLine(nextLine(room.spotId));const t=setTimeout(()=>setLine(null),LINE_MS);return()=>clearTimeout(t);},[play,room]);
 return <div className={styles.root} data-sand-hud={v.phase} onPointerDownCapture={()=>{room.hush();setLine(null);}}>
  <div ref={surface} className={styles.surface} data-sand-surface="" aria-label={`${v.title}. One finger builds, two fingers move the view`} role="application"/>
  {play&&v.hand&&<Hand room={room}/>}
  {play&&<header className={styles.top}>
   <button type="button" className={styles.round} data-sand-view="" aria-label="Change view" onClick={()=>(room as {nextView?:()=>void}).nextView?.()}><svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}><rect x="2.5" y="7" width="13" height="10" rx="2.5"/><path d="m15.5 11 6-3.2v8.4l-6-3.2"/></svg></button>
   <div className={styles.group}>
    <button type="button" className={styles.round} data-sand-undo="" aria-label="Undo" data-hint={v.undoHint||undefined} disabled={!v.canUndo} {...press(()=>room.undo())}><svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}><path d="M8 4.5 3.5 9 8 13.5M4 9h9.5a5.5 5.5 0 010 11H9"/></svg></button>
    <div className={styles.waveBox}>{v.holdHint&&!v.charging&&!line&&<p className={styles.bubble} aria-hidden="true" data-sand-hold-hint="">Hold</p>}<button type="button" className={styles.wave} data-sand-wave={v.charging?'charging':v.rest?'resting':'ready'} aria-label="Wave. Hold for a bigger one" aria-disabled={v.rest>0} style={{'--rest':`${v.rest}s`} as CSSProperties}
    onPointerDown={e=>{if(e.button!==0)return;try{e.currentTarget.setPointerCapture(e.pointerId);}catch{/* a synthetic pointer */}room.chargeWave();}} onPointerUp={()=>room.releaseWave()} onPointerCancel={()=>room.cancelWave()} onLostPointerCapture={()=>room.cancelWave()} onContextMenu={e=>e.preventDefault()}
    onKeyDown={e=>{if(e.key!==' '&&e.key!=='Enter')return;e.preventDefault();if(!e.repeat)room.chargeWave();}} onKeyUp={e=>{if(e.key!==' '&&e.key!=='Enter')return;e.preventDefault();room.releaseWave();}} onBlur={()=>room.cancelWave()}
    onClick={e=>{/* a screen reader's press has no pointer or key: a small wave */if(e.detail===0&&!v.charging){room.chargeWave();room.releaseWave();}}}><svg viewBox="0 0 48 40" aria-hidden="true"><path fill="#1d6f86" d="M2 36c7 0 9-6 11-13C16 11 24 4 34 4c7 0 12 5 12 11-3-4-8-5-11-2-4 4 0 13 11 14v9z"/><path fill="#fff" d="M34 4c7 0 12 5 12 11-3-4-8-5-11-2 1-3-1-5-5-4-7 1-12 8-14 15C18 12 25 4 34 4z"/><path fill="#bfe6ee" d="M4 36c8-1 12-5 16-9 3 5 13 8 26 7v2z"/></svg><span>Wave</span></button></div>
    <button type="button" className={styles.round} data-sand-reset="" aria-label="Reset castle" onClick={()=>room.reset()}><svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}><path d="M19.5 12a7.5 7.5 0 11-2.4-5.5M19.5 3v4.5H15"/></svg></button>
    {v.undoHint&&<p className={styles.tip} role="status" data-sand-undo-hint="">Undo brings it back</p>}
   </div>
   <DoneButton className={styles.done} data-sand-exit="" onDone={()=>room.exit()}/>
  </header>}
  <div role="status" className={styles.say}>{play&&line&&<p className={styles.line} data-sand-line="">{line}</p>}</div>
  {play&&<footer className={styles.bottom}>
   {/* SAND-10: a flag is in the hand: drop it here and it is gone (Undo brings it back) */v.bin&&<div ref={room.bin} className={styles.bin} data-sand-bin={v.bin.hot?'hot':'open'} role="img" aria-label="Bin"><svg viewBox="0 0 48 48" aria-hidden="true">{v.bin.hot&&<><path fill={I} d="M22 6h2.4v22H22z"/><path fill={v.bin.colour} d="M24.4 6 37 11l-12.6 5z"/></>}<g className={styles.lid}><path fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" d="M9 15h30M20 15v-4h8v4"/></g><path fill="currentColor" d="M12 20h24l-2.2 20a3 3 0 01-3 2.7H17.2a3 3 0 01-3-2.7z"/><path stroke={v.bin.hot?'#f0876a':'#fff4d6'} strokeWidth="2.6" strokeLinecap="round" d="M20 26l.8 10M28 26l-.8 10"/></svg></div>}
   <nav className={styles.tools} aria-label="Tools" data-away={v.bin?'':undefined}>{TOOLS.map(t=>{const now=v.choice[t.id],open=v.pair===t.id;return <div key={t.id} className={styles.tool}>
    {open&&<div className={styles.pair} role="group" aria-label={`${t.label}: two kinds`} data-sand-pair={t.id}>{t.of.map((o,i)=><button key={o.label} type="button" data-sand-choice={i} aria-pressed={now===i} {...press(()=>room.choose(t.id,i as SandChoice))}><i><svg viewBox="0 0 48 46" aria-hidden="true">{o.icon}</svg></i><span>{o.label}</span></button>)}</div>}
    <button type="button" className={styles.pick} data-sand-tool={t.id} aria-pressed={v.tool===t.id} aria-expanded={open} aria-label={`${t.label}, ${t.of[now].label}`} {...press(()=>room.tapTool(t.id))}><svg viewBox="0 0 48 46" aria-hidden="true">{t.of[now].icon}</svg><span>{t.id==='smooth'?t.of[now].label:t.label}</span></button></div>;})}</nav>
  </footer>}
 </div>;
}

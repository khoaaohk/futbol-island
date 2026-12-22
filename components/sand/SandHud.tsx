'use client';
import {useEffect,useRef,useSyncExternalStore} from 'react';
import {NavigationButton} from '../DoneButton';
import {WAVES,type WallSize} from '@/lib/sand/sandSim';
import type {SandRoom,SandTool} from '@/lib/sand/sandRoom';
import styles from './SandHud.module.css';
/**
 * SANDCASTLE "Hold the Line" (Dec 21 2026, `lag_sand`): the building view's controls, over the island canvas (lib/sand/sandRoom.ts
 * draws; this layer is transparent). PHONE FIRST (owner): six tools in a bottom bar within thumb reach (52 px), the chosen tool's
 * options and the one big "Start the waves" button just above it, Undo and the sand left at the top right, the coach's line at the
 * top: nothing ever covers the middle of the beach. One finger on the beach builds, two fingers move the camera (sandRoom.ts).
 * The football purpose is on screen the whole time: the shape's name and what to look for, then the coach's reason after the waves.
 */
const TOOLS:{id:SandTool;label:string;icon:JSX.Element}[]=[
 {id:'tower',label:'Tower',icon:<path d="M7 21V9H5V4h3v2h2V4h4v2h2V4h3v5h-2v12z"/>},
 {id:'wall',label:'Wall',icon:<path d="M2 20v-9h3V8h3v3h3V8h3v3h3V8h3v3h2v9z"/>},
 {id:'dig',label:'Dig',icon:<path d="M14 2l8 8-3 1-2-2-5 5c1 3 0 6-3 8-3-1-6-4-7-7 2-3 5-4 8-3l5-5-2-2z"/>},
 {id:'pile',label:'Pile',icon:<path d="M2 20c2-7 5-11 10-11s8 4 10 11zM10 2h4v4h3l-5 5-5-5h3z"/>},
 {id:'smooth',label:'Smooth',icon:<path d="M2 9c3-3 6-3 9 0s6 3 11 0v4c-5 3-8 3-11 0s-6-3-9 0zm0 7c3-3 6-3 9 0s6 3 11 0v4c-5 3-8 3-11 0s-6-3-9 0z"/>},
 {id:'flag',label:'Flag',icon:<path d="M5 22V2h2v1l12 5-12 5v9z"/>},
];
const SIZES:{id:WallSize;label:string}[]=[{id:'s',label:'Thin'},{id:'m',label:'Solid'},{id:'l',label:'Thick'}];

export default function SandHud({room}:{room:SandRoom}){
 const v=useSyncExternalStore(room.subscribe,()=>room.view,()=>room.view),surface=useRef<HTMLDivElement>(null);
 useEffect(()=>{room.attach(surface.current);return()=>room.attach(null);},[room]);
 const play=v.phase==='play',busy=v.waves||!!v.result;
 return <div className={styles.root} data-sand-hud={v.phase} data-waves={v.waves?'on':'off'}>
  <div ref={surface} className={styles.surface} data-sand-surface="" aria-label="The beach: one finger builds, two fingers move the view" role="application"/>
  {play&&<header className={styles.top}>
   <NavigationButton back label="Back" data-sand-exit="" onNavigate={()=>room.exit()}/>
   <div className={styles.title}><h2 className={v.title.length>12?styles.long:undefined}>{v.title}</h2><p>{v.waves?`Wave ${Math.max(1,v.wave+1)} of ${WAVES.length}`:v.place}</p></div>
   <div className={styles.side}>
    <p className={styles.sand} data-sand-left={v.sand} aria-label={`${v.sand} buckets of sand left`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16l-2 13H6zM3 5h18v2H3z"/></svg><b>{v.sand}</b></p>
    <button type="button" className={styles.round} data-sand-undo="" aria-label="Undo" disabled={!v.canUndo||busy} onClick={()=>room.undo()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4L2 10l7 6v-4h5a4 4 0 010 8h-3v2h3a6 6 0 000-12H9z"/></svg></button>
   </div>
  </header>}
  {play&&!v.result&&<p className={styles.coach} role="status" data-sand-note="">{v.waves?'The sea is attacking. Watch where it gets through.':v.note??v.lesson}</p>}
  {play&&v.result&&<section className={styles.result} role="dialog" aria-label="How your defence did" data-sand-result={v.result.clean?'clean':'conceded'}>
   <h3>{v.result.head}</h3>
   <p>{v.result.line}</p>
   {v.result.coins>0&&<p className={styles.coins}>+{v.result.coins} coins</p>}
   <div className={styles.row}><button type="button" className={styles.primary} data-sand-again="" onClick={()=>room.again()}>Try again</button><button type="button" className={styles.plain} data-sand-keep="" onClick={()=>room.keep()}>Keep building</button></div>
  </section>}
  {play&&!v.result&&<footer className={styles.bottom}>
   <div className={styles.options}>
    {!v.waves&&v.tool==='wall'&&<div className={styles.sizes} role="group" aria-label="Wall size">{SIZES.map(s=><button key={s.id} type="button" data-sand-size={s.id} aria-pressed={v.size===s.id} onClick={()=>room.setSize(s.id)}>{s.label}</button>)}</div>}
    {!v.waves&&v.tool!=='wall'&&v.mine&&<button type="button" className={styles.plain} data-sand-coach="" onClick={()=>room.coach()}>Coach’s shape</button>}
    <button type="button" className={styles.primary} data-sand-waves={v.waves?'stop':'start'} onClick={()=>v.waves?room.stopWaves():room.startWaves()}>{v.waves?'Stop':'Start the waves'}</button>
   </div>
   <nav className={styles.tools} aria-label="Tools">{TOOLS.map(t=><button key={t.id} type="button" data-sand-tool={t.id} aria-pressed={v.tool===t.id} onClick={()=>room.setTool(t.id)}><svg viewBox="0 0 24 24" aria-hidden="true">{t.icon}</svg><span>{t.label}</span></button>)}</nav>
  </footer>}
 </div>;
}

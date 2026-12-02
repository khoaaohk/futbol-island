'use client';
import type {CSSProperties} from 'react';
import {coverScale,doorTint,type DoorView} from './doorLight';
import styles from './RoomDoor.module.css';
/** The in-page rooms' one door transition (doorLight.ts says what each phase shows). CSS keyframes only; remounted per phase run (key)
 *  so each phase starts its own one-shot animation. No text, no spinner: decorative (aria-hidden); the ring / pill keep the status. */
export default function RoomDoor({view,from}:{view:DoorView;from?:string}){
 const w=typeof window==='undefined'?390:window.innerWidth,h=typeof window==='undefined'?844:window.innerHeight,t=doorTint(view.room);
 const style={'--x':`${view.x}px`,'--y':`${view.y}px`,'--s':String(coverScale(view.x,view.y,w,h).toFixed(3)),
  '--core':t.core,'--mid':t.mid,'--edge':t.edge} as CSSProperties;
 return <div className={styles.door} style={style} data-phase={view.phase} data-from={from} data-room-door={view.room} aria-hidden="true">
  <i className={styles.glow}/><i className={styles.slit}/>
 </div>;
}

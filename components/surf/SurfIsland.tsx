'use client';
import {useState,useSyncExternalStore} from 'react';
import type {SurfRoom} from '@/lib/surf/islandRoom';
import {isSoundEnabled} from '@/lib/games/sound';
import SurfHud from './SurfHud';
import hud from './SurfHud.module.css';
import styles from './SurfIsland.module.css';
const LINE={fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round'} as const;
/** The ride's controls as the island shows them: they come up when the camera is down at the board, with the island's sound switch and a rest when the page was hidden. */
export default function SurfIsland({room,mute}:{room:SurfRoom;mute?:(m:boolean)=>void}){
 const v=useSyncExternalStore(room.subscribe,()=>room.view,()=>room.view),[on,setOn]=useState(isSoundEnabled);
 const flip=()=>{const m=on;setOn(!on);try{localStorage.setItem('fi2-sound-muted',String(m));}catch{/* private browsing */}mute?.(m);};
 if(v.phase==='gone')return null;
 return <div className={styles.layer} data-surf-phase={v.phase}>
  <SurfHud ride={room.ride} onDone={()=>room.close()}/>
  <button type="button" className={`${hud.round} ${styles.sound}`} data-surf-sound="" aria-label={on?'Sound on':'Sound off'} aria-pressed={on} onClick={flip}><svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>{on?<path d="M15.500 9a4.500 4.500 0 010 6M18 6.500a8 8 0 010 11"/>:<path d="m16 9.500 5 5m0-5-5 5"/>}</svg></button>
  {v.paused&&<div className={styles.rest} data-surf-rest=""><button type="button" className={`button ${styles.go}`} autoFocus onClick={()=>room.resume()}>Keep surfing</button></div>}
 </div>;
}

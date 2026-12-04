'use client';
import type {CSSProperties} from 'react';
import {GAME_GLOW_DEFAULT,type GameExitPhase} from '@/lib/arcade/gameExit';
import styles from './GameGlow.module.css';
/** The cabinet glow every arcade game opens and closes with (lib/arcade/gameExit.ts). `color` = the cabinet's colour. */
const tint=(color?:string)=>({['--cab' as string]:color??GAME_GLOW_DEFAULT}) as CSSProperties;
/** Opening: the light "power on" glow over a game that just mounted (in-page GameLayer and the /arcade page's game alike). */
export function GamePowerOn({color}:{color?:string}){return <div className={styles.powerOn} style={tint(color)} aria-hidden="true" data-game-power-on/>;}
/** Leaving: the glow over the game, then over the room (ArcadeRoom's exitGame drives the phase; onDone after the reveal). */
export function GameExitGlow({phase,color,onDone}:{phase:GameExitPhase;color?:string;onDone:()=>void}){
 return <div className={styles.exit} style={tint(color)} aria-hidden="true" data-game-exit={phase} onAnimationEnd={e=>{if(e.target===e.currentTarget&&phase==='reveal')onDone();}}/>;
}

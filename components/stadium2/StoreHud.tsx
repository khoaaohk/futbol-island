'use client';
/**
 * Stadium stores HUD (S2, DARK `&lag_stadium2=1`; mounted by Town through next/dynamic only when the switch is on, so nothing of
 * it loads otherwise): the world-anchored "Look inside" prompt (placed by lib/town/stadium2/storeFronts.ts from Town's HUD block,
 * like the café / gashapon prompts) and the store's item panel while one is open.
 * stadium-concourse (Dec 11 2026): the ground ring's "Learn the game" panels share the prompt (it reads "Learn"); their id is
 * 'lesson:<COIN_QUEST spot>' and they open the island's own ball-lesson card (BallHuntLesson, its existing chunk) as a tip replay.
 */
import {lazy,Suspense,useSyncExternalStore,type SyntheticEvent} from 'react';
import {storePanel} from '@/lib/town/stadium2/storePanelState';
import StorePanel from './StorePanel';

const BallHuntLesson=lazy(()=>import('../BallHuntLesson'));
const stop=(e:SyntheticEvent)=>e.stopPropagation();// keys stay in the card (Town's window listeners never see them: no walking while reading)

export default function StoreHud(){
 const open=useSyncExternalStore(storePanel.subscribe,storePanel.get,()=>null);
 const lesson=open?.startsWith('lesson:')?open.slice(7):null;
 return <>
  <button type="button" className="store-enter-prompt" data-s2store-go="" aria-label="Look inside the store" hidden
   onClick={e=>{const id=e.currentTarget.dataset.s2storeGo;if(id)storePanel.open(id);}}>Look inside</button>
  {open&&!lesson&&<StorePanel key={open} storeId={open} onClose={()=>storePanel.close()}/>}
  {lesson&&<div data-s2-lesson={lesson} onKeyDown={stop} onKeyUp={stop}><Suspense fallback={null}><BallHuntLesson key={lesson} spotId={lesson} replay onDismiss={()=>storePanel.close()}/></Suspense></div>}
 </>;
}

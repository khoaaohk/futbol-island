'use client';
/**
 * Stadium stores HUD (S2, DARK `&lag_stadium2=1`; mounted by Town through next/dynamic only when the switch is on, so nothing of
 * it loads otherwise): the world-anchored "Look inside" prompt (placed by lib/town/stadium2/storeFronts.ts from Town's HUD block,
 * like the café / gashapon prompts) and the store's item panel while one is open.
 */
import {useSyncExternalStore} from 'react';
import {storePanel,storeDoor} from '@/lib/town/stadium2/storePanelState';
import StorePanel from './StorePanel';

export default function StoreHud(){
 const open=useSyncExternalStore(storePanel.subscribe,storePanel.get,()=>null);
 return <>
  <button type="button" className="store-enter-prompt" data-s2store-go="" aria-label="Look inside the store" hidden
   onClick={e=>{const b=e.currentTarget,id=b.dataset.s2storeGo;if(!id)return;if(storeDoor.enter?.(id)){b.hidden=true;storeDoor.askedAt=performance.now();}/* stadium-fix7: the island pauses under the room, so its prompt pass never ran again and "Enter" floated inside the room */else storePanel.open(id);}}/* stadium-shoprooms: Enter = the shop room */>Look inside</button>
  {open&&<StorePanel key={open} storeId={open} onClose={()=>storePanel.close()}/>}
 </>;
}

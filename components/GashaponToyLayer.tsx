'use client';
/**
 * Where the Toy Shelf and the 3D toy viewer appear (round 3A, Nov 8 2026): mounted once on the island (GashaponHud) and once in
 * the Arcade room. Both load only when first opened (lib/gashapon/gashaponBrowser.ts toyOverlay: openToyShelf / openToyViewer).
 */
import dynamic from 'next/dynamic';
import {retryImport} from '@/lib/retryImport';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import {toyOverlay,toyViewerHost,useToyOverlay,useToyViewerClaimed} from '@/lib/gashapon/gashaponBrowser';

/** Rooms R5: an in-page room (the Arcade over the island page) claims the shelf + viewer while it is the view, so the island's own
 *  layer (hidden under the room) does not open a second, invisible copy. */
let shelfClaims=0;const shelfSubs=new Set<()=>void>();
const claimShelf=()=>{shelfClaims++;shelfSubs.forEach(f=>f());return()=>{shelfClaims--;shelfSubs.forEach(f=>f());};};
const useShelfClaimed=()=>useSyncExternalStore(f=>{shelfSubs.add(f);return()=>{shelfSubs.delete(f);};},()=>shelfClaims>0,()=>false);
const Shelf=dynamic(()=>retryImport(()=>import('./GashaponToyShelf')),{ssr:false});
const Viewer=dynamic(()=>retryImport(()=>import('./GashaponToyViewer')),{ssr:false});
/** `nested`: the viewer only, inside a modal dialog (the backpack's Toys, Nov 9 2026); it claims the viewer while mounted. */
export default function GashaponToyLayer({nested=false,room=false}:{nested?:boolean;/** rooms R5: the in-page room's layer: shelf + viewer, portalled to body */room?:boolean}){
 const o=useToyOverlay(),claimed=useToyViewerClaimed(),shelfClaimed=useShelfClaimed(),mark=useRef<HTMLSpanElement>(null),[host,setHost]=useState<HTMLElement|null>(null);
 // Nested: portalled to the enclosing <dialog> itself, above the backpack's sticky chips and stacking contexts.
 useEffect(()=>{if(!nested)return;setHost(mark.current?.closest('dialog')??document.body);return toyViewerHost.claim();},[nested]);
 const viewer=o.toy?<Viewer key={o.toy} toyId={o.toy} source={o.source} onClose={toyOverlay.closeViewer}/>:null;
 useEffect(()=>{if(!room)return;const a=toyViewerHost.claim(),b=claimShelf();return()=>{a();b();};},[room]);
 if(room)return createPortal(<>{o.shelf&&<Shelf onClose={toyOverlay.closeShelf}/>}{viewer}</>,document.body);
 if(nested)return <><span ref={mark} hidden/>{viewer&&host?createPortal(viewer,host):null}</>;
 return <>
  {o.shelf&&!shelfClaimed&&<Shelf onClose={toyOverlay.closeShelf}/>}
  {!claimed&&viewer}
 </>;
}

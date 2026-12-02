'use client';
import {useEffect,useRef,useState,type ComponentType,type MutableRefObject,type RefObject} from 'react';
import {Vector3} from 'three';
import {createRoomHost,type RoomDef,type RoomHost} from '@/lib/rooms/roomHost';
import {shopRoomDef,proximityPick} from '@/lib/rooms/rooms';
import type {ShopRoomCtx,ShopRoomInstance} from '@/lib/rooms/shopRoomModule';
import {holdIslandCover} from '@/lib/videoPlayback';
import {SHOP_DOOR} from '@/lib/shop/shopDoors';
import {beacon} from '@/lib/loadBeacon';
import {retryImport} from '@/lib/retryImport';
import ShopDoorSlide from '../shop/ShopDoorSlide';
import type {ShopHostedProps} from '../shop/ShopRoom';
import type {RoomBridge} from './RoomLayer';
import styles from './RoomLayer.module.css';

/**
 * Rooms R4 (`room_inpage`, lib/rooms/roomSwitch.ts, allow-list id 'shop'): the Kit Shop's in-page layer, mounted by Town next to the
 * Konbini's RoomLayer and built the same way through the same host API (lib/rooms/roomHost.ts): a door tap (Town's shopOpen) becomes
 * a swap (prepared: the shop's own door slide ~0.15 s, then the room; not prepared: a progress ring at the door for up to 2 s, then a
 * compact loader; failure: onFallback = the old /shop navigation); the island is paused while inside (holdIslandCover, HUD hidden by
 * .room-inpage-inside) and resumes on Back with a short fade (no reload). Proximity: Town calls nearRef(x, z) from its frame; within
 * 35 m of the shop door the room prepares in idle slices (paused while blocked), released beyond 80 m or after 60 s hidden.
 * Own host instance (one prepared room per layer; the shop door is >= 150 m from either Konbini door so proximity never holds both;
 * a map / card jump to the shop releases a held Konbini first through its window.__rooms hook). Merge note: one shared host when the
 * layers are unified (museum branch).
 */
type View={kind:'idle'}|{kind:'ring';x:number;y:number}|{kind:'slow'}|{kind:'opening'}|{kind:'inside'}|{kind:'back'};
const RING_CAP_MS=2000,SWAP_MS=150,BACK_MS=320,HIDDEN_RELEASE_MS=60_000,NEAR_EVERY_MS=500;
const DOORS={shop:SHOP_DOOR} as const;
const prepOn=()=>{try{return new URLSearchParams(window.location.search).get('room_prep')!=='0';}catch{return true;}};
const reducedMotion=()=>{try{return matchMedia('(prefers-reduced-motion:reduce)').matches;}catch{return false;}};
type KonbiniHook={phase:string;release?:()=>void};
const releaseKonbini=()=>{try{const r=(window as unknown as {__rooms?:KonbiniHook}).__rooms;if(r&&r.phase!=='idle'&&r.phase!=='inside')r.release?.();}catch{/* no other layer */}};

export default function ShopRoomLayer({bridge,open,onFallback,onDone,nearRef}:{bridge:RefObject<RoomBridge|null>;open:boolean;
 onFallback:()=>void;onDone:()=>void;nearRef:MutableRefObject<((x:number,z:number)=>void)|null>}){
 const [view,setView]=useState<View>({kind:'idle'});const [progress,setProgress]=useState(0);
 const hostRef=useRef<RoomHost|null>(null),ui=useRef<ComponentType<ShopHostedProps>|null>(null),cover=useRef<(()=>void)|null>(null),rootRef=useRef<HTMLDivElement>(null);
 const host=()=>hostRef.current??(hostRef.current=createRoomHost({
  now:()=>performance.now(),blocked:()=>{try{return document.hidden||!!bridge.current?.blocked();}catch{return true;}},beacon,
  yieldTask:urgent=>new Promise<void>(res=>{const w=window as unknown as {requestIdleCallback?:(fn:()=>void,o:{timeout:number})=>number};if(!urgent&&w.requestIdleCallback)w.requestIdleCallback(()=>res(),{timeout:400});else setTimeout(res,urgent?0:40);}),
  onProgress:setProgress,
 }));
 /** The shop def + its UI chunk (both on demand; nothing at island load). */
 const def=(renderer:RoomBridge['renderer']):RoomDef<ShopRoomCtx>=>{const base=shopRoomDef(renderer);
  return {...base,load:()=>Promise.all([base.load(),ui.current?null:retryImport(()=>import('../shop/ShopRoom')).then(m=>{ui.current=m.ShopHosted;})]).then(([mod])=>mod)};};
 const town=()=>rootRef.current?.closest('.town-app');
 const pause=()=>{cover.current?.();cover.current=holdIslandCover();town()?.classList.add('room-inpage-inside');};
 const resume=()=>{town()?.classList.remove('room-inpage-inside');const c=cover.current;cover.current=null;c?.();};

 // The door tap (Town's shopOpen while the switch is on).
 useEffect(()=>{
  if(!open)return;const b=bridge.current;if(!b){onFallback();return;}
  let dead=false;const h=host(),d=def(b.renderer),ready=h.key===d.key&&h.phase==='prepared';
  let slow:ReturnType<typeof setTimeout>|undefined;
  if(!ready){releaseKonbini();const p=new Vector3(SHOP_DOOR.x,1.6,SHOP_DOOR.front).project(b.camera),w=window.innerWidth,hh=window.innerHeight;
   setProgress(0);setView({kind:'ring',x:Math.max(40,Math.min(w-40,(p.x*.5+.5)*w)),y:Math.max(60,Math.min(hh-60,(-p.y*.5+.5)*hh))});
   slow=setTimeout(()=>{if(!dead)setView(v=>v.kind==='ring'?{kind:'slow'}:v);},RING_CAP_MS);beacon(`room:cold shop ${h.phase}`.slice(0,72));}
  (async()=>{
   const ok=await h.prepare(d,true);clearTimeout(slow);if(dead)return;
   if(!ok){if(h.phase==='failed'){h.release('fallback');onFallback();}else{setView({kind:'idle'});onDone();}return;}
   setView({kind:'opening'});
   await new Promise(r=>setTimeout(r,reducedMotion()?40:SWAP_MS));if(dead)return;
   const r=await h.enter(d,pause);if(dead)return;
   if(r==='entered')setView({kind:'inside'});
   else if(r==='fallback'){resume();onFallback();}
   else{setView({kind:'idle'});onDone();}
  })();
  return()=>{dead=true;clearTimeout(slow);};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[open]);

 // Back: the island is controllable at the swap; the room UI unmount + Town's re-render wait two frames (the Konbini's rule).
 const back=()=>{const h=hostRef.current;if(!h)return;h.leave(resume);requestAnimationFrame(()=>requestAnimationFrame(()=>{onDone();setView({kind:'back'});setTimeout(()=>setView(v=>v.kind==='back'?{kind:'idle'}:v),reducedMotion()?40:BACK_MS);}));};

 // Proximity preparation + release (R3 groundwork, as the Konbini's).
 useEffect(()=>{
  if(!prepOn())return;let next=0,hiddenAt=0;
  nearRef.current=(x,z)=>{const t=performance.now();if(t<next)return;next=t+NEAR_EVERY_MS;
   const b=bridge.current,h=host();if(!b||h.phase==='inside'||h.entering||document.hidden)return;
   const held=h.key==='shop'?'shop' as const:null;
   const pick=proximityPick(x,z,held,DOORS);
   if(pick.release&&!pick.want){h.release('far');return;}
   if(pick.want&&(pick.want!==held||h.phase==='idle')&&!b.blocked())void h.prepare(def(b.renderer));};
  const vis=()=>{if(document.hidden){hiddenAt=performance.now();return;}const h=hostRef.current;if(h&&hiddenAt&&performance.now()-hiddenAt>HIDDEN_RELEASE_MS&&h.phase!=='inside')h.release('hidden');hiddenAt=0;};
  document.addEventListener('visibilitychange',vis);
  return()=>{nearRef.current=null;document.removeEventListener('visibilitychange',vis);};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 // Unmount (the island page closes): give the island back and free the room.
 useEffect(()=>()=>{const h=hostRef.current;if(h?.phase==='inside')h.leave(resume);h?.release('unmount');hostRef.current=null;},[]);// eslint-disable-line react-hooks/exhaustive-deps
 // Test / measurement hook (probes): the shop host's phase, key and build slices.
 const viewRef=useRef(view.kind);viewRef.current=view.kind;
 useEffect(()=>{const inst=()=>hostRef.current?.instance as ShopRoomInstance|null|undefined;
  (window as unknown as {__shopRoom?:unknown}).__shopRoom={get phase(){return hostRef.current?.phase??'idle';},get key(){return hostRef.current?.key??null;},get readyMs(){return hostRef.current?.readyMs??0;},get view(){return viewRef.current;},
   get bytes(){return inst()?.bytes?.()??0;},get buildMs(){return inst()?.buildMs??0;},get slices(){return inst()?.slices??0;},get longestSliceMs(){return inst()?.longestSliceMs??0;},
   counts:()=>inst()?.scene?.counts()??null,prepare:()=>{const b=bridge.current;return b?host().prepare(def(b.renderer)):Promise.resolve(false);},release:()=>hostRef.current?.release('test')};
  return()=>{delete (window as unknown as {__shopRoom?:unknown}).__shopRoom;};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);

 const inst=view.kind==='inside'?hostRef.current?.instance as ShopRoomInstance|null:null,Hosted=ui.current;
 return <div ref={rootRef} className={styles.layer} data-room-layer={view.kind} data-room-layer-shop="">
  {view.kind==='ring'&&<div className={styles.ring} style={{left:view.x,top:view.y,['--p' as string]:String(progress)}} role="status" aria-label="Opening the Kit Shop" data-room-ring=""><i/></div>}
  {view.kind==='slow'&&<div className={styles.loader} role="status" data-room-loader=""><i className={styles.ring} style={{['--p' as string]:String(progress)}}><i/></i><span>Opening the Kit Shop…</span></div>}
  {view.kind==='opening'&&<ShopDoorSlide mode="enter"/>}
  {view.kind==='inside'&&inst?.scene&&Hosted&&<Hosted scene={inst.scene} renderer={inst.renderer} onLeave={back} islandParty={bridge.current?.party??null}/>}
  {view.kind==='back'&&<div className={styles.back} aria-hidden="true"/>}
 </div>;
}

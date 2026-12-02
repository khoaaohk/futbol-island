'use client';
import {useEffect,useRef,useState,type ComponentType,type MutableRefObject,type RefObject} from 'react';
import {Vector3,type Camera,type WebGLRenderer} from 'three';
import {createRoomHost,type RoomDef,type RoomHost} from '@/lib/rooms/roomHost';
import {konbiniRoomDef,proximityPick} from '@/lib/rooms/rooms';
import type {KonbiniRoomCtx,KonbiniRoomInstance} from '@/lib/rooms/konbiniRoomModule';
import {holdIslandCover} from '@/lib/videoPlayback';
import {KONBINI_DOORS,type KonbiniDoor} from '@/lib/konbini/konbiniDoors';
import {beacon} from '@/lib/loadBeacon';
import {retryImport} from '@/lib/retryImport';
import KonbiniDoorSlide from '../KonbiniDoorSlide';
import type {KonbiniHostedProps} from '../KonbiniRoom';
import type {IslandPartyBridge} from '../party/useRoomParty';
import styles from './RoomLayer.module.css';

/**
 * Rooms R2 (`room_inpage`, lib/rooms/roomSwitch.ts): the in-page room layer mounted by Town. It owns the page's one room host
 * (lib/rooms/roomHost.ts), turns a door tap into a swap (prepared: the Konbini's own door slide, ~0.25 s, then the room; not
 * prepared: a small progress ring at the door for up to 2 s, then a compact loader; failure: onFallback = the old page navigation),
 * pauses the island while inside (holdIslandCover: no island frames, world sound paused; the island's HUD hidden by a class on
 * .town-app) and resumes it on Back with a short fade (no reload, no IslandReturnLoading).
 * R3 groundwork: Town calls nearRef(x, z) from its frame; within 35 m of a Konbini door the room is prepared in idle slices (paused
 * while blocked: before frame 0, a match / lesson, the train), released beyond 80 m or after the tab is hidden 60 s. `&room_prep=0`
 * turns the proximity part off (cold-entry measurements).
 */
export type RoomBridge={renderer:WebGLRenderer;camera:Camera;party:IslandPartyBridge|null;blocked():boolean};
type View={kind:'idle'}|{kind:'ring';x:number;y:number}|{kind:'slow'}|{kind:'opening';door:KonbiniDoor}|{kind:'inside';door:KonbiniDoor}|{kind:'back'};
const RING_CAP_MS=2000,SWAP_MS=150,BACK_MS=320,HIDDEN_RELEASE_MS=60_000,NEAR_EVERY_MS=500;
const prepOn=()=>{try{return new URLSearchParams(window.location.search).get('room_prep')!=='0';}catch{return true;}};
const reducedMotion=()=>{try{return matchMedia('(prefers-reduced-motion:reduce)').matches;}catch{return false;}};

export default function RoomLayer({bridge,door,onFallback,onDone,nearRef}:{bridge:RefObject<RoomBridge|null>;door:KonbiniDoor|null;
 onFallback:(door:KonbiniDoor)=>void;onDone:()=>void;nearRef:MutableRefObject<((x:number,z:number)=>void)|null>}){
 const [view,setView]=useState<View>({kind:'idle'});const [progress,setProgress]=useState(0);
 const hostRef=useRef<RoomHost|null>(null),ui=useRef<ComponentType<KonbiniHostedProps>|null>(null),cover=useRef<(()=>void)|null>(null),
  rootRef=useRef<HTMLDivElement>(null),heldDoor=useRef<KonbiniDoor|null>(null);
 const host=()=>hostRef.current??(hostRef.current=createRoomHost({
  now:()=>performance.now(),blocked:()=>{try{return document.hidden||!!bridge.current?.blocked();}catch{return true;}},beacon,
  yieldTask:urgent=>new Promise<void>(res=>{const w=window as unknown as {requestIdleCallback?:(fn:()=>void,o:{timeout:number})=>number};if(!urgent&&w.requestIdleCallback)w.requestIdleCallback(()=>res(),{timeout:400});else setTimeout(res,urgent?0:40);}),
  onProgress:setProgress,
 }));
 /** The Konbini def + its UI chunk (both on demand; nothing at island load). */
 const def=(d:KonbiniDoor,renderer:WebGLRenderer):RoomDef<KonbiniRoomCtx>=>{const base=konbiniRoomDef(d,renderer);
  return {...base,load:()=>Promise.all([base.load(),ui.current?null:retryImport(()=>import('../KonbiniRoom')).then(m=>{ui.current=m.KonbiniHosted;})]).then(([mod])=>mod)};};
 const town=()=>rootRef.current?.closest('.town-app');
 const pause=()=>{cover.current?.();cover.current=holdIslandCover();town()?.classList.add('room-inpage-inside');};
 const resume=()=>{town()?.classList.remove('room-inpage-inside');const c=cover.current;cover.current=null;c?.();};

 // The door tap (Town's konbiniDoor while the switch is on).
 useEffect(()=>{
  if(!door)return;const b=bridge.current;if(!b){onFallback(door);return;}
  let dead=false;const h=host(),d=def(door,b.renderer),ready=h.key===d.key&&h.phase==='prepared';
  let slow:ReturnType<typeof setTimeout>|undefined;
  if(!ready){const p=new Vector3(KONBINI_DOORS[door].x,1.3,KONBINI_DOORS[door].front).project(b.camera),w=window.innerWidth,hh=window.innerHeight;
   setProgress(0);setView({kind:'ring',x:Math.max(40,Math.min(w-40,(p.x*.5+.5)*w)),y:Math.max(60,Math.min(hh-60,(-p.y*.5+.5)*hh))});
   slow=setTimeout(()=>{if(!dead)setView(v=>v.kind==='ring'?{kind:'slow'}:v);},RING_CAP_MS);beacon(`room:cold ${door} ${h.phase}`.slice(0,72));}
  (async()=>{
   const ok=await h.prepare(d,true);clearTimeout(slow);if(dead)return;
   if(!ok){if(h.phase==='failed'){h.release('fallback');onFallback(door);}else{setView({kind:'idle'});onDone();}return;}
   setView({kind:'opening',door});
   await new Promise(r=>setTimeout(r,reducedMotion()?40:SWAP_MS));if(dead)return;
   const r=await h.enter(d,pause);if(dead)return;
   if(r==='entered'){heldDoor.current=door;setView({kind:'inside',door});}
   else if(r==='fallback'){resume();onFallback(door);}
   else{setView({kind:'idle'});onDone();}
  })();
  return()=>{dead=true;clearTimeout(slow);};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[door]);

 // The island is controllable at the swap (onDone clears Town's konbiniDoor = island keys back); the fade over it is visual only.
 // The room UI unmount + Town's re-render wait two frames, so the island's first frame after the pause is not queued behind them.
 const back=()=>{const h=hostRef.current;if(!h)return;h.leave(resume);requestAnimationFrame(()=>requestAnimationFrame(()=>{onDone();setView({kind:'back'});setTimeout(()=>setView(v=>v.kind==='back'?{kind:'idle'}:v),reducedMotion()?40:BACK_MS);}));};

 // R3 groundwork: proximity preparation + release (one room held).
 useEffect(()=>{
  if(!prepOn())return;let next=0,hiddenAt=0;
  nearRef.current=(x,z)=>{const t=performance.now();if(t<next)return;next=t+NEAR_EVERY_MS;
   const b=bridge.current,h=host();if(!b||h.phase==='inside'||h.entering||document.hidden)return;
   const held=h.key?.startsWith('konbini:')?(h.key.slice(8) as KonbiniDoor):null;
   const pick=proximityPick(x,z,held,KONBINI_DOORS);
   if(pick.release&&!pick.want){h.release('far');heldDoor.current=null;return;}
   if(pick.want&&(pick.want!==held||h.phase==='idle')&&!b.blocked())void h.prepare(def(pick.want,b.renderer));};
  const vis=()=>{if(document.hidden){hiddenAt=performance.now();return;}const h=hostRef.current;if(h&&hiddenAt&&performance.now()-hiddenAt>HIDDEN_RELEASE_MS&&h.phase!=='inside')h.release('hidden');hiddenAt=0;};
  document.addEventListener('visibilitychange',vis);
  return()=>{nearRef.current=null;document.removeEventListener('visibilitychange',vis);};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 // Unmount (the island page closes): give the island back and free the room.
 useEffect(()=>()=>{const h=hostRef.current;if(h?.phase==='inside')h.leave(resume);h?.release('unmount');hostRef.current=null;},[]);// eslint-disable-line react-hooks/exhaustive-deps
 // Test / measurement hook (scripts + rooms-trip probes): the host's phase and the held key.
 useEffect(()=>{(window as unknown as {__rooms?:unknown}).__rooms={get phase(){return hostRef.current?.phase??'idle';},get key(){return hostRef.current?.key??null;},get readyMs(){return hostRef.current?.readyMs??0;},get view(){return viewRef.current;},
  get bytes(){return hostRef.current?.instance?.bytes?.()??0;},get buildMs(){return (hostRef.current?.instance as KonbiniRoomInstance|null)?.buildMs??0;},prepare:(d:KonbiniDoor)=>{const b=bridge.current;return b?host().prepare(def(d,b.renderer)):Promise.resolve(false);},release:()=>hostRef.current?.release('test')};
  return()=>{delete (window as unknown as {__rooms?:unknown}).__rooms;};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 const viewRef=useRef(view.kind);viewRef.current=view.kind;

 const inst=view.kind==='inside'?hostRef.current?.instance as KonbiniRoomInstance|null:null,Hosted=ui.current;
 return <div ref={rootRef} className={styles.layer} data-room-layer={view.kind}>
  {view.kind==='ring'&&<div className={styles.ring} style={{left:view.x,top:view.y,['--p' as string]:String(progress)}} role="status" aria-label="Opening the Konbini" data-room-ring=""><i/></div>}
  {view.kind==='slow'&&<div className={styles.loader} role="status" data-room-loader=""><i className={styles.ring} style={{['--p' as string]:String(progress)}}><i/></i><span>Opening the Konbini…</span></div>}
  {view.kind==='opening'&&<KonbiniDoorSlide mode="enter"/>}
  {view.kind==='inside'&&inst?.scene&&Hosted&&<Hosted door={view.door} scene={inst.scene} onLeave={back} islandParty={bridge.current?.party??null}/>}
  {view.kind==='back'&&<div className={styles.back} aria-hidden="true"/>}
 </div>;
}

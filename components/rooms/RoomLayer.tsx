'use client';
import {useEffect,useRef,useState,type ComponentType,type MutableRefObject,type RefObject} from 'react';
import {Vector3,type Camera,type WebGLRenderer} from 'three';
import {createRoomHost,type RoomDef,type RoomHost,type RoomPhase} from '@/lib/rooms/roomHost';
import type {RoomPlugin,RoomUiProps} from './roomPlugins';
import {konbiniRoomDef,proximityPick,roomNow,ROOM_NOW_MS,ROOM_PASS_MS} from '@/lib/rooms/rooms';import {conductor} from '@/lib/conductor';import {roomDraws} from '@/lib/rooms/roomSliceBusy';import {roomEnding} from '@/lib/rooms/roomEnd';
import type {KonbiniRoomCtx,KonbiniRoomInstance} from '@/lib/rooms/konbiniRoomModule';
import {holdIslandCover} from '@/lib/videoPlayback';
import {KONBINI_DOORS,type KonbiniDoor} from '@/lib/konbini/konbiniDoors';
import {beacon} from '@/lib/loadBeacon';import {lagOn} from '@/lib/lagSwitches';import {load2On} from '@/lib/graphics/load2';import {loadWarmFor} from '@/lib/graphics/loadWarm';import {roomWarmNext,roomWarmHolds} from '@/lib/rooms/roomWarm';
import {retryImport} from '@/lib/retryImport';
import RoomDoor from './RoomDoor';
import {doorEnter,doorLeave,doorSpot,type DoorPhase,type DoorView} from './doorLight';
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
 * rooms-door (Dec 2, owner: one door effect like the Konbini's for every room, no loading screens): every enter / leave / not-ready /
 * game hand-off draws the ONE door light (RoomDoor.tsx, doorLight.ts) from the door's screen spot; the rooms' own slides and fades are
 * off in-page.
 * rooms-all (Dec 1): the page's ONLY room host: the Konbini (2 doors) built in, the History Museum and the Kit Shop as plugins
 * (museumPlugin.tsx, shopPlugin.tsx), the arcade next. One door map, one held room: preparing / tapping any room releases the held one
 * (roomHost.prepare 'switch'), so a map / teleport jump to a door never holds two. No other layer may call createRoomHost.
 */
export type RoomBridge={renderer:WebGLRenderer;camera:Camera;party:IslandPartyBridge|null;blocked():boolean};
type View={kind:'idle'}|{kind:'ring';x:number;y:number;label?:string}|{kind:'slow';label?:string}|{kind:'opening';door:KonbiniDoor}|{kind:'inside';door:KonbiniDoor}|{kind:'back'}
 // R4 plugin rooms (roomPlugins.ts): the door slide during the swap, then inside (the pre-mounted UI shown)
 |{kind:'p-opening';room:string}|{kind:'p-inside';room:string};
const RING_CAP_MS=2000,DEPART_SAFETY_MS=10_000,BACK_MS=320,HIDDEN_RELEASE_MS=60_000,NEAR_EVERY_MS=500,/** while the player flies past: the room begins as soon as they brake or come down */NEAR_PASS_MS=100;
const prepOn=()=>{try{return new URLSearchParams(window.location.search).get('room_prep')!=='0';}catch{return true;}};
const reducedMotion=()=>{try{return matchMedia('(prefers-reduced-motion:reduce)').matches;}catch{return false;}};

export default function RoomLayer({bridge,door,onFallback,onDone,nearRef,konbini=true,plugins,request=null,onRequestFallback,onRequestDone}:{bridge:RefObject<RoomBridge|null>;door:KonbiniDoor|null;
 onFallback:(door:KonbiniDoor)=>void;onDone:()=>void;nearRef:MutableRefObject<((x:number,z:number,/** up in the air */air?:boolean)=>void)|null>;
 /** R4: false = the Konbini keeps its page (room_inpage names other rooms only): no Konbini proximity preparation. */konbini?:boolean;
 /** R4: further in-page rooms (roomPlugins.ts); `request` = a door tap on one of them (Town's museumOpen, ...). */plugins?:readonly RoomPlugin[];
 request?:{room:string;door?:string}|null;onRequestFallback?:(room:string)=>void;onRequestDone?:()=>void}){
 const [view,setView]=useState<View>({kind:'idle'});const [progress,setProgress]=useState(0);
 const hostRef=useRef<RoomHost|null>(null),ui=useRef<ComponentType<KonbiniHostedProps>|null>(null),cover=useRef<(()=>void)|null>(null),
  rootRef=useRef<HTMLDivElement>(null),heldDoor=useRef<KonbiniDoor|null>(null);
 // R4: the host phase as state (the plugin UI is pre-mounted while prepared), the loaded plugin UIs, a visit counter (fresh hidden UI
 // after each Back) and who Back reports to.
 const [hostPhase,setHostPhase]=useState<{p:RoomPhase;key:string|null}>({p:'idle',key:null}),[visit,setVisit]=useState(0);
 const plugUi=useRef(new Map<string,ComponentType<RoomUiProps>>()),backTo=useRef<()=>void>(onDone);
 /** A preparation may not go on now (a ride, a lesson, a dive): it looks four times a second, not in every picture. */
 const waits=()=>{try{return document.hidden||!!bridge.current?.blocked();}catch{return true;}};
 /** What a turn of the conductor gave (ms); a room is wanted; it is wanted now (ms a picture, 0 = it can wait). */
 const turnMs=useRef(4),doorWant=useRef(false),doorNow=useRef(0),doorWas=useRef<{key:string;d:number;t:number}|null>(null);
 const host=()=>hostRef.current??(hostRef.current=createRoomHost({
  now:()=>performance.now(),blocked:waits,beacon,
  yieldTask:urgent=>new Promise<void>(res=>{const w=window as unknown as {requestIdleCallback?:(fn:()=>void,o:{timeout:number})=>number};if(urgent)setTimeout(res,0);else if(waits())setTimeout(res,250);else if(conductor.on)void conductor.turn('room',{rank:doorWant.current?1:5,now:()=>doorNow.current,draws:roomDraws}).then(ms=>{turnMs.current=Math.max(ms,1);res();});else if(w.requestIdleCallback)w.requestIdleCallback(()=>res(),{timeout:400});else setTimeout(res,40);}),
  /* calm-start (lib/conductor.ts): small pieces in calm pictures, longer ones when the player is at the door or on the way to it */...(conductor.on?{sliceMs:()=>turnMs.current,ending:roomEnding}:{}),
  onProgress:setProgress,onPhase:(p,key)=>setHostPhase({p,key}),
 }));
 /** The Konbini def + its UI chunk (both on demand; nothing at island load). */
 const def=(d:KonbiniDoor,renderer:WebGLRenderer):RoomDef<KonbiniRoomCtx>=>{const base=konbiniRoomDef(d,renderer);
  return {...base,load:()=>Promise.all([base.load(),ui.current?null:retryImport(()=>import('../KonbiniRoom')).then(m=>{ui.current=m.KonbiniHosted;})]).then(([mod])=>mod)};};
 /** R4: a plugin room's def + its UI chunk; any held room by its host key (proximity). */
 const pdef=(pl:RoomPlugin,d:string,renderer:WebGLRenderer):RoomDef<unknown>=>{const base=pl.def(d,renderer);
  return {...base,load:()=>Promise.all([base.load(),plugUi.current.has(pl.id)?null:pl.loadUi().then(u=>{plugUi.current.set(pl.id,u);})]).then(([mod])=>mod)};};
 const defByKey=(key:string,renderer:WebGLRenderer):RoomDef<unknown>|null=>{const [id,d]=key.split(':');if(id==='konbini')return def(d as KonbiniDoor,renderer) as RoomDef<unknown>;
  const pl=plugins?.find(x=>x.id===id);return pl?pdef(pl,d,renderer):null;};
 const town=()=>rootRef.current?.closest('.town-app');
 const pause=()=>{cover.current?.();cover.current=holdIslandCover();town()?.classList.add('room-inpage-inside');};
 const resume=()=>{town()?.classList.remove('room-inpage-inside');const c=cover.current;cover.current=null;c?.();};
 // rooms-door: the one door light. Each run owns its phases (`set(null)` clears only its own run), logged for the probes / tests.
 const [dv,setDv]=useState<DoorView|null>(null);const doorN=useRef(0),doorLog=useRef<string[]>([]),leaving=useRef(false);
 const doorSet=(room:string,at:{x:number;y:number})=>{let mine=-1;return (phase:DoorPhase|null)=>{doorLog.current.push(`${room}:${phase??'gone'}`);if(doorLog.current.length>80)doorLog.current.shift();
  if(!phase){const m=mine;setDv(v=>v&&v.n===m?null:v);return;}const n=mine=++doorN.current;setDv(v=>({phase,x:at.x,y:at.y,room,n,from:v?.phase}));
  if(phase==='depart')setTimeout(()=>setDv(v=>v&&v.n===n?null:v),DEPART_SAFETY_MS);};};// depart: the page normally goes first
 const spot=(x:number,z:number)=>{const b=bridge.current,w=window.innerWidth,hh=window.innerHeight;if(!b)return {x:w/2,y:hh*.55};const p=new Vector3(x,1.3,z).project(b.camera);return doorSpot(p.x,p.y,w,hh);};
 const keySpot=(key:string|null)=>{const [id,d]=(key??'').split(':');const at=id==='konbini'?KONBINI_DOORS[d as KonbiniDoor]:plugins?.find(x=>x.id===id)?.doors[d];return at?spot(at.x,at.front):spot(NaN,NaN);};
 const wait=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms)),frames=()=>new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));

 // The door tap (Town's konbiniDoor while the switch is on).
 useEffect(()=>{
  if(!door)return;const b=bridge.current;if(!b){onFallback(door);return;}
  let dead=false;const h=host(),d=def(door,b.renderer);if(h.key===d.key&&h.phase==='prepared'&&h.instance?.stale?.())h.release('stale');// R4: dressed for an old outfit / time
  const ready=h.key===d.key&&h.phase==='prepared';backTo.current=onDone;
  let slow:ReturnType<typeof setTimeout>|undefined;
  const at=spot(KONBINI_DOORS[door].x,KONBINI_DOORS[door].front),set=doorSet('konbini',at);
  if(!ready){setProgress(0);setView({kind:'ring',x:at.x,y:at.y});set('hold');// the door opens partway, the ring on it
   slow=setTimeout(()=>{if(!dead)setView(v=>v.kind==='ring'?{kind:'slow'}:v);},RING_CAP_MS);beacon(`room:cold ${door} ${h.phase}`.slice(0,72));}
  (async()=>{
   const ok=await h.prepare(d,true);clearTimeout(slow);if(dead)return;
   if(!ok){if(h.phase==='failed'){h.release('fallback');set('depart');onFallback(door);}else{set(null);setView({kind:'idle'});onDone();}return;}
   setView({kind:'opening',door});let r='ignored';
   // door-open (light over the island) -> swap under full light -> door-clear (the light lifts off the room)
   const inside=await doorEnter({set,wait,frames,reduced:reducedMotion(),held:!ready,dead:()=>dead,swap:async()=>{r=await h.enter(d,pause);if(dead||r!=='entered')return false;heldDoor.current=door;setView({kind:'inside',door});pushRoomEntry();return true;}});
   if(dead||inside)return;
   if(r==='fallback'){resume();set('depart');onFallback(door);}
   else{set(null);setView({kind:'idle'});onDone();}
  })();
  return()=>{dead=true;clearTimeout(slow);if(!leaving.current)set(null);};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[door]);

 // R4: a door tap on a plugin room (the same flow: prepared -> its door slide + swap; else the ring, the loader; failure -> its page).
 const reqKey=request?`${request.room}:${request.door??''}`:'';
 useEffect(()=>{
  if(!request)return;const pl=plugins?.find(x=>x.id===request.room),b=bridge.current;if(!pl||!b){onRequestFallback?.(request.room);return;}
  const pd=request.door??Object.keys(pl.doors)[0],at=pl.doors[pd];let dead=false;const h=host(),d=pdef(pl,pd,b.renderer);
  if(h.key===d.key&&h.phase==='prepared'&&h.instance?.stale?.())h.release('stale');
  const ready=h.key===d.key&&h.phase==='prepared',label=`Opening ${pl.label}`;backTo.current=onRequestDone??onDone;
  let slow:ReturnType<typeof setTimeout>|undefined;
  const ds=spot(at.x,at.front),set=doorSet(pl.id,ds);
  if(!ready){setProgress(0);setView({kind:'ring',label,x:ds.x,y:ds.y});set('hold');
   slow=setTimeout(()=>{if(!dead)setView(v=>v.kind==='ring'?{kind:'slow',label}:v);},RING_CAP_MS);beacon(`room:cold ${pl.id} ${h.phase}`.slice(0,72));}
  (async()=>{
   const ok=await h.prepare(d,true);clearTimeout(slow);if(dead)return;
   if(!ok){if(h.phase==='failed'){h.release('fallback');set('depart');setView({kind:'idle'});onRequestFallback?.(pl.id);}else{set(null);setView({kind:'idle'});backTo.current();}return;}
   setView({kind:'p-opening',room:pl.id});let r='ignored';
   const inside=await doorEnter({set,wait,frames,reduced:reducedMotion(),held:!ready,dead:()=>dead,swap:async()=>{r=await h.enter(d,pause);if(dead||r!=='entered')return false;setView({kind:'p-inside',room:pl.id});pushRoomEntry();return true;}});
   if(dead||inside)return;
   if(r==='fallback'){resume();set('depart');setView({kind:'idle'});onRequestFallback?.(pl.id);}
   else{set(null);setView({kind:'idle'});backTo.current();}
  })();
  return()=>{dead=true;clearTimeout(slow);if(!leaving.current)set(null);};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[reqKey]);

 // The island is controllable at the swap (onDone clears Town's konbiniDoor = island keys back); the fade over it is visual only.
 // The room UI unmount + Town's re-render wait two frames, so the island's first frame after the pause is not queued behind them.
 // rooms-door: door-close (the light gathers over the room from the island door's spot) -> swap -> door-clear (the light narrows into the
 // door where the player stands). The rooms hand over at once in-page (their own leave slides are off), so this is the whole leave.
 const back=()=>{const h=hostRef.current;if(!h||leaving.current)return;leaving.current=true;const set=doorSet((h.key??'konbini').split(':')[0],keySpot(h.key));
  void doorLeave({set,wait,reduced:reducedMotion(),swap:()=>new Promise<void>(done=>{/* rc-on: consume the room's history entry (no-op after a browser / swipe Back popped it) */popRoomEntry();h.leave(resume);requestAnimationFrame(()=>requestAnimationFrame(()=>{backTo.current();setView({kind:'back'});setTimeout(()=>setView(v=>v.kind==='back'?{kind:'idle'}:v),reducedMotion()?40:BACK_MS);done();
  // R4: a fresh hidden plugin UI for the next visit, mounted when the island is idle again (not during the return)
  setTimeout(()=>{const w=window as unknown as {requestIdleCallback?:(fn:()=>void,o:{timeout:number})=>number};if(w.requestIdleCallback)w.requestIdleCallback(()=>setVisit(n=>n+1),{timeout:2000});else setVisit(n=>n+1);},1000);}));})}).finally(()=>{leaving.current=false;});};
 // rooms-door: a room hands the player to a real page (an arcade cabinet's game): the light gathers and stays until the page goes.
 const depart=()=>{const h=hostRef.current;doorSet((h?.key??'arcade').split(':')[0],{x:window.innerWidth/2,y:window.innerHeight*.55})('depart');};
 // A page restored from the back-forward cache must not keep a departure light.
 useEffect(()=>{const show=(e:PageTransitionEvent)=>{if(e.persisted)setDv(null);};window.addEventListener('pageshow',show);return()=>window.removeEventListener('pageshow',show);},[]);

 // rc-on (Dec 2 2026, owner: "when leaving the konbini, it gets stuck at the blue loading screen"): a room entered in-page pushes ONE
 // history entry (same URL; Next's patched pushState copies its router state, so popping back to the island entry is a same-URL
 // restore, no reload). The browser / swipe Back inside the room pops it = leave the room through the in-page swap (never leave the
 // page, never reload the island). Leaving any other way (Back button, door, Done) consumes the entry with history.back() so the
 // island's Back stays where it was.
 const roomHist=useRef({pushed:false,selfPop:false}),backRef=useRef<()=>void>(()=>{});
 backRef.current=back;
 const pushRoomEntry=()=>{const r=roomHist.current;if(r.pushed)return;try{window.history.pushState({...(window.history.state??{}),fiRoom:1},'');r.pushed=true;/* keeps the island back-guard key (lib/town/backCloses): a pop landing here from an in-page game's entry is not chained further back */beacon('room:hist push');}catch{/* no history: the room still works */}};
 const popRoomEntry=()=>{const r=roomHist.current;if(!r.pushed)return;r.pushed=false;try{if((window.history.state as {fiRoom?:number}|null)?.fiRoom===1){r.selfPop=true;window.history.back();}}catch{r.selfPop=false;}};
 useEffect(()=>{const on=()=>{const r=roomHist.current;if(r.selfPop){r.selfPop=false;return;}
   if(!r.pushed)return;if((window.history.state as {fiRoom?:number}|null)?.fiRoom===1)return;r.pushed=false;beacon('room:hist back');
   const h=hostRef.current;if(h?.phase==='inside')backRef.current();};
  window.addEventListener('popstate',on);return()=>window.removeEventListener('popstate',on);},[]);
 // R3 groundwork: proximity preparation + release (one room held).
 useEffect(()=>{
  if(!prepOn())return;let next=0,hiddenAt=0,startAt=-1,warming:string|null=null;const warmOn=lagOn('warmmiss')||load2On('b'),warmDone=new Set<string>();
  let at:{x:number;z:number;t:number}|null=null;
  nearRef.current=(x,z,air)=>{const t=performance.now();if(t<next)return;next=t+NEAR_EVERY_MS;if(startAt<0)startAt=t;
   const passing=conductor.on&&!!air&&!!at&&Math.hypot(x-at.x,z-at.z)/Math.max(.1,(t-at.t)/1000)>ROOM_PASS_MS;at={x,z,t};if(passing)next=t+NEAR_PASS_MS;
   const b=bridge.current,h=host();if(!b||h.phase==='inside'||h.entering||document.hidden)return;
   // every in-page door by host key (R4: the Konbini's two + each plugin's), one room held
   const doors:Record<string,{x:number;front:number}>={};if(konbini)for(const d of Object.keys(KONBINI_DOORS) as KonbiniDoor[])doors[`konbini:${d}`]=KONBINI_DOORS[d];
   for(const pl of plugins??[])for(const d of Object.keys(pl.doors))doors[`${pl.id}:${d}`]=pl.doors[d];
   const held=h.key&&doors[h.key]?h.key:null;
   // R4: the held room was dressed for another outfit / time of day (or the museum's cases changed): build it again in the background
   if(held&&h.phase==='prepared'&&h.instance?.stale?.()){h.release('stale');return;}
   const pick=proximityPick(x,z,held,doors,passing);
   if(conductor.on){const w=pick.want,p=w?doors[w]:null,d=p?Math.hypot(p.x-x,p.front-z):0,was=doorWas.current;doorWant.current=!!w;doorNow.current=w&&!passing&&roomNow(d,was&&was.key===w?(was.d-d)/Math.max(.1,(t-was.t)/1000):0)?ROOM_NOW_MS:0;conductor.rush=doorNow.current>0;doorWas.current=w?{key:w,d,t}:null;
    if(conductor.quiet&&!doorNow.current)return;/* the first seconds after control: only the room the player walks up to */}
   // lag_warmmiss (lib/rooms/roomWarm.ts): the background room warm's own preparation is not released as 'far'
   if(roomWarmHolds(warming,h.key,h.phase,pick.want))return;
   if(pick.release&&!pick.want){h.release('far');heldDoor.current=null;return;}
   if(warmOn&&!warming){let lwp=0;try{lwp=loadWarmFor(b.renderer)?.pending()??0;}catch{lwp=0;}
    const k=roomWarmNext({on:true,sinceStartMs:t-startAt,lwPending:lwp,phase:h.phase,want:pick.want,blocked:b.blocked(),done:warmDone});
    const d=k&&doors[k]?defByKey(k,b.renderer):null;
    if(k){warmDone.add(k);if(d){warming=k;beacon(`room:warm ${k}`);void h.prepare(d).finally(()=>{if(warming===k)warming=null;});return;}}}
   if(pick.want&&(pick.want!==held||h.phase==='idle')&&!b.blocked()){const d=defByKey(pick.want,b.renderer);if(d)void h.prepare(d);}};
  const vis=()=>{if(document.hidden){hiddenAt=performance.now();return;}const h=hostRef.current;if(h&&hiddenAt&&performance.now()-hiddenAt>HIDDEN_RELEASE_MS&&h.phase!=='inside')h.release('hidden');hiddenAt=0;};
  document.addEventListener('visibilitychange',vis);
  return()=>{nearRef.current=null;document.removeEventListener('visibilitychange',vis);};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 // Unmount (the island page closes): give the island back and free the room.
 useEffect(()=>()=>{const h=hostRef.current;if(h?.phase==='inside')h.leave(resume);h?.release('unmount');hostRef.current=null;},[]);// eslint-disable-line react-hooks/exhaustive-deps
 // Test / measurement hook (scripts + rooms-trip probes): the host's phase and the held key.
 useEffect(()=>{(window as unknown as {__rooms?:unknown}).__rooms={get phase(){return hostRef.current?.phase??'idle';},get key(){return hostRef.current?.key??null;},get readyMs(){return hostRef.current?.readyMs??0;},get view(){return viewRef.current;},
  get bytes(){return hostRef.current?.instance?.bytes?.()??0;},get buildMs(){return (hostRef.current?.instance as KonbiniRoomInstance|null)?.buildMs??0;},get slices(){return (hostRef.current?.instance as {slices?:number}|null)?.slices??0;},get maxSliceMs(){return (hostRef.current?.instance as {maxSliceMs?:number;longestSliceMs?:number}|null)?.maxSliceMs??(hostRef.current?.instance as {longestSliceMs?:number}|null)?.longestSliceMs??0;},prepare:(d:KonbiniDoor)=>{const b=bridge.current;return b?host().prepare(def(d,b.renderer)):Promise.resolve(false);},release:()=>hostRef.current?.release('test'),
  // R4: prepare any room by host key ('museum:main'), the held instance (slices / stale readouts), its stale check
  prepareKey:(key:string)=>{const b=bridge.current,d=b?defByKey(key,b.renderer):null;return d?host().prepare(d):Promise.resolve(false);},get instance(){return hostRef.current?.instance??null;},stale:()=>!!hostRef.current?.instance?.stale?.(),
  // rooms-door: the door light's phase now and its log (`<room>:<phase>`, `gone` = cleared), in order
  get door(){return doorRef.current;},get doorLog(){return doorLog.current.slice();}};
  return()=>{delete (window as unknown as {__rooms?:unknown}).__rooms;};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 const viewRef=useRef(view.kind);viewRef.current=view.kind;const doorRef=useRef<string|null>(null);doorRef.current=dv?.phase??null;

 const inst=view.kind==='inside'?hostRef.current?.instance as KonbiniRoomInstance|null:null,Hosted=ui.current;
 return <div ref={rootRef} className={styles.layer} data-room-layer={view.kind}>
  {view.kind==='ring'&&<div className={styles.ring} style={{left:view.x,top:view.y,['--p' as string]:String(progress)}} role="status" aria-label={view.label??'Opening the Konbini'} data-room-ring=""><i/></div>}
  {view.kind==='slow'&&<div className={styles.loader} role="status" data-room-loader=""><i className={styles.ring} style={{['--p' as string]:String(progress)}}><i/></i><span>{view.label??'Opening the Konbini'}…</span></div>}
  {view.kind==='inside'&&inst?.scene&&Hosted&&<Hosted door={view.door} scene={inst.scene} onLeave={back} islandParty={bridge.current?.party??null}/>}
  {dv&&<RoomDoor key={dv.n} view={dv} from={dv.from}/>}
  {(()=>{// R4: the plugin room's UI, pre-mounted HIDDEN while prepared (no visit effects), shown + active at the swap
   const k=hostPhase.key,pl=k?plugins?.find(x=>k.startsWith(`${x.id}:`)):null,Ui=pl?plugUi.current.get(pl.id):null,inst=hostRef.current?.instance,b=bridge.current;
   if(!pl||!Ui||!inst||!b||(hostPhase.p!=='prepared'&&hostPhase.p!=='inside'))return null;const inside=view.kind==='p-inside'&&view.room===pl.id;
   return <div key={`${k}#${visit}`} hidden={!inside} className={styles.premount} data-room-premount={inside?'inside':'standby'}><Ui instance={inst} active={inside} onLeave={back} onDepart={depart} islandParty={b.party??null} renderer={b.renderer}/></div>;})()}
 </div>;
}

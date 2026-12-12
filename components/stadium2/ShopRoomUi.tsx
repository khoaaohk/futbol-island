'use client';
import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import dynamic from 'next/dynamic';
import {retryImport} from '@/lib/retryImport';
import {NavigationButton} from '../DoneButton';
import StorePanel from './StorePanel';
import {storeDoor} from '@/lib/town/stadium2/storePanelState';
import {paintJoystick} from '@/lib/town/joystickFeedback';
import {stickInput,stickTravel} from '@/lib/town/floatingStick';
import {useJoystickBounds} from '@/lib/town/useJoystickBounds';
import type {RoomUiProps} from '../rooms/roomPlugins';
import type {S2ShopRoomInstance} from '@/lib/rooms/stadium2/shopRoomModule';
import type {ShopRoomNear,ShopRoomScene} from '@/lib/rooms/stadium2/shopRoomScene';
import styles from './ShopRoomUi.module.css';
const NpcConversation=dynamic(()=>retryImport(()=>import('../NpcConversation')),{ssr:false});
/**
 * stadium-shoprooms (Dec 11 2026): the in-room UI of the stadium's Club Shop / Matchday Store (a plugin of the page's ONE RoomLayer,
 * pre-mounted hidden while the room is prepared, shown + `active` at the swap). The Kit Shop room's controls: Exit (top right), the
 * floating stick, keys, tap-to-walk; the prompt pill over the display / the keeper you stand at: "Look" opens the EXISTING view-only
 * item panel (components/stadium2/StorePanel.tsx) on that item, "Talk to <name>" the island's conversation sheet. Nothing to pay,
 * no links. Walking out through the door or Exit returns you to the shopfront on the forecourt.
 */
export function S2ShopRoomUi(p:RoomUiProps){const inst=p.instance as S2ShopRoomInstance,scene=inst.scene;return scene?<Interior scene={scene} store={inst.store} active={p.active} onLeave={p.onLeave}/>:null;}
export default S2ShopRoomUi;

function Interior({scene,store,active,onLeave}:{scene:ShopRoomScene;store:string;active:boolean;onLeave:()=>void}){
 const L=scene.layout,keeper=scene.keeper;
 const [near,setNear]=useState<ShopRoomNear|null>(null),[look,setLook]=useState<string|null>(null),[talk,setTalk]=useState(false),[greet,setGreet]=useState(false),[leaving,setLeaving]=useState(false);
 const promptRef=useRef<HTMLButtonElement>(null),joy=useRef<HTMLDivElement>(null),pointer=useRef<number|null>(null),tap=useRef<{x:number;y:number}|null>(null),leaveRef=useRef(onLeave);leaveRef.current=onLeave;
 const covered=!!look||talk;
 const joyRect=useJoystickBounds(joy,active&&!covered);
 const leave=()=>{if(leaving)return;setLeaving(true);scene.clearInput();leaveRef.current();};
 // this visit's callbacks (the scene is built before the UI mounts and kept between visits)
 useEffect(()=>{if(!active)return;
  scene.setCallbacks({onNear:setNear,onExit:()=>leave(),onFirstFrame:()=>setGreet(true),
   onPrompt:(x,y,visible)=>{const b=promptRef.current;if(!b)return;const half=(b.offsetWidth||120)/2,vw=window.innerWidth;b.style.left=`${Math.round(Math.max(half+8,Math.min(vw-half-8,x)))}px`;b.style.top=`${Math.round(Math.max(64,y))}px`;b.style.visibility=visible?'visible':'hidden';}});
  (window as unknown as {__s2room?:unknown}).__s2room=scene;storeDoor.inside=true;/* stadium-fix8: the island's front prompt stays hidden while inside */
  return()=>{storeDoor.inside=false;scene.setCallbacks({});delete (window as unknown as {__s2room?:unknown}).__s2room;};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[active,scene]);
 useEffect(()=>{if(!greet)return;const t=setTimeout(()=>setGreet(false),4200);return()=>clearTimeout(t);},[greet]);
 useEffect(()=>{if(active)scene.setCovered(covered);if(covered)stop();// eslint-disable-next-line react-hooks/exhaustive-deps
 },[covered,active]);
 const act=(n:ShopRoomNear|null)=>{if(!n||leaving)return;scene.clearInput();if(n.kind==='look')setLook(n.item);else{scene.greet();setTalk(true);}};
 // E / Enter at a display or the keeper (the Kit Shop's key)
 useEffect(()=>{if(!active||covered)return;const key=(e:KeyboardEvent)=>{if(e.repeat)return;if((e.code==='KeyE'||e.code==='Enter')&&near&&!(e.target instanceof HTMLElement&&e.target.closest('button,a,input,textarea'))){e.preventDefault();act(near);}};
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);// eslint-disable-next-line react-hooks/exhaustive-deps
 },[active,covered,near]);
 // ---- the joystick (the Kit Shop / Museum / Konbini control)
 const stop=(e?:{pointerId:number})=>{if(e&&e.pointerId!==pointer.current)return;const id=pointer.current;pointer.current=null;joyRect.current=null;if(id!==null&&joy.current?.hasPointerCapture(id))joy.current.releasePointerCapture(id);scene.setStick(0,0);paintJoystick(joy.current,0,0);};
 const move=(e:ReactPointerEvent<HTMLDivElement>)=>{if(pointer.current!==e.pointerId)return;e.preventDefault();const r=joyRect.current??(joyRect.current=e.currentTarget.getBoundingClientRect()),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,T=stickTravel(r.width),{px,py}=stickInput(dx,dy,T);scene.setStick(px/T,py/T);paintJoystick(joy.current,px,py,T);};
 const label=near?(near.kind==='talk'?`Talk to ${keeper.name}`:'Look'):'';
 return <main className={styles.root} aria-label={L.title} data-s2-shoproom={store} data-near={near?(near.kind==='talk'?'talk':near.item):''}>
  <div className={styles.floor} aria-hidden="true" onPointerDown={e=>{tap.current={x:e.clientX,y:e.clientY};}} onPointerCancel={()=>{tap.current=null;}}
   onPointerUp={e=>{const q=tap.current;tap.current=null;if(q&&!covered&&Math.hypot(e.clientX-q.x,e.clientY-q.y)<12)scene.pick(e.clientX,e.clientY);}}/>
  {!look&&<header className={styles.top}>
   <p className={styles.title}><b>{L.title.toUpperCase()}</b></p>
   <NavigationButton className={styles.exit} label="Exit" data-s2-shoproom-exit="" onNavigate={leave}/>
  </header>}
  {near&&!covered&&!leaving&&<button ref={promptRef} type="button" className={`store-enter-prompt ${styles.prompt}`} data-s2-shoproom-prompt={near.kind==='talk'?'talk':near.item} onClick={()=>act(near)}>{label}</button>}
  {greet&&!covered&&<p className={styles.greeting} role="status" data-s2-shoproom-greeting=""><b>{keeper.name}:</b> {keeper.greeting}</p>}
  {!covered&&!leaving&&<div className="touch-controls"><div className="joystick" data-edge="false" ref={joy} draggable={false} onDragStart={e=>e.preventDefault()} onContextMenu={e=>e.preventDefault()} role="group" aria-label={`Move around the ${L.title}`} data-s2-shoproom-joystick=""
   onPointerDown={e=>{if(pointer.current!==null)return;e.preventDefault();pointer.current=e.pointerId;joyRect.current=null;e.currentTarget.setPointerCapture(e.pointerId);move(e);}} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}><i className="joystick-contact" aria-hidden="true"><i className="joystick-contact-arc"/></i><span aria-hidden="true"/></div></div>}
  {look&&<StorePanel key={look} storeId={store} initialItem={look} onClose={()=>setLook(null)}/>}
  <NpcConversation npc={keeper} open={talk} onOpenChange={o=>{if(!o)setTalk(false);}} practice={false}/>
 </main>;
}

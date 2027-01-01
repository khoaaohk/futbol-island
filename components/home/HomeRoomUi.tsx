'use client';
import {useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';
import dynamic from 'next/dynamic';
import {retryImport} from '@/lib/retryImport';
import {DoneButton,NavigationButton} from '../DoneButton';
import {paintJoystick} from '@/lib/town/joystickFeedback';
import {stickInput,stickTravel} from '@/lib/town/floatingStick';
import {useJoystickBounds} from '@/lib/town/useJoystickBounds';
import {shopClickCue,shopSfx,unlockShopAudio} from '@/lib/shop/shopSound';
import type {NpcDefinition} from '@/lib/town/npcDialogues';
import type {RoomUiProps} from '../rooms/roomPlugins';
import type {HomeInstance} from '@/lib/rooms/legendHome/homeRoomModule';
import type {HomeScene} from '@/lib/rooms/legendHome/homeScene';
import type {HomeNear} from '@/lib/rooms/legendHome/homeLayout';
import {CALLS,CHAPTERS,NANDO,PIECES,QUESTION,pieceById,type HomePieceId} from '@/lib/rooms/legendHome/homeStory';
import {homeSupply} from '@/lib/rooms/legendHome/homeSupply';
import {homeExit} from '@/lib/rooms/legendHome/homeDoor';
import {createSeaBed} from '@/lib/rooms/legendHome/homeSound';
import {VIEW_NAME,type HomeView} from '@/lib/rooms/legendHome/homeCamera';
import styles from './HomeRoomUi.module.css';
const NpcConversation=dynamic(()=>retryImport(()=>import('../NpcConversation')),{ssr:false});
/**
 * Nando's home (Dec 31 2026): the in-room UI (a plugin of the page's ONE RoomLayer, mounted hidden while the room is prepared). The walk-in
 * rooms' controls: Exit, the floating stick, keys, tap to walk; and here also a drag that looks around. The one button over the thing you
 * stand at opens its card (what it is, what Nando says, one football idea), or the island's own conversation sheet with his chapters, or
 * the ladder / the balcony door. All words: lib/rooms/legendHome/homeStory.ts.
 */
export function HomeRoomUi(p:RoomUiProps){const scene=(p.instance as HomeInstance).scene;return scene?<Interior scene={scene} active={p.active} onLeave={p.onLeave}/>:null;}
export default HomeRoomUi;
/** What was looked at since the page was opened. Not saved: the house writes nothing. */
let looked:ReadonlySet<string>=new Set();
const NPC:NpcDefinition={id:NANDO.id,name:NANDO.name,role:NANDO.role,x:0,z:0,character:'male',face:'warm',clothing:'classic',greeting:NANDO.greeting,topics:CHAPTERS.map(c=>({id:c.id,question:c.ask,answer:c.text,followUp:{question:c.moreAsk,answer:c.more}}))} as NpcDefinition;
type Card={kind:'piece';id:HomePieceId;story?:0|1|2}|{kind:'question';answer?:string};
export function Interior({scene,active,onLeave}:{scene:HomeScene;active:boolean;onLeave:()=>void}){
 const [near,setNear]=useState<HomeNear|null>(null),[card,setCard]=useState<Card|null>(null),[talk,setTalk]=useState(false),[say,setSay]=useState<string|null>(null),[leaving,setLeaving]=useState(false),[seen,setSeen]=useState<Set<string>>(()=>new Set()),[sitting,setSitting]=useState(false);
 const promptRef=useRef<HTMLButtonElement>(null),joy=useRef<HTMLDivElement>(null),pointer=useRef<number|null>(null),fingers=useRef(new Map<number,{x:number;y:number}>()),far=useRef(false),floorRef=useRef<HTMLDivElement>(null),[view,setView]=useState<HomeView>(scene.view),[named,setNamed]=useState(0),leaveRef=useRef(onLeave);leaveRef.current=onLeave;
 const covered=!!card||talk,joyRect=useJoystickBounds(joy,active&&!covered),sea=useRef<ReturnType<typeof createSeaBed>|null>(null),gone=useRef(false);
 const leave=(way:'door'|'balcony')=>{if(gone.current)return;gone.current=true;setLeaving(true);sea.current?.fadeOut();scene.clearInput();homeExit(way);leaveRef.current();};
 useEffect(()=>{if(!active)return;gone.current=false;setSeen(new Set(looked));const s=createSeaBed();sea.current=s;s.input();const vis=()=>s.refresh();document.addEventListener('visibilitychange',vis);return()=>{document.removeEventListener('visibilitychange',vis);s.dispose();if(sea.current===s)sea.current=null;};},[active]);
 useEffect(()=>{sea.current?.duck(covered);},[covered]);
 const wake=()=>{if(!active)return;unlockShopAudio();sea.current?.input();};
 useEffect(()=>{if(!active)return;
  scene.setCallbacks({onNear:setNear,onExit:way=>leave(way),onSay:t=>setSay(t),onView:v=>{setView(v);setNamed(k=>k+1);},onSit:v=>{setSitting(v);if(v)setSay(null);},onFirstFrame:()=>setSay(homeSupply.greeting??NANDO.greeting),
   onPrompt:(x,y,visible)=>{const b=promptRef.current;if(!b)return;const half=(b.offsetWidth||120)/2,vw=window.innerWidth;b.style.left=`${Math.round(Math.max(half+8,Math.min(vw-half-8,x)))}px`;b.style.top=`${Math.round(Math.max(72,y))}px`;b.style.visibility=visible?'visible':'hidden';}});
  (window as unknown as {__homeRoom?:unknown}).__homeRoom=scene;return()=>{scene.setCallbacks({});delete (window as unknown as {__homeRoom?:unknown}).__homeRoom;};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[active,scene]);
 /* Nando's words leave by themselves, the longest after 6 s, and at once when one touches anything (not in the first second: a finger that is still on its way) */
 const saidAt=useRef(0);useEffect(()=>{if(!say)return;saidAt.current=performance.now();const t=setTimeout(()=>setSay(null),Math.min(6000,2200+say.length*42));return()=>clearTimeout(t);},[say]);const hush=()=>{if(say&&performance.now()-saidAt.current>1000)setSay(null);};
 useEffect(()=>{if(!active)return;scene.focus(talk?'talk':card?.kind==='piece'?card.id:card?'talk':null);scene.setCovered(covered);if(covered){stop();setSay(null);}
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[covered,active,card?.kind==='piece'?card.id:card?.kind,talk]);
 // the wheel (and a trackpad's pinch): nearer, farther
 useEffect(()=>{const el=floorRef.current;if(!el||!active)return;const wheel=(e:WheelEvent)=>{e.preventDefault();scene.zoom(Math.exp(Math.max(-60,Math.min(60,e.deltaY))*(e.ctrlKey?.012:.0022)));};el.addEventListener('wheel',wheel,{passive:false});return()=>{el.removeEventListener('wheel',wheel);fingers.current.clear();};},[active,scene]);
 const act=(n:HomeNear|null)=>{if(!n||leaving)return;scene.clearInput();
  if(n.kind==='look'){setCard({kind:'piece',id:n.id});looked=new Set(looked).add(n.id);setSeen(new Set(looked));}
  else if(n.kind==='talk')setTalk(true);else if(n.kind==='balcony')leave('balcony');else if(n.kind==='sit')scene.sit();else scene.climb();};
 const close=()=>setCard(null);
 useEffect(()=>{if(!active)return;const key=(e:KeyboardEvent)=>{if(e.repeat)return;if(card&&e.key==='Escape'){e.preventDefault();close();return;}if(covered)return;if((e.code==='KeyE'||e.code==='Enter')&&near&&!(e.target instanceof HTMLElement&&e.target.closest('button,a,input,textarea'))){e.preventDefault();act(near);}};
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);// eslint-disable-next-line react-hooks/exhaustive-deps
 },[active,covered,near,card]);
 const stop=(e?:{pointerId:number})=>{if(e&&e.pointerId!==pointer.current)return;const id=pointer.current;pointer.current=null;joyRect.current=null;if(id!==null&&joy.current?.hasPointerCapture(id))joy.current.releasePointerCapture(id);scene.setStick(0,0);paintJoystick(joy.current,0,0);};
 const move=(e:ReactPointerEvent<HTMLDivElement>)=>{if(pointer.current!==e.pointerId)return;e.preventDefault();const r=joyRect.current??(joyRect.current=e.currentTarget.getBoundingClientRect()),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,T=stickTravel(r.width),{px,py}=stickInput(dx,dy,T);scene.setStick(px/T,py/T);paintJoystick(joy.current,px,py,T);};
 const label=!near?'':near.kind==='look'?'Look':near.kind==='talk'?'Talk to Nando':near.kind==='up'?'Climb up':near.kind==='down'?'Climb down':near.kind==='sit'?'Sit by the water':'Out to the balcony';
 return <main className={styles.root} aria-label="Nando’s home" data-home-room="" onPointerDownCapture={()=>{wake();hush();}} onKeyDownCapture={()=>{wake();hush();}} onClickCapture={e=>{if(active){const cue=shopClickCue(e.target);if(cue)shopSfx[cue]();}}}>
  <div className={styles.floor} aria-hidden="true"
   ref={floorRef} onPointerDown={e=>{const F=fingers.current;if(F.size>1)return;if(!F.size)far.current=false;else far.current=true;F.set(e.pointerId,{x:e.clientX,y:e.clientY});e.currentTarget.setPointerCapture(e.pointerId);}}
   onPointerMove={e=>{const F=fingers.current,d=F.get(e.pointerId);if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;
    if(F.size===2){/* two fingers: their distance is the camera's */const o=[...F].find(([id])=>id!==e.pointerId)![1],was=Math.hypot(d.x-o.x,d.y-o.y),now=Math.hypot(e.clientX-o.x,e.clientY-o.y);d.x=e.clientX;d.y=e.clientY;if(was>20&&now>20)scene.zoom(was/now);return;}
    if(!far.current&&Math.hypot(dx,dy)<8)return;far.current=true;d.x=e.clientX;d.y=e.clientY;scene.look(dx,dy);}}
   onPointerCancel={e=>{fingers.current.delete(e.pointerId);}} onLostPointerCapture={e=>{fingers.current.delete(e.pointerId);}}
   onPointerUp={e=>{const F=fingers.current;if(!F.delete(e.pointerId)||F.size)return;if(!far.current&&!covered)scene.pick(e.clientX,e.clientY);}}/>
  {!covered&&<header className={styles.top}><p className={styles.title} data-rest={sitting||undefined}><b>Nando’s home</b><span data-home-seen={seen.size}>{seen.size} of {PIECES.length} looked at</span></p><button type="button" className={styles.view} data-home-view={view} aria-label={`Change the camera. Now: ${VIEW_NAME[view]}`} onClick={()=>scene.nextView()}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6.5" width="12" height="11" rx="2.5"/><path d="m15 11 6-3.5v9L15 13z"/></svg>{named>0&&<span key={named} className={styles.viewName} aria-hidden="true">{VIEW_NAME[view]}</span>}</button><NavigationButton className={styles.exit} label="Exit" data-home-exit="" onNavigate={()=>leave('door')}/></header>}
  {near&&!covered&&!leaving&&<button ref={promptRef} type="button" className={`store-enter-prompt ${styles.prompt}`} data-home-prompt={near.kind==='look'?near.id:near.kind} onClick={()=>act(near)}>{label}</button>}
  {sitting&&!covered&&!leaving&&<button type="button" className={styles.up} data-home-up="" onClick={()=>scene.standUp()}>Tap to get up</button>}
  {say&&!sitting&&!covered&&!leaving&&<p className={styles.say} role="status" data-home-say=""><b>Nando</b> {say}</p>}
  {!covered&&!leaving&&<div className="touch-controls"><div className="joystick" data-edge="false" ref={joy} draggable={false} onDragStart={e=>e.preventDefault()} onContextMenu={e=>e.preventDefault()} role="group" aria-label="Move around Nando’s home" data-home-joystick=""
   onPointerDown={e=>{if(pointer.current!==null)return;e.preventDefault();pointer.current=e.pointerId;joyRect.current=null;e.currentTarget.setPointerCapture(e.pointerId);move(e);}} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}><i className="joystick-contact" aria-hidden="true"><i className="joystick-contact-arc"/></i><span aria-hidden="true"/></div></div>}
  {card&&<HomeCard key={card.kind==='piece'?card.id:'question'} card={card} onCard={setCard} onClose={close} onBye={()=>{setCard(null);setSay(CALLS.bye);}}/>}
  <NpcConversation npc={NPC} open={talk} onOpenChange={o=>{if(!o)setTalk(false);}} practice={false} actions={[{label:'Now you ask me something',onClick:()=>{setTalk(false);setCard({kind:'question'});}}]}/>
 </main>;
}
/** One card, three faces: the thing, the chapter it belongs to, his question. */
function HomeCard({card,onCard,onClose,onBye}:{card:Card;onCard:(c:Card)=>void;onClose:()=>void;onBye:()=>void}){
 const box=useRef<HTMLElement>(null),body=useRef<HTMLDivElement>(null);useEffect(()=>{const back=document.activeElement;box.current?.focus({preventScroll:true});return()=>{if(back instanceof HTMLElement&&back.isConnected)back.focus({preventScroll:true});};},[]);
 const face=card.kind==='piece'?card.story??0:card.answer??'';useEffect(()=>{body.current?.scrollTo({top:0});},[face]);
 const piece=card.kind==='piece'?pieceById(card.id)!:null,chapter=piece?.chapter?CHAPTERS.find(c=>c.id===piece.chapter)??null:null,story=card.kind==='piece'?card.story??0:0,answer=card.kind==='question'?QUESTION.answers.find(a=>a.id===card.answer):undefined;
 const title=piece?story&&chapter?chapter.title:piece.name:QUESTION.title;
 return <section ref={box} className={styles.card} role="dialog" aria-modal="true" aria-labelledby="home-card-title" tabIndex={-1} data-home-card={piece?.id??'question'} data-home-story={story||undefined}>
  <header className={styles.cardTop}><h2 id="home-card-title">{title}</h2><DoneButton className={styles.done} onDone={onClose}/></header>
  <div ref={body} className={styles.cardBody}>
   {piece&&!story&&<><p>{piece.what}</p><blockquote className={styles.quote}>{piece.says}<cite>Nando</cite></blockquote><div className={styles.idea}><h3>{piece.ideaTitle}</h3><p>{piece.idea}</p></div></>}
   {piece&&chapter&&story>0&&<blockquote className={styles.quote}>{chapter.text}{story>1&&<><strong className={styles.asked}>{chapter.moreAsk}</strong>{chapter.more}</>}<cite>Nando</cite></blockquote>}
   {!piece&&!answer&&<p className={styles.lead}>{QUESTION.ask}</p>}
   {answer&&<><blockquote className={styles.quote}>{answer.reply}<cite>Nando</cite></blockquote><p>{QUESTION.after}</p></>}
  </div>
  <div className={styles.actions}>
   {piece&&chapter&&story===0&&<button type="button" className={styles.main} data-home-hear="" onClick={()=>onCard({kind:'piece',id:piece.id,story:1})}>Hear the story</button>}
   {piece&&chapter&&story===1&&<button type="button" className={styles.main} data-home-more="" onClick={()=>onCard({kind:'piece',id:piece.id,story:2})}>{chapter.moreAsk}</button>}
   {piece&&story>0&&<button type="button" className={styles.plain} onClick={()=>onCard({kind:'piece',id:piece.id})}>Back to the card</button>}
   {!piece&&!answer&&QUESTION.answers.map(a=><button type="button" key={a.id} className={styles.plain} data-home-answer={a.id} onClick={()=>onCard({kind:'question',answer:a.id})}>{a.label}</button>)}
   {answer&&<button type="button" className={styles.main} onClick={onBye}>Thank you, Nando</button>}
  </div>
 </section>;}

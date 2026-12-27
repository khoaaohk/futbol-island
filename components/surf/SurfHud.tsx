'use client';
import {useEffect,useRef,useState,useSyncExternalStore,type PointerEvent} from 'react';
import {DoneButton} from '../DoneButton';
import type {RideHost} from '@/lib/surf/rideHost';
import {points} from '@/lib/surf/rideCoach';
import {paintRing} from './ringPicture';
import styles from './SurfHud.module.css';
/**
 * The surf ride's controls (Dec 23 2026). One thumb: before the ride a finger ANYWHERE paddles (hold) and stands you up (let go); on the
 * wave the same finger steers, wherever it lands. One button, for slowing down into the tunnel. It answers when it goes DOWN, in the
 * same frame. Keys: arrows or WASD, space, C. No text is needed to play: the ring closes on the surfer, the button shows what it does.
 */
const LINE={fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round'} as const;
const REACH=58;/* px from the middle of the stick to full */
const clamp=(v:number)=>v<-1?-1:v>1?1:v;
/** What was just done, next to its points. */
const GAIN={tunnel:'Tunnel',turn:'Clean turn',soft:'Top turn',air:'Jump',made:'Fast stretch',cutback:'Cutback',slide:'Lip slide',trick:'Trick',pass:'Pass',touch:'Touch',oneTwo:'One-two',carry:'Ball through the tunnel',dive:'Dive'/* DUCK hook */} as const;
const VIEW_NAME=['Behind','Side','Close','Your eyes'] as const;
const LABEL={wait:'Wait',paddle:'Paddle',letgo:'Let go',low:'Slow',hold:'Wait',pass:'Pass',grab:'Grab',dive:'Dive'/* DUCK hook */,none:''} as const;

export default function SurfHud({ride,onDone}:{ride:RideHost;/** Return false when the host will not let go: Done comes back. */onDone?:()=>boolean|void}){
 const v=useSyncExternalStore(ride.subscribe,()=>ride.view,()=>ride.view);
 const ring=useRef<HTMLDivElement>(null),clock=useRef<HTMLParagraphElement>(null),foam=useRef<HTMLDivElement>(null),score=useRef<HTMLParagraphElement>(null),trick=useRef<HTMLParagraphElement>(null),gain=useRef<HTMLParagraphElement>(null),knob=useRef<HTMLDivElement>(null),say=useRef<HTMLDivElement>(null);
 const exit=useRef<HTMLButtonElement>(null),[turn,setTurn]=useState(0);
 const [named,setNamed]=useState(0),slow=useRef(false);useEffect(()=>{if(!named)return;const t=setTimeout(()=>setNamed(0),1000);return()=>clearTimeout(t);},[named]);
 /** The next view, with its name for a second. */
 const look=()=>{slow.current=ride.nextView();setNamed(n=>n+1);};
 const leave=()=>{if(onDone?.()===false)setTurn(n=>n+1);};
 const state=useRef({/** Which finger, or null. Never compare with 0: iPhones number their fingers below zero too (Dec 23 2026: every hold was thrown away there). */thumb:null as number|null,ox:0,oy:0,px:0,py:0,button:null as number|null,finger:null as number|null,fresh:true,keys:new Set<string>()}).current;
 const before=()=>ride.state.phase!=='ride'&&ride.state.phase!=='popup'&&ride.state.phase!=='air';
 const hold=()=>{ride.input.touch=state.thumb!==null;ride.input.hold=state.button!==null||state.finger!==null||state.keys.has(' ')||state.thumb!==null&&!state.fresh&&before();};
 /** iPhones answer a long press with their own magnifier and take the finger away from the game. Only a stopped touchstart prevents that (React's own is passive). The buttons that are tapped (camera, Done) keep theirs. */
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{const el=root.current;if(!el)return;const keep=(e:TouchEvent)=>{const t=e.target as Element|null;if(!t?.closest('[data-surf-hold]'))return;if(e.cancelable)e.preventDefault();
   // the finger itself holds the button: whatever the phone does with the pointer in between, it is let go when the finger leaves the glass
   if(t.closest('[data-surf-button]')){state.finger=e.changedTouches[0].identifier;hold();}};
  const gone=(e:TouchEvent)=>{if(state.finger===null)return;for(const f of Array.from(e.touches))if(f.identifier===state.finger)return;state.finger=null;hold();};
  el.addEventListener('touchstart',keep,{passive:false});addEventListener('touchend',gone,true);addEventListener('touchcancel',gone,true);return()=>{el.removeEventListener('touchstart',keep);removeEventListener('touchend',gone,true);removeEventListener('touchcancel',gone,true);};},[]);// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{const c=ring.current?.querySelectorAll('canvas');(['closing','closingNow','still','now'] as const).forEach((k,i)=>paintRing(c?.[i]??null,k,devicePixelRatio));},[]);
 useEffect(()=>{const at={x:0,y:0,k:1,now:false};let was='',seen=-1,named=-1,off=0,gone=0,shown='',held=0,count=0,drawn=-1,beat=0,covered=false,before_='',ringed='';/** Away in this very picture: something else is said in its place. */const hide=(e:HTMLElement)=>{e.style.transition='none';e.style.opacity='0';},show=(e:HTMLElement)=>{e.style.transition='';e.style.opacity='1';};const still=matchMedia('(prefers-reduced-motion: reduce)');
  const slam=(e:Element,wait:number)=>{if(!still.matches)e.animate?.([{transform:'scale(.3) rotate(-14deg)',opacity:0},{transform:'scale(1.28) rotate(-1deg)',opacity:1,offset:.5},{transform:'scale(.94) rotate(-5deg)',offset:.75},{transform:'rotate(-3deg)',opacity:1}],{duration:300,delay:wait,easing:'ease-out',fill:'backwards'});};
  const pop=()=>{held=0;if(!still.matches)score.current?.animate?.([{transform:'rotate(-3deg)'},{transform:'scale(1.42) rotate(2deg)',offset:.35},{transform:'scale(.94) rotate(-5deg)',offset:.7},{transform:'rotate(-3deg)'}],{duration:340,easing:'ease-out'});};
  /** A copy of the points flies up into the total, which then pops. */
  const fly=(from:Element|null)=>{const to=score.current,home=root.current;if(!from||!to||!home||still.matches){pop();return;}const a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),h=home.getBoundingClientRect(),c=from.cloneNode(true) as HTMLElement;if(!a.width){pop();return;}c.className=styles.fly;c.style.left=`${a.left-h.left}px`;c.style.top=`${a.top-h.top}px`;c.style.fontSize=getComputedStyle(from).fontSize;home.appendChild(c);
   const x=(b.width?b.left+b.width/2:h.left+h.width/2)-a.left-a.width/2,y=b.top+20-a.top-a.height/2,run=c.animate([{transform:'rotate(-3deg)'},{transform:`translate(${x*.25}px,${y*.1+14}px) scale(1.15) rotate(4deg)`,offset:.3},{transform:`translate(${x}px,${y}px) scale(.55)`,opacity:.9}],{duration:360,easing:'ease-in'});run.onfinish=run.oncancel=()=>{c.remove();pop();};};
  return ride.onDraw(()=>{const S=ride.state;
   // the thumb that paddled becomes the steering thumb only after it was lifted
   if(S.phase!==was){if(was==='lift'||was==='paddle')ride.input.x=ride.input.y=0;
    // leaving the lip and coming down, the stick starts again under the thumb: in the air every swipe is a new one
    if(S.phase==='air'||was==='air'){if(state.thumb!==null){state.ox=state.px;state.oy=state.py;ride.input.x=ride.input.y=0;if(knob.current){knob.current.style.setProperty('--x','0px');knob.current.style.setProperty('--y','0px');knob.current.style.transform=`translate(${state.ox}px,${state.oy}px)`;}}}
    was=S.phase;hold();}
   if(trick.current){const a=S.air,e=trick.current;if(a.no!==named){named=a.no;if(a.name){e.firstChild!.textContent=a.name.replace(/\d{3,}/,'$& spin')/* a bare number would look like points */;(e.lastElementChild as HTMLElement).innerHTML=a.points?`<i>+${points(a.points)}</i>${a.q<2?'<em>wobbly</em>':`<em>${S.airTop.toFixed(1)} m</em>${a.combo>1?`<em>combo ${a.combo}</em>`:''}`}`:'';show(e);if(gain.current){hide(gain.current);gone=0;}off=S.time+(a.points?1.7:9);if(a.points)held=a.points;
     // slams in like a comic panel: the name first, its points a beat later
     slam(e.firstElementChild!,0);slam(e.lastElementChild!,110);}}
    if(off&&(S.time>off||S.phase==='fall'||S.phase==='sit')){off=0;if(held)fly(e.lastElementChild!.firstElementChild);e.style.transition='';e.style.opacity='0';}}
   const r=ring.current;if(r){const on=ride.ring(at),is=on?at.now?'now':'yes':'';if(is!==ringed){ringed=is;r.dataset.on=is;}if(on){r.style.transform=`translate(${(at.x*100).toFixed(2)}vw,${(at.y*100).toFixed(2)}dvh)`;(r.firstElementChild as HTMLElement).style.transform=`scale(${(1+1.9*at.k).toFixed(3)})`;}}
   // the total counts up; what a trick won joins it when its points have flown up there
   if(score.current){const e=score.current,want=Math.max(0,S.score-held);if(S.score<=0){count=0;held=0;}else if(want<count)count=want;else count+=Math.max(0,want-count)*Math.min(1,.16);if(want-count<1)count=want;
    if(count!==drawn&&(++beat%3===0||count===want)){drawn=count;const now=count>0?points(Math.round(count)):'';if(now!==shown){shown=now;e.textContent=now;e.style.opacity=now?'1':'0';}}}
   if(gain.current){const g=S.gained,e=gain.current;if(g.no!==seen){seen=g.no;if(g.points>=20&&g.kind!=='trick'&&!(g.kind==='air'&&S.air.name&&S.air.points)){e.innerHTML=`<i>+${g.points}</i> ${GAIN[g.kind]}${g.kind==='air'?` ${S.airTop.toFixed(1)} m`:''}`;show(e);gone=S.time+1.5;held=g.points;if(trick.current){hide(trick.current);off=0;}/* one message at a time in that place */slam(e,0);}}else if(gone&&(S.time>gone||S.phase==='fall'||ride.wordsUrgent&&ride.view.line!==before_/* "Pass now!" does not wait for points */)){gone=0;if(held)fly(e.firstElementChild);e.style.transition='';e.style.opacity='0';}}
   if(say.current){const e=say.current;e.dataset.under=S.phase==='fall'||S.phase==='back'?'yes':'';e.dataset.air=S.phase==='air'?'yes':'';
    // one message at a time (after the points, so they never share a picture): the words go in the picture in which points come (they shone through each other for a fifth of a second), and return when the points have flown up. Not the old ones, and not for a blink; a sentence that came together with the points ("Clean dive! ...") waits for them
    const busy=!!(off||gone||held);if(busy!==covered){covered=busy;if(busy){before_=ride.wordsFresh?'':ride.view.line;hide(e);}else{if(ride.view.line===before_||ride.wordsLeft<.6)ride.hush();else ride.wordsStay(1.9);e.style.transition='opacity .15s .2s';e.style.opacity='1';}}}
   if(clock.current&&S.inTunnel)clock.current.textContent=S.tubeTime.toFixed(1);
   /* under water after a fall, while the picture changes: a plain veil, only where the under-water picture is missing */if(foam.current){const c=Math.min(1,ride.veil*1.15);foam.current.style.visibility=c>0?'visible':'hidden';foam.current.style.opacity=c.toFixed(3);}});},[ride]);// eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{const K:Record<string,string>={arrowup:'u',w:'u',arrowdown:'d',s:'d',arrowleft:'l',a:'l',arrowright:'r',d:'r',' ':' '},read=()=>{const k=state.keys;ride.input.x=(k.has('r')?1:0)-(k.has('l')?1:0);ride.input.y=(k.has('u')?1:0)-(k.has('d')?1:0);ride.input.dive=k.has('d')&&before();/* DUCK hook */hold();};
  const down=(e:KeyboardEvent)=>{if(e.metaKey||e.ctrlKey||e.altKey)return;const key=e.key.toLowerCase();if(key==='escape'){if(!e.repeat&&exit.current&&!document.querySelector('dialog[open]')){e.preventDefault();exit.current.click();}return;}if(key==='c'&&!e.repeat){look();return;}const k=K[key];if(!k)return;if(k===' '&&(e.target as HTMLElement)?.closest?.('button,a'))return;e.preventDefault();if(!e.repeat)ride.shot.skip();/* SHOT hook */state.keys.add(k);read();},up=(e:KeyboardEvent)=>{const k=K[e.key.toLowerCase()];if(k){state.keys.delete(k);read();}},off=()=>{state.keys.clear();state.thumb=state.button=state.finger=null;read();if(knob.current)knob.current.style.opacity='0';};
  addEventListener('keydown',down);addEventListener('keyup',up);addEventListener('blur',off);document.addEventListener('visibilitychange',off);
  return()=>{removeEventListener('keydown',down);removeEventListener('keyup',up);removeEventListener('blur',off);document.removeEventListener('visibilitychange',off);};},[ride]);// eslint-disable-line react-hooks/exhaustive-deps
 const steer=(e:PointerEvent)=>{state.px=e.clientX;state.py=e.clientY;if(before()){if(!ride.input.dive&&e.clientY-state.oy>46&&e.clientY-state.oy>Math.abs(e.clientX-state.ox)*1.2)ride.input.dive=true;/* DUCK hook: a swipe down goes under */return;}let dx=e.clientX-state.ox,dy=e.clientY-state.oy;const d=Math.hypot(dx,dy);if(d>REACH*1.35){/* the middle follows a long slide, so turning back answers at once */const k=1-REACH*1.35/d;state.ox+=dx*k;state.oy+=dy*k;dx=e.clientX-state.ox;dy=e.clientY-state.oy;}
  ride.input.x=clamp(dx/REACH);ride.input.y=clamp(-dy/REACH);if(knob.current){knob.current.style.opacity='1';knob.current.style.transform=`translate(${state.ox}px,${state.oy}px)`;knob.current.style.setProperty('--x',`${Math.max(-REACH,Math.min(REACH,dx))}px`);knob.current.style.setProperty('--y',`${Math.max(-REACH,Math.min(REACH,dy))}px`);}};
 const lift=(e:PointerEvent)=>{if(e.pointerId!==state.thumb)return;state.thumb=null;ride.input.dive=false;/* DUCK hook */ride.input.x=ride.input.y=0;hold();if(knob.current)knob.current.style.opacity='0';};
 const release=(e:PointerEvent)=>{if(e.pointerId!==state.button)return;state.button=null;hold();};
 return <div ref={root} className={styles.root} data-surf-hud={v.button} data-named={named>0||undefined}>
  <div data-surf-hold="" className={styles.surface} role="application" aria-label="Surfing. Hold to paddle, let go to stand up, then slide to steer" data-surf-surface=""
   onPointerDown={e=>{if(e.button!==0||state.thumb!==null)return;ride.skip();state.thumb=e.pointerId;state.ox=state.px=e.clientX;state.oy=state.py=e.clientY;state.fresh=!before();try{e.currentTarget.setPointerCapture(e.pointerId);}catch{/* a made-up pointer */}hold();}}
   onPointerMove={e=>{if(e.pointerId===state.thumb)steer(e);}} onPointerUp={lift} onPointerCancel={lift} onContextMenu={e=>e.preventDefault()}/>
  <div ref={ring} className={styles.ring} aria-hidden="true" data-surf-ring=""><i><canvas/><canvas/></i><b><canvas/><canvas/></b></div>
  <div ref={knob} className={styles.stick} aria-hidden="true"><i/><b/></div>
  <div ref={foam} className={styles.foam} aria-hidden="true"/>
  <header className={styles.top}>
   <button type="button" className={styles.round} data-surf-view={v.camera} data-film={v.film||undefined} aria-label={v.film?'Camera: slow motion':`Camera: ${VIEW_NAME[v.camera]}. Change the view`} onClick={look}><svg viewBox="0 0 24 24" aria-hidden="true" {...LINE}><rect x="2.5" y="7" width="13" height="10" rx="2.5"/><path d="m15.5 11 6-3.2v8.4l-6-3.2"/></svg></button>
   <p ref={score} className={styles.score} data-surf-score="" aria-hidden="true"/>
   {onDone&&<DoneButton key={turn} ref={exit} className={styles.done} data-surf-exit="" onDone={leave}/>}
  </header>
  {named>0&&<p key={named} role="status" className={styles.view} data-surf-view-name="">{slow.current?'Slow motion':VIEW_NAME[v.camera]}</p>}
  {v.tunnel&&<p ref={clock} className={styles.clock} data-surf-clock="" aria-hidden="true">0.0</p>}
  <p ref={gain} className={styles.gain} data-surf-gain="" aria-hidden="true"/>
  <p ref={trick} className={styles.trick} data-surf-trick="" aria-hidden="true"><b/><span/></p>
  <div ref={say} role="status" className={styles.say} data-low={v.tunnel||undefined} hidden={named>0/* the view's name first */}>{v.line&&<p key={v.line} className={styles.line} data-surf-line="">{v.line}</p>}</div>
  <button type="button" data-surf-hold="" className={styles.big} data-surf-button={v.button} aria-label={v.button==='low'?'Slow down for the tunnel (hold)':v.button==='grab'?'Grab the board (hold)':v.button==='pass'?'Pass the ball now':v.button==='hold'?'Pass the ball: wait for the raised arm':v.button==='letgo'?'Let go to stand up':v.button==='dive'?'Dive under the wave (hold)'/* DUCK hook */:'Paddle (hold)'} aria-hidden={v.button==='none'}
   onPointerDown={e=>{if(e.button!==0)return;state.button=e.pointerId;try{e.currentTarget.setPointerCapture(e.pointerId);}catch{/* a made-up pointer */}hold();}} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onContextMenu={e=>e.preventDefault()}
   onKeyDown={e=>{if((e.key===' '||e.key==='Enter')){e.preventDefault();state.keys.add(' ');hold();}}} onKeyUp={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();state.keys.delete(' ');hold();}}}>
   <svg viewBox="0 0 48 40" aria-hidden="true">{v.button==='low'?<path fill="currentColor" d="M2 36c6-1 8-8 10-15C15 10 24 3 33 4c8 1 12 7 12 13-3-5-9-6-12-2-4 6 1 13 12 14v7z"/>:v.button==='pass'||v.button==='hold'?<g {...LINE} strokeWidth="3"><circle cx="24" cy="20" r="15"/><path fill="currentColor" d="m24 13 6.6 4.8-2.5 7.8h-8.2l-2.5-7.8z"/><path d="M24 5v8m13.900 2.500-7.300 2.300M32.500 32l-4.400-6.400M15.500 32l4.400-6.400M10.100 15.500l7.300 2.300"/></g>:v.button==='grab'?<g {...LINE} strokeWidth="4"><path d="M5 31C14 37 34 37 43 31"/><path d="M24 4v21m-8-8 8 8 8-8"/></g>:v.button==='dive'?<g {...LINE} strokeWidth="4"><path d="M3 12c5-5 9-5 14 0s9 5 14 0 9-5 14 0"/><path d="M24 17v18m-8-8 8 8 8-8"/></g>/* DUCK hook */:v.button==='letgo'?<g {...LINE} strokeWidth="4"><path d="M24 34V8M12 19 24 7l12 12"/></g>:<g {...LINE} strokeWidth="4"><path d="M4 28c5-5 9-5 14 0s9 5 14 0 9-5 12-1"/><path d="M10 16c6-10 18-12 26-3"/><path d="m37 5 0 9-9 0"/></g>}</svg>
   <span>{LABEL[v.button]}</span></button>
 </div>;
}

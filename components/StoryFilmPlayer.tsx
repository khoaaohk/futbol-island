'use client';
import {registerIslandNarration,islandNarrationAllowed} from '@/lib/audio/islandNarration';
import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import {DoneButton} from './DoneButton';
import StoryPlaybackBar from './StoryPlaybackBar';
import {createNarrationBuffer} from '@/lib/paths/narrationBuffer';
import {holdVideoPlayback} from '@/lib/videoPlayback';
import {getSoundVolume,isSoundEnabled} from '@/lib/games/sound';
import {acquireSheet} from '@/lib/paths/riso/sheet';
import {chapterStarts,chapterSeconds,frameFor,playbackChapters,resolveFrame,storyDuration,visualStory,type RisoStory} from '@/lib/paths/riso/story';
import styles from './StoryFilmPlayer.module.css';

type Status='ready'|'playing'|'paused'|'finished';
export type StoryOrigin={x:number;y:number;size:number;height:number;radius:string;color:string};
type Touch={x:number;y:number;at:number;seed:number};
const TOUCH_LIFE=.8,MAX_TOUCHES=6;
/** Reduced motion draws one still per chapter: the clock is checked ten times a second (dt stays under the 0.15 s cap). */
const REDUCED_POLL_MS=100;
/** Story players on the page (one, for a moment two): the body carries data-story-open while there is one. */
let stories=0;
/** The riso story player: one canvas, one Audio, 24 fps cap, DPR ≤ 1.5, sleeps when paused / hidden / offscreen. */
export default function StoryFilmPlayer({story,onClose,onComplete,origin}:{story:RisoStory;onClose:()=>void;onComplete?:()=>void;origin?:StoryOrigin}){
 const completion=useRef(onComplete),reported=useRef(false);completion.current=onComplete;
 const canvas=useRef<HTMLCanvasElement>(null),root=useRef<HTMLDivElement>(null),audio=useRef<HTMLAudioElement|null>(null);
 const state=useRef({time:0,chapter:0,status:'ready' as Status,muted:!isSoundEnabled()||getSoundVolume()===0,audioFailed:false});
 const [status,setStatus]=useState<Status>('ready'),[chapter,setChapter]=useState(0),[clock,setClock]=useState(0),[muted,setMuted]=useState(state.current.muted),[audioFailed,setAudioFailed]=useState(false);
 const [headline,setHeadline]=useState<{id:number;text:string;leaving:boolean;wait:boolean}[]>([]),headlineId=useRef(0),[current,setCurrent]=useState({text:'',cut:false,n:0}),[caption,setCaption]=useState(0);
 const [entering,setEntering]=useState(!!origin),[exiting,setExiting]=useState(false),[offset,setOffset]=useState({x:0,y:0});
 const closeTimer=useRef<ReturnType<typeof setTimeout>>();
 useEffect(()=>()=>clearTimeout(closeTimer.current),[]);
 const control=useRef({play:()=>{},pause:(_redraw=true)=>{},seek:(_index:number)=>{},seekTime:(_time:number)=>{},redraw:()=>{}});
 const track=story.audio.mode==='track',starts=chapterStarts(story),duration=storyDuration(story);
 // Every story gets the same segmented chapter bar: single-track stories segment by their visual chapters, not their caption paragraphs.
 const segments=playbackChapters(story),segmentStarts=chapterStarts(visualStory(story));
 useLayoutEffect(()=>{const rect=root.current?.getBoundingClientRect();if(rect)setOffset({x:rect.left,y:rect.top});},[]);
 // The page's style rules ask the body whether a story owns the screen: a :has() for it is looked up again for every element that comes or goes (Dec 26 2026).
 useLayoutEffect(()=>{stories++;document.body.setAttribute('data-story-open','');return()=>{if(!--stories)document.body.removeAttribute('data-story-open');};},[]);
 useEffect(()=>{
  const el=canvas.current,node=root.current;if(!el||!node)return;const ctx=el.getContext('2d');if(!ctx)return;
  const releaseWorld=holdVideoPlayback(),previous=document.activeElement as HTMLElement|null;
  const siblings=Array.from(node.parentElement?.children??[]).filter(child=>child!==node) as HTMLElement[],oldInert=siblings.map(child=>child.inert);siblings.forEach(child=>child.inert=true);
  node.querySelector<HTMLButtonElement>('button')?.focus({preventScroll:true});
  const media=new Audio(),releaseNarration=registerIslandNarration(media);audio.current=media;media.preload='auto';media.volume=getSoundVolume();media.muted=state.current.muted;
  const narrationBuffer=createNarrationBuffer();let sourceKey='',loadedFor=-1;
  const prepareNext=()=>{if(!track&&!document.hidden)narrationBuffer.prepare(story.chapters[state.current.chapter+1]?.audio);};
  media.addEventListener('playing',prepareNext);
  const s=state.current;s.time=0;s.chapter=0;s.status='ready';reported.current=false;setStatus('ready');setChapter(0);setCaption(0);setClock(0);setCurrent({text:'',cut:true,n:0});let shownHeadline:string|null='',shownCaption=0,cutNext=false,headlineN=0;
  // a seek must clear the outgoing headline instantly (no drift-off), so scripted captures and scrubbing never show a stale word
  const cutHeadline=()=>{shownHeadline=null;cutNext=true;};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame=0,burstFrame=0,wake:ReturnType<typeof setTimeout>|undefined,last=0,lastDraw=0,lastUI=0,disposed=false,width=1,height=1,dpr=1,drawnChapter=-1,lastPaintTime=-1,visible=true,scripted=false,introTimer:ReturnType<typeof setTimeout>|undefined,burstUntil=0,lastMove=0;
  const tray={bottom:0,right:0},touches:Touch[]=[];
  const seconds=(i:number)=>chapterSeconds(story,i);
  // chapters mode: the element may already hold the NEXT chapter's clip during the passage tail (see tick), which is not this chapter's clock
  const audioLive=()=>!s.audioFailed&&!scripted&&media.readyState>=2&&!media.ended&&(track||(Boolean(story.chapters[s.chapter].audio)&&loadedFor===s.chapter));
  const visualTime=()=>track?(audioLive()?media.currentTime:s.time):(audioLive()?starts[s.chapter]+Math.min(media.currentTime,seconds(s.chapter)):s.time);
  const paint=(now=performance.now())=>{
   if(disposed)return;const time=visualTime(),f=resolveFrame(story,time,track?undefined:s.chapter);
   const sheet=acquireSheet(ctx,width,height,dpr,story.spec,tray);
   ctx.setTransform(1,0,0,1,0,0);
   const frame={sheet,time,chapter:f.chapter,chapterTime:f.chapterTime,progress:f.progress,seconds:f.seconds,cue:f.cue,cueTime:f.cueTime,reducedMotion:reduced,width,height,captionChapter:f.captionChapter};
   // A story error must never leave the sheet unprinted: press() always lays paper and whatever plates were drawn.
   try{story.draw(frame);
    if(story.touch&&touches.length){const m=sheet.getTransform().inverse();for(const t of touches){const age=(now-t.at)/1000;if(age>TOUCH_LIFE)continue;const p=m.transformPoint(new DOMPoint(t.x*dpr,t.y*dpr));sheet.save();story.touch(sheet,p.x,p.y,reduced?0:age,t.seed,frame);sheet.restore();}}
    delete el.dataset.risoError;}
   catch(error){el.dataset.risoError=String((error as Error)?.message??error);if(process.env.NODE_ENV!=='production')console.error('riso story draw failed',story.id,time.toFixed(2),error);}
   sheet.press(f.chapter);
   if(track&&f.chapter!==drawnChapter&&drawnChapter>=0)seam(f.chapter);
   const headlineNow=s.status==='ready'?'':f.headline;if(headlineNow!==shownHeadline){shownHeadline=headlineNow;setCurrent({text:headlineNow,cut:cutNext,n:++headlineN});cutNext=false;}
   if(f.captionChapter!==shownCaption){shownCaption=f.captionChapter;setCaption(f.captionChapter);}
   lastPaintTime=time;drawnChapter=f.chapter;el.dataset.time=time.toFixed(2);el.dataset.draws=String(Number(el.dataset.draws??0)+1);
  };
  const stopFrame=()=>{if(frame)cancelAnimationFrame(frame);if(burstFrame)cancelAnimationFrame(burstFrame);clearTimeout(wake);frame=burstFrame=0;wake=undefined;last=0;};
  const failAudio=()=>{s.audioFailed=true;setAudioFailed(true);};media.addEventListener('error',failAudio);
  const loadAudio=(index:number)=>{s.audioFailed=false;setAudioFailed(false);loadedFor=index;const source=track?(story.audio.mode==='track'?story.audio.src:undefined):story.chapters[index].audio;if(source){if(sourceKey!==source||media.error){sourceKey=source;media.src=track?source:narrationBuffer.take(source);media.load();}else{media.currentTime=0;}}else{sourceKey='';media.removeAttribute('src');media.load();failAudio();}};
  const startAudio=()=>{if(disposed||!islandNarrationAllowed()||document.hidden||!visible||s.status!=='playing'||media.ended||scripted)return;if(!track&&(!story.chapters[s.chapter].audio||loadedFor!==s.chapter))return;void media.play().then(()=>{if(disposed||!islandNarrationAllowed())media.pause();}).catch(error=>{if(disposed||error?.name==='AbortError')return;if(error?.name==='NotAllowedError'){pause();}else failAudio();});};
  const setPhase=(next:Status)=>{s.status=next;setStatus(next);};
  const seam=(index:number)=>{setChapter(index);if(!reduced&&s.status==='playing'&&typeof navigator.vibrate==='function'){try{navigator.vibrate(8);}catch{}}};
  const finish=()=>{s.time=duration;media.pause();setPhase('finished');setClock(Math.round(duration));paint();if(!reported.current){reported.current=true;completion.current?.();}};
  const pause=(redraw=true)=>{clearTimeout(introTimer);introTimer=undefined;media.pause();stopFrame();if(s.status!=='playing')return;setPhase('paused');if(redraw)paint();};
  const tick=(now:number)=>{frame=0;if(disposed||!islandNarrationAllowed()||document.hidden||!visible||s.status!=='playing')return;const dt=last?Math.min(.15,(now-last)/1000):0;last=now;
   if(track){if(audioLive())s.time=media.currentTime;else if(media.ended)s.time=duration;else if(s.audioFailed||scripted||!media.getAttribute('src'))s.time+=dt;if(s.time>=duration&&(s.audioFailed||media.ended||!media.getAttribute('src'))){finish();return;}}
   else{const next=starts[s.chapter]+seconds(s.chapter),tail=loadedFor!==s.chapter||media.ended;
    // Passage tail (stutter audit, Oct 4 2026): each clip ends ~.65–.74 s before its chapter (the forward passage). Once it has ended the
    // clock runs on frame time to the chapter end so the passage plays (it used to jump to `next`, cutting every seam), and the next
    // chapter's clip (the prefetched blob) loads on the same Audio element meanwhile so it starts on the seam without a load wait.
    if(audioLive())s.time=starts[s.chapter]+Math.min(media.currentTime,seconds(s.chapter));else if(s.audioFailed||scripted||!media.getAttribute('src'))s.time+=dt;else if(tail)s.time=Math.min(next,s.time+dt);
    if(media.ended&&loadedFor===s.chapter&&s.chapter<story.chapters.length-1&&story.chapters[s.chapter+1].audio)loadAudio(s.chapter+1);
    if(s.time>=next){
     // Do not cut an unfinished narration when playback buffering runs late. Hold at exactly `next`: the forced chapter index keeps the
     // chapter, frameFor clamps chapterTime to the chapter length, and the held frame equals the next chapter's frame 0 pixel for pixel.
     if(!s.audioFailed&&story.chapters[s.chapter].audio&&!tail){s.time=next;}else if(s.chapter===story.chapters.length-1){finish();return;}else{s.chapter++;s.time=starts[s.chapter];seam(s.chapter);if(loadedFor!==s.chapter)loadAudio(s.chapter);startAudio();}
    }}
   if((!reduced&&now-lastDraw>=1000/24-1&&(s.time!==lastPaintTime||touches.some(t=>lastDraw<t.at+TOUCH_LIFE*1000)))||drawnChapter!==(track?resolveFrame(story,s.time).chapter:s.chapter)){paint(now);lastDraw=now;}
   if(now-lastUI>=250){setClock(s.time);lastUI=now;}
   // Sleep on a timer until the next drawn frame is due (reduced motion: a slow poll for the chapter stills) instead of waking at
   // display rate (60–120/s) to draw 24, as CardFilmPlayer does (QA Oct 16 2026: 60 rAF/s for 20 draws/s).
   const wait=reduced?REDUCED_POLL_MS:lastDraw+1000/24-1-performance.now();
   if(wait>4)wake=setTimeout(()=>{wake=undefined;if(!disposed&&!frame)frame=requestAnimationFrame(tick);},wait);else frame=requestAnimationFrame(tick);
  };
  const resume=()=>{if(disposed||!islandNarrationAllowed()||document.hidden||!visible||s.status!=='playing')return;last=0;startAudio();if(burstFrame){cancelAnimationFrame(burstFrame);burstFrame=0;}if(!frame&&!wake)frame=requestAnimationFrame(tick);};
  const play=()=>{if(disposed)return;if(document.hidden||!visible){setPhase('paused');return;}if(s.status==='finished'){s.time=0;s.chapter=0;setChapter(0);setClock(0);if(track)media.currentTime=0;loadAudio(0);}setPhase('playing');resume();};
  const seek=(index:number)=>{stopFrame();media.pause();cutHeadline();s.chapter=index;s.time=starts[index];setChapter(index);setClock(Math.floor(starts[index]));loadAudio(index);paint();if(s.status==='finished')setPhase('paused');if(s.status==='playing')resume();};
  const seekTime=(time:number)=>{const at=Math.max(0,Math.min(duration,time));cutHeadline();s.time=at;if(media.getAttribute('src')&&!s.audioFailed){try{media.currentTime=at;}catch{}}setClock(at);if(s.status==='finished')setPhase('paused');paint();};
  const measureTray=()=>{const bar=node.querySelector<HTMLElement>('[data-story-playback-bar]');if(!bar)return false;const a=el.getBoundingClientRect(),b=bar.getBoundingClientRect(),bottom=Math.max(0,a.bottom-b.top),right=Math.max(0,a.right-b.left),changed=bottom!==tray.bottom||right!==tray.right;tray.bottom=bottom;tray.right=right;return changed;};
  const resize=()=>{const rect=el.getBoundingClientRect(),nextWidth=Math.max(1,rect.width),nextHeight=Math.max(1,rect.height),nextDpr=Math.min(window.devicePixelRatio||1,1.5);if(width===nextWidth&&height===nextHeight&&dpr===nextDpr)return;width=nextWidth;height=nextHeight;dpr=nextDpr;el.width=Math.round(width*dpr);el.height=Math.round(height*dpr);measureTray();paint();};
  const observer=new ResizeObserver(()=>resize());observer.observe(el);
  // Caption/clock text changes usually leave the tray size unchanged. Measure only real layout changes.
  const trayObserver=new ResizeObserver(()=>{if(measureTray()&&s.status!=='playing')paint();});
  let observedBar:HTMLElement|null=null;
  const observeTray=()=>{const bar=node.querySelector<HTMLElement>('[data-story-playback-bar]');if(bar===observedBar)return;if(observedBar)trayObserver.unobserve(observedBar);observedBar=bar;if(bar)trayObserver.observe(bar);};
  // Read mode replaces the tray; watch only direct children to reconnect on return.
  const trayMountObserver=new MutationObserver(observeTray);trayMountObserver.observe(node,{childList:true});observeTray();
  loadAudio(0);resize();
  const visibility=new IntersectionObserver(entries=>{const wasVisible=visible;visible=Boolean(entries[0]?.isIntersecting);if(!visible)pause();else if(!wasVisible)paint();});visibility.observe(node);
  const hide=()=>{if(document.hidden)pause();};document.addEventListener('visibilitychange',hide);
  const keys=(e:KeyboardEvent)=>{if(e.target instanceof HTMLElement&&e.target.closest('button,input,a,textarea,select'))return;if(e.code==='Space'){e.preventDefault();s.status==='playing'?pause():play();}};node.addEventListener('keydown',keys);
  // Micro-interactions: touches feed story.touch; while paused a touch wakes a bounded 0.8 s burst, then the canvas sleeps again.
  const burst=(now:number)=>{burstFrame=0;if(disposed||s.status==='playing')return;if(now>burstUntil){paint(now);return;}paint(now);burstFrame=requestAnimationFrame(burst);};
  const addTouch=(e:PointerEvent)=>{if(!story.touch)return;const rect=el.getBoundingClientRect(),now=performance.now();touches.push({x:e.clientX-rect.left,y:e.clientY-rect.top,at:now,seed:Math.floor(now)%997});while(touches.length>MAX_TOUCHES)touches.shift();for(let i=touches.length-1;i>=0;i--)if(now-touches[i].at>TOUCH_LIFE*1000)touches.splice(i,1);
   if(s.status!=='playing'){burstUntil=reduced?now:now+TOUCH_LIFE*1000;if(!burstFrame)burstFrame=requestAnimationFrame(burst);}};
  const down=(e:PointerEvent)=>{if(e.button!==0&&e.pointerType==='mouse')return;try{el.setPointerCapture(e.pointerId);}catch{}addTouch(e);};
  const move=(e:PointerEvent)=>{if(!(e.buttons&1)&&e.pointerType==='mouse')return;const now=performance.now();if(now-lastMove<70)return;lastMove=now;addTouch(e);};
  el.addEventListener('pointerdown',down,{passive:true});el.addEventListener('pointermove',move,{passive:true});
  control.current={play,pause,seek,seekTime,redraw:paint};
  if(process.env.NODE_ENV!=='production'){(node as HTMLDivElement&{filmControls?:unknown}).filmControls=control.current;
   (window as Window&{__risoFrame?:unknown}).__risoFrame=(time:number)=>{stopFrame();media.pause();scripted=true;cutHeadline();if(s.status==='playing')setPhase('paused');const f=frameFor(story,time);s.time=time;s.chapter=f.chapter;setChapter(f.chapter);setClock(time);paint();return{...f,width,height};};}
  // Opening a story is the viewer's intent to watch. Audio-policy rejection falls back to the visible play control through startAudio().
  if(origin&&!reduced)introTimer=setTimeout(()=>{if(!document.hidden)play();},matchMedia('(max-width:600px), (pointer:coarse)').matches?120:1350);else if(!document.hidden)play();
  return()=>{disposed=true;releaseNarration();clearTimeout(introTimer);stopFrame();observer.disconnect();trayObserver.disconnect();trayMountObserver.disconnect();visibility.disconnect();media.pause();media.removeEventListener('playing',prepareNext);media.removeEventListener('error',failAudio);media.removeAttribute('src');media.load();narrationBuffer.dispose();audio.current=null;document.removeEventListener('visibilitychange',hide);node.removeEventListener('keydown',keys);el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);if(process.env.NODE_ENV!=='production')delete(window as Window&{__risoFrame?:unknown}).__risoFrame;siblings.forEach((child,i)=>child.inert=oldInert[i]);releaseWorld();previous?.focus?.({preventScroll:true});};
 // Story identity owns one timeline and one audio element for its full lifetime.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[story]);
 // Headline overlay: 1–2 words at most (resolved per frame in paint); arrives popping into register, leaves drifting off-register.
 // A leaving word drifts off-register for .2 s before the next pops (data-wait delays the pop), so two words never overprint; a cut (seek) replaces instantly.
 useEffect(()=>{setHeadline(list=>{if(current.cut)return current.text?[{id:++headlineId.current,text:current.text,leaving:false,wait:false}]:[];const live=list.find(h=>!h.leaving);if((live?.text??'')===current.text)return list;const next=list.map(h=>({...h,leaving:true}));if(current.text)next.push({id:++headlineId.current,text:current.text,leaving:false,wait:Boolean(live)});return next;});},[current]);
 const finishDismiss=()=>onClose();
 const close=()=>{if(exiting)return;control.current.pause(false);if(matchMedia('(prefers-reduced-motion: reduce)').matches){finishDismiss();return;}if(matchMedia('(max-width:600px), (pointer:coarse)').matches){setEntering(false);setExiting(true);closeTimer.current=setTimeout(finishDismiss,170);}else if(origin){setEntering(false);setExiting(true);}else finishDismiss();};
 const toggleSound=()=>{const next=!state.current.muted;state.current.muted=next;setMuted(next);if(audio.current){audio.current.muted=next;if(!next&&audio.current.volume===0)audio.current.volume=.5;}};
 const key=story.spec.inks[story.spec.order[story.spec.order.length-1]]??'#22366b',echo=story.spec.inks[story.spec.order[0]]??'#ff48b0';
 const style={'--paper':story.spec.paper,'--key':key,'--echo':echo} as CSSProperties;

 return <div ref={root} className={`${styles.film} ${entering?styles.entering:''} ${exiting?styles.exiting:''}`} style={style} onAnimationEnd={e=>{if(e.target===e.currentTarget&&e.animationName.includes('mobileStoryEnter'))setEntering(false);}} data-story-view data-path-film={story.id} data-riso-story data-story-complete={status==='finished'} role="dialog" aria-modal="true" aria-label={story.title} tabIndex={-1} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const items=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),[href],input')).filter(item=>item.getClientRects().length>0),first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
  {(entering||exiting)&&origin&&<div className={`${styles.entryCircle} ${exiting?styles.exitCircle:''}`} aria-hidden="true" onAnimationEnd={e=>{if(exiting&&(e.animationName.includes('entryExit')||e.animationName.includes('entryFade')))finishDismiss();else if(e.animationName.includes('entryFade'))setEntering(false);}} style={{'--entry-x':`${origin.x-offset.x}px`,'--entry-y':`${origin.y-offset.y}px`,'--entry-r':`${Math.min(origin.size,origin.height)/2}px`,'--entry-cover':`${Math.ceil(Math.hypot(Math.max(origin.x-offset.x,(root.current?.clientWidth??window.innerWidth)-(origin.x-offset.x)),Math.max(origin.y-offset.y,(root.current?.clientHeight??window.innerHeight)-(origin.y-offset.y)))+8)}px`,'--entry-color':origin.color} as CSSProperties}/>}
  {entering&&origin&&<div className={styles.entryButton} aria-hidden="true" style={{left:origin.x-offset.x,top:origin.y-offset.y,width:origin.size,height:origin.height,borderRadius:origin.radius,backgroundColor:origin.color}}><svg viewBox="0 0 24 24" width="29" height="29" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 6v15M6 9h3m6 0h3M6 13h3m6 0h3"/></svg></div>}
  <canvas ref={canvas} className={styles.canvas} role="img" aria-label={`${story.title}: a printed ${story.theme.toLowerCase()} story`}/>
  <header className={styles.header}><h1>{story.title}</h1><DoneButton onDone={close}/></header>
  <div className={styles.label} aria-hidden="true">{headline.map(h=><h2 key={h.id} data-leaving={h.leaving||undefined} data-wait={h.wait&&!h.leaving||undefined} data-text={h.text} onAnimationEnd={e=>{if(e.animationName.includes('headlineLeave'))setHeadline(list=>list.filter(item=>item.id!==h.id));}}>{h.text}</h2>)}</div>
  <StoryPlaybackBar title={story.title} playing={status==='playing'} started={status!=='ready'} completed={status==='finished'} muted={muted} time={clock} duration={duration} caption={story.chapters[track?caption:chapter].narration} captionStart={starts[track?caption:chapter]} captionDuration={chapterSeconds(story,track?caption:chapter)} transcript={story.chapters} segments={track?segments:undefined} ageNote={story.ageNote} chapter={chapter}
   onToggle={()=>status==='playing'?control.current.pause():control.current.play()} onReplay={()=>{if(track)control.current.seekTime(0);else control.current.seek(0);control.current.play();}} onMute={toggleSound} onPause={()=>control.current.pause()} onSeekChapter={track?index=>control.current.seekTime(segmentStarts[index]):index=>control.current.seek(index)} error={audioFailed?'Narration couldn’t load. You can keep watching with captions.':undefined}/>
 </div>;
}

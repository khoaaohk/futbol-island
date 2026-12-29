'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {trackStart} from '@/lib/analytics/startEvents';
import styles from './Title.module.css';

/**
 * The title screen's pictures (owner, Dec 29 2026, "make version 1 live"): the player on the beach with one foot on the ball, then what you do on
 * the island: play a match, ride, fly, surf, dive, and round again. Real pictures of the game (public/title, three crops: tall phone, short
 * phone, wide screen; AVIF with WebP behind it; a device loads one crop). The sun stands at the same spot of the screen in every picture, so it
 * stays while the island changes round it; at each change it shines up for a moment.
 *
 * Load: the first picture is in the static HTML (17-36 KB) and nothing else is asked for until the page has loaded. Each next one is fetched
 * while the one before it is seen, and shown only once it is decoded.
 * Memory and heat: at most three pictures are mounted (the one seen, the one fading out, the next); only opacity and scale move, on the
 * compositor; no frame loop. It rests in a hidden tab, under an open sheet, after two rounds nobody touched, and from the tap on Play / Start on
 * the pictures not seen are let go (the game needs that memory). Reduced motion or data saving: the first picture stays.
 */
type Crop='tall'|'short'|'wide';
export const TITLE_SCENES=[
 {id:'beach',tint:'',alt:'Your player stands on the beach and smiles at you, one foot on the ball. Across the water the island town and its lighthouse stand under a low sun.'},
 {id:'run',tint:'land',alt:'Your player runs with the ball in a match in town.'},
 {id:'ride',tint:'land',alt:'Your player rides a moped through town.'},
 {id:'fly',tint:'land',alt:'Your player flies over the town with a jetpack.'},
 {id:'surf',tint:'sea',alt:'Your player surfs inside the tunnel of a turquoise wave.'},
 {id:'dive',tint:'sea',alt:'Your player drives a football submarine over colourful coral among fish.'},
] as const;
/** Where the pictures' sun lies, as a part of the picture's height (the same in every scene of a crop). */
const SUN:Record<Crop,number>={tall:.318,short:.325,wide:.335};
const WIDE='(min-width:600px) and (min-aspect-ratio:1/1)',SHORT='(max-height:740px),(min-width:600px)';
export const HOLD_MS=3400,FADE_MS=1500,REST_AFTER=TITLE_SCENES.length*2,FIRST_PIC_BANDS=[[1e3,'st:pic_1'],[3e3,'st:pic_3'],[6e3,'st:pic_6'],[Infinity,'st:pic_more']] as const;
/** The band of how long the first picture took to arrive, from the start of the visit: a total, no times leave the device. */
export const firstPicBand=(ms:number)=>FIRST_PIC_BANDS.find(([max])=>ms<max)![1];

const src=(id:string,crop:Crop,type:'avif'|'webp')=>`/title/${id}-${crop}.${type}`;

export default function TitleScenes(){
 const box=useRef<HTMLDivElement>(null),[now,setNow]=useState(0),[old,setOld]=useState<number|null>(null),[next,setNext]=useState<number|null>(null),[turns,setTurns]=useState(0);
 // The beat: one timer at a time. Refs, because the listeners below live as long as the screen.
 const st=useRef({now:0,next:null as number|null,quiet:0,timer:undefined as ReturnType<typeof setTimeout>|undefined,fading:false});
 useEffect(()=>{
  const el=box.current,screen=el?.closest<HTMLElement>('[data-title-scene]');if(!el||!screen)return;const s=st.current;
  const sun=()=>{const m=el.querySelector<HTMLImageElement>('[data-on] img'),crop=/-(tall|short|wide)\./.exec(m?.currentSrc??'')?.[1] as Crop|undefined;if(!m||!crop||!m.naturalWidth)return;
   const W=el.clientWidth,H=el.clientHeight,h=Math.max(H,W*m.naturalHeight/m.naturalWidth),y=parseFloat(getComputedStyle(m).objectPosition.split(' ')[1])/100;el.style.setProperty('--sun',`${Math.round(SUN[crop]*h-(h-H)*y)}px`);};
  sun();window.addEventListener('resize',sun);
  const net=(navigator as Navigator&{connection?:{saveData?:boolean}}).connection;
  const first=el.querySelector('img'),count=setTimeout(()=>{const e=first&&performance.getEntriesByName(first.currentSrc)[0] as PerformanceResourceTiming|undefined;if(e?.responseEnd)trackStart(firstPicBand(e.responseEnd));},2500);
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches||net?.saveData;
  const launched=()=>screen.hasAttribute('data-launch')||screen.hasAttribute('data-exit');
  const resting=()=>document.hidden||!el.offsetParent||s.quiet>=REST_AFTER||!!document.querySelector('[data-save-sheet]');
  const turn=()=>{s.timer=undefined;if(launched())return;
   if(resting()){if(!document.hidden&&s.quiet<REST_AFTER)beat();return;}
   const n=s.next,m=n===null?null:el.querySelector<HTMLImageElement>(`[data-scene="${TITLE_SCENES[n].id}"] img`);if(n===null||!m){beat();return;}
   m.decode().then(()=>{if(launched()||document.hidden){beat();return;}
    const was=s.now;s.now=n;s.next=null;s.quiet++;s.fading=true;setOld(was);setNow(n);setNext(null);setTurns(t=>t+1);
    s.timer=setTimeout(()=>{s.fading=false;setOld(null);if(launched())return;s.next=(n+1)%TITLE_SCENES.length;setNext(s.next);beat();},FADE_MS+60);
   },()=>beat(4000));};
  const beat=(ms=HOLD_MS)=>{clearTimeout(s.timer);if(launched())return;s.timer=setTimeout(turn,ms);};
  const wake=()=>{const slept=s.quiet>=REST_AFTER;s.quiet=0;if(slept&&!s.fading)beat();};
  const onVisibility=()=>{if(s.fading)return;clearTimeout(s.timer);if(!document.hidden)beat();};
  const go=()=>{sun();s.next=1;setNext(1);beat();};
  // Play / Start on: the island is being built now; only the picture that is seen stays.
  const launch=new MutationObserver(()=>{if(!launched())return;clearTimeout(s.timer);s.next=null;s.fading=false;setNext(null);setTimeout(()=>setOld(null),FADE_MS);});
  if(!still){launch.observe(screen,{attributes:true,attributeFilter:['data-launch','data-exit']});
   document.addEventListener('visibilitychange',onVisibility);screen.addEventListener('pointerdown',wake,{passive:true});window.addEventListener('keydown',wake);
   if(document.readyState==='complete')go();else window.addEventListener('load',go,{once:true});}
  return()=>{clearTimeout(s.timer);clearTimeout(count);launch.disconnect();window.removeEventListener('resize',sun);window.removeEventListener('load',go);window.removeEventListener('keydown',wake);
   document.removeEventListener('visibilitychange',onVisibility);screen.removeEventListener('pointerdown',wake);};
 },[]);
 return <div ref={box} className={styles.scenes} data-title-scenes>
  {TITLE_SCENES.map((c,i)=>i!==now&&i!==old&&i!==next?null:<picture key={c.id} className={styles.pic} data-scene={c.id} data-tint={c.tint||undefined} data-on={i===now?'':undefined} data-old={i===old?'':undefined} data-first={i===0&&turns===0?'':undefined} style={{zIndex:i===now?1:i===old?0:2} as CSSProperties}>
   <source media={WIDE} type="image/avif" srcSet={src(c.id,'wide','avif')}/><source media={WIDE} srcSet={src(c.id,'wide','webp')}/>
   <source media={SHORT} type="image/avif" srcSet={src(c.id,'short','avif')}/><source media={SHORT} srcSet={src(c.id,'short','webp')}/>
   <source type="image/avif" srcSet={src(c.id,'tall','avif')}/>{/* Later pictures carry no src: React makes the <img> before it stands in its <picture>, and Safari then fetched the src as well (two files a picture). */}<source srcSet={src(c.id,'tall','webp')}/>
   {/* A plain picture on purpose: art-directed crops of files that are already small; next/image would add a request per size. */}
   {/* eslint-disable-next-line @next/next/no-img-element */}
   <img src={i===0&&turns===0?src(c.id,'tall','webp'):undefined} alt={i===now?c.alt:''} decoding={i===0&&turns===0?'sync':'async'} fetchPriority={i===0&&turns===0?'high':'low'} draggable={false}/>
  </picture>)}
  {turns>0&&<i key={turns} className={styles.flare} aria-hidden="true"/>}
 </div>;
}

import {trackStart} from '@/lib/analytics/startEvents';

/**
 * The title screen's changing pictures (Dec 29 2026): the beach, then what you do on the island: play a match, ride, fly, surf, dive, and round
 * again. The sun stands at the same spot of the screen in every picture, so it stays while the island changes round it; at each change it shines
 * up for a moment. Fetched by TitleScene.tsx after the page has loaded (its own small file: nothing in front of Start or the game).
 *
 * Load: each next picture is fetched while the one before it is seen, and shown only once it is decoded.
 * Memory and heat: at most three pictures are mounted (the one seen, the one fading out, the next); only opacity and scale move, on the
 * compositor; no frame loop. A tap anywhere beside the buttons fades to the next scene at once (owner, Dec 29 2026). It rests in a hidden tab, under an open sheet, after two rounds nobody touched, and from the tap on Play / Start on
 * the pictures not seen are let go (the game needs that memory). Reduced motion or data saving: the first picture stays until a tap.
 */
type Crop='tall'|'short'|'wide';
export const TITLE_SCENES:readonly (readonly [id:string,tint:string,alt:string])[]=[
 ['beach','','Your player on the beach, one foot on the ball.'],
 ['run','land','Your player runs with the ball in a match in town.'],
 ['ride','land','Your player rides a moped through town.'],
 ['fly','land','Your player flies over the town with a jetpack.'],
 ['tube','sea','Your player surfs inside the tunnel of a turquoise wave.'],
 ['dive','sea','Your player drives a football submarine over colourful coral among fish.'],
];
/** Where the pictures' sun lies, as a part of the picture's height (the same in every scene of a crop). */
const SUN:Record<Crop,number>={tall:.318,short:.325,wide:.335};
export const HOLD_MS=3400,FADE_MS=1500,REST_AFTER=TITLE_SCENES.length*2,FIRST_PIC_BANDS=[[1e3,'st:pic_1'],[3e3,'st:pic_3'],[6e3,'st:pic_6'],[Infinity,'st:pic_more']] as const;
/** The band of how long the first picture took to arrive, from the start of the visit: a total, no times leave the device. */
export const firstPicBand=(ms:number)=>FIRST_PIC_BANDS.find(([max])=>ms<max)![1];

/** Runs the show in `box` (its first child is the static first picture) until the returned function is called. */
export function runTitleShow(screen:HTMLElement,box:HTMLElement):()=>void{
 const net=(navigator as Navigator&{connection?:{saveData?:boolean}}).connection,still=matchMedia('(prefers-reduced-motion: reduce)').matches||!!net?.saveData;
 const N=TITLE_SCENES.length,first=box.querySelector<HTMLElement>('[data-scene]')!;
 let now=0,seen=first,next:HTMLElement|null=null,old:HTMLElement|null=null,quiet=0,fading=false,busy=false,again=false,timer:ReturnType<typeof setTimeout>|undefined;
 const sun=()=>{const m=seen.querySelector('img'),crop=/-(tall|short|wide)\./.exec(m?.currentSrc??'')?.[1] as Crop|undefined;if(!m||!crop||!m.naturalWidth)return;
  const W=box.clientWidth,H=box.clientHeight,h=Math.max(H,W*m.naturalHeight/m.naturalWidth),y=parseFloat(getComputedStyle(m).objectPosition.split(' ')[1])/100;box.style.setProperty('--sun',`${Math.round(SUN[crop]*h-(h-H)*y)}px`);};
 // The next picture: a copy of the first one's markup with the scene's files. No src on the <img>: Safari would fetch it beside the <source>.
 const mount=()=>{const [id,tint]=TITLE_SCENES[(now+1)%N],p=first.cloneNode(true) as HTMLElement,m=p.querySelector('img')!;
  for(const a of ['data-on','data-first','data-old'])p.removeAttribute(a);p.dataset.scene=id;if(tint)p.dataset.tint=tint;else delete p.dataset.tint;p.style.zIndex='2';
  const own=(s:string)=>s.replace(/title\/\w+-/,`title/${id}-`);const last=document.createElement('source');last.srcset=own(first.querySelector('img')!.getAttribute('src')!);
  p.querySelectorAll('source').forEach(s=>{s.srcset=own(s.getAttribute('srcset')!);});m.before(last);m.removeAttribute('src');m.alt='';m.decoding='async';m.setAttribute('fetchpriority','low');box.append(p);next=p;};
 const launched=()=>screen.hasAttribute('data-launch')||screen.hasAttribute('data-exit');
 const resting=()=>document.hidden||!box.offsetParent||quiet>=REST_AFTER||!!document.querySelector('[data-save-sheet]');
 const beat=(ms=HOLD_MS)=>{clearTimeout(timer);if(!still&&!launched())timer=setTimeout(turn,ms);};
 const turn=()=>{if(launched()||busy)return;
  if(resting()){if(!document.hidden&&quiet<REST_AFTER)beat();return;}
  const p=next;if(!p){mount();beat();return;}
  busy=true;p.querySelector('img')!.decode().then(()=>{busy=false;if(launched())return;if(document.hidden){beat();return;}
   old=seen;seen=p;next=null;now=(now+1)%N;quiet++;fading=true;
   old.dataset.old='';delete old.dataset.on;old.style.zIndex='0';old.querySelector('img')!.alt='';p.style.zIndex='1';p.querySelector('img')!.alt=TITLE_SCENES[now][2];void p.offsetWidth;p.dataset.on='';
   box.querySelector('[data-flare]')?.remove();const f=document.createElement('i');f.dataset.flare='';f.setAttribute('aria-hidden','true');box.append(f);
   timer=setTimeout(()=>{fading=false;old?.remove();old=null;if(launched())return;if(again||!still)mount();if(again){again=false;turn();}else beat();},FADE_MS+60);
  },()=>{busy=false;beat(4000);});};
 // A tap beside the buttons, links and sheets: the next scene now; one more tap while it fades is kept for the end of the fade.
 const tap=(e:MouseEvent)=>{if(launched()||document.querySelector('[data-save-sheet]')||(e.target as Element).closest?.('a,button,input,label,form,[role=dialog]'))return;
  if(fading){again=true;return;}clearTimeout(timer);if(!next)mount();turn();};
 const wake=()=>{const slept=quiet>=REST_AFTER;quiet=0;if(slept&&!fading)beat();};
 const onVisibility=()=>{if(fading)return;clearTimeout(timer);if(!document.hidden)beat();};
 // Play / Start on: the island is being built now; only the picture that is seen stays.
 const launch=new MutationObserver(()=>{if(!launched())return;clearTimeout(timer);next?.remove();next=null;fading=false;const o=old;old=null;setTimeout(()=>o?.remove(),FADE_MS);});
 sun();window.addEventListener('resize',sun);
 const count=setTimeout(()=>{const e=performance.getEntriesByName(first.querySelector('img')!.currentSrc)[0] as PerformanceResourceTiming|undefined;if(e?.responseEnd)trackStart(firstPicBand(e.responseEnd));},1500);
 if(!launched()){screen.addEventListener('click',tap);launch.observe(screen,{attributes:true,attributeFilter:['data-launch','data-exit']});
  document.addEventListener('visibilitychange',onVisibility);screen.addEventListener('pointerdown',wake,{passive:true});window.addEventListener('keydown',wake);if(!still){mount();beat();}}
 return()=>{clearTimeout(timer);clearTimeout(count);launch.disconnect();window.removeEventListener('resize',sun);window.removeEventListener('keydown',wake);
  document.removeEventListener('visibilitychange',onVisibility);screen.removeEventListener('pointerdown',wake);screen.removeEventListener('click',tap);};
}

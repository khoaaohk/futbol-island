'use client';
/**
 * Title screen → game: the water-loader hand-off (user, Oct 9 2026: "a loading button that fills up like water", then the pink slides
 * down, the island items shrink, the tan sand expands to fill the screen, and the game appears from that tan; no second loader).
 *
 *  1. TitleActions fades the links and other buttons (CSS, [data-launch] on the screen) and the gold pill fills with water.
 *  2. waitForGame(): real loading. The game's code (components/root/gameLoader.ts: Town and its whole module graph) is
 *     imported now (usually already prefetched on idle), and the island is built off screen (islandPreload.ts warmIsland: started at
 *     Start for a new player, at Play otherwise), so the water rises while that happens, and is full when it is done. Until then the level follows
 *     a believable eased curve that never reaches the top; a slow network keeps it rising slowly, never stalling at a fake 100 %.
 *  3. runTanExit(): pill out, pink slides down, island items / characters / props hop away (the loader's own exit motions), then the
 *     island's sand expands to cover the screen (the loader's tan-wipe maths).
 *  4. The caller marks <html data-island-handoff="tan"> (or sessionStorage for a full reload) and `/` switches to the game in place
 *     (enterGame, lib/rootView.ts). The game's
 *     IslandLoading starts as that same plain tan sheet and fades into the island when it is ready (components/IslandLoading.*).
 * Heat: nothing runs before Play; while loading, one rAF loop moves the water (it ends when full) and one CSS wave loop runs
 * (removed with the button); the exit is one-shot WAAPI (transform/opacity); nothing is left running after the hand-off.
 */
import {prebuiltWanted,prebuiltPath,prebuiltWaitCap,PB_WAIT_CAP_MS} from '@/lib/prebuiltPath';import {packProgress} from '@/lib/town/prebuiltSignals';import {startLoadProgress,loadLevel,loadProgressState,noteBytes} from '@/lib/loadProgress';import {flOn} from '@/lib/fastload';
import {loadGame} from '../root/gameLoader';
import {islandWarmSettled} from '../root/islandPreload';
export const TAN='#dfc587';
export const HANDOFF_KEY='fi2-island-handoff';
export const markTanHandoff=()=>{document.documentElement.dataset.islandHandoff='tan';};
export const markTanReload=()=>{try{sessionStorage.setItem(HANDOFF_KEY,'tan');}catch{/* the reload then shows the normal loader */}};

/** The water level over time before the game is ready: rises fast, then slows, and stays below `cap`. */
export const waitingLevel=(ms:number,cap=.9)=>cap*(1-Math.exp(-ms/900));
/** Next water level: eases toward the target; once ready it fills to the top (never faster than `minMs` in total). */
export function nextLevel(level:number,ms:number,dt:number,ready:boolean,minMs=1100,pack:number|null=null){
 // release-2: `pack` (0..1, the pre-built packs' bytes in, only while the pre-built path is wanted and not given up): time fills to
 // PACK_TIME_CAP, the bytes the rest up to .9, so a 30 s pack download keeps the water moving; never goes down.
 const wait=pack===null?waitingLevel(ms):Math.max(waitingLevel(ms,PACK_TIME_CAP),PACK_TIME_CAP+(.9-PACK_TIME_CAP)*pack);
 const target=ready&&ms>=minMs?1:Math.min(ready?1:.9,wait);
 // prebuilt-5 (Dec 1 2026): once the island is ready the last ~10 % fills in ~0.25 s (it eased in ~0.9 s: a wait in front of the game)
 const next=Math.min(1,level+(target-level)*Math.min(1,dt*(target===1?18:5)));
 return pack===null?next:Math.max(level,next);
}
export const PACK_TIME_CAP=.6;

/** Load the game's code (shared with RootSwitch, which renders it) and let the island warm-up finish (components/root/
 *  islandPreload.ts: Play starts it if Start had not already). Resolves when both are done, or after `timeoutMs` (RootSwitch then
 *  shows the island loader until the code arrives, and Town finishes any unbuilt slices itself). */
export function waitForGame(timeoutMs=PB_WAIT_CAP_MS/* SPEED-1 (Dec 29 2026): was 20 s for an island built on the phone: a slow one needs 30 to 45 s, and Town then did the rest in one go (a 17 to 22 s frozen page on a chip slowed four times) */):Promise<void>{
 // ?prebuilt=1: the warm build waits for the streamed packs; if the fill gave up, Town would take the island unfinished ('taken-early')
 // and the device would build the whole island AGAIN (a real iPhone 13 died that way, Nov 30). Keep the fill up until it is done.
 let pb=false;try{pb=prebuiltWanted();}catch{}/* release-2: the resolver (lib/prebuiltPath.ts) */
 // flip-2 (verify W1): the cap reached while the packs still load = a COUNTED 'wait-cap' failure (not the ignored 'taken-early')
 let capped=false;
 return Promise.race([loadGame().then(()=>islandWarmSettled()),new Promise<void>(r=>setTimeout(()=>{capped=true;r();},timeoutMs))]).then(()=>{if(capped&&pb)prebuiltWaitCap();});
}

/** fastload-1 (fl_title): the island was already built behind the title (ready within QUICK_READY_MS of the tap): the water still rises
 *  and fills, in QUICK_MIN_MS instead of 1100 ms (nothing is left to wait for). `&fl_title=0` = 1100 ms as before. */
export const QUICK_READY_MS=200,QUICK_MIN_MS=550;
/** Rise the water in `fill` (translateY from 100 % to 0) until the game is ready. Resolves when full. */
export function runWaterFill(fill:HTMLElement,{reduced=false,onLevel}:{reduced?:boolean;onLevel?:(l:number)=>void}={}):Promise<void>{
 let ready=false,quick=false;const t0=performance.now();void waitForGame().then(()=>{ready=true;quick=performance.now()-t0<QUICK_READY_MS&&flOn('title');});
 let pbFill=false;try{pbFill=prebuiltWanted();}catch{pbFill=false;}
 return new Promise(resolve=>{
  let level=0,start=0,last=0,shown=-1;
  const paint=()=>{fill.style.transform=`translateY(${((1-level)*100).toFixed(2)}%)`;const pct=Math.round(level*10)*10;if(pct!==shown){shown=pct;onLevel?.(pct);}};
  const frame=(t:number)=>{if(!start)start=last=t;const dt=Math.min(.05,(t-last)/1000);last=t;
   const pk=pbFill&&prebuiltPath()!=='device'?packProgress()??0:null;// release-2: null on the default (dark) path = the live fill
   level=reduced&&ready?1:nextLevel(level,t-start,dt,ready,quick?QUICK_MIN_MS:1100,pk);paint();
   if(level>=.999){level=1;paint();resolve();return;}
   requestAnimationFrame(frame);};
  requestAnimationFrame(frame);
 });
}

/** fastload-1 fl_fill (Dec 1 2026, owner: the water should follow the real load, not fill up and then wait): the level is the load's
 *  progress (lib/loadProgress.ts: real milestones weighted by this device's stage times) from the tap to the island's first frame.
 *  The game mounts behind the title cover as soon as its code is in and the warm island has settled (`onHandoff`, the same moment the
 *  old fill reached the top), and the water keeps rising behind nothing until frame 0, when it tops up in ~0.2 s while the cover
 *  fades into the island. Resolves when full (or when the pill goes away). Reduced motion: the same level, no easing. */
export function runProgressFill(fill:HTMLElement,{onLevel,onHandoff}:{reduced?:boolean;onLevel?:(l:number)=>void;onHandoff:()=>void}):Promise<void>{
 const path=prebuiltPath()==='packs'?'pb':prebuiltPath()==='device'?'dev':prebuiltWanted()?'pb':'dev';
 startLoadProgress(path);
 // fastload-2: the game mounts (a synchronous Town scene build, 0.5-1 s) only after the pressed pill has been painted once: with the island
 // already built at the tap (title warm ready, desktop fast path) the mount ran before the first frame and the tap showed nothing for ~650 ms
 const painted=new Promise<void>(r=>{requestAnimationFrame(()=>setTimeout(r,0));});
 void Promise.all([waitForGame(),painted]).then(onHandoff);
 return new Promise(resolve=>{let shown=-1,lastPaint=-1;
  const paint=(level:number)=>{if(Math.abs(level-lastPaint)>=.001||level>=1){lastPaint=level;fill.style.transform=`translateY(${((1-level)*100).toFixed(2)}%)`;}
   const pct=Math.min(100,Math.floor(level*100));if(pct!==shown){shown=pct;onLevel?.(pct);}};
  const frame=()=>{if(!fill.isConnected){resolve();return;}noteBytes(prebuiltPath()==='device'?null:packProgress());/* fastload-2: pack bytes drive the packs path's warm stage */const level=loadLevel();paint(level);fill.dataset.level=level.toFixed(4);
   if(level>=1&&loadProgressState()?.done){resolve();return;}requestAnimationFrame(frame);};
  requestAnimationFrame(frame);});
}

/** The loader's castAway: a hop, then a quick shrink; fully opaque until the last moment, so nothing ghosts over the background. */
const hopAway=(el:Element,delay:number)=>(el as HTMLElement).animate([
 {transform:'none',opacity:1},{transform:'translateY(-6%) scale(1.06)',opacity:1,offset:.35},{transform:'translateY(2%) scale(.45)',opacity:1,offset:.8},{transform:'translateY(4%) scale(.2)',opacity:0}],{
 delay,duration:280,easing:'ease-in',fill:'forwards'});
/** The loader's itemBounceAway: a little lift and squash, then gone. SVG items scale about their own box. */
const bounceAway=(el:SVGElement|HTMLElement,delay:number)=>{el.style.transformBox='fill-box';el.style.transformOrigin='center';
 return el.animate([{transform:'scale(1)',opacity:1},{transform:'translateY(-5px) scale(1.13)',opacity:1,offset:.28},{transform:'translateY(2px) scale(.94)',opacity:1,offset:.48},{transform:'translateY(5px) scale(0)',opacity:0}],{
  delay,duration:340,easing:'ease-in-out',fill:'forwards'});};

/** Steps 3: resolves when the screen is fully tan (a fixed tan sheet covers it). */
export async function runTanExit(screen:HTMLElement,pill:HTMLElement|null,{reduced=false}={}):Promise<void>{
 const q=<E extends Element=HTMLElement>(s:string)=>screen.querySelector<E>(s),qa=(s:string)=>[...screen.querySelectorAll<HTMLElement>(s)];
 const land=q<SVGPathElement>('[data-x="island"] path[fill="#DFC587"]');
 const sheet=document.createElementNS('http://www.w3.org/2000/svg','svg');
 sheet.setAttribute('aria-hidden','true');sheet.setAttribute('data-tan-sheet','');sheet.setAttribute('preserveAspectRatio','none');
 Object.assign(sheet.style,{position:'fixed',zIndex:'40',pointerEvents:'none',overflow:'visible'});
 const vw=innerWidth,vh=innerHeight;
 if(reduced||!land){
  Object.assign(sheet.style,{inset:'0',width:'100%',height:'100%',background:TAN,opacity:'0'});screen.appendChild(sheet);
  await sheet.animate([{opacity:0},{opacity:1}],{duration:reduced?240:400,fill:'forwards'}).finished.catch(()=>{});return;}
 if(pill)pill.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.94)'}],{duration:260,easing:'ease-in',fill:'forwards'});
 // Pink slides down and away; the far hills and the sky's sun / star / sea glints leave.
 // The dark hills ride down WITH the pink (same move): the hill band has a flat bottom that only the pink covers, so it must never
 // be left behind uncovered (Oct 9 2026 fix: a dark rectangle showed when the hills only faded).
 // Quicker (user, Oct 9 2026: "the grass and white thing is still showing, fade that out quicker"): the ground starts as the cast
 // lands its hop, slides faster and fades as it goes, so it's gone well before the sand expands.
 const slide=[{transform:'none',opacity:1},{transform:`translateY(${Math.round(vh*.35)}px)`,opacity:.6,offset:.5},{transform:`translateY(${Math.round(vh*.85)}px)`,opacity:0}],slideTiming:KeyframeAnimationOptions={delay:300,duration:420,easing:'cubic-bezier(.5,0,.3,1)',fill:'forwards'};
 q('[data-x="near"]')?.animate(slide,slideTiming);q('[data-x="far"]')?.animate(slide,slideTiming);
 for(const el of qa('[data-x="glints"],[data-x="sun"],[data-x="star"]'))bounceAway(el,240);
 // Characters and props hop away first (the loader's castAway), before the ground moves, so they leave from where they stand.
 qa('[data-x="cast"]').forEach((el,i)=>hopAway(el,i*50));
 const props=q('[data-x="props"]');if(props)hopAway(props,40);
 const svg=land.ownerSVGElement;
 const items=[...(svg?[...svg.children].filter(c=>c!==land&&c.getAttribute('fill')!=='#78d7df'):[]),...qa('[data-x="island"] svg[data-item]')];
 const DELAYS=[280,420,70,210,0,140];
 // Staggered like the loader's, but compressed so every item is gone (≤ 200+252+340 ms) before the sand starts to expand (820 ms).
 items.forEach((el,i)=>bounceAway(el as SVGElement,200+DELAYS[i%DELAYS.length]*.6));
 // The sand expands to cover the screen (IslandLoading's tanWipe maths: centre, then 2× the screen).
 const r=land.getBoundingClientRect(),b=land.getBBox();
 sheet.setAttribute('viewBox',`${b.x} ${b.y} ${b.width} ${b.height}`);
 Object.assign(sheet.style,{left:`${r.left}px`,top:`${r.top}px`,width:`${r.width}px`,height:`${r.height}px`,transformOrigin:'50% 50%'});
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',land.getAttribute('d')??'');path.setAttribute('fill',TAN);sheet.appendChild(path);
 // Added only when the sand starts to grow (the pink is gone by then): appended at once, its copy of the sand sat ON TOP of the
 // pink for the first 820 ms (user, Oct 9 2026: "the tan portion should be below the pink").
 await new Promise(res=>setTimeout(res,820));
 screen.appendChild(sheet);
 // Grow in place, outward in every direction (user, Oct 9 2026: "the tan needs to stretch out and fill in all directions"): scale about
 // the sand's own centre, enough that its inner blob (≈70% of the box) passes the farthest screen edge on each axis.
 const cx=r.left+r.width/2,cy=r.top+r.height/2,sx=2*Math.max(cx,vw-cx)/(r.width*.7),sy=2*Math.max(cy,vh-cy)/(r.height*.7),k=Math.max(sx,sy);
 await sheet.animate([{transform:'none'},{transform:`scale(${k})`}],
  {duration:700,easing:'cubic-bezier(.45,0,.55,1)',fill:'forwards'}).finished.catch(()=>{});
}

/** A restored save reloads the page (Nov 5 2026, user: no tan sheet before the island on a restore either). Instead of the tan
 *  exit, the title screen fades to its own sea (#2b53e5 + the riso grain, the loading screen's background) with ONLY the full
 *  "Loading…" pill left where it was; the reload's loader (data-island-handoff="pill", components/LoadingHandoffPill.tsx) paints
 *  exactly that from its first frame, then fades into the island. One-shot WAAPI opacity; resolves with the pill's viewport box. */
export const PILL_SEA='#2b53e5';
export async function runPillExit(screen:HTMLElement,pill:HTMLElement|null,{reduced=false}={}):Promise<DOMRect|null>{
 const btn=pill?.querySelector<HTMLElement>('button')??null,r=btn?.getBoundingClientRect()??null;
 const sheet=document.createElement('div');sheet.setAttribute('aria-hidden','true');sheet.setAttribute('data-pill-sheet','');
 Object.assign(sheet.style,{position:'fixed',inset:'0',zIndex:'40',pointerEvents:'none',background:PILL_SEA,opacity:'0'});
 const grain=document.createElement('i');Object.assign(grain.style,{position:'absolute',inset:'0',background:"url('/stories/films/assets/entry-grain.png')",opacity:'.38'});sheet.appendChild(grain);
 screen.appendChild(sheet);
 // The pill itself rides above the sea: a copy at the same box (the original sits inside the faded card's stacking context).
 if(btn&&r){const copy=btn.cloneNode(true) as HTMLElement;copy.removeAttribute('data-landing-play');copy.setAttribute('aria-hidden','true');copy.tabIndex=-1;
  Object.assign(copy.style,{position:'fixed',left:`${r.left}px`,top:`${r.top}px`,width:`${r.width}px`,height:`${r.height}px`,margin:'0',zIndex:'41',boxSizing:'border-box',pointerEvents:'none'});
  screen.appendChild(copy);}
 await sheet.animate([{opacity:0},{opacity:1}],{duration:reduced?120:320,easing:'ease-out',fill:'forwards'}).finished.catch(()=>{});
 return r;
}
/** The reload's hand-off: "pill:x,y,w,h" (CSS px, the pill's viewport box) for components/islandLoadingBoot.ts HANDOFF_BOOT. */
export const markPillReload=(r:DOMRect|null)=>{try{sessionStorage.setItem(HANDOFF_KEY,r?`pill:${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`:'pill');}catch{/* the reload then shows the normal loader */}};

// CAM-P0 (Dec 16 2026; CAM-P0b: the whole feature is lazy): the camera views' chunk, booted by ONE line in components/Town.tsx when
// lag_camviews is on (`import(...).then(m=>m.boot(CX))`). First-load code is only Town's CX object (the stick axes + one hook) and that
// line. Everything else lives here: the HUD camera button (built here, in Friends' old spot; the nav gets data-camviews, and the CSS in
// IslandSettings.module.css / IslandJobs.module.css moves Friends beside Settings), the chip + four-view list, the C key, the train's
// "Get off" width for Friends' place, the director's frame (read from window.__fi2: the walker, velocity, ride, ball, lessons, match),
// the spring arm's boxes (built from __fi2.world) and the remembered view. No loop of its own: it runs inside Town's frame; the DOM
// checks run at most 5 times a second.
import {createDirector,boxGrid,VIEWS,VIEW_LABEL,LOW_FAR,NEAR_HIDE,type ViewId,type Frame,type Cam,type ArmCtx,type Box} from './core';
/* CAM-P0b: this chunk imports NOTHING the first-load chunks also use (each shared module made webpack regroup the Game chunk set:
   +330 B gzip before the first frame), and carries its CSS as a string (no CSS chunk = no entry in the webpack runtime's CSS map).
   The numbers below are copies, pinned to their sources by tests/camviews-core.cjs: */
/** lib/town/stadium2Land.ts S2_STADIUM; lib/town/venues.ts STADIUM_VENUE (westParkLayout STADIUM x / z / pitchW / pitchL). */
export const S2={x:-287.5,z:-53.5,bowlW:165,bowlL:205},OLD_STADIUM={x:-205,z:-30,width:63,length:100};
/** lib/town/water/waterDepth.ts WATER_LEVEL; lib/graphics/pxClass.ts XS_CLASS_SIZES (@3x). */
export const WATER_Y=-.43,XS_SIZES:readonly (readonly [number,number])[]=[[375,812],[414,896]];
const xsClass=()=>{try{if(!/iPhone|iPod/.test(navigator.userAgent)||Math.round(devicePixelRatio)!==3)return false;const a=Math.min(screen.width,screen.height),b=Math.max(screen.width,screen.height);return XS_SIZES.some(([x,y])=>x===a&&y===b);}catch{return false;}};
const CSS=`.fi-cv-chip{position:fixed;z-index:38;margin:0;box-sizing:border-box;height:30px;padding:0 13px;border:2px solid #fff2cd;border-radius:999px;background:#244d40;color:#fff2cd;font:800 13px/26px var(--font-body,Arial),sans-serif;white-space:nowrap;pointer-events:none;animation:fiCvChip 1.25s ease-out forwards}
@keyframes fiCvChip{0%{opacity:0;transform:translateY(-4px)}12%{opacity:1;transform:none}78%{opacity:1}100%{opacity:0}}
.fi-cv-menu{position:fixed;z-index:38;display:flex;flex-direction:column;gap:4px;box-sizing:border-box;min-width:168px;padding:6px;border:3px solid #fff2cd;border-radius:22px;background:#fff1d3;box-shadow:0 5px 0 #a8863d,0 14px 30px #193f3740}
.fi-cv-item{display:flex;align-items:center;justify-content:space-between;gap:12px;box-sizing:border-box;min-height:44px;padding:0 14px;border:0;border-radius:16px;background:transparent;color:#244d40;font:800 15px/1 var(--font-body,Arial),sans-serif;text-align:left;cursor:pointer;touch-action:manipulation}
.fi-cv-item[aria-checked=true]{background:#244d40;color:#fff2cd}
.fi-cv-item[aria-checked=true]::after{content:'';width:12px;height:7px;margin-top:-3px;border-left:3px solid currentColor;border-bottom:3px solid currentColor;rotate:-45deg}
.fi-cv-item:focus-visible{outline:3px solid #244d40;outline-offset:2px}
@media(hover:hover) and (pointer:fine){.fi-cv-item:not([aria-checked=true]):hover{background:#f4cc7c66}}
@media(prefers-reduced-motion:reduce){.fi-cv-chip{animation-name:fiCvChipStill}@keyframes fiCvChipStill{0%,85%{opacity:1}100%{opacity:0}}}
/* the HUD move (owner: Friends to the right beside Settings, the camera in Friends' old spot): ALL of it lives here, not in the
   first-load CSS files (their growth made Next's splitChunks regroup the Game chunk set: +300 B gzip before the first frame). Same
   selectors as before, CSS-module classes as attributes at the same weight: .triggers = nav[data-hud-triggers], .wallet[data-job-wallet]
   = [data-job-wallet][data-job-wallet], .basketOnly = [class*=basketOnly]. Phones: the coins bar clears two buttons on the right
   (chips hide 52 px sooner); <= 340 px both second buttons drop under their corner; fishing + train hide the camera; Friends sits
   left of the train's Get off pill (--train-exit-w, measured in dom()). */
nav[data-hud-triggers][data-camviews] [data-party-open]{margin-left:auto}
nav[data-hud-triggers][data-camviews] [data-party-open]~button:last-child{margin-left:0}
nav[data-hud-triggers] [data-cam-view]{position:relative}
nav[data-hud-triggers] [data-cam-view][data-cam-forced]{opacity:.55}
.town-app:is([data-fishing],[data-train-riding]) nav[data-hud-triggers] [data-cam-view]{display:none}
.town-app[data-train-riding]:has([data-train-exit]) nav[data-hud-triggers][data-camviews] [data-party-open]{margin-right:calc(var(--train-exit-w,116px) + var(--island-hud-pair-gap,8px))}
@media(max-width:340px){nav[data-hud-triggers][data-camviews] [data-cam-view]{position:absolute;left:0;top:calc(var(--island-hud-row-height,44px) + 8px)}
nav[data-hud-triggers][data-camviews] [data-party-open]{left:auto;right:0}
nav[data-hud-triggers][data-camviews] [data-party-open]~button:last-child{margin-left:auto}}
@media(max-width:660px),(max-height:480px) and (orientation:landscape),(max-device-width:480px) and (max-aspect-ratio:1/1){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet]{left:calc(var(--hud-bar-left) + var(--btn-icon,44px) + var(--island-hud-pair-gap,8px))!important}.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet]{right:calc(var(--island-hud-edge,18px) + env(safe-area-inset-right,0px) + var(--btn-icon,44px) * 2 + var(--island-hud-pair-gap,8px) * 2)!important}.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open] [data-party-badge]) [data-job-wallet][data-job-wallet]{right:calc(var(--island-hud-edge,18px) + env(safe-area-inset-right,0px) + var(--btn-icon,44px) * 2 + var(--island-hud-pair-gap,8px) * 2 + 1px)!important}}
@media(max-width:340px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet]{left:var(--hud-bar-left)!important}.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet],.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open] [data-party-badge]) [data-job-wallet][data-job-wallet]{right:calc(var(--island-hud-edge,18px) + env(safe-area-inset-right,0px) + var(--btn-icon,44px) + var(--island-hud-pair-gap,8px))!important}}
@media(max-width:486.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet] [class*="basketOnly"]{display:none}}
@media(max-width:498.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet][data-coin-digits="4"] [class*="basketOnly"],.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [class*="basketOnly"]{display:none}}
@media(max-width:505.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [class*="basketOnly"]{display:none}}
@media(max-width:424.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet] [data-fuel] small{display:none!important}}
@media(min-width:487px) and (max-width:506.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet]:not([data-coin-digits="4"]):not([data-coin-digits="5"]) [data-fuel] small{display:none!important}}
@media(min-width:499px) and (max-width:518.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet][data-coin-digits="4"] [data-fuel] small{display:none!important}}
@media(min-width:506px) and (max-width:525.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [data-fuel] small{display:none!important}}
@media(max-width:434.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet] [class*="basketOnly"]{display:none}}
@media(max-width:446.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet][data-coin-digits="4"] [class*="basketOnly"],.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [class*="basketOnly"]{display:none}}
@media(max-width:453.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [class*="basketOnly"]{display:none}}
@media(max-width:372.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet] [data-fuel] small{display:none!important}}
@media(min-width:435px) and (max-width:454.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet]:not([data-coin-digits="4"]):not([data-coin-digits="5"]) [data-fuel] small{display:none!important}}
@media(min-width:447px) and (max-width:466.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet][data-coin-digits="4"] [data-fuel] small{display:none!important}}
@media(min-width:454px) and (max-width:473.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [data-fuel] small{display:none!important}}
@media(max-width:340px){.town-app:has(nav[data-hud-triggers][data-camviews]):not(:has(nav[data-hud-triggers]>[data-party-open])) .hud-stack{top:calc(var(--island-hud-row-top) + 2 * var(--island-hud-row-height) + 8px + var(--island-hud-row-gap))}}`;
const styles={chip:'fi-cv-chip',menu:'fi-cv-menu',item:'fi-cv-item'};
function css(){if(document.getElementById('fi-cv-css'))return;const st=document.createElement('style');st.id='fi-cv-css';st.textContent=CSS;document.head.appendChild(st);}

export const CAM_VIEW_KEY='fi2-camview-v1';
type V3={x:number;y:number;z:number};
type Fi2={rooftop?:{surface(x:number,z:number,from:number):number};player?:{root:{position:V3;rotation:{y:number};visible:boolean}};velocity?:{x:number;z:number};rideRef?:{current:string};
 liveJoin?:{joined?:boolean};lessonPass?:{phase?:unknown};walkBall?:{state:{mode:string;y:number}};
 world?:{walls?:Box[];roofObstacles?:Box[];obstacles?:Box[];canopies?:{x:number;z:number;w:number;d:number;height:number}[]}};
type CX={c:number;s:number;f?:(c:never,p:number)=>void};/* Town passes its PerspectiveCamera-typed object */
type G=typeof globalThis&{__fiCV?:Runtime;__fi2?:Fi2};
const g=globalThis as G;
/** Places that keep their own camera (owner Dec 16): the stadium bowls (new + old), by footprint (+ the gate tunnels). */
function inStadium(x:number,z:number){
 if(Math.abs(x-S2.x)<S2.bowlW/2+6&&Math.abs(z-S2.z)<S2.bowlL/2+6)return true;
 return Math.abs(x-OLD_STADIUM.x)<OLD_STADIUM.width/2+28&&Math.abs(z-OLD_STADIUM.z)<OLD_STADIUM.length/2+28;
}
/** DOM flags set by the modes that own the camera (globals.css uses the same ones). */
const DOM_CLAIMS:[string,string][]=[['fishing','.town-app[data-fishing]'],['practice','.town-app[data-practice]'],['match','.town-app[data-live-join]'],['train','.town-app[data-train-riding]'],['gashapon','html[data-gashapon-open]']];
const safeGet=()=>{try{const v=localStorage.getItem(CAM_VIEW_KEY);return (VIEWS as readonly string[]).includes(v??'')?v as ViewId:'classic';}catch{return 'classic' as ViewId;}};
const safeSet=(v:ViewId)=>{try{localStorage.setItem(CAM_VIEW_KEY,v);}catch{/* private mode: not remembered */}};

/** The spring arm's boxes (CAM-SPIKE §B1: the camera went inside things the wall grid lacks): Town's walls / roof rails / obstacles, plus
 *  a crown over every trunk-sized obstacle (trees: the trunk collider alone let the arm pass through the canopy) and the canopies
 *  (awnings, landable slabs) as thin slabs. Rebuilt only when the world's lists grow (the baked data arrives after the first frames). */
/** Ground under the arm: the game's own walkable surface at or below the walker's level (terrain, Summit, pitches; not roofs above). */
let groundFrom=0;
function armCtx(){
 let key='',ctx:ArmCtx|undefined;
 return ()=>{const w=g.__fi2?.world;if(!w)return ctx;const k=`${w.walls?.length}:${w.roofObstacles?.length}:${w.obstacles?.length}:${w.canopies?.length}`;if(k===key)return ctx;key=k;
  const crowns:Box[]=[];for(const o of w.obstacles??[])if(o.w>=.3&&o.w<=.7&&Math.abs(o.w-o.d)<.01)crowns.push({x:o.x,z:o.z,w:3.2,d:3.2,floor:2.3,top:7});
  for(const c of w.canopies??[])crowns.push({x:c.x,z:c.z,w:c.w,d:c.d,floor:c.height-.35,top:c.height+.3});
  ctx={walls:boxGrid(w.walls??[]),roofs:boxGrid([...(w.roofObstacles??[]),...crowns]),obs:boxGrid(w.obstacles??[]),ground:(x,z)=>g.__fi2?.rooftop?.surface(x,z,groundFrom)??-50};
  return ctx;};
}
const PLAY=new Set(['charging','windup','shot','juggle','wall-juggle','sky']);
const MOVE_KEYS=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);
const CAM_SVG='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2.5" y="7" width="13" height="10" rx="2.5"/><path d="m15.5 11 6-3.2v8.4l-6-3.2"/></svg>';

function createRuntime(){
 const d=createDirector(armCtx());
 const phone=(()=>{try{return matchMedia('(pointer:coarse)').matches;}catch{return false;}})();
 const lowFar=xsClass()?LOW_FAR.xs:phone?LOW_FAR.phone:LOW_FAR.desktop;
 const held=new Set<string>(),stick={x:0,y:0,id:-1};let drag=-1,dragX=0;
 addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(MOVE_KEYS.has(k))held.add(k);},true);
 addEventListener('keyup',e=>held.delete(e.key.toLowerCase()),true);addEventListener('blur',()=>{held.clear();stick.x=stick.y=0;stick.id=-1;});
 // the thumb stick (.touch-controls .joystick, pointer-captured): its pushed direction from the pad's centre
 const pad=(e:PointerEvent)=>{const j=(e.target as Element|null)?.closest?.('.joystick');if(!j)return false;const r=j.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,m=Math.hypot(dx,dy),T=r.width*.32;
  stick.x=m>T?dx/m:dx/T;stick.y=m>T?dy/m:dy/T;stick.id=e.pointerId;return true;};
 addEventListener('pointerdown',e=>{pad(e);},true);addEventListener('pointermove',e=>{if(e.pointerId===stick.id)pad(e);},true);
 const up=(e:PointerEvent)=>{if(e.pointerId===stick.id){stick.x=stick.y=0;stick.id=-1;}};addEventListener('pointerup',up,true);addEventListener('pointercancel',up,true);
 // turn the view round the walker (owner: "be able to rotate angles from that same perspective"): a drag on the game view itself (the
 // canvas: never the stick, a button or a prompt), mouse (any button) or one finger, after 8 px (a tap stays a tap); double-click /
 // double-tap on the view = back to the view's own angle. Q / E are taken (E = talk), the arrows move: no rotate keys.
 let down=-1,downX=0,downY=0,lastTap=0;
 const onView=(e:PointerEvent)=>(e.target as Element|null)?.tagName==='CANVAS';
 addEventListener('pointerdown',e=>{if(!onView(e)||e.pointerId===stick.id||d.forced||!e.isPrimary)return;down=e.pointerId;downX=dragX=e.clientX;downY=e.clientY;},true);
 addEventListener('pointermove',e=>{if(e.pointerId!==down)return;if(drag!==down&&Math.hypot(e.clientX-downX,e.clientY-downY)>8){drag=down;dragX=e.clientX;}if(drag===down){d.orbitBy(e.clientX-dragX,true);dragX=e.clientX;}},true);
 addEventListener('pointerup',e=>{if(e.pointerId!==down)return;const was=drag===down;down=-1;if(was){drag=-1;d.orbitBy(0,false);return;}if(!onView(e))return;const t=performance.now();if(t-lastTap<320){d.resetOrbit();lastTap=0;}else lastTap=t;},true);
 addEventListener('contextmenu',e=>{if(onView(e))e.preventDefault();},true);
 let eyeT=0,eyeLent=false,domT=0,last=0,lift=0,hid:{visible:boolean}|null=null,flags=0,reduced=false,cx:CX|null=null;
 const fr:Frame={dt:0,px:0,py:0,pz:0,face:0,vx:0,vz:0,bits:0,reduced:false,phone,lowFar,lift:0};
 function dom(F:Fi2){
  for(const [k,sel] of DOM_CLAIMS){let on=false;try{on=!!document.querySelector(sel);}catch{/* no DOM */}if(on)d.claim(k);else d.release(k);}
  flags=(F.lessonPass?.phase?4:0)|(F.liveJoin?.joined?32:0);
  try{reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;}catch{/* old browser */}
  // the train: Friends sits left of "Get off" (IslandSettings.module.css reads its width)
  const ex=document.querySelector<HTMLElement>('[data-train-exit]');if(ex)document.documentElement.style.setProperty('--train-exit-w',ex.offsetWidth+'px');
  mountButton();
 }
 function frame(cam:Cam,p:number){
  const F=g.__fi2,pl=F?.player;
  if(p===0){if(hid&&!hid.visible)hid.visible=true;hid=null;d.pre(cam);return;}
  if(p===3){d.end(cam);return;}
  if(!pl){return;}
  const now=performance.now(),dt=last?Math.min(.25,(now-last)/1000):0;last=now;
  domT-=dt;if(domT<=0){domT=.2;dom(F);}
  const P=pl.root.position;groundFrom=P.y+1;
  if(inStadium(P.x,P.z))d.claim('stadium');else d.release('stadium');
  const bs=F.walkBall?.state,want=bs&&(bs.mode==='sky'||bs.mode==='shot')?Math.min(1,Math.max(0,(bs.y-P.y-3)/8)):0;lift+=(want-lift)*(reduced?1:1-Math.exp(-dt*2.5));
  fr.dt=dt;fr.px=P.x;fr.py=P.y;fr.pz=P.z;fr.face=pl.root.rotation.y;fr.vx=F.velocity?.x??0;fr.vz=F.velocity?.z??0;fr.reduced=reduced;fr.lift=lift;
  fr.bits=(F.rideRef?.current==='jetpack'?1:0)|(P.y<WATER_Y+.05?2:0)|flags|(p===2?64:0);
  // Eye level: the ball at the feet is never in view (CAM-SPIKE §D): ball play (a kick wind-up, a shot, keep-ups) hands over to Behind
  // you, and back to Eye level 1.5 s after it ends (not remembered: the chosen view stays Eye level)
  const play=!!bs&&PLAY.has(bs.mode);if(play)eyeT=1.5;else if(eyeT>0)eyeT-=dt;
  if(d.view==='eye'&&play&&!eyeLent){eyeLent=true;d.setView('behind');}else if(eyeLent&&d.view==='behind'&&eyeT<=0){eyeLent=false;d.setView('eye');}else if(eyeLent&&d.view!=='behind')eyeLent=false;
  d.post(cam,fr);
  // the stick (STICK, core.ts): keys or the thumb stick; the camera's axes are re-taken only when the input changes (Classic = .857 / .515)
  if(cx){const a=d.stickInput(stick.x+(held.has('d')||held.has('arrowright')?1:0)-(held.has('a')||held.has('arrowleft')?1:0),stick.y+(held.has('s')||held.has('arrowdown')?1:0)-(held.has('w')||held.has('arrowup')?1:0));cx.c=a.c;cx.s=a.s;}
  // the arm pulled right in: hide the walker for the frame (never the inside of the body); restored at the next frame's start
  if(d.near<NEAR_HIDE&&pl.root.visible){pl.root.visible=false;hid=pl.root;}
 }
 return {d,frame,setCx(c:CX){cx=c;}};
}
export type Runtime=ReturnType<typeof createRuntime>;

let ui:{btn:HTMLButtonElement|null;chip:HTMLElement|null;chipT:ReturnType<typeof setTimeout>|undefined;menu:HTMLElement|null}={btn:null,chip:null,chipT:undefined,menu:null};
function rt(){if(!g.__fiCV){g.__fiCV=createRuntime();g.__fiCV.d.subscribe(sync);const v=safeGet();if(v!=='classic')g.__fiCV.d.setView(v,true);}return g.__fiCV;}
function sync(){const b=ui.btn,d=g.__fiCV?.d;if(!b||!d)return;const forced=d.forced;b.dataset.camView=d.view;b.toggleAttribute('data-cam-forced',forced);
 b.setAttribute('aria-label',`Camera view: ${VIEW_LABEL[d.view]}${forced?' (Original here)':''}. Tap for the next view, hold for the list`);}
function chip(text:string){
 const b=ui.btn;if(!b)return;ui.chip?.remove();clearTimeout(ui.chipT);
 const c=document.createElement('p');c.className=styles.chip;c.setAttribute('role','status');c.setAttribute('aria-live','polite');c.dataset.camChip='';c.textContent=text;
 const r=b.getBoundingClientRect();c.style.top=`${Math.round(r.bottom+10)}px`;c.style.left=`${Math.round(r.left)}px`;
 document.body.appendChild(c);ui.chip=c;ui.chipT=setTimeout(()=>{c.remove();if(ui.chip===c)ui.chip=null;},1250);
}
export function choose(v:ViewId){const r=rt();r.d.setView(v);safeSet(v);sync();chip(r.d.forced?'Original view here':VIEW_LABEL[v]);}
export function cycle(){const d=rt().d;if(d.forced){chip('Original view here');return;}choose(VIEWS[(VIEWS.indexOf(d.view)+1)%VIEWS.length]);}
function closeMenu(focusBtn=false){const m=ui.menu;if(!m)return;ui.menu=null;m.remove();document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',menuKey,true);ui.btn?.setAttribute('aria-expanded','false');if(focusBtn)ui.btn?.focus({preventScroll:true});}
function outside(e:Event){if(ui.menu&&!ui.menu.contains(e.target as Node)&&e.target!==ui.btn)closeMenu();}
function menuKey(e:KeyboardEvent){const m=ui.menu;if(!m)return;const items=[...m.querySelectorAll<HTMLButtonElement>('button')],i=items.indexOf(document.activeElement as HTMLButtonElement);
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu(true);}
 else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();items[(i+(e.key==='ArrowDown'?1:items.length-1))%items.length]?.focus();}
 else if(e.key==='Tab'){closeMenu();}}
export function picker(){
 const b=ui.btn;if(!b)return;if(ui.menu){closeMenu(true);return;}const d=rt().d;
 const m=document.createElement('div');m.className=styles.menu;m.setAttribute('role','menu');m.setAttribute('aria-label','Camera view');m.dataset.camMenu='';
 for(const v of VIEWS){const it=document.createElement('button');it.type='button';it.className=styles.item;it.setAttribute('role','menuitemradio');it.setAttribute('aria-checked',String(v===d.view));it.dataset.camPick=v;
  it.textContent=VIEW_LABEL[v];it.addEventListener('click',()=>{closeMenu(true);choose(v);});m.appendChild(it);}
 if(d.orbit!==0){const it=document.createElement('button');it.type='button';it.className=styles.item;it.setAttribute('role','menuitem');it.dataset.camReset='';it.textContent='Reset angle';it.addEventListener('click',()=>{closeMenu(true);d.resetOrbit();});m.appendChild(it);}
 const r=b.getBoundingClientRect();m.style.top=`${Math.round(r.bottom+10)}px`;m.style.left=`${Math.round(r.left)}px`;
 document.body.appendChild(m);ui.menu=m;b.setAttribute('aria-expanded','true');
 document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',menuKey,true);
 (m.querySelector('[aria-checked=true]') as HTMLButtonElement|null)?.focus({preventScroll:true});
}
function mountButton(){
 const nav=document.querySelector<HTMLElement>('nav[data-hud-triggers]');if(!nav)return;
 if(ui.btn&&nav.contains(ui.btn))return;
 const settings=nav.lastElementChild as HTMLElement|null,paths=nav.firstElementChild;if(!settings||!paths)return;
 const b=document.createElement('button');b.type='button';b.className=settings.className;b.dataset.camView='classic';b.title='Camera view · C';b.innerHTML=CAM_SVG;
 paths.after(b);nav.dataset.camviews='';attach(b);
}
/** Wire the HUD button (built by mountButton: same classes as Settings, right after Paths = Friends' old spot). */
export function attach(btn:HTMLButtonElement){
 rt();if(ui.btn===btn)return api;ui.btn=btn;btn.dataset.camReady='';btn.setAttribute('aria-haspopup','menu');btn.setAttribute('aria-expanded','false');
 let hold:ReturnType<typeof setTimeout>|undefined,longed=false;
 btn.addEventListener('pointerdown',e=>{if(e.button!==0)return;longed=false;clearTimeout(hold);hold=setTimeout(()=>{longed=true;picker();},480);});
 const cancel=()=>clearTimeout(hold);btn.addEventListener('pointerup',cancel);btn.addEventListener('pointerleave',cancel);btn.addEventListener('pointercancel',cancel);
 btn.addEventListener('click',e=>{if(longed){longed=false;e.preventDefault();return;}if(ui.menu){closeMenu();return;}cycle();});
 btn.addEventListener('contextmenu',e=>{e.preventDefault();clearTimeout(hold);picker();});
 sync();return api;
}
const busyKeys=()=>!!document.querySelector('.town-app:is([data-train-riding],[data-live-join],[data-practice]),dialog[open]');
let booted=false;
/** Town calls this once per mount when lag_camviews is on: hook + button + C key. */
export function boot(cx:CX){
 css();const r=rt();r.setCx(cx);cx.f=r.frame as (c:never,p:number)=>void;mountButton();
 if(booted)return;booted=true;
 addEventListener('keydown',e=>{if((e.key!=='c'&&e.key!=='C')||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented)return;const t=e.target as HTMLElement|null;
  if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))||busyKeys())return;cycle();});
 // the comic look's own dev chase camera (?cam=low, comicLook.ts) draws after everyone: it owns the camera while it is on
 if(/[?&]cam=low\b/.test(location.search))r.d.claim('comic-low');
}
const api={attach,cycle,picker,choose,boot,runtime:rt};
export default api;

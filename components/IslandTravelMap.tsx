'use client';
import {DIVE_SPOTS} from '@/lib/town/water/diveSpots';
import {clearOf,ISLES,onGround,QUIET,quietMark,sheetScale,SIDES,turn,YOU_MARK} from '@/lib/town/mapSheet';
import {COMIC_MAP,comicMapNames} from './IslandMapComic';
import {DoneButton} from './DoneButton';
import shell from './ModalShell.module.css';
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type KeyboardEvent,type PointerEvent} from 'react';
import {Icon} from './Icon';
import IslandOverview,{type MapFootprint} from './IslandOverview';
import {FLIGHT_BOUNDS,HOME_BOUNDS as HOME} from '@/lib/town/simulation';
import {CAY_SHORE} from '@/lib/town/coralCay';
import {SUMMIT_SHORE} from '@/lib/town/summitIsle';
import {LEGEND_TIPS,legendTipText,mapLegend,capsuleGlyph,type MapMarkKind} from '@/lib/town/mapMarkers';
const GASHA_KEY=capsuleGlyph(12,12,5.8);// the Gashapon entry's capsule (Nov 9 2026)
import {usePartyHasFriends} from './FriendMapDots';
import {usePlayersOnMap} from './PlayerMapDots';
import type {FriendDot} from '@/lib/town/friendMarks';
import styles from './IslandTravelMap.module.css';
import {castleMarks} from '@/lib/town/castleMarks';
import {CLASSIC_MAP_NAMES,layoutMap,mapLabelScale,MAP_PLACES,quietBoxes,signBoxes} from '@/lib/town/mapLayout';
/** X5 (Dec 15 2026, WEEK-AUDIT-2 #4): the stadium's pin. A first-timer's map opened with it off the left edge on a phone; the map now opens
 *  with it in view whenever the player can stay in view too (stadiumPan), and it wears "NEW" until the player has been there
 *  (STADIUM_SEEN_KEY, written once by stadium2Area.ts on the first arrival near the bowl). */
const STAD=MAP_PLACES[5].point;export const STADIUM_SEEN_KEY='fi2-stadium-seen-v1';const seen=()=>{try{return !!localStorage.getItem(STADIUM_SEEN_KEY);}catch{return true;}};
/** The opening pan's x: centred on the player, moved west just enough that the stadium pin (`m` px; its label steps in beside it) is in view, if the
 *  player then stays `m` px inside the right edge; else centred as before. Pure (tests/x5-first-visit.cjs; on every real phone tests/two-maps.cjs). */
export const stadiumPan=(px:number,sx:number,w:number,m=44)=>sx-m>=px+m-w?Math.min(px-w/2,sx-m):px-w/2;
import {comicOn} from '@/lib/graphics/comicLook';
type Props={position:{x:number;z:number};open:boolean;onOpenChange:(open:boolean)=>void;roads:MapFootprint[];buildings:MapFootprint[]};
type Direction='up'|'right'|'down'|'left';
// The overview's viewBox (flight bounds plus its 8-unit rim). The map is drawn to cover the frame, so it overflows on one axis and pans.
const MAP_X=FLIGHT_BOUNDS.minX-8,MAP_Z=FLIGHT_BOUNDS.minZ-8,MAP_W=FLIGHT_BOUNDS.maxX-FLIGHT_BOUNDS.minX+16,MAP_H=FLIGHT_BOUNDS.maxZ-FLIGHT_BOUNDS.minZ+16,/* the islands and their own water */HOME_X=HOME.minX-8,HOME_Z=HOME.minZ-8,HOME_W=HOME.maxX-HOME.minX+16,HOME_H=HOME.maxZ-HOME.minZ+16;
const STEP=.6,DRAG_SLOP=8;
/** The easternmost land (Coral Cay's or Summit Isle's shore plus room for its beach and labels): how far a short screen has to show the map. */
// Owner Nov 25 2026 (shot 88, phone + tablet: "the map on east side of the island is cut off, extend that more"): the Explore dive pins
// out at sea east of the land were clipped at the stop; it now also reaches the easternmost dive pin plus room for its badge.
const CONTENT_EAST=Math.min(HOME.maxX+8,Math.max(Math.max(...CAY_SHORE.map(p=>p.x),...SUMMIT_SHORE.map(p=>p.x))+24,Math.max(...DIVE_SPOTS.map(d=>d.surface.x))+22));
/** Short screens (landscape phones, Oct 23 2026 landscape audit batch 3): the frame is ~270 px tall, so "cover" showed about half the
 *  island and the History Museum pin sat off screen. Under this query the map is CONTAINED instead (the whole island, west rim to
 *  CONTENT_EAST, centred in the frame) and the pan arrows hide. Keep in step with the max-height:500px block in the CSS. */
export const MAP_FIT_QUERY='(max-height:500px)';
const CONTENT_W=Math.min(HOME_W,CONTENT_EAST-HOME_X);
const ARROWS=(['up','right','down','left'] as Direction[]).map((dir,i)=>({dir,label:'Move map '+dir,rotate:i*90}));// X5: derived (same labels / turns; bytes)
/** Map key (G-13, Sep 30 2026): the same marks the map draws (IslandOverview), so a child can read V / F / J / W at a glance.
 *  The marks on the map are plain drawings; tapping V, F or J here shows what it is (Sep 30 2026, user: "the legend above is
 *  enough"). Rosa's market and "Places: tap to travel" left the key (the market and places keep their labels on the map).
 *  The entries live in lib/town/mapMarkers.ts mapLegend: "Friends" joins them only while a party is live (Oct 23 2026). */
const UNDER_KEY=onGround(COMIC_MAP.sea,quietMark(SIDES.sea.glyph,QUIET.sea)),SEA_SIGN=SIDES.sea.glyph.slice(1);
type Pt={x:number;z:number};
function LegendMark({mark,fill,ring,friend,players,quiet}:{mark:string;fill:string;ring?:boolean;friend?:boolean;players?:boolean;quiet?:boolean}){return quiet||ring?<svg viewBox={ring?'-14 -14 28 28':'-11 -11 22 22'} width="22" height="22" aria-hidden="true" dangerouslySetInnerHTML={{__html:ring?YOU_MARK:UNDER_KEY}}/>:<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">{players?<><circle cx="12" cy="12" r="10.5" fill={fill} opacity=".4"/><circle cx="12" cy="12" r="5.4" fill={fill} stroke="#ffffff" strokeWidth="1.8"/></>:friend?<><circle cx="15.4" cy="9" r="7" fill="#0072B2" stroke="#fdfaf0" strokeWidth="1.8"/><circle cx="9" cy="14.6" r="7.6" fill={fill} stroke="#fdfaf0" strokeWidth="1.8"/></>:<><circle cx="12" cy="12" r="10" fill={fill} stroke="#fdfaf0" strokeWidth="1.9"/>{mark==='gasha'?<><path d={GASHA_KEY.top} fill="#e94b3c"/><path d={GASHA_KEY.bottom} fill="#ffffff"/><path d={GASHA_KEY.seam} stroke="#8a4a52" strokeWidth="1.4"/></>:<text x="12" y="16.6" textAnchor="middle" fill="#294f43" fontSize="13" fontWeight="900">{mark}</text>}</>}</svg>;}
/** One key tooltip at a time, in dialog px: `x` the mark's centre, `top`/`bottom` its edges (above, or below if no room). */
type Tip={kind:MapMarkKind;x:number;top:number;bottom:number;
 /** A friend's dot (kind 'friend' from the map, not the key): their name and where they are, keyed by their id. */
 friend?:{id:number;name:string;text:string}};
const TIP_GAP=10,TIP_PAD=8;
export default function IslandTravelMap({position:stands,open,onOpenChange,roads,buildings}:Props){
 // The sheet has two sides (Dec 27 2026, lib/town/mapSheet.ts). On land the sea's side lies over this one, fetched at the first press of the button; under water this one opens over the sea's (`turn`),
 // where you swim, and every way of closing it closes both.
 const from=useRef<{open:boolean;at:Pt|null;you:Pt|null}>({open:false,at:null,you:null});if(open!==from.current.open)from.current=open?{open,at:turn.at,you:turn.you}:{...from.current,open};
 const position=from.current.you??stands,sea=useRef<{gone():void}|null>(null),[over,setOver]=useState(false);
 useEffect(()=>{const clear=()=>{sea.current?.gone();sea.current=null;setOver(false);};
  if(open){if(sea.current)clear();return;} // Reopened before the closing animation finished.
  turn.back?.(null);const t=setTimeout(clear,260);return()=>clearTimeout(t);},[open]);
 useEffect(()=>()=>{sea.current?.gone();sea.current=null;},[]);
 const dialog=useRef<HTMLDialogElement>(null),close=useRef<HTMLButtonElement>(null),restore=useRef<HTMLElement|null>(null);
 /* before the first paint: the effect that lays the map out measures the window, and at the second opening its size is known already */
 useLayoutEffect(()=>{const el=dialog.current;if(!el)return;let timer:ReturnType<typeof setTimeout>|undefined;if(open&&!el.open){restore.current=document.activeElement instanceof HTMLElement?document.activeElement:null;el.showModal();(from.current.at?turnButton:close).current?.focus({preventScroll:true});}else if(!open&&el.open){const finish=()=>{el.close();restore.current?.focus({preventScroll:true});};if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish();else timer=setTimeout(finish,240);}return()=>clearTimeout(timer);},[open]);
 // Pan state. Heat: no animation loop — arrows/keys set one CSS transform that eases on the compositor; drags write the transform
 // straight to the stage per pointer event; the frame is measured by a ResizeObserver that exists only while the dialog is open.
 const view=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null);
 const [size,setSize]=useState({w:0,h:0,fit:false}),[pan,setPan]=useState({x:0,y:0}),[eased,setEased]=useState(false);
 const panRef=useRef(pan);panRef.current=pan;
 // Key tooltip: CSS-only motion (one 160 ms fade + rise), placed once per tap; nothing runs while it is open.
 const [tip,setTip]=useState<Tip|null>(null),tipEl=useRef<HTMLDivElement>(null),tipAnchor=useRef<HTMLElement|null>(null);
 const showTip=(kind:MapMarkKind,button:HTMLElement)=>{const r=(button.querySelector('svg')??button).getBoundingClientRect(),d=dialog.current?.getBoundingClientRect();tipAnchor.current=button;
  setTip(t=>t?.kind===kind&&!t.friend?t:{kind,x:r.left+r.width/2-(d?.left??0),top:r.top-(d?.top??0),bottom:r.bottom-(d?.top??0)});};
 // Friends on the map (Oct 23 2026): tapping / focusing / hovering a friend's dot shows their name in the same bubble (el null = the
 // mouse left the dot). Stable, so the memoized map never re-renders for it.
 const friendTip=useCallback((dot:FriendDot,text:string,el:Element|null)=>{if(!el){setTip(t=>t?.friend?.id===dot.id?null:t);return;}
  const r=el.getBoundingClientRect(),d=dialog.current?.getBoundingClientRect();tipAnchor.current=el as HTMLElement;
  setTip(t=>t?.friend?.id===dot.id&&t.friend.text===text?t:{kind:'friend',x:r.left+r.width/2-(d?.left??0),top:r.top-(d?.top??0),bottom:r.bottom-(d?.top??0),friend:{id:dot.id,name:dot.name,text}});},[]);
 const live=open&&!over,legend=mapLegend(usePartyHasFriends(live),usePlayersOnMap(live));// "Players": public world, other players on the map (Nov 13 2026)
 const needsCenter=useRef(true),drag=useRef<{id:number;sx:number;sy:number;x:number;y:number;last:{x:number;y:number};moved:boolean}|null>(null),swallowClick=useRef(false);
 useEffect(()=>{if(open)return;const d=drag.current;drag.current=null;swallowClick.current=false;stage.current?.removeAttribute('data-dragging');if(d&&view.current?.hasPointerCapture(d.id))view.current.releasePointerCapture(d.id);},[open]);
 const scale=size.w&&size.h?sheetScale(size.w,size.h,size.fit):0,stageW=MAP_W*scale,stageH=MAP_H*scale;
 // A frame larger than the whole sea (a very wide, short window): the map lies in its middle.
 const offX=Math.max(0,Math.round((size.w-stageW)/2)),offY=Math.max(0,Math.round((size.h-stageH)/2));
 const maxX=Math.max(0,Math.floor(stageW-size.w)),maxY=Math.max(0,Math.floor(stageH-size.h));
 /* `home`: held inside the islands' own frame (what the whole map was until Dec 25 2026), so it opens on the same view as ever; the arrows go on from there, out to sea */
 const [holes,setHoles]=useState<number[][]>([]),clamp=(x:number,y:number,home=false)=>{const hx=home?(HOME_X-MAP_X)*scale:0,hy=home?(HOME_Z-MAP_Z)*scale:0,held=(v:number,a:number,b:number)=>Math.max(a,Math.min(Math.max(a,b),v));return{x:Math.round(held(x,hx,home?Math.min(maxX,hx+CONTENT_W*scale-size.w):maxX)),y:Math.round(held(y,hy,home?Math.min(maxY,hy+HOME_H*scale-size.h):maxY))};};
 useEffect(()=>{if(!open){needsCenter.current=true;return;}const el=view.current;if(!el)return;const measure=()=>{const w=el.clientWidth,h=el.clientHeight,fit=matchMedia(MAP_FIT_QUERY).matches;setSize(s=>s.w===w&&s.h===h&&s.fit===fit?s:{w,h,fit});};measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect();},[open]);
 // Open centred on the player (a tall window shows a little more of the north: there wait the wave and the first signs under water), before the first visit with the stadium in the picture too, and a little
 // to one side where a button would lie on a sign (mapSheet.ts clearOf); or where the other side was looked at. A turned phone or a resized window keeps the middle of the map in the middle.
 useLayoutEffect(()=>{const el=view.current;if(!open||!scale||!el||el.clientWidth!==size.w||el.clientHeight!==size.h/* turned or resized while it was closed: the measure above brings it back here */)return;/* the names keep clear of the buttons too: where they lie, read once a size */const still=Array.from(el.parentElement!.querySelectorAll('button'),b=>[b.offsetLeft-4,b.offsetTop-4,b.offsetLeft+b.offsetWidth+4,b.offsetTop+b.offsetHeight+8]).filter(b=>b[2]-b[0]>8);setHoles(still);
  const P=position,at=from.current.at,home=P.x>=HOME.minX&&P.x<=HOME.maxX&&P.z>=HOME.minZ&&P.z<=HOME.maxZ,tall=HOME_H*scale<=size.h,/* a short screen shows all the islands; from out at sea where you are */isles=size.fit&&home?around({x:ISLES.x+ISLES.w/2,z:ISLES.z+ISLES.h/2}):null;setEased(false);
  if(!needsCenter.current){setPan(isles??around(eye.current));return;}
  needsCenter.current=false;if(at){lay(around(at));return;}if(isles){lay(isles);return;}
  const onSheet=(b:number[])=>[(b[0]-MAP_X)*scale,(b[1]-MAP_Z)*scale,(b[2]-MAP_X)*scale,(b[3]-MAP_Z)*scale,b[4]],comic=comicOn(),you=[(P.x-MAP_X)*scale,(P.z-MAP_Z)*scale] as const,bowl=[(STAD.x-MAP_X)*scale,(STAD.z-MAP_Z)*scale] as const,top=you[1]-size.h*(tall?.56:.5),L=layoutMap({k:mapLabelScale(scale),names:comic?comicMapNames(buildings):CLASSIC_MAP_NAMES,comic}),want=seen()?clamp(you[0]-size.w/2,top,home&&!tall):clamp(stadiumPan((position.x-MAP_X)*scale,(STAD.x-MAP_X)*scale,size.w),top,home&&!tall);
  const [x,y]=clearOf([want.x,want.y],{w:size.w,h:size.h,max:[maxX,maxY],keep:!seen()&&bowl[0]>want.x&&bowl[0]<want.x+size.w?[you,bowl]:[you],holes:still,signs:[...signBoxes(L),...castleMarks(L).map(c=>[c.x-c.r,c.z-c.r,c.x+c.r,c.z+c.r,20])].map(onSheet),show:quietBoxes(L).map(onSheet)});lay({x:Math.round(x),y:Math.round(y)});
 },[open,scale,size.w,size.h]);// eslint-disable-line react-hooks/exhaustive-deps
 /** What the window shows, metres: the names fit themselves into it each time the map has come to rest (mapLayout.ts labelsIn). */
 const win=useMemo(()=>{if(!scale||!holes.length)return null;const X=(px:number)=>MAP_X+(px+pan.x-offX)/scale,Z=(py:number)=>MAP_Z+(py+pan.y-offY)/scale;return{x0:X(5),z0:Z(5),x1:X(size.w-5),z1:Z(size.h-5),holes:holes.map(([a,b,c,d])=>({x0:X(a),z0:Z(b),x1:X(c),z1:Z(d)}))};},[pan,holes,scale,size,offX,offY]);
 const around=(p:Pt)=>clamp((p.x-MAP_X)*scale-size.w/2,(p.z-MAP_Z)*scale-size.h/2),turnButton=useRef<HTMLButtonElement>(null);
 /** What lies in the middle of the window; `eye` = where the map was laid last, by its opening or by somebody's hand (not by a window that changed its size). */
 const mid=(p:{x:number;y:number}):Pt=>({x:MAP_X+(p.x-offX+size.w/2)/scale,z:MAP_Z+(p.y-offY+size.h/2)/scale}),eye=useRef<Pt>({x:0,z:0}),lay=(p:{x:number;y:number})=>{eye.current=mid(p);setPan(p);};
 /** The sheet turns over, the middle of the window stays the middle. */
 // The island may be resized while the sea is on top. Use the current scale on return.
 const restoreCentre=useRef<(at:Pt)=>void>(()=>{});
 restoreCentre.current=p=>{setEased(false);lay(around(p));};
 const turnOver=()=>{if(!scale)return;const request=from.current,at=mid(panRef.current);if(turn.back){turn.back(at);onOpenChange(false);return;}
  void import('@/lib/under/chartOnLand').then(m=>{const el=dialog.current;if(!el?.open||sea.current||from.current!==request)return;sea.current=m.seaSide(el,{you:position,at,shut:()=>onOpenChange(false),turn:p=>{sea.current=null;setOver(false);restoreCentre.current(p);}});setOver(true);}).catch(()=>{/* no network: the island's side stays */});};
 /* back from the sea's side: the button one turned it with is in hand again (it could not take the focus while its side was away) */const away=useRef(false);useEffect(()=>{if(away.current&&!over&&open)turnButton.current?.focus({preventScroll:true});away.current=over;},[over]);// eslint-disable-line react-hooks/exhaustive-deps
 const move=(dir:Direction)=>{const p=panRef.current,dx=dir==='left'?-1:dir==='right'?1:0,dy=dir==='up'?-1:dir==='down'?1:0;const next=clamp(p.x+dx*size.w*STEP,p.y+dy*size.h*STEP);if(next.x===p.x&&next.y===p.y)return;setEased(true);lay(next);
  // An arrow that is about to disable itself would drop focus to the page: hand it to the map so arrow keys keep working.
  const atEdge=dir==='up'?next.y<=0:dir==='left'?next.x<=0:dir==='down'?next.y>=maxY:next.x>=maxX,active=document.activeElement;
  if(atEdge&&active instanceof HTMLElement&&active.dataset.dir===dir)view.current?.focus({preventScroll:true});};
 const can:Record<Direction,boolean>={up:pan.y>0,left:pan.x>0,down:pan.y<maxY,right:pan.x<maxX};
 const hidden=(dir:Direction)=>dir==='up'||dir==='down'?maxY<1:maxX<1;
 const onKeyDown=(e:KeyboardEvent)=>{if(!/^Arrow(Up|Right|Down|Left)$/.test(e.key))return;e.preventDefault();move(e.key.slice(5).toLowerCase() as Direction);};
 // Phones (Sep 30 2026, user): a finger never drags the map; taps on places and marks still work and the edge arrows pan.
 // A mouse still drags on desktop. touch-action stays none so a swipe cannot scroll or zoom the page behind the dialog.
 const onPointerDown=(e:PointerEvent<HTMLDivElement>)=>{if(!e.isPrimary||drag.current||e.button!==0||e.pointerType==='touch'||e.pointerType==='pen')return;swallowClick.current=false;const p=panRef.current;drag.current={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:p.x,y:p.y,last:p,moved:false};
  // Capture is only taken past the drag slop, so a press released off the map (or on a pan arrow) never reached endDrag and the
  // map then followed a hovering mouse (code review finding 11). Any release anywhere ends a drag that never started moving.
  const id=e.pointerId,release=(ev:globalThis.PointerEvent)=>{if(ev.pointerId!==id)return;window.removeEventListener('pointerup',release,true);window.removeEventListener('pointercancel',release,true);const d=drag.current;if(d&&d.id===id&&!d.moved)drag.current=null;};
  window.addEventListener('pointerup',release,true);window.addEventListener('pointercancel',release,true);};
 const onPointerMove=(e:PointerEvent<HTMLDivElement>)=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const dx=e.clientX-d.sx,dy=e.clientY-d.sy;
  if(!d.moved){if(Math.hypot(dx,dy)<DRAG_SLOP)return;d.moved=true;view.current?.setPointerCapture(e.pointerId);stage.current?.setAttribute('data-dragging','true');}
  const next=clamp(d.x-dx,d.y-dy);d.last=next;if(stage.current)stage.current.style.transform=`translate3d(${-next.x}px,${-next.y}px,0)`;};
 const endDrag=(e:PointerEvent<HTMLDivElement>)=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;drag.current=null;if(!d.moved)return;
  // Cancellation and lost capture may have no useful coordinates. Keep the last painted position.
  const next=e.type==='pointerup'?clamp(d.x-(e.clientX-d.sx),d.y-(e.clientY-d.sy)):clamp(d.last.x,d.last.y);
  stage.current?.removeAttribute('data-dragging');swallowClick.current=true;setEased(false);panRef.current=next;lay(next);
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);};
 // Keep the bubble on screen: clamp it sideways (its arrow still points at the mark) and flip it below the mark when there
 // is no room above. One measurement per tap; no loop.
 useLayoutEffect(()=>{const el=tipEl.current;if(!el||!tip)return;el.style.setProperty('--tip-shift','0px');el.removeAttribute('data-below');
  const bw=el.offsetWidth,bh=el.offsetHeight,right=dialog.current?.clientWidth??innerWidth;
  const from=tip.x-bw/2,to=Math.min(Math.max(from,TIP_PAD),Math.max(TIP_PAD,right-TIP_PAD-bw));
  el.style.setProperty('--tip-shift',`${Math.round(to-from)}px`);if(tip.top-bh-TIP_GAP<TIP_PAD)el.setAttribute('data-below','');
  const anchor=tipAnchor.current;anchor?.setAttribute('aria-describedby','map-tip');return()=>anchor?.removeAttribute('aria-describedby');},[tip]);
 // Tap elsewhere (anything but a key entry) or Escape closes it; closing the map or resizing it (the key may reflow) drops it.
 useEffect(()=>{if(!open)setTip(null);},[open]);
 useEffect(()=>setTip(null),[size.w,size.h]);
 useEffect(()=>{if(!tip)return;const down=(e:globalThis.PointerEvent)=>{const t=e.target;if(t instanceof Element&&t.closest('[data-legend-tip]'))return;setTip(null);};
  window.addEventListener('pointerdown',down,true);return()=>window.removeEventListener('pointerdown',down,true);},[tip]);
 const onTipBlur=(e:React.FocusEvent)=>{const next=e.relatedTarget;if(next instanceof Element&&next.closest('[data-legend-tip]'))return;setTip(null);};
 // X5 (Dec 15 2026): the off-screen station chips (off since the owner's Nov 27 ruling) and their unused builder are gone (first-load bytes).
 const stageStyle:CSSProperties=scale?{left:offX,top:offY,width:stageW,height:stageH,transform:`translate3d(${-pan.x}px,${-pan.y}px,0)`}:{visibility:'hidden'};
 return <dialog ref={dialog} data-look={comicOn()?'comic':undefined} data-side={over?'sea':undefined} data-turned={from.current.at?'':undefined} className={`${styles.dialog} ${open?styles.entering:styles.leaving}`} aria-labelledby="town-dialog-title" onCancel={e=>{e.preventDefault();if(tip){setTip(null);return;}onOpenChange(false);}} onClose={()=>{if(open)onOpenChange(false);/* rc-lag6: native close (Escape without activation skips `cancel`) syncs the state */}} onClick={e=>{if(e.target===e.currentTarget)onOpenChange(false);}} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'&&tip){e.preventDefault();setTip(null);}}} onKeyUp={e=>e.stopPropagation()}>
 <section className={`${styles.panel} ${shell.shell} ${shell.white}`}><header className={shell.header}><div><h2 id="town-dialog-title">Find your way</h2></div><DoneButton ref={close} onDone={()=>onOpenChange(false)}/></header>
 <div className={`${shell.body} ${styles.body}`}><ul className={styles.legend} aria-label="Map key" data-map-legend data-legend-count={legend.length}>{legend.map(({tip:kind,...item})=><li key={item.label}>{kind?<button type="button" className={styles.legendTip} data-legend-tip={kind} aria-label={legendTipText(kind)} onClick={e=>showTip(kind,e.currentTarget)} onFocus={e=>showTip(kind,e.currentTarget)} onBlur={onTipBlur}><LegendMark {...item}/><span>{item.label}</span></button>:<><LegendMark {...item}/><span>{item.label}</span></>}</li>)}</ul>
    <div className={styles.frame} onKeyDown={onKeyDown}>
<div ref={view} className={styles.map} data-map-fit={size.fit?'true':undefined} tabIndex={0} role="region" aria-label="Island map. It shows where every place is; use the arrow keys to move the map." onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag} onClickCapture={e=>{if(swallowClick.current&&e.detail!==0){swallowClick.current=false;e.preventDefault();e.stopPropagation();}}}>
   <div ref={stage} className={styles.stage} data-eased={eased?'true':undefined} style={stageStyle}><IslandOverview markerPosition={position} roads={roads} buildings={buildings} friends={live} onFriendTip={friendTip} labelScale={scale?mapLabelScale(scale):1} win={win}/>{open&&!seen()&&<b className={styles.newPin} style={{left:(STAD.x-MAP_X)*scale,top:(STAD.z-MAP_Z)*scale}} aria-hidden="true">NEW</b>}</div>
  </div>
  {ARROWS.map(({dir,label,rotate})=><button key={dir} type="button" className={styles.arrow} data-dir={dir} hidden={!scale||hidden(dir)} disabled={!can[dir]} aria-label={label} data-tip={label} onClick={()=>move(dir)}><Icon name="up" size={22} style={rotate?{transform:`rotate(${rotate}deg)`}:undefined}/></button>)}
  <button ref={turnButton} type="button" className={styles.turn} onPointerDown={()=>{if(!turn.back)void import('@/lib/under/chartOnLand').catch(()=>{});}} onClick={turnOver}><svg viewBox="-8 -8 16 16" aria-hidden="true"><path d={SEA_SIGN} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>{SIDES.sea.turn}</button>
 </div></div></section>
 {tip&&<div key={tip.friend?`friend-${tip.friend.id}`:tip.kind} ref={tipEl} id="map-tip" role="tooltip" className={styles.tip} data-tip-kind={tip.kind} style={{left:tip.x,'--tip-top':`${tip.top}px`,'--tip-bottom':`${tip.bottom}px`} as CSSProperties}>{tip.friend?<><strong>{tip.friend.name}</strong> <span>{tip.friend.text}</span></>:<><strong>{LEGEND_TIPS[tip.kind].title}</strong> <span>{LEGEND_TIPS[tip.kind].text}</span></>}</div>}
 </dialog>;
}

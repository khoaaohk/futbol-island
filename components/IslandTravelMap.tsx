'use client';
import {DIVE_SPOTS} from '@/lib/town/water/diveSpots';
import {DoneButton} from './DoneButton';
import shell from './ModalShell.module.css';
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type KeyboardEvent,type PointerEvent} from 'react';
import {Icon} from './Icon';
import IslandOverview,{JETPACK_GLYPH,type MapDestination,type MapFootprint} from './IslandOverview';
import {FLIGHT_BOUNDS} from '@/lib/town/simulation';
import {CAY_SHORE} from '@/lib/town/coralCay';
import {SUMMIT_SHORE} from '@/lib/town/summitIsle';
import {LEGEND_TIPS,legendTipText,mapLegend,capsuleGlyph,type MapMarkKind} from '@/lib/town/mapMarkers';
const GASHA_KEY=capsuleGlyph(12,12,5.8);// the Gashapon entry's capsule (Nov 9 2026)
import {usePartyHasFriends} from './FriendMapDots';
import {usePlayersOnMap} from './PlayerMapDots';
import type {FriendDot} from '@/lib/town/friendMarks';
import {TRAIN_PINS} from './TrainMapMarks';
import styles from './IslandTravelMap.module.css';
import {mapLabelScale} from '@/lib/town/mapLayout';
import {comicOn} from '@/lib/graphics/comicLook';
type Props={position:{x:number;z:number};open:boolean;onOpenChange:(open:boolean)=>void;onSelect:(destination:MapDestination)=>void;roads:MapFootprint[];buildings:MapFootprint[]};
type Direction='up'|'right'|'down'|'left';
// The overview's viewBox (flight bounds plus its 8-unit rim). The map is drawn to cover the frame, so it overflows on one axis and pans.
const MAP_X=FLIGHT_BOUNDS.minX-8,MAP_Z=FLIGHT_BOUNDS.minZ-8,MAP_W=FLIGHT_BOUNDS.maxX-FLIGHT_BOUNDS.minX+16,MAP_H=FLIGHT_BOUNDS.maxZ-FLIGHT_BOUNDS.minZ+16;
const STEP=.6,DRAG_SLOP=8;
/** The right pan stops at the easternmost land (Coral Cay's or Summit Isle's shore plus room for its beach and labels), not at the far edge of
 *  the flight area's empty south-east lobe: on a phone the last taps used to push CORAL CAY and HOSTEL off the left edge. */
// Owner Nov 25 2026 (shot 88, phone + tablet: "the map on east side of the island is cut off, extend that more"): the Explore dive pins
// out at sea east of the land were clipped at the stop; it now also reaches the easternmost dive pin plus room for its badge.
const CONTENT_EAST=Math.min(FLIGHT_BOUNDS.maxX+8,Math.max(Math.max(...CAY_SHORE.map(p=>p.x),...SUMMIT_SHORE.map(p=>p.x))+24,Math.max(...DIVE_SPOTS.map(d=>d.surface.x))+22));
/** Short screens (landscape phones, Oct 23 2026 landscape audit batch 3): the frame is ~270 px tall, so "cover" showed about half the
 *  island and the History Museum pin sat off screen. Under this query the map is CONTAINED instead (the whole island, west rim to
 *  CONTENT_EAST, centred in the frame) and the pan arrows hide. Keep in step with the max-height:500px block in the CSS. */
export const MAP_FIT_QUERY='(max-height:500px)';
const CONTENT_W=CONTENT_EAST-MAP_X;
const ARROWS:{dir:Direction;label:string;rotate:number}[]=[{dir:'up',label:'Move map up',rotate:0},{dir:'right',label:'Move map right',rotate:90},{dir:'down',label:'Move map down',rotate:180},{dir:'left',label:'Move map left',rotate:270}];
/** Map key (G-13, Sep 30 2026): the same marks the map draws (IslandOverview), so a child can read V / F / J / W at a glance.
 *  The marks on the map are plain drawings; tapping V, F or J here shows what it is (Sep 30 2026, user: "the legend above is
 *  enough"). Rosa's market and "Places: tap to travel" left the key (the market and places keep their labels on the map).
 *  The entries live in lib/town/mapMarkers.ts mapLegend: "Friends" joins them only while a party is live (Oct 23 2026). */
function LegendMark({mark,fill,ring,friend,players}:{mark:string;fill:string;ring?:boolean;friend?:boolean;players?:boolean}){return <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">{players?<><circle cx="12" cy="12" r="10.5" fill={fill} opacity=".3"/><circle cx="12" cy="12" r="5" fill={fill} stroke="#294f43" strokeWidth="1.6"/></>:friend?<><circle cx="15.4" cy="9" r="7" fill="#0072B2" stroke="#294f43" strokeWidth="1.6"/><circle cx="9" cy="14.6" r="7.6" fill={fill} stroke="#fff7db" strokeWidth="1.8"/><circle cx="9" cy="14.6" r="8.6" fill="none" stroke="#294f43" strokeWidth="1.2"/></>:ring?<><circle cx="12" cy="12" r="9" fill={fill} stroke="#294f43" strokeWidth="2"/><circle cx="12" cy="12" r="3.4" fill="#fff7db"/></>:<><circle cx="12" cy="12" r="10" fill={fill} stroke="#294f43" strokeWidth="1.8"/>{mark==='gasha'?<><path d={GASHA_KEY.top} fill="#e94b3c"/><path d={GASHA_KEY.bottom} fill="#ffffff"/><circle cx="12" cy="12" r="5.8" fill="none" stroke="#294f43" strokeWidth="1.4"/><path d={GASHA_KEY.seam} stroke="#294f43" strokeWidth="1.4"/></>:mark==='jet'?<path d={JETPACK_GLYPH} transform="translate(5.4 5.4) scale(.55)" fill="none" stroke="#294f43" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>:<text x="12" y="16.6" textAnchor="middle" fill="#294f43" fontSize="13" fontWeight="900">{mark}</text>}</>}</svg>;}
/** One key tooltip at a time, in dialog px: `x` the mark's centre, `top`/`bottom` its edges (above, or below if no room). */
type Tip={kind:MapMarkKind;x:number;top:number;bottom:number;
 /** A friend's dot (kind 'friend' from the map, not the key): their name and where they are, keyed by their id. */
 friend?:{id:number;name:string;text:string}};
const TIP_GAP=10,TIP_PAD=8;
const KEYS:Record<string,Direction>={ArrowUp:'up',ArrowRight:'right',ArrowDown:'down',ArrowLeft:'left'};
export default function IslandTravelMap({position,open,onOpenChange,onSelect,roads,buildings}:Props){
 const dialog=useRef<HTMLDialogElement>(null),close=useRef<HTMLButtonElement>(null),restore=useRef<HTMLElement|null>(null);
 useEffect(()=>{const el=dialog.current;if(!el)return;let timer:ReturnType<typeof setTimeout>|undefined;if(open&&!el.open){restore.current=document.activeElement instanceof HTMLElement?document.activeElement:null;el.showModal();close.current?.focus({preventScroll:true});}else if(!open&&el.open){const finish=()=>{el.close();restore.current?.focus({preventScroll:true});};if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish();else timer=setTimeout(finish,240);}return()=>clearTimeout(timer);},[open]);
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
 const legend=mapLegend(usePartyHasFriends(open),usePlayersOnMap(open));// "Players": public world, other players on the map (Nov 13 2026)
 const needsCenter=useRef(true),drag=useRef<{id:number;sx:number;sy:number;x:number;y:number;last:{x:number;y:number};moved:boolean}|null>(null),swallowClick=useRef(false);
 useEffect(()=>{if(open)return;const d=drag.current;drag.current=null;swallowClick.current=false;stage.current?.removeAttribute('data-dragging');if(d&&view.current?.hasPointerCapture(d.id))view.current.releasePointerCapture(d.id);},[open]);
 const scale=size.w&&size.h?size.fit?Math.min(size.w/Math.min(MAP_W,CONTENT_W),size.h/MAP_H):Math.max(size.w/MAP_W,size.h/MAP_H):0,stageW=MAP_W*scale,stageH=MAP_H*scale;
 // Contained map: centre the island's drawn width (to CONTENT_EAST) and height in the frame; cover mode never offsets.
 const offX=size.fit?Math.max(0,Math.round((size.w-Math.min(stageW,CONTENT_W*scale))/2)):0,offY=size.fit?Math.max(0,Math.round((size.h-stageH)/2)):0;
 const maxX=Math.max(0,Math.floor(Math.min(stageW,(CONTENT_EAST-MAP_X)*scale)-size.w)),maxY=Math.max(0,Math.floor(stageH-size.h));
 const clamp=(x:number,y:number)=>({x:Math.round(Math.min(maxX,Math.max(0,x))),y:Math.round(Math.min(maxY,Math.max(0,y)))});
 useEffect(()=>{if(!open){needsCenter.current=true;return;}const el=view.current;if(!el)return;const measure=()=>{const w=el.clientWidth,h=el.clientHeight,fit=matchMedia(MAP_FIT_QUERY).matches;setSize(s=>s.w===w&&s.h===h&&s.fit===fit?s:{w,h,fit});};measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect();},[open]);
 // Open centred on the player; after a resize just keep the view inside the map.
 useLayoutEffect(()=>{if(!open||!scale)return;if(needsCenter.current){needsCenter.current=false;setEased(false);setPan(clamp((position.x-MAP_X)*scale-size.w/2,(position.z-MAP_Z)*scale-size.h/2));}else setPan(p=>{const c=clamp(p.x,p.y);return c.x===p.x&&c.y===p.y?p:c;});},[open,scale,size.w,size.h]);// eslint-disable-line react-hooks/exhaustive-deps
 const move=(dir:Direction)=>{const p=panRef.current,dx=dir==='left'?-1:dir==='right'?1:0,dy=dir==='up'?-1:dir==='down'?1:0;const next=clamp(p.x+dx*size.w*STEP,p.y+dy*size.h*STEP);if(next.x===p.x&&next.y===p.y)return;setEased(true);setPan(next);
  // An arrow that is about to disable itself would drop focus to the page: hand it to the map so arrow keys keep working.
  const atEdge=dir==='up'?next.y<=0:dir==='left'?next.x<=0:dir==='down'?next.y>=maxY:next.x>=maxX,active=document.activeElement;
  if(atEdge&&active instanceof HTMLElement&&active.dataset.dir===dir)view.current?.focus({preventScroll:true});};
 const can:Record<Direction,boolean>={up:pan.y>0,left:pan.x>0,down:pan.y<maxY,right:pan.x<maxX};
 const hidden=(dir:Direction)=>dir==='up'||dir==='down'?maxY<1:maxX<1;
 const onKeyDown=(e:KeyboardEvent)=>{const dir=KEYS[e.key];if(!dir)return;e.preventDefault();move(dir);};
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
  stage.current?.removeAttribute('data-dragging');swallowClick.current=true;setEased(false);panRef.current=next;setPan(next);
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);};
 // Keep a keyboard-focused place in view (the frame uses overflow:clip so the browser never scrolls it behind the transform).
 const onFocus=(e:React.FocusEvent<HTMLDivElement>)=>{const el=view.current,target=e.target as Element;if(!el||target===el||!target.closest('.map-destination'))return;el.scrollTop=el.scrollLeft=0;const v=el.getBoundingClientRect(),r=target.getBoundingClientRect();
  if(r.left>=v.left&&r.right<=v.right&&r.top>=v.top&&r.bottom<=v.bottom)return;const p=panRef.current;setEased(true);setPan(clamp(p.x+(r.left+r.width/2)-(v.left+v.width/2),p.y+(r.top+r.height/2)-(v.top+v.height/2)));};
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
 // Off-screen station chips (AAA 3, Nov 25 2026; live audit #4: a phone's map opened with 3 of the 5 station pins off screen, and a
 // finger never drags the map). Every station pin outside the frame gets a small chip on that edge ("‹ West Beach"); a tap eases the
 // map over to it. Fitting the whole line instead would draw the island at a third of its size on a phone (24 px pins, unreadable
 // labels). Worked out per render from the pan (no loop, nothing while closed); none on desktop, where every pin is on screen.
 // Owner Nov 25 2026 ("unable to transport" from the train, phone): an edge chip can sit over a place's pin that is on screen (the map
 // can pan no further, e.g. the Arcade under "‹ West Beach"); a tap there travels to that place, as tapping the pin would.
 const pinUnder=(x:number,y:number)=>{for(const el of document.elementsFromPoint(x,y)){const d=el.closest('.map-destination');if(d&&!d.closest('button'))return d;}return null;};
 // Nov 27 2026 (owner: "remove the north west beach, summit isle, and coral indicator with the arrows. keep the map simpler"): the
 // off-screen station chips are off; the pan arrows already move the map. (The builder is kept, unused, behind SHOW_STATION_CHIPS.)
 const SHOW_STATION_CHIPS=false;
 const chips=!SHOW_STATION_CHIPS||!scale||size.fit?[]:(()=>{const out:{id:string;name:string;side:'left'|'right'|'top'|'bottom';at:number;px:number;py:number}[]=[],M=14;
  for(const p of TRAIN_PINS){const px=(p.x-MAP_X)*scale+offX,py=(p.z-MAP_Z)*scale+offY,sx=px-pan.x,sy=py-pan.y;
   if(sx>M&&sx<size.w-M&&sy>M&&sy<size.h-M)continue;
   const side=sx<=M?'left':sx>=size.w-M?'right':sy<=M?'top':'bottom';out.push({id:p.st.id,name:p.st.name,side,at:side==='left'||side==='right'?sy:sx,px,py});}
  // along each edge: keep clear of the corner arrows and of each other (44 px apart)
  for(const side of ['left','right','top','bottom'] as const){const row=out.filter(c=>c.side===side).sort((a,b)=>a.at-b.at),lo=side==='left'||side==='right'?64:96,hi=(side==='left'||side==='right'?size.h-84:size.w-96);
   let prev=-1e9;for(const c of row){c.at=Math.max(lo,Math.min(hi,c.at),prev+44);prev=c.at;}for(let i=row.length-1,next=1e9;i>=0;i--){row[i].at=Math.min(row[i].at,next-44);next=row[i].at;}}
  return out;})();
 const showPin=(c:{px:number;py:number})=>{setEased(true);setPan(clamp(c.px-size.w/2,c.py-size.h/2));};
 const stageStyle:CSSProperties=scale?{left:offX,top:offY,width:stageW,height:stageH,transform:`translate3d(${-pan.x}px,${-pan.y}px,0)`}:{visibility:'hidden'};
 return <dialog ref={dialog} data-look={comicOn()?'comic':undefined} className={`${styles.dialog} ${open?styles.entering:styles.leaving}`} aria-labelledby="town-dialog-title" onCancel={e=>{e.preventDefault();if(tip){setTip(null);return;}onOpenChange(false);}} onClose={()=>{if(open)onOpenChange(false);/* rc-lag6: native close (Escape without activation skips `cancel`) syncs the state */}} onClick={e=>{if(e.target===e.currentTarget)onOpenChange(false);}} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'&&tip){e.preventDefault();setTip(null);}}} onKeyUp={e=>e.stopPropagation()}>
 <section className={`${styles.panel} ${shell.shell} ${shell.white}`}><header className={shell.header}><div><h2 id="town-dialog-title">Pick your patch</h2></div><DoneButton ref={close} onDone={()=>onOpenChange(false)}/></header>
 <div className={`${shell.body} ${styles.body}`}><ul className={styles.legend} aria-label="Map key" data-map-legend data-legend-count={legend.length}>{legend.map(({tip:kind,...item})=><li key={item.label}>{kind?<button type="button" className={styles.legendTip} data-legend-tip={kind} aria-label={legendTipText(kind)} onClick={e=>showTip(kind,e.currentTarget)} onFocus={e=>showTip(kind,e.currentTarget)} onBlur={onTipBlur}><LegendMark {...item}/><span>{item.label}</span></button>:<><LegendMark {...item}/><span>{item.label}</span></>}</li>)}</ul>
    <div className={styles.frame} onKeyDown={onKeyDown}>
<div ref={view} className={styles.map} data-map-fit={size.fit?'true':undefined} tabIndex={0} role="region" aria-label="Island map. Tap a place to travel there; use the arrow keys to move the map." onFocus={onFocus} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag} onClickCapture={e=>{if(swallowClick.current&&e.detail!==0){swallowClick.current=false;e.preventDefault();e.stopPropagation();}}}>
   <div ref={stage} className={styles.stage} data-eased={eased?'true':undefined} style={stageStyle}><IslandOverview markerPosition={position} roads={roads} buildings={buildings} onSelect={onSelect} friends={open} onFriendTip={friendTip} labelScale={scale?mapLabelScale(scale):1}/></div>
  </div>
  {chips.map(c=><button key={c.id} type="button" className={styles.stationChip} data-station-chip={c.id} data-side={c.side} style={c.side==='left'||c.side==='right'?{top:Math.round(c.at)}:{left:Math.round(c.at)}} aria-label={`Show ${c.name} station on the map`} onClick={e=>{const pin=e.detail>0?pinUnder(e.clientX,e.clientY):null;if(pin){pin.dispatchEvent(new MouseEvent('click',{bubbles:true}));return;}showPin(c);}}>{c.side==='left'?<Icon name="up" size={14} style={{transform:'rotate(270deg)'}}/>:c.side==='top'?<Icon name="up" size={14}/>:null}<span>{c.name}</span>{c.side==='right'?<Icon name="up" size={14} style={{transform:'rotate(90deg)'}}/>:c.side==='bottom'?<Icon name="up" size={14} style={{transform:'rotate(180deg)'}}/>:null}</button>)}
  {ARROWS.map(({dir,label,rotate})=><button key={dir} type="button" className={styles.arrow} data-dir={dir} hidden={!scale||hidden(dir)} disabled={!can[dir]} aria-label={label} data-tip={label} onClick={()=>move(dir)}><Icon name="up" size={22} style={rotate?{transform:`rotate(${rotate}deg)`}:undefined}/></button>)}
 </div></div></section>
 {tip&&<div key={tip.friend?`friend-${tip.friend.id}`:tip.kind} ref={tipEl} id="map-tip" role="tooltip" className={styles.tip} data-tip-kind={tip.kind} style={{left:tip.x,'--tip-top':`${tip.top}px`,'--tip-bottom':`${tip.bottom}px`} as CSSProperties}>{tip.friend?<><strong>{tip.friend.name}</strong> <span>{tip.friend.text}</span></>:<><strong>{LEGEND_TIPS[tip.kind].title}</strong> <span>{LEGEND_TIPS[tip.kind].text}</span></>}</div>}
 </dialog>;
}

'use client';
/**
 * Stadium stores (S2, Dec 10 2026; DARK `&lag_stadium2=1`, lazy chunk): the tap-to-view item panel of one entrance store.
 * Full screen on a phone, a centred sheet on a desktop. The store's name, a large view of the selected item (a turntable for
 * jersey / ball / boots drawn from the Kit Shop's own 2D art, lib/town/stadium2/itemArt.ts; a picture card otherwise), its name
 * and description, previous / next, the item row, an EMPTY "Store partner" strip, Close.
 *
 * VIEW-ONLY (research 0.7; lib/site/safety.ts): no buy button, no price, no link, no form.
 * No WebGL: no second context, so the open frame has 0 shader links / compiles / texture uploads (the CharacterPreview lesson,
 * WELCOME6-DEC10.md); nothing to leak on close (every canvas is shrunk to 1x1 on unmount, the spin loop is cancelled).
 * Input: keys stop at the panel (Town's window listeners never see them), focus is trapped, Esc closes, arrow keys change the
 * item; the island keeps running behind; the player is not moved, so closing leaves them exactly where they stood.
 * Reduced motion: no auto-turn and no fade (drag still turns the item).
 */
import {useCallback,useEffect,useId,useMemo,useRef,useState,type KeyboardEvent as RKey,type PointerEvent as RPointer} from 'react';
import styles from './StorePanel.module.css';
import {PARTNER_LABEL,storeById,type StoreItem} from '@/lib/town/stadium2/storeCatalog';
import {storeArt as A} from '@/lib/town/stadium2/storePanelState';/* stadium-trim: the item art comes from the fronts' chunk (one importer of itemArt) */
import {toyIconMarkup} from '@/lib/gashapon/toyIcons';

const reducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const shrink=(c:HTMLCanvasElement|null)=>{if(c){c.width=1;c.height=1;}};
const toyId=(asset:string)=>asset.startsWith('toy:')?asset.slice(4):'';

/** The large view: a turntable for the kinds the game draws, a picture card for the rest. */
function ItemStage({item,reduced}:{item:StoreItem;reduced:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null),wrap=useRef<HTMLDivElement>(null);
 const drawn=item.kind==='jersey'||item.kind==='ball'||item.kind==='boots';
 useEffect(()=>{const c=canvas.current,w=wrap.current;if(!drawn||!c||!w)return;
  const css=Math.round(Math.min(w.clientWidth,w.clientHeight,420))||280,dpr=Math.min(item.kind==='ball'?2:3,window.devicePixelRatio||1),px=Math.round(Math.min(css*dpr,item.kind==='ball'?360:840));/* X5: flat items (drawn once a face, no per-frame work) up to 3x: crisp on a 3x phone, <= 840 px *//* the ball is shaded per pixel every turn frame: <= 360 px (130k pixels), the CSS scales it */
  c.width=px;c.height=px;c.style.width=css+'px';c.style.height=css+'px';const g=c.getContext('2d');if(!g)return;
  const ball=item.kind==='ball'?A.createBallSpinner(item.asset,px):null;
  let angle=item.kind==='ball'?.7:0,face=-1,raf=0,last=0,start=0,drag:{x:number;a:number}|null=null,alive=true;
  const AUTO_MS=20000;/* heat: the auto-turn stops after 20 s (a drag still turns it) */
  const paintFace=(back:boolean)=>{g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,px,px);
   if(item.kind==='jersey')A.drawJersey(g,item.asset,px,px,back);else A.drawBoot(g,item.asset,px*.04,px*.18,px*.92,px*.64,back);};
  const render=()=>{if(ball){ball.draw(g,angle);return;}
   // a flat turntable: the face shown is front or back by the angle, squashed by |cos| (a CSS transform, no redraw per frame)
   const cs=Math.cos(angle),back=cs<0;if(face!==(back?1:0)){face=back?1:0;paintFace(back);}c.style.transform=`scaleX(${Math.max(.04,Math.abs(cs)).toFixed(3)})`;};
  // flat items rest on each face for 2 s and turn over in 0.8 s (no redraw while resting); the ball turns slowly, <= 30 fps
  const flatAngle=(ms:number)=>{const c=ms%5600,k=Math.floor(c/2800),r=c%2800;return k*Math.PI+(r<2000?0:Math.PI*(1-Math.cos(Math.PI*(r-2000)/800))/2);};
  const loop=(t:number)=>{raf=0;if(!alive)return;if(!start)start=last=t;if(!drag&&t-last>=32){const next=ball?angle+(Math.min(t-last,100)/1000)*.9:flatAngle(t-start);last=t;if(next!==angle){angle=next;render();}}
   if(t-start<AUTO_MS)raf=requestAnimationFrame(loop);};
  // the first draw waits one frame, so the frame that opens the panel holds only the DOM
  raf=requestAnimationFrame(()=>{raf=0;if(!alive)return;render();if(!reduced)raf=requestAnimationFrame(loop);});
  // X5 (WEEK-AUDIT-2 #12): 0.3 s after the first frame the one ball on view gets its 2x skin (itemArt sharpen), then redraws once
  const sharp=ball?setTimeout(()=>{if(!alive)return;ball.sharpen();render();},300):0;
  const down=(e:PointerEvent)=>{drag={x:e.clientX,a:angle};c.setPointerCapture?.(e.pointerId);};
  const move=(e:PointerEvent)=>{if(!drag)return;angle=drag.a+(e.clientX-drag.x)/css*Math.PI;render();};
  const up=()=>{if(drag&&!ball){const t=performance.now();start=Math.cos(angle)>=0?t:t-2800;angle=Math.cos(angle)>=0?0:Math.PI;render();}drag=null;};
  c.addEventListener('pointerdown',down);c.addEventListener('pointermove',move);c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
  return()=>{alive=false;clearTimeout(sharp);if(raf)cancelAnimationFrame(raf);c.removeEventListener('pointerdown',down);c.removeEventListener('pointermove',move);c.removeEventListener('pointerup',up);c.removeEventListener('pointercancel',up);c.style.transform='';shrink(c);};
 },[item,drawn,reduced]);
 const markup=drawn?null:toyIconMarkup(toyId(item.asset));
 return <div ref={wrap} className={styles.stage} data-s2-stage={item.kind}>
  {drawn?<canvas ref={canvas} className={styles.turn} role="img" aria-label={item.name+(reduced?'':', turning')}/>
   :<div className={styles.picture} role="img" aria-label={item.name}>{markup?<svg viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" dangerouslySetInnerHTML={{__html:markup}}/>:null}</div>}
 </div>;
}

/** A small still of an item for the row (drawn once). */
function Thumb({item,order}:{item:StoreItem;order:number}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{const c=ref.current;if(!c||item.kind==='scarf'||item.kind==='cap')return;let id=0,n=order+2;/* one thumbnail per frame, after the open frame */
  const draw=()=>{if(--n>0){id=requestAnimationFrame(draw);return;}id=0;const px=112;c.width=px;c.height=px;const g=c.getContext('2d');if(!g)return;
  if(item.kind==='jersey')A.drawJersey(g,item.asset,px,px);else if(item.kind==='boots')A.drawBoot(g,item.asset,4,20,px-8,px-40);
  else{const b=A.createBallSpinner(item.asset,px-12);const t=document.createElement('canvas');t.width=t.height=b.size;b.draw(t.getContext('2d')!,.7);g.drawImage(t,6,6);shrink(t);}};
  id=requestAnimationFrame(draw);
  return()=>{if(id)cancelAnimationFrame(id);shrink(c);};},[item,order]);
 if(item.kind==='scarf'||item.kind==='cap'){const m=toyIconMarkup(toyId(item.asset));return m?<svg className={styles.thumbArt} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" dangerouslySetInnerHTML={{__html:m}}/>:<span className={styles.thumbArt}/>;}
 return <canvas ref={ref} className={styles.thumbArt} aria-hidden="true"/>;
}

const Chevron=({left}:{left?:boolean})=><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={left?'M15 5l-7 7 7 7':'M9 5l7 7-7 7'}/></svg>;

/** stadium-shoprooms: `initialItem` = the item a shop room's display was looked at (the panel opens on it; arrows still go round all). */
export default function StorePanel({storeId,onClose,initialItem}:{storeId:string;onClose:()=>void;initialItem?:string}){
 const store=storeById(storeId),items=useMemo(()=>store?.items??[],[store]);
 const [index,setIndex]=useState(()=>Math.max(0,items.findIndex(it=>it.id===initialItem))),reduced=useMemo(reducedMotion,[]);
 const root=useRef<HTMLDivElement>(null),closeBtn=useRef<HTMLButtonElement>(null),titleId=useId();
 const item=items[Math.min(index,items.length-1)];
 const step=useCallback((d:number)=>setIndex(i=>(i+d+items.length)%items.length),[items.length]);
 // focus moves in on open and back to where it was on close
 useEffect(()=>{const before=document.activeElement as HTMLElement|null;closeBtn.current?.focus({preventScroll:true});
  return()=>{if(before&&before.isConnected&&!before.hidden)before.focus?.({preventScroll:true});else (document.activeElement as HTMLElement|null)?.blur?.();};},[]);
 const onKey=(e:RKey<HTMLDivElement>)=>{
  e.stopPropagation();// the island's own key listeners (window) never see keys while the panel is open
  if(e.type!=='keydown')return;
  if(e.key==='Escape'){e.preventDefault();onClose();return;}
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowRight'?1:-1);return;}
  if(e.key==='Tab'){const f=[...(root.current?.querySelectorAll<HTMLElement>('button:not([disabled])')??[])];if(!f.length)return;
   const i=f.indexOf(document.activeElement as HTMLElement),n=e.shiftKey?(i<=0?f.length-1:i-1):(i<0||i>=f.length-1?0:i+1);e.preventDefault();f[n].focus();}
 };
 const stop=(e:RPointer<HTMLDivElement>)=>e.stopPropagation();
 if(!store||!item)return null;
 return <div ref={root} className={styles.root} data-reduced={reduced?'':undefined} data-s2-panel={store.id} role="dialog" aria-modal="true" aria-labelledby={titleId}
  onKeyDown={onKey} onKeyUp={onKey} onPointerDown={stop} onClick={e=>{if(e.target===root.current)onClose();}}>
  <div className={styles.sheet}>
   <header className={styles.head}>
    <h2 id={titleId} className={styles.title}>{store.name}</h2>
    <button ref={closeBtn} type="button" className={styles.close} onClick={onClose} data-s2-close="">Close</button>
   </header>
   <div className={styles.body}>
    <div className={styles.view}>
     <button type="button" className={styles.arrow} onClick={()=>step(-1)} aria-label="Previous item" data-s2-prev=""><Chevron left/></button>
     <ItemStage key={item.id} item={item} reduced={reduced}/>
     <button type="button" className={styles.arrow} onClick={()=>step(1)} aria-label="Next item" data-s2-next=""><Chevron/></button>
    </div>
    <div className={styles.info}>
     <div aria-live="polite" className={styles.text}>
      <h3 className={styles.name} data-s2-item={item.id}>{item.name}</h3>
      <p className={styles.line}>{item.text}</p>
     </div>
     <div className={styles.row} role="group" aria-label={'Items in the '+store.name}>
      {items.map((it,i)=><button key={it.id} type="button" className={styles.thumb} aria-pressed={i===index} aria-label={it.name} onClick={()=>setIndex(i)} data-s2-thumb={it.id}><Thumb item={it} order={i}/></button>)}
     </div>
     {/* stadium-fix5 (REVIEW-DEC11 #13): the row shows only once a partner is set (the data slot stays: storeCatalog partner, null today) */}
     {store.partner!==null&&<div className={styles.partner} data-s2-partner=""><span className={styles.partnerTag}>{PARTNER_LABEL}</span><span className={styles.partnerSlot} aria-hidden="true"/></div>}
    </div>
   </div>
  </div>
 </div>;
}

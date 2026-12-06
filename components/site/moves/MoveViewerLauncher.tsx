'use client';
import {useEffect,useRef,useState,type ComponentType} from 'react';
import type {SkillMove} from '@/lib/graphics/librarySkillMoves';
import type {SoloSkillId} from '@/lib/graphics/soloSkills';
import {retryImport} from '@/lib/retryImport';
import s from './moves.module.css';
/**
 * The move in 3D (Nov 26 2026). The 3D view is the DEFAULT (owner, Nov 26 2026: "the default should show the see it 3d and
 * don't have to click a btn"): as soon as this block is on screen (or about to be) it fetches the 3D viewer (./SkillMoveViewer,
 * its own chunk with three.js and the bean rig) and swaps it in for the poster. The poster still and the link to the written
 * steps are what shows with no script, while the chunk loads, when the fetch fails, with Save-Data on, and after the visitor
 * closes the viewer (then "Watch the move" opens it again; push 17: no "3D" in the page words). Heat: nothing of three.js is fetched until the block nears the
 * screen; the viewer itself sleeps off-screen and in a hidden tab, stops after 3 plays and disposes everything on close.
 */
type Labels=readonly {name:string;say:string}[];
type Viewer=ComponentType<{move?:SkillMove|null;solo?:SoloSkillId;onClose:()=>void;labels?:Labels;lang?:'en'|'es';name?:string}>;
export default function MoveViewerLauncher({move,solo,poster,alt,labels,es,name}:{move?:SkillMove|null;/** a solo ball skill (lib/graphics/soloSkills.ts) instead of a keyframed move */solo?:SoloSkillId;poster:{src:string;width:number;height:number};alt:string;labels?:Labels;es?:boolean;/** the move's name in the page's language (the viewer's aria labels) */name?:string}){
 const [V,setV]=useState<Viewer|null>(null),[open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const btn=useRef<HTMLAnchorElement>(null),wrap=useRef<HTMLDivElement>(null),closed=useRef(false),loading=useRef(false);
 const load=(byTap:boolean)=>{
  if(loading.current)return;loading.current=true;setBusy(true);
  retryImport(()=>import('./SkillMoveViewer')).then(m=>{setV(()=>m.default);if(byTap||!closed.current)setOpen(true);})
   .catch(()=>{if(byTap)location.hash='steps';}).finally(()=>{loading.current=false;setBusy(false);});
 };
 const go=(e:React.MouseEvent)=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();closed.current=false;if(V){setOpen(true);return;}
  load(true);
 };
 // open by default once the block is on screen or within a third of a screen of it (not on Save-Data: the poster and button stay)
 useEffect(()=>{
  const el=wrap.current;if(!el||typeof IntersectionObserver==='undefined')return;
  if((navigator as Navigator&{connection?:{saveData?:boolean}}).connection?.saveData)return;
  const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){io.disconnect();if(!closed.current)load(false);}},{rootMargin:'35% 0px'});
  io.observe(el);return()=>io.disconnect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 // One stable wrapper: the phones' Play bar (PlayBar.tsx) watches it at load and stays hidden while the viewer's controls are on screen.
 return <div data-playbar-hide="" ref={wrap}>{open&&V?<div className={s.frame} data-move-3d="open"><V move={move} solo={solo} labels={labels} lang={es?'es':'en'} name={name} onClose={()=>{closed.current=true;setOpen(false);requestAnimationFrame(()=>btn.current?.focus({preventScroll:true}));}}/></div>:
 <figure className={s.frame} data-move-3d="poster">
  <a href="#steps" className={s.poster} onClick={go} tabIndex={-1} aria-hidden="true"><img src={poster.src} width={poster.width} height={poster.height} alt="" fetchPriority="high"/></a>
  <figcaption className={s.posterBar}>
   <a ref={btn} href="#steps" className={s.open} onClick={go} aria-busy={busy||undefined} data-open-3d="">{busy?(es?'Cargando el movimiento…':'Loading the move…'):(es?'Mira el movimiento':'Watch the move')}</a>
   <span className={s.posterNote}>{alt}. {es?'Gira la cámara, acércate y frénalo a 0,25×.':'Turn the camera, zoom in and slow it down to 0.25×.'}</span>
  </figcaption>
 </figure>}</div>;
}

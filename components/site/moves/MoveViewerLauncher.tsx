'use client';
import {useRef,useState,type ComponentType} from 'react';
import type {SkillMove} from '@/lib/graphics/skillMoves';
import {retryImport} from '@/lib/retryImport';
import s from './moves.module.css';
/**
 * "See it in 3D" (Nov 26 2026): the page shows a poster still and a link to the written steps (works with no script). On tap it
 * fetches the 3D viewer (./SkillMoveViewer, its own chunk with three.js and the bean rig) and swaps it in for the poster. Nothing
 * of three.js is downloaded before the tap (the OpenBook pattern). Closing unmounts it: the viewer disposes everything.
 */
type Viewer=ComponentType<{move:SkillMove;onClose:()=>void}>;
export default function MoveViewerLauncher({move,poster,alt}:{move:SkillMove;poster:{src:string;width:number;height:number};alt:string}){
 const [V,setV]=useState<Viewer|null>(null),[open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const btn=useRef<HTMLAnchorElement>(null);
 const go=(e:React.MouseEvent)=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();if(V){setOpen(true);return;}
  setBusy(true);
  retryImport(()=>import('./SkillMoveViewer')).then(m=>{setV(()=>m.default);setOpen(true);}).catch(()=>{location.hash='steps';}).finally(()=>setBusy(false));
 };
 // One stable wrapper: the phones' Play bar (PlayBar.tsx) watches it at load and stays hidden while the viewer's controls are on screen.
 return <div data-playbar-hide="">{open&&V?<div className={s.frame} data-move-3d="open"><V move={move} onClose={()=>{setOpen(false);requestAnimationFrame(()=>btn.current?.focus({preventScroll:true}));}}/></div>:
 <figure className={s.frame} data-move-3d="poster">
  <a href="#steps" className={s.poster} onClick={go} tabIndex={-1} aria-hidden="true"><img src={poster.src} width={poster.width} height={poster.height} alt="" fetchPriority="high"/></a>
  <figcaption className={s.posterBar}>
   <a ref={btn} href="#steps" className={s.open} onClick={go} aria-busy={busy||undefined} data-open-3d="">{busy?'Loading the 3D view…':'See it in 3D'}</a>
   <span className={s.posterNote}>{alt}. Turn the camera, zoom in and slow it down to 0.25×.</span>
  </figcaption>
 </figure>}</div>;
}

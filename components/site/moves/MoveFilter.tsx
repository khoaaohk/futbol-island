'use client';
import {useEffect,useRef,useState} from 'react';
import m from './moves.module.css';
/**
 * The hub's level filter (Nov 26 2026). Without script each chip is a jump link to that level's list (#level-<id>). With script
 * it filters the move cards in place: cards of other levels are hidden, and a group left with no card hides with them. No loop,
 * no listeners beyond the chips' own clicks.
 */
export default function MoveFilter({label,any,levels}:{label:string;any:string;levels:readonly {id:string;name:string}[]}){
 const [on,setOn]=useState<string|null>(null),[js,setJs]=useState(false),nav=useRef<HTMLElement>(null);
 useEffect(()=>setJs(true),[]);
 useEffect(()=>{
  const root=nav.current?.closest('[data-moves-all]');if(!root)return;
  root.querySelectorAll<HTMLElement>('[data-move-card]').forEach(c=>{c.hidden=!!on&&c.dataset.level!==on;});
  root.querySelectorAll<HTMLElement>('[data-move-group]').forEach(g=>{g.hidden=![...g.querySelectorAll<HTMLElement>('[data-move-card]')].some(c=>!c.hidden);});
 },[on]);
 const pick=(e:React.MouseEvent,id:string|null)=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();setOn(on===id?null:id);};
 return <nav ref={nav} className={m.filter} aria-label={label} data-move-filter="">
  {js&&<a href="#all-moves" className={m.filterChip} aria-pressed={on===null} onClick={e=>pick(e,null)} role="button">{any}</a>}
  {levels.map(l=><a key={l.id} href={`#level-${l.id}`} className={m.filterChip} data-level={l.id} aria-pressed={js?on===l.id:undefined} role={js?'button':undefined} onClick={js?e=>pick(e,l.id):undefined}>{l.name}</a>)}
 </nav>;
}

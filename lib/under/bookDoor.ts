/**
 * The door of the sea book: all that is there before somebody opens it. It knows which animals you have seen (seen.ts) and keeps that on the
 * device (saves.ts), puts the number of new pages on the button, says one line when there is one, and opens the window: at once, with the book
 * itself (seaBook.ts: pages, drawings, its look) fetched the first time. The window is the large map's (seaChart.ts CHART_CSS).
 */
import {createSeen,type Sight} from './seen';
import {keepBook,readBook} from './saves';
import {BOOK,idOf,NAMES,type SeaId} from './seaIds';
import type {SeaBook} from './seaBook';
import type {UnderWorld} from './underWorld';
import {folds} from './fold';
/** Seconds between two lines about new pages: at the first reef five animals come in a row, they are told together. */
const APART=8,/** ... and at the start of a dive there are other things to read. */CALM=5;
/** "Sea turtle, angelfish and 3 more" */
export function namesOf(ids:readonly SeaId[]):string{const l=ids.map((id,i)=>i?NAMES[id].toLowerCase():NAMES[id]);if(l.length>3)return `${l[0]}, ${l[1]} and ${l.length-2} more`;return l.length>1?l.slice(0,-1).join(', ')+' and '+l[l.length-1]:l[0]??'';}
export function createDoor(root:HTMLElement,o:{world():UnderWorld|null;/** You are diving and nothing else covers the sea. */may():boolean;/** Nothing to read is on the screen. */quiet():boolean;say(title:string,line:string):void;/** The sea stands still while the book is open. */rest(on:boolean):void;/** Show the way there (local metres). */lead(to:{x:number;z:number;place:string}):void;reduced:boolean}){
 const kept=readBook(),seen=new Set<SeaId>(kept.seen),read=new Set<SeaId>(kept.read),news:SeaId[]=[],btn=root.querySelector<HTMLButtonElement>('.ud-b[data-s=book]'),num=btn?.querySelector('i');
 let whole=()=>{},el:HTMLElement|null=null,book:SeaBook|null=null,on=false,gone=false,since=0,told=-1e9;
 /** The number on the button: pages you have not looked at yet. */
 const badge=()=>{const n=BOOK.filter(id=>seen.has(id)&&!read.has(id)).length;if(num)num.textContent=n?String(n):'';if(btn){if(n)btn.setAttribute('aria-description',n===1?'1 new page':n+' new pages');else btn.removeAttribute('aria-description');}},keep=()=>keepBook(seen,read);badge();
 const add=(id:SeaId)=>{seen.add(id);news.push(id);badge();keep();},eye=createSeen(id=>seen.has(id),add);
 /** `keys`: shut from the keyboard, so the keyboard is on the button again. */
 const close=(keys=false)=>{if(!on||!el)return;const back=keys||!!el.querySelector(':focus-visible');on=false;el.removeAttribute('data-on');book?.shut();(document.activeElement as HTMLElement|null)?.blur?.();if(back)btn?.focus({preventScroll:true});o.rest(false);};
 const open=()=>{if(on||gone||!o.may())return;on=true;news.length=0;
  if(!el){el=document.createElement('div');el.className='ud-chart ud-book';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Sea book');el.innerHTML='<section><header><h2>Sea book</h2><button type="button" class="ud-done">Done</button></header><footer role="status">Opening your sea book</footer></section>';root.append(el);
   whole=folds(el.querySelector<HTMLButtonElement>('.ud-done')!,'done',()=>close(),()=>o.reduced);/* fingers in the book are not for the sea under it, and its pages may be moved up and down */for(const n of ['pointerdown','pointermove','pointerup','pointercancel','touchmove'] as const)el.addEventListener(n,e=>e.stopPropagation(),{passive:true});void el.offsetWidth;}
  whole();el.setAttribute('data-on','');o.rest(true);el.querySelector<HTMLElement>('.ud-done')!.focus({preventScroll:true});
  if(book){book.open();return;}const w=o.world()!,at=el;
  void import('./seaBook').then(m=>{if(gone||el!==at)return;book??=m.createSeaBook(at,{world:w,seen,read,reduced:o.reduced,looked(id){read.add(id);badge();keep();},close,lead(to){close();o.lead(to);}});if(on)book.open();}).catch(e=>{console.warn('sea book',e);at.querySelector('footer')!.textContent='The book did not open. Close it and try again.';});};
 return{get on(){return on;},open,close,
  /** A few times a second while you swim. */
  beat(dt:number){const w=o.world();if(!w||on)return;const now=performance.now()/1000;since||=now;eye.look(w,dt);
   if(news.length&&now-since>CALM&&now-told>APART&&o.quiet()){told=now;o.say('New in your sea book',namesOf(news));news.length=0;}},
  /** Your ball has reached somebody: that one you have seen, however far off it was (the reef's friend is a pufferfish). */
  met(kind:string){const id=idOf(kind==='friend'?'puffer':kind);if(id&&!seen.has(id))add(id);},
  /** A key while it is open. */
  key(e:KeyboardEvent){if(e.type!=='keydown')return;if(book?.key(e))return;if(e.key==='Escape'){e.preventDefault();close(true);}},
  /** You came up: on land nothing of the book is kept in memory, the next dive draws it again. */
  leave(){close();since=0;book?.dispose();el?.remove();book=null;el=null;},dispose(){gone=true;book?.dispose();el?.remove();}};}

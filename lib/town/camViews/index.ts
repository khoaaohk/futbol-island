// CAM-P0 (Dec 16 2026): the camera views' lazy chunk entry (loaded by lib/town/camViewsBoot.ts; switch lag_camviews). Installs ONE
// director as the global Town's hook reads (`__fiCV`), wires the HUD camera button (tap = next view, long-press / right-click = the
// four-view list), shows the view's name in a chip for ~1.2 s and remembers the choice on this device. No loop of its own: the
// director runs inside Town's frame; the DOM flags below are read at most 5 times a second.
import {createDirector,VIEWS,VIEW_LABEL,type ViewId,type Frame,type Cam,type ArmCtx} from './core';
import {fieldSurfaceHeight,STADIUM_VENUE} from '@/lib/town/venues';
import {S2_STADIUM} from '@/lib/town/stadium2Land';
import {CAM_VIEW_KEY} from '@/lib/town/camViewsBoot';
import styles from './camViews.module.css';

type G=typeof globalThis&{__fiCV?:Runtime;__fiCVctx?:ArmCtx};
const g=globalThis as G;
/** Places that keep their own camera (owner Dec 16): the stadium bowls (new + old), by footprint (+ the gate tunnels). */
function inStadium(x:number,z:number){
 if(Math.abs(x-S2_STADIUM.x)<S2_STADIUM.bowlW/2+6&&Math.abs(z-S2_STADIUM.z)<S2_STADIUM.bowlL/2+6)return true;
 return Math.abs(x-STADIUM_VENUE.x)<STADIUM_VENUE.width/2+28&&Math.abs(z-STADIUM_VENUE.z)<STADIUM_VENUE.length/2+28;
}
/** DOM flags set by the modes that own the camera (globals.css uses the same ones). */
const DOM_CLAIMS:[string,string][]=[['fishing','.town-app[data-fishing]'],['practice','.town-app[data-practice]'],['match','.town-app[data-live-join]'],['train','.town-app[data-train-riding]'],['gashapon','html[data-gashapon-open]']];
const safeGet=()=>{try{const v=localStorage.getItem(CAM_VIEW_KEY);return (VIEWS as readonly string[]).includes(v??'')?v as ViewId:'classic';}catch{return 'classic' as ViewId;}};
const safeSet=(v:ViewId)=>{try{localStorage.setItem(CAM_VIEW_KEY,v);}catch{/* private mode: not remembered */}};

function createRuntime(){
 const d=createDirector(()=>{const c=g.__fiCVctx;if(c&&!c.ground)c.ground=(x,z)=>fieldSurfaceHeight(x,z);return c;});
 const phone=(()=>{try{return matchMedia('(pointer:coarse)').matches;}catch{return false;}})();
 let domT=0;
 const fr:Frame={dt:0,px:0,py:0,pz:0,face:0,vx:0,vz:0,bits:0,reduced:false,phone};
 return {
  d,
  get ax(){return d.ax;},
  axes:(sx:number,sy:number)=>d.axes(sx,sy),
  pre:(cam:Cam)=>d.pre(cam),
  post(cam:Cam,dt:number,px:number,py:number,pz:number,face:number,vx:number,vz:number,bits:number,reduced:boolean){
   domT-=dt;if(domT<=0){domT=.2;for(const [k,sel] of DOM_CLAIMS){let on=false;try{on=!!document.querySelector(sel);}catch{/* no DOM */}if(on)d.claim(k);else d.release(k);}}
   if(inStadium(px,pz))d.claim('stadium');else d.release('stadium');
   fr.dt=dt;fr.px=px;fr.py=py;fr.pz=pz;fr.face=face;fr.vx=vx;fr.vz=vz;fr.bits=bits;fr.reduced=reduced;d.post(cam,fr);
  },
  end:(cam:Cam)=>d.end(cam),
 };
}
export type Runtime=ReturnType<typeof createRuntime>;

let ui:{btn:HTMLButtonElement|null;chip:HTMLElement|null;chipT:ReturnType<typeof setTimeout>|undefined;menu:HTMLElement|null}={btn:null,chip:null,chipT:undefined,menu:null};
function rt(){if(!g.__fiCV){g.__fiCV=createRuntime();g.__fiCV.d.subscribe(sync);const v=safeGet();if(v!=='classic')g.__fiCV.d.setView(v,true);}return g.__fiCV;}
function sync(){const b=ui.btn,d=g.__fiCV?.d;if(!b||!d)return;const forced=d.forced;b.dataset.camView=d.view;b.toggleAttribute('data-cam-forced',forced);
 b.setAttribute('aria-label',`Camera view: ${VIEW_LABEL[d.view]}${forced?' (Classic here)':''}. Tap for the next view, hold for the list`);}
function chip(text:string){
 const b=ui.btn;if(!b)return;ui.chip?.remove();clearTimeout(ui.chipT);
 const c=document.createElement('p');c.className=styles.chip;c.setAttribute('role','status');c.setAttribute('aria-live','polite');c.dataset.camChip='';c.textContent=text;
 const r=b.getBoundingClientRect();c.style.top=`${Math.round(r.bottom+10)}px`;c.style.left=`${Math.round(r.left)}px`;
 document.body.appendChild(c);ui.chip=c;ui.chipT=setTimeout(()=>{c.remove();if(ui.chip===c)ui.chip=null;},1250);
}
export function choose(v:ViewId){const r=rt();r.d.setView(v);safeSet(v);sync();chip(r.d.forced?'Classic view here':VIEW_LABEL[v]);}
export function cycle(){const d=rt().d;if(d.forced){chip('Classic view here');return;}choose(VIEWS[(VIEWS.indexOf(d.view)+1)%VIEWS.length]);}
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
 const r=b.getBoundingClientRect();m.style.top=`${Math.round(r.bottom+10)}px`;m.style.left=`${Math.round(r.left)}px`;
 document.body.appendChild(m);ui.menu=m;b.setAttribute('aria-expanded','true');
 document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',menuKey,true);
 (m.querySelector('[aria-checked=true]') as HTMLButtonElement|null)?.focus({preventScroll:true});
}
/** Wire the HUD button once (the first-load button calls this after the chunk loads; later presses come here directly). */
export function attach(btn:HTMLButtonElement){
 rt();if(ui.btn===btn)return api;ui.btn=btn;btn.dataset.camReady='';btn.setAttribute('aria-haspopup','menu');btn.setAttribute('aria-expanded','false');
 let hold:ReturnType<typeof setTimeout>|undefined,longed=false;
 btn.addEventListener('pointerdown',e=>{if(e.button!==0)return;longed=false;clearTimeout(hold);hold=setTimeout(()=>{longed=true;picker();},480);});
 const cancel=()=>clearTimeout(hold);btn.addEventListener('pointerup',cancel);btn.addEventListener('pointerleave',cancel);btn.addEventListener('pointercancel',cancel);
 btn.addEventListener('click',e=>{if(longed){longed=false;e.preventDefault();return;}if(ui.menu){closeMenu();return;}cycle();});
 btn.addEventListener('contextmenu',e=>{e.preventDefault();clearTimeout(hold);picker();});
 sync();return api;
}
const api={attach,cycle,picker,choose,runtime:rt};
export default api;

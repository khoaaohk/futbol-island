/** lag_fps60 ROUND 2 (FPS60-DEC4.md ROUND 2, item 6): the owner's eye-test badge. Only with `?fps=1` AND lag_fps60 AND `fps60_badge`
 *  (or `fps60_v=2`): a small live "60" / "30" chip (top-right, safe-area aware) with the beat share of the last 120 frames at 60 and the
 *  last drop reason. With `&fps60_demo=1` a triple-tap on it switches 60 <-> 30 on the spot (the governor's 'demo' block / kick), so the
 *  owner can feel the difference standing in one place. Dev readout only: never shown without `?fps=1`. Rewritten at most 4x a second
 *  from Town's frame (no timer, no loop of its own). */
import type {Fps60Governor} from './fps60';
export function createFps60Badge(gov:Fps60Governor,demo:boolean,toggle:(to60:boolean)=>void,doc:Document|null=typeof document!=='undefined'?document:null){
 let el:HTMLElement|null=null,at=-1,taps:number[]=[],want60=true,text='';
 const mount=()=>{if(el||!doc?.body)return;el=doc.createElement('div');el.dataset.fps60Badge='';el.setAttribute('aria-hidden','true');
  Object.assign(el.style,{position:'fixed',right:'calc(env(safe-area-inset-right,0px) + 6px)',top:'calc(env(safe-area-inset-top,0px) + 6px)',zIndex:'71',
   font:'700 12px/1 ui-monospace,Menlo,monospace',color:'#f4f7f2',background:'rgba(12,20,18,.82)',padding:'7px 9px',borderRadius:'8px',display:'flex',alignItems:'center',
   pointerEvents:demo?'auto':'none',touchAction:'manipulation',userSelect:'none',webkitUserSelect:'none'});
  if(demo)el.addEventListener('pointerdown',e=>{e.stopPropagation();const t=e.timeStamp;taps=taps.filter(x=>t-x<700);taps.push(t);if(taps.length>=3){taps=[];want60=!want60;toggle(want60);at=-1;}},{passive:true});
  doc.body.appendChild(el);};
 return {
  frame(now:number){if(now-at<250)return;at=now;mount();if(!el)return;
   const on=gov.on,b=gov.beat,t=`${on?'60':'30'}${on&&!Number.isNaN(b)?` · ${Math.round(b*100)}%`:''}${gov.lastDrop?` · ${gov.lastDrop.slice(0,14)}`:''}${demo?(want60?'':' · demo 30'):''}`;
   if(t!==text){text=t;el.textContent=t;el.style.background=on?'rgba(18,110,62,.88)':'rgba(12,20,18,.82)';}},
  get text(){return text;},
  dispose(){el?.remove();el=null;},
 };
}

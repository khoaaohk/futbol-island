'use client';
// CAM-P0 (Dec 16 2026, owner: "place the new camera angle btn on the left side and replace the spot where friends btn was"): the island
// camera-view button (switch lag_camviews; IslandSettings renders it only then). The train's camera glyph. Tap = next view (Classic ->
// Close -> Behind you -> Side), hold / right-click = the list, C on a keyboard. Everything past the first press lives in the lazy chunk
// lib/town/camViews/ (it takes the button over once loaded: data-cam-ready); a device that remembers a view loads it at once.
import {useEffect,useRef} from 'react';
import {CamIcon} from './TrainRideHud';
import {loadCamViews,camViewSaved} from '@/lib/town/camViewsBoot';

const busyKeys=()=>!!document.querySelector('.town-app:is([data-train-riding],[data-live-join],[data-practice]),dialog[open]');
export default function CamViewButton({className}:{className:string}){
 const b=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  const el=b.current;if(!el)return;
  const go=(f?:'cycle')=>loadCamViews().then(m=>{const a=m.attach(el);if(f)a.cycle();},()=>{/* offline: the button does nothing */});
  if(camViewSaved())go();
  const key=(e:KeyboardEvent)=>{if((e.key!=='c'&&e.key!=='C')||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented)return;const t=e.target as HTMLElement|null;
   if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))||busyKeys())return;go('cycle');};
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[]);
 return <button ref={b} type="button" className={className} data-cam-view="classic" title="Camera view · C" aria-label="Camera view: Classic. Tap for the next view, hold for the list"
  onClick={e=>{if(!e.currentTarget.hasAttribute('data-cam-ready'))loadCamViews().then(m=>m.attach(b.current!).cycle(),()=>{});}}><CamIcon/></button>;
}

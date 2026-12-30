/** Where the Island Line runs over the sea (lib/town/trainLayout.ts): its stretches, and the line itself for the sea's two maps. No DOM and no three.js here. */
import {trainLayout,type TrainPier} from '../town/trainLayout';
import {SUMMIT_TRACK,trackAt} from '../town/trainTrack';
/** Metres: so long a gap between two bents, and it is another stretch; the deck goes on beyond the last bent to the shore. */
export const RAIL_GAP=40,RAIL_END=9;
export type Stretch={/** Along the line, with both ends. */from:number;to:number;/** Its bents: the first and the last, by number. */a:number;b:number;/** The bank of stone it comes ashore on, where Summit Isle's landing lies out in the water: from .. to. */bank?:[number,number]};
let kept:Stretch[]|null=null;
export function stretches():Stretch[]{if(kept)return kept;const l:Stretch[]=[],P:readonly TrainPier[]=trainLayout().piers;P.forEach((p,k)=>{const e=l[l.length-1];if(e&&p.s-(e.to-RAIL_END)<RAIL_GAP){e.to=p.s+RAIL_END;e.b=k;}else l.push({from:p.s-RAIL_END,to:p.s+RAIL_END,a:k,b:k});});
 const s=SUMMIT_TRACK.landEast,q=l.find(e=>e.from>s-12&&e.from<s+12);if(q){q.bank=[s-17,s+1.3];q.from=s-16;}return kept=l;}
let knots:number[]|null=null;
/** Is the line over the sea within r metres of a place (island metres)? Nobody leaps there: the deck is in the way. */
export function railNear(x:number,z:number,r:number){if(!knots){knots=[];const t={x:0,z:0,tx:1,tz:0};for(const e of stretches())for(let s=e.from;s<e.to+8;s+=8){trackAt(Math.min(s,e.to),t);knots.push(t.x,t.z);}}for(let i=0;i<knots.length;i+=2)if(Math.hypot(knots[i]-x,knots[i+1]-z)<r+3)return true;return false;}
/** The line over the sea as paths, one a stretch: `x0`, `z0` = the map's own zero. */
export function railLines(x0:number,z0:number):string[]{const t={x:0,z:0,tx:1,tz:0};return stretches().map(e=>{let o='';for(let s=e.from;;s=Math.min(e.to,s+8)){trackAt(s,t);o+=(o?'L':'M')+(t.x-x0).toFixed(1)+' '+(t.z-z0).toFixed(1);if(s>=e.to)break;}return o;});}
/** Its paints on the island's map (components/TrainMapMarks.tsx), drawn back towards the water. */
export const RAIL_INK={bed:'#d9cba6',tie:'#7a5a44'} as const;

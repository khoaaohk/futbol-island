/** The stops of the Current (owner, Dec 25 2026: "want to see the surrounded areas to know where to get off"): as on a train, each place by the way is
 *  called out before you pass it, with where it lies and how far it is, and stands on the small map. No DOM, no three.js. */
import {theRing} from './currentLine';
import {SEA_NAMES} from './seaFinds';
import {ORIGIN} from './stretch';
/** near: places up to so far from the stream (m); apart: two stops are never nearer to each other along it (the nearer place wins); call: called out so many metres before (some three seconds). */
export const STOPS={near:232,apart:105,call:82} as const;
export type Stop={/** Metres along the ring. */s:number;name:string;id:string;/** Local metres, as in stretch.ts. */x:number;z:number;/** How far it is from where you get off (m), to which side. */off:number;left:boolean};
let kept:readonly Stop[]|null=null;
export function theStops():readonly Stop[]{if(kept)return kept;const R=theRing(),l:Stop[]=[];
 for(const p of SEA_NAMES){const X=p.x+ORIGIN.x,Z=p.z+ORIGIN.z;let b=1e9,i=0;for(let k=0;k<R.at.length/3;k++){const d=Math.hypot(R.at[k*3]-X,R.at[k*3+2]-Z);if(d<b){b=d;i=k;}}
  if(b<STOPS.near)l.push({s:i*R.step,name:p.name,id:p.id,x:p.x,z:p.z,off:b,/* left of the way you are carried: x grows to the left when you look along +z */left:(X-R.at[i*3])*R.to[i*3+2]-(Z-R.at[i*3+2])*R.to[i*3]>0});}
 l.sort((a,b)=>a.off-b.off);const out:Stop[]=[],L=R.length;for(const p of l)if(!out.some(q=>{const d=Math.abs(p.s-q.s);return Math.min(d,L-d)<STOPS.apart;}))out.push(p);
 return kept=out.sort((a,b)=>a.s-b.s);}
/** The next stop from a place on the ring, and how far on it is (m). */
export function nextStop(s:number){const l=theStops(),L=theRing().length,q=(s%L+L)%L,n=l.find(p=>p.s>q)??l[0];return{stop:n,on:(n.s-q+L)%L};}
/** A place further off than this is not 'here' (m). */
export const HERE=120;
export const stopWords=(p:Stop)=>`${p.off<=HERE?'Get off here.':'Nearest stop.'} ${Math.max(10,Math.round(p.off/10)*10)} m to your ${p.left?'left':'right'}.`;

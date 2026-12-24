/**
 * What you keep between two dives: the lost footballs you found and the places you have been to. One small key of its own in this browser, only
 * known names, under 1 kB. Where the browser stores nothing (private mode, full) the dive is as before, it just starts afresh next time.
 */
import {SEA_FINDS,SEA_NAMES} from './seaFinds';
import {LOST} from './stretch';
export const SAVE_KEY='fi2-under-sea';
/** The first reef is always known. */
export const BALL_IDS:readonly string[]=[...LOST.map(l=>l.id as string),'hidden-ball',...SEA_FINDS.filter(f=>f.ball).map(f=>f.id)],PLACE_IDS:readonly string[]=SEA_NAMES.map(p=>p.id);
export type Kept={balls:string[];places:string[]};
const known=(v:unknown,l:readonly string[])=>Array.isArray(v)?l.filter(i=>v.includes(i)):[];
export function parseKept(text:string|null):Kept{try{const v=text&&text.length<4000?JSON.parse(text) as {b?:unknown;p?:unknown}|null:null;return{balls:known(v?.b,BALL_IDS),places:known(v?.p,PLACE_IDS)};}catch{return{balls:[],places:[]};}}
export function readKept():Kept{try{return parseKept(localStorage.getItem(SAVE_KEY));}catch{return{balls:[],places:[]};}}
/** Adds to what is there (another tab may have found one too); never throws. */
export function keep(balls:Iterable<string>,places:Iterable<string>){try{const was=readKept(),b=new Set([...was.balls,...balls]),p=new Set([...was.places,...places]),next=JSON.stringify({b:BALL_IDS.filter(i=>b.has(i)),p:PLACE_IDS.filter(i=>p.has(i))});if(next!==localStorage.getItem(SAVE_KEY))localStorage.setItem(SAVE_KEY,next);}catch{/* no storage here */}}

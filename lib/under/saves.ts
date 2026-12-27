/**
 * What you keep between two dives: the lost footballs you found and the places you have been to. One small key of its own in this browser, only
 * known names, under 1 kB. Where the browser stores nothing (private mode, full) the dive is as before, it just starts afresh next time.
 */
import {SEA_FINDS,SEA_NAMES} from './seaFinds';
import {LOST} from './stretch';
import {SEA_IDS,type SeaId} from './seaIds';
export const SAVE_KEY='fi2-under-sea';
/** The first reef is always known. */
export const BALL_IDS:readonly string[]=[...LOST.map(l=>l.id as string),'hidden-ball',...SEA_FINDS.filter(f=>f.ball).map(f=>f.id)],PLACE_IDS:readonly string[]=SEA_NAMES.map(p=>p.id);
export type Kept={balls:string[];places:string[]};
const known=(v:unknown,l:readonly string[])=>Array.isArray(v)?l.filter(i=>v.includes(i)):[];
export function parseKept(text:string|null):Kept{try{const v=text&&text.length<4000?JSON.parse(text) as {b?:unknown;p?:unknown}|null:null;return{balls:known(v?.b,BALL_IDS),places:known(v?.p,PLACE_IDS)};}catch{return{balls:[],places:[]};}}
export function readKept():Kept{try{return parseKept(localStorage.getItem(SAVE_KEY));}catch{return{balls:[],places:[]};}}
/** Adds to what is there (another tab may have found one too); never throws. */
export function keep(balls:Iterable<string>,places:Iterable<string>){try{const was=readKept(),b=new Set([...was.balls,...balls]),p=new Set([...was.places,...places]),next=JSON.stringify({b:BALL_IDS.filter(i=>b.has(i)),p:PLACE_IDS.filter(i=>p.has(i))});if(next!==localStorage.getItem(SAVE_KEY))localStorage.setItem(SAVE_KEY,next);}catch{/* no storage here */}}
/** The sea book: the animals you have seen, and whose pages you have looked at. A key of its own: the one above is written whole by older games in another tab, they would drop what they do not know. */
export const BOOK_KEY='fi2-under-book';
export type KeptBook={seen:SeaId[];read:SeaId[]};
export function parseBook(text:string|null):KeptBook{try{const v=text&&text.length<4000?JSON.parse(text) as {s?:unknown;r?:unknown}|null:null,seen=known(v?.s,SEA_IDS) as SeaId[];return{seen,/* only of animals you have met */read:seen.filter(i=>known(v?.r,SEA_IDS).includes(i))};}catch{return{seen:[],read:[]};}}
export function readBook():KeptBook{try{return parseBook(localStorage.getItem(BOOK_KEY));}catch{return{seen:[],read:[]};}}
/** The first pass that came back has been told on this device: true = not yet, and from now on it has. Where nothing is kept: true, the page itself remembers for this visit. */
export const PASS_KEY='fi2-under-pass';
export function firstPass():boolean{try{if(localStorage.getItem(PASS_KEY))return false;localStorage.setItem(PASS_KEY,'1');}catch{/* no storage here */}return true;}
/** Adds to what is there; never throws. */
export function keepBook(seen:Iterable<string>,read:Iterable<string>){try{const was=readBook(),s=new Set<string>([...was.seen,...seen]),r=new Set<string>([...was.read,...read]),next=JSON.stringify({s:SEA_IDS.filter(i=>s.has(i)),r:SEA_IDS.filter(i=>r.has(i))});if(next!==localStorage.getItem(BOOK_KEY))localStorage.setItem(BOOK_KEY,next);}catch{/* no storage here */}}

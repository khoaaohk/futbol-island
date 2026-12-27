/**
 * "How many minutes are left in the game?" (Dec 27 2026; the top of /es/tools/soccer-playing-time-calculator, whose searches ask
 * this and not about fair minutes). Pure and import-free (tests/game-end.cjs). From the kick-off time it works out about which
 * minute the game is in, how long until the final whistle and when that is. It has no match data: the added time is the reader's
 * own number, so every answer is an estimate and the page says so.
 *
 * SOURCE (read Dec 27 2026): IFAB, Laws of the Game, Law 7: two equal halves of 45 minutes, a half-time interval of no more than
 * 15 minutes, and time added by the referee, shown as a minimum that may go up and not down.
 * https://www.theifab.com/laws/latest/the-duration-of-the-match/
 */
export type GameSetup={half:number;rest:number;added:readonly [number,number]};
export type Stage='before'|'first'|'rest'|'second'|'over';
/** `minute` is the referee's clock (it stops at 45 and 90), `plus` the added minute being played (45+2 is minute 45, plus 2).
 *  `play` is what is left of the two halves, `toNext` the minutes to the next whistle, `toEnd` to the last one. All whole minutes. */
export type Reading={stage:Stage;minute:number;plus:number;play:number;toNext:number;toEnd:number};
export const ADULT:GameSetup={half:45,rest:15,added:[3,5]};
const whole=(v:unknown,lo:number,hi:number,or:number)=>{const n=Math.round(Number(v));return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):or;};
export const cleanSetup=(s:Partial<GameSetup>|null|undefined):GameSetup=>({half:whole(s?.half,5,45,ADULT.half),rest:whole(s?.rest,0,15,ADULT.rest),
 added:[whole(s?.added?.[0],0,20,ADULT.added[0]),whole(s?.added?.[1],0,20,ADULT.added[1])]});
/** Minutes from kick-off to each whistle: half-time, the second half, the end. */
export function whistles(s:GameSetup){const halfTime=s.half+s.added[0],second=halfTime+s.rest;return {halfTime,second,end:second+s.half+s.added[1]};}
const up=(n:number)=>Math.max(0,Math.ceil(n-1e-6));
/** Where the game is, `t` minutes after kick-off (negative before it). */
export function readGame(s:GameSetup,t:number):Reading{
 const w=whistles(s),toEnd=up(w.end-t),half=(played:number,from:number)=>({minute:from+Math.min(s.half,Math.floor(played)),plus:played>=s.half?Math.floor(played-s.half)+1:0});
 if(t<0)return {stage:'before',minute:0,plus:0,play:s.half*2,toNext:up(-t),toEnd};
 if(t<w.halfTime){const h=half(t,0);return {stage:'first',...h,play:s.half+up(s.half-t),toNext:up(w.halfTime-t),toEnd};}
 if(t<w.second)return {stage:'rest',minute:s.half,plus:0,play:s.half,toNext:up(w.second-t),toEnd};
 if(t<w.end){const p=t-w.second,h=half(p,s.half);return {stage:'second',...h,play:up(s.half-p),toNext:toEnd,toEnd};}
 return {stage:'over',minute:s.half*2,plus:0,play:0,toNext:0,toEnd:0};
}
export const DAY=1440;
/** Minutes since kick-off, from two clock times in minutes after midnight: a start up to four hours ago is a game that is on or
 *  has just ended (also across midnight), any other start is still to come. */
export function sinceKickOff(now:number,start:number){const d=(((now-start)%DAY)+DAY)%DAY;return d<=240?d:d-DAY;}
/** The start the clock offers before the reader sets one: the last full or half hour, at least ten minutes ago. */
export const guessStart=(now:number)=>((Math.floor((now-10)/30)*30)%DAY+DAY)%DAY;
/** "20:53" from minutes after midnight, and back. */
export const clock24=(m:number)=>{const x=((Math.round(m)%DAY)+DAY)%DAY;return `${Math.floor(x/60)}:${String(x%60).padStart(2,'0')}`;};
export function readTime(v:string):number|null{const m=/^(\d{1,2}):(\d{2})/.exec(v);if(!m)return null;const h=Number(m[1]),n=Number(m[2]);return h<24&&n<60?h*60+n:null;}
/** Kick-off times for the page's table: when each game reaches half-time, starts again and ends. */
export const START_TIMES:readonly number[]=[12*60,15*60,17*60,19*60,19*60+30,20*60,21*60];
export const endRows=(s:GameSetup)=>START_TIMES.map(k=>{const w=whistles(s);return [k,k+w.halfTime,k+w.second,k+w.end].map(clock24);});

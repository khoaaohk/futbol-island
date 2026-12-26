/**
 * The ten-second balance drill on Vasco's second board (lib/surf/deckPeople.ts plays it, components/surf/DeckDrill.tsx shows it). Pure rules, no drawing.
 * The board lies on a roller and wants to tip to the side it already leans to; the sea under the deck rocks it. A push to one side takes it back. Small pushes hold it, one long
 * push throws you off the other way: that is the lesson, and it is the same with a ball at your feet.
 */
/** Seconds to hold it. */
export const HOLD=10;
/** Learning coins once ever (lib/town/learnCoins.ts `explore`, as the ring at the jetty), then only the fun of it. */
export const DRILL_REWARD_ID='surf-balance';
/** `tilt` -1..1: which end is down, + = right as you look at it; at the ends the board lies on the deck and you are off. */
export type Balance={tilt:number;speed:number;push:number;held:number;phase:'run'|'won'|'fell';level:number;ph:readonly number[];t:number;left:number};
/** The board's own will, the drag, a full push, the sea (level 1, and what each level adds). */
const LEAN=1,DRAG=1.5,PUSH=2,SEA=.62,MORE=.2,STEP=1/120,/** s for a push to be all there */HAND=.09;
export const LEVELS=3;
export function createBalance(seed=1,level=1):Balance{let s=(seed*48271+11)%2147483647;const r=()=>{s=s*16807%2147483647;return s/2147483647;};for(let i=0;i<3;i++)r();const ph=[r()*6.28,r()*6.28,r()*6.28,.92+r()*.16];
 return {tilt:0,speed:0,push:0,held:0,phase:'run',level:Math.max(1,Math.min(LEVELS,level)),ph,t:0,left:0};}
/** What the sea does at `t`: slow, never quite still, gentle for the first two seconds. */
export function seaAt(b:Balance,t:number){const [a,c,d,k]=b.ph,on=.35+.65*Math.min(1,t/2.2);return on*(SEA+MORE*(b.level-1))*(.62*Math.sin(t*1.15*k+a)+.38*Math.sin(t*2.05*k+c)+.22*Math.sin(t*3.3*k+d));}
/** One picture's time with the hand at -1, 0 or 1 (left, nothing, right). Same outcome at any frame rate; a pause (a call, another app) costs one tenth of a second. */
export function stepBalance(b:Balance,dt:number,hand:number){if(b.phase!=='run')return b;b.left+=Math.min(Math.max(dt,0),.1);
 while(b.left>=STEP&&b.phase==='run'){b.left-=STEP;b.t+=STEP;b.push+=(Math.max(-1,Math.min(1,hand))-b.push)*(1-Math.exp(-STEP/HAND));
  b.speed+=(LEAN*b.tilt-DRAG*b.speed+PUSH*b.push+seaAt(b,b.t))*STEP;b.tilt+=b.speed*STEP;
  if(Math.abs(b.tilt)>=1){b.tilt=Math.sign(b.tilt);b.phase='fell';break;}b.held+=STEP;if(b.held>=HOLD){b.held=HOLD;b.phase='won';}}
 return b;}
/** Everything the drill says. Every win is a football lesson, every fall ends in a new start. */
export const DRILL_LINES={
 how:'Keep the ball in the middle for ten seconds.',touch:'Press left or right to push it back.',keys:'Use ← and → to push it back.',
 cues:['Low hips, soft knees.','Eyes far away, not on your feet.','Breathe out. Nearly there!'],
 won:['Low, loose, looking up: that is also how you take a first touch. The ball likes a calm player.','You held it with small pushes. Dribbling is the same: little touches keep the ball close.','Still on top, ready below. A keeper waits for a shot just like that.','A defender leans on you, you sink your hips, and the ball stays yours. Same legs, same trick.'],
 fell:['Everyone falls. Step back on.','Big push, big wobble. Try smaller ones.','Look at the ball early, push a little, let go.','That was the sea, not you. Low hips, and once more.']} as const;

/**
 * The duck dive, rules only (no three.js, node can test it): push the board under a wave you do not take, let it roll over you, come up behind it.
 *
 * Kind on purpose. Good timing = a clean glide and a few points for the next ride. Too early or too late = the wave carries you a little way back and
 * you laugh: never a fall, nothing is lost. While the wave is right over you, letting go waits for it: you never come up INTO it by accident.
 *
 * rideSim.ts owns the wave and the place (x, seaX, D); this file owns how deep you are, which way the board points and what it was worth.
 */
import type {WaveSpec} from './waveShape';

export const DUCK={
 /** Seconds before a wave you let go at which the big button turns into Dive; a swipe down works at any time. */
 offer:2.9,
 /** The best moment to go down (s before the wave is there), and the widest that still counts as good. */
 ideal:1.3,clean:[.66,2.05],good:[.36,3],
 /** Longest dive (s), unless the wave is over you at that moment. */
 most:4.1,
 /** Seconds to get down and to come up. */
 down:.95,up:.85,
 /** Points that wait for you on the next ride. */
 points:{clean:80,good:40},
 /** Seconds the wave carries you when the moment was wrong. */
 rolled:1.15,
} as const;
export type DuckGrade=''|'clean'|'good'|'early'|'late'|'free';
/** What the pose, the lens, the light and the sound read. */
export interface DuckState{
 /** 0..1: how far under (1 = the full depth). */k:number;/** Metres under still water at full depth. */deep:number;/** Nose down +, up - (rad). */pitch:number;
 /** Seconds since you went down, and since you started coming up (-1 = not yet). */t:number;rise:number;
 /** 0..1: the wave is over you. */over:number;/** 0..1: it has you and turns you about. */rolled:number;
 grade:DuckGrade;/** Seconds until the wave is there (99 = none near). */lead:number;/** The best moment is now. */now:boolean;
 /** Counts of the visit. */dives:number;cleans:number;/** The wave you wait for is a broken one, or came only to be dived under. */guest:boolean;/** The wave has gone over. */passed:boolean;
}
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v,ease=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u);
/** Depth of the sea floor while you are under (m): also what the underwater picture is built on. Real water is a third deeper than it looks from above. */
export const floorOf=(H:number)=>.3*H+3.2;
export const deepOf=(H:number)=>.3*H+1.15;
/** Where the wave reaches you and where it has gone over (x of the surfer in the wave's frame, m). A thrown lip lands further out in front. */
export const reachOf=(D:number,H:number)=>(D<.6?1.85:1.25)*H,goneOf=(H:number)=>-.75*H;

export function createDuck(){
 let soon=DUCK.clean[0];
 const K:DuckState={k:0,deep:1.5,pitch:0,t:0,rise:-1,over:0,rolled:0,grade:'',lead:99,now:false,dives:0,cleans:0,guest:false,passed:false};
 let up:number=DUCK.up,k0=0,hit=false,rolling=-1,held=false,near=false,after=0;
 /** Seconds until the wave is at a surfer who lies still. */
 const lead=(x:number,D:number,H:number,c:number)=>{const m=x-reachOf(D,H);return m<=0?0:m/c;};
 return{state:K,
  /** Every frame before the dive: is there something to dive under now? */
  watch(x:number,D:number,H:number,c:number){K.lead=x>goneOf(H)?lead(x,D,H,c):99;K.now=K.lead<DUCK.clean[1]*.8&&K.lead>DUCK.clean[0]*.8;},
  begin(H:number){K.dives++;soon=DUCK.clean[0]-.03*Math.max(0,H-2.8);/* the lip of a big one is over you sooner */K.k=k0=0;K.pitch=0;K.t=0;K.rise=-1;K.over=K.rolled=0;K.grade='';K.passed=false;K.deep=deepOf(H);up=DUCK.up+.09*Math.max(0,H-2.8);/* a longer way up behind a big one */hit=false;rolling=-1;held=true;near=false;after=0;},
  /** One step. Returns your own speed over the sea bed (m/s, + = to the beach); `end` is true when you are on the board again. */
  step(x:number,D:number,H:number,c:number,hold:boolean,dt:number):number{
   K.t+=dt;if(!hold)held=false;const gone=goneOf(H),left=lead(x,D,H,c),wave=x>gone&&left<1.1;K.lead=x>gone?left:99;K.now=false;
   if(!hit&&!K.passed&&x>gone&&left<=0){// it is here: were you ready?
    hit=true;near=true;const at=K.t;K.grade=K.rise>=0||K.k<.3?at<.8?'late':'early':at>=soon&&at<=DUCK.clean[1]+.25?'clean':'good';
    if(K.grade==='late'||K.grade==='early')rolling=0;}
   if(x<=gone&&!K.passed){K.passed=near;if(K.passed&&K.grade==='')K.grade='free';}
   const over=x>gone-.9*H&&x<2.1*H&&left<1.2;K.over+=((over?Math.exp(-Math.pow((x/H-.55)/1.05,2)):0)-K.over)*(1-Math.exp(-dt*9));
   if(rolling>=0){// carried along in the white water, round and round, then it lets you go
    rolling+=dt;const u=rolling/DUCK.rolled;K.rolled=Math.min(1,rolling/.18)*ease((1.25-u)*3);K.k+=(.62-K.k)*(1-Math.exp(-dt*5));K.pitch+=(.5*Math.sin(rolling*7)*K.rolled-K.pitch)*(1-Math.exp(-dt*9));
    if(u>=1&&x<=gone){rolling=-2;K.rise=0;k0=K.k;}
    return u<1?c*.42*K.rolled:.2*c*Math.exp(-(u-1)*4);}
   K.rolled*=1-Math.min(1,dt*6);
   if(K.rise<0){
    K.k=ease(K.t/DUCK.down);
    // up when the thumb lets go or the air is out, but never into the wave
    const under=wave&&!K.passed&&left<.55||hit&&!K.passed;after=K.passed?after+dt:0;
    if(K.t>.45&&!under&&(!held||K.t>DUCK.most||after>.3)){K.rise=0;k0=K.k;if(!K.grade)K.grade='free';}
   }else{K.rise+=dt;K.k=k0*(1-ease(K.rise/up));}
   // the nose: down with straight arms, level as the tail follows, a little up as the wave draws you along, well up for the way out
   const want=K.rise>=0?-.72*Math.sin(Math.PI*clamp(K.rise/(up*.66),0,1)):K.t<.3?.72*ease(K.t/.3):.72*ease((DUCK.down+.15-K.t)/.55)-.16*K.over-.04;
   K.pitch+=(want-K.pitch)*(1-Math.exp(-dt*13));
   return -(.5+1.25*K.k)*(K.t<.2?K.t*5:1);},
  get end(){return K.rise>=up&&rolling!==0;},
  finish(){if(K.grade==='clean')K.cleans++;K.k=0;K.pitch=0;K.over=0;K.rolled=0;K.rise=-1;},
 };
}
export type Duck=ReturnType<typeof createDuck>;
/** The broken wave that rolls in for you to dive under: after a fall and between rides, one now and then. */
export const guestWave=(dir:1|-1):WaveSpec=>({H:2.4,hollow:1,peelSpeed:5.1/* the patterns of the water lean by peel / wave speed in sixths: the same as on every other wave */,tunnelLen:2.6,dir});
/** Where along that wave you sit: in the white water, well behind its tunnel. */
export const GUEST_D=-1.7-2.6-4.6;
/** One calm line about football, after a dive (rotates). */
export const DUCK_LINES=['Stay calm and pick your moment. Like waiting to press.','Let it roll over you. Save energy, like easing off between runs.','Good timing saves strength. On the pitch, too.'] as const;

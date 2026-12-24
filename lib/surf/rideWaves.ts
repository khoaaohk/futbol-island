/**
 * The waves of a visit, and what they do while you ride them. Pure, seeded: the same visit twice gives the same waves.
 *
 * LEVEL 0..3 follows the surfer: a good ride brings bigger, faster, hollower waves, falls bring gentler ones. Nobody picks it, nobody is told off.
 * A SECTION is a stretch where the wave breaks faster (it closes ahead of you: speed up, or be covered) or slower (it opens: room for turns).
 */
import {WAVE_PRESETS,type WaveSpec} from './waveShape';
import {guestWave} from './duckSim';
export type WaveKind='friendly'|'wall'|'barrel'|'giant';
export interface Section{/** Seconds into the ride. */at:number;/** How long. */for:number;/** Times the wave's own speed along the crest. */rush:number}
export interface RideWave{kind:WaveKind;spec:WaveSpec;/** Seconds until it runs out. */length:number;sections:Section[]}

/** One visit is one growing set: one wave to learn on, then at once a wall four times the surfer, then the long tunnel, then the giant (three storeys, the water's own preset `huge`). */
const SHAPE:Record<WaveKind,Omit<WaveSpec,'dir'>&{length:number}>={
 friendly:{H:2.8,hollow:1,peelSpeed:5.5,tunnelLen:3.4,length:32},
 wall:{H:5.8,hollow:.9,peelSpeed:8.6,tunnelLen:3.2,length:44},// long and fast: turns and jumps
 barrel:{H:6.6,hollow:1,peelSpeed:9.1,tunnelLen:4.2,length:48},// the long tunnel
 giant:{H:9,hollow:.9,peelSpeed:11,tunnelLen:3.4,length:54},
};
/** The curves and the tunnel lengths a visit can need, with the small first wave and the broken one to dive under. */
export const HOLLOWS=[...new Set([1,...Object.values(SHAPE).map(s=>s.hollow)])],TUNNELS=[...new Set([WAVE_PRESETS.green.tunnelLen,guestWave(1).tunnelLen,...Object.values(SHAPE).map(s=>s.tunnelLen)])];
const MENU:readonly (readonly WaveKind[])[]=[['friendly'],['wall'],['barrel'],['giant']];
/** How much faster a closing stretch runs, how much slower an opening one, by level. */
const CLOSE=[1,1.12,1.3,1.5],OPEN=[.92,.82,.78,.76];

/**
 * The sea never sends the same wave twice at the same distance: they come in SETS of two to four, close behind each other, growing to the best one (not always the last), then a lull.
 * `gap` = times the usual way out to the next wave, `size` = times its usual height.
 */
export function createSets(rnd:()=>number){let left=0,of=3,best=1;const now={gap:1,size:1};
 return{now,/** The next wave of the sea. */next(level:number){const lull=left<=0;if(lull){left=of=2+Math.floor(rnd()*3);best=Math.max(1,of-1-Math.floor(rnd()*2));}const i=of-left;left--;const wild=level<1?.35:1;/* the first wave of a child stays nearly the same */
  now.gap=1+wild*(lull?.16+.24*rnd():-.34+.22*rnd());now.size=1+wild*((i===best?.07:i<best?-.13+.07*i:-.06)+(rnd()-.5)*.07);return now;}};}
export function pickWave(level:number,last:WaveKind|'',rnd:()=>number,dir:1|-1,swell=1/** times its usual height: createSets */):RideWave{
 const l=Math.max(0,Math.min(3,Math.round(level))),menu=MENU[l];let kind:WaveKind=menu[Math.floor(rnd()*menu.length)];if(l===3&&last==='giant')kind='barrel';// after the giant the long tunnel, then the giant again
 if(kind===last&&menu.length>1)kind=menu[(menu.indexOf(kind)+1)%menu.length];
 const {length,...s}=SHAPE[kind],size=(kind==='giant'?Math.min(1.03,swell)/* never above what lens, friends and board are made for */:swell)*(1+(rnd()-.5)*(l?.04:.03)),sections:Section[]=[];
 // open, close, open, close ...: each one a surprise in time, never in kind (a closing stretch is always announced)
 let at=6+rnd()*3,close=rnd()<.5&&l>0;while(at<length-5){const f=close?1.9+rnd()*1.1+l*.35:2.6+rnd()*1.6;sections.push({at,for:f,rush:close?CLOSE[l]:OPEN[l]});at+=f+3.2+rnd()*3;close=l>0&&!close;}
 return{kind,length:length+(rnd()-.5)*6,sections,spec:{...s,H:Math.round(s.H*size*100)/100,peelSpeed:Math.round(s.peelSpeed*Math.sqrt(size)*100)/100,dir}};
}
/** Speed of the breaking point at a moment of the ride, times its normal speed. Goes in and out softly. */
export function rushAt(sections:readonly Section[],time:number):number{for(let i=0;i<sections.length;i++){const s=sections[i],u=time-s.at;if(u>0&&u<s.for){const k=Math.min(1,u/.5,(s.for-u)/.6);return 1+(s.rush-1)*k*k*(3-2*k);}}return 1;}
/** Seconds until the next closing stretch (negative = inside one, 99 = none). */
export function closingIn(sections:readonly Section[],time:number):number{for(let i=0;i<sections.length;i++){const s=sections[i];if(s.rush>1&&time<s.at+s.for)return s.at-time;}return 99;}
export const seeded=(seed:number)=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};

/**
 * The dive from the top of the water as a body does it (Dec 27 2026; owner: "seamless from swimming to diving down"): before, you stood upright in the water for
 * .2 s and lay head down .1 s later. Now: the chin dips and both hands reach ahead (.0 - .2 s), you fold at the hips with the legs still lying on the
 * water (.2 - .45), the legs come up and slide in after you, straight (.45 - .75), and with the first kick you are the diver of the sea (.8 - 1.3).
 * Pure sums, no three.js (tests/under-seamless.cjs). Angles in degrees as one would say them; the diver (diver.ts) turns them into joints.
 *  tip   how far the trunk leans over: 0 upright, 90 lying face down, 180 straight down
 *  leg   the same for the legs, on their own: 0 hanging, 90 lying behind you on the water, 180 straight up
 *  knee  bent; arm: 0 at your side .. 180 stretched over your head; wide: the arms out to the side; elbow; chin: down on the chest (+)
 *  lift  m: how much later than your middle (swim.ts) the body itself goes under: the fold happens at the top of the water, not under it
 */
export type Plunge={tip:number;leg:number;knee:number;arm:number;wide:number;elbow:number;chin:number;lift:number;/** 0..1: how much of all this. */k:number};
export const PLUNGE={/** s */end:1.3} as const;
const T=[0,.11,.22,.34,.46,.58,.72,.92,1.3] as const;
const ROWS:readonly (readonly [keyof Plunge,readonly number[]])[]=[
 ['tip', [ 2, 12, 52,104,142,162,164,148,130]],
 ['leg', [-28,-20, -2, 30, 82,138,166,154,130]],
 ['knee',[ 70, 66, 46, 20,  8,  4,  3, 14, 10]],
 ['arm', [ 30, 70,118,154,170,174,168,120, 60]],
 ['wide',[ 62, 40, 20, 10,  6,  5,  6, 12, 16]],
 ['elbow',[50, 40, 22, 10,  5,  4,  6, 12, 16]],
 ['chin',[-14, 20, 28, 20,  8,  0, -6,-14,-22]],
 ['lift',[  0,.02,.15,.42,.78,.94,.66,.16,  0]]];
/** A soft line through the points: no corner in any of them, and none runs past its neighbours. */
const slope=(v:readonly number[],i:number)=>{if(i===0||i===T.length-1)return 0;const a=(v[i]-v[i-1])/(T[i]-T[i-1]),b=(v[i+1]-v[i])/(T[i+1]-T[i]);return a*b<=0?0:2*a*b/(a+b);};
const SLOPES=ROWS.map(([,v])=>v.map((_,i)=>slope(v,i)));
/** The body `t` s after the touch. Writes `o`; false = it is over. */
export function plungeAt(t:number,o:Plunge):boolean{if(t<0||t>=PLUNGE.end){o.k=0;return false;}let i=0;while(i<T.length-2&&t>=T[i+1])i++;const w=T[i+1]-T[i],u=(t-T[i])/w,s=1-u;
 for(let n=0;n<ROWS.length;n++){const [key,v]=ROWS[n],m=SLOPES[n];o[key]=v[i]*(1+2*u)*s*s+v[i+1]*(1+2*s)*u*u+w*u*s*(m[i]*s-m[i+1]*u);}
 const on=Math.min(1,t/.15),off=Math.max(0,Math.min(1,(PLUNGE.end-t)/.42));o.k=on*on*(3-2*on)*off*off*(3-2*off);return true;}

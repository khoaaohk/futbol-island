/**
 * The body and the shovel of a dig (Khoa, Jan 1 2027: "then they do an animation to dig"), as keyframes the job poses play
 * (lib/graphics/jobPoses.ts, ../jobs/jobMoves.ts). The SHOVEL leads: its line (the tip of the blade and the way to the handle) is keyed here
 * in the player's own space, lib/graphics/player.ts solves both hands onto it, and ./index.ts draws it on the same line: no hand can slip.
 * Space: +z ahead, +y up from the feet, metres of the unscaled rig; arm / leg 0 on -x, 1 on +x. The hole is HOLE ahead, the sand is
 * tipped off beside it on the -x side, where the heap grows, and the player's ball waits on the other (jobMoves parkBall).
 * Loaded with the shovel only. Pure data and arithmetic, nothing allocated per frame.
 */
import {addPose,type DigPose} from '../jobs/jobMoves';
import {addPoseKeys,type PoseKey} from '../../graphics/jobPoses';
export const SHOVEL={length:1.25,blade:.28,width:.23} as const;
/** The hole's middle and the heap, rig-local; STAND: metres in the world from the mark to the feet (the rig is drawn 1.12 x). */
export const HOLE={x:.04,z:.82} as const,HEAP={x:-.66,z:.92} as const,RIG_SCALE=1.12,STAND=HOLE.z*RIG_SCALE;
/** When the foot stands on the blade's step in 'dig' (scripts/check-dig-pose.cjs measures it). */
const DIG_S=5.2,SHORT_S=4.6,SHOW_S=1.6,DONE_S=.6;
export const PUSH:readonly (readonly [number,number])[]=[[.52/DIG_S,.72/DIG_S],[1.66/DIG_S,1.82/DIG_S]];
export const DIG_SECONDS:Record<DigPose,number>={dig:DIG_S,digshort:SHORT_S,digshow:SHOW_S,digdone:DONE_S,digcarry:1};
/** The find in the hands: HOLD_PAD is how far outside its surface the middle of a mitten is (rig metres: the mitten closes on the edge). */
const HOLD_PAD=-.002;
/** The place the two hands take it: height on it and its two sides there, in its own units (digModels FIND_GRIP), times its drawn size. */
const grip={y:.1,half:.1,size:1};
/** Before a dig: what lies there. `size`: digModels FIND_SCALE. */
export function holdFind(g:readonly [y:number,x0:number,x1:number],size:number){grip.y=g[0];grip.half=(g[2]-g[1])/2;grip.size=size;}
/** How far the find leans ahead (rad) with the hands at height y over the feet: a little in the hole, top first past the face, upright over the cap. */
export const findLean=(y:number)=>{const s=Math.sin(Math.PI*Math.max(0,Math.min(1,(y-.12)/1.5)));return .3+.85*s*s;};
/** Moments (progress): the blade breaks out of the ground with its sand (the hole opens there), the sand leaves it, the thing glints, the hands
 *  have it, it is over the head, it starts to shrink at the chest, it is gone, the blade sweeps the heap into the hole (its two ends are the line's own keys), the pats (each presses what is left of it flatter). */
export type Beats={loads:readonly number[];throws:readonly number[];glint:number;grab:number;up:number;away:number;gone:number;fill:number;full:number;pats:readonly number[]};
const beats=(s:number,b:Beats):Beats=>({loads:b.loads.map(t=>t/s),throws:b.throws.map(t=>t/s),glint:b.glint/s,grab:b.grab/s,up:b.up/s,away:b.away/s,gone:b.gone/s,fill:b.fill/s,full:b.full/s,pats:b.pats.map(t=>t/s)});
export const BEATS:Partial<Record<DigPose,Beats>>={
 dig:beats(DIG_S,{loads:[.95,2.02],throws:[1.25,2.3],glint:2.5,grab:3.04,up:3.46,away:3.9,gone:4.03,fill:4.39,full:4.61,pats:[4.76]}),
 digshort:beats(SHORT_S,{loads:[.78],throws:[.99],glint:1.2,grab:1.95,up:2.53,away:3.09,gone:3.27,fill:3.872,full:3.98,pats:[4.067]}),
 digshow:beats(SHOW_S,{loads:[],throws:[],glint:.41,grab:.41,up:.62,away:1.03,gone:1.19,fill:1.11,full:1.56,pats:[]}),
};
/** The shovel's line: tip xyz, direction tip to handle xyz, where the two hands hold it (m from the tip), how firmly (arm 0, arm 1). */
type Hold=readonly [tx:number,ty:number,tz:number,ux:number,uy:number,uz:number,s0:number,s1:number,w0:number,w1:number];
/** Times in seconds. */
type HoldKey=readonly [t:number,h:Hold];
const CARRY:Hold=[.37,1.84,-.32,0,-.79,.61,.7,1.04,0,1];
/** Off the shoulder round the free side, never through the head. */
const ROUND:Hold=[1.08,0.94,0.29,-1,0.02,0.04,1.04,1.18,0,1];
const READY:Hold=[HOLE.x+.034,0.03,0.86,-0.16,0.91,-0.39,0.98,1.18,1,1],IN:Hold=[HOLE.x+.034,-0.2,0.88,-0.19,0.89,-0.43,0.98,1.18,1,1],LEVER:Hold=[HOLE.x+.034,-0.13,0.9,-0.19,0.86,-0.47,0.98,1.18,1,1];
/** The lift: the handle goes out to the free side in front of the belly, the blade swings over to the heap and stops short of it. */
const CLEAR:Hold=[-0.3,-0.01,0.94,0.2,0.9,-0.39,0.96,1.17,1,1];
const LIFT:Hold=[-0.51,0.44,0.73,0.79,0.52,-0.31,0.79,1.14,1,1],THROW:Hold=[-0.58,0.65,0.91,0.7,0.54,-0.46,0.84,1.04,1,1],THROWN:Hold=[-0.74,0.64,0.68,0.82,0.52,-0.25,0.95,1.09,1,1];
/** Stuck upright in the sand on the free side; nobody holds it while the hands are at the find (GRASPS). */
const STUCK1:Hold=[.43,-.27,.42,.03,.99,-.06,1,1.2,0,1];
/** Filling in: behind the heap, over the hole; then pats with the back of the blade, the shaft low. */
const HEAP0:Hold=[-0.74,0.1,0.89,0.58,0.76,-0.28,0.97,1.18,1,1],SWEEP:Hold=[-0.12,0.06,0.97,0.26,0.85,-0.46,0.97,1.18,1,1],PAT_UP:Hold=[-0.1,0.28,1,0.42,0.62,-0.66,0.96,1.11,1,1],PAT:Hold=[-0.1,0.05,1,0.37,0.5,-0.78,0.89,1.03,1,1];
/** Up from the last pat, the shaft in front of the belly, then round to the shoulder. */
const FREED:Hold=[-0.31,0.3,0.68,0.58,0.72,-0.38,0.94,1.17,1,1];
const OFF:Hold=[0.07,0.2,0.87,-0.05,0.9,-0.43,0.98,1.18,1,1];
/** After a skip there is no shovel (it shrank away where it was, ./index.ts): nobody holds the line. */
const NONE:Hold=[.43,-.27,.42,.03,.99,-.06,1,1.2,0,0];
/** unit directions, so the tip is where the key says */
for(const h of [CARRY,ROUND,READY,IN,LEVER,CLEAR,LIFT,THROW,THROWN,STUCK1,NONE,HEAP0,SWEEP,PAT_UP,PAT,OFF,FREED]){const v=h as unknown as number[],l=Math.hypot(v[3],v[4],v[5]);for(const i of [3,4,5])v[i]/=l;}
const DIG_HOLD:readonly HoldKey[]=[[0,CARRY],[.2,ROUND],[.42,READY],[.5,READY],[.72,IN],[.9,LEVER],[.99,CLEAR],[1.12,LIFT],[1.3,THROW],[1.38,THROWN],
 [1.6,READY],[1.66,READY],[1.82,IN],[1.97,LEVER],[2.06,CLEAR],[2.18,LIFT],[2.35,THROW],[2.43,THROWN],[2.66,STUCK1],[2.78,STUCK1],[4.19,STUCK1],[4.375,HEAP0],[4.39,HEAP0],[4.61,SWEEP],[4.68,PAT_UP],[4.76,PAT],[4.885,FREED],[4.97,OFF],[5.095,ROUND],[5.2,CARRY]];
const SHORT_HOLD:readonly HoldKey[]=[[0,CARRY],[0.19,ROUND],[0.35,READY],[0.39,READY],[0.59,IN],[0.74,LEVER],[0.81,CLEAR],[0.9,LIFT],[1.03,THROW],[1.08,THROWN],[1.42,STUCK1],[3.55,STUCK1],[3.85,HEAP0],[3.872,HEAP0],[3.98,SWEEP],[4.08,FREED],[4.23,OFF],[4.425,ROUND],[4.6,CARRY]];
const SHOW_HOLD:readonly HoldKey[]=[[0,NONE],[SHOW_S,NONE]],HELD:readonly HoldKey[]=[[0,CARRY],[1,CARRY]];
/** On and off the back: from the shoulder (0) over it and down behind the back (1); nobody holds it on the way, ./index.ts lets it shrink away there. */
const OVER:Hold=[.34,1.9,-.42,.02,-.97,.18,.7,1.04,0,0],STOWED:Hold=[.06,1.5,-.44,.12,-.99,-.04,.7,1.04,0,0];
const STOW_HOLD:readonly HoldKey[]=[[0,CARRY],[.45,OVER],[1,STOWED]];
const HOLDS:Record<DigPose|'digstow',readonly HoldKey[]>={digstow:STOW_HOLD,dig:DIG_HOLD,digshort:SHORT_HOLD,digshow:SHOW_HOLD,digdone:SHOW_HOLD,digcarry:HELD};
export type ShovelLine={t:[number,number,number];u:[number,number,number];s0:number;s1:number;w0:number;w1:number};
export const shovelLine=():ShovelLine=>({t:[0,0,0],u:[0,1,0],s0:0,s1:0,w0:0,w1:0});
/** Channel n of a key; 0 to 2 are the hand on the handle: it goes from key to key and the shovel turns in it, the tip follows. */
const chan=(h:Hold,n:number)=>n<3?h[n]+h[n+3]*h[7]:h[n];
/** The speed of a channel as it passes key j. */
function tangent(keys:readonly HoldKey[],j:number,n:number){if(j<1||j>keys.length-2)return 0;const p=keys[j-1],c=keys[j],e=keys[j+1],C=chan(c[1],n),h0=c[0]-p[0],h1=e[0]-c[0],d0=(C-chan(p[1],n))/h0,d1=(chan(e[1],n)-C)/h1;return d0*d1<=0?0:3*(h0+h1)/((2*h1+h0)/d0+(h1+2*h0)/d1);}
/** Through the keys without a stop at each (the blade keeps moving while it throws); flat where a key repeats or a channel turns back, so nothing overshoots. */
function through(keys:readonly HoldKey[],i:number,t:number,n:number){const a=keys[i],b=keys[i+1],h=b[0]-a[0],q=Math.max(0,Math.min(1,(t-a[0])/h)),A=chan(a[1],n),B=chan(b[1],n),d=(B-A)/h;
 if(n>5){const e=q*q*(3-2*q);return A+(B-A)*e;}const m0=d?tangent(keys,i,n):0,m1=d?tangent(keys,i+1,n):0,q2=q*q,q3=q2*q;return A*(2*q3-3*q2+1)+m0*h*(q3-2*q2+q)+B*(3*q2-2*q3)+m1*h*(q3-q2);}
/** The line at progress k of a pose, into `o`. */
export function lineAt(kind:DigPose|'digstow',k:number,o:ShovelLine):ShovelLine{const keys=HOLDS[kind],t=k*keys[keys.length-1][0];let i=0;while(i<keys.length-2&&t>keys[i+1][0])i++;
 const x=through(keys,i,t,3),y=through(keys,i,t,4),z=through(keys,i,t,5),l=Math.hypot(x,y,z)||1,s=through(keys,i,t,7);o.u[0]=x/l;o.u[1]=y/l;o.u[2]=z/l;
 for(let n=0;n<3;n++)o.t[n]=through(keys,i,t,n)-o.u[n]*s;o.s0=through(keys,i,t,6);o.s1=s;o.w0=through(keys,i,t,8);o.w1=through(keys,i,t,9);return o;}

/** The bare hands on the find: seconds, height, ahead, how far each is open beside it. Off the shovel and down to the middle of the hole, a tug, up in front
 *  of the face with the arms ahead, over the cap; down to the chest with it, where it shrinks between them; only then to the shovel (the last stretch). */
type Grasp=readonly [t:number,y:number,z:number,open:number];
const DIG_GRASP:readonly Grasp[]=[[2.66,.75,.5,.1],[2.85,.5,.66,.08],[2.99,.07,.8,.03],[3.04,.05,.8,0],[3.11,.13,.79,0],[3.16,.09,.8,0],[3.31,.68,.72,0],[3.38,.96,.65,0],[3.45,1.24,.56,0],[3.52,1.46,.49,0],[3.6,1.56,.48,0],[3.69,1.55,.48,0],[3.81,1.32,.5,0],[3.95,1.06,.48,0],[4.03,1.04,.46,0],[4.19,1.02,.45,0]];
const SHORT_GRASP:readonly Grasp[]=[[1.444,.75,.5,.1],[1.69,.5,.66,.08],[1.89,.07,.8,.03],[1.95,.05,.8,0],[2.01,.08,.8,0],[2.22,.62,.68,0],[2.34,.96,.64,0],[2.45,1.24,.56,0],[2.55,1.46,.49,0],[2.67,1.56,.48,0],[2.75,1.55,.48,0],[2.93,1.32,.5,0],[3.15,1.06,.48,0],[3.27,1.04,.46,0],[3.55,1.02,.45,0]];
const SHOW_GRASP:readonly Grasp[]=[[0,1,.44,0],[.32,1.1,.46,0],[.52,1.46,.48,0],[.63,1.55,.48,0],[.81,1.55,.48,0],[.95,1.32,.5,0],[1.11,1.06,.48,0],[1.19,1.04,.46,0],[SHOW_S,1.02,.45,0]];
const GRASPS:Partial<Record<DigPose,readonly Grasp[]>>={dig:DIG_GRASP,digshort:SHORT_GRASP,digshow:SHOW_GRASP};
const ease=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
/** How big the find is drawn (1 = its whole size): half of it in the hole, growing all the way up, shrinking between the hands at the chest. */
export function findSize(kind:DigPose,k:number):number{const b=BEATS[kind];if(!b)return 0;const from=kind==='digshow'?.15:.55;return (from+(1-from)*ease((k-b.grab)/(b.up-b.grab)))*(1-ease((k-b.away)/(b.gone-b.away)));}
/** Both hands at the find, height / ahead / half the way between them / their middle to the side, into `g`; false while the shovel (or nothing) is in them. */
export function graspAt(kind:DigPose,k:number,g:[number,number,number,number]):boolean{const keys=GRASPS[kind],t=k*DIG_SECONDS[kind];if(!keys||t<keys[0][0]||t>=keys[keys.length-1][0])return false;let i=0;while(i<keys.length-2&&t>keys[i+1][0])i++;
 const a=keys[i],b=keys[i+1],h=b[0]-a[0],q=(t-a[0])/h,q2=q*q,q3=q2*q,p=keys[i-1]??a,e=keys[i+2]??b;
 for(let n=1;n<4;n++){const d=(b[n]-a[n])/h,d0=p===a?0:(a[n]-p[n])/(a[0]-p[0]),d1=e===b?0:(e[n]-b[n])/(e[0]-b[0]),m0=d0*d<=0?0:2*d0*d/(d0+d),m1=d1*d<=0?0:2*d1*d/(d1+d);g[n-1]=a[n]*(2*q3-3*q2+1)+m0*h*(q3-2*q2+q)+b[n]*(3*q2-2*q3)+m1*h*(q3-q2);}
 g[2]+=HOLD_PAD+grip.half*grip.size*findSize(kind,k)/RIG_SCALE;g[3]=HOLE.x*Math.max(0,1-g[0]);return true;}

// ---- The body round it ----
type V2=[number,number];type A=[number,number,number];
const FREE:A=[.1,.16,-.35],HAND:A=[-.9,.1,-.9];
const B=(py:number,pz:number,tx:number,ty:number,hx:number,fl:V2,fr:V2,al:A=HAND,ar:A=HAND,hy=0)=>({py,pz,tx,ty,hx,hy,fl,fr,al,ar});
const stand=B(.86,0,0,0,0,[0,.07],[0,.07],FREE),/* both hands free */rest=B(.86,0,0,0,0,[0,.07],[0,.07],FREE,FREE),ready=B(.8,-.08,.16,0,.32,[.16,.07],[-.1,.07]),step=B(.8,-.04,.18,0,.36,[.16,.07],[.64,.37]),push=B(.73,.02,.24,0,.38,[.16,.07],[.64,.09]),
 /* the foot comes off the blade and is carried back, it does not drag */unstep=B(.73,-.01,.24,.02,.34,[.16,.07],[.3,.25]),
 lever=B(.72,-.04,.24,.05,.32,[.16,.07],[-.1,.07]),lift=B(.69,-.03,.34,.04,.3,[.16,.07],[-.1,.07]),hurl=B(.8,0,.22,-.2,.08,[.16,.07],[-.1,.07],HAND,HAND,-.15),
 plant=B(.8,0,.18,.15,.3,[.16,.07],[-.1,.07],FREE),bend=B(.4,.26,1.14,0,.05,[.26,.07],[-.1,.07],[-1.15,-.24,-.1],[-1.15,-.24,-.1]),tug=B(.43,.24,1.08,0,.08,[.26,.07],[-.1,.07],[-1.05,-.22,-.32],[-1.05,-.22,-.32]),
 over=B(.9,0,-.12,0,-.42,[.05,.09],[-.05,.09],[-2.8,-.06,-.22],[-2.8,-.06,-.22]),over2=B(.86,0,-.08,0,-.36,[.05,.07],[-.05,.07],[-2.72,-.04,-.34],[-2.72,-.04,-.34]),down=B(.85,0,.08,.1,.2,[.08,.07],[-.06,.07],FREE),
 rake=B(.68,0,.38,-.14,.3,[.16,.07],[-.1,.07]),sweep=B(.7,-.04,.34,.06,.34,[.16,.07],[-.1,.07]),pat=B(.55,0,.5,.5,.2,[.16,.07],[-.1,.07]),patUp=B(.63,-.02,.4,.4,.25,[.16,.07],[-.1,.07]),
 /* halfway: the front foot is in the air, so it steps and does not slide */stepIn=B(.6,.14,.72,.05,.2,[.22,.16],[-.1,.07],[-.6,-.1,-.25],[-.6,-.1,-.25]),stepOut=B(.64,.1,.5,0,-.1,[.17,.15],[-.08,.08],[-1.6,-.14,-.27],[-1.6,-.14,-.27]);
const secs=(s:number,keys:PoseKey[]):PoseKey[]=>keys.map(([t,p])=>[t/s,p]);
const DIG:PoseKey[]=secs(DIG_S,[[0,stand],[.28,ready],[.5,step],[.72,push],[.81,unstep],[.91,lever],[1.12,lift],[1.3,hurl],[1.38,hurl],[1.54,ready],[1.66,step],[1.82,push],[1.9,unstep],[1.98,lever],[2.18,lift],[2.35,hurl],[2.43,hurl],
 [2.64,plant],[2.72,plant],[2.86,stepIn],[3,bend],[3.04,bend],[3.11,tug],[3.16,bend],[3.32,stepOut],[3.52,over],[3.62,over2],[3.7,over2],[3.93,down],[4.04,down],[4.2,plant],[4.37,rake],[4.39,rake],[4.61,sweep],[4.68,patUp],[4.76,pat],[4.78,pat],[4.95,ready],[5.2,stand]]);
const SHORT:PoseKey[]=secs(SHORT_S,[[0,stand],[0.23,ready],[0.39,step],[0.59,push],[0.67,unstep],[0.75,lever],[0.9,lift],[1.03,hurl],[1.08,hurl],[1.397,plant],[1.631,stepIn],[1.89,bend],[1.99,bend],[2.24,stepOut],[2.57,over],[2.67,over2],[2.75,over2],[3.11,down],[3.27,down],[3.53,plant],[3.85,rake],[4.005,sweep],[4.139,ready],[4.6,stand]]);
const SHOW:PoseKey[]=secs(SHOW_S,[[0,down],[.56,over],[.66,over2],[.81,over2],[1.09,down],[1.19,down],[SHOW_S,rest]]);
const BODY:Record<DigPose,PoseKey[]>={dig:DIG,digshort:SHORT,digshow:SHOW,digdone:[[0,rest],[1,rest]],digcarry:[[0,stand],[1,stand]]};

// ---- The find is for the player, and the usual camera stands behind them: while it is lifted the body turns a little toward the camera in two small
// steps, and back again in two before the hands go to the shovel (./index.ts turns the drawn body; the shovel, the hole and the heap stay where they are).
/** rad between the camera's heading and the player's own that shows every find beside the cap (40 degrees do), and from where it is left alone. */
export const SEEN=.77,SEEN_ENOUGH=.73;
/** How far to turn: to the nearer side; almost straight on to the left, away from the shovel that stands at the right hand. */
export function turnFor(facing:number,camera:number):number{const d=Math.atan2(Math.sin(facing-camera),Math.cos(facing-camera));return Math.abs(d)>=SEEN_ENOUGH?0:d>.2?SEEN-d:-SEEN-d;}
/** Seconds: the first step, the second, standing turned, the two steps back. */
const TURNS:Partial<Record<DigPose,readonly [number,number,number,number,number,number]>>={dig:[3.2,3.45,3.62,3.84,4.01,4.18],digshort:[2.03,2.42,2.66,2.97,3.24,3.5],digshow:[.14,.34,.53,.97,1.16,1.35]},BACK=[.03,.29,.55] as const;
/** What a skip left: the size of the find in the hands (0 = none), how far round the body was, and the seconds in which find or shovel shrink away. */
const LEFT={size:0,turn:0,out:.14,/** the hands as they were drawn (rig-local), for an arm that was not quite on its mark */h0:[0,0,0],h1:[0,0,0],drawn:false};
export function leave(size:number,turn:number,out:number,l:{x:number;y:number;z:number},r:{x:number;y:number;z:number}){LEFT.h0[0]=l.x;LEFT.h0[1]=l.y;LEFT.h0[2]=l.z;LEFT.h1[0]=r.x;LEFT.h1[1]=r.y;LEFT.h1[2]=r.z;LEFT.drawn=true;LEFT.size=size;LEFT.turn=turn;LEFT.out=out;}
/** 1 to 0: what shrinks away after a skip. */
export const shrinks=(kind:DigPose,k:number)=>1-ease(k*DIG_SECONDS[kind]/LEFT.out);
/** When the turn begins (progress); how far it is, in steps (0 to 2). */
export const turnFrom=(kind:DigPose)=>(TURNS[kind]?.[0]??9)/DIG_SECONDS[kind];
export function turnAt(kind:DigPose,k:number):number{const t=k*DIG_SECONDS[kind],w=TURNS[kind];
 if(kind==='digdone'){const a=LEFT.turn;return a>1?t<BACK[1]?a-(a-1)*ease((t-BACK[0])/(BACK[1]-BACK[0])):1-ease((t-BACK[1])/(BACK[2]-BACK[1])):a*(1-ease((t-BACK[0])/(BACK[2]-BACK[0])));}
 return w?t<w[3]?ease((t-w[0])/(w[1]-w[0]))+ease((t-w[1])/(w[2]-w[1])):2-ease((t-w[3])/(w[4]-w[3]))-ease((t-w[4])/(w[5]-w[4])):0;}
/** The soles, rig-local. First the body goes round the right foot with the left one in the air, then round the left. */
const SOLE={x:.148,l:.05,r:-.06} as const;
/** The drawn body at step s of a turn by `a`, against where it stands: x, z (rig metres) and the angle, into `o`. The foot on the ground stays where it is. */
export function turnBody(s:number,a:number,o:[number,number,number]){const h=a/2,u=Math.min(1,s)*h,c=Math.cos(u),n=Math.sin(u);o[0]=SOLE.x-(SOLE.x*c+SOLE.r*n);o[1]=SOLE.r-(SOLE.r*c-SOLE.x*n);o[2]=u;
 if(s>1){const v=h+(s-1)*h,C=Math.cos(v),S=Math.sin(v);o[0]+=(SOLE.l*n-SOLE.x*c)-(SOLE.l*S-SOLE.x*C);o[1]+=(SOLE.l*c+SOLE.x*n)-(SOLE.l*C+SOLE.x*S);o[2]=v;}return o;}
/** The foot that steps is lifted, on top of what the keys do. */
const STEPPERS=[bend,stepOut,over,over2,down,plant,rest].map(p=>[p,p.fl[1],p.fr[1]] as const);
export function liftFeet(s:number,a:number){const f=s%1,l=4*f*(1-f)*Math.min(.055,Math.abs(a)*.12);for(const [p,y0,y1] of STEPPERS){p.fl[1]=y0+(s<1?l:0);p.fr[1]=y1+(s>1?l:0);}}
let ready_=false;
/** The right hand of an arm that hangs. */
const REST=[.3,.717,.08] as const;
/** Where the hands were a moment ago, for a skip: they go on from there to the new pose, they do not jump. */
/** digshow: the hands are where the find appears. */
const SHOW_BEAT=.41;
const LAST={h0:[0,0,0],h1:[0,0,0],w0:0,w1:0,kind:'' as DigPose|''},FROM={h0:[0,0,0],h1:[0,0,0],w0:0,w1:0};
export function registerDigPoses(){if(ready_)return;ready_=true;const line=shovelLine(),g:[number,number,number,number]=[0,0,0,0];
 for(const kind of Object.keys(BODY) as DigPose[]){if(kind!=='digcarry')addPose(kind,DIG_SECONDS[kind]);const S=DIG_SECONDS[kind],keys=GRASPS[kind],t0=keys?keys[0][0]:0,t1=keys?(keys[1][0]+keys[2][0])/2:0,t3=keys?keys[keys.length-1][0]:0,free=(BEATS[kind]?.gone??0)*S,skip=kind==='digshow'||kind==='digdone';
  addPoseKeys(kind,BODY[kind],(k,o)=>{const t=k*S;
   /* digcarry's progress: how far the shovel has gone over the shoulder (./index.ts) */lineAt(kind==='digcarry'&&k>0?'digstow':kind,k,line);for(let i=0;i<3;i++){o.h0[i]=line.t[i]+line.u[i]*line.s0;o.h1[i]=line.t[i]+line.u[i]*line.s1;}o.w0=line.w0;o.w1=line.w1;
   if(kind==='digcarry'&&k>0){/* lets go of it over the shoulder and sinks to where the arm hangs, so nothing is left to snap when the pose ends */const e=ease(k/.85);for(let i=0;i<3;i++)o.h1[i]+=(REST[i]-o.h1[i])*e;o.w1=1;}
   if(skip){/* no shovel: both arms hang */o.h0[0]=-REST[0];o.h1[0]=REST[0];for(let i=1;i<3;i++)o.h0[i]=o.h1[i]=REST[i];o.w0=o.w1=1;}
   if(graspAt(kind,k,g)){/* the hand leaves the handle for the find, and goes back to it when the find is gone */const e=(skip?1:ease((t-t0)/(t1-t0)))*(1-ease((t-free)/(t3-free)));
    if(skip){o.h0[0]+=(g[3]-g[2]-o.h0[0])*e;o.h0[1]+=(g[0]-o.h0[1])*e;o.h0[2]+=(g[1]-o.h0[2])*e;}else{o.h0[0]=g[3]-g[2];o.h0[1]=g[0];o.h0[2]=g[1];}o.h1[0]+=(g[3]+g[2]-o.h1[0])*e;o.h1[1]+=(g[0]-o.h1[1])*e;o.h1[2]+=(g[1]-o.h1[2])*e;o.w0=skip?1:e;o.w1=1;}
   if(skip){if(LAST.kind!==kind){FROM.w0=LAST.w0;FROM.w1=LAST.w1;for(let i=0;i<3;i++){FROM.h0[i]=LAST.h0[i];FROM.h1[i]=LAST.h1[i];}/* an arm that hung, or was on its way, goes on from where it was */if(LEFT.drawn){LEFT.drawn=false;if(LAST.w0<.95){FROM.w0=1;for(let i=0;i<3;i++)FROM.h0[i]=LEFT.h0[i];}if(LAST.w1<.95){FROM.w1=1;for(let i=0;i<3;i++)FROM.h1[i]=LEFT.h1[i];}}else if(LAST.w0<.5){FROM.w0=1;FROM.h0[0]=-REST[0];FROM.h0[1]=REST[1];FROM.h0[2]=REST[2];}}
    /* the hands stay until what they hold has shrunk away (they close on the find), then they go on */const done=kind==='digdone',a=LEFT.out*(done?1:.2),e=ease((t-a)/((done?DONE_S:SHOW_BEAT)-a));
    if(e<1){const full=HOLD_PAD+grip.half*grip.size*LEFT.size/RIG_SCALE,near=done&&LEFT.size>0&&full>.01?(HOLD_PAD+grip.half*grip.size*LEFT.size*shrinks(kind,k)/RIG_SCALE)/full:1;
     for(let i=0;i<3;i++){const m=(FROM.h0[i]+FROM.h1[i])/2,x=m+(FROM.h0[i]-m)*near,y=m+(FROM.h1[i]-m)*near;o.h0[i]=x+(o.h0[i]-x)*e;o.h1[i]=y+(o.h1[i]-y)*e;}o.w0=FROM.w0+(o.w0-FROM.w0)*e;o.w1=FROM.w1+(o.w1-FROM.w1)*e;}}
   LAST.kind=kind;/* (a second tap comes only after the hands are where the pose wants them) */LAST.w0=o.w0;LAST.w1=o.w1;for(let i=0;i<3;i++){LAST.h0[i]=o.h0[i];LAST.h1[i]=o.h1[i];}});}}

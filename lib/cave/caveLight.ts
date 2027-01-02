// THE LIGHT BELOW, as a painter would lay it (Jan 1 2027; Khoa: "feel like a studio ghibli movie", "each of our locations should feel like a visual story"): every place of the sea cave has a shade with a colour of its own, ONE main light,
// and a few small ones. Worked out once, for the corners of the rock (caveRock.ts) and for what grows on it (caveDress.ts): no lamp, no picture, nothing per frame. Pure sums, island metres, y over the water line.
import {GOAL} from './shape';
import type {CaveNode,CavePlan,NodeId} from './types';
type RGB=readonly [number,number,number];
const sm=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** The shade of a place: what lies low and looks up at nothing, what hangs high. Never grey, never black. */
const SHADE:Partial<Record<NodeId,readonly [RGB,RGB]>>={
 P:[[.020,.150,.225],[.050,.075,.250]],A:[[.018,.150,.235],[.016,.075,.235]],B:[[.008,.042,.085],[.020,.016,.085]],C:[[.105,.050,.175],[.085,.030,.200]],
 D:[[.065,.145,.235],[.050,.090,.235]],E:[[.05,.26,.31],[.04,.16,.27]],G:[[.030,.15,.20],[.028,.085,.18]],L:[[.10,.105,.13],[.17,.085,.075]],S:[[.014,.040,.105],[.030,.022,.100]]};
const WAY:readonly [RGB,RGB]=[[.018,.075,.130],[.022,.040,.130]];
/** The shafts of day: from a crack in the roof (or the top of the pool) to where they fall; radius up there and down there; colour; how strong the shaft itself is to be seen. The same slant as the one in the hall: one sun. */
export type Ray={at:NodeId;from:RGB;to:RGB;r0:number;r1:number;c:RGB;air:number};
export const RAYS:readonly Ray[]=[
 {at:'P',from:[-426.6,-.2,-228.2],to:[-424.2,-7.6,-229.9],r0:1.25,r1:1.9,c:[1.9,1.62,1.10],air:1},{at:'P',from:[-428.9,-.2,-227.4],to:[-426.9,-7.4,-228.9],r0:.55,r1:.95,c:[1.1,1.25,1.05],air:.6},{at:'P',from:[-425.4,-.2,-225.7],to:[-423.4,-6.6,-227.2],r0:.4,r1:.8,c:[1.0,1.2,1.05],air:.5},
 {at:'A',from:[-410.6,-2.9,-196.4],to:[-405.4,-12.7,-199.9],r0:.75,r1:2.3,c:[1.95,1.85,1.25],air:1},{at:'A',from:[-403.6,-3.1,-191.6],to:[-398.6,-12.2,-195.0],r0:.4,r1:1.25,c:[1.25,1.5,1.15],air:.7},{at:'A',from:[-415.2,-3.6,-202.6],to:[-410.6,-12.4,-205.8],r0:.35,r1:1.0,c:[1.1,1.4,1.15],air:.6},{at:'A',from:[-407.4,-3.0,-205.6],to:[-402.6,-12.4,-208.8],r0:.3,r1:.85,c:[.9,1.3,1.15],air:.5},
 {at:'C',from:[-349.6,-4.4,-187.2],to:[-345.4,-11.7,-190.2],r0:.7,r1:2.2,c:[2.1,1.05,.52],air:.9},{at:'C',from:[-353.4,-4.7,-190.6],to:[-350.0,-11.6,-193.0],r0:.3,r1:.9,c:[1.5,.62,.50],air:.5},
 {at:'D',from:[-379.4,-4.3,-218.2],to:[-375.4,-11.8,-221.0],r0:.45,r1:1.35,c:[1.35,1.62,1.75],air:.85},{at:'D',from:[-371.6,-4.4,-211.6],to:[-367.8,-11.6,-214.2],r0:.3,r1:.9,c:[.85,1.15,1.40],air:.5},
 {at:'E',from:[-404.4,-2.0,-250.6],to:[-405.9,-7.4,-242.6],r0:.45,r1:1.15,c:[1.15,1.75,1.55],air:.8},{at:'E',from:[-406.6,-2.2,-250.2],to:[-407.4,-6.6,-243.4],r0:.22,r1:.6,c:[1.0,1.6,1.45],air:.6},
 {at:'S',from:[-386.0,-6.6,-146.9],to:[-383.9,-12.9,-148.1],r0:.16,r1:.55,c:[.42,.78,1.2],air:.7}];
/** The goal of worn stone round the way out of the Silver Gate (caveDress.ts builds it): its middle, which way one goes through it, half its width inside, the underside of its bar. */
export {GOAL};
/** The pitch on the sand of the Night Pitch: its middle, the way it runs (from one way in to the other), half its length and width. */
export const PITCH={x:-384,z:-165.2,ax:.93,az:.366,long:7.6,wide:4.9} as const;
/** What shines on the rock: place, colour, how far it reaches, how much of it is the day's (it goes with the sun). */
type Lamp=readonly [number,number,number,number,number,number,number,number];
export function lampsOf(plan:CavePlan):Lamp[]{const N=plan.nodes,{P,E,A,B,C,D,G,L,S,T1,T2,T3,T4,T5}=N,l:Lamp[]=[
 // the pool: the day on the block up there, broken by the water; turquoise all round
 [P.x+1.2,-.9,P.z-2.2,.85,.90,.62,4.5,1],[P.x-1,-1.5,P.z+1,.06,.66,.86,8,1],[P.x+3,-6.3,P.z-3.6,.85,.80,.55,3.2,1],
 // the Glass Hall: where the great shaft falls; the pale room round it; toward the next way it is dusk already
 [-405.6,-11.3,-199.8,1.05,1.20,.85,6.5,1],[-398.9,-11.1,-194.9,.40,.72,.62,4,1],[-410.4,-11.2,-205.6,.36,.66,.58,3.6,1],[A.x+1,-4.4,A.z+2,.08,.42,.58,7.5,1],[T1.x+1.5,-7.4,T1.z+1,.12,.50,.56,5,.8],[T2.x,-8.6,T2.z,.10,.12,.42,4.2,0],
 // the Garden: warm light behind the fans, violet over against it, rose low down; a breath of it in the way that leads there
 [-345.8,-10.2,-189.8,1.70,.95,.48,7.5,.35],[-344.2,-7.6,-186.5,1.15,.48,.24,5,.25],[C.x-5,-7.4,C.z+5.5,.42,.16,1.05,7.5,0],[C.x-1,-10.4,C.z+6.5,.62,.24,.52,4.6,0],[C.x+4.5,-9.4,C.z+6.5,.95,.40,.26,4.4,0],[C.x-6.5,-10.0,C.z-3.5,.34,.17,.60,5,0],[T3.x+4,-10,T3.z-3,.85,.22,.36,5,0],
 // the Silver Gate: it comes from the way out, through the goal
 [GOAL.x+1.0,-7.3,GOAL.z+.9,.62,.98,1.22,7,1],[GOAL.x-3.4,-7.2,GOAL.z-2.6,1.15,1.65,1.70,6,1],[D.x-.5,-10.6,D.z-4.6,.55,.75,.86,4.5,1],[D.x+3,-5.8,D.z+2,.30,.46,.66,8,.7],[T4.x-2,-8.4,T4.z-2,.24,.36,.62,5,.5],[T5.x,-6.6,T5.z-.4,.55,1.10,1.15,5.5,1],
 // the mouth: the open sea
 [E.x+.8,-3.9,E.z-1.4,1.25,2.0,1.72,7.5,1],[G.x-1.5,-5.3,G.z-2.5,.42,1.05,.98,6,1],
 // the Dressing Room's lamp-warm door, and where somebody sleeps
 [L.x,1.6,L.z+1.4,1.9,1.02,.42,5.5,.15],[L.x+.6,-1.6,L.z-2.2,1.10,.60,.28,4.2,.15],[S.x-1,-11.6,S.z-.4,.10,.32,.62,4.2,0]];
 // the four lights at the corners of the night pitch, and what its lines give
 for(const [u,v] of [[1,1],[1,-1],[-1,1],[-1,-1]]){const a=(PITCH.long+.9)*u,b=(PITCH.wide+.9)*v;l.push([PITCH.x+a*PITCH.ax-b*PITCH.az,-13.9,PITCH.z+a*PITCH.az+b*PITCH.ax,.26,.95,.70,3.5,0]);}
 l.push([PITCH.x,-15.9,PITCH.z,.02,.20,.24,5,0],[B.x-7,-9,B.z+7,.12,.05,.42,6,0],[B.x+8,-8.5,B.z-5,.05,.10,.38,6,0]);
 for(const s of plan.springs)l.push([s.x,plan.floorAt(s.x,s.z)+1.1,s.z,.10,.32,.38,2.6,0]);return l;}
type Column=(x:number,z:number,off:number)=>{d:number;top:number;bot:number};
/** r, g, b: the light that falls here; day: the sun's share of it; x, y, z: where most of it comes from (only asked without a normal); the shade low and high. */
export type Lit={r:number;g:number;b:number;day:number;x:number;y:number;z:number;low:[number,number,number];high:[number,number,number]};
export function createLight(plan:CavePlan,column:Column){const L=lampsOf(plan),N=plan.nodes,rooms=(Object.keys(SHADE) as NodeId[]).map(id=>({n:N[id] as CaveNode,s:SHADE[id]!,reach:id==='E'||id==='G'?4:N[id].half})),o:Lit={r:0,g:0,b:0,day:0,x:0,y:0,z:0,low:[0,0,0],high:[0,0,0]};
 const rays=RAYS.map(r=>{const d=[r.to[0]-r.from[0],r.to[1]-r.from[1],r.to[2]-r.from[2]],l=Math.hypot(...d);return{...r,d:d.map(v=>v/l),l,part:r.at==='C'?.35:r.at==='S'?.6:1};});
 /** Is the way through the water free (told from the plan, in steps of a metre and a half)? */const free=(x:number,y:number,z:number,l:Lamp,d:number)=>{const s=Math.ceil(d/1.5);for(let q=1;q<s;q++){const t=q/s,Y=y+(l[1]-y)*t,c=column(x+(l[0]-x)*t,z+(l[2]-z)*t,.7);if(c.d<0||Y>c.top+.6||Y<c.bot-.5)return false;}return true;};
 const shade=(x:number,z:number)=>{let sum=0;for(let i=0;i<3;i++)o.low[i]=o.high[i]=0;for(const m of rooms){const w=sm(m.reach+5,m.reach-2.5,Math.hypot(x-m.n.x,z-m.n.z))*Math.max(0,1-sum);if(w<=0)continue;sum+=w;for(let i=0;i<3;i++){o.low[i]+=m.s[0][i]*w;o.high[i]+=m.s[1][i]*w;}}for(let i=0;i<3;i++){o.low[i]+=WAY[0][i]*(1-sum);o.high[i]+=WAY[1][i]*(1-sum);}};
 /** The light at a place; with a normal what a face there gets, without one what a small thing there gets. The answer is used again at the next call. */
 return(x:number,y:number,z:number,ax?:number,ay=0,az=0):Lit=>{shade(x,z);o.r=o.g=o.b=o.day=o.x=o.y=o.z=0;const put=(a:number,r:number,g:number,b:number,day:number,dx:number,dy:number,dz:number)=>{o.r+=r*a;o.g+=g*a;o.b+=b*a;const w=(r*.3+g*.5+b*.2)*a;o.day+=day*w;o.x+=dx*w;o.y+=dy*w;o.z+=dz*w;};
  for(const q of L){const dx=q[0]-x,dy=q[1]-y,dz=q[2]-z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d>q[6]*2.6)continue;const e=ax===undefined?.85:Math.max(0,(ax*dx+ay*dy+az*dz)/(d+.3))*.80+.20,a=e/(1+(d/q[6]*1.7)**2)*sm(2.6,1.4,d/q[6]);if(a<.012||d>2&&!free(x,y,z,q,d))continue;put(a,q[3],q[4],q[5],q[7],dx/(d+.01),dy/(d+.01),dz/(d+.01));}
  /* in the shaft itself: a pool of light with an edge */for(const q of rays){const dx=x-q.from[0],dy=y-q.from[1],dz=z-q.from[2],s=dx*q.d[0]+dy*q.d[1]+dz*q.d[2];if(s<-.6||s>q.l+1.6)continue;const r=(q.r0+(q.r1-q.r0)*Math.min(1,s/q.l))*1.12,w=Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-s*s));if(w>r*1.5)continue;const e=ax===undefined?.9:.25+.75*Math.max(0,-(ax*q.d[0]+ay*q.d[1]+az*q.d[2]));put(1.15*e*sm(1.45,.75,w/r),q.c[0],q.c[1],q.c[2],q.part,-q.d[0],-q.d[1],-q.d[2]);}
  const k=o.r*.3+o.g*.5+o.b*.2;if(k>1e-5){const l=Math.hypot(o.x,o.y,o.z)||1;o.day/=k+.3*(o.low[0]*.3+o.low[1]*.5+o.low[2]*.2);o.x/=l;o.y/=l;o.z/=l;}return o;};}
/** The day's light by the hour, for everything in here that is painted with it: at noon as painted, gold at sunset, blue under the moon. `dusk`, `night` 0..1. */
export const DAY={value:{x:1,y:1,z:1}};
export const dayTint=(dusk:number,night:number)=>{const m=(s:number,n:number)=>(1+(s-1)*dusk)*(1-night)+n*night,d=DAY.value;d.x=m(1.28,.16);d.y=m(.68,.34);d.z=m(.42,.74);};

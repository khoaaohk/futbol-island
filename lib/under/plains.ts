/**
 * What grows on the open sand, far from every named place (coordinator, Dec 25 2026: the plains were a table with nothing for sixty metres and more):
 * single coral heads with two or three small ones at their foot, meadows of sea grass with bare holes and frayed edges, families of starfish and shells.
 * Off the beaches, on the slope down to the shelf (owner, Dec 25 2026: right after a dive it was a tall bare wall): stones sunk in the sand with grass, small corals and a shell round them, in loose groups.
 * Sparse and by chance: between them lie wide calm patches of sand. Nothing of it is in the files: it grows from the place itself when a piece is read (gardens.ts), the
 * same every time, and never where the file has put something. Metres; no three.js.
 */
import {H,type KindId} from './kinds';
import {PIECE,SEA_EDGE} from './seaRegions';
import {BIG_PLACES,NOOKS} from './seaPlaces';
import {DIVE_SPOTS} from '../town/water/diveSpots';
import {lookAt,looksNear} from './looks';
export const ran=(i:number,j:number,s:number)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(s,2246822519);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
const sm=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** A soft field, 0 to 1. */
const soft=(x:number,z:number,size:number,s:number)=>{const u=x/size,v=z/size,i=Math.floor(u),j=Math.floor(v),a=sm(0,1,u-i),b=sm(0,1,v-j);return(ran(i,j,s)*(1-a)+ran(i+1,j,s)*a)*(1-b)+(ran(i,j+1,s)*(1-a)+ran(i+1,j+1,s)*a)*b;};
/** Island metres: rocks, ribs and anchors of the open sea that stand in no named place. */
const STONES:readonly (readonly [number,number,number])[]=[[404,318,9],[505,340,10],[736,356,11],[640,432,9],[872,300,10],[912,-96,9],[330,404,9],[894,182,9],[390,276,12],[706,404,12],[900,-170,12],[372,328,5],[600,392,5],[868,248,5]];
/** Is this sand nobody has a plan for? */
export function openSand(x:number,z:number,/** Room round it. */r=0){return Math.abs(x-SEA_EDGE.x)<SEA_EDGE.rx+70&&Math.abs(z-SEA_EDGE.z)<SEA_EDGE.rz+70&&!BIG_PLACES.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+4+r)&&!NOOKS.some(p=>Math.hypot(p.x-x,p.z-z)<9+r)&&!DIVE_SPOTS.some(s=>Math.hypot(s.x-x,s.z-z)<30+r)&&!STONES.some(q=>Math.hypot(q[0]-x,q[1]-z)<q[2]+r);}
const MEADOWS:readonly (readonly [number,number,number])[]=[[-46,348,27],[124,381,20]];
/** How thick the sea grass stands at a place: 0 nowhere .. 1. It needs light: from 24 m down there is none. */
export function meadowAt(x:number,z:number,d:number){/* none on what the surf's flat floor won when its rim began to wander (Dec 25 2026) */if(d<8||d>24||z<-270&&(z>-340||x<-306))return 0;const m=.70*soft(x,z,38,31)+.30*soft(x,z,12,32);let k=sm(.712,.772,m);/* the Nursery, and beside the garden set by hand: always, with holes in them */for(const [a,b,r] of MEADOWS){const q=Math.hypot(x-a,z-b);if(q<r)k=Math.max(k,sm(.24,.36,m)*sm(r,r*.6,q));}return k*sm(8,9.5,d)*sm(24,20,d);}
/** Colours of a head: itself, what sits on it, its companions. */
const HEADS:readonly (readonly [KindId,number,number,number,number])[]=[['heap',H.orange,H.gold,H.violet,H.pink],['heap',H.violet,H.lilac,H.orange,H.rose],['brain',H.rose,H.pink,H.lilac,H.orange],['table',H.pink,H.rose,H.orange,H.violet],['heap',H.rose,H.violet,H.peach,H.lilac],['table',H.orange,H.peach,H.lilac,H.rose],['stag',H.lilac,H.violet,H.rose,H.orange],['brain',H.orange,H.peach,H.violet,H.pink]];
const BESIDE:readonly KindId[]=['fan','tubes','anemone','lettuce','stag','brain'];
/** Stones of the shore (their two crusts), and the small corals beside them: kind, its two colours. */
const STONE:readonly (readonly [number,number])[]=[[H.bone,H.clay],[H.cream,H.moss],[H.bone,H.rose],[H.cream,H.peach],[H.moss,H.bone]],SMALL:readonly (readonly [KindId,number,number])[]=[['brain',H.rose,H.pink],['stag',H.lilac,H.violet],['tubes',H.orange,H.peach],['anemone',H.pink,H.rose],['brain',H.orange,H.peach],['lettuce',H.violet,H.lilac],['stag',H.pink,H.peach],['heap',H.rose,H.orange]];
export type Put=(id:KindId,x:number,z:number,s:number,a:number,b:number,yaw:number,o?:{st?:number;sink?:number;lean?:number})=>void;
/** `X0`, `Z0` = the piece's corner; places are metres in the piece. `free` = nothing there yet within r metres; `put` leaves out what lies in the next piece (that one grows its own share of it). */
export function* growPlain(X0:number,Z0:number,dep:(x:number,z:number)=>number,free:(x:number,z:number,r:number)=>boolean,put:Put):Generator<void,void>{
 const slope=(x:number,z:number)=>Math.hypot(dep(x+1.5,z)-dep(x-1.5,z),dep(x,z+1.5)-dep(x,z-1.5))/3,sand=(x:number,z:number,r:number)=>x>=0&&z>=0&&x<PIECE&&z<PIECE&&free(x,z,r);
 /* in and round a place of its own its kinds and its colours, by the dice */const near=looksNear(X0-8,Z0-8,PIECE+16);
 // single heads
 const HEAD=24,heads:[number,number,number][]=[];
 for(let j=Math.floor((Z0-5)/HEAD);j<=Math.floor((Z0+PIECE+5)/HEAD);j++)for(let i=Math.floor((X0-5)/HEAD);i<=Math.floor((X0+PIECE+5)/HEAD);i++){const wx=(i+.12+.76*ran(i,j,62))*HEAD,wz=(j+.12+.76*ran(i,j,63))*HEAD,l=lookAt(near,wx,wz,ran(i,j,60)),of=l&&!l.all?l:null;if(ran(i,j,61)>.46*(1-(l?.bare??0)))continue;const x=wx-X0,z=wz-Z0,d=dep(x,z);
  if(d<8.5||d>34||!openSand(wx,wz,2)||x>=0&&z>=0&&x<PIECE&&z<PIECE&&(!free(x,z,3.4)||slope(x,z)>.34))continue;const k=ran(i,j,64),big=.75+1.15*k*k,L=of?[of.kinds[0]==='glow'||of.kinds[0]==='buds'?'heap':of.kinds[0],of.hues[0],of.hues[1],of.hues[2],of.hues[0]] as const:HEADS[Math.floor(ran(i,j,65)*HEADS.length)],a0=ran(i,j,66)*6.283,far=d>22;heads.push([x,z,2.6*big+1]);
  if(sand(x,z,0)){if(L[0]==='table'){put('table',x,z,1.45*big,L[1],L[2],a0,{lean:.2});put('table',x+.35,z+.2,.95*big,L[2],L[1],a0+2,{lean:.2,sink:-.52*1.45*.72});}else put(L[0],x,z,(L[0]==='brain'?.9:L[0]==='stag'?1.35:1.15)*big,L[1],L[2],a0,{sink:L[0]==='heap'?.14:.06});}
  const n=1+Math.floor(ran(i,j,67)*2.99);for(let q=0;q<n;q++){const a=a0+.7+q*(1.5+ran(i,j,70+q)),R=(1.15+.9*ran(i,j,75+q))*big+.35,px=x+Math.cos(a)*R,pz=z+Math.sin(a)*R;if(sand(px,pz,0))put(of?of.kinds[(q+1)%3]:BESIDE[Math.floor(ran(i,j,80+q)*BESIDE.length)],px,pz,.6+.6*ran(i,j,85+q),of&&of.kinds[(q+1)%3]==='glow'?of.lamp||H.glow:q&1?L[3]:L[4],q&1?L[4]:L[2],a,{lean:.4});}
  /* what falls and settles round it: small buttons, a tuft of grass in the light */for(let q=0;q<4;q++){const a=a0+q*1.7+ran(i,j,90+q),R=(1.7+1.6*ran(i,j,95+q))*big+.5,px=x+Math.cos(a)*R,pz=z+Math.sin(a)*R;if(!sand(px,pz,0))continue;if(q<2||far)put('buds',px,pz,.8+.5*ran(i,j,99+q),q&1?L[4]:L[3],L[1],a);else if(d<20)put('grass',px,pz,1.2+.8*ran(i,j,99+q),q&1?H.kelp:H.lime,H.kelp,a);}
  yield;}
 // the shore: the slope down from the beach and its foot (further out the shelf stays calm: tests/under-shape.cjs counts it), more in some stretches than in others
 const SHORE=5.3;for(let j=Math.floor((Z0-3)/SHORE);j<=Math.floor((Z0+PIECE+3)/SHORE);j++)for(let i=Math.floor((X0-3)/SHORE);i<=Math.floor((X0+PIECE+3)/SHORE);i++){const p=ran(i,j,141);const wx=(i+.08+.84*ran(i,j,142))*SHORE,wz=(j+.08+.84*ran(i,j,143))*SHORE,x=wx-X0,z=wz-Z0,d=dep(x,z);if(d<1.7||d>3.7||p>.09+.11*sm(.30,.66,soft(wx,wz,31,144))+.76*sm(.18,.40,slope(x,z))||!openSand(wx,wz,1)||x>=0&&z>=0&&x<PIECE&&z<PIECE&&!free(x,z,1.8))continue;
  const a0=ran(i,j,145)*6.283,k=ran(i,j,146),/* a full group, or only a tuft of grass with a pebble */few=ran(i,j,140)<.42,big=few?.36+.2*k:.6+.85*k*k,C=STONE[Math.floor(ran(i,j,147)*STONE.length)],n=few?1:1+Math.floor(ran(i,j,148)*2.8),m=few?0:1+Math.floor(ran(i,j,149)*2.8),g=2+Math.floor(ran(i,j,150)*(few?3:4.5));heads.push([x,z,1.1*big]);
  const by=(a:number,R:number,f:(x:number,z:number)=>void)=>{const X=x+Math.cos(a0+a)*R,Z=z+Math.sin(a0+a)*R;if(sand(X,Z,0))f(X,Z);};
  by(0,0,(X,Z)=>put('rock',X,Z,big,C[0],C[1],a0,{sink:.30,st:.70+.35*ran(i,j,151),lean:.22}));
  for(let q=1;q<n;q++)by(q*2.1+ran(i,j,152+q),.75*big+.45+.7*ran(i,j,155+q),(X,Z)=>put('rock',X,Z,.32+.34*ran(i,j,158+q),C[q&1],C[1-(q&1)],a0+q,{sink:.26,st:.85,lean:.22}));
  for(let q=0;q<m;q++)by(1.2+q*1.35+.6*ran(i,j,161+q),.9*big+.35+.8*ran(i,j,165+q),(X,Z)=>{const S=SMALL[Math.floor(ran(i,j,169+q)*SMALL.length)];put(S[0],X,Z,(S[0]==='heap'?.42:.5)+.38*ran(i,j,173+q),S[1],S[2],a0+q*2,{lean:.6});});
  /* the grass stands in the lee, a loose half ring */for(let q=0;q<g;q++)by(3.3+q*.42+.3*ran(i,j,177+q),.8*big+.4+1.5*ran(i,j,184+q),(X,Z)=>put('grass',X,Z,1.1+1.*ran(i,j,191+q),q&1?H.kelp:H.lime,H.kelp,a0+q,{lean:.5}));
  for(let q=few?2:0;q<3;q++)by(q*2.2+.5,1.*big+.5+1.3*ran(i,j,198+q),(X,Z)=>q===2&&k>.5?put('shell',X,Z,.8+.5*k,H.bone,H.rose,a0):put('buds',X,Z,.8+.6*ran(i,j,201+q),q?H.orange:H.rose,H.pink,a0+q));
  if(j%4===0)yield;}
 // meadows
 const TUFT=1.45,i0=Math.floor(X0/TUFT)-1,j0=Math.floor(Z0/TUFT)-1,N=Math.ceil(PIECE/TUFT)+2;let any=false;for(let b=0;b<=PIECE&&!any;b+=8)for(let a=0;a<=PIECE&&!any;a+=8)any=meadowAt(X0+a,Z0+b,dep(a,b))>0;yield;
 if(any)for(let b=0;b<N;b++){if(b%5===4)yield;for(let a=0;a<N;a++){const i=i0+a,j=j0+b,wx=(i+.05+.9*ran(i,j,41))*TUFT,wz=(j+.05+.9*ran(i,j,42))*TUFT,x=wx-X0,z=wz-Z0;if(x<0||z<0||x>=PIECE||z>=PIECE)continue;const m=meadowAt(wx,wz,dep(x,z));if(m<.22||ran(i,j,43)>.94*m||!openSand(wx,wz)||!free(x,z,.7)||heads.some(h=>Math.hypot(h[0]-x,h[1]-z)<h[2])||slope(x,z)>.36)continue;
  /* tall in the middle, short at the hem */const k=ran(i,j,44),t=soft(wx,wz,21,45);put('turf',x,z,(.80+.45*k)*(.60+.40*m),t+.35*(k-.5)<.42?H.kelp:t+.35*(k-.5)<.66?H.olive:H.lime,H.kelp,/* they all bend the way the current goes */(k-.5)*1.1+.9*Math.sin(wx*.021+wz*.013),{st:.8+.5*ran(i,j,46),lean:.8});}}
 // starfish and shells: two to five that belong together
 const FAMILY=25;for(let j=Math.floor((Z0-2)/FAMILY);j<=Math.floor((Z0+PIECE+2)/FAMILY);j++)for(let i=Math.floor((X0-2)/FAMILY);i<=Math.floor((X0+PIECE+2)/FAMILY);i++){if(ran(i,j,51)>.44)continue;const wx=(i+.15+.7*ran(i,j,52))*FAMILY,wz=(j+.15+.7*ran(i,j,53))*FAMILY,d=dep(wx-X0,wz-Z0);if(d<7||!openSand(wx,wz,1)||meadowAt(wx,wz,d)>.2)continue;const shell=ran(i,j,54)<.35,n=2+Math.floor(ran(i,j,55)*3.2),h=[H.orange,H.rose,H.violet][Math.floor(ran(i,j,56)*2.99)];
  for(let q=0;q<n;q++){const a=q*2.4+ran(i,j,57)*6,R=.35+.62*Math.sqrt(q)*(.8+.7*ran(i,j,110+q)),x=wx-X0+Math.cos(a)*R,z=wz-Z0+Math.sin(a)*R;if(sand(x,z,.3))put(shell?'shell':'star',x,z,(shell?.8:.9)+.8*ran(i,j,120+q),shell?(q&1?H.bone:H.peach):h,shell?H.rose:0,ran(i,j,130+q)*6.283);}}}

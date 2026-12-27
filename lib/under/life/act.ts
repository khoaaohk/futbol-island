/**
 * What an animal does once it has been touched (owner, Dec 26 2026: "make sure each have different reactions. dolphins and seals have more fun and swimming around you, more playful.
 * other fish swim away" and "make sure it's smart for each type of creature").
 * The first answer comes at once from the kit (`jolt`: shoved, rocking) and from its own mind (claws up, ink, shell shut). Then this: one small table of traits and a few ways to swim, for all kinds.
 *   play     round you, rolling before your eyes, beside you, a nudge with the nose, and off again; touched once more it plays on
 *   shy      away from where you came, each family in its own way; there it calms down and comes back to its place. Touched again it goes further
 *   curious  startled a few metres, then it turns round, looks at you, and some follow you a moment
 *   calm     turns aside, in no hurry
 *   stay     answers on the spot: its own mind does that, nothing here
 * A ball is no bump (PUSHED 6): who takes it for a moment stays until it has passed it back (toss.ts); who is shy darts only a little way, turns round, comes to see who that was, and goes home.
 * It looks before it goes: round the stones, over the floor, not up the shore, not into the Current, not along the way you are taking. A big ride gets more room, a hard bump more metres.
 * Its own mind swims on meanwhile; at the end the animal swims after it and slips back into its place, so nobody jumps. It is steered by where things are now, never by adding up errors.
 * Costs only while somebody acts; nothing is allocated: numbers lie in the rows of its herd.
 */
import type {Knock} from './kit';
export type Temper='play'|'shy'|'curious'|'calm'|'stay';
/** loops (dolphin), spins (sea lion: upside down before you, bubbles), pod (orca: wide and slow) | dart: like an arrow | race: the whole school in a wide bow | zigzag: reef fish | flap: up and round on its wings | skim: low over the sand
 *  jet: long pushes, mantle first | puffs: short ones, looking at you | glide: without a stroke | waddle: slowly, looking at you | hide: a short way, then it stands on its head like a stalk | drift: like weed | sink: down where it is dark
 *  tilt: over on its side | ears: up on its ears | pulse: harder beats | back: backwards, spines or lamp to you | roll: over its back | turn: a wide bow | own: its own mind swims it */
export type Way='loops'|'spins'|'pod'|'dart'|'race'|'zigzag'|'flap'|'skim'|'jet'|'puffs'|'glide'|'waddle'|'hide'|'drift'|'sink'|'tilt'|'ears'|'pulse'|'back'|'roll'|'turn'|'own';
export type Trait={t:Temper;w:Way;/** How fast at most (m/s). */v:number;/** How far it goes after a touch, after a hard bump (m); who plays: how near round you. */go:readonly [number,number];/** Strokes of tail or wings at that speed (rad/s). */beat:number;/** Its school answers with it, one after the other. */school?:true;/** Seconds it looks at you afterwards, seconds it follows. */look?:number;follow?:number;/** It is safe at its own place (a reef, a cave), not in the open. */home?:true;/** Seconds before it goes. */wait?:number;/** It hangs upright by nature: its own mind keeps how it leans. */hangs?:true};
/** By the names of the cast. What is said about each is in its page of the book (seaPages.ts): the barracuda's arrow, the lobster that shoots off backwards, the puffer that is slow, the seahorse that holds on. */
export const TRAITS:Readonly<Record<string,Trait>>={
 dolphin:{t:'play',w:'loops',v:6.8,go:[2.8,3.2],beat:9},'sea-lion':{t:'play',w:'spins',v:5.6,go:[2.4,2.8],beat:7},orca:{t:'play',w:'pod',v:5.8,go:[5.2,6],beat:4.5},
 turtle:{t:'curious',w:'glide',v:1.9,go:[2.4,4],beat:2.4,look:2.6,follow:4},octopus:{t:'curious',w:'own',v:3.4,go:[3,6],beat:0,look:3},puffer:{t:'curious',w:'waddle',v:.9,go:[.9,1.7],beat:8,look:3},friend:{t:'curious',w:'waddle',v:.9,go:[.7,1.3],beat:0,look:2.4},manatee:{t:'curious',w:'roll',v:1.5,go:[1.4,2.4],beat:2.2,look:2.4,follow:5},cuttlefish:{t:'curious',w:'puffs',v:4.6,go:[3.2,5.5],beat:7,look:3},
 barracuda:{t:'shy',w:'dart',v:14,go:[8,14],beat:16,school:true},sailfish:{t:'shy',w:'dart',v:15,go:[10,15],beat:15},tuna:{t:'shy',w:'race',v:10,go:[9,14],beat:16,school:true},'flying-fish':{t:'shy',w:'own',v:9,go:[8,15],beat:0,school:true},grouper:{t:'shy',w:'dart',v:6.5,go:[6,8],beat:11,home:true},
 angel:{t:'shy',w:'zigzag',v:5.6,go:[6,9],beat:15,school:true,home:true},parrot:{t:'shy',w:'zigzag',v:5,go:[6,9],beat:14,school:true,home:true},'blue-tang':{t:'shy',w:'zigzag',v:5,go:[6,8],beat:16,school:true,wait:.9},lantern:{t:'shy',w:'zigzag',v:4,go:[6,7],beat:16,school:true},
 boxfish:{t:'shy',w:'waddle',v:1.7,go:[2.6,4],beat:12},trumpetfish:{t:'shy',w:'hide',v:5.2,go:[5,8],beat:14},'sea-dragon':{t:'shy',w:'drift',v:.8,go:[1.3,2.2],beat:3},angler:{t:'shy',w:'back',v:1.5,go:[2.4,4],beat:5},sunfish:{t:'shy',w:'tilt',v:1.9,go:[4,6],beat:3},oarfish:{t:'shy',w:'sink',v:1.7,go:[4,6],beat:5},
 eagle:{t:'shy',w:'flap',v:5.4,go:[7,12],beat:7},stingray:{t:'shy',w:'own',v:3,go:[4,7],beat:0},'giant-squid':{t:'shy',w:'jet',v:9,go:[9,15],beat:6},nautilus:{t:'shy',w:'puffs',v:1.6,go:[2,3.4],beat:0,hangs:true},dumbo:{t:'shy',w:'ears',v:1.5,go:[2.4,4],beat:5,hangs:true},jelly:{t:'shy',w:'pulse',v:1.1,go:[1.5,2.6],beat:0,hangs:true},
 'reef-shark':{t:'calm',w:'turn',v:4.2,go:[7,11],beat:7},hammerhead:{t:'calm',w:'turn',v:3.6,go:[7,10],beat:5.5,school:true},'tiger-shark':{t:'calm',w:'turn',v:3,go:[6,9],beat:4.5},sawfish:{t:'calm',w:'skim',v:3,go:[6,9],beat:5},
 'whale-shark':{t:'calm',w:'own',v:2.9,go:[0,0],beat:0},humpback:{t:'calm',w:'own',v:3.3,go:[0,0],beat:0},manta:{t:'calm',w:'own',v:3.4,go:[0,0],beat:0},
 lionfish:{t:'stay',w:'back',v:.8,go:[.8,1.4],beat:0},seahorse:{t:'stay',w:'own',v:0,go:[0,0],beat:0},clown:{t:'stay',w:'own',v:0,go:[0,0],beat:0},moray:{t:'stay',w:'own',v:0,go:[0,0],beat:0},eel:{t:'stay',w:'own',v:0,go:[0,0],beat:0},
 crab:{t:'stay',w:'own',v:0,go:[0,0],beat:0},lobster:{t:'stay',w:'own',v:0,go:[0,0],beat:0},'hermit-crab':{t:'stay',w:'own',v:0,go:[0,0],beat:0},'mantis-shrimp':{t:'stay',w:'own',v:0,go:[0,0],beat:0},'sea-slug':{t:'stay',w:'own',v:0,go:[0,0],beat:0},starfish:{t:'stay',w:'own',v:0,go:[0,0],beat:0},'sea-urchin':{t:'stay',w:'own',v:0,go:[0,0],beat:0},'giant-clam':{t:'stay',w:'own',v:0,go:[0,0],beat:0},
};
/** You and the lens, written once a picture (bump.ts): 0..2 where you are, 3..5 how fast you go (m/s), 6..8 the lens, 9 how far your body reaches (m), 10 where you look (yaw), 11 less motion, 12 how fast you swim by yourself, softly (a bounce is no swimming). */
export const HERE=new Float64Array(13);
/** The sea round it. `stones`: hard round things within m metres that reach higher than `low`, into `out` (x y z radius ...). `nudge`: a nose touches you, from that way. */
export const SEA:{floor:null|((x:number,z:number)=>number);off:null|((x:number,z:number)=>number);stones:null|((x:number,z:number,m:number,low:number,out:number[])=>void);bubbles:null|((x:number,y:number,z:number,n:number)=>void);nudge:null|((x:number,z:number)=>void)}={floor:null,off:null,stones:null,bubbles:null,nudge:null};
/** A row of numbers an animal. */
export const AROW=40;
const MODE=0,SINCE=1,X=2,Y=3,Z=4,VX=5,VY=6,VZ=7,YAW=8,PITCH=9,ROLL=10,DX=11,DY=12,DZ=13,GO=14,PHI=15,SIDE=16,HARD=17,TIMES=18,LAST=19,MX=20,MY=21,MZ=22,MT=23,/** Radians its tail or wings are ahead of its own mind's beat, and how strong they beat (0 = as its mind does). */BEAT=24,AMP=25,FY=26,FX=27,FZ=28,GONE=29,OVER=30,TURNED=31,CLOCK=32,STONES=33,SWEPT=34,DONE=35,SLOT=36,EX=37,EZ=38,/** It was a ball: 1 + so many seconds it has it. */PASSED=39;
/** What it is at. */
const WAIT=1,FLEE=2,LOOK=3,FOLLOW=4,LOOP=5,RING=6,BESIDE=7,NUDGE=8,BACK=9;
/** How far somebody who swims by himself reaches (m): whoever is larger, on a ride, gets so much more room. */
const ROOM=1.4,/** Stones it knows of. */KEEP=8,TAU=6.28318530718,/** How close to the middle of the Current, how close under the surface, how deep the water must be. */CLEAR=11,TOP=.45,SHORE=1.3;
const TURNS=[0,.55,-.55,1.1,-1.1,1.7,-1.7,2.5],/** Handed over: 0..2 the way it was pushed; then what it wants: 0..2 its speed, 3 how quickly it gets it, 4 what it looks at (0 its way, 1 you, 2 across, 3 the way you look), 5 how quickly it turns, 6 its roll, 7 its pitch (over 5: by its way). */W=new Float64Array(8),found:number[]=[];
export const PUSHED=W;
const wrap=(a:number)=>a-TAU*Math.round(a/TAU),clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
/** It is half way over and shall do something else: what it has turned becomes its lean, and that rights itself softly. */
const fold=(A:Float64Array,j:number)=>{if(A[j+TURNED]!==0)A[j+ROLL]=wrap(A[j+ROLL]-A[j+SIDE]*A[j+TURNED]);A[j+TURNED]=A[j+OVER]=0;};
/** The k-th was touched. PUSHED 0..2 = which way it was pushed (unit), 3 when, 4 how hard 0..1, 5 so much later (its school answers one after the other), 6 by a ball: 1 + so many seconds it keeps it. */
export function begin(K:Knock,k:number){const w=K.trait;if(!w)return;const t=W[3],hard=W[4],wait=W[5],j=k*AROW,A=K.act,on=A[j+MODE],times=t-A[j+LAST]<16&&A[j+TIMES]>0?A[j+TIMES]+1:1;if(wait>0&&(on>WAIT&&on<BACK||w.w==='own')||/* its own nose, not you */on===NUDGE)return;
 A[j+TIMES]=times;A[j+LAST]=t;A[j+HARD]=hard;A[j+DX]=W[0];A[j+DY]=W[1];A[j+DZ]=W[2];A[j+PASSED]=W[6];if(w.w==='own')return;K.live[k]=1;K.acts=true;const has=W[6]>1&&w.t!=='play'?W[6]-1:0;
 if(on<=WAIT){A[j+MODE]=WAIT;A[j+SINCE]=t+wait+Math.max(has,times>1?0:w.wait??0);A[j+MT]=-9;return;}
 if(w.t==='play'){/* it plays on: another figure, the other way round */fold(A,j);A[j+MODE]=RING;A[j+SINCE]=t;A[j+SIDE]*=-1;A[j+SWEPT]=0;A[j+PHI]=9;A[j+OVER]=HERE[11]?0:TAU*(w.w==='pod'?1:2);return;}
 /* it is at it already, with a ball in its arms: it stays and looks at you */if(has>0&&on<BACK){A[j+MODE]=LOOK;A[j+SINCE]=t;return;}
 A[j+MODE]=FLEE;A[j+SINCE]=t;A[j+GONE]=0;fold(A,j);where(K,k,w,.6);}
/** Where to: the clearest of eight ways, best one away from you. */
function where(K:Knock,k:number,w:Trait,r:number){const A=K.act,j=k*AROW,x=A[j+X],y=A[j+Y],z=A[j+Z],R=K.stones,s0=j/AROW*KEEP*4,n=A[j+STONES],h=A[j+HARD],more=1+.45*Math.min(3,A[j+TIMES]-1),big=Math.max(0,HERE[9]-ROOM),/* along your way only if it is much faster than you */chased=clamp(1.5*HERE[12]/w.v,0,1.5);
 const go=A[j+GO]=((w.go[0]+(w.go[1]-w.go[0])*h)*more+big*(w.v>3?1.6:.5))*(A[j+PASSED]>0&&w.t!=='calm'?.6:1),low=r*.35+.2,a0=Math.abs(A[j+DX])+Math.abs(A[j+DZ])>.05?Math.atan2(A[j+DX],A[j+DZ]):Math.atan2(x-HERE[0],z-HERE[2]);let best=-1e9,to=a0;const H=K.home;
 for(let i=0;i<8;i++){const a=a0+TURNS[i],sx=Math.sin(a),sz=Math.cos(a);let s=1.1*Math.cos(TURNS[i]);
  for(let q=0;q<n;q++){const p=s0+q*4,X_=R[p]-x,Y_=R[p+1]-y,Z_=R[p+2]-z,on=X_*sx+Z_*sz,q_=R[p+3]+r*.45+.35;if(on<=0||on>go+q_)continue;const off=X_*X_+Y_*Y_+Z_*Z_-on*on;if(off<q_*q_)s-=1.7*(1-.55*Math.min(1,on/(go+q_)));}
  if(SEA.floor)for(let f=.5;f<1.1;f+=.5){const fl=SEA.floor(x+sx*go*f,z+sz*go*f),lack=fl+low-Math.min(y,-TOP);if(lack>0)s-=(1.4-.5*f)*Math.min(1,lack*.7);if(fl>-SHORE)s-=1.2;}
  if(SEA.off&&SEA.off(x+sx*go,z+sz*go)<CLEAR)s-=1.3;if(H&&w.home){const hx=H[0]-x,hz=H[2]-z,d=Math.sqrt(hx*hx+hz*hz);if(d>1.5)s+=.7*(hx*sx+hz*sz)/d;}
  s-=chased*Math.max(0,Math.sin(HERE[10])*sx+Math.cos(HERE[10])*sz);const yx=HERE[0]-x,yz=HERE[2]-z,yd=Math.sqrt(yx*yx+yz*yz)||1;s-=.9*Math.max(0,(yx*sx+yz*sz)/yd);if(s>best){best=s;to=a;}}
 A[j+DX]=Math.sin(to);A[j+DZ]=Math.cos(to);A[j+DY]=w.w==='sink'?-1.1:w.w==='tilt'?-.35:w.w==='ears'?1:w.w==='pulse'?.7:w.w==='back'?-.25:w.w==='jet'?-.12:0;}
/** The hard things round it, the nearest few. */
function stonesRound(K:Knock,k:number,w:Trait,x:number,y:number,z:number,r:number){const A=K.act,j=k*AROW;found.length=0;let n=0;if(SEA.stones){const m=(w.t==='play'?w.go[1]+5:w.go[1]*1.5)+r;SEA.stones(x,z,m,y-m*.6,found);/* the nearest few */const s0=k*KEEP*4;for(let q=0;q+3<found.length;q+=4){const dx=found[q]-x,dy=found[q+1]-y,dz=found[q+2]-z,d=Math.sqrt(dx*dx+dy*dy+dz*dz)-found[q+3];let at=n<KEEP?n++:-1;if(at<0){let far=d;for(let i=0;i<KEEP;i++){const p=s0+i*4,a=K.stones[p]-x,b=K.stones[p+1]-y,c=K.stones[p+2]-z,e=Math.sqrt(a*a+b*b+c*c)-K.stones[p+3];if(e>far){far=e;at=i;}}if(at<0)continue;}const p=s0+at*4;K.stones[p]=found[q];K.stones[p+1]=found[q+1];K.stones[p+2]=found[q+2];K.stones[p+3]=found[q+3];}}A[j+STONES]=n;}
/** For those that flee in their own way (octopus, stingray): which way (yaw) is clear, best away along ax az. */
export function escape(K:Knock,k:number,x:number,y:number,z:number,r:number,ax:number,az:number){const w=K.trait,A=K.act,j=k*AROW;if(!w)return Math.atan2(ax,az);A[j+X]=x;A[j+Y]=y;A[j+Z]=z;A[j+DX]=ax;A[j+DZ]=az;stonesRound(K,k,w,x,y,z,r);where(K,k,w,r);return Math.atan2(A[j+DX],A[j+DZ]);}
/** It takes over from its own mind: from where that has it, as fast as that swims. */
function start(K:Knock,k:number,P:Float64Array,t:number,r:number,ux:number,uy:number,uz:number){const A=K.act,j=k*AROW,w=K.trait!;A[j+X]=P[0];A[j+Y]=P[1];A[j+Z]=P[2];A[j+VX]=ux;A[j+VY]=uy;A[j+VZ]=uz;A[j+YAW]=P[4];A[j+PITCH]=P[3];A[j+ROLL]=P[5];A[j+SINCE]=t;A[j+CLOCK]=t;A[j+GONE]=0;A[j+OVER]=0;A[j+TURNED]=0;A[j+SWEPT]=0;A[j+PHI]=9;A[j+FX]=1e9;A[j+DONE]=0;
 stonesRound(K,k,w,P[0],P[1],P[2],r);
 const l=Math.sin(HERE[10])*(P[2]-HERE[2])-Math.cos(HERE[10])*(P[0]-HERE[0]);A[j+SIDE]=l>0?-1:1;
 /* a small ring before your eyes first, so that you see at once that it plays; the great one goes round you first */if(w.t==='play'){A[j+MODE]=w.w==='pod'?LOOP:RING;if(w.w!=='pod'&&!HERE[11])A[j+OVER]=TAU*(w.w==='spins'?2:1);}else{A[j+MODE]=FLEE;if(w.w==='roll'&&!HERE[11])A[j+OVER]=TAU;where(K,k,w,r);}}
/** One picture of it: P comes in as its own mind has it (x y z, pitch, yaw, roll) and goes out as it acts. `r` = half its length. */
export function act(K:Knock,k:number,P:Float64Array,t:number,r:number){const A=K.act,j=k*AROW,w=K.trait!,md=t-A[j+MT],known=md>0&&md<.25;let ux=0,uy=0,uz=0;if(known){ux=clamp((P[0]-A[j+MX])/md,-16,16);uy=clamp((P[1]-A[j+MY])/md,-16,16);uz=clamp((P[2]-A[j+MZ])/md,-16,16);}if(md!==0){A[j+MX]=P[0];A[j+MY]=P[1];A[j+MZ]=P[2];A[j+MT]=t;}
 if(A[j+MODE]===WAIT){if(t<A[j+SINCE]||!known)return;start(K,k,P,t,r,ux,uy,uz);}
 const g_=t-A[j+CLOCK],dt=g_>.1?.1:g_>0?g_:0;A[j+CLOCK]=t;let s=t-A[j+SINCE];const side=A[j+SIDE],hard=A[j+HARD],times=A[j+TIMES],calm=HERE[11]>0,/** A ball came: it comes back to see from whom. */ask=A[j+PASSED]>0&&(w.t==='shy'||w.t==='curious');let mode=A[j+MODE];
 let x=A[j+X],y=A[j+Y],z=A[j+Z];const hx=HERE[0],hy=HERE[1],hz=HERE[2],dx=x-hx,dy=y-hy,dz=z-hz,d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1,flat=Math.sqrt(dx*dx+dz*dz)||1,reach=HERE[9],V=w.v*(.7+.4*hard)*(1+.12*Math.min(3,times-1))*(calm&&w.v>3?.7:1);
 /* you come after it, before it is calm: it does not wait for the next touch */if((mode===LOOK||mode===BACK)&&(w.t==='shy'||w.t==='calm')&&s>.35&&HERE[12]>1.5&&d<2.4+reach*.7+r*.6&&Math.sin(HERE[10])*dx+Math.cos(HERE[10])*dz>.6*flat){A[j+DX]=dx/flat;A[j+DZ]=dz/flat;where(K,k,w,r);A[j+GO]*=.7;mode=A[j+MODE]=FLEE;A[j+SINCE]=t;A[j+GONE]=0;s=0;}
 W[0]=W[1]=W[2]=0;W[3]=5;W[4]=0;W[5]=6;W[6]=0;W[7]=9;let amp=.5,level=false;
 if(mode===FLEE){const go=A[j+GO],g=Math.min(1,A[j+GONE]/go),slow=g<.6?1:1-.82*(g-.6)/.4;let f=slow,bow=0,up=0;
  switch(w.w){case'dart':W[3]=13;W[5]=17;break;case'race':/* one wide bow, all of them leaning into it: their silver sides flash */bow=side*2.5*g;W[3]=7;W[5]=9;W[6]=-side*1.05*Math.min(1,s*4)*(1-g*g);break;case'zigzag':bow=side*.95*Math.sin(s*10.5)*(1-g*.7);W[3]=13;W[5]=15;break;case'flap':bow=side*1.25*g;up=.32*(1-g);W[3]=4.2;W[5]=4.5;W[6]=-side*.5*(1-g*g);break;
   case'skim':W[3]=2.2;W[5]=3;break;case'jet':{const p=s%1.05;f=slow*(.10+1.4*Math.exp(-p*3.1));W[3]=14;W[5]=5;break;}case'puffs':{const p=s%(w.v>3?.55:.95);f=slow*(.12+1.25*Math.exp(-p*4.2));W[3]=10;W[4]=1;W[5]=7;break;}case'glide':W[3]=2.4;W[5]=1.6;f=.55+.45*slow;W[6]=side*.32*(1-g);break;
   case'waddle':bow=.7*side*Math.sin(s*5.2);W[3]=4;W[5]=w.t==='shy'?6:3;W[4]=w.t==='shy'?0:1;W[6]=.30*Math.sin(s*7.8);break;case'hide':W[3]=12;W[5]=14;if(g>.72)W[7]=1.35*Math.min(1,(g-.72)*6);break;case'drift':bow=.8*side*Math.sin(s*1.7);W[3]=1.8;W[5]=1.1;W[6]=.35*Math.sin(s*1.9);break;
   case'sink':W[3]=1.3;W[5]=.8;W[7]=.1;break;case'tilt':W[3]=1.2;W[5]=1;W[6]=side*1.25*Math.min(1,s*1.2);W[7]=.1;break;case'ears':f=slow*(.5+.8*Math.max(0,Math.sin(s*4.4)));W[3]=4;W[5]=2;break;case'pulse':f=slow*(.35+1.1*Math.max(0,Math.sin(s*3.6)));W[3]=3;W[5]=.6;break;
   case'back':W[3]=2.4;W[4]=1;W[5]=w.t==='stay'?1.2:4;break;case'roll':W[3]=1.4;W[5]=1.1;break;case'turn':W[3]=1.5;W[5]=2.4;W[6]=0;break;}
  if(dt>0&&d<3+reach&&HERE[12]>V*.5){/* you come after it: off your way, to the side it is on */const a=Math.sin(HERE[10]),b=Math.cos(HERE[10]),on=(a*dx+b*dz)/flat;if(on>.7&&a*A[j+DX]+b*A[j+DZ]>.3){const u=(b*dx-a*dz>0?1:-1)*dt*2.4,c=Math.cos(u),e=Math.sin(u),X=A[j+DX],Z=A[j+DZ];A[j+DX]=X*c+Z*e;A[j+DZ]=Z*c-X*e;}}
  const c=Math.cos(bow),e=Math.sin(bow),v=V*f;W[0]=(A[j+DX]*c+A[j+DZ]*e)*v;W[2]=(A[j+DZ]*c-A[j+DX]*e)*v;W[1]=(A[j+DY]+up)*v;if(w.w==='skim'&&SEA.floor)W[1]=clamp((A[j+FY]+.55+r*.2-y)*1.6,-1.6,1.2);amp=w.w==='glide'?.12:w.w==='roll'?.5:.55+.7*f;
  if(g>=1||s>go/(w.v*.32)+1.2){mode=ask||w.look||w.w==='dart'||w.w==='hide'||w.w==='zigzag'?LOOK:BACK;A[j+MODE]=mode;A[j+SINCE]=t;}}
 else if(mode===LOOK){/* there it hangs: who is curious turns round to you, an arrow lies across, a stalk stands on its head */const long=ask?Math.max(.7,A[j+PASSED]-.8):w.look??.7+1.3*hard;W[3]=2.6;W[4]=w.look||ask?1:w.w==='dart'?2:0;W[5]=w.look?3.2:ask?6:4;if(w.w==='hide')W[7]=1.35;if(w.t==='curious'&&w.w==='glide')W[6]=.22*side*Math.min(1,s);amp=.35;if(s>long){A[j+MODE]=ask?d<26?FOLLOW:BACK:w.follow&&times<2&&d<14?FOLLOW:BACK;A[j+SINCE]=t;}}
 else if(mode===FOLLOW){const room=2.6+reach*.5+r*.5,e=Math.min(1,(d-room)*.8),V_=ask?Math.min(V,1.4+V*.45):V,v=Math.min(V_,Math.abs(e)*V_+Math.sqrt(HERE[3]*HERE[3]+HERE[5]*HERE[5])*.4)*(e<0?-1:1);W[0]=-dx/d*v;W[2]=-dz/d*v;W[1]=clamp((hy+.2-y)*.8,-.6,.6);W[3]=1.6;W[4]=d<room+1.2?1:0;W[5]=2;amp=.7;if(s>(w.follow??2.8)||d>(ask?28:15)){A[j+MODE]=BACK;A[j+SINCE]=t;}}
 else if(mode>=LOOP&&mode<=NUDGE){/* round you and the lens in one long ring, so that it never swims between the two; then before your eyes */
  let ex=hx-HERE[6],ez=hz-HERE[8],L=Math.sqrt(ex*ex+ez*ez);if(L<.8||L>25){ex=Math.sin(HERE[10]);ez=Math.cos(HERE[10]);L=4;}else{ex/=L;ez/=L;}/* the lens turns, the ring turns after it, softly */const q=A[j+SWEPT]===0&&s<.05?1:1-Math.exp(-dt*2.5);A[j+EX]+=(ex-A[j+EX])*q;A[j+EZ]+=(ez-A[j+EZ])*q;const el=Math.sqrt(A[j+EX]*A[j+EX]+A[j+EZ]*A[j+EZ])||1;ex=A[j+EX]/el;ez=A[j+EZ]/el;const fx=ez,fz=-ex,pod=w.w==='pod',big=Math.max(0,reach-ROOM),F=w.go[0]+(w.go[1]-w.go[0])*hard+big*.9,fast=HERE[12],T=V*(pod?1:1.05);let along=0,across=0,tx=0,tz=0,still=0;level=true;amp=.95;
  if((mode===LOOP||mode===RING)&&s>1&&fast>T*.62){/* no ring round somebody that fast: it runs along with you */mode=A[j+MODE]=BESIDE;A[j+SINCE]=t;fold(A,j);A[j+OVER]=calm?0:TAU;}
  if(mode===LOOP||mode===RING){const loop=mode===LOOP,o=loop?0:pod?3.4:w.w==='spins'?1.15:1.5,past=pod?2.6:1.7,a=loop?(F+L+past)/2:o,b=loop?Math.max(F,2.7+r*.4)+(pod?.6:0):o,c=loop?(F-L-past)/2:F+o-(pod?0:.5),X_=dx*ex+dz*ez,Z_=dx*fx+dz*fz;let phi=A[j+PHI];if(phi>8)phi=Math.atan2(Z_/b,(X_-c)/a);const sn=Math.sin(phi),cs=Math.cos(phi),ds=Math.sqrt(a*a*sn*sn+b*b*cs*cs)||1,st=T*dt/ds*(loop?1:.85);phi+=side*st;A[j+PHI]=phi>7?phi-TAU:phi<-7?phi+TAU:phi;A[j+SWEPT]+=st;
   along=c+a*Math.cos(phi);across=b*Math.sin(phi);tx=-a*sn/ds*side*T;tz=b*cs/ds*side*T;const turns=loop?1:pod?.6:w.w==='spins'?1.8:1.2;if(A[j+SWEPT]>=TAU*turns&&(!loop||Math.cos(phi)>.35)||s>9){A[j+SINCE]=t;A[j+SWEPT]=0;A[j+PHI]=9;if(loop){A[j+DONE]=A[j+DONE]===1?3:2;A[j+MODE]=BESIDE;/* the great one turns right over once beside you, slowly */if(pod&&!calm){fold(A,j);A[j+OVER]=TAU;}}else A[j+MODE]=A[j+DONE]<2?LOOP:BESIDE;}
   if(!loop&&w.w==='spins'&&!calm&&SEA.bubbles&&dt>0){/* it blows bubbles as it spins */const n=Math.floor(s*7);if(n!==Math.floor((s-dt)*7))SEA.bubbles(x+Math.sin(A[j+YAW])*r*.8,y,z+Math.cos(A[j+YAW])*r*.8,2);}W[3]=6;W[5]=9;}
  else{const upside=w.w==='spins'&&fast<2,time=pod?3.6:upside?2:2.6,run=fast>2?Math.max(time,5.5):time;let e=side;/* running along with you it changes over once, before you */if(fast>2){const u=clamp((s-run*.45)/1.5,0,1);e=side*Math.cos(u*Math.PI);}
   if(mode===NUDGE){along=.25;across=side*(r*.98+reach*.36+.12);still=1;W[4]=1;W[5]=7;if(SEA.nudge&&A[j+DONE]%2===0&&s>.45&&d<r+reach*.5+.9){A[j+DONE]+=1;SEA.nudge(-fx*side,-fz*side);}if(s>.95){A[j+MODE]=BACK;A[j+SINCE]=t;}}
   else{along=(upside?2.5+big:1.7+(pod?1.6:0))+(1-e*e)*2.2;across=upside?side*.35:e*(1.55+big*1.5+(pod?2.4:0));still=fast<1?1:0;if(still)W[4]=upside?1:3;if(upside)W[6]=Math.PI*Math.min(1,s*2.2)*Math.min(1,Math.max(0,(time-s)*3));else if(still)W[6]=-side*.35;W[5]=5;if(s>run){A[j+SINCE]=t;A[j+MODE]=!pod&&fast<2&&times<2&&!calm?NUDGE:BACK;}}
   W[3]=5;tx=0;tz=0;if(d>16&&s>1)A[j+MODE]=BACK;}
  const gx=hx+ex*along+fx*across-x,gz=hz+ez*along+fz*across-z,gl=Math.sqrt(gx*gx+gz*gz)||1,pull=Math.min(still?V:V*.9,gl*(still?2.4:2.2)),own=still?0:1;W[0]=gx/gl*pull+(ex*tx+fx*tz)*own+HERE[3];W[2]=gz/gl*pull+(ez*tx+fz*tz)*own+HERE[5];W[1]=clamp((hy+.12-y)*1.7,-1.5,1.5);/* it keeps up as fast as it can and no faster: whoever rushes off leaves it behind */const g=Math.sqrt(W[0]*W[0]+W[2]*W[2]),max=w.v*1.35;if(g>max){W[0]*=max/g;W[2]*=max/g;}if(still&&gl<.8)amp=.5;}
 else{/* back to its place: its own mind swims on, it swims after it */const ox=P[0]-x,oy=P[1]-y,oz=P[2]-z,o=Math.sqrt(ox*ox+oy*oy+oz*oz),home=Math.max(.7,w.v*(w.t==='play'?.75:.42))*(1+.12*s),v=Math.min(home,o*1.7+.12);W[0]=ux+(o>1e-4?ox/o*v:0);W[1]=uy+(o>1e-4?oy/o*v:0);W[2]=uz+(o>1e-4?oz/o*v:0);W[3]=o<1.5?14:4;W[5]=4;amp=.6;
  if(o<.07&&s>.2){/* there: the rest is taken by the soft spring of the bump (kit.ts) */const R=K.row,q=k*(R.length/K.n);R[q]-=ox;R[q+1]-=oy;R[q+2]-=oz;A[j+MODE]=0;A[j+AMP]=0;return;}}
 if(COMES.K===K&&COMES.k===k&&w.t==='play'&&t-COMES.t<.2&&t>=COMES.t){/* there comes the ball: it swims to meet it */const a=COMES.x-x,b=COMES.y-y,c=COMES.z-z,l=Math.sqrt(a*a+b*b+c*c)||1;if(l<12){W[0]=a/l*V;W[1]=b/l*V*.8;W[2]=c/l*V;W[3]=7;W[4]=0;W[5]=9;W[6]=0;W[7]=9;amp=1.1;level=false;}}
 // you are not in its way: it goes round you (its nose may touch you)
 if(mode!==NUDGE){const keep=reach*.72+r*.42+.35;if(d<keep){const q=(keep-d)*3.2;W[0]+=dx/d*q;W[1]+=dy/d*q*(level?.1:.5);W[2]+=dz/d*q;}}
 const q=1-Math.exp(-dt*W[3]);let vx=A[j+VX]+(W[0]-A[j+VX])*q,vy=A[j+VY]+(W[1]-A[j+VY])*q,vz=A[j+VZ]+(W[2]-A[j+VZ])*q;x+=vx*dt;y+=vy*dt;z+=vz*dt;
 // stones, floor, surface, the Current
 let soft=1;if(mode===BACK){/* its own place may lie close to a stone */const a=P[0]-x,b=P[1]-y,c=P[2]-z;soft=clamp(Math.sqrt(a*a+b*b+c*c)-.5,0,1);}const n=soft>0?A[j+STONES]:0,R=K.stones;for(let i=0;i<n;i++){const p=k*KEEP*4+i*4,a=x-R[p],b=y-R[p+1],c=z-R[p+2],m=R[p+3]+Math.min(1.1,r*.32)+.14,e=a*a+b*b+c*c;if(e>=m*m||e<1e-6)continue;const l=Math.sqrt(e),o=(m-l)*Math.min(1,dt*12)*soft,nx=a/l,ny=b/l,nz=c/l,into=vx*nx+vy*ny+vz*nz;x+=nx*o;y+=ny*o;z+=nz*o;if(into<0){vx-=nx*into;vy-=ny*into;vz-=nz*into;}if(mode===FLEE){/* and on along it */A[j+DX]+=nx*dt*5;A[j+DZ]+=nz*dt*5;const h=Math.sqrt(A[j+DX]*A[j+DX]+A[j+DZ]*A[j+DZ])||1;A[j+DX]/=h;A[j+DZ]/=h;}}
 if(SEA.floor){const a=x-A[j+FX],b=z-A[j+FZ];if(a*a+b*b>.04){A[j+FX]=x;A[j+FZ]=z;A[j+FY]=SEA.floor(x,z);}let low=A[j+FY]+Math.min(.9,r*.32)+.12;if(mode===BACK&&P[1]<low)low=P[1];/* (its own place may be lower: it rises from there, it does not shoot up) */if(y<low){y+=Math.min((low-y)*Math.min(1,dt*9),dt*2);if(vy<0)vy=0;}}
 const lid=-TOP-Math.min(.5,r*.2);if(y>lid&&P[1]<=lid+.05){y+=(lid-y)*Math.min(1,dt*9);if(vy>0)vy=0;}
 if(SEA.off&&mode!==BACK&&((A[j+SLOT]=(A[j+SLOT]+1)%4)===0)){const o=SEA.off(x,z);if(o<CLEAR){const a=SEA.off(x+.6,z)-o,b=SEA.off(x,z+.6)-o,l=Math.sqrt(a*a+b*b)||1,c=(CLEAR-o)*Math.min(1,dt*8);x+=a/l*c;z+=b/l*c;if(mode===FLEE){A[j+DX]=a/l;A[j+DZ]=b/l;}}}
 A[j+X]=x;A[j+Y]=y;A[j+Z]=z;A[j+VX]=vx;A[j+VY]=vy;A[j+VZ]=vz;const v=Math.sqrt(vx*vx+vz*vz),speed=Math.sqrt(v*v+vy*vy);A[j+GONE]+=speed*dt;
 // which way it looks, how it leans
 const to=W[4]===1?Math.atan2(-dx,-dz):W[4]===2?Math.atan2(-dx,-dz)+side*1.5:W[4]===3?Math.atan2(A[j+EX],A[j+EZ]):v>.12?Math.atan2(vx,vz):A[j+YAW],off=wrap(to-A[j+YAW]),most=dt*(w.w==='dart'||w.w==='zigzag'||w.w==='race'||w.w==='hide'?11:3.6)/(.35+r*.6)/* a long one cannot whip round: its tail would sweep through you */,turn=clamp(off*(1-Math.exp(-dt*W[5])),-most,most);A[j+YAW]=wrap(A[j+YAW]+turn);
 const lean=W[4]?0:clamp(-off*.8,-.75,.75)*(w.hangs?0:1),k5=1-Math.exp(-dt*5),nose=W[7]<5?W[7]:W[4]===1?-clamp(Math.atan2(hy-y,flat),-.6,.6):level?-clamp(vy*.12,-.3,.3):-clamp(Math.atan2(vy,Math.max(v,.35))*.9,-.95,.95);A[j+ROLL]+=(lean+W[6]-A[j+ROLL])*k5;A[j+PITCH]+=(nose-A[j+PITCH])*(1-Math.exp(-dt*(w.w==='dart'||w.w==='hide'?10:4)));
 /* right over: so much is left to turn */if(A[j+OVER]>0&&dt>0){const o=Math.min(A[j+OVER],dt*(w.w==='pod'?2.6:w.w==='roll'?2.3:6.6));A[j+OVER]-=o;A[j+TURNED]+=o;if(A[j+OVER]<=0)A[j+TURNED]=0;}
 A[j+BEAT]=(A[j+BEAT]+w.beat*dt*Math.min(1.25,.2+.8*speed/w.v))%(TAU*840);A[j+AMP]=w.beat?Math.min(1.3,amp):0;
 // out: near its own place its own mind has more and more to say
 let m=1;if(mode===BACK){const a=P[0]-x,b=P[1]-y,c=P[2]-z;m=clamp((Math.sqrt(a*a+b*b+c*c)-.1)/1.7,0,1);m=m*m*(3-2*m);}
 P[0]=x;P[1]=y;P[2]=z;P[4]=P[4]+wrap(A[j+YAW]-P[4])*m;if(!w.hangs)P[3]+=(A[j+PITCH]-P[3])*m;P[5]+=(A[j+ROLL]-P[5])*m*(w.hangs?.3:1)-side*A[j+TURNED];}
/** The ball that is on its way to somebody: to whom (its knock, its row), where it is, since when nobody has said so (ballGame.ts writes it). Who likes to play goes for it. */
export const COMES={K:null as Knock|null,k:-1,x:0,y:0,z:0,t:-9};
/** Somebody is in its way: so far aside (PUSHED 0..2, m). */
export function pushed(K:Knock,k:number){const j=k*AROW;if(K.act[j+MODE]>WAIT){K.act[j+X]+=W[0];K.act[j+Y]+=W[1];K.act[j+Z]+=W[2];}}
/** Whether the k-th is acting, and what it is at (tests, pictures). */
export const acting=(K:Knock,k:number)=>K.act[k*AROW];
/** Where the tail and the wings are ahead of its own mind, for `show`. */
export function strokes(K:Knock,who:Int16Array,iA:Float32Array,count:number){for(let i=0;i<count;i++){const j=who[i]*AROW;if(j<0)continue;const b=K.act[j+BEAT],a=K.act[j+AMP];if(b!==0&&K.trait!.beat>0){iA[i*4]+=b;if(a>iA[i*4+1])iA[i*4+1]=a;}}}

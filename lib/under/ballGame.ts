/**
 * A pass to the animals of the sea, and one back (owner, Dec 26 2026: "add ability to shoot the ball at fish and have them react while swimming").
 *   lean     the shot goes where you look. Whom it is meant for (within 18 m, in a narrow cone, nothing solid between) it leans to, softly: that is the only sign, there is no cross and no word
 *   meet     once a picture, after the animals have moved and only while a ball is on its way: its way since the last picture against their bodies as they are drawn (bump.ts `sweep`). It never goes
 *            through anybody; it springs off by how heavy they are. The big shoals open round it and close (life/shoal.ts `gate`)
 *   answer   each does with it what its kind does (life/toss.ts): heads it, catches it, spits it out; so long the ball goes with it. What the animal does itself: bump.ts `knock`, act.ts, its own mind
 *   back     then it comes to you by itself, round the stones and over who is in the way, and can be passed again at once. Whatever happens, after a few seconds it is out of your pack again (ballPlay.ts)
 * Who has just had it rests for two seconds: then a ball only springs off. The same for the submarine's training balls: they come back before its nose and lie there, as ever.
 * Numbers in one array, nothing allocated while a ball flies.
 */
import {PASS} from './actions';
import type {BallPlace,Flying} from './ballPlay';
import type {Bumps} from './bump';
import type {Knock} from './life/kit';
import {COMES} from './life/act';
import {AT,gate,type ShoalMesh} from './life/shoal';
import {PLAIN,TOSS,type Toss} from './life/toss';
/** `far`: whom it may be meant for (m), `cone`: so far aside of where you look (rad, from the edge of its body). `help`: it may go so much harder than you meant if that is what reaches it. `turn`: it leans no quicker than this (rad/s). */
export const AIM={far:18,cone:.2,help:1.3,turn:2.8} as const;
/** Seconds the ball takes to where they hold it, at least (a long way along a body takes longer, RUN m/s); the longest way back; the same shoal answers again after so many; who takes it again while it rests keeps it only so long. */
export const TAKE=.22,RUN=5.5,LONGEST=5,AGAIN=2,ONE_TOUCH=.42;
/** No faster than this along a body (m/s); so near to a mouth or a shell it goes in (m). */
const QUICK=9,NEAR_IT=.5;
/** So fast it still is when it comes to somebody (m/s), at least. */
const ARRIVE=2.2,D=PASS.drag/PASS.quad;
/** How far a ball of this speed goes until it is that slow, and how fast it must be for so many metres: the same water as ballPlay.ts, worked out. */
export const reachOf=(v:number)=>Math.log((v+D)/(ARRIVE+D))/PASS.quad,speedFor=(m:number)=>(ARRIVE+D)*Math.exp(PASS.quad*m)-D,/** Seconds it needs for so many metres. */timeFor=(v:number,m:number)=>{const w=Math.max(1,(v+D)*Math.exp(-PASS.quad*m)-D);return v>w?Math.min(2.4,Math.log(v/(v+D)*(w+D)/w)/PASS.drag):0;};
/** Where a ball comes back to: you, or a place before the submarine's nose. */
export type Goal={x:number;y:number;z:number;vx:number;vy:number;vz:number};
export type GameHost={bumps:Bumps;/** The big shoals that are here. */shoals():readonly ShoalMesh[];place:BallPlace;time:{value:number};/** Less motion: no tricks, lower and straighter ways. */calm:boolean;
 /** The n-th ball has reached somebody: whom, how hard (0..1). */touch(kind:string,power:number,n:number):void;/** It is passed back now, from there. */pass(kind:string,x:number,y:number,z:number):void;/** Somebody has touched the n-th ball: its time begins again. `has`: it keeps it for a moment. */played(n:number,has:boolean):void;/** The n-th does not find its way back. */lost(n:number):void};
/** What a ball is at: nothing | on its way from you | an animal has it | it sprang off and goes its own way | it comes back. */
export const OFF=0,FLY=1,HELD=2,LOOSE=3,BACK=4;
/** Its numbers. */
const MODE=0,SINCE=1,X=2,Y=3,Z=4,/** Where they took it (the animal's own metres). */CX=5,CY=6,CZ=7,/** For whom it is meant: 0 nobody, 1 an animal, 2 a shoal; its row; the place on it. */MEANT=8,WHOM=9,ALONG=10,/** Where that was in the last picture, how fast it goes. */MX=11,MY=12,MZ=13,UX=14,UY=15,UZ=16,/** Whose row has it, to which side it curls, how fast it comes back, how near it came and when. */ROW=17,SIDE=18,FAST=19,NEAR=20,WHEN=21,/** Whom it touched last, and when. */LAST=22,TOLD=23,/** So much harder it may still go. */HELP=24,/** Seconds to where it is held; so long it stays there; how fast it still goes when it is caught (the animal's own metres). */TAKES=25,HOLD=26,RX=27,RY=28,RZ=29,N=30;
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v,ease=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);};
/** `n` balls: the first is your own. */
export function createBallGame(o:GameHost,n:number){
 const A=new Float64Array(n*N),holds:(Knock|null)[]=Array(n).fill(null),meant:(Knock|null)[]=Array(n).fill(null),was:(Knock|null)[]=Array(n).fill(null),ring:(ShoalMesh|null)[]=Array(n).fill(null),toss:Toss[]=Array(n).fill(PLAIN),kinds:string[]=Array(n).fill(''),last=new Float64Array(64).fill(-99),P=new Float64Array(3),from={x:0,y:0,z:0},q={x:0,y:0,z:0},bumps=o.bumps,place=o.place,time=o.time,HIT=bumps.HIT;let turn=1;
 /** Nothing solid on the straight way there (its last metre is its own). */
 const free=(x:number,y:number,z:number)=>{const dx=x-from.x,dy=y-from.y,dz=z-from.z,l=Math.sqrt(dx*dx+dy*dy+dz*dz);for(let m=.8;m<l-1;m+=.8){const k=m/l;q.x=from.x+dx*k;q.y=from.y+dy*k;q.z=from.z+dz*k;if(place.floor(q.x,q.z)-.1>q.y)return false;const a=q.x,b=q.y,c=q.z;place.near?.(a,c);place.push(q,.16);if(Math.abs(q.x-a)+Math.abs(q.y-b)+Math.abs(q.z-c)>.04)return false;}return true;};
 /** How far its way is off the way to x y z (rad; l long), and turned by so much of it. */
 const turnOf=(b:Flying,x:number,y:number,z:number,l:number,v:number)=>Math.acos(clamp((x*b.vx+y*b.vy+z*b.vz)/(l*v),-1,1)),bend=(b:Flying,x:number,y:number,z:number,l:number,off:number,by:number)=>{const v=Math.sqrt(b.vx*b.vx+b.vy*b.vy+b.vz*b.vz),s=Math.sin(off),e=Math.sin(off-by)/s,f=Math.sin(by)/s*v/l;b.vx=b.vx*e+x*f;b.vy=b.vy*e+y*f;b.vz=b.vz*e+z*f;};
 /** The way of its speed bends towards where the one it is meant for will be, softly; how fast it is does not change. */
 const lean=(i:number,b:Flying,to:Goal,dt:number)=>{const j=i*N,w=A[j+MEANT];if(w===0)return;const v=Math.sqrt(b.vx*b.vx+b.vy*b.vy+b.vz*b.vz);let p=P;if(w===1){if(!bumps.again(meant[i],A[j+WHOM])){A[j+MEANT]=0;return;}p=bumps.line(A[j+ALONG]);}else ring[i]!.place(A[j+ALONG],P);
  for(let k=0;k<3;k++){A[j+UX+k]+=(clamp((p[k]-A[j+MX+k])/dt,-9,9)-A[j+UX+k])*.4;A[j+MX+k]=p[k];}
  /* who likes to play comes for it, and one that would go by close to its skin it still gets */if(w===1){COMES.K=meant[i];COMES.k=A[j+WHOM];COMES.x=b.x;COMES.y=b.y;COMES.z=b.z;COMES.t=time.value;const g=TOSS[bumps.who]?.grab;if(g&&bumps.close(b,b.r+g)){const f=HIT[4]*(b.vx-A[j+UX])+HIT[5]*(b.vy-A[j+UY])+HIT[6]*(b.vz-A[j+UZ]);if(f>=0){for(let k=0;k<3;k++)HIT[7+k]=A[j+UX+k];met(i,b,to,true);return;}}}
  let x=p[0]-b.x,y=p[1]-b.y,z=p[2]-b.z;const d=Math.sqrt(x*x+y*y+z*z)||1;if(v<ARRIVE*.8||(x*b.vx+y*b.vy+z*b.vz)<.35*d*v){A[j+MEANT]=0;return;}
  /* to where it will be by then */const go=timeFor(v,d);x+=A[j+UX]*go*.9;y+=A[j+UY]*go*.9;z+=A[j+UZ]*go*.9;const l=Math.sqrt(x*x+y*y+z*z)||1,off=turnOf(b,x,y,z,l,v);
  /* now that it knows how that one swims: as hard as it takes to get there */if(A[j+HELP]>1&&time.value-A[j+SINCE]>.07){const k=clamp(speedFor(l)/v,1,A[j+HELP]);A[j+HELP]=1;b.vx*=k;b.vy*=k;b.vz*=k;}
  if(off>2e-3)bend(b,x,y,z,l,off,Math.min(off,dt*Math.min(AIM.turn,Math.max(.7,1.7*off/Math.max(.05,go)))));};
 /** Back to you from here on: `lift` = with what its kind gives it. */
 const back=(i:number,b:Flying,to:Goal,lift:boolean)=>{const j=i*N,T=toss[i],x=to.x-b.x,y=to.y-b.y,z=to.z-b.z,d=Math.sqrt(x*x+y*y+z*z)||1,f=Math.sqrt(x*x+z*z)||1;A[j]=BACK;A[j+SINCE]=A[j+WHEN]=time.value;A[j+NEAR]=d;A[j+FAST]=Math.max(T.v,d/2);o.played(i,false);
  if(lift){const v=T.v*.6,s=o.calm?0:(T.side??0)*A[j+SIDE];b.vx=x/d*v+z/f*s;b.vy=y/d*v+T.up*(o.calm?.45:1);b.vz=z/d*v-x/f*s;o.pass(kinds[i],b.x,b.y,b.z);}};
 /** On its way back somebody is in its way: along it, and over it. */
 const slide=(i:number,b:Flying,to:Goal,into:number,nx:number,ny:number,nz:number)=>{b.vx-=nx*into*1.08;b.vy-=ny*into*1.08;b.vz-=nz*into*1.08;if(A[i*N]===BACK&&(to.x-b.x)*nx+(to.y-b.y)*ny+(to.z-b.z)*nz<0)b.vy=Math.min(4,b.vy+1.1);};
 /** Somebody was in its way, `sweep` says who and where. */
 const met=(i:number,b:Flying,to:Goal,caught=false)=>{const j=i*N,s=HIT[0],nx=HIT[4],ny=HIT[5],nz=HIT[6],m=HIT[10],first=A[j]===FLY;
  const ux=b.vx-HIT[7],uy=b.vy-HIT[8],uz=b.vz-HIT[9],v=Math.sqrt(ux*ux+uy*uy+uz*uz)||1,into=ux*nx+uy*ny+uz*nz,t=time.value,K=bumps.whose,row=bumps.rowOf;
  /* there it stops, just outside the skin; one that was in touch already, and leaves, goes on */if(s>0||into<0){b.x=A[j+X]+(b.x-A[j+X])*s+nx*.012;b.y=A[j+Y]+(b.y-A[j+Y])*s+ny*.012;b.z=A[j+Z]+(b.z-A[j+Z])*s+nz*.012;}/* (a hammer has a head and a body: out of the one, not into the other) */for(let k=0;k<4&&bumps.out(b,b.r);k++);if(first&&into>=-.05&&!caught)return;
  /* the same one is not pushed again in every picture it rolls along it */const same=was[i]===K&&A[j+LAST]===row&&t-A[j+TOLD]<.5;was[i]=K;A[j+LAST]=row;A[j+TOLD]=t;if(same&&!first){if(into<0)slide(i,b,to,into,nx,ny,nz);return;}
  const kind=bumps.who,own=TOSS[kind]??PLAIN,hard=first?.36+.64*Math.min(1,v/22):.3;bumps.knock('ball',ux/v-nx,uy/v-ny,uz/v-nz,hard,first&&own.at?own.hold:0);const did=bumps.answered;if(did)o.touch(kind,hard,i);
  if(!first){if(into<0)slide(i,b,to,into,nx,ny,nz);return;}
  const has=!!own.at&&(did||!!own.grab),T=toss[i]=did||has?own:PLAIN,e=T.e??.45;COMES.K=null;kinds[i]=kind;A[j+SINCE]=t;A[j+SIDE]=turn=-turn;o.played(i,has);
  /* it springs off: all of what drove it in, and more the springier and the heavier they are */if(into<0){const g=-into*Math.max((1+e)*m/(m+.35),1+.5*e);b.vx+=nx*g;b.vy+=ny*g;b.vz+=nz*g;}
  if(T.at&&has){A[j]=HELD;holds[i]=K;A[j+ROW]=row;const h=A[j+HOLD]=did?T.hold!:ONE_TOUCH,c=bumps.local(b.x,b.y,b.z);A[j+CX]=c[0];A[j+CY]=c[1];A[j+CZ]=c[2];if(caught){/* its own speed runs out while it is taken along */const k=Math.min(1,4.5/v),l=bumps.local(b.x+ux*k,b.y+uy*k,b.z+uz*k);A[j+RX]=l[0]-A[j+CX];A[j+RY]=l[1]-A[j+CY];A[j+RZ]=l[2]-A[j+CZ];}else A[j+RX]=A[j+RY]=A[j+RZ]=0;const p=bumps.spot(T.at[0],T.at[1],T.at[2]),x=p[0]-b.x,y=p[1]-b.y,z=p[2]-b.z,l_=Math.sqrt(x*x+y*y+z*z);/* a long way along it: it takes as long as it takes, it does not leave half way */A[j+TAKES]=clamp(l_/RUN,TAKE,Math.max(h*.8,l_*1.6/QUICK));A[j+HOLD]=Math.max(h,A[j+TAKES]+.07);b.vx=b.vy=b.vz=0;return;}
  A[j]=LOOSE;b.vy=Math.max(-.5,b.vy)+T.up*(o.calm?.45:1);const x=to.x-b.x,z=to.z-b.z,f=Math.sqrt(x*x+z*z)||1,a=o.calm?0:(T.side??0)*A[j+SIDE];b.vx+=z/f*a;b.vz-=x/f*a;};
 /** Through a shoal: it opens, a few light touches slow the ball. */
 const through=(i:number,b:Flying)=>{const j=i*N,l=o.shoals(),t=time.value;for(let k=0;k<l.length;k++){const s=l[k];if(!s.mesh.visible||!s.seek(b,0,0,0,2)||AT[3]>s.s.w+.3)continue;const first=A[j]===FLY;if(t-last[k]>AGAIN){last[k]=t;o.touch(s.s.kind,.5,i);}if(!first)return;toss[i]=TOSS[s.s.kind]??PLAIN;kinds[i]=s.s.kind;A[j]=LOOSE;A[j+SINCE]=t;A[j+SIDE]=turn=-turn;b.vx*=.6;b.vy=b.vy*.6+toss[i].up;b.vz*=.6;o.played(i,false);return;}};
 /** An animal has it: from where they met to where it holds a ball, there it stays, and off it goes. */
 const carry=(i:number,b:Flying,to:Goal,dt:number)=>{const j=i*N,T=toss[i],at=T.at!,hold=A[j+HOLD],s=time.value-A[j+SINCE];if(!bumps.again(holds[i],A[j+ROW])){holds[i]=null;back(i,b,to,true);return;}
  /* from where it is on it (that one has moved on since) a part of the rest of its way, so that it is there in time. A long way goes over its shoulder, between the fins, never through it and never at a jump */
  const take=A[j+TAKES],B=bumps.B,R=bumps.row,size=bumps.size,r=B[R+15],k=b.r*(1-(T.into??0))/size,gx=at[0],gy=at[1]+(T.top?k:0),gz=at[2]+(T.top?0:k),u=Math.max(0,1-s/take)*dt;let cx=A[j+CX]+A[j+RX]*u,cy=A[j+CY]+A[j+RY]*u,cz=A[j+CZ]+A[j+RZ]*u,x=gx-cx,y=gy-cy;const z=gz-cz,l=Math.sqrt(x*x+y*y+z*z)*size;
  let c=bumps.spot(cx,cy,cz);const X_=c[0],Y_=c[1],Z_=c[2];if(T.top){/* up over its edge first, never in under it */if(cy<gy*.7)y*=3.4;}else{const m=ease(Math.abs(z)*size/(.5+r*.5)),w=(r+b.r)/size,to_=cx>.02?1:cx<-.02?-1:A[j+SIDE];if(holds[i]!.way.floor){/* over its back and its claws */x=gx-cx;y=(gy+w*1.2*m-cy)*(1+2*m);}else{x=(gx+(to_*(B[R+13]/size+w*.78)-gx)*m-cx)*(1+2*m);y=(gy+(B[R+14]/size+w*.62-gy)*m-cy)*(1+2*m);}}
  const n_=Math.sqrt(x*x+y*y+z*z)||1e-6,e=ease((s-dt)/take),go=Math.min(1,Math.min(dt*QUICK,s>=take?l:l*(ease(s/take)-e)/(1-e))/size/n_);cx+=x*go;cy+=y*go;cz+=z*go;c=bumps.spot(cx,cy,cz);b.x=c[0];b.y=c[1];b.z=c[2];
  /* round what is in the way; close to its place it may press on the skin a little, into a mouth or a shell it goes */const skin=T.into?l>NEAR_IT&&s<take*.75?b.r:0:b.r*Math.min(1,.35+l*1.6);if(skin>0&&bumps.out(b,skin)){const p=b.x-X_,h=b.y-Y_,w=b.z-Z_,m=dt*1.6*QUICK/(Math.sqrt(p*p+h*h+w*w)||1);if(m<1){b.x=X_+p*m;b.y=Y_+h*m;b.z=Z_+w*m;}c=bumps.local(b.x,b.y,b.z);cx=c[0];cy=c[1];cz=c[2];}A[j+CX]=cx;A[j+CY]=cy;A[j+CZ]=cz;if(T.hops&&!o.calm&&s>take&&hold>=T.hold!)b.y+=T.hops[1]*Math.abs(Math.sin(Math.PI*T.hops[0]*(s-take)/(hold-take)));const low=place.floor(b.x,b.z)+b.r*.8;if(b.y<low)b.y=low;if(b.y>-.05)b.y=-.05;b.vx=b.vy=b.vz=0;if(!o.calm)b.turn+=dt*(s<take?12:T.hops?8:0);
  /* its time is up, or it has swum right up to you with it */const x_=b.x-to.x,y_=b.y-to.y,z_=b.z-to.z;if(s>=hold&&(l<.35||s>hold+.4)||s>take+.12&&x_*x_+y_*y_+z_*z_<1.44){holds[i]=null;back(i,b,to,true);}};
 /** It comes to you: first the way its kind sent it, then more and more straight to where you are. */
 const come=(i:number,b:Flying,to:Goal,dt:number)=>{const j=i*N,T=toss[i],t=time.value,s=t-A[j+SINCE],x=to.x-b.x,y=to.y-.1-b.y,z=to.z-b.z,d=Math.sqrt(x*x+y*y+z*z)||1;if(s>LONGEST){A[j]=OFF;o.lost(i);return;}
  const V=A[j+FAST]*(d<3?.55+.15*d:1),k=1-Math.exp(-dt*(1.1+8*ease(s/.9))),over=T.skip&&d>2.4;b.vx+=(x/d*V+to.vx*.85-b.vx)*k;b.vz+=(z/d*V+to.vz*.85-b.vz)*k;
  if(over){/* over the sand in little hops */b.vy-=4.6*dt;if(b.vy<.4&&b.y<place.floor(b.x,b.z)+b.r+.06)b.vy=o.calm?1:2;}else b.vy+=(y/d*V+to.vy*.85-b.vy)*k;
  /* it gets no nearer: something is in the way, up and over it */if(d<A[j+NEAR]-.3){A[j+NEAR]=d;A[j+WHEN]=t;}else if(t-A[j+WHEN]>.6){A[j+WHEN]=t;b.vy+=3;}};
 return{/** What the i-th ball is at (tests, pictures), with whom. */at:(i:number)=>A[i*N],whom:(i:number)=>kinds[i],/** For whom it is meant: 0 nobody, 1 an animal, 2 a shoal. */meant:(i:number)=>A[i*N+MEANT],
  /** A ball sets off, with the speed it has: is it meant for somebody the way you look (yaw, pitch), seen from `eye` (yours: one right before you is aside of the ball at your feet)? `aim` = false: it is for something else, it leans to nobody. */
  shoot(i:number,b:Flying,yaw:number,pitch:number,aim=true,eye:{x:number;y:number;z:number}=b){const j=i*N,c=Math.cos(pitch),dx=Math.sin(yaw)*c,dy=Math.sin(pitch),dz=Math.cos(yaw)*c,v=Math.sqrt(b.vx*b.vx+b.vy*b.vy+b.vz*b.vz);A.fill(0,j,j+N);holds[i]=meant[i]=was[i]=ring[i]=null;toss[i]=PLAIN;kinds[i]='';A[j]=FLY;A[j+SINCE]=time.value;A[j+X]=from.x=b.x;A[j+Y]=from.y=b.y;A[j+Z]=from.z=b.z;if(!aim)return false;
   const far=Math.min(AIM.far,reachOf(v*AIM.help));let best=1e9;if(bumps.seek(eye.x,eye.y,eye.z,dx,dy,dz,far,AIM.cone,free)){best=HIT[0];A[j+MEANT]=1;meant[i]=bumps.whose;A[j+WHOM]=bumps.rowOf;A[j+ALONG]=bumps.along;for(let k=0;k<3;k++)A[j+MX+k]=HIT[1+k];}
   for(const s of o.shoals()){if(!s.mesh.visible||!s.seek(eye,dx,dy,dz,far))continue;const aside=Math.max(0,AT[4]-Math.atan(s.s.w/AT[3])),w=Math.max(.1,AT[3]-s.s.w)*(1+1.6*aside/AIM.cone);if(aside>AIM.cone||w>=best||!free(AT[0],AT[1],AT[2]))continue;best=w;A[j+MEANT]=2;ring[i]=s;A[j+ALONG]=AT[5];for(let k=0;k<3;k++)A[j+MX+k]=AT[k];}
   if(A[j+MEANT]===0)return false;const x=A[j+MX]-b.x,y=A[j+MY]-b.y,z=A[j+MZ]-b.z,l=Math.sqrt(x*x+y*y+z*z)||1,k=clamp(speedFor(l)/(v||1),1,AIM.help),off=turnOf(b,x,y,z,l,v||1);A[j+HELP]=AIM.help/k;/* one that is close: it cannot bend that quickly on the way, so it sets off a little that way already */const over=off-.5*AIM.turn*timeFor(v*k,l);if(over>2e-3&&off<1.5)bend(b,x,y,z,l,off,over);b.vx*=k;b.vy*=k;b.vz*=k;return true;},
  /** Once a picture for each ball that is on its way, after the animals have moved (bump.ts `settle`): writes where it is and how fast it goes on. */
  step(i:number,b:Flying,to:Goal,dt:number){const j=i*N;if(A[j]===OFF||!(dt>0))return;if(A[j]===HELD)carry(i,b,to,dt);else{/* it comes out of a mouth or a shell: that one is not in its way */if(bumps.sweep(b.r,A[j+X],A[j+Y],A[j+Z],b.x,b.y,b.z)&&!(A[j]===BACK&&toss[i].into&&time.value-A[j+SINCE]<.5&&bumps.whose===was[i]&&bumps.rowOf===A[j+LAST]))met(i,b,to);else through(i,b);const m=A[j];if(m===FLY)lean(i,b,to,dt);else if(m===LOOSE){if(time.value-A[j+SINCE]>=(toss[i].wait??.5))back(i,b,to,false);}else if(m===BACK)come(i,b,to,dt);}
   A[j+X]=b.x;A[j+Y]=b.y;A[j+Z]=b.z;},
  /** It is at your feet, in your pack, or it lies: nothing more to do. */
  stop(i:number){A[i*N]=OFF;holds[i]=meant[i]=ring[i]=null;COMES.K=null;},
  /** The shoals make way for the ball that flies now, if one does. */
  gate(b:Flying|null,dt:number){gate(b,dt);}};}
export type BallGame=ReturnType<typeof createBallGame>;

/**
 * The animals are soft and solid (owner, Dec 26 2026: "when running into sea creatures, make sure we bump off of them and there is a reaction from them").
 *   body     every kind has one simple body: a rounded plate, line or ball, in the metres of its own still shape, so it grows with the size it is drawn in
 *   contact  ONE step for all of them and for all ways to travel (swimmer, jetpack, racer, submarine): in each small step of yours (swim.ts, drive.ts) you are eased out of who is
 *            in the way; then the walls, the floor and the water line have their say; whoever still touches you gives way, and that is the animal, never you
 *   weight   what is heavier than you moves you, what is lighter is moved
 *   answer   the blow goes into the row of its herd (life/kit.ts, `Knock`): `place` shoves and rocks it, its own mind reads `hit` and does what its kind does
 * Kind to children: nobody is hurt or afraid for long, nobody hunts, nothing is lost. No three.js objects and nothing allocated while you swim: numbers lie in B, YOU and N.
 */
import type {Object3D} from 'three';
import {ROW,type Bumped,type Knock,type Shake} from './life/kit';
import {MEET,type SwimState} from './swim';
/** Half sizes of the core along its nose, its side and up; `r` = the round skin over it; its middle over and before the point it is placed by; `m` = how heavy, a swimmer is 1. `thin`: too small to feel: it answers, you swim on. */
export type Body={r:number;/** How thick the tail end is, 1 = like the rest. */tail?:number;l?:number;w?:number;h?:number;y?:number;z?:number;m:number;thin?:true};
type Kind=Body&Partial<Shake>&{/** What it leaves behind when it is bumped into. */cloud?:'ink'|'sand'};
/** By the names the cast, the giants and the reef's friend go by. How each answers beyond this is in its own mind (life/*.ts). */
export const BODY:Readonly<Record<string,Kind>>={
 // they swim in the open. Playful ones turn right round, calm ones only lean and turn aside
 turtle:{r:.17,l:.36,w:.24,y:.05,m:1.8,last:2.3,rock:.5,veer:.35,nod:.12},dolphin:{r:.23,l:.84,tail:.35,m:3,last:1.5,spin:1,rock:.25,veer:.3},'sea-lion':{r:.18,l:.58,tail:.4,z:.06,m:1.6,last:1.5,spin:1,rock:.3,veer:.35},orca:{r:.24,l:.70,tail:.35,m:22,last:2.2,rock:.34,veer:.10,nod:.05},manatee:{r:.29,l:.60,tail:.5,m:7,last:2.4,rock:.42,veer:.14,nod:.07},
 'reef-shark':{r:.15,l:.68,tail:.3,m:1.7,last:1.6,rock:.45,veer:.75},hammerhead:{r:.15,l:.68,tail:.3,m:4.5,last:1.7,rock:.40,veer:.65},'tiger-shark':{r:.18,l:.68,tail:.3,m:8,last:1.9,rock:.36,veer:.5},sawfish:{r:.10,l:.76,tail:.5,w:.10,y:.02,z:-.05,m:5,last:1.9,rock:.38,veer:.45},
 eagle:{r:.13,l:.24,w:.64,y:.01,z:-.02,m:2.2,last:1.8,rock:.55,veer:.35,nod:.22},stingray:{cloud:'sand',r:.09,l:.28,w:.42,y:.05,m:1.6,last:1.6,rock:.22,floor:true},
 barracuda:{r:.06,l:.42,m:.5,last:1.1,rock:.7,veer:.7},sailfish:{r:.10,l:.60,m:1.8,last:1.5,rock:.5,veer:.4},tuna:{r:.13,l:.46,tail:.3,m:2.2,last:1.2,rock:.5,veer:.5},'flying-fish':{r:.06,l:.34,m:.15,last:1.1,rock:.9,veer:.6},grouper:{r:.18,l:.38,tail:.5,m:3.2,last:1.7,rock:.5,veer:.3,nod:.12},sunfish:{r:.16,l:.44,h:.42,m:7,last:2.4,rock:.55,veer:.12},oarfish:{r:.15,l:2.5,z:-.35,m:3,last:2.2,rock:.3,veer:.10,nod:.05},
 angel:{r:.07,l:.30,h:.16,m:.25,last:1.1,rock:.8,veer:.7},parrot:{r:.10,l:.36,m:.4,last:1.1,rock:.8,veer:.6},'blue-tang':{r:.08,l:.28,h:.12,m:.14,last:1.0,rock:.9,veer:.7},clown:{r:.12,l:.2,m:.05,last:1.6,rock:.8,thin:true},lantern:{r:.09,l:.3,m:.03,last:1.0,rock:.9,veer:.9,thin:true},
 // they hang in the water
 puffer:{r:.17,l:.05,m:.3,last:2.5,rock:1.15,veer:.5,nod:.7},lionfish:{r:.12,l:.12,h:.05,m:.25,last:1.9,rock:.6,veer:.35},angler:{r:.18,l:.14,m:1.4,last:1.7,rock:.45,nod:.25},boxfish:{r:.14,l:.14,m:.16,last:1.6,rock:1.0,veer:.8,nod:.4},trumpetfish:{r:.05,l:.52,z:.08,m:.25,last:1.5,rock:.5,veer:.35,nod:.35},'sea-dragon':{r:.08,l:.40,h:.05,m:.14,last:1.9,rock:.7,veer:.3,nod:.2},seahorse:{r:.09,h:.40,y:.52,m:.12,last:2.0,rock:.1,veer:.5,floor:true,bend:true},
 cuttlefish:{cloud:'ink',r:.10,l:.26,m:.4,last:1.8,rock:.4,veer:.25},nautilus:{r:.20,y:-.09,z:.06,m:.5,last:2.0,rock:.5,nod:.85},octopus:{cloud:'ink',r:.19,l:.10,y:.29,z:-.14,m:.4,last:2.2,rock:.2,soft:.16},'giant-squid':{cloud:'ink',r:.18,l:.85,z:.15,m:8,last:2.0,rock:.3,veer:.1},dumbo:{r:.32,h:.05,m:.5,last:2.1,rock:.35,nod:.3,soft:.16},jelly:{r:.40,w:.06,y:.13,m:.3,last:2.4,rock:.3,soft:.30},
 // they live on the floor
 crab:{cloud:'sand',r:.10,w:.12,y:.08,m:.3,last:1.7,rock:.3,floor:true},lobster:{cloud:'sand',r:.07,l:.20,y:.08,m:.3,last:1.5,rock:.2,floor:true},'hermit-crab':{cloud:'sand',r:.18,y:.20,z:-.06,m:.4,last:2.5,rock:.55,nod:.3,floor:true},'mantis-shrimp':{cloud:'sand',r:.08,l:.28,y:.11,m:.25,last:1.6,rock:.2,floor:true},'sea-slug':{cloud:'sand',r:.07,l:.28,y:.06,m:.3,last:2.2,rock:.15,floor:true},
 starfish:{cloud:'sand',r:.05,l:.07,w:.07,y:.03,m:1,last:2.3,floor:true,fixed:true,thin:true},'sea-urchin':{r:.27,y:.14,m:3,last:2.0,rock:.07,floor:true,fixed:true},'giant-clam':{r:.12,l:.20,w:.46,h:.16,y:.32,m:40,last:2.5,floor:true,fixed:true},moray:{r:.12,l:.30,y:.28,z:.36,m:2,last:2.2,floor:true,fixed:true},eel:{r:.05,h:.38,y:.42,m:.05,last:2.2,rock:.1,floor:true,fixed:true,thin:true},
 // the great ones (they swim along their own x), the pufferfish of the reef
 'whale-shark':{r:1.0,l:5.0,w:.25,tail:.35,m:90,last:2.5,rock:0},humpback:{r:1.05,l:5.3,y:-.15,z:.3,tail:.35,m:120,last:2.5,rock:0},manta:{r:.17,l:.50,w:1.45,m:14,last:2.2,rock:.42,nod:.05},friend:{r:.36,m:.4,last:2.4,rock:.9},
};
/** Who swims along its own x (the great ones' shapes come from the island); everybody else's nose is z. */
const ALONG_X:ReadonlySet<string>=new Set(['whale-shark','humpback','manta']);
/** Metres of soft skin: so deep you may press into each other. */
export const SKIN=.13;
/** Seconds until the same animal answers again. */
export const REST=2;
/** The hardest bounce (m/s), how much of your speed towards it comes back as one, how much of your own it takes; `again` = while the animal still rests. */
export const BOUNCE={most:6.5,least:.35,back:.75,take:1.1,again:.3} as const;
/** You: how long you lie (half, without the skin), how thick, how heavy. The racer lies across: wing tip to wing tip. */
export const YOU={swim:{l:.46,r:.37,m:1},jet:{l:.46,r:.40,m:1.15},manta:{l:.80,r:.80,m:2.8},sub:{l:0,r:1.1,m:6}} as const;
const NEAR=20,ST=27,COL=10,clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
/** A draw whose rows of places are read as they are. */
type One={kind:string;at:number;mesh:Object3D&{count?:number;instanceMatrix?:{array:ArrayLike<number>}};knock:Knock;who:Int16Array;/** Its nose is x. */x:boolean;/** Told lately (thin ones: the school speaks once). */said:number};
export type BumpHost={S:SwimState;/** The submarine: how far it is open. */H:{k:number;here:boolean};time:{value:number};/** Out of rocks and wrecks. */walls?(p:{x:number;y:number;z:number},r:number):void;/** Somebody was bumped into: who, how hard (0..1), where. */tell(kind:string,power:number,x:number,y:number,z:number):void;/** A cloud of ink or sand from its middle, thrown that way; how large (m), how much of it. */cloud?(kind:'ink'|'sand',x:number,y:number,z:number,wx:number,wy:number,wz:number,size:number,k:number):void;calm:boolean};
export function createBumps(o:BumpHost){
 const S=o.S,H=o.H,time=o.time,names=Object.keys(BODY),/** l w h r y z weight solid reach tail, a row a kind. */KINDS=new Float64Array(names.length*COL);
 names.forEach((k,i)=>{const b=BODY[k],l=b.l??0,w=b.w??0,h=b.h??0,y=b.y??0,z=b.z??0;KINDS.set([l,w,h,b.r,y,z,b.m,b.thin?0:1,b.r+Math.sqrt(l*l+w*w+h*h)+Math.sqrt(y*y+z*z),b.tail??1],i*COL);});
 const all:One[]=[],/** The near ones. 0..2 middle | 3..5 side, 6..8 up, 9..11 nose (unit) | 12 l, 13 w, 14 h, 15 r (m) | 16 weight | 17..19 its speed | 20 how far it reaches | 21 its row | 22 solid | 23 its place in `all` | 24 where its numbers begin in the draw | 25 the walls held you in it | 26 its tail end */B=new Float64Array(NEAR*ST),KN:(Knock|null)[]=new Array(NEAR).fill(null),
 /** You. 0..2 half your length (as a way), 3 r, 4 weight, 5 how far you reach, 6..8 which way you face. */Y=new Float64Array(9),/** 0..2 asked for; 3..5 the way from it to you, 6 how far from its skin; 7..9 which way it gives way. */N=new Float64Array(10),q={x:0,y:0,z:0};
 let n=0,lastTold=-9;
 /** Your shape now: long when you swim, upright while you hang still, wide on the racer, round in the submarine. */
 const you=()=>{const G=S.wing,k=H.here?clamp(H.k/.6,0,1):0,J=S.jet,f=clamp(Math.max(S.effort*1.8,J,G),0,1)*clamp(S.under*1.4,0,1),p=S.pitch+(1.45-S.pitch)*(1-f),c=Math.cos(p),a=YOU.swim.l*(1-G)*(1-k),b=YOU.manta.l*G*(1-k),s=Math.sin(S.yaw),d=Math.cos(S.yaw),C=Math.cos(S.pitch);
  Y[0]=s*c*a-d*b;Y[1]=Math.sin(p)*a;Y[2]=d*c*a+s*b;const r=YOU.swim.r+(YOU.jet.r-YOU.swim.r)*J,m=YOU.swim.m+(YOU.jet.m-YOU.swim.m)*J,R=r+(YOU.manta.r-r)*G,M=m+(YOU.manta.m-m)*G;Y[3]=R+(YOU.sub.r-R)*k;Y[4]=M+(YOU.sub.m-M)*k;Y[5]=Y[3]+Math.sqrt(Y[0]*Y[0]+Y[1]*Y[1]+Y[2]*Y[2]);
  Y[6]=s*C;Y[7]=Math.sin(S.pitch);Y[8]=d*C;};
 /** From the core of the j-th to you, your middle at N[0..2]: the way in 3..5 (unit), how far in 6. Both are convex: a few looks to and fro are enough. */
 const between=(j:number)=>{const b=j*ST,hx=Y[0],hy=Y[1],hz=Y[2],hh=hx*hx+hy*hy+hz*hz,px=N[0]-B[b],py=N[1]-B[b+1],pz=N[2]-B[b+2],l=B[b+12],w=B[b+13],h=B[b+14];let s=0,dx=0,dy=0,dz=0,A=0;
  for(let i=0;i<4;i++){const x=px+hx*s,y=py+hy*s,z=pz+hz*s;let a=x*B[b+9]+y*B[b+10]+z*B[b+11],e=x*B[b+3]+y*B[b+4]+z*B[b+5],f=x*B[b+6]+y*B[b+7]+z*B[b+8];a=a<-l?-l:a>l?l:a;e=e<-w?-w:e>w?w:e;f=f<-h?-h:f>h?h:f;A=a;
   const cx=B[b+9]*a+B[b+3]*e+B[b+6]*f,cy=B[b+10]*a+B[b+4]*e+B[b+7]*f,cz=B[b+11]*a+B[b+5]*e+B[b+8]*f;if(hh>1e-6){s=((cx-px)*hx+(cy-py)*hy+(cz-pz)*hz)/hh;s=s<-1?-1:s>1?1:s;}dx=px+hx*s-cx;dy=py+hy*s-cy;dz=pz+hz*s-cz;}
  const d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d>1e-3){N[3]=dx/d;N[4]=dy/d;N[5]=dz/d;}else{/* through its middle: back the way you came */N[3]=-Y[6];N[4]=-Y[7];N[5]=-Y[8];}N[6]=d-B[b+15]*(A<0&&l>0?1+(1-B[b+26])*A/l:1);};
 /** The j-th begins to move, if it does not yet. */
 const stir=(j:number)=>{const K=KN[j]!,r=B[j*ST+21],i=r/ROW;if(!K.live[i]){K.live[i]=1;K.row[r+10]=time.value;}};
 /** Which way it gives way: off to the side of your path, not for metres before your nose. `v` = where you are going (MEET 1..3); standing still: straight away from you. */
 const yields=(j:number,moving:boolean)=>{const b=j*ST;let x=-N[3],y=KN[j]!.way.floor?0:-N[4],z=-N[5];const l=moving?Math.sqrt(MEET[1]*MEET[1]+MEET[2]*MEET[2]+MEET[3]*MEET[3]):0;
  if(l>.6){const hx=MEET[1]/l,hy=MEET[2]/l,hz=MEET[3]/l,d=x*hx+y*hy+z*hz;if(d>0){const k=d*.72;x-=hx*k;y-=hy*k;z-=hz*k;const px=x-hx*(d-k),pz=z-hz*(d-k),q=Math.sqrt(px*px+pz*pz);if(q<.45){/* nearly head on: to the side it leans to already */const e=(q>.02?px*hz-pz*hx:B[b+9]*hz-B[b+11]*hx)<0?-1:1,s=.45-q;x+=hz*e*s;z-=hx*e*s;}}}
  const m=Math.sqrt(x*x+y*y+z*z)||1;N[7]=x/m;N[8]=y/m;N[9]=z/m;};
 /** It is moved by so much (m) away from you, the way of N[7..9]; what stands on the floor stays on it. */
 const away=new Float64Array(1),shove=(j:number)=>{const b=j*ST,K=KN[j]!,r=B[b+21],R=K.row,g=away[0];if(K.way.fixed)return;stir(j);for(let i=0;i<3;i++){const v=N[7+i]*g;R[r+i]+=v;B[b+i]+=v;}};
 /** A blow, at N[3..5], `away` = how fast you came together. */
 const strike=(j:number)=>{const b=j*ST,c=away[0],K=KN[j]!,r=B[b+21],R=K.row,t=time.value,again=t-R[r+6]<REST,w=B[b+22]?B[b+16]/(B[b+16]+Y[4]):0,nx=N[3],ny=N[4],nz=N[5];
  if(!o.calm&&w>0){const k=Math.min(BOUNCE.most,BOUNCE.least+c*BOUNCE.back)*w*(again?BOUNCE.again:1);S.kx+=nx*k;S.ky+=ny*k*.7;S.kz+=nz*k;}
  const g=Math.min(6.5,c*1.5+.5)*(1-w)*(again?.4:1)*(B[b+22]?1:.4);R[r+3]+=N[7]*g;R[r+4]+=N[8]*g*.7;R[r+5]+=N[9]*g;stir(j);if(again)return;
  const p=Math.min(1,.22+(c-.25)/6.5);R[r+6]=t;R[r+7]=p;R[r+8]=-(nx*B[b+3]+ny*B[b+4]+nz*B[b+5]);R[r+9]=-(nx*B[b+9]+ny*B[b+10]+nz*B[b+11]);R[r+12]=-nx;R[r+13]=-ny;R[r+14]=-nz;K.news[r/ROW]=1;
  const A=all[B[b+23]];if(t-lastTold>.3&&(B[b+22]||t-A.said>REST)){lastTold=A.said=t;const e=N[6];o.tell(A.kind,p,N[0]-nx*e,N[1]-ny*e,N[2]-nz*e);const q=BODY[A.kind].cloud;/* ink stays where it was, sand comes up from under it */if(q&&o.cloud){const s=B[b+20]*(q==='ink'?.62:.70);o.cloud(q,B[b],q==='ink'?B[b+1]:B[b+1]-B[b+15]*.6,B[b+2],nx*.7,q==='ink'?ny*.4:0,nz*.7,s,p);}}};
 /** Where it is drawn: moved like its numbers, so that this very picture is right. */
 const draw=(j:number,x:number,y:number,z:number)=>{const b=j*ST,e=all[B[b+23]].mesh,many=e.instanceMatrix,M=(many?many.array:(e as Object3D).matrix.elements) as unknown as number[],i=B[b+24];M[i+12]+=B[b]-x;M[i+13]+=B[b+1]-y;M[i+14]+=B[b+2]-z;};
 return{all,/** The near ones and you, as numbers (tests, the wakes). */B,ST,Y,get near(){return n;},
  /** A herd (or a great one) is here from now on: every draw of it that can be bumped into. */
  join(kind:string,root:Object3D){const at=names.indexOf(kind);if(at<0)return;const b=BODY[kind];root.traverse(m=>{const e=m as unknown as Bumped;if(!e.knock||all.some(a=>a.mesh===m))return;Object.assign(e.knock.way,{last:b.last??1.4,spin:b.spin??0,rock:b.rock??0,veer:b.veer??0,nod:b.nod??0,soft:b.soft??0,floor:!!b.floor,fixed:!!b.fixed,bend:!!b.bend});e.knock.calm=o.calm;all.push({kind,at,mesh:e as unknown as One['mesh'],knock:e.knock,who:e.who,x:ALONG_X.has(kind),said:-9});});},
  leave(root:Object3D){n=0;for(let i=all.length-1;i>=0;i--){let p:Object3D|null=all[i].mesh;while(p&&p!==root)p=p.parent;if(p)all.splice(i,1);}},
  /** Who is near, from the places they are drawn at: once a picture, after they have moved. `settle` comes next. */
  look(on=true){n=0;if(!on)return;you();const t=time.value,x=S.x,y=S.y,z=S.z,reach=Y[5]+1.9;
   for(let a=0;a<all.length;a++){const e=all[a],m=e.mesh;if(!m.visible)continue;const many=m.instanceMatrix,M=(many?many.array:(m as Object3D).matrix.elements) as ArrayLike<number>,c=many?m.count!:1,k=e.at*COL;
    for(let i=0;i<c&&n<NEAR;i++){const j=i*16,dx=M[j+12]-x,dy=M[j+13]-y,dz=M[j+14]-z,ss=M[j+8]*M[j+8]+M[j+9]*M[j+9]+M[j+10]*M[j+10];if(ss<.0025||e.who[i]<0)continue;const s=Math.sqrt(ss),far=KINDS[k+8]*s+reach;if(dx*dx+dy*dy+dz*dz>far*far)continue;
     const b=n*ST,r=e.who[i]*ROW,R=e.knock.row,/* its left side: x, or for those along x: -z */A=j+(e.x?8:0),C=j+(e.x?0:8),f=e.x?-1:1,u=Math.sqrt(M[A]*M[A]+M[A+1]*M[A+1]+M[A+2]*M[A+2])||1,v=Math.sqrt(M[j+4]*M[j+4]+M[j+5]*M[j+5]+M[j+6]*M[j+6])||1,w=Math.sqrt(M[C]*M[C]+M[C+1]*M[C+1]+M[C+2]*M[C+2])||1;
     for(let g=0;g<3;g++){B[b+3+g]=M[A+g]/u*f;B[b+6+g]=M[j+4+g]/v;B[b+9+g]=M[C+g]/w;}for(let g=0;g<3;g++)B[b+g]=M[j+12+g]+B[b+6+g]*KINDS[k+4]*s+B[b+9+g]*KINDS[k+5]*s+(e.knock.way.bend?R[r+g]:0);
     B[b+12]=KINDS[k]*s;B[b+13]=KINDS[k+1]*s;B[b+14]=KINDS[k+2]*s;B[b+15]=KINDS[k+3]*s;B[b+16]=KINDS[k+6];B[b+20]=KINDS[k+8]*s;B[b+21]=r;B[b+22]=KINDS[k+7];B[b+23]=a;B[b+24]=j;B[b+25]=0;B[b+26]=KINDS[k+9];KN[n]=e.knock;
     const old=t-R[r+18];for(let g=0;g<3;g++){const w_=old>0&&old<.2?(B[b+g]-R[r+15+g])/old:0;B[b+17+g]=w_>8?8:w_<-8?-8:w_;R[r+15+g]=B[b+g];}R[r+18]=t;n++;}}},
  /** They have moved: the light ones that came into you make room at once, in this picture; heavy ones ease you aside in your next step. And nobody is shoved into a rock. */
  settle(){N[0]=S.x;N[1]=S.y;N[2]=S.z;for(let j=0;j<n;j++){const b=j*ST,K=KN[j]!,r=B[b+21],R=K.row;if(!B[b+22]||K.way.fixed)continue;const x=B[b],y=B[b+1],z=B[b+2];between(j);const lack=Y[3]-N[6]-SKIN;if(lack>0){away[0]=lack*Y[4]/(Y[4]+B[b+16]);yields(j,false);shove(j);}
    if(o.walls&&K.live[r/ROW]&&R[r]*R[r]+R[r+1]*R[r+1]+R[r+2]*R[r+2]>.02){q.x=B[b];q.y=B[b+1];q.z=B[b+2];o.walls(q,B[b+15]*.9);/* the further it was shoved, the more a rock counts: on its own way it knows its rocks itself */const s=clamp((Math.sqrt(R[r]*R[r]+R[r+1]*R[r+1]+R[r+2]*R[r+2])-.12)*4,0,1)*.4,X=(q.x-B[b])*s,Y_=K.way.floor?0:(q.y-B[b+1])*s,Z=(q.z-B[b+2])*s;R[r]+=X;R[r+1]+=Y_;R[r+2]+=Z;B[b]+=X;B[b+1]+=Y_;B[b+2]+=Z;}
    if(B[b]!==x||B[b+1]!==y||B[b+2]!==z){draw(j,x,y,z);for(let g=0;g<3;g++)R[r+15+g]=B[b+g];}}},
  /** One small step of yours: out of whoever is in the way. Writes p, and MEET. */
  meet(p:{x:number;y:number;z:number}){if(!n)return;const dt=MEET[0],t=time.value,ease=1-Math.exp(-dt*14),slow=1-Math.exp(-dt*11);N[0]=p.x;N[1]=p.y;N[2]=p.z;
   for(let j=0;j<n;j++){const b=j*ST,x=N[0]-B[b],y=N[1]-B[b+1],z=N[2]-B[b+2],far=B[b+20]+Y[5];if(x*x+y*y+z*z>far*far)continue;between(j);const deep=Y[3]-N[6];if(deep<=0)continue;
    const K=KN[j]!,R=K.row,r=B[b+21],solid=B[b+22]>0,nx=N[3],ny=N[4],nz=N[5],w=!solid?0:K.way.fixed?1:B[b+16]/(B[b+16]+Y[4]),hard=deep>SKIN?deep-SKIN:0,k=hard+(deep-hard)*ease;
    if(solid){MEET[5]=1;N[0]+=nx*k*w;N[1]+=ny*k*(K.way.floor?1:w);N[2]+=nz*k*w;yields(j,true);if(w<1){const u=-(N[7]*nx+N[8]*ny+N[9]*nz);away[0]=k*(1-w)/(u>.5?u:.5);shove(j);}}else yields(j,true);
    const c=-((MEET[1]-B[b+17])*nx+(MEET[2]-B[b+18])*ny+(MEET[3]-B[b+19])*nz);const into=-(Y[6]*nx+Y[7]*ny+Y[8]*nz)*(solid?B[b+16]/(B[b+16]+Y[4]):0);let take=into*slow;/* what drives you into it runs out while you touch; a blow takes most of it at once */
    if(c>.25&&t-R[r+11]>.3){take=Math.min(.85,into*BOUNCE.take*(t-R[r+6]<REST?BOUNCE.again:Math.min(1,c/2)));away[0]=c;strike(j);}if(c>0&&solid&&take>MEET[4])MEET[4]=take;R[r+11]=t;}
   p.x=N[0];p.y=N[1];p.z=N[2];},
  /** After your whole step: whoever still holds you (the wall, the floor or the water line was stronger) gives way. */
  held(){if(!n)return;N[0]=S.x;N[1]=S.y;N[2]=S.z;for(let j=0;j<n;j++){const b=j*ST,K=KN[j]!;if(!B[b+22]||K.way.fixed)continue;between(j);const lack=Y[3]-N[6]-SKIN*1.15;if(lack<=0)continue;
    if(K.way.floor){/* off to the side it goes, never into the sand */const l=Math.sqrt(N[3]*N[3]+N[5]*N[5]);if(l<.25){const e=N[3]*B[b+3]+N[5]*B[b+5]<0?-1:1;N[3]=B[b+3]*e;N[5]=B[b+5]*e;}}
    B[b+25]=1;away[0]=lack<.16?lack:.16;yields(j,false);shove(j);}},
 };}
export type Bumps=ReturnType<typeof createBumps>;

/**
 * The body of everybody who swims (owner, Dec 27 2026: "The dolphins for example are swimming weird at times and need to swimming fluidly", "Also not just dolphins but all the other creatures").
 * A mind (its own, or act.ts once it was touched) only says where it wants to go. This is the last step before it is drawn, and the only one that moves it:
 *   goes along its nose      a push from the side (you, the lens, a partner, a stone) is steered, not slid
 *   changes softly           speed, heading, pitch and roll each have a quickest change, and the change itself comes on and goes off; from one state to the next there is no step
 *   turns with its body      how far its back bends and how it leans comes from the turn it is really making, not from the one its mind thinks of
 *   beats as it swims        one count of its strokes for its own mind and for act.ts: it never jumps, and is never quicker than such a tail can be
 * What is no swimming is not touched: the shove of a bump and its rocking come after this (kit.ts, `jolt`).
 * In pictures of any length the same: every gain is taken as g dt / (1 + g dt). Nothing is allocated: a row of numbers each.
 */
import type {Knock} from './kit';
export type Swims={/** How fast it goes when nothing hurries it (m/s): below a third of it, it may look elsewhere than it goes. */cruise:number;/** Quickest change of its speed (m/s²): with its tail, and by letting go. */push:number;brake?:number;/** Quickest turn (rad/s), and how eagerly it follows where it wants to go (1/s). */turn:number;quick?:number;
 /** Steepest way up or down (rad), and how quickly it gets there (rad/s). */climb?:number;nod?:number;/** So far it leans into a turn: rad for each rad/s, and at most. */lean:number;most?:number;/** Quickest roll about its nose (rad/s). */whirl?:number;/** So much of its speed may go sideways while it swims (a school keeps its places with it). */slip?:number;/** How firmly it keeps to its mind's way (1/s). */hold?:number;
 /** How much of its turn goes into its back (iB.x; its shape says what a turn of 1 rad/s looks like), and at most. */bend?:number;bent?:number;/** Quickest beat (rad/s). */beat?:number;/** Half its length (m; the herd says it). */r?:number;/** The hard round things near it (x, y, z, radius ...), and how far it keeps from them (m). */rocks?:readonly number[];wide?:number;/** y of the floor (the herd says it), and how low over it its middle may come (m). */floor?:(x:number,z:number)=>number;low?:number};
/** You and the lens, written once a picture (bump.ts): 0..2 where you are, 3..5 how fast you go (m/s), 6..8 the lens, 9 how far your body reaches (m), 10 where you look (yaw), 11 less motion, 12 how fast you swim by yourself, softly (a bounce is no swimming), 13 how far you (and your ride) reach before and behind, 14 to the sides (m). */
export const HERE=new Float64Array(15);
/** A row an animal. */
export const BROW=32;
export const X=0,Y=1,Z=2;
export const /** What of its way is not along its nose. */SLIP=4,/** When it was moved last. */TIME=16,/** Where its mind had it last. */MIND=17;
export const /** How fast it goes along its nose, and where its nose points. */GO_=3,NX=7,NZ=9;
const S=GO_,LX=4,LY=5,LZ=6,NY=8,YAW=10,TURN=11,PITCH=12,NOD=13,ROLL=14,SPIN=15,MX=17,MY=18,MZ=19,/** The roll it wanted last. */MR=20,/** The beat its mind counts, the one that is drawn, how strong. */Q=21,QD=22,AMP=23,/** Where it wanted to go last (yaw), and how quickly that turns. */TO=24,FF=25,ON=26,BEND=27,/** Where the floor was looked at last, and how high it is there. */FX=28,FZ=29,FY=30,FW=31;
const TAU=6.28318530718,wrap=(a:number)=>a-TAU*Math.round(a/TAU),clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
/** What it wants now: 0..2 its way (m/s), 3 where it looks while it hardly moves or is `free`, 4 its pitch (over 5: by its way, and so much more than 9 besides), 5 what it rolls besides its lean, 6 free: it may go any way, whichever way it looks, 7 how much harder than usual it pushes, 8 how much more quickly it turns, 9 no higher than this (m), 10 no lower, 11 so much of its speed it keeps while it still turns. */
export const GOAL=new Float64Array(12);
/** Seconds now, and since its last picture, for those below (a number handed over is wrapped up and thrown away, in every picture, for everybody). */
export const TICK=new Float64Array(2);
/** One picture of it, from GOAL into its row. */
export function swimOn(K:Knock,k:number){let wx=GOAL[0],wy=GOAL[1],wz=GOAL[2];const h=Math.sqrt(wx*wx+wz*wz),dt=TICK[1],B=K.body,j=k*BROW,w=K.swim!,g=GOAL,free=g[6]>0,G=(w.quick??3.2)*(g[8]>1?Math.sqrt(g[8]):1),most=w.turn*g[8];
 // which way: where it goes, or where it looks
 let yaw=B[j+YAW],turn=B[j+TURN],to=g[3],s=1;if(free)s=0;else{s=clamp(h/w.cruise*5-.5,0,1);if(s>0){const way=Math.atan2(wx,wz);to=s<1?to+wrap(way-to)*s:way;}}
 let ff=B[j+FF];const swing=clamp(wrap(to-B[j+TO])/dt,-most,most),k6=6*dt/(1+6*dt);ff+=((B[j+ON]>1?swing:0)-ff)*k6;B[j+FF]=ff;B[j+TO]=to;
 let off=wrap(to-yaw);/* right behind it: on round the way it is turning already (one question, always asked in full: a rare branch in here makes the engine drop its fast version of this for all animals, the first time one is taken; the same goes for all of this file) */if(Math.min(Math.abs(off)-2.2,Math.abs(turn)-.15,-off*turn)>0)off-=TAU*Math.sign(off);
 {const want=clamp(off*G+ff*.9,-most,most),e=G*2.6*dt,lim=most*G*1.35*dt;turn+=clamp((want-turn)*e/(1+e),-lim,lim);}yaw=wrap(yaw+turn*dt);
 // up and down: under the bright line and over the floor it levels out in one bow
 const go=B[j+S],nodMost=w.nod??1.1;let pitch=B[j+PITCH],nod=B[j+NOD],up=g[4];if(up>5){const more=up-9;const c=w.climb??.75;up=clamp(Math.atan2(wy,Math.max(h,w.cruise*.45)),-c,c);const bow=1.7*nodMost/Math.max(.5,go),a=g[9]-B[j+Y],b=B[j+Y]-g[10],hi=Math.sqrt(Math.max(0,a)*bow)+Math.min(0,a)*1.5,lo=-Math.sqrt(Math.max(0,b)*bow)-Math.min(0,b)*1.5;up=Math.max(lo,Math.min(hi,up))+more;}
 {const want=clamp((up-pitch)*3,-nodMost,nodMost),e=7.5*dt,lim=nodMost*5*dt;nod+=clamp((want-nod)*e/(1+e),-lim,lim);}pitch+=nod*dt;
 const cp=Math.cos(pitch),nx=Math.sin(yaw)*cp,ny=Math.sin(pitch),nz=Math.cos(yaw)*cp;let sp=go,lx=B[j+LX],ly=B[j+LY],lz=B[j+LZ];const along=wx*nx+wy*ny+wz*nz,push=w.push*g[7];
 if(free){/* any way, but it was not made for going sideways: slowly */const ax_=wx-along*nx,ay_=wy-along*ny,az_=wz-along*nz,l_=Math.sqrt(ax_*ax_+ay_*ay_+az_*az_),m_=Math.min(1,w.cruise*.2/(l_+1e-6)),o_=Math.max(along,-w.cruise*.2);wx=o_*nx+ax_*m_;wy=o_*ny+ay_*m_;wz=o_*nz+az_*m_;const e=4.5*dt*(g[7]>1?g[7]:1),q=e/(1+e);let vx=sp*B[j+NX]+lx,vy=sp*B[j+NY]+ly,vz=sp*B[j+NZ]+lz,ax=(wx-vx)*q,ay=(wy-vy)*q,az=(wz-vz)*q;const a=Math.sqrt(ax*ax+ay*ay+az*az),m=Math.min(1,push*dt/(a+1e-9));ax*=m;ay*=m;az*=m;vx+=ax;vy+=ay;vz+=az;sp=vx*nx+vy*ny+vz*nz;/* and the water soon stops what still goes sideways */const d_=1/(1+3*dt);lx=(vx-sp*nx)*d_;ly=(vy-sp*ny)*d_;lz=(vz-sp*nz)*d_;}
 else{/* along its nose: its speed goes with it round the bend; while it still turns it swims on, slower */const all=Math.sqrt(h*h+wy*wy),want=Math.max(along,all*g[11]),e=4.5*dt*(g[7]>1?g[7]:1);sp+=clamp((want-sp)*e/(1+e),-(w.brake??w.push*.7)*g[7]*dt,push*dt);
  let ax=wx-along*nx,ay=wy-along*ny,az=wz-along*nz;const a=Math.sqrt(ax*ax+ay*ay+az*az),m=Math.min(1,((w.slip??.09)*Math.max(0,sp)+.05)/(a+1e-9));ax*=m;ay*=m;az*=m;const q=4*dt/(1+4*dt);lx+=(ax-lx)*q;ly+=(ay-ly)*q;lz+=(az-lz)*q;}
 /* the last of its way up or down dies away before the bright line and the floor (its pitch has levelled out already): never cut off */{const vy=sp*ny+ly,hi=Math.max(-.8,(g[9]-B[j+Y])*4.5),lo=Math.min(.9,(g[10]-B[j+Y])*4.5),A_=w.push*2.4*dt;ly+=clamp(Math.max(lo,Math.min(hi,vy))-vy,-A_,A_);}
 B[j+X]+=(sp*nx+lx)*dt;B[j+Y]+=(sp*ny+ly)*dt;B[j+Z]+=(sp*nz+lz)*dt;
 // it leans into the turn it makes; whole turns of its own keep their speed
 const /* (with less motion it leans half as far) */calm=HERE[11]>0?.5:1,lean=(w.most??.95)*calm,R=g[5]-(free?0:clamp(turn*w.lean*calm,-lean,lean)),rate=B[j+ON]>1?clamp(wrap(R-B[j+MR])/dt,-8,8):0;B[j+MR]=R;let spin=B[j+SPIN];{const e=11*dt;const most=w.whirl??7;spin+=clamp((clamp(rate+wrap(R-B[j+ROLL])*4.4,-most,most)-spin)*e/(1+e),-34*dt,34*dt);}
 B[j+S]=sp;B[j+LX]=lx;B[j+LY]=ly;B[j+LZ]=lz;B[j+NX]=nx;B[j+NY]=ny;B[j+NZ]=nz;B[j+YAW]=yaw;B[j+TURN]=turn;B[j+PITCH]=pitch;B[j+NOD]=nod;B[j+SPIN]=spin;B[j+ROLL]=wrap(B[j+ROLL]+spin*dt);B[j+ON]=2;
 const bent=w.bent??1.5;B[j+BEND]=clamp(turn*(w.bend??1),-bent,bent);}
/** Something it shall not swim into: 0..2 its middle, as seen from the animal, 3 how wide the ring round it is, 4 from how far off it begins to steer, 5 over 0: the nearest place of a line that it shall not cross either; 6 comes back: so fast at most while its nose still points into one (m/s), 7 how far it keeps from stones (m). */
export const RING=new Float64Array(8);
/** It steers past in time: would its way lead through that ring, it leads along its edge instead, on the side its nose is on already; the nearer, the more. */
function clear(K:Knock,k:number){const x=RING[0],y=RING[1],z=RING[2],far=RING[4],rr=RING[3]*RING[3]-y*y,dd=x*x+z*z;if(rr<=0||dd>far*far)return;const B=K.body,j=k*BROW,r=K.swim!.r??1,go=Math.max(0,B[j+S]),g=GOAL,D=Math.sqrt(dd)||1e-3,q=Math.sqrt(rr),ex=x/D,ez=z/D,nose=B[j+NX]*ez-B[j+NZ]*ex,fast=K.swim!.cruise*.4,on=g[0]*ex+g[2]*ez,off=g[0]*ez-g[2]*ex,v=Math.sqrt(on*on+off*off);RING[6]=Math.min(RING[6],B[j+NX]*ex+B[j+NZ]*ez>0&&D*Math.abs(nose)<q*.9?Math.max(fast,(D-q)*1.6+fast):99);if(v<.05)return;
 const inside=1.571+(1-D/q)*.9,before=1.571*(1-(D-q)/(r*.7+go*.5)),beside=Math.asin(Math.min(1,q/D)),half=D<q?inside:RING[5]>0?before:beside,a=Math.atan2(off,on);if(Math.abs(a)>=half)return;
 const /* a second before it gets there it is too late to change its mind about the side */late=Math.min(q+go+.3-D,Math.abs(nose)-.12)>0,e=(late||Math.abs(a)<.35?nose:a)<0?-half:half,t=a+(e-a)*Math.min(1,(far-D)/(r*.5+go*.45+.2)),c=Math.cos(t)*v,s=Math.sin(t)*v;g[0]=ex*c+ez*s;g[2]=ez*c-ex*s;}
/** No faster than the rings it came by allow. */
function brake(){const v=Math.sqrt(GOAL[0]*GOAL[0]+GOAL[2]*GOAL[2]),m=Math.min(1,RING[6]/(v+1e-6));GOAL[0]*=m;GOAL[2]*=m;}
/** Round you and round the lens. `line`: nor between the two (it plays with you, act.ts, and knows how near it comes). */
export function roundYou(K:Knock,k:number,line:boolean){if(HERE[9]===0)return;const B=K.body,j=k*BROW,r=K.swim!.r??1,px=B[j+X],pz=B[j+Z],air=r*.3+.22,near=r*.9+Math.max(0,B[j+S])*1.1;RING[6]=99;
 for(let i=0;i<7;i+=6){let x=HERE[i]-px,y=HERE[i+1]-B[j+Y],z=HERE[i+2]-pz,wall=0;if(i&&line){/* the nearest place between the lens and you */const a=HERE[0]-HERE[6],b=HERE[1]-HERE[7],c=HERE[2]-HERE[8],u=clamp(-(x*a+z*c)/(a*a+c*c+1e-6),0,1);x+=a*u;y+=b*u;z+=c*u;wall=u;}
  const far=(i?.5:Math.max(HERE[13],HERE[14]))+air+near,dd=x*x+z*z;if(dd>far*far)continue;const fw=(x*Math.sin(HERE[10])+z*Math.cos(HERE[10]))*HERE[13],sd=(x*Math.cos(HERE[10])-z*Math.sin(HERE[10]))*HERE[14];
  RING[0]=x;RING[1]=/* hanging there you are taller than long */y*(i?.85:.6);RING[2]=z;RING[3]=(i?.5:/* so far you reach that way */Math.sqrt((fw*fw+sd*sd)/(dd+1e-9)))+air;RING[4]=far;RING[5]=wall;clear(K,k);
  if(i===0){/* as close as that the water before you takes it along */const /* (you are taller than long, a ride is flat) */Y_=y*(HERE[14]>.7?1.6:.6),d=Math.sqrt(dd+Y_*Y_)||1,q=Math.max(0,RING[3]*.85-d)*Math.min(1,TICK[1]*4)*3/d;B[j+SLIP]-=x*q;B[j+SLIP+1]-=Y_*q;B[j+SLIP+2]-=z*q;}}if(!line)brake();}
/** Round the hard things on its way (`Swims.wide` clear of them), and over those that lie below it: these are its floor there (GOAL[10]). Gives back the one it is nearest to (its place in the list), or -1. */
export function roundStones(K:Knock,k:number,l:ArrayLike<number>,from:number,to:number){const wide=RING[7],B=K.body,j=k*BROW,w=K.swim!,px=B[j+X],py=B[j+Y],pz=B[j+Z],go=Math.max(0,B[j+S]),near=(w.r??1)*.9+go*1.1,ax=B[j+NX]*go*.35,az=B[j+NZ]*go*.35;let who=-1,least=0,low=GOAL[10];RING[6]=99;
 for(let i=from;i<to;i+=4){const x=l[i]-px,y=l[i+1]-py,z=l[i+2]-pz,R=l[i+3]+wide,far=R+near,dd=x*x+z*z;if(dd>far*far)continue;const e=Math.sqrt(dd+y*y)-R;if(e<least){least=e;who=i;}
  if(y<R*-.45){/* where it is now, and in a third of a second */const u=x-ax,v=z-az;low=Math.max(low,l[i+1]+Math.sqrt(Math.max(0,R*R-Math.min(dd,u*u+v*v)))-(Math.min(dd,u*u+v*v)<R*R?0:1e4));}else{RING[0]=x;RING[1]=y;RING[2]=z;RING[3]=R;RING[4]=far;RING[5]=0;clear(K,k);}}
 GOAL[10]=low;brake();return who;}
/** Two of a group on their way: where their middle lines come nearest within half a second. OFF 0..2 = the way out for the k-th (m, not a unit), 3 = how far they are from each other there. */
export const OFF=new Float64Array(4);
export function nearestTo(K:Knock,k:number,q:number){const B=K.body,j=k*BROW,i=q*BROW,r=K.swim!.r??1,x=B[j]-B[i],y=B[j+1]-B[i+1],z=B[j+2]-B[i+2],la=r*.95+Math.max(0,B[j+S])*.5,lb=r*.95+Math.max(0,B[i+S])*.5,A=B[j+NX],H=B[j+NY],C=B[j+NZ],D=B[i+NX],I=B[i+NY],E=B[i+NZ],d=A*D+H*I+C*E,c=A*x+H*y+C*z,f=D*x+I*y+E*z,e=1-d*d,l=r*.95;
 let s=e>.02?(d*f-c)/e:0;s=s<-l?-l:s>la?la:s;let t=d*s+f;t=t<-l?-l:t>lb?lb:t;s=d*t-c;s=s<-l?-l:s>la?la:s;OFF[0]=x+A*s-D*t;OFF[1]=y+H*s-I*t;OFF[2]=z+C*s-E*t;OFF[3]=Math.sqrt(OFF[0]*OFF[0]+OFF[1]*OFF[1]+OFF[2]*OFF[2]);}
/** A small family: where their ways come too near each other within half a second, one goes over it and one under it, and both a little aside. Into GOAL. */
export function apart(K:Knock,k:number){const B=K.body,g=GOAL,r=K.swim!.r??1,gap=r*.36+.5,v=Math.max(K.swim!.cruise,B[k*BROW+S])*.9;
 for(let i=0;i<K.n;i++){if(i===k||TICK[0]-B[i*BROW+TIME]>.2)continue;nearestTo(K,k,i);const e=Math.max(0,1-OFF[3]/gap),u=e*v/(OFF[3]+.05),up=B[k*BROW+Y]-B[i*BROW+Y];g[0]+=OFF[0]*u;g[2]+=OFF[2]*u;/* no further up or down than there is need */g[1]+=Math.abs(up)<gap*.4?(i<k?-1:1)*e*1.1:0;}}
/** Where it is, how it lies: into P (as `place` reads it). */
const lay=(B:Float64Array,j:number,P:Float64Array)=>{P[0]=B[j+X];P[1]=B[j+Y];P[2]=B[j+Z];P[3]=B[j+PITCH];P[4]=B[j+YAW];P[5]=B[j+ROLL];};
export const pose=(K:Knock,k:number,P:Float64Array)=>lay(K.body,k*BROW,P);
/** Its mind's own way, as its body swims it: P comes in as the mind has it (its way says how it climbs, 3 = what it tilts besides; 5 = what it rolls besides its lean) and goes out as it is drawn. `seen`: nobody sees it: it is where its mind is. TICK[0] = now. */
export function along(K:Knock,k:number,P:Float64Array,seen:boolean){const t=TICK[0],B=K.body,j=k*BROW,w=K.swim!,gone=t-B[j+TIME],on=B[j+ON];if(on>0&&gone===0){lay(B,j,P);return;}
 const mx=P[0]-B[j+MX],my=P[1]-B[j+MY],mz=P[2]-B[j+MZ];B[j+MX]=P[0];B[j+MY]=P[1];B[j+MZ]=P[2];B[j+TIME]=t;
 if(!on||gone<0||gone>.5||mx*mx+my*my+mz*mz>9){/* new here */B.fill(0,j,j+MX);B[j+TIME]=t;B[j+X]=P[0];B[j+Y]=P[1];B[j+Z]=P[2];B[j+YAW]=B[j+TO]=P[4];B[j+PITCH]=P[3];B[j+ROLL]=B[j+MR]=wrap(P[5]);const c=Math.cos(P[3]);B[j+NX]=Math.sin(P[4])*c;B[j+NY]=Math.sin(P[3]);B[j+NZ]=Math.cos(P[4])*c;B[j+FF]=0;B[j+ON]=1;B[j+FX]=1e9;B[j+FW]=-1e4;lay(B,j,P);return;}
 const dt=gone>.1?.1:gone,vx=mx/gone,vy=my/gone,vz=mz/gone;if(on===1){/* it was swimming before we looked: up or down as its way goes */const c0=w.climb??.75,h0=Math.sqrt(vx*vx+vz*vz),p0=clamp(Math.atan2(vy,Math.max(.3,h0)),-c0,c0),c1=Math.cos(p0);B[j+PITCH]=p0;B[j+NX]=Math.sin(B[j+YAW])*c1;B[j+NY]=Math.sin(p0);B[j+NZ]=Math.cos(B[j+YAW])*c1;B[j+S]=clamp(vx*B[j+NX]+vy*B[j+NY]+vz*B[j+NZ],0,w.cruise*1.6);/* (it may just have been pushed aside, and nobody begins backwards) */}
 if(!seen){B[j+X]=P[0];B[j+Y]=P[1];B[j+Z]=P[2];B[j+YAW]=B[j+TO]=wrap(P[4]);B[j+PITCH]=Math.atan2(vy,Math.max(.3,Math.sqrt(vx*vx+vz*vz)));const c=Math.cos(B[j+PITCH]);B[j+NX]=Math.sin(P[4])*c;B[j+NY]=Math.sin(B[j+PITCH]);B[j+NZ]=Math.cos(P[4])*c;B[j+S]=Math.sqrt(vx*vx+vy*vy+vz*vz);B[j+LX]=B[j+LY]=B[j+LZ]=B[j+TURN]=B[j+NOD]=B[j+SPIN]=B[j+FF]=0;B[j+ON]=2;lay(B,j,P);return;}
 const c=w.hold??2.2,ex=P[0]-B[j+X],ey=P[1]-B[j+Y],ez=P[2]-B[j+Z],e=Math.sqrt(ex*ex+ey*ey+ez*ez),v=Math.sqrt(vx*vx+vy*vy+vz*vz),far=e*c,lim=w.cruise*.7+v*.6,q=far>lim?lim/e:c,g=GOAL;
 g[0]=vx+ex*q;g[1]=vy+ey*q;g[2]=vz+ez*q;g[3]=P[4];g[4]=9+P[3];g[5]=P[5];g[6]=0;g[7]=g[8]=1;/* under the bright line it levels out in time: over it only who goes there by itself */g[9]=Math.max(P[1],-.16);g[10]=-1e4;g[11]=.36;TICK[1]=dt;/* over the floor */let low=-1e4;if(w.floor){const a=B[j+X]-B[j+FX],b=B[j+Z]-B[j+FZ];if(a*a+b*b>.06){/* a little ahead: walls are steep; of two looks the higher one counts */B[j+FX]=B[j+X];B[j+FZ]=B[j+Z];const u=.25+B[j+S]*.06,f=w.floor(B[j+X]+B[j+NX]*u,B[j+Z]+B[j+NZ]*u);B[j+FY]=Math.max(f,B[j+FW]);B[j+FW]=f;}g[10]=low=B[j+FY]+(w.low??Math.min(.9,(w.r??1)*.32)+.12);}
 if(K.n>1&&K.n<4)apart(K,k);roundYou(K,k,false);RING[7]=w.wide??0;const stone=w.rocks?roundStones(K,k,w.rocks,0,w.rocks.length):-1;low=g[10];swimOn(K,k);
 if(stone>=0){/* still too near: out again, softly */const l=w.rocks!,x=B[j+X]-l[stone],y=B[j+Y]-l[stone+1],z=B[j+Z]-l[stone+2],R=l[stone+3]+w.wide!*.8,d=Math.sqrt(x*x+y*y+z*z)||1,q=Math.max(0,R/d-1)*Math.min(1,dt*9);B[j+X]+=x*q;B[j+Y]+=y*q;B[j+Z]+=z*q;}
 B[j+Y]+=Math.max(0,low-B[j+Y])*Math.min(1,dt*7);/* over the bright line only who goes there by itself */B[j+Y]-=Math.max(0,B[j+Y]-Math.max(P[1],-.16))*Math.min(1,dt*7);lay(B,j,P);}
/** For `show`: the strokes that are drawn, and the bend of its back. `more`, `amp`: what act.ts adds (its count so far, how strong). */
export function beats(K:Knock,who:Int16Array,iA:Float32Array,iB:Float32Array,count:number){const dt=TICK[1],B=K.body,w=K.swim!,most=(w.beat??16)*dt,e=7*dt/(1+7*dt);
 for(let i=0;i<count;i++){const k=who[i];if(k<0)continue;const j=k*BROW,o=i*4,q=iA[o];let d=wrap(q-B[j+Q]);B[j+Q]=q;/* (its first picture: as its mind has it) */if(B[j+ON]<2){B[j+QD]=q;B[j+AMP]=iA[o+1];}else{if(d>most)d=most;else if(d<-most)d=-most;const n=B[j+QD]+d;B[j+QD]=n>TAU*20?n-TAU*20:n<0?n+TAU*20:n;B[j+AMP]+=(iA[o+1]-B[j+AMP])*e;iA[o]=B[j+QD];iA[o+1]=B[j+AMP];}if(w.bend!==0)iB[o]=B[j+BEND];}}

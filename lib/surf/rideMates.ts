/**
 * Two friends on the same wave, and one football. Pure, fixed step (rideSim calls it), no allocation.
 *
 * They wait beside you, paddle when you paddle and ride the open wall ahead of you: a party wave, everybody agreed to share. Their boards lie on
 * the same water (waveAt), so they cannot float. The ball is what the surfing teaches: be level to receive it, look for the raised arm,
 * WAIT until your friend is ready, then give. Too early and nobody is looking: it lands in the sea, a friend fetches it, nothing is lost.
 */
import {dOfZ,stageOf,tOfHeight,waveAt,wavePoint,waveSpeed,type Vec3Like,type WaveSpec} from './waveShape';
import type {RideEvent,RidePhase} from './rideSim';
import type {Tricks} from './rideTricks';
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
export const MATES=2,PASS={/** Your friend is ready for this long; the best moment is in the middle. */open:1.7,best:.85,perfect:.3,/** Flight times. */to:1.15,back:.85,/** After this many one-twos the friend keeps the ball. */most:3} as const;
/** The fields the bean's pose reads (ridePose.ts), so the friends move with the very same animation as you. */
export interface Mate{phase:RidePhase;pt:number;rideTime:number;paddling:number;joy:number;tube:number;stall:number;wobble:number;v:number;th:number;thRate:number;inTunnel:boolean;carve:number;
 D:number;s:number;x:number;z:number;pos:Vec3Like;normal:Vec3Like;nose:Vec3Like;/** 0..1 the raised arm: ready for the ball. */arm:number;/** 1..0 the foot that gives the ball. */kick:number;/** 0..1 turned round to look at you. */look:number;/** 0 = not there. */seen:number;/** Where on the wave (-1 = open sea), and how far they still slide to it: their wash lies there. */t:number;off:number}
export type BallPlace='none'|'mate'|'toYou'|'yours'|'toMate'|'sea'|'trick'|'struck';
export interface MateHost{phase:RidePhase;spec:WaveSpec;D:number;s:number;th:number;v:number;x:number;z:number;waveTime:number;time:number;rideTime:number;stands:number;inTunnel:boolean;letGo:boolean;gift:boolean;joy:number;pos:Vec3Like;normal:Vec3Like;nose:Vec3Like}

export function createMates(rnd:()=>number,say:(e:RideEvent,k:number)=>void,assist:number){
 const at=wavePoint(),mate=():Mate=>({phase:'sit',pt:0,rideTime:0,paddling:0,joy:0,tube:0,stall:0,wobble:0,v:0,th:Math.PI/2,thRate:0,inTunnel:false,carve:0,D:5,s:.5,x:0,z:0,pos:{x:0,y:0,z:0},normal:{x:0,y:1,z:0},nose:{x:-1,y:0,z:0},arm:0,kick:0,look:0,seen:0,t:-1,off:0});
 const all=[mate(),mate()],ball={place:'none' as BallPlace,/** Who has it, or who it is for. */who:0,/** 0..1 of the flight. */u:0,/** Seconds in this place. */t:0,pos:{x:0,y:-9,z:0},spin:0,/** Your friend is ready: seconds left (0 = not ready). */open:0,/** 0..1 how far the ring has closed; 1 = now. */ring:0,given:0,oneTwos:0,rides:0,carried:false};
 /** Far out on a small wave the place to stand up lies up to half a metre from where they paddled: they slide there. */const slip=[{x:0,y:0},{x:0,y:0}];
 let from=[4,8],wait=0,closed=0,next=0,fx=0,fy=0,fz=0,was='',ofYours=false,vx=0,vy=0,vz=0;
 const place=(m:Mate,S:MateHost,t:number)=>{
  if(t<0){at.pos.x=m.x;at.pos.y=0;at.pos.z=m.z;at.normal.x=0;at.normal.y=1;at.normal.z=0;at.tangent.x=1;at.tangent.y=0;at.along.x=0;at.along.y=0;at.along.z=S.spec.dir;}else waveAt(m.D,t,S.waveTime,S.spec,at);m.t=t<0?-1:t;m.off=0;
  const c=Math.cos(m.th),q=Math.sin(m.th);let x=at.along.x*c-at.tangent.x*q,y=at.along.y*c-at.tangent.y*q,z=at.along.z*c;const n=at.normal,d=x*n.x+y*n.y+z*n.z;x-=n.x*d;y-=n.y*d;z-=n.z*d;const l=1/(Math.hypot(x,y,z)||1);
  m.nose.x=x*l;m.nose.y=y*l;m.nose.z=z*l;m.normal.x=n.x;m.normal.y=n.y;m.normal.z=n.z;m.pos.x=at.pos.x;m.pos.y=at.pos.y;m.pos.z=at.pos.z;};
 const phase=(m:Mate,p:RidePhase)=>{if(m.phase!==p){m.phase=p;m.pt=0;}};
 /** Where a ball lies on somebody's board. */
 const onBoard=(o:{pos:Vec3Like;normal:Vec3Like;nose:Vec3Like},k:number)=>{const n=o.normal,f=o.nose,w=ball.pos,tx=o.pos.x+f.x*.66+n.x*.235,ty=o.pos.y+f.y*.66+n.y*.235,tz=o.pos.z+f.z*.66+n.z*.235;w.x+=(tx-w.x)*k;w.y+=(ty-w.y)*k;w.z+=(tz-w.z)*k;if(k>=1){w.x=tx;w.y=ty;w.z=tz;}};
 const go=(p:BallPlace)=>{ball.place=p;ball.t=0;ball.u=0;ball.open=0;ball.ring=0;fx=ball.pos.x;fy=ball.pos.y;fz=ball.pos.z;};
 const fly=(o:{pos:Vec3Like;normal:Vec3Like;nose:Vec3Like},T:number,high:number,dt:number)=>{ball.u=Math.min(1,ball.u+dt/T);const u=ball.u,w=ball.pos,sx=fx,sy=fy,sz=fz;onBoard(o,1);w.x=sx+(w.x-sx)*u;w.y=sy+(w.y-sy)*u+high*4*u*(1-u);w.z=sz+(w.z-sz)*u;ball.spin+=dt*9;return u>=1;};
 return{all,ball,
  /** The wave jumped (the next one was taken): the frame moved, the friends stay where they are. */
  jump(dx:number){for(const m of all)m.x+=dx;},
  /** The one button gives the ball now. True = it was used up. */
  press(S:MateHost):boolean{if(ball.place!=='yours'||S.phase!=='ride'||S.inTunnel)return false;
   const m=all[ball.who];ofYours=true;if(ball.open>0){const off=Math.abs(PASS.open-PASS.best-ball.open);ball.given++;go('toMate');ball.carried=false;m.joy=1;say('give',off<PASS.perfect?1:.6);}
   else{go('sea');wait=2.6;say('giveEarly',.5);}return true;},
  /** A trick with the ball: from your feet, from a friend, or thrown in from ahead. */
  take(S:MateHost){if(ball.place==='none'||ball.pos.y<-5||ball.place==='sea'||ball.place==='struck'){ball.pos.x=S.pos.x+1.6;ball.pos.y=S.pos.y+1.8;ball.pos.z=S.pos.z+S.spec.dir*4.5;}go('trick');},
  /** Hold the ball where the trick has it: the board's frame, turned and flipped round the middle of the body. */
  carry(S:MateHost,a:Tricks['air'],pivot:number){const wall=-S.spec.dir,n=S.normal,f=S.nose,rx=n.y*f.z-n.z*f.y,ry=n.z*f.x-n.x*f.z,rz=n.x*f.y-n.y*f.x,cf=Math.cos(a.flip),sf=Math.sin(a.flip)*S.spec.dir,y0=a.by-pivot,xf=a.bx*wall,x0=xf*cf-y0*sf,y1=xf*sf+y0*cf,z1=a.bz,cs=Math.cos(a.spin),ss=Math.sin(a.spin),x2=x0*cs+z1*ss,z2=z1*cs-x0*ss,y2=y1+pivot,k=a.near*a.near*(3-2*a.near),w=ball.pos,tx=S.pos.x+rx*x2+n.x*y2+f.x*z2,ty=S.pos.y+ry*x2+n.y*y2+f.y*z2,tz=S.pos.z+rz*x2+n.z*y2+f.z*z2;
   w.x=fx+(tx-fx)*k;w.y=fy+(ty-fy)*k;w.z=fz+(tz-fz)*k;ball.spin+=.08;},
  /** The trick is over: back to a friend, or (`hard`) struck far out over the sea. */
  away(S:MateHost,hard:boolean){if(ball.place!=='trick')return;const m=all[0];if(!hard&&m.phase==='ride'&&m.seen>.9){ball.who=0;ofYours=false;ball.carried=false;go('toMate');}else{vx=hard?1.5:2.5;vy=hard?5.5:2.5;vz=S.spec.dir*(S.spec.peelSpeed+(hard?15:4));go('struck');}},
  step(S:MateHost,dt:number,ground:(D:number,x:number)=>number,rush:number){
   const H=S.spec.H,dir=S.spec.dir,riding=S.phase==='ride'||S.phase==='popup'||S.phase==='air',joining=S.stands>0&&!S.letGo||S.stands>1;
   if(S.phase!==was){if(S.phase==='sit'&&(was==='kickout'||was==='back'||was==='')){from=was===''?[2.7,1.2]:[17,24];for(let i=0;i<MATES;i++){const m=all[i];m.seen=0;phase(m,'sit');m.D=9;}}if(S.phase==='fall'||S.phase==='kickout')if(ball.place!=='none')go('none');if(S.phase==='popup'){ball.oneTwos=0;ball.given=0;wait=3.4+rnd()*1.5;ball.rides++;}was=S.phase;}
   for(let i=0;i<MATES;i++){const m=all[i];m.pt+=dt;m.joy=Math.max(0,m.joy-dt/1.6);m.kick=Math.max(0,m.kick-dt/.34);const old=m.th;
    if(S.phase==='sit'||S.phase==='duck'/* DUCK hook */||S.phase==='paddle'||S.phase==='lift'||S.phase==='back'){
     // In the line beside you: they sit, watch you go, or paddle for the wave you share.
     const share=joining&&S.phase!=='sit'&&S.phase!=='duck'&&S.phase!=='back';from[i]+=((i?(share?5.2:1.2):share?2.6:2.7)-from[i])*(1-Math.exp(-dt*.75));const ox=share?.25:i?-5.8:-2.4;
     if(m.seen===0){m.x=S.x+(i?-5.8:-2.4);m.seen=.01;}m.x+=clamp(S.x+ox-m.x,-9*dt,9*dt);m.z=S.z+dir*from[i];{/* never nearer than 2.6 m to you while you wait */const dx=m.x-S.x,dz=Math.sqrt(Math.max(0,6.76-dx*dx));if(from[i]<dz){from[i]=Math.min(dz,from[i]+7*dt);m.z=S.z+dir*from[i];}}m.D=dOfZ(m.z,S.waveTime,S.spec);
     if(share){phase(m,S.phase==='lift'?'lift':'paddle');m.paddling+=(1-m.paddling)*(1-Math.exp(-dt*3));}else if(m.phase!=='sit'){phase(m,'sit');}
     m.th+=((share?-.95:Math.PI/2)-m.th)*(1-Math.exp(-dt*3.4));const t=ground(m.D,m.x);place(m,S,t);
     m.seen=m.D>.75||t<0?Math.min(1,m.seen+dt*2):Math.max(0,m.seen-dt*6);
     const b=stageOf(m.D,S.spec.tunnelLen),lo=tOfHeight(0,b),hi=tOfHeight(1,b);m.s=t<0?.1:clamp((t-lo)/(hi-lo),.05,.85);m.v=S.spec.peelSpeed;m.look+=((S.phase==='sit'?.4:0)-m.look)*(1-Math.exp(-dt*2));
    }else if(m.phase==='sit'){// not on this wave: they watch you go by and the wave leaves them behind
     m.D=dOfZ(m.z,S.waveTime,S.spec);m.x-=waveSpeed(H)*dt;const t=ground(m.D,m.x);place(m,S,t);m.look+=(1-m.look)*(1-Math.exp(-dt*3));m.joy=riding&&S.rideTime<2.4?.5:m.joy;if(m.D<.8&&t>=0||m.D<-1)m.seen=Math.max(0,m.seen-dt*6);
    }else{
     const start=m.phase==='lift'||m.phase==='paddle',ox_=m.pos.x,oy_=m.pos.y,e=slip[i];if(start)phase(m,'popup');if(m.phase==='popup'&&m.pt>.62+.12*i)phase(m,'ride');m.rideTime=m.phase==='popup'?m.pt:m.rideTime+dt;m.paddling=0;
     // Ahead of you on the open wall, never where the lip comes down; after a fall or over the back they ride on.
     const near=riding&&(S.phase==='air'||m.D-S.D<(i?1.5:.8)),gap=(i?2.5:1.35)+(S.phase==='air'?.35:0)+.2*Math.sin(S.time*.5+i*2),want=riding?clamp(S.D+gap,i?2.1:1.1,i?5.2:4.2):m.D+.4,dD=clamp((Math.max(want,S.D+(i?1.9:.95))-m.D)*(near?4:1.1),-.9,near?2:1.25);m.D+=dD*dt;
     // They keep to the steep part (a place in x, not a height: far ahead the wave is wide and low), up and down in long easy lines.
     const w=1.15+.2*i,calm=ball.who===i&&(ball.open>0||ball.place==='toMate'||ball.place==='toYou')?.3:1,mid=(.56+.05*i-.24*Math.sin(m.rideTime*w+i*1.7)*calm)*H,dx=clamp((mid-m.x)*3,-2.6,2.6);m.x+=dx*dt;
     m.v=S.spec.peelSpeed*rush+dD*H;m.th+=(Math.atan2(-dx*1.2,Math.max(1,m.v))-m.th)*(1-Math.exp(-dt*12));const t=ground(m.D,m.x),b=stageOf(m.D,S.spec.tunnelLen),lo=tOfHeight(.04,b);place(m,S,t<0?lo:clamp(t,tOfHeight(.96,b),lo));m.x=m.pos.x;m.z=m.pos.z;if(start){e.x=ox_-m.pos.x;e.y=oy_-m.pos.y;}else{const q=Math.exp(-dt*7);e.x*=q;e.y*=q;}m.pos.x+=e.x;m.pos.y+=e.y;m.off=Math.hypot(e.x,e.y);m.seen=Math.min(1,m.seen+dt*3);
     m.look+=((ball.who===i&&(ball.open>0||ball.place==='toMate'||ball.place==='toYou'||ball.place==='mate'&&wait<1.1)?1:0)-m.look)*(1-Math.exp(-dt*7));
     if(S.joy>.6)m.joy=Math.max(m.joy,.8);
    }
    m.arm+=((ball.who===i&&(ball.open>0||ball.place==='mate'&&wait<1.1&&riding)?1:0)-m.arm)*(1-Math.exp(-dt*9));
    m.thRate+=((m.th-old)/dt-m.thRate)*(1-Math.exp(-dt*12));m.carve+=(clamp(Math.abs(m.thRate)*.45,0,1)-m.carve)*(1-Math.exp(-dt*9));}
   // The ball.
   ball.t+=dt;const calm=S.phase==='ride'&&!S.inTunnel&&S.D>.1&&!S.gift,m=all[ball.who],can=riding&&m.phase==='ride'&&m.seen>.9;
   switch(ball.place){
    case'struck':{const w=ball.pos;vy-=9*dt;w.x+=vx*dt;w.y+=vy*dt;w.z+=vz*dt;ball.spin+=dt*16;if(ball.t>1.9||w.y<-.3){wait=2;ofYours=false;go('none');ball.pos.y=-9;}}break;
    case'trick':break;
    case'none':if(riding&&S.stands>1&&all[0].phase==='ride'){ball.who=0;ball.pos.y=-9;go('mate');onBoard(all[0],1);}break;
    case'mate':onBoard(m,1);if(ball.oneTwos>=PASS.most)break;if(calm&&can)wait-=dt;else if(wait<1.1)wait=1.1;if(wait<=0){m.kick=1;go('toYou');say('ballComing',.6);}break;
    case'toYou':if(fly(S,PASS.to,1.5,dt)){const level=Math.abs(S.th)<.62+.3*assist&&S.s>.04&&S.s<.9&&S.phase==='ride';
      if(level){const two=ofYours;ofYours=false;go('yours');closed=1.1+rnd()*1.7;next=ball.who;if(two){ball.oneTwos++;say('oneTwo',1);}else say('touch',.7);}else{go('sea');wait=3.2;ofYours=false;say('ballLost',.4);}}break;
    case'yours':onBoard(S,1);if(S.inTunnel)ball.carried=true;
     if(ball.open>0){ball.open-=dt;ball.ring=clamp((PASS.open-ball.open)/PASS.best,0,1.2);if(ball.open<=0){ball.open=0;ball.ring=0;closed=1+rnd()*1.3;}}
     else if(calm&&can){closed-=dt;if(closed<.25&&closed+dt>=.25){next=rnd()<.6?ball.who:1-ball.who;if(all[next].phase!=='ride')next=0;ball.who=next;}if(closed<=0){ball.open=PASS.open;say('ready',.6);}}break;
    case'toMate':if(fly(m,PASS.back,1.25,dt)){go('mate');wait=.75;m.joy=.7;}break;
    case'sea':{// it bobs in the water and stays behind, a friend has another one
     const w=ball.pos;w.x+=(2.1*H*.8-w.x)*(1-Math.exp(-dt*3));w.y+=((ball.t<.35?.9:.08)-w.y)*(1-Math.exp(-dt*7));ball.spin+=dt*3;w.z+=dir*S.spec.peelSpeed*dt*Math.max(0,1-ball.t*1.4);wait-=dt;if(wait<=0){ball.who=0;ofYours=false;go('mate');wait=1.6;}}break;
   }
  },
  /** The friend the ring closes on, or -1. */
  ready:()=>ball.place==='yours'&&ball.open>0?ball.who:-1,
 };
}
export type Mates=ReturnType<typeof createMates>;

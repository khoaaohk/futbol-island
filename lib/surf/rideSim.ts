/**
 * The surf ride: pure, deterministic, fixed step, no three.js. The rider LIVES ON THE WAVE: a place (D along the crest, t along the side
 * view), a heading and a speed, all read through waveShape.waveAt, the same curve the picture is drawn from. So a board cannot sink or float.
 *
 * FRAME  Everything is in the wave's frame: the wave stands still in x. Before and after a ride the surfer comes towards it (x falls).
 *        `seaX` is how far that frame has travelled over the sea bed: the sea pattern slides by it, also when the next wave is taken.
 * th     heading on the water: 0 = along the crest where the wave breaks to, + = up the face / out to sea, - = down / to the beach.
 *
 * Kind on purpose: with no input at all the board trims itself just ahead of the breaking part. Every fall has a cause that was on the
 * screen for a while first: the lip landing on you, or the foam at the end of the tunnel.
 */
import {TIP_T,TROUGH_T,WAVE_PRESETS,dOfStage,sideView,stageOf,tOfHeight,waveAt,wavePoint,waveSpeed,zOfD,type WavePoint,type WaveSpec} from './waveShape';

export const STEP=1/120;
export type RidePhase='sit'|'paddle'|'lift'|'popup'|'ride'|'kickout'|'fall'|'back';
export type StandGrade=''|'perfect'|'good'|'wobbly';
export type FallCause=''|'lip'|'foam';
/** What the ride tells the sound, the spray and the coach (rideSound.ts lists the moments). */
export type RideEvent='wavePass'|'paddle'|'early'|'missed'|'catch'|'stand'|'carve'|'snap'|'pump'|'lipNear'|'tunnelIn'|'foamNear'|'tunnelOut'|'fall'|'cover'|'surface'|'sit'|'kickout';
/** The stick as the thumb gives it: x right, y up, each -1..1; `hold` = the one button. */
export interface RideInput{x:number;y:number;hold:boolean}

/** The kindness dials. Tuned with the three simulated players (scripts/surf/players). */
export const RIDE={
 /** Windows round the best moment to let go (s). */
 perfect:.28,good:.65,early:1.5,autoStand:2.2,
 popup:.62,
 /** Steepest heading the thumb can ask for (rad), and how quickly the board answers (1/s). */
 steep:1.08,answer:9,
 gravity:5.2,trim:.9,
 /** Where the board settles ahead of the breaking point, and where it settles in the tunnel while the button is held (units of H). */
 pocket:.7,stallAt:-2.5,creepAfter:4,creep:.6,
 /** Every wave has a hollow stretch: when nobody has asked for the tunnel after this many seconds, the wave runs a little ahead and lays it over you. */
 gift:8,giftFor:5.2,
 lipGrace:.3,foamGrace:.65,
 longest:48,
} as const;
const G=RIDE,PI=Math.PI;
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
const ease=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u);

/** Height s to t. Below 0 lies the flat water in front of the wave, where the lip comes down. */
export const LOWEST=-.45;
const tOf=(s:number,stage:number)=>s>=0?tOfHeight(s,stage):TROUGH_T-s*.12;
export type RideSim=ReturnType<typeof createRideSim>;
export interface RideOptions{spec?:WaveSpec;/** 1 = the kindest. */assist?:number;/** The very first visit lets one small wave go by first. */first?:boolean;onEvent?:(e:RideEvent,strength:number)=>void}

export function createRideSim(o:RideOptions={}){
 const big:WaveSpec={...(o.spec??WAVE_PRESETS.green)},small:WaveSpec={...big,H:big.H*.5,peelSpeed:big.peelSpeed*.55};
 const assist=clamp(o.assist??1,0,1),say=o.onEvent??(()=>{});
 const at:WavePoint=wavePoint(),view=[0,0,0,0];
 const L=new Float64Array(41);// length of the rideable face by stage, units of H
 for(let k=0;k<=40;k++){const D=dOfStage(k/10,big.tunnelLen);let n=0,px=0,py=0;for(let q=0;q<=24;q++){sideView(D,tOfHeight(q/24,k/10),big,view);if(q)n+=Math.hypot(view[0]-px,view[1]-py);px=view[0];py=view[1];}L[k]=Math.max(.5,n);}
 const faceLength=(b:number)=>{const f=clamp(b,0,4)*10,i=Math.min(39,Math.floor(f));return L[i]+(L[i+1]-L[i])*(f-i);};
 const S={
  phase:'sit' as RidePhase,/** Seconds in this phase. */pt:0,time:0,
  /** This wave: its shape and its own clock (waveAt's time). */
  spec:small as WaveSpec,waveTime:0,seaX:0,waveNo:0,letGo:false,
  /** Off the wave: metres from the wave (x) and along the crest (z). On it: D, height s, t. */
  x:40,z:0,D:9,s:.5,t:1,
  th:PI/2,thRate:0,v:0,
  /** World place, the water's normal, the board's nose. Read these to draw. */
  pos:{x:0,y:0,z:0},normal:{x:0,y:1,z:0},nose:{x:-1,y:0,z:0},
  stage:0,
  /** The stand-up ring: seconds until the best moment (large = no wave near), and 0..1 how far the ring has closed. */
  eta:99,ring:0,paddling:0,grade:'' as StandGrade,wobble:0,
  stall:0,climb:0,/** 0..1: how hard the board is turning now (spray). */carve:0,pump:0,
  /** In the tunnel: now, how surely (0..1), seconds this ride, best and total of the visit. */
  inTunnel:false,tube:0,tubeTime:0,tubeBest:0,tubeTotal:0,lastTube:0,
  /** 0..1 warnings: the lip over your head, the foam at your back. */
  lipNear:0,foamNear:0,
  joy:0,/** The wave is laying its tunnel over you by itself. */gift:false,cause:'' as FallCause,/** 0..1 foam over the whole picture (the camera may cut under it). */cover:0,
  rides:0,stands:0,falls:0,missed:0,rideTime:0,snaps:0,cuts:0,
 };
 let armed=false,was=false,snap=0,upHeld=0,lipT=0,foamT=0,carveOn=false,near=false,foamCue=false,auto=false,passed=false,x0=0,y0=0,covered=false,gift=-1,gave=false;
 const go=(p:RidePhase)=>{S.phase=p;S.pt=0;};
 const best=()=>S.spec.H*.72;// x of the best moment: low on the face, the wave just lifting the tail
 const Dcatch=()=>S.letGo?3.2:1.15;

 /** The next wave of the set, far out. z stays, so nothing jumps along the coast; x jumps with the frame. */
 const next=(far:number,letGo:boolean)=>{
  S.seaX+=S.x-far;S.x=far;S.letGo=letGo;S.spec=letGo?small:big;S.waveNo++;passed=false;auto=!letGo&&S.missed>0;armed=false;S.grade='';
  approach();
 };
 /** While you wait, the breaking point is wherever it must be to arrive just behind you. */
 const approach=()=>{const c=waveSpeed(S.spec.H);const u=S.x-best();S.D=Dcatch()+(u>0?u:u*.12)/c*S.spec.peelSpeed/S.spec.H;clock();};
 const clock=()=>{S.waveTime=(S.spec.dir*S.z-S.D*S.spec.H)/S.spec.peelSpeed;};
 /** t of the water at x metres (clean wave, or the back of a broken one); -1 = open flat sea. */
 const tAtX=(x:number)=>{const H=S.spec.H,q=x/H;sideView(S.D,1,S.spec,view);if(q>=view[0])return -1;sideView(S.D,0,S.spec,view);if(q<=view[0])return -1;
  const front=S.D>.6;let a=0,b=front?1:.45;for(let i=0;i<22;i++){const m=(a+b)/2;sideView(S.D,m,S.spec,view);if(view[0]<q)a=m;else b=m;}return(a+b)/2;};
 const place=(t:number)=>{
  if(t<0){at.pos.x=S.x;at.pos.y=0;at.pos.z=S.z;at.normal.x=0;at.normal.y=1;at.normal.z=0;at.tangent.x=1;at.tangent.y=0;at.along.x=0;at.along.y=0;at.along.z=S.spec.dir;at.stage=stageOf(S.D,S.spec.tunnelLen);}
  else waveAt(S.D,t,S.waveTime,S.spec,at);
  S.t=t;S.stage=at.stage;
  const c=Math.cos(S.th),s=Math.sin(S.th);let x=at.along.x*c-at.tangent.x*s,y=at.along.y*c-at.tangent.y*s,z=at.along.z*c;
  const n=at.normal,d=x*n.x+y*n.y+z*n.z;x-=n.x*d;y-=n.y*d;z-=n.z*d;const l=1/(Math.hypot(x,y,z)||1);
  S.nose.x=x*l;S.nose.y=y*l;S.nose.z=z*l;S.normal.x=n.x;S.normal.y=n.y;S.normal.z=n.z;S.pos.x=at.pos.x;S.pos.y=at.pos.y;S.pos.z=at.pos.z;
 };
 const turnTo=(want:number,rate:number,dt:number)=>{const a=rate*rate*(want-S.th)-2*.92*rate*S.thRate;S.thRate+=a*dt;S.th+=S.thRate*dt;};
 const fall=(cause:FallCause)=>{S.cause=cause;S.falls++;S.lastTube=S.tubeTime;closeTube();covered=false;x0=S.pos.x;y0=S.pos.y;go('fall');say('fall',cause==='foam'?1:.8);};
 const closeTube=()=>{S.tubeBest=Math.max(S.tubeBest,S.tubeTime);S.inTunnel=false;};
 const stand=(g:StandGrade)=>{S.grade=g;S.wobble=g==='wobbly'?1:g==='good'?.35:0;S.s=clamp(S.s,.3,.72);S.v=S.spec.peelSpeed;go('popup');S.stands++;S.missed=0;say('stand',g==='perfect'?1:g==='good'?.7:.4);};
 const gradeOf=(late:number)=>{const a=Math.abs(late);return a<=G.perfect?'perfect':a<=G.good?'good':'wobbly';};

 function before(i:RideInput,dt:number){
  const H=S.spec.H,c=waveSpeed(H),pressed=i.hold&&!was,released=!i.hold&&was;
  // The surfer who never touches anything is shown how: the second good wave is paddled and stood up by itself.
  const hold=i.hold||auto&&S.eta<1.7&&S.eta>-.1;
  S.paddling+=((hold?1:0)-S.paddling)*(1-Math.exp(-dt*(hold?7:1.5)));
  if(pressed)say('paddle',1);
  if(S.phase==='sit'&&hold&&S.eta<7)go('paddle');
  if(S.phase==='paddle'&&!hold&&S.paddling<.12)go('sit');
  // On the board you look out to sea; paddling, you turn round and go with the wave.
  turnTo(S.phase==='paddle'?-.95:PI/2,S.phase==='paddle'?5.5:3,dt);
  const own=S.phase==='paddle'?2.1*S.paddling*ease(1-Math.abs(S.th+.95)/1.6):0,dx=(own-c)*dt;
  S.x+=dx;S.seaX+=c*dt;approach();
  S.eta=(S.x-best())/Math.max(1,c-own);
  S.ring=S.letGo?0:clamp(1-S.eta/1.6,0,1);
  if(!S.letGo){
   if(released&&S.eta<G.early&&S.eta>-.3)armed=true;
   if(pressed&&S.eta>.1){armed=false;S.grade='';}
   if(S.eta<=0&&S.x>.32*H&&(S.paddling>.2||armed)){// caught: from here the wave carries the board
    const t=tAtX(S.x);const b=stageOf(S.D,S.spec.tunnelLen),lo=tOfHeight(0,b),hi=tOfHeight(1,b);S.s=clamp((t-lo)/(hi-lo),.05,.9);S.v=S.spec.peelSpeed;x0=S.th;
    go('lift');say('catch',1);S.rides++;
    if(armed){const g=S.grade||'wobbly';stand(g==='perfect'||g==='good'?g:'wobbly');}
    place(tOf(S.s,b));return;
   }
   if(released&&S.eta<G.early&&S.eta>0){S.grade=gradeOf(S.eta) as StandGrade;if(S.grade==='wobbly')say('early',1);}
  }else if(pressed&&S.eta<4)say('early',.5);
  if(!passed&&S.x<-.5*H){passed=true;say(S.letGo?'wavePass':'missed',1);if(!S.letGo){S.missed++;go('sit');}}
  if(S.x<-6.8-2.6*H)next(36,false);// far enough for the camera to be past it as well
 
  place(tAtX(S.x));
 }

 function lift(i:RideInput,dt:number){
  // Lying on the face, carried. Let go = stand up; hold too long and the wave stands you up anyway, a bit wobbly.
  S.eta=-S.pt;S.ring=1;S.paddling=Math.max(0,S.paddling-dt);
  S.seaX+=waveSpeed(S.spec.H)*dt;S.D+=(.95-S.D)*(1-Math.exp(-dt*1.2));S.s+=(.5-S.s)*(1-Math.exp(-dt*2.2));turnTo(-.6,4,dt);
  S.z=zOfD(S.D,S.waveTime+=dt,S.spec);place(tOf(S.s,stageOf(S.D,S.spec.tunnelLen)));
  if(!i.hold&&(was||auto))stand(auto?'good':gradeOf(S.pt) as StandGrade);
  else if(S.pt>G.autoStand)stand('wobbly');
  else if(!i.hold&&S.pt>.2)stand('wobbly');
 }

 function ride(i:RideInput,dt:number,up:number){
  const sp=S.spec,H=sp.H,Vp=sp.peelSpeed,b=stageOf(S.D,sp.tunnelLen),wall=sp.dir;// the wave is on your right when it breaks to +z
  const climb=up>0?clamp(i.y+i.x*wall,-1,1)*up:0;S.climb=climb;
  const hold=i.hold&&up>=1;S.stall+=((hold?1:0)-S.stall)*(1-Math.exp(-dt*8));
  // Heading. The board trims itself; the thumb takes over as far as it is pushed. In the tunnel both keep you off the roof and the floor.
  const inside=clamp((-.1-S.D)/.7,0,1),mid=.5-.12*inside+(1-inside)*.09*Math.sin(S.rideTime*1.1),pull=Math.abs(climb);
  const self=clamp((mid-S.s)*(1.5+1.6*inside),-.45,.45);
  const steep=G.steep*(1-.45*inside);
  let want=climb*steep+self*(1-pull*(1-.35*assist*inside));
  want=Math.min(want,.05+(.95-.33*inside-S.s)*5);want=Math.max(want,-.05-(S.s-(climb<-.6?LOWEST+.02:.06+.12*assist*inside))*5);
  // Off the top: come up fast and the board snaps round by itself. Slow, it glides along the top.
  const rise=S.v*Math.sin(S.th);
  if(snap>0){snap-=dt;want=-.85;}
  else if(S.s>.84&&rise>2.1&&inside<.2){snap=.42;S.v-=.5;S.snaps++;say('snap',clamp(rise/6,.3,1));}
  // Far out in front and turning at the top: the cutback, back towards the breaking part.
  const cut=S.D>1.15&&S.s>.55&&climb<-.35&&S.v>Vp*.8;if(cut&&!carveOn)S.cuts++;
  turnTo(want,snap>0?11:G.answer,dt);S.th=clamp(S.th,-1.25,1.25);
  // Speed: down is faster, up is slower; a hard turn low on the face adds some (the pump).
  if(gift<0&&S.rideTime>G.gift&&S.tubeTime<=0&&!gave)gift=0;
  if(gift>=0){gift+=dt;if(gift>G.giftFor){gift=-1;gave=true;}}
  S.gift=gift>=0;const pocket=gift>=0&&assist>0?-2.1:S.rideTime>G.longest?1.4:G.pocket,back=Math.max(0,S.D-pocket),trim=S.stall>.5?1+clamp((G.stallAt-Math.max(0,S.tubeTime-G.creepAfter)*G.creep-S.D)*.36,-.44,.34):S.D>pocket?1-.34*clamp(back/2,0,1):1+.42*clamp((pocket-S.D)/(S.D>-.5&&gift<0?.9:1.6),0,1);
  let a=-G.gravity*Math.sin(S.th)-G.trim*(S.v-Vp*trim)-(cut?3.4:0);
  const pumping=S.thRate>1.2&&S.s<.5&&S.th<.7&&S.v<Vp*1.75?S.thRate*1.15:0;a+=pumping;
  // Down on the flat water in front there is no push left: the wave catches up, and the lip with it.
  a-=clamp((.1-S.s)/.2,0,1)*(S.D>-1.7?3.4:0);
  if(pumping>1.6&&S.pump<=0){S.pump=1;say('pump',1);}S.pump=Math.max(0,S.pump-dt*2.2);
  S.v=clamp(S.v+a*dt,Vp*.42,Vp*2);
  const rate=(S.v*Math.cos(S.th)-Vp)/H;S.D+=rate*dt;S.s+=S.v*Math.sin(S.th)/(faceLength(b)*H)*dt;S.s=clamp(S.s,LOWEST,.97);
  S.waveTime+=dt;S.seaX+=waveSpeed(H)*dt;S.z=zOfD(S.D,S.waveTime,sp);
  const b2=stageOf(S.D,sp.tunnelLen);place(tOf(S.s,b2));
  const turn=Math.abs(S.thRate)*S.v/(Vp*2.6);S.carve+=(clamp(turn,0,1)-S.carve)*(1-Math.exp(-dt*14));
  if(S.carve>.5&&!carveOn){carveOn=true;say('carve',S.carve);}else if(S.carve<.25)carveOn=false;
  // The tunnel.
  const end=-1.7-sp.tunnelLen,now=b2>2.55&&S.D>end-.9&&sp.hollow>=.6;
  if(now&&!S.inTunnel){S.inTunnel=true;say('tunnelIn',1);}
  if(S.inTunnel){gave=true;S.tubeTime+=dt;S.tubeTotal+=dt;
   if(!now&&S.D>-1.2){closeTube();S.lastTube=S.tubeTime;if(S.tubeTime>.8){S.joy=1;S.v=Math.min(Vp*1.9,S.v+2.4);say('tunnelOut',clamp(S.tubeTime/4,.3,1));}S.tubeTime=0;}}
  S.tube+=((S.inTunnel?1:0)-S.tube)*(1-Math.exp(-dt*3));
  S.joy=Math.max(0,S.joy-dt/2.2);S.wobble=Math.max(0,S.wobble-dt*.8);
  if(up<1)return;
  // Why you fall. 1: the lip comes down on you: too low while it is being thrown.
  sideView(S.D,TIP_T,sp,view);const tx=view[0]*H,ty=view[1]*H,hx=S.pos.x+S.normal.x*1.15,hy=S.pos.y+S.normal.y*1.15;
  const under=b2>1.45&&S.s<.12&&hx>tx-.5;S.lipNear=under?clamp((b2-1.45)/1.1,0,1):Math.max(0,S.lipNear-dt*3);
  if(S.lipNear>.35&&!near){near=true;say('lipNear',S.lipNear);}else if(S.lipNear<=0)near=false;
  lipT=under&&(ty<hy+.7||b2>2.6)?lipT+dt:0;if(lipT>G.lipGrace*(.4+.6*assist)){fall('lip');return;}
  // 2: the foam at the end of the tunnel reaches your back.
  S.foamNear=clamp((end+2.2-S.D)/1.3,0,1);if(S.foamNear>.3&&!foamCue){foamCue=true;say('foamNear',1);}else if(S.foamNear<=.05)foamCue=false;
  foamT=S.D<end+1.05?foamT+dt:Math.max(0,foamT-dt*2);if(foamT>G.foamGrace*(.4+.6*assist)){fall('foam');return;}
  if(S.D<end+.55){fall('foam');return;}
  // Over the back: out in front, at the top, still asking for up. Or the wave has carried you long enough.
  upHeld=S.D>1.05&&S.s>.8&&climb>.6?upHeld+dt:0;
  if(upHeld>.55||S.rideTime>G.longest&&!S.inTunnel&&S.D>.95){go('kickout');x0=S.t;say('kickout',1);}
 }

 function kickout(dt:number){
  const H=S.spec.H;S.waveTime+=dt;S.seaX+=waveSpeed(H)*dt;S.tube*=1-dt*3;S.carve*=1-dt*4;S.stall=0;S.lipNear=0;S.foamNear=0;
  S.D+=(1.35-S.D)*(1-Math.exp(-dt*3));S.z=zOfD(S.D,S.waveTime,S.spec);turnTo(1.35,4,dt);
  sideView(S.D,x0,S.spec,view);const speed=clamp(S.pt/.4,.35,1)*4.6/H;x0-=speed/Math.max(.8,Math.hypot(view[2],view[3]))*dt;
  if(x0<=.1){S.x=at.pos.x;S.v=0;S.joy=.8;go('sit');restart();say('sit',1);return;}
  place(x0);S.x=S.pos.x;
 }
 const restart=()=>{S.gift=false;gift=-1;gave=false;S.missed=0;auto=false;passed=true;S.lastTube=S.tubeTime||S.lastTube;S.tubeTime=0;S.rideTime=0;S.wobble=0;S.foamNear=0;S.lipNear=0;S.carve=0;S.tube=0;S.stall=0;S.v=0;S.eta=99;};

 function fallen(dt:number){
  // Rolled over in the foam for a moment, then the picture fills with foam and you are behind the wave, out again.
  const H=S.spec.H;S.waveTime+=dt;S.seaX+=waveSpeed(H)*dt;S.foamNear=0;S.lipNear=0;S.carve=0;S.stall=0;
  S.D+=(Math.max(S.D,.4-S.spec.tunnelLen)-S.D)*(1-Math.exp(-dt*4))-dt*.1;S.z=zOfD(S.D,S.waveTime,S.spec);const u=S.pt;
  S.pos.x=x0+(H*.95-x0)*ease(u/.8);S.pos.y=y0*(1-ease(u/.55))+.35*Math.sin(Math.min(1,u/.9)*PI);S.pos.z=S.z;S.normal.x=0;S.normal.y=1;S.normal.z=0;
  S.cover=clamp((u-.95)/.2,0,1);
  if(S.cover>=1&&!covered){covered=true;say('cover',1);restart();S.x=-5*H;S.th=PI/2;S.thRate=0;S.seaX+=S.pos.x-S.x;next(47,S.falls===2);passed=true;go('back');place(-1);say('surface',1);}
 }
 function out(dt:number){// up with a snort, onto the board, sitting, 2.4 s
  const c=waveSpeed(S.spec.H);S.cover=clamp(1-(S.pt-.12)/.35,0,1);S.x-=c*dt;S.seaX+=c*dt;approach();S.eta=(S.x-best())/c;turnTo(PI/2,3,dt);place(-1);
  if(S.pt>2.4){passed=false;S.joy=0;go('sit');say('sit',1);}
 }

 function step(i:RideInput){
  const dt=STEP;S.time+=dt;S.pt+=dt;
  switch(S.phase){
   case'sit':case'paddle':S.joy=Math.max(0,S.joy-dt/2.2);before(i,dt);break;
   case'lift':lift(i,dt);break;
   case'popup':S.rideTime+=dt;S.ring=0;if(S.pt<G.popup)S.th+=(-.28-S.th)*(1-Math.exp(-dt*6));ride(i,dt,0);if(S.pt>=G.popup&&S.phase==='popup'){if(S.grade==='perfect')S.v+=1.2;else S.v=Math.min(S.v,S.spec.peelSpeed);go('ride');auto=false;}break;
   case'ride':S.rideTime+=dt;ride(i,dt,1);break;
   case'kickout':kickout(dt);break;
   case'fall':fallen(dt);break;
   case'back':out(dt);break;
  }
  was=i.hold;
 }
 let left=0;
 S.x=o.first===false?30:17;S.seaX=0;const far=S.x;next(far,o.first!==false);S.waveNo=1;place(-1);
 return{state:S,step,
  /** Advance by a frame; never more than a tenth of a second, so a hiccup does not throw anybody off. */
  update(dt:number,i:RideInput){left+=Math.min(.1,Math.max(0,dt));let n=0;while(left>=STEP){left-=STEP;step(i);n++;}return n;},
  /** The water right under the board now (for the tests: the board may never leave it by more than 5 cm). */
  onWater:()=>S.phase!=='fall',
 };
}

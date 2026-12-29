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
import {createMates} from './rideMates';
import {createTricks,TRICK} from './rideTricks';
import {closingIn,createSets,pickWave,rushAt,seeded,type RideWave,type WaveKind} from './rideWaves';
import {DUCK,GUEST_D,createDuck,goneOf,guestWave} from './duckSim';// DUCK hook
import {SET_PATTERN,waveForm,TIP_T,TROUGH_T,WAVE_PRESETS,dOfStage,sideView,stageOf,tOfHeight,waveAt,wavePoint,waveSpeed,dOfZ,zOfD,type WavePoint,type WaveSpec} from './waveShape';

export const STEP=1/120;
export type RidePhase='sit'|'paddle'|'lift'|'popup'|'ride'|'air'|'kickout'|'fall'|'back'|/* DUCK hook */'duck';
export type StandGrade=''|'perfect'|'good'|'wobbly';
/** A wipeout, s: the tumble until the picture fills with foam, then coming up and climbing on. */
export const WIPE={tumble:1.15,/** Seconds under water after a fall (rideHost shows them). */below:.48,back:1.2} as const;
export type FallCause=''|'lip'|'foam'|'air';
/** What the ride tells the sound, the spray and the coach (rideAudio.ts, rideCoach.ts). */
/** The best of this visit, the ride you are on included, as it stands: points of one ride and the longest tunnel in seconds. */
export interface BestRide{rides:number;points:number;tunnel:number}
export const bestRide=(S:{score:number;bestScore:number;tubeBest:number;tubeTime:number;stands:number}):BestRide=>({rides:S.stands,points:Math.max(S.bestScore,S.score),tunnel:Math.max(S.tubeBest,S.tubeTime)});
export type RideEvent='wavePass'|'paddle'|'early'|'missed'|'catch'|'stand'|'carve'|'snap'|'pump'|'lipNear'|'tunnelIn'|'foamNear'|'tunnelOut'|'fall'|'cover'|'surface'|'sit'|'kickout'
 |'turn'|'air'|'land'|'closing'|'made'|'cutback'|'ready'|'give'|'giveEarly'|'spin'|'flip'|'juggle'|'bicycle'|'ballUp'|'ballAway'|'trick'|'slide'|'ballComing'|'touch'|'ballLost'|'oneTwo'|'danger'|'mult'|/* DUCK hook */'duckDown'|'duckOver'|'duckUp'|'duckRolled';
/** What the ride counts. `points` = this one thing. */
export type ScoreKind='tunnel'|'turn'|'soft'|'air'|'made'|'cutback'|'slide'|'trick'|'pass'|'touch'|'oneTwo'|'carry'|/* DUCK hook */'dive';
/** The stick as the thumb gives it: x right, y up, each -1..1; `hold` = the one button, `touch` = a thumb is on the screen (in the air: at rest = grab). */
export interface RideInput{x:number;y:number;hold:boolean;touch?:boolean;/** DUCK hook: a swipe down (or the down key) while you wait. */dive?:boolean}

/** The kindness dials. Tuned with the three simulated players (scripts/surf/players). */
export const RIDE={
 /** Windows round the best moment to let go (s). */
 perfect:.28,good:.65,early:1.5,autoStand:2.2,
 popup:.62,
 /** Steepest heading the thumb can ask for (rad), and how quickly the board answers (1/s). */
 steep:1.12,answer:12,
 gravity:6.4,trim:.9,
 /** Where the board settles ahead of the breaking point, and where it settles in the tunnel while the button is held (units of H). */
 pocket:.7,stallAt:-2.5,creepAfter:4,creep:.6,
 /** Every wave has a hollow stretch: when nobody has asked for the tunnel after this many seconds, the wave runs a little ahead and lays it over you. */
 gift:8,giftFor:5.2,
 lipGrace:.3,foamGrace:.65,
 /** The jump: up the face this fast (m/s) and at least this share of the wave's own speed, thumb still up at the top. Then the pull of the earth, and the slowest and fastest throw. */
 airRise:2.6,airSpeed:.68,airPull:9.81,/** Leaving the lip costs more the faster you are: no throw comes closer to this than about nine tenths (m/s, and more for every metre of wave). */airMost:6.3,airMostH:.66,/** How much of the wave's own rise the lip gives you on top. */airLift:.06,/** Between two jumps: this long on the face first (s), for turns. */airRest:1.5,
 /** Seconds the board may slide along the lip. */
 slide:1.7,
 /** Thumb down this close to the moment at the top (s) = a clean turn. */
 cleanTurn:.3,
 /** Ride points that bring the next bigger wave, by level. */
 grow:[120,350,800],
 /** The giant's lip: whoever is slower than the wave right under it has this long (s) to get going (thumb down) or to ask for the tunnel (button). */
 lipCatch:1.6,
 /** So many different things on one ride, and everything counts double, three times, four times. */
 mixes:[3,5,7],
} as const;
const G=RIDE,PI=Math.PI;
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
const ease=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u);

/** Height s to t. Below 0 lies the flat water in front of the wave, where the lip comes down. */
export const LOWEST=-.45;/** Below this height the length of the water counts as it is. */const FOOT=.45;
const tOf=(s:number,stage:number)=>s>=0?tOfHeight(s,stage):TROUGH_T-s*.12;
export type RideSim=ReturnType<typeof createRideSim>;
export interface RideOptions{spec?:WaveSpec;/** 1 = the kindest. */assist?:number;/** The very first visit lets one small wave go by first. */first?:boolean;/** Another visit, other waves. */seed?:number;/** Start with this size of wave (0..3; tests, pictures). */level?:number;/** Always this very wave (tests, pictures). */only?:RideWave;onEvent?:(e:RideEvent,strength:number)=>void}

export function createRideSim(o:RideOptions={}){
 // Of `spec` only the way it breaks counts: the waves of the visit come from rideWaves.
 const dir=(o.spec??WAVE_PRESETS.green).dir,small:WaveSpec={...WAVE_PRESETS.green,H:1.3,peelSpeed:3.3,dir},rnd=seeded(o.seed??11);
 const assist=clamp(o.assist??1,0,1),say=o.onEvent??(()=>{});
 const at:WavePoint=wavePoint(),view=[0,0,0,0];
 const L=new Float64Array(41);// length of the rideable face by stage, units of H
 const measure=(w:WaveSpec)=>{for(let k=0;k<=40;k++){const D=dOfStage(k/10,w.tunnelLen);let n=0,px=0,py=0;for(let q=0;q<=24;q++){sideView(D,tOfHeight(q/24,k/10),w,view);if(q)n+=Math.hypot(view[0]-px,view[1]-py);px=view[0];py=view[1];}L[k]=Math.max(.5,n);}};
 const faceLength=(b:number)=>{const f=clamp(b,0,4)*10,i=Math.min(39,Math.floor(f));return L[i]+(L[i+1]-L[i])*(f-i);};
 const S={
  phase:'sit' as RidePhase,/** Seconds in this phase. */pt:0,time:0,
  /** This wave: its shape and its own clock (waveAt's time). */
  spec:small as WaveSpec,/** SHOT hook: 1 = seen in slow motion, you cannot fall; 2 = the lens is under water as well. */shot:0,/** The camera button would start it now. */film:false,waveTime:0,seaX:0,waveNo:0,letGo:false,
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
  lipNear:0,foamNear:0,/** 0..1 the giant's lip hangs over a slow surfer: 1 = it lands. */danger:0,
  joy:0,/** The wave is laying its tunnel over you by itself. */gift:false,cause:'' as FallCause,/** 0..1 foam over the whole picture (the camera may cut under it). */cover:0,/** Seconds still under water after a fall. */below:0,
  rides:0,stands:0,falls:0,missed:0,rideTime:0,snaps:0,cuts:0,
  /** This wave: what kind, how big a surfer it is for (0..3), how long it runs; how fast it breaks now (1 = its own speed) and seconds until it closes ahead (99 = not). */
  kind:'friendly' as WaveKind,level:o.level??0,length:32,rush:1,closing:99,
  /** Points of this ride, of the best ride and of the last one; `flow` 0..1 = different things in a row; `gained` = the newest one. */
  /** Different things on this ride (tricks, a slide, a tunnel you asked for, a one-two) and what everything counts times now. */mix:0,mult:1,
  /** The ride that just ended, for the card on the screen: `no` counts up. */result:{no:0,points:0,best:'',kind:'' as ScoreKind|'',bestPoints:0,tube:0,mix:0,cause:'' as FallCause,airs:0,/** Highest jump of the ride (m), and whether nobody of this visit was higher. */high:0,highBest:false,record:false,giant:false},
  score:0,bestScore:0,lastScore:0,flow:0,gained:{kind:'soft' as ScoreKind,points:0,no:0},turns:0,airs:0,landed:0,made:0,
  /** In the air: height over the water (m), 0..1 of the flight, and where the board comes down. */
  airH:0,airU:0,/** 0..1: how hard the last landing was (fall speed against the slope, nose down softens it); the highest jump of the visit and of this ride (m over the lip). */slam:0,airBest:0,airRide:0,/** Metres the white water of a broken wave lifts you while it rolls through under you (you sat instead of diving): the board stays on top of it. */foamUp:0,/** Tricks (rideTricks.ts): turn, flip, grab, ball, the name on the screen. */air:null as unknown as ReturnType<typeof createTricks>['air'],/** 0..1 sliding along the lip, board across. */slide:0,slides:0,/** Metres above the lip at the top of the last jump, and seconds in the air. */airTop:0,airTime:0,/** A friend worth looking at (they want the ball, or it is on its way): how much, and where. */watch:{k:0,x:0,y:0,z:0},/** 1..0 the foot that gives the ball. */kick:0,landing:{x:0,y:0,z:0,nx:0,ny:1,nz:0},
  /** The dive under a wave (duckSim.ts). */duck:null as unknown as ReturnType<typeof createDuck>['state'],// DUCK hook
  /** The sea behind this wave, as it is drawn (waveShape.ts Sea): the next wave stands `gap` metres further out, `heights[0]` high; `no` counts the changes nobody can see, `gone` 0..1 = this wave has run out towards the beach. */
  sea:{gap:77,heights:[2.8,2.6,2.2,1.6,1.4,1.6,1.8,2.8],first:70,each:70,no:0,was:2.8,gone:0},
 };
 const duck=createDuck();S.duck=duck.state;let guestFor=0;// DUCK hook
 const tricks=createTricks((e,k)=>{if(e==='ballUp')mates.take(S);else if(e==='ballAway')mates.away(S,false);else if(e==='bicycle')mates.away(S,true);say(e,k);});S.air=tricks.air;
 const landed={q:0,p:0,again:false};
 const mates=createMates(rnd,(e,k)=>{if(e==='oneTwo')fresh('One-two');if(e==='give')gain('pass',k>.9?120:80);else if(e==='touch')gain('touch',40);else if(e==='oneTwo'){gain('oneTwo',150);S.v=Math.min(S.spec.peelSpeed*1.7,S.v+1.2);}say(e,k);},assist);
 let wave:RideWave=o.only??pickWave(S.level,'',rnd,dir),lastKind:ScoreKind|''='',downAt=-9,cleanFor=0,turnRise=0,flown=0,steered=false,closed=false,used=false,slideT=0,dropped=0,lent=0,busyThumb=0,landedAt=-9,insideAt=-9,fellNow=false,tubeRide=0,airs0=0;
 const flight={/** 1/s, along the wave: at the lip, at the landing. */r0:0,r1:0,th:0,vx:0,off:0,x:0,y:0,D:0,rate:0,T:1,x1:0,y1:0,vy:0,nx:0,ny:1,nz:0,tx:1,ty:0,ax:0,ay:0,az:1,s:1};
 let armed=false,was=false,snap=0,upHeld=0,lipT=0,foamT=0,carveOn=false,near=false,foamCue=false,warned=false,auto=false,passed=false,x0=0,y0=0,covered=false,gift=-1,gave=false;
 const go=(p:RidePhase)=>{S.phase=p;S.pt=0;};
 /** Points: more for something different from the last thing, more while it flows. */
 const gain=(kind:ScoreKind,points:number)=>{const p=Math.round(points*S.mult*(1+S.flow)*(kind===lastKind&&kind!=='tunnel'?.6:1)/10)*10;if(p<=0)return;S.score+=p;if(points>=20&&p>topGain){topGain=p;topKind=kind;}S.flow=Math.min(1,S.flow+(kind===lastKind?.05:kind==='soft'?.08:.25));lastKind=kind;S.gained.kind=kind;S.gained.points=p;S.gained.no++;};
 const mixed_=new Set<string>();let topGain=0,topKind:ScoreKind|''='',topTrick='',topPoints=0,asked=0,steeredRides=0,giants=0;
 /** Something this ride had not seen yet. */
 const fresh=(what:string)=>{if(mixed_.has(what))return;mixed_.add(what);S.mix=mixed_.size;let m=1;for(const n of G.mixes)if(S.mix>=n)m++;if(m>S.mult){S.mult=m;say('mult',m/4);}};
 const best=()=>S.spec.H*.72;// x of the best moment: low on the face, the wave just lifting the tail
 let catchD=o.first===false?1.15:3.2,catchV=0;const Dcatch=()=>catchD;

 /** A giant is seen coming for longer. */
 const sets=createSets(seeded((o.seed??1)+977));
 const farOut=()=>{const l=S.level;return(l>2?74:l>1?62:l>0?58:38)*sets.now.gap;};
 /** The next wave of the set, far out. z stays, so nothing jumps along the coast; x jumps with the frame. */
 const pick=(letGo:boolean)=>{let w=wave;if(!letGo){w=o.only??pickWave(S.level,S.stands&&o.level===undefined&&(giants||wave.kind!=='giant')/* a giant nobody rode comes again */?wave.kind:'',rnd,dir,sets.now.size);sets.next(S.level);}const guest=letGo&&S.stands+S.falls>0;/* DUCK hook: a broken wave to dive under */return{w,letGo,guest,gap:0,at:0,D:guest?GUEST_D:letGo?3.2:1.15,spec:guest?guestWave(dir):letGo?small:w.spec};};
 const take=(n:ReturnType<typeof pick>,far:number)=>{
  const was0=S.x,letGo=n.letGo;S.seaX+=S.x-far;S.x=far;S.letGo=letGo;wave=n.w;if(!letGo){S.kind=wave.kind;S.length=wave.length;}mates.jump(far-was0);S.duck.guest=n.guest;S.spec=n.spec;measure(S.spec);catchD=n.D;catchV=0;ahead=null;S.sea.gone=waveForm.u[7]=waveForm.u[11]=0;S.waveNo++;passed=false;auto=!letGo&&S.missed>0;armed=false;S.grade='';
  S.foamUp=0;approach();
 };
 let pace=1,seen=0;
 const next=(far:number,letGo:boolean)=>{pace=1;take(pick(letGo),far);const Q=S.sea,H=S.spec.H;Q.was=H;Q.gap=lull();Q.each=Q.first=Q.gap/waveSpeed(H)*S.spec.peelSpeed;Q.heights=SET_PATTERN.map(k=>k*H).concat(H);};
 /**
  * THE CHANGE OF WAVE NOBODY SEES. The next wave is chosen as soon as this one is behind you. It stands in the drawn sea already (S.sea), one gap further out: gap, height and
  * breaking point glide to what it needs, while this wave runs on to the beach and sinks (`gone`). When you lie CLEAR times its height behind it the frame moves over by exactly that gap.
  */
 let ahead:ReturnType<typeof pick>|null=null,fresh_=false/* just chosen */,restAt=-9;const CLEAR=7.2,/** the lens stands so far on the beach side of you: it must be clear as well */LENS=9,/** and the lens has settled (s after the ride) */SETTLE=5.4;
 const plan=()=>{const H=S.spec.H,all=6+4.6*H+farOut(),n=pick(guestNow()),q=n.spec,deep=Math.max(CLEAR*H+LENS,(restAt+SETTLE-S.time)*waveSpeed(H)-S.x),far=Math.max(all-deep,CLEAR*q.H,.72*q.H+(6.6-n.D)*q.H/q.peelSpeed*waveSpeed(q.H));n.gap=far+deep;n.at=deep;ahead=n;fresh_=true;};
 /** The usual way to the next wave while nobody has chosen it. */
 const lull=()=>6+4.6*S.spec.H+(S.stands?[58,72,72,70][Math.min(3,S.level)]:38);
 /** The new wave comes on as fast as it was seen to come behind the last one, and gathers its own speed from there: before, it crept and then ran from one picture to the next. */
 const PICK_UP=4.2/* m/s2 */,sea=(c:number,dt:number)=>c*(pace=Math.min(1,pace+PICK_UP*dt/c));
 /**
  * The seas behind this one glide to where the next wave needs them. Nothing starts or stops with a jerk (Dec 27 2026: they moved at one rate from the picture in which the next wave was chosen to the picture in which
  * it became the wave: a swell began to grow at once, stopped at once, came slower or faster by up to 5 m/s, and then ran up to its own speed within half a second). `glide` is the gentlest way to be somewhere at a
  * given time with a given speed. The next wave arrives with its own speed, so nothing changes when it becomes the wave.
  */
 const glide=(left:number/* still to go */,v:number,end:number/* speed at the end */,T:number/* s */)=>(6*left-(4*v+2*end)*T)/(T*T);
 let young=0,vGap=0,vHigh=0,vFirst=0,offFirst=0;const seaOn=(dt:number,v:number/* how fast this wave leaves you, m/s */)=>{const Q=S.sea,H=S.spec.H,A=ahead,gap0=Q.gap,c0=waveSpeed(H)*pace;
  const ease_=(now:number,want:number,rate:number,most:number)=>rate+clamp(clamp((want-now)*.9,-most,most)-rate,-1.6*dt,1.6*dt);
  if(A){const q=A.spec,T=Math.max(.12,(S.x+A.at)/Math.max(1,v)),own=c0-waveSpeed(q.H),u=S.x+Q.gap-.72*q.H;
   vGap=clamp(vGap+clamp(T<1.5?(own-vGap)*2.2/T:glide(A.gap-Q.gap,vGap,own,T),-9,9)*dt,-6,6);Q.gap+=vGap*dt;
   vHigh+=glide(q.H-Q.heights[0],vHigh,0,T)*dt;Q.heights[0]+=vHigh*dt;
   // where it will break moves by itself while it comes: only what is wrong with it is glided away
   const first=(A.D+wayOn(u)/waveSpeed(q.H)*q.peelSpeed/q.H)*q.H-S.D*H;if(fresh_){fresh_=false;offFirst=Q.first-first;vFirst=0;}
   vFirst+=glide(-offFirst,vFirst,0,T)*dt;offFirst+=vFirst*dt;Q.first=first+offFirst;}
  else{vGap=ease_(Q.gap,lull(),vGap,2.5);Q.gap+=vGap*dt;vHigh=0;vFirst=ease_(Q.first,Q.each,vFirst,6);Q.first+=vFirst*dt;}
  seen=c0-(Q.gap-gap0)/dt;Q.each+=clamp((Q.gap/waveSpeed(H)*S.spec.peelSpeed-Q.each)*1.5,-6,6)*dt;
  const g=ease((-S.x-4.6*H)/((CLEAR-4.6)*H+LENS-2))/* not before the lens is down from it */;Q.gone=waveForm.u[7]=S.phase==='sit'||S.phase==='paddle'||S.phase==='duck'?Math.max(Q.gone,.94*g):Q.gone;};
 const shift=()=>{const Q=S.sea,n=ahead!,D=(S.D*S.spec.H+Q.first)/n.spec.H,u=S.x+Q.gap-.72*n.spec.H;n.D=D-u/waveSpeed(n.spec.H)*n.spec.peelSpeed/n.spec.H;/* it breaks where it was seen to break; the rest it makes up on its way in */Q.was=S.spec.H;Q.first=Q.each;vGap=vHigh=vFirst=0;Q.heights.shift();Q.heights.push(n.spec.H*SET_PATTERN[(Q.no+=1)%7]);take(n,S.x+Q.gap);pace=clamp(seen/waveSpeed(S.spec.H),.05,1);young=waveForm.u[11]=1;/* a swell so far: its wall and its foam grow in while it is still far out */};
 /** Metres the breaking point still has to run while the wave has `u` metres to come: all of them before it reaches you, an eighth once it is under you, and a soft bend between the two (it was a corner: the water under you, just
  *  lifting you, changed its speed in one picture, 2 to 3 points on a phone). */
 const wayOn=(u:number)=>u>=1.5?u:u<=-1.5?u*.12:u+.88*(1.5-u)*(1.5-u)/6;
 /** While you wait, the breaking point is wherever it must be to arrive just behind you. */
 const approach=()=>{const c=waveSpeed(S.spec.H);S.D=Dcatch()+wayOn(S.x-best())/c*S.spec.peelSpeed/S.spec.H;clock();};
 const clock=()=>{S.waveTime=(S.spec.dir*S.z-S.D*S.spec.H)/S.spec.peelSpeed;};
 /** t of the water at x metres (clean wave, or the back of a broken one); -1 = open flat sea. */
 const tAtX=(x:number,D=S.D)=>{const H=S.spec.H,q=x/H;sideView(D,1,S.spec,view);if(q>=view[0])return -1;sideView(D,0,S.spec,view);if(q<=view[0])return -1;
  let front=D>.6,a=0,b=1;if(!front&&stageOf(D,S.spec.tunnelLen)<3.95){/* DUCK hook: in front of a thrown wave you float on the flat water, not on its back */sideView(D,.86,S.spec,view);if(q>view[0]){a=.86;front=true;}else b=.45;}for(let i=0;i<22;i++){const m=(a+b)/2;sideView(D,m,S.spec,view);if(view[0]<q)a=m;else b=m;}return(a+b)/2;};
 const place=(t:number)=>{
  if(t<0){at.pos.x=S.x;at.pos.y=0;at.pos.z=S.z;at.normal.x=0;at.normal.y=1;at.normal.z=0;at.tangent.x=1;at.tangent.y=0;at.along.x=0;at.along.y=0;at.along.z=S.spec.dir;at.stage=stageOf(S.D,S.spec.tunnelLen);}
  else waveAt(S.D,t,S.waveTime,S.spec,at);
  orient(t);
 };
 const orient=(t:number)=>{
  S.t=t;S.stage=at.stage;
  const c=Math.cos(S.th),s=Math.sin(S.th);let x=at.along.x*c-at.tangent.x*s,y=at.along.y*c-at.tangent.y*s,z=at.along.z*c;
  const n=at.normal,d=x*n.x+y*n.y+z*n.z;x-=n.x*d;y-=n.y*d;z-=n.z*d;const l=1/(Math.hypot(x,y,z)||1);
  S.nose.x=x*l;S.nose.y=y*l;S.nose.z=z*l;S.normal.x=n.x;S.normal.y=n.y;S.normal.z=n.z;S.pos.x=at.pos.x;S.pos.y=at.pos.y;S.pos.z=at.pos.z;
 };
 const turnTo=(want:number,rate:number,dt:number,most=99/* rad/s */)=>{const a=rate*rate*(want-S.th)-2*.92*rate*S.thRate;S.thRate=clamp(S.thRate+a*dt,-most,most);S.th+=S.thRate*dt;};
 const fall=(cause:FallCause)=>{if(S.shot&&S.phase==='ride')return;/* SHOT hook */if(cause==='foam'&&S.tubeTime>.8)gain('tunnel',Math.pow(S.tubeTime,1.15)*25);/* the time in there still counts, a little */S.cause=cause;S.falls++;S.lastTube=S.tubeTime;closeTube();covered=false;x0=S.pos.x;y0=S.pos.y;fellNow=true;go('fall');say('fall',cause==='foam'?1:.8);};
 const closeTube=()=>{tubeRide=Math.max(tubeRide,S.tubeTime);S.tubeBest=Math.max(S.tubeBest,S.tubeTime);S.inTunnel=false;};
 const stand=(g:StandGrade)=>{S.grade=g;S.wobble=g==='wobbly'?1:g==='good'?.35:0;{const s=S.s,b=S.stage;S.s=clamp(s,.3,.72);wasS+=S.s-s;slipT+=tOf(s,b)-tOf(S.s,b);}/* the height you ride at: you glide there */S.v=S.spec.peelSpeed;go('popup');S.stands++;S.missed=0;say('stand',g==='perfect'?1:g==='good'?.7:.4);};
 const gradeOf=(late:number)=>{const a=Math.abs(late);return a<=G.perfect?'perfect':a<=G.good?'good':'wobbly';};

 /**
  * What you do goes on. When the wave has you, when you stand, land or fall, the rules of the next part ask for another speed at once: it came in one picture, up to 14 m/s along the wave and up its face, 17 at a fall
  * (Dec 27 2026), and the lens, the board and the whole sea with it. Now the speed you had is carried over: it changes by at most `soft` m/s2 while a part begins, and never by more than `free`.
  */
 const FLOW={soft:45,free:160,from:.25,to:.6/* s */} as const;let goD=0,goS=0/* 1/s, as you really moved */,wasD=0,wasS=0;
 const heightAt=(t:number,b:number)=>{const lo=tOfHeight(0,b);return t<0?0:(t-lo)/(tOfHeight(1,b)-lo);};
 const heightNow=()=>S.phase==='sit'||S.phase==='paddle'?heightAt(S.t,S.stage):S.s;
 const even=(now:number,old:number,rate:number,most:number,dt:number)=>{const d=(now-old)/dt-rate;return Math.abs(d)<=most*dt?now:old+(rate+Math.sign(d)*most*dt)*dt;};
 const most_=()=>FLOW.soft+(FLOW.free-FLOW.soft)*ease((S.pt-FLOW.from)/(FLOW.to-FLOW.from));
 let slipT=0,slipV=0;/* caught late, high on a giant: the board glides down into the part you ride in, it does not snap there */const slip=(dt:number)=>{if(!slipT)return 0;slipV+=(-49*slipT-14*slipV)*dt;slipT+=slipV*dt;if(Math.abs(slipT)<1e-4&&Math.abs(slipV)<1e-3)slipT=slipV=0;return slipT;};
 let drift=0;/* what is left of the speed along the crest after a ride, m/s */let outward=false,outV=0;/* paddling out to sea, towards the next wave */
 function before(i:RideInput,dt:number){
  if(S.duck.guest)catchD+=clamp(GUEST_D-catchD,-3*dt,3*dt);else/* DUCK hook */{const late=S.paddling>.06&&!passed,left=(S.letGo||S.eta<1.15&&S.paddling<.06&&!armed?3.2/* not yours after all: it lifts you gently, further along */:1.15)-catchD,acc=(late?30:6)*dt;/* it turns away softly: it began and stopped in one picture */catchV+=clamp(clamp(left*(late?12:2.4),late?-5:-1.4,1.6)-catchV,-acc,acc);catchD+=catchV*dt;}const H=S.spec.H,c=waveSpeed(H);
  // DUCK hook: a swipe down at any time; the button (or any thumb) when the wave coming is one you let go
  duck.watch(S.x,S.D,H,c);if(!i.dive)swiped=false;if(i.dive&&!swiped||i.hold&&S.letGo&&S.duck.lead<DUCK.offer){swiped=!!i.dive;duck.begin(H);S.paddling=0;S.ring=0;S.grade='';armed=false;go('duck');say('duckDown',1);dive(i,dt);return;}
  const pressed=i.hold&&!was,released=!i.hold&&was;
  // The surfer who never touches anything is shown how: the second good wave is paddled and stood up by itself.
  const hold=i.hold||auto&&S.eta<1.7&&S.eta>-.1;
  S.paddling+=((hold?1:0)-S.paddling)*(1-Math.exp(-dt*(hold?7:1.5)));
  if(pressed)say('paddle',1);
  if(S.phase==='sit'&&hold)go('paddle');
  // far off, too small or gone by: you paddle out to meet the next one and it comes sooner; then you turn round for the wave that is yours. While a wave lifts you nothing changes
  const free=(!S.duck.guest||passed)&&(S.x<-3*H||S.eta>(S.letGo?2.5:outward?3.3:4));outward=S.phase==='paddle'&&free;
  if(S.phase==='paddle'&&!hold&&S.paddling<.12)go('sit');
  // On the board you look out to sea; paddling, you turn round and go with the wave.
  const round=S.phase==='paddle'&&!outward&&!S.letGo;/* a wave you let go, or one to dive under, you keep looking at */turnTo(round?-.95:PI/2,round?(S.eta<1.5?2.6:2)/* round for the wave together with the lens, quicker when you are late */:2,dt,1.3/* no faster than a head turns with it */);S.z+=drift*dt;drift*=Math.exp(-dt*1.6);
  outV+=((outward&&S.phase==='paddle'?-2.2*S.paddling:0)-outV)*(1-Math.exp(-dt*3));
  const own=outV+(S.phase==='paddle'&&!outward?2.1*S.paddling*ease(1-Math.abs(S.th+.95)/1.6):0)+(S.duck.guest&&S.x<1.7*H&&S.x>.35*H?c*.4:0)/* DUCK hook: white water takes you along */,cs=sea(c,dt),dx=(own-cs)*dt;
  S.x+=dx;S.seaX+=cs*dt;approach();S.foamUp=S.duck.guest?1.25*ease((2.35-S.x/H)/.75)*ease((S.x/H+1.6)/1.3):0;
  S.eta=(S.x-best())/Math.max(1,c-own);
  S.ring=S.letGo?0:clamp(1-S.eta/1.6,0,1);
  if(!S.letGo){
   if(released&&S.eta<G.early&&S.eta>-.3)armed=true;
   if(pressed&&S.eta>.1){armed=false;S.grade='';}
   if(S.eta<=0&&S.x>.32*H&&S.D<1.7&&(S.paddling>(H>4?.04/* on a steep big wave a late thumb still gets the ride: sitting there it would throw you up like a lift */:.2)||armed)){// caught: from here the wave carries the board
    const t=tAtX(S.x);const b=stageOf(S.D,S.spec.tunnelLen),lo=tOfHeight(0,b),hi=tOfHeight(1,b);{const h=(t-lo)/(hi-lo);S.s=clamp(h,.05,.9);wasS+=S.s-h;}S.v=S.spec.peelSpeed;x0=S.th;heldUp=clamp(1+goD*H/S.spec.peelSpeed,0,1);
    go('lift');say('catch',1);S.rides++;
    if(armed){const g=S.grade||'wobbly';stand(g==='perfect'||g==='good'?g:'wobbly');}
    slipT=t-tOf(S.s,b);slipV=0;place(tOf(S.s,b)+slipT);return;
   }
   if(released&&S.eta<G.early&&S.eta>0){S.grade=gradeOf(S.eta) as StandGrade;if(S.grade==='wobbly')say('early',1);}
  }
  if(!passed&&S.x<-.5*H){passed=true;say(S.letGo?'wavePass':'missed',1);if(!S.letGo){S.missed++;restAt=S.time;go('sit');}}
  if((passed||S.letGo)&&!ahead)plan();/* nobody rides a wave you let go: the one behind it comes in from the horizon meanwhile */seaOn(dt,c-own);if(ahead&&S.x<-ahead.at&&S.time>restAt+SETTLE-.4)shift();
 
  place(tAtX(S.x));
 }

 /** DUCK hook: after every second ride one broken wave rolls in first, to dive under. */
 const guestNow=()=>{if(S.letGo||S.stands<1||S.stands%2||guestFor===S.stands||o.level!==undefined)return false;guestFor=S.stands;return true;};
 /** DUCK hook: under the wave. The sea moves on as while you wait; duckSim.ts says how deep, where the nose points and what it was worth. */
 function dive(i:RideInput,dt:number){
  const H=S.spec.H,c=waveSpeed(H),K=S.duck,own=duck.step(S.x,S.D,H,c,!!i.dive||i.hold,dt);S.paddling=0;S.ring=0;
  // the breaking part comes over you while you are down: that is the picture you dive for
  if(!K.guest)catchD+=clamp((K.passed?1.6:K.rise>=0?3.2:K.lead<1.05?(K.grade?-1.95:-1.05)/* not before the moment is judged */:catchD)-catchD,-3.1*dt,(K.passed?1.2:5)*dt);
  {const cs=sea(c,dt);S.x+=(own-cs)*dt;S.seaX+=cs*dt;}approach();S.eta=(S.x-best())/c;turnTo(PI/2,7,dt);S.z+=drift*dt;drift*=Math.exp(-dt*1.6);seaOn(dt,c-own);
  if(K.over>.35&&!diveOver){diveOver=true;say('duckOver',K.rolled>.1?1:.7);}if(K.rolled>.3&&!diveRolled){diveRolled=true;say('duckRolled',1);}
  const sunk=ease(Math.min(1,K.k*1.5));place(tAtX(S.x));if(K.t<=dt*1.5)wasFlat=S.pos.y,offFlat=0;if(Math.abs(S.pos.y-wasFlat)>.35)offFlat+=wasFlat-S.pos.y;/* as the lip is thrown the water over you is another part of the wave from one step to the next (its wall, then its back): you do not feel that down there */wasFlat=S.pos.y;offFlat*=Math.exp(-7*dt);const flat=S.pos.y+offFlat,N=S.normal,V=S.nose;
  S.pos.x=S.x;S.pos.y=flat*(1-sunk)-K.deep*K.k*(.6+.4*sunk)+.10*H*K.over*K.k;
  // the board: from the slope of the water you lie on to level, then nose down or up, then turned about by a wave that has you
  {const p=K.pitch,cp=Math.cos(p),sp=Math.sin(p),r=K.rolled*.7*Math.sin(K.t*5.3),ny=N.y+(1-N.y)*sunk,nx=N.x*(1-sunk),nl=Math.hypot(nx,ny),ax=nx/nl,ay=ny/nl,vx=-ay,vy=ax;
   V.x=vx*cp-ax*sp;V.y=vy*cp-ay*sp;V.z=0;const qx=vx*sp+ax*cp,qy=vy*sp+ay*cp;N.x=qx*Math.cos(r);N.y=qy*Math.cos(r);N.z=Math.sin(r);}
  if(duck.end){const g=K.grade;if(S.x<goneOf(H))passed=true;if(g==='clean'||g==='good'){gain('dive',DUCK.points[g]);S.joy=g==='clean'?.7:.35;}else if(g==='early'||g==='late')S.joy=.8;
   duck.finish();diveOver=diveRolled=false;S.eta=99;go('sit');say('duckUp',g==='clean'?1:g==='good'?.7:g==='free'?.4:.2);K.grade=g;}
 }
 let diveOver=false,diveRolled=false,swiped=false,wasFlat=0,offFlat=0;
 function lift(i:RideInput,dt:number){
  // Lying on the face, carried. Let go = stand up; hold too long and the wave stands you up anyway, a bit wobbly.
  S.eta=-S.pt;S.ring=1;S.paddling=Math.max(0,S.paddling-dt);
  S.seaX+=waveSpeed(S.spec.H)*dt;{const m=most_()/S.spec.H;S.D=even(S.D+(.95-S.D)*(1-Math.exp(-dt*1.2)),S.D,goD,m,dt);S.s=Math.min(.97,even(S.s+(.5-S.s)*(1-Math.exp(-dt*2.2)),S.s,goS,m/faceLength(S.stage),dt));}turnTo(-.6,4,dt);
  longWas=faceLength(S.stage);S.waveTime+=dt*(1-heldUp);heldUp*=Math.exp(-dt*6);S.z=zOfD(S.D,S.waveTime,S.spec);place(tOf(S.s,stageOf(S.D,S.spec.tunnelLen))+slip(dt));
  if(!i.hold&&(was||auto))stand(auto?'good':gradeOf(S.pt) as StandGrade);
  else if(S.pt>G.autoStand)stand('wobbly');
  else if(!i.hold&&S.pt>.2)stand('wobbly');
 }

 function ride(i:RideInput,dt:number,up:number){
  const sp=S.spec,H=sp.H,Vp=sp.peelSpeed,hard=S.level/3*(S.kind==='giant'?[.15,.45,.8][Math.min(2,giants)]:1)/* the first giants are patient with you */,b=stageOf(S.D,sp.tunnelLen),wall=sp.dir;// the wave is on your right when it breaks to +z
  const climb=up>0?clamp(i.y+i.x*wall,-1,1)*up:0;S.climb=climb;
  if(climb<-.25)downAt=downAt<0?S.time:downAt;else if(climb>.1)downAt=-9;if(Math.abs(climb)>.3||i.hold)steered=true;
  // The wave itself runs faster or slower along its length; a stretch that closes ahead is announced.
  S.rush=rushAt(wave.sections,S.rideTime);S.closing=closingIn(wave.sections,S.rideTime);
  if(S.closing<1.7&&!closed){closed=true;say('closing',hard);}else if(closed&&(S.closing<0?S.rush<=1.001&&S.closing<-.6:S.closing>1.7)){closed=false;if(S.D>-.6&&up>=1){S.made++;gain('made',60+50*S.level);say('made',1);}}
  // One button: with the ball at your feet it gives the ball, else it slows you down.
  if(i.hold&&!was&&up>=1&&mates.press(S)){used=true;S.kick=1;}if(!i.hold)used=false;
  const hold=i.hold&&up>=1&&!used;if(hold)asked=1.5;else if(!S.inTunnel)asked=Math.max(0,asked-dt);S.stall+=((hold?1:0)-S.stall)*(1-Math.exp(-dt*8));
  // Heading. The board trims itself; the thumb takes over as far as it is pushed. In the tunnel both keep you off the roof and the floor.
  const inside=clamp((-.1-S.D)/.7,0,1),mid=.5-.15*inside+(1-inside)*.09*Math.sin(S.rideTime*1.1),pull=Math.abs(climb);
  const self=clamp((mid-S.s)*(1.5+1.6*inside),-.45,.45);
  const steep=G.steep*(1-.45*inside)*(1-.22*clamp((.6-S.D)/.6,0,1));
  let want=climb*steep+self*(1-pull*(1-.35*assist*inside));
  want=Math.min(want,.05+(.95-.45*inside-S.s)*5);want=Math.max(want,-.05-(S.s-(climb<-.6?LOWEST+.02:.06+.12*assist*inside))*5);
  // Off the top: come up fast and the board snaps round by itself. Slow, it glides along the top.
  const rise=S.v*Math.sin(S.th);
  // Thumb down just as you get there = a clean turn: no speed lost, a fan of spray. Thumb still up and really fast = you fly.
  if(snap>0){snap-=dt;want=-.85-.2*(cleanFor<0?1:0);}
  else if(S.s>.84&&rise>1.5&&inside<.2){const kind=S.level<1?assist:0,fast=climb>.35-.15*kind&&rise>G.airRise-.8*kind&&S.v>Vp*(G.airSpeed-.22*kind)&&S.D>.02&&S.D<3.6&&up>=1&&S.rideTime>.9&&(!S.airs||S.rideTime-landedAt>G.airRest);
   if(fast&&S.s<.93)want=Math.max(S.th,.6);// still going up: the lip is next
   else if(fast){launch(i);S.pt=dt;air(i,dt);return;}
   else if(rise>1.9&&(climb<.4||S.D<.02||S.D>3.4)){snap=.42;S.snaps++;turnRise=rise;cleanFor=G.cleanTurn;say('snap',clamp(rise/6,.3,1));}}
  // Up there without the speed to fly: the board goes across and slides along the lip.
  const sliding=up>=1&&snap<=0&&S.s>.8&&climb>.3&&S.th<.5&&inside<.1;if(sliding){slideT+=dt;if(slideT>.22&&slideT-dt<=.22){S.slides++;say('slide',.8);}if(slideT>G.slide)want=Math.min(want,-.5);}else{if(slideT>.55){fresh('Slide');gain('slide',130*Math.min(slideT,G.slide));}slideT=0;}
  S.slide+=((sliding&&slideT>.22&&slideT<G.slide?1:0)-S.slide)*(1-Math.exp(-dt*9));tricks.settle(dt);
  if(cleanFor>0){cleanFor-=dt;if(downAt>0&&S.time-downAt<G.cleanTurn){cleanFor=-1;S.turns++;S.v=Math.min(Vp*1.7,S.v+.5);gain('turn',(30+75*clamp((turnRise-2.1)/3.6,0,1))*(1+.5*clamp((1.6-S.D)/1.4,0,1)));say('turn',clamp(turnRise/6,.4,1));}else if(cleanFor<=0){cleanFor=0;S.v-=.4;gain('soft',30);}}
  if(snap<=0&&cleanFor<0)cleanFor=0;
  // Far out in front and turning at the top: the cutback, back towards the breaking part.
  const cut=S.D>1.15&&S.s>.55&&climb<-.35&&S.v>Vp*.8;if(cut&&S.time-flown>2.5){flown=S.time;S.cuts++;gain('cutback',50);say('cutback',.8);}
  turnTo(want,snap>0?11:G.answer,dt);S.th=clamp(S.th,-1.25,1.25-.35*inside/* in the tunnel never straight at the roof */);
  // Speed: down is faster, up is slower; a hard turn low on the face adds some (the pump).
  const busy=mates.ball.place==='toYou'||mates.ball.place==='yours'||mates.ball.place==='toMate';/* the ball first, but not for ever */
  busyThumb+=((Math.abs(climb)>.3?1:0)-busyThumb)*(1-Math.exp(-dt*(Math.abs(climb)>.3?4:.7)));const playing=busyThumb>.25&&!hold&&gift<0&&S.tubeTime<=0;
  if(gift<0&&S.rideTime>G.gift+6*hard&&S.tubeTime<=0&&!gave&&(!busy||S.rideTime>G.gift+7)&&S.D<1.3)gift=0;
  if(gift>=0){gift+=dt;if(gift>G.giftFor){gift=-1;gave=true;}}
  S.gift=gift>=0;const pocket=gift>=0&&assist>0?-2.1:S.rideTime>S.length?1.4:G.pocket+(playing?.45:.2)*(1+Math.sin(S.rideTime*.8-1.2))*.75+(playing?.25+(S.level?0:.35)/* a small wave: further out, or the lens has no room */:0),back=Math.max(0,S.D-pocket),trim=S.stall>.5?1+clamp((Math.max(G.stallAt,.6-sp.tunnelLen)-Math.max(0,S.tubeTime-G.creepAfter*(1-.45*hard))*G.creep*(1+.8*hard)-S.D)*.36,-.44,.34):S.D>pocket?1-.34*clamp(back/2,0,1):1+(.42-.17*hard)*clamp((pocket-S.D)/(S.D>-.5&&gift<0?.9:1.6),0,1);
  // Whoever plays with the wave is carried along: out on the open wall, back to the steep part, out again. Only the button (or the wave's gift) brings the tunnel.
  const drive=playing?11*clamp((pocket-S.D)/.9,0,1)*busyThumb:0;
  let a=drive-G.gravity*Math.sin(S.th)-G.trim*(S.v-Vp*trim*(1+(S.rush-1)*(1-hard)))-(cut?3.4:0);
  /* a drop from high up, turned tightly at the bottom, keeps its speed for the way up */if(S.th<-.35&&S.s<.75&&!S.inTunnel)dropped=Math.min(1,dropped+dt*2.6);else if(S.th>.5||S.s>.8)dropped=Math.max(0,dropped-dt*2.5);const pumping=S.thRate>1.2&&S.s<.5&&S.th<.7&&S.v<Vp*(1.75+.2*dropped)?S.thRate*(1.15+2*dropped):0;a+=pumping;
  const before_=a;// Nobody has flown yet: the first time a thumb asks for up, the wave gives a push.
  if(assist>0&&S.level<2&&S.airs<2&&climb>.3&&S.s>.25&&inside<.3)a+=(S.airs?3.5:7)*assist*climb;
  // Down on the flat water in front there is no push left: the wave catches up, and the lip with it.
  /* what the wave gives you on the way up carries you along the crest, not over it: the speed for a high jump is the one you brought from the way down */lent=Math.max(0,lent+((S.th>.1?drive+(a-before_):0)-lent*(S.th<-.2?5:.9))*dt);
  a-=clamp((.1-S.s)/.2,0,1)*(S.D>-1.7?3.4:0);
  if(pumping>1.6&&S.pump<=0){S.pump=1;say('pump',1);}S.pump=Math.max(0,S.pump-dt*2.2);
  S.v=clamp(S.v+a*dt,Vp*.42,Vp*2.1);
  const rate=(S.v*Math.cos(S.th)-Vp*S.rush)/H;const soft=most_()/H;S.D=even(S.D+rate*dt,S.D,goD,soft,dt);{// low down the water lies long and flat: there the same speed covers less of the face, more and more of it (it was all at once: 30 m/s became 10 in one picture)
   const mean=faceLength(b),had=goS*longWas*H,to_=S.v*Math.sin(S.th),lim=most_()*dt,go_=Math.abs(to_-had)<=lim?to_:had+Math.sign(to_-had)*lim,s=S.s;let long=mean;
   if(s<FOOT){sideView(S.D,tOf(s,b),sp,view);const m=Math.hypot(view[2],view[3]);for(let k=0;k<3;k++){const e=go_*dt/(long*H),q=Math.abs(e)<1e-4?1e-4:e;long=m*Math.abs(tOf(s+q,b)-tOf(s,b))/Math.abs(q);long=Math.max(mean*.3,long+(mean-long)*ease(s/FOOT));}}/* over the very step you take: near the trough the height says little about the way */
   longWas=long;S.s=s+go_*dt/(long*H);if(S.s<s)S.s=Math.max(S.s,s-Math.max(0,s-LOWEST)*7*dt);else S.s=Math.min(S.s,s+Math.max(0,.97-s)*14*dt);/* the end of the flat water, the top of the wall: you run out, you do not hit it */}S.s=clamp(S.s,LOWEST,.97);
  S.waveTime+=dt*S.rush*(1-heldUp);heldUp*=Math.exp(-dt*6);S.seaX+=waveSpeed(H)*dt;S.z=zOfD(S.D,S.waveTime,sp);
  const b2=stageOf(S.D,sp.tunnelLen);place(tOf(S.s,b2)+slip(dt));
  const turn=Math.abs(S.thRate)*S.v/(Vp*2.6);S.carve+=(clamp(turn,0,1)-S.carve)*(1-Math.exp(-dt*14));
  if(S.carve>.5&&!carveOn){carveOn=true;say('carve',S.carve);}else if(S.carve<.25)carveOn=false;
  // The tunnel.
  const end=-1.7-sp.tunnelLen,now=b2>2.55&&S.D>end-.9&&sp.hollow>=.6;
  if(now&&!S.inTunnel){S.inTunnel=true;say('tunnelIn',1);}
  if(S.inTunnel){gave=true;S.tubeTime+=dt;S.tubeTotal+=dt;
   if(!now&&S.D>-1.2){closeTube();S.lastTube=S.tubeTime;if(S.tubeTime>.8){S.joy=1;S.v=Math.min(Vp*1.9,S.v+2.4);if(asked>0&&S.tubeTime>2)fresh('Tunnel');gain('tunnel',Math.pow(S.tubeTime,1.15)*60);if(mates.ball.carried&&mates.ball.place==='yours'){mates.ball.carried=false;gain('carry',100);}say('tunnelOut',clamp(S.tubeTime/4,.3,1));}S.tubeTime=0;}}
  S.tube+=((S.inTunnel?1:0)-S.tube)*(1-Math.exp(-dt*3));
  S.joy=Math.max(0,S.joy-dt/2.2);S.wobble=Math.max(0,S.wobble-dt*.8);
  if(up<1)return;
  // Why you fall. 1: the lip comes down on you: too low while it is being thrown.
  sideView(S.D,TIP_T,sp,view);const tx=view[0]*H,ty=view[1]*H,hx=S.pos.x+S.normal.x*1.15,hy=S.pos.y+S.normal.y*1.15;
  const under=b2>1.45&&S.s<.12&&hx>tx-.5;S.lipNear=under?clamp((b2-1.45)/1.1,0,1):Math.max(0,S.lipNear-dt*3);
  if(S.lipNear>.35&&!near){near=true;say('lipNear',S.lipNear);}else if(S.lipNear<=0)near=false;
  lipT=under&&(ty<hy+.7||b2>2.6)?lipT+dt:0;if(lipT>G.lipGrace*(.4+.6*assist)){fall('lip');return;}
  // On the giant the lip comes for whoever dawdles under it: first a shadow and a growl, then it lands. Speed or the tunnel saves you.
  {const lazy=S.kind==='giant'&&S.D<.42&&S.D>-1.5&&!hold&&S.stall<.3&&gift<0&&!asked&&S.v<Vp*S.rush*1.03;S.danger=clamp(S.danger+(lazy?dt/(G.lipCatch*(.6+.4*assist)):-dt/.45),0,1);if(S.danger>.22&&!warned){warned=true;say('danger',1);}else if(S.danger<=0)warned=false;if(S.danger>=1){fall('lip');return;}}
  // 2: the foam at the end of the tunnel reaches your back.
  S.foamNear=clamp((end+2.2-S.D)/1.3,0,1);if(S.foamNear>.3&&!foamCue){foamCue=true;say('foamNear',1);}else if(S.foamNear<=.05)foamCue=false;
  foamT=S.D<end+1.05?foamT+dt:Math.max(0,foamT-dt*2);if(foamT>G.foamGrace*(1-.35*hard)*(.4+.6*assist)){fall('foam');return;}
  if(S.D<end+.55){fall('foam');return;}
  // Over the back: out in front, at the top, still asking for up. Or the wave has carried you long enough.
  upHeld=S.D>1.05&&S.s>.8&&climb>.6?upHeld+dt:0;
  if(S.inTunnel)insideAt=S.rideTime;
  if(upHeld>G.slide+.9||S.rideTime>S.length&&!S.inTunnel&&S.D>.95&&(S.rideTime-Math.max(landedAt,insideAt)>1.9&&S.s>-.1&&S.pos.x<S.spec.H+2&&Math.abs(S.thRate)<2||S.rideTime>S.length+8)/* first out of a landing, a turn or the tunnel: the ride ends on the face, in peace */){go('kickout');restAt=S.time;x0=S.t;say('kickout',1);}
 }

 /** Off the top and over it: a real throw (straight in the wave's frame, one arc), down to the upper half of the face a little further along. */
 const landS=()=>.44+.16*clamp((S.spec.H-2.3)/4.7,0,1.45);
 function launch(i:RideInput){
  // What the board does at the lip is what you get: its speed along the face, split by its angle into up and along; the climb has already cost its share (see gravity). Steep and fast = high, flat and fast = long and low.
  waveAt(S.D,S.t,S.waveTime,S.spec,at);const H=S.spec.H,A=flight,rise=(S.v-Math.min(lent*.8,S.v*.4))*Math.sin(S.th)+G.airLift*waveSpeed(H),most=G.airMost+G.airMostH*H,out=rise/Math.pow(1+Math.pow(rise/most,4),.25),y1=()=>{sideView(A.D+A.rate*A.T,tOf(landS(),stageOf(A.D+A.rate*A.T,S.spec.tunnelLen)),S.spec,view);A.x1=view[0]*H;A.y1=view[1]*H;};
  A.x=S.pos.x;A.y=S.pos.y;A.D=S.D;A.s=S.s;A.vy=Math.max(1.8,-out*at.tangent.y/* the lip stands nearly upright close to the breaking part, further out it lies flatter */);A.vx=clamp(-out*at.tangent.x,-2,1);A.off=0;A.th=Math.max(.12,S.th);A.T=.9;A.rate=0;
  for(let k=0;k<4;k++){A.rate=clamp((S.v*Math.cos(S.th)-S.spec.peelSpeed)/H,(Math.max(.75,S.D-.3)-S.D)/A.T,(Math.max(S.D-.2,Math.min(2.7,S.D+1.1))-S.D)/A.T);y1();A.T=(A.vy+Math.sqrt(A.vy*A.vy+2*G.airPull*Math.max(0,A.y-A.y1)))/G.airPull;}
  y1();S.airTop=A.vy*A.vy/2/G.airPull;S.airTime=A.T;S.slam=0;A.nx=S.normal.x;A.ny=S.normal.y;A.nz=S.normal.z;waveAt(S.D,S.t,S.waveTime,S.spec,at);A.tx=at.tangent.x;A.ty=at.tangent.y;A.ax=at.along.x;A.ay=at.along.y;A.az=at.along.z;A.r0=goD;A.r1=clamp(S.spec.peelSpeed*.32/H,A.rate-.5,A.rate+1.6);snap=0;cleanFor=0;slideT=0;S.airU=0;S.airs++;S.carve=.6;tricks.start(i,S.thRate,A.vy);go('air');say('air',clamp(A.vy/9,.3,1.3));
 }
 /** The way along the wave in a jump: it starts with the speed you had, ends with the one you land with, and is as long as planned (half way you are where the plan has you: the place to land stays in the picture). */
 const along=(u:number)=>{const A=flight,w=1-u;return A.D+A.T*(A.r0*u*w*w*w-A.r1*u*u*u*w+A.rate*u*u*(3-2*u));};
 const below_={x:0,y:0,z:0,nx:0,ny:1,nz:0};/* the water under you */
 function air(i:RideInput,dt:number){
  const A=flight,H=S.spec.H,ls=landS();S.climb=0;S.rush=rushAt(wave.sections,S.rideTime);S.slide*=1-dt*9;
  const u=S.airU=Math.min(1,S.pt/A.T),D=clamp(along(u)+(A.off+=/* a thumb pushed only a little steers, a full swipe is a trick */(Math.hypot(i.x,i.y)<.6?i.x*S.spec.dir*.5*dt*Math.min(1,(1-u)*4):0)),Math.min(A.D,.7),Math.max(A.D,3));S.D=D;S.s=A.s+(ls-A.s)*ease(u);S.waveTime+=dt*S.rush;S.seaX+=waveSpeed(H)*dt;S.z=zOfD(D,S.waveTime,S.spec);S.carve*=1-dt*3;S.lipNear=S.foamNear=S.danger=0;S.tube*=1-dt*5;S.stall=0;
  // The nose goes up with you and comes down with you by itself: the thumb is free for tricks.
  // The nose follows the way you fly, from the very heading you had on the face: steep and fast = up, over, down again; flat = a long low line. A faster throw answers quicker. A hand on the rail or a turn not finished yet keeps it flatter.
  {const busy=S.air.grab>.5||Math.abs(S.air.turn)>.25||Math.abs(S.air.over)>.25,vy=(A.vy-G.airPull*S.pt)/A.vy,path=Math.atan(Math.tan(A.th)*vy);turnTo(vy>0?path:Math.max(-.85,path)*(busy?.25:1),5+4*clamp(A.vy/10,0,1),dt);steered=true;tricks.step(i,dt,A.T-S.pt,S.level);}
  const land=tOf(ls,stageOf(D,S.spec.tunnelLen));{/* the ring lies where you will come down: that place comes towards you as you fly to it, a little slower than the sea itself, so it fits into a narrow picture */const left=Math.max(0,A.T-S.pt),De=left>0?dOfZ(zOfD(D+along(1)-along(u),S.waveTime+left*.8*S.rush,S.spec),S.waveTime,S.spec):D,M=S.landing;waveAt(De,tOf(ls,stageOf(De,S.spec.tunnelLen)),S.waveTime,S.spec,at);M.x=at.pos.x;M.y=at.pos.y;M.z=at.pos.z;M.nx=at.normal.x;M.ny=at.normal.y;M.nz=at.normal.z;}
  waveAt(D,land,S.waveTime,S.spec,at);const L=below_;L.x=at.pos.x;L.y=at.pos.y;L.z=at.pos.z;L.nx=at.normal.x;L.ny=at.normal.y;L.nz=at.normal.z;
  const k=ease(u),mixed=(a:number,b:number)=>a+(b-a)*k,x=A.x+(L.x-A.x)*u+A.vx*S.pt*(1-u)*(1-u)+.38*H/2.6*4*u*(1-u),y=A.y+A.vy*S.pt-.5*G.airPull*S.pt*S.pt+(L.y-A.y1)*u;
  at.pos.x=x;at.pos.y=y;at.normal.x=mixed(A.nx,L.nx);at.normal.y=mixed(A.ny,L.ny);at.normal.z=mixed(A.nz,L.nz);{const q=1/Math.hypot(at.normal.x,at.normal.y,at.normal.z);at.normal.x*=q;at.normal.y*=q;at.normal.z*=q;}
  {const tx=mixed(A.tx,at.tangent.x),ty=mixed(A.ty,at.tangent.y),tl=1/(Math.hypot(tx,ty)||1);at.tangent.x=tx*tl;at.tangent.y=ty*tl;}
  at.along.x=mixed(A.ax,at.along.x);at.along.y=mixed(A.ay,at.along.y);at.along.z=mixed(A.az,at.along.z);orient(land);S.airH=Math.max(0,y-L.y);
  // Pitch and heading are done; the roll: from the rail it left the wall on, over towards level at the top (a flat jump stays on its rail), and onto the slope again.
  {const N=S.normal,V=S.nose,s=Math.sin(PI*u),up=s*s*(.35+.5*clamp(A.th/1,0,1)),d=V.y,wl=1/(Math.hypot(d*V.x,1-d*d,d*V.z)||1),wx=-d*V.x*wl,wy=(1-d*d)*wl,wz=-d*V.z*wl,nx=N.x+(wx-N.x)*up,ny=N.y+(wy-N.y)*up,nz=N.z+(wz-N.z)*up,q=1/(Math.hypot(nx,ny,nz)||1);N.x=nx*q;N.y=ny*q;N.z=nz*q;}
  if(S.air.mode===1||S.air.mode===2)mates.carry(S,S.air,TRICK.pivot);
  if(u<1)return;
  {/* how fast you meet the slope; the board nose down along it takes the edge off */const vn=(G.airPull*A.T-A.vy)*L.ny,flat=1-clamp(-S.th/.5,0,1);S.slam=clamp((vn*(.85+.55*flat)-3.2)/4.5+clamp((S.airTop-2.6)*.08,-.22,.3),0,1);}
  S.s=ls;S.airH=0;landedAt=S.rideTime;upHeld=0;place(land);snap=0;downAt=-9;mates.away(S,false);tricks.land(S.level,landed,S.airTop>2.5?S.slam:0);
  if(!landed.q){fall('air');return;}
  if(landed.q){S.airRide=Math.max(S.airRide,S.airTop);if(S.airTop>S.airBest)S.airBest=S.airTop;}
  const high=(75+51*S.airTop)*(landed.again?.3:1);
  if(landed.q===2){S.landed++;S.joy=Math.max(S.joy,.55);S.v=S.spec.peelSpeed*(1.55-.45*S.slam);S.wobble=Math.max(S.wobble,.45*S.slam);const before=S.score;if(landed.p>0){for(const n of tricks.names)fresh(n);gain('trick',(landed.p+high)*(1+.35*Math.min(5,Math.max(0,S.air.combo-1))));say('trick',S.air.fresh?1:.6);}else gain('air',high);{const got=S.score-before;if(got>topPoints&&S.air.name){topPoints=got;topTrick=S.air.name;}tricks.setPoints(got);}say('land',1+S.slam);}
  else{S.v=S.spec.peelSpeed*.9;S.wobble=1;S.th=Math.min(S.th,.25);S.flow*=.4;const before=S.score;gain('air',landed.p+20);if(S.air.name)tricks.setPoints(S.score-before);say('land',.3);}
  go('ride');
 }

 function kickout(dt:number){
  // Over the shoulder and down the back in one line: the speed along the crest runs out by and by, out to sea you slow down until you lie still and the wave leaves you.
  const H=S.spec.H,c=waveSpeed(H);S.seaX+=c*dt;S.tube*=1-dt*3;S.carve*=1-dt*4;S.stall=0;S.lipNear=0;S.foamNear=0;
  if(S.pt<=dt*1.5){outZ=goD*H+S.spec.peelSpeed*S.rush-S.spec.peelSpeed;outT=goT;}drift=S.spec.dir*(S.spec.peelSpeed+outZ*Math.exp(-4*S.pt))*(1-ease(S.pt/2.6));S.D+=(1.35-S.D)*(1-Math.exp(-dt*1.4));S.z+=drift*dt;clock();turnTo(1.45,2.4,dt,2.6);
  sideView(S.D,x0,S.spec,view);const go_=ease((S.pt-.3)/1.3),speed=(clamp(S.pt/.4,.35,1)*4.6*(1-go_)+c*go_)/H;{const l=Math.max(.8,Math.hypot(view[2],view[3])),r=even(x0-speed/l*dt,x0,outT,FLOW.soft/H/l,dt);outT=(r-x0)/dt;x0=r;}
  if(x0<=.12||S.x<-1.7*H){S.x=at.pos.x;S.v=0;S.joy=.8;go('sit');catchD=S.D-wayOn(S.x-best())/waveSpeed(S.spec.H)*S.spec.peelSpeed/S.spec.H;/* the wave goes on where it was */restart();say('sit',1);return;}
  place(x0);S.x=S.pos.x;
 }
 let outZ=0,outT=0,outX=0,outY=0,outU=.4,heldUp=0,longWas=1/* of the face, where you were a step ago */,goT=0,wasT=0;
 const restart=()=>{
  // The set grows with every ride you bring home; a fall brings a kinder one. The second ride is big for everybody who steers; who only watches stays on the small wave.
  S.lastScore=S.score;S.bestScore=Math.max(S.bestScore,S.score);const fell=fellNow;fellNow=false;
  if(S.rideTime>0){const R=S.result;R.no++;R.points=S.score;R.best=topTrick;R.kind=topKind;R.bestPoints=topPoints;R.tube=Math.max(tubeRide,S.tubeTime);R.mix=S.mix;R.cause=fell?S.cause:'';R.airs=S.airs-airs0;R.high=S.airRide;R.highBest=S.airRide>0&&S.airRide>=S.airBest;S.airRide=0;R.record=S.score>0&&S.score>=S.bestScore&&S.stands>1;R.giant=S.kind==='giant';if(R.giant)giants++;}
  topTrick='';topPoints=topGain=tubeRide=asked=0;topKind='';airs0=S.airs;mixed_.clear();S.mix=0;S.mult=1;S.danger=0;warned=false;
  if(o.level===undefined&&steered){steeredRides++;/* the third wave is the giant, for everybody who steers */if(!S.level)S.level=1;else if(steeredRides===2)S.level=3;else if(S.score>=G.grow[Math.min(2,S.level)]&&S.level<3&&!fell)S.level++;else if(S.level>1&&fell)S.level--;}
  tricks.newRide();landedAt=insideAt=-9;slideT=0;busyThumb=0;S.slide=0;S.score=0;S.flow=0;lastKind='';steered=false;closed=false;used=false;downAt=-9;cleanFor=0;snap=0;S.rush=1;S.closing=99;S.airH=0;foamT=lipT=upHeld=0;foamCue=near=false;S.gift=false;gift=-1;gave=false;S.missed=0;auto=false;passed=true;S.lastTube=S.tubeTime||S.lastTube;S.tubeTime=0;S.rideTime=0;S.wobble=0;S.foamNear=0;S.lipNear=0;S.carve=0;S.tube=0;S.stall=0;S.v=0;S.eta=99;};

 function fallen(dt:number){
  // Rolled over in the foam for a moment, then the picture fills with foam and you are behind the wave, out again.
  tricks.tumble(dt);S.slide*=1-dt*9;const H=S.spec.H;S.waveTime+=dt;S.seaX+=waveSpeed(H)*dt;S.foamNear=0;S.lipNear=0;S.carve=0;S.stall=0;
  S.D=even(S.D+(Math.max(S.D,.4-S.spec.tunnelLen)-S.D)*(1-Math.exp(-dt*4))-dt*.1,S.D,goD,FLOW.soft/H,dt);S.z=zOfD(S.D,S.waveTime,S.spec);const u=S.pt;
  // The cause first: for .4 s you stay on the water, where the foam lifts the tail, the lip pushes or the board digs in.
  if(u<.4){{const low=tOfHeight(.1,stageOf(S.D,S.spec.tunnelLen)),t=S.t<0?low:S.t;sideView(S.D,t,S.spec,view);place(Math.min(1,S.t<0?t:even(t+Math.max(0,low-t)*dt*(S.cause==='lip'?9:5),t,goT,FLOW.soft/H/Math.max(.8,Math.hypot(view[2],view[3])),dt)));}/* it takes you down, it does not drop you: 13 m/s at once from the top of a giant */if(u>dt*1.5){outX=(S.pos.x-x0)/dt;outY=(S.pos.y-y0)/dt;}x0=S.pos.x;y0=S.pos.y;outU=u;}
  else{// then you roll along in the white water in front; the giant's lip throws you further
   const v=u-outU,thrown=S.cause==='lip'&&H>5?1.1+.1*H:.25;{const k=Math.min(1,v/.7),r=Math.min(1,v/.45),up=Math.sin(k*PI);S.pos.x=x0+.7*outX*k*(1-k)*(1-k)+Math.max(H*.95-x0,outX*.7/3,0)*k*k*(3-2*k);const y_=y0*(1-ease(r));S.pos.y=y_+Math.max(-.2,.45*outY*r*(1-r)*(1-r))+thrown*up*up;}S.pos.z=S.z;const n=S.normal,m=1-Math.exp(-dt*9);n.x*=1-m;n.z*=1-m;n.y=Math.sqrt(Math.max(0,1-n.x*n.x-n.z*n.z));}
  S.cover=clamp((u-WIPE.tumble)/.15,0,1);
  // HOOK for looking under water (duck dive): `cover` hides the picture from here until `surface`.
  if(S.cover>=1&&!covered){covered=true;drift=0;say('cover',1);restart();S.x=-5*H;S.th=PI/2;S.thRate=0;S.seaX+=S.pos.x-S.x;next(farOut()+9,S.falls===2);passed=true;go('back');S.below=WIPE.below;place(-1);}
 }
 function out(dt:number){// up like a cork, a shake, the board pulled in by its leash, on it again
  const c=waveSpeed(S.spec.H);if(S.below>0){S.below-=dt;S.pt=0;if(S.below<=0){S.below=0;say('surface',1);}}S.cover=S.below>0?1:clamp(1-(S.pt-.03)/.2,0,1);S.x-=c*dt;S.seaX+=c*dt;approach();S.eta=(S.x-best())/c;turnTo(PI/2,3,dt);place(-1);
  if(S.pt>WIPE.back){passed=false;S.joy=0;go('sit');say('sit',1);}
 }


 function step(i:RideInput,dt=STEP){
  wasD=S.D;wasS=heightNow();wasT=S.t;/* from here: whoever is put somewhere else between two steps (a film, a test) has not raced there */S.time+=dt;if(young>0){young=Math.max(0,young-dt/2.6);waveForm.u[11]=ease(young);}S.pt+=dt;
  switch(S.phase){
   case'sit':case'paddle':S.joy=Math.max(0,S.joy-dt/2.2);before(i,dt);break;
   case'lift':lift(i,dt);break;
   case'duck':dive(i,dt);S.foamUp*=Math.exp(-dt*7)/* you dive while the foam lifts you: down through it, you do not drop (1.2 m in one picture, Dec 28 2026) */;break;// DUCK hook
   case'popup':S.rideTime+=dt;S.ring=0;if(S.pt<G.popup)S.th+=(-.28-S.th)*(1-Math.exp(-dt*6));ride(i,dt,0);if(S.pt>=G.popup&&S.phase==='popup'){if(S.grade==='perfect')S.v+=1.2;else S.v=Math.min(S.v,S.spec.peelSpeed);go('ride');auto=false;}break;
   case'ride':if(S.shot){lipT=foamT=0;S.danger=0;}/* SHOT hook */S.rideTime+=dt;S.flow=Math.max(0,S.flow-dt*.045);ride(i,dt,1);break;
   case'air':S.rideTime+=dt;S.flow=Math.max(0,S.flow-dt*.03);air(i,dt);break;
   case'kickout':kickout(dt);break;
   case'fall':fallen(dt);break;
   case'back':out(dt);break;
  }
  goD=(S.D-wasD)/dt;goS=(heightNow()-wasS)/dt;goT=(S.t-wasT)/dt;
  S.kick=Math.max(0,S.kick-dt/.34);mates.step(S,dt,tAtX2,S.rush);
  {const B=mates.ball,m=mates.all[B.who],W=S.watch,on=S.phase==='ride'&&!S.inTunnel&&(B.place==='mate'?m.arm>.1:B.place==='yours'||B.place==='toYou'||B.place==='toMate'),q=1-Math.exp(-dt*(W.k<.05?60:5));W.k+=((on?1:0)-W.k)*(1-Math.exp(-dt*3));W.x+=(m.pos.x-W.x)*q;W.y+=(m.pos.y-W.y)*q;W.z+=(m.pos.z-S.pos.z-W.z)*q;}
  was=i.hold;
 }
 const tAtX2=(D:number,x:number)=>tAtX(x,D);
 /** "Big waves": the next one is the giant (or the set starts small again). One that is already near rolls by first. */
 const big=(on:boolean)=>{if(o.level!==undefined||S.phase!=='sit'&&S.phase!=='paddle'&&S.phase!=='back')return false;ahead=null;/* chosen again below */steeredRides=on?9:0;S.level=on?3:0;if(on?S.kind==='giant':S.kind==='friendly')return true;if(S.phase==='back')next(farOut()+9,false),passed=true;else if(!S.letGo&&!passed&&S.eta>3.2){S.letGo=true;S.grade='';}return true;};
 S.x=o.first===false?30:17;S.seaX=0;const far=S.x;next(far,o.first!==false);S.waveNo=1;place(-1);
 return{state:S,step,mates,big,
  /** Advance by a frame; never more than a tenth of a second, so a hiccup does not throw anybody off. */
  /** One picture: the time since the last one, all of it, in equal steps of at most STEP. Whole steps with a rest kept for later moved everything 1, 2 or 3 steps from picture to picture: on a phone, and in slow water, the sea and the lens shook. */
  update(dt:number,i:RideInput){const all=Math.min(.1,Math.max(0,dt)),n=Math.ceil(all/STEP-1e-6);for(let k=0;k<n;k++)step(i,all/n);return Math.max(0,n);},
  /** For films and tests: fall now, for this reason. */
  fall,
  /** A tap while you come up: on the board at once. */
  skip(){if(S.phase==='back'&&S.pt>.3)S.pt=Math.max(S.pt,WIPE.back);},
  /** The water right under the board now (for the tests: the board may never leave it by more than 5 cm). */
  onWater:()=>S.phase!=='duck'/* DUCK hook */&&S.phase!=='fall'&&S.phase!=='air',
 };
}

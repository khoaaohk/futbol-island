/**
 * The STADIUM SHUTTLE's timetable (stage 2, Dec 12 2026; design: _recovery-nov20/stadium/RAIL-STUDY-DEC11.md C + E). One 1-car tram
 * runs there-and-back on the shuttle line (shuttleLine.ts) on a 180 s cycle:
 *   Kick-about Sands (dwell 30) -> Stadium (15) -> Lily Pond (30) -> Stadium (15) -> back to Kick-about Sands.
 * Position, speed and doors are a PURE function of the shared clock (trainSchedule.trainClockSec: the relay clock online, the device
 * clock solo), so every player sees the tram in the same place with NO network traffic. Runs: constant-acceleration starts and stops
 * (TRAM_ACCEL / TRAM_DECEL, a tram's service rate) and one cruise speed solved so the cycle is exactly SHUTTLE_PERIOD; it is under
 * TRAM_TOP (7.5 m/s: also under the 8 m/s fast-mover brake). The tram stops with its middle on each platform's middle.
 *
 * The local runner (createShuttleRunner) adds the Island Line's stop-for-people rule (trainSchedule.ts createTrainRunner): a person on
 * the track ahead within LOOK_AHEAD m -> brake to stop STOP_SHORT m before them; behind the table it catches up (+15 %, capped at
 * TRAM_TOP; end dwells run at DWELL_TRIM x). NEW for the shuttle (match-day crowds on the plaza must not deadlock it): after PATIENCE s
 * standing for the same person it CREEPS at CREEP m/s and asks the ride code to slide that person off the track (`push`).
 *
 * PURE: no three.js, no DOM, imports only the pure line table. Pinned by tests/stadium2-shuttle-schedule.cjs.
 */
import {SHUTTLE,SHUTTLE_STOPS,SHUTTLE_XING,SHUTTLE_PLATFORM,shuttleAt,shuttleSide} from './shuttleLine';

export const SHUTTLE_PERIOD=180,TRAM_LENGTH=11,TRAM_HALF=TRAM_LENGTH/2,TRAM_HALF_W=1.2,TRAM_TOP=7.5,TRAM_ACCEL=1.3,TRAM_DECEL=1.3;
export const DWELL_END=30,DWELL_MID=15;
/** Doors: they start to open DOOR_DELAY s after the tram stops and take DOOR_MOVE s; they shut the same way before it leaves. Board
 *  needs BOARD_LEFT s of dwell still to run. */
export const DOOR_DELAY=1.5,DOOR_MOVE=1.2,BOARD_LEFT=4;
/** Stop-for-people (the Island Line's numbers) + the shuttle's patience: creep after PATIENCE s, at CREEP m/s. */
export const LOOK_AHEAD=40,STOP_SHORT=4,BRAKE=2,HELD_V=.6,CATCH_UP=.15,DWELL_TRIM=2,PATIENCE=8,CREEP=.5,ON_TRACK=1.35;/* tram half width 1.2 + .15: the platform edge (1.45) is not on the track */
/** The level crossing (as the Island Line's crossingFor): lamps XING_WARN s before the tram's body reaches the crossing, arms start
 *  down XING_ARM_LEAD s before and take XING_ARM_MOVE s; up again XING_CLEAR s after the body has left (lamps off once they are up). */
export const XING_WARN=8,XING_ARM_LEAD=6,XING_ARM_MOVE=3,XING_CLEAR=1;

const SM=SHUTTLE_STOPS.map(s=>s.sMid);
const D1=SM[1]-SM[0],D2=SM[2]-SM[1];
const K=1/TRAM_ACCEL+1/TRAM_DECEL,RUN_ONE_WAY=(SHUTTLE_PERIOD-2*DWELL_END-2*DWELL_MID)/2;
/** The cruise speed (m/s): (D1 + D2) / v + v K = RUN_ONE_WAY (each leg pays v / 2a + v / 2d over its plain d / v). */
export const TRAM_CRUISE=(RUN_ONE_WAY-Math.sqrt(RUN_ONE_WAY*RUN_ONE_WAY-4*K*(D1+D2)))/(2*K);
const legTime=(d:number)=>d/TRAM_CRUISE+TRAM_CRUISE*K/2;
type Seg={kind:'dwell'|'run';t0:number;dur:number;stop:number;from:number;to:number;dir:1|-1;next:number};
export const SHUTTLE_SEGS:readonly Seg[]=(()=>{const out:Seg[]=[];let t=0;
 const dwell=(stop:number,dur:number,dir:1|-1,next:number)=>{out.push({kind:'dwell',t0:t,dur,stop,from:SM[stop],to:SM[stop],dir,next});t+=dur;};
 const run=(a:number,b:number)=>{const d=Math.abs(SM[b]-SM[a]),dur=legTime(d);out.push({kind:'run',t0:t,dur,stop:-1,from:SM[a],to:SM[b],dir:SM[b]>SM[a]?1:-1,next:b});t+=dur;};
 dwell(0,DWELL_END,1,1);run(0,1);dwell(1,DWELL_MID,1,2);run(1,2);dwell(2,DWELL_END,-1,1);run(2,1);dwell(1,DWELL_MID,-1,0);run(1,0);
 return out;})();
/** The cycle as built (= SHUTTLE_PERIOD to float precision; the test pins it). */
export const SHUTTLE_CYCLE=SHUTTLE_SEGS.reduce((a,s)=>a+s.dur,0);
export const wrapCycle=(t:number)=>((t%SHUTTLE_PERIOD)+SHUTTLE_PERIOD)%SHUTTLE_PERIOD;

export type ShuttleState={/** the tram's middle along the line (m, 0 = north buffer) */s:number;/** speed (m/s, >= 0) */v:number;/** signed acceleration along dir */a:number;
 /** +1 = running / next leaving southward (toward Lily Pond), -1 = northward */dir:1|-1;/** the stop it stands at (index in SHUTTLE_STOPS) or -1 running */at:number;
 /** the next stop (running) or the one it leaves for next (dwelling) */next:number;/** s of dwell left / since it stopped */dwellLeft:number;dwellIn:number;
 /** doors 0 shut .. 1 open */doors:number;/** the cycle time used */t:number;/** segment index */seg:number};
export const newShuttleState=():ShuttleState=>({s:SM[0],v:0,a:0,dir:1,at:0,next:1,dwellLeft:DWELL_END,dwellIn:0,doors:0,t:0,seg:0});
const clamp01=(x:number)=>x<0?0:x>1?1:x;
function segAt(t:number){for(let i=SHUTTLE_SEGS.length-1;i>=0;i--)if(t>=SHUTTLE_SEGS[i].t0)return i;return 0;}
/** The tram at cycle time t (0 .. SHUTTLE_PERIOD; wrapped). */
export function shuttleScheduleAt(t:number,out:ShuttleState=newShuttleState()):ShuttleState{
 t=wrapCycle(t);const i=segAt(t),g=SHUTTLE_SEGS[i],tau=Math.min(g.dur,t-g.t0);out.t=t;out.seg=i;out.dir=g.dir;out.next=g.next;
 if(g.kind==='dwell'){out.s=g.from;out.v=0;out.a=0;out.at=g.stop;out.dwellIn=tau;out.dwellLeft=g.dur-tau;
  out.doors=Math.min(clamp01((tau-DOOR_DELAY)/DOOR_MOVE),clamp01((g.dur-tau-DOOR_DELAY)/DOOR_MOVE));return out;}
 const v=TRAM_CRUISE,ta=v/TRAM_ACCEL,td=v/TRAM_DECEL,da=v*v/(2*TRAM_ACCEL),d=Math.abs(g.to-g.from);let x:number,vel:number,acc:number;
 if(tau<ta){x=TRAM_ACCEL*tau*tau/2;vel=TRAM_ACCEL*tau;acc=TRAM_ACCEL;}
 else if(tau<g.dur-td){x=da+v*(tau-ta);vel=v;acc=0;}
 else{const r=Math.max(0,g.dur-tau);x=d-TRAM_DECEL*r*r/2;vel=TRAM_DECEL*r;acc=-TRAM_DECEL;}
 out.s=g.from+g.dir*x;out.v=vel;out.a=acc;out.at=-1;out.dwellIn=0;out.dwellLeft=0;out.doors=0;return out;}
/** The tram from the shared clock (seconds). Same clock -> same tram on every client. */
export const shuttleAtClock=(clockSec:number,out?:ShuttleState)=>shuttleScheduleAt(wrapCycle(clockSec),out);
/** The tram's front along the line (the end it runs toward). */
export const tramFront=(st:ShuttleState)=>st.s+st.dir*TRAM_HALF;

// ---- the level crossing ----
/** Each pass of the tram's body over the crossing (cycle times it enters / leaves), found once from the table. */
export const XING_PASSES:readonly {enter:number;leave:number}[]=(()=>{const out:{enter:number;leave:number}[]=[],st=newShuttleState(),dt=.01;let inside=false,enter=0;
 for(let t=0;t<SHUTTLE_PERIOD;t+=dt){shuttleScheduleAt(t,st);const hit=st.s+TRAM_HALF>SHUTTLE_XING.s0&&st.s-TRAM_HALF<SHUTTLE_XING.s1;if(hit&&!inside){inside=true;enter=t;}else if(!hit&&inside){inside=false;out.push({enter,leave:t});}}
 if(inside)out.push({enter,leave:SHUTTLE_PERIOD});return out;})();
export type CrossingState={lamps:boolean;/** 0 up .. 1 down */arm:number;/** the tram's body is on the crossing */occupied:boolean};
/** The crossing at cycle time t: pure (every client's gates match its own tram). */
export function shuttleCrossingAt(t:number,out:CrossingState={lamps:false,arm:0,occupied:false}):CrossingState{
 t=wrapCycle(t);out.lamps=false;out.arm=0;out.occupied=false;const P=SHUTTLE_PERIOD;
 for(const p of XING_PASSES){const rel=(x:number)=>{let d=t-x;if(d>P/2)d-=P;if(d<-P/2)d+=P;return d;};const a=rel(p.enter),b=rel(p.leave);
  if(a>=0&&b<=0)out.occupied=true;
  const down=clamp01((a+XING_ARM_LEAD)/XING_ARM_MOVE),up=clamp01((b-XING_CLEAR)/XING_ARM_MOVE);const arm=a>=-XING_ARM_LEAD?Math.min(down,1-up):0;
  if(arm>out.arm)out.arm=arm;if(a>=-XING_WARN&&b<=XING_CLEAR+XING_ARM_MOVE)out.lamps=true;}
 return out;}

// ---- the local runner: stop for people, patience, catch up ----
export type ShuttleRunner={
 /** Advance to clock `clockSec` by dt; `person` = track s of the nearest person ON the track (NaN: clear). Returns the drawn state. */
 step(clockSec:number,dt:number,person:number,out:ShuttleState):ShuttleState;
 /** Back on the timetable at once (far away / off-screen). */reset():void;
 /** s behind the timetable */readonly behind:number;/** s standing for a person */readonly held:number;
 /** true while creeping past PATIENCE: the ride code slides the person off the track */readonly push:boolean;
 /** the cycle time the runner drew (crossings follow it) */readonly t:number};
export function createShuttleRunner():ShuttleRunner{
 let lag=0,v=0,held=0,slow=false,push=false,fresh=true,tDrawn=0;const tmp=newShuttleState(),nx=newShuttleState();
 return {
  step(clockSec,dt,person,out){
   dt=Math.max(0,Math.min(dt,.25));const sched=wrapCycle(clockSec);let tau=wrapCycle(sched-lag);shuttleScheduleAt(tau,tmp);
   if(fresh){fresh=false;v=tmp.v;}
   const front=tramFront(tmp),gapRaw=Number.isFinite(person)?(person-front)*tmp.dir:Infinity,gap=gapRaw>-TRAM_LENGTH?gapRaw-STOP_SHORT:Infinity,blocked=gap<LOOK_AHEAD;
   let adv:number;push=false;
   if(tmp.at>=0){adv=dt*(lag>0&&tmp.dwellLeft>BOARD_LEFT+DOOR_DELAY+DOOR_MOVE&&tmp.at!==1?DWELL_TRIM:1);v=0;
    if(blocked&&gap<=.5&&tmp.dwellLeft<=adv+.05){if(held<PATIENCE)adv=Math.max(0,tmp.dwellLeft-.05);else push=true;}}
   else{const vs=tmp.v,rate=lag>.02?Math.min(1+CATCH_UP,vs>.3?TRAM_TOP/vs:1+CATCH_UP):1;let want=vs*rate;
    if(blocked){const cap=gap<=.05?0:Math.sqrt(2*BRAKE*gap);if(cap<want){want=cap;slow=true;}}
    if(blocked&&held>=PATIENCE&&want<CREEP){want=Math.min(vs*rate,CREEP);push=true;}
    if(slow){v=Math.max(0,Math.min(want,v+TRAM_ACCEL*(1+CATCH_UP)*dt));if(!blocked&&v>=vs-.01)slow=false;}else v=want;
    if(vs>.3)adv=v/vs*dt;else adv=blocked&&gap<=.5&&!push?0:dt*rate;
    if(blocked&&!push&&adv>0){shuttleScheduleAt(tau+adv,nx);if((tramFront(nx)-front)*tmp.dir>Math.max(0,gap)){adv=0;v=0;}}}
   lag=Math.max(0,lag+dt-adv);if(lag>SHUTTLE_PERIOD/2)lag=0;tau=wrapCycle(sched-lag);
   held=blocked&&(tmp.at>=0?tmp.dwellLeft<.2:v<HELD_V)?held+dt:0;
   shuttleScheduleAt(tau,out);if(out.at<0&&slow)out.v=v;tDrawn=tau;return out;},
  reset(){lag=0;v=0;held=0;slow=false;push=false;fresh=true;},
  get behind(){return lag;},get held(){return held;},get push(){return push;},get t(){return tDrawn;},
 };}

// ---- seats + the wire (NO relay change: multiplayer/protocol seat.ts SEAT_SPEED_Q, the stadium "seated" byte) ----
/** 16 seats: 8 a side, benches along the windows facing the aisle, clear of the two door pairs (u = along the car from its middle). */
export const TRAM_SEAT_U:readonly number[]=[-4.5,-3.7,-1.2,-.4,.4,1.2,3.7,4.5];
export const TRAM_SEATS=TRAM_SEAT_U.length*2,TRAM_SEAT_V=.82,TRAM_FLOOR=.55,TRAM_DOOR_U:readonly number[]=[-2.5,2.5];
/** Seat j of the tram whose middle is at s: world x, z and the rider's yaw (facing the aisle; the bench side is j < 8 west, else east). */
export function tramSeat(s:number,j:number,out:{x:number;z:number;yaw:number}){const p=shuttleAt(s),side=j<TRAM_SEAT_U.length?-1:1,u=TRAM_SEAT_U[j%TRAM_SEAT_U.length];
 out.x=p.x+p.tx*u+p.tz*side*TRAM_SEAT_V;out.z=p.z+p.tz*u-p.tx*side*TRAM_SEAT_V;out.yaw=side<0?Math.atan2(p.tz,-p.tx):Math.atan2(-p.tz,p.tx);return out;}
/** The PLATFORM SPOT that stands for seat j at stop i on the wire: a row along the platform's middle, SPOT_STEP m apart (the wire keeps
 *  decimetres; a friend's seated pose is matched within 0.35 m). Old clients draw a shuttle rider sitting / standing here. */
export const SPOT_STEP=.75,SPOT_V=-(SHUTTLE_PLATFORM.v0+1.4);
export function platformSpot(i:number,j:number,out:{x:number;z:number;yaw:number}){const st=SHUTTLE_STOPS[i],sj=st.sMid+(j-(TRAM_SEATS-1)/2)*SPOT_STEP,q=shuttleSide(sj,SPOT_V),p=shuttleAt(sj),side=j<TRAM_SEAT_U.length?-1:1;
 out.x=q.x;out.z=q.z;out.yaw=side<0?Math.atan2(p.tz,-p.tx):Math.atan2(-p.tz,p.tx);return out;}
/** Which (stop, seat) a seated pose at (x, z) stands for, or null (reach: metres). */
export function spotSeat(x:number,z:number,reach=.35):{stop:number;seat:number}|null{const o={x:0,z:0,yaw:0};let best=reach,hit:{stop:number;seat:number}|null=null;
 for(let i=0;i<SHUTTLE_STOPS.length;i++){const st=SHUTTLE_STOPS[i],c=shuttleSide(st.sMid,SPOT_V);if(Math.abs(c.z-z)>8||Math.abs(c.x-x)>3)continue;
  for(let j=0;j<TRAM_SEATS;j++){platformSpot(i,j,o);const d=Math.hypot(o.x-x,o.z-z);if(d<best){best=d;hit={stop:i,seat:j};}}}
 return hit;}
/** The stop whose platform (x, z) is on (inside the 16 x 3 m deck, with a little slack), or -1. */
export function platformStop(x:number,z:number):number{for(let i=0;i<SHUTTLE_STOPS.length;i++){const st=SHUTTLE_STOPS[i];if(z<st.z0-.5||z>st.z1+.5)continue;
 const c=shuttleAt(st.sMid),v=(x-c.x)*c.tz-(z-c.z)*c.tx;/* + = east */if(v<-(SHUTTLE_PLATFORM.v0+SHUTTLE_PLATFORM.depth+.3)||v>-SHUTTLE_PLATFORM.v0+.2)continue;return i;}return -1;}
/** Where a rider steps out: at a stop, on that platform by the tram's middle, 1.2 m in from the edge, facing away from the track (WEST:
 *  at the Stadium that is the Main Entrance); between stops (a stick push stands you up), onto the footpath beside the tram. */
export function exitSpot(st:ShuttleState,out:{x:number;z:number;yaw:number;platform:boolean}){
 if(st.at>=0){const q=shuttleSide(SM[st.at],-(SHUTTLE_PLATFORM.v0+1.2));out.x=q.x;out.z=q.z;out.yaw=-Math.PI/2;out.platform=true;return out;}
 const q=shuttleSide(st.s,6.5);out.x=q.x;out.z=q.z;out.yaw=Math.PI/2;out.platform=false;return out;}
/** Track s of a person at (x, z) if they stand ON the track (within ON_TRACK m of the centre line, between the buffers), else NaN. */
export function personOnTrack(x:number,z:number,shuttleNearest:(x:number,z:number,d:number)=>{s:number;d:number}|null):number{const h=shuttleNearest(x,z,ON_TRACK);return h?h.s:NaN;}
export const SHUTTLE_LEN=SHUTTLE.length;

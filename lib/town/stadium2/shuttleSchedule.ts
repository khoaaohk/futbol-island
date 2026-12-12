/**
 * The STADIUM SHUTTLE's timetable (stage 2, Dec 12 2026; owner's road design: "a little road. two way. for two shuttles going back and
 * forth"). TWO small double-ended electric shuttles on the two-lane shuttle road (shuttleLine.ts), each one:
 *   Kick-about Sands (dwell 20) -> Stadium (12) -> Lily Pond (20) -> Stadium (12) -> back,
 * the second exactly half a cycle behind the first, so when one stands at one end the other stands at the other, and they pass each
 * other between the stops on their own lanes (keep right: southbound = the WEST lane, northbound = the EAST lane). A double-ended
 * shuttle never turns: in its last END_SWING m into an end stop (northbound) / first END_SWING m out of it (southbound start is
 * already west) it swings across to the WEST lane, where the end stops' bays are; the other shuttle is at the other end then.
 * Speeds: a speed profile along each leg (ACCEL / DECEL 1 m/s2, comfortable), TOP 7 m/s, PLAZA_TOP 3 m/s across the plaza (the
 * Stadium stop and the zebra are on it). Everything is a PURE function of the shared clock (trainSchedule.trainClockSec: the relay
 * clock online, the device clock solo): every player sees both shuttles in the same place, NO network traffic.
 * The local runner (createShuttleRunner) adds the island's stop-for-people rule (trainSchedule createTrainRunner): a person in the
 * shuttle's lane ahead within LOOK_AHEAD m -> brake to stop STOP_SHORT m before them and wait (the person is never pushed); after
 * PATIENCE s it sounds its horn every HORN_EVERY s (`horn`); behind the table it catches up (+15 %, capped at the speed limit; end
 * dwells at DWELL_TRIM x). A person holds only the shuttle drawn on THEIR screen (the table is shared, the hold is local).
 * PURE: no three.js, no DOM. Pinned by tests/stadium2-shuttle-schedule.cjs.
 */
import {SHUTTLE,SHUTTLE_STOPS,SHUTTLE_PLATFORM,SHUTTLE_PLAZA_S,SHUTTLE_ROAD,SHUTTLE_EAST_STOP,shuttleAt,shuttleSide,shuttleNearest} from './shuttleLine';

export const SHUTTLE_COUNT=2,BUS_LENGTH=6,BUS_HALF=BUS_LENGTH/2,BUS_HALF_W=1,TOP=7,PLAZA_TOP=3,ACCEL=1,DECEL=1;
export const DWELL_END=20,DWELL_MID=12,END_SWING=16;
/** Boarding: from BOARD_FROM s after it stops until BOARD_LEFT s before it leaves (open sides: no doors). */
export const BOARD_FROM=1,BOARD_LEFT=3;
export const LOOK_AHEAD=30,STOP_SHORT=3,BRAKE=2,HELD_V=.4,CATCH_UP=.15,DWELL_TRIM=2,PATIENCE=6,HORN_EVERY=5;

const SM=SHUTTLE_STOPS.map(s=>s.sMid),DS=.05;
/** The speed limit at s (m/s). */
export const speedLimit=(s:number)=>s>SHUTTLE_PLAZA_S.s0-2&&s<SHUTTLE_PLAZA_S.s1+2?PLAZA_TOP:TOP;
/** One leg a -> b (along s): times at every DS m of the way (a speed profile: accel- and brake-limited, under the speed limit). */
type Leg={from:number;to:number;dir:1|-1;n:number;t:Float64Array;v:Float64Array;dur:number};
function leg(a:number,b:number):Leg{const d=Math.abs(b-a),dir=(b>a?1:-1) as 1|-1,n=Math.ceil(d/DS),ds=d/n,v=new Float64Array(n+1);
 for(let i=0;i<=n;i++)v[i]=speedLimit(a+dir*i*ds);v[0]=0;v[n]=0;
 for(let i=1;i<=n;i++)v[i]=Math.min(v[i],Math.sqrt(v[i-1]*v[i-1]+2*ACCEL*ds));for(let i=n-1;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]*v[i+1]+2*DECEL*ds));
 const t=new Float64Array(n+1);for(let i=1;i<=n;i++)t[i]=t[i-1]+2*ds/(v[i-1]+v[i]);return {from:a,to:b,dir,n,t,v,dur:t[n]};}
type Seg={kind:'dwell'|'run';t0:number;dur:number;stop:number;from:number;to:number;dir:1|-1;next:number;leg:Leg|null};
export const SHUTTLE_SEGS:readonly Seg[]=(()=>{const out:Seg[]=[];let t=0;
 const dwell=(stop:number,dur:number,dir:1|-1,next:number)=>{out.push({kind:'dwell',t0:t,dur,stop,from:SM[stop],to:SM[stop],dir,next,leg:null});t+=dur;};
 const run=(a:number,b:number)=>{const L=leg(SM[a],SM[b]);out.push({kind:'run',t0:t,dur:L.dur,stop:-1,from:SM[a],to:SM[b],dir:L.dir,next:b,leg:L});t+=L.dur;};
 dwell(0,DWELL_END,1,1);run(0,1);dwell(1,DWELL_MID,1,2);run(1,2);dwell(2,DWELL_END,-1,1);run(2,1);dwell(1,DWELL_MID,-1,0);run(1,0);return out;})();
/** One shuttle's whole cycle (s). The second shuttle runs SHUTTLE_PERIOD / 2 behind the first. */
export const SHUTTLE_PERIOD=SHUTTLE_SEGS.reduce((a,s)=>a+s.dur,0);
export const wrapCycle=(t:number)=>((t%SHUTTLE_PERIOD)+SHUTTLE_PERIOD)%SHUTTLE_PERIOD;
/** Shuttle k's cycle time at clock time c. */
export const shuttlePhase=(k:number,clockSec:number)=>wrapCycle(clockSec-k*SHUTTLE_PERIOD/2);

export type ShuttleState={/** the shuttle's middle along the line (m) */s:number;/** across: + east of the centre line (its lane) */lat:number;/** speed (m/s) */v:number;
 /** +1 running / next leaving southward, -1 northward */dir:1|-1;/** the stop it stands at or -1 */at:number;next:number;dwellLeft:number;dwellIn:number;
 /** 1 while boarding is open (stopped, not just arrived, not about to leave) */doors:number;t:number;seg:number};
export const newShuttleState=():ShuttleState=>({s:SM[0],lat:-SHUTTLE_ROAD.lane,v:0,dir:1,at:0,next:1,dwellLeft:DWELL_END,dwellIn:0,doors:0,t:0,seg:0});
const smooth=(x:number)=>{const k=x<0?0:x>1?1:x;return k*k*(3-2*k);};
/** The lane offset for a shuttle at s running dir (keep right; the end swings onto the west lane, where the end bays are). */
export function laneAt(s:number,dir:1|-1){const L=SHUTTLE_ROAD.lane;if(dir>0)return -L;
 const n=SM[0],sth=SM[2];/* northbound: east lane, but west at the end bays */return -L+2*L*smooth((s-n)/END_SWING)*smooth((sth-s)/END_SWING);}
function segAt(t:number){for(let i=SHUTTLE_SEGS.length-1;i>=0;i--)if(t>=SHUTTLE_SEGS[i].t0)return i;return 0;}
/** The shuttle at cycle time t (wrapped). */
export function shuttleScheduleAt(t:number,out:ShuttleState=newShuttleState()):ShuttleState{
 t=wrapCycle(t);const i=segAt(t),g=SHUTTLE_SEGS[i],tau=Math.min(g.dur,t-g.t0);out.t=t;out.seg=i;out.dir=g.dir;out.next=g.next;
 if(g.kind==='dwell'){out.s=g.from;out.v=0;out.at=g.stop;out.dwellIn=tau;out.dwellLeft=g.dur-tau;out.doors=tau>=BOARD_FROM&&g.dur-tau>=BOARD_LEFT?1:0;
  /* at the Stadium the bay is the lane it came in on: southbound west, northbound east */out.lat=g.stop===1?(g.dir>0?-SHUTTLE_ROAD.lane:SHUTTLE_ROAD.lane):-SHUTTLE_ROAD.lane;return out;}
 const L=g.leg!;let lo=0,hi=L.n;while(hi-lo>1){const m=(lo+hi)>>1;if(L.t[m]<=tau)lo=m;else hi=m;}
 /* constant acceleration inside each DS bin: speed and position are continuous, acceleration piecewise constant */
 const ds=Math.abs(L.to-L.from)/L.n,bt=(L.t[hi]-L.t[lo])||1,tt=Math.min(bt,Math.max(0,tau-L.t[lo])),v0=L.v[lo],acc=(L.v[hi]-v0)/bt,x=lo*ds+Math.min(ds,v0*tt+.5*acc*tt*tt);
 out.s=L.from+L.dir*x;out.v=v0+acc*tt;out.at=-1;out.dwellIn=0;out.dwellLeft=0;out.doors=0;out.lat=laneAt(out.s,g.dir);return out;}
/** Shuttle k from the shared clock. Same clock -> same shuttles on every client. */
export const shuttleAtClock=(k:number,clockSec:number,out?:ShuttleState)=>shuttleScheduleAt(shuttlePhase(k,clockSec),out);
export const busFront=(st:ShuttleState)=>st.s+st.dir*BUS_HALF;

// ---- the local runner: stop for people, patience (horn), catch up ----
export type ShuttleRunner={step(cycleT:number,dt:number,person:number,out:ShuttleState):ShuttleState;reset():void;
 readonly behind:number;readonly held:number;/** true on the frame the horn should sound */readonly horn:boolean;readonly t:number};
export function createShuttleRunner():ShuttleRunner{
 let lag=0,v=0,held=0,slow=false,horn=false,fresh=true,tDrawn=0,hornAt=0;const tmp=newShuttleState(),nx=newShuttleState();
 return {
  step(cycleT,dt,person,out){
   dt=Math.max(0,Math.min(dt,.25));const sched=wrapCycle(cycleT);let tau=wrapCycle(sched-lag);shuttleScheduleAt(tau,tmp);if(fresh){fresh=false;v=tmp.v;}
   const front=busFront(tmp),gapRaw=Number.isFinite(person)?(person-front)*tmp.dir:Infinity,gap=gapRaw>-BUS_LENGTH?gapRaw-STOP_SHORT:Infinity,blocked=gap<LOOK_AHEAD;
   let adv:number;horn=false;
   if(tmp.at>=0){adv=dt*(lag>0&&tmp.at!==1&&tmp.dwellLeft>BOARD_LEFT+4?DWELL_TRIM:1);v=0;if(blocked&&gap<=.5&&tmp.dwellLeft<=adv+.05)adv=Math.max(0,tmp.dwellLeft-.05);}
   else{const vs=tmp.v,lim=speedLimit(tmp.s),rate=lag>.02?Math.min(1+CATCH_UP,vs>.3?lim/vs:1+CATCH_UP):1;let want=vs*rate;
    if(blocked){const cap=gap<=.05?0:Math.sqrt(2*BRAKE*gap);if(cap<want){want=cap;slow=true;}}
    if(slow){v=Math.max(0,Math.min(want,v+ACCEL*(1+CATCH_UP)*dt));if(!blocked&&v>=vs-.01)slow=false;}else v=want;
    if(vs>.3)adv=v/vs*dt;else adv=blocked&&gap<=.5?0:dt*rate;
    if(blocked&&adv>0){shuttleScheduleAt(tau+adv,nx);if((busFront(nx)-front)*tmp.dir>Math.max(0,gap)){adv=0;v=0;}}}
   lag=Math.max(0,lag+dt-adv);if(lag>SHUTTLE_PERIOD/2)lag=0;tau=wrapCycle(sched-lag);
   held=blocked&&(tmp.at>=0?tmp.dwellLeft<.2:v<HELD_V)?held+dt:0;if(held>=PATIENCE&&held-hornAt>=HORN_EVERY||held>=PATIENCE&&hornAt===0){hornAt=held;horn=true;}if(held===0)hornAt=0;
   shuttleScheduleAt(tau,out);if(out.at<0&&slow)out.v=v;tDrawn=tau;return out;},
  reset(){lag=0;v=0;held=0;slow=false;horn=false;fresh=true;hornAt=0;},
  get behind(){return lag;},get held(){return held;},get horn(){return horn;},get t(){return tDrawn;},
 };}

// ---- seats + the wire (NO relay change: the stadium "seated" pose, multiplayer/protocol seat.ts SEAT_SPEED_Q) ----
/** 8 seats a shuttle (4 a side on benches along the open sides, facing the aisle). Seat ids 0..7 = shuttle A, 8..15 = shuttle B. */
export const BUS_SEAT_U:readonly number[]=[-1.8,-.6,.6,1.8];
export const SEATS_PER_BUS=BUS_SEAT_U.length*2,TOTAL_SEATS=SEATS_PER_BUS*SHUTTLE_COUNT,BUS_SEAT_V=.6,BUS_FLOOR=.36;
export const seatBus=(j:number)=>Math.floor(j/SEATS_PER_BUS);
/** Seat j's world x, z (on shuttle `st`) and the rider's yaw (facing the aisle: local seats 0..3 on the west bench face east). */
export function busSeat(st:ShuttleState,j:number,out:{x:number;z:number;yaw:number}){const p=shuttleAt(st.s),l=j%SEATS_PER_BUS,side=l<BUS_SEAT_U.length?-1:1,u=BUS_SEAT_U[l%BUS_SEAT_U.length],v=st.lat+side*BUS_SEAT_V;
 out.x=p.x+p.tx*u+p.tz*v;out.z=p.z+p.tz*u-p.tx*v;out.yaw=side<0?Math.atan2(p.tz,-p.tx):Math.atan2(-p.tz,p.tx);return out;}
/** The PLATFORM SPOT for seat j at stop i on the wire (a row along the west pad's middle, SPOT_STEP apart; matched within 0.35 m).
 *  Old clients draw a shuttle rider there (seated on a seat table they know, otherwise standing). */
export const SPOT_STEP=.75,SPOT_V=-(SHUTTLE_PLATFORM.v0+SHUTTLE_PLATFORM.depth/2);
export function platformSpot(i:number,j:number,out:{x:number;z:number;yaw:number}){const st=SHUTTLE_STOPS[i],sj=st.sMid+(j-(TOTAL_SEATS-1)/2)*SPOT_STEP,q=shuttleSide(sj,SPOT_V),p=shuttleAt(sj),side=j%SEATS_PER_BUS<BUS_SEAT_U.length?-1:1;
 out.x=q.x;out.z=q.z;out.yaw=side<0?Math.atan2(p.tz,-p.tx):Math.atan2(-p.tz,p.tx);return out;}
export function spotSeat(x:number,z:number,reach=.35):{stop:number;seat:number}|null{const o={x:0,z:0,yaw:0};let best=reach,hit:{stop:number;seat:number}|null=null;
 for(let i=0;i<SHUTTLE_STOPS.length;i++){const c=shuttleSide(SHUTTLE_STOPS[i].sMid,SPOT_V);if(Math.abs(c.z-z)>8||Math.abs(c.x-x)>3)continue;
  for(let j=0;j<TOTAL_SEATS;j++){platformSpot(i,j,o);const d=Math.hypot(o.x-x,o.z-z);if(d<best){best=d;hit={stop:i,seat:j};}}}return hit;}
/** The stop place (x, z) is in: the west pad of any stop (side -1), or the Stadium's east waiting place (side +1); null elsewhere. */
export function stopZone(x:number,z:number):{stop:number;side:-1|1}|null{
 for(let i=0;i<SHUTTLE_STOPS.length;i++){const st=SHUTTLE_STOPS[i];if(z<st.z0-.5||z>st.z1+.5)continue;const c=shuttleAt(st.sMid),v=(x-c.x)*c.tz-(z-c.z)*c.tx;
  if(v>=-(SHUTTLE_PLATFORM.v0+SHUTTLE_PLATFORM.depth+.3)&&v<=-SHUTTLE_PLATFORM.v0+.2)return {stop:i,side:-1};
  if(i===1&&v>=SHUTTLE_EAST_STOP.v0&&v<=SHUTTLE_EAST_STOP.v1)return {stop:i,side:1};}return null;}
export const platformStop=(x:number,z:number)=>{const q=stopZone(x,z);return q&&q.side<0?q.stop:-1;};
/** Where a rider steps out: at a stop, on the bay's side by the shuttle's middle, facing WEST (at the Stadium: the Main Entrance);
 *  between stops (a stick push stands you up), onto the footpath beside the road (east). */
/** merge-a (shuttle2 defect 3): the way a rider faces after Get off at a stop: the way on. Kick-about Sands: north, to the Island Line
 *  halt's link; Stadium: the bowl's Main Entrance on the east facade (S2_STADIUM's axis, x -185 / z -53.5; mostly west, a little
 *  south); Lily Pond: south, to the link onto the pond walk and the footpath to the halt. (yaw: facing = (sin yaw, cos yaw)) */
const MAIN_ENTRANCE={x:-185,z:-53.5} as const;
export function exitYaw(id:string,x:number,z:number):number{return id==='sands'?Math.PI:id==='pond'?0:Math.atan2(MAIN_ENTRANCE.x-x,MAIN_ENTRANCE.z-z);}
export function exitSpot(st:ShuttleState,out:{x:number;z:number;yaw:number;platform:boolean}){
 if(st.at>=0){const east=st.lat>0,q=shuttleSide(SM[st.at],east?SHUTTLE_EAST_STOP.v0+1.6:-(SHUTTLE_PLATFORM.v0+1.1));out.x=q.x;out.z=q.z;out.yaw=exitYaw(SHUTTLE_STOPS[st.at].id,q.x,q.z);out.platform=!east;return out;}
 const q=shuttleSide(st.s,6.5);out.x=q.x;out.z=q.z;out.yaw=Math.PI/2;out.platform=false;return out;}
/** Track s of a person at (x, z) standing in the lane of shuttle `st` (within its half width + 0.4 m of its lane centre), else NaN. */
export function personInLane(x:number,z:number,st:ShuttleState):number{const h=shuttleNearest(x,z,SHUTTLE_ROAD.half+.5);if(!h)return NaN;const v=h.d*h.side;return Math.abs(v-laneAt(h.s,st.dir))<=BUS_HALF_W+.4?h.s:NaN;}
export const SHUTTLE_LEN=SHUTTLE.length;

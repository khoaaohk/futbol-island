/**
 * The STADIUM SHUTTLE running (stage 2, Dec 12 2026; the owner's road design): two shuttles on their timetable, boarding / riding /
 * getting off, friends riding, sounds and the map dots. A LAZY chunk: the bowl's chunk (mount.ts s2World) imports it once the bowl is
 * mounted; NO first-load JS, NO Town / interp / relay change. It works only through the hooks the bowl already hands Town (S2RT):
 *  - S2RT.cam.apply (Town, every frame, after the follow camera): both shuttles, the rider's place in their seat, the ride camera's
 *    target, the prompt's words, the sounds and the map dots;
 *  - S2RT.hub.seat (stadiumSeats.nearestSeat, the sit system's seat finder with the switch on): in a stop's waiting place while a
 *    shuttle stands in that bay it offers a SHUTTLE SEAT, so Town's existing Sit prompt (relabelled "Board") seats you; for a friend's
 *    seated pose on a stop spot (stadiumSeatShare.seatFriend) it returns that shuttle seat, kept moving every frame;
 *  - S2RT.seats.view (stadiumSit's seated camera): a shuttle seat's view = the ride camera (behind the shuttle, easing round at the ends);
 *  - S2RT.walk.c / .f (rooftopTravel, every walking step / floor query): Get off puts you in the stop's waiting place (or on the footpath
 *    when you stand up between stops); a person who walks INTO a shuttle's body is eased out of it (the shuttles never push: they stop).
 * Multiplayer (no relay change): a rider is SEATED (Mode.Idle + SEAT_SPEED_Q) at the stop SPOT of their seat number (16 spots on the
 * west pad: seats 0..7 = shuttle A, 8..15 = shuttle B); new clients draw them in that seat of that shuttle; old clients see them at the
 * stop spot. Heat: nothing runs when the player and camera are > ACTIVE m from the road; otherwise two table lookups, two matrix writes
 * and a few comparisons a frame; no allocation per frame.
 */
import * as T from 'three';
import {S2RT} from '../stadium2Land';
import {trainClockSec} from '../trainSchedule';
import {groundLift} from '../elevation';
import type {Seat} from '../stadiumSeats';
import {SHUTTLE_PLATFORM,SHUTTLE_STOPS,shuttleAt,shuttleNearest,type ShuttlePoint} from './shuttleLine';
import {BOARD_LEFT,BUS_FLOOR,BUS_HALF,BUS_HALF_W,SEATS_PER_BUS,SHUTTLE_COUNT,TOTAL_SEATS,busSeat,createShuttleRunner,exitSpot,newShuttleState,personInLane,platformSpot,seatBus,shuttlePhase,stopZone,type ShuttleState} from './shuttleSchedule';
import {buildBusGeometry} from './shuttleBus';

/** Metres from the road (player or camera) inside which anything runs; a shuttle is drawn within HIDE m of the camera. */
export const ACTIVE=450,HIDE=400,ARRIVE_RANGE=60,HORN_RANGE=45;
/** The ride camera's look distance while a stadium match is live (see frame) and stadiumSeats' BALL_PULL. */
const LIVE_REACH=3000,BALL_PULL_SEAT=.7;
const SEAT_ID='shuttle:';
type SitLike={seated:boolean;phase:string;seat:{id:string;x:number;z:number;y:number;yaw:number}|null;live?:boolean};
type Hub={seat?:(x:number,z:number,h:number,occ?:ReadonlySet<string>,reach?:number)=>Seat|null};
type Walk=NonNullable<typeof S2RT.walk>;
const cue=(name:string,gain:number)=>{if(gain>0&&typeof document!=='undefined')document.dispatchEvent(new CustomEvent('fi2-job-cue',{detail:{cue:name,gain}}));};
/** Distance from (x, z) to the road's bounding strip. */
const lineDist=(x:number,z:number)=>Math.hypot(Math.max(0,x<-110?-110-x:x-(-95)),Math.max(0,z<-190?-190-z:z-80));
const stopTop=(x:number,z:number,side:number)=>groundLift(x,z)+(side<0?SHUTTLE_PLATFORM.y:0);

export type ShuttleRuntime=ReturnType<typeof installShuttle>;
export function installShuttle(o:{town:T.Object3D;paint:T.Material;view:()=>string;/** tests: the shared clock (default trainClockSec) */clock?:()=>number}){
 const clock=o.clock??(()=>trainClockSec());
 const bus=buildBusGeometry(),meshes=Array.from({length:SHUTTLE_COUNT},(_,k)=>{const m=new T.Mesh(bus.geometry,o.paint);m.name='shuttle-bus-'+'ab'[k];m.matrixAutoUpdate=false;m.castShadow=true;m.receiveShadow=false;m.visible=false;m.rotation.order='YXZ';o.town.add(m);return m;});
 const runners=meshes.map(()=>createShuttleRunner()),states=meshes.map(()=>newShuttleState()),pts=meshes.map(():ShuttlePoint=>({x:0,z:0,tx:0,tz:1})),lastAt=[-2,-2];
 const seatPos={x:0,z:0,yaw:0},exit={x:0,z:0,yaw:0,platform:true},spot={x:0,z:0,yaw:0};let holdYaw=false;
 const rideView={x:0,y:0,z:0,lx:0,ly:0,lz:0,s2:true,fovP:72};
 const localSeats:Seat[]=[],remoteSeats:(Seat|undefined)[]=new Array(TOTAL_SEATS);
 let live=false,riding=-1,wasRiding=-1,exitPending=false,exitT=0,exitY=0,floorUntil=-1,nudgeX=0,nudgeZ=0,mapT=0,offerUntil=-1;
 let camYaw=NaN,promptEl:HTMLElement|null=null,frameMs=0,frames=0,disposed=false;
 const now=()=>performance.now()/1000;
 const worldOf=(st:ShuttleState,p:ShuttlePoint)=>{shuttleAt(st.s,p);p.x+=p.tz*st.lat;p.z-=p.tx*st.lat;return p;};

 // ---- the hooks (see the header) ----
 const hub=S2RT.hub as unknown as Hub|null|undefined,oldSeat=hub?.seat;
 function localSeat(x:number,z:number,h:number,occ:ReadonlySet<string>):Seat|null{
  if(!live)return null;const zone=stopZone(x,z);if(!zone)return null;if(Math.abs(h-stopTop(x,z,zone.side))>.45)return null;
  let k=-1;for(let q=0;q<SHUTTLE_COUNT;q++){const st=states[q];if(st.at===zone.stop&&st.doors>0&&st.dwellLeft>BOARD_LEFT&&(st.lat>0?1:-1)===zone.side)k=q;}if(k<0)return null;
  const i=zone.stop,near=shuttleNearest(x,z,9),along=near?near.s:SHUTTLE_STOPS[i].sMid;let best=-1,bd=Infinity;
  for(let j=k*SEATS_PER_BUS;j<(k+1)*SEATS_PER_BUS;j++){if(occ.has(SEAT_ID+j))continue;busSeat(states[k],j,seatPos);const n2=shuttleNearest(seatPos.x,seatPos.z,4),d=Math.abs((n2?n2.s:0)-along);if(d<bd){bd=d;best=j;}}
  if(best<0)return null;platformSpot(i,best,spot);const s=(localSeats[i*TOTAL_SEATS+best]??={id:SEAT_ID+best,stand:'shuttle' as unknown as Seat['stand'],row:0,x:0,y:0,z:0,yaw:0});
  s.x=spot.x;s.z=spot.z;s.y=groundLift(spot.x,spot.z)+SHUTTLE_PLATFORM.y;s.yaw=spot.yaw;offerUntil=now()+.8;return s;}
 function remoteSeat(x:number,z:number,h:number):Seat|null{
  const zone=stopZone(x,z);if(!zone||zone.side>0)return null;let hit=-1,bd=.35;for(let j=0;j<TOTAL_SEATS;j++){platformSpot(zone.stop,j,spot);const d=Math.hypot(spot.x-x,spot.z-z);if(d<bd){bd=d;hit=j;}}
  if(hit<0||Math.abs(h-stopTop(x,z,-1))>.8)return null;
  const s=(remoteSeats[hit]??={id:SEAT_ID+hit,stand:'shuttle' as unknown as Seat['stand'],row:0,x,y:h,z,yaw:0});placeRemote(hit,s);return s;}
 function placeRemote(j:number,s:Seat){const st=states[seatBus(j)];busSeat(st,j,seatPos);s.x=seatPos.x;s.z=seatPos.z;s.yaw=seatPos.yaw;s.y=groundLift(seatPos.x,seatPos.z)+BUS_FLOOR;}
 if(hub)hub.seat=(x,z,h,occ,reach)=>(occ===undefined?remoteSeat(x,z,h):localSeat(x,z,h,occ))??(oldSeat?oldSeat(x,z,h,occ,reach):null);
 const seats=S2RT.seats,oldView=seats?.view;
 if(seats&&oldView)S2RT.seats={...seats,view:(seat,raised)=>seat.id.startsWith(SEAT_ID)?rideView:oldView(seat,raised)};
 const walk=S2RT.walk as Walk|null|undefined;
 if(walk)S2RT.walk={...walk,
  c:(fx,fz,pp,v,h,mode,surface)=>{walk.c(fx,fz,pp,v,h,mode,surface);
   if(exitPending){pp.x=exit.x;pp.z=exit.z;v.x=v.z=0;exitPending=false;floorUntil=now()+.6;}
   else if(nudgeX||nudgeZ){pp.x+=nudgeX;pp.z+=nudgeZ;nudgeX=nudgeZ=0;}},
  /* just after Get off: the floor at the exit spot (the pad's top; a descent steps under 1 m a query so it never reads as a fall) */
  f:(x,z,from)=>{const r=walk.f(x,z,from);if(floorUntil<0)return r;if(now()>floorUntil){floorUntil=-1;return r;}if(Math.abs(x-exit.x)>1.5||Math.abs(z-exit.z)>1.5)return r;
   return Math.max(r,exitY,from!==undefined&&Number.isFinite(from)?from-.95:-Infinity);}};
 const cam=S2RT.cam,oldApply=cam?.apply;
 if(cam&&oldApply)S2RT.cam={...cam,apply:((...a:Parameters<typeof oldApply>)=>{oldApply(...a);const t0=performance.now();frame(a[0] as unknown as T.PerspectiveCamera,a[1] as number,a[2] as unknown as {x:number;z:number},a[3] as number,a[4] as unknown as T.Object3D,!!a[5],a[6] as unknown as SitLike|null);frameMs+=performance.now()-t0;frames++;}) as typeof oldApply};

 // ---- every frame ----
 function frame(camera:T.PerspectiveCamera,dt:number,loc:{x:number;z:number},groundY:number,root:T.Object3D,flying:boolean,sit:SitLike|null){
  if(disposed)return;const tn=now(),c=camera.position;
  const sid=sit&&sit.seat&&sit.seat.id.startsWith(SEAT_ID)?+sit.seat.id.slice(SEAT_ID.length):-1,held=!!sit&&(sit.phase==='sitting'||sit.phase==='seated');
  riding=held&&sid>=0?sid:-1;
  if(riding<0&&!exitPending&&Math.min(lineDist(loc.x,loc.z),lineDist(c.x,c.z))>ACTIVE){if(live){for(const m of meshes)m.visible=false;for(const r of runners)r.reset();live=false;}return;}
  live=true;dt=Math.max(0,Math.min(dt,.25));const ck=clock(),inside=o.view()==='inside',low=!flying&&groundY<groundLift(loc.x,loc.z)+1.3,onFoot=riding<0&&!exitPending&&low;
  for(let k=0;k<SHUTTLE_COUNT;k++){const st=states[k],p=pts[k],m=meshes[k];
   // a person in this shuttle's lane ahead: its runner stops short and waits (NaN = clear); the horn after its patience
   runners[k].step(shuttlePhase(k,ck),dt,onFoot?personInLane(loc.x,loc.z,st):NaN,st);worldOf(st,p);
   const dP=riding>=0&&seatBus(riding)===k?0:Math.hypot(loc.x-p.x,loc.z-p.z);
   if(runners[k].horn&&dP<HORN_RANGE)cue('train-horn',.3);/* the runner spaces them HORN_EVERY s */
   // the body is solid: someone who walks into it is eased out sideways (away from its middle), never thrown
   if(onFoot){const dx=loc.x-p.x,dz=loc.z-p.z,u=dx*p.tx+dz*p.tz,v=dx*p.tz-dz*p.tx;if(Math.abs(u)<BUS_HALF+.2&&Math.abs(v)<BUS_HALF_W+.25){const k2=2.5*dt*(v>=0?1:-1);nudgeX+=p.tz*k2;nudgeZ-=p.tx*k2;}}
   const yf=groundLift(p.x+p.tx*2,p.z+p.tz*2),yr=groundLift(p.x-p.tx*2,p.z-p.tz*2);
   m.visible=Math.hypot(c.x-p.x,c.z-p.z)<HIDE&&!inside;
   if(m.visible){m.position.set(p.x,(yf+yr)/2,p.z);m.rotation.set(-Math.atan2(yf-yr,4),Math.atan2(p.tx,p.tz),0);m.updateMatrix();}
   // sounds (the island's ride cues, soft): stopping / pulling away near you or under you
   if(st.at>=0&&lastAt[k]<0&&dP<ARRIVE_RANGE)cue('ride-stop',dP===0?.5:.4*(1-dP/ARRIVE_RANGE));
   if(st.at<0&&lastAt[k]>=0&&dP<ARRIVE_RANGE)cue('ride-start',dP===0?.5:.4*(1-dP/ARRIVE_RANGE));lastAt[k]=st.at;}
  // friends riding: their seats move with the shuttles drawn here
  for(let j=0;j<TOTAL_SEATS;j++){const s=remoteSeats[j];if(s)placeRemote(j,s);}
  // riding: the rider in their seat, the ride camera's target, where Get off will put you
  if(riding>=0){const k=seatBus(riding),st=states[k],p=pts[k];busSeat(st,riding,seatPos);root.position.set(seatPos.x,groundLift(seatPos.x,seatPos.z)+BUS_FLOOR,seatPos.z);root.rotation.y=seatPos.yaw;root.visible=true;
   const want=Math.atan2(p.tx*st.dir,p.tz*st.dir);if(camYaw!==camYaw)camYaw=want;else{let d=want-camYaw;d=Math.atan2(Math.sin(d),Math.cos(d));camYaw+=d*Math.min(1,dt*1.1);}
   const portrait=camera.aspect<1,back=portrait?13:10,up=portrait?7:5,hx=Math.sin(camYaw),hz=Math.cos(camYaw),gy=groundLift(p.x,p.z);
   rideView.x=p.x-hx*back;rideView.z=p.z-hz*back;rideView.y=gy+up;
   /* stadiumSit's seat camera pulls the look BALL_PULL (0.7) of the way to the stadium match's ball while one is live (browser, Dec 12:
      the ride looked at the stadium): then aim far down the road so the pulled look still runs ahead, with the same downward pitch */
   const K=sit&&sit.live?LIVE_REACH:7,drop=(up-1.2)/(back+7);rideView.lx=p.x+hx*K;rideView.lz=p.z+hz*K;rideView.ly=K===7?gy+1.2:gy+up-(1-BALL_PULL_SEAT)*K*drop;
   exitSpot(st,exit);exitY=groundLift(exit.x,exit.z)+(exit.platform?SHUTTLE_PLATFORM.y:0);wasRiding=riding;}
  else if(wasRiding>=0){wasRiding=-1;camYaw=NaN;exitPending=true;exitT=tn;}
  if(exitPending){root.position.set(exit.x,exitY,exit.z);root.rotation.y=exit.yaw;if(tn-exitT>4)exitPending=false;/* no walking step came (a menu): Town keeps its spot (the stop) */}
  else if(floorUntil>0){root.rotation.y=exit.yaw;holdYaw=true;}
  /* merge-a: Town's own facing came back after the 0.6 s floor hold (yaw +1.57, owner wanted the way on): keep the exit facing until
     the player takes a step (Town then faces the walk) */
  else if(holdYaw){if(Math.hypot(loc.x-exit.x,loc.z-exit.z)<.05&&riding<0)root.rotation.y=exit.yaw;else holdYaw=false;}
  prompt(sit);
  if(tn-mapT>.5){mapT=tn;mapDots();}
 }
 /** Town's Sit / Stand up button says Board / Get off for the shuttle (the sit system's own words come back when it is not the shuttle). */
 function prompt(sit:SitLike|null){if(typeof document==='undefined')return;if(!promptEl||!promptEl.isConnected)promptEl=document.querySelector('[data-stadium-sit]');const el=promptEl;if(!el)return;
  const want=riding>=0?'Get off':offerUntil>now()&&!(sit&&sit.seated)?'Board':null;
  if(want){if(el.textContent!==want){el.textContent=want;el.setAttribute('aria-label',want==='Board'?'Board the Stadium Shuttle':'Get off the Stadium Shuttle');}}
  else if(el.textContent==='Board'||el.textContent==='Get off'){const t=sit&&sit.seated?'Stand up':sit&&sit.live?'Sit and watch':'Sit';el.textContent=t;el.setAttribute('aria-label',sit&&sit.seated?'Stand up':'Sit down');}}
 /** The maps' shuttle road (TrainMapMarks [data-shuttle-line], world coordinates): one dot per shuttle, moved twice a second. */
 function mapDots(){if(typeof document==='undefined')return;document.querySelectorAll('[data-shuttle-line]').forEach(g=>{for(let k=0;k<SHUTTLE_COUNT;k++){let d=g.querySelector('[data-shuttle-bus="'+k+'"]');
  if(!d){d=document.createElementNS('http://www.w3.org/2000/svg','circle');d.setAttribute('data-shuttle-bus',String(k));d.setAttribute('r','3.5');d.setAttribute('fill','#ffffff');d.setAttribute('stroke','#2e8048');d.setAttribute('stroke-width','2.2');g.appendChild(d);}
  d.setAttribute('cx',String(Math.round(pts[k].x*10)/10));d.setAttribute('cy',String(Math.round(pts[k].z*10)/10));}});}
 const api={buses:meshes,states,runners,get riding(){return riding;},get live(){return live;},busTriangles:bus.triangles,
  /** mean ms per frame spent here since the last read (headless probe) */cost(){const m=frames?frameMs/frames:0;frameMs=0;frames=0;return m;},
  dispose(){disposed=true;for(const m of meshes)o.town.remove(m);bus.geometry.dispose();}};
 if(typeof window!=='undefined')(window as unknown as {__shuttle?:unknown}).__shuttle=api;// headless probe (switch on only)
 return api;}

/**
 * The STADIUM SHUTTLE running (stage 2, Dec 12 2026): the tram on its timetable, the plaza crossing, boarding / riding / getting off,
 * friends riding, sounds and the map dot. A LAZY chunk: the bowl's chunk (mount.ts s2World) imports it once the bowl is mounted; it adds
 * NO first-load JS and NO Town / interp / relay change. It works only through the hooks the bowl already hands Town (stadium2Land S2RT):
 *  - S2RT.cam.apply (Town, every frame, after the follow camera): the tram + crossing update, the rider's place in the tram, the ride
 *    camera's target, the prompt's words, the sounds and the map dot;
 *  - S2RT.hub.seat (stadiumSeats.nearestSeat, the sit system's seat finder with the switch on): on a shuttle platform while the tram
 *    stands there with its doors open it offers a TRAM SEAT, so Town's existing Sit prompt (relabelled "Board") seats you; and for a
 *    friend's seated pose on a shuttle platform spot (stadiumSeatShare.seatFriend) it returns that tram seat, kept moving every frame;
 *  - S2RT.seats.view (stadiumSit's seated camera): a tram seat's view = the ride camera, kept moving every frame;
 *  - S2RT.walk.c / .f (rooftopTravel, every walking step / floor query): Get off puts you on the stop's platform (or the footpath when
 *    you stand up between stops), and the tram slides a person off its track (bonk / patience creep).
 * Multiplayer (no relay change): a rider is SEATED (stadiumSit: Mode.Idle + SEAT_SPEED_Q) at the PLATFORM SPOT of their seat
 * (shuttleSchedule.platformSpot: one spot per seat along the platform); new clients draw them in that tram seat at the tram's timetable
 * place; old clients see them at the platform spot (seated where they have a seat table, otherwise standing).
 * Heat: nothing runs when the player and camera are > ACTIVE m from the line (a box test); otherwise one timetable lookup, two matrix
 * writes and a few comparisons a frame; vertex writes only while doors / arms move or a lamp flips; no allocation per frame.
 */
import * as T from 'three';
import {S2RT} from '../stadium2Land';
import {trainClockSec} from '../trainSchedule';
import {groundLift} from '../elevation';
import type {Seat} from '../stadiumSeats';
import {SHUTTLE_PLATFORM,SHUTTLE_STOPS,SHUTTLE_XING,shuttleAt,shuttleNearest,type ShuttlePoint} from './shuttleLine';
import {BOARD_LEFT,ON_TRACK,TRAM_FLOOR,TRAM_HALF,TRAM_HALF_W,TRAM_SEATS,createShuttleRunner,exitSpot,newShuttleState,platformSpot,platformStop,shuttleCrossingAt,tramSeat} from './shuttleSchedule';
import {buildCrossingGeometry,buildTramGeometry,tramBaseY} from './shuttleTram';

/** Metres from the line (player or camera) inside which anything runs; the tram is drawn within HIDE m of the camera, the crossing within XING_SHOW. */
export const ACTIVE=450,HIDE=400,XING_SHOW=160,BELL_RANGE=60,ARRIVE_RANGE=70,DOOR_RANGE=35;
const SEAT_ID='shuttle:';
type SitLike={seated:boolean;phase:string;seat:{id:string;x:number;z:number;y:number;yaw:number}|null;live?:boolean};
type Hub={seat?:(x:number,z:number,h:number,occ?:ReadonlySet<string>,reach?:number)=>Seat|null};
type Walk=NonNullable<typeof S2RT.walk>;
const cue=(name:string,gain:number)=>{if(gain>0&&typeof document!=='undefined')document.dispatchEvent(new CustomEvent('fi2-job-cue',{detail:{cue:name,gain}}));};
/** Distance from (x, z) to the line's bounding strip (x -106.5 .. -98.9, z -190 .. 80). */
const lineDist=(x:number,z:number)=>Math.hypot(Math.max(0,x<-106.5?-106.5-x:x-(-98.9)),Math.max(0,z<-190?-190-z:z-80));

export type ShuttleRuntime=ReturnType<typeof installShuttle>;
export function installShuttle(o:{town:T.Object3D;paint:T.Material;view:()=>string;/** tests: the shared clock (default trainClockSec) */clock?:()=>number}){
 const clock=o.clock??(()=>trainClockSec());
 const tram=buildTramGeometry(),xing=buildCrossingGeometry();
 const tramMesh=new T.Mesh(tram.geometry,o.paint);tramMesh.name='shuttle-tram';tramMesh.matrixAutoUpdate=false;tramMesh.castShadow=true;tramMesh.receiveShadow=false;tramMesh.visible=false;tramMesh.rotation.order='YXZ';
 const xMesh=new T.Mesh(xing.geometry,o.paint);xMesh.name='shuttle-crossing';xMesh.matrixAutoUpdate=false;xMesh.castShadow=false;xMesh.receiveShadow=false;xMesh.position.set(xing.cx,0,xing.cz);xMesh.updateMatrix();xMesh.visible=false;
 o.town.add(tramMesh,xMesh);
 const doorPos=tram.geometry.getAttribute('position') as T.BufferAttribute;doorPos.setUsage(T.DynamicDrawUsage);
 const doorBase=tram.doors.map(d=>Float32Array.from((doorPos.array as Float32Array).subarray(d.v0*3,d.v1*3)));
 const runner=createShuttleRunner(),st=newShuttleState(),xs={lamps:false,arm:0,occupied:false},p:ShuttlePoint={x:0,z:0,tx:0,tz:1};
 const seatPos={x:0,z:0,yaw:0},exit={x:0,z:0,yaw:0,platform:true},spot={x:0,z:0,yaw:0};
 const rideView={x:0,y:0,z:0,lx:0,ly:0,lz:0,s2:true,fovP:72};
 const localSeats:Seat[]=[],remoteSeats:(Seat|undefined)[]=new Array(TRAM_SEATS);
 let live=false,riding=-1,wasRiding=-1,exitPending=false,exitApplied=false,exitT=0,exitY=0,floorUntil=-1,nudgeX=0,nudgeZ=0,lastAt=-2,doorsWas=0,doorsDrawn=-1,bellT=0,mapT=0,bonkT=-9,offerUntil=-1;
 let camYaw=NaN,promptEl:HTMLElement|null=null,frameMs=0,frames=0,disposed=false;
 const now=()=>performance.now()/1000;

 // ---- the hooks (see the header) ----
 const hub=S2RT.hub as unknown as Hub|null|undefined,oldSeat=hub?.seat;
 function localSeat(x:number,z:number,h:number,occ:ReadonlySet<string>):Seat|null{
  if(!live)return null;const i=platformStop(x,z);if(i<0)return null;const top=groundLift(x,z)+SHUTTLE_PLATFORM.y;if(Math.abs(h-top)>.45)return null;
  if(st.at!==i||st.doors<.99||st.dwellLeft<BOARD_LEFT)return null;
  const near=shuttleNearest(x,z,6),along=near?near.s:SHUTTLE_STOPS[i].sMid;let best=-1,bd=Infinity;
  for(let j=0;j<TRAM_SEATS;j++){if(occ.has(SEAT_ID+j))continue;const sj=SHUTTLE_STOPS[i].sMid+(j-(TRAM_SEATS-1)/2)*.75,d=Math.abs(sj-along)+(j>=TRAM_SEATS/2?.01:0);if(d<bd){bd=d;best=j;}}
  if(best<0)return null;platformSpot(i,best,spot);const s=(localSeats[i*TRAM_SEATS+best]??={id:SEAT_ID+best,stand:'shuttle' as unknown as Seat['stand'],row:0,x:0,y:0,z:0,yaw:0});
  s.x=spot.x;s.z=spot.z;s.y=groundLift(spot.x,spot.z)+SHUTTLE_PLATFORM.y;s.yaw=spot.yaw;offerUntil=now()+.8;return s;}
 function remoteSeat(x:number,z:number,h:number):Seat|null{
  const i=platformStop(x,z);if(i<0)return null;let hit=-1,bd=.35;for(let j=0;j<TRAM_SEATS;j++){platformSpot(i,j,spot);const d=Math.hypot(spot.x-x,spot.z-z);if(d<bd){bd=d;hit=j;}}
  if(hit<0||Math.abs(h-(groundLift(x,z)+SHUTTLE_PLATFORM.y))>.8)return null;
  const s=(remoteSeats[hit]??={id:SEAT_ID+hit,stand:'shuttle' as unknown as Seat['stand'],row:0,x,y:h,z,yaw:0});placeRemote(hit,s);return s;}
 function placeRemote(j:number,s:Seat){tramSeat(st.s,j,seatPos);s.x=seatPos.x;s.z=seatPos.z;s.yaw=seatPos.yaw;s.y=tramBaseY(st.s)+TRAM_FLOOR;}
 if(hub)hub.seat=(x,z,h,occ,reach)=>(occ===undefined?remoteSeat(x,z,h):localSeat(x,z,h,occ))??(oldSeat?oldSeat(x,z,h,occ,reach):null);
 const seats=S2RT.seats,oldView=seats?.view;
 if(seats&&oldView)S2RT.seats={...seats,view:(seat,raised)=>seat.id.startsWith(SEAT_ID)?rideView:oldView(seat,raised)};
 const walk=S2RT.walk as Walk|null|undefined;
 if(walk)S2RT.walk={...walk,
  c:(fx,fz,pp,v,h,mode,surface)=>{walk.c(fx,fz,pp,v,h,mode,surface);
   if(exitPending&&!exitApplied){pp.x=exit.x;pp.z=exit.z;v.x=v.z=0;exitApplied=true;exitPending=false;floorUntil=now()+.6;}
   else if(nudgeX||nudgeZ){pp.x+=nudgeX;pp.z+=nudgeZ;nudgeX=nudgeZ=0;}},
  /* just after Get off: the floor at the exit spot (the platform: its top; the descent steps under 1 m a query so it never reads as a fall) */
  f:(x,z,from)=>{const r=walk.f(x,z,from);if(floorUntil<0)return r;if(now()>floorUntil){floorUntil=-1;return r;}if(Math.abs(x-exit.x)>1.5||Math.abs(z-exit.z)>1.5)return r;
   return Math.max(r,exitY,from!==undefined&&Number.isFinite(from)?from-.95:-Infinity);}};
 const cam=S2RT.cam,oldApply=cam?.apply;
 if(cam&&oldApply)S2RT.cam={...cam,apply:((...a:Parameters<typeof oldApply>)=>{oldApply(...a);const t0=performance.now();frame(a[0] as unknown as T.PerspectiveCamera,a[1] as number,a[2] as unknown as {x:number;z:number},a[3] as number,a[4] as unknown as T.Object3D,!!a[5],a[6] as unknown as SitLike|null);frameMs+=performance.now()-t0;frames++;}) as typeof oldApply};

 // ---- every frame ----
 function hide(){tramMesh.visible=false;xMesh.visible=false;live=false;}
 function frame(camera:T.PerspectiveCamera,dt:number,loc:{x:number;z:number},groundY:number,root:T.Object3D,flying:boolean,sit:SitLike|null){
  if(disposed)return;const tn=now(),c=camera.position;
  const sid=sit&&sit.seat&&sit.seat.id.startsWith(SEAT_ID)?+sit.seat.id.slice(SEAT_ID.length):-1,held=!!sit&&(sit.phase==='sitting'||sit.phase==='seated');
  riding=held&&sid>=0?sid:-1;
  if(riding<0&&!exitPending&&Math.min(lineDist(loc.x,loc.z),lineDist(c.x,c.z))>ACTIVE){if(live||tramMesh.visible){hide();runner.reset();}return;}
  live=true;dt=Math.max(0,Math.min(dt,.25));
  // a person on the track (the local player on foot, not riding, not in the air): the runner stops for them (NaN = clear)
  let person=NaN;const base=groundLift(loc.x,loc.z),low=!flying&&groundY<base+1.3;
  if(riding<0&&!exitPending&&low){const h=shuttleNearest(loc.x,loc.z,ON_TRACK);if(h)person=h.s;}
  runner.step(clock(),dt,person,st);shuttleAt(st.s,p);
  // the tram's body is solid: a person inside its footprint is slid out sideways (east = the footpath, unless they are west of the centre)
  if(riding<0&&!exitPending&&low){const h=shuttleNearest(loc.x,loc.z,TRAM_HALF_W+.25);
   if(h&&Math.abs(h.s-st.s)<TRAM_HALF+.25){const k=(st.v>.5?5:2.5)*dt*(h.side||1);nudgeX+=p.tz*k;nudgeZ-=p.tx*k;if(st.v>1&&tn-bonkT>2){bonkT=tn;cue('train-bonk',.8);}}
   else if(runner.push&&Number.isFinite(person)){const k=1.6*dt;nudgeX+=p.tz*k;nudgeZ-=p.tx*k;}}
  const base0=tramBaseY(st.s),yf=tramBaseY(st.s+4),yr=tramBaseY(st.s-4);
  const dTram=Math.hypot(c.x-p.x,c.z-p.z),inside=o.view()==='inside';
  tramMesh.visible=dTram<HIDE&&!inside;
  if(tramMesh.visible){tramMesh.position.set(p.x,(yf+yr)/2,p.z);tramMesh.rotation.set(-Math.atan2(yf-yr,8),Math.atan2(p.tx,p.tz),0);tramMesh.updateMatrix();
   if(Math.abs(st.doors-doorsDrawn)>1e-3){doorsDrawn=st.doors;const arr=doorPos.array as Float32Array;tram.doors.forEach((d,k)=>{const b0=doorBase[k],off=d.dz*st.doors;for(let i=0;i<b0.length;i+=3){arr[d.v0*3+i]=b0[i];arr[d.v0*3+i+1]=b0[i+1];arr[d.v0*3+i+2]=b0[i+2]+off;}});doorPos.needsUpdate=true;}}
  // the crossing follows the drawn tram's own time (pure from the table)
  shuttleCrossingAt(runner.t,xs);const xm=shuttleAt((SHUTTLE_XING.s0+SHUTTLE_XING.s1)/2,xp),dX=Math.hypot(c.x-xm.x,c.z-xm.z);
  xMesh.visible=dX<XING_SHOW&&!inside;if(xMesh.visible)xing.set(xs.arm,xs.lamps?(Math.floor(tn*2)&1):-1);
  const dPX=Math.hypot(loc.x-xm.x,loc.z-xm.z);if(xs.lamps&&dPX<BELL_RANGE&&tn-bellT>1.1){bellT=tn;cue('train-bell',.35*(1-dPX/BELL_RANGE));}
  // sounds (the Island Line's cues, quieter): arrive, doors, depart
  const dP=riding>=0?0:Math.hypot(loc.x-p.x,loc.z-p.z);
  if(st.at>=0&&lastAt<0&&dP<ARRIVE_RANGE)cue('train-arrive',riding>=0?.55:.45*(1-dP/ARRIVE_RANGE));
  if(st.at<0&&lastAt>=0&&dP<ARRIVE_RANGE)cue('train-depart',riding>=0?.5:.4*(1-dP/ARRIVE_RANGE));
  if(st.doors>.5&&doorsWas<=.5&&dP<DOOR_RANGE)cue('train-chime',riding>=0?.5:.4*(1-dP/DOOR_RANGE));
  lastAt=st.at;doorsWas=st.doors;
  // friends riding: their tram seats move with the tram drawn here
  for(let j=0;j<TRAM_SEATS;j++){const s=remoteSeats[j];if(s)placeRemote(j,s);}
  // riding: the rider in their seat, the ride camera's target (behind the tram, easing round at the ends), where Get off will put you
  if(riding>=0){tramSeat(st.s,riding,seatPos);root.position.set(seatPos.x,base0+TRAM_FLOOR,seatPos.z);root.rotation.y=seatPos.yaw;root.visible=true;
   const want=Math.atan2(p.tx*st.dir,p.tz*st.dir);if(camYaw!==camYaw)camYaw=want;else{let d=want-camYaw;d=Math.atan2(Math.sin(d),Math.cos(d));camYaw+=d*Math.min(1,dt*1.1);}
   const portrait=camera.aspect<1,back=portrait?17:13,up=portrait?8.5:6,hx=Math.sin(camYaw),hz=Math.cos(camYaw);
   rideView.x=p.x-hx*back;rideView.z=p.z-hz*back;rideView.y=base0+up;rideView.lx=p.x+hx*9;rideView.lz=p.z+hz*9;rideView.ly=base0+1.3;
   exitSpot(st,exit);exitY=exit.platform?groundLift(exit.x,exit.z)+SHUTTLE_PLATFORM.y:groundLift(exit.x,exit.z);wasRiding=riding;}
  else if(wasRiding>=0){wasRiding=-1;camYaw=NaN;exitPending=true;exitApplied=false;exitT=tn;}
  if(exitPending){root.position.set(exit.x,exitY,exit.z);root.rotation.y=exit.yaw;if(tn-exitT>4)exitPending=false;/* no walking step came (a menu): give up, Town keeps its spot */}
  else if(floorUntil>0)root.rotation.y=exit.yaw;
  prompt(sit);
  if(tn-mapT>.5){mapT=tn;mapDot();}
 }
 const xp:ShuttlePoint={x:0,z:0,tx:0,tz:1};
 /** Town's Sit / Stand up button says Board / Get off for the tram (the sit system's own words come back when it is not the tram). */
 function prompt(sit:SitLike|null){if(typeof document==='undefined')return;if(!promptEl||!promptEl.isConnected)promptEl=document.querySelector('[data-stadium-sit]');const el=promptEl;if(!el)return;
  const want=riding>=0?'Get off':offerUntil>now()&&!(sit&&sit.seated)?'Board':null;
  if(want){if(el.textContent!==want){el.textContent=want;el.setAttribute('aria-label',want==='Board'?'Board the Stadium Shuttle':'Get off the Stadium Shuttle');}}
  else if(el.textContent==='Board'||el.textContent==='Get off'){const t=sit&&sit.seated?'Stand up':sit&&sit.live?'Sit and watch':'Sit';el.textContent=t;el.setAttribute('aria-label',sit&&sit.seated?'Stand up':'Sit down');}}
 /** The travel map's shuttle line (TrainMapMarks [data-shuttle-line], world coordinates): one tram dot, moved twice a second. */
 function mapDot(){if(typeof document==='undefined')return;const lines=document.querySelectorAll('[data-shuttle-line]');
  lines.forEach(g=>{let d=g.querySelector('[data-shuttle-tram]');if(!d){d=document.createElementNS('http://www.w3.org/2000/svg','circle');d.setAttribute('data-shuttle-tram','');d.setAttribute('r','4');d.setAttribute('fill','#ffffff');d.setAttribute('stroke','#2e8048');d.setAttribute('stroke-width','2.5');g.appendChild(d);}
   d.setAttribute('cx',String(Math.round(p.x*10)/10));d.setAttribute('cy',String(Math.round(p.z*10)/10));});}
 const api={tram:tramMesh,crossing:xMesh,state:st,crossingState:xs,runner,get riding(){return riding;},get live(){return live;},tramTriangles:tram.triangles,crossingTriangles:xing.triangles,
  /** mean ms per frame spent here since the last read (headless probe) */cost(){const m=frames?frameMs/frames:0;frameMs=0;frames=0;return m;},
  dispose(){disposed=true;o.town.remove(tramMesh,xMesh);tram.geometry.dispose();xing.geometry.dispose();}};
 if(typeof window!=='undefined')(window as unknown as {__shuttle?:unknown}).__shuttle=api;// headless probe (switch on only)
 return api;}

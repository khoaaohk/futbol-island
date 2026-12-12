// Stadium Shuttle stage 2 (Dec 12 2026): riding, in Node, through the SAME hooks Town calls (lib/town/stadium2/shuttleRide.ts installs
// on stadium2Land S2RT: hub.seat, seats.view, walk.c / walk.f, cam.apply). A fake Town drives them the way components/Town.tsx does:
// stadiumSit.want -> nearestSeat -> hub.seat (Board offered only on a platform while the tram stands there, doors open); press -> the
// player moves to the seat's PLATFORM SPOT (what presence sends); each frame cam.apply draws the rider in the moving tram seat; stand
// up -> the next walking step (walk.c) puts the player on the stop's platform (or the footpath between stops).
// Board / ride / get off at each stop, both ways; a friend's seated pose on a platform spot is drawn in the same tram seat on a second
// client with the same clock (no relay change); the crossing sequence against the timetable; memory flat over 10 cycles.
// Run: node tests/stadium2-shuttle-ride.cjs
'use strict';
const assert=require('node:assert/strict');
const {L}=require('./lib/tsLoad.cjs');
const T=require('three');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const Land=L('lib/town/stadium2Land.ts'),S=L('lib/town/stadium2/shuttleSchedule.ts'),Ln=L('lib/town/stadium2/shuttleLine.ts'),E=L('lib/town/elevation.ts'),R=L('lib/town/stadium2/shuttleRide.ts');
const SEG=S.SHUTTLE_SEGS,P=S.SHUTTLE_PERIOD;
function client(){
 const RT=Land.S2RT;RT.hub={view:()=>'outside',prepAsk(){},prepTick(){},seat:()=>null};RT.seats={near:()=>null,view:()=>({x:0,y:0,z:0,lx:0,ly:0,lz:0})};
 RT.walk={f:()=>0,c(){},land:()=>null,cost:()=>0};RT.cam={apply(){},steer(){}};
 let clockT=0;const town=new T.Group(),api=R.installShuttle({town,paint:new T.MeshStandardMaterial({vertexColors:true}),view:()=>'outside',clock:()=>clockT});
 const hooks={hub:RT.hub,seats:RT.seats,walk:RT.walk,cam:RT.cam};RT.hub=RT.seats=RT.walk=RT.cam=null;
 const camera=new T.PerspectiveCamera(50,16/9,.1,1000),root=new T.Object3D(),sit={seated:false,phase:'standing',seat:null,live:false},me={x:0,z:0,h:0};
 return {api,hooks,camera,root,sit,me,town,set t(v){clockT=v;},get t(){return clockT;},
  frame(dt=1/30){clockT+=dt;camera.position.set(me.x+10,me.h+8,me.z+10);hooks.cam.apply(camera,dt,{x:me.x,z:me.z},me.h,root,false,sit.phase==='standing'?null:sit,null,null,null,false);},
  want(){return hooks.hub.seat(me.x,me.z,me.h,new Set(),2.1);},
  board(){const s=this.want();if(!s)return null;sit.seat=s;sit.phase='seated';sit.seated=true;me.x=s.x;me.z=s.z;me.h=s.y;return s;},
  standUp(){sit.phase='standing';sit.seated=false;sit.seat=null;},
  step(){const p={x:me.x,z:me.z},v={x:0,z:0};hooks.walk.c(me.x,me.z,p,v,me.h,'walk',()=>0);me.x=p.x;me.z=p.z;const f=hooks.walk.f(me.x,me.z,me.h);me.h=Math.max(E.groundLift(me.x,me.z),f);}};}
/** the waiting place of stop i on side (-1 west pad, +1 the Stadium's east bay) */
const waitAt=(i,side=-1)=>{const v=side<0?-(Ln.SHUTTLE_PLATFORM.v0+1.1):Ln.SHUTTLE_EAST_STOP.v0+1.6,q=Ln.shuttleSide(Ln.SHUTTLE_STOPS[i].sMid,v);return {x:q.x,z:q.z,h:E.groundLift(q.x,q.z)+(side<0?Ln.SHUTTLE_PLATFORM.y:0)};};
/** the clock when shuttle k stands at stop `stop` going `dir`, `into` s into its dwell */
const dwellClock=(k,stop,dir,into,cyc=40)=>{const g=SEG.find(q=>q.kind==='dwell'&&q.stop===stop&&q.dir===dir);return P*cyc+g.t0+into+k*P/2;};
function ride(c,k,from,dir,to,label){
 const side=from===1&&dir<0?1:-1;Object.assign(c.me,waitAt(from,side));
 c.t=dwellClock(k,from,dir,-8);c.frame();const early=c.want();assert.ok(!early||!String(early.id).startsWith('shuttle:')||S.seatBus(+early.id.slice(8))!==k,label+': no Board before it stands there');
 c.t=dwellClock(k,from,dir,3);c.frame();const s=c.board();assert.ok(s&&String(s.id).startsWith('shuttle:'),label+': Board offered');assert.equal(S.seatBus(+s.id.slice(8)),k,label+': the shuttle in this bay');
 assert.equal(S.platformStop(s.x,s.z),from,'the wire spot is on this stop');
 let steps=0,maxGap=0;const o={x:0,z:0,yaw:0},st=()=>c.api.states[k];let left=false;
 while(!(left&&st().at===to&&st().doors>0)&&steps<30*200){c.frame();steps++;if(st().at<0)left=true;S.busSeat(st(),c.api.riding,o);maxGap=Math.max(maxGap,Math.hypot(c.root.position.x-o.x,c.root.position.z-o.z));}
 assert.equal(st().at,to,label+': arrived');assert.ok(maxGap<1e-6,'rider in the seat');
 const view=c.hooks.seats.view(s,false),pt=Ln.shuttleAt(st().s);assert.ok(view.s2&&Math.hypot(view.x-pt.x,view.z-pt.z)<16,'ride camera near the shuttle');
 c.standUp();c.frame();c.step();const z=S.stopZone(c.me.x,c.me.z);assert.ok(z&&z.stop===to,label+': off at the arrival stop');assert.equal(z.side,st().lat>0?1:-1,'on the bay side');
 for(let q=0;q<4;q++)c.step();const top=E.groundLift(c.me.x,c.me.z)+(z.side<0?Ln.SHUTTLE_PLATFORM.y:0);assert.ok(Math.abs(c.me.h-top)<.05,label+': standing on the stop ('+c.me.h.toFixed(2)+' vs '+top.toFixed(2)+')');
 /* merge-a: the rider faces the way on (shuttleSchedule exitYaw): Sands north to the Island Line halt, Lily Pond south to the link, the
    Stadium toward the bowl's Main Entrance; still so after more frames standing still (Town's own facing used to come back at +1.57) */
 {const e={x:0,z:0,yaw:0,platform:true};S.exitSpot(st(),e);const id=Ln.SHUTTLE_STOPS[to].id,want=id==='sands'?Math.PI:id==='pond'?0:Math.atan2(-185-e.x,-53.5-e.z);
  assert.ok(Math.abs(e.yaw-want)<1e-9&&Math.abs(c.root.rotation.y-want)<1e-9,label+': facing the way on ('+c.root.rotation.y.toFixed(3)+' vs '+want.toFixed(3)+')');if(id==='stadium')assert.ok(Math.sin(want)<-.9,'the Stadium exit faces west, to the Main Entrance');
  for(let q=0;q<40;q++)c.frame();assert.ok(Math.abs(c.root.rotation.y-want)<1e-9,label+': the facing holds while standing');}
 c.frame();return steps/30;}
ok('board / ride / get off at each stop, both ways, on both shuttles',()=>{for(const k of [0,1]){const c=client();
 const legs=[[0,1,1,'Sands->Stadium'],[1,1,2,'Stadium->Pond'],[2,-1,1,'Pond->Stadium(east bay)'],[1,-1,0,'Stadium(east bay)->Sands']].map(([a,d,b,n])=>n+' '+ride(c,k,a,d,b,n).toFixed(1)+' s');console.log('     shuttle '+'AB'[k]+': '+legs.join(', '));}});
ok('end to end (Sands -> Lily Pond -> Sands) without getting off at the Stadium',()=>{const c=client();ride(c,0,0,1,2,'Sands->Pond');ride(c,0,2,-1,0,'Pond->Sands');});
ok('standing up between stops lands on the footpath, off the road',()=>{const c=client();Object.assign(c.me,waitAt(1));c.t=dwellClock(0,1,1,3);c.frame();assert.ok(c.board());
 for(let q=0;q<30*20;q++)c.frame();assert.equal(c.api.states[0].at,-1);c.standUp();c.frame();c.step();const h=Ln.shuttleNearest(c.me.x,c.me.z,10);assert.ok(h&&h.d>Ln.SHUTTLE_ROAD.half+1&&h.side===1,'footpath');});
ok('multiplayer: a friend seated on a stop spot is drawn in the right seat of the right shuttle on another client (same clock)',()=>{
 for(const k of [0,1]){const a=client(),b=client();Object.assign(a.me,waitAt(1));a.t=b.t=dwellClock(k,1,1,3);a.frame();b.frame();const seat=a.board();assert.ok(seat);const j=+seat.id.slice(8);assert.equal(S.seatBus(j),k);
  const wire={x:Math.round(seat.x*10)/10,z:Math.round(seat.z*10)/10,y:Math.round(seat.y*10)/10,yaw:seat.yaw};
  for(let q=0;q<30*40;q++){a.frame();b.frame();const fr=b.hooks.hub.seat(wire.x,wire.z,wire.y,undefined,.35);assert.ok(fr&&fr.id==='shuttle:'+j,'seatAt finds the seat');
   assert.ok(Math.hypot(fr.x-a.root.position.x,fr.z-a.root.position.z)<1e-6,'same place on both clients');assert.ok(Math.abs(Math.atan2(Math.sin(wire.yaw-fr.yaw),Math.cos(wire.yaw-fr.yaw)))<=.5,'friend yaw check');}
  assert.ok(Math.abs(a.api.states[k].s-Ln.SHUTTLE_STOPS[1].sMid)>30,'it moved on');}});
ok('zebra on the plaza: every shuttle crosses it at <= 3 m/s',()=>{const c=client();Object.assign(c.me,waitAt(1));c.t=P*3;let max=0;const last=[NaN,NaN];
 for(let q=0;q<30*P;q++){c.frame();for(const k of [0,1]){const st=c.api.states[k];const on=st.s+S.BUS_HALF>Ln.SHUTTLE_XING.s0&&st.s-S.BUS_HALF<Ln.SHUTTLE_XING.s1;if(on&&last[k]===last[k])max=Math.max(max,Math.abs(st.s-last[k])*30);last[k]=st.s;}}
 assert.ok(max<=3.05,'max on the zebra '+max.toFixed(2));});
ok('stop-for-people: a player standing in a lane is never run into or pushed; the shuttle waits, horns, then goes on once they step off',()=>{const c=client();
 const sx=Ln.SHUTTLE_XING.s1+10,q=Ln.shuttleSide(sx,-Ln.SHUTTLE_ROAD.lane);Object.assign(c.me,{x:q.x,z:q.z,h:E.groundLift(q.x,q.z)});c.t=dwellClock(0,1,1,1);const x0=c.me.x,z0=c.me.z;let minGap=Infinity,horns=0;
 const hornL=e=>{if(e.detail&&e.detail.cue==='train-horn')horns++;};global.document={dispatchEvent:hornL,querySelector:()=>null,querySelectorAll:()=>[]};global.CustomEvent=class{constructor(n,o){this.type=n;this.detail=o&&o.detail;}};
 for(let k=0;k<30*60;k++){c.frame();c.step();const st=c.api.states[0];minGap=Math.min(minGap,(sx-(st.s+st.dir*S.BUS_HALF))*st.dir);}
 assert.ok(Math.hypot(c.me.x-x0,c.me.z-z0)<1e-6,'never pushed');assert.ok(minGap>=S.STOP_SHORT-.6,'stopped short '+minGap.toFixed(2));assert.ok(horns>=2,'horns '+horns);
 Object.assign(c.me,waitAt(1));for(let k=0;k<30*P*2;k++)c.frame();assert.ok(c.api.runners[0].behind<.05,'caught up: '+c.api.runners[0].behind.toFixed(1));delete global.document;delete global.CustomEvent;});
ok('far away: nothing drawn, nothing runs; memory flat over 10 cycles',()=>{const c=client();Object.assign(c.me,{x:600,z:0,h:0});c.frame();assert.ok(!c.api.buses[0].visible&&!c.api.live);
 Object.assign(c.me,waitAt(1));global.gc&&global.gc();const h0=process.memoryUsage().heapUsed;for(let k=0;k<30*P*10;k++)c.frame();global.gc&&global.gc();const dh=(process.memoryUsage().heapUsed-h0)/1048576;
 console.log('     heap delta over 10 cycles '+dh.toFixed(2)+' MB, shuttle '+c.api.busTriangles+' tris each, '+c.town.children.length+' meshes');
 assert.ok(dh<3,'heap');assert.ok(c.api.busTriangles<=1200);assert.equal(c.town.children.length,2);});
console.log(failed?failed+' FAILED':'all ok');process.exit(failed?1:0);

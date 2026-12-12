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
const SEG=S.SHUTTLE_SEGS,dwellOf=(stop,dir)=>SEG.find(g=>g.kind==='dwell'&&g.stop===stop&&g.dir===dir);
function client(){
 // the slots the bowl's chunk installs before the shuttle (mount.ts): a seat finder, a seat view, the walker's floor / move check, the camera
 const RT=Land.S2RT;RT.hub={view:()=>'outside',prepAsk(){},prepTick(){},seat:()=>null};RT.seats={near:()=>null,view:()=>({x:0,y:0,z:0,lx:0,ly:0,lz:0})};
 RT.walk={f:()=>0,c(){},land:()=>null,cost:()=>0};RT.cam={apply(){},steer(){}};
 let clockT=0;const town=new T.Group(),api=R.installShuttle({town,paint:new T.MeshStandardMaterial({vertexColors:true}),view:()=>'outside',clock:()=>clockT});
 const hooks={hub:RT.hub,seats:RT.seats,walk:RT.walk,cam:RT.cam};RT.hub=RT.seats=RT.walk=RT.cam=null;
 const camera=new T.PerspectiveCamera(50,16/9,.1,1000),root=new T.Object3D();
 const sit={seated:false,phase:'standing',seat:null,live:false};
 const me={x:0,z:0,h:0};
 return {api,hooks,camera,root,sit,me,town,
  set t(v){clockT=v;},get t(){return clockT;},
  frame(dt=1/30){clockT+=dt;camera.position.set(me.x+10,me.h+8,me.z+10);hooks.cam.apply(camera,dt,{x:me.x,z:me.z},me.h,root,false,sit.phase==='standing'?null:sit,null,null,null,false);},
  want(){return hooks.hub.seat(me.x,me.z,me.h,new Set(),2.1);},
  board(){const s=this.want();if(!s)return null;sit.seat=s;sit.phase='seated';sit.seated=true;me.x=s.x;me.z=s.z;me.h=s.y;return s;},
  standUp(){sit.phase='standing';sit.seated=false;sit.seat=null;},
  step(){const p={x:me.x,z:me.z},v={x:0,z:0};hooks.walk.c(me.x,me.z,p,v,me.h,'walk',()=>0);me.x=p.x;me.z=p.z;const f=hooks.walk.f(me.x,me.z,me.h);me.h=Math.max(E.groundLift(me.x,me.z),f);}};}
const platformMid=(i)=>{const q=Ln.shuttleSide(Ln.SHUTTLE_STOPS[i].sMid,-(Ln.SHUTTLE_PLATFORM.v0+1.5));return {x:q.x,z:q.z,h:E.groundLift(q.x,q.z)+Ln.SHUTTLE_PLATFORM.y};};
function ride(c,from,dir,to,label){
 const P=platformMid(from);Object.assign(c.me,P);const d=dwellOf(from,dir);
 // tram not there: no Board
 c.t=180*50+d.t0-6;c.frame();assert.equal(c.want(),null,label+': no Board before the tram stands there');
 c.t=180*50+d.t0+4;c.frame();const s=c.board();assert.ok(s,label+': Board offered with the doors open');
 assert.ok(String(s.id).startsWith('shuttle:'),'a tram seat');assert.equal(S.platformStop(s.x,s.z),from,'the wire spot is on this platform');
 // ride: the rider is drawn in the moving tram seat every frame; Town's location stays on the boarding platform spot (the wire)
 const dTo=SEG.find(g=>g.kind==='dwell'&&g.stop===to&&g.t0>d.t0)??dwellOf(to,-dir);let steps=0,maxGap=0;const o={x:0,z:0,yaw:0};
 while(!(c.api.state.at===to&&c.api.state.dwellLeft<d.dur&&c.api.state.doors>=.99)&&steps<30*120){c.frame();steps++;S.tramSeat(c.api.state.s,c.api.riding,o);maxGap=Math.max(maxGap,Math.hypot(c.root.position.x-o.x,c.root.position.z-o.z));
  assert.equal(c.api.riding,+s.id.slice(8),'still riding');}
 assert.equal(c.api.state.at,to,label+': arrived');assert.ok(maxGap<1e-6,'rider in the seat');
 const view=c.hooks.seats.view(s,false);assert.ok(view.s2&&Math.hypot(view.x-c.api.state.s*0-Ln.shuttleAt(c.api.state.s).x,view.z-Ln.shuttleAt(c.api.state.s).z)<20,'ride camera near the tram');
 // get off: the next walking step lands on THIS stop's platform, facing west
 c.standUp();c.frame();c.step();assert.equal(S.platformStop(c.me.x,c.me.z),to,label+': off on the arrival platform');
 const top=E.groundLift(c.me.x,c.me.z)+Ln.SHUTTLE_PLATFORM.y;for(let k=0;k<4;k++)c.step();assert.ok(Math.abs(c.me.h-top)<.05,label+': standing on the platform top ('+c.me.h.toFixed(2)+' vs '+top.toFixed(2)+')');
 assert.equal(c.root.rotation.y,-Math.PI/2);c.frame();
 return steps/30;}
ok('board / ride / get off: Sands -> Stadium -> Lily Pond -> Stadium -> Sands (each stop, both ways)',()=>{const c=client();
 const legs=[[0,1,1,'Sands->Stadium'],[1,1,2,'Stadium->Pond'],[2,-1,1,'Pond->Stadium'],[1,-1,0,'Stadium->Sands']].map(([a,d,b,n])=>n+' '+ride(c,a,d,b,n).toFixed(1)+' s');console.log('     '+legs.join(', '));});
ok('end to end without getting off at the Stadium (Sands -> Lily Pond, and back)',()=>{const c=client();ride(c,0,1,2,'Sands->Pond');ride(c,2,-1,0,'Pond->Sands');});
ok('standing up between stops lands on the footpath beside the tram, never on the track',()=>{const c=client();Object.assign(c.me,platformMid(1));const d=dwellOf(1,1);c.t=180*7+d.t0+3;c.frame();assert.ok(c.board());
 for(let k=0;k<30*(d.dur+6);k++)c.frame();assert.equal(c.api.state.at,-1);c.standUp();c.frame();c.step();const h=Ln.shuttleNearest(c.me.x,c.me.z,10);assert.ok(h&&h.d>6&&h.side===1,'footpath');});
ok('multiplayer: a friend seated on a platform spot is drawn in the moving tram seat on another client (same clock), switch-on rule only',()=>{
 const a=client(),b=client();Object.assign(a.me,platformMid(1));const d=dwellOf(1,1);a.t=b.t=180*9+d.t0+5;a.frame();b.frame();const seat=a.board();assert.ok(seat);
 // the wire: Mode.Idle + the seated byte, x / z = the seat's platform spot (decimetres), yaw = the seat's facing, y = the platform top
 const wire={x:Math.round(seat.x*10)/10,z:Math.round(seat.z*10)/10,y:Math.round(seat.y*10)/10,yaw:seat.yaw};
 for(let k=0;k<30*40;k++){a.frame();b.frame();const fr=b.hooks.hub.seat(wire.x,wire.z,wire.y,undefined,.35);assert.ok(fr,'seatAt finds it');
  assert.ok(Math.hypot(fr.x-a.root.position.x,fr.z-a.root.position.z)<1e-6,'same seat place on both clients');assert.ok(Math.abs(fr.y-a.root.position.y)<1e-6);
  assert.ok(Math.abs(Math.atan2(Math.sin(wire.yaw-fr.yaw),Math.cos(wire.yaw-fr.yaw)))<=.5,'passes the friend yaw check');}
 assert.ok(Math.hypot(a.api.state.s-Ln.SHUTTLE_STOPS[1].sMid)>50,'the tram moved on');
 // switch-off / older clients have no shuttle hook: the old seat finder sees no seat there (drawn as an idle friend at the platform)
 assert.equal(a.hooks.hub.seat(wire.x+3,wire.z,wire.y,undefined,.35),null,'nothing off the spots');});
ok('crossing machine follows the drawn timetable: arms down + lamps while the tram is on it',()=>{const c=client();Object.assign(c.me,platformMid(1));c.me.x+=-6;const g=SEG[3];c.t=180*3+g.t0-12;
 let sawDown=false;for(let k=0;k<30*40;k++){c.frame();const st=c.api.state,on=st.s+S.TRAM_HALF>Ln.SHUTTLE_XING.s0&&st.s-S.TRAM_HALF<Ln.SHUTTLE_XING.s1;if(on){assert.ok(c.api.crossingState.arm>=.999&&c.api.crossingState.lamps,'closed while occupied');sawDown=true;}}
 assert.ok(sawDown);assert.ok(c.api.crossing.visible,'drawn near');assert.equal(c.api.crossingState.arm,0,'open again');});
ok('stop-for-people: a player standing on the plaza track is never run over (stop, wait, creep, slide off) and nobody is trapped',()=>{const c=client();
 const sx=Ln.SHUTTLE_XING.s0+8,q=Ln.shuttleAt(sx);Object.assign(c.me,{x:q.x,z:q.z,h:E.groundLift(q.x,q.z)});const g=SEG[3];c.t=180*11+g.t0-1;let minD=Infinity,off=false;
 for(let k=0;k<30*40;k++){c.frame();c.step();const h=Ln.shuttleNearest(c.me.x,c.me.z,3),st=c.api.state;const front=st.s+st.dir*S.TRAM_HALF;if(h&&h.d<1.2)minD=Math.min(minD,(h.s-front)*st.dir);if(!h||h.d>1.35)off=true;}
 assert.ok(off,'slid off the track');assert.ok(minD>-.1,'never inside the front ('+minD.toFixed(2)+')');assert.ok(c.api.runner.behind<30,'no deadlock: '+c.api.runner.behind.toFixed(1)+' s behind');});
ok('far away: nothing drawn, nothing runs; memory flat over 10 cycles',()=>{const c=client();Object.assign(c.me,{x:600,z:0,h:0});c.frame();assert.ok(!c.api.tram.visible&&!c.api.live);
 Object.assign(c.me,platformMid(1));global.gc&&global.gc();const h0=process.memoryUsage().heapUsed;for(let k=0;k<30*180*10;k+=1)c.frame();global.gc&&global.gc();const dh=(process.memoryUsage().heapUsed-h0)/1048576;
 console.log('     heap delta over 10 cycles '+dh.toFixed(2)+' MB, tram '+c.api.tramTriangles+' tris, crossing '+c.api.crossingTriangles+' tris, '+c.town.children.length+' meshes');
 assert.ok(dh<3,'heap');assert.ok(c.api.tramTriangles<=1500);assert.equal(c.town.children.length,2);});
console.log(failed?failed+' FAILED':'all ok');process.exit(failed?1:0);

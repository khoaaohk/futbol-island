// Stadium Shuttle stage 2 (Dec 12 2026, the owner's ROAD design): two shuttles on a two-lane road, timetable = pure function of the
// shared clock (lib/town/stadium2/shuttleSchedule.ts). Pins: dwells 20 / 12 / 20 / 12; the two shuttles half a cycle apart; exact stops
// (middle on the stop's middle, <= 0.2 m) in the right bay (west; the Stadium's northbound bay east); speed <= 7 m/s, <= 3 m/s on the
// plaza; acceleration <= 1 m/s2; continuity incl. the cycle wrap; they never touch (lanes, ends); a shuttle at the Stadium every
// <= 90 s; two clients agree; clock jumps land on the table; the runner stops for a person in its lane, waits (never pushes), horns
// after its patience and catches up; the wire's platform spots (16, distinct, matched back, A = 0..7, B = 8..15).
// Run: node tests/stadium2-shuttle-schedule.cjs
'use strict';
const assert=require('node:assert/strict');
const {L}=require('./lib/tsLoad.cjs');
const S=L('lib/town/stadium2/shuttleSchedule.ts'),Ln=L('lib/town/stadium2/shuttleLine.ts');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const st=()=>S.newShuttleState(),P=S.SHUTTLE_PERIOD;
const world=(o)=>{const p=Ln.shuttleAt(o.s);return {x:p.x+p.tz*o.lat,z:p.z-p.tx*o.lat,tx:p.tx,tz:p.tz};};
ok('cycle + dwells; two shuttles half a cycle apart',()=>{const d=S.SHUTTLE_SEGS.filter(g=>g.kind==='dwell').map(g=>[g.stop,g.dur]);assert.deepEqual(d,[[0,20],[1,12],[2,20],[1,12]]);
 assert.ok(P>120&&P<200,'period '+P);assert.ok(Math.abs(S.shuttlePhase(1,1000)-S.shuttlePhase(0,1000-P/2))<1e-9);
 console.log('     period '+P.toFixed(2)+' s, legs '+S.SHUTTLE_SEGS.filter(g=>g.kind==='run').map(g=>g.dur.toFixed(2)).join(' / ')+' s');});
ok('exact stops in the right bay',()=>{const o=st();for(const g of S.SHUTTLE_SEGS.filter(g=>g.kind==='dwell'))for(let k=0;k<=10;k++){S.shuttleScheduleAt(g.t0+g.dur*k/10*.999,o);
  assert.equal(o.at,g.stop);assert.ok(Math.abs(o.s-Ln.SHUTTLE_STOPS[g.stop].sMid)<=.2);assert.equal(o.lat,g.stop===1&&g.dir<0?Ln.SHUTTLE_ROAD.lane:-Ln.SHUTTLE_ROAD.lane);}
 for(const sp of Ln.SHUTTLE_STOPS)assert.ok(sp.sMid-S.BUS_HALF>=0&&sp.sMid+S.BUS_HALF<=Ln.SHUTTLE.length);});
ok('speed <= 7 (<= 3 on the plaza), accel <= 1, continuous (position, lane) incl. the wrap',()=>{const a=st(),b=st(),dt=.01;let maxV=0,maxPV=0,maxA=0,maxLat=0;
 for(let t=0;t<P;t+=dt){S.shuttleScheduleAt(t,a);S.shuttleScheduleAt(t+dt,b);const v=Math.abs(b.s-a.s)/dt;maxV=Math.max(maxV,v);if(a.s>Ln.SHUTTLE_PLAZA_S.s0&&a.s<Ln.SHUTTLE_PLAZA_S.s1)maxPV=Math.max(maxPV,v);
  maxA=Math.max(maxA,Math.abs(b.v-a.v)/dt);maxLat=Math.max(maxLat,Math.abs(b.lat-a.lat)/dt);}
 assert.ok(maxV<=7+1e-3,'v '+maxV);assert.ok(maxPV<=3+1e-3,'plaza v '+maxPV);assert.ok(maxA<=1.1,'a '+maxA);assert.ok(maxLat<=1.2,'lane swing '+maxLat.toFixed(2)+' m/s');
 S.shuttleScheduleAt(P-1e-4,a);S.shuttleScheduleAt(0,b);assert.ok(Math.abs(a.s-b.s)<.01&&Math.abs(a.lat-b.lat)<1e-6,'wrap');console.log('     max v '+maxV.toFixed(2)+', plaza '+maxPV.toFixed(2)+', a '+maxA.toFixed(2)+', lane swing '+maxLat.toFixed(2)+' m/s');});
ok('the two shuttles never touch (bodies 6 x 2 m, every 0.05 s of a cycle); they pass on their own lanes',()=>{const a=st(),b=st();let min=Infinity,passes=0,last=0;
 for(let t=0;t<P;t+=.05){S.shuttleAtClock(0,t,a);S.shuttleAtClock(1,t,b);const ds=Math.abs(a.s-b.s),dl=Math.abs(a.lat-b.lat);if(ds<S.BUS_LENGTH+.5){min=Math.min(min,dl);}const sg=Math.sign(a.s-b.s);if(last&&sg!==last)passes++;last=sg;}
 assert.ok(min>=2*S.BUS_HALF_W+.8,'lateral gap when level: '+min.toFixed(2));assert.ok(passes>=2,'passes '+passes);console.log('     closest side by side: '+(min-2*S.BUS_HALF_W).toFixed(2)+' m clear, '+passes+' passings a cycle');});
ok('a shuttle stands at the Stadium at least every 90 s',()=>{const o=st();let lastSeen=-1,maxGap=0;for(let t=0;t<2*P;t+=.1){let here=false;for(let k=0;k<2;k++){S.shuttleAtClock(k,t,o);if(o.at===1)here=true;}if(here){if(lastSeen>=0)maxGap=Math.max(maxGap,t-lastSeen);lastSeen=t;}}
 assert.ok(maxGap<=90,'gap '+maxGap.toFixed(1));console.log('     longest wait at the Stadium stop '+maxGap.toFixed(1)+' s');});
ok('two clients, same clock -> same shuttles; clock jumps land on the table',()=>{const a=st(),b=st();for(const c of [0,1765432100.25,-5,86400.5])for(let k=0;k<2;k++){S.shuttleAtClock(k,c,a);S.shuttleAtClock(k,c,b);assert.deepEqual(a,b);}
 const r=S.createShuttleRunner(),o=st(),p=st();r.step(S.shuttlePhase(0,1000),1/60,NaN,o);r.step(S.shuttlePhase(0,1073.4),1/60,NaN,o);S.shuttleAtClock(0,1073.4,p);assert.ok(Math.abs(o.s-p.s)<1e-9);});
ok('runner: stops short of a person in its lane, waits without pushing, horns after its patience, catches up',()=>{const r=S.createShuttleRunner(),o=st(),dt=1/30;
 const g=S.SHUTTLE_SEGS[1],person=Ln.SHUTTLE_STOPS[0].sMid+60;let t=g.t0+P*20,minGap=Infinity,horns=0;
 for(let k=0;k<30*30;k++){t+=dt;r.step(t,dt,person,o);minGap=Math.min(minGap,person-S.busFront(o));if(r.horn)horns++;}
 assert.ok(minGap>=S.STOP_SHORT-.6,'stopped short: '+minGap.toFixed(2));assert.ok(horns>=2,'horns '+horns);
 for(let k=0;k<30*400;k++){t+=dt;r.step(t,dt,NaN,o);}assert.ok(r.behind<.05,'behind '+r.behind.toFixed(2));});
ok('wire spots: 16 distinct, on the west pad, matched back; yaw of every seat within the friend check',()=>{const o={x:0,z:0,yaw:0},a={x:0,z:0,yaw:0},s0=st();
 for(let i=0;i<3;i++){const pts=[];for(let j=0;j<S.TOTAL_SEATS;j++){S.platformSpot(i,j,o);pts.push([o.x,o.z]);assert.equal(S.platformStop(o.x,o.z),i);assert.deepEqual(S.spotSeat(o.x+.2,o.z-.2),{stop:i,seat:j});}
  for(let x=0;x<pts.length;x++)for(let y=x+1;y<pts.length;y++)assert.ok(Math.hypot(pts[x][0]-pts[y][0],pts[x][1]-pts[y][1])>=.7);}
 assert.equal(S.seatBus(7),0);assert.equal(S.seatBus(8),1);
 for(let t=0;t<P;t+=2){S.shuttleScheduleAt(t,s0);for(let j=0;j<S.TOTAL_SEATS;j++){S.busSeat(s0,j,a);S.platformSpot(1,j,o);assert.ok(Math.abs(Math.atan2(Math.sin(a.yaw-o.yaw),Math.cos(a.yaw-o.yaw)))<.5);}}});
ok('stop zones + exit spots: west pads, the Stadium east bay; the footpath between stops',()=>{const o=st(),e={x:0,z:0,yaw:0,platform:false};
 for(const g of S.SHUTTLE_SEGS.filter(g=>g.kind==='dwell')){S.shuttleScheduleAt(g.t0+5,o);S.exitSpot(o,e);const z=S.stopZone(e.x,e.z);assert.ok(z&&z.stop===g.stop&&z.side===(o.lat>0?1:-1));assert.equal(e.yaw,S.exitYaw(Ln.SHUTTLE_STOPS[g.stop].id,e.x,e.z)/* merge-a: the way on, not always west */);}
 S.shuttleScheduleAt(S.SHUTTLE_SEGS[3].t0+10,o);S.exitSpot(o,e);const h=Ln.shuttleNearest(e.x,e.z,8);assert.ok(h&&h.d>6&&h.side===1);});
console.log(failed?failed+' FAILED':'all ok');process.exit(failed?1:0);

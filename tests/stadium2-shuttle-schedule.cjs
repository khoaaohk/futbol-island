// Stadium Shuttle stage 2 (Dec 12 2026): the tram's timetable (lib/town/stadium2/shuttleSchedule.ts) is a pure function of the shared
// clock. Pins: the 180 s cycle; dwells 30 / 15 / 30 / 15; the tram's middle on each platform's middle (<= 0.2 m); top speed <= 7.5 m/s;
// acceleration within the tram's service rate; continuity everywhere incl. the cycle wrap; two clients with the same clock agree; a
// clock jump lands on the table at once; the crossing (lamps before the arms, arms down while the tram is on it, up after); the local
// runner's stop-for-people, patience + creep (no deadlock) and catch-up; the wire's platform spots (distinct, matched back).
// Run: node tests/stadium2-shuttle-schedule.cjs
'use strict';
const assert=require('node:assert/strict');
const {L}=require('./lib/tsLoad.cjs');
const S=L('lib/town/stadium2/shuttleSchedule.ts'),Ln=L('lib/town/stadium2/shuttleLine.ts');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const st=()=>S.newShuttleState();
ok('cycle is 180 s and the segments add up',()=>{assert.equal(S.SHUTTLE_PERIOD,180);assert.ok(Math.abs(S.SHUTTLE_CYCLE-180)<1e-9,'cycle '+S.SHUTTLE_CYCLE);
 const d=S.SHUTTLE_SEGS.filter(g=>g.kind==='dwell').map(g=>[g.stop,g.dur]);assert.deepEqual(d,[[0,30],[1,15],[2,30],[1,15]]);
 console.log('     cruise '+S.TRAM_CRUISE.toFixed(3)+' m/s, legs '+S.SHUTTLE_SEGS.filter(g=>g.kind==='run').map(g=>g.dur.toFixed(2)).join(' / ')+' s');});
ok('stops exact: the middle on each platform middle (<= 0.2 m) for the whole dwell',()=>{const o=st();
 for(const g of S.SHUTTLE_SEGS.filter(g=>g.kind==='dwell'))for(let k=0;k<=20;k++){S.shuttleScheduleAt(g.t0+g.dur*k/20*.999,o);assert.equal(o.at,g.stop);assert.ok(Math.abs(o.s-Ln.SHUTTLE_STOPS[g.stop].sMid)<=.2);assert.equal(o.v,0);}
 for(const sp of Ln.SHUTTLE_STOPS){assert.ok(sp.sMid-S.TRAM_HALF>=sp.s0-.01&&sp.sMid+S.TRAM_HALF<=sp.s1+.01,'tram inside platform '+sp.id);}
 assert.ok(Ln.SHUTTLE_STOPS[0].sMid-S.TRAM_HALF>0&&Ln.SHUTTLE_STOPS[2].sMid+S.TRAM_HALF<Ln.SHUTTLE.length,'clear of the buffers');});
ok('speed <= 7.5, acceleration <= 1.3 (finite differences), continuous incl. the wrap',()=>{const a=st(),b=st(),dt=.01;let maxV=0,maxA=0,maxJump=0;
 for(let t=0;t<180;t+=dt){S.shuttleScheduleAt(t,a);S.shuttleScheduleAt(t+dt,b);maxV=Math.max(maxV,a.v);const ds=Math.abs(b.s-a.s);maxJump=Math.max(maxJump,ds);maxA=Math.max(maxA,Math.abs(b.v-a.v)/dt);}
 assert.ok(maxV<=S.TRAM_TOP+1e-9,'v '+maxV);assert.ok(maxA<=1.3+1e-6,'a '+maxA);assert.ok(maxJump<=S.TRAM_TOP*dt+1e-6,'jump '+maxJump);
 S.shuttleScheduleAt(179.999,a);S.shuttleScheduleAt(0,b);assert.ok(Math.abs(a.s-b.s)<.01&&a.v<.01&&b.v===0,'wrap');console.log('     max v '+maxV.toFixed(3)+' max a '+maxA.toFixed(3));});
ok('two clients, same clock -> same tram; clock jumps land on the table',()=>{const a=st(),b=st();for(const c of [0,1765432100.25,1765432199.9,-5,86400.5]){S.shuttleAtClock(c,a);S.shuttleAtClock(c,b);assert.deepEqual(a,b);}
 const r=S.createShuttleRunner(),o=st(),p=st();r.step(1000,1/60,NaN,o);r.step(1000+73.4,1/60,NaN,o);S.shuttleAtClock(1000+73.4,p);assert.ok(Math.abs(o.s-p.s)<1e-9,'jump forward');
 r.step(1000-40,1/60,NaN,o);S.shuttleAtClock(1000-40,p);assert.ok(Math.abs(o.s-p.s)<1e-9,'jump back');});
ok('crossing: lamps first, arms down while occupied, up after; two passes a cycle',()=>{assert.equal(S.XING_PASSES.length,2);const c={lamps:false,arm:0,occupied:false};
 for(let t=0;t<180;t+=.05){S.shuttleCrossingAt(t,c);if(c.occupied){assert.ok(c.arm>=.999,'arm down at '+t);assert.ok(c.lamps);}if(c.arm>0)assert.ok(c.lamps,'lamps with the arm at '+t);}
 for(const p of S.XING_PASSES){S.shuttleCrossingAt(p.enter-7,c);assert.ok(c.lamps&&c.arm===0,'lamps before the arm');S.shuttleCrossingAt(p.leave+S.XING_CLEAR+S.XING_ARM_MOVE+.5,c);assert.ok(!c.lamps&&c.arm===0,'clear after');
  console.log('     pass enter '+p.enter.toFixed(1)+' leave '+p.leave.toFixed(1)+' (closed '+(p.leave-p.enter+S.XING_ARM_LEAD+S.XING_CLEAR).toFixed(1)+' s)');}});
ok('runner: stops short of a person, waits PATIENCE s, then creeps (no deadlock) and catches up',()=>{const r=S.createShuttleRunner(),o=st(),dt=1/30;
 // a person on the track 30 m south of the Stadium stop's middle; start the clock as the tram leaves the Stadium southward
 const g=S.SHUTTLE_SEGS[3],c0=10000*180+g.t0,person=Ln.SHUTTLE_STOPS[1].sMid+30;let t=c0,minGap=Infinity,stoodFor=0,pushed=false;
 for(let k=0;k<30*25;k++){t+=dt;r.step(t,dt,person,o);const gap=person-S.tramFront(o);minGap=Math.min(minGap,gap);if(o.v<.05&&o.at<0)stoodFor+=dt;if(r.push)pushed=true;}
 assert.ok(stoodFor>=S.PATIENCE-.5,'waited '+stoodFor.toFixed(1));assert.ok(pushed,'asked to push after patience');assert.ok(minGap<S.STOP_SHORT,'crept on');
 // the person steps off: it catches up within the cycle (ends trim)
 for(let k=0;k<30*200;k++){t+=dt;r.step(t,dt,NaN,o);}assert.ok(r.behind<.05,'behind '+r.behind.toFixed(2));
 const p=st();S.shuttleAtClock(t,p);assert.ok(Math.abs(o.s-p.s)<.05,'back on the table');});
ok('runner: never above 7.5 m/s while catching up',()=>{const r=S.createShuttleRunner(),o=st(),dt=1/30;const g=S.SHUTTLE_SEGS[1];let t=g.t0+180*5;
 for(let k=0;k<30*4;k++){t+=dt;r.step(t,dt,Ln.SHUTTLE_STOPS[1].sMid-20,o);}let last=o.s,maxV=0;for(let k=0;k<30*60;k++){t+=dt;r.step(t,dt,NaN,o);maxV=Math.max(maxV,Math.abs(o.s-last)/dt);last=o.s;}assert.ok(maxV<=S.TRAM_TOP+.05,'v '+maxV.toFixed(2));});
ok('wire spots: distinct (>= 0.7 m), on the platform, matched back; seats face across the line',()=>{const o={x:0,z:0,yaw:0};
 for(let i=0;i<3;i++){const pts=[];for(let j=0;j<S.TRAM_SEATS;j++){S.platformSpot(i,j,o);pts.push([o.x,o.z]);assert.equal(S.platformStop(o.x,o.z),i,'on platform');const m=S.spotSeat(o.x+.2,o.z-.2);assert.deepEqual(m,{stop:i,seat:j});}
  for(let a=0;a<pts.length;a++)for(let b=a+1;b<pts.length;b++)assert.ok(Math.hypot(pts[a][0]-pts[b][0],pts[a][1]-pts[b][1])>=.7);}
 assert.equal(S.spotSeat(-60,0),null);const a={x:0,z:0,yaw:0};for(let s=10;s<260;s+=10)for(let j=0;j<S.TRAM_SEATS;j++){S.tramSeat(s,j,a);S.platformSpot(1,j,o);const d=Math.abs(Math.atan2(Math.sin(a.yaw-o.yaw),Math.cos(a.yaw-o.yaw)));assert.ok(d<.5,'yaw within the friend check at s '+s);}});
ok('exit spot: on the platform facing west at a stop; the footpath between stops',()=>{const o=st(),e={x:0,z:0,yaw:0,platform:false};
 for(const g of S.SHUTTLE_SEGS.filter(g=>g.kind==='dwell')){S.shuttleScheduleAt(g.t0+5,o);S.exitSpot(o,e);assert.ok(e.platform);assert.equal(S.platformStop(e.x,e.z),g.stop);assert.equal(e.yaw,-Math.PI/2);}
 S.shuttleScheduleAt(S.SHUTTLE_SEGS[3].t0+10,o);S.exitSpot(o,e);assert.ok(!e.platform);const h=Ln.shuttleNearest(e.x,e.z,8);assert.ok(h&&h.d>6&&h.side===1,'footpath east');});
console.log(failed?failed+' FAILED':'all ok');process.exit(failed?1:0);

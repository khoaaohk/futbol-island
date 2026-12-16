// RC-49 (Dec 16 2026; live check of push 47: a returning player on the jetpack who taps the Stadium pin arrived FLYING ~40 m over the
// east facade roof): map travel / go('stadium') to the stadium arrival takes a flyer's departure as on foot, so the game's own arrival
// (applyArrival -> travelArrival) lands them: walk mode, on the ground at STADIUM_ARRIVAL, the ground camera, facing the Main Entrance.
// Every other pin keeps the mode you left in (owner Nov 25 2026). Run: node tests/stadium-arrival-walk.cjs
const fs=require('fs'),path=require('path');const src=fs.readFileSync(path.join(__dirname,'../components/Town.tsx'),'utf8');let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL',m);}};
const tr=src.match(/if\(travel\.current\)\{[^\n]*/);ok(tr,'travel branch');
if(tr){const t=tr[0],i=t.indexOf('const from=travelFrom()'),j=t.indexOf("if(from.ride==='jetpack')from.ride='walk';"),k=t.indexOf('applyArrival(from,target.x,target.z');
 ok(/if\(travel\.current==='stadium'\)\{arrivalFacing=STADIUM_ARRIVAL\.yaw;player\.root\.rotation\.y=arrivalFacing;if\(from\.ride==='jetpack'\)from\.ride='walk';\}/.test(t),'stadium pin: a flyer departs as on foot, facing the entrance');
 ok(i>=0&&j>i&&k>j,'the departure is read, then made on foot (stadium only), then applyArrival lands it');
 ok((t.match(/from\.ride='/g)||[]).length===1,'only the stadium pin changes the departure (other pins keep the mode)');
 ok(/travel\.current==='stadium'\?STADIUM_ARRIVAL/.test(t),'target = STADIUM_ARRIVAL');}
const go=src.match(/const go=\(to:[^\n]*/);ok(go&&/travel\.current=to;/.test(go[0]),"go('stadium') commits through travel.current");
// travelArrival: a walk departure arrives walking on the ground (not flying)
const ta=fs.readFileSync(path.join(__dirname,'../lib/town/travelArrival.ts'),'utf8');ok(/return \{ride:from\.ride,flying:false,swimming:false,flightHeight:dest\.groundY\};/.test(ta),'travelArrival: a ground departure arrives on the ground');
ok(/const camY=applyArrival\(from,target\.x,target\.z,stationTo>=0\);camera\.position\.set\(target\.x\+18,23\+camY,target\.z\+30\)/.test(src),'the arrival camera is set the same frame from the ground height');
console.log(fail?`stadium-arrival-walk: ${fail} FAIL`:'stadium-arrival-walk: OK');process.exit(fail?1:0);

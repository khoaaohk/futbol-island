// RC-49 (Dec 16 2026; live check of push 47: a returning player on the jetpack who taps the Stadium pin arrived FLYING ~40 m over the
// east facade roof): map travel / go('stadium') lands a jetpack rider at once through the jetpack landing's own switch (landWalk:
// walk mode, no pending landing), on the ground at STADIUM_ARRIVAL, facing the Main Entrance; the travel branch's rooftop.reset puts
// the player on the ground there and the arrival camera is set the same frame. Other pins unchanged. Run: node tests/stadium-arrival-walk.cjs
const fs=require('fs'),path=require('path');const src=fs.readFileSync(path.join(__dirname,'../components/Town.tsx'),'utf8');let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL',m);}};
const lw=src.match(/const landWalk=\(\)=>\{([^}]*)\};/);ok(lw,'landWalk defined');
if(lw){const b=lw[1];for(const p of ["pendingRide.current=null","rideRef.current='walk'","setRideMode('walk')","flight.landing=null","flight.landTime=-1"])ok(b.includes(p),'landWalk: '+p);}
const tr=src.match(/if\(travel\.current\)\{[^\n]*/);ok(tr,'travel branch');
if(tr){const t=tr[0];ok(/if\(travel\.current==='stadium'\)\{arrivalFacing=STADIUM_ARRIVAL\.yaw;player\.root\.rotation\.y=arrivalFacing;if\(rideRef\.current==='jetpack'\)landWalk\(\);\}/.test(t),'stadium arrival: jetpack -> landWalk, facing the entrance');
 ok((t.match(/landWalk\(\)/g)||[]).length===1,'only the stadium pin lands (other pins unchanged)');
 const i=t.indexOf('landWalk()'),j=t.indexOf('rooftop.reset(target.x,target.z)'),k=t.indexOf('camera.position.set(target.x');ok(i>0&&j>i&&k>j,'lands, then on the ground at the target, then the arrival camera (same frame)');
 ok(/travel\.current==='stadium'\?STADIUM_ARRIVAL/.test(t),'target = STADIUM_ARRIVAL');}
ok(/landWalk\(\);rooftop\.reset\(location\.x,location\.z,result\.height\);/.test(src),'the jetpack landing uses the same switch');
const go=src.match(/const go=\(to:[^\n]*/);ok(go&&/travel\.current=to;/.test(go[0]),"go('stadium') commits through travel.current");
console.log(fail?`stadium-arrival-walk: ${fail} FAIL`:'stadium-arrival-walk: OK');process.exit(fail?1:0);

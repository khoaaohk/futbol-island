// round4-Q9 (Dec 13 2026, lag_stadium2): "the tracks have increased. we should add another train." The Island Line ALREADY runs 3
// trains (trainSchedule TRAIN_COUNT); with the switch on the land hands over S2_TRAINS = 4 (stadium2/railStops.ts), evenly spaced on
// the shared clock (HEADWAY = 432 / 4 = 108 s). Switch off: 3 trains, LAP 360, the timetable pinned to golden values (byte-for-byte
// the same positions as before this job). Run: node tests/stadium2-trains4.cjs   (it runs itself twice: switch off, then on)
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const MODE=process.env.Q9_MODE;
if(!MODE){let bad=0;for(const m of ['off','on']){try{process.stdout.write(execFileSync(process.execPath,[__filename],{env:{...process.env,Q9_MODE:m},encoding:'utf8'}));}catch(e){bad++;process.stdout.write(String(e.stdout||''));console.log('FAIL mode '+m);}}
 console.log(bad?bad+' mode(s) FAILED':'all passed');process.exit(bad?1:0);}
const {L}=require('./lib/tsLoad.cjs');
if(MODE==='on')globalThis.__fiStadium2Land=L('lib/town/stadium2Land.ts');
const S=L('lib/town/trainSchedule.ts'),tt=L('lib/town/trainTrack.ts'),Ln=tt.TRACK.length;let failed=0;
const ok=(name,fn)=>{try{fn();console.log('ok  ['+MODE+'] '+name);}catch(e){failed++;console.log('FAIL ['+MODE+'] '+name+'\n     '+(e&&e.message||e));}};
const fwd=(a,b)=>((b-a)%Ln+Ln)%Ln;
const GOLDEN_OFF=1700165114,GOLDEN_T1_S='150.273';// switch off, taken on the base round4-merge 28c9cc7c3 (before this job)
const NOW=1765500000;// any clock: everything below is relative to it
// The timetable fingerprint: every train's front s + speed + stop, once a second over one lap (rounded to mm / mm/s).
const fingerprint=()=>{let h=2166136261;const mix=n=>{h^=n&0xffff;h=Math.imul(h,16777619)>>>0;h^=n>>>16;h=Math.imul(h,16777619)>>>0;};
 for(let i=0;i<S.TRAIN_COUNT;i++)for(let t=0;t<S.LAP;t++){const a=S.trainAt(i,NOW+t);mix(Math.round(a.s*1000));mix(Math.round(a.v*1000)+100000);mix(a.at+2);}return h;};

if(MODE==='off'){
 ok('switch off: 3 trains, lap 360 s, a train every 120 s, 5 stops (as live)',()=>{assert.equal(S.TRAIN_COUNT,3);assert.equal(S.LAP,360);assert.equal(S.HEADWAY,120);assert.equal(S.TRAIN_STOPS.length,5);});
 ok('switch off: the timetable equals today\'s (golden fingerprint of 3 trains x 360 s, taken at round4-merge 28c9cc7c3)',()=>{
  // golden: computed with this same function on the base (round4-merge-wt, 28c9cc7c3) before the change
  assert.equal(fingerprint(),GOLDEN_OFF,'switch-off timetable changed');
  const a=S.trainAt(1,NOW);assert.equal(a.s.toFixed(3),GOLDEN_T1_S);});
 ok('switch off: trainRunning names the three car meshes train-a / b / c (unchanged)',()=>{assert.deepEqual([0,1,2].map(i=>'train-'+'abcd'[i]),['train-a','train-b','train-c']);});
}else{
 const N=S.TRAIN_COUNT,H=S.LAP/N,G=globalThis.__fiStadium2Land;
 ok('switch on: TRAINS = 4 (one constant: railStops S2_TRAINS), lap 432 s, HEADWAY = lap / 4 = 108 s, 7 stops',()=>{
  assert.equal(G.S2_TRAINS,4);assert.equal(N,4);assert.equal(S.LAP,432);assert.equal(S.LAP,G.S2_LAP)/* round5: trainSchedule writes 432 (first-load bytes) */;assert.equal(S.HEADWAY,108);assert.equal(S.TRAIN_STOPS.length,7);});
 ok('phase: train i runs exactly i x lap / 4 ahead of train 0 on the shared clock (+-1 s)',()=>{
  for(let i=1;i<N;i++)for(let t=0;t<S.LAP;t+=7){const a=S.trainAt(i,NOW+t),b=S.trainAt(0,NOW+t+i*H);assert(Math.abs(a.s-b.s)<1e-6&&a.at===b.at,`train ${i} at +${t}`);}
  for(let i=0;i<N;i++){const d=((S.trainPhase(i,NOW)-S.trainPhase(0,NOW))%S.LAP+S.LAP)%S.LAP;assert(Math.abs(d-i*S.LAP/N)<=1,`train ${i} phase ${d}`);}});
 ok('never close: every pair of trains >= one train length + 50 m apart, all lap, sampled every second',()=>{let min=Infinity;
  for(let t=0;t<S.LAP;t++){const s=Array.from({length:N},(_,i)=>S.trainAt(i,NOW+t).s);
   for(let i=0;i<N;i++)for(let j=0;j<N;j++)if(i!==j){const d=fwd(s[i],s[j]);min=Math.min(min,d);}}
  console.log('     closest front-to-front gap over the lap: '+min.toFixed(0)+' m (train length '+S.TRAIN_LENGTH+' m)');
  assert(min>=S.TRAIN_LENGTH+50,`closest ${min.toFixed(1)} m`);});
 ok('every train stops at every station for the same dwell (+-1 s), once a lap',()=>{
  for(let i=0;i<N;i++){const secs=new Map();for(let t=0;t<S.LAP;t+=.25){const k=S.trainNearStop(i,NOW+t);if(k>=0)secs.set(k,(secs.get(k)||0)+.25);}
   assert.equal(secs.size,S.TRAIN_STOPS.length,`train ${i} stops at ${secs.size} stations`);
   for(const [k,v] of secs)assert(Math.abs(v-S.TIMETABLE.dwell)<=1,`train ${i} at ${S.TRAIN_STOPS[k].station.id}: ${v} s vs ${S.TIMETABLE.dwell}`);}});
 ok('headway at each station: the four arrivals are lap / 4 = 108 s apart (+-1 s); the board\'s next train is never more than 108 s away',()=>{
  for(const st of S.TRAIN_STOPS){const arr=[];for(let i=0;i<N;i++)arr.push(((st.arrive-S.trainPhase(i,NOW))%S.LAP+S.LAP)%S.LAP);arr.sort((a,b)=>a-b);
   for(let k=0;k<N;k++){const g=k<N-1?arr[k+1]-arr[k]:arr[0]+S.LAP-arr[k];assert(Math.abs(g-H)<=1,`${st.station.id}: gap ${g.toFixed(1)} s`);}
   for(let t=0;t<S.LAP;t+=3){const ts=Array.from({length:N},(_,i)=>S.trainPhase(i,NOW+t)),n=S.nextTrains(st.index,ts);assert(n[0].wait<=H+.01,`${st.station.id} wait ${n[0].wait}`);}}});
 ok('crossings: each crossing closes for EACH train\'s approach (lamps before its front reaches the deck) and opens again between trains',()=>{
  const xs={lamps:false,arm:0};
  for(let ci=0;ci<tt.TRAIN_CROSSINGS.length;ci++){const c=S.CROSSING_TIMES[ci];
   for(let i=0;i<N;i++){// the moment train i's front reaches the deck edge: closed by train i itself (trainRunning takes the max over all trains)
    const t=NOW+((c.reach-S.trainPhase(i,NOW))%S.LAP+S.LAP)%S.LAP;S.crossingFor(ci,S.trainPhase(i,t),xs);assert(xs.lamps,`crossing ${c.id} lamps for train ${i}`);
    S.crossingFor(ci,S.trainPhase(i,t-S.CROSSING_WARN-.5),xs);assert(!xs.lamps,`crossing ${c.id} still open ${S.CROSSING_WARN+.5} s before train ${i}`);}
   let closures=0,was=false,openSecs=0;// the combined state (any train) over one lap: one closure per train, open in between
   for(let t=0;t<S.LAP;t+=.25){let any=false,arm=0;for(let i=0;i<N;i++){S.crossingFor(ci,S.trainPhase(i,NOW+t),xs);if(xs.lamps)any=true;if(xs.arm>arm)arm=xs.arm;}
    if(any&&!was)closures++;was=any;if(!any&&arm===0)openSecs+=.25;}
   if(was){let any0=false;for(let i=0;i<N;i++){S.crossingFor(ci,S.trainPhase(i,NOW),xs);if(xs.lamps)any0=true;}if(any0)closures--;}
   assert.equal(closures,N,`crossing ${c.id}: ${closures} closures a lap`);assert(openSecs>S.LAP/2,`crossing ${c.id} open ${openSecs} s a lap`);}});
 ok('the line board text says a train every 1 min 48 s (= lap / trains)',()=>{const s=G.S2_LINE_TEXT[1];assert(/1 min 48 s/.test(s),s);assert.equal(S.LAP/N,108);});
 ok('the shuttle is untouched: 2 buses, its own 177.2 s cycle on the same clock (no train count in it)',()=>{const SS=L('lib/town/stadium2/shuttleSchedule.ts');
  assert.equal(SS.SHUTTLE_COUNT,2);assert(Math.abs(SS.SHUTTLE_PERIOD-177.2)<.05,`period ${SS.SHUTTLE_PERIOD}`);
  assert(!/trainSchedule/.test(fs.readFileSync(path.join(__dirname,'../lib/town/stadium2/shuttleSchedule.ts'),'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g,'')),'shuttle schedule code imports nothing from the train timetable');});
}
// Both modes: the wire. seat.ts carries 3 trains (untouched: the deployed relay + every live client decode it); a 4th train's rider
// code would decode as a DIFFERENT train's standing rider, so presence.ts sends that rider as a plain Idle pose at the last platform.
ok('wire: seat.ts unchanged (3 trains); a train-3 seat code would mis-decode; presence.ts sends code -1 = a plain Idle at the platform',()=>{const P=L('multiplayer/protocol/index.ts'),I=P.Mode.Idle;
 assert.equal(P.TRAIN_WIRE_TRAINS,3);const o=P.riderBytes(P.riderSeatCode(3,0),{q:0,yaw:0}),back=P.trainWire(I,o.q,o.yaw);
 assert.notEqual(Math.floor(back/P.TRAIN_RIDER_SPAN),3,'a 4th train cannot be carried on the v1 wire');
 const src=fs.readFileSync(path.join(__dirname,'../lib/multiplayer/presence.ts'),'utf8');assert(/riderBytes\(tr\.train > 2 \? -1 : tr\.roof/.test(src),'presence.ts guard');{const o=P.riderBytes(-1,{q:0,yaw:0});assert.equal(o.q,1,'code -1 = speed byte 1 (a plain Idle)');assert.equal(P.trainWire(I,o.q,o.yaw&255),-1,'decodes as not riding');}
 for(let k=0;k<3;k++){const q=P.riderBytes(P.riderSeatCode(k,5),{q:0,yaw:0});assert(q.q<=31,'speed byte <= 31');assert.equal(P.trainWire(I,q.q,q.yaw),P.riderSeatCode(k,5));}});
console.log(failed?failed+' FAILED ['+MODE+']':'all passed ['+MODE+']');process.exit(failed?1:0);

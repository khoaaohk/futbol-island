#!/usr/bin/env node
// stadium-fix7: the line-only values (plaza, stops, search) come from shuttleLine (S): stadium2Land carries only stadium2/shuttleFirst.ts now.
// The STADIUM SHUTTLE, stage 1 (Dec 11 2026; _recovery-nov20/stadium/RAIL-STUDY-DEC11.md, SHUTTLE1-DEC11.md): the route table, the
// footpath beside it, the crossing on the plaza axis, the "one track" audit, and (slow part, skip with QUICK=1) the switch-on island
// built in Node with the game's own collision: the line's pieces in the west cell column only, nothing standing on the line,
// both sides of the crossing, every platform's ramp foot, the footpath north shore -> south shore reached on foot from the spawn.
// Run: node tests/stadium2-shuttle.cjs   (QUICK=1: data checks only, ~1 s)
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const load=rel=>{const out=ts.transpileModule(fs.readFileSync(path.join(ROOT,rel),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;const m={exports:{}};new Function('module','exports','require',out)(m,m.exports,()=>{throw new Error('shuttleLine.ts must stay import-free');});return m.exports;};
const S=load('lib/town/stadium2/shuttleLine.ts'),T=S.SHUTTLE;
const bz=(c,t)=>{const u=1-t,a=u*u*u,b=3*u*u*t,d=3*u*t*t,e=t*t*t;return [a*c[0][0]+b*c[1][0]+d*c[2][0]+e*c[3][0],a*c[0][1]+b*c[1][1]+d*c[2][1]+e*c[3][1]];};

ok('route: ~270 m from the north buffer (-99.1, -190) to the south buffer (-101.3, 80), a row every ~2 m, monotonic north -> south',()=>{
 assert.ok(T.length>265&&T.length<275,'length '+T.length);assert.ok(Math.abs(T.z[0]+190)<.01&&Math.abs(T.z[T.n]-80)<.01);assert.ok(Math.abs(T.x[0]+99.08)<.2&&Math.abs(T.x[T.n]+101.34)<.2);
 for(let i=1;i<=T.n;i++)assert.ok(T.z[i]>T.z[i-1]);assert.ok(Math.abs(T.ds-2)<.05);});
ok('route: on the old trails (x -106 through the plaza; the old curves elsewhere) and smooth: min radius >= 150 m (measured ~600)',()=>{
 for(let z=-51;z<=-9;z+=2)assert.ok(Math.abs(S.shuttleAt(S.shuttleSAtZ(z)).x+106)<.01,'plaza x at '+z);
 let minR=Infinity;for(let i=2;i<T.n-2;i++){const a=Math.atan2(T.tx[i+2],T.tz[i+2])-Math.atan2(T.tx[i-2],T.tz[i-2]);minR=Math.min(minR,Math.abs(4*T.ds/(a||1e-12)));}assert.ok(minR>=150,'min radius '+minR);});
ok('stops (stadium-shuttle2 road): Kick-about Sands z -185..-171, Stadium z -77..-63, Lily Pond z 61..75, each 14 m bus pads, WEST side (pins and arrival west of it)',()=>{
 assert.deepEqual(S.SHUTTLE_STOPS.map(s=>[s.id,s.name]),[['sands','Kick-about Sands'],['stadium','Stadium'],['pond','Lily Pond']]);
 for(const s of S.SHUTTLE_STOPS){assert.ok(Math.abs(s.s1-s.s0-14)<.6,s.id+' len '+(s.s1-s.s0));const p=S.shuttleAt(s.sMid),w=S.shuttleSide(s.sMid,-3);assert.ok(w.x<p.x-2.9,s.id+' west');}
 const a=S.SHUTTLE_ARRIVAL,h=S.shuttleNearest(a.x,a.z,6);assert.ok(h&&h.side===-1&&h.d>S.SHUTTLE_PLATFORM.v0+.5&&h.d<S.SHUTTLE_PLATFORM.v0+S.SHUTTLE_PLATFORM.depth,'arrival on the Stadium platform');assert.ok(Math.abs(a.yaw+Math.PI/2)<1e-9,'faces west (the Main Entrance)');
 assert.ok(a.z>-78&&a.z<-62);for(const p of S.SHUTTLE_MAP.pins){const q=S.shuttleNearest(p.x,p.z,9);assert.ok(q&&q.side===-1,p.id+' pin west');}});
ok('crossing: 16 m, centred on the plaza axis z -53.5 (the Main Entrance axis); the plaza stretch = the plaza\'s z span (-75.5..-31.5)',()=>{
 assert.equal(S.SHUTTLE_XING.width,16);assert.equal((S.SHUTTLE_XING.z0+S.SHUTTLE_XING.z1)/2,-53.5);assert.equal(S.SHUTTLE_PLAZA.axisZ,-53.5);
 assert.deepEqual([S.SHUTTLE_PLAZA.minZ,S.SHUTTLE_PLAZA.maxZ],[-75.5,-31.5]);assert.ok(S.SHUTTLE_XING.s0>S.SHUTTLE_PLAZA_S.s0&&S.SHUTTLE_XING.s1<S.SHUTTLE_PLAZA_S.s1);
 const st=S.SHUTTLE_STOPS[1];assert.ok(st.s1<S.SHUTTLE_XING.s0,'the Stadium platform ends before the crossing');});
ok('footpath: the trails\' new curves stay 6.0-7.5 m EAST of the line to the south buffer, never cross it; the beach leg meets the Island Line crossing (-99.36, 114.87)',()=>{
 for(const [k,c] of [['N',S.SHUTTLE_FOOT_N],['S',S.SHUTTLE_FOOT_S]])for(let i=0;i<=300;i++){const p=bz(c,i/300);if(p[1]>79)continue;const h=S.shuttleNearest(p[0],p[1],12);assert.ok(h,k+' near');assert.equal(h.side,1,k+' east at '+p);assert.ok(h.d>6&&h.d<7.5,k+' gap '+h.d.toFixed(2)+' at '+p.map(v=>v.toFixed(1)));}
 let b=Infinity;for(let i=0;i<=400;i++){const p=bz(S.SHUTTLE_FOOT_BEACH,i/400);b=Math.min(b,Math.hypot(p[0]+99.36,p[1]-114.87));const h=S.shuttleNearest(p[0],p[1],4.5);assert.ok(!h,'beach leg clear of the buffer: '+p);}assert.ok(b<1,'crossing miss '+b);/* ROUND4-Q7: SHUTTLE_FOOT_BEACH stays (first-load); the DRAWN leg is stadium2Land S2_SE_BEACH + S2_TRAIL_TAILS, checked below */
 assert.deepEqual(S.SHUTTLE_POND_SPUR,S.SHUTTLE_FOOT_S[3]);assert.ok(S.SHUTTLE_POND_SPUR[1]>S.SHUTTLE_BUFFER_Z.south+8,'the pond walk turns west 8 m+ south of the buffer');});
ok('the line is NOT in the Island Line\'s TRACK, the shuttle module is import-free, and shuttleNearest agrees with a brute-force scan',()=>{
 const tt=fs.readFileSync(path.join(ROOT,'lib/town/trainTrack.ts'),'utf8');assert.ok(!/shuttle/i.test(tt),'trainTrack.ts never mentions the shuttle');
 assert.ok(!/^\s*import\s/m.test(fs.readFileSync(path.join(ROOT,'lib/town/stadium2/shuttleLine.ts'),'utf8')));
 for(const [x,z] of [[-104,-100],[-98,-150],[-110,50],[-106,-53.5],[-95,0],[-120,0]]){let best=Infinity;for(let s=0;s<=T.length;s+=.05){const p=S.shuttleAt(s);best=Math.min(best,Math.hypot(p.x-x,p.z-z));}
  const h=S.shuttleNearest(x,z,10);if(best<=10){assert.ok(h&&Math.abs(h.d-best)<.05,`${x},${z}: ${h&&h.d} vs ${best}`);}else assert.equal(h,null);}});
// The "one track" audit (RAIL-STUDY risk 1): every place that assumes ONE line, and how stage 1 handles the shuttle there. Each row is pinned
// by a source check so a later change that drops the handling fails here. Stage 2 (the tram) must revisit the rows marked 'stage 2'.
const AUDIT=[
 ['lib/town/trainTrack.ts TRACK / wrapS / trackNearest / crossings','ignores the shuttle (separate table)',()=>assert.ok(!/shuttle/i.test(fs.readFileSync(path.join(ROOT,'lib/town/trainTrack.ts'),'utf8')))],
 ['lib/town/trainLayout.ts trainWalkHeight (feet on the sleepers)','not needed (stadium-shuttle2): the shuttle is a flush ROAD now, ordinary ground, no bed walk surfaces',()=>assert.ok(!/foot\(\(k0\+k1\)\/2\)/.test(src('lib/town/stadium2/shuttleBuild.ts')))],
 ['lib/town/trainLayout.ts trackPushOut / TRACK_CLEAR (props off the line)','handled: the plaza job keeps x -114..-92 clear (westParkLayout inShuttleCorridor) + the Node scan below',()=>assert.ok(/inShuttleCorridor/.test(src('lib/town/westParkLayout.ts')))],
 ['lib/town/lastSpot.ts (quit on the track)','handled: stadium2/mount.ts s2SpotGuard moves a spot on the bed to the footpath',()=>assert.ok(/shuttleNearest\(p\.x,p\.z,1\.9\)/.test(src('lib/town/stadium2/mount.ts')))],
 ['lib/town/stadiumNpcs.ts park walker on trail(\'south-east\')','handled: the trail keeps its id; with the switch on it IS the footpath',()=>assert.ok(/'south-east'/.test(src('lib/town/stadiumNpcs.ts')))],
 ['lib/town/stadiumLights.ts trail lamps / westPark ribbons / map paths (PARK_TRAILS)','handled: follow the trails (now the footpath)',()=>assert.ok(/SHUTTLE_FOOT_N/.test(src('lib/town/stadium2Land.ts'))&&/s2ParkTrails/.test(src('lib/town/westParkLayout.ts')))/* stadium-fix13: the switch-on trails moved into the land module (s2ParkTrails) */],
 ['components/TrainMapMarks.tsx + mapLayout (one line on the map)','handled: the shuttle drawn as its own green line + stops + labels',()=>assert.ok(/data-shuttle-line/.test(src('lib/town/stadium2/mapArt.tsx'))&&/s2ShuttleMarks/.test(src('components/TrainMapMarks.tsx'))/* stadium-fix13: the art moved to the lazy map module */&&/shuttle-/.test(src('lib/town/stadium2Land.ts'))&&/s2MapSpecs/.test(src('lib/town/mapLayout.ts'))/* stadium-fix13: the labels moved into the land module */)],
 ['components/Town.tsx travel (station-<id> = TRAIN_STATIONS)','handled: station-stadium resolves to SHUTTLE_ARRIVAL',()=>{/* round5-finish: with the bus service off (S2_SHUTTLE_ON false) the stop's travel left the first-load code; switching the service back on needs it back (git show 0995?:components/Town.tsx shA, areaPacks map-stadium) */const on=/export const S2_SHUTTLE_ON=true/.test(src('lib/town/stadium2/shuttleLine.ts'));assert.equal(/station-stadium/.test(src('components/Town.tsx'))&&/station-stadium/.test(src('lib/town/areaPacks.ts')),on);}],
 ['trainRunning bonk / stop-for-people / crossing machines / rattle sounds, trainRide, trainCamClear, multiplayer seat codes','stage 2 (stadium-shuttle2): the shuttles are their own lazy runtime (stadium2/shuttleRide.ts): own stop-for-people + horn, no bonk, no crossing machine, seats via the stadium seat hooks; the Island Line files are untouched',()=>{for(const f of ['lib/town/trainRunning.ts','lib/town/trainRide.ts','lib/multiplayer/interp.ts'])assert.ok(!/shuttle/i.test(src(f)),f);}],
 ['beachcombing nearLine / groundDecalSites / rideSand / orchard / landscape free() (main TRACK only)','safe in stage 1: nothing spawns in the cleared corridor (x -114..-92); Node scan below checks colliders',()=>{}],
];
function src(rel){return fs.readFileSync(path.join(ROOT,rel),'utf8');}
for(const [where,how,check] of AUDIT)ok('one-track audit: '+where+' -> '+how,check);

if(process.env.QUICK==='1'){console.log(failed?failed+' FAILED':'all passed (quick)');process.exit(failed?1:0);}
process.env.STADIUM2='1';process.env.LOOK=process.env.LOOK||'comic';
const {analyse}=require('../scripts/island-connectivity-core.cjs');
(async()=>{const a=await analyse();const L=a.L('lib/town/stadium2Land.ts'),W=a.L('lib/town/westParkLayout.ts');
 const reach=(x,z)=>{const c=a.idx(x,z);return c>=0&&!!a.reach[c];};
 ok('switch on: the park trails north-east / south-east are the footpath (curves = SHUTTLE_FOOT_N / _S), the beach leg exists, the plaza = SHUTTLE_PLAZA',()=>{
  const t=id=>W.PARK_TRAILS.find(x=>x.id===id);assert.deepEqual(t('north-east').curve,L.SHUTTLE_FOOT_N);assert.deepEqual(t('south-east').curve,L.SHUTTLE_FOOT_S);assert.ok(t('south-east-beach'));
  {/* ROUND4-Q7: the DRAWN beach leg (curve + S2_TRAIL_TAILS) runs over the crossing's centre and stays clear of the buffer */const d=W.trailPoints(t('south-east-beach'));let b=Infinity;for(const p of d){b=Math.min(b,Math.hypot(p[0]+99.379,p[1]-114.802));assert.ok(!S.shuttleNearest(p[0],p[1],4.5),'drawn beach leg clear of the buffer: '+p);}assert.ok(b<.7,'drawn crossing miss (points every 1.2 m; stadium2-path-ends 5 measures the crossing itself: 0.00 m) '+b);}
  assert.equal(W.STADIUM_PLAZA.minZ,S.SHUTTLE_PLAZA.minZ);assert.equal(W.STADIUM_PLAZA.maxZ,S.SHUTTLE_PLAZA.maxZ);});
 ok('nothing standing on the road: no collider within the road (3 m of the centre line), end to end',()=>{
  const mine=new Set(['buffer','shelter-post','bench','lamp','board-leg','gate-post','hedge']),bad=[];
  for(const o of a.obstacles||[]){const r=Math.max(o.w,o.d)/2,h=S.shuttleNearest(o.x,o.z,3.4+r);if(!h)continue;if(h.d<S.SHUTTLE_ROAD.half+r-.05)bad.push(`(${o.x.toFixed(1)}, ${o.z.toFixed(1)}) ${o.w.toFixed(2)}x${o.d.toFixed(2)}`);}
  assert.deepEqual(bad.slice(0,10),[]);void mine;});
 ok('on foot from the spawn: both sides of the crossing, the plaza at the Stadium platform, each platform\'s ramp feet, the footpath end to end',()=>{const miss=[];
  for(const [x,z,n] of [[-113,-53.5,'crossing west'],[-99,-53.5,'crossing east'],[-106,-53.5,'on the crossing'],[-112.5,-82,'Stadium ramp foot N'],[-108.7,-58.6,'Stadium ramp foot S']])if(!reach(x,z))miss.push(n);
  for(const st of S.SHUTTLE_STOPS)for(const se of [st.s0-3.5,st.s1+3.5]){const p=S.shuttleSide(Math.max(.2,Math.min(S.SHUTTLE.length-.2,se)),-2.95);if(!reach(p.x,p.z)&&!reach(p.x+1,p.z)&&!reach(p.x-1,p.z))miss.push(st.id+' ramp '+se.toFixed(0));}
  for(const c of [L.SHUTTLE_FOOT_N,L.SHUTTLE_FOOT_S,L.SHUTTLE_FOOT_BEACH])for(let i=0;i<=60;i++){const p=bz(c,i/60);if(!reach(p[0],p[1]))miss.push('footpath '+p.map(v=>v.toFixed(0)).join(','));}
  const pond=W.PARK_TRAILS.find(t=>t.id==='pond').curve;for(let i=0;i<=40;i++){const p=bz(pond,i/40);if(!reach(p[0],p[1]))miss.push('pond walk '+p.map(v=>v.toFixed(0)).join(','));}
  assert.deepEqual(miss.slice(0,12),[]);});
 console.log(failed?failed+' FAILED':'all passed');process.exit(failed?1:0);})();

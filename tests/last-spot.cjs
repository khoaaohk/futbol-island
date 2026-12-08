// lastspot (Dec 7 2026, lib/town/lastSpot.ts): returning players start back at their last safe ground spot when every pack of the
// first frame there is already in Cache Storage. usage: node tests/last-spot.cjs
// 1 switch + returning rule; 2 save verdict (bad / old / future skew / bake changed); 3 the title decision (all cached / a miss / no
// Cache Storage / timeout); 4 page state (lock, two reads, startPointNow); 5 islandPacks.loadManifest takes the decision BEFORE the
// phase-1 view (synthetic areas manifest + fake caches); not armed = the square; 6 saver (throttle, last ground point kept while
// unsafe, flush, private mode, no bake); 7 nudge (bench collider -> nearest free point; none within 5 m -> null); 8 Town wiring pins.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json');
function loadTs(file,map={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,id=>{if(id in map)return map[id];throw new Error('unmocked '+id+' in '+file);});return mod.exports;}
let fails=0;const ok=async(name,fn)=>{try{await fn();console.log('ok   '+name);}catch(e){fails++;console.log('FAIL '+name+'\n  '+String(e&&e.stack||e).split('\n').slice(0,4).join('\n  '));}};
const mem=(init={})=>{const d={...init};return {getItem:k=>k in d?d[k]:null,setItem:(k,v)=>{d[k]=String(v);},removeItem:k=>{delete d[k];},d};};
const throwing={getItem:()=>{throw new Error('blocked');},setItem:()=>{throw new Error('blocked');}};
const NOW=Date.UTC(2026,11,7,12);
const rec=(o={})=>JSON.stringify({v:1,x:-40,z:120,yaw:1.2,bake:'comic-A',at:NOW-3600e3,...o});
globalThis.location={search:''};
const S=loadTs('lib/town/lastSpot.ts');
(async()=>{
 await ok('1 switch: 0 off, 1 forced, from= never, default = returning (welcome seen) only; blocked storage = new',()=>{
  assert.equal(S.lastSpotParam('?lastspot=0'),0);assert.equal(S.lastSpotParam('?a=1&lastspot=1'),1);assert.equal(S.lastSpotParam('?resume=0'),null);assert.equal(S.lastSpotParam('?lastspot=10'),null);
  assert.equal(S.wantLastSpot({search:'?lastspot=0',welcomeSeen:()=>true}),'off');
  assert.equal(S.wantLastSpot({search:'?from=arcade',welcomeSeen:()=>true}),'from');
  assert.equal(S.wantLastSpot({search:'?from=resume&lastspot=1',welcomeSeen:()=>true}),'from');
  assert.equal(S.wantLastSpot({search:'?lastspot=1',welcomeSeen:()=>false}),true,'forced on any profile');
  assert.equal(S.wantLastSpot({search:'',welcomeSeen:()=>true}),true);
  assert.equal(S.wantLastSpot({search:'',welcomeSeen:()=>false}),'new','first-ever: Part 1 ground start at the square');
  assert.equal(S.wantLastSpot({search:'',welcomeSeen:()=>{throw new Error('x');}}),'new');
 });
 await ok('2 verdict: none / bad / old (30 d) / future beyond skew / bake changed / ok (small skew fine)',()=>{
  assert.equal(S.lastSpotVerdict(null,NOW,'comic-A').why,'none');
  assert.equal(S.lastSpotVerdict('{oops',NOW,'comic-A').why,'bad');
  assert.equal(S.lastSpotVerdict(rec({x:'1'}),NOW,'comic-A').why,'bad');
  assert.equal(S.lastSpotVerdict(rec({x:NaN}),NOW,'comic-A').why,'bad');
  assert.equal(S.lastSpotVerdict(rec({x:9e9}),NOW,'comic-A').why,'bad');
  assert.equal(S.lastSpotVerdict(rec({v:2}),NOW,'comic-A').why,'bad');
  assert.equal(S.lastSpotVerdict(rec({bake:''}),NOW,'comic-A').why,'bad');
  assert.equal(S.lastSpotVerdict(rec({at:NOW-31*864e5}),NOW,'comic-A').why,'old');
  assert.equal(S.lastSpotVerdict(rec({at:NOW-29*864e5}),NOW,'comic-A').why,'ok');
  assert.equal(S.lastSpotVerdict(rec({at:NOW+3600e3}),NOW,'comic-A').why,'future','clock moved back an hour: not trusted');
  assert.equal(S.lastSpotVerdict(rec({at:NOW+60e3}),NOW,'comic-A').why,'ok','one minute of skew is fine');
  assert.equal(S.lastSpotVerdict(rec(),NOW,'comic-B').why,'bake','a new release: the square once');
  const v=S.lastSpotVerdict(rec(),NOW,'comic-A');assert.equal(v.why,'ok');assert.equal(v.spot.x,-40);
 });
 await ok('3 decision: all cached = resume; one miss / no cache / no view / timeout = square',async()=>{
  const saved={v:1,x:5,z:6,yaw:.5,bake:'b',at:NOW};
  let r=await S.decideLastSpot({saved,urls:['a','b'],has:async()=>true});assert.deepEqual(r,{start:{x:5,z:6,yaw:.5},why:'ok'});
  r=await S.decideLastSpot({saved,urls:['a','b'],has:async u=>u==='a'});assert.equal(r.start,null);assert.equal(r.why,'miss');
  r=await S.decideLastSpot({saved,urls:['a'],has:async()=>{throw new Error('broken cache');}});assert.equal(r.why,'miss');
  r=await S.decideLastSpot({saved,urls:['a'],has:null});assert.equal(r.why,'nocache','private mode / no Cache Storage');
  r=await S.decideLastSpot({saved,urls:null,has:async()=>true});assert.equal(r.why,'noview');
  const t0=Date.now();r=await S.decideLastSpot({saved,urls:['a'],has:()=>new Promise(res=>setTimeout(()=>res(true),400)),timeoutMs:150});
  assert.equal(r.why,'timeout');assert.ok(Date.now()-t0<300,'bounded by the timeout');
  assert.equal(S.LAST_SPOT_DECIDE_MS,600,'cold first Cache Storage use measured 238-271 ms on WebKit');
 });
 await ok('4 page state: not armed = square; armed + returning + cached = resume; Town locks; a pending decision locked = square',async()=>{
  S._resetLastSpot();let st=mem({'fi2-welcome-v1':'1','fi2-last-spot-v1':rec()});
  assert.equal(await S.lastSpotDecision('comic-A',()=>['u'],async()=>true,{store:st,now:NOW,search:''}),null,'not armed (no title)');
  assert.equal(S.lastSpotWhy(),'off');
  S._resetLastSpot();S.armLastSpot();
  const s1=await S.lastSpotDecision('comic-A',p=>{assert.deepEqual([p.x,p.z],[-40,120]);return ['u1','u2'];},async()=>true,{store:st,now:NOW,search:''});
  assert.deepEqual(s1,{x:-40,z:120,yaw:1.2});assert.deepEqual(S.startPointNow(),{x:-40,z:120});
  assert.deepEqual(await S.lastSpotDecision('comic-A',()=>null,null,{store:st,now:NOW}),s1,'memoized: later manifests agree');
  assert.deepEqual(S.takeLastSpotStart(),s1);assert.deepEqual(S.takeLastSpotStart(),s1,'two reads (strict mode) agree');
  // first-ever
  S._resetLastSpot();S.armLastSpot();assert.equal(await S.lastSpotDecision('comic-A',()=>['u'],async()=>true,{store:mem({'fi2-last-spot-v1':rec()}),now:NOW,search:''}),null);assert.equal(S.lastSpotWhy(),'new');
  // private mode
  S._resetLastSpot();S.armLastSpot();assert.equal(await S.lastSpotDecision('comic-A',()=>['u'],async()=>true,{store:throwing,now:NOW,search:''}),null);
  S._resetLastSpot();S.armLastSpot();assert.equal(await S.lastSpotDecision('comic-A',()=>['u'],async()=>true,{store:null,now:NOW,search:''}),null);
  // cache cleared
  S._resetLastSpot();S.armLastSpot();assert.equal(await S.lastSpotDecision('comic-A',()=>['u'],async()=>false,{store:st,now:NOW,search:''}),null);assert.match(S.lastSpotWhy(),/^miss \d+ms$/,'the why carries the check ms');
  // bake changed
  S._resetLastSpot();S.armLastSpot();assert.equal(await S.lastSpotDecision('comic-B',()=>['u'],async()=>true,{store:st,now:NOW,search:''}),null);assert.equal(S.lastSpotWhy(),'bake');
  // &lastspot=0
  S._resetLastSpot();S.armLastSpot();assert.equal(await S.lastSpotDecision('comic-A',()=>['u'],async()=>true,{store:st,now:NOW,search:'?lastspot=0'}),null);
  // Town mounts while the cache check is still running: locked = square, the late answer is ignored
  S._resetLastSpot();S.armLastSpot();let release;const slow=new Promise(r=>{release=r;});
  const p=S.lastSpotDecision('comic-A',()=>['u'],()=>slow,{store:st,now:NOW,search:''});
  assert.equal(S.takeLastSpotStart(),null);release(true);assert.equal(await p,null);assert.deepEqual(S.startPointNow(),S.SQUARE_START);assert.equal(S.lastSpotWhy().split(' ')[0],'locked');
  S._resetLastSpot();
 });
 await ok('5 islandPacks.loadManifest: the decision runs before the phase-1 view; resume moves the view; a miss / not armed keeps the square',async()=>{
  const L=loadTs('lib/town/islandPacks.ts');
  const man={format:L.ISLAND_FORMAT,v:3,bakeId:'comic-A',look:'comic',spawn:{x:103,z:-20},filter:'q1',encoding:'gzip',raw:4,bytes:4,layout:'areas',content:'c',
   arrival:{spawn:{x:103,z:-20,packs:['sq'],bytes:1,raw:1},far:{x:-40,z:120,packs:['fa'],bytes:1,raw:1}},
   packs:[{id:'g',file:'g.bin',bytes:1,raw:1,area:'global',chunks:[]},{id:'sq',file:'sq.bin',bytes:1,raw:1,area:'t1',chunks:[]},{id:'fa',file:'fa.bin',bytes:1,raw:1,area:'t2',chunks:[]}]};
  const fetchImpl=async()=>new Response(JSON.stringify(man));
  L.setAreaView((m,at)=>{const near=Math.hypot(at.x-103,at.z+20)<60?'sq':'fa';return {...m,packs:m.packs.filter(p=>p.id==='g'||p.id===near),full:m,areaPoint:near};});
  let cached=new Set(['/b/g.bin','/b/fa.bin']);let opened=0;
  globalThis.caches={open:async()=>{opened++;return {match:async u=>cached.has(u)?{}:undefined};}};
  globalThis.localStorage=mem({'fi2-welcome-v1':'1','fi2-last-spot-v1':rec({at:Date.now()-1000})});
  globalThis.location={search:''};
  // not armed: square
  S._resetLastSpot();let m=await L.loadManifest('/b/',{fetchImpl});assert.equal(m.areaPoint,'sq');assert.equal(S.lastSpotBake(),'comic-A','the bake is noted for the saver');
  // armed + cached: the far view
  S._resetLastSpot();S.armLastSpot();m=await L.loadManifest('/b/',{fetchImpl});assert.equal(m.areaPoint,'fa','the view follows the resume spot');assert.deepEqual(L.areaStartPoint(),{x:-40,z:120});
  assert.equal(opened,1,'one cache open for the whole check');
  m=await L.loadManifest('/b/',{fetchImpl});assert.equal(m.areaPoint,'fa','the second manifest (title prefetch / Town loader) agrees');
  assert.deepEqual(S.takeLastSpotStart(),{x:-40,z:120,yaw:1.2});
  // a pack missing: square
  L.setAreaStart(null);S._resetLastSpot();S.armLastSpot();cached=new Set(['/b/g.bin']);m=await L.loadManifest('/b/',{fetchImpl});assert.equal(m.areaPoint,'sq');assert.equal(S.takeLastSpotStart(),null);
  // pb_area=0: no view, no resume
  L.setAreaStart(null);S._resetLastSpot();S.armLastSpot();cached=new Set(['/b/g.bin','/b/fa.bin']);globalThis.location={search:'?pb_area=0'};m=await L.loadManifest('/b/',{fetchImpl});assert.equal(m.full,undefined);assert.equal(S.takeLastSpotStart(),null);
  globalThis.location={search:''};L.setAreaStart(null);S._resetLastSpot();delete globalThis.caches;delete globalThis.localStorage;
 });
 await ok('6 saver: first safe point at once, then <= every 5 s when moved; unsafe keeps the last ground point; flush; private mode; no bake = nothing',()=>{
  let t=1000;const st=mem();let bake='comic-A';const sv=S.createLastSpotSaver({store:()=>st,bake:()=>bake,now:()=>t});
  sv.offer({x:1,z:2,yaw:0});assert.equal(sv.writes,1,'first-ever session: saving starts at once');
  t+=1000;sv.offer({x:10,z:2,yaw:0});assert.equal(sv.writes,1,'throttled');
  t+=1000;sv.offer(null);sv.offer(null);/* swimming / flying: the last ground point (10,2) stays */
  t+=3100;sv.offer(null);assert.equal(sv.writes,2);assert.equal(JSON.parse(st.d['fi2-last-spot-v1']).x,10,'the shore point, not the sea');
  t+=6000;sv.offer({x:10.2,z:2,yaw:0});assert.equal(sv.writes,2,'not moved: no write');
  sv.offer({x:30,z:2,yaw:0});sv.flush();assert.equal(sv.writes,3,'pagehide / hidden flush');
  const r=JSON.parse(st.d['fi2-last-spot-v1']);assert.deepEqual([r.v,r.x,r.z,r.bake,r.at],[1,30,2,'comic-A',t]);
  bake=null;sv.offer({x:90,z:2,yaw:0});sv.flush();assert.equal(sv.writes,3,'device build (no bake): nothing saved');
  const sp=S.createLastSpotSaver({store:()=>throwing,bake:()=>'b',now:()=>t});sp.offer({x:1,z:1,yaw:0});sp.flush();assert.equal(sp.writes,0,'private mode: no throw, no save');
  // two tabs: last writer wins, each record stays valid
  const a=S.createLastSpotSaver({store:()=>st,bake:()=>'comic-A',now:()=>t}),b=S.createLastSpotSaver({store:()=>st,bake:()=>'comic-A',now:()=>t+1});
  a.offer({x:-5,z:5,yaw:0});b.offer({x:7,z:7,yaw:0});assert.equal(S.lastSpotVerdict(st.d['fi2-last-spot-v1'],t+2,'comic-A').spot.x,7);
  // bake changed then a new save: resume works again
  assert.equal(S.lastSpotVerdict(st.d['fi2-last-spot-v1'],t+2,'comic-B').why,'bake');
  const c=S.createLastSpotSaver({store:()=>st,bake:()=>'comic-B',now:()=>t+3});c.offer({x:8,z:8,yaw:0});assert.equal(S.lastSpotVerdict(st.d['fi2-last-spot-v1'],t+4,'comic-B').why,'ok');
 });
 await ok('7 nudge: a point inside a bench collider moves to the nearest free point; walled in for 5 m = null (the square)',()=>{
  const bench={x:0,z:0,w:2,d:.6};const inside=(x,z,o,r)=>Math.abs(x-o.x)<o.w/2+r&&Math.abs(z-o.z)<o.d/2+r;
  const p=S.resolveStartSpot({x:0,z:0},(x,z)=>inside(x,z,bench,.5));assert.ok(p);assert.ok(!inside(p.x,p.z,bench,.5));assert.ok(Math.hypot(p.x,p.z)<=1.01,'nearest ring');
  assert.deepEqual(S.resolveStartSpot({x:3,z:3},()=>false),{x:3,z:3});
  assert.equal(S.resolveStartSpot({x:0,z:0},(x,z)=>Math.hypot(x,z)<5.5),null);
  assert.equal(S.resolveStartSpot({x:0,z:0},()=>{throw new Error('x');}),null);
 });
 await ok('8 wiring: Town reads the start once (not on room returns), validates on the real colliders, saves safe ground only; title arms; warm / load2 follow',()=>{
  const town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');
  assert.match(town,/!returningFromArcade\?takeLastSpotStart\(\):null/);
  assert.match(town,/initialSpawn=returningFromArcade\?ARCADE_DOOR:lastSpot\?\{x:lastSpot\.x,z:lastSpot\.z\}:INITIAL_SPAWN/);
  assert.match(town,/const walkStart=walkStartRef\.current\|\|!!lastSpot;/,'a resume starts walking');
  assert.match(town,/wetOrRail=\(x:number,z:number\)=>waterDepthAt\(x,z\)>0\|\|!!trackPushOut\(x,z,\.5\),startBad=\(x:number,z:number\)=>groundBlocked\(x,z,world\.obstacles,\.5\)\|\|wetOrRail\(x,z\)/);assert.match(town,/resolveStartSpot\(sceneSpawn,startBad,LAST_SPOT_NUDGE_M\)/);
  assert.match(town,/lastSpotSaver\.offer\(safe\?/);for(const k of ["rideRef.current!=='jetpack'",'!travel.current','!liveJoin.joined','!trainRide.active','!water.inWater','!zipline.active','!tunnelWalk.state.active','!fieldSession.current'])assert.ok(town.includes(k),k);
  assert.match(town,/addEventListener\('pagehide',flush\)/);
  const pre=fs.readFileSync(path.join(base,'components/root/islandPreload.ts'),'utf8');assert.equal((pre.match(/armLastSpot\(\);/g)||[]).length,2);assert.match(pre,/from '@\/lib\/town\/lastSpotArm'/,'the title bundle carries the arm only');
  const A=loadTs('lib/town/lastSpotArm.ts');S._resetLastSpot();assert.equal(S.lastSpotArmed(),false);A.armLastSpot();assert.equal(S.lastSpotArmed(),true,'the arm module and the decision share one flag');S._resetLastSpot();
  assert.match(fs.readFileSync(path.join(base,'lib/town/islandWarm.ts'),'utf8'),/createUploadGate\(r,r\.render,sc,null,startPointNow\(\)/);
  const L2=loadTs('lib/graphics/load2.ts');globalThis.__fiStartHook=undefined;assert.deepEqual(L2.l2Start(),{x:103,z:-20});
  S._resetLastSpot();assert.deepEqual(L2.l2Start(),{x:103,z:-20});
  const ip=fs.readFileSync(path.join(base,'lib/town/islandPacks.ts'),'utf8');assert.doesNotMatch(ip,/^import /m,'islandPacks stays import-free');
 });
 await ok('9 drift (lastspot2): 10 reloads without input keep the saved point within 0.1 m (the saver holds the ring-moved arrival point); a walk > 1 m saves again',()=>{
  let t=NOW;const st=mem({'fi2-last-spot-v1':rec({x:-66.6,z:118.7,at:NOW})});const P={x:-66.6,z:118.7};
  for(let i=0;i<10;i++){const r=JSON.parse(st.d['fi2-last-spot-v1']),a=Math.random()*Math.PI*2,d=1.5+Math.random()*.5,arr={x:r.x+Math.cos(a)*d,z:r.z+Math.sin(a)*d};
   const sv=S.createLastSpotSaver({store:()=>st,bake:()=>'comic-A',now:()=>t});sv.hold(arr);
   for(let k=0;k<40;k++){t+=150;sv.offer({x:arr.x+(k%3)*.2,z:arr.z,yaw:k*.1});}sv.offer(null);t+=6000;sv.flush();assert.equal(sv.writes,0,'reload '+i+': nothing written without a walk');}
  const r=JSON.parse(st.d['fi2-last-spot-v1']);assert.ok(Math.hypot(r.x-P.x,r.z-P.z)<=.1,'drift '+Math.hypot(r.x-P.x,r.z-P.z));
  const sv=S.createLastSpotSaver({store:()=>st,bake:()=>'comic-A',now:()=>t});sv.hold({x:-65,z:118});sv.offer({x:-62,z:118,yaw:0});assert.equal(sv.writes,1,'walked 3 m: saved');assert.equal(JSON.parse(st.d['fi2-last-spot-v1']).x,-62);
  sv.hold({x:NaN,z:0});sv.offer({x:-62.3,z:118,yaw:0});t+=6000;sv.flush();assert.equal(sv.writes,1,'a bad hold is ignored');
 });
 console.log(fails?`${fails} FAILED`:'last-spot: all ok');process.exit(fails?1:0);
})();

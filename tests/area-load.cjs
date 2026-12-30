// area-load (P5b, Dec 1 2026): island by area, near first (`&pb_area=1`, default OFF). Node test on the real area bake in public/island.
// usage: node tests/area-load.cjs
// 1 switch off: loadManifest returns the whole manifest (all packs before frame 0, as today)
// 2 switch on: the phase-1 view = the spawn arrival set (+ global), `full` = all 96; prices only the arrival bytes
// 3 arrival choice for each of the 13 baked points + resume positions (near a point: its set; far: by rule, a superset of the chunk rule)
// 4 phase-2 order + budget; 5 release / refill hysteresis (220 in / 260 out); 6 the Cache Storage clean-up keeps non-arrival packs
// 7 a phase-2 failure retries with backoff, never falls back, never counts; then the pack lands and its chunks fill their slots
// 8 travel hold; 9 rc-area: an island cover (room in-page) pauses phase 2 and it resumes; the fl_pace frame budget; 10 ring -> area upgrade with a warm Cache Storage
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json');
const lines=[];const beaconStub={beacon:l=>lines.push(l)};
const mods={};
function loadTs(file,map){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,id=>map[id]??req(id));return mod.exports;}
const A=mods.A=loadTs('lib/town/areaPacks.ts',{});
const L=mods.L=require('../scripts/pack-decoder.cjs').addV4(loadTs('lib/town/islandPacks.ts',{}));// pack v4: the part the worker brings on the page
const pub=path.join(base,'public');const cur=JSON.parse(fs.readFileSync(path.join(pub,'island/current.json'),'utf8')).comic;
const BASE=`/island/${cur}/packs/`;
const fetchImpl=async u=>{const f=path.join(pub,u.split('?')[0]);if(!fs.existsSync(f))return new Response('nf',{status:404});return new Response(fs.readFileSync(f));};
const raw=JSON.parse(fs.readFileSync(path.join(pub,BASE,'manifest5.json'),'utf8'));
const meta=JSON.parse(fs.readFileSync(path.join(pub,BASE,'chunks-meta.json'),'utf8')).chunks;
const setSearch=s=>{globalThis.location={search:s};};
(async()=>{
 // 1 off
 setSearch('?pb_area=0');let m=await L.loadManifest(BASE,{fetchImpl});/* rc-on (Dec 2 2026): pb_area is ON by default; =0 = off */
 assert.equal(m.packs.length,raw.packs.length);assert.equal(m.bytes,raw.bytes);assert.equal(m.full,undefined);
 setSearch('?pb_area=1');m=await L.loadManifest(BASE,{fetchImpl});assert.equal(m.full,undefined,'on, but the view maker is not loaded: whole');
 setSearch('');assert.equal(L.areaOn(),true,'rc-on: on by default');setSearch('?pb_area=0');assert.equal(L.areaOn(),false,'=0 off');setSearch('?pb_area=1');
 console.log('1 switch off (and on without areaResidency): whole manifest, %d packs %d B: ok',m.packs.length,m.bytes);
 // 2 on (areaResidency registers the view)
 const TB=loadTs('lib/town/townBake.ts',{'../loadBeacon':beaconStub,'../prebuiltPath':{pbSwitchDefault:()=>false}});
 const VP=loadTs('lib/videoPlayback.ts',{}),PB=loadTs('lib/graphics/paceBudget.ts',{}),FL={flOn:n=>new URLSearchParams(globalThis.location?.search??'').get('fl_'+n)==='1',flFast:()=>false};
 const R=loadTs('lib/town/areaResidency.ts',{'./islandPacks':L,'./areaPacks':A,'../loadBeacon':beaconStub,'./townBake':TB,'../videoPlayback':VP,'../fastload':FL,'../graphics/paceBudget':PB});
 m=await L.loadManifest(BASE,{fetchImpl});
 const glob=raw.packs.filter(p=>p.area==='global').map(p=>p.id),spawnSet=new Set([...raw.arrival.spawn.packs,...glob]);
 assert.ok(m.full&&m.full.packs.length===raw.packs.length);assert.equal(m.areaPoint,'spawn');
 assert.deepEqual(new Set(m.packs.map(p=>p.id)),spawnSet);assert.equal(m.bytes,m.packs.reduce((s,p)=>s+p.bytes,0));
 assert.ok(m.bytes<=raw.arrival.spawn.bytes+glob.length*400000&&m.bytes<raw.bytes*.6,'arrival bytes well under the whole');
 assert.equal(L.wholeManifest(m),m.full);
 const keys=new Set(m.packs.flatMap(p=>p.chunks));assert.ok(keys.size<meta.length);
 console.log('2 switch on: phase-1 view %d/%d packs, %s of %s MiB gz (%d chunks): ok',m.packs.length,raw.packs.length,(m.bytes/1048576).toFixed(2),(raw.bytes/1048576).toFixed(2),keys.size);
 // 3 arrival choice
 for(const [name,a] of Object.entries(raw.arrival)){const r=A.pickArrival(raw,a.x,a.z);assert.equal(r.name,name==='square'||name==='map-square'?r.name:name);
  assert.deepEqual(new Set(r.packs),new Set([...raw.arrival[r.name].packs,...glob]),name);}
 // points 'square' {95,-35} and 'map-square' {103,-48} are 15 m apart: either may win for the other; their sets must still be equal or near
 const near=A.pickArrival(raw,raw.arrival['st-cay'].x+30,raw.arrival['st-cay'].z);assert.equal(near.name,'st-cay');
 const sph=meta.map(c=>({key:c.key,sphere:c.sphere}));let far=0;
 for(const at of [{x:300,z:40},{x:-250,z:150},{x:420,z:-200},{x:20,z:120}]){
  const r=A.pickArrival(raw,at.x,at.z);if(r.name)continue;far++;
  // lastspot2: the rule = the keep ring (every chunk within 150 m) + view packs a phone's visit fills (tile box within FILL_R)
  const need=A.arrivalChunks(sph,A.followPose(at.x,at.z,0,{far:A.FILL_R}),{near:150,R:0}),packsNeed=A.packsFor(raw.packs.map(A.areaPack),need);
  const got=new Set(r.packs);const miss=packsNeed.filter(id=>!got.has(id));assert.deepEqual(miss,[],`resume ${at.x},${at.z}: rule misses ${miss.length} keep-ring packs`);
  const past=raw.packs.filter(p=>got.has(p.id)&&A.packDistance(A.areaPack(p),at.x,at.z)>A.FILL_R&&p.area!=='global'&&!A.packsByRule(raw,at.x,at.z,{far:1}).includes(p.id));assert.deepEqual(past.map(p=>p.id),[],'every view pack required is within the phone fill radius');}
 assert.ok(far>=2,'some resume points are far from every baked point');
 { /* rc-27: a desktop (not low-memory) keeps the whole camera reach for a rule arrival: a superset of the phone rule */
  const at={x:651.9,z:133.8},ph=A.pickArrival(raw,at.x,at.z),dk=A.pickArrival(raw,at.x,at.z,{far:A.AREA_CAM.far});const ds=new Set(dk.packs);
  assert.ok(ph.name===null&&ph.packs.every(id=>ds.has(id))&&dk.packs.length>ph.packs.length,'summit: desktop rule set is a strict superset of the phone set');
  assert.match(fs.readFileSync(path.join(__dirname,'..','lib/town/areaResidency.ts'),'utf8'),/setAreaView\(\(m,at\)=>\{const a=pickArrival\(m,at\.x,at\.z,areaLowMemory\(\)\?\{\}:\{far:AREA_CAM\.far\}\);/,'phase-1 view: the FILL_R rule only on low-memory devices'); }
 L.setAreaStart({x:raw.arrival['map-cay'].x+10,z:raw.arrival['map-cay'].z});const mc=await L.loadManifest(BASE,{fetchImpl});assert.equal(mc.areaPoint,'map-cay');L.setAreaStart(null);
 console.log('3 arrival: 13 baked points pick their set; resume near a point -> its set; %d far resume points by rule cover the chunk rule: ok',far);
 // 4 phase-2 order + budget
 const packs=raw.packs.map(p=>({...A.areaPack(p),arr:p.arr}));const res=new Set(m.packs.map(p=>p.id));
 let pl=A.planResidency({packs,resident:res,pending:new Set(),px:103,pz:-20,release:false});
 assert.equal(pl.fetch.length,raw.packs.length-res.size);assert.equal(pl.release.length,0);
 const d=id=>A.packDistance(packs.find(p=>p.id===id),103,-20);for(let i=1;i<pl.fetch.length;i++)assert.ok(d(pl.fetch[i-1])<=d(pl.fetch[i])+1e-9,'nearest first');
 const pv=A.planResidency({packs,resident:res,pending:new Set(),px:103,pz:-20,vx:30,vz:0,release:false});assert.ok(A.packDistance(packs.find(p=>p.id===pv.fetch[0]),223,-20)<=d(pl.fetch[0])+120,'velocity leads');
 pl=A.planResidency({packs,resident:res,pending:new Set(),px:103,pz:-20,release:true});
 assert.ok(pl.fetch.every(id=>{const p=packs.find(q=>q.id===id);return !p.tile||A.packDistance(p,103,-20)<=220;}),'low memory: only within 220 m');
 const all=new Set(packs.map(p=>p.id)),allArr=packs.reduce((s,p)=>s+(p.arr||0),0);
 pl=A.planResidency({packs,resident:all,pending:new Set(),px:103,pz:-20,release:true});
 let left=packs.reduce((s,p)=>s+(all.has(p.id)&&!pl.release.includes(p.id)?p.arr||0:0),0);
 assert.ok(left<=A.NEAR_BUDGET||pl.release.length===packs.filter(p=>p.tile&&A.packDistance(p,103,-20)>150).length,'budget');
 assert.ok(pl.release.every(id=>packs.find(p=>p.id===id).tile),'globals never released');
 // no thrash: a player standing at the spawn on a low-memory phone settles (fills then nothing; no release / refetch cycle)
 {const r=new Set(res);let rel=0,fe=0;for(let k=0;k<12;k++){const q=A.planResidency({packs,resident:r,pending:new Set(),px:103,pz:-20,release:true});
   if(k>=3){rel+=q.release.length;fe+=q.fetch.length;}for(const id of q.release)r.delete(id);for(const id of q.fetch)r.add(id);}
  assert.equal(rel+fe,0,`settled: ${rel} releases, ${fe} fetches after step 3`);}
 console.log('4 phase 2: %d packs nearest first (velocity leads); low memory fetches <= 220 m; all resident %s MiB -> %d released, %s MiB left (budget 100): ok',raw.packs.length-res.size,(allArr/1048576).toFixed(0),pl.release.length,(left/1048576).toFixed(0));
 // 5 hysteresis: one tile pack, player walks away along x
 const p1=packs.find(p=>p.tile&&p.tb);const bx=p1.tb[2];const at=dx=>({px:bx+dx,pz:(p1.tb[1]+p1.tb[3])/2});
 const one={packs:[p1],pending:new Set(),release:true,budget:Infinity};
 assert.deepEqual(A.planResidency({...one,resident:new Set(),...at(200)}).fetch,[p1.id],'200 m: fetch');
 assert.deepEqual(A.planResidency({...one,resident:new Set(),...at(240)}).fetch,[],'240 m: no fetch');
 assert.deepEqual(A.planResidency({...one,resident:new Set([p1.id]),...at(240)}).release,[],'240 m: kept');
 assert.deepEqual(A.planResidency({...one,resident:new Set([p1.id]),...at(270)}).release,[p1.id],'270 m: released');
 assert.deepEqual(A.planResidency({...one,resident:new Set([p1.id]),...at(270),extraR:30}).release,[],'flying: radius grows');
 assert.deepEqual(A.planResidency({...one,resident:new Set(),...at(400),points:[{x:bx+100,z:at(0).pz,r:150}]}).fetch,[p1.id],'a viewer keeps its set');
 console.log('5 hysteresis: fetch at 200, nothing at 240 (kept if in), release at 270, +extraR flying, viewer points: ok');
 // 5b churn fix (Dec 1 night): minimum residency (young packs never released), lazy distance release under PRESSURE x budget
 {const big={...one,budget:p1.arr?p1.arr*10:1e9};
  assert.deepEqual(A.planResidency({...one,resident:new Set([p1.id]),...at(270),young:new Set([p1.id])}).release,[],'young: kept');
  assert.deepEqual(A.planResidency({...big,resident:new Set([p1.id]),...at(270),pressure:.75}).release,[],'under pressure line: kept');
  assert.deepEqual(A.planResidency({...one,budget:1,resident:new Set([p1.id]),...at(270),pressure:.75}).release,[p1.id],'over pressure line: released');
  // the spawn walk-out: a full resident set + player 480 m away, everything young -> nothing released
  const allR=new Set(packs.filter(p=>p.tile).map(p=>p.id));const q=A.planResidency({packs,resident:allR,pending:new Set(),px:583,pz:-20,release:true,young:allR,pressure:.75});
  assert.equal(q.release.length,0,'young set: no release');
  // pool decode: a longer pooled buffer + len decodes exactly like the exact-size buffer
  const pk=raw.packs.find(p=>p.raw>1e6)||raw.packs[0];const f=pk.file.startsWith('/')?pk.file:BASE+pk.file;const gz=new Uint8Array(fs.readFileSync(path.join(pub,f)));
  const ex=await L.gunzipExact(gz,pk.raw,pk.id),pb=new ArrayBuffer(pk.raw+600000);new Uint8Array(pb).fill(7);await L.gunzipExact(gz,pk.raw,pk.id,pb);
  const da=await L.decodePackSliced(ex,pk.id),db=await L.decodePackSliced(pb,pk.id,6,pk.raw);assert.equal(da.length,db.length);
  const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
  for(let i=0;i<da.length;i++){assert.equal(da[i].key,db[i].key);for(const k in da[i].attributes)assert.ok(bytes(da[i].attributes[k].array).equals(bytes(db[i].attributes[k].array)),'attr '+k);
   if(da[i].index)assert.ok(bytes(da[i].index.array).equals(bytes(db[i].index.array)),'index');}
  // T1 chooser (behind pb_area only): the arrival bytes are priced, no downlink-only device pick
  {const arr=5.42*1048576,c=dl=>({total:arr,cached:0,conn:{effectiveType:'4g',downlink:dl}});
   assert.equal(L.choosePackPath({...c(3.6),area:true}).packs,true,'area fast 4G: packs');assert.equal(L.choosePackPath(c(3.6)).packs,false,'off: unchanged (downlink rule)');
   assert.equal(L.choosePackPath({...c(1.4),area:true}).packs,false,'area slow line: device');}
  console.log('5b churn: young kept, lazy release under %d%% of the budget, pool decode of %s (%d chunks) identical: ok',75,pk.id,da.length);}
 // 6 clean-up keeps non-arrival packs
 const store=new Map();const cache={match:async u=>store.get(u),put:async(u,r)=>{store.set(u,r);},delete:async u=>store.delete(typeof u==='string'?u:new URL(u.url,'http://x').pathname),keys:async()=>[...store.keys()].map(u=>({url:u}))};
 const cs={open:async()=>cache,keys:async()=>['fi-island-p','fi-island-old'],delete:async()=>true};
 for(const p of raw.packs)store.set(L.joinUrl(m.base,p.file),new Response('x'));
 await L.pruneIslandCaches(m,cs);assert.equal(store.size,raw.packs.length,'prune by a view keeps every pack');
 const st=L.streamPacks(m,{fetchImpl,caches:cs,pruneWith:m,maxAlive:Infinity,concurrency:4});let n=0;for await(const p of st){n++;st.release(p.id);}
 await new Promise(r=>setTimeout(r,50));assert.equal(n,m.packs.length);assert.equal(store.size,raw.packs.length,'end-of-stream clean-up keeps phase-2 packs');
 console.log('6 clean-up: prune by the phase-1 view and the end of the arrival stream keep all %d packs: ok',store.size);
 // 7 phase 2: a failure retries, never counts; then the pack lands
 const filled=new Set(),spheres=new Map(meta.map(c=>[c.key,c.sphere]));let flushes=0;
 const api={spheres,filled:k=>filled.has(k),fill:c=>{if(filled.has(c.key))return -1;filled.add(c.key);return 1000;},flush:()=>{flushes++;},release:k=>{filled.delete(k);return 1000;}};
 for(const k of keys)filled.add(k);
 let fail=true;globalThis.fetch=async u=>{if(fail)throw new Error('offline test');return fetchImpl(u);};
 setSearch('?pb_area=1&pb_area_release=0');
 // A deferred shoreline job holds this scene, its renderer and its ground meshes.
 // A second mount can start with every pack resident before scheduling its own bake.
 let stale=0;
 R.beginAreaResidency(m,m.packs.map(p=>p.id),api);
 assert.equal(R.areaShoreHold(()=>{stale++;}),true,'defer shoreline before the last pack');
 R.stopAreaResidency();
 R.beginAreaResidency(m,raw.packs.map(p=>p.id),api);
 try{
  R.startAreaPhase2();
  assert.equal(stale,0,'a retired world must never bake its shore on a later mount');
  assert.equal(R.areaShoreHold(()=>{stale++;}),false,'a fully resident world can bake immediately');
 }finally{R.stopAreaResidency();}
 console.log('stopping an area drops the deferred shoreline work: ok');
 let fresh=0;
 R.beginAreaResidency(m,m.packs.map(p=>p.id),api);R.areaFrame(103,-20,0,false);
 assert.equal(R.areaShoreHold(()=>{fresh++;}),true);
 R.startAreaPhase2();await new Promise(r=>setTimeout(r,2000));
 let s=R.areaStats();assert.ok(s.fails>=1,'a failure was seen');assert.equal(R.areaPhase(),'phase2');
 assert.ok(!lines.some(l=>/pb:fallback|pb_fallback/.test(l)),'no fallback');
 fail=false;const t0=Date.now();while(R.areaStats().resident<raw.packs.length&&Date.now()-t0<60000)await new Promise(r=>setTimeout(r,100));
 await new Promise(r=>setTimeout(r,900));s=R.areaStats();R.stopAreaResidency();
 assert.equal(fresh,1,'the active world should bake once after all retries complete');
 assert.equal(s.resident,raw.packs.length,'phase 2 completes after the retry');assert.equal(filled.size,meta.length,'every chunk filled');
 assert.ok(lines.some(l=>l.startsWith('area:phase2-done'))&&lines.some(l=>l.startsWith('area:retry')));
 console.log('7 phase 2: %d failure(s) retried with backoff, no fallback; all %d packs / %d chunks resident in %d ms (%d flushes, pop-in %d): ok',s.fails,s.resident,filled.size,Date.now()-t0,flushes,s.popin);
 // 8 travel hold: commits when the set is in or at the cap
 filled.clear();for(const k of keys)filled.add(k);let committed=0;
 R.beginAreaResidency(m,m.packs.map(p=>p.id),api);R.areaFrame(103,-20,0,false);R.startAreaPhase2();R.stopAreaResidency();// timers off: drive by hand
 R.beginAreaResidency(m,m.packs.map(p=>p.id),api);R.startAreaPhase2();
 const held=R.areaHoldTravel('cay',()=>{committed++;});assert.equal(held,true,'cay set not resident: held');assert.equal(committed,0);
 const t1=Date.now();while(!committed&&Date.now()-t1<10000)await new Promise(r=>setTimeout(r,100));R.stopAreaResidency();
 assert.equal(committed,1,'committed');assert.ok(lines.some(l=>l.startsWith('area:travel map-cay')));
 assert.equal(R.areaHoldTravel('cay',()=>{}),false,'off: no hold');
 console.log('8 travel hold: map-cay held, committed after %d ms: ok',Date.now()-t1);
 // 9 rc-area: rooms in-page / covers pause phase 2 (no request, no upload) and it resumes after; fl_pace caps a phase-2 frame
 {filled.clear();for(const k of keys)filled.add(k);const n0=lines.length;const release=VP.holdIslandCover();
  R.beginAreaResidency(m,m.packs.map(p=>p.id),api);R.areaFrame(103,-20,0,false);R.startAreaPhase2();
  await new Promise(r=>setTimeout(r,1500));let s9=R.areaStats();
  assert.equal(s9.fills,0,'paused: nothing filled');assert.equal(s9.pending,0,'paused: no request');assert.ok(lines.slice(n0).includes('area:pause'),'pause beacon');
  release();const t2=Date.now();while(R.areaStats().fills<3&&Date.now()-t2<20000)await new Promise(r=>setTimeout(r,100));s9=R.areaStats();R.stopAreaResidency();
  assert.ok(s9.fills>=3,'resumed: fills go on');assert.ok(lines.slice(n0).includes('area:resume'),'resume beacon');
  setSearch('?pb_area=1');let fb=R.frameBudget();assert.equal(fb.bytes,2*1048576);assert.equal(fb.ms,Infinity,'no pace: no time cap');
  setSearch('?pb_area=1&fl_pace=1');fb=R.frameBudget();assert.ok(fb.bytes<=Math.min(2*1048576,PB.paceSliceBytes(PB.PACE_PHONE)),'pace bytes');assert.equal(fb.ms,PB.PACE_PHONE.ms,'pace ms');
  console.log('9 rooms / covers: phase 2 paused (0 fills, 0 requests) and resumed (%d fills); fl_pace frame budget %d B / %d ms: ok',s9.fills,fb.bytes,fb.ms);}
 // 10 rc-area: a returning device with the LIVE RING packs (v3 rings, 64 content-addressed packs) in its Cache Storage loads the AREA bake
 // with the switch off: every chunk once, the ring-only entries cleaned up at the end of the stream, a second visit fetches 0 packs.
 // Needs a ring bake on disk: RING_BAKE=<worktree>/public (default ../rc-rooms-wt/public, the live comic-ac5b3b8ca1); skipped without it.
 {const rp=process.env.RING_BAKE||path.join(base,'../rc-rooms-wt/public');let rcur=null;try{rcur=JSON.parse(fs.readFileSync(path.join(rp,'island/current.json'),'utf8')).comic;}catch{rcur=null;}
  const rm=rcur&&JSON.parse(fs.readFileSync(path.join(rp,'island',rcur,'packs/manifest.json'),'utf8'));
  if(!rm||rm.layout!=='rings'||!rm.content)console.log('10 ring -> area upgrade: SKIPPED (no v3 ring bake at %s)',rp);
  else{setSearch('?pb_area=0');const store=new Map(),names=new Set(['fi-island-p']);
   const cache={match:async u=>store.get(typeof u==='string'?u:new URL(u.url,'http://x').pathname)?.clone(),put:async(u,r)=>{store.set(u,r);},delete:async u=>store.delete(typeof u==='string'?u:new URL(u.url,'http://x').pathname),keys:async()=>[...store.keys()].map(u=>({url:u}))};
   const cs={open:async n=>{names.add(n);return cache;},keys:async()=>[...names],delete:async n=>names.delete(n)};
   for(const p of rm.packs){const u=L.joinUrl(`/island/${rcur}/packs/`,p.file);store.set(u,new Response(fs.readFileSync(path.join(rp,u))));}
   const ringOnly=rm.packs.map(p=>L.joinUrl(`/island/${rcur}/packs/`,p.file));
   let got=0,gotB=0;const fx=async u=>{const r=await fetchImpl(u);if(String(u).includes('/island/p/')&&r.ok){got++;const b=new Uint8Array(await r.clone().arrayBuffer());gotB+=b.length;}return r;};
   const mw=await L.loadManifest(BASE,{fetchImpl});assert.equal(mw.packs.length,raw.packs.length,'switch off: whole manifest');
   const shared=mw.packs.filter(p=>store.has(L.joinUrl(mw.base,p.file))).length;
   const keys=[];const st=L.streamPacks(mw,{fetchImpl:fx,caches:cs,pruneWith:mw,maxAlive:Infinity,concurrency:4});for await(const p of st){for(const c of p.chunks)keys.push(c.key);st.release(p.id);}
   await new Promise(r=>setTimeout(r,100));
   assert.equal(keys.length,meta.length,'every chunk');assert.equal(new Set(keys).size,meta.length,'each once');
   const live=new Set(mw.packs.map(p=>L.joinUrl(mw.base,p.file)));assert.ok(ringOnly.every(u=>live.has(u)||!store.has(u)),'ring-only entries cleaned');
   assert.equal([...store.keys()].filter(u=>u.startsWith('/island/p/')).length,mw.packs.length,'cache = the area packs');
   const first={got,gotB};got=0;gotB=0;const st2=L.streamPacks(mw,{fetchImpl:fx,caches:cs,pruneWith:mw,maxAlive:Infinity,concurrency:4});let n2=0;for await(const p of st2){n2+=p.chunks.length;st2.release(p.id);}
   assert.equal(got,0,'second visit: 0 pack requests');assert.equal(n2,meta.length);
   console.log('10 ring -> area upgrade (switch off): %d ring packs cached (%d shared), %d area packs fetched (%s MiB), ring-only entries cleaned, cache = %d; second visit 0 pack requests: ok',rm.packs.length,shared,first.got,(first.gotB/1048576).toFixed(2),mw.packs.length);}}
 console.log('area-load: ok');
})().catch(e=>{console.error(e);process.exit(1);});

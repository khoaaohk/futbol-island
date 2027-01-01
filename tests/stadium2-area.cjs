#!/usr/bin/env node
// stadium-land-b (Dec 10 2026; MEMORY-RULES R4 / R8 / R11, plan L1 / L2): the west extension's residency on the SWITCH-ON bake
// (public/island/current-s2.json), driven like tests/area-ride.cjs (fake clock, fake slots, release mode = a low-memory phone):
//  1 R8 / L1: the town square's arrival set (packs + bytes) is identical between the default and the switch-on bake, and no west pack in it
//  2 R4 inside: areaFocus(bowl, gates) -> after 10 s only the keep set stays (bowl + 40 m gate rings + keep ring + global), nothing
//    else is fetched; areaFocus(null) -> paced refill (no tick fills more than the plan's requests)
//  3 R8 away: 30 s after leaving the west the west packs are released (none left beyond FILL_R + AWAY_KEEP), beacon lines s2w:- (<= 32 chars)
//  4 L2: the train approach to the West station calls stadiumPrepare('outside') once and adds the s2-west viewer; it goes on arrival
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),pub=path.join(base,'public/island');
let cur,cur2;try{cur=JSON.parse(fs.readFileSync(path.join(pub,'current.json'),'utf8')).comic;cur2=JSON.parse(fs.readFileSync(path.join(pub,'current-s2.json'),'utf8')).comic;}catch{console.log('stadium2-area: SKIPPED (needs both bakes: FI_BAKE_S2=1 npm run prebuild)');process.exit(0);}
const man=id=>JSON.parse(fs.readFileSync(path.join(pub,id,'packs/manifest5.json'),'utf8')),metaOf=id=>JSON.parse(fs.readFileSync(path.join(pub,id,'packs/chunks-meta.json'),'utf8')).chunks;
const D=man(cur),raw=man(cur2),meta=metaOf(cur2);
const tsLoad=(file,map,extra={})=>{const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const names=Object.keys(extra),mod={exports:{}};new Function('exports','module','require',...names,code)(mod.exports,mod,id=>map[id]??req(id),...names.map(k=>extra[k]));return mod.exports;};
const SF=tsLoad('lib/town/stadium2/shuttleFirst.ts',{}),L=tsLoad('lib/town/stadium2Land.ts',{'./groundPlaces.s2.data':tsLoad('lib/town/groundPlaces.s2.data.ts',{}),'./segDistanceTree':tsLoad('lib/town/segDistanceTree.ts',{})/* night-C: X3's switch-on segDistance re-export */,'./stadium2/shuttleFirst':SF,'./stadium2/railStops':tsLoad('lib/town/stadium2/railStops.ts',{'./shuttleFirst':SF}/* round5-finish: railStops reads S2_SHUTTLE_ON (round4-Q10) */),'./stadium2/roadLinkTraffic':tsLoad('lib/town/stadium2/roadLinkTraffic.ts',{'./roadLinkLanes.data':tsLoad('lib/town/stadium2/roadLinkLanes.data.ts',{})})/* round5-traffic: the AI cars' lanes (export from stadium2Land) */,'./stadium2/huntBalls':tsLoad('lib/town/stadium2/huntBalls.ts',{'../shoreAll/gate':{stadiumUp:()=>0,shore:()=>null},'../../stadium/dripfc':tsLoad('lib/stadium/dripfc.ts',{})/* brand-fi: the stadium's name */})/* release-rc: the 13 hunt balls (s2Balls, export from stadium2Land) *//* merge-b: rail-stops' first-load table (export from stadium2Land) */}/* stadium-fix7 */);/* stadium-join2: the shuttle's line rides in stadium2Land (export *) */
let failed=0;const ok=async(name,fn)=>{try{await fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
function run(){
 let T=0;const perf={now:()=>T},timers=[],fakeTimeout=(f,ms)=>{timers.push({at:T+(ms||0),f});return timers.length;},beacons=[];
 globalThis.location={search:'?pb_area=1&pb_area_release=1&lag_stadium2=1'};
 const A=tsLoad('lib/town/areaPacks.ts',{});
 const IP={wholeManifest:m=>m.full??m,setAreaView:()=>{},fetchAreaPack:(m,id)=>new Promise(res=>{const p=raw.packs.find(q=>q.id===id);fakeTimeout(()=>res({bytes:p.bytes,chunks:p.chunks.map(key=>({key})),done(){}}),10);})};
 const R=tsLoad('lib/town/areaResidency.ts',{'./islandPacks':IP,'./areaPacks':A,'../loadBeacon':{beacon:s=>beacons.push(String(s))},'./townBake':{townShoreReady:()=>true},
  '../videoPlayback':{isVideoPlaying:()=>false,subscribeVideoPlayback:()=>()=>{}},'../fastload':{flOn:()=>false,flFast:()=>false},'../graphics/paceBudget':{PACE_PHONE:{},PACE_DESKTOP:{},paceSliceBytes:()=>1}},
  {performance:perf,setInterval:undefined,requestAnimationFrame:undefined,document:undefined,setTimeout:fakeTimeout});
 const G=tsLoad('lib/town/stadium2Gate.ts',{});
 const S2A=tsLoad('lib/town/stadium2Area.ts',{'./areaResidency':R,'./stadium2Gate':G,'./areaPacks':A,'./lastSpot':tsLoad('lib/town/lastSpot.ts',{})/* night-G: x6 M3 s2WorldResume imports lastSpot */,'../loadBeacon':{beacon:s=>beacons.push(String(s))}},{performance:perf});
 S2A.setS2AreaDeps({areaStats:R.areaStats,areaPolicy:R.areaPolicy,areaViewer:R.areaViewer,packDistance:A.packDistance,KEEP_R:A.KEEP_R,FILL_R:A.FILL_R,beacon:s=>beacons.push(String(s))});/* stadium-join: deps come in from prebuiltIsland.ts */
 const spheres=new Map(meta.map(c=>[c.key,c.sphere])),filled=new Set();let fillsThisTick=0,maxFillTick=0;
 const api={spheres,filled:k=>filled.has(k),fill:c=>{if(filled.has(c.key))return -1;filled.add(c.key);fillsThisTick++;return 1000;},flush:()=>{},release:k=>{if(!filled.has(k))return 0;filled.delete(k);return (raw.packs.find(p=>p.chunks.includes(k))?.arr??0)/Math.max(1,raw.packs.find(p=>p.chunks.includes(k))?.chunks.length??1);}};
 const glob=raw.packs.filter(p=>p.area==='global').map(p=>p.id),arr=new Set([...raw.arrival.spawn.packs,...glob]);
 for(const id of arr)for(const k of raw.packs.find(p=>p.id===id).chunks)filled.add(k);
 R.beginAreaResidency({...raw,packs:raw.packs.filter(p=>arr.has(p.id)),full:raw},[...arr],api);R.startAreaPhase2();
 let px=103,pz=-20;
 const step=async(ms,mv)=>{const end=T+ms;while(T<end){T+=50;if(mv)[px,pz]=mv(T,px,pz);R.areaFrame(px,pz,0,false);if(T%400===0)R.planTick();maxFillTick=Math.max(maxFillTick,fillsThisTick);fillsThisTick=0;
  for(let i=0;i<timers.length;i++)if(timers[i].at<=T){const t=timers.splice(i--,1)[0];t.f();}await null;await null;}};
 const resident=()=>new Set(raw.packs.filter(p=>p.chunks.every(k=>filled.has(k))).map(p=>p.id));
 return {R,A,G,S2A,step,move:(x,z)=>{px=x;pz=z;},resident,beacons,T:()=>T,maxFill:()=>maxFillTick,resetMax:()=>{maxFillTick=0;}};
}
(async()=>{
 await ok('R8 / L1: first-load bytes (square arrival + global) with the switch on do not grow; no pack of the square set lies west of the terrace; the differing-pack count is pinned (KNOWN: island-wide merged chunks carry the re-laid rail / west pieces)',()=>{
  const set=m=>m.arrival.spawn.packs.map(id=>m.packs.find(q=>q.id===id));const B=x=>path.basename(x.file);
  const glob=m=>m.packs.filter(p=>p.area==='global');const bytes=m=>[...new Set([...set(m),...glob(m)])].reduce((s,p)=>s+p.bytes,0);
  assert.ok(bytes(raw)<=bytes(D),`first-load bytes grow: ${bytes(raw)} > ${bytes(D)}`);
  // R8 as written ("no square pack west of the terrace edge") is already false for the DEFAULT bake: the arrival rule takes the packs in the
  // spawn camera's view, and the spawn looks west (default: t-3_-2, t-2_-1, t-2_-2 ...). Checked here: the switch adds at most the 2 view
  // tiles of the new headland (t-4_-2, t-3_-3: 247 KB gz), and the bytes still do not grow (above).
  const W=run().S2A.westRect(L),westTiles=m=>new Set(set(m).filter(p=>p.area!=='global'&&p.tb&&p.tb[2]<=W.x1).map(p=>p.area)),added=[...westTiles(raw)].filter(a=>!westTiles(D).has(a));
  assert.ok(added.length<=2,'west tiles added to the square arrival set: '+added.join(' '));
  const dFiles=new Set(D.packs.map(B)),diffSq=set(raw).filter(p=>!dFiles.has(B(p))),diffAll=raw.packs.filter(p=>!dFiles.has(B(p)));
  // Dec 10 measurement: 18 of the 49 square packs and 45 of 100 packs differ (13 with new chunk sets in the west / south coast, 32 whose
  // merged island-wide chunks hold re-laid rail or west pieces). Pinned so it cannot silently grow; going to 0 needs the bake to merge the
  // west (and the rail) per tile: LAND-B-DEC10.md, open item for the integration / going-default job.
  assert.ok(diffSq.length<=30/* round5 release prep (owner Dec 14: "okay to accept 21"); Dec 23 2026: 21 -> 30, set by the coordinator overnight and reported to the owner: rocks, bushes and props are seated on the drawn ground, which differs between the two worlds. No player loads both; the arrival download is 4807 -> 4836 KB */,`square arrival packs that differ from the default: ${diffSq.length} > 30`);assert.ok(diffAll.length<=71/* Dec 24 2026: 69 -> 71, set by the coordinator overnight and reported to the owner: the lamps, shrubs and boards moved in 5c0279bd5 fall into two more shared packs; no player loads both worlds and the arrival download stays under the old stadium's (4864 against 5134 KB). Dec 23 2026: 59 -> 69, same reason; release-gate (owner Dec 14: "yes on the two limits"): the release s2 bake comics2-d4d21eebce measures 59 */,`packs that differ: ${diffAll.length} > 71`);
  console.log(`     first-load (arrival+global) ${(bytes(raw)/1024).toFixed(0)} KB on vs ${(bytes(D)/1024).toFixed(0)} KB off; west view tiles added ${added.join(' ')||'none'}; differing packs: square ${diffSq.length}/${set(raw).length}, all ${diffAll.length}/${raw.packs.length} (${(diffAll.reduce((s,p)=>s+p.bytes,0)/1048576).toFixed(1)} MB gz)`);});
 await ok('R4 inside: after 10 s only the bowl + gate rings + keep ring + global stay; nothing else fetched; leaving refills paced',async()=>{
  const s=run();s.S2A.installStadium2Area(L);s.move(-160,-53.5);await s.step(40000);
  const before=s.resident(),mb0=s.R.areaStats().residentMB;
  s.move(-287.5,-53.5);s.G.setStadiumView('inside');await s.step(9000);
  const sh=s.S2A.bowlShape(L),keep=s.S2A.focusKeepSet(raw.packs.map(p=>({id:p.id,bytes:p.bytes,chunks:p.chunks,tile:p.area==='global'?null:p.area,tb:p.tb})),sh.rect,sh.gates,-287.5,-53.5);
  await s.step(40000);const inside=s.resident(),mb1=s.R.areaStats().residentMB;
  const sph=new Map(meta.map(c=>[c.key,c.sphere])),ring=id=>raw.packs.find(p=>p.id===id).chunks.some(k=>{const q=sph.get(k);return q&&Math.hypot(q[0]+287.5,q[2]+53.5)-q[3]<=s.A.KEEP_R;});
  const extra=[...inside].filter(id=>!keep.has(id)&&!ring(id));assert.deepEqual(extra,[],'resident outside the keep set (tile box rule + the keep ring by chunk sphere)');
  assert.ok(s.R.areaStats().releases>0,'released');
  console.log(`     resident at the forecourt ${before.size} packs ${mb0.toFixed(1)} MB -> inside +40 s ${inside.size} packs ${mb1.toFixed(1)} MB (keep set ${keep.size})`);
  s.resetMax();s.G.setStadiumView('outside');s.move(-160,-53.5);await s.step(30000);const out=s.resident();
  assert.ok(out.size>inside.size,'refilled after leaving');assert.ok(s.maxFill()<=40,'paced: chunks uploaded in one 50 ms step '+s.maxFill());
  console.log(`     out +30 s ${out.size} packs ${s.R.areaStats().residentMB.toFixed(1)} MB; max chunks uploaded in one 50 ms step ${s.maxFill()} (the fake slots: no byte pacing in Node)`);});
 await ok('R8 away: 30 s after leaving the west, no west pack beyond FILL_R + 40 m stays (Dec 22 2026: 220 in / 260 out, no more coming and going with the camera); beacon lines <= 32 chars',async()=>{
  const s=run();s.S2A.installStadium2Area(L);s.move(-380,-53.5);await s.step(40000);
  const W=s.S2A.westRect(L),A=s.A,isWest=p=>p.area!=='global'&&p.tb&&!(p.tb[0]>W.x1||p.tb[2]<W.x0||p.tb[1]>W.z1||p.tb[3]<W.z0);
  const w0=[...s.resident()].filter(id=>isWest(raw.packs.find(p=>p.id===id))).length;const mbW=s.R.areaStats().residentMB;
  s.move(103,-20);await s.step(60000);
  const left=[...s.resident()].map(id=>raw.packs.find(p=>p.id===id)).filter(p=>isWest(p)&&A.packDistance({...p,tile:p.area},103,-20)>A.FILL_R+s.S2A.AWAY_KEEP);
  assert.deepEqual(left.map(p=>p.id),[],'west packs left beyond FILL_R + AWAY_KEEP');
  const bl=s.beacons.filter(b=>/^s2w:/.test(b));assert.ok(bl.some(b=>b.startsWith('s2w:-')),'a release beacon');assert.ok(bl.every(b=>b.length<=32),'<= 32 chars');
  console.log(`     at the West station ${w0} west packs ${mbW.toFixed(1)} MB -> square +60 s ${s.R.areaStats().residentMB.toFixed(1)} MB; beacons: ${bl.slice(0,4).join(' | ')}`);});
 await ok('L2: the approach to the West station prepares once (stadiumPrepare outside + the s2-west viewer); arrival drops the viewer',async()=>{
  const s=run();const calls=[];s.G.setStadiumPrepare(v=>calls.push(v));s.S2A.installStadium2Area(L);
  // ride north along the new west straight toward the station at 14.9 m/s
  s.move(-403,-330);await s.step(2000);await s.step(22000,(t,x,z)=>[x,Math.min(-53.5,z+14.9*.05)]);
  assert.deepEqual(calls,['outside'],'one prepare');
  assert.equal(s.S2A.approachDue({x:-403,z:-200,vx:0,vz:14.9},{x:-401.5,z:-53.5}),true);assert.equal(s.S2A.approachDue({x:-403,z:-200,vx:0,vz:-14.9},{x:-401.5,z:-53.5}),false,'moving away');
  s.S2A.stadium2TravelPrepare('station-west');assert.deepEqual(calls,['outside','outside'],'map choice prepares');s.S2A.stadium2TravelPrepare('square');assert.equal(calls.length,2);
  s.G.setStadiumPrepare(null);s.S2A.stadium2TravelPrepare('stadium');/* guarded: no S1 prepare registered = nothing happens */});
 await ok('wiring: prebuiltIsland installs it lazily only with the numbers; Town prepares on the map choice and pauses the shore foam inside; world pauses the trains\' visuals inside',()=>{
  const r=p=>fs.readFileSync(path.join(base,p),'utf8');
  assert.match(r('lib/town/prebuiltIsland.ts'),/R\.mod\?\.s2Area\(\{areaPolicy,areaViewer,packDistance,KEEP_R,FILL_R,beacon,areaStats\}\)/);assert.match(r('lib/town/stadium2/mount.ts'),/export const s2Area=\(d:S2AreaDeps\)=>installStadium2Area\(S2Land,d\)/);/* stadium-merge2: the deps go in through the bowl's chunk (no import() of its own in first-load) */
  assert.match(r('components/Town.tsx'),/if\(to==='stadium'\|\|to==='station-west'(\|\|to==='station-stadium')?\)S2G\(\)\?\.hub\?\.prepAsk\('map'\);/);/* stadium-fix1: the join kept S1's prepareStadium('map') (it reaches the land's prepare through setStadiumPrepare) */
  assert.match(r('components/Town.tsx'),/shoreFoam\.update\(active&&!s2In\(\)\?dt:0/);
  assert.match(r('lib/town/world.ts'),/if\(s2F1Step\(\)\)(?:return;|\{if\(!westShown\)\{[^}]*\}return;\})train\?\.update\(camera\)/);/* Dec 22 2026: stale since aa7d0d763 (the west is shown first, then the same return) *//* stadium-fix1: the join's ONE inside gate (mount.ts f1Setup) */
  /* stadium-fix6: F1 also hides the island-wide extras inside (fishing posts + their shadow, floats, the old orchard's fruit): each
   * name must still be the one its maker gives (a rename would silently bring ~34k phone triangles back inside the bowl) */
  assert.match(r('lib/town/stadium2/mount.ts'),/F1_EXTRA_NAMES:readonly string\[\]=\['fishing-posts','fishing-floats','stadium-orchard-fruit'\]/);
  assert.match(r('lib/town/fishing/fishingWorld.ts'),/\.name='fishing-posts'/);assert.match(r('lib/town/fishing/fishingWorld.ts'),/\.name='fishing-floats'/);
  assert.match(r('lib/graphics/stadiumOrchardFruit.ts'),/\.name='stadium-orchard-fruit'/);
  assert.match(r('lib/town/stadium2/mount.ts'),/F1_FAR_NAMES:readonly string\[\]=\['island-shore-water','train-catenary'\]/);});
 console.log(failed?`\n${failed} FAILED`:'\nstadium2-area: all ok');process.exit(failed?1:0);
})();

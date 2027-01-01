// Rooms R2 (Dec 1 2026): in-page rooms on the island's renderer (lib/rooms). Pins: the switch (default OFF = today's door navigation,
// unchanged), the room host's state machine (prepare -> enter -> leave -> dispose, double tap, leave / release during prepare, prepare
// failure -> fallback, one prepared room), the idle slices (budget, blocked waits, urgent ignores it), the proximity rule, and that the
// in-page Konbini runs the SAME scene builder as the /konbini page. (Object counts of the two modes are compared in the browser run:
// window.__konbini.counts(), ROOMS-R2-HANDOFF.md.) R4 adds the Kit Shop (shopCases below). usage: node tests/rooms-inpage.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
const S=require('../lib/rooms/roomSwitch.ts'),H=require('../lib/rooms/roomHost.ts');
// rooms.ts imports types only + a dynamic import inside a function: safe to require for the pure proximity rule
const R=require('../lib/rooms/rooms.ts');

(async()=>{
 // 1. The switch: default OFF, allow-list only.
 assert.equal(S.roomInpageOn('konbini',''),false,'no query, no comic build default (Node: NEXT_PUBLIC_LOOK_DEFAULT unset = classic) = off');
 assert.equal(S.roomInpageOn('konbini','?look=comic'),true,'rc-on (Dec 2 2026): comic look, no switch = ON');assert.equal(S.roomInpageOn('konbini','?look=classic'),false,'classic look keeps the page navigation');assert.equal(S.roomInpageOn('konbini','?look=classic&room_inpage=1'),true,'=1 on any look (as before)');assert.equal(S.roomInpageOn('konbini','?look=comic&room_inpage=0'),false,'=0 off on comic');
 {const k=require.resolve('../lib/rooms/roomSwitch.ts'),old=process.env.NEXT_PUBLIC_LOOK_DEFAULT;delete require.cache[k];process.env.NEXT_PUBLIC_LOOK_DEFAULT='comic';const C=require(k);delete require.cache[k];if(old===undefined)delete process.env.NEXT_PUBLIC_LOOK_DEFAULT;else process.env.NEXT_PUBLIC_LOOK_DEFAULT=old;
  for(const r of ['konbini','museum','shop','arcade']){assert.equal(C.roomInpageOn(r,''),true,'comic build, plain address: '+r+' in-page');assert.equal(C.roomInpageOn(r,'?room_inpage=0'),false,r+' =0 off');assert.equal(C.roomInpageOn(r,'?look=classic'),false,r+' classic: page');}}
 assert.equal(S.roomInpageOn('konbini','?room_inpage=0'),false);
 assert.equal(S.roomInpageOn('konbini','?room_inpage=1'),true,'=1 turns the allow-listed rooms on');
 assert.equal(S.roomInpageOn('konbini','?room_inpage=konbini'),true);
 assert.equal(S.roomInpageOn('konbini','?room_inpage=museum'),false,'naming another room leaves the Konbini on its page');
 assert.equal(S.roomInpageOn('zoo','?room_inpage=zoo'),false,'a room off the allow-list never turns on');
 assert.deepEqual([...S.ROOM_INPAGE_ALLOW],['konbini','museum','shop','arcade'],'rc-rooms: the Konbini, the museum, the Kit Shop and the arcade are allow-listed');
 // R4: the museum
 assert.equal(S.roomInpageOn('museum',''),false,'museum: no query, classic build default = off');
 assert.equal(S.roomInpageOn('museum','?room_inpage=0'),false);
 assert.equal(S.roomInpageOn('museum','?room_inpage=1'),true,'=1 turns the museum on too');
 assert.equal(S.roomInpageOn('museum','?room_inpage=museum'),true);
 assert.equal(S.roomInpageOn('museum','?room_inpage=konbini'),false,'naming the Konbini leaves the museum on its page');
 assert.equal(S.roomInpageOn('museum','?room_inpage=konbini,museum'),true);
 assert.equal(S.roomInpageOn('konbini'),false,'no window (Node) = off');

 // 2. Switch off = today's navigation (pins on Town.tsx).
 const town=read('components/Town.tsx');
 assert.match(town,/const konbiniInpage=useRef\(roomInpageOn\('konbini'\)\)\.current/,'the switch is read once per page');
 const doorFx=town.slice(town.indexOf('useEffect(()=>{if(!konbiniDoor)return;'),town.indexOf('[konbiniDoor]);'));
 assert.match(doorFx,/^useEffect\(\(\)=>\{if\(!konbiniDoor\)return;if\(konbiniInpage\)return;/,'switch on: the door effect hands over to the RoomLayer');
 assert.match(doorFx,/saveKonbiniDeparture\(konbiniDoor,rideRef\.current\);[^]*window\.location\.assign\(withComicQuery\(konbiniUrl\(konbiniDoor\)\)\)/,'switch off: departure saved, then the page navigation, as before');
 assert.match(town,/\{konbiniDoor&&!konbiniInpage&&<KonbiniDoorSlide mode="enter"\/>\}/,'switch off: the island door slide as before');
 assert.match(town,/\{\(konbiniInpage\|\|museumInpage\|\|shopInpage\|\|arcadeInpage\)&&ready&&!failed&&<RoomLayer /,'the ONE RoomLayer only exists with the switch on');
 assert.match(town,/if\(konbiniInpage\|\|museumInpage\|\|shopInpage\|\|arcadeInpage\)\{roomBridge\.current=/,'the renderer bridge only with the switch on');
 assert.match(town,/roomNear\.current\?\.\(location\.x,location\.z,rideRef\.current==='jetpack'&&overLand\(flight\.height\)>4\)/,'proximity is a no-op call while nothing listens (switch off: nearRef stays null)');
 assert.match(town,/onFallback=\{door=>\{saveKonbiniDeparture\(door,rideRef\.current\);[^}]*window\.location\.assign\(withComicQuery\(konbiniUrl\(door\)\)\)/,'fallback = the same page navigation');
 // the island's keys stay off while inside (konbiniDoor stays set until Back finishes)
 assert.match(town,/settingsRef\.current=[^;]*\|\|!!konbiniDoor\|\|/,'island hotkeys blocked while a Konbini door is open');
 assert.match(read('components/rooms/RoomLayer.tsx'),/onDone=\{?|onDone\(\)/,'Back ends with onDone (Town clears konbiniDoor)');

 // 2b. R4: museum switch off = today's navigation (pins on Town.tsx).
 assert.match(town,/const museumInpage=useRef\(roomInpageOn\('museum'\)\)\.current/,'museum: the switch is read once per page');
 const museumFx=town.slice(town.indexOf('useEffect(()=>{if(!museumOpen)return;'),town.indexOf('[museumOpen]);'));
 assert.match(museumFx,/^useEffect\(\(\)=>\{if\(!museumOpen\)return;if\(museumInpage\)return;/,'museum switch on: the door effect hands over to the RoomLayer');
 assert.match(museumFx,/saveMuseumDeparture\(rideRef\.current\);[^]*window\.location\.assign\(withComicQuery\(MUSEUM_URL\)\)/,'museum switch off: departure saved, then the page navigation, as before');
 assert.match(town,/<Museum open=\{museumOpen&&!museumInpage\} /,'museum switch off: the island door slide as before');
 assert.match(town,/request=\{museumInpage&&museumOpen\?\{room:'museum'\}:/,'the layer only gets museum taps with the switch on');
 assert.match(town,/plugins=\{roomPlugins\}/);assert.match(town,/useRef\(\[\.\.\.museumInpage\?\[museumPlugin\]:\[\],\.\.\.shopInpage\?\[shopPlugin\]:\[\],\.\.\.arcadeInpage\?\[arcadePlugin\]:\[\]\]\)/,'no museum proximity / preparation with the switch off');
 assert.match(town,/door=\{konbiniInpage\?konbiniDoor:null\} konbini=\{konbiniInpage\}/,'room_inpage=museum alone leaves the Konbini on its page');
 assert.match(town,/onRequestFallback=\{room=>\{[^\n]*return;\}saveMuseumDeparture\(rideRef\.current\);[^}]*window\.location\.assign\(withComicQuery\(MUSEUM_URL\)\)/,'museum fallback = the same page navigation');
 assert.match(town,/shopInpage&&shopOpen\?\{room:'shop'\}:arcadeInpage&&arcadeOpen&&!arcadeQueryRef\.current\?\{room:'arcade'\}:null\}/,'arcade taps reach the layer only with the switch on (a game query still navigates)');
 assert.match(town,/settingsRef\.current=[^;]*\|\|museumOpen\|\|/,'island hotkeys blocked while the museum is open (museumOpen stays set until Back)');
 assert.match(read('components/rooms/RoomLayer.tsx'),/backTo\.current\(\)/,'Back reports to the room that was entered (museum: onRequestDone clears museumOpen)');

 // 3. Same scene code in both modes.
 const room=read('components/KonbiniRoom.tsx'),mod=read('lib/rooms/konbiniRoomModule.ts'),scene=read('lib/konbini/konbiniScene.ts');
 assert.match(room,/const scene=createKonbiniScene\(node,shop,callbacks\);/,'the page builds the scene with the same callbacks object');
 assert.match(room,/if\(hosted\)\{const scene=hosted\.scene;scene\.setCallbacks\(callbacks\);/,'the in-page UI wires the same callbacks into the prepared scene');
 assert.match(mod,/buildKonbiniScene\(renderer\.domElement,door,\{\},\{renderer\}\)/,'the module builds the SAME scene on the island renderer');
 assert.match(scene,/const renderer=opts\.renderer\?\?new T\.WebGLRenderer\(/,'no second renderer when hosted');
 assert.match(scene,/if\(!hosted\)\{renderer\.dispose\(\);renderer\.forceContextLoss\(\);\}/,'a hosted room never disposes the island renderer');
 assert.match(scene,/if\(hosted\)covered=true;\/\/[^\n]*\n\s*else\{listen\(true\);arrive\(\);\}/,'hosted: no listeners / loop until activate (the page: as before)');
 assert.match(room,/if\(hosted\)\{setLeaving\(true\);setTimeout\(\(\)=>hosted\.onLeave\(\)/,'hosted Back = the host swap, not /play');

 // 3b. R4: the museum runs the SAME builder in both modes; the page path unchanged; the sub-viewers on the island renderer.
 const mroom=read('components/MuseumRoom.tsx'),mmod=read('lib/rooms/museumRoomModule.ts'),mscene=read('lib/museum/museumScene.ts');
 assert.match(mscene,/export function createMuseumScene\([^)]*\)\{\n const it=buildMuseumScene\(canvas,input,callbacks,opts\);for\(;;\)\{const r=it\.next\(\);if\(r\.done\)return r\.value;\}/,'the page runs the sliced builder straight through (synchronous, same order)');
 assert.match(mscene,/export function\* buildMuseumScene\(/,'one builder: a generator');
 const ys=(mscene.match(/^\s*yield;\/\/ slice$/gm)||[]).length;assert.ok(ys>=12,'the build is cut into slices ('+ys+' boundaries)');
 assert.match(mroom,/const scene=createMuseumScene\(node,\{open\},callbacks\);/,'the page builds the hall with the same callbacks object');
 assert.match(mroom,/if\(hosted\)\{const scene=hosted\.scene;scene\.setCallbacks\(callbacks\);/,'the in-page UI wires the same callbacks into the prepared hall');
 assert.match(mmod,/buildMuseumScene\(renderer\.domElement,\{open\},\{\},\{renderer\}\)/,'the module builds the SAME hall on the island renderer');
 assert.match(mmod,/await slice\.step\(true\)/,'one generator piece per idle slice');
 assert.match(mscene,/const renderer=opts\.renderer\?\?new T\.WebGLRenderer\(/,'museum: no second renderer when hosted');
 assert.match(mscene,/if\(!hosted\)\{renderer\.dispose\(\);renderer\.forceContextLoss\(\);\}/,'a hosted hall never disposes the island renderer');
 assert.match(mscene,/if\(hosted\)covered=true;\/\/[^\n]*\n\s*else\{listen\(true\);arrive\(\);\}/,'hosted: no listeners / loop until activate (the page: as before)');
 assert.match(mroom,/if\(hosted\)\{setLeaving\(true\);setTimeout\(\(\)=>hosted\.onLeave\(\)/,'hosted Back = the host swap, not /play');
 assert.match(mroom,/useEffect\(\(\)=>\{if\(!active\)return;\/\*[^*]*\*\/room\.current\?\.setCovered\(covered\)/,'a pre-mounted (inactive) hall never wakes the scene');
 assert.match(mroom,/useEffect\(\(\)=>\{if\(!hosted\|\|!active\)return;recordExploreActivity\('museum'\);virtualPageview\('\/museum'\);return\(\)=>virtualPageview\('\/play'\)/,'an in-page visit counts like a page trip, only once active');
 assert.match(read('lib/museum/wcBalls/ballViewer.ts'),/const renderer=opts\.renderer\?\?new T\.WebGLRenderer\(/,'ball gallery: the island renderer when hosted');
 assert.match(read('components/WorldCupBalls.tsx'),/renderer:hostRenderer\?\?undefined/,'the gallery takes the host renderer from the museum (context)');
 const pk=read('components/museum/experiences/penalty-1891/scene.ts');
 assert.match(pk,/const renderer=opts\.renderer\?\?new T\.WebGLRenderer\(/,'1891 cabinet: the island renderer when hosted');
 assert.match(pk,/if\(!hosted\)\{renderer\.dispose\(\);renderer\.forceContextLoss\(\);\}/,'the cabinet never disposes the island renderer');
 assert.match(read('components/museum/experiences/penalty-1891/Cabinet.tsx'),/createPenaltyScene\(node,\{renderer:hostRenderer\?\?undefined,/);
 assert.equal((read('components/museum/experiences/boots/boot.ts').match(/WebGLRenderer/g)||[]).length,0,'no other museum exhibit opens a WebGL context');
 // the outfit / time fix (both rooms): a stale prepared room is released at the tap and while near (then prepared again)
 const layer=read('components/rooms/RoomLayer.tsx');
 assert.equal((layer.match(/h\.phase==='prepared'&&h\.instance\?\.stale\?\.\(\)\)h\.release\('stale'\)/g)||[]).length,2,'stale check at both taps (Konbini, plugin rooms)');
 assert.match(layer,/if\(held&&h\.phase==='prepared'&&h\.instance\?\.stale\?\.\(\)\)\{h\.release\('stale'\);return;\}/,'stale check while near the door');
 assert.match(mod,/sig=roomLookSig\(\);/,'the Konbini signs its build');assert.match(mmod,/sig=roomLookSig\(openKey\(open\)\);/,'the museum signs its build (+ the open cases)');
 assert.match(read('lib/rooms/roomStale.ts'),/loadCustomization\(p\.completed,p\.total\)\)\}\|\$\{readIslandGear\(\)\.key\}\|\$\{comicRoomTime\(\)\}/,'signature = the look + the shop gear worn + the comic time of day');

 // 4. Host state machine with fake rooms.
 let clock=0;const lines=[];
 const env=(over={})=>({now:()=>clock,yieldTask:async()=>{clock+=1;},blocked:()=>false,beacon:l=>lines.push(l),...over});
 const fakeDef=(key,{fail=false,steps=3,gate=null}={})=>{const log={created:0,prepared:0,entered:0,left:0,disposed:0};
  return {log,def:{key,ctx:{},load:async()=>({create:()=>{log.created++;return {
   async prepare(slice){for(let i=0;i<steps;i++){clock+=20;if(gate)await gate.promise;await slice.step();slice.progress((i+1)/steps);}if(fail)throw new Error('boom');log.prepared++;},
   enter(){log.entered++;},leave(){log.left++;},dispose(){log.disposed++;},bytes:()=>2*1048576};}})}};};
 {const h=H.createRoomHost(env());const a=fakeDef('konbini:main');let paused=0,resumed=0;
  assert.equal(await h.prepare(a.def),true);assert.equal(h.phase,'prepared');
  assert.ok(lines.includes('room:load konbini:main')&&lines.some(l=>/^room:ready \d+ 2\.0$/.test(l)),'beacons room:load / room:ready <ms> <MB>');
  const [r1,r2]=await Promise.all([h.enter(a.def,()=>paused++),h.enter(a.def,()=>paused++)]);
  assert.deepEqual([r1,r2],['entered','ignored'],'a double tap enters once');assert.equal(paused,1,'the island pauses once');assert.equal(h.phase,'inside');
  assert.equal(await h.enter(a.def,()=>paused++),'ignored','inside: a tap is ignored');
  assert.equal(h.release(),false,'no release while inside');
  assert.equal(h.leave(()=>resumed++),true);assert.equal(resumed,1);assert.equal(h.phase,'prepared','Back keeps the room prepared');
  assert.equal(await h.enter(a.def,()=>paused++),'entered','second visit');assert.equal(a.log.created,1,'second visit = a swap (no rebuild)');
  h.leave(()=>resumed++);h.release();assert.equal(a.log.disposed,1);assert.equal(h.phase,'idle');
  assert.ok(lines.some(l=>/^room:enter \d+$/.test(l))&&lines.some(l=>/^room:leave \d+$/.test(l)),'room:enter / room:leave beacons');}
 // only one prepared room
 {const h=H.createRoomHost(env());const a=fakeDef('konbini:main'),b=fakeDef('konbini:cay');
  await h.prepare(a.def);await h.prepare(b.def);assert.equal(a.log.disposed,1,'preparing another room releases the held one');assert.equal(h.key,'konbini:cay');}
 // release (leave the area / Back on the ring) during prepare: disposed when its prepare settles; a waiting tap does not navigate
 {let open;const gate={promise:new Promise(r=>{open=r;})};const h=H.createRoomHost(env());const a=fakeDef('konbini:main',{gate});
  const tap=h.enter(a.def,()=>{throw new Error('must not pause');});await new Promise(r=>setImmediate(r));
  assert.equal(h.phase,'preparing');h.release('far');open();
  assert.equal(await tap,'ignored','cancelled prepare: no fallback navigation');
  await new Promise(r=>setImmediate(r));assert.equal(a.log.disposed,1,'the half-built room is freed');assert.equal(h.phase,'idle');}
 // prepare failure -> fallback
 {const h=H.createRoomHost(env());const a=fakeDef('konbini:main',{fail:true});
  assert.equal(await h.enter(a.def,()=>{}),'fallback','a failed prepare falls back to the page');assert.equal(h.phase,'failed');assert.equal(a.log.disposed,1);
  assert.ok(lines.some(l=>l.startsWith('room:fallback prepare boom')));}
 // load failure (chunk) -> fallback
 {const h=H.createRoomHost(env());assert.equal(await h.enter({key:'konbini:main',ctx:{},load:async()=>{throw new Error('chunk');}},()=>{}),'fallback');}
 // slices: a background prepare waits while blocked; an urgent one (the tap) does not
 {let blocked=true,yields=0;const e=env({blocked:()=>blocked,yieldTask:async()=>{yields++;clock+=5;if(yields>40)blocked=false;}});
  const h=H.createRoomHost(e);const a=fakeDef('konbini:main',{steps:4});await h.prepare(a.def);assert.ok(yields>40,'background slices wait for the block to lift');
  blocked=true;yields=0;const h2=H.createRoomHost(e);const b=fakeDef('konbini:cay',{steps:4});await h2.prepare(b.def,true);assert.ok(yields<20,'urgent slices ignore the block');}
 {let yields=0;const h=H.createRoomHost(env({yieldTask:async()=>{yields++;}}));const a=fakeDef('k:m',{steps:6});clock=0;await h.prepare(a.def);
  assert.ok(yields>=3&&yields<=7,'one yield per >= 30 ms of work ('+yields+')');}
 // R4: step(true) yields at once (a sliced builder's piece boundary)
 {let yields=0;const h=H.createRoomHost(env({yieldTask:async()=>{yields++;}}));clock=0;
  await h.prepare({key:'museum:main',ctx:{},load:async()=>({create:()=>({async prepare(sl){for(let i=0;i<5;i++){clock+=1;await sl.step(true);}},enter(){},leave(){},dispose(){}})})});
  assert.ok(yields>=5,'forced steps always yield ('+yields+')');}

 // 5. Proximity (R3 groundwork): 35 m in, 80 m out, nearest door, one held.
 const doors={main:{x:70.45,front:-53},cay:{x:524,front:-178}};
 assert.deepEqual(R.proximityPick(70,-40,null,doors),{want:'main',release:false},'13 m from the square door: prepare it');
 assert.deepEqual(R.proximityPick(70,-10,null,doors),{want:null,release:false},'43 m: nothing');
 assert.deepEqual(R.proximityPick(70,-10,'main',doors),{want:'main',release:false},'held between 35 and 80 m');
 assert.deepEqual(R.proximityPick(160,-53,'main',doors),{want:null,release:true},'90 m: release');
 assert.deepEqual(R.proximityPick(520,-170,'main',doors),{want:'cay',release:true},'at the Cay door: switch rooms');
 assert.equal(R.PREPARE_M,35);assert.equal(R.RELEASE_M,80);
 // R4: one map of every in-page door by host key (RoomLayer): the museum door is held alone, far from the Konbini's
 const all={'konbini:main':doors.main,'konbini:cay':doors.cay,'museum:main':{x:168-30*.26,front:181+9/2+.2}};
 assert.deepEqual(R.proximityPick(160,200,null,all),{want:'museum:main',release:false},'at the museum door: prepare the museum');
 assert.deepEqual(R.proximityPick(70,-40,'museum:main',all),{want:'konbini:main',release:true},'at the Konbini: the museum is released (one room held)');
 assert.equal(typeof R.museumRoomDef,'function');assert.equal(R.museumRoomDef({}).key,'museum:main');
 // R5: the Arcade ROOM (lib/rooms/arcadeRoomModule.ts, components/rooms/arcadePlugin.tsx, ArcadeHosted in components/ArcadeRoom.tsx).
 {
  assert.equal(S.roomInpageOn('arcade',''),false,'arcade: no query, classic build default = off');
  assert.equal(S.roomInpageOn('arcade','?room_inpage=0'),false);
  assert.equal(S.roomInpageOn('arcade','?room_inpage=1'),true,'=1 turns the arcade room on too');
  assert.equal(S.roomInpageOn('arcade','?room_inpage=arcade'),true);
  assert.equal(S.roomInpageOn('arcade','?room_inpage=konbini,museum'),false,'naming other rooms leaves the arcade on its page');
  assert.equal(S.roomInpageOn('konbini','?room_inpage=arcade'),false,'room_inpage=arcade alone leaves the Konbini on its page');
  assert.ok(S.ROOM_INPAGE_ALLOW.includes('arcade'),'R5: the arcade room is allow-listed');
  assert.equal(typeof R.arcadeRoomDef,'function');assert.equal(R.arcadeRoomDef({}).key,'arcade:main','host key arcade:main');
  // switch off = today's navigation, untouched
  assert.match(town,/const arcadeInpage=useRef\(roomInpageOn\('arcade'\)\)\.current/,'arcade: the switch is read once per page');
  const fxAt=town.indexOf('useEffect(()=>{if(!arcadeOpen)return;'),arcadeFx=town.slice(fxAt,town.indexOf('[arcadeOpen]);',fxAt));/* the first [arcadeOpen] effect is the portrait pin (LANDSCAPE 1) */assert.ok(fxAt>0);
  assert.match(arcadeFx,/^useEffect\(\(\)=>\{if\(!arcadeOpen\)return;saveArcadeDeparture\.current\(\);if\(arcadeInpage&&!arcadeQueryRef\.current\)return;/,'switch on (no game query): the door hands over to the RoomLayer; a game query still navigates');
  assert.match(arcadeFx,/window\.location\.assign\(withComicQuery\('\/arcade'\+arcadeQueryRef\.current\)\)/,'switch off: the /arcade navigation as before');
  assert.match(town,/\{arcadeOpen&&!\(arcadeInpage&&!arcadeQueryRef\.current\)&&<div className="arcade-departure-fade"/,'switch off: the departure fade as before');
  assert.match(town,/if\(room==='arcade'\)\{const d=leaveIslandSound\(\);window\.setTimeout\(\(\)=>\{d\(\);window\.location\.assign\(withComicQuery\('\/arcade'\)\);\},120\);return;\}/,'arcade failure = the /arcade page navigation');
  assert.match(town,/onRequestDone=\{\(\)=>\{setMuseumOpen\(false\);setShopOpen\(false\);setArcadeOpen\(false\);\}\}/,'Back clears arcadeOpen (island keys blocked until then)');
  assert.match(town,/settingsRef\.current=[^;]*\|\|arcadeOpen\|\|/,'island hotkeys blocked while the arcade is open');
  // the plugin, not another layer
  const ap=read('components/rooms/arcadePlugin.tsx');
  assert.match(ap,/id:'arcade'[^]*doors:\{main:\{x:ARCADE_DOOR\.x,front:ARCADE_DOOR\.z\}\}/,'one door at the island Arcade door');
  assert.match(ap,/loadUi:\(\)=>retryImport\(\(\)=>import\('\.\.\/ArcadeRoom'\)\)\.then\(m=>m\.ArcadeHosted\)/,'the hosted UI is the SAME ArcadeRoom component');
  assert.equal(fs.readdirSync(path.join(base,'components/rooms')).filter(f=>/Layer\.tsx$/.test(f)).length,1,'one RoomLayer, no arcade-only layer');
  // same scene code in both modes
  const as=read('lib/arcade/arcadeRoomScene.ts'),am=read('lib/rooms/arcadeRoomModule.ts'),ar=read('components/ArcadeRoom.tsx');
  assert.match(as,/export function createArcadeRoomScene\([^\n]*\{\n const g=arcadeSceneBody\(/,'the page runs the build generator in one go');
  assert.match(as,/export async function createArcadeRoomSceneSliced\([^]*const g=arcadeSceneBody\(/,'the room host runs the SAME generator in slices');
  assert.ok((as.match(/\byield;/g)||[]).length>=15,'the build is cut into parts (15 boundaries + one per cabinet = ~27 parts)');
  assert.match(am,/createArcadeRoomSceneSliced\(renderer\.domElement,\{renderer\},/,'the module builds on the island renderer');
  assert.match(as,/const renderer=opts\.renderer\?\?new T\.WebGLRenderer\(/,'arcade: no second renderer when hosted');
  assert.match(as,/if\(!hosted\)\{renderer\.setPixelRatio\(/,'hosted: the island pixel ratio / colour space are kept');
  assert.match(as,/if\(!hosted\)\{renderer\.dispose\(\);renderer\.forceContextLoss\(\);\}/,'a hosted arcade never disposes the island renderer');
  assert.match(as,/if\(hosted\)covered=true;\/\/[^\n]*\n\s*else\{listen\(true\);resize\(\);\}/,'hosted: no listeners / loop until activate (the page: as before)');
  assert.match(as,/function listen\(on:boolean\)\{[^]*unregisterHost=registerArcadeHost\(hubHost\);/,'the party seam registers only while listening');
  assert.match(as,/if\(!hosted\)renderer\.setSize\(w,h,false\);/,'hosted never resizes the island canvas');
  assert.match(as,/draw\(claw\.camera\);/,'the claw zoom draws through the same draw (island renderer when hosted)');
  assert.ok(!/renderer\.render\(scene,camera\);draws\+\+/.test(as),'every frame goes through draw()');
  assert.match(am,/stale\(\)\{[^}]*roomLookSig\(\)!==sig/,'the arcade signs its build (outfit / time refresh)');
  // the UI: pre-mounted hidden does nothing; Back = the swap; games keep their page
  assert.match(ar,/export function ArcadeHosted\(p:RoomUiProps\)\{return <ArcadeRoom hosted=\{p\}\/>;\}/);
  assert.match(ar,/if\(!queryReady\|\|game\|\|!canvas\.current\|\|!active\)return;/,'a pre-mounted room never wakes the scene');
  assert.match(ar,/if\(hosted&&!activeRef\.current\)return;/,'a pre-mounted room never leaves');
  assert.match(ar,/if\(hosted&&destination==='\/play\?from=arcade'\)\{exitTimer\.current=setTimeout\(\(\)=>hosted\.onLeave\(\)/,'hosted Exit = the host swap, not /play');
  assert.match(ar,/if\(hosted\)\{if\(gameOpensInpageNow\(id\)\)\{inpageStart\.start\(id\);return;\}[^]*?leave\(`\/arcade\?game=\$\{id\}`\);return;\}/,'hosted Play = the game page, as today (arcade-games-inpage Dec 2: unless game_inpage names a converted game; switch off pinned in tests/arcade-games-inpage.cjs)');
  assert.match(ar,/useEffect\(\(\)=>\{if\(hosted\|\|partyOn\|\|!queryReady\)return;/,'in-page the island owns the party connection');
  assert.match(ar,/useEffect\(\(\)=>\{if\(!hosted\|\|!active\)return;virtualPageview\('\/arcade'\);setViewerHost\(hosted\.renderer\);/,'page views + the toy viewer host only while the room is the view');
  assert.match(ar,/\{active&&<GashaponToyLayer room=\{!!hosted\}\/>/,'one toy layer at a time: the room claims shelf + viewer');assert.match(read('components/GashaponToyLayer.tsx'),/\{o\.shelf&&!shelfClaimed&&<Shelf/,'the island layer yields the shelf to the room');
  // coins / prizes: the same wallet + gashapon store modules in both modes (one in-memory store: the island HUD subscribes)
  assert.match(read('components/ClawMachineHud.tsx'),/useArcadeWallet\} from '@\/lib\/arcade\/arcadeWallet'/,'the claw pays through the shared wallet');
  assert.match(read('lib/gashapon/store.ts'),/spendArcadeCoins\(/,'gashapon pays through the shared wallet');
  assert.match(town,/useArcadeWallet|readArcadeWallet/,'the island HUD reads the same wallet');
  // the toy viewer: no second WebGL context while the in-page room is the view
  const tv=read('components/GashaponToyViewer.tsx'),hv=read('lib/rooms/hostedViewerRenderer.ts');
  assert.match(tv,/standIn=hv&&host\?hv\.hostedViewerRenderer\(host,\{canvas:node,antialias:true,alpha:true\}\):undefined;/,'the toy viewer takes the island renderer when hosted');
  assert.match(read('lib/gashapon/toyViewer.ts'),/real=!opts\.renderer\|\|\(opts\.renderer as \{isViewerStandIn\?:boolean\}\)\.isViewerStandIn===true;/);
  assert.match(hv,/set\(t,k,v\)\{[^\n]*if\(k in assignable\)\{assignable\[k as string\]=v;return true;\}/,'a look assigning render() never replaces the island renderer\'s');
  assert.match(hv,/forceContextLoss\(\)\{\/\* never the island's context \*\/\}/);
  // the switch rides along a game trip (island -> game page -> room -> Exit -> island with the switch)
  // (MU-RETURN-DEC3.md: the room's keepSwitch became the shared allow-list lib/carryQuery.ts; tests/mu-return.cjs pins every hop)
  const CQ=require('../lib/carryQuery.ts');assert.match(ar,/const keepLook=\(url:string\)=>carryQuery\(url\);/);
  assert.equal(CQ.carryQuery('/arcade?game=pinball','?room_inpage=1'),'/arcade?game=pinball&room_inpage=1');
  assert.equal(CQ.carryQuery('/play?from=arcade',''),'/play?from=arcade','switch off: URLs unchanged');
  // proximity: arcade + square Konbini doors are 32 m apart: the nearest is held, the other released
  const withArcade={...all,'arcade:main':{x:103,front:-48}};
  assert.deepEqual(R.proximityPick(103,-40,null,withArcade),{want:'arcade:main',release:false},'at the arcade door: prepare the arcade');
  assert.deepEqual(R.proximityPick(71,-47,'arcade:main',withArcade),{want:'konbini:main',release:true},'at the Konbini: the arcade is released (one room held)');
 }
 await shopCases();
 await allCases({env,fakeDef});
 await doorCases();
 console.log('rooms-inpage: switch off pinned (konbini + museum + shop + arcade), host machine, slices, proximity, same scene builder (konbini + museum), sub-viewers hosted, stale fix: ok');
})().catch(e=>{console.error(e);process.exit(1);});

// ---- Rooms R4: the Kit Shop in-page --------------------------------------------------------------------------------------------
async function shopCases(){
 // 6. Allow-list + switch.
 assert.equal(S.roomInpageOn('shop',''),false,'shop: no query = off');
 assert.equal(S.roomInpageOn('shop','?room_inpage=1'),true);
 assert.equal(S.roomInpageOn('shop','?room_inpage=shop'),true);
 assert.equal(S.roomInpageOn('shop','?room_inpage=konbini'),false,'naming another room leaves the shop on its page');
 assert.equal(S.roomInpageOn('konbini','?room_inpage=shop'),false);

 // 7. Switch off = today's /shop navigation (pins on Town.tsx), and the in-page layer only with the switch on.
 const town=read('components/Town.tsx');
 assert.match(town,/const shopInpage=useRef\(roomInpageOn\('shop'\)\)\.current/,'shop switch read once per page');
 const fx=town.slice(town.indexOf('useEffect(()=>{if(!shopOpen)return;'),town.indexOf('[shopOpen]);'));
 assert.match(fx,/^useEffect\(\(\)=>\{if\(!shopOpen\)return;if\(shopInpage\)return;/,'switch on: the door effect hands over to the RoomLayer');
 assert.match(fx,/saveShopDeparture\(rideRef\.current\);[^]*window\.location\.assign\(withComicQuery\(SHOP_URL\)\)/,'switch off: departure saved, then /shop, as before');
 assert.match(town,/\{shopOpen&&!shopInpage&&<ShopDoorSlide mode="enter"\/>\}/,'switch off: the island door slide as before');
 assert.match(town,/<RoomLayer [^\n]*request=\{museumInpage&&museumOpen\?\{room:'museum'\}:shopInpage&&shopOpen\?\{room:'shop'\}:arcadeInpage&&arcadeOpen&&!arcadeQueryRef\.current\?\{room:'arcade'\}:null\}/,'rooms-all: the shop door tap is a request to the one RoomLayer');
 assert.match(town,/<RoomLayer [^\n]*onRequestFallback=\{room=>\{if\(room==='shop'\)\{saveShopDeparture\(rideRef\.current\);[^\n]*window\.location\.assign\(withComicQuery\(SHOP_URL\)\)/,'the shop fallback = the same /shop navigation');
 assert.match(town,/const roomPlugins=useRef\(\[\.\.\.museumInpage\?\[museumPlugin\]:\[\],\.\.\.shopInpage\?\[shopPlugin\]:\[\],\.\.\.arcadeInpage\?\[arcadePlugin\]:\[\]\]\)\.current/,'plugins only for the rooms the switch names');
 assert.ok(!/shopNear|ShopRoomLayer/.test(town),'no second layer / proximity hook left');
 assert.match(town,/settingsRef\.current=[^;]*\|\|shopOpen\b/,'island hotkeys blocked while the shop is open');
 assert.match(read('lib/rooms/rooms.ts'),/export function shopRoomDef\(renderer:T\.WebGLRenderer\)[^\n]*key:'shop:main'[^\n]*import\('\.\/shopRoomModule'\)/,'registry: the shop module is its own chunk');

 // 8. Same scene code in both modes + no second renderer / context.
 const room=read('components/shop/ShopRoom.tsx'),scene=read('lib/shop/shopScene.ts'),mod=read('lib/rooms/shopRoomModule.ts'),layer=read('components/rooms/RoomLayer.tsx'),plug=read('components/rooms/shopPlugin.tsx');
 assert.match(room,/const scene=createShopScene\(node,callbacks\);/,'the page builds the scene with the same callbacks object');
 assert.match(room,/if\(hosted\)\{const scene=hosted\.scene;scene\.setCallbacks\(callbacks\);/,'the in-page UI wires the same callbacks into the prepared scene');
 assert.match(mod,/createShopSceneSliced\(renderer\.domElement,\{\},\{renderer\}/,'the module builds the SAME scene (sliced) on the island renderer');
 assert.match(scene,/const renderer=opts\.renderer\?\?new T\.WebGLRenderer\(/,'no second renderer when hosted');
 assert.match(scene,/if\(!hosted\)\{renderer\.dispose\(\);renderer\.forceContextLoss\(\);\}/,'never disposes the island renderer');
 assert.match(scene,/if\(hosted\)covered=true;[^\n]*\n\s*else\{listen\(true\);arriveVisit\(\);\}/,'hosted: no listeners / loop / party seam until activate');
 assert.match(room,/if\(hosted\)\{setLeaving\(true\);[^\n]*hosted\.onLeave\(\)/,'hosted Back = the host swap, not /play');
 for(const f of ['components/shop/jerseyScene.ts','lib/shop/bootScene.ts','lib/shop/ballStage.ts']){const src=read(f);
  assert.ok(!/new (T|THREE)\.WebGLRenderer\(/.test(src),f+': no own renderer call left');assert.match(src,/=studioRenderer\(\{/,f+': through studioRenderer');}
 assert.match(read('lib/shop/studioRenderer.ts'),/const host=studioHost\(\);if\(!host\)return new T\.WebGLRenderer\(params\);/,'no host (the page) = the studio\'s own renderer, as before');
 assert.match(room,/if\(!hosted\|\|!active\)return;setStudioHost\(hosted\.renderer\);[^\n]*\n\s*return\(\)=>\{setStudioHost\(null\);/,'studios draw on the island renderer only while the in-page shop is the view (not while pre-mounted)');
 assert.match(plug,/id:'shop'[^\n]*doors:\{main:SHOP_DOOR\}/,'the shop plugin: one door');assert.match(plug,/m\.ShopPluginUi/,'its UI chunk');
 assert.match(layer,/h\.leave\(resume\)/,'Back resumes the island through the host');

 // 9. The build itself (Node, stubbed DOM / renderer): sliced == one go (same objects), slices exist, hosted build leaves the island's
 //    render state alone (applied only on activate), activate / deactivate put the island's state back.
 const Module=require('node:module'),orig=Module._resolveFilename;Module._resolveFilename=function(r,...a){if(r.startsWith('@/'))r=path.join(base,r.slice(2));return orig.call(this,r,...a);};
 const noop=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='measureText'?()=>({width:10}):k==='getImageData'||k==='createImageData'?(w=1,h=1)=>({data:new Uint8ClampedArray(4*((w|0)||1)*((h|0)||1)),width:w,height:h}):noop,apply:()=>noop,set:()=>true});
 const mkCanvas=()=>({width:300,height:150,style:{},getContext:()=>noop,addEventListener(){},removeEventListener(){},getBoundingClientRect:()=>({left:0,top:0,width:390,height:844}),clientWidth:390,clientHeight:844,toDataURL:()=>''});
 const store={},et=new EventTarget();
 Object.assign(globalThis,{window:globalThis,matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),devicePixelRatio:2,document:{createElement:()=>mkCanvas(),addEventListener(){},removeEventListener(){},hidden:false},
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}},ResizeObserver:class{observe(){}disconnect(){}},requestAnimationFrame:()=>1,cancelAnimationFrame(){},
  addEventListener:et.addEventListener.bind(et),removeEventListener:et.removeEventListener.bind(et),dispatchEvent:et.dispatchEvent.bind(et),location:{search:''}});
 const warn=console.warn;console.warn=()=>{};
 const {createShopScene,createShopSceneSliced}=require('../lib/shop/shopScene.ts');
 const fake=()=>{const r={toneMapping:0,toneMappingExposure:1,shadowMap:{enabled:true},domElement:mkCanvas(),info:{render:{calls:0,triangles:0},memory:{geometries:0,textures:0}},getPixelRatio:()=>1.5,getSize:v=>v.set(390,844),getRenderTarget:()=>null};return new Proxy(r,{get:(t,k)=>k in t?t[k]:()=>{}});};
 const r1=fake(),a=createShopScene(r1.domElement,{},{renderer:r1});
 let parts=0,longest=0,t=performance.now();const r2=fake();
 const b=await createShopSceneSliced(r2.domElement,{},{renderer:r2},async()=>{longest=Math.max(longest,performance.now()-t);parts++;t=performance.now();});
 console.warn=warn;
 assert.deepEqual(b.counts(),a.counts(),'sliced build = one-go build (meshes / materials / geometries)');
 assert.ok(a.counts().meshes>50,'a real room ('+JSON.stringify(a.counts())+')');
 assert.ok(parts>=15,'the build yields between its parts ('+parts+')');
 assert.equal(r2.shadowMap.enabled,true,'prepare leaves the island shadow switch alone');assert.equal(r2.toneMappingExposure,1,'prepare leaves the island exposure alone');
 r2.shadowMap.enabled=true;r2.toneMapping=7;b.activate();assert.equal(r2.shadowMap.enabled,false,'inside: the room\'s render state (no shadow map, as its page)');
 b.deactivate();assert.equal(r2.shadowMap.enabled,true,'leave: the island\'s state back');assert.equal(r2.toneMapping,7);
 b.activate();b.deactivate();assert.equal(b.state.covered,true,'deactivated = covered (no loop)');
 // cancelled mid-build: what was built is disposed, no scene returned
 let n=0;const c=await createShopSceneSliced(fake().domElement,{},{renderer:fake()},async()=>{n++;},()=>n>=3);assert.equal(c,null,'a cancelled prepare returns nothing');
 a.dispose();b.dispose();
 console.log('  shop build: '+parts+' parts, longest part '+longest.toFixed(1)+' ms (Node, Mac)');

 // 10. Outfit / gear: buying or wearing in the shop writes the save AND fires SHOP_GEAR_EVENT in the same tab; the island listens to it
 //     (re-reads gearRef, its frame loop re-dresses the player on the first frame after Back); the hosted UI fires it again on unmount.
 const SP=require('../lib/shop/shopPurchases.ts'),G=require('../lib/shop/islandGear.ts');let fired=0;window.addEventListener(SP.SHOP_GEAR_EVENT,()=>fired++);
 assert.equal(G.readIslandGear().key,'','nothing worn yet');
 const owned={v:1,items:[{id:'jersey:abc',kind:'jersey',name:'Mine',price:10,design:{primary:'#ff0000'},at:1}],wearing:{jersey:'jersey:abc'}};
 SP.writeOwned(owned);assert.equal(fired,1,'writeOwned fires the same-tab gear event');
 assert.ok(JSON.parse(store[SP.SHOP_OWNED_KEY]).wearing.jersey==='jersey:abc','saved exactly as the page saves it (fi2-shop-owned-v1)');
 assert.match(town,/window\.addEventListener\(SHOP_GEAR_EVENT,read\)/,'the island re-reads the gear on the event');
 assert.match(town,/customizationChanged=appliedCustomization!==customizationRef\.current\|\|appliedGear!==gearRef\.current/,'the island frame re-dresses on a gear change');
 assert.match(room,/virtualPageview\('\/play'\);try\{window\.dispatchEvent\(new Event\(SHOP_GEAR_EVENT\)\)/,'leaving the in-page shop fires the gear event once more');
}

// ---- rooms-all: the three rooms on ONE host -----------------------------------------------------------------------------------
async function allCases({env,fakeDef}){
 // 11. Single host instance: only RoomLayer creates a room host; no second layer file / mount.
 const walk=d=>fs.readdirSync(path.join(base,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):/\.(tsx?|cjs)$/.test(e.name)?[path.join(d,e.name)]:[]);
 const hosts=[...walk('components'),...walk('lib')].filter(f=>/createRoomHost\(/.test(read(f))&&!f.endsWith(path.join('rooms','roomHost.ts')));
 assert.deepEqual(hosts,[path.join('components','rooms','RoomLayer.tsx')],'one room host on the page: RoomLayer only ('+hosts.join(', ')+')');
 assert.ok(!fs.existsSync(path.join(base,'components/rooms/ShopRoomLayer.tsx')),'the shop\'s own layer is gone');
 const town=read('components/Town.tsx');assert.equal((town.match(/<RoomLayer /g)||[]).length,1,'Town mounts ONE RoomLayer');
 const layer=read('components/rooms/RoomLayer.tsx');
 assert.match(layer,/for\(const pl of plugins\?\?\[\]\)for\(const d of Object\.keys\(pl\.doors\)\)doors\[`\$\{pl\.id\}:\$\{d\}`\]=pl\.doors\[d\];/,'one door map: the Konbini doors + every plugin door');
 assert.match(layer,/data-room-premount=\{inside\?'inside':'standby'\}/,'plugin UIs (museum + shop) pre-mount hidden');
 assert.match(layer,/h\.instance\?\.stale\?\.\(\)\)\{h\.release\('stale'\);return;\}/,'held stale room released by proximity (rebuilt in the background)');
 // 12. One held room across all door types (the host: preparing / tapping another releases the held one; a jump never holds two).
 {const h=H.createRoomHost(env());const k=fakeDef('konbini:main'),c=fakeDef('konbini:cay'),m=fakeDef('museum:main'),sh=fakeDef('shop:main');
  await h.prepare(k.def);await h.prepare(m.def);assert.equal(k.log.disposed,1,'museum prep releases the Konbini');
  assert.equal(await h.enter(sh.def,()=>{}),'entered','a tap at the shop (teleport / map jump) enters it');assert.equal(m.log.disposed,1,'and released the museum first');
  h.leave(()=>{});await h.prepare(c.def);assert.equal(sh.log.disposed,1,'the shop released for the Konbini cay door');assert.equal(h.key,'konbini:cay');
  const live=[k,c,m,sh].filter(x=>x.log.created>x.log.disposed).length;assert.equal(live,1,'exactly one room alive');}
 // 13. An outfit change made in the shop marks any other prepared room stale (the signature covers the gear worn).
 const St=require('../lib/rooms/roomStale.ts'),SP=require('../lib/shop/shopPurchases.ts');
 const before=St.roomLookSig();const o=SP.loadOwned();
 SP.writeOwned({...o,items:[...o.items,{id:'jersey:zzz',kind:'jersey',name:'New',price:10,design:{primary:'#00ff00'},at:2}],wearing:{jersey:'jersey:zzz'}});
 const after=St.roomLookSig();assert.notEqual(after,before,'a jersey worn in the shop changes the room signature');
 assert.equal(St.roomLookSig(),after,'stable while nothing changes');
 for(const f of ['lib/rooms/konbiniRoomModule.ts','lib/rooms/museumRoomModule.ts','lib/rooms/shopRoomModule.ts'])assert.match(read(f),/stale\(\)\{[^\n]*roomLookSig\(/,f+': stale() through the shared signature');
 for(const f of ['lib/konbini/konbiniScene.ts','lib/museum/museumScene.ts','lib/shop/shopScene.ts'])assert.match(read(f),/player\.setBeanLook\(beanLookFor\(custom\),hosted\?gearOutfit\(playerOutfit\(custom\),readIslandGear\(\)\):playerOutfit\(custom\)\)/,f+': the in-page room player wears the shop gear (as on the island); the standalone page keeps the live outfit (dark rule)');
 // 14. Slices: the Konbini builder is a generator stepped per piece; abandoned builds dispose the room look.
 const ks=read('lib/konbini/konbiniScene.ts'),km=read('lib/rooms/konbiniRoomModule.ts'),ms=read('lib/museum/museumScene.ts');
 assert.ok((ks.match(/\byield;/g)||[]).length>=9,'Konbini: slice boundaries');assert.match(km,/buildKonbiniScene\(renderer\.domElement,door,\{\},\{renderer\}\)/,'the module steps the SAME builder');
 for(const src of [ks,ms])assert.match(src,/finally\{if\(!done\)try\{track\.look\?\.dispose\(\);\}/,'cancelled build disposes the comic room look');
 assert.match(ms,/track\.look=roomLook;\n yield;/,'museum: the look and the dressing in separate pieces');
}
// rc-on (Dec 2 2026, owner: "when leaving the konbini, it gets stuck at the blue loading screen"): every way out of an in-page room is the
// in-page swap. A room entered in-page pushes ONE same-URL history entry; the browser / swipe Back pops it = RoomLayer back() (no page
// navigation, no island reload); leaving with the room's own controls consumes it (history.back, ignored by the listener). The in-page
// Arcade's Coins panel Store leaves in-page and asks the island for its store ('fi:island-store'), no /play navigation.
{const rl=read('components/rooms/RoomLayer.tsx'),ar=read('components/ArcadeRoom.tsx'),tw=read('components/Town.tsx');
 assert.equal((rl.match(/pushRoomEntry\(\);/g)||[]).length,2,'both enter paths (Konbini + plugins) push the room entry');
 assert.match(rl,/window\.history\.pushState\(\{\.\.\.\(window\.history\.state\?\?\{\}\),fiRoom:1\},''\)/,'same-URL entry (Next copies its router state: no reload on pop)');
 assert.match(rl,/addEventListener\('popstate',on\)/,'popstate = leave the room');assert.match(rl,/if\(h\?\.phase==='inside'\)backRef\.current\(\);/);
 assert.match(rl,/const back=\(\)=>\{const h=hostRef\.current;if\(!h\|\|leaving\.current\)return;[^\n]*\n[^\n]*swap:\(\)=>new Promise<void>\(done=>\{[^\n]*popRoomEntry\(\);h\.leave\(resume\);/,'own exits consume the entry, inside the door light swap (rc-door)');
 assert.match(ar,/hosted&&destination\.startsWith\('\/play\?from=arcade&store='\)/,'Store from the in-page arcade: in-page');assert.match(tw,/addEventListener\('fi:island-store',on\)/);
 console.log('rooms-inpage: leaving a room (history entry, popstate, arcade Store) pinned');}

// rooms-door (Dec 2 2026, owner: "remove the loading screens ... it should have the door effect like the konbini" for all rooms):
// ONE door light (components/rooms/RoomDoor.tsx + doorLight.ts) for every in-page room, both ways; the rooms' own slides / black
// fades never render in-page; reduced motion = a plain 120 ms cross-fade; the page (switch-off) paths keep theirs.
async function doorCases(){
 const Dr=require('../components/rooms/doorLight.ts');
 // 1. Enter / leave fire in order (door-open -> swap -> door-clear) for all four rooms, normal + reduced motion.
 for(const room of ['konbini','museum','shop','arcade'])for(const reduced of [false,true]){
  const log=[],waits=[];const set=ph=>log.push(ph??'gone'),wait=async ms=>{waits.push(ms);};
  const ok=await Dr.doorEnter({set,wait,reduced,frames:async()=>log.push('frames'),swap:async()=>{log.push('swap');return true;}});
  assert.equal(ok,true);assert.deepEqual(log,['open','swap','frames','reveal','gone'],room+': enter = door-open -> swap -> (room drawn) -> door-clear');
  log.length=0;await Dr.doorLeave({set,wait,reduced,swap:async()=>{log.push('swap');}});
  assert.deepEqual(log,['close','swap','clear','gone'],room+': leave = door-close -> swap -> door-clear');
  if(reduced)assert.ok(waits.every(ms=>ms===Dr.DOOR_MS.reduced),'reduced motion: every step is the 120 ms cross-fade');
  else{assert.equal(waits[0]+waits[2],Dr.DOOR_MS.open+Dr.DOOR_MS.close,'timings');assert.ok(Dr.DOOR_MS.open+Dr.DOOR_MS.reveal<=450&&Dr.DOOR_MS.open<=250&&Dr.DOOR_MS.close<=200,'cover <= ~0.35 s once ready');}
  const t=Dr.doorTint(room);for(const c of [t.core,t.mid,t.edge]){const n=parseInt(c.slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255;
   assert.ok((.2126*r+.7152*g+.0722*b)/255>.55,room+': the light is never dark ('+c+')');assert.ok(!(b>r+40&&b>g+20),room+': never blue ('+c+')');}
 }
 {const w=[];await Dr.doorEnter({set:()=>{},wait:async ms=>{w.push(ms);},reduced:false,held:true,frames:async()=>{},swap:async()=>true});assert.equal(w[0],Dr.DOOR_MS.openHeld,'held (not-ready) door: shorter open');}
 // a failed / ignored swap stops before the reveal (the caller decides: fallback page = depart light, ignored = cleared)
 {const log=[];await Dr.doorEnter({set:ph=>log.push(ph??'gone'),wait:async()=>{},reduced:false,frames:async()=>{},swap:async()=>false});assert.deepEqual(log,['open']);}
 // the light covers the screen from any door spot (radius past the farthest corner at the gradient's solid 80 %)
 for(const [x,y] of [[40,60],[195,422],[350,784],[1400,100]]){const w=x>400?1440:390,h=x>400?900:844,s=Dr.coverScale(x,y,w,h);
  const far=Math.hypot(Math.max(x,w-x),Math.max(y,h-y));assert.ok(s*Dr.GLOW_PX/2*.8>=far-0.5,'covers every corner');}
 assert.deepEqual(Dr.doorSpot(5,-5,390,844),{x:350,y:784},'door spot clamped on screen like the ring');
 // 2. The component: transform + opacity only, no text / spinner, never dark; reduced motion = plain cross-fade.
 const css=read('components/rooms/RoomDoor.module.css'),tsx=read('components/rooms/RoomDoor.tsx');
 const props=[...css.matchAll(/@keyframes \w+\{([^]*?)\}\}/g)].flatMap(m=>[...m[1].matchAll(/([a-z-]+):/g)].map(x=>x[1]));
 assert.ok(props.length&&props.every(p=>p==='transform'||p==='opacity'),'keyframes animate transform / opacity only: '+[...new Set(props)]);
 assert.match(css,/@media \(prefers-reduced-motion:reduce\)\{\n \.slit\{display:none\}\n \.door \.glow\{transform:scale\(var\(--s\)\)!important\}[^]*fadeIn \.12s linear both[^]*fadeOut \.12s linear both/,'reduced motion: no travel, 120 ms fades');
 assert.ok(!/#000|#15252f|black/i.test(css),'no black / navy cover');assert.match(tsx,/aria-hidden="true"/);assert.ok(!/<span|<p[ >]|<svg|role="status"/.test(tsx),'no text, no spinner');
 // 3. RoomLayer: every enter / leave / not-ready / fallback / game hand-off goes through the door light; no old covers.
 const L=read('components/rooms/RoomLayer.tsx'),Lc=read('components/rooms/RoomLayer.module.css');
 assert.equal((L.match(/await doorEnter\(/g)||[]).length,2,'Konbini + plugin taps both use doorEnter');assert.match(L,/void doorLeave\(/,'Back uses doorLeave');
 assert.equal((L.match(/set\('hold'\)/g)||[]).length,2,'not ready: the door holds partway (ring on it), Konbini + plugins');
 assert.equal((L.match(/set\('depart'\);[^\n]*onFallback/g)||[]).length,2);assert.equal((L.match(/set\('depart'\);[^\n]*onRequestFallback/g)||[]).length,2,'failure: the light stays up while the room page loads');
 assert.match(L,/\{dv&&<RoomDoor key=\{dv\.n\} view=\{dv\} from=\{dv\.from\}\/>\}/);
 assert.ok(!/KonbiniDoorSlide|\.Opening|styles\.back/.test(L),'no Konbini slide / plugin Opening / dark Back fade in the layer');assert.ok(!/\.back\{|#15252f/.test(Lc),'the navy Back fade is gone');
 for(const f of ['arcadePlugin','museumPlugin','shopPlugin'])assert.ok(!/Opening|DoorSlide|departure-fade/.test(read('components/rooms/'+f+'.tsx')),f+': no own opening cover');
 // 4. Hosted rooms render none of their legacy overlays; the page paths keep them.
 const kr=read('components/KonbiniRoom.tsx'),mr=read('components/MuseumRoom.tsx'),sr=read('components/shop/ShopRoom.tsx'),ar=read('components/ArcadeRoom.tsx'),ac=read('components/ArcadeRoom.module.css');
 assert.match(kr,/\{!hosted&&<KonbiniDoorSlide mode=\{leaving\?'leave':'arrive'\}/,'Konbini: its door slide only on the page');
 assert.match(mr,/\{!hosted&&<MuseumDoorSlide mode=\{leaving\?'leave':'arrive'\}/,'museum: its door slide only on the page');
 assert.match(sr,/\{!hosted&&\(leaving\?<ShopDoorSlide mode="leave"\/>:<ShopDoorSlide mode="arrive"/,'Kit Shop: its door slide only on the page');
 for(const [n,src] of [['konbini',kr],['museum',mr],['shop',sr],['arcade',ar]])assert.match(src,/setTimeout\(\(\)=>hosted\.onLeave\(\),0\)/,n+': hands over at once in-page (no 240 ms own leave slide)');
 assert.match(ac,/\.root\[data-hosted\] \.fade\{display:none\}/,'arcade: no black exit fade in-page');
 assert.match(kr,/if\(room\.current&&!hosted\)\{setWalkingOut\(true\);room\.current\.leave\(\);/,'rc-door: Konbini Done in-page hands over at once (no 1.2 s walk to the doors); the page keeps the walk-out');
 {const pg=read('app/arcade/page.tsx'),alc=read('components/ArcadeLoading.module.css'),arc=read('components/ArcadeRoom.module.css');// rc-door: a game deep link opens on the door tint, no ArcadeLoading
  assert.match(pg,/<script dangerouslySetInnerHTML=\{\{__html:ARCADE_DEEPLINK_BOOT\}\}\/><ArcadeRoom\/>/,'the deep-link mark is set before the room paints');assert.match(pg,/\[\?&\]game=\[a-z\]/);
  assert.match(alc,/:global\(html\[data-arcade-deeplink\]\) \.screen:not\(\[data-arcade-game-loading\]\)\{display:none\}/,'deep link: no near-black room loader');
  assert.match(arc,/:global\(html\[data-arcade-deeplink\]\) \.root:not\(\[data-hosted\]\),:global\(html\[data-arcade-deeplink\]\) \.game:has\(\[data-arcade-game-loading\]\)\{background:radial-gradient\([^)]*#fff6fc/,'deep link: the door light tint (room root + the game container while the card is up)');
  assert.match(ar,/if\(failed\|\|game\)\{setRevealed\(true\);if\(game\)setEntryDone\(true\)/);assert.match(ar,/if\(hosted\|\|!queryReady\|\|game\)return;try\{document\.documentElement\.removeAttribute\('data-arcade-deeplink'\)/,'no game / back to the room: today\'s look');}
 assert.match(ar,/useState\(!!hosted\),\[entryDone,setEntryDone\]=useState\(!!hosted\)/,'arcade: hosted = revealed + entry done (no ArcadeLoading)');assert.match(ar,/\{!entryDone&&<ArcadeLoading exiting=\{revealed\}\/>\}/);
 assert.match(ar,/if\(hosted\)hosted\.onDepart\?\.\(\);[^\n]*\n  destination=carryQuery\(destination\);/,'arcade: a game hand-off draws the door light until the page goes');
 // page paths unchanged (switch off / direct links)
 assert.match(kr,/refreshKonbiniDeparture\(door\);setLeaving\(true\);/);assert.match(ar,/matches\?60:hosted\?180:360\);\};/,'the page keeps its 360 ms exit');
 assert.match(ac,/\.root\[data-exiting=true\] \.fade\{opacity:1;pointer-events:auto\}/,'the page keeps its exit fade');
 console.log('  rooms-door: one door light (enter / leave / hold / depart) x 4 rooms, reduced motion, hosted overlays off: ok');
}

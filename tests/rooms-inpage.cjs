// Rooms R2 (Dec 1 2026): in-page rooms on the island's renderer (lib/rooms). Pins: the switch (default OFF = today's door navigation,
// unchanged), the room host's state machine (prepare -> enter -> leave -> dispose, double tap, leave / release during prepare, prepare
// failure -> fallback, one prepared room), the idle slices (budget, blocked waits, urgent ignores it), the proximity rule, and that the
// in-page Konbini runs the SAME scene builder as the /konbini page. (Object counts of the two modes are compared in the browser run:
// window.__konbini.counts(), ROOMS-R2-HANDOFF.md.) usage: node tests/rooms-inpage.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
const S=require('../lib/rooms/roomSwitch.ts'),H=require('../lib/rooms/roomHost.ts');
// rooms.ts imports types only + a dynamic import inside a function: safe to require for the pure proximity rule
const R=require('../lib/rooms/rooms.ts');

(async()=>{
 // 1. The switch: default OFF, allow-list only.
 assert.equal(S.roomInpageOn('konbini',''),false,'no query = off (ships dark)');
 assert.equal(S.roomInpageOn('konbini','?room_inpage=0'),false);
 assert.equal(S.roomInpageOn('konbini','?room_inpage=1'),true,'=1 turns the allow-listed rooms on');
 assert.equal(S.roomInpageOn('konbini','?room_inpage=konbini'),true);
 assert.equal(S.roomInpageOn('konbini','?room_inpage=museum'),false,'naming another room leaves the Konbini on its page');
 assert.equal(S.roomInpageOn('zoo','?room_inpage=zoo'),false,'a room off the allow-list never turns on');/* R5: the arcade joined the list (was the example here) */
 assert.ok(S.ROOM_INPAGE_ALLOW.includes('konbini')&&S.ROOM_INPAGE_ALLOW.includes('museum'),'R4: the Konbini and the museum are allow-listed');
 // R4: the museum
 assert.equal(S.roomInpageOn('museum',''),false,'museum: no query = off (ships dark)');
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
 assert.match(town,/\{\(konbiniInpage\|\|museumInpage\|\|arcadeInpage\)&&ready&&!failed&&<RoomLayer /,'the RoomLayer only exists with the switch on');
 assert.match(town,/if\(konbiniInpage\|\|museumInpage\|\|arcadeInpage\)\{roomBridge\.current=/,'the renderer bridge only with the switch on');
 assert.match(town,/roomNear\.current\?\.\(location\.x,location\.z\)/,'proximity is a no-op call while nothing listens (switch off: nearRef stays null)');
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
 assert.match(town,/request=\{museumInpage&&museumOpen\?\{room:'museum'\}:arcadeInpage&&arcadeOpen&&!arcadeQueryRef\.current\?\{room:'arcade'\}:null\}/,'the layer only gets museum taps with the switch on');
 assert.match(town,/plugins=\{\[\.\.\.museumInpage\?\[museumPlugin\]:\[\],\.\.\.arcadeInpage\?\[arcadePlugin\]:\[\]\]\}/,'no museum proximity / preparation with the switch off');
 assert.match(town,/door=\{konbiniInpage\?konbiniDoor:null\} konbini=\{konbiniInpage\}/,'room_inpage=museum alone leaves the Konbini on its page');
 assert.match(town,/onRequestFallback=\{room=>\{if\(room==='arcade'\)\{[^]*?return;\}saveMuseumDeparture\(rideRef\.current\);[^}]*window\.location\.assign\(withComicQuery\(MUSEUM_URL\)\)/,'museum fallback = the same page navigation');
 assert.match(town,/settingsRef\.current=[^;]*\|\|museumOpen\|\|/,'island hotkeys blocked while the museum is open (museumOpen stays set until Back)');
 assert.match(read('components/rooms/RoomLayer.tsx'),/backTo\.current\(\)/,'Back reports to the room that was entered (museum: onRequestDone clears museumOpen)');

 // 3. Same scene code in both modes.
 const room=read('components/KonbiniRoom.tsx'),mod=read('lib/rooms/konbiniRoomModule.ts'),scene=read('lib/konbini/konbiniScene.ts');
 assert.match(room,/const scene=createKonbiniScene\(node,shop,callbacks\);/,'the page builds the scene with the same callbacks object');
 assert.match(room,/if\(hosted\)\{const scene=hosted\.scene;scene\.setCallbacks\(callbacks\);/,'the in-page UI wires the same callbacks into the prepared scene');
 assert.match(mod,/createKonbiniScene\(renderer\.domElement,door,\{\},\{renderer\}\)/,'the module builds the SAME scene on the island renderer');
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
 assert.match(read('lib/rooms/roomStale.ts'),/loadCustomization\(p\.completed,p\.total\)\)\}\|\$\{comicRoomTime\(\)\}/,'signature = the look + the comic time of day');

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
  assert.equal(S.roomInpageOn('arcade',''),false,'arcade: no query = off (ships dark)');
  assert.equal(S.roomInpageOn('arcade','?room_inpage=0'),false);
  assert.equal(S.roomInpageOn('arcade','?room_inpage=1'),true,'=1 turns the arcade room on too');
  assert.equal(S.roomInpageOn('arcade','?room_inpage=arcade'),true);
  assert.equal(S.roomInpageOn('arcade','?room_inpage=konbini,museum'),false,'naming other rooms leaves the arcade on its page');
  assert.equal(S.roomInpageOn('konbini','?room_inpage=arcade'),false,'room_inpage=arcade alone leaves the Konbini on its page');
  assert.ok(S.ROOM_INPAGE_ALLOW.includes('arcade'),'R5: the arcade room is allow-listed');
  assert.equal(typeof R.arcadeRoomDef,'function');assert.equal(R.arcadeRoomDef({}).key,'arcade:main','host key arcade:main');
  // switch off = today's navigation, untouched
  assert.match(town,/const arcadeInpage=useRef\(roomInpageOn\('arcade'\)\)\.current/,'arcade: the switch is read once per page');
  const arcadeFx=town.slice(town.indexOf('useEffect(()=>{if(!arcadeOpen)return;'),town.indexOf('[arcadeOpen]);'));
  assert.match(arcadeFx,/^useEffect\(\(\)=>\{if\(!arcadeOpen\)return;saveArcadeDeparture\.current\(\);if\(arcadeInpage&&!arcadeQueryRef\.current\)return;/,'switch on (no game query): the door hands over to the RoomLayer; a game query still navigates');
  assert.match(arcadeFx,/window\.location\.assign\(withComicQuery\('\/arcade'\+arcadeQueryRef\.current\)\)/,'switch off: the /arcade navigation as before');
  assert.match(town,/\{arcadeOpen&&!\(arcadeInpage&&!arcadeQueryRef\.current\)&&<div className="arcade-departure-fade"/,'switch off: the departure fade as before');
  assert.match(town,/if\(room==='arcade'\)\{const d=leaveIslandSound\(\);window\.setTimeout\(\(\)=>\{d\(\);window\.location\.assign\(withComicQuery\('\/arcade'\)\);\},120\);return;\}/,'arcade failure = the /arcade page navigation');
  assert.match(town,/onRequestDone=\{\(\)=>\{setMuseumOpen\(false\);setArcadeOpen\(false\);\}\}/,'Back clears arcadeOpen (island keys blocked until then)');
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
  assert.match(ar,/if\(hosted\)\{leave\(`\/arcade\?game=\$\{id\}`\);return;\}/,'hosted Play = the game page, as today');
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
  const ks=new Function('location',ar.match(/const keepSwitch=(\(url:string\)=>\{[^\n]*\}\};)/)[1].replace(/:string/g,'').replace(/;$/,'').replace(/^/,'return ')+';')({search:'?room_inpage=1'});
  assert.equal(ks('/arcade?game=pinball'),'/arcade?game=pinball&room_inpage=1');
  const ksOff=new Function('location','return '+ar.match(/const keepSwitch=(\(url:string\)=>\{[^\n]*\}\});/)[1].replace(/:string/g,''))({search:''});
  assert.equal(ksOff('/play?from=arcade'),'/play?from=arcade','switch off: URLs unchanged');
  // proximity: arcade + square Konbini doors are 32 m apart: the nearest is held, the other released
  const withArcade={...all,'arcade:main':{x:103,front:-48}};
  assert.deepEqual(R.proximityPick(103,-40,null,withArcade),{want:'arcade:main',release:false},'at the arcade door: prepare the arcade');
  assert.deepEqual(R.proximityPick(71,-47,'arcade:main',withArcade),{want:'konbini:main',release:true},'at the Konbini: the arcade is released (one room held)');
 }
 console.log('rooms-inpage: + arcade room; switch off pinned (konbini + museum), host machine, slices, proximity, same scene builder (konbini + museum), sub-viewers hosted, stale fix: ok');
})().catch(e=>{console.error(e);process.exit(1);});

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
 assert.equal(S.roomInpageOn('konbini','?room_inpage=museum'),false,'a room off the allow-list never turns on');
 assert.deepEqual([...S.ROOM_INPAGE_ALLOW],['konbini'],'this phase: the Konbini only');
 assert.equal(S.roomInpageOn('konbini'),false,'no window (Node) = off');

 // 2. Switch off = today's navigation (pins on Town.tsx).
 const town=read('components/Town.tsx');
 assert.match(town,/const konbiniInpage=useRef\(roomInpageOn\('konbini'\)\)\.current/,'the switch is read once per page');
 const doorFx=town.slice(town.indexOf('useEffect(()=>{if(!konbiniDoor)return;'),town.indexOf('[konbiniDoor]);'));
 assert.match(doorFx,/^useEffect\(\(\)=>\{if\(!konbiniDoor\)return;if\(konbiniInpage\)return;/,'switch on: the door effect hands over to the RoomLayer');
 assert.match(doorFx,/saveKonbiniDeparture\(konbiniDoor,rideRef\.current\);[^]*window\.location\.assign\(withComicQuery\(konbiniUrl\(konbiniDoor\)\)\)/,'switch off: departure saved, then the page navigation, as before');
 assert.match(town,/\{konbiniDoor&&!konbiniInpage&&<KonbiniDoorSlide mode="enter"\/>\}/,'switch off: the island door slide as before');
 assert.match(town,/\{konbiniInpage&&ready&&!failed&&<RoomLayer /,'the RoomLayer only exists with the switch on');
 assert.match(town,/if\(konbiniInpage\)\{roomBridge\.current=/,'the renderer bridge only with the switch on');
 assert.match(town,/roomNear\.current\?\.\(location\.x,location\.z\)/,'proximity is a no-op call while nothing listens (switch off: nearRef stays null)');
 assert.match(town,/onFallback=\{door=>\{saveKonbiniDeparture\(door,rideRef\.current\);[^}]*window\.location\.assign\(withComicQuery\(konbiniUrl\(door\)\)\)/,'fallback = the same page navigation');
 // the island's keys stay off while inside (konbiniDoor stays set until Back finishes)
 assert.match(town,/settingsRef\.current=[^;]*\|\|!!konbiniDoor\|\|/,'island hotkeys blocked while a Konbini door is open');
 assert.match(read('components/rooms/RoomLayer.tsx'),/onDone=\{?|onDone\(\)/,'Back ends with onDone (Town clears konbiniDoor)');

 // 3. Same scene code in both modes.
 const room=read('components/KonbiniRoom.tsx'),mod=read('lib/rooms/konbiniRoomModule.ts'),scene=read('lib/konbini/konbiniScene.ts');
 assert.match(room,/const scene=createKonbiniScene\(node,shop,callbacks\);/,'the page builds the scene with the same callbacks object');
 assert.match(room,/if\(hosted\)\{const scene=hosted\.scene;scene\.setCallbacks\(callbacks\);/,'the in-page UI wires the same callbacks into the prepared scene');
 assert.match(mod,/createKonbiniScene\(renderer\.domElement,door,\{\},\{renderer\}\)/,'the module builds the SAME scene on the island renderer');
 assert.match(scene,/const renderer=opts\.renderer\?\?new T\.WebGLRenderer\(/,'no second renderer when hosted');
 assert.match(scene,/if\(!hosted\)\{renderer\.dispose\(\);renderer\.forceContextLoss\(\);\}/,'a hosted room never disposes the island renderer');
 assert.match(scene,/if\(hosted\)covered=true;\/\/[^\n]*\n\s*else\{listen\(true\);arrive\(\);\}/,'hosted: no listeners / loop until activate (the page: as before)');
 assert.match(room,/if\(hosted\)\{setLeaving\(true\);setTimeout\(\(\)=>hosted\.onLeave\(\)/,'hosted Back = the host swap, not /play');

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

 // 5. Proximity (R3 groundwork): 35 m in, 80 m out, nearest door, one held.
 const doors={main:{x:70.45,front:-53},cay:{x:524,front:-178}};
 assert.deepEqual(R.proximityPick(70,-40,null,doors),{want:'main',release:false},'13 m from the square door: prepare it');
 assert.deepEqual(R.proximityPick(70,-10,null,doors),{want:null,release:false},'43 m: nothing');
 assert.deepEqual(R.proximityPick(70,-10,'main',doors),{want:'main',release:false},'held between 35 and 80 m');
 assert.deepEqual(R.proximityPick(160,-53,'main',doors),{want:null,release:true},'90 m: release');
 assert.deepEqual(R.proximityPick(520,-170,'main',doors),{want:'cay',release:true},'at the Cay door: switch rooms');
 assert.equal(R.PREPARE_M,35);assert.equal(R.RELEASE_M,80);
 console.log('rooms-inpage: switch off pinned, host machine, slices, proximity, same scene builder: ok');
})().catch(e=>{console.error(e);process.exit(1);});

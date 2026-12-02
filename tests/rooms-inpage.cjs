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
 assert.equal(S.roomInpageOn('konbini',''),false,'no query = off (ships dark)');
 assert.equal(S.roomInpageOn('konbini','?room_inpage=0'),false);
 assert.equal(S.roomInpageOn('konbini','?room_inpage=1'),true,'=1 turns the allow-listed rooms on');
 assert.equal(S.roomInpageOn('konbini','?room_inpage=konbini'),true);
 assert.equal(S.roomInpageOn('konbini','?room_inpage=museum'),false,'a room off the allow-list never turns on');
 assert.deepEqual([...S.ROOM_INPAGE_ALLOW],['konbini','shop'],'R4: the Konbini and the Kit Shop');
 assert.equal(S.roomInpageOn('konbini'),false,'no window (Node) = off');

 // 2. Switch off = today's navigation (pins on Town.tsx).
 const town=read('components/Town.tsx');
 assert.match(town,/const konbiniInpage=useRef\(roomInpageOn\('konbini'\)\)\.current/,'the switch is read once per page');
 const doorFx=town.slice(town.indexOf('useEffect(()=>{if(!konbiniDoor)return;'),town.indexOf('[konbiniDoor]);'));
 assert.match(doorFx,/^useEffect\(\(\)=>\{if\(!konbiniDoor\)return;if\(konbiniInpage\)return;/,'switch on: the door effect hands over to the RoomLayer');
 assert.match(doorFx,/saveKonbiniDeparture\(konbiniDoor,rideRef\.current\);[^]*window\.location\.assign\(withComicQuery\(konbiniUrl\(konbiniDoor\)\)\)/,'switch off: departure saved, then the page navigation, as before');
 assert.match(town,/\{konbiniDoor&&!konbiniInpage&&<KonbiniDoorSlide mode="enter"\/>\}/,'switch off: the island door slide as before');
 assert.match(town,/\{konbiniInpage&&ready&&!failed&&<RoomLayer /,'the RoomLayer only exists with the switch on');
 assert.match(town,/if\(konbiniInpage\|\|shopInpage\)\{roomBridge\.current=/,'the renderer bridge only with the switch on');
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
 await shopCases();
 console.log('rooms-inpage: switch off pinned, host machine, slices, proximity, same scene builder; shop: switch, pins, sliced build, gear: ok');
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
 assert.match(fx,/^useEffect\(\(\)=>\{if\(!shopOpen\)return;if\(shopInpage\)return;/,'switch on: the door effect hands over to the ShopRoomLayer');
 assert.match(fx,/saveShopDeparture\(rideRef\.current\);[^]*window\.location\.assign\(withComicQuery\(SHOP_URL\)\)/,'switch off: departure saved, then /shop, as before');
 assert.match(town,/\{shopOpen&&!shopInpage&&<ShopDoorSlide mode="enter"\/>\}/,'switch off: the island door slide as before');
 assert.match(town,/\{shopInpage&&ready&&!failed&&<ShopRoomLayer [^\n]*onFallback=\{\(\)=>\{saveShopDeparture\(rideRef\.current\);[^\n]*window\.location\.assign\(withComicQuery\(SHOP_URL\)\)/,'the layer exists only with the switch on; fallback = the same navigation');
 assert.match(town,/shopNear\.current\?\.\(location\.x,location\.z\)/,'proximity: a no-op call while nothing listens');
 assert.match(town,/settingsRef\.current=[^;]*\|\|shopOpen\b/,'island hotkeys blocked while the shop is open');
 assert.match(read('lib/rooms/rooms.ts'),/export function shopRoomDef\(renderer:T\.WebGLRenderer\)[^\n]*key:'shop'[^\n]*import\('\.\/shopRoomModule'\)/,'registry: the shop module is its own chunk');

 // 8. Same scene code in both modes + no second renderer / context.
 const room=read('components/shop/ShopRoom.tsx'),scene=read('lib/shop/shopScene.ts'),mod=read('lib/rooms/shopRoomModule.ts'),layer=read('components/rooms/ShopRoomLayer.tsx');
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
 assert.match(room,/setStudioHost\(hosted\.renderer\);[^\n]*\n\s*return\(\)=>\{setStudioHost\(null\);/,'studios draw on the island renderer only while the in-page shop UI is mounted');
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

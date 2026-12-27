#!/usr/bin/env node
// stadium-shoprooms (Dec 11 2026): the stadium's Club Shop / Matchday Store walk-in rooms (lib/rooms/stadium2/*): layout inside the
// footprint, door + exit, every display a catalogue item of its store, the floor connected (door -> every display / the keeper),
// colliders, the Kit Shop's materials (+0 programs), the shared 512 px atlas, lazy-only wiring, kid-safe words, view-only UI.
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const load=(p,req={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,
 {module:m,exports:m.exports,require:n=>req[n]??{},Math,JSON});return m.exports;};
const cat=JSON.parse(read('lib/town/stadium2/storeCatalog.json'));
const C=load('lib/town/stadium2/storeCatalog.ts',{'./storeCatalog.json':cat});
const L=load('lib/rooms/stadium2/shopRoomLayout.ts');
const rooms=Object.values(L.SHOP_ROOMS),R=L.SR_ROOM;

ok('two rooms, one per catalogue store; 12-16 m wide (the Kit Shop is 16); every fixture inside the footprint',()=>{
 assert.equal(JSON.stringify(rooms.map(r=>r.store).sort()),JSON.stringify(cat.stores.map(s=>s.id).sort()));
 assert.ok(R.halfW*2>=12&&R.halfW*2<=16);assert.ok(R.front-R.back>=8&&R.front-R.back<=12);
 for(const r of rooms)for(const f of r.fixtures){assert.ok(f.x-f.w/2>=-R.halfW-1e-9&&f.x+f.w/2<=R.halfW+1e-9,r.store+' '+f.kind+' x');assert.ok(f.z-f.d/2>=R.back-1e-9&&f.z+f.d/2<=R.front,r.store+' '+f.kind+' z');}
});
ok('every display is a catalogue item of its own store, each item shown exactly once, art inside the room',()=>{
 for(const r of rooms){const s=cat.stores.find(x=>x.id===r.store);assert.equal(JSON.stringify(r.displays.map(d=>d.item).sort()),JSON.stringify(s.items.map(i=>i.id).sort()),r.store);
  for(const d of r.displays){const it=s.items.find(i=>i.id===d.item);assert.ok(it,d.item);assert.equal(d.kind==='hang'?'jersey':d.kind==='scarf'?'scarf':d.kind,it.kind==='jersey'?'jersey':it.kind,d.item);
   assert.ok(Math.abs(d.x)+d.w/2<=R.halfW&&d.z>R.back&&d.z<R.front&&d.y-d.h/2>0&&d.y+d.h/2<R.h,d.item);}}
});
ok('the two shops differ: brand (logo / band), colour scheme, keeper, counter side',()=>{
 const [a,b]=rooms;assert.notEqual(a.brand,b.brand);assert.notEqual(a.scheme.feature,b.scheme.feature);assert.notEqual(a.keeper.name,b.keeper.name);assert.notEqual(Math.sign(a.clerk.x),Math.sign(b.clerk.x));
 assert.equal(L.SHOP_ROOMS['club-shop'].brand,'logo');assert.equal(L.SHOP_ROOMS['club-shop'].scheme.feature,cat.stores.find(s=>s.id==='club-shop').sign.ground);
 assert.equal(L.SHOP_ROOMS['matchday-store'].brand,'band');assert.equal(L.SHOP_ROOMS['matchday-store'].scheme.feature,cat.stores.find(s=>s.id==='matchday-store').sign.ground);
});
const S=.25,flood=(r,obs)=>{const key=(x,z)=>Math.round(x/S)+','+Math.round(z/S),seen=new Set(),q=[[L.SR_ARRIVE_TO.x,L.SR_ARRIVE_TO.z]];seen.add(key(...q[0]));
 while(q.length){const [x,z]=q.pop();for(const [dx,dz] of [[S,0],[-S,0],[0,S],[0,-S]]){const nx=+(x+dx).toFixed(3),nz=+(z+dz).toFixed(3),k=key(nx,nz);if(seen.has(k)||L.shopRoomBlocked(nx,nz,obs))continue;seen.add(k);q.push([nx,nz]);}}
 return {has:(x,z)=>{for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)if(seen.has(key(x+dx*S,z+dz*S)))return true;return false;},size:seen.size};};
ok('door + exit: the arrival point is in the door gap, walking in is free, walking out through the gap is the exit, the sill is solid',()=>{
 for(const r of rooms){const obs=L.shopRoomObstacles(r);
  assert.ok(!L.shopRoomBlocked(L.SR_ARRIVE.x,L.SR_ARRIVE.z,obs),'arrive');assert.ok(!L.shopRoomBlocked(L.SR_ARRIVE_TO.x,L.SR_ARRIVE_TO.z,obs),'arrive-to');
  assert.ok(L.shopRoomExiting(0,R.front+.2,.5));assert.ok(!L.shopRoomExiting(0,R.front+.2,-.5));assert.ok(!L.shopRoomExiting(3,R.front+.2,.5));
  assert.ok(L.shopRoomBlocked(3,R.front,obs)&&L.shopRoomBlocked(-3,R.front,obs),'sill');
  const p={x:3,z:R.front+.5};L.shopRoomCollide(p,obs);assert.ok(p.z<=R.front-L.SR_WALL-L.SR_BODY+1e-9,'clamped inside beside the door');}
});
ok('walkable floor is connected: every display stand and the talk spot reachable from the door; stands are free and show their prompt',()=>{
 for(const r of rooms){const obs=L.shopRoomObstacles(r);obs.push({minX:r.clerk.x-.4,maxX:r.clerk.x+.4,minZ:r.clerk.z-.4,maxZ:r.clerk.z+.4});const f=flood(r,obs);
  assert.ok(f.size>600,r.store+' floor cells '+f.size);
  for(const d of r.displays){assert.ok(!L.shopRoomBlocked(d.stand.x,d.stand.z,obs),d.item+' stand blocked');assert.ok(f.has(d.stand.x,d.stand.z),d.item+' unreachable');
   const n=L.shopRoomNearest(r,d.stand.x,d.stand.z);assert.equal(n&&n.kind==='look'&&n.item,d.item,d.item+' prompt');}
  assert.ok(f.has(r.talk.x,r.talk.z),'talk spot');assert.equal(L.shopRoomNearest(r,r.talk.x,r.talk.z).kind,'talk');
  assert.equal(L.shopRoomNearest(r,L.SR_ARRIVE_TO.x,L.SR_ARRIVE_TO.z),null,'no prompt at the door');
  // the keeper's corner is closed (behind the counter is not walkable from the floor)
  assert.ok(!f.has(r.clerk.x,r.clerk.z),'behind the counter');}
});
ok('colliders: every solid fixture blocks its centre; collide() pushes a body out of it',()=>{
 for(const r of rooms){const obs=L.shopRoomObstacles(r);for(const fx of r.fixtures.filter(f=>f.solid)){assert.ok(L.shopRoomBlocked(fx.x,fx.z,obs),fx.kind);
  const p={x:fx.x,z:fx.z+fx.d/2-.05};L.shopRoomCollide(p,obs);assert.ok(!(p.x>fx.x-fx.w/2-L.SR_BODY+1e-6&&p.x<fx.x+fx.w/2+L.SR_BODY-1e-6&&p.z>fx.z-fx.d/2-L.SR_BODY+1e-6&&p.z<fx.z+fx.d/2+L.SR_BODY-1e-6),fx.kind+' pushed out');}}
});
ok('+0 programs: the scene uses exactly the Kit Shop room\'s material set, its lights and its comic light presets; one 512 px atlas',()=>{
 const sc=read('lib/rooms/stadium2/shopRoomScene.ts'),kit=read('lib/shop/shopScene.ts'),dress=read('lib/shop/shopComicDress.ts');
 const mats=[...sc.matchAll(/new T\.(Mesh\w+Material)\(\{([^}]*)\}\)/g)].map(m=>m[1]+'{'+m[2].replace(/map:\w+/,'map').replace(/color:'#[0-9a-f]+'/,'color').replace(/,?opacity:[\d.]+/,'')+'}');
 const kitMats=new Set([...kit.matchAll(/new T\.(Mesh\w+Material)\(\{([^}]*)\}\)/g)].map(m=>m[1]+'{'+m[2].replace(/map:\w+/,'map').replace(/color:'#[0-9a-f]+'/,'color').replace(/,?opacity:[\d.]+/,'')+'}'));
 assert.ok(mats.length>=5);for(const m of mats)assert.ok(kitMats.has(m),'not a Kit Shop material: '+m);
 assert.ok(!/MeshStandardMaterial|ShaderMaterial|PointLight|SpotLight|castShadow=true|\.fog=/.test(sc),'no new material type / light / shadow / fog');
 assert.equal((sc.match(/new T\.(HemisphereLight|DirectionalLight)\(/g)||[]).length,2);
 const lit=s=>s.replace(/\s/g,'');const kl=dress.match(/SHOP_COMIC_LIGHT:Record<TimeOfDay,ShopRoomLight>=\{([\s\S]*?)\n\};/)[1],sl=sc.match(/SR_LIGHT=\{([\s\S]*?)\}\s*as const;/)[1];
 for(const t of ['day','sunset','night'])assert.equal(lit(sl).match(new RegExp(t+':\\{[^}]*\\}'))[0],lit(kl).match(new RegExp(t+':\\{[^}]*\\}'))[0],t);
 const at=read('lib/rooms/stadium2/shopRoomAtlas.ts');assert.match(at,/SR_ATLAS=512/);assert.equal((sc.match(/new T\.CanvasTexture\(/g)||[]).length,1,'one texture');
 assert.match(read('lib/stadium/dripfc.ts'),/MLS_GO_ART='\/stadium\/mlsgo\/logo\.webp'/);assert.match(at,/SR_LOGO_URL='\/stadium\/mlsgo\/logo\.webp',SR_BAND_URL='\/stadium\/mlsgo\/band\.webp'/);
 assert.match(sc,/dispose\(\)\{disposed=true;[\s\S]*atlasTex\.dispose\(\)/,'everything the room made is disposed');
});
ok('lazy only: Town has no import of the rooms code; the plugin is made by the bowl\'s lazy chunk; module + UI are dynamic imports',()=>{
 const t=read('components/Town.tsx');assert.ok(!/from ['"][^'"]*(rooms\/stadium2|ShopRoomUi)/.test(t)&&!/import\([^)]*rooms\/stadium2/.test(t));assert.match(t,/__fiS2Rooms=\{plugins:roomPlugins,request:setS2Room\}/);assert.match(t,/\{\.\.\.s2Room\?\{request:\{room:'s2shop',door:s2Room\},onRequestDone:\(\)=>setS2Room\(null\)/);
 const pl=read('lib/rooms/stadium2/shopPlugin.ts');assert.match(pl,/load:\(\)=>import\('\.\/shopRoomModule'\)/);assert.match(pl,/loadUi:\(\)=>import\('\.\.\/\.\.\/\.\.\/components\/stadium2\/ShopRoomUi'\)/);
 assert.ok(!/^import [^t][^;]*from/m.test(pl.replace(/^import type[^;]*;/gm,'')),'shopPlugin: type-only static imports');
 const mt=read('lib/town/stadium2/mount.ts');assert.match(mt,/from '\.\.\/\.\.\/rooms\/stadium2\/shopPlugin'/);
 assert.match(mt,/plug\.doors\[id\]=spots\[id\]/,'doors registered only at the shopfront');
 const roomsDir=fs.readdirSync(path.join(ROOT,'lib/rooms/stadium2'));for(const f of roomsDir)assert.ok(!/setInterval|requestIdleCallback|prefetch/.test(read('lib/rooms/stadium2/'+f)),'no background timers / prefetch in '+f);
 assert.ok(!/s2shop/.test(read('lib/rooms/roomWarm.ts')),'never a background room warm');
});
ok('kid-safe + view-only: keeper words and room UI pass the store word checks; no link, form, price or buy',()=>{
 const H=new Set(JSON.parse(read('tests/fixtures/store-words.json')).sha256),h=w=>crypto.createHash('sha256').update(w).digest('hex');
 const strs=[];for(const r of rooms){strs.push(r.title,r.keeper.greeting,r.keeper.name,r.keeper.role,...r.keeper.lines);}strs.push('Look','Enter','Exit',...fs.readdirSync(path.join(ROOT,'lib/rooms/stadium2')));
 for(const t of strs){assert.equal(C.forbiddenIn(t),null,t);const w=t.toLowerCase().split(/[^a-z0-9']+/).filter(Boolean);for(let i=0;i<w.length;i++)for(let n=1;n<=3&&i+n<=w.length;n++)assert.ok(!H.has(h(w.slice(i,i+n).join(' '))),'banned phrase in: '+t);}
 for(const f of ['components/stadium2/ShopRoomUi.tsx','lib/rooms/stadium2/shopRoomScene.ts']){const src=read(f).replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');
  assert.ok(!/<a[\s>]|href=|<form|<input|window\.open|location\.href|spendArcadeCoins|buyDesign|CoinPill/.test(src),f);for(const m of src.matchAll(/>([^<>{}]+)</g))assert.equal(C.forbiddenIn(m[1]),null,f+': '+m[1]);
  assert.ok(!/['"`](Buy|Price|Order|Shop now)/i.test(src),f);}
});

// ---- THE "ENTER" PATH, link by link (what must be true in a real build for the shopfront prompt to say Enter and open the room) ----
// 1 the land is handed over (stadium2Land.s2Enter: the s2 bake gate on -> __fiStadium2Land; a build needs FI_BAKE_S2=1 prebuild)
// 2 Town's store hook S2G().st -> the fronts + HUD chunks load west of x -60 (stadium2Land S2RT.st)
// 3 Town registered __fiS2Rooms (Kit Shop in-page on = the comic default) with the SAME plugin array it hands RoomLayer
// 4 mount.ts s2Stores reads the bridge, pushes the plugin, turns the fronts' Enter on (setStoreEnter) and registers a door at the front
// 5 storeFronts.update says Enter when storeDoor.enter is set; StoreHud routes the tap through storeDoor.enter before the panel
// 6 RoomLayer reads plugin doors live (proximity prepare) and finds the plugin by id for the request (key `s2shop:<store>`)
ok('Enter path 1-2: the bake hands the land over; the fronts load only west of x -60 and every shop door spot is west of that',()=>{
 const land=read('lib/town/stadium2Land.ts');assert.match(land,/if\(g\.on\)G\.__fiStadium2Land=m;/);assert.match(land,/S2RT\.mod&&\(a\.x<-60\|\|\(globalThis as \{__fiWhole\?:boolean\}\)\.__fiWhole===true\)\)h=S2RT\.mod\.s2Stores\(o\)/);
 assert.match(read('components/Town.tsx'),/const s2Stores=S2G\(\)\?\.st\?\.\(\{scene,renderer,onOpen:\(\)=>resetInputs\(\)\}\)\?\?null;/);
 const SF=require('./stadium2-coplanar-lib.cjs').load(path.join(ROOT,'lib/town/stadium2/storeFronts.ts'));
 const ms=SF.contractMounts();assert.equal(ms.length,2);
 for(const f of ms){const th=Math.PI-f.yaw,x=f.x+f.bay.door.x*Math.cos(th)+SF.STORE_FRONT.walk*Math.sin(th),z=f.z-f.bay.door.x*Math.sin(th)+SF.STORE_FRONT.walk*Math.cos(th);
  assert.ok(x< -60,f.store+' door spot west of the fronts gate');assert.ok(L.shopRoomLayout(f.store),f.store+' has a room');
  // the door spot is ON the walk-up line (inside the Enter zone: it is registered from that zone) and within the host's prepare radius
  const h=f.bay.width/2-1;assert.ok(Math.abs(f.bay.door.x)<=h,f.store+' door inside the walk-up segment');
  const R=require('vm').runInNewContext('('+read('lib/rooms/rooms.ts').match(/PREPARE_M=(\d+)/)[1]+')');assert.ok(R>=SF.STORE_REACH+h,'prepare radius covers the whole Enter zone');}
 assert.match(read('lib/town/stadium2/mount.ts'),/spots\[f\.store\]=\{x:\+\(f\.x\+f\.bay\.door\.x\*Math\.cos\(th\)\+m\.STORE_FRONT\.walk\*Math\.sin\(th\)\)/,'mount.ts uses the same door-spot formula');
});
ok('Enter path 3: Town registers the bridge (in-page Kit Shop rule) with the plugin array RoomLayer gets; RoomLayer mounts under the same rule',()=>{
 const t=read('components/Town.tsx');
 assert.match(t,/useEffect\(\(\)=>\{if\(!shopInpage\)return;const g=globalThis as \{__fiS2Rooms\?:unknown\};g\.__fiS2Rooms=\{plugins:roomPlugins,request:setS2Room\};/);
 assert.match(t,/const roomPlugins=useRef\(\[/);assert.match(t,/\(konbiniInpage\|\|museumInpage\|\|shopInpage\|\|arcadeInpage\)&&ready&&!failed&&<RoomLayer [^>]*plugins=\{roomPlugins\}/);
 assert.match(t,/onRequestFallback:\(\)=>\{setS2Room\(null\);\(globalThis.{0,60}\.__fiS2Rooms\?\.fallback\?\.\(\);\}\}:null/,'a failed room falls back to the item panel');
});
ok('Enter path 4-5: mount.ts wires plugin + Enter + door registration; the fronts say Enter; the HUD tap tries the room first',()=>{
 const mt=read('lib/town/stadium2/mount.ts'),f=mt.slice(mt.indexOf('export function s2Stores('),mt.indexOf('export const s2Area'));
 assert.match(f,/const B=typeof window!=='undefined'\?s2RoomsBridge\(\):null,plug=B\?s2ShopPlugin\(\):null/,'bridge read when the shops mount (not at chunk load)');
 assert.match(f,/B\.plugins\.push\(plug\)/);assert.match(f,/if\(B\)m\.setStoreEnter\(id=>\{if\(!plug\|\|!plug\.doors\[id\]\)return false;lastAsk=id;B\.request\(id\);return true;\}\)/);
 assert.match(f,/const r=s\.update\(a\),id=s\.near;if\(plug&&id&&!plug\.doors\[id\]&&spots\[id\]\)plug\.doors\[id\]=spots\[id\];return (r|g&&\(!r\|\|g\.distance<r\.distance\)\?g:r);/,/* verify Dec 12: the globe merge returns the nearer prompt (globe kiosk or shop front) */'door registered in the same update that shows the prompt');
 assert.match(f,/B\.plugins\.splice\(i,1\)/,'dispose removes the plugin');
 const sf=read('lib/town/stadium2/storeFronts.ts');assert.match(sf,/const word=storeDoor\.enter\?'Enter':'Look inside'/);assert.match(sf,/export function setStoreEnter/);assert.match(sf,/export const openStorePanel/);
 assert.match(sf,/dispose\(\)\{gone=true;storeDoor\.enter=null;/);
 assert.match(read('components/stadium2/StoreHud.tsx'),/if\(storeDoor\.enter\?\.\(id\)\)\{b\.hidden=true;storeDoor\.askedAt=performance\.now\(\);\}[^;]*else storePanel\.open\(id\);//* stadium-fix7: Enter tries the room first and hides the island prompt */);
 // the switch logic itself (storePanelState in Node): no Enter hook = panel; a hook that refuses (no door yet) = panel; else the room
 const P=load('lib/town/stadium2/storePanelState.ts'),tap=id=>{if(!P.storeDoor.enter?.(id))P.storePanel.open(id);};
 tap('club-shop');assert.equal(P.storePanel.get(),'club-shop');P.storePanel.close();
 const doors={};let asked=null;P.storeDoor.enter=id=>{if(!doors[id])return false;asked=id;return true;};tap('club-shop');assert.equal(P.storePanel.get(),'club-shop');P.storePanel.close();
 doors['club-shop']={x:-203.68,front:-77.2};tap('club-shop');assert.equal(P.storePanel.get(),null);assert.equal(asked,'club-shop');
});
ok('Enter path 6: RoomLayer reads plugin doors live and resolves `s2shop:<store>` to the plugin def; ids hold no colon',()=>{
 const rl=read('components/rooms/RoomLayer.tsx');assert.match(rl,/for\(const pl of plugins\?\?\[\]\)for\(const d of Object\.keys\(pl\.doors\)\)/);
 assert.match(rl,/const \[id,d\]=key\.split\(':'\)/);assert.match(rl,/const pl=plugins\?\.find\(x=>x\.id===request\.room\)/);
 const pl=read('lib/rooms/stadium2/shopPlugin.ts');assert.match(pl,/S2SHOP_ID='s2shop'/);assert.match(pl,/key:`\$\{S2SHOP_ID\}:\$\{store\}`/);
 for(const s of cat.stores)assert.ok(!s.id.includes(':'));
});
ok('round4-Q8 store sounds: every stadium shop room carries the Kit Shop room\'s audio (the same bed, click cues, lifecycle), only while active',()=>{
 const pl=read('lib/rooms/stadium2/shopPlugin.ts'),ui=read('components/stadium2/ShopRoomUi.tsx'),kit=read('components/shop/ShopRoom.tsx');
 assert.match(pl,/loadUi:\(\)=>import\('\.\.\/\.\.\/\.\.\/components\/stadium2\/ShopRoomUi'\)/,'one UI (lazy) for every stadium shop room');
 assert.equal(rooms.length,2);for(const r of rooms)assert.ok(['club-shop','matchday-store'].includes(r.store),r.store);
 // the audio fields the island's Kit Shop room has: the store bed, entry / wake input, duck under panels, hidden-tab rule, fade on leave, dispose, UI click cue
 const FIELDS=[['bed',/createShopAmbience\(\)/],['wake',/unlockShopAudio\(\);ambience\.current\?\.input\(\)/],['duck',/ambience\.current\?\.duck\(covered\)/],['hidden tab',/a\.visibility\(\)/],
  ['fade on leave',/ambience\.current\?\.fadeOut\(\.\d+\)/],['dispose',/a\.dispose\(\)/],['click cue',/onClickCapture=\{e=>\{[^}]*shopClickCue\(e\.target\)/],['tap wakes',/onPointerDownCapture=\{wake\} onKeyDownCapture=\{wake\}/]];
 for(const [name,re] of FIELDS){assert.match(kit,re,'Kit Shop room: '+name);assert.match(ui,re,'stadium shop room: '+name);}
 assert.match(ui,/useEffect\(\(\)=>\{if\(!active\)return;const a=createShopAmbience\(\);ambience\.current=a;[^\n]*a\.input\(\);/,'starts on entry (active), never at the hidden pre-mount');
 assert.match(ui,/\},\[active\]\);/);assert.doesNotMatch(ui,/new (Audio|AudioContext)\(|\.mp3|\.ogg|\.m4a|fetch\(/,'no new audio file / context of its own');
 assert.equal((ui.match(/createShopAmbience\(/g)||[]).length,1,'one loop at most');
});
if(failed){console.log(`\n${failed} FAILED`);process.exit(1);}console.log('\nstadium2-shoprooms: all ok');

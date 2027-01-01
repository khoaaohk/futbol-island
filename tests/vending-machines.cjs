// Island vending machines (user, Sep 27 2026; docs/vending-machines.md): eight machines replace the Store. Catalogue and
// specials, placement, the 3D controller (hover, Go, zoom, idle cost), the coin ledger (buy, locked, no re-locking, packs
// through the arcade wallet's pack flow without duplicates) and the removed Store entry points. usage: node tests/vending-machines.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path');
const same=(a,b,m)=>assert.equal(JSON.stringify(a),JSON.stringify(b),m);
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const storage=new Map(),localStorage={getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
// A do-nothing 2D canvas, enough for the machine atlas and ball skins to draw without a browser.
const ctx2d=new Proxy({},{get:(t,k)=>k in t?t[k]:(k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}),set:(t,k,v)=>{t[k]=v;return true;}});
const document={createElement:()=>({width:0,height:0,getContext:()=>ctx2d,style:{}})};
// Records the product pictures the atlas asks for (they never load here), so the ball pictures can be checked per machine.
const imageLog=[];class Image{set src(v){this._src=v;imageLog.push(v);}get src(){return this._src;}}
const STUBS={'lib/arcade/arcadeWallet.ts':{readArcadeWallet:()=>({balance:0}),useArcadeWallet:()=>({balance:0,packs:[]}),purchaseMysteryPack:async()=>({ok:false,reason:'stub'}),ARCADE_WALLET_KEY:'fi2-arcade-wallet-v1'}};
const cache=new Map();
function load(file){
 const rel=path.relative(root,file);if(STUBS[rel])return STUBS[rel];if(cache.has(file))return cache.get(file).exports;
 if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
 const mod={exports:{}};cache.set(file,mod);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,resolveJsonModule:true,jsx:ts.JsxEmit.React}}).outputText;
 vm.runInNewContext(out,{exports:mod.exports,module:mod,Math,JSON,Set,Map,Object,Array,Number,String,Symbol,Promise,Error,Float32Array,Uint32Array,Uint16Array,Int32Array,Uint8Array,ArrayBuffer,DataView,console,localStorage,document,Image,window:undefined,navigator:undefined,queueMicrotask,setTimeout,clearTimeout,process:{env:{NODE_ENV:'production'}},
  require:id=>{
   if(id.startsWith('three/examples/'))return load(path.join(root,'node_modules',id));
   if(!id.startsWith('.')&&!id.startsWith('@/'))return require(id);
   const base=id.startsWith('@/')?path.join(root,id.slice(2)):path.resolve(path.dirname(file),id);
   for(const f of [base,base+'.ts',base+'.tsx',base+'.js',path.join(base,'index.ts')])if(fs.existsSync(f)&&fs.statSync(f).isFile())return load(f);
   throw new Error('Cannot resolve '+id+' from '+file);}});
 return mod.exports;
}
const C=load(path.join(root,'lib/town/vendingCatalog.ts'));
const {STORE_ITEMS}=load(path.join(root,'lib/town/store.ts'));
const {VENUES,STORE_DOOR,ARCADE_DOOR,COACHES_DOOR,parkingSurfaceHeight}=load(path.join(root,'lib/town/venues.ts'));
const {onIsland}=load(path.join(root,'lib/town/shoreline.ts'));
// Nov 26 2026 (elevation ships ON): a ground-level machine stands on the raised ground under it (vendingCatalog.ts onGround; elevation.ts groundLift is 0 with ?elev=0 and everywhere on the flat).
const GL=load(path.join(root,'lib/town/elevation.ts')).groundLift;
const {isOnCayLand}=load(path.join(root,'lib/town/coralCay.ts'));
const {standsOnCay,cayVendingSpots,summitSnackSpot,standsOnSummit}=load(path.join(root,'lib/town/vendingPlaces.ts'));
const {PLAYER_BOOKS}=load(path.join(root,'lib/books/catalog.ts'));
const {onSummitIsle,summitGround,SUMMIT_LANDMARKS}=load(path.join(root,'lib/town/summitIsle.ts'));
/** Sep 29 2026: four book machines (North Beach, causeway, two on Coral Cay), each selling one new pop-up book. */
const BOOK_MACHINES=['northbeach','causeway','cayplaza','sharks'],CAY_MACHINES=['causeway','cayplaza','sharks','caykonbini'];
/** Oct 12 2026: Summit Isle's little kiosk, on its own island. */
const SUMMIT_MACHINES=['summit'];
/** Sep 29 2026: the Coral Cay Konbini's machine sells the regular rows only (Island Square's Konbini keeps its specials).
 *  Oct 12 2026: Summit Isle's kiosk does too (a small trailside stand, not a sixth "home" shop). */
const REGULAR_ONLY=['caykonbini','summit','stadium'];
/** Sep 29 2026: exactly two drink machines (lib/town/drinkMachines.ts), each side by side with its Konbini's machine.
 *  Oct 12 2026: a third, beside Summit Isle's kiosk. */
const DRINK_MACHINES={drinksplaza:'plaza',drinkscay:'caykonbini',drinksummit:'summit',drinkstadium:'stadium'};
/** Nov 23 2026 (Island Line Phase 4): one drink machine on each station platform (no store beside it). */
const STATION_DRINKS=['drinkstnorth','drinkstwest','drinkstsouth','drinkstsummit','drinkstcay'];
const {MYSTERY_PACK_OPTIONS}=load(path.join(root,'lib/arcade/legendPacks.ts'));
const {CUSTOMIZATION_OPTIONS,BALL_COLORS}=load(path.join(root,'lib/town/customization.ts'));

// 1. Catalogue: nineteen machines (eight original + four book machines + the Coral Cay Konbini + two drink machines + Summit
// Isle's kiosk and its drink machine + the DRIP FC Stadium's pair, Nov 13 2026), the same regular rows
// in every shop machine, exclusive specials.
{
 const ALL=C.VENDING_MACHINES;assert.equal(ALL.length,24);assert.equal(new Set(ALL.map(m=>m.id)).size,24);assert.equal(new Set(ALL.map(m=>m.color)).size,24,'each machine has its own colour');
 same(ALL.filter(m=>m.drinks).map(m=>m.id),[...Object.keys(DRINK_MACHINES),...STATION_DRINKS],'four store drink machines + five station ones');
 const M=ALL.filter(m=>!m.drinks);
 const rows=['special','books','packs','ball','scooter','bike','moped','jetpack','costume'];
 const regular=new Set(C.VENDING_ITEMS.map(i=>i.id)),seen=new Map();
 // Nov 21 2026 books (catalog entries after Oshoala): each adds one to its home machine's shelf (option A: six per original
 // machine, five per Sep 29 book machine; the face pages six slots at a time).
 const NOV21=Object.keys(PLAYER_BOOKS).slice(Object.keys(PLAYER_BOOKS).indexOf('oshoala')+1),newAt=id=>NOV21.filter(b=>PLAYER_BOOKS[b].machine===id).length;
 assert(NOV21.length<=20,'at most the twenty Nov 21 books');
 for(const m of M){
  const stock=C.machineStock(m.id);same(stock.map(r=>r.row),rows,m.id+' rows');
  assert.equal(stock.find(r=>r.row==='costume').items.length,24,'23 club costumes and the fox');
  for(const r of stock.slice(2))same(r.items.map(i=>i.id),C.VENDING_ITEMS.filter(i=>i.row===r.row).map(i=>i.id),'regular stock is identical in every machine');
  // Sep 30 2026 ("each machine should have 4 books"): every shop machine sells exactly four pop-up books, its home books first.
  const books=stock[1].items;assert.equal(books.length,4+newAt(m.id),m.id+' sells four books plus its Nov 21 home books');assert(books.length<=6,m.id+' at most six books');assert(books.every(b=>b.kind==='display'&&b.price===100&&b.storyId&&PLAYER_BOOKS[b.storyId].itemId===b.id),m.id+' books are real books at 100');
  const home=Object.keys(PLAYER_BOOKS).filter(b=>PLAYER_BOOKS[b].machine===m.id).map(b=>PLAYER_BOOKS[b].itemId);same(books.slice(0,home.length).map(b=>b.id),home,m.id+' features its home books first');
  assert(stock[0].items.every(i=>i.kind!=='display'),'books sit in the Books row, not Specials');
  if(REGULAR_ONLY.includes(m.id)){assert.equal(m.specials.length,0,m.id+' sells the regular rows only');assert.equal(stock[0].items.length,0,'no specials row items');}
  else if(BOOK_MACHINES.includes(m.id)){assert.equal(m.specials.length,1+newAt(m.id),m.id+' sells its home books as its specials');const book=books[0];assert.equal(book.kind,'display');assert.equal(book.price,100,'same book price as every machine');assert(book.storyId&&PLAYER_BOOKS[book.storyId].machine===m.id&&PLAYER_BOOKS[book.storyId].itemId===book.id,m.id+' sells its matching book');}
  else{assert.equal(m.specials.length,6+newAt(m.id),m.id+' has its ball, pack and home books as exclusive specials');assert.equal(stock[0].items.length,2,'its exclusive ball and pack');assert.equal(books.filter(b=>b.machine===m.id).length,4+newAt(m.id),'four home books plus the Nov 21 ones');}
  for(const id of m.specials){assert(!regular.has(id),id+' is not in the regular rows');assert(!seen.has(id),id+' is sold at one machine only');seen.set(id,m.id);const item=C.vendingItem(id);assert.equal(item.machine,m.id);assert(item.blurb.length>40,id+' teaches something');}
  assert(m.lesson.length>20);
 }
 {const sold=new Set(M.flatMap(m=>C.machineStock(m.id)[1].items.map(i=>i.id))),all=Object.keys(PLAYER_BOOKS).filter(b=>PLAYER_BOOKS[b].machine).map(b=>PLAYER_BOOKS[b].itemId);
  same([...sold].sort(),[...all].sort(),'every sellable book is on sale somewhere (the starter book is free), and nothing else');assert.equal(all.length,36+NOV21.length);
  assert.equal(C.VENDING_SPECIALS.filter(i=>i.kind==='display').length,36+NOV21.length,'one item per book: the own-everything total is unchanged');
  assert(M.flatMap(m=>C.machineStock(m.id)[1].items.map(i=>i.id)).length>sold.size,'some books are sold at more than one machine');}
 for(const item of [...C.VENDING_ITEMS,...C.VENDING_SPECIALS]){assert(Number.isInteger(item.price)&&item.price>0,item.id+' price');assert(item.blurb.length>10,item.id+' blurb');}
 // Balls, rides and costumes keep their store learning copy; specials are all eight new balls plus eight themed packs.
 for(const s of STORE_ITEMS){const v=C.vendingItem(s.id);assert(v,s.id+' is sold');if(v.row!=='special')assert.equal(v.blurb,s.description,s.id+' keeps its learning blurb');}
 const specialBalls=CUSTOMIZATION_OPTIONS.ball.filter(o=>C.vendingItem('ball:'+o.id)?.row==='special');assert.equal(specialBalls.length,8);for(const o of specialBalls)assert(BALL_COLORS[o.id],'special ball colour '+o.id);
 for(const p of C.VENDING_SPECIALS.filter(i=>i.kind==='pack')){assert.equal(p.pack.size,3);assert.equal(p.price,MYSTERY_PACK_OPTIONS.find(o=>o.size===3).price,'themed packs keep the wallet price');assert(p.pack.legends.length>=2&&p.pack.regular.length>=2,p.id+' draws from the roster');assert(!p.pack.regular.some(n=>p.pack.legends.includes(n)));}
 for(const o of MYSTERY_PACK_OPTIONS)assert.equal(C.vendingItem('pack:'+o.size).price,o.price,'mystery packs keep the arcade prices');
 assert.equal(C.vendingItemFor('packs:legend'),'pack:3');assert.equal(C.vendingItemFor('costume:matchday-fox'),'costume:matchday-fox');assert.equal(C.vendingItemFor('ball:frost'),'ball:frost');
 assert.equal(C.nearestVendingMachine(103,-48).id,'plaza','arriving from the arcade opens the Island Square machine');
 for(const [id,beside] of Object.entries(DRINK_MACHINES)){const b=M.find(m=>m.id===beside);assert.equal(C.nearestVendingMachine(b.x+2,b.z+1).id,beside,'old Store links never open a drink machine ('+id+')');}
}
// 2. Placement: on the island, off every pitch (the rooftop one on the garage roof), clear of doors, spread out, facing the camera.
{
 const M=C.VENDING_MACHINES;
 for(const m of M){
  if(DRINK_MACHINES[m.id])continue;// checked in 2b
  if(STATION_DRINKS.includes(m.id)){// Nov 23 2026: placed from its station (trainLayout.ts stationVendingSpot): the platform top, or the ground behind the house
   const TL=load(path.join(root,'lib/town/trainLayout.ts')),sp=TL.stationVendingSpot(load(path.join(root,'lib/town/drinkMachines.ts')).DRINK_MACHINE_INFO[m.id].station);
   same([m.x,m.z,m.yaw,m.y],[sp.x,sp.z,sp.yaw,sp.y],m.id+' placed from its station');assert(m.station,'flagged as a station machine (no shadow caster)');
   assert((Math.sin(m.yaw)*16+Math.cos(m.yaw)*33)/Math.hypot(16,33)>.3,m.id+' glass front reads from the island camera');continue;}
  // Nov 13 2026: the DRIP FC Stadium's machine, against the south stand's back wall under the big screen (tests/gashapon-data.cjs
  // checks the whole row: flush, 12 cm gaps, clear of the posts, stairs, lights and viewers).
  if(m.id==='stadium'){const SS=load(path.join(root,'lib/town/stadiumShops.ts'));same([m.x,m.z,m.yaw],(({x,z,yaw})=>[x,z,yaw])(SS.stadiumVendingSpot()),'stadium placed from its wall anchor');
   assert.equal(m.y,GL(m.x,m.z),'on the stadium terrace');assert.equal(m.y,load(path.join(root,'lib/town/westElevation.ts')).STADIUM_BASE,'level with the bowl');assert(Math.abs(m.z-.559-(SS.STADIUM_SHOP_WALL_Z+.03))<.011,'flush to the wall');assert(onIsland(m.x,m.z),'on the island');
   same(C.machineStock('stadium')[1].items.map(i=>i.id),C.machineStock('caykonbini')[1].items.map(i=>i.id),'the Coral Cay Konbini\'s four books (its glass twin)');continue;}
  if(CAY_MACHINES.includes(m.id)){assert(isOnCayLand(m.x,m.z)&&standsOnCay(m),m.id+' stands on walkable Coral Cay ground (cabinet and walk-up point)');{/* pre-push Nov 26 2026: a rigid cabinet on a grade is seated (elevation.ts propSeat): level, at the footprint's high side less 1 cm, its foot carried down (onSlope); on level ground its centre's height, as before */
   const EL=load(path.join(root,'lib/town/elevation.ts')),Z=load(path.join(root,'lib/town/vendingCatalog.ts')).VENDING_SIZE,s=EL.propSeat(m.x,m.z,Z.w/2,Z.d/2,m.yaw);
   assert.equal(m.y,s.slope?s.hi-EL.SEAT.sink:GL(m.x,m.z),m.id+' on the cay\'s ground, not floating or sunk');assert.equal(!!m.onSlope,s.slope,m.id+': its foot is carried down on a grade');
   if(s.slope)assert(m.y-s.hi>=-.0101&&m.y-s.hi<=0,m.id+': no edge buried more than 1 cm');}
   const s=cayVendingSpots[m.id==='cayplaza'?'cafe':m.id==='caykonbini'?'konbini':m.id]();same([m.x,m.z,m.yaw],[s.x,s.z,s.yaw],m.id+' placed from the Coral Cay anchors');
   assert((Math.sin(m.yaw)*16+Math.cos(m.yaw)*33)/Math.hypot(16,33)>.3,m.id+' glass front reads from the island camera');continue;}
  if(SUMMIT_MACHINES.includes(m.id)){assert(onSummitIsle(m.x,m.z)&&(standsOnSummit(m)||load('lib/town/vendingPlaces.ts').standsAtSummitFence(m)),m.id+' stands on flat, walkable ground outside the Summit 5s fence (Nov 10 2026: or in the line against its east fence)');
   assert.equal(m.y,summitGround(m.x,m.z),m.id+' stands on the summit terrace, not floating or sunk at sea level');
   assert(Math.hypot(m.x-SUMMIT_LANDMARKS.gate.x,m.z-SUMMIT_LANDMARKS.gate.z)<25,m.id+' is near the pitch gate, up on the summit');
   same([m.x,m.z,m.yaw],(({x,z,yaw})=>[x,z,yaw])(summitSnackSpot()),m.id+' placed from the Summit Isle anchors');
   assert((Math.sin(m.yaw)*16+Math.cos(m.yaw)*33)/Math.hypot(16,33)>.3,m.id+' glass front reads from the island camera');continue;}
  assert(onIsland(m.x,m.z),m.id+' on the island');
  const v=VENUES.find(v=>Math.abs(m.x-v.x)<v.width/2+3+1&&Math.abs(m.z-v.z)<v.length/2+3+1);assert(!v,m.id+' off the '+(v&&v.id)+' pitch and runoff');
  assert.equal(m.y,m.id==='market'?17.23:parkingSurfaceHeight(m.x,m.z),m.id+' stands on the ground or its accessible rooftop');
  for(const d of [STORE_DOOR,ARCADE_DOOR,COACHES_DOOR])assert(Math.hypot(m.x-d.x,m.z-d.z)>4,m.id+' does not block a door');
  // Default: faces the island camera. Wall/corner machines (pier, market, clubgrounds) face their walk-up side, but the glass
  // front must still read from the default view (camera sits toward +16,+33).
  if(!['plaza','pier','market','clubgrounds','northbeach',...CAY_MACHINES].includes(m.id))assert(Math.abs(m.yaw-Math.atan2(16,33))<1e-9,m.id+' faces the island camera');
  assert((Math.sin(m.yaw)*16+Math.cos(m.yaw)*33)/Math.hypot(16,33)>.3,m.id+' glass front reads from the island camera');
 }
 // The Coral Cay Konbini's machine belongs under its store canopy (like Island Square's): it keeps 20 m from the café machine.
 for(const a of M)for(const b of M)if(a!==b&&!a.drinks&&!b.drinks)assert(Math.hypot(a.x-b.x,a.z-b.z)>(REGULAR_ONLY.includes(a.id)||REGULAR_ONLY.includes(b.id)?20:35),a.id+' and '+b.id+' are spread out');
 assert.equal(M.find(m=>m.id==='rooftop').y,6,'the futsal machine is on the rooftop court level');
 assert.equal(M.find(m=>m.id==='market').name,'High School Rooftop','the purple machine keeps its stable market ID on the school roof');
}
// 2b. Drink machines (Sep 29 2026): side by side with their store's machine (same facing, a small gap, placed from its spot), on
// walkable ground, clear of the Konbini sliding doors and far from every other machine.
{
 const M=C.VENDING_MACHINES,D=load(path.join(root,'lib/town/drinkMachines.ts')),{KONBINI_DOORS,konbiniDoorNear}=load(path.join(root,'lib/konbini/konbiniDoors.ts'));
 const {VENDING_SCALE}=load(path.join(root,'lib/graphics/vendingMachines.ts'));
 assert(Math.abs(D.CABINET_WIDTH-C.VENDING_SIZE.w*VENDING_SCALE)<1e-9,'placement uses the real cabinet width');
 for(const [id,beside] of Object.entries(DRINK_MACHINES)){
  const m=M.find(x=>x.id===id),b=M.find(x=>x.id===beside);
  same([m.x,m.z,m.yaw],(({x,z,yaw})=>[x,z,yaw])(D.drinkSpotBeside(b)),id+' placed from '+beside+"'s spot");
  assert.equal(m.yaw,b.yaw,id+' faces the same way as its neighbour');assert.equal(m.y,b.y);
  const along=(m.x-b.x)*Math.cos(b.yaw)-(m.z-b.z)*Math.sin(b.yaw),out=(m.x-b.x)*Math.sin(b.yaw)+(m.z-b.z)*Math.cos(b.yaw),gap=Math.abs(along)-D.CABINET_WIDTH;
  assert(gap>.05&&gap<.4&&Math.abs(out)<1e-4/* Nov 10 2026: 1e-4, the summit pair faces east with yaw stored to 4 decimals (1.5708) */,id+' stands side by side with a small gap: '+gap.toFixed(2)+' m');
  for(const o of M)if(o!==m&&o!==b)assert(Math.hypot(o.x-m.x,o.z-m.z)>20,id+' is the only machine near '+beside+' (not '+o.id+')');
  const fx=m.x+Math.sin(m.yaw)*1.5,fz=m.z+Math.cos(m.yaw)*1.5;
  // Summit Isle's kiosk is a small stand, not a full Konbini building, so it has no KONBINI_DOORS entry to check against.
  if(beside==='summit'){assert(onSummitIsle(m.x,m.z)&&onSummitIsle(fx,fz),id+' on Summit Isle');continue;}
  if(beside==='stadium'){assert(onIsland(m.x,m.z)&&onIsland(fx,fz),id+' on the island');continue;}
  const door=KONBINI_DOORS[beside==='plaza'?'main':'cay'];
  assert(Math.abs(m.x-door.x)-D.CABINET_WIDTH/2>2.2,id+' keeps the sliding doors clear');assert(!konbiniDoorNear(beside==='plaza'?'main':'cay',fx,fz),id+"'s walk-up spot is outside the door's Enter zone");
  if(beside==='caykonbini')assert(standsOnCay(m),id+' stands on walkable Coral Cay ground (cabinet and walk-up point)');else assert(onIsland(m.x,m.z)&&onIsland(fx,fz),id+' on the island');
 }
}
// 3. 3D controller: one draw call per machine, shared material, hover glow + Go, zoom in/out, no work when idle.
{
 const T=require('three');
 const {createVendingMachines,VENDING_SCALE}=load(path.join(root,'lib/graphics/vendingMachines.ts'));
 const scene=new T.Scene(),v=createVendingMachines(scene);
 const meshes=[];v.root.traverse(o=>{if(o.isMesh)meshes.push(o);});
 assert.equal(meshes.length,24,'one merged mesh (one draw call) per machine');assert.equal(new Set(meshes.map(m=>m.material)).size,1,'all twenty-four share one material');
 const atlasMaps=new Set(meshes.map(m=>m.material.map));assert.equal(atlasMaps.size,1,'one shared atlas texture, no new textures for the book machines');
 assert(meshes.every(m=>m.frustumCulled&&m.geometry.boundingSphere),'frustum-culled with bounds');{const n=Math.max(...meshes.map(m=>m.geometry.getAttribute('position').count));/* soft sweep 2 (Nov 27 2026): the rounded shell (cabinet arc + chamfered cap and plinth) adds ~480 vertices a machine, 24 machines */assert(n<1300,'low-poly ('+n+' vertices)');}
 assert.equal(v.obstacles.length,24);assert.equal(meshes[0].material.map.image.height,1024,'the atlas did not grow for the drink machines, Summit Isle or the stadium pair');for(const o of v.obstacles)assert(Math.min(o.w,o.d)>1.1&&Math.max(o.w,o.d)>1.68&&o.w<2.4&&o.d<2.4,'collision footprint covers the cabinet');// any yaw (wall machines are square-on)
 // Nov 13 2026 (owner: "the vending machines look dark at night"): the shared material's printed face brightens and the cabinet
 // self-lights with the shared night factor (lib/graphics/machineNightGlow.ts); 0 by day, so the day look is unchanged.
 {const SN=load(path.join(root,'lib/town/stadiumNight.ts')),mat=meshes[0].material,sh={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};mat.onBeforeCompile(sh,null);
  assert.equal(sh.uniforms.uMachineNight,SN.STADIUM_NIGHT,'night glow: the vending material binds the shared night uniform');
  assert(/if\(uMachineNight>0\.\)\{/.test(sh.fragmentShader)&&/gl_FragColor\.rgb\*=1\.\+0\.300\*uMachineNight/.test(sh.fragmentShader)&&/diffuseColor\.rgb\*0\.320\*uMachineNight/.test(sh.fragmentShader),'the printed face brightens and the cabinet glows, scaled by the night factor');
  assert(sh.fragmentShader.indexOf('gl_FragColor.rgb = diffuseColor.rgb')<sh.fragmentShader.indexOf('uMachineNight>0.'),'after the printed-face patch');assert(/vending-printed-face-v1\|vending-night-v1/.test(mat.customProgramCacheKey()),'one program for all machines');
  assert.equal(SN.STADIUM_NIGHT.value,0,'off by day (the night factor is 0 until fieldLighting.ts sees night)');}
 const glow=scene.getObjectByName('vending-selection');assert(glow,'one shared hover glow');
 let glowMeshes=0;glow.traverse(o=>{if(o.isMesh)glowMeshes++;});assert.equal(glowMeshes,3,'single buildingGlow (outline, halo, wash) for all machines');
 const camera=new T.PerspectiveCamera(40,390/844,1,500);const plaza=v.entries.find(e=>e.machine.id==='plaza');
 camera.position.set(plaza.machine.x+18,23,plaza.machine.z+30);camera.lookAt(plaza.machine.x,1,plaza.machine.z);camera.updateMatrixWorld();
 const prompt={hidden:true,dataset:{},style:{}};let placed=0,hovers=0;
 const frame=(o={})=>v.update({now:o.now??0,dt:1/30,reduced:false,hoverRay:o.ray??null,canEnter:o.canEnter??true,flying:false,flightHeight:0,location:o.at??{x:0,z:0},groundY:o.groundY??0,camera,width:390,height:844,hidePrompt:false,prompt,placeUI:()=>{placed++;},setUIHidden:(el,h)=>{el.hidden=h;},onHoverStart:()=>{hovers++;}});
 // Idle: far from every machine, no hover → no target, prompt hidden, glow asleep.
 assert.equal(frame({at:{x:0,z:0},now:5000}),null);assert.equal(prompt.hidden,true);assert.equal(glow.children[0].visible,false,'glow effect hidden when idle');
 // The relocated purple cabinet is reachable at its roof elevation, never from the street below.
 const school=v.entries.find(e=>e.machine.id==='market');
 assert.equal(frame({at:school.front,groundY:17.23,now:5500}),'market');
 assert.equal(frame({at:school.front,groundY:0,now:5550}),null,'roof vending does not target from ground level');
 {const pl=v.entries.find(e=>e.machine.id==='plaza');assert.equal(frame({at:{x:pl.machine.x,z:pl.machine.z},groundY:pl.machine.y+28,now:5560}),null,'Z1 (audit M1): no glow / target from the air (28 m over the machine)');assert.equal(frame({at:pl.front,groundY:pl.machine.y+3,now:5570}),null,'Z1: 3 m up at its front is still the air');}
 // Walking up to the front shows Go and highlights.
 const fx=plaza.front.x,fz=plaza.front.z;assert.equal(frame({at:{x:fx,z:fz},now:6000}),'plaza');assert.equal(prompt.hidden,false);assert.equal(prompt.dataset.vending,'plaza');assert(placed>0);
 for(let i=0;i<20;i++)frame({at:{x:fx,z:fz},now:6000+i*33});assert.equal(glow.children[0].visible,true,'building-style highlight on the machine');
 assert(Math.abs(glow.position.x-plaza.machine.x)<1e-6&&Math.abs(glow.position.z-plaza.machine.z)<1e-6,'glow moved to the targeted machine');
 // Hover: a ray at the cabinet picks it, and plays the scene hover once.
 const ray=new T.Raycaster();ray.set(camera.position.clone(),new T.Vector3(plaza.machine.x,1.4,plaza.machine.z).sub(camera.position).normalize());
 assert.equal(v.pick(ray),'plaza');assert.equal(frame({ray,at:{x:0,z:0},now:7000}),'plaza');frame({ray,at:{x:0,z:0},now:7033});assert.equal(hovers,1,'hover sound once per hover');assert.equal(v.hovered,'plaza');
 // Zoom: ~1 s ease to the glass front, arrival callback once, player hidden mid-way, then back out.
 let arrived=0;v.focus('plaza',()=>{arrived++;});assert.equal(v.zooming,true);
 let steps=0;for(;steps<60&&!arrived;steps++){camera.position.set(plaza.machine.x+18,23,plaza.machine.z+30);camera.lookAt(plaza.machine.x,1,plaza.machine.z);v.applyCamera(camera,1/30,false);}
 assert.equal(arrived,1);assert(steps>=27&&steps<=36,'zoom takes about a second: '+steps+' frames');assert.equal(v.hidesPlayer,true);
 const front=new T.Vector3(),look=new T.Vector3();v.faceView('plaza',camera,front,look);assert(camera.position.distanceTo(front)<1e-6,'camera ends at the face view');
 // Level three-quarter view: show cabinet depth without rolling the control surface.
 {const d=look.clone().sub(front).normalize();assert(d.dot(plaza.dir)< -.9&&d.dot(plaza.dir)> -.96,'shallow three-quarter view reveals cabinet depth');assert(Math.abs(d.y)<1e-9,'level');}
 // The face and visible cabinet side fill the phone; every face corner stays on screen.
 {const c=v.faceNow();assert.equal(c.length,4);const px=c.map(p=>({x:(p.x+1)/2*390,y:(1-p.y)/2*844}));const w=px[1].x-px[0].x,h=px[3].y-px[0].y;
  assert(w>390*.66&&w<=390,'face spans the portrait width: '+w.toFixed(1));assert(Math.abs(px[0].y-px[1].y)>1&&Math.abs(px[0].x-px[3].x)<.5,'level perspective reveals depth without rolling the controls');
  assert(px[0].y>0&&px[3].y<844,'whole face on screen');
  const {VENDING_FACE_LAYOUT:L}=load(path.join(root,'lib/graphics/vendingFaceLayout.ts'));
  const tap=(r,W,H)=>Math.min(r.w*W,Math.max(44,r.h*H));for(const r of [L.prev,L.label,L.next,L.coin,L.tray,...L.slots])assert(tap(r,w,h)>=44,'portrait tap target ≥44px');
  // Landscape phone (844×390): the face alone fills the height, taps still ≥44px.
  const land=new T.PerspectiveCamera(40,844/390,1,500),landLook=new T.Vector3();v.faceView('plaza',land,land.position,landLook,390);land.lookAt(landLook);land.updateMatrixWorld();
  const F=load(path.join(root,'lib/graphics/vendingMachines.ts')).VENDING_FACE;const corner=(x,y)=>new T.Vector3(x,y,F.z).applyMatrix4(plaza.mesh.matrixWorld).project(land);
  const a=corner(F.x0,F.y1),b=corner(F.x1,F.y1),dd=corner(F.x0,F.y0),LW=(b.x-a.x)/2*844,LH=(a.y-dd.y)/2*390;assert(LH>=325&&LH<=390,'landscape face fills the height: '+LH.toFixed(1));
  for(const r of [L.prev,L.label,L.next,L.coin,L.tray,...L.slots])assert(tap(r,LW,LH)>=43.5,'landscape tap target ≥44px: '+JSON.stringify(r)+' '+tap(r,LW,LH).toFixed(1));
  // Layout rects sit inside the face and hit areas never overlap.
  const hits=[L.prev,L.label,L.next,...L.slots,L.led,L.coin,L.tray];for(const r of hits)assert(r.x>=0&&r.y>=0&&r.x+r.w<=1.0001&&r.y+r.h<=1.0001,'inside the face');
  for(const p of hits)for(const q of hits)if(p!==q)assert(p.x+p.w<=q.x+1e-9||q.x+q.w<=p.x+1e-9||p.y+p.h<=q.y+1e-9||q.y+q.h<=p.y+1e-9,'hit areas do not overlap');}
 // watchFace: the face layer hears where the face is on awake zoomed frames only.
 {let calls=0;const off=v.watchFace(()=>{calls++;});v.applyCamera(camera,1/30,false);assert.equal(calls,1);off();v.applyCamera(camera,1/30,false);assert.equal(calls,1,'unsubscribed');}
 // Face registration (user, Sep 30 2026: "the glass is on top on the left, but the right side is on the inside"). The in-use HTML
 // face is drawn over the canvas, so it lines up with the 3D machine only if (a) its CSS matrix maps face pixels exactly where the
 // zoom camera projects the face plane, and (b) no part of the cabinet stands in front of that plane or overlaps its panels (else
 // the angled view shifts the frame over one edge and away from the other).
 {const {VENDING_FACE:F}=load(path.join(root,'lib/graphics/vendingMachines.ts')),{VENDING_FACE_LAYOUT:L,FACE_SIZE,VENDING_BAY}=load(path.join(root,'lib/graphics/vendingFaceLayout.ts'));
  const parse=s=>{const n=s.slice(9,-1).split(',').map(Number);assert.equal(n.length,16);return new T.Matrix4().fromArray(n);};
  for(const [W,H,rect] of [[390,844,{left:0,top:0,width:390,height:844}],[844,390,{left:0,top:0,width:844,height:390}],[1280,800,{left:0,top:0,width:1280,height:800}],[1280,800,{left:40,top:30,width:1200,height:740}]]){
   camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();v.applyCamera(camera,1/30,false);
   const w=300,h=Math.round(w*FACE_SIZE.h/FACE_SIZE.w),M=parse(v.faceCssMatrix(w,h,rect));
   const css=(px,py,pz=0)=>{const q=new T.Vector4(px,py,pz,1).applyMatrix4(M);return {x:q.x/q.w,y:q.y/q.w};};
   const toPx=p=>({x:rect.left+(p.x+1)/2*rect.width,y:rect.top+(1-p.y)/2*rect.height});
   const ndc=v.faceNow().map(toPx);[[0,0],[w,0],[w,h],[0,h]].forEach(([px,py],i)=>{const c=css(px,py);assert(Math.hypot(c.x-ndc[i].x,c.y-ndc[i].y)<1,`${W}x${H} face corner ${i} registers within 1px: ${JSON.stringify(c)} vs ${JSON.stringify(ndc[i])}`);});
   // A product VENDING_BAY.product behind the cabinet front (translateZ in face px) lands where the camera sees that 3D point.
   const k=FACE_SIZE.w/w,u=.3,vv=.4,z=-(VENDING_BAY.product+VENDING_BAY.proud)/k,c=css(u*w,vv*h,z);
   const p=new T.Vector3(F.x0+u*FACE_SIZE.w,F.y1-vv*FACE_SIZE.h,F.z+z*k).applyMatrix4(plaza.mesh.matrixWorld).project(camera),q=toPx(p);
   assert(Math.hypot(c.x-q.x,c.y-q.y)<1,`${W}x${H} depth (translateZ) registers within 1px`);}
  camera.aspect=390/844;camera.updateProjectionMatrix();v.applyCamera(camera,1/30,false);
  // Nothing of the cabinet stands in front of the face plane over the face, and the frame's inner edges clear every panel.
  const inner=Math.min(...[L.glass,L.led,L.coin,L.tray].map(r=>Math.min(r.x,1-r.x-r.w)))*FACE_SIZE.w;
  for(const e of v.entries){const pos=e.geometry.getAttribute('position');let front=0,over=0,flush=0;
   for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),zz=pos.getZ(i);if(y<=F.y0+1e-4||y>=F.y1-1e-4||Math.abs(x)>=F.x1-1e-4)continue;
    if(zz>F.z+1e-5)front++;if(Math.abs(zz-F.z)<1e-5)flush++;}
   // The side trims (the tall frame faces on the face plane) start at the panels' bezel outer edge (.0125 outside the panel edge),
   // so they never reach over the glass, LED, coin panel or tray from the sides.
   for(let i=0;i<pos.count;i+=3){const t=[0,1,2].map(j=>[pos.getX(i+j),pos.getY(i+j),pos.getZ(i+j)]);if(!t.every(p=>Math.abs(p[2]-F.z)<1e-5))continue;
    const ys=t.map(p=>p[1]),xs=t.map(p=>Math.abs(p[0]));if(Math.max(...ys)-Math.min(...ys)<1)continue;
    const outer=F.x1-inner+.0125;if(Math.max(...xs)>outer+.001&&Math.min(...xs)<outer-1e-4)over++;}
   assert.equal(front,0,e.machine.id+': no cabinet part stands in front of the face plane');assert(flush>0,e.machine.id+': the frame (bezels, trims) is flush with the face plane');assert.equal(over,0,e.machine.id+': no frame part overlaps the panels');}}
 assert.equal(frame({at:{x:fx,z:fz},now:9000}),'plaza');assert.equal(prompt.hidden,true,'no Go prompt while zoomed');
 let done=0;v.release(()=>{done++;});for(let i=0;i<40&&!done;i++){camera.position.set(plaza.machine.x+18,23,plaza.machine.z+30);v.applyCamera(camera,1/30,false);}assert.equal(done,1);assert.equal(v.applyCamera(camera,1/30,false),false,'camera free again; idle frames return at once');
 v.focus('plaza',()=>{arrived++;});v.applyCamera(camera,1/30,true);assert.equal(arrived,2,'reduced motion: straight to the front');v.release();v.applyCamera(camera,1/30,true);assert.equal(v.focused,null);
 // Occluders (Sep 30 2026: a bench baked into the Island Square chunk hid the plaza machine's lower cabinet while the HTML tray was
 // drawn over it). One pass at zoom start: a small prop in the way is hidden until release; a big merged mesh low in front (a
 // world chunk) makes the camera rise just enough to see over it; nothing is left between the camera and the face.
 {const pos=new T.Vector3(),look=new T.Vector3(),cam=new T.PerspectiveCamera(40,390/844,1,500);v.faceView('plaza',cam,pos,look);
  const prop=new T.Mesh(new T.BoxGeometry(.5,.5,.5),new T.MeshBasicMaterial());prop.name='test-prop';prop.position.lerpVectors(pos,look,.5);
  const plinth=new T.Vector3(0,.14,.43).applyMatrix4(plaza.mesh.matrixWorld),f=.25,rayY=pos.y+f*(plinth.y-pos.y);
  const wall=new T.Mesh(new T.BoxGeometry(9,1,.3),new T.MeshBasicMaterial());wall.name='test-chunk';wall.position.lerpVectors(pos,plinth,f);wall.position.y=rayY+.05-.5;wall.rotation.y=plaza.machine.yaw;
  scene.add(prop,wall);prop.updateMatrixWorld(true);wall.updateMatrixWorld(true);
  let got=0;v.focus('plaza',()=>{got++;});for(let i=0;i<60&&!got;i++){camera.position.set(plaza.machine.x+18,23,plaza.machine.z+30);v.applyCamera(camera,1/30,false);}
  const view=v.closeUpView();same(view.hidden,['test-prop'],'the small prop in the way is hidden');assert.equal(prop.visible,false);assert.equal(wall.visible,true,'a merged chunk is never hidden');
  assert(view.lift>0&&view.lift<=.5,'the camera rises just enough to see over the low chunk: '+view.lift);same(view.blockers,[],'nothing between the close-up camera and the face');
  {const c=v.faceNow();const px=c.map(p=>({x:(p.x+1)/2*390,y:(1-p.y)/2*844}));assert(px[0].y>0&&px[3].y<844,'the lifted face still fits the screen');}
  v.release();assert.equal(prop.visible,true,'restored on release');for(let i=0;i<40&&v.focused;i++)v.applyCamera(camera,1/30,false);
  // Heat (Sep 30 2026, audit #5): the occluder pass is cached per machine + viewport aspect bucket and reused while the meshes near
  // the wedge are unchanged; a cache hit hides the same props and lifts the same, and is still undone on release and cancel.
  const zoomIn=(aspect=390/844)=>{camera.aspect=aspect;camera.updateProjectionMatrix();let ok=0;v.focus('plaza',()=>{ok++;});for(let i=0;i<60&&!ok;i++){camera.position.set(plaza.machine.x+18,23,plaza.machine.z+30);v.applyCamera(camera,1/30,false);}assert.equal(ok,1);return v.closeUpView();};
  const zoomOut=()=>{v.release();for(let i=0;i<40&&v.focused;i++)v.applyCamera(camera,1/30,false);assert.equal(v.focused,null);};
  let a=zoomIn();assert.equal(a.cached,true,'same scene, same aspect: the earlier pass is reused');same(a.hidden,['test-prop']);assert.equal(prop.visible,false,'a cache hit hides the prop again');same(a.blockers,[],'nothing in the way on a cache hit');
  zoomOut();assert.equal(prop.visible,true,'cache hit restored on release');
  a=zoomIn(390/844+.002);assert.equal(a.cached,true,'a tiny resize inside the aspect bucket reuses the pass');v.cancel();assert.equal(prop.visible,true,'cache hit restored on cancel');
  const land=zoomIn(844/390);assert.equal(land.cached,false,'a rotation/resize to another aspect recomputes');same(land.blockers,[],'landscape: nothing in the way');zoomOut();
  a=zoomIn(844/390);assert.equal(a.cached,true,'the landscape pass is cached too');zoomOut();
  a=zoomIn();assert.equal(a.cached,true,'both aspects stay cached');zoomOut();
  // Invalidation: a prop that moves, or a mesh that leaves the scene, recomputes.
  prop.position.y+=40;prop.updateMatrixWorld(true);a=zoomIn();assert.equal(a.cached,false,'a moved prop invalidates the pass');same(a.hidden,[],'the moved prop is no longer in the way');assert.equal(prop.visible,true);zoomOut();
  scene.remove(prop,wall);a=zoomIn();assert.equal(a.cached,false,'removed meshes invalidate the pass');assert.equal(a.lift,0,'without the low chunk the camera stays level');zoomOut();
  camera.aspect=390/844;camera.updateProjectionMatrix();}
 v.dispose();assert.equal(scene.children.length,0,'dispose removes everything');
 // Heat (Sep 30 2026, audit #7): the painted close-up face is kept after the zoom-out (LRU of at most 3 machine faces; a pair counts
 // 2) and reused by a repeat zoom without painting; stock/page, coins and the face size are part of its key.
 {let view={width:390,height:844,dpr:3},coins=7;const w=load(path.join(root,'lib/graphics/vendingMachines.ts')).createVendingMachines(new T.Scene(),{viewport:()=>view,coins:()=>coins});
  const zoom=id=>{w.focus(id,()=>{});const s={...w.lastHiRes};w.cancel();return s;};
  let s=zoom('plaza');assert.equal(s.cached,false,'first zoom paints the pair');assert.equal(s.cachedMachines,2);
  s=zoom('plaza');assert.equal(s.cached,true,'repeat zoom reuses the painted face');
  s=zoom('drinksplaza');assert.equal(s.cached,false,'the pair in the other order is its own face');assert.equal(s.cachedMachines,2,'LRU: the older pair made room (at most 3 machine faces)');
  s=zoom('causeway');assert.equal(s.cached,false);assert.equal(s.cachedMachines,3);
  s=zoom('rooftop');assert.equal(s.cached,false);assert.equal(s.cachedMachines,2,'LRU: the oldest (the drink pair) was dropped');
  s=zoom('causeway');assert.equal(s.cached,true,'a recent machine is still cached');
  coins=8;s=zoom('causeway');assert.equal(s.cached,false,'a new coin balance repaints');s=zoom('causeway');assert.equal(s.cached,true);
  view={width:844,height:390,dpr:3};s=zoom('causeway');assert.equal(s.cached,false,'a new face size repaints');
  w.dispose();assert.equal(w.lastHiRes.cachedMachines,0,'dispose frees the cached faces');}
}
// 3b. Ball pictures (Sep 29 2026): every ball item, regular and special, shows a baked picture of the real in-game ball
// (public/vending/products/ball-<style>.png, scripts/capture-vending-products.cjs; packed into one atlas since Oct 7), keyed by ball, not machine, so a ball looks
// the same on every machine and matches the walking ball; the shop snapshots add the walking ball's patches too.
{
 const T=require('three');
 const {BAKED_BALL_PICTURES,vendingBallPicture}=load(path.join(root,'lib/graphics/vendingProductArt.ts'));
 const balls=[...C.VENDING_ITEMS,...C.VENDING_SPECIALS].filter(i=>i.storeItem?.category==='ball');
 same(balls.map(i=>i.id).sort(),CUSTOMIZATION_OPTIONS.ball.map(o=>'ball:'+o.id).sort(),'every ball style is sold');
 // Oct 7 2026: the pictures ship as one lossless WebP atlas (scripts/pack-vending-atlas.py, lib/graphics/vendingBallAtlas.json);
 // the ball-<style>.png files stay as its sources. Each ball is an atlas cell with the PNG's exact size.
 const atlas=JSON.parse(read('lib/graphics/vendingBallAtlas.json'));assert.match(atlas.src,/^\/vending\/products\/balls-[0-9a-f]{12}\.webp$/,'one content-named atlas');
 for(const item of balls){const sp=vendingBallPicture(item.id),style=item.id.slice(5);assert.ok(sp,item.id+' has a baked picture');assert.equal(sp.src,atlas.src,item.id+' is drawn from the atlas');
  const file=path.join(root,'public/vending/products',`ball-${style}.png`),png=fs.readFileSync(file);assert.equal(png.toString('latin1',1,4),'PNG',file+' (source) is a PNG');
  const w=png.readUInt32BE(16),h=png.readUInt32BE(20);const D=w-4;assert(w>=64&&w<=128&&h===w+Math.round(D*.14),style+' is a small ball picture framed as diameter+4 wide with a contact-shadow strip below ('+w+'×'+h+')');assert(png.length<20000,style+' stays small');
  assert.deepEqual([sp.w,sp.h],[w,h],style+': the atlas cell is the picture\'s exact size');assert(sp.x>=2&&sp.y>=2&&sp.x+sp.w<=atlas.w-2&&sp.y+sp.h<=atlas.h-2,style+': cell inside the atlas with its gutter');}
 assert.equal(BAKED_BALL_PICTURES.length,balls.length,'no stale pictures listed');assert.equal(vendingBallPicture('ball:nope'),null,'unknown balls draw instead of 404ing');
 for(const f of fs.readdirSync(path.join(root,'public/vending/products')))assert(/^(pack|ball-[a-z]+)\.png$/.test(f)&&(f==='pack.png'||BAKED_BALL_PICTURES.includes(f.slice(5,-4)))||'/vending/products/'+f===atlas.src,'no per-machine or stale product photos: '+f);
 // The world atlas asks for the ball atlas once (every ball on the machines' first pages is a cell of it), and nothing that 404s.
 imageLog.length=0;const v=load(path.join(root,'lib/graphics/vendingMachines.ts')).createVendingMachines(new T.Scene());
 const expected=C.VENDING_MACHINES.filter(m=>!m.drinks).flatMap(m=>C.machineStock(m.id).flatMap(r=>r.items).slice(0,6).filter(i=>i.storeItem?.category==='ball').map(i=>vendingBallPicture(i.id).src));
 same(imageLog.filter(s=>s.includes('/vending/products/')),[atlas.src],'one request for every ball picture on every machine');assert.equal(new Set(imageLog).size,imageLog.length,'every picture is requested once');
 assert(expected.length>=8,'every special ball is on its machine\'s first page');
 for(const src of imageLog)assert(fs.existsSync(path.join(root,'public',src)),src+' exists (no 404)');
 // Sep 30 2026: one atlas texture (no emissive copy); the high-res close-up face only exists while zoomed in a browser.
 {const m=[];v.root.traverse(o=>{if(o.isMesh)m.push(o);});assert.equal(m[0].material.emissiveMap,null,'no full-size emissive copy of the atlas');assert.equal(v.hiRes,null,'no high-res face at rest');}
 v.dispose();
 const vm=read('lib/graphics/vendingMachines.ts');
 assert.match(vm,/HIRES_MAX=2048/,'close-up canvas capped at 2048 px');assert.match(vm,/zoom=null;dropCloseUp\(\)/,'close-up dropped when the zoom-out ends');assert.match(vm,/cancel\(\)\{zoom=null;restoreOccluders\(\);dropCloseUp\(\);\}/,'cancel drops the close-up and shows hidden occluders again');assert.match(vm,/dispose\(\)\{dropCloseUp\(\);/);
 // Sep 30 2026 (real depth, "apply all the angle perspective changes to all the vending machines"): EVERY machine gets the real 3D
 // bay on zoom (its flat front cut away, products standing on the slabs VENDING_BAY.product behind the glass inside their slots,
 // i.e. under the HTML tap areas), and goes back to the flat printed front at distance.
 {const {VENDING_BAY,VENDING_FACE_LAYOUT:FL}=load(path.join(root,'lib/graphics/vendingFaceLayout.ts'));
  const w=load(path.join(root,'lib/graphics/vendingMachines.ts')).createVendingMachines(new T.Scene(),{viewport:()=>({width:1280,height:800,dpr:2}),coins:()=>123});
  same(w.entries.map(e=>e.machine.id),C.VENDING_MACHINES.map(m=>m.id),'every machine is covered');assert.equal(w.entries.length,24);
  const yaws=new Set();
  for(const e of w.entries){const id=e.machine.id,pos=e.geometry.getAttribute('position'),before=Array.from(pos.array);yaws.add(+e.machine.yaw.toFixed(3));
   assert(!w.hasCloseUp(id),id+' shows its flat front at distance');
   w.focus(id,()=>{});assert(w.hasCloseUp(id),id+' gets the real-depth close-up on zoom');
   const [[s0,n0],[s1,n1]]=e.geometry.userData.cut;for(const [s,n] of [[s0,n0],[s1,n1]])for(let i=1;i<n;i++)for(let j=0;j<3;j++)assert.equal(pos.array[(s+i)*3+j],pos.array[s*3+j],id+' flat front cut away');
   const names=[];e.mesh.traverse(o=>{if(o.name==='vending-closeup')names.push(o);});assert.equal(names.length,4,id+': bay, printed panels, products, glass pane');
   const targets=w.closeUpTargets(id),expected=e.machine.drinks?Math.min(6,load(path.join(root,'lib/town/drinkMachines.ts')).drinksAt(id).length):Math.min(6,C.machineStock(id).flatMap(r=>r.items).length);
   assert.equal(targets.length,expected,id+' shows its page-one products');
   for(const t of targets){const r=FL.slots[t.index];assert(t.u>r.x&&t.u<r.x+r.w,id+' product '+t.id+' stands inside its tap area');assert(Math.abs(t.v-(r.y+r.h*VENDING_BAY.shelf))<1e-9,'on the shelf line');assert.equal(t.depth,VENDING_BAY.product,'at the CSS face depth');}
   if(!e.machine.drinks){const page=C.machineStock(id).flatMap(r=>r.items).slice(0,6).map(i=>i.id);same(targets.map(t=>t.id),page,id+' products in tap order');}
   w.cancel();assert(!w.hasCloseUp(id),id+' back to the flat front');same(Array.from(pos.array),before,id+' flat front restored exactly');
   w.entries.forEach(o=>{let n=0;o.mesh.traverse(x=>{if(x.name==='vending-closeup')n++;});assert.equal(n,0,'nothing left on '+o.machine.id);});}
  assert(yaws.size>=4,'every facing is exercised (0, VENDING_YAW, −π/4, the angled Coral Cay spots)');
  // The Konbini + drink pairs zoom as one close-up; the rooftop machine (y 6) works like any other.
  w.focus('plaza',()=>{});same(w.hiRes.machines,['plaza','drinksplaza'],'the pair shares one close-up texture');assert.equal(w.hiRes.drawCalls,8);assert(w.hiRes.width<=2048&&w.hiRes.height<=2048);w.cancel();
  assert.equal(C.vendingMachine('rooftop').y,6);w.focus('rooftop',()=>{});assert(w.hasCloseUp('rooftop'));w.cancel();w.dispose();}
 assert.match(vm,/paintCoin\(c,w,h,atlas\.coins\)/,'the close-up coin panel shows the same coins as the atlas');
 const previews=read('components/StorePreviews.tsx'),town=read('components/Town.tsx');
 assert.match(previews,/new T\.Mesh\(ballAppearance\.geometry,material\)/,'shop snapshots show the walking ball\'s patches (X4: in its one geometry)');assert.match(town,/new T\.Mesh\(ballAppearance\.geometry,ballMaterial\)/,'the walking ball uses the same geometry');
 console.log('PASS vending ball pictures: '+balls.length+' balls, one baked picture each, same on every machine');
}
// 4. Ledger: starters free, one-time "already yours" snapshot, buying with coins, locked items, no re-locking, packs.
{
 const {createVendingLedger,VENDING_STARTERS}=load(path.join(root,'lib/town/vendingLedger.ts'));
 const make=({look=null,balance=100,rides={},costumes={},collection=[],initial=null}={})=>{let saved=initial,packCalls=[];const unlocked={...rides};
  const ledger=createVendingLedger({read:()=>saved,write:v=>{saved=JSON.parse(JSON.stringify(v));},readSavedLook:()=>look,readCollection:()=>collection,arcadeBalance:()=>balance,lock:fn=>Promise.resolve().then(fn),
   buyPack:async p=>{packCalls.push(p);return {ok:true,pack:{id:'p'+packCalls.length}};},now:()=>1,
   rideUnlocked:(c,id)=>id==='classic'||!!unlocked[c+':'+id],costumeEarned:id=>!!costumes[id],allRides:()=>[{category:'scooter',id:'classic'},{category:'scooter',id:'coast'},{category:'scooter',id:'comet'}],allCostumes:()=>['barcelona','arsenal']});
  return {ledger,unlocked,packCalls,saved:()=>saved,setBalance:b=>{balance=b;}};};
 const item=id=>C.vendingItem(id);
 // New player: only starters.
 {const {ledger}=make();for(const s of VENDING_STARTERS)assert(ledger.isOwned(s));assert(!ledger.isOwned('ball:frost'));assert(!ledger.isOwned('scooter:coast'));}
 // Returning player: keeps equipped gear, unlocked rides, earned costumes; later rule changes never re-lock them.
 {const t=make({look:{ball:'solar',scooter:'coast',costume:'arsenal'},rides:{'scooter:coast':true},costumes:{arsenal:true,barcelona:true}});
  assert(t.ledger.isOwned('ball:solar'),'equipped ball kept');assert(t.ledger.isOwned('scooter:coast'),'unlocked ride kept');assert(t.ledger.isOwned('costume:barcelona')&&t.ledger.isOwned('costume:arsenal'),'earned costumes kept');
  delete t.unlocked['scooter:coast'];assert(t.ledger.isOwned('scooter:coast'),'no re-locking');
  const e=t.ledger.enforce({ball:'frost',scooter:'coast',bike:'bmx',moped:'classic',jetpack:'classic',costume:'arsenal'});same([e.ball,e.scooter,e.bike,e.costume],['classic','coast','classic','arsenal'],'unpaid gear falls back to the free starter');}
 // Buying: coins, locked items, owned items free.
 (async()=>{
  const t=make({balance:55});
  const previewTest=make({balance:10000});for(const preview of C.VENDING_SPECIALS.filter(i=>i.kind==='display'&&!i.storyId)){assert.equal((await previewTest.ledger.buy(preview)).ok,false);assert(!previewTest.ledger.isOwned(preview.id));}assert.equal(previewTest.ledger.read().spent,0,'home previews stay unpurchasable while the home feature is hidden');
  let r=await t.ledger.buy(item('scooter:comet'));assert.equal(r.ok,false,'locked ride cannot be bought');assert(!t.ledger.isOwned('scooter:comet'));
  r=await t.ledger.buy(item('costume:barcelona'));assert.equal(r.ok,false,'unearned costume cannot be bought');
  // Books are owned per BOOK (Sep 30 2026): Messi's book is sold at Island Square and at the Coral Cay Konbini under one item id.
  {const b=make({balance:500}),at=(m,id)=>C.machineStock(m)[1].items.find(i=>i.storyId===id);
   const here=at('plaza','messi'),there=at('caykonbini','messi');assert(here&&there&&here===there,'one item for the book at both machines');
   assert.equal((await b.ledger.buy(here)).ok,true);assert.equal(b.ledger.read().spent,100);
   assert.equal((await b.ledger.buy(there)).ok,true);assert.equal(b.ledger.read().spent,100,'never charged twice for the same book at another machine');
   // An existing save that owns 'display:plaza:book' (bought before books were shared) still owns it, and it shows as owned at
   // every machine that sells it: the ids did not change, so no migration is needed.
   const old=make({balance:0,initial:b.saved()});assert(old.ledger.isOwned('display:plaza:book'),'old save keeps the plaza book');
   for(const m of C.VENDING_MACHINES.filter(m=>!m.drinks))for(const i of C.machineStock(m.id)[1].items)if(i.id==='display:plaza:book')assert(old.ledger.isOwned(i.id),'owned at '+m.id);
   assert.equal(PLAYER_BOOKS.messi.itemId,'display:plaza:book','"Read my book" still maps the item to the Messi story');}
  r=await t.ledger.buy(item('ball:frost'));assert.equal(r.ok,true);assert(t.ledger.isOwned('ball:frost'));assert.equal(t.ledger.read().spent,20);
  r=await t.ledger.buy(item('ball:frost'));assert.equal(r.ok,true);assert.equal(t.ledger.read().spent,20,'owned items are never charged twice');
  r=await t.ledger.buy(item('ball:telstar'));assert.equal(r.ok,true,'specials have no unlock rule');assert.equal(t.ledger.read().spent,55);
  r=await t.ledger.buy(item('ball:sunset'));assert.equal(r.ok,false,'not enough coins');assert(/coins/i.test(r.reason));
  t.unlocked['scooter:comet']=true;t.setBalance(100);r=await t.ledger.buy(item('scooter:comet'));assert.equal(r.ok,true,'unlocked ride costs coins');assert.equal(t.ledger.read().spent,85);
  same(t.saved().spend.map(s=>s.id),['ball:frost','ball:telstar','scooter:comet']);
  // Packs: the wallet's own pack purchase, candidates filtered so nothing already collected can come out.
  const legends=['Pelé','Marta','Mia Hamm'],have=['Pelé'];const p=make({balance:100,collection:have});
  const pack={id:'pack:test',kind:'pack',price:30,label:'t',blurb:'t',row:'packs',pack:{size:3,legends,regular:['A','B','C','Pelé']}};
  r=await p.ledger.buy(pack);assert.equal(r.ok,true);assert.equal(r.packId,'p1');same(p.packCalls[0].legends,['Marta','Mia Hamm']);same(p.packCalls[0].regular,['A','B','C'],'no duplicates offered');assert.equal(p.ledger.read().spent,0,'pack coins are charged by the arcade wallet');
  const sold=make({collection:[...legends,'A','B','C']});r=await sold.ledger.buy(pack);assert.equal(r.ok,false,'sold out rather than a duplicate');assert.equal(sold.packCalls.length,0);
  // Economy pass (28 Sep 2026): a pack stays on sale while its own pool can give ONE new card (the old rule needed two legends,
  // which left the last Icons unobtainable), topping up empty slots with other missing cards and never a duplicate.
  {const one=make({collection:['Marta','Mia Hamm','A','B']});one.ledger;r=await one.ledger.buy(pack);assert.equal(r.ok,true,'one missing legend keeps the pack on sale');same(one.packCalls[0].legends,['Pelé']);same(one.packCalls[0].regular,['C']);}
  {const top=createVendingLedger({read:()=>null,write:()=>{},readSavedLook:()=>null,readCollection:()=>['Pelé','Marta','Mia Hamm','A','B'],arcadeBalance:()=>100,lock:fn=>Promise.resolve().then(fn),buyPack:async p=>{top.calls.push(p);return {ok:true,pack:{id:'t'}};},now:()=>1,allCards:()=>['Pelé','Marta','Mia Hamm','A','B','C','D','E']});top.calls=[];
   const f=top.packFreshness(pack.pack);assert.equal(f.available,true);same(f.legends,[]);same(f.regular,['C']);same(f.extra,['D','E'],'other missing cards top up the empty slots');}
  // Light Icon gate: Icons leave every slot except the guaranteed mental-strength legend until the tier gate opens.
  {const gate={open:false},ledger=createVendingLedger({read:()=>null,write:()=>{},readSavedLook:()=>null,readCollection:()=>[],arcadeBalance:()=>100,lock:fn=>Promise.resolve().then(fn),buyPack:async()=>({ok:true,pack:{id:'g'}}),now:()=>1,
    iconsOpen:()=>gate.open,tierOf:n=>['Pelé','Lionel Messi','Zinedine Zidane'].includes(n)?'icon':'regular',allCards:()=>['Pelé','Lionel Messi','Zinedine Zidane','A','B']});
   const mystery={size:3,legends:['Pelé'],regular:['Lionel Messi','A']},themedPack={size:3,legends:['Zinedine Zidane','B'],regular:['Lionel Messi','A']};
   let f=ledger.packFreshness(mystery);same(f.legends,['Pelé'],'mental-strength legend slot stays');same(f.regular,['A'],'Icons filtered from the regular slots');assert(!f.extra.includes('Lionel Messi'));
   f=ledger.packFreshness(themedPack);same(f.legends,['B'],'an Icon all-time great waits for the gate in themed packs');
   gate.open=true;f=ledger.packFreshness(mystery);same(f.regular,['Lionel Messi','A'],'gate open: Icons can come out of packs');}
  // Three packs a day: "This machine restocks at midnight."
  {let today=3;const ledger=createVendingLedger({read:()=>null,write:()=>{},readSavedLook:()=>null,readCollection:()=>[],arcadeBalance:()=>500,lock:fn=>Promise.resolve().then(fn),buyPack:async()=>({ok:true,pack:{id:'x'}}),now:()=>1,packsToday:()=>today});
   const f=ledger.packFreshness(pack.pack);assert.equal(f.available,false);assert.equal(f.restock,true);r=await ledger.buy(pack);assert.equal(r.ok,false);assert.equal(r.reason,'This machine restocks at midnight.');today=2;assert.equal(ledger.packFreshness(pack.pack).available,true);}
  const poor=make({balance:20});r=await poor.ledger.buy(pack);assert.equal(r.ok,false);assert.equal(poor.packCalls.length,0,'balance checked before the wallet is asked');
  const spent=make({balance:40});await spent.ledger.buy(item('ball:frost'));r=await spent.ledger.buy(pack);assert.equal(r.ok,false,'vending spend counts against pack coins');
  sourceChecks();
 })().catch(e=>{console.error(e);process.exit(1);});
}
// 5. The Store is gone: entry points redirect to the nearest machine; no odds in the vending UI.
function sourceChecks(){
 const town=read('components/Town.tsx'),controller=read('components/VendingMachine.tsx'),face=read('components/VendingFace.tsx'),ui=controller+face;
 assert(!fs.existsSync(path.join(root,'components/IslandStore.tsx')),'IslandStore dialog retired');
 assert(!/IslandStore['"]/.test(town)&&!/data-store-enter/.test(town),'no Store dialog or Enter prompt');
 assert(!/kind:'store'/.test(town)&&!/\['store',nearStore/.test(town),'the Store building is no longer highlighted or enterable');
 assert.match(town,/data-vending-go[\s\S]{0,300}?>Go<\/button>/,'Go prompt');
 assert.match(town,/const machine=vending\.pick\(characterRay\);if\(machine\)/,'tap on a machine opens it (touch works like buildings)');
 assert.match(town,/camera\.lookAt\(lookAt\);[^\n]*\n(?:(?![^\n]*applyCamera)[^\n]*\n){0,16}?\s*if\(!learningFormat\.current\)\{?vending\.applyCamera\(camera,dt,reduced\)/,'zoom blends after the follow camera (and after the tunnel chase camera)');// {0,16}: the tunnel entry fix (Nov 28) put a 5-line comment + the follow-camera keep-aside in the chase block
 assert.match(town,/const openStore=\(itemId\?:string\)=>openVending\(undefined,itemId\)/,'old Store links open the nearest machine');
 assert.match(town,/const store=url\.searchParams\.get\('store'\);if\(store===null\)return;[\s\S]{0,180}openStore\(/,'?store= URLs redirect to the nearest machine');
 assert.match(town,/enforceVendingOwnership\(enforceRideUnlocks\(/,'only owned gear can be worn');
 assert.match(town,/<VendingMachine machineId=\{vendingId\}[^\n]*machines=\{getVendingMachines\}/,'the machine face follows the 3D zoom camera');
 // In-world machine, not a modal (user, Sep 27 2026): no dialog; the face is pinned onto the machine; minimal HUD; island asleep.
 assert(!/<dialog|showModal|role="dialog"/.test(ui),'no dialog or modal: buying happens on the machine face');
 assert.match(controller,/<VendingFace ref=\{faceEl\}/);assert.match(controller,/watchFace\(/);assert.match(controller,/quadMatrix\(w,h,quad\)/,'face pinned with a matrix3d from the projected corners');
 assert.match(controller,/<DoneButton ref=\{exitButton\}/,'Done (top-right) leaves the machine');assert.doesNotMatch(controller,/label="Back"/);assert.match(controller,/data-vending-coins/,'coin pill');
 assert.match(town,/settingsRef\.current=[^;]*\bstoreOpen\b/,'the island sleeps while the machine is in use');
 assert.match(town,/<CardOfferHost blocked=\{[^}]*\bstoreOpen\b/,'no card offers while the machine is in use');
 assert.match(town,/v\.focus\(m\.id,\(\)=>setStoreOpen\(true\)\)/,'the face opens once the camera arrives');
 for(const [key,re] of [['Escape',/key==='Escape'/],['arrows',/ArrowRight/],['numbers',/\^\[1-9\]\$/],['Enter',/key==='Enter'/],['walk away',/\['w','a','s','d'\]/]])assert.match(controller,re,'keyboard: '+key);
 // The visual module holds no purchase logic (Astra swaps it: docs/vending-visuals-HANDOFF.md); both renderers share one layout.
 assert(!/vendingWallet|vendingLedger|buyVendingItem|arcadeWallet|equipStoreItem/.test(face),'VendingFace is visuals only');
 assert.match(face,/VENDING_FACE_LAYOUT/);assert.match(read('lib/graphics/vendingMachines.ts'),/VENDING_FACE_LAYOUT/,'the 3D front and the HTML face share one layout');
 // Heat: no looping animation or backdrop blur on the machine; nothing mounted while not in use.
 for(const f of ['components/VendingFace.module.css','components/VendingMachine.module.css']){const css=read(f);assert(!/infinite/.test(css),f+' no looping animation');assert(!/backdrop-filter/.test(css),f+' no backdrop blur');}
 assert.match(controller,/if\(!open\)return null;/,'nothing mounted while not in use');
 assert.match(read('lib/audio/islandSound.ts'),/fi2-vending-cue/,'clink / thunk / pop cues');
 assert(!/\d+\s*%|chance|odds|rarity/i.test(ui),'no odds or rarity numbers in the vending UI');
 assert(!/LegendPackStore/.test(ui),'packs use the wallet flow, not the arcade pack UI with its odds line');
 assert(!/data-machines-found=|>No real money</.test(ui),'requested footer labels removed');assert(!/className=\{styles.only\}/.test(face),'no badges over the product artwork');
 for(const f of ['components/RideUnlockToast.tsx','components/BallHuntLesson.tsx','components/CoinQuest.tsx','lib/town/npcDialogues.ts','lib/town/questModel.ts','lib/town/exploreChecklist.ts','components/IslandTravelMap.tsx'])assert(!/\bthe (Island )?Store\b|Visit the Store|in the Store/.test(read(f)),f+' no longer sends players to the Store');
 lockHintChecks(controller);
 console.log('PASS vending machines: 24 placed machines (5 station drink machines, 8 with exclusive specials, 4 book machines incl. 3 on Coral Cay anchors, the Coral Cay Konbini, Summit Isle\'s kiosk, the DRIP FC Stadium\'s, 4 drink machines beside the Konbini/kiosk/stadium machines), one draw call each, shared glow + Go, ~1 s angled zoom fitting the face (taps ≥44px portrait + landscape), in-world face (no modal, one shared layout, visuals-only module), idle frames free, coin ledger (locked, no re-locking, no duplicates), Store entry points redirected');
}

// 6. Locked hints on the LED (Sep 30 2026, E2E audit: a page where every item said LOCKED gave no hint). The copy comes from the
// unlock rules (rideUnlockHint / costumeUnlockHint), and the LED shows it for a locked armed item or a page with nothing to buy.
function lockHintChecks(controller){
 const R=load(path.join(root,'lib/town/rideUnlocks.ts')),Q=load(path.join(root,'lib/town/coinQuest.ts'));
 same(R.rideUnlockHint('jetpack','helicopter',0,4),{text:'Finish 1 more path to unlock',short:'Finish 1 more path',need:1},'second ride: one path');
 same(R.rideUnlockHint('jetpack','mini-plane',1,4),{text:'Finish 2 more paths to unlock',short:'Finish 2 more paths',need:2},'counts the paths still to go');
 assert.equal(R.rideUnlockHint('jetpack','ironman',1,4).need,3,'final ride needs every path');
 const balls=n=>({version:5,rewardUnlocked:false,revealed:[],collected:Array.from({length:n},(_,i)=>'b'+i),hint:null,celebrated:false});
 const first=Q.COSTUME_UNLOCK_ORDER[0],need=Q.costumeUnlockBalls(first);
 same(Q.costumeUnlockHint(balls(need-1),first),{text:'Find 1 more hidden ball to unlock',short:'Find 1 more ball',need:1});
 same(Q.costumeUnlockHint(balls(0),first),{text:`Find ${need} more hidden balls to unlock`,short:`Find ${need} more balls`,need});
 const lock=h=>({kind:'locked',note:h.text,short:h.short,need:h.need});
 const path1=lock(R.rideUnlockHint('jetpack','helicopter',0,4)),path3=lock(R.rideUnlockHint('jetpack','ironman',1,4)),ball4=lock(Q.costumeUnlockHint(balls(need-4),first));
 // Armed + locked: "Locked: …" on the LED (one short line), the item and how to unlock below; armed + buyable: no lock message.
 same(C.vendingLockLed({label:'Helicopter',status:path1},[]),{msg:'Locked: finish 1 more path',sub:'Helicopter. Any path counts: tap Paths.',tone:'warn'});
 same(C.vendingLockLed({label:'Fox',status:ball4},[]),{msg:'Locked: find 4 more balls',sub:'Fox. Hunt for hidden balls!',tone:'warn'});
 assert.equal(C.vendingLockLed({label:'Frost',status:{kind:'buy',note:'20 coins'}},[path1]),null,'a buyable armed item keeps its price line');
 // Nothing armed: a page with locked items and nothing to buy (owned/equipped ones aside) names the nearest unlock.
 const page=[path3,path1,ball4,{kind:'equipped',note:'Equipped'}];
 same(C.vendingLockLed(null,page),{msg:'Locked: finish 1 more path',sub:'Nothing to buy yet. Any path counts: tap Paths.',tone:'warn'});
 assert.equal(C.vendingLockLed(null,[...page,{kind:'buy',note:'20 coins'}]),null,'a page with something to buy keeps the greeting');
 assert.equal(C.vendingLockLed(null,[...page,{kind:'short',note:'Need 5 more coins'}]),null,'… or something to save up for');
 assert.equal(C.vendingLockLed(null,[{kind:'owned',note:'Yours'}]),null,'nothing locked, no hint');assert.equal(C.vendingLockLed(null,[]),null);
 for(const h of [R.rideUnlockHint('jetpack','ironman',0,4),Q.costumeUnlockHint(balls(0),Q.COIN_REWARD_ID)]){const v=C.vendingLockLed(null,[lock(h)]);assert(v.msg.length<=28,'one LED line (≤ 28 characters): '+v.msg);assert(v.sub.length<=48,'one sub line on desktop (≤ 48): '+v.sub);}
 // Wired: the controller's LED falls back to the lock hint, and a press on a locked item uses it too; notes come from the rules.
 assert.match(controller,/const lockLed=vendingLockLed\(armed&&armedStatus\?\{label:armed\.label,status:armedStatus\}:null,page\.map\(status\)\);\s*const ledView=led\?\?lockLed\?\?/);
 assert.match(controller,/setLed\(vendingLockLed\(\{label:item\.label,status:s\},\[\]\)/);
 assert.match(controller,/rideUnlockHint\(s\.category,s\.option\.id,rides\.finished,rides\.total\)/);assert.match(controller,/costumeUnlockHint\(coins,id\)/);
 // The camera on a machine hides NPC name tags (the clipped "…LK" tag of the E2E audit).
 assert.match(read('components/Town.tsx'),/hoveredNpcId,camera,\(rideRef\.current==='jetpack'&&overLand\(flight\.height\)>1\.2\)\|\|vending\.focused!==null(\|\|emoteCam\.active)?(\|\|keepUpBusy\.current)?(\|\|liveJoin\.joined)?[^;]*\)/);
 assert.match(read('lib/graphics/islandNpcs.ts'),/if\(show&&\(hideTags\|\|/);
}
// Oct 1 2026 (user): tapping the coin slot never buys; it shows a fading how-to in the tray. Only the item's button buys.
{const fs=require('node:fs'),assert=require('node:assert/strict');
 for(const f of ['components/VendingMachine.tsx','components/DrinkMachine.tsx']){const s=fs.readFileSync(f,'utf8'),i=s.indexOf(' function coinSlot(){'),body=s.slice(i,s.indexOf('\n }\n',i));
  assert(i>0&&!/act\(|purchase\(/.test(body)&&/showTrayNote\(/.test(body),f+': the coin slot only shows the tray how-to');assert(!/tap the coin slot/.test(s),f+': no LED copy points at the coin slot');}
 const face=fs.readFileSync('components/VendingFace.tsx','utf8');assert(/data-tray-note/.test(face),'the tray renders the how-to note');
 console.log('vending: coin slot shows how-to, never buys');}

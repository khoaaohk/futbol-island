// Comic look inside the stadium bowl (Nov 29 2026, coverage audit batch F rows 6 and 24): lib/town/stadiumComic.ts (the seats kit with
// lettering, the bowl's dressing, the roof trusses, the screen's frame) and the crowd's variety (lib/town/stadiumCrowd.ts).
// 1. Look off: the switch reads off in Node, the crowd's seats and flags are the shipped ones, the shipped files hold no comic code.
// 2. The kits in Node: valid painted geometry, every seat painted exactly once, the lettering is in the seating, what the brief asks
//    for is placed, nothing crosses the screen's two faces or a sponsor board's face, wording is ours.
// 3. The island built twice (?look=comic and ?look=comic&stadium=0): the same obstacles and walk surfaces (no collider moves), no new
//    drawn mesh (0 draws), a triangle ceiling, the two kits out of the shadow pass and in the stadium's own paint batches.
// 4. Source rules: no material / texture / light / per-frame work in the dressing; one instanced crowd draw; the screen content,
//    the sponsors and the media files are not touched.
// usage: node tests/comic-stadium.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 // The crowd module in its own small sandbox (tests/stadium-crowd-life.cjs's loader: no window.location, so the look reads off).
 const crowdModule=async()=>{const vm=require('node:vm'),ts=require('typescript'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'),cache=new Map();
  const context=vm.createContext({console,Math,Set,Map,performance,Date,URLSearchParams,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,window:{addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:false})},requestAnimationFrame:()=>1,setTimeout:()=>1,setInterval:()=>1,localStorage:{getItem:()=>null,setItem(){}},document:{createElement:()=>({width:0,height:0,getContext:()=>new Proxy({},{get:()=>()=>({width:0,addColorStop(){}})})})}});
  const load=name=>{const file=path.resolve(base,name);if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
   vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,id=>id==='react'?{useSyncExternalStore:(_s,get)=>get()}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.endsWith('.json')?require(path.resolve(path.dirname(file),id)):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):req(id));cache.set(file,mod.exports);return mod.exports;};
  return load('lib/town/stadiumCrowd.ts');};
 const bowl={};
 const load=async search=>{const found={};const w=await loadIslandWorld(base,{search,onStep:(scene)=>{scene.traverse(o=>{const k=o.userData&&o.userData.comicBowl;if(k&&!found[k])found[k]={tris:o.geometry.getAttribute('position').count/3,cast:o.castShadow,paint:o.userData.stadiumPaint,noShadow:o.userData.paintNoShadow,dress:o.userData.comicDress,tint:o.userData.vertexTint.length===o.geometry.getAttribute('position').count*3};});}});
  let meshes=0,tris=0;w.scene.traverse(o=>{if(o.isMesh&&o.geometry){meshes++;const g=o.geometry;tris+=(g.index?g.index.count:g.getAttribute('position').count)/3*(o.isInstancedMesh?o.count:1);}});
  return {w,found,meshes,tris};};
 const on=await load('?look=comic'),off=await load('?look=comic&stadium=0');
 const {L}=on.w,C=L('lib/town/stadiumComic.ts'),S=L('lib/town/stadiumSeats.ts'),K=await crowdModule(),Y=L('lib/town/westParkLayout.ts');
 // 1. look off (a fresh Node load has no ?look=comic)
 {const plain=await loadIslandWorld(base,{}).catch(()=>null);if(plain){const C0=plain.L('lib/town/stadiumComic.ts');assert.equal(C0.stadiumComicOn(),false,'off without ?look=comic');}
  assert.equal(C.stadiumComicOn(),true,'on with ?look=comic');assert.equal(off.w.L('lib/town/stadiumComic.ts').stadiumComicOn(),false,'&stadium=0 = the bowl as shipped');
  assert.deepEqual(off.found,{},'stadium=0: no comic kit in the bowl');
  const shipped=K.crowdSeats(),teams=new Set(S.STANDS.flatMap(s=>s.team));assert.ok(shipped.every(f=>f.size===undefined),'shipped fans: no size');assert.ok(shipped.filter(f=>teams.has(f.colour)).length>shipped.length*.85,'shipped fans wear the stands\' team colours');
  assert.ok(K.standFlagSpots(8).every(f=>S.STANDS.some(s=>s.team.join()===f.team.join())),'shipped flags fly the stands\' colours');}
 // 2. the kits
 const d=C.dressStadiumBowl(),cy=S.SCREEN.y-L('lib/town/westElevation.ts').STADIUM_BASE;
 for(const [name,k,max] of [['seats',d.seats,34000],['dress',d.dress,22000]]){const P=k.geometry.getAttribute('position');assert.equal(k.tint.length,P.count*3,name+': one tint per vertex');assert.ok(k.geometry.getAttribute('normal'));assert.ok(!k.geometry.getAttribute('uv'));
  for(let i=0;i<P.array.length;i++)assert.ok(Number.isFinite(P.array[i]),name+': finite');assert.ok(k.triangles<=max,`${name}: ${k.triangles} triangles > ${max}`);
  for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i);assert.ok(Math.abs(x)<66&&Math.abs(z)<84&&y>-.2&&y<33,`${name}: a vertex outside the bowl (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
   if(name==='dress'){assert.ok(!(Math.abs(x)<S.SCREEN.w/2+.4&&Math.abs(y-cy)<S.SCREEN.h/2+.4&&Math.abs(z-S.SCREEN.z)<4),'nothing over either face of the screen');}}}
 // seats: each seat in exactly one run; one back top per seat; the lettering is there
 {let seats=0,cream=0;for(const s of S.STANDS)for(let i=0;i<S.ROWS;i++)S.standSpans(s).seats.forEach(([a0,a1],k)=>{const r=C.seatRuns(s,i,a0,a1,k);let at=0;for(const [f,l,c] of r.runs){assert.equal(f,at);at=l+1;assert.match(c,/^#[0-9a-f]{6}$/);if(c===C.BOWL_PAINT.cream)cream+=l-f+1;}assert.equal(at,r.n);assert.equal(r.n,S.spanSeats(a0,a1).n);seats+=r.n;});
  assert.equal(seats,S.seatCount(),'every seat painted once');assert.ok(cream>500&&cream<seats*.4,`lettering in the seating (${cream} cream seats)`);
  const paints=new Set();for(const s of S.STANDS)for(let i=0;i<S.ROWS;i++)for(let a=s.from;a<s.to;a+=.6)paints.add(C.seatColour(s,i,a,0));assert.ok(paints.size<=5,'one main family + cream + gold');
  assert.equal(C.textColumns('DRIP FC').length,6*5+5+2-1+1,'DRIP FC as pixel columns');for(const w of Object.values(C.SEAT_WORDS).flat())for(const ch of w.text)assert.ok(C.FONT[ch],'a glyph for '+ch);}
 {const aisles=S.STANDS.reduce((n,s)=>n+s.aisles.length,0),stairs=S.STANDS.reduce((n,s)=>n+s.stairs.length,0),p=d.placed;
  assert.equal(p.nosing,aisles*S.ROWS*2);assert.equal(p.rowNumber,aisles*S.ROWS);assert.equal(p.blockSign,aisles-1,'a sign per block, but none under the screen');assert.equal(p.blockFloor,aisles);assert.equal(p.exitPortal,stairs);assert.equal(p.endName,8);assert.equal(p.boardCap,16);
  assert.equal(p.dugoutSeat,12);assert.equal(p.dugoutFascia,2);assert.equal(p.tunnel,1);assert.equal(p.mastDress,4);assert.equal(p.screenFrame,1);assert.equal(p.speaker,2);assert.equal(p.standBoard,1);assert.ok(p.banner>=10,'fan banners on the rails');assert.ok(p.railRun>=10);
  assert.ok(aisles<=C.BLOCK_LETTERS.length,'a letter per block');
  // sponsor boards: nothing in front of a face
  const P=d.dress.geometry.getAttribute('position');for(const b of S.stadiumSponsorLayout([]).boards){const fx=Math.sin(b.yaw),fz=Math.cos(b.yaw);for(let i=0;i<P.count;i++){const dx=P.getX(i)-b.x,dz=P.getZ(i)-b.z,f=dx*fx+dz*fz,t=Math.abs(-dx*fz+dz*fx);
   if(t<b.w/2&&f>-.01&&f<1.2)assert.ok(P.getY(i)>=b.h-.001,'dressing in front of a sponsor board');}}
  const words=JSON.stringify([C.STAND_NAMES,C.FAN_BANNERS,C.SEAT_WORDS]).toLowerCase();for(const banned of ['nike','adidas','puma','fifa','uefa','messi','ronaldo','madrid','barcelona','united','arsenal','liverpool','chelsea','anfield','wembley','kop'])assert.ok(!words.includes(banned),'our own names: '+banned);
  for(const s of S.STANDS.filter(q=>q.roof))for(const q of C.comicRoofTruss(s))assert.ok(q.y1<=-S.ROOF.thick/2+1e-9&&q.y0>-1.2&&q.d0>S.ROOF.front+1&&q.d1<S.ROOF.back,'trusses hang under the slab, behind the front frame');}
 // crowd variety: families, sizes, the away end
 {const fans=K.crowdSeats(true),plain=K.crowdSeats();assert.equal(fans.length,plain.length,'the same seats are filled');assert.ok(fans.every((f,i)=>f.x===plain[i].x&&f.z===plain[i].z&&f.key===plain[i].key),'the same order');
  const sizes=fans.map(f=>f.size);assert.ok(Math.min(...sizes)>=.74&&Math.max(...sizes)<=1.15&&new Set(sizes.map(v=>v.toFixed(2))).size>20,'heights vary');
  const fam=new Set([...K.COMIC_HOME,...K.COMIC_AWAY]);assert.ok(fans.every(f=>fam.has(f.colour)),'shirts in the two families');assert.ok(fans.some(f=>K.COMIC_AWAY.includes(f.colour)&&f.colour!==C.BOWL_PAINT.cream),'an away end');
  assert.ok(K.standFlagSpots(8,true).every(f=>!S.STANDS.some(s=>s.team.join()===f.team.join())),'flags in the club\'s colours');assert.equal(K.FAN_TRIS,72,'the fan\'s geometry is the shipped one');}
 // 3. the island with and without the bowl's dressing
 {const near=o=>Math.abs(o.x-Y.STADIUM.x)<100&&Math.abs(o.z-Y.STADIUM.z)<110,pick=w=>JSON.stringify([w.world.obstacles.filter(near),(w.world.walkSurfaces||[]).filter(near)]);
  assert.ok(on.w.world.obstacles.filter(near).length>200);assert.equal(pick(on.w),pick(off.w),'colliders and walk surfaces unchanged');assert.equal(on.w.world.obstacles.length,off.w.world.obstacles.length);
  for(const k of ['seats','dress']){const f=on.found[k];assert.ok(f,k+' kit placed');assert.equal(f.cast,false,k+': out of the shadow pass');assert.ok(f.paint&&f.noShadow&&f.dress&&f.tint,k+': painted into the stadium batch');}
  assert.equal(on.meshes,off.meshes,`no new drawn mesh (${on.meshes} vs ${off.meshes})`);bowl.delta=on.tris-off.tris;assert.ok(bowl.delta<=+(process.env.STADIUM_TRI_MAX||15000),`triangles: +${bowl.delta} over the shipped bowl`);}
 // 4. source rules
 const src=read('lib/town/stadiumComic.ts'),world=read('lib/town/stadiumWorld.ts'),crowd=read('lib/town/stadiumCrowd.ts');
 assert.ok(!/from 'three'|new T\.|document\.|Math\.random\(|Date\.now\(|requestAnimationFrame/.test(src),'the dressing: painted quads only (no material, texture, light or DOM), seeded');
 assert.match(src,/if\(!comicOn\(\)\)return false;/);assert.match(src,/get\('stadium'\)!=='0'/);
 /* the kits have a name of their own since 739070cc9 (freed after use); comicBowl is the plain yes / no of the same switch */assert.match(world,/const kits=stadiumComicOn\(\)\?dressStadiumBowl\(\):null,comicBowl=!!kits;/);assert.match(world,/if\(kits\)for\(const \[k,name\] of \[\[kits\.seats,'seats'\],\[kits\.dress,'dress'\]\]/);assert.equal((world.match(/stadiumComicOn\(\)/g)||[]).length,1,'the switch is read once');assert.match(world,/if\(comicBowl\)\{strips\+=ROWS\*spans\.length\*3;return;\}/);assert.match(world,/if\(comicBowl\)for\(const q of comicRoofTruss\(s\)\)piece\(/,'trusses are part of the roof mesh (they fade with it)');
 assert.equal((world.match(/comicBowl/g)||[]).length,4,'the switch, the kits\' mark and two switch points in the build');
 assert.equal((crowd.match(/new T\.InstancedMesh\(/g)||[]).length,1,'one crowd draw');assert.match(crowd,/const comicSeats=stadiumComicOn\(\);fans=crowdSeats\(comicSeats\);/);assert.match(crowd,/im\.castShadow=im\.receiveShadow=false/);
 for(const f of ['lib/town/stadiumScreen.ts','lib/graphics/stadiumMedia.ts','lib/town/stadiumFeed.ts','lib/town/stadiumSeats.ts'])assert.ok(!/comic/i.test(read(f)),f+': not touched by the look');
 console.log(`seats ${d.seats.triangles} triangles, dressing ${d.dress.triangles} triangles; placed ${Object.entries(d.placed).map(([k,v])=>k+' '+v).join(', ')}`);
 console.log(`island: ${on.meshes} meshes both ways, triangles ${off.tris} -> ${on.tris} (${bowl.delta>=0?'+':''}${bowl.delta})`);console.log('comic-stadium ok');
})().catch(e=>{console.error(e);process.exit(1);});

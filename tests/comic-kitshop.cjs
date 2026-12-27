// Comic look inside the Kit Shop (Nov 29 2026): the room's dressing (lib/shop/shopComicDress.ts), the scene's switch points
// (lib/shop/shopScene.ts) and the three studios' shared stage (components/shop/StudioComicStage.tsx).
// Builds the shop's own props and the dressed room in Node at Day / Sunset / Night: merged meshes, a triangle ceiling, the props the
// brief asks for are placed, print quads use atlas cells inside the room, the new colliders stay clear of every station's standing
// line, the till, every shopper spot and the door, and tap-to-walk still reaches every station with them in place; the wording is
// ours (no real brand, club or player) and the football facts on it are the checked ones; then the source rules: nothing runs
// without ?look=comic, no new light, no shadow map, the studios' item renderers are not touched.
// usage: node tests/comic-kitshop.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L}=await loadIslandWorld(base);
 const S=L('lib/town/comicShopInterior.ts'),D=L('lib/shop/shopComicDress.ts'),Y=L('lib/shop/shopLayout.ts'),CAST=L('lib/shop/shopCast.ts'),R=L('lib/graphics/comicRoomLook.ts');
 const rows=[],over=[];
 const ok=(name,k,max)=>{const n=k.geometry.getAttribute('position');assert.equal(k.tint.length,n.count*3,name+': one tint per vertex');
  for(let i=0;i<n.array.length;i++)assert.ok(Number.isFinite(n.array[i]),name+': finite positions');assert.ok(k.geometry.getAttribute('normal'),name+': normals');assert.ok(!k.geometry.getAttribute('uv'),name+': no uv');
  if(k.triangles>max)over.push(`${name}: ${k.triangles} > ${max}`);rows.push(`${name} ${k.triangles}`);return k;};
 const same=(a,b)=>{const p=a.geometry.getAttribute('position').array,q=b.geometry.getAttribute('position').array;return p.length===q.length&&p.every((v,i)=>v===q[i])&&a.tint.every((v,i)=>v===b.tint[i]);};
 // 1. the shop's own props
 const kits={foldedStack:[()=>D.foldedStack(3,4),140],torso:[()=>D.torso("#ef5a2f","#1f2a44"),380],trophy:[()=>D.trophy(.3),130],stockBox:[()=>D.stockBox(3),120],shirtRail:[()=>D.shirtRail(3,1.6),420]};
 for(const [name,[make,max]] of Object.entries(kits)){const a=ok(name,make(),max);assert.ok(same(a,make()),name+': the same seed builds the same prop');}
 assert.deepEqual(over,[],'every prop inside its triangle budget');
 // 2. the dressed room at three times of day
 const P=S.SHOP_PRINT,rects=[...P.board,...P.poster,P.mark,...P.talker,...P.label,P.menu,P.chalk,P.caution,P.burst,P.open],ROOM=Y.ROOM,table=[];
 const pois=[...Y.stationPois(),Y.clerkPoi('Femi')],spots=[[0,4.4],[0,3.6],[0,2.8],[0,2],[0,1.2]];
 for(const p of pois){for(let t=0;t<=1;t+=.1)spots.push([p.a.x+(p.b.x-p.a.x)*t,p.a.z+(p.b.z-p.a.z)*t]);if(p.stand)spots.push([p.stand.x,p.stand.z]);}
 for(const s of CAST.SHOP_SHOPPERS)for(const q of s.spots)spots.push([q.x,q.z]);
 let first=null;
 for(const time of ['day','sunset','night']){const k=D.dressKitShop(time),d=k.dress;
  assert.ok(d.body&&d.glow&&d.pool,'body, glow and pool meshes');assert.equal(d.glass,null,'no glass mesh (no extra transparent draw)');
  assert.ok(d.triangles<=15000,`${time}: ${d.triangles} triangles > 15000`);assert.ok(d.kits>=20,'a dressed room: at least 20 placed kits');
  for(const part of [d.body,d.glow,d.pool]){const n=part.geometry.getAttribute('position');assert.equal(part.tint.length,n.count*3);for(let i=0;i<n.array.length;i+=89)assert.ok(Number.isFinite(n.array[i]));assert.ok(!part.geometry.getAttribute('uv'));}
  {const n=d.body.geometry.getAttribute('position');let lo=Infinity,hi=-Infinity;for(let i=1;i<n.array.length;i+=3){lo=Math.min(lo,n.array[i]);hi=Math.max(hi,n.array[i]);}assert.ok(lo>-.3&&hi<=ROOM.h+.05,`props between the pavement and the wall top (${lo.toFixed(2)} .. ${hi.toFixed(2)})`);}
  for(const q of d.prints){assert.ok(rects.includes(q.r),'a print quad uses an atlas cell');assert.ok(Math.abs(q.x)<=ROOM.halfW&&q.z>ROOM.back&&q.z<ROOM.front+.3&&q.y>0&&q.y<ROOM.h,'print inside the room');}
  for(const need of ['boards','pitchLines','pedestal','wallTrim','trackSpot','shadowBox','bootTicket','ballTicket','sizeTag','till','cardReader','bell','badges','trophy','stool','pennants','pendant','bench','rug','footGauge','fittingRoom','mirror','scarves','trophyShelf','stockBox','kitTable','shirtRail','ballBin','chalkBoard','planter','shopfront','mat','pavement','windowLight','panelReflection'])assert.ok(k.placed[need]>=1,`${time}: ${need} placed`);
  assert.equal(k.placed.pedestal,3,'all three design stations keep a pedestal and a ring');assert.equal(k.placed.shadowBox,6);assert.equal(k.placed.bootTicket,16);assert.equal(k.placed.ballTicket,15);assert.equal(k.placed.planter,Y.PLANTS.length);
  // colliders: inside the room, clear of every standing line / spot / the door by a body radius and a little more
  const m=Y.BODY_R+.05;
  for(const o of k.obstacles){assert.ok(o.minX>=-ROOM.halfW-.02&&o.maxX<=ROOM.halfW+.02&&o.minZ>=ROOM.back&&o.maxZ<=ROOM.front,'collider inside the room');
   for(const [x,z] of spots)assert.ok(x<o.minX-m||x>o.maxX+m||z<o.minZ-m||z>o.maxZ+m,`a collider at ${o.minX.toFixed(1)},${o.minZ.toFixed(1)} blocks the standing spot ${x.toFixed(1)},${z.toFixed(1)}`);}
  // tap-to-walk with the new colliders: from the door to every station, the till and every shopper spot
  const obstacles=[...Y.shopObstacles(),...k.obstacles],blocked=(x,z)=>Y.shopBlocked(x,z,obstacles);
  const shipped=Y.shopObstacles();for(const [x,z] of spots)assert.equal(blocked(x,z),Y.shopBlocked(x,z,shipped),`standing spot ${x.toFixed(1)},${z.toFixed(1)} is as free as in the shipped room`);
  for(const p of pois){const to=p.stand??Y.segPoint(p,0,ROOM.front-1.8),route=Y.findShopPath({x:0,z:ROOM.front-1.8},to,blocked);assert.ok(route.length>0,`${p.id}: a route from the door`);const e=route[route.length-1];assert.ok(Math.hypot(e.x-to.x,e.z-to.z)<.7,`${p.id}: the route ends at the standing spot`);}
  const L2=k.light;assert.ok(L2.direct<=3.6&&L2.hemi<=1.45&&L2.exposure<=1.05,'light inside the island presets\' range');if(time==='night')assert.ok(parseInt(L2.sky.slice(1,3),16)<0x40,'night: a dark street');
  if(!first)first=k;else assert.equal(k.obstacles.length,first.obstacles.length,'the same colliders at every time of day');
  table.push(`${time}: ${d.triangles} triangles, ${d.kits} kits, ${d.prints.length} print quads, ${k.obstacles.length} colliders`);}
 // 3. wording: ours; the football on it as checked (ball sizes by age, the throw-in's three rules)
 {const spec=D.shopPrintSpec('Femi'),text=JSON.stringify(spec).toLowerCase();
  for(const banned of ['nike','adidas','puma','umbro','kappa','new balance','mitre','select','fifa','uefa','messi','ronaldo','barcelona','madrid','united','arsenal','liverpool','chelsea','juventus'])assert.ok(!text.includes(banned),'no real brand, club or player: '+banned);
  assert.equal(new Set(spec.talkers.map(t=>t.name)).size,8);assert.equal(spec.boards.length,4);assert.equal(spec.posters.length,4);assert.equal(spec.labels.length,4);
  assert.deepEqual([...spec.menu.lines].slice(0,3),['Size 3: up to age 8','Size 4: ages 8 to 12','Size 5: age 13 and up']);
  assert.deepEqual([...spec.posters.find(p=>p.kind==='law').lines],['Both hands','From behind your head','Both feet on the ground']);assert.ok(text.includes('ask femi'),'the clerk is named');
  assert.equal(D.SHOP_COMIC_PAINT.navy,'#1f2a44');assert.equal(D.SHOP_COMIC_PAINT.orange,'#ef5a2f','the shop keeps its own navy + orange');}
 // 4. source rules
 const scene=read('lib/shop/shopScene.ts'),dress=read('lib/shop/shopComicDress.ts'),stage=read('components/shop/StudioComicStage.tsx'),css=read('components/shop/StudioComicStage.module.css');
 assert.equal(R.comicRoomCanvasAntialias(),true,'without ?look=comic the canvas keeps its MSAA');
 assert.match(scene,/new T\.WebGLRenderer\(\{canvas,antialias:comicRoomCanvasAntialias\(\),powerPreference:'low-power'\}\)/);
 assert.match(scene,/const comic=installComicLook\(renderer\),comicTime=comic\?comicRoomTime\(\):null,comicDress=comicTime\?yield\* dressKitShopSteps\(comicTime\):null/,'a perspective room: the island installer itself; nothing without the switch');
 assert.match(scene,/:P;\n if\(CL(&&!hosted)?\)renderer\.toneMappingExposure=CL\.exposure;/,'the shipped palette and exposure without the look');
 assert.ok(!/toneMapping\s*=/.test(scene.replace(/ function applyRoomState\(\)[^\n]*\n function restoreIslandState\(\)[^\n]*\n/,'')),'no second tone curve in the room (rooms R4: the in-page room puts back the curve installComicLook set / the island\'s)');
 for(const guard of ["if(!comic)box(3.2,.02,1.2,'#8a8f94'","if(!comic){box(BENCH.w-.1","if(!comic)for(const [px,pz] of PLANTS)","if(!comic)shine(new T.RingGeometry(.95,1.05,48)","stationRing.position.y=comic?SHOP_COMIC_RING_Y+.004:.015","scene.background=new T.Color(CL?CL.sky:'#f4f2ed')","new T.HemisphereLight(CL?CL.upper:'#ffffff',CL?CL.lower:'#ddd7cc',CL?CL.hemi:2.1)","new T.DirectionalLight(CL?CL.sun:'#fff4e4',CL?CL.direct:1.05)"])assert.ok(scene.includes(guard),'the shipped room is untouched without the look: '+guard);
 assert.equal((scene.match(/new T\.DirectionalLight\(/g)||[]).length,1,'still one directional light');assert.equal((scene.match(/new T\.(Point|Spot|RectArea)Light\(/g)||[]).length,0,'no real-time lamp lights');assert.ok(!/shadowMap\.enabled=true/.test(scene),'no shadow maps');
 assert.match(scene,/if\(d\.body\)solid\.push\(kitGeometry\(d\.body\)\);if\(d\.glow\)\{const gg=kitGeometry\(d\.glow\);gg\.deleteAttribute\('normal'\);glow\.push\(gg\);\}/,'props and lamps join the room\'s own two merged meshes');
 assert.equal((scene.match(/'shop-dress-[a-z]+'/g)||[]).length,2,'two new draws: prints and light pools');
 assert.match(scene,/toneMapped:false,transparent:true,blending:T\.AdditiveBlending,depthWrite:false/,'light pools: additive, no depth write');
 assert.match(scene,/if\(comicDress\)for\(const o of comicDress\.obstacles\)obstacles\.push\(o\)/);
 assert.ok(!/document\.|window\./.test(dress),'the dressing is pure data + kits');assert.ok(!/Math\.random\(|Date\.now\(/.test(dress),'seeded, not random');
 // the studios: one shared CSS stage behind the canvas; the item renderers know nothing of the look (a design's colours stay exact)
 assert.match(stage,/if\(!comicOn\(\)\)return null;/,'no stage without the look');assert.ok(!/animation|@keyframes|transition/.test(css),'the stage does not animate');assert.match(css,/pointer-events:none/);
 for(const f of ['components/shop/jerseyScene.ts','lib/shop/bootScene.ts','lib/shop/ballStage.ts','lib/shop/ballShader.ts','lib/shop/bootMaterials.ts']){const s=read(f);assert.ok(!/comicLook|comicRoomLook|installComic/.test(s),f+': the item renderer is not touched by the look');}
 for(const f of ['components/shop/jerseyScene.ts','lib/shop/bootScene.ts','lib/shop/ballStage.ts'])assert.match(read(f),/toneMapping=(THREE|T)\.NeutralToneMapping/,f+': the studio keeps its own tone curve');
 for(const [f,n] of [['components/shop/BallStudio.tsx',1],['components/shop/BootStudio.tsx',1],['components/shop/JerseyStudio.tsx',1]])assert.equal((read(f).match(/<StudioComicStage /g)||[]).length,n,f+': one shared stage');
 assert.match(read('components/Town.tsx'),/window\.location\.assign\(withComicQuery\(SHOP_URL\)\)/,'the look follows the player through the shop door');
 assert.match(read('components/shop/ShopRoom.tsx'),/window\.location\.assign\(withComicQuery\(SHOP_RETURN_URL\)\)/,'and back out');
 console.log('props: '+rows.join(', '));console.log(table.join('\n'));console.log('comic-kitshop ok');
})().catch(e=>{console.error(e);process.exit(1);});

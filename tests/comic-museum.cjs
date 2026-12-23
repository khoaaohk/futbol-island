// Comic look inside the History Museum (Nov 28 2026): the gallery-interior kit (lib/town/comicGalleryInterior.ts), the museum's
// dressing (lib/museum/museumComicDress.ts) and the scene's switch points (lib/museum/museumScene.ts).
// Builds every kit in Node: it builds, one tint per vertex, no NaN, no uv, the same parameters give the same prop, a triangle
// budget each; then the dressed museum at Day / Sunset / Night: merged meshes, a triangle ceiling, colliders clear of the door,
// every arrival slot and every exhibit's standing line, every look-at spot still reachable on foot from the door, print cells
// inside the atlas, our own wording (no real club, brand or player, no dates on the added objects); then the source rules: nothing
// runs without ?look=comic, the exhibits' content is not touched, no new light, no second look, the room still sleeps.
// usage: node tests/comic-museum.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L}=await loadIslandWorld(base);
 const G=L('lib/town/comicGalleryInterior.ts'),D=L('lib/museum/museumComicDress.ts'),Lay=L('lib/museum/museumLayout.ts'),X=L('lib/endgame/museum.ts'),R=L('lib/multiplayer/rooms/museum.ts');
 const rows=[],over=[];
 const ok=(name,k,max)=>{const n=k.geometry.getAttribute('position');assert.equal(k.tint.length,n.count*3,name+': one tint per vertex');assert.equal(k.triangles,n.count/3);
  for(let i=0;i<n.array.length;i++)assert.ok(Number.isFinite(n.array[i]),name+': finite positions');for(let i=0;i<k.tint.length;i++)assert.ok(Number.isFinite(k.tint[i]),name+': finite paints');
  assert.ok(k.geometry.getAttribute('normal'),name+': normals');assert.ok(!k.geometry.getAttribute('uv'),name+': no uv');
  if(k.triangles>max)over.push(`${name}: ${k.triangles} > ${max}`);rows.push(`${name} ${k.triangles}`);return k;};
 const same=(a,b)=>{const p=a.geometry.getAttribute('position').array,q=b.geometry.getAttribute('position').array;return p.length===q.length&&p.every((v,i)=>v===q[i])&&a.tint.every((v,i)=>v===b.tint[i]);};
 // 1. every kit
 const F={a:'#f0e0c0',b:'#dcbc8e',accent:'#c8785a',border:'#a97c58',seed:3};
 const kits={galleryFloor:[()=>G.galleryFloor(24,16,F),1540],plankFloor:[()=>G.plankFloor(9,26,{paints:['#c99a66','#bf8d5a'],border:'#8a5f3f',seed:3}),1400],forecourt:[()=>G.forecourt(72,60,{a:'#b9b3a2',b:'#aaa594'}),2000],
  rug:[()=>G.rug(8.6,1.7,'#a8424a','#7d2c36'),340],dadoRun:[()=>G.dadoRun(9,{panel:'#4a6bb0',rail:'#7a5238'}),130],pictureRail:[()=>G.pictureRail(33,'#7a5238'),24],
  pictureFrame:[()=>G.pictureFrame(.9,.68,3),150],brassPlaque:[()=>G.brassPlaque(),72],clubPennant:[()=>G.clubPennant(3,'#3f9f98','#fbf7ee'),70],clubScarf:[()=>G.clubScarf(1.5,'#3f9f98','#fbf7ee',3),260],
  ropeBarrier:[()=>G.ropeBarrier([[0,0],[2,0],[2,2]]),560],plinthTrim:[()=>G.plinthTrim(.96,.96,.96,'#4a6bb0'),48],museumBench:[()=>G.museumBench(1.8,3),300],guestBook:[()=>G.guestBook(3),290],postSign:[()=>G.postSign(),110],
  unpackingCrate:[()=>G.unpackingCrate(3),560],leatherBall:[()=>G.leatherBall(.12,3),200],bootEarly:[()=>G.matchBoot('early'),170],bootMid:[()=>G.matchBoot('mid'),230],bootModern:[()=>G.matchBoot('modern'),230],fanRattle:[()=>G.fanRattle(),110],
  refWhistle:[()=>G.refWhistle(),160],rosette:[()=>G.rosette('#e9644f','#fbf7ee'),150],islandCup:[()=>G.islandCup(),720]};
 for(const [name,[make,max]] of Object.entries(kits)){const a=ok(name,make(),max);assert.ok(same(a,make()),name+': the same parameters build the same prop');}
 const multi=[['tallWindow',()=>G.tallWindow(1.25,1.45,'#fdf6e4','#bfe6f2'),260],['pictureLight',()=>G.pictureLight(.9),70],['wallSconce',()=>G.wallSconce(3),200],['donationBox',()=>G.donationBox(3),620],['ticketDeskSet',()=>G.ticketDeskSet(3),450],
  ['caseBoots',()=>G.displayCase('boots',1.5,.6,3),900],['caseBalls',()=>G.displayCase('balls',1.5,.6,3),900],['caseMatchday',()=>G.displayCase('matchday',1.5,.6,3),900],['caseTrophy',()=>G.displayCase('trophy',.86,.86,3,{tall:.86}),1260],['pitchModel',()=>G.pitchModel(2.3,1.5),2100]];
 for(const [name,make,max] of multi){const k=make();let n=0;for(const part of Object.values(k)){ok(name,part,max);n+=part.triangles;}if(n>max)over.push(`${name}: ${n} > ${max}`);}
 assert.deepEqual(over,[],'every kit inside its triangle budget');
 assert.ok(!same(G.pictureFrame(.9,.68,1),G.pictureFrame(.9,.68,5))||!same(G.clubPennant(1,'#3f9f98','#fff'),G.clubPennant(4,'#3f9f98','#fff')),'seeds give variants');
 // 2. the atlas
 const cells=G.galleryPrintCells();
 for(const r of cells)assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=G.GALLERY_PRINT_W&&r.y+r.h<=G.GALLERY_PRINT_H,'print cell inside the atlas');
 for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++){const a=cells[i],b=cells[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,`print cells ${i} and ${j} do not overlap`);}
 assert.ok(G.GALLERY_PRINT_W*G.GALLERY_PRINT_H*4<=1024*1024+1,'one small print atlas (1 MiB)');
 // 3. the dressed museum, three times of day
 const table=[],base0=Lay.museumObstacles(),pois=Lay.museumPois();
 for(const time of ['day','sunset','night']){const k=D.dressMuseum(time),d=k.dress;
  assert.ok(d.body&&d.glow&&d.pool&&d.glass,'four merged kits (the scene folds them into 2 new draws)');assert.ok(d.triangles<=(time==='night'?29000:27500),`${time}: ${d.triangles} triangles over the ceiling`);assert.ok(d.kits>=110,'a dressed room: at least 110 props');
  for(const part of [d.body,d.glow,d.pool,d.glass]){const n=part.geometry.getAttribute('position');assert.equal(part.tint.length,n.count*3);for(let i=0;i<n.array.length;i+=89)assert.ok(Number.isFinite(n.array[i]));}
  for(const q of d.prints){assert.ok(cells.includes(q.r),'a print quad uses an atlas cell');assert.ok(q.x>Lay.WING.x0-.1&&q.x<Lay.ROOM.halfW+.1&&q.z>-Lay.ROOM.halfD-.1&&q.z<Lay.WING.z1&&q.y>0&&q.y<3.6,'print inside the room');}
  for(const need of ['floor','forecourt','mat','runner','worn','dado','rail','frame','pictureLight','plaque','frieze','crest','pennant','scarf','bunting','window','sconce','plinthTrim','case','rope','model','deskSet','tentCard','donations','planBoard','guestBook','notice','bench','plant','crate','easel'])assert.ok(k.placed[need]>=1,`${need} placed`);
  assert.equal(k.placed.case,4,'four glass cases: boots, balls, match day, the Island Cup');assert.equal(k.placed.model,1);assert.equal(k.placed.plinthTrim,X.EXHIBITS.filter(e=>Lay.CASE_PLACES[e.id]).length,'every exhibit plinth is trimmed');
  assert.ok(k.placed.frame>=7&&k.placed.frame===k.placed.pictureLight,'every picture has its light');assert.ok(k.placed.pennant>=8&&k.placed.sconce>=10&&k.placed.bench>=3&&k.placed.plant>=5);
  if(time==='night')assert.ok(k.placed.spots&&!k.placed.skylight&&!k.placed.windowLight,'night: lamp pools, no daylight');else assert.ok(k.placed.skylight&&k.placed.windowLight===3&&!k.placed.spots,time+': daylight patches');
  // colliders: inside the L, clear of the door walk-in, every arrival slot and every standing line
  const spots=[[Lay.ROOM.doorX,Lay.ROOM.halfD+.2],[Lay.ROOM.doorX,Lay.ROOM.halfD-.8],[R.MUSEUM_ARRIVAL.x,R.MUSEUM_ARRIVAL.z],...R.MUSEUM_SPAWNS.map(s=>[s.x,s.z])];
  for(const p of pois)for(const u of [0,.5,1])spots.push([p.a.x+(p.b.x-p.a.x)*u,p.a.z+(p.b.z-p.a.z)*u]);
  for(const o of k.obstacles){assert.ok(o.minX>=Lay.WING.x0&&o.maxX<=Lay.ROOM.halfW&&o.minZ>=-Lay.ROOM.halfD&&o.maxZ<=Lay.WING.z1,'collider inside the room');
   for(const [x,z] of spots)assert.ok(x<o.minX-.3||x>o.maxX+.3||z<o.minZ-.3||z>o.maxZ+.3,`a collider at ${o.minX.toFixed(1)},${o.minZ.toFixed(1)} blocks the standing spot ${x.toFixed(2)},${z.toFixed(2)}`);}
  // every look-at spot is still reachable on foot from the arrival point, and the decor never sits on an exhibit or the desk
  const all=[...base0,...k.obstacles],blocked=(x,z)=>Lay.museumBlocked(x,z,all);
  for(const p of pois){const goal={x:(p.a.x+p.b.x)/2,z:(p.a.z+p.b.z)/2};assert.ok(!blocked(goal.x,goal.z),p.id+': the standing spot is free');const route=Lay.findMuseumPath({x:R.MUSEUM_ARRIVAL.x,z:R.MUSEUM_ARRIVAL.z},goal,blocked),end=route[route.length-1];
   assert.ok(end&&Math.hypot(end.x-goal.x,end.z-goal.z)<.3,`${p.id}: reachable from the door (ended ${end?Math.hypot(end.x-goal.x,end.z-goal.z).toFixed(2):'nowhere'} m away)`);}
  for(const o of k.obstacles)for(const b of base0)assert.ok(o.maxX<=b.minX+.02||o.minX>=b.maxX-.02||o.maxZ<=b.minZ+.02||o.minZ>=b.maxZ-.02,`decor at ${o.minX.toFixed(1)},${o.minZ.toFixed(1)} overlaps a room fixture`);
  const L2=k.light;assert.ok(L2.direct<=3.6&&L2.hemi<=1.45&&L2.exposure<=1.05,'light inside the island presets\' range');if(time==='night')assert.ok(parseInt(L2.sky.slice(1,3),16)<0x40,'night: dark outside');
  table.push(`${time}: ${d.triangles} triangles, ${d.kits} props, ${d.prints.length} print quads, ${k.obstacles.length} colliders`);}
 assert.equal(D.museumDressCut(Lay.WING.x1-.1,2,9),1,'what hangs on the wing\'s east wall is cut away with it');assert.equal(D.museumDressCut(0,2,-7.9),0);assert.equal(D.museumDressCut(Lay.WING.x1-.1,2,0),0,'not in the opening');
 // 4. wording: ours; the added objects carry no dates and no claims; the gallery plan quotes the galleries' own titles
 {const spec=D.museumPrintSpec('Ada'),text=JSON.stringify({...spec,plan:null}).toLowerCase()+JSON.stringify(D.MUSEUM_CLUBS).toLowerCase();// (the plan quotes the galleries' own titles: checked below)
  for(const banned of ['nike','adidas','puma','umbro','mitre','fifa','uefa','wembley','maracan','pelé','pele','maradona','messi','ronaldo','barcelona','madrid','united','arsenal','liverpool','celtic','rangers','juventus','milan','bayern','world cup','jules rimet','telstar'])assert.ok(!text.includes(banned),'no real brand, club, player, ground or trophy: '+banned);
  assert.ok(!/\b(1[89]\d\d|20\d\d)\b/.test(text),'no dates on the added decoration');assert.ok(!/first|oldest|invented|record/.test(text),'no historical claims on the added decoration');
  assert.deepEqual(spec.plan.rows.map(r=>r.name),X.GALLERIES.map(g=>g.title),'the plan lists the galleries by their own titles');assert.equal(new Set(D.MUSEUM_CLUBS.map(c=>c.name)).size,D.MUSEUM_CLUBS.length);
  assert.equal(spec.labels.length,4);assert.equal(spec.scarves.length,4);assert.ok(spec.notice.lines.some(l=>l.includes('Ada')),'the guide is named on the notice');
  for(const g of X.GALLERIES)assert.ok(D.GALLERY_DADO[g.id],g.id+' has its own dado paint');}
 // 5. source rules
 const scene=read('lib/museum/museumScene.ts'),kit=read('lib/town/comicGalleryInterior.ts'),dress=read('lib/museum/museumComicDress.ts');
 assert.match(scene,/const roomLook=installComicRoomLook\(renderer\),comic=!!roomLook;track\.look=roomLook;\n yield;[^\n]*\n const comicDress=comic\?yield\* dressMuseumSteps\(comicRoomTime\(\)\):null/,'the island look through comicRoomLook.ts; nothing without ?look=comic');
 assert.ok(!/installComicLook\(|COMIC_COMPOSITE_FRAG|toneMapping\s*=/.test(scene.replace(/ function (applyRoomState|restoreIslandState)\(\)\{[^\n]*/g,'')+dress+kit),'no second look, no tone-map change (rooms R4: only the in-page hall swaps its state in / the island\'s back)');
 assert.equal((scene.match(/new T\.DirectionalLight\(/g)||[]).length,1,'still one directional light');assert.equal((scene.match(/new T\.(Point|Spot|RectArea)Light\(/g)||[]).length,0,'no real-time lamp lights');assert.ok(!/shadowMap\.enabled=true/.test(scene),'no shadow maps');
 assert.match(scene,/if\(!comic\)\{const f=\(w:number,d:number,x:number,z:number\)=>/,'the shipped floor is untouched without the look');
 assert.match(scene,/for\(const s of museumWalls\(\)\)\{if\(comic&&s\.id==='wing-west'\)s\.h=\.5;/,'only the comic look lowers the camera-side wall');
 assert.match(scene,/if\(comicDress\?\.dress\.body\)\{const g=dressCut\(kitGeometry\(comicDress\.dress\.body\)\);[^\n]*boxes\.push\(g\);\}/,'lit props merge into the static mesh: no draw of their own');
 assert.match(scene,/if\(comicDress\?\.dress\.glass\)glass\.push\(comicDress\.dress\.glass\.geometry\);/,'case glass merges into the vitrine mesh');
 assert.equal((scene.match(/addMesh\(/g)||[]).length,2,'two new draws: prints + glow, light pools');
 assert.match(scene,/toneMapped:false,transparent:true,blending:T\.AdditiveBlending,depthWrite:false/,'light pools: additive, no depth write');
 assert.match(scene,/if\(comicDress\)obstacles\.push\(\.\.\.comicDress\.obstacles\);/,'colliders join before any path is asked for');
 assert.match(scene,/roomLook\?\.dispose\(\);galleryPrint\?\.dispose\(\);/,'disposed with the room');
 assert.match(scene,/if\(settle>0\|\|leaving\|\|remote\)frame=requestAnimationFrame\(tick\);else/,'the room still sleeps when nothing moves');
 assert.ok(!/from '\.\.\/museum|from '@\/lib\/museum|from '\.\.\/endgame/.test(kit),'the kit knows no room');assert.ok(!/document\.|window\./.test(dress),'the dressing is pure data + kits');
 assert.ok(!/Math\.random\(|Date\.now\(|requestAnimationFrame|setInterval|setTimeout/.test(kit+dress),'seeded, still, no loop');
 assert.ok(!/EXHIBITS\[[^\]]*\]\s*=|\.facts\s*=|\.title\s*=|\.forYourGame\s*=/.test(dress),'the dressing never writes exhibit content');
 assert.match(read('components/Town.tsx'),/window\.location\.assign\(withComicQuery\(MUSEUM_URL\)\)/,'the look follows the player through the museum door');
 assert.match(read('components/MuseumRoom.tsx'),/window\.location\.assign\(withComicQuery\(MUSEUM_RETURN_URL\)\)/,'and back out');
 console.log('kits: '+rows.join(', '));console.log(table.join('\n'));console.log('comic-museum ok');
})().catch(e=>{console.error(e);process.exit(1);});

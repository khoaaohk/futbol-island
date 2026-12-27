// Comic look inside the Konbini (Nov 28 2026): the shop-interior kit (lib/town/comicShopInterior.ts), the Konbini's dressing
// (lib/konbini/konbiniComicDress.ts), the room look (lib/graphics/comicRoomLook.ts) and the scene's switch points.
// Builds every kit in Node: it builds, one tint per vertex, no NaN, no uv, the same seed gives the same prop, a triangle budget each;
// then both stores at Day / Sunset / Night: four merged meshes at most, a triangle ceiling, colliders clear of the door, the pay
// spot and every shelf's standing line, print cells inside the atlas, our own wording (no real brand, club or player), the law on
// the poster as checked; then the source rules: nothing runs without ?look=comic, no new light, no second look.
// usage: node tests/comic-konbini.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L}=await loadIslandWorld(base);
 const S=L('lib/town/comicShopInterior.ts'),D=L('lib/konbini/konbiniComicDress.ts'),V=L('lib/konbini/konbiniVariants.ts');
 const rows=[],over=[];
 const ok=(name,k,max)=>{const n=k.geometry.getAttribute('position');assert.equal(k.tint.length,n.count*3,name+': one tint per vertex');assert.equal(k.triangles,n.count/3);
  for(let i=0;i<n.array.length;i++)assert.ok(Number.isFinite(n.array[i]),name+': finite positions');assert.ok(k.geometry.getAttribute('normal'),name+': normals');assert.ok(!k.geometry.getAttribute('uv'),name+': no uv');
  if(k.triangles>max)over.push(`${name}: ${k.triangles} > ${max}`);rows.push(`${name} ${k.triangles}`);return k;};
 const same=(a,b)=>{const p=a.geometry.getAttribute('position').array,q=b.geometry.getAttribute('position').array;return p.length===q.length&&p.every((v,i)=>v===q[i])&&a.tint.every((v,i)=>v===b.tint[i]);};
 // 1. every kit
 const F={a:'#f7ecd2',b:'#d3e9df',accent:'#86cdc1',border:'#b3c9c1',seed:3};
 const kits={shopFloor:[()=>S.shopFloor(16,12,F),400],wornPath:[()=>S.wornPath([[0,5],[0,3],[4,1]],.8,'#e6e2d0','#dcd7c4',3),120],paveApron:[()=>S.paveApron(46,40,{a:'#b9b3a2',b:'#aaa594',kerb:'',seed:3}),1500],
  aisleTopper:[()=>S.aisleTopper(1.6,'#2f8f8a'),60],shelfTalker:[()=>S.shelfTalker(3),40],crateStack:[()=>S.crateStack(3,3),620],mopBucket:[()=>S.mopBucket(3),330],floorSign:[()=>S.floorSign(),70],luckyBean:[()=>S.luckyBean(3),700],
  spinnerRack:[()=>S.spinnerRack(3),700],newsRack:[()=>S.newsRack(3,.8),400],corkBoard:[()=>S.corkBoard(1.6,.86,3),150],doorMat:[()=>S.doorMat(2.2,1.1),70],basketStack:[()=>S.basketStack(3,4),150],umbrellaBin:[()=>S.umbrellaBin(3),180],
  sweetStand:[()=>S.sweetStand(3),240],wallClock:[()=>S.wallClock(),230],wallShelf:[()=>S.wallShelf(1.7,3),600],doorFrame:[()=>S.doorFrame(2.3,2.5,'#c9d2d0','#2f8f8a'),70],paperBox:[()=>S.paperBox(3),90],bunting:[()=>S.bunting(11.2,3),320],ballBin:[()=>S.ballBin(3),640]};
 for(const [name,[make,max]] of Object.entries(kits)){const a=ok(name,make(),max);assert.ok(same(a,make()),name+': the same seed builds the same prop');}
 for(const [name,make,max] of [['lightBatten',()=>S.lightBatten(2.8),80],['pendantLamp',()=>S.pendantLamp(3),200],['iceChest',()=>S.iceChest(1.8,3),520],['tillSet',()=>S.tillSet(3),260],['coinJar',()=>S.coinJar(),90]]){const k=make();let n=0;for(const part of Object.values(k)){ok(name,part,max);n+=part.triangles;}}
 assert.deepEqual(over,[],'every kit inside its triangle budget');
 assert.ok(!same(S.crateStack(3,3),S.crateStack(4,3))||!same(S.spinnerRack(3),S.spinnerRack(9)),'seeds give variants');
 // 2. the dressed Konbini, both stores, three times of day
 const P=S.SHOP_PRINT,rects=[...P.board,...P.poster,P.mark,...P.talker,...P.label,P.menu,P.chalk,P.caution,P.burst,P.open];
 for(const r of rects)assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=S.SHOP_PRINT_W&&r.y+r.h<=S.SHOP_PRINT_H,'print cell inside the atlas');
 for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'print cells do not overlap');}
 assert.ok(S.SHOP_PRINT_W*S.SHOP_PRINT_H*4<=1024*1024+1,'one small print atlas (1 MiB)');
 const table=[];
 for(const shop of ['main','cay'])for(const time of ['day','sunset','night']){const v=V.KONBINI_VARIANTS[shop],k=D.dressKonbini(v,time),d=k.dress;
  assert.ok(d.body&&d.glow&&d.pool&&d.glass,'four merged meshes');assert.ok(d.triangles<=17000,`${shop} ${time}: ${d.triangles} triangles > 17000`);assert.ok(d.kits>=33,'a dressed room: at least 33 props (was 40 with the seven pavement props the owner removed on Nov 28)');
  for(const part of [d.body,d.glow,d.pool,d.glass]){const n=part.geometry.getAttribute('position');assert.equal(part.tint.length,n.count*3);for(let i=0;i<n.array.length;i+=97)assert.ok(Number.isFinite(n.array[i]));}
  for(const q of d.prints){assert.ok(rects.includes(q.r),'a print quad uses an atlas cell');assert.ok(Math.abs(q.x)<12&&q.z>-6.2&&q.z<9&&q.y>-.2&&q.y<3.6,'print inside the room or on the pavement');}
  for(const need of ['floor','worn','pavement','mat','topper','talker','endcap','fridgeLight','till','mascot','clock','wallShelf','pendant','board','chest','spinner','newsRack','crates','mop','floorSign','baskets','ballCrate','panelReflection','windowLight','bunting','ballBin','street','tickets'])assert.ok(k.placed[need]>=1,`${shop}: ${need} placed`);for(const gone of ['aFrame','paperBox','planter'])assert.ok(!k.placed[gone],`${shop}: no ${gone} on the pavement (owner Nov 28: the inside view matches the island's shop front)`);
  assert.equal(k.placed.mascot,1);assert.ok(k.placed.talker>=5,'talkers along the gondolas');
  // colliders: inside the room, clear of the door, the pay spot and each fixture's standing line
  const spots=[[v.doorX,5.4],[v.doorX,4.4],[v.pay.x,v.pay.z]];
  for(const f of v.fixtures){const at=(lx,lz)=>[f.x+lx*Math.cos(f.yaw)+lz*Math.sin(f.yaw),f.z-lx*Math.sin(f.yaw)+lz*Math.cos(f.yaw)],hl=(f.len??2)/2;
   if(f.kind==='gondola')for(const s of [-1,1])for(const u of [-.6,0,.6])spots.push(at(u*hl,s*.95));
   else if(f.kind==='fridgeWall')for(const u of [-.7,0,.7])spots.push(at(u*hl,1.15));else if(f.kind==='riceCase')for(const u of [-.6,0,.6])spots.push(at(u*hl,1.2));
   else if(f.kind==='counter'){spots.push(at(0,1.1),at(-hl+.75,1.1));}else if(f.kind==='magRack'||f.kind==='gearRack')spots.push(at(0,.95));else if(f.kind==='atm')spots.push(at(.55,.95));else if(f.kind==='beachCorner')spots.push(at(0,1.3));}
  for(const o of k.obstacles){assert.ok(o.minX>=-8&&o.maxX<=8&&o.minZ>=-6&&o.maxZ<=6,'collider inside the room');
   for(const [x,z] of spots)assert.ok(x<o.minX-.3||x>o.maxX+.3||z<o.minZ-.3||z>o.maxZ+.3,`${shop}: a collider at ${o.minX.toFixed(1)},${o.minZ.toFixed(1)} blocks the standing spot ${x.toFixed(1)},${z.toFixed(1)}`);}
  const L2=k.light;assert.ok(L2.direct<=3.6&&L2.hemi<=1.45&&L2.exposure<=1.05,'light inside the island presets\' range (no brighter than the island\'s day)');
  if(time==='night')assert.ok(parseInt(L2.sky.slice(1,3),16)<0x40,'night: a dark street');
  table.push(`${shop} ${time}: ${d.triangles} triangles, ${d.kits} props, ${d.prints.length} print quads, ${k.obstacles.length} colliders`);}
 // 3. wording: ours, football in it, the law as checked (Law 15: both hands, from behind and over the head, part of each foot on or behind the line)
 for(const shop of ['main','cay']){const spec=D.konbiniPrintSpec(shop,'Hana'),text=JSON.stringify(spec).toLowerCase();
  for(const banned of ['7-eleven','seven','lawson','family mart','familymart','coca','pepsi','pocky','panini','topps','nike','adidas','puma','fifa','uefa','messi','ronaldo','barcelona','madrid','united','arsenal','liverpool'])assert.ok(!text.includes(banned),'no real brand, club or player: '+banned);
  assert.equal(new Set(spec.talkers.map(t=>t.name)).size,8,'eight different product names');assert.equal(spec.boards.length,4);assert.equal(spec.posters.length,4);
  const law=spec.posters.find(p=>p.kind==='law');assert.deepEqual([...law.lines],['Both hands','From behind your head','Both feet on the ground']);assert.ok(spec.posters.some(p=>p.lines.includes('Ask Hana')),'the cashier is named on the notice');}
 // 4. source rules
 const scene=read('lib/konbini/konbiniScene.ts'),look=read('lib/graphics/comicRoomLook.ts'),kit=read('lib/town/comicShopInterior.ts'),dress=read('lib/konbini/konbiniComicDress.ts');
 assert.match(look,/if\(!comicOn\(\)\|\|!installComicLook\(renderer\)\)return null;/,'nothing without ?look=comic; the island installer supplies bands, shade and tone curve');
 assert.match(look,/COMIC_COMPOSITE_FRAG/);assert.match(look,/src\.includes\(PERSP_LIN\)\?src\.replace\(PERSP_LIN,ORTHO_LIN\):null/,'the island composite, one line swapped');
 assert.ok(!/toneMapping\s*=|ACESFilmic|NeutralToneMapping|uInk:\{value:new T\.Vector3\((?!0x23\/255,0x1a\/255,0x2e\/255)/.test(look),'no second tone curve, the house ink');
 assert.match(look,/passOn=inkOn&&effectiveTier\(\)<2/,'the ink pass is dropped first on a hot phone (and off by default: outlines off Dec 6 2026, &lag_ink=1 restores)');assert.match(look,/const inkOn=comicInkOn\(\);/,'rooms follow the island outline switch');
 assert.match(scene,/const roomLook=installComicRoomLook\(renderer\),comic=!!roomLook/);assert.match(scene,/const comicDress=comic\?yield\* dressKonbiniSteps\(V,comicTime\):null/);
 assert.equal((scene.match(/new T\.DirectionalLight\(/g)||[]).length,1,'still one directional light');assert.equal((scene.match(/new T\.(Point|Spot|RectArea)Light\(/g)||[]).length,0,'no real-time lamp lights');
 assert.ok(!/shadowMap\.enabled=true/.test(scene),'no shadow maps');
 assert.match(scene,/if\(!comic\)for\(let x=-7\.5;x<=7\.5;x\+=1\)/,'the shipped floor is untouched without the look');assert.match(scene,/if\(comicDress\)for\(const o of comicDress\.obstacles\)obstacles\.push/);
 assert.match(scene,/toneMapped:false,transparent:true,blending:T\.AdditiveBlending,depthWrite:false/,'light pools: additive, no depth write');
 assert.ok(!/from '\.\.\/konbini|from '@\/lib\/konbini/.test(kit),'the kit knows no shop');assert.ok(!/document\.|window\./.test(dress),'the dressing is pure data + kits');
 assert.ok(!/Math\.random\(|Date\.now\(/.test(kit+dress),'seeded, not random');
 assert.match(read('components/Town.tsx'),/window\.location\.assign\(withComicQuery\(konbiniUrl\(konbiniDoor\)\)\)/,'the look follows the player through the door');
 assert.match(read('components/KonbiniRoom.tsx'),/window\.location\.assign\(withComicQuery\(KONBINI_RETURN_URL\)\)/,'and back out');
 console.log('kits: '+rows.join(', '));console.log(table.join('\n'));console.log('comic-konbini ok');
})().catch(e=>{console.error(e);process.exit(1);});

// Comic look beach and shore kit (lib/town/comicBeach.ts, comicBeachDress.ts, comicPlants.ts shadeTree; Nov 28 2026).
// Builds every kit in Node and checks: it builds, its tint matches its triangles, no NaN, the same seed gives the same prop, and it
// stays inside its triangle budget; then the two dressed beaches: every row on land, clear of the Island Line (>= 4.5 m) and of the
// fishing stands, solid props off the wet band, a per-beach triangle ceiling, our own sign wording. Prints the cost table.
// usage: node tests/comic-beach.cjs
const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L}=await loadIslandWorld(base);
 const K=L('lib/town/comicBeach.ts'),D=L('lib/town/comicBeachDress.ts'),PL=L('lib/town/comicPlants.ts'),P=L('lib/town/comicProps.ts'),tt=L('lib/town/trainTrack.ts'),fish=L('lib/town/fishing/fishSpots.ts');
 const ok=(name,k,max)=>{const n=k.geometry.getAttribute('position');assert.equal(k.tint.length,n.count*3,name+': one tint per vertex');assert.equal(k.triangles,n.count/3);
  for(let i=0;i<n.array.length;i++)assert.ok(Number.isFinite(n.array[i]),name+': finite positions');assert.ok(k.geometry.getAttribute('normal'),name+': normals');assert.ok(!k.geometry.getAttribute('uv'),name+': no uv (paint batch)');
  if(k.triangles>max)over.push(`${name}: ${k.triangles} > ${max}`);return k.triangles;};const over=[];
 // 1. Every kit, four seeds: budgets (triangles a use)
 const kits={shell:[s=>K.shell(s),40],starfish:[s=>K.starfish(s),12],pebbles:[s=>K.pebbles(s),90],seaweed:[s=>K.seaweed(s),70],driftwood:[s=>K.driftwood(s),110],crab:[s=>K.crab(s),330],tideCluster:[s=>K.tideCluster(s),280],
  footprintTrail:[s=>K.footprintTrail(s),110],gullTracks:[s=>K.footprintTrail(s,8,.3,'gull'),50],dragMark:[s=>K.dragMark(s),70],sandcastle:[s=>K.sandcastle(s),640],miniPitch:[s=>K.miniPitch(s),620],towelSet:[s=>K.towelSet(s),410],
  beachBall:[s=>K.beachBall(s),140],kite:[s=>K.kite(s),170],beachGrass:[s=>K.beachGrass(s),60],dunePlant:[s=>K.dunePlant(s),260],dunePatch:[s=>K.dunePatch(s),760],beachParasol:[s=>K.beachParasol(s),345],lounger:[s=>K.lounger(s),330],
  deckChair:[s=>K.deckChair(s),170],lifeguardChair:[s=>K.lifeguardChair(s),820],surfRack:[s=>K.surfRack(s),1000],beachSign:[s=>K.beachSign(s),640],ropeFence:[s=>K.ropeFence(s,[[0,0],[2,0],[4,.3],[6,.2]]),490],iceStand:[s=>K.iceStand(s),960],
  lanternPost:[s=>K.beachLantern(s,'post').body,260],lanternTorch:[s=>K.beachLantern(s,'torch').body,190],lanternJar:[s=>K.beachLantern(s,'jar').body,170],shadeTree:[s=>PL.shadeTree(s,5,{ball:true,blossom:true}),900]};
 const table=[];
 for(const [name,[f,max]] of Object.entries(kits)){const n=[3,7,11,19].map(s=>ok(name,f(s),max));const a=f(7).geometry.getAttribute('position').array,b=f(7).geometry.getAttribute('position').array;assert.deepEqual(Array.from(a.slice(0,60)),Array.from(b.slice(0,60)),name+': deterministic');
  table.push(`${name} ${Math.min(...n)}${Math.min(...n)===Math.max(...n)?'':' to '+Math.max(...n)}`);}
for(const kind of ["post","torch","jar"]){const l=K.beachLantern(5,kind);ok('glow '+kind,l.glow,70);assert.ok(l.y>0&&l.r>1);}
 console.log("kit triangles: "+table.join(", "));assert.deepEqual(over,[],"kits over their triangle budget");
 // the café parasol is unchanged by the shared canopy (same triangle count as before the refactor)
 assert.equal(P.parasol(5).triangles,288,'café parasol: 288 triangles');
 // 2. The two dressed beaches
 const rail=[];for(let s=0;s<6000;s+=1){const p=tt.trackAt(s);rail.push(p);}
 const railDist=(x,z)=>{let d=1e9;for(const p of rail)d=Math.min(d,Math.hypot(p.x-x,p.z-z));return d;};
 assert.equal(D.COMIC_BEACHES.length,4);const ids=new Set();
 for(const d of D.COMIC_BEACHES){ids.add(d.id);const rows=[...d.rows,...D.shoreRows(d),...D.edgeRows(d)];let tris=0;const count={};
  for(const [kit,x,z,yaw,a,b] of rows){assert.ok(D.BEACH_KITS[kit],d.id+': unknown kit '+kit);assert.ok(d.land(x,z),`${d.id}: ${kit} at ${x},${z} is on land`);
   assert.ok(railDist(x,z)>=4.5,`${d.id}: ${kit} at ${x},${z} is ${railDist(x,z).toFixed(1)} m from the Island Line`);
   for(const f of fish.FISH_SPOTS)assert.ok(Math.hypot(f.x-x,f.z-z)>(D.BEACH_SOLID[kit]?3:1.2),`${d.id}: ${kit} at ${x},${z} sits on the fishing stand ${f.id}`);
   if(D.BEACH_SOLID[kit])assert.ok(d.dist(x,z)>=3.5||kit==='parasol'||kit==='lounger',`${d.id}: solid ${kit} at ${x},${z} stands in the wet band`);
   tris+=D.BEACH_KITS[kit](P.seedAt(x,z),a,b).triangles;count[kit]=(count[kit]||0)+1;}
  for(const line of d.fences||[]){tris+=K.ropeFence(1,line.map(([x,z])=>[x-line[0][0],z-line[0][1]])).triangles;for(const [x,z] of line){assert.ok(d.land(x,z));assert.ok(railDist(x,z)>=4.5);}}
  for(const [kind,x,z] of d.lamps||[]){const l=K.beachLantern(P.seedAt(x,z),kind);tris+=l.body.triangles+l.glow.triangles;assert.ok(d.land(x,z)&&railDist(x,z)>=4.5,`${d.id}: lamp at ${x},${z}`);}
  assert.ok((d.lamps||[]).length>=4,d.id+': lit at Sunset (lamps)');assert.ok(count.sign===1,d.id+': one name board');assert.ok((count.tide||0)+(count.shell||0)+(count.starfish||0)>=8,d.id+': shore scatter');
  assert.ok(tris<=30000,`${d.id}: ${tris} triangles > 30k`);
  console.log(`${d.id}: ${rows.length} rows (${d.rows.length} by hand, ${D.shoreRows(d).length} shore scatter, ${D.edgeRows(d).length} edge patches), ${(d.fences||[]).length} fences, ${(d.lamps||[]).length} lamps, ${tris} triangles`);}
 // the two beaches are not copies: each has kits the other lacks
 {const [a,b]=D.COMIC_BEACHES.slice(0,2).map(d=>new Set(d.rows.map(r=>r[0])));assert.ok(b.has('pitch')&&!a.has('pitch')&&b.has('lifeguard')&&!a.has('lifeguard')&&b.has('iceStand')&&!a.has('iceStand'),'Kick-About Sands has its own kits');}
 // 3. Wording: our own names; the rules teach
 const W=D.BEACH_WORDS;assert.equal(W.north.name,'KICK-ABOUT SANDS');assert.equal(W.cove.name,'NUTMEG COVE');assert.ok(W.north.rules.includes('NO BALL HOGGING!'));assert.ok(W.cove.rules.some(r=>/NUTMEG = THROUGH THE LEGS/.test(r)));
 for(const r of Object.values(D.BEACH_ATLAS).filter(Array.isArray))assert.ok(r[0]+r[2]<=D.BEACH_ATLAS.w&&r[1]+r[3]<=D.BEACH_ATLAS.h,'atlas region inside the canvas');
 // 4. Budget pass (Nov 28 2026, owner: every place 15 to 20 % cheaper than the current look): the small kits shrink to nothing far
 //    from the camera (lib/graphics/farFade.ts), marks lying flat are out of the shadow pass, each place has a density knob. Pinned so
 //    the saving is guarded and nothing a player reads from afar ever fades.
 {const F=L('lib/graphics/farFade.ts').FAR_FADE;assert.ok(F.from>=60&&F.to<=90&&F.to>F.from,'far fade starts beyond the play camera\'s near field (~40 m past the player)');
  for(const d of D.COMIC_BEACHES)assert.ok(!d.rows.some(r=>r[0]==='castle'),d.id+': only castles one can play stand on the island (owner Dec 22)');
  for(const k of ['sign','parasol','lounger','deckChair','lifeguard','surfRack','iceStand','tree','pitch','castle'])assert.ok(!D.FAR_FADE_KITS.has(k),k+' never fades');
  for(const k of D.NO_SHADOW_KITS)assert.ok(['prints','gull','drag','seaweed','starfish'].includes(k),k+': only flat kits leave the shadow pass');
  const pins={'nutmeg-cove':{total:8300,shadow:7800,fade:5300},'kick-about-sands':{total:24200,shadow:22700,fade:16000},'golden-goal-beach':{total:15000,shadow:14600,fade:9200},'long-ball-beach':{total:9200,shadow:8700,fade:5400}};/* rows only (fences, lamps apart); measured Nov 28 */
  for(const d of D.COMIC_BEACHES){assert.ok(d.id==='golden-goal-beach'||d.id==='long-ball-beach'?d.density.scatter<=.5&&d.density.edge<=.5:d.density.scatter===1&&d.density.edge===1,d.id+': density as designed (thin here, never by deleting hand rows; the water-heavy West Beach at half)');
   let total=0,fade=0,flat=0;for(const [kit,x,z,yaw,a,b] of [...d.rows,...D.shoreRows(d),...D.edgeRows(d)]){const t=D.BEACH_KITS[kit](P.seedAt(x,z),a,b).triangles;total+=t;if(D.FAR_FADE_KITS.has(kit))fade+=t;if(D.NO_SHADOW_KITS.has(kit))flat+=t;}
   const p=pins[d.id];assert.ok(total<=p.total&&total-flat<=p.shadow&&fade<=p.fade,`${d.id}: rows ${total} (pin ${p.total}), shadow pass ${total-flat} (pin ${p.shadow}), far-fade ${fade} (pin ${p.fade})`);
   console.log(`${d.id} budget: rows ${total} tris, far-fade ${fade} (${Math.round(100*fade/total)} %), shadow pass ${total-flat} (flat marks out: ${flat})`);}}
 console.log('kit triangles: '+table.join(', '));console.log('comic-beach: ok');process.exit(0);
})().catch(e=>{console.error(e.message||e);process.exit(1);});

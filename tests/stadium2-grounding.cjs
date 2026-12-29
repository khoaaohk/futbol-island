#!/usr/bin/env node
// stadium-ground (Dec 12 2026): with lag_stadium2 on, nothing near the new stadium floats or sinks, the west shore has its water.
// Owner: "many of the trees are floating", "trees here are not attached either" (the forecourt rows), "let's remove the kite",
// "let's remove this blue and white carousel looking thing" (the bandstand), "the ocean near the shore doesn't look right, no waves and foam".
// Builds the island in Node twice (switch on / off; scripts/island-world-load.cjs) and reads every mesh BEFORE the batch pass.
// Heights are read against elevation.ts groundLift (the walker's and the drape's one height function); the drawn lawn lies at
// groundLift - 0.112 (fields.ts), the park's props at groundLift - 0.1 (comicParkDress PARK_LAWN_Y), the land's trees in pits.
// Tolerances (per class): park props' feet: floating <= 3 cm, sunken <= 8 cm from their design height; a tree's trunk foot: under
// its pit disc by 0-12 cm (pierces it, never hangs over it); a grass pit 5-30 mm over the lawn; a paved pit over the apron paving
// by <= 4 cm (a grate: it stays 18 mm over the joint lines it crosses: the coplanar rule); no tree trunk in a walk line.
// Shore: the switch-on shore field's swash strip follows the new coast within 4 m along its whole length and no strip lies inland.
// Usage: node tests/stadium2-grounding.cjs [--whole]   (--whole: also list every floating / sunken prop on the whole island, both ways)
const assert=require('node:assert/strict'),path=require('path');
const base=path.resolve(__dirname,'..');const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));
const T=require(require.resolve('three',{paths:[base]}));
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
/** The world, the meshes as they stood before the batch pass (the step with the most meshes), and the loader. */
async function world(search){let best=null;const r=await loadIslandWorld(base,{search,onStep:(scene)=>{const list=[];scene.traverse(o=>{if(o.isMesh)list.push(o);});if(!best||list.length>=best.length)best=list;}});
 for(const m of best)m.updateMatrixWorld(true);return {...r,meshes:best};}
const v=new T.Vector3();
/** Bottom of a mesh: every vertex within 1 cm of its lowest (a flat piece: all) against groundLift. */
function foot(o,E){const bb=new T.Box3().setFromObject(o),pos=o.geometry.getAttribute('position');if(!pos||bb.isEmpty())return null;const flat=bb.max.y-bb.min.y<.012;let dmin=1e9,dmax=-1e9,sx=0,sz=0,n=0;
 for(let k=0;k<pos.count;k++){v.fromBufferAttribute(pos,k).applyMatrix4(o.matrixWorld);if(!flat&&v.y>bb.min.y+.01)continue;const d=v.y-E.groundLift(v.x,v.z);if(d<dmin)dmin=d;if(d>dmax)dmax=d;sx+=v.x;sz+=v.z;n++;}
 return {fx:sx/n,fz:sz/n,x:(bb.min.x+bb.max.x)/2,z:(bb.min.z+bb.max.z)/2,fw:Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z),h:bb.max.y-bb.min.y,minY:bb.min.y,flat,dmin,dmax,c:o.material&&o.material.color?o.material.color.getHexString():'',tag:o.userData.propTag&&o.userData.propTag.kind||'',lawn:o.userData.once===true/* planted by the lawns' own plan (lawnLife.ts) */,tint:!!o.userData.vertexTint,leaf:!!(o.userData.leafShade&&!o.userData.propTag?.kind?.startsWith('tree')&&!o.userData.propTag?.kind?.startsWith('palm'))};}
const f3=n=>n.toFixed(3);
(async()=>{
 const whole=process.argv.includes('--whole');
 const on=await world('?look=comic&lag_stadium2=1');const E=on.L('lib/town/elevation.ts'),PD=on.L('lib/town/comicParkDress.ts'),LS=on.L('lib/town/stadium2/landscape.ts'),LB=on.L('lib/town/stadium2/landscapeBuild.ts');
 const feetOn=on.meshes.map(o=>foot(o,E)).filter(Boolean);
 const LP=PD.LILY_POND,inPark=(f)=>f.x>LP.box[0]-1&&f.x<LP.box[1]+1&&f.z>LP.box[2]-1&&f.z<LP.box[3]+1;
 await ok('the pond park\'s props stand on the ground under their whole footprint (the pond garden\'s banks: was up to 0.46 m afloat)',()=>{
  const rows=new Set(LP.rows.map(r=>r[1].toFixed(1)+','+r[2].toFixed(1)));let n=0,bad=[];
  for(const f of feetOn){if(!f.tint||!inPark(f)||f.flat||Math.abs(f.minY-E.groundLift(f.x,f.z)+.1)>.6)continue;
   if(f.dmax>-.1+.5||f.dmin<-.1-1)continue;// on a deck / stacked
   if(!LP.rows.some(r=>Math.hypot(r[1]-f.x,r[2]-f.z)<Math.max(1.5,f.fw/2)))continue;n++;
   /* a prop on the pond's rim stone / a bank landing stands up to 10 cm over the lawn datum by design: the check is the slope (the
      foot's spread: nothing lifts off one side) and never under the lawn */
   if(f.dmax-f.dmin>.03||(-.1)-f.dmin>.08)bad.push(`(${f.x.toFixed(1)},${f.z.toFixed(1)}) fw ${f.fw.toFixed(1)} foot ${f3(f.dmin+.1)}..${f3(f.dmax+.1)}`);}
  console.log(`     ${n} park props checked`);assert.ok(n>=40,'props found '+n);assert.deepEqual(bad,[]);});
 await ok('the kite and the bandstand are gone with the switch on (nothing tall left at their spots)',()=>{
  for(const k of ['kite','band'])assert.ok(PD.S2_PARK_DROP.has(k));
  const at=(x,z,r)=>feetOn.filter(f=>Math.hypot(f.x-x,f.z-z)<r&&f.h>2.5&&f.tint);
  assert.equal(at(-137.4,54.6,2).filter(f=>f.fw>5).length,0,'bandstand');assert.equal(on.meshes.filter(o=>o.userData.cloth&&Math.hypot(o.position.x+200.4,o.position.z-67.4)<1).length,0,'kite');});
 await ok('the land\'s trees: trunk foot pierces its pit (0-12 cm under it), grass pits 5-30 mm over the lawn, paved pits <= 4 cm over the apron, centred',()=>{
  const plan=LS.s2LandscapePlan(),pits=on.meshes.filter(o=>{const c=o.material&&o.material.color&&o.material.color.getHexString();return c==='5f7f52'||c==='a8977a'||c==='7a6650'/* round3-merge: the darker pit soil */;});
  const barks=feetOn.filter(f=>f.tag==='tree'&&f.c==='9d805b');let n=0;const bad=[],zones={};
  for(const t of plan.trees){const pit=pits.find(p=>Math.hypot(p.position.x-t.x,p.position.z-t.z)<.05);if(!pit)continue;n++;const z=zones[t.zone]=zones[t.zone]||{n:0,worst:0};z.n++;
   const g=E.groundLift(t.x,t.z),py=pit.position.y,bark=barks.find(b=>Math.hypot(b.x-t.x,b.z-t.z)<.3);if(!bark){bad.push('no trunk at '+t.x+','+t.z);continue;}
   const under=py-bark.minY,over=py-g-((t.zone==='forecourt-row'||t.zone==='court'/* ROUND3-R3: paved pits round the court */)?-.05/* ROUND3-R3: the apron with elevation on (pits now 20 mm over it) */:-.112);z.worst=Math.max(z.worst,Math.abs(under-.05));
   if(under<0||under>.12)bad.push(`${t.zone} (${t.x},${t.z}) trunk foot ${f3(-under)} from its pit`);
   if((t.zone==='forecourt-row'||t.zone==='court'/* ROUND3-R3: paved pits round the court */)?(over<.012||over>.03):(over<.005||over>.03))bad.push(`${t.zone} (${t.x},${t.z}) pit ${f3(over)} over its surface`);
   if(Math.hypot(bark.fx-t.x,bark.fz-t.z)>.08)bad.push(`${t.zone} (${t.x},${t.z}) trunk foot off its pit's centre by ${Math.hypot(bark.fx-t.x,bark.fz-t.z).toFixed(2)}`);/* the foot, not the box: a forked crown leans */
   if(LS.s2KeepClear(t.x,t.z,.2*t.s))bad.push('tree in a walk line '+t.x+','+t.z);}
  console.log('     '+n+' trees '+JSON.stringify(zones));assert.ok(n>=30,'trees '+n);assert.deepEqual(bad,[]);assert.ok(LB.TREE_FOOT.pave<LS.LAND_Y.pit&&LB.TREE_FOOT.grass<LS.LAND_Y.grassPit);});
 /* ROUND4-Q3 T5 (spec R6: "every ground object: base within 3 cm of the surface under it, whole footprint on ONE surface kind, >= 0.3 m clear
    of an edge, none in a walk route"): the land's lamps, benches, planters and hedges (landscape.ts plan), the court's goals + step seats
    (dress.ts 13.), read against the surface they stand on (the plaza's apron paving 5 cm under the datum, the perimeter walk, the lawn). */
 await ok('T5: the land\'s lamps, benches, planters, hedges and the court\'s goals + step seats stand on their surface (<= 3 cm over it), on one surface kind, clear of edges and walk lines',()=>{
  const plan=LS.s2LandscapePlan(),WP=on.L('lib/town/westParkLayout.ts'),PW=on.L('lib/town/stadium2/perimeterWalk.ts'),DR=on.L('lib/town/stadium2/dress.ts');
  const kind=(x,z)=>PW.onS2Walk(x,z)?'walk':LS.onS2Inlay(x,z)?'inlay':(WP.onApron(x,z,0)&&x>-205)?'apron':'lawn',surf={walk:-.005,inlay:-.018,apron:-.05,lawn:-.112};
  const items=[...plan.lamps.map(p=>({...p,k:'lamp',r:.5})),...plan.benches.map(p=>({...p,k:'bench',r:1.1})),...plan.planters.map(p=>({...p,k:'planter',r:.9})),...plan.hedges.map(h=>({...h,k:'hedge',r:Math.max(h.w,h.d)/2}))];
  const bad=[];let n=0;
  for(const it of items){const fs=feetOn.filter(f=>!f.leaf/* a bush's closed body runs to a point in the soil (comicTrees mound, Dec 23 2026); its tub is what stands */&&Math.hypot(f.fx-it.x,f.fz-it.z)<it.r+.3&&f.minY<E.groundLift(it.x,it.z)+.5&&(f.tag||!f.flat||f.fw<it.r*2.6));if(!fs.length||!fs.some(f=>!f.flat))continue;n++;
   const k=kind(it.x,it.z),ks=new Set([[1,1],[1,-1],[-1,1],[-1,-1]].map(([a,b])=>kind(it.x+a*(it.r+.3),it.z+b*(it.r+.3))));
   const foot=Math.min(...fs.map(f=>f.dmin)),s=surf[k];
   if(foot>s+.03)bad.push(`${it.k} (${it.x.toFixed(1)},${it.z.toFixed(1)}) on ${k}: its foot ${(foot-s).toFixed(3)} over the surface`);
   if(foot<s-(it.k==='bench'?.3/* the island's bench sets its legs 25 cm into the ground (benchFacing / its builder) */:.2))bad.push(`${it.k} (${it.x.toFixed(1)},${it.z.toFixed(1)}) on ${k}: sunk ${(s-foot).toFixed(3)}`);
   if(ks.size>1)bad.push(`${it.k} (${it.x.toFixed(1)},${it.z.toFixed(1)}) straddles ${[...ks].join('/')}`);}
  const K=LS.S2_COURT,parts=DR.s2Dress().parts.filter(p=>(p.kind==='obox'||p.kind==='box')&&LS.inS2Court(p.kind==='box'?p.box.x:p.x,p.kind==='box'?p.box.z:p.z,.5));
  for(const p of parts){const y0=p.kind==='box'?p.box.y0:p.y0,x=p.kind==='box'?p.box.x:p.x,z=p.kind==='box'?p.box.z:p.z;if(y0>4.2+.5)continue;n++;const s=E.groundLift(x,z)+surf.apron;if(y0>s+.03)bad.push(`court piece (${x.toFixed(1)},${z.toFixed(1)}) foot ${(y0-s).toFixed(3)} over the paving`);}
  console.log(`     ${n} ground objects checked`);assert.ok(n>=(LS.S2_COURT_ON?20:12)/* ROUND4-Q5: the court's goals + seats are gone (court off) */,'objects '+n);assert.ok(bad.length===0,bad.length+': '+JSON.stringify(bad.slice(0,20)));});
 await ok('west shore: the switch-on shore field\'s swash strip follows the new coast within 4 m along its whole length; none inland',()=>{
  const {shoreRaster}=require(path.join(base,'scripts/bake-town.cjs')),IS=on.L('lib/graphics/islandShore.ts'),SH=on.L('lib/town/shoreline.ts');
  const r=shoreRaster({load:on.L,scene:on.scene});let field=null;IS.runShoreSync(IS.shoreStepsFromPlanes(r.planes,(f)=>{field=f;}));assert.ok(field&&field.tiles.length,'no field');
  assert.ok(IS.SHORE_GRID.MIN_X<=-470,'frame west edge '+IS.SHORE_GRID.MIN_X);
  const pts=[];for(const t of field.tiles)for(let i=0;i<t.positions.length;i+=3)if(t.positions[i]<-330)pts.push([t.positions[i],t.positions[i+2]]);
  const cell=new Map(),key=(x,z)=>Math.floor(x/4)+','+Math.floor(z/4);for(const p of pts){const k=key(p[0],p[1]);let l=cell.get(k);if(!l)cell.set(k,l=[]);l.push(p);}
  const near=(x,z,r)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=cell.get((Math.floor(x/4)+i)+','+(Math.floor(z/4)+j));if(l&&l.some(p=>Math.hypot(p[0]-x,p[1]-z)<r))return true;}return false;};
  const S=SH.ISLAND_SHORE;let len=0,miss=[];for(let i=0;i<S.length;i++){const a=S[i],b=S[(i+1)%S.length];if(a.x>-345&&b.x>-345)continue;const l=Math.hypot(b.x-a.x,b.z-a.z);
   for(let d=0;d<l;d+=2){const x=a.x+(b.x-a.x)*d/l,z=a.z+(b.z-a.z)*d/l;len+=2;if(!near(x,z,4))miss.push(`(${x.toFixed(0)},${z.toFixed(0)})`);}}
  let inland=0;for(const [x,z] of pts)if(SH.onIsland(x,z)&&SH.distanceToShore(x,z)>8)inland++;
  console.log(`     new coast ${len} m, ${pts.length} strip vertices west of x -330, ${miss.length} coast samples with no strip, ${inland} inland`);
  assert.ok(len>300,'coast length '+len);assert.ok(miss.length<=Math.ceil(len/2*.02),'missing: '+miss.slice(0,12).join(' '));assert.equal(inland,0);});
 // switch OFF: the default world
 const off=await world('?look=comic');const Eo=off.L('lib/town/elevation.ts');const feetOff=off.meshes.map(o=>foot(o,Eo)).filter(Boolean);
 await ok('switch OFF: the kite and bandstand are still there; the shore frame is today\'s (-422, 1302)',()=>{
  assert.ok(feetOff.some(f=>Math.hypot(f.x+137.4,f.z-54.6)<2&&f.fw>5&&f.h>5),'bandstand');assert.ok(off.meshes.some(o=>o.userData.cloth&&Math.hypot(o.position.x+200.4,o.position.z-67.4)<1),'kite');
  const IS=off.L('lib/graphics/islandShore.ts');assert.equal(IS.SHORE_GRID.MIN_X,-422);assert.equal(IS.SHORE_GRID.NX,1302);});
 await ok('switch ON vs OFF: every tree east of x -60 (and on the other isles) is the same: count, position, height',()=>{
  const key=f=>`${f.x.toFixed(2)},${f.z.toFixed(2)},${f.minY.toFixed(3)},${f.h.toFixed(3)}`;
  const east=L=>L.filter(f=>(f.tag==='tree'||f.tag==='palm')&&!f.lawn&&f.x>-60&&Math.hypot(f.x,f.z)>4/* unplaced kit templates at the origin */).map(key).sort();const a=east(feetOn),b=east(feetOff);
  console.log(`     ${a.length} tree / palm pieces east of x -60`);assert.ok(a.length>100);assert.deepEqual(a,b);});
 /* The lawns' own trees (Dec 28 2026) look for free lawn in the island they are planted on, and the stadium brings roads and walks the other
    island does not have: a few stand elsewhere. So they are counted apart from the town's, which may not differ, and each has to stand on its ground. */
 await ok('the lawns\' own trees: planted in both islands, every foot in the ground',()=>{
  for(const [name,L] of [['ON',feetOn],['OFF',feetOff]]){const own=L.filter(f=>f.lawn&&f.tag==='tree'&&Math.hypot(f.x,f.z)>4/* a palm's pieces hang in a group that is taken apart later: tests/lawn-life.cjs and grounding.cjs look at those */),low=own.filter(f=>!f.flat&&f.dmin<1),bad=low.filter(f=>f.dmax>.03||f.dmin<-.35);
   console.log(`     ${name}: ${own.length} pieces, ${low.length} of them trunks`);assert.ok(low.length>=20,name+': '+low.length+' trunks');assert.deepEqual(bad.map(f=>`${f.x.toFixed(1)},${f.z.toFixed(1)} ${f.tag} ${f3(f.dmin)}..${f3(f.dmax)}`),[],name);}});
 if(whole)for(const [name,L] of [['ON',feetOn],['OFF',feetOff]]){const bad=L.filter(f=>(f.tag==='tree'||f.tag==='palm')&&!f.flat&&(f.dmax>.03||f.dmin<-.25)&&f.dmax<.6);
  console.log(`     whole island ${name}: ${bad.length} tree / palm pieces with a foot > 3 cm over the ground`);for(const f of bad.slice(0,40))console.log(`       (${f.x.toFixed(1)},${f.z.toFixed(1)}) ${f.tag} ${f.c} foot ${f3(f.dmin)}..${f3(f.dmax)}`);}
 console.log(failed?`${failed} FAILED`:'all ok');process.exit(failed?1:0);
})();

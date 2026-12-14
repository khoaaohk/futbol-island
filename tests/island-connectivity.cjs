// Island walk connectivity (Oct 22 2026 path audit, scripts/audit-island-connectivity.cjs): builds the real island in Node and
// floods the walkable ground from the spawn with the game's own collision. Fails when a landmark (door, job, NPC, field, shop,
// vending machine, ball-hunt / bug-squad spot, pier, ferry, Cay, Summit) can no longer be walked to, when a new cut-off ground
// pocket appears, when a prop pinches a path shut, when an authored NPC lane runs through solid geometry, or the road graph splits.
const assert=require('assert/strict');
const {runChecks}=require('../scripts/island-connectivity-checks.cjs');
const {summarise,classify}=require('../scripts/audit-island-connectivity.cjs');
const t0=Date.now();
runChecks().then(r=>{const s=summarise(r);
 assert.ok(r.a.reach[r.a.spawnCell],'the spawn stands on walkable ground');
 // Nov 28 2026 (owner OURS-292, "gently hump so they can get across"): the Island Line's hump over the Starfish Sandbar boardwalk
 // (trainTrack.ts SANDBAR_HUMP). Walked and ridden both ways along the boardwalk's centre, from the Coral Cay promenade to the sandbar,
 // every 0.25 m: the game's floor (rooftopTravel surface with the line's walk top, trainLayout.trainWalkHeight from the walker's own
 // height, as Town.tsx wires it) never lifts by more than a step (nobody is snapped up onto the track), nothing blocks at a walker's
 // (0.32 m) or a ride's (0.8 m) radius, and the deck's underside stays RIDE_TOP + 0.5 m over the floor. On the deck above, a walker
 // follows the hump end to end and never drops through. Run with LOOK=comic too (the comic look's island).
 {const a=r.a,tt=a.L('lib/town/trainTrack.ts'),tl=a.L('lib/town/trainLayout.ts'),sp=a.L('lib/town/coralCay.ts').SANDBARS[0].spur,P=tl.trainLayout().profile,H=tt.SANDBAR_HUMP,STEP=.35,RIDE_TOP=2.3;
  const X=sp.x-.5/* the boardwalk's west half: a ride's 0.8 m clears both its rail and the sun loungers on the sand beyond */,floorAt=(x,z,h)=>Math.max(a.rooftop.surface(x,z,h),tl.trainWalkHeight(x,z,h));
  assert.ok(Math.abs(tt.trackAt(H.mid).x-sp.x)<.3,'the hump is centred on the Starfish Sandbar boardwalk');
  const zs=[];for(let z=sp.roadZ-3;z>=sp.z0-1;z-=.25)zs.push(z);// to the sand past the boardwalk's end (the loungers beyond stand 0.5 m off its line)
  for(const [mode,rad] of [['walk',.32],['ride',.8]])for(const way of [zs,[...zs].reverse()]){let h=floorAt(X,way[0],0),under=0;
   for(const z of way){const f=floorAt(X,z,h);assert.ok(f-h<=STEP,`${mode} at (${X}, ${z}): the floor jumps from ${h.toFixed(2)} to ${f.toFixed(2)} (lifted onto the line?)`);h=f;
    const why=a.blockedAt(X,z,h,rad);assert.ok(!why,`${mode} at (${X}, ${z}) blocked: ${why}`);
    const hit=tt.trackNearest(X,z,2.6);if(hit){under++;const room=tt.bedAt(P,hit.s)-.4-h;assert.ok(room>=RIDE_TOP+.5,`${mode} at (${X}, ${z}): ${room.toFixed(2)} m under the deck`);}}
   assert.ok(under>15&&h<.5,`${mode}: passed under the line and ended on the ground (${under} samples under it, floor ${h.toFixed(2)})`);}
  for(const [x,z] of [[X,sp.roadZ-3],[X,sp.z0-1]])assert.ok(a.reach[a.idx(x,z)],`(${x}, ${z}) is reached on foot from the spawn`);
  let h=tt.bedAt(P,H.from-6)+tl.TRAIN_WALK_TOP,top=0;for(let s=H.from-6;s<=H.to+6;s+=.25){const p=tt.trackAt(s),f=tl.trainWalkHeight(p.x,p.z,h);
   assert.ok(f>0&&Math.abs(f-h)<=STEP,`on the deck at s ${s.toFixed(1)}: walk top ${f.toFixed(2)} after ${h.toFixed(2)}`);h=f;top=Math.max(top,h);}
  assert.ok(top>tt.HUMP_TOP,'the deck walk went over the crest');}
 // LOOK=comic (Nov 28 2026): the comic look's island. Gated: the spawn and the Starfish Sandbar crossing above; the rest of the
 // audit is printed, not gated (its first comic run found a west-park path end at (-107, 85) the comic dressing reaches over).
 if(process.env.LOOK){const list=[...s.problems.map(l=>`${l.group} ${l.name}: ${l.why}`),...s.deadEnds.map(d=>`dead end path(${d.path.x.toFixed(1)}, ${d.path.z.toFixed(1)}): ${d.end.cause}`),...s.pinches.map(p=>`pinch path(${p.x.toFixed(1)}, ${p.z.toFixed(1)}): ${p.pinch.cause}`)];
  // Nov 28 2026 night (roads + loose ends): the west-park finding was the pergola's no-landing strips, whose bounding box (turned
  // 100 degrees) read as a 4.3 m roof over the walk; comicParkDress cuts turned strips now, and the comic audit is gated (0 findings).
  assert.deepEqual(list,[],'the comic island has no unreachable landmark, dead-end path or pinch');
  // stadium-join (Dec 10 2026, STADIUM2=1: the joined switch-on island): walked to from the spawn (the old island) on the new land: both
  // sides of every gate, the forecourt arrival, both store fronts' walk-up spots, the West station route (platform -> stair -> West Gate)
  // to the pitch side, and the far new coast.
  if(process.env.STADIUM2==='1'){const a=r.a,G=a.L('lib/town/stadium2/layout.ts').s2Gates(),pts=[['forecourt arrival',-160,-53.5],['Club Shop walk-up',-203.7,-87.5],['Matchday Store walk-up',-203.7,-19.5]/* stadium-shape: the shops' bays in the east facade (landscape.ts S2_WALKUPS) */,
    ['West station platform (S2_GATE_WALK start)',-396,-42],['station stair foot',-392,-42],['station stair top',-383,-42],['pitch side west',-325.5,-53.5],['pitch side east',-249.5,-53.5],['new west coast',-412,-110],['new south-west land',-330,120],
    /* stadium-plaza: the axis from the town street to the Main Entrance, the plaza's trails and the pond-stair walk */['Stadium Road at the street',-48,-53.5],['Stadium Road band',-62,-53.5],['plaza centre (shuttle crossing)',-106,-53.5],['plaza north-east trail mouth',-106,-78],['plaza south-east trail mouth',-106,-29],['plaza west end',-136,-53.5],['Main Entrance mouth',-201,-53.5],['pond-stair walk',-182,50],/* ROUND3-R3: the 5-a-side court (paint: walkable), behind its step seats, the station stair top's way to the West Gate */['court centre',-158,-23],['court west goal mouth',-171,-23],['behind the court seats',-179.5,-23],['West Gate apron by the stair',-378,-46],/* ROUND4-Q3: the West station ramp (stair foot apron -> platform) */['West station ramp',-395.75,-42],/* release-conn (Dec 14): (-399, -42) was inside the station NAME BOARD's solid footprint (trainWorld.ts station boards: 0.45 m cells at x -399.5, z -44.8..-41.8, standing across the ramp's top); the route was open round its north end (walked by real input). The platform between the board and the ramp top, and the boarding edge on the track side of the board: */['West station platform by the ramp',-398.3,-42],['West station boarding edge by the name board',-400.9,-42]];
   for(const g of G)pts.push([g.id+' outside',g.x+g.outX*3,g.z+g.outZ*3],[g.id+' inside',g.x-g.outX*3,g.z-g.outZ*3]);
   const miss=pts.filter(([,x,z])=>!a.reach[a.idx(x,z)]).map(p=>p.join(' '));assert.deepEqual(miss,[],'switch on: every stadium / new-land point is walked to from the spawn');
   console.log('stadium2 points reached: '+pts.length);}
  console.log(`PASS island connectivity (LOOK=${process.env.LOOK}: spawn, Starfish Sandbar crossing and the audit gated; 0 findings)`);process.exit(0);}
 assert.ok(s.reachM2>225000,`most of the islands are walkable from the spawn (${s.reachM2.toFixed(0)} m²)`);
 assert.ok(s.landmarks>500,'the landmark list loaded ('+s.landmarks+')');
 assert.deepEqual(s.problems.map(l=>`${l.group} ${l.name} (${l.x.toFixed(1)}, ${l.z.toFixed(1)}): ${l.why}`),[],'every landmark is reachable on foot (or listed as reached another way)');
 assert.ok(s.expected.length<=12,'no new landmark only reached by jump / swim / boat ('+s.expected.map(l=>l.name).join('; ')+')');
 for(const group of ['destination','door','field','job','bug-squad','npc','vending','pier','cay','summit','fishing'])assert.ok(r.landmarks.some(l=>l.group===group),'checks the '+group+' landmarks');
 // Oct 23 2026: the sand strip seaward of the South Pier boardwalk fence (x 44-232, z 215-223) is reached on foot through the 3 m
 // beach gate in the ferry dock's south rail (world.ts DOCK_BEACH_GATE): no pocket there, and its west, middle and east ends are reached.
 assert.ok(s.reachM2>234000,`the South Pier sand strip counts as walkable (${s.reachM2.toFixed(0)} m²)`);
 const strip=s.groundComps.filter(c=>c.maxx>=40&&c.minx<=242&&c.maxz>=205&&c.minz<=226);
 assert.deepEqual(strip.map(c=>`${c.area.toFixed(1)} m² around (${c.cx.toFixed(1)}, ${c.cz.toFixed(1)})`),[],'the South Pier sand strip is not cut off');
 const cellAt=(x,z)=>Math.round((z-r.a.minZ)/r.a.cell)*r.a.W+Math.round((x-r.a.minX)/r.a.cell);
 for(const [x,z] of [[52,217],[147,218.7],[224,216],[224,214]])assert.ok(r.a.reach[cellAt(x,z)],`(${x}, ${z}) on the strip / at the gate is reached on foot`);
 // Known, accepted pockets: two Summit hollows under 5 m².
 const fresh=s.groundComps.filter(c=>c.area>=25);
 assert.deepEqual(fresh.map(c=>`${c.area.toFixed(1)} m² around (${c.cx.toFixed(1)}, ${c.cz.toFixed(1)})`),[],'no new cut-off ground pocket of 25 m² or more');
 assert.deepEqual(s.deadEnds.map(d=>`path(${d.path.x}, ${d.path.z}) end (${d.end.x}, ${d.end.z}): ${d.end.cause}`),[],'no path runs into water or a prop');
 assert.deepEqual(s.pinches.map(p=>`path(${p.x}, ${p.z}) at (${p.pinch.x}, ${p.pinch.z}): ${p.pinch.cause}`),[],'no prop pinches a path to 1 m or less');
 assert.deepEqual(s.routes,[],'authored NPC lanes stay clear of colliders and roof props');
 assert.ok(s.traps.area<5,'no one-way pocket (reached on foot with no walk back)');
 assert.equal(s.roads.components,1,'the road graph is one network');assert.deepEqual(s.roads.offLand,[],'no road link crosses the sea');
 assert.equal(s.roads.causeway&&s.roads.causeway.offLand,0,'the causeway centre line stays on land');
 console.log(`PASS island connectivity: ${s.reachM2.toFixed(0)} m² walkable from the spawn, ${s.landmarks} landmarks reached (${s.expected.length} by jump / swim / boat), no dead-end or pinched paths, NPC lanes clear, ${s.roads.nodes}-node road network (${((Date.now()-t0)/1000).toFixed(1)} s)`);
 process.exit(0);
}).catch(e=>{console.error(e);process.exit(1);});

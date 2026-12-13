#!/usr/bin/env node
// ROUND4-Q3 T4 (spec R5; the audit's joins walk: "the West station stair ends on grass, 2 m from a 0.6 m platform wall" (EL-09), the pond
// trail's ragged end on the plaza (EL-03), "pale ragged paint ... stair-step notches ... blocks past the kerb" (TD-walk-north-east,
// TD-walk-west-gate-station, TD-road-pond-stop)): every path on the new land ENDS ON PAVING and no path paint lies outside its mesh paving.
//  1. the West station link: the gate walk's first point is on the RAMP (shuttleBuild.ts WEST_RAMP), the ramp's walk strips run without a gap
//     from the stair's foot apron to the platform's back edge, every rise <= 0.1 m (a ride's 0.35 m step rule passes), no collider on it;
//  2. the trail ends: each gate trail starts on the perimeter walk's apron (its landing beside it); the pond-stair trail starts on the south
//     landing; every shuttle link and rail link end on a walk surface or a paved area; the station stair's top on the West Gate apron;
//  3. no 'path' area (the island's path WEAR + lawn LIPS are laid over every one: surfaceEdges.ts) on the perimeter walk, a gate apron, the
//     gate walk, the shuttle road / links or the ramp: their mesh paving is registered as 'paving'.
// Run: node tests/stadium2-path-ends.cjs   (builds the switch-on world once in Node)
const assert=require('node:assert/strict'),path=require('path');const base=path.resolve(__dirname,'..');
const none=(a,msg)=>assert.ok(a.length===0,`${msg||''} ${a.length}: ${JSON.stringify(a.slice(0,20))}`);
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e).slice(0,2000));}};
(async()=>{const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));const on=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),L=on.L,W=on.world;
 const LS=L('lib/town/stadium2/landscape.ts'),PW=L('lib/town/stadium2/perimeterWalk.ts'),SB=L('lib/town/stadium2/shuttleBuild.ts'),SL=L('lib/town/stadium2/shuttleLine.ts'),S2=L('lib/town/stadium2Land.ts'),WP=L('lib/town/westParkLayout.ts'),E=L('lib/town/elevation.ts');
 const R=SB.WEST_RAMP,inRect=(x,z,r,m=0)=>Math.abs(x-r.x)<r.w/2+m&&Math.abs(z-r.z)<r.d/2+m;
 const paved=(x,z)=>W.walkSurfaces.some(s=>inRect(x,z,s))||W.surfaceAreas.some(a=>(a.kind==='paving'||a.kind==='path')&&inRect(x,z,a));
 await ok('1. the West station link is a RAMP: the gate walk starts on it; strips from the stair apron to the platform, every rise <= 0.1 m, collider-free',()=>{
  const strips=W.walkSurfaces.filter(s=>Math.abs(s.z-R.z)<.01&&Math.abs(s.d-R.w)<.01&&s.x<R.x0+.01&&s.x>R.x1-.01).sort((a,b)=>b.x-a.x);assert.equal(strips.length,R.steps,'ramp strips');
  let at=R.x0,h=E.groundLift(R.x0,R.z)+.06/* the stair's foot apron (westTerrain.ts: 6 cm over the ground) */;for(const s of strips){assert.ok(Math.abs((s.x+s.w/2)-at)<.01,'gap at x '+at.toFixed(2));assert.ok(s.height-h<=.1+1e-6&&s.height>h,'rise '+(s.height-h).toFixed(3)+' at x '+s.x.toFixed(2));at=s.x-s.w/2;h=s.height;}
  assert.ok(Math.abs(at-R.x1)<.01,'ramp end '+at);const plat=W.walkSurfaces.filter(s=>inRect(R.x1-.3,R.z,s)&&s.height>.5);assert.ok(plat.length,'platform surface beyond the ramp');assert.ok(Math.abs(plat[0].height-R.top)<.01&&R.top-h<=.1,'onto the platform '+plat[0].height+' from '+h);
  const p0=S2.S2_GATE_WALK.path[0];assert.ok(strips.some(s=>inRect(p0[0],p0[1],s))||plat.some(s=>inRect(p0[0],p0[1],s)),'gate walk start '+p0);
  const blk=on.obstacles.filter(o=>!o.train&&inRect(o.x,o.z,{x:(R.x0+R.x1)/2,z:R.z,w:Math.abs(R.x1-R.x0),d:R.w},-.05));none(blk,'colliders on the ramp');});
 await ok('2. trail / link ends on paving: gate trails on the walk, the pond-stair trail on the south landing, shuttle + rail links, the stair top on the West Gate apron',()=>{
  const bad=[];for(const [id,c] of Object.entries(S2.S2_GATE_TRAILS))if(!PW.onS2Walk(c[0][0],c[0][1]))bad.push('gate trail '+id);
  const pond=WP.PARK_TRAILS.find(t=>t.id==='pond-stair-top');if(!pond)bad.push('no pond-stair-top trail');else{const [x,z]=pond.curve[0];if(!LS.onS2SouthLanding(x,z))bad.push('pond-stair trail start '+x+','+z);}
  for(const l of SL.SHUTTLE_LINKS)for(const p of [l.from,l.to])if(!paved(p[0],p[1]))bad.push('shuttle link end '+p);
  {const RL=L('lib/town/stadium2/railStops.ts').S2_RAIL_LINKS.filter(l=>l[0]<-74);/* the new land's rail links: each one's far end (the platform end is on its platform) */for(const [,,x,z] of RL)if(!paved(x,z))bad.push('rail link end '+x+','+z);}
  const top=S2.S2_GATE_WALK.path[2];if(!PW.onS2Walk(top[0]+.5,top[1]))bad.push('stair top off the apron');none(bad);});
 await ok('3. no path WEAR rect over mesh paving: the walk, its aprons, the gate walk, the shuttle road + links and the ramp register as paving',()=>{
  const bad=W.surfaceAreas.filter(a=>a.kind==='path'&&a.x<-74&&Math.min(a.w,a.d)<=7/* wider: a square, no wear */&&!(WP.onApron(a.x,a.z,0)&&a.x>-206)/* the forecourt's walks lie in the apron's square (no wear: surfaceEdges square) */&&(PW.onS2Walk(a.x,a.z,-.3)||(()=>{const n=SL.shuttleNearest(a.x,a.z,SL.SHUTTLE_ROAD.half);return !!n;})()||inRect(a.x,a.z,{x:(R.x0+R.x1)/2,z:R.z,w:Math.abs(R.x1-R.x0),d:R.w}))).map(a=>[+a.x.toFixed(1),+a.z.toFixed(1),+a.w.toFixed(1),+a.d.toFixed(1)]);
  const n=W.surfaceAreas.filter(a=>a.kind==='paving').length;console.log(`     ${n} paving areas`);assert.ok(n>50,'paving areas '+n);none(bad,'path rects on mesh paving');});
 console.log(failed?`\n${failed} FAILED`:'\nstadium2-path-ends: all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});

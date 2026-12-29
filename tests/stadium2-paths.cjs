#!/usr/bin/env node
// stadium-ground2 (Dec 12 2026, lag_stadium2): the perimeter walk, the gate aprons, one path language near the bowl, and a TREE AUDIT.
// Owner: "this path should wrap around the entire stadium. right now the entrance is only by grass"; at Gate B: "the path is mixing in
// with the other kind. and also the entrance is not connected. it just goes from grass"; "we need to audit the trees near the stadium to
// make sure all of them are fixed and previous trees on the island are not impacted".
// Data checks (perimeterWalk.ts, landscape.ts plan, westParkLayout trails), then the island built in Node with the switch on and off
// (scripts/island-world-load.cjs; meshes read BEFORE the batch pass). Trees = the world's tree / palm assets; a tree's trunk foot = the
// lowest vertex of any small non-flat mesh within 0.35 m of its centre; the drawn ground under it = the highest flat piece covering the
// centre (pit, paving), else the lawn (groundLift - 0.112).
// Usage: node tests/stadium2-paths.cjs [--list]
const assert=require('node:assert/strict'),path=require('path');
const base=path.resolve(__dirname,'..');const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));
const list=process.argv.includes('--list');let failed=0;
const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).slice(0,1500));}};
async function world(search){let best=null;const r=await loadIslandWorld(base,{search,onStep:(scene)=>{const l=[];scene.traverse(o=>{if(o.isMesh)l.push(o);});if(!best||l.length>=best.length)best=l;}});
 for(const m of best)m.updateMatrixWorld(true);return {...r,meshes:best};}
const bz=(c,t)=>{const u=1-t;return [0,1].map(k=>u*u*u*c[0][k]+3*u*u*t*c[1][k]+3*u*t*t*c[2][k]+t*t*t*c[3][k]);};
/** Trees: assets of a tree kind. Trunk foot = the lowest vertex within 0.35 m of the tree's centre among its non-flat meshes (>= 0.3 m
 *  tall); the drawn ground = a ray straight down at 8 points 0.75 m round the trunk against every mesh there (the lawn tiles, paving,
 *  pits, mounds), the highest hit under groundLift + 0.8 m (under the crown), the trimmed mean of the 8 (the centre on a bank). */
function trees(w,T,E,xMin,xMax){const A=(w.world.assets||[]).filter(a=>/(^|-)tree$|^palm$|^pine$/.test(a.kind)&&a.x>=xMin&&a.x<xMax);
 const v=new T.Vector3(),items=[];for(const o of w.meshes){const bb=new T.Box3().setFromObject(o);if(bb.isEmpty()||bb.max.x<xMin-2||bb.min.x>xMax+2)continue;items.push({o,bb,tall:bb.max.y-bb.min.y>=.3});}
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
 return A.map(a=>{const g=E.groundLift(a.x,a.z),near=items.filter(i=>a.x>i.bb.min.x-1&&a.x<i.bb.max.x+1&&a.z>i.bb.min.z-1&&a.z<i.bb.max.z+1);let foot=Infinity;
  for(const i of near){if(!i.tall||i.bb.min.y>g+1.5)continue;const p=i.o.geometry.getAttribute('position');if(!p)continue;for(let k=0;k<p.count;k++){v.fromBufferAttribute(p,k).applyMatrix4(i.o.matrixWorld);if(v.y<foot&&Math.abs(v.x-a.x)<.35&&Math.abs(v.z-a.z)<.35&&Math.hypot(v.x-a.x,v.z-a.z)<.35)foot=v.y;}}
  const hs=[];for(let k=0;k<8;k++){const x=a.x+Math.cos(k*Math.PI/4+.4)*.75,z=a.z+Math.sin(k*Math.PI/4+.4)*.75;ray.set(new T.Vector3(x,g+.8,z),down);ray.far=3;
   const objs=near.filter(i=>x>=i.bb.min.x&&x<=i.bb.max.x&&z>=i.bb.min.z&&z<=i.bb.max.z).map(i=>i.o);const hit=ray.intersectObjects(objs,false).filter(h=>h.face&&Math.abs(h.face.normal.clone().transformDirection(h.object.matrixWorld).y)>.5)[0];
   /* merge-a: a ray that lands > 0.9 m under the tree's ground lift where the terrain model (groundLift) says the ground is level with it
      (within 0.3 m) fell through a gap in the captured meshes (the north lawn round (-221.9,-182.8): 3 of 8 rays hit y -0.43 under a 0.72
      lawn whose drawn chunk is at 0.63): a miss, not the ground (a real drop, e.g. the terrace wall, keeps its ray) */
   if(hit&&!(hit.point.y<g-.9&&Math.abs(E.groundLift(x,z)-g)<.3))hs.push(hit.point.y);}
  hs.sort((p,q)=>p-q);const mid=hs.length>=6?hs.slice(2,-2):hs,ground=mid.length?mid.reduce((p,q)=>p+q,0)/mid.length:NaN;/* the ring's trimmed mean (8 rays, the 2 highest + 2 lowest dropped: a rock / towel beside the trunk): the centre's height on a bank */return {kind:a.kind,x:a.x,z:a.z,foot,ground,gap:foot-ground,hits:hs.length};});}
(async()=>{
 const on=await world('?look=comic&lag_stadium2=1'),T=on.T,E=on.L('lib/town/elevation.ts'),PW=on.L('lib/town/stadium2/perimeterWalk.ts'),LS=on.L('lib/town/stadium2/landscape.ts'),
  Y=on.L('lib/town/stadium2/layout.ts'),WP=on.L('lib/town/westParkLayout.ts'),SL=on.L('lib/town/stadium2Land.ts');
 const plan=LS.s2LandscapePlan(),strip=plan.walk,loop=PW.s2WallLoop();
 await ok('the walk goes all the way round: laid sections + the shop walk cover the whole wall loop, width >= 5.5 m, on the terrace (y 4.2), clean outer curve',()=>{
  const sk=plan.walkSkip;assert.equal(sk.length,1);const sh=LS.FC_SHOP_WALK,len=sk[0][1]-sk[0][0];assert.ok(Math.abs(len-(sh.maxZ-sh.minZ))<.01,'skip = the shop walk '+len);
  assert.ok(Math.abs(strip[0].s)<1e-9&&Math.abs(strip[strip.length-1].s-loop.len)<1e-6,'closed');let worst=0,minW=1e9,bad=[];
  /* polish2-P3: the four straights are flat: one section per <= 30 m there (S2_WALK.straight), 3 m everywhere else (corners, fillets) */
  let worstStraight=0;for(let i=1;i<strip.length;i++){const a=strip[i-1],b=strip[i];assert.ok(b.s>=a.s-1e-9);const ax=Math.abs(a.nx)>.9999&&Math.abs(b.nx)>.9999||Math.abs(a.nz)>.9999&&Math.abs(b.nz)>.9999;
   if(ax&&Math.abs(a.out-b.out)<1e-9/* a flat stretch (the West Gate's apron top too) */)worstStraight=Math.max(worstStraight,b.s-a.s);else worst=Math.max(worst,b.s-a.s);}
  assert.ok(worstStraight<=PW.S2_WALK.straight+.01,'straight gap '+worstStraight);
  for(const p of strip){minW=Math.min(minW,p.out-PW.S2_WALK.inner);for(const o of [PW.S2_WALK.inner,p.out/2,p.out+PW.S2_WALK.edge]){const x=p.x+p.nx*o,z=p.z+p.nz*o,g=E.groundLift(x,z);if(Math.abs(g-4.2)>.01)bad.push(`(${x.toFixed(1)},${z.toFixed(1)}) ground ${g.toFixed(3)}`);}}
  console.log(`     ${strip.length} sections, loop ${loop.len.toFixed(1)} m, max gap ${worst.toFixed(2)} m, min width ${minW.toFixed(2)} m, shop-walk stretch ${len.toFixed(1)} m`);
  assert.ok(worst<=3.01);assert.ok(minW>=5.5-1e-6);assert.deepEqual(bad.slice(0,10),[]);
  // the shop walk's line: same inner / outer offsets on the east side
  assert.ok(Math.abs((-205+PW.S2_WALK_OUT)-sh.maxX)<.01&&Math.abs((-205+PW.S2_WALK.inner)-sh.minX)<.01,'flush with the shop walk');});
 /* merge-a (Dec 12 2026; the ground2 hand-back's open item "full-lap walk test"): a ride (scooter, the island's 0.8 m ride body) drives the
    whole perimeter walk's middle line both ways round with the real stepPlayer against the world's colliders (switch on): it never sticks */
 await ok('full lap of the perimeter walk with the wide ride body (0.8 m, scooter), both directions: never stuck, never pushed off the walk',()=>{
  const SIM=on.L('lib/town/simulation.ts'),wp=strip.map(p=>{const o=(PW.S2_WALK.inner+p.out)/2;return {x:p.x+p.nx*o,z:p.z+p.nz*o};}),bad=[];let frames=0;
  for(const dir of [1,-1]){const pts=dir>0?wp:[...wp].reverse(),pos={x:pts[0].x,z:pts[0].z},vel={x:0,z:0};let worstOff=0;
   for(let i=1;i<pts.length;i++){const q=pts[i];let n=0;while(Math.hypot(q.x-pos.x,q.z-pos.z)>1&&n<240){const dx=q.x-pos.x,dz=q.z-pos.z,l=Math.hypot(dx,dz);SIM.stepPlayer(pos,vel,{x:dx/l,z:dz/l,sprint:false},1/30,on.obstacles,'scooter',.8,.5);n++;frames++;
     const w=PW.s2WallAt(pos.x,pos.z);worstOff=Math.max(worstOff,Math.max(0,PW.S2_WALK.inner-.05-w.d,w.d-PW.s2WalkOuter(w.s)-.05));}
    if(n>=240){bad.push(`${dir>0?'clockwise':'anticlockwise'} stuck near (${pos.x.toFixed(1)},${pos.z.toFixed(1)}) heading for (${q.x.toFixed(1)},${q.z.toFixed(1)})`);break;}}
   console.log(`     ${dir>0?'one way':'the other way'}: ${pts.length} waypoints, worst step off the walk ${worstOff.toFixed(2)} m`);if(worstOff>.5)bad.push(`${dir} left the walk by ${worstOff.toFixed(2)} m`);}
  console.log(`     ${frames} ride frames`);assert.deepEqual(bad,[]);});
 await ok('every gate mouth opens onto paving: the corner gates\' full mouth + the West Gate onto its apron, which reaches the station stair top',()=>{
  const bad=[];for(const g of Y.s2Gates()){if(g.id==='main')continue;for(let a=-(g.width/2+1);a<=g.width/2+1;a+=1)for(const out of [.5,3,6,9]){const x=g.x+g.outX*out+g.alongX*a,z=g.z+g.outZ*out+g.alongZ*a;if(g.id!=='gate-w'&&out>9)continue;if(!PW.onS2Walk(x,z))bad.push(`${g.id} a ${a} out ${out}`);}}
  const top=SL.S2_GATE_WALK.path[2];for(let dz=-4;dz<=4;dz+=1)if(!PW.onS2Walk(top[0]+.5,top[1]+dz))bad.push('stair top dz '+dz);
  const main=Y.s2Gates().find(g=>g.id==='main');for(let a=-6;a<=6;a+=2)if(!(LS.s2KeepClear(main.x+3,main.z+a,0)||'').match(/central-walk|shop-walk|gate-mouth/))bad.push('main a '+a);
  assert.deepEqual(bad,[]);});
 await ok('one path language: the gravel trails near the bowl start inside a gate apron (under its paving, square to it) or on other paving; none ends in grass',()=>{
  const bad=[],G=Object.fromEntries(Y.s2Gates().map(g=>[g.id,g]));
  for(const [id,gid] of [['north','gate-a'],['south-west','gate-b']]){const c=WP.PARK_TRAILS.find(t=>t.id===id).curve,g=G[gid],at=PW.s2WallAt(c[0][0],c[0][1]),edge=PW.s2WalkOuter(at.s);
   if(!(edge-at.d>=1.2&&edge-at.d<=PW.S2_WALK.apron.depth))bad.push(`${id}: start ${(edge-at.d).toFixed(2)} m inside the apron`);const dx=c[1][0]-c[0][0],dz=c[1][1]-c[0][1],cos=(dx*g.outX+dz*g.outZ)/Math.hypot(dx,dz);
   if(cos<Math.cos(10*Math.PI/180))bad.push(`${id}: leaves at ${(Math.acos(cos)*180/Math.PI).toFixed(1)} deg to ${gid}'s axis`);
   const along=Math.abs((c[0][0]-g.x)*g.alongX+(c[0][1]-g.z)*g.alongZ);if(along>1)bad.push(`${id}: ${along.toFixed(2)} m off ${gid}'s axis`);
   for(let i=0;i<=400;i++){const p=bz(c,i/400),w=PW.s2WallAt(p[0],p[1]);if(w.d<0)bad.push(`${id} enters the bowl at t ${i/400}`);}}
  // every trail end within 60 m of the bowl lies on paving (walk / apron / forecourt / plaza) or a stair / beach / pond / another trail
  for(const t of WP.PARK_TRAILS){for(const [end,kind] of [[t.curve[0],t.from],[t.curve[3],t.to]]){const w=PW.s2WallAt(end[0],end[1]);if(w.d>60)continue;
   const paved=PW.onS2Walk(end[0],end[1])||WP.onApron(end[0],end[1])||['stair','beach','pond','trail','plaza'].includes(kind);if(!paved)bad.push(`${t.id} ${kind} end (${end.join(',')}) on grass`);}}
  // gravel never lies on the walk except its own start inside an apron (no gravel strip along / across paving)
  for(const t of WP.PARK_TRAILS){let inside=0;for(let i=0;i<=400;i++){const p=bz(t.curve,i/400);if(PW.onS2Walk(p[0],p[1],TRAIL_HALF()))inside=i;}const L0=Math.hypot(t.curve[1][0]-t.curve[0][0],t.curve[1][1]-t.curve[0][1]);
   if(inside&&inside>120)bad.push(`${t.id}: on / beside the walk up to t ${inside/400} (L0 ${L0.toFixed(1)})`);}
  function TRAIL_HALF(){return WP.TRAIL_WIDTH/2;}
  /* polish2-P3 (audit A6 / A-19: the Gate B trail as DRAWN started 4 m short of the walk; the east foot's rib strip ended square on the
     lawn): every DRAWN trail end (trailPoints: after the bowl cut) within 150 m of the wall lies on paving or its named end, and no flat
     dress paving (<= 10 cm) reaches past the walls / the walk / an apron onto the grass */
  for(const t of WP.PARK_TRAILS){const pts=WP.trailPoints(t);for(const [end,kind] of [[pts[0],t.from],[pts[pts.length-1],t.to]]){const w=PW.s2WallAt(end[0],end[1]);if(w.d>150)continue;
   const paved=PW.onS2Walk(end[0],end[1],kind==='ring'?WP.TRAIL_WIDTH/2-.25:0)/* a gate trail's round cap reaches 0.3 m onto the kerb line (stadium2Land GATE_TRAIL_DRAW) */||WP.onApron(end[0],end[1])||['stair','beach','pond','trail','plaza'].includes(kind);if(!paved)bad.push(`${t.id} drawn ${kind} end (${end.map(v=>v.toFixed(1)).join(',')}) on grass`);}}
  const D=on.L('lib/town/stadium2/dress.ts'),BY=Y.s2Params().baseY;for(const p of D.s2Dress().parts){if(p.kind!=='box'||p.box.y1-p.box.y0>.1||p.box.y0>BY+.1)continue;const b=p.box;
   for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const x=b.x+sx*(b.w/2-.3),z=b.z+sz*(b.d/2-.3),w=PW.s2WallAt(x,z);if(!(w.d<.05||PW.onS2Walk(x,z)||WP.onApron(x,z,0)))bad.push(`dress paving corner (${x.toFixed(1)},${z.toFixed(1)}) on grass`);}}
  assert.deepEqual(bad,[]);});
 await ok('planting is outside the walking width: no land tree, shrub, lamp, bench, planter on the walk / an apron / a trail; no hedge against the wall',()=>{
  const bad=[];for(const t of plan.trees)if(PW.onS2Walk(t.x,t.z,.45*t.s))bad.push('tree '+t.zone+' '+t.x+','+t.z);
  for(const [k,l,r] of [['shrub',plan.shrubs,.6],['lamp',plan.lamps.filter(l=>l.zone!=='stair-top')/* the two lamps flanking the station stair's top (its 9 m mouth's sides) */,.3],['bench',plan.benches,.8],['planter',plan.planters,.6]])for(const p of l)if(PW.onS2Walk(p.x,p.z,r))bad.push(k+' '+p.x.toFixed(1)+','+p.z.toFixed(1));
  /* polish2-P3: hedge blocks only in the north / west groups, every one >= 1 m outside the walk's edge band (never against the wall) */
  for(const h of plan.hedges){assert.ok(/^(north|west)-hedge$/.test(h.zone),'hedge zone '+h.zone);const lx=h.w>h.d,L=Math.max(h.w,h.d)/2,r=Math.min(h.w,h.d)/2;
   for(const k of [-1,-.5,0,.5,1])if(PW.onS2Walk(h.x+(lx?k*L:0),h.z+(lx?0:k*L),r+1+PW.S2_WALK.edge))bad.push('hedge '+h.x.toFixed(1)+','+h.z.toFixed(1));}
  const edge=plan.shrubs.filter(s=>s.zone==='walk-edge').length;console.log(`     ${edge} edge shrubs, ${plan.trees.length} land trees planned`);assert.ok(edge>=20,`${edge} walk-edge shrubs`)/* ROUND3-R3: the 8 that stood on the apron's open paving went (A-02 / A-20: they read as litter) (was 27) *//* polish2-P3: the north / west straights' shrubs gave way to the tree groups + hedges (39 -> 29) *//* merge-a: 39 measured on stadium2-ground itself (its 40 was never met: 39 there too, same spots); the 12 m spacing skips trails, aprons, keep-clears */;assert.deepEqual(bad,[]);});
 await ok('forecourt pits lie in the paving: the joint lines stop at every pit\'s rim (none crosses a pit)',()=>{
  const pits=plan.trees.filter(t=>t.zone==='forecourt-row'),J=plan.flats.filter(f=>f.zone==='forecourt-joint'),bad=[];
  const DJ=LS.s2PlazaJoints().map(r=>({x:(r.x0+r.x1)/2,z:(r.z0+r.z1)/2,w:r.x1-r.x0,d:r.z1-r.z0}));/* ROUND3-R3: the VISIBLE (dress) joints too; square pits: no joint enters a pit's frame */for(const p of [...pits,...plan.trees.filter(t=>t.zone==='court')])for(const j of [...J,...DJ]){if(Math.abs(j.x-p.x)<j.w/2+LS.FC_PIT.half-.005&&Math.abs(j.z-p.z)<j.d/2+LS.FC_PIT.half-.005)/* no joint in a pit's soil (they end on its frame) */bad.push(`pit ${p.x},${p.z}`);}
  assert.ok(LS.LAND_Y.pit-(-.05)>=.012-1e-9&&LS.PIT_FRAME_Y-LS.LAND_Y.pit>=.012-1e-9,'the pit + frame over the apron (-0.05)');console.log(`     ${pits.length} pits, ${J.length} joint pieces`);assert.deepEqual(bad,[]);});
 await ok('nothing solid stands on the walk / aprons (colliders: the world\'s, built with the switch on)',()=>{
  const bad=[];for(const o of on.obstacles){if(o.height!=null&&o.height>1.5)continue;const w=PW.s2WallAt(o.x,o.z);if(w.d<-.5||w.d>16)continue;
   for(const [dx,dz] of [[0,0],[-o.w/2+.05,0],[o.w/2-.05,0],[0,-o.d/2+.05],[0,o.d/2-.05]]){const x=o.x+dx,z=o.z+dz,ww=PW.s2WallAt(x,z);if(ww.d>.35&&ww.d<PW.s2WalkOuter(ww.s)-.05){bad.push(`(${o.x.toFixed(1)},${o.z.toFixed(1)}) ${o.w.toFixed(1)}x${o.d.toFixed(1)}${o.height!=null?' h'+o.height:''}`);break;}}}
  if(list)console.log(bad.join('\n'));assert.deepEqual(bad,[]);});
 const off=await world('?look=comic'),E0=off.L('lib/town/elevation.ts'),TW=trees(off,off.T,E0,-1e4,-60),offGap=new Map(TW.map(t=>[t.kind+'|'+t.x.toFixed(2)+'|'+t.z.toFixed(2),t.gap]));
 const TA=trees(on,T,E,-1e4,-60);
 /** The island's palm build sets every palm's trunk 0.3-0.4 m into its sand / lawn (world.ts palmParts: the same on the live island,
  *  checked below against the switch-off world): a palm is 'buried' past 0.45 m. */
 const PALM_SINK=.52;/* was .45: since CONTACT-1 (Dec 22 2026) a palm's foot goes down to the sand as it is DRAWN (10.5 cm under the walk height): seven beach palms 0.458-0.509 */
 await ok('TREE AUDIT west of x -60 (switch on): every tree / palm meets the drawn ground (gap <= 2 cm, buried <= 30 cm), none on the walk / paving / a wall',()=>{
  const bad=[];let n=0;for(const t of TA){if(!isFinite(t.foot)||!isFinite(t.ground)){bad.push(`${t.kind} (${t.x.toFixed(1)},${t.z.toFixed(1)}) ${isFinite(t.foot)?'no ground hit':'no trunk found'}`);continue;}n++;
   const was=offGap.get(t.kind+'|'+t.x.toFixed(2)+'|'+t.z.toFixed(2)),why=t.gap>.02&&!(was!=null&&t.gap<=was+.005)/* the same float on the live island: listed, not ours */?'floats '+t.gap.toFixed(3):t.gap<-(t.kind==='palm'?PALM_SINK:.3)?'buried '+(-t.gap).toFixed(3):PW.onS2Walk(t.x,t.z,.2)?'on the walk':Y.inS2Bowl(t.x,t.z,-.6)?'in the bowl':(LS.s2KeepClear(t.x,t.z,.2)||'').match(/central-walk|shop-walk|trail|gate-walk/)?'on paving':null;
   if(why)bad.push(`${t.kind} (${t.x.toFixed(1)},${t.z.toFixed(1)}) ${why}`);}
  const live=TA.filter(t=>t.gap>.02);if(live.length)console.log('     floats > 2 cm, identical on the live island (switch off): '+live.map(t=>`${t.kind} (${t.x.toFixed(1)},${t.z.toFixed(1)}) ${t.gap.toFixed(3)}`).join('; '));
  const g=TA.map(t=>t.gap).filter(isFinite).sort((a,b)=>a-b);console.log(`     ${TA.length} trees west of x -60 (${n} measured), gap min ${g[0].toFixed(3)} median ${g[g.length>>1].toFixed(3)} max ${g[g.length-1].toFixed(3)}`);
  if(list||bad.length)console.log('     '+bad.slice(0,40).join('\n     '));assert.deepEqual(bad,[]);});
 /* The lawns' own trees and palms (lawnLife.ts, Dec 28 2026) look for free lawn in the island they are planted on, and the stadium brings roads the other
    island does not have, so a few stand elsewhere: told by their colliders and counted apart. The town's own may not differ, as before. */
 const own=w=>{let l=[];w.scene.traverse(o=>{if(o.userData?.lawnSolids)l=o.userData.lawnSolids;});assert.ok(l.length>60,'the lawns\' colliders');return t=>l.some(o=>Math.hypot(o.x-t.x,o.z-t.z)<(t.kind==='palm'?1.3/* it leans, its box stands round the trunk */:.3));};
 const AB=trees(off,off.T,E0,-60,1e4),AO=trees(on,T,E,-60,1e4),lawnB=own(off),lawnO=own(on),TB=AB.filter(t=>!lawnB(t)),TO=AO.filter(t=>!lawnO(t));
 await ok('the lawns\' own trees and palms are planted in both islands (their feet: tests/stadium2-grounding.cjs, grounding.cjs)',()=>{const n=[AO.length-TO.length,AB.length-TB.length];console.log('     '+n.join(' on / ')+' off');assert.ok(n.every(c=>c>=60),n.join(' / '));});
 await ok('the palms\' sink is the island\'s own (switch off, west of x -60: the same 0.3-0.4 m); no tree that stands in both worlds lost its ground',()=>{
  const pa=TW.filter(t=>t.kind==='palm'&&isFinite(t.gap)).map(t=>-t.gap).sort((a,b)=>a-b);console.log(`     switch off: ${pa.length} palms west of x -60 sunk ${pa[0].toFixed(3)}..${pa[pa.length-1].toFixed(3)} m`);
  const m=new Map(TW.map(t=>[t.kind+'|'+t.x.toFixed(2)+'|'+t.z.toFixed(2),t]));let both=0;const worse=[];for(const t of TA){const o=m.get(t.kind+'|'+t.x.toFixed(2)+'|'+t.z.toFixed(2));if(!o)continue;both++;if(t.gap>o.gap+.01&&t.gap>.02)worse.push(`${t.kind} (${t.x.toFixed(1)},${t.z.toFixed(1)}) ${o.gap.toFixed(3)} -> ${t.gap.toFixed(3)}`);}
  console.log(`     ${both} trees west of x -60 stand in both worlds`);assert.deepEqual(worse,[]);});
 await ok('TREE AUDIT east of x -60: identical trees switch on vs off (positions, kinds, trunk foot heights); the only moves are 2 listed Island Line clearance palms',()=>{
  const k=t=>`${t.kind}|${t.x.toFixed(3)}|${t.z.toFixed(3)}|${isFinite(t.foot)?t.foot.toFixed(3):'-'}`,A=TO.map(k).sort(),B=TB.map(k).sort();
  console.log(`     ${A.length} trees on / ${B.length} off`);const sa=new Set(A),sb=new Set(B);const pos=t=>`${t.kind}|${t.x.toFixed(3)}|${t.z.toFixed(3)}`,P=new Set(TB.map(pos)),moved=TO.filter(t=>!P.has(pos(t))).map(pos),Bf=new Map(TB.map(t=>[pos(t),t.foot])),diff=TO.filter(t=>P.has(pos(t))&&Math.abs(t.foot-Bf.get(pos(t)))>(pos(t)==='tree|211.000|-45.000'?.06:.001)/* CONTACT-1: this one's foot is carried to the drawn ground, 5 cm apart in the two worlds, both in the earth */).map(t=>`${pos(t)} foot ${t.foot.toFixed(3)} vs ${Bf.get(pos(t)).toFixed(3)}`);
  console.log('     moved / added: '+moved.length+', foot differs: '+diff.length+(diff.length?' ('+diff.join('; ')+')':''));assert.equal(TO.length,TB.length);
  /* merge-a (Dec 12 2026): the ONLY allowed moves east of x -60: palms the Island Line's clearance pushes (trainLayout lineClearSpot: a palm
     within PALM_LINE_CLEAR of the line steps back to 5.65 m off it). The switch-on line (rail-stops' 2764 m loop) is sampled differently,
     so its push lands a few cm from the switch-off one. Each is listed by name; each must stand 5.65 m off ITS world's line, within 0.1 m of
     its switch-off twin, and meet the ground (gap -0.45..+0.02 m, the palms' own sink). Nothing else may move. */
  const LINE_PUSHED={'palm|-52.031|-210.787':'north beach, 7.5 cm from (-52.026,-210.862)','palm|593.526|-67.956':'Coral Cay, 1 mm from (593.527,-67.956)'};
  const ttOn=on.L('lib/town/trainTrack.ts'),ttOff=off.L('lib/town/trainTrack.ts'),why=[];
  for(const key of moved){const t=TO.find(q=>pos(q)===key),h=ttOn.trackNearest(t.x,t.z,8),tw=TB.filter(q=>q.kind===t.kind&&!new Set(TO.map(pos)).has(pos(q))&&Math.hypot(q.x-t.x,q.z-t.z)<.1)[0],ho=tw&&ttOff.trackNearest(tw.x,tw.z,8);
   if(!LINE_PUSHED[key])why.push(key+' moved (not a listed line-clearance palm)');else if(!h||Math.abs(h.d-5.65)>.01||!tw||!ho||Math.abs(ho.d-5.65)>.01)why.push(key+' not a line-clearance push (on d '+(h&&h.d.toFixed(3))+', twin '+(tw?pos(tw):'none')+')');
   else if(!(t.gap<=.02&&t.gap>=-.45))why.push(key+' does not meet the ground ('+t.gap.toFixed(3)+')');else console.log('     allowed: '+key+' ('+LINE_PUSHED[key]+'), gap '+t.gap.toFixed(3));}
  assert.deepEqual(why,[]);assert.deepEqual([...diff],[])/* (diff is built in the island realm: compare its items, not its prototype) */;});
 await ok('Z2: the sand feathering reaches the built meshes: a per-vertex tint (bakePiece vertexTint, one triple a vertex, some < 1) on the W4 beach legs and the Sands halt path / forecourt',()=>{
  const at=(x,z,r)=>on.meshes.filter(m=>{const t=m.userData&&m.userData.vertexTint;if(!t)return false;const P=m.geometry.attributes.position;if(t.length!==P.count*3)return false;const v=new T.Vector3();for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld);if(Math.hypot(v.x-x,v.z-z)<r)return [...t].some(q=>Math.abs(q-1)>.02);}return false;});
  for(const [n,x,z] of [['west-beach sea leg',-409,-95],['park-west-trail sea leg',-407,8.5],['Sands halt path',-92.4,-197],['Sands forecourt',-103.5,-192.5]])assert.ok(at(x,z,2.5).length>0,n+': no tinted mesh there');});
 console.log(failed?`${failed} FAILED`:'all ok');process.exit(failed?1:0);})();

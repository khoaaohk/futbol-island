// Walk pockets (play-snags, Dec 7 2026). A real iPhone walk stuck three times at (85-96, -34) east of the café square: the town square's
// fountain was a 5 m SQUARE collider round a round basin and its curved benches were turned 0.9 m squares grown to 1.26 m axis-aligned
// boxes (a staircase of notches 0.35 m proud of the seat), so the walker wedged in the notches and in the pocket between the two.
// Builds the comic island in Node (scripts/island-world-load.cjs) and checks:
//  1. the café square: the fountain, the notice pillar and every curved-bench collider are round (cornerRadius) and no curved-bench
//     collider reaches more than 0.1 m beyond the visible seat + backrest (radius - 0.31 .. radius + 0.45);
//  2. ALL obstacle pairs on the island: a gap between 0.2 m and the walker's diameter (0.64 m) is a pocket (a walker can wedge into it
//     but never pass). Pockets whose middle is on a path, a road or a plaza (walkable) fail when they lie within 12 m of the café-square
//     stuck point; the rest are LISTED (count + the first rows), with a ceiling so new ones do not creep in unseen.
//  3. a walker sent straight across the stuck point from 8 directions (the game's stepPlayer, 30 fps) is never stuck.
// usage: node tests/obstacle-pockets.cjs [--list]
const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(__dirname,'..');
// Dec 7 2026 scan after the fix: 86 on walkable ground, 361 island-wide. PLAY-SNAGS2 (same day) closed them with invisible bridge boxes
// (lib/town/pocketBridges.data.ts, scripts/gen-pocket-bridges.cjs): 0 on walkable ground, 11 island-wide left, all off paths (rocks /
// boulders on the far isles, round-to-round diagonals where a box would stick out past the curve, a garage wall vs its roof box).
// rc-26 (same day): stair treads / steps are climbed, not walked round (scripts/pocket-steps.cjs): no bridge joins or touches one any more
// (477 -> 383 bridges) and a gap beside one is not counted; 0 on walkable ground, 12 island-wide (+1: 603.65,103.05 off paths, its
// bridge would touch a step).
const POCKET_CEILING={walk:0,all:12};
const WALKER_R=.32,DIAM=2*WALKER_R,MIN_GAP=.2,STUCK=[90,-34],FIX_RADIUS=12;
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L,world,obstacles}=await loadIslandWorld(base,{search:'?look=comic'+(process.env.STADIUM2==='1'?'&lag_stadium2=1':'')/* stadium2-land: STADIUM2=1 = the switch-on island */});
 const S=L('lib/town/simulation.ts'),PD=L('lib/town/comicPlazaDress.ts');
 const {climbable,touchesTread}=require('../scripts/pocket-steps.cjs').stepPieces(world,obstacles);
 // 1. the café square's round pieces
 const near=(x,z,r)=>obstacles.filter(o=>Math.hypot(o.x-x,o.z-z)<r);
 const fountain=obstacles.find(o=>Math.abs(o.x-82.5)<1e-6&&Math.abs(o.z+36)<1e-6&&o.w>4);
 assert.ok(fountain&&fountain.cornerRadius===fountain.w/2,'the First Touch Fountain collider is round');
 const pillar=obstacles.find(o=>Math.abs(o.x-91)<1e-6&&Math.abs(o.z+44.6)<1e-6);
 assert.ok(pillar&&pillar.cornerRadius===pillar.w/2&&pillar.w<=1.6,'the notice pillar collider is round, not a turned square');
 const benchRing=near(82.5,-36,5.8).filter(o=>Math.hypot(o.x-82.5,o.z+36)>4);
 assert.ok(benchRing.length>=24,'the three curved benches have their colliders ('+benchRing.length+')');
 for(const o of benchRing){const r=Math.hypot(o.x-82.5,o.z+36),half=o.w/2;
  assert.ok(o.cornerRadius===half,'curved bench collider round at '+o.x.toFixed(2)+','+o.z.toFixed(2));
  assert.ok(r-half>=4.9-.31-.1&&r+half<=4.9+.45+.1,'curved bench collider within the visible seat: r '+(r-half).toFixed(2)+'..'+(r+half).toFixed(2));}
 // 2. pockets
 const rgap=(a,b)=>{const ra=Math.min(a.cornerRadius??0,a.w/2,a.d/2),rb=Math.min(b.cornerRadius??0,b.w/2,b.d/2);
  const gx=Math.max(0,Math.abs(a.x-b.x)-(a.w/2-ra)-(b.w/2-rb)),gz=Math.max(0,Math.abs(a.z-b.z)-(a.d/2-ra)-(b.d/2-rb));return Math.hypot(gx,gz)-ra-rb;};
 const cell=4,grid=new Map();const key=(i,j)=>i+','+j;
 obstacles.forEach((o,k)=>{if(!(o.w>0&&o.d>0))return;for(let i=Math.floor((o.x-o.w/2-1)/cell);i<=Math.floor((o.x+o.w/2+1)/cell);i++)for(let j=Math.floor((o.z-o.d/2-1)/cell);j<=Math.floor((o.z+o.d/2+1)/cell);j++){const q=key(i,j);if(!grid.has(q))grid.set(q,[]);grid.get(q).push(k);}});
 const walkAreas=(world.surfaceAreas||[]).filter(s=>s.kind==='path'||s.kind==='cafe-patio'||s.kind==='court').concat((world.roads||[]).map(r=>({x:r.x,z:r.z,w:r.w,d:r.d})),PD.COMIC_PLAZAS.map(p=>({x:p.x,z:p.z,w:p.w,d:p.d})));
 const walkable=(x,z)=>walkAreas.some(a=>Math.abs(x-a.x)<=a.w/2&&Math.abs(z-a.z)<=a.d/2);
 const seen=new Set(),pockets=[];
 for(const ks of grid.values())for(let u=0;u<ks.length;u++)for(let v=u+1;v<ks.length;v++){const i=Math.min(ks[u],ks[v]),j=Math.max(ks[u],ks[v]),pk=i+':'+j;if(seen.has(pk))continue;seen.add(pk);
  const a=obstacles[i],b=obstacles[j],g=rgap(a,b);if(!(g>MIN_GAP&&g<DIAM))continue;
  if(climbable(a)||climbable(b))continue;// rc-26: a gap beside a stair tread / step is no pocket (the walker steps up onto it)
  // the middle of the gap: between the two nearest points of their outlines (clamped centres)
  const cx=(Math.max(a.x-a.w/2,Math.min(a.x+a.w/2,b.x))+Math.max(b.x-b.w/2,Math.min(b.x+b.w/2,a.x)))/2,cz=(Math.max(a.z-a.d/2,Math.min(a.z+a.d/2,b.z))+Math.max(b.z-b.d/2,Math.min(b.z+b.d/2,a.z)))/2;
  if(S.blocked(cx,cz,[],0)||obstacles.some(o=>S.insideObstacle(cx,cz,o,0)))continue;// in the sea / off the island, or covered by a third collider
  pockets.push({x:+cx.toFixed(2),z:+cz.toFixed(2),gap:+g.toFixed(2),walk:walkable(cx,cz),a:[a.x,a.z,a.w,a.d].map(n=>+n.toFixed(2)),b:[b.x,b.z,b.w,b.d].map(n=>+n.toFixed(2))});}
 const onWalk=pockets.filter(p=>p.walk),bad=onWalk.filter(p=>Math.hypot(p.x-STUCK[0],p.z-STUCK[1])<FIX_RADIUS);
 const list=process.argv.includes('--list');
 if(list)for(const p of pockets.sort((a,b)=>Number(b.walk)-Number(a.walk)||a.gap-b.gap))console.log((p.walk?'WALK ':'rest ')+p.x+','+p.z+' gap '+p.gap+' a '+p.a.join(',')+' b '+p.b.join(','));
 assert.deepEqual(bad,[],'no pocket narrower than the walker on the café square\'s walkable ground');
 // ceilings (Dec 7 2026 scan, after the fix): new pockets on paths / plazas must be looked at, not added unseen
 const CEIL_WALK=+(process.env.POCKET_CEIL_WALK||POCKET_CEILING.walk),CEIL_ALL=+(process.env.POCKET_CEIL_ALL||POCKET_CEILING.all);
 assert.ok(onWalk.length<=CEIL_WALK,'pockets on walkable ground '+onWalk.length+' > ceiling '+CEIL_WALK+' (run with --list)');
 assert.ok(pockets.length<=CEIL_ALL,'pockets island-wide '+pockets.length+' > ceiling '+CEIL_ALL+' (run with --list)');
 // 2b. the bridges are current: each one overlaps at least two other colliders (a stale bridge, its neighbours moved, would stand alone)
 {const B=L(process.env.STADIUM2==='1'?'lib/town/pocketBridges.s2.data.ts':'lib/town/pocketBridges.data.ts'/* stadium-join: the switch-on world's own rows */).POCKET_BRIDGES,rows=obstacles.filter(o=>o.pocket);/* GROUND-FIX 2: plus the fills beside the station boxes (colliderFixes.data.ts) */const F=L('lib/town/colliderFixes.ts').addedColliders(obstacles).filter(o=>o.pocket).length;assert.equal(rows.length,B.length+F,'every pocket bridge is in the comic world ('+rows.length+'/'+(B.length+F)+')');
  const ov=(a,b)=>Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.z-b.z)<(a.d+b.d)/2;const lone=rows.filter(r=>obstacles.filter(o=>o!==r&&ov(r,o)).length<2);
  assert.deepEqual(lone.map(r=>[r.x,r.z]),[],'stale pocket bridges (re-run node scripts/gen-pocket-bridges.cjs)');}
 // 3. 8 straight walks across the stuck point
 const C=[91,-33.5],R=7;let stuck=[];
 for(let k=0;k<8;k++){const a=k/8*Math.PI*2,p={x:C[0]+Math.cos(a)*R,z:C[1]+Math.sin(a)*R},t=[C[0]-Math.cos(a)*R,C[1]-Math.sin(a)*R],v={x:0,z:0},h=[];
  assert.ok(!S.blocked(p.x,p.z,obstacles,WALKER_R),'route '+k*45+' starts clear');let ok=false;
  for(let f=0;f<30*20;f++){const dx=t[0]-p.x,dz=t[1]-p.z,l=Math.hypot(dx,dz);if(l<.6){ok=true;break;}S.stepPlayer(p,v,{x:dx/l,z:dz/l,sprint:false},1/30,obstacles,'walk');h.push([p.x,p.z]);
   if(h.length>30&&Math.hypot(p.x-h[h.length-31][0],p.z-h[h.length-31][1])<.3)break;}
  if(!ok)stuck.push(k*45+'° at '+p.x.toFixed(2)+','+p.z.toFixed(2));}
 assert.deepEqual(stuck,[],'a walker crosses the café-square stuck point from 8 directions');
 console.log(`obstacle-pockets ok: café square round (fountain, pillar, ${benchRing.length} bench colliders); pockets ${pockets.length} island-wide, ${onWalk.length} on walkable ground (0 within ${FIX_RADIUS} m of the stuck point); 8/8 walks cross`);
})().catch(e=>{console.error(e);process.exit(1);});

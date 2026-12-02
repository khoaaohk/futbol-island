// The Island Line, Phase 1 (Nov 23 2026; plan .claude/worktrees/_recovery-nov20/train/PLAN.md): track and scenery. Run: node tests/train-track.cjs
//  1. the line (lib/town/trainTrack.ts, pure): a closed ~2.54 km loop, evenly tabled, smallest curve ≥ 20 m, trackAt / trackNearest
//  2. stops in order (North → West Beach → South → Summit Isle → Coral Cay), each with its football line; nine crossings on land
//  3. heights: trestle ramps ≤ 5.5 %, the South Bridge (6 m boat channel, 4.5 % grades), the tunnel straight and level, Summit Isle's ground carved to the bed (and the hill kept over the tunnel)
//  4. the built world: it builds, props are off the line, stations have colliders and one-step platforms, swimmers meet the piers
//  5. heat and wiring: one board material for all five stations, the tube is its own gated mesh, Town and world wired
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
const ROOT=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
(async()=>{
 const {T,L,world,obstacles}=await loadIslandWorld(ROOT);
 const tt=L('lib/town/trainTrack.ts'),tl=L('lib/town/trainLayout.ts'),su=L('lib/town/summitIsle.ts'),K=tt.TrackKind,TR=tt.TRACK;
 // 1. the line
 assert(TR.length>2500&&TR.length<2580,`loop length ${TR.length}`);
 for(let i=0;i<TR.n;i++){const k=(i+1)%TR.n,d=Math.hypot(TR.x[k]-TR.x[i],TR.z[k]-TR.z[i]);assert(Math.abs(d-tt.TRACK_DS)<.25,`row ${i} step ${d}`);}
 {let minR=1e9;for(let i=0;i<TR.n;i++){const a=(i-3+TR.n)%TR.n,b=(i+3)%TR.n,ang=Math.acos(Math.max(-1,Math.min(1,TR.tx[a]*TR.tx[b]+TR.tz[a]*TR.tz[b])));minR=Math.min(minR,6*tt.TRACK_DS/Math.max(ang,1e-6));}assert(minR>=20,`smallest curve ${minR}`);}
 {const p=tt.trackAt(500),q=tt.trackAt(500+TR.length);assert(Math.abs(p.x-q.x)<1e-9&&Math.abs(p.z-q.z)<1e-9,'trackAt wraps');
  const n=tt.leftNormal(p.tx,p.tz),hit=tt.trackNearest(p.x+n.x*2,p.z+n.z*2);assert(hit&&Math.abs(hit.d-2)<.05&&hit.side===1&&Math.abs(hit.s-500)<.5,'nearest: 2 m left of s 500');
  assert.equal(tt.trackNearest(0,0),null,'island square is nowhere near the line');}
 // 2. stops and crossings
 const order=['north','west','south','summit','cay']/* Nov 24 2026: North moved to mid North Beach (s ~138; it was the loop's last, by the Kit Shop) */,S=Object.fromEntries(tt.TRAIN_STATIONS.map(s=>[s.id,s]));
 for(let i=1;i<order.length;i++)assert(S[order[i]].s>S[order[i-1]].s,`${order[i]} after ${order[i-1]}`);
 for(const [id,want] of [['west',586],['south',1243],['summit',1601],['cay',2056],['north',138]])assert(Math.abs(S[id].s-want)<8,`${id} stop at ~${want} m (plan §5): ${S[id].s}`);
 for(const s of tt.TRAIN_STATIONS)assert(/No\. \d/.test(s.shirt)&&s.shirt.length<48,`${s.id}: a short shirt-number line`);
 const prof=tl.trainLayout().profile,kindAt=s=>prof.kind[Math.round(tt.wrapS(s)/tt.TRACK_DS)%TR.n];
 assert.equal(tt.TRAIN_CROSSINGS.length,9,'nine level crossings (Phase 4: + the west park trails and the Beach Kitchen square)');assert.equal(tt.TRAIN_CROSSINGS.filter(c=>!c.ped).map(c=>c.id).join(),'causeway','every crossing but the causeway road is a footpath one');for(const c of tt.TRAIN_CROSSINGS)assert.equal(kindAt(c.s),K.Land,`${c.id} crossing on land`);
 for(const s of tt.TRAIN_STATIONS)assert.equal(kindAt(s.s),K.Land,`${s.id} station on land`);
 // 3. heights
 for(let i=0;i<TR.n;i++){const k=(i+1)%TR.n,g=Math.abs(prof.bed[k]-prof.bed[i])/tt.TRACK_DS;assert(g<=.055,`grade ${g.toFixed(3)} at s ${i*tt.TRACK_DS|0}`);assert(prof.bed[i]>=-1e-6&&prof.bed[i]<=Math.max(tt.TUNNEL_BED,tt.BRIDGE_TOP)+1e-6);}
 // Nov 24 2026 South Bridge (owner: boats could not get out of the south lagoon): >= 20 m channel with >= 6 m from the water to the
 // deck's underside (cross girders, bed - .55), no pier in it, 4.5 % grades with smooth vertical curves, both stations unchanged.
 {const B=tt.SOUTH_BRIDGE,WL=L('lib/town/water/waterDepth.ts').WATER_LEVEL,lay=tl.trainLayout(),DS=tt.TRACK_DS;
  assert(B.spanB-B.spanA-2*tl.MAIN_COLUMN_HALF>=20,`channel ${(B.spanB-B.spanA).toFixed(1)} m`);
  for(let s=B.spanA;s<=B.spanB;s+=.5){const c=tt.bedAt(prof,s)-.55-WL;assert(c>=6,`clearance ${c.toFixed(2)} m at s ${s|0}`);}
  assert(!lay.piers.some(p=>p.s>B.spanA+1&&p.s<B.spanB-1),'nothing stands in the channel');assert.equal(lay.piers.filter(p=>p.main).length,2,'two main-span piers');
  const m=tt.trackAt(B.mid);assert.equal(kindAt(B.mid),K.Sea,'the channel is over the sea');assert(!tl.trainSwimBlocked(m.x,m.z),'boats and swimmers pass under the main span');
  const mp=lay.piers.find(p=>p.main);assert(tl.trainSwimBlocked(mp.x+mp.tz*(1.1+.85),mp.z-mp.tx*(1.1+.85)),'a swimmer meets a main pier column');
  let prev=null;for(let s=B.from-10;s<=B.to+10;s+=DS){const g=(tt.bedAt(prof,s+DS)-tt.bedAt(prof,s))/DS;assert(Math.abs(g)<=tt.BRIDGE_GRADE+1e-3,`bridge grade ${g.toFixed(4)} at ${s|0}`);
   if(prev!==null)assert(Math.abs(g-prev)<=tt.BRIDGE_GRADE*DS/tt.BRIDGE_CURVE*1.05+1e-4,`vertical curve at ${s|0}: ${prev.toFixed(4)} -> ${g.toFixed(4)}`);prev=g;}
  for(let s=S.south.s-tt.STATION_HALF;s<=S.south.s+tt.STATION_HALF;s+=1)assert(tt.bedAt(prof,s)<1e-6,`South station flat at ${s|0}`);
  for(let s=S.summit.s-tt.STATION_HALF;s<=S.summit.s+tt.STATION_HALF;s+=1)assert(Math.abs(tt.bedAt(prof,s)-tt.SUMMIT_STATION_BED)<1e-6,`Summit station flat at ${s|0}`);
  assert(/pierRows\.has\(i%n\)/.test(read('lib/town/trainWorld.ts')),'over the sea a catenary pole stands on a pier');}
 {const W=tt.TUNNEL.west,E=tt.TUNNEL.east,len=E.s-W.s;assert(len>160&&len<195,`tunnel ${len} m`);
  // (≤ 1 m off the portal-to-portal chord: the east portal sits 2.5 m out on the start of the curve since Nov 23, measured 0.92)
  for(let s=W.s+4;s<=E.s-4;s+=4){const p=tt.trackAt(s),dev=Math.abs((p.x-W.x)*(E.z-W.z)-(p.z-W.z)*(E.x-W.x))/Math.hypot(E.x-W.x,E.z-W.z);assert(dev<1,`tunnel straight (${dev.toFixed(2)} m off at ${s|0})`);
   if(s>W.s+6&&s<E.s-6){assert.equal(kindAt(s),K.Tunnel);assert(su.summitGround(p.x,p.z)>tt.TUNNEL_BED+6.2,`hill over the tube at ${s|0}`);}}}
 for(let s=tt.SUMMIT_TRACK.landWest;s<=tt.SUMMIT_TRACK.landEast;s+=3){if(tt.inTunnelS(s))continue;const p=tt.trackAt(s);assert(Math.abs(su.summitGround(p.x,p.z)-tt.summitBedAt(s))<.06,`Summit ground carved to the bed at s ${s|0}`);}
 {const st=tt.trackAt(S.summit.s);assert(Math.abs(su.summitGround(st.x,st.z)-tt.SUMMIT_STATION_BED)<.02,'Summit station on its flat');}
 // 4. the built world
 assert(world.train,'the Island Line builds');assert(world.train.movedProps()>=30,`small props stepped off the line (${world.train.movedProps()})`);
 const stationVending=L('lib/town/vendingCatalog.ts').VENDING_MACHINES.filter(m=>m.station);assert.equal(stationVending.length,5,'Phase 4: a drink machine on every platform');// they stand on the platform by design (tests/train-station-npcs.cjs places them)
 const near=obstacles.filter(o=>!o.train&&!stationVending.some(m=>Math.hypot(m.x-o.x,m.z-o.z)<.05)&&Math.max(o.w,o.d)<=3&&tl.trackPushOut(o.x,o.z,Math.max(o.w,o.d)/2));assert.equal(near.length,0,`colliders on the line: ${near.slice(0,4).map(o=>`${o.x|0},${o.z|0}`).join(' ')}`);
 for(const s of tt.TRAIN_STATIONS){const c=tt.trackAt(s.s),n=tt.leftNormal(c.tx,c.tz),hx=c.x+n.x*s.side*(s.id==='south'?4.4:5.6),hz=c.z+n.z*s.side*(s.id==='south'?4.4:5.6);
  assert(obstacles.some(o=>o.train&&Math.abs(o.x-hx)<o.w/2+.8&&Math.abs(o.z-hz)<o.d/2+.8),`${s.id}: the house is solid`);
  const px=c.x+n.x*s.side*3.4,pz=c.z+n.z*s.side*3.4;assert(world.walkSurfaces.some(w=>w.stepUp===.6&&Math.abs(px-w.x)<=w.w/2&&Math.abs(pz-w.z)<=w.d/2&&Math.abs(w.height-(prof.bed[Math.round(s.s/tt.TRACK_DS)%TR.n]+tt.STATION_PLATFORM_Y))<.01),`${s.id}: platform walkable, one step up`);}
 {const lay=tl.trainLayout();assert(lay.piers.length>=40,'trestle piers');assert(tl.trainSwimBlocked(lay.columns[0],lay.columns[1]),'a swimmer meets a pier column');
  const p=lay.piers[5];assert(!tl.trainSwimBlocked(p.x+p.tx*4,p.z+p.tz*4),'and swims between piers, under the deck');}
 assert(!world.obstacles.some(o=>o.train&&Math.abs(o.x-80)<1&&Math.abs(o.z+207)<1.5),'the North Beach path crossing stays open');
 // 5. heat and wiring
 const scene=new T.Scene();const boards=new Set();let tube=null;
 const w2=L('lib/town/world.ts').buildTown(scene);scene.traverse(o=>{if(o.name==='train-tunnel-tube')tube=o;if(o.isMesh&&o.material&&o.material.map&&o.material.map.image&&o.material.map.image.width===1024&&o.material.map.image.height===1024)boards.add(o.material);});
 assert(tube&&tube.parent&&tube.parent.name==='train-tunnel','the tunnel tube is its own mesh (visible at build for the warm compile; update() gates it)');
 assert(boards.size<=1,`one station board material (${boards.size})`);
 const cam=new T.PerspectiveCamera();cam.position.set(tt.TUNNEL.west.x-20,12,tt.TUNNEL.west.z+20);cam.updateMatrixWorld(true);w2.train.update(cam);/* Nov 26 2026 lit tunnel: near a portal the tube now SHOWS (its shader keeps only what is seen through a mouth); inside it is flagged */const tin=tube.material.userData.tubeIn;assert(tin?tube.visible&&tin.value===0:!tube.visible,'near a portal: lit tube shown with the outside flag (old: hidden)');{const m=tt.trackAt((tt.TUNNEL.west.s+tt.TUNNEL.east.s)/2);cam.position.set(m.x,tt.TUNNEL_BED+2,m.z);cam.updateMatrixWorld(true);w2.train.update(cam);assert(tube.visible,'shown inside the tube');if(tube.material.userData.tubeIn)assert(tube.material.userData.tubeIn.value===1,'inside flag');}
 cam.position.set(100,20,0);cam.updateMatrixWorld(true);w2.train.update(cam);assert(!tube.visible,'hidden in town');
 assert(/trainSwimBlocked\(x,z\)/.test(read('components/Town.tsx')),'Town: swimmers meet the piers');assert(/(?:\(yield\* )?buildTrainWorld(?:__steps)?\(/.test(read('lib/town/world.ts')),'world builds the line');
 // Nov 23 2026 owner fixes. (a) Walking on the line: feet on the sleepers on land rows, on the deck at every crossing (all 5,
 // the causeway's 16 m included), sloping down to the ground off the ballast; Town feeds it to rooftopTravel's surface.
 {const P=tl.trainLayout().profile;let n=0;
  for(let i=0;i<TR.n;i+=37){if(P.kind[i]!==K.Land||P.kind[(i+1)%TR.n]!==K.Land||tt.TRAIN_CROSSINGS.some(c=>Math.abs(c.s-i*tt.TRACK_DS)<12))continue;const p=tt.trackAt(i*tt.TRACK_DS+.5),bed=tt.bedAt(P,i*tt.TRACK_DS+.5),nn=tt.leftNormal(p.tx,p.tz);
   for(const v of [0,.6,-1.2]){const h=tl.trainWalkHeight(p.x+nn.x*v,p.z+nn.z*v);assert(Math.abs(h-(bed+tl.TRAIN_WALK_TOP))<.02,`on the line at s ${i*2} (${v} m): ${h.toFixed(2)} vs bed ${bed.toFixed(2)}`);}
   const off=tl.trainWalkHeight(p.x+nn.x*6,p.z+nn.z*6);assert(off===0,'6 m off the line: ground');n++;}
  assert(n>=18,'sampled land rows '+n);
  for(const c of tt.TRAIN_CROSSINGS)for(const du of [-c.width/2+.3,0,c.width/2-.3]){const p=tt.trackAt(c.s+du),bed=tt.bedAt(P,c.s+du),h=tl.trainWalkHeight(p.x,p.z);assert(Math.abs(h-(bed+.31))<.02,`crossing ${c.id} at ${du.toFixed(1)}: ${h.toFixed(2)}`);}
  assert(/trainWalkHeight\(x,z\)/.test(read('components/Town.tsx')),'Town: walk height on the line');}
 // (b) Beach props, lawns and decals keep 3 m off the ballast (foot ~1.9 m): umbrellas (centre) >= 4.5 m, lawn edges >= 4.9 m, decals guarded.
 {const near=(x,z,r)=>tt.trackNearest(x,z,r);const B=L('lib/town/beachLoungers.ts'),S=L('lib/town/shoreline.ts'),W=L('lib/town/westParkLayout.ts');
  const ums=[...B.PALM_COAST_UMBRELLAS,...S.NORTH_BEACH_UMBRELLAS,...world.assets.filter(a=>a.kind==='beach-umbrella')];
  for(const u of ums)assert(!near(u.x,u.z,4.5),`umbrella at ${u.x},${u.z} is off the line`);
  for(const l of W.PARK_LAWNS)for(let a=0;a<360;a+=4){const t=a*Math.PI/180;assert(!near(l.x+Math.cos(t)*l.rx,l.z+Math.sin(t)*l.rz,4.9),`lawn ${l.x},${l.z} edge off the line`);}
  assert(/offLine\(x,z\)&&/.test(read('lib/town/groundDecalSites.ts')),'decals keep off the line');
  // (c) the sand ribbon never folds over itself (coplanar layers flickered at the South beach's SE corner)
  const Q=S.SHORE_SAND;for(let i=0;i<Q.length;i++){const a=Q[i],b=Q[(i+1)%Q.length];assert((b.outer.x-a.outer.x)*(b.inner.x-a.inner.x)+(b.outer.z-a.outer.z)*(b.inner.z-a.inner.z)>0,`sand ribbon folds at ${a.outer.x.toFixed(0)},${a.outer.z.toFixed(0)}`);}}
 assert(!/requestAnimationFrame|setInterval|setTimeout/.test(read('lib/town/trainWorld.ts')+read('lib/town/trainTrack.ts')+read('lib/town/trainLayout.ts')),'nothing animates');
 // 6. Rail fixes (Nov 26 2026, owner 151: a crossing deck sat ~1 m off its path): every deck is centred on its path's centreline
 // (within 0.3 m) and at least as wide along the line as the path. The deck covers exactly c.s ± width/2 (trainWorld xingParts).
 {const tw=read('lib/town/trainWorld.ts');assert(/xingParts\(ra,rb\)/.test(tw)&&!/const xing=crossingAt\(a\.s\);/.test(tw),'the deck is cut to the crossing\'s exact span, not whole rows');
  const wp=L('lib/town/westParkLayout.ts'),cc=L('lib/town/coralCay.ts'),areas=world.surfaceAreas.filter(r=>r.kind==='path'),inR=(x,z,r)=>Math.abs(x-r.x)<=r.w/2&&Math.abs(z-r.z)<=r.d/2;
  const roadD=(x,z)=>{let m=1e9;for(const q of cc.CAUSEWAY_PATH)m=Math.min(m,Math.hypot(q.x-x,q.z-z));return m;};
  const rows=[],bad=[];
  for(const c of tt.TRAIN_CROSSINGS){const p=tt.trackAt(c.s);
   // the path feature under the line at the crossing: one paving rect, a west-park trail, or the causeway road (|d| <= its 14 m deck / 2)
   const rect=areas.find(r=>inR(p.x,p.z,r)),on=wp.onWalkPath(p.x,p.z,0)?(x,z)=>wp.onWalkPath(x,z,0):rect?(x,z)=>inR(x,z,rect):roadD(p.x,p.z)<7?(x,z)=>roadD(x,z)<=7:null;
   if(!on){rows.push(`${c.id}: open beach (no drawn path)`);continue;}
   let lo=0,hi=0;while(lo>-30&&on(...(q=>[q.x,q.z])(tt.trackAt(c.s+lo-.05))))lo-=.05;while(hi<30&&on(...(q=>[q.x,q.z])(tt.trackAt(c.s+hi+.05))))hi+=.05;
   const mid=(lo+hi)/2,w=hi-lo;rows.push(`${c.id}: path ${w.toFixed(1)} m, off ${mid.toFixed(2)}`);
   if(w>2*c.width+4)continue;// a plaza (the Beach Kitchen square's paving is one sheet of columns): the deck only has to lie on it
   if(Math.abs(mid)>.3)bad.push(`${c.id}: deck centre ${mid.toFixed(2)} m from its path's centreline`);if(c.width<w-.1)bad.push(`${c.id}: deck ${c.width} m < path ${w.toFixed(2)} m`);}
  if(process.env.XING_LIST)console.log(rows.join('\n'));assert.deepEqual(bad,[],'crossing decks on their paths');}
 console.log('train-track: ok');
})().catch(e=>{console.error(e);process.exit(1);});

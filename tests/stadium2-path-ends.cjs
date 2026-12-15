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
  if(SL.S2_SHUTTLE_ON/* round5-traffic: no paved halt links with the bus service off */)for(const l of SL.SHUTTLE_LINKS)for(const p of [l.from,l.to])if(!paved(p[0],p[1]))bad.push('shuttle link end '+p);
  {const RL=L('lib/town/stadium2/railStops.ts').S2_RAIL_LINKS.filter(l=>l[0]<-74);/* the new land's rail links: each one's far end (the platform end is on its platform) */for(const [,,x,z] of RL)if(!paved(x,z))bad.push('rail link end '+x+','+z);}
  const top=S2.S2_GATE_WALK.path[2];if(!PW.onS2Walk(top[0]+.5,top[1]))bad.push('stair top off the apron');none(bad);});
 await ok('3. no path WEAR rect over mesh paving: the walk, its aprons, the gate walk, the shuttle road + links and the ramp register as paving',()=>{
  const bad=W.surfaceAreas.filter(a=>a.kind==='path'&&a.x<-74&&Math.min(a.w,a.d)<=7/* wider: a square, no wear */&&!(WP.onApron(a.x,a.z,0)&&a.x>-206)/* the forecourt's walks lie in the apron's square (no wear: surfaceEdges square) */&&(PW.onS2Walk(a.x,a.z,-.3)||(()=>{const n=SL.shuttleNearest(a.x,a.z,SL.SHUTTLE_ROAD.half);return !!n;})()||inRect(a.x,a.z,{x:(R.x0+R.x1)/2,z:R.z,w:Math.abs(R.x1-R.x0),d:R.w}))).map(a=>[+a.x.toFixed(1),+a.z.toFixed(1),+a.w.toFixed(1),+a.d.toFixed(1)]);
  const n=W.surfaceAreas.filter(a=>a.kind==='paving').length;console.log(`     ${n} paving areas`);assert.ok(n>50,'paving areas '+n);none(bad,'path rects on mesh paving');});
 /* ROUND4-Q7 (owner Dec 13: "fix this path so it goes to the train brown part and to the beach. make it feel seamless"): the test used to
    count a trail whose `to` is 'beach' as ended, wherever it stopped (the Gate B trail ended in the lawn, 43 m short of its crossing). */
 const TT=L('lib/town/trainTrack.ts');
 await ok('4. every trail meant for the beach ENDS ON SAND (not in the lawn)',()=>{const bad=[];for(const t of WP.PARK_TRAILS){if(t.to!=='beach')continue;const p=WP.trailPoints(t),e=p[p.length-1];
  /* a trail whose end another trail continues (the shuttle's south footpath -> 'south-east-beach') is a join, not an end */const joined=WP.PARK_TRAILS.some(q=>q!==t&&Math.hypot(q.curve[0][0]-e[0],q.curve[0][1]-e[1])<.05);
  if(!joined&&WP.onGrass(e[0],e[1]))bad.push(t.id+' ends in the lawn at '+e.map(v=>v.toFixed(1)));}none(bad);});
 await ok('5. a trail crosses the Island Line ONLY on a crossing deck, square to it (its footprint inside the deck, the posts clear)',()=>{const bad=[];
  for(const t of WP.PARK_TRAILS){const p=WP.trailPoints(t);for(let i=1;i<p.length;i++){const a=TT.trackNearest(p[i-1][0],p[i-1][1],30),b=TT.trackNearest(p[i][0],p[i][1],30);if(!a||!b)continue;
   const sa=a.side*a.d,sb=b.side*b.d;if(Math.abs(a.s-b.s)>5)continue;if(Math.sign(sa)===Math.sign(sb))continue;/* this segment crosses the centre line */
   const c=TT.TRAIN_CROSSINGS.find(c=>Math.abs(c.s-a.s)<c.width/2+1);if(!c){bad.push(t.id+' crosses the line off any deck at s '+a.s.toFixed(1));continue;}
   const dx=p[i][0]-p[i-1][0],dz=p[i][1]-p[i-1][1],l=Math.hypot(dx,dz),k=TT.trackAt(c.s),n={x:k.tz,z:-k.tx},ac=Math.abs((dx*k.tx+dz*k.tz)/l),cr=Math.abs((dx*n.x+dz*n.z)/l),slope=ac/cr;
   const foot=WP.TRAIL_WIDTH/2/cr;/* half the trail's footprint along the line */const off=Math.abs(a.s+(b.s-a.s)*(sa/(sa-sb))-c.s);
   if(off+foot>c.width/2+.05)bad.push(`${t.id} at ${c.id}: footprint ${(off+foot).toFixed(2)} > deck half ${c.width/2}`);
   if(c.skew!=null&&Math.abs(slope-Math.abs(c.skew))>.05)bad.push(`${t.id} at ${c.id}: crosses at ${slope.toFixed(2)} m along per m, the posts expect ${c.skew}`);
   console.log(`     ${t.id} over ${c.id}: centre ${off.toFixed(2)} m off the deck centre, footprint half ${foot.toFixed(2)} of ${c.width/2}, slope ${slope.toFixed(2)}`);}}
  none(bad);});
 await ok('6. the stadium world\'s footpath crossings: each deck has a trail or a WEEK-W4 west path over it (0 known open)',()=>{const WPs=LS.s2WestPaths();
  const lines=WP.PARK_TRAILS.map(t=>WP.trailPoints(t)),bad=[];for(const c of TT.TRAIN_CROSSINGS.filter(c=>c.ped)){const k=TT.trackAt(c.s);if(k.x>-90)continue;/* the stadium world (x < -90) */
   const has=lines.some(ln=>ln.some(q=>Math.hypot(q[0]-k.x,q[1]-k.z)<1.5))||WPs.some(p=>{const a=p.inland[p.inland.length-1],b=p.beach[0];const t=((k.x-a[0])*(b[0]-a[0])+(k.z-a[1])*(b[1]-a[1]))/((b[0]-a[0])**2+(b[1]-a[1])**2);return t>0&&t<1&&Math.hypot(a[0]+(b[0]-a[0])*t-k.x,a[1]+(b[1]-a[1])*t-k.z)<.3;});
   if(!has)bad.push(c.id+' ('+k.x.toFixed(1)+','+k.z.toFixed(1)+') has no path over it');}
  none(bad);});
 /* WEEK-W4: the two west crossings' paths (landscape.ts S2_WEST_PATHS): from the platform's ends, square onto each deck's path line, the
    footprint inside the deck (posts clear), over to the sand; no collider on them; clear of the line except on the deck */
 await ok('7. the west crossing paths: platform end -> deck (centred, on its path line, footprint inside, stops at the deck feet) -> sand; no collider; off the line',()=>{const P=LS.S2_WEST_PATHS,bad=[];
  for(const p of LS.s2WestPaths()){const c=TT.TRAIN_CROSSINGS.find(q=>q.id===p.id),k=TT.trackAt(c.s),n={x:k.tz,z:-k.tx};
   const s0=p.inland[0],plat=W.walkSurfaces.filter(s=>s.height>.5&&inRect(s0[0]+(p.inland[1][0]-s0[0])*-.1,s0[1]+(p.inland[1][1]-s0[1])*-.1,s,.35));if(!plat.length)bad.push(p.id+' does not start at the platform end');
   const a=p.inland[p.inland.length-1],b=p.beach[0],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),cr=Math.abs((dx*n.x+dz*n.z)/l),al=Math.abs((dx*k.tx+dz*k.tz)/l);
   const sk=c.skew??0;if(Math.abs(al/cr-Math.abs(sk))>.06)bad.push(`${p.id}: crosses at ${(al/cr).toFixed(2)} m along per m, the posts expect ${sk}`);
   const foot=P.w/2/cr;if(foot>c.width/2-.15)bad.push(`${p.id}: footprint half ${foot.toFixed(2)} > deck half ${c.width/2} - 0.15`);
   for(const q of [a,b]){const h=TT.trackNearest(q[0],q[1],30);if(!h||Math.abs(h.d-P.foot)>.25)bad.push(p.id+' stops '+(h?h.d.toFixed(2):'?')+' m off the line (deck foot '+P.foot+')');}
   const e=p.beach[p.beach.length-1];if(WP.onGrass(e[0],e[1]))bad.push(p.id+' beach end in the lawn');
   const all=[...p.inland,...p.beach];for(let i=0;i<p.inland.length-1;i++){const q=p.inland[i],h=TT.trackNearest(q[0],q[1],30);if(h&&h.d<P.w/2+1.6)bad.push(p.id+' inland run '+h.d.toFixed(2)+' m from the line at '+q.map(v=>v.toFixed(1)));}
   for(const o of on.obstacles){if(o.train)continue;for(const q of all)if(Math.abs(o.x-q[0])<o.w/2+P.w/2&&Math.abs(o.z-q[1])<o.d/2+P.w/2){bad.push(p.id+' collider at '+o.x.toFixed(1)+','+o.z.toFixed(1));break;}}
   console.log(`     ${p.id}: ${all.length} points, deck crossing ${(al/cr).toFixed(2)} along per m (posts ${sk}), footprint half ${foot.toFixed(2)} of ${c.width/2}`);}
  none(bad);});
 /* WEEK-W4: the Kick-about Sands halt path (roadLink.ts RL_HALT_PATH): the north zebra's landing -> the platform, one continuous strip */
 await ok('8. the north zebra\'s landing connects to the Kick-about Sands platform: one strip from the pavement\'s edge to under the platform\'s back edge, over the whole ribbon, clear of the shelter + lamp',()=>{
  const RL=L('lib/town/stadium2/roadLink.ts'),H=RL.RL_HALT_PATH,P=RL.RL_HALT_LINE,bad=[];if(Math.abs(P[0][1]-H.z0)>1e-6||Math.abs(P[0][0]-RL.RL_FOOT_X.north)>1)bad.push('start '+P[0]+' not on the zebra landing (x '+RL.RL_FOOT_X.north.toFixed(2)+')');
  let L0=0;for(let i=1;i<P.length;i++){const d=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);if(d>6.5)bad.push('gap '+d.toFixed(2)+' at '+i);L0+=d;}
  const e=P[P.length-1],plat=W.walkSurfaces.filter(s=>s.height>.5&&inRect(e[0],e[1]-.5,s));if(!plat.length)bad.push('the end '+e.map(v=>v.toFixed(2))+' is not at the platform');
  const ne=WP.PARK_TRAILS.find(t=>t.id==='north-east'),rib=WP.trailPoints(ne).filter(q=>q[1]<H.z0-.5);let s=0;for(const q of rib){let best=1e9,at=0;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dz)/(dx*dx+dz*dz))),d=Math.hypot(a[0]+dx*t-q[0],a[1]+dz*t-q[1]);if(d<best){best=d;at=i;}}
   let sAt=0;for(let i=1;i<at;i++)sAt+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);if(best+WP.TRAIL_WIDTH/2*(q[1]<-186?.85:1)>RL.rlHaltHalf(sAt,L0)+.05)bad.push('ribbon edge out at '+q.map(v=>v.toFixed(1)));s++;}
  const hw=H.wEnd/2;for(const o of on.obstacles)if(Math.abs(o.x-e[0])<o.w/2+hw&&o.z>e[1]-.2&&o.z<e[1]+6)bad.push('collider at the end '+o.x.toFixed(2)+','+o.z.toFixed(2));
  console.log(`     ${P.length} points, ${L0.toFixed(1)} m, covers ${s} ribbon points, ends at ${e.map(v=>v.toFixed(2))}`);none(bad);});
 console.log(failed?`\n${failed} FAILED`:'\nstadium2-path-ends: all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});

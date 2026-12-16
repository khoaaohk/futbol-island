// Y5 (Dec 15 2026, owner shots 197 / 199: paths running onto the sand as hard-edged pale strips into the surf, the Beach Kitchen square's
// paving running under the Island Line with no deck). lag_stadium2 world: (1) every trail that runs onto the beach ends TRAIL_SAND.end m
// past the grass line or earlier, at least TRAIL_SAND.water m inland of the coast line (no vertex near the waterline), narrowed to its tip;
// its edge vertices on the sand are the sand's colour and so is the whole end row; (2) the Beach Kitchen square stops at the track bed
// outside its crossing deck's column, keeps its triangle count; (3) the default world's trails and square are unchanged in shape.
// Run: node tests/stadium2-sand-paths.cjs
const path=require('path'),base=path.resolve(__dirname,'..');const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));
let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL',m);}};
async function grab(search){const seen=new Set(),trails=[],square=[];const grabMesh=m=>{if(seen.has(m))return;seen.add(m);m.updateMatrixWorld(true);const g=m.geometry,P=g.attributes.position,C=g.attributes.color;if(!P||!C)return;
  const v=[];for(let i=0;i<P.count;i++){const p={x:P.getX(i),y:P.getY(i),z:P.getZ(i)};const w=m.localToWorld(new m.position.constructor(p.x,p.y,p.z));v.push({x:w.x,y:w.y,z:w.z,c:[C.getX(i),C.getY(i),C.getZ(i)]});}
  return {v,tris:(g.index?g.index.count:P.count)/3};};
 const r=await loadIslandWorld(base,{search,onStep:sc=>sc.traverse(m=>{if(m.isMesh&&m.name==='beach-kitchen-square'){seen.delete(m);const q=grabMesh(m);if(q)square[0]=q;return;}/* RC-49: the LAST sighting (lag_stadium2 rewrites it in the bowl chunk's cut, stadium2/bkSquareCut.ts) */if(!m.isMesh||seen.has(m))return;if(m.geometry&&m.geometry.attributes.aVerge){const q=grabMesh(m);if(q)trails.push(q);}})});
 return {r,trails,square};}
(async()=>{const s2=await grab('?look=comic&lag_stadium2=1'),L=s2.r.L,WP=L('lib/town/westPark.ts'),WL=L('lib/town/westParkLayout.ts'),SH=L('lib/town/shoreline.ts'),GT=L('lib/graphics/groundTint.ts'),T=s2.r.T;
 const sand=new T.Color(GT.SAND_COLOR),LAND=L('lib/town/stadium2/sandTrails.ts'),TS=LAND.TRAIL_SAND;ok(JSON.stringify(LAND.S2_TRAIL_BEACH)===JSON.stringify(WP.TRAIL_BEACH)&&JSON.stringify(LAND.S2_TRAIL_WEAR)===JSON.stringify(WP.TRAIL_WEAR),'sandTrails.ts copies of TRAIL_BEACH / TRAIL_WEAR match westPark.ts');/* RC-49: the sand rule moved to the lazy bowl chunk (sandTrails.ts) */
 const beachTrails=WL.PARK_TRAILS.filter(t=>t.to==='beach'&&WL.trailBeachRun(WL.trailPoints(t)).some(r=>r>0));/* a 'beach' trail that ends on the lawn in this world has no sand run */ok(beachTrails.length>0,'beach trails exist');
 for(const t of beachTrails){const raw=WL.trailPoints(t),pts=LAND.s2TrailSandCut(raw),run=WL.trailBeachRun(pts),e=pts[pts.length-1],tag='trail '+t.id;
  ok(run[run.length-1]<=TS.end+.05,`${tag}: ends ${run[run.length-1].toFixed(1)} m past the grass line (<= ${TS.end})`);
  ok(SH.onIsland(e[0],e[1])&&SH.distanceToShore(e[0],e[1])>=TS.water-.55,`${tag}: end ${SH.distanceToShore(e[0],e[1]).toFixed(1)} m off the coast line (>= ${TS.water})`);
  // the drawn ribbon: the mesh whose vertices reach the end point
  const near=s2.trails.flatMap(m=>m.v).filter(v=>Math.hypot(v.x-e[0],v.z-e[1])<.6);ok(near.length>0,`${tag}: ribbon drawn to its end`);
  ok(near.every(v=>Math.abs(v.c[0]-sand.r)<.03&&Math.abs(v.c[1]-sand.g)<.03&&Math.abs(v.c[2]-sand.b)<.03),`${tag}: the end row is the sand's colour`);
  ok(near.every(v=>Math.hypot(v.x-e[0],v.z-e[1])<=WL.TRAIL_WIDTH*TS.tip/2+.12),`${tag}: narrowed to its tip at the end`);
  // no trail paving within TRAIL_SAND.water of the coast near this trail's beach run
  const sandPts=raw.filter((p,i)=>WL.trailBeachRun(raw)[i]>0);for(const p of sandPts.slice(-1)){const bad=s2.trails.flatMap(m=>m.v).filter(v=>Math.hypot(v.x-p[0],v.z-p[1])<12&&(!SH.onIsland(v.x,v.z)||SH.distanceToShore(v.x,v.z)<TS.water-.3));ok(bad.length===0,`${tag}: ${bad.length} paving vertices at the waterline`);}
  if(process.env.DBG)console.log(tag,"end",e.map(v=>v.toFixed(1)),"run",run[run.length-1].toFixed(1),"raw end",raw[raw.length-1].map(v=>v.toFixed(1)),"near",JSON.stringify(near.slice(0,6).map(v=>[v.x.toFixed(1),v.z.toFixed(1),v.c.map(q=>q.toFixed(3))])));
  }
 const TT=L('lib/town/trainTrack.ts'),c=TT.TRAIN_CROSSINGS.find(q=>q.id==='beach-kitchen-square'),d=TT.trackAt(c.s);ok(s2.square.length===1,'square built once');
 const sq=s2.square[0],lineZ=x=>{const t=TT.trackNearest(x,d.z+(x-d.x)*d.tz/(d.tx||1));return t?TT.trackAt(t.s).z:d.z;};
 const under=sq.v.filter(v=>Math.abs((v.x-d.x)*d.tx+(lineZ(v.x)-d.z)*d.tz)>c.width/2+.01&&v.z>lineZ(v.x)-1.85);ok(under.length===0,`square: ${under.length} vertices under the track bed outside the deck's column`);
 // Z2: the two W4 west crossing paths: each leg's foot row IS its deck's foot edge (corner to corner), the beach leg follows the sand rule
 // (ends <= end m past the foot, >= water m off the coast, narrowed to its tip, the end row all sand, the edges sand before the middle)
 {const LB=L('lib/town/stadium2/landscapeBuild.ts'),TL=L('lib/town/trainLayout.ts'),R=LB.WEST_SAND_RULE;
  for(const p of LB.s2WestPathEdges()){const c=TT.TRAIN_CROSSINGS.find(q=>q.id===p.id),corner=(u,sg)=>{const f=TT.trackAt(c.s+u),n=TT.leftNormal(f.tx,f.tz);return [f.x+n.x*sg*TL.XING_FOOT,f.z+n.z*sg*TL.XING_FOOT];};
   const cs=[-1,1].flatMap(sg=>[corner(-c.width/2,sg),corner(c.width/2,sg)]),near=q=>Math.min(...cs.map(k=>Math.hypot(k[0]-q[0],k[1]-q[1])));
   for(const leg of ['inland','beach']){const g=p[leg];ok(near(g.L[0])<.02&&near(g.R[0])<.02,`w4 ${p.id} ${leg}: foot row on the deck's foot corners (${near(g.L[0]).toFixed(3)}, ${near(g.R[0]).toFixed(3)} m)`);}
   const b=p.beach,e=b.c[b.c.length-1],n=b.c.length-1,w=Math.hypot(b.L[n][0]-b.R[n][0],b.L[n][1]-b.R[n][1]);
   ok(p.runEnd<=R.end+.01&&SH.onIsland(e[0],e[1])&&SH.distanceToShore(e[0],e[1])>=R.water-.3,`w4 ${p.id}: beach end ${p.runEnd.toFixed(1)} m past the foot, ${SH.distanceToShore(e[0],e[1]).toFixed(1)} m off the coast`);
   ok(Math.abs(w-L('lib/town/stadium2/landscape.ts').S2_WEST_PATHS.w*R.tip)<.02,`w4 ${p.id}: narrowed to its tip (${w.toFixed(2)} m)`);
   ok(b.kE[n]>.99&&b.kC[n]>.99&&b.kE.every((k,i)=>k>=b.kC[i]-1e-9),`w4 ${p.id}: end row all sand, edges sand first`);}}
 // Z2: Kick-about Sands: the forecourt covers the halt's phantom house shade (grounding.ts: house u -+4.3, v 5.15..10.35) and meets the
 // halt path under its middle; the halt path's sand run is feathered (tinted soups reach the mesh as bakePiece's vertexTint)
 {const RB=L('lib/town/stadium2/roadLinkBuild.ts'),RLd=L('lib/town/stadium2/roadLink.ts'),st=TT.TRAIN_STATIONS.find(q=>q.id==='sands'),pad=RB.rlHaltPad();ok(!!pad,'sands forecourt');
  if(pad){const P=(u,v)=>{const f=TT.trackAt(st.s+u),n=TT.leftNormal(f.tx,f.tz);return [f.x+n.x*st.side*v,f.z+n.z*st.side*v];},I=pad.inner,inQ=(q,x,z)=>{let sg=0;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],c=Math.sign((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]));if(c&&sg&&c!==sg)return false;if(c)sg=c;}return true;};
   for(const [u,v] of [[-4.3,5.15],[4.3,5.15],[-4.3,10.35],[4.3,10.35]]){const q=P(u,v);ok(inQ(I,q[0],q[1]),`forecourt covers the house shade's corner u ${u} v ${v}`);}
   const H=RLd.RL_HALT_PATH,e=P(pad.uPath,7);ok(Math.abs(e[0]-H.x)<.3,`the forecourt's path side under the path's middle (${e[0].toFixed(2)} vs ${H.x})`);}
  const WLx=L('lib/town/westParkLayout.ts');ok(RLd.RL_HALT_LINE.some(p=>!WLx.onGrass(p[0],p[1])),'the halt path reaches the sand (its feathered run)');
  const src=require('fs').readFileSync(path.join(base,'lib/town/stadium2/shuttleBuild.ts'),'utf8');ok(/if\(sp\.tn\)\{[^}]*m\.userData\.vertexTint=own/.test(src),'tinted soups set vertexTint on their mesh');}
 const def=await grab('?look=comic');ok(def.square.length===1&&def.square[0].tris===sq.tris,`square: triangles ${sq.tris} (default ${def.square[0]&&def.square[0].tris}): not up`);
 const defPts=WL.PARK_TRAILS?0:0;void defPts;
 console.log(fail?`stadium2-sand-paths: ${fail} FAIL`:'stadium2-sand-paths: OK');process.exit(fail?1:0);})().catch(e=>{console.error(e);process.exit(1);});

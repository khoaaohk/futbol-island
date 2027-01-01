// Comic look: Summit Isle's hillside (lib/town/comicSummit.ts; Nov 28 2026). Builds the island twice in Node (shipped, comic) and checks:
// the shipped look is untouched by the pass (same Summit meshes); the comic pass adds NO draw (same Summit mesh count: the slopes only
// change material); every rigged tree keeps its place, rig and id (the scenery trees are not tree sites); the trails, the goat track,
// the Island Line, the terrace and the pitch walkway stay clear of everything the pass adds; rocks bigger than a pebble are solid;
// the goat track climbs the west face off the open line; the cuttings stand outside both portals; a triangle budget; the hill's
// ink rule and pennant kit are in place.   usage: node tests/comic-summit.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const summitMeshes=scene=>{const out=[];scene.traverse(o=>{if(o.isMesh&&/^summit-isle-/.test(o.material&&o.material.name||''))out.push(o);});return out;};// the batching pass merges by material: Summit's are summit-isle-ground / -hill / -sand / -props
 const sites=L=>L('lib/town/summitIsleWorld.ts').SUMMIT_TREE_SITES.map(t=>[t.kind,t.x.toFixed(3),t.z.toFixed(3),t.y.toFixed(3),t.size.toFixed(3),t.tid,t.form||'',t.fruit||'',t.rig.baseR.toFixed(3)].join('|'));
 const count=m=>(m.geometry.index?m.geometry.index.count:m.geometry.getAttribute('position').count)/3;
 const plain=await loadIslandWorld(base,{}),pm=summitMeshes(plain.scene),ps=sites(plain.L),pTris=pm.reduce((n,m)=>n+count(m),0);
 assert.equal(plain.L('lib/town/comicSummit.ts').SUMMIT_HILL_STATS.triangles,0,'shipped look: the hillside pass does not run');
 assert.ok(!pm.some(m=>m.material.name==='summit-isle-hill'),'shipped look: the slopes keep the shared ground material');
 const {L,scene,obstacles}=await loadIslandWorld(base,{search:'?look=comic'}),cm=summitMeshes(scene),cs=sites(L);
 const CS=L('lib/town/comicSummit.ts'),SI=L('lib/town/summitIsle.ts'),TT=L('lib/town/trainTrack.ts'),SW=L('lib/town/summitIsleWorld.ts'),S=CS.SUMMIT_HILL_STATS;
 // 1. no new draw; the slopes carry the hill material
 assert.equal(cm.length,pm.length,`same Summit meshes (${pm.length}) in both looks: the pass adds no draw call`);
 assert.ok(cm.filter(m=>m.material.name==='summit-isle-hill').length>=6,'the slope sectors use the hill material');
 {const pitch=cm.filter(m=>m.material.name==='summit-isle-pitch');assert.equal(pitch.length,1,'the pitch: one piece, one draw, lines included');assert.equal(pitch[0].material.customProgramCacheKey(),'ground-tint-pitch','in the pitches\' own mown grass paint (Dec 30 2026)');assert.equal(cm.filter(m=>m.material.name==='summit-isle-ground').length,0,'nothing else wears the plain ground paint');}
 // 2. rigged trees unchanged
 // (before this pass the comic look already planned one orchard tree fewer: the toposcope's collider stands where (617.0, 97.8) grew, and the
 // orchard's sizes / forms follow its sequence. So: every comic tree site is a shipped site, 129 of the shipped 130, nothing new.)
 {const xz=t=>t.split('|').slice(0,3).join('|'),P=new Set(ps.map(xz));assert.ok(cs.every(t=>P.has(xz(t))),'every rigged tree / palm stands where the shipped look has one');assert.equal(cs.length,129,'rigged tree sites (shipped '+ps.length+')');}
 for(const t of S.treeSpots)assert.ok(!SW.SUMMIT_TREE_SITES.some(q=>Math.hypot(q.x-t.x,q.z-t.z)<1.2),'a scenery tree is not a tree site and stands clear of them');
 // 3. counts and budget
 const cTris=cm.reduce((n,m)=>n+count(m),0),added=cTris-pTris;
 assert.ok(S.trees>=60&&S.rocks>=30&&S.bushes>=50&&S.flowers>=250&&S.posts>=20&&S.walls>=6,'clumps, outcrops, gorse, flowers, fence and cuttings are there: '+JSON.stringify({...S,spots:0,treeSpots:0}));
 assert.ok(['outcrop','bench','shrine','cutting'].every(k=>S.spots.some(s=>s.kind===k)),'outcrops, benches, the shrine and the cuttings were placed');
 assert.ok(added<34000,`Summit triangles added by the comic pass: ${added} (ceiling 34000; of them the hill dressing ${S.triangles})`);
 // 4. everything stands clear: trails, line, terrace
 const lineOpen=(x,z,r)=>{const h=TT.trackNearest(x,z,r);return !!h&&!TT.inTunnelS(h.s);};
 for(const t of S.treeSpots){assert.ok(SI.summitTrailDistance(t.x,t.z)>3.4,'tree off the trails');assert.ok(SI.terraceWeight(t.x,t.z)<=0,'tree off the terrace');assert.ok(!lineOpen(t.x,t.z,4.4),'tree off the Island Line');assert.ok(SI.summitGround(t.x,t.z)>1,'tree on the island');}
 const isle=obstacles.filter(o=>Math.abs(o.x-SI.SUMMIT_PEAK.x)<200&&Math.abs(o.z-SI.SUMMIT_PEAK.z)<200),hit=(x,z,m)=>isle.find(o=>Math.abs(o.x-x)<o.w/2+m&&Math.abs(o.z-z)<o.d/2+m);
 // TESTS-TRIAGE Dec 9 2026: pocket bridges only fill sub-0.64 m gaps a walker cannot pass anyway (e.g. fence post to bench at 653.3,120.0): not new obstacles, a07ca051c
 const pIsle=plain.obstacles.filter(o=>Math.abs(o.x-SI.SUMMIT_PEAK.x)<200&&Math.abs(o.z-SI.SUMMIT_PEAK.z)<200),key=o=>o.x.toFixed(2)+','+o.z.toFixed(2),was=new Set(pIsle.map(key)),added2=isle.filter(o=>!o.pocket&&!was.has(key(o))&&!pIsle.some(p=>Math.hypot(p.x-o.x,p.z-o.z)<.05&&p.w>=o.w-.03&&p.d>=o.d-.03));// GROUND-FIX: the same thing, its box rounded or made smaller, is not a new one
 // GROUND-FIX (Dec 22 2026): the trails' 1.7 m and the line's 2.2 m are measured from the box's edge, a point every 10 cm (a circle round its long side reached 3.29 m from the 2.1 m long
 // station piece at 597.16,-76.71, which stands on the platform, its edge 2.73 m from the track's centre).
 const outline=o=>{const t=o.turn??{x:1,z:0,hl:o.w/2,hw:o.d/2},P=[],n=Math.max(2,Math.ceil(Math.max(t.hl,t.hw)*20));for(let i=0;i<=n;i++){const k=2*i/n-1;for(const [a,c] of [[k*t.hl,t.hw],[k*t.hl,-t.hw],[t.hl,k*t.hw],[-t.hl,k*t.hw]])P.push([o.x+a*t.x+c*t.z,o.z+a*t.z-c*t.x]);}return P;};
 // The one thing nearer: the name sign of the Coral Cay station, solid from post to post since Dec 22. It stands on the platform, which begins 1.45 m from the track's
 // centre (trainRide.ts PLATFORM_EDGE); its end is at 1.88 m, clear of the train and of who rides on its roof.
 const SIGN=new Set(['613.24,-76.72']);
 for(const o of added2){assert.ok(outline(o).every(([x,z])=>SI.summitTrailDistance(x,z)>1.7),`a new collider on a trail at ${key(o)}`);assert.ok(outline(o).every(([x,z])=>!lineOpen(x,z,SIGN.has(key(o))?1.8:2.2)),`a new collider on the Island Line at ${key(o)}`);}
 const F=SI.SUMMIT_FENCE,TE=SI.TERRACE;// GROUND-FIX (Dec 22 2026): the sign at 645.50,132.82 has stood there all along and is solid from post to post now (owner: "these signs should not be able to
 // walk through"); 1.33 m stay free between it and the fence, and behind it is open grass.
 for(const o of added2)assert.ok(key(o)==='645.50,132.82'||!(Math.abs(o.x-TE.x)<F.halfX+2.2&&Math.abs(o.z-TE.z)<F.halfZ+2.2),`a new collider in the pitch walkway at ${key(o)}`);
 // 5. rocks are solid
 // GROUND-FIX (Dec 22 2026): 30 of the 76 have boxes that fit the rock as it is drawn (colliderFixes.ts; its table names the old box they stand for): those are solid at the rock's middle.
 const CF=L('lib/town/colliderFixes.data.ts').COLLIDER_FIXES,{insideObstacle}=L('lib/town/simulation.ts'),fitted=r=>CF.swaps.some(([b])=>Math.abs(b[0]/100-r.x)<.011&&Math.abs(b[1]/100-r.z)<.011)&&isle.some(o=>!o.pocket&&insideObstacle(r.x,r.z,o,0));
 for(const r of SW.SUMMIT_ROCK_SITES)if(r.reach>=SW.SUMMIT_PEBBLE)assert.ok(isle.some(o=>Math.hypot(o.x-r.x,o.z-r.z)<.05&&o.w>=r.reach*2-.01)||fitted(r),`a rock bigger than a pebble has its collider: ${r.x.toFixed(2)},${r.z.toFixed(2)}`);
 // 6. the goat track: on the island, climbing, off the open line, nothing standing on it
 const g=CS.goatTrack();assert.ok(g.length>80,'goat track length '+g.length);
 assert.ok(SI.summitGround(g[g.length-1].x,g[g.length-1].z)-SI.summitGround(g[0].x,g[0].z)>35,'the goat track climbs the hill');
 for(const p of g){assert.ok(SI.summitGround(p.x,p.z)>1&&SI.terraceWeight(p.x,p.z)<=0,'goat track on the slopes');assert.ok(!lineOpen(p.x,p.z,8.9),'goat track off the open line');const o=hit(p.x,p.z,.3);assert.ok(!o,`something stands on the goat track at ${p.x.toFixed(1)},${p.z.toFixed(1)}`);}
 // 7. the cuttings stand outside both portals, beside the line (not on it)
 for(const p of [TT.TUNNEL.west,TT.TUNNEL.east])assert.ok(S.spots.some(s=>s.kind==='cutting'&&Math.hypot(s.x-p.x,s.z-p.z)<26),'a cutting by each portal');
 for(const s of S.spots.filter(s=>s.kind==='cutting')){const h=TT.trackNearest(s.x,s.z,12);assert.ok(h&&h.d>4.3,'the retaining wall stands clear of the track');}
 // 8. the hill's ink rule, the material's mark, the pennants
 const look=fs.readFileSync(path.join(base,'lib/graphics/comicLook.ts'),'utf8'),sw=fs.readFileSync(path.join(base,'lib/town/comicSummit.ts'),'utf8');
 assert.ok(look.includes('smoothstep(30.,60.,lap/(grad+1e-6+px.a*.08))'),'comicLook: hill ground (alpha 0.25) carries no fold ink');
 assert.ok(sw.includes("gl_FragColor.a=uComicMark+.25*(1.-uComicMark);"),'the hill material marks its pixels 0.25');
 const K=L('lib/town/comicPark.ts'),D=L('lib/town/comicParkDress.ts'),pk=K.pennantLine(3,10,Math.PI/2).body;
 assert.ok(pk.cloth&&pk.triangles<420,'pennant line: cloth records, '+pk.triangles+' triangles');
 assert.equal(D.SUMMIT_TOP.rows.filter(r=>r[0]==='pennants').length,2,'two pennant lines on the summit');
 // 9. Nov 29: near = the island's grass (owner: "why is the summit grass looks different than the rest of the island")
 {const G=CS.SUMMIT_GRASS_FADE,E=CS.SUMMIT_TRAIL_EDGE,SH=L('lib/town/shoreline.ts'),T=require(path.join(base,'node_modules/three'));
  assert.equal(CS.SUMMIT_LAWN,SH.INTERIOR_GRASS_COLOR,'Summit near grass = the island lawn green');
  assert.ok(G.full>=60&&G.gone-G.full>=90,`fade: fully the island's grass within ${G.full} m (the flying camera sees the ground 40-60 m away), a long cross-fade to ${G.gone} m`);
  assert.ok(G.shift>0&&G.shift<1&&G.steep[0]<G.steep[1]&&E.sharp>0&&E.shadow>0&&E.lip>0,'tone shift / steep fade / trail edge constants');
  // the hill bands are small shifts of the lawn: every grass tone has the lawn's hue family (green over red, blue under green, cool)
  const lawn=new T.Color(CS.SUMMIT_LAWN),hl={},lh=lawn.getHSL(hl).h;for(const hex of ['#76a07f','#7fa384','#4c7866','#3e6758']){const h=new T.Color(hex).getHSL({}).h;assert.ok(Math.abs(h-lh)<.07,`grass tone ${hex} within the lawn's hue (${(h*360).toFixed(0)} vs ${(lh*360).toFixed(0)} deg)`);assert.ok(sw.includes(`'${hex}'`),'tone in the paint');}
  assert.ok(!/'#8fb468'|'#a3b56e'/.test(sw.slice(0,sw.indexOf('const STONE'))),'no yellow-olive grass tones left');
  // the trails carry the edge attribute (across, half width) in the hill pieces only; the shipped look has none
  const tr=cm.filter(m=>m.geometry.getAttribute('aTrail'));assert.ok(tr.length>=6&&tr.every(m=>m.material.name==='summit-isle-hill'),'trail ribbons carry aTrail in the hill sectors');
  assert.ok(!pm.some(m=>m.geometry.getAttribute('aTrail')),'shipped look: no aTrail');
  const a=tr.flatMap(m=>{const t=m.geometry.getAttribute('aTrail'),o=[];for(let i=0;i<t.count;i++)if(t.getY(i)>0)o.push(Math.abs(t.getX(i))-t.getY(i));return o;});assert.ok(a.length>500&&a.every(d=>d<=1e-4),'across within the half width');
  assert.ok(S.steps>=30&&S.stones>=60&&S.tufts>=150,`trail dressing: ${S.steps} log steps, ${S.stones} stones, ${S.tufts} tufts`);
  assert.ok(sw.includes('distance(vGT,cameraPosition)')&&sw.includes("sh.uniforms.uGroundTile=tile"),'per-pixel distance cross-fade, the grass tile bound in place (one read)');}
 console.log(`comic-summit ok: +${added} Summit triangles (hill dressing ${S.triangles}), ${S.trees} trees, ${S.rocks} rocks, ${S.bushes} shrubs, ${S.flowers} flowers, ${S.posts} posts, ${S.walls} wall bays, ${added2.length} new colliders, 0 new draws`);
})().catch(e=>{console.error(e.message||e);process.exit(1);});

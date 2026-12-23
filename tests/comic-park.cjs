// Comic look park kit and Lily Pond Park (lib/town/comicPark.ts, comicParkDress.ts; Nov 28 2026).
// Builds every kit in Node and checks: it builds, its tint matches its triangles, no NaN, no uv (paint batch), the same seed gives the
// same prop, it stays inside its triangle budget, its lettering names real atlas regions; then the dressed park in the comic world the
// game builds: rows inside the place, water kits on the water (not on the jetty), lawn kits off the walks, colliders clear of the
// trails, the pond walk and stair walk, the pond rim (a walk), the water (swimming), the jetty and the fishing stall, the Island Line,
// the shipped benches / trees / lamps / signs / stair walls, and of each other; every walk the bare park leaves open stays open (the
// trails, the ring, the rim all the way round, the jetty, the stall's front); no-landing strips narrow and overhead; a triangle
// ceiling; lit at Sunset; our own wording; atlas regions inside the canvas; comic look only.   usage: node tests/comic-park.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L,scene,obstacles}=await loadIslandWorld(base,{search:'?look=comic'});
 const K=L('lib/town/comicPark.ts'),D=L('lib/town/comicParkDress.ts'),Lay=L('lib/town/westParkLayout.ts'),sim=L('lib/town/simulation.ts'),TT=L('lib/town/trainTrack.ts'),SI=L('lib/town/summitIsle.ts');
 const over=[];
 const ok=(name,k,max)=>{const n=k.geometry.getAttribute('position');assert.equal(k.tint.length,n.count*3,name+': one tint per vertex');assert.equal(k.triangles,n.count/3);
  for(let i=0;i<n.array.length;i++)assert.ok(Number.isFinite(n.array[i]),name+': finite positions');assert.ok(k.geometry.getAttribute('normal'),name+': normals');assert.ok(!k.geometry.getAttribute('uv'),name+': no uv (paint batch)');
  if(k.triangles>max)over.push(`${name}: ${k.triangles} > ${max}`);return k.triangles;};
 // 1. Every kit, four seeds
 const kits={toposcope:[s=>K.toposcope(s),300],cairn:[s=>K.cairn(s),200],alpineClump:[s=>K.alpineClump(s),200],treeRound:[s=>K.parkTree(s,5,'round'),900],treeBlossom:[s=>K.parkTree(s,5,'blossom'),1300],treeTall:[s=>K.parkTree(s,6,'tall'),520],treeWillow:[s=>K.parkTree(s,6.5,'willow'),900],
  shrubBall:[s=>K.shrub(s,'ball'),260],shrubDome:[s=>K.shrub(s,'dome'),300],shrubCone:[s=>K.shrub(s,'cone'),200],shrubBox:[s=>K.shrub(s,'box'),220],hedge:[s=>K.hedge(s,3),260],
  ...Object.fromEntries(['tulips','daisies','lavender','sunflowers','mixed','poppies','ball'].map(b=>['bed_'+b,[s=>K.flowerBed(s,b==='ball'?2.2:2.4,b==='ball'?2.2:1.1,b),1900]])),
  reeds:[s=>K.reeds(s),280],lilyPads:[s=>K.lilyPads(s),500],picnicTable:[s=>K.picnicTable(s),700],picnicSet:[s=>K.picnicSet(s),420],kite:[s=>K.kite(s),220],drinkFountain:[s=>K.drinkFountain(s),260],
  duckHouse:[s=>K.duckHouse(s),200],ducks:[s=>K.ducks(s,3),260],birdBox:[s=>K.birdBox(s),140],parkBoard:[s=>K.parkBoard(s,'rules'),140],parkLamp:[s=>K.parkLamp(s),520],bandstand:[s=>K.bandstand(s,2.8),1700],
  pergola:[s=>K.pergola(s),1400],bugHotel:[s=>K.bugHotel(s),1400],sundial:[s=>K.sundial(s),420],steppingStones:[s=>K.steppingStones(s),180],jumpers:[s=>K.jumpers(s),260],reboundWall:[s=>K.reboundWall(s),420],
  coneCourse:[s=>K.coneCourse(s),400],stumpCircle:[s=>K.stumpCircle(s),400]};
 const table=[];
 for(const [name,[f,max]] of Object.entries(kits)){const n=[3,7,11,19].map(s=>{const p=f(s);return ok(name,p.body,max)+(p.glow?ok(name+' (lit)',p.glow,max):0);});
  const a=f(7).body.geometry.getAttribute('position').array,b=f(7).body.geometry.getAttribute('position').array;assert.deepEqual(Array.from(a.slice(0,60)),Array.from(b.slice(0,60)),name+': deterministic');
  for(const q of f(7).signs||[])assert.ok(K.PARK_ATLAS[q.r],name+': sign region '+q.r);
  table.push(`${name} ${Math.min(...n)}${Math.min(...n)===Math.max(...n)?'':' to '+Math.max(...n)}`);}
 console.log('kit triangles: '+table.join(', '));assert.deepEqual(over,[],'kits over their triangle budget');
 for(const name of ['parkLamp','bandstand'])assert.ok(kits[name][0](3).glow&&kits[name][0](3).spots.length>=1,name+': lit, with a glow spot');
 // 2. The dressed park in the comic world
 let dressed=null;scene.traverse(o=>{if(o.userData&&o.userData.comicPark)dressed=o.userData.comicPark;});
 assert.ok(dressed&&dressed.length===D.COMIC_PARKS.length,'the comic world dressed the park');
 // TESTS-TRIAGE Dec 9 2026: pocket bridges (added after the scatter, bridging dressed props to neighbours) are not shipped props, a07ca051c
 const mine=new Set(dressed.flatMap(r=>r.solids)),all=new Set(obstacles),
 // GROUND-FIX (Dec 22 2026): colliderFixes.ts takes a prop's one large box out and puts boxes there that fit what is drawn (a bed, a bench, a hedge). Its table says
 // which old box each belongs to: where the old one was a park prop's, the new ones are that same prop, not a shipped one.
 CF=L('lib/town/colliderFixes.data.ts').COLLIDER_FIXES,{rowBox}=L('lib/town/colliderFixes.ts'),id=o=>[o.x,o.z,o.w,o.d].map(n=>Math.round(n*1000)).join(),gone=[...mine].filter(o=>!all.has(o)),
 own=new Set(CF.swaps.filter(([b])=>gone.some(g=>Math.round(g.x*100)===b[0]&&Math.round(g.z*100)===b[1]&&Math.abs(g.w*100-b[2])<.6&&Math.abs(g.d*100-b[3])<.6)).flatMap(([,rows])=>rows.map(r=>id(rowBox(r))))),
 bare=obstacles.filter(o=>!mine.has(o)&&!o.pocket&&!own.has(id(o)));
 // A turned box (GROUND-FIX) is measured as it stands, not by the square round it: apart along one of its own two axes = apart.
 const apart=(o,t,b,pad)=>[[t.x,t.z,t.hl],[t.z,-t.x,t.hw]].some(([x,z,h])=>Math.abs((o.x-b.x)*x+(o.z-b.z)*z)>=h+(o.w*Math.abs(x)+o.d*Math.abs(z))/2+pad-.05);
 const hit=(o,list,pad=0)=>list.some(b=>Math.abs(o.x-b.x)<(o.w+(b.w||0))/2+pad-.05&&Math.abs(o.z-b.z)<(o.d+(b.d||0))/2+pad-.05&&!(b.turn&&apart(o,b.turn,b,pad)));
 const stall=Lay.pondEdge(Lay.POND_STALL_BEARING,Lay.POND_STALL_OUT),near=(x,z,r)=>{const h=TT.trackNearest(x,z,r+.01);return h&&(h.d??h.distance)<r;};
 const WATER=D.PARK_ON_WATER;
 if(process.env.DEBUG){const tr=Lay.PARK_TRAILS.filter(t=>t.to==='pond');for(const t of tr)console.log(t.id,Lay.trailPoints(t).filter((_,i)=>i%3===0).map(p=>p.map(v=>v.toFixed(1)).join(',')).join(' '));for(const a of [0,20,40,60,90,120,150,180,210,240,270,300,330])console.log('edge',a,['0','2.2','4'].map(o=>{const e=Lay.pondEdge(a*Math.PI/180,+o);return e.x.toFixed(1)+','+e.z.toFixed(1);}).join(' '));}
 const bad=[],chk=(c,m)=>{if(!c)bad.push(m);};
 for(const d of D.COMIC_PARKS){const [x0,x1,z0,z1]=d.box;let tris=0,lit=0,built=0,builtTris=0;const count={},boxes=[];
  for(const [ri,row] of d.rows.entries()){const [kit,x,z,yaw=0]=row;chk(D.PARK_KITS[kit],d.id+': unknown kit '+kit);chk(D.PARK_TIER[kit]>0,d.id+': '+kit+' has a tier');
   const p=D.parkProp(row),t=p.body.triangles+(p.glow?p.glow.triangles:0);tris+=t;count[kit]=(count[kit]||0)+1;if(D.PARK_TIER[kit]<=d.density){built++;builtTris+=t;if(p.glow)lit++;}
   const at=`${d.id}: ${kit} at ${x.toFixed(1)},${z.toFixed(1)}`;
   chk(x>=x0-.01&&x<=x1+.01&&z>=z0-.01&&z<=z1+.01,at+' is outside the place');
   const pond=d.id==='lily-pond',F=SI.SUMMIT_FENCE,inFence=(px,pz,m)=>Math.abs(px-SI.TERRACE.x)<F.halfX+m&&Math.abs(pz-SI.TERRACE.z)<F.halfZ+m;
   const cay=d.id.startsWith('cay-'),Cy=cay?L('lib/town/coralCay.ts'):null,onCourt=(px,pz,m)=>Math.abs(px-Cy.BEACH_COURT.x)<Cy.BEACH_COURT.length/2+m&&Math.abs(pz-Cy.BEACH_COURT.z)<Cy.BEACH_COURT.width/2+m;
   if(cay){chk(Cy.onCay(x,z),at+' is off Coral Cay');chk(!onCourt(x,z,1.5),at+' is on the beach court');chk(!Cy.HOSTEL_PATHS.some(([px,pz,w,dd])=>Math.abs(x-px)<w/2+.4&&Math.abs(z-pz)<dd/2+.4),at+' stands on a hostel path');
    if(d.id==='cay-farm'){const F=Cy.FARM;chk(Math.abs(z-F.track.z)>F.track.w/2+.3,at+' stands on the farm track');chk(!(x>F.crops.x0-.5&&x<F.crops.x1+.5),at+' stands in the crops');}}
   else if(!pond){chk(SI.onSummitIsle(x,z),at+' is off Summit Isle');chk(!inFence(x,z,.6),at+' is inside the pitch fence');chk(SI.summitTrailDistance(x,z)>2.3,at+' stands on a trail');}
   else if(WATER.has(kit)){chk(Lay.inPond(x,z),at+' is not on the water');chk(!Lay.onPondJetty(x,z,1.6),at+' is on the jetty');}
   else{chk(!Lay.inPond(x,z,Lay.POND_RIM),at+' is in the pond or on its rim');if(kit!=='pergola')chk(!Lay.onWalkPath(x,z,.2),at+' stands on a walk');}
   if(pond)chk(Math.hypot(x-stall.x,z-stall.z)>3,at+' crowds the fishing stall');
   for(const n of p.noLand||[])chk(Math.min(n[2],n[3])<.9&&n[4]>=.45,`${at}: a no-landing strip is narrow and overhead`);
   const c=Math.cos(yaw),s=Math.sin(yaw);
   for(const [dx,dz,w,dd] of p.solid||[]){const o={x:x+dx*c+dz*s,z:z-dx*s+dz*c,w:w*Math.abs(c)+dd*Math.abs(s),d:w*Math.abs(s)+dd*Math.abs(c)},r=Math.max(o.w,o.d)/2;
    if(pond){chk(!Lay.onWalkPath(o.x,o.z,Math.min(o.w,o.d)/2+.1),at+': a collider on a walk (a trail, the ring, the stair walk or the pond rim)');
     chk(!Lay.inPond(o.x,o.z,Lay.POND_RIM+.2),at+': a collider in the water or on the rim');chk(!near(o.x,o.z,4.6+r),at+': a collider by the Island Line');}
    else if(d.id.startsWith('cay-')){}/* Coral Cay: the shipped-prop check below */
    else{chk(SI.summitTrailDistance(o.x,o.z)>1.7+.5+r,at+': a collider on a trail');chk(!inFence(o.x,o.z,r+.9),at+': a collider in the walkway round the fence');chk(SI.summitSlope(o.x,o.z)<.4,at+': a collider on a steep slope');}/* the Island Line runs in a tunnel 50 m under the summit */
    chk(!hit(o,bare,.25),at+': a collider on a shipped prop (bench, tree, lamp, sign, stair wall)');
    if(Math.max(w,dd)>.9)boxes.push([o,kit,ri]);}}
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const [a,ka,ia]=boxes[i],[b,kb,ib]=boxes[j];if(ia===ib)continue;chk(!hit(a,[b]),`${d.id}: ${ka} and ${kb} overlap near ${a.x.toFixed(1)},${a.z.toFixed(1)}`);}
  chk(builtTris<=45000,`${d.id}: ${builtTris} triangles > 45k`);if(d.id==='lily-pond')chk(lit>=4,d.id+': lit at Sunset');
  if(d.id==='lily-pond'){for(const k of ['name','band','pergola','map','rules','rebound','drill','ssg','keepy','stumps','duckhouse','fountain','bugs','sundial'])chk(count[k]===1,d.id+': one '+k);
   chk(count.lamp>=5&&count.jumpers===2&&count.reeds>=10&&count.lily>=4&&count.tree>=3,d.id+': lamps, a jumpers goal at each end, reeds, lilies, trees');}
  if(d.id==='summit-top')chk(count.sname===1&&count.topo===1&&count.cairn>=2&&count.bench>=2&&count.alpine>=8&&count.finger>=1&&d.density>=D.PARK_TIER.finger,d.id+': name board, toposcope, cairns, benches, alpine flowers, fingerposts');
  console.log(`${d.id}: ${d.rows.length} rows (${built} built at density ${d.density}), ${lit} lit kits, ${builtTris} triangles built (${tris} at density 1)`);}
 assert.deepEqual(bad,[],'park rows');
 // 3. Every walk the bare park leaves open stays open: the trails, the ring, the pond rim all round, the jetty, the stall's front
 const pts=[...Lay.parkPathLines().flat()];
 for(let a=0;a<360;a+=2){const e=Lay.pondEdge(a*Math.PI/180,1.1);pts.push([e.x,e.z]);}
 {const J=Lay.POND_JETTY_AT;for(let u=.5;u<Lay.POND_JETTY.len;u+=.5)pts.push([J.x+J.ux*u,J.z+J.uz*u]);}
 pts.push([stall.x,stall.z+1.6]);
 {const F=SI.SUMMIT_FENCE,T=SI.TERRACE,hx=F.halfX+1.6,hz=F.halfZ+1.5;for(let u=-hx;u<=hx;u+=.5)pts.push([T.x+u,T.z-hz],[T.x+u,T.z+hz]);for(let v=-hz;v<=hz;v+=.5)pts.push([T.x-hx,T.z+v],[T.x+hx,T.z+v]);}
 let checked=0;const inBox=(x,z)=>D.COMIC_PARKS.some(d=>x>=d.box[0]-6&&x<=d.box[1]+6&&z>=d.box[2]-6&&z<=d.box[3]+6);
 for(const [x,z] of pts){if(!inBox(x,z))continue;if(sim.blocked(x,z,bare,.32))continue;checked++;
  assert.ok(!sim.blocked(x,z,obstacles,.32),`the dressing blocks the walk at ${x.toFixed(1)}, ${z.toFixed(1)}`);}
 assert.ok(checked>200,'walk points checked: '+checked);
 // 4. Wording: our own; the boards teach
 const W=D.PARK_WORDS;assert.equal(W.name,'LILY POND PARK');assert.equal(W.rules.head,'POND RULES');assert.equal(W.ssg.head,'SMALL-SIDED GAMES');assert.equal(W.drill.head,'CONE DRIBBLE');assert.equal(W.keepy.head,'KEEPY-UPPY CIRCLE');
 assert.ok(W.rules.lines.length>=4&&W.drill.lines.length>=3&&W.ssg.lines.length>=3,'the boards teach');
 const R=Object.values(K.PARK_ATLAS).filter(Array.isArray);for(const r of R)assert.ok(r[0]+r[2]<=K.PARK_ATLAS.w&&r[1]+r[3]<=K.PARK_ATLAS.h,'atlas region inside the canvas');
 for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i],b=R[j];assert.ok(a[0]+a[2]<=b[0]||b[0]+b[2]<=a[0]||a[1]+a[3]<=b[1]||b[1]+b[3]<=a[1],'atlas regions do not overlap');}
 for(const k of D.PARK_FAR_FADE)assert.ok(D.PARK_KITS[k]&&D.PARK_TIER[k]>=.3,'far fade is for small pieces: '+k);
 const wsrc=fs.readFileSync(path.join(base,'lib/town/world.ts'),'utf8');assert.ok(/if\(comicOn\(\)\)try\{town\.userData\.comicPark=(?:\(yield\* )?dressParksComic(?:__steps)?\(/.test(wsrc),'comic look only');
 console.log(`walk points checked: ${checked}; comic-park: ok`);process.exit(0);
})().catch(e=>{console.error(e.message||e);process.exit(1);});

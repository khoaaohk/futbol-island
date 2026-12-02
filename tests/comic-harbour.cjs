// Comic look harbour kit, the ferry dock and the southern boardwalk (lib/town/comicHarbour.ts, comicHarbourDress.ts; Nov 28 2026).
// Builds every kit in Node and checks: it builds, its tint matches its triangles, no NaN, no uv (paint batch), the same seed gives the
// same prop, it stays inside its triangle budget, its lettering names real atlas regions; then every dressed place: rows inside its box,
// colliders clear of the ways people walk (the forecourt path, the diagonal to the gangway, the gangway lane, the beach gate, the
// boardwalk's walk line and west gate, both South station openings), of the coin spot and of the shipped benches / planters / table /
// sign posts, no two big props overlapping, no-landing strips narrow and overhead, hung lines above heads, a triangle ceiling, lit at
// Sunset, our own wording, atlas regions inside the canvas, comic look only.   usage: node tests/comic-harbour.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L}=await loadIslandWorld(base);
 const H=L('lib/town/comicHarbour.ts'),D=L('lib/town/comicHarbourDress.ts'),Wd=L('lib/town/world.ts');
 const over=[];
 const ok=(name,k,max)=>{const n=k.geometry.getAttribute('position');assert.equal(k.tint.length,n.count*3,name+': one tint per vertex');assert.equal(k.triangles,n.count/3);
  for(let i=0;i<n.array.length;i++)assert.ok(Number.isFinite(n.array[i]),name+': finite positions');assert.ok(k.geometry.getAttribute('normal'),name+': normals');assert.ok(!k.geometry.getAttribute('uv'),name+': no uv (paint batch)');
  if(k.triangles>max)over.push(`${name}: ${k.triangles} > ${max}`);return k.triangles;};
 // 1. Every kit, four seeds
 const kits={bollard:[s=>H.bollard(s),520],cleat:[s=>H.cleat(s),280],cargo:[s=>H.cargo(s),950],lobsterPots:[s=>H.lobsterPots(s),480],netRack:[s=>H.netRack(s),560],fishBoxes:[s=>H.fishBoxes(s),280],
  buoyRack:[s=>H.buoyRack(s),450],davit:[s=>H.davit(s),720],kerb:[s=>H.kerb(s,8),560],plankPatch:[s=>H.plankPatch(s),80],gullPost:[s=>H.gullPost(s),300],gullOn:[s=>H.gullOn(s),130],lifeRingPost:[s=>H.lifeRingPost(s),390],
  upturnedDinghy:[s=>H.upturnedDinghy(s),290],harbourHut:[s=>H.harbourHut(s),640],ferryBooth:[s=>H.ferryBooth(s),590],matchdayBoard:[s=>H.matchdayBoard(s),330],harbourLamp:[s=>H.harbourLamp(s,s%6),660],
  ropeRail:[s=>H.ropeRail(s,6),540],trolley:[s=>H.trolley(s),310],anchor:[s=>H.anchor(s),430],bellPost:[s=>H.bellPost(s),200],noDiving:[s=>H.noDiving(s),40],signalFlags:[s=>H.signalFlags(s,[20,0,0]),1400],
  seaMural:[s=>H.seaMural(s),520],kickCage:[s=>H.kickCage(s),1100],nameBoard:[s=>H.nameBoard(s,s%2?'jetty':'walk'),490],compassRose:[s=>H.compassRose(s),200]};
 const table=[];
 for(const [name,[f,max]] of Object.entries(kits)){const n=[3,7,11,19].map(s=>{const p=f(s);return ok(name,p.body,max)+(p.glow?ok(name+' (lit)',p.glow,max):0);});
  const a=f(7).body.geometry.getAttribute('position').array,b=f(7).body.geometry.getAttribute('position').array;assert.deepEqual(Array.from(a.slice(0,60)),Array.from(b.slice(0,60)),name+': deterministic');
  for(const q of f(7).signs||[])assert.ok(H.HARBOUR_ATLAS[q.r],name+': sign region '+q.r);
  table.push(`${name} ${Math.min(...n)}${Math.min(...n)===Math.max(...n)?'':' to '+Math.max(...n)}`);}
 console.log('kit triangles: '+table.join(', '));assert.deepEqual(over,[],'kits over their triangle budget');
 for(const name of ['harbourHut','ferryBooth','matchdayBoard','harbourLamp'])assert.ok(kits[name][0](3).glow&&kits[name][0](3).spots.length>=1,name+': lit, with a glow spot');
 // 2. The dressed places
 const [g0,g1]=Wd.DOCK_BEACH_GATE,[w0,w1]=Wd.BOARDWALK_WEST_GATE;
 const lanes=[[217.5,225,189.5,198,'the forecourt path'],[226,234.1,203.75,207.45,'the gangway lane'],[g0,g1,212,215.2,'the beach gate'],[49,226,209.3,212.7,'the walk line'],[48,51,w0,w1,'the boardwalk west gate'],
  [334,340,66.2,69.8,'the East Jetty arrival'],...Wd.SOUTH_STATION_RAIL_GAPS.map(([a,b])=>[a,b,212,215,'a South station opening'])];
 // the diagonal walk from the forecourt path to the gangway lane's mouth (3 m wide)
 const diag=[[221,196],[226.5,205.4]],diagClear=(x,z,r)=>{const [[ax,az],[bx,bz]]=diag,dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz,u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/L2));return Math.hypot(x-ax-u*dx,z-az-u*dz)>=1.5+r;};
 // the shipped dock and boardwalk props (world.ts): benches, planters, the table, the sign's posts, the coin spot
 const own=[[213,196,2,.7],[213,202,2,.7],[216,196,1.6,1.6],[216,202,1.6,1.6],[219,202,3,1],[216,190,.3,.3],[228,190,.3,.3],[228,198,1.6,1.3],[208.5,208,2,.7],[65,208,2,.7],[105,208,2,.7],[173,208,2,.7],/* East Jetty plaza: lighthouse, gashapon, benches, posts */[343,68,6.2,6.2],[347.6,68,2.6,3.4],[342.2,63,2,.7],[342.2,73,2,.7],[338,68,.89,.82],[344.7,70.97,.6,.6]];
 const jettyR=(x,z)=>Math.hypot(x-343,z-68);
 assert.ok(D.COMIC_HARBOUR.length>=2);
 for(const d of D.COMIC_HARBOUR){let tris=0,lit=0,solids=0,built=0,builtTris=0;const count={},[x0,x1,z0,z1]=d.box,boxes=[];
  for(const [ri,row] of d.rows.entries()){const [kit,x,z,yaw=0]=row;assert.ok(D.HARBOUR_KITS[kit],d.id+': unknown kit '+kit);assert.ok(D.HARBOUR_TIER[kit]>0,d.id+': '+kit+' has a tier');
   const p=D.harbourProp(row),t=p.body.triangles+(p.glow?p.glow.triangles:0);tris+=t;count[kit]=(count[kit]||0)+1;if(D.HARBOUR_TIER[kit]<=d.density){built++;builtTris+=t;if(p.glow)lit++;}
   assert.ok(x>=x0-.01&&x<=x1+.01&&z>=z0-.01&&z<=z1+.01,`${d.id}: ${kit} at ${x},${z} is outside the place`);if(d.id==='east-jetty')assert.ok(jettyR(x,z)<=7.2,`${d.id}: ${kit} at ${x},${z} is off the plaza`);
   for(const n of p.noLand||[])assert.ok(Math.min(n[2],n[3])<.9&&n[4]>=.45,`${d.id}: ${kit}: a no-landing strip is narrow and overhead`);
   const c=Math.cos(yaw),s=Math.sin(yaw);
   for(const [dx,dz,w,dd] of p.solid||[]){solids++;const ox=x+dx*c+dz*s,oz=z-dx*s+dz*c,hw=(w*Math.abs(c)+dd*Math.abs(s))/2,hd=(w*Math.abs(s)+dd*Math.abs(c))/2;
    for(const [ax,bx,az,bz,what] of lanes)assert.ok(ox+hw<ax||ox-hw>bx||oz+hd<az||oz-hd>bz,`${d.id}: ${kit} at ${x},${z} stands in ${what}`);
    assert.ok(diagClear(ox,oz,Math.max(hw,hd)),`${d.id}: ${kit} at ${x},${z} stands on the walk to the gangway`);
    for(const [px,pz,pw,pd] of own)assert.ok(Math.abs(ox-px)>=hw+pw/2-.05||Math.abs(oz-pz)>=hd+pd/2-.05,`${d.id}: ${kit} at ${x},${z} stands on the shipped prop at ${px},${pz}`);
    if(w>.9&&dd>.9||Math.max(w,dd)>1.4)boxes.push([ox,oz,hw,hd,kit,ri]);}}
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];if(a[5]===b[5])continue;assert.ok(Math.abs(a[0]-b[0])>=a[2]+b[2]-.05||Math.abs(a[1]-b[1])>=a[3]+b[3]-.05,`${d.id}: ${a[4]} and ${b[4]} overlap near ${a[0].toFixed(1)},${a[1].toFixed(1)}`);}
  for(const [,ax,az,bx,bz,y] of d.lines||[]){assert.ok(y>=3,d.id+': a hung line clears heads');assert.ok(Math.hypot(bx-ax,bz-az)<=21,d.id+': a hung line is one span');}
  assert.ok(tris<=45000,`${d.id}: ${tris} triangles > 45k`);assert.ok(lit>=(d.id==='east-jetty-walk'?0/* the walkway's shipped kerb lamps light it */:d.id==='east-jetty'?2:3),d.id+': lit at Sunset');
  if(d.id==='ferry-dock'){for(const k of ['hut','booth','board','mural','cage','anchor','bell','davit','dinghy','diving','kerb'])assert.equal(count[k],1,d.id+': one '+k);assert.ok(count.lamp>=4&&count.rail===2&&count.bollard>=2,d.id+': lamps, the queue rails, bollards');}
  if(d.id==='boardwalk'){assert.equal(count.name,1,'the boardwalk name board');assert.ok(count.lamp>=6&&count.ring>=3&&count.gullOn>=4,'boardwalk lamps, life rings, gulls');}
  if(d.id==='east-jetty'){assert.equal(count.name,1,'the jetty name board');assert.ok(count.lamp>=2&&count.bell===1,'jetty lamps and bell');}
  console.log(`${d.id}: ${d.rows.length} rows (${built} built at density ${d.density}), ${(d.lines||[]).length} hung lines, ${solids} colliders, ${lit} lit kits, ${builtTris} triangles built (${tris} at density 1)`);}
 // 3. Wording: our own; the boards teach; the ferry's run is the game's own (Matchday Ferry -> the Matchday final)
 const W=D.HARBOUR_WORDS;assert.equal(W.board.head,'MATCHDAY FERRY');assert.equal(W.board.rows[0][0],'MATCHDAY FINAL');assert.equal(W.diving.head,'NO DIVING');assert.equal(W.diving.sub,"(that's a foul!)");
 assert.equal(W.times.rows.length,4);assert.equal(W.times.rows[0][1],'2 x 45 min');assert.equal(W.cage,'DOCKSIDE KICK-ABOUT');
 assert.ok(/Matchday Ferry/.test(fs.readFileSync(path.join(base,'lib/town/welcomeBack.ts'),'utf8')),'the Matchday Ferry is the game\'s own');
 const R=Object.values(H.HARBOUR_ATLAS).filter(Array.isArray);for(const r of R)assert.ok(r[0]+r[2]<=H.HARBOUR_ATLAS.w&&r[1]+r[3]<=H.HARBOUR_ATLAS.h,'atlas region inside the canvas');
 for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i],b=R[j];assert.ok(a[0]+a[2]<=b[0]||b[0]+b[2]<=a[0]||a[1]+a[3]<=b[1]||b[1]+b[3]<=a[1],'atlas regions do not overlap');}
 for(const k of D.HARBOUR_FAR_FADE)assert.ok(D.HARBOUR_KITS[k]&&D.HARBOUR_TIER[k]>=.3,'far fade is for small pieces: '+k);
 const world=fs.readFileSync(path.join(base,'lib/town/world.ts'),'utf8');assert.ok(/if\(comicOn\(\)\)try\{town\.userData\.comicHarbour=(?:\(yield\* )?dressHarbourComic(?:__steps)?\(/.test(world),'comic look only');
 console.log('comic-harbour: ok');process.exit(0);
})().catch(e=>{console.error(e.message||e);process.exit(1);});

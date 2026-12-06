// Comic look plaza / street-furniture kit (lib/town/comicPlaza.ts, comicPlazaDress.ts; Nov 28 2026).
// Builds every kit in Node and checks: it builds, its tint matches its triangles, no NaN, no uv (paint batch), the same seed gives
// the same prop, it stays inside its triangle budget; then the dressed Town Square: every row inside the paving, colliders clear of
// the doors, the arrival spot, the spawn, the walking lanes and the square's own props, a triangle ceiling, lit at Sunset, our own
// wording, atlas regions inside the canvas. Prints the cost table.   usage: node tests/comic-plaza.cjs
const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L}=await loadIslandWorld(base);
 const Z=L('lib/town/comicPlaza.ts'),D=L('lib/town/comicPlazaDress.ts'),P=L('lib/town/comicProps.ts');
 const over=[];
 const ok=(name,k,max)=>{const n=k.geometry.getAttribute('position');assert.equal(k.tint.length,n.count*3,name+': one tint per vertex');assert.equal(k.triangles,n.count/3);
  for(let i=0;i<n.array.length;i++)assert.ok(Number.isFinite(n.array[i]),name+': finite positions');assert.ok(k.geometry.getAttribute('normal'),name+': normals');assert.ok(!k.geometry.getAttribute('uv'),name+': no uv (paint batch)');
  if(k.triangles>max)over.push(`${name}: ${k.triangles} > ${max}`);return k.triangles;};
 // 1. Every kit, four seeds: budgets (triangles a use; body + lit kit)
 const kits={fountain:[s=>Z.firstTouchFountain(s),2400],curvedBench:[s=>Z.curvedBench(s),700],kiosk:[s=>Z.newsKiosk(s),2600],cafeSet:[s=>Z.cafeSet(s),1700],bikeRack:[s=>Z.bikeRack(s,3),1800],treePit:[s=>Z.treePit(s),1300],
  plazaLamp:[s=>Z.plazaLamp(s,s%3,s%5),900],bulbPole:[s=>Z.bulbPole(s),260],bunting:[s=>Z.buntingLine(s,[10,0,0]),200],bulbString:[s=>Z.bulbString(s,[10,0,0]),800],clockPost:[s=>Z.clockPost(s),1150],noticePillar:[s=>Z.noticePillar(s),400],
  standBoard:[s=>Z.standBoard(s),200],kickWall:[s=>Z.kickWall(s),700],keepyUppyPost:[s=>Z.keepyUppyPost(s),300],buskerSpot:[s=>Z.buskerSpot(s),700],pigeons:[s=>Z.pigeons(s,5),450],flowerBed:[s=>Z.flowerBed(s,6,1.2),2200],
  plazaBorder:[s=>({body:Z.plazaBorder(s,54,30)}),700],slabTiles:[s=>({body:Z.slabTiles(s,51,30)}),700],ballEmblem:[s=>({body:Z.ballEmblem(s)}),400],ballRoundel:[s=>({body:Z.ballRoundel(s)}),120],drainCover:[s=>({body:Z.drainCover(s)}),40],
  chalkHopscotch:[s=>({body:Z.chalkHopscotch(s)}),220],chalkTactics:[s=>({body:Z.chalkTactics(s)}),160],kickCorner:[s=>({body:Z.kickCorner(s)}),90]};
 const table=[];
 for(const [name,[f,max]] of Object.entries(kits)){const n=[3,7,11,19].map(s=>{const p=f(s);return ok(name,p.body,max)+(p.glow?ok(name+' (lit)',p.glow,max):0);});
  const a=f(7).body.geometry.getAttribute('position').array,b=f(7).body.geometry.getAttribute('position').array;assert.deepEqual(Array.from(a.slice(0,60)),Array.from(b.slice(0,60)),name+': deterministic');
  for(const q of f(7).signs||[])assert.ok(Z.PLAZA_ATLAS[q.r],name+': sign region '+q.r);
  table.push(`${name} ${Math.min(...n)}${Math.min(...n)===Math.max(...n)?'':' to '+Math.max(...n)}`);}
 console.log('kit triangles: '+table.join(', '));assert.deepEqual(over,[],'kits over their triangle budget');
 assert.ok(Z.plazaLamp(3).glow&&Z.plazaLamp(3).spots.length===1&&Z.newsKiosk(3).glow&&Z.bulbString(3,[9,0,0]).spots.length>=2,'lit kits carry glow spots');
 // 2. The dressed plaza(s)
 const keep=[[103,-48,2.6,'the Arcade door'],[85,-50,2.6,'the court gate'],[95,-35,3.2,'the arrival spot'],[103,-20,2.4,'the spawn'],[71,-52,3,'the Konbini door'],[89,-39,1.2,'Elena'],[110,-24,1.2,'Vera']];
 // the square's own props and lamps (world.ts, shipped): the comic dressing leaves them alone and must not stand on them (the four island
 // benches turned toward the square on Dec 6 2026, benchFacing.ts: their footprints are the turned benches' axis-aligned boxes)
 const own=[[60,-44,1.6,1.6],[110,-44,1.6,1.6],[60,-24,1.6,1.6],[113,-30,1.6,1.6],[72,-31,3.1,1.5],[108,-39,3.1,1.5],[107,-27,3.1,1.5],[76,-25,1.95,1.86],[105,-25,1.61,2.08],[67,-46.8,2.4,1.1],[75,-46.8,2.4,1.1],[94,-46.8,2.4,1.1],[111,-46.8,2.4,1.1],[71,-46.8,1.74,2.03],
  [63,-49,1.6,1.6],[62,-28,1.3,2.12],[78,-29,1.6,1.6],[69,-27,.2,.2],[75,-27,.2,.2],[79,-45,.4,.4],[108,-45,.4,.4],[113,-22,.4,.4]];
 const lanes=[[48,72,-37,-33,'the west walk'],[104,120,-37,-33,'the east walk'],[93,97,-25,-12,'the south entrance']];
 assert.ok(D.COMIC_PLAZAS.length>=1);
 for(const d of D.COMIC_PLAZAS){let tris=0,lit=0,solids=0;const count={},x0=d.x-d.w/2,x1=d.x+d.w/2,z0=d.z-d.d/2,z1=d.z+d.d/2;
  for(const row of d.rows){const [kit,x,z,yaw=0]=row;assert.ok(D.PLAZA_KITS[kit],d.id+': unknown kit '+kit);const p=D.plazaProp(row);tris+=p.body.triangles+(p.glow?p.glow.triangles:0);count[kit]=(count[kit]||0)+1;if(p.glow)lit++;
   assert.ok(x>=x0-.01&&x<=x1+.01&&z>=z0-2.1&&z<=z1+.01,`${d.id}: ${kit} at ${x},${z} is off the paving`);
   const c=Math.cos(yaw),s=Math.sin(yaw);
   for(const [dx,dz,w,dd] of p.solid||[]){solids++;const ox=x+dx*c+dz*s,oz=z-dx*s+dz*c,hw=(w*Math.abs(c)+dd*Math.abs(s))/2,hd=(w*Math.abs(s)+dd*Math.abs(c))/2;
    for(const [kx,kz,r,what] of keep)assert.ok(Math.max(Math.abs(ox-kx)-hw,Math.abs(oz-kz)-hd)>=r,`${d.id}: ${kit} at ${x},${z} blocks ${what}`);
    for(const [ax,bx,az,bz,what] of lanes)assert.ok(ox+hw<ax||ox-hw>bx||oz+hd<az||oz-hd>bz,`${d.id}: ${kit} at ${x},${z} stands in ${what}`);
    for(const [px,pz,pw,pd] of own)assert.ok(Math.abs(ox-px)>=hw+pw/2-.05||Math.abs(oz-pz)>=hd+pd/2-.05,`${d.id}: ${kit} at ${x},${z} stands on the square's own prop at ${px},${pz}`);}}
  if(d.tiles)tris+=Z.slabTiles(P.seedAt(d.tiles.x,d.tiles.z),d.tiles.w,d.tiles.d,d.tiles.cell).triangles;
  for(const [kind,ax,az,bx,bz,y] of d.lines||[]){const p=kind==='bunting'?Z.buntingLine(1,[bx-ax,0,bz-az]):Z.bulbString(1,[bx-ax,0,bz-az]);tris+=p.body.triangles+(p.glow?p.glow.triangles:0);if(p.glow)lit++;assert.ok(y>=2.8,d.id+': a hung line clears heads');}
  assert.ok(count.fountain===1,d.id+': one centrepiece');assert.ok(lit>=6,d.id+': lit at Sunset (lamps, bulbs, kiosk)');assert.ok((count.tree||0)>=3&&(count.pigeons||0)>=2&&!count.kickWall/* owner Nov 28: the Kick Wall blocked the ride ramp's landing: removed from the square */&&count.kiosk===1,d.id+': the listed furniture');
  assert.ok(tris<=60000,`${d.id}: ${tris} triangles > 60k`);
  console.log(`${d.id}: ${d.rows.length} rows, ${(d.lines||[]).length} hung lines, ${solids} colliders, ${lit} lit kits, ${tris} triangles`);}
 // 3. Wording: our own names; the signs teach
 const W=D.PLAZA_WORDS;assert.equal(W.plaque.title,'THE FIRST TOUCH FOUNTAIN');assert.equal(W.mural.line,'PLAY TO THE WHISTLE!');assert.equal(W.fascia.name,'THE BACK PAGE');assert.ok(W.posters.length===4&&W.boards.length===3);
 assert.ok(W.boards.some(b=>b.lines.join(' ')==='HEAD UP BEFORE YOU PASS'));
 for(const r of Object.values(Z.PLAZA_ATLAS).filter(Array.isArray))assert.ok(r[0]+r[2]<=Z.PLAZA_ATLAS.w&&r[1]+r[3]<=Z.PLAZA_ATLAS.h,'atlas region inside the canvas');
 const R=Object.values(Z.PLAZA_ATLAS).filter(Array.isArray);for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i],b=R[j];assert.ok(a[0]+a[2]<=b[0]||b[0]+b[2]<=a[0]||a[1]+a[3]<=b[1]||b[1]+b[3]<=a[1],'atlas regions do not overlap');}
 console.log('comic-plaza: ok');process.exit(0);
})().catch(e=>{console.error(e.message||e);process.exit(1);});

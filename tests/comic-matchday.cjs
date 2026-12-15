// Comic look matchday kit and the stadium approach (lib/town/comicMatchday.ts, comicMatchdayDress.ts; Nov 28 2026).
// Builds every kit in Node and checks: it builds, its tint matches its triangles, no NaN, no uv (paint batch), the same seed gives
// the same prop, it stays inside its triangle budget, its lettering names real atlas regions; then every dressed place: rows inside
// its box, colliders clear of the gate lane, the arrival spot, the greeters, the trail mouths and the plaza's own props, flat ground
// art only on level paving, wall pieces on the wall and clear of the gate gap and the stairs, no-landing strips narrow, a triangle
// ceiling, lit at Sunset, our own wording, atlas regions inside the canvas. Prints the cost table.   usage: node tests/comic-matchday.cjs
const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L}=await loadIslandWorld(base);
 const M=L('lib/town/comicMatchday.ts'),D=L('lib/town/comicMatchdayDress.ts'),W=L('lib/town/westParkLayout.ts');
 const over=[];
 const ok=(name,k,max)=>{const n=k.geometry.getAttribute('position');assert.equal(k.tint.length,n.count*3,name+': one tint per vertex');assert.equal(k.triangles,n.count/3);
  for(let i=0;i<n.array.length;i++)assert.ok(Number.isFinite(n.array[i]),name+': finite positions');assert.ok(k.geometry.getAttribute('normal'),name+': normals');assert.ok(!k.geometry.getAttribute('uv'),name+': no uv (paint batch)');
  if(k.triangles>max)over.push(`${name}: ${k.triangles} > ${max}`);return k.triangles;};
 // 1. Every kit, four seeds: budgets (triangles a use; body + lit kit)
 const kits={clubArch:[s=>M.clubArch(s),1500],clubFlag:[s=>M.clubFlag(s,7.6,s%3),160],bannerMast:[s=>M.bannerMast(s,s%3),700],welcomeBoard:[s=>M.welcomeBoard(s),1400],ticketBooth:[s=>M.ticketBooth(s),900],programmeStand:[s=>M.programmeStand(s),700],
  kitStall:[s=>M.kitStall(s),2200],pieWagon:[s=>M.pieWagon(s),1500],facePaintTable:[s=>M.facePaintTable(s),760],queueMaze:[s=>M.queueMaze(s),900],firstAidPost:[s=>M.firstAidPost(s),450],lostBallBox:[s=>M.lostBallBox(s),1100],
  legendsWall:[s=>M.legendsWall(s),700],lawsTotem:[s=>M.lawsTotem(s),400],recordBoard:[s=>M.recordBoard(s),900],ballSizeChart:[s=>M.ballSizeChart(s),500],tacticsMural:[s=>M.tacticsMural(s),600],pledgeWall:[s=>M.pledgeWall(s),800],
  groundCrest:[s=>M.groundCrest(s),160],wayMark:[s=>M.wayMark(s,'ABCD'[s%4]),60],laneStripes:[s=>M.laneStripes(s),40],clubMural:[s=>M.clubMural(s),500],ticketWindows:[s=>M.ticketWindows(s),1100],posterFrame:[s=>M.posterFrame(s,s%4,s%2===0),140],
  gatePlate:[s=>M.gatePlate(s,'ABCD'[s%4],1),120],downpipe:[s=>M.downpipe(s),140],wallLamp:[s=>M.wallLamp(s),120],gateTurnstile:[s=>M.gateTurnstile(s),200],
  // the west side (railway face)
  westMural:[s=>M.westMural(s),800],blockNumber:[s=>M.blockNumber(s,s%4,1),60],stationSign:[s=>M.stationSign(s,s%2?1:-1),140],serviceDoor:[s=>M.serviceDoor(s,s%2),320],playersEntrance:[s=>M.playersEntrance(s),1450],wallIvy:[s=>M.wallIvy(s),700],wallBed:[s=>M.wallBed(s,5),600],
  ballStore:[s=>M.ballStore(s),900],groundsBarrow:[s=>M.groundsBarrow(s),400],lineMarker:[s=>M.lineMarker(s),320],coneStack:[s=>M.coneStack(s),420],trackFence:[s=>M.trackFence(s,8,1),170],keeperHut:[s=>M.keeperHut(s),520],gravelPath:[s=>M.gravelPath(s),140]};
 const table=[];
 for(const [name,[f,max]] of Object.entries(kits)){const n=[3,7,11,19].map(s=>{const p=f(s);return ok(name,p.body,max)+(p.glow?ok(name+' (lit)',p.glow,max):0);});
  const a=f(7).body.geometry.getAttribute('position').array,b=f(7).body.geometry.getAttribute('position').array;assert.deepEqual(Array.from(a.slice(0,60)),Array.from(b.slice(0,60)),name+': deterministic');
  for(const q of f(7).signs||[])assert.ok(M.MATCH_ATLAS[q.r],name+': sign region '+q.r);
  table.push(`${name} ${Math.min(...n)}${Math.min(...n)===Math.max(...n)?'':' to '+Math.max(...n)}`);}
 console.log('kit triangles: '+table.join(', '));assert.deepEqual(over,[],'kits over their triangle budget');
 for(const name of ['clubArch','bannerMast','ticketBooth','kitStall','pieWagon','legendsWall','ticketWindows','wallLamp','tacticsMural','serviceDoor','playersEntrance','keeperHut'])assert.ok(kits[name][0](3).glow&&kits[name][0](3).spots.length>=1,name+': lit, with a glow spot');
 assert.equal(M.lawsTotem(3).signs.length,4,'the totem: one Law a face');assert.equal(M.legendsWall(3).signs.length,5,'the legends: four plates and a header');
 for(const ch of 'ABCD')assert.ok(M.letterBars(ch,1).length>=3,'block letter '+ch);
 // 2. The dressed places
 const G=W.STADIUM_GATE,A=W.STADIUM_ARRIVAL,PL=W.STADIUM_PLAZA;
 const keep=[[A.x,A.z,3,'the arrival spot'],[-139.8,-34.6,1.2,'a greeter'],[-139.8,-25.4,1.2,'a greeter'],[-128,-39,1.2,'a plaza fan'],[-106,-8.5,1.2,'a plaza fan'],[-139.4,1,1.2,'a stair guide'],[-302,-36.7,1.5,'the west platform']];
 // open ways: the gate lane end to end, the gate's open middle, the two trail mouths, the west trail to the stair
 const lanes=[[-147,-52,G.z-G.halfWidth+.15,G.z+G.halfWidth-.15,'the gate lane'],[-108.4,-103.6,-56,-49.5,'the north trail mouth'],[-108.4,-103.6,-10.5,-4,'the south trail mouth'],[-292,-272,-20.6,-16.4,'the west trail']];
 // the plaza's and the bowl's own props (westPark.ts, stadiumWorld.ts, stadiumLights.ts): untouched, and nothing stands on them
 const own=[];for(const x of [-130,-118,-86,-64])for(const z of [PL.minZ+3.2,PL.maxZ-3.2])own.push([x,z,2,.7]);for(const x of [-124,-80])for(const z of [PL.minZ+7,PL.maxZ-7])own.push([x,z,1.6,1.6]);
 for(const x of W.PLAZA_FLAG_X)for(const z of [PL.minZ-.8,PL.maxZ+.8])own.push([x,z,.3,.3]);
 for(const z of [-61,1])own.push([-144.5,z,7,3],[-140.7,z-1.9,.3,.3],[-140.7,z+1.9,.3,.3]);for(const z of [-80,-68,-42,-18,8,20])own.push([-147.7,z,.6,.6]);for(const z of [-78,-70,-54,-46,-14,-6,10,18])own.push([-147.6,z,.4,.6]);
 for(const s of [-1,1]){own.push([-144.5,G.z+s*7.4,1.6,1.6],[-143,G.z+s*6.9,.5,.5]);for(const o of [3.4,5.4])own.push([-145.7,G.z+s*o,.5,.5]);}
 own.push([-117,-52.4,14.6,.6],[-88,-52.4,28.6,.6],[-117,-7.6,14.6,.6],[-88,-7.6,28.6,.6],[-287,-14.4,4,.9],[-287,-23.4,4,.9],[-291.3,-13.8,4.5,.5],[-291.3,-23.3,4.5,.5],[-279.1,-9.5,.4,.4],[-279.1,-33.5,.4,.4],[-282.2,-5.8,1.1,1.1],[-288.6,2.3,.9,32.5]);
 const WALL=-147.93,WALL_KITS=new Set(['mural','windows','poster','plate','pipe','wallLamp','tactics']);
 assert.ok(D.COMIC_MATCHDAY.length>=3);
 // The west side (railway face): wall pieces on the retaining wall's face (the straight west face or the south-west corner's arc), clear of
 // the buttresses and the station stair's mouth; solid things clear of the platform, the station house and every walk path; flat gravel on level ground.
 const E=L('lib/town/westElevation.ts'),WT=L('lib/town/westTerrain.ts'),WEST_KITS=new Set(['westMural','block','station','lampHung','posterHung','door','players','ivy','bed','ballstore','pipe','mural']);
 assert.equal(WT.COMIC_WALL.west,E.WEST_TERRACE.x-E.WEST_TERRACE.w/2,'the west face is the terrace edge');
 const westRow=(d,row,p)=>{const [kit,x,z,yaw=0]=row;
  if(WEST_KITS.has(kit)){const face=Math.abs(x+289.02)<.011&&Math.abs(yaw+Math.PI/2)<.01&&z>-82&&z<18.5,f=Math.atan2(z-18.5,-(x+244)),onArc=Math.abs(Math.hypot(x+244,z-18.5)-45.02)<.03&&f>0&&f<.7&&Math.abs(yaw-Math.atan2(-Math.cos(f),Math.sin(f)))<.01;
   assert.ok(face||onArc,`${d.id}: ${kit} at ${x},${z} is off the wall's face`);p.body.geometry.computeBoundingBox();const bb=p.body.geometry.boundingBox,a=z+bb.min.x,b=z+bb.max.x;
   if(face){for(const zb of WT.COMIC_WEST_BUTTRESS_Z)assert.ok(b<zb-.5||a>zb+.5,`${d.id}: ${kit} at z ${z} (${a.toFixed(2)}..${b.toFixed(2)}) runs into the buttress at ${zb}`);assert.ok(b<-23.9||a>-13.1,`${d.id}: ${kit} at z ${z} is in the station stair's mouth`);}
   if(D.MATCHDAY_HUNG.has(kit))assert.ok(d.wallY+bb.min.y>E.westNatural(x-.3,z)+.15&&d.wallY+bb.max.y<E.WEST.terrace+.05||kit==='lampHung',`${d.id}: ${kit} at ${x},${z} hangs between the ground and the coping`);}
  else assert.ok(x<-290.5,`${d.id}: ${kit} at ${x},${z} stands in the wall`);
  if(D.MATCHDAY_FLAT.has(kit)){const c=Math.cos(yaw),s=Math.sin(yaw),h=(row[5]??9)/2;for(const u of [-h,0,h])assert.ok(Math.abs(E.westNatural(x+u*c,z-u*s))<.09,`${d.id}: ${kit} at ${x},${z} is flat ground art on a slope`);}
  const c=Math.cos(yaw),s=Math.sin(yaw);for(const [dx,dz,w,dd] of p.solid||[]){const ox=x+dx*c+dz*s,oz=z-dx*s+dz*c,hw=(w*Math.abs(c)+dd*Math.abs(s))/2,hd=(w*Math.abs(s)+dd*Math.abs(c))/2;
   assert.ok(ox+hw<-304.6||ox-hw>-295.2||oz+hd<-46.5||oz-hd>-13.5,`${d.id}: ${kit} at ${x},${z} stands on the platform or the station house`);
   for(const [ex,ez] of [[-hw,-hd],[hw,-hd],[-hw,hd],[hw,hd],[0,0]])assert.ok(!W.onWalkPath(ox+ex,oz+ez,.25),`${d.id}: ${kit} at ${x},${z} stands on a walk path`);
   assert.ok(Math.abs(ox+304.5+(oz>0?-oz*oz*.0022:0))>2.6,`${d.id}: ${kit} at ${x},${z} is inside the train's envelope`);}};
 for(const d of D.COMIC_MATCHDAY){let tris=0,lit=0,solids=0,built=0,builtTris=0;const count={},[x0,x1,z0,z1]=d.box,boxes=[];
  for(const row of d.rows){const [kit,x,z,yaw=0]=row;assert.ok(D.MATCHDAY_KITS[kit],d.id+': unknown kit '+kit);assert.ok(D.MATCHDAY_TIER[kit]>0,d.id+': '+kit+' has a tier');
   const p=D.matchdayProp(row),t=p.body.triangles+(p.glow?p.glow.triangles:0);tris+=t;count[kit]=(count[kit]||0)+1;if(D.MATCHDAY_TIER[kit]<=d.density){built++;builtTris+=t;if(p.glow)lit++;}
   assert.ok(x>=x0-.01&&x<=x1+.01&&z>=z0-.01&&z<=z1+.01,`${d.id}: ${kit} at ${x},${z} is outside the place`);
   assert.ok([...D.MATCHDAY_FLAT].every(k=>D.MATCHDAY_NO_SHADOW.has(k)));if(D.MATCHDAY_FLAT.has(kit)&&d.id!=='west-wall')assert.ok(x<=-124||x>=-76,`${d.id}: flat ground art (${kit} at ${x},${z}) on the ramp`);
   if(d.id==='west-wall')westRow(d,row,p);
   else if(WALL_KITS.has(kit)){assert.ok(Math.abs(x-WALL)<.01&&Math.abs(yaw-Math.PI/2)<.01,`${d.id}: ${kit} at ${x},${z} is a wall piece off the wall`);assert.ok(Math.abs(z-G.z)>G.halfWidth+.6&&!(z>-63&&z<-59)&&!(z>-1&&z<3),`${d.id}: ${kit} at z ${z} is in the gate gap or behind a stair`);assert.ok(!p.solid,'wall pieces are walk-through');}
   for(const n of p.noLand||[])assert.ok(Math.min(n[2],n[3])<.9&&n[4]>=1.9,`${d.id}: ${kit}: a no-landing strip is narrow and overhead`);
   const c=Math.cos(yaw),s=Math.sin(yaw);
   for(const [dx,dz,w,dd] of p.solid||[]){solids++;const ox=x+dx*c+dz*s,oz=z-dx*s+dz*c,hw=(w*Math.abs(c)+dd*Math.abs(s))/2,hd=(w*Math.abs(s)+dd*Math.abs(c))/2;
    for(const [kx,kz,r,what] of keep)assert.ok(Math.max(Math.abs(ox-kx)-hw,Math.abs(oz-kz)-hd)>=r,`${d.id}: ${kit} at ${x},${z} blocks ${what}`);
    for(const [ax,bx,az,bz,what] of lanes)assert.ok(ox+hw<ax||ox-hw>bx||oz+hd<az||oz-hd>bz,`${d.id}: ${kit} at ${x},${z} stands in ${what}`);
    for(const [px,pz,pw,pd] of own)assert.ok(Math.abs(ox-px)>=hw+pw/2-.05||Math.abs(oz-pz)>=hd+pd/2-.05,`${d.id}: ${kit} at ${x},${z} stands on the place's own prop at ${px},${pz}`);
    if(w>.9&&dd>.9||Math.max(w,dd)>1.4)boxes.push([ox,oz,hw,hd,kit]);}}
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert.ok(Math.abs(a[0]-b[0])>=a[2]+b[2]-.05||Math.abs(a[1]-b[1])>=a[3]+b[3]-.05,`${d.id}: ${a[4]} and ${b[4]} overlap near ${a[0].toFixed(1)},${a[1].toFixed(1)}`);}
  for(const [,ax,az,bx,bz,y] of d.lines||[]){assert.ok(y>=3,d.id+': a hung line clears heads');assert.ok(Math.hypot(bx-ax,bz-az)<=19,d.id+': a hung line is one span');}
  assert.ok(tris<=70000,`${d.id}: ${tris} triangles > 70k`);if(d.id==='west-wall'){assert.ok(tris<=12500,`${d.id}: ${tris} triangles > 12.5k`);for(const k of ['westMural','players','door','hut','ballstore','barrow','marker','cones','post','bikes'])assert.equal(count[k],1,d.id+': one '+k);assert.ok(count.block===4&&count.lampHung>=5&&count.ivy>=3&&count.bed>=4&&count.lamp===2&&count.fence>=3&&count.gravel>=3&&count.station===2,d.id+': the listed furniture');}assert.ok(lit>=2,d.id+': lit at Sunset');
  if(d.id==='stadium-approach'){for(const k of ['arch','welcome','booth','stall','wagon','facepaint','firstaid','lostballs','legends','totem','record','sizes','tactics','pledge','mural','windows','crest','programme','bikes'])assert.equal(count[k],1,d.id+': one '+k);
   assert.ok(count.flag>=4&&count.mast>=6&&count.tree>=4&&count.way>=6&&count.poster>=4&&count.plate>=4&&count.turnstile===4&&count.queue>=2&&count.bollard>=8&&count.wallLamp>=3&&count.pipe>=2&&count.bin>=3,d.id+': the listed furniture');
   assert.ok(d.density<1,'the approach starts lighter than the town square (density 1)');}
  console.log(`${d.id}: ${d.rows.length} rows (${built} built at density ${d.density}), ${(d.lines||[]).length} hung lines, ${solids} colliders, ${lit} lit kits, ${builtTris} triangles built (${tris} at density 1)`);}
 // 2b. Light pools (owner shot 285: pools drawn as flickering stripes = a pool in the paving's plane, or two stacked): every pool lies
 // MATCHDAY_POOL_LIFT over its floor (never at ground height), and no two pools of a place share a spot and a height.
 {const P=L('lib/town/comicProps.ts'),stub={put:()=>({rotation:{set(){}},userData:{},castShadow:true}),lit:m=>m,obstacles:[],town:{add(){}},textures:[],materials:[],nightSigns:[]};assert.ok(D.MATCHDAY_POOL_LIFT>=.05);let total=0;
  for(const d of D.COMIC_MATCHDAY){const before=P.COMIC_GLOW_SPOTS.length,r=D.dressMatchday(stub,d,null);assert.equal(P.COMIC_GLOW_SPOTS.length-before,r.pools.length,d.id+': one pool a light');total+=r.pools.length;
   for(const [x,fl] of r.pools){const ground=d.low&&x<d.low.x?d.low.floor:d.floor;assert.ok(fl-ground>=.05-1e-9,`${d.id}: a pool at ${x.toFixed(1)} lies in the ground's plane`);}
   for(let i=0;i<r.pools.length;i++)for(let j=i+1;j<r.pools.length;j++){const a=r.pools[i],b=r.pools[j];assert.ok(Math.hypot(a[0]-b[0],a[2]-b[2])>.6||Math.abs(a[1]-b[1])>.02,`${d.id}: two pools stacked at ${a[0].toFixed(1)},${a[2].toFixed(1)}`);}}
  const world2=require('node:fs').readFileSync(path.join(base,'lib/town/world.ts'),'utf8');assert.ok(/duskGlowMaterial\.polygonOffset=true/.test(world2)&&/s\+1\+\(g\.halo\?4:0\)/.test(world2),'the glow spots: one offset ground quad a spot');console.log('light pools: '+total+', one a light, lifted '+D.MATCHDAY_POOL_LIFT+' m');}
 // 3. Wording: our own; the signs teach; the club and fixture are the game's own
 const Wd=D.MATCHDAY_WORDS;assert.equal(Wd.west.players,"PLAYERS' ENTRANCE");assert.equal(Wd.west.blocks.join(),'W1,W2,W3,W4');assert.equal(Wd.west.station,'WEST BEACH STATION');assert.ok(!/drip/i.test(JSON.stringify(Wd.west)),'the west wall letters our own words: no sponsor mark outside lib/stadium/dripfc.ts');assert.equal(Wd.arch,'WELCOME TO THE STADIUM');assert.equal(Wd.crest,undefined,'the arch crest is a painted ball, no club monogram (Dec 14 round 2)');assert.equal(Wd.mural.sub,'FUTBOL ISLAND STADIUM');assert.equal(Wd.welcome.home,'DRIP FC');assert.equal(Wd.welcome.away,'SUMMIT GOATS');assert.equal(Wd.legends,'WALL OF LEGENDS');
 assert.equal(Wd.laws.map(l=>l.law).join(),'LAW 2,LAW 11,LAW 12,LAW 15');assert.equal(Wd.sizes.rows.length,3);assert.equal(Wd.pledge.lines.length,4);assert.equal(Wd.plates.length,4);assert.equal(Wd.posters.length,4);assert.equal(Wd.posters[3].foot,'LAW 10');
 assert.ok(/Drip FC v Summit Goats/.test(require('node:fs').readFileSync(path.join(base,'lib/town/railComic.ts'),'utf8')),'the fixture is the one on the West station posters');
 const R=Object.values(M.MATCH_ATLAS).filter(Array.isArray);for(const r of R)assert.ok(r[0]+r[2]<=M.MATCH_ATLAS.w&&r[1]+r[3]<=M.MATCH_ATLAS.h,'atlas region inside the canvas');
 for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const a=R[i],b=R[j];assert.ok(a[0]+a[2]<=b[0]||b[0]+b[2]<=a[0]||a[1]+a[3]<=b[1]||b[1]+b[3]<=a[1],'atlas regions do not overlap');}
 for(const k of D.MATCHDAY_FAR_FADE)assert.ok(D.MATCHDAY_KITS[k]&&D.MATCHDAY_TIER[k]>=.3,'far fade is for small pieces: '+k);
 const world=require('node:fs').readFileSync(path.join(base,'lib/town/world.ts'),'utf8');assert.ok(/if\(comicOn\(\)\)try\{town\.userData\.comicMatchday=(?:\(yield\* )?dressMatchdayComic(?:__steps)?\(/.test(world),'comic look only');assert.ok(world.search(/dressMatchdayComic(?:__steps)?\(\{put:cput,lit,obstacles,town,textures,materials,nightSigns(?:,\.\.\.dressTools)?\},true\)/)/* cput = the heat trim's shadow-rule wrapper (Nov 29) */>world.search(/const westPark=(?:\(yield\* )?buildWestPark(?:__steps)?\(/),'the late places are built after the park (its tree scatter is seeded and reads the colliders)');assert.ok(D.WEST_WALL.late&&!D.STADIUM_APPROACH.late);
 {const trees=[[-296.7,9.6],[-292.5,39.4]];for(const row of D.WEST_WALL.rows){const p=D.matchdayProp(row);if(!p.solid)continue;for(const [tx,tz] of trees)assert.ok(Math.hypot(row[1]-tx,row[2]-tz)>1.5,`west-wall: ${row[0]} at ${row[1]},${row[2]} stands on a park tree`);}}assert.ok(/userData\.noLanding/.test(world),'no-landing strips reach the roof props');
 console.log('comic-matchday: ok');process.exit(0);
})().catch(e=>{console.error(e.message||e);process.exit(1);});

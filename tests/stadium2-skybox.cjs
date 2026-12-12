// stadium-skybox (Dec 11 2026): the VIP skybox on the east stand's upper level (lib/town/stadium2/skybox.ts), switch ON, against the JOINED
// world's walk data (scripts/island-world-load.cjs, the same lists Town hands the walker): geometry + its own budget, the seat table (every
// armchair a seat of the island's sit system, inside the terrace, reachable, a free stand-up spot), the walk (aisle -> door -> terrace -> each
// row -> out the other door, never falls / stuck), the flood (reached only through the two doors, no walk-off), pockets 0, the cameras.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();let LAND=null;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,globalThis:{__fiStadium2Land:LAND},module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))},{filename:file});
 return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),PT=load(path.join(base,'lib/town/stadium2/parts.ts')),SK=load(path.join(base,'lib/town/stadium2/skybox.ts'));
const S=load(path.join(base,'lib/town/simulation.ts')),RT=load(path.join(base,'lib/town/rooftopTravel.ts'));
const P=L.s2Params(),B=P.baseY,K=SK.S2_SKYBOX,E=L.sideById('east'),F=SK.skyFrame(),FLOOR=B+F.floor,R=.32;
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
const at=(d,a)=>{const q=L.s2World(E,d,a,0);return {x:q.x,z:q.z};},loc=(x,z)=>({d:(x-P.centre.x)*E.out,a:z-P.centre.z});
const WORLD=process.env.S2W_LOAD?JSON.parse(fs.readFileSync(process.env.S2W_LOAD,'utf8')):JSON.parse(require('child_process').execFileSync(process.execPath,['-e',"require(process.argv[1]).loadIslandWorld(process.argv[2],{search:'?look=comic&lag_stadium2=1'}).then(e=>{const W=e.world,inA=o=>o.x>-440&&o.x<-110&&o.z>-200&&o.z<90;process.stdout.write(JSON.stringify({obs:e.obstacles.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,...(o.pocket?{pocket:true}:{}),...(o.stepAccess?{stepAccess:true}:{})})),roofs:[...W.buildings,...W.walkSurfaces].filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,height:o.height,...(o.stepAccess?{stepAccess:true}:{})})),props:W.roofObstacles.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,floor:o.floor,top:o.top})),canopies:W.canopies.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,height:o.height,overhead:true}))}));})",path.join(base,'scripts/island-world-load.cjs'),base],{maxBuffer:1<<28,stdio:['ignore','pipe','inherit']}).toString());
if(process.env.S2W_DUMP)fs.writeFileSync(process.env.S2W_DUMP,JSON.stringify(WORLD));
const W=L.s2Decks(),SKW=SK.s2SkyboxWalk();

ok('the joined world carries the skybox: its floor canopy and every rail (the bake / prebuilt data take them from the same lists)',()=>{
 const has=(list,q)=>list.some(o=>Math.abs(o.x-q.x)<1e-6&&Math.abs(o.z-q.z)<1e-6&&Math.abs(o.w-q.w)<1e-6&&Math.abs(o.d-q.d)<1e-6);
 for(const c of SKW.canopies)assert.ok(has(WORLD.canopies,c),'canopy '+c.id);for(const r of SKW.rails)assert.ok(has(WORLD.props,r),'rail '+r.id);
 assert.ok(SKW.rails.every(r=>r.top-FLOOR<=L.WALL_OCC+1e-9),'every rail stops <= floor + WALL_OCC (the "hidden" arrow reads them)');
 const back=W.rails.filter(r=>r.id==='east-aisle-back').map(r=>loc(r.x,r.z));assert.ok(back.every(p=>Math.abs(p.a)>K.a-1e-6),'the aisle back wall is open over the skybox');});

ok('geometry + own budget: <= '+K.budget.tris+' triangles, +0 draws (the bowl\'s inner / east meshes), boxes + beams on the shared paint, inside its footprint',()=>{
 const parts=SK.s2SkyboxParts(),tris=parts.reduce((t,p)=>t+PT.partTris(p),0);console.log('     skybox pieces '+parts.length+' -> '+tris+' triangles (cap '+K.budget.tris+')');
 assert.ok(tris<=K.budget.tris);assert.equal(K.budget.draws,0);assert.ok(parts.every(p=>p.group==='inner'||p.group==='east'));assert.ok(parts.every(p=>p.kind==='box'||p.kind==='beam'));
 assert.ok(parts.every(p=>/^#[0-9a-f]{6}$/.test(p.c)),'vertex colours only');
 const all=PT.s2Parts().parts;assert.ok(parts.every(p=>all.includes(p)||all.some(q=>q.kind===p.kind&&JSON.stringify(q)===JSON.stringify(p))),'joined into the bowl parts');
 for(const p of parts){const pts=p.kind==='box'?[[p.box.x-p.box.w/2,p.box.z-p.box.d/2],[p.box.x+p.box.w/2,p.box.z+p.box.d/2]]:[[p.a[0],p.a[2]],[p.b[0],p.b[2]]];
  for(const [x,z] of pts){const q=loc(x,z);assert.ok(q.d>=F.front-.25-1e-6&&q.d<=K.back+1e-6&&Math.abs(q.a)<=K.a+.25,'piece outside the skybox '+JSON.stringify(q));}}
 // the upper rows 3-7 are cut over the skybox (no row face / crowd card left inside the terrace's volume)
 const rowsIn=all.filter(p=>p.kind==='card'&&(()=>{const q=loc(p.x,p.z);return p.y>FLOOR&&q.d>F.aisleBack&&q.d<K.back&&Math.abs(q.a)<K.a;})());assert.equal(rowsIn.length,0,'crowd cards inside the cut '+JSON.stringify(rowsIn.slice(0,4).map(p=>({...loc(p.x,p.z),y:+(p.y-B).toFixed(2),g:p.group}))));
 const mesh=all.filter(p=>p.kind==='mesh'&&p.group==='east');let inside=0;for(const m of mesh)for(let i=0;i<m.pos.length;i+=9){const cx=(m.pos[i]+m.pos[i+3]+m.pos[i+6])/3,cy=(m.pos[i+1]+m.pos[i+4]+m.pos[i+7])/3,cz=(m.pos[i+2]+m.pos[i+5]+m.pos[i+8])/3,q=loc(cx,cz);
  if(q.d>F.aisleBack+.05&&q.d<K.back-.05&&Math.abs(q.a)<K.a-.05&&cy>FLOOR+.05)inside++;}
 assert.equal(inside,0,'row faces left inside the terrace');});

const seats=SK.s2SkyboxSeats();
/* stadium-stands: the walkable stands (the field the game installs at mount) join the walker, as in the game */
const SWF=load(path.join(base,'lib/town/stadium2/standsWalk.ts'));LAND.S2RT.walk=SWF.S2_STANDS_WALK;
const travel=RT.createRooftopTravel(WORLD.roofs,WORLD.obs,{x:P.centre.x,z:P.centre.z},WORLD.props,()=>0,[],WORLD.canopies);
const railHit=(x,z,h,list=WORLD.props)=>list.find(q=>h>=q.floor-.2&&h<q.top&&S.insideObstacle(x,z,q,R-.02));
ok('seat table: '+K.rows.length*K.groups*K.perGroup+' armchairs, unique ids, inside the terrace, facing the pitch, each on the floor with a free stand-up spot',()=>{
 assert.equal(seats.length,K.rows.length*K.groups*K.perGroup);assert.equal(new Set(seats.map(s=>s.id)).size,seats.length);
 for(const s of seats){const q=loc(s.x,s.z);assert.ok(q.d>F.front+.3&&q.d<K.back-K.wallT-.5&&Math.abs(q.a)<K.a-1,'seat in the terrace '+s.id);
  assert.ok(Math.abs(s.y-FLOOR)<1e-9);assert.ok(Math.abs(s.yaw+Math.PI/2)<1e-9,'faces the pitch (-x)');assert.equal(s.stand,'east');
  assert.ok(Math.abs(travel.surface(s.x,s.z,FLOOR)-FLOOR)<.01,'the seat stands on the terrace floor '+s.id);
  assert.ok(!railHit(s.x,s.z,FLOOR),'stand-up spot clear of every rail '+s.id);}});

ok('sitting: s2SkyboxSeat and the island\'s nearestSeat (switch on, through the hub) offer the chair under you, skip a taken one, never off the terrace; a friend\'s seated pose snaps onto it',()=>{
 const Q=load(path.join(base,'lib/town/stadiumSeats.ts')),SH=load(path.join(base,'lib/town/stadiumSeatShare.ts'));
 assert.equal(Q.nearestSeat(seats[0].x,seats[0].z,FLOOR),null,'fail closed before the bowl is mounted');
 LAND.S2RT.hub={view:()=>'inside',seat:SK.s2SkyboxSeat};
 for(const s of seats){assert.equal(Q.nearestSeat(s.x+.3,s.z,FLOOR).id,s.id);assert.notEqual(Q.nearestSeat(s.x,s.z,FLOOR,new Set([s.id]))?.id,s.id);}
 const aisle=at(49.6,20),mid=at(56,0),row=at(53,0);assert.equal(Q.nearestSeat(aisle.x,aisle.z,FLOOR),null,'outside the doors');
 assert.equal(Q.nearestSeat(mid.x,mid.z,B+P.concourse.top),null,'the mid concourse below');assert.equal(Q.nearestSeat(row.x,row.z,FLOOR+2),null,'from above');
 const lower=L.s2World(E,45,5,6);assert.equal(Q.nearestSeat(lower.x,lower.z,lower.y),null,'no seat on the lower deck (sitting stays limited to the skybox)');
 SH.clearRemoteSeats();SH.beginSeatFrame(1000,5);const s=seats[7],p={x:s.x+.2,y:Math.round(s.y*10)/10,z:s.z-.1,yaw:s.yaw,seated:true};const got=SH.seatFriend(9,p);
 assert.equal(got?.id,s.id);assert.ok(p.seated&&p.x===s.x&&p.z===s.z);assert.ok(SH.remoteSeatsTaken().has(s.id));assert.notEqual(Q.nearestSeat(s.x,s.z,FLOOR,SH.remoteSeatsTaken())?.id,s.id);
 const v=Q.seatView(s),r=Q.seatView(s,true);for(const c of [v,r]){const q=loc(c.x,c.z);assert.ok(q.d<K.back-.05&&Math.abs(q.a)<K.a&&c.y>FLOOR+2,'seat camera in the open box '+JSON.stringify(q));}
 LAND.S2RT.hub=null;SH.clearRemoteSeats();});

function climb(from,legs,label){const p={...from},v={x:0,z:0};travel.reset(p.x,p.z,FLOOR);const trace=[];
 for(const [i,l] of legs.entries()){let f=0,stuck=0,last={...p};
  for(;f<30*60;f++){const dx=l.x-p.x,dz=l.z-p.z,dist=Math.hypot(dx,dz);if(dist<.3)break;travel.update(1/30,p,v,{x:dx/dist,z:dz/dist,sprint:false},'walk');trace.push({x:p.x,z:p.z,h:travel.state.height});
   assert.ok(!travel.state.falling&&!travel.state.impact,label+' leg '+i+': fell at '+JSON.stringify(loc(p.x,p.z)));
   if(f%30===29){stuck=Math.hypot(p.x-last.x,p.z-last.z)<.3?stuck+1:0;last={...p};assert.ok(stuck<2,label+' leg '+i+': stuck at '+JSON.stringify(loc(p.x,p.z)));}}
  assert.ok(f<30*60,label+' leg '+i+' never arrived');assert.ok(Math.abs(travel.state.height-FLOOR)<.06,label+' leg '+i+' floor '+(travel.state.height-B).toFixed(2));}
 return trace;}
const g=SK.skyGroups(),end=K.a-.75,frontStrip=51.1,between=52.46,behind=53.45;/* stadium-stands: both rows on the terrace (51.55 / 52.6): in front of row 1, between, behind row 2 */
const route=[at(49.6,16),at(49.6,K.a),at(49.6,end),at(between,end),at(between,-end),at(behind,-end),at(behind,end),at(frontStrip,end),at(frontStrip,(g[1].a1+g[2].a0)/2),at(frontStrip,-end),at(49.6,-end),at(49.6,-K.a),at(49.6,-16),at(49.6,-25)];
let trace=[];
ok('walk: upper aisle -> south door -> terrace -> between the rows -> behind them -> the front strip -> out the north door -> aisle (never falls, never stuck, floor 11.2 throughout); and back',()=>{
 trace=climb(at(49.6,25),route,'through');trace.push(...climb(at(49.6,-25),[...route].reverse().slice(1).concat([at(49.6,25)]),'back'));});

const grid=(list,cell=4)=>{const m=new Map();for(const o of list){for(let i=Math.floor((o.x-o.w/2-1)/cell);i<=Math.floor((o.x+o.w/2+1)/cell);i++)for(let k=Math.floor((o.z-o.d/2-1)/cell);k<=Math.floor((o.z+o.d/2+1)/cell);k++){const key=i+':'+k;if(!m.has(key))m.set(key,[]);m.get(key).push(o);}}return (x,z)=>m.get(Math.floor(x/cell)+':'+Math.floor(z/cell))??[];};
const fp=o=>[o.x,o.z,o.w,o.d].join(':'),roofBy=new Map(WORLD.roofs.map(r=>[fp(r),r]));
/* the walk test's 3-D flood (same rules), on the east stand's band only (seeded in the Main Entrance passage) */
function flood(extraProps=[]){const og=grid(WORLD.obs),pg=grid([...WORLD.props,...extraProps]),f=L.s2Footprint(),st=.25;
 const blocked=(x,z,h,hb=h)=>{for(const q of pg(x,z))if((h>=q.floor-.2&&h<q.top||hb>=q.floor-.2&&hb<q.top)&&S.insideObstacle(x,z,q,R))return true;const elev=h>B+1;
  for(const o of og(x,z)){if(!S.insideObstacle(x,z,o,R))continue;const b=roofBy.get(fp(o));if(b?b.height>hb+.35:!elev)return true;}return false;};
 const seen=new Map(),key=(x,z,h)=>Math.round(x/st)+':'+Math.round(z/st)+':'+Math.round(h*10),falls=[],q=[];const push=(x,z,h)=>{const k=key(x,z,h);if(seen.has(k))return;seen.set(k,{x,z,h});q.push([x,z,h]);};
 const gt=L.s2Gates().find(x=>x.passage&&x.side==='east');push(Math.round((gt.x-gt.outX*12)/st)*st,Math.round(gt.z/st)*st,B);
 while(q.length){const [x,z,h]=q.pop();for(const [dx,dz] of [[st,0],[-st,0],[0,st],[0,-st]]){const nx=x+dx,nz=z+dz;if(nx<P.centre.x+38||nx>f.maxX-.7||Math.abs(nz-P.centre.z)>56||!L.inS2Bowl(nx,nz,.7))continue;
  const nh=travel.surface(nx,nz,h);if(nh>h+.41)continue;if(blocked(nx,nz,h,Math.max(h,nh)))continue;
  {const a=SWF.standAt(x,z,h-B),ai=!!a&&a.in,b=SWF.standAt(nx,nz,h-B);if((ai||b&&b.in)&&Math.abs(nh-h)>.41)continue;}/* stadium-stands: the stands' step rule (standsWalk.ts check) */if(h-nh>1){falls.push({...loc(nx,nz),from:h-B,to:nh-B});continue;}push(nx,nz,nh);}}
 return {seen,falls};}
const onTerrace=v=>{const q=loc(v.x,v.z);return Math.abs(v.h-FLOOR)<.05&&q.d>F.aisleBack+.3&&q.d<K.back&&Math.abs(q.a)<K.a-.3;};
ok('flood from the Main Entrance: the terrace is reached, every armchair\'s spot is reached, 0 walk-off edges; with the two doors plugged the terrace is NOT reached (no other way in)',()=>{
 const all=flood(),cells=[...all.seen.values()],tr=cells.filter(onTerrace);console.log('     east band cells '+cells.length+', terrace '+tr.length+', falls '+all.falls.length);
 assert.ok(tr.length>450/* stadium-stands: both chair rows now stand on the terrace (the aisle stays the ring) */);assert.equal(all.falls.length,0,JSON.stringify(all.falls.slice(0,3)));
 for(const s of seats)assert.ok(cells.some(v=>Math.abs(v.h-FLOOR)<.05&&Math.hypot(v.x-s.x,v.z-s.z)<.2),'seat spot reached '+s.id);
 const plug=sg=>({...L.s2World(E,49.6,sg*K.a,0),w:3.4,d:.3,floor:FLOOR-.6,top:FLOOR+3}),none=flood([plug(-1),plug(1)]);
 assert.equal([...none.seen.values()].filter(onTerrace).length,0,'doors plugged: terrace reached another way');});

ok('pockets: no gap of 0.2 .. 0.64 m between the skybox rails, or between them and the decks\' rails of the same band',()=>{
 const gap=(a,b)=>Math.hypot(Math.max(0,Math.abs(a.x-b.x)-(a.w+b.w)/2),Math.max(0,Math.abs(a.z-b.z)-(a.d+b.d)/2)),same=(a,b)=>a.floor<b.top&&b.floor<a.top,bad=[];
 for(const a of SKW.rails)for(const b of W.rails){if(a===b)continue;const d=gap(a,b);if(same(a,b)&&d>.2&&d<.64)bad.push([a.id,b.id,+d.toFixed(3)]);}
 assert.equal(bad.length,0,JSON.stringify(bad.slice(0,4)));});

ok('cameras on the terrace: the follow camera (16/23/33, 18/23/30) never inside a drawn skybox piece; the "hidden" arrow (rail boxes between camera and a visible player) <= 2 % of terrace samples',()=>{
 const boxes=SK.s2SkyboxParts().filter(p=>p.kind==='box').map(p=>p.box);const hit=(ax,ay,az,bx,by,bz,b)=>{let t0=0,t1=1;const lo=[b.x-b.w/2,b.y0,b.z-b.d/2],hi=[b.x+b.w/2,b.y1,b.z+b.d/2],A=[ax,ay,az],Dv=[bx-ax,by-ay,bz-az];
  for(let k=0;k<3;k++){if(Math.abs(Dv[k])<1e-9){if(A[k]<lo[k]||A[k]>hi[k])return false;continue;}let u=(lo[k]-A[k])/Dv[k],w=(hi[k]-A[k])/Dv[k];if(u>w)[u,w]=[w,u];t0=Math.max(t0,u);t1=Math.min(t1,w);if(t0>t1)return false;}return true;};
 const rb=r=>({x:r.x,z:r.z,w:r.w,d:r.d,y0:r.floor-.2,y1:r.top});let samples=0,wrong=0;const by={};
 for(let i=0;i<trace.length;i+=4){const p=trace[i];for(const [ox,oy,oz] of [[16,23,33],[18,23,30]]){samples++;const c=[p.x+ox,p.h+oy,p.z+oz];
  assert.ok(!boxes.some(b=>c[0]>b.x-b.w/2&&c[0]<b.x+b.w/2&&c[2]>b.z-b.d/2&&c[2]<b.z+b.d/2&&c[1]>b.y0&&c[1]<b.y1),'camera inside a piece');
  {const hh=W.rails.filter(q=>hit(p.x,p.h+.7,p.z,...c,rb(q))),hd=W.rails.filter(q=>hit(p.x,p.h+1.55,p.z,...c,rb(q)));if(hh.length&&hd.length){wrong++;for(const q of hd)by[q.id]=(by[q.id]||0)+1;}}}}
 console.log('     terrace camera samples '+samples+', wrong hidden arrow '+wrong+' '+JSON.stringify(by));assert.ok(samples>100);assert.ok(wrong<=samples*.02,'wrong arrows '+wrong);});

ok('the host: an existing stadium islander parked behind the bar on the terrace floor, facing the pitch (cast.ts), inside the bar\'s enclosure',()=>{
 const C=load(path.join(base,'lib/town/stadium2/cast.ts')),N=load(path.join(base,'lib/town/stadiumNpcs.ts'));C.parkStadium2Cast();
 const d=N.STADIUM_NPCS.find(x=>x.id===K.host.npc),sp=SK.s2SkyboxSpots()[0];console.log('     parked on the forecourt: '+C.S2_NPC_PARKED.join(' ')+'; routes: '+Object.keys(N.STADIUM_NPC_ROUTES).join(' '));assert.ok(d,'host exists');assert.ok(C.S2_NPC_DECK.includes(K.host.npc)&&!C.S2_NPC_PARKED.includes(K.host.npc));
 assert.ok(Math.abs(d.x-sp.x)<1e-9&&Math.abs(d.z-sp.z)<1e-9&&Math.abs(d.floor()-FLOOR)<1e-9);const q=loc(d.x,d.z);assert.ok(q.d>K.bar.d1&&q.d<K.bar.cab&&Math.abs(q.a)<K.bar.a);
 assert.ok(!railHit(d.x,d.z,FLOOR),'host not inside a rail');});

ok('zone: inS2Skybox is true on the terrace (and inside the bowl: inS2Bowl), false on the aisle beyond the doors and on the mid concourse below',()=>{
 for(const s of seats)assert.ok(SK.inS2Skybox(s.x,s.z,FLOOR)&&L.inS2Bowl(s.x,s.z));const a=at(49.6,20),m=at(56,0);assert.ok(!SK.inS2Skybox(a.x,a.z,FLOOR));assert.ok(!SK.inS2Skybox(m.x,m.z,B+P.concourse.top));});
console.log('stadium2-skybox: '+n+' ok');

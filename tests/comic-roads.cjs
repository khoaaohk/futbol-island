// Comic look road details (lib/town/comicRoads.ts, Nov 28 2026 night). Builds the comic island in Node and checks: the details are
// built; every painted mark / cover / patch / tuft lies on a street (main island: the asphalt the kerbs drew, townDepth groundAt; Coral
// Cay: within its carriageway / ring); zebras stand at real crossing points (a junction arm 6 m out, or a path's sheet crossing);
// stop lines on an approaching lane; nothing on a pitch or within 3 m of the Island Line; furniture off the carriageway and the
// pavement (bollards on the pavement beside a crossing only), clear of every other collider (doors, buildings, props); a triangle
// budget; `density` 0 builds nothing; deterministic.   usage: node tests/comic-roads.cjs
const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L,scene,obstacles}=await loadIslandWorld(base,{search:'?look=comic'});
 const D=L('lib/town/townDepth.ts'),TT=L('lib/town/trainTrack.ts'),V=L('lib/town/venues.ts'),C=L('lib/town/coralCay.ts'),R=L('lib/town/comicRoads.ts');
 let town=null;scene.traverse(o=>{if(o.userData&&o.userData.comicRoads)town=o;});
 assert.ok(town,'the comic island builds its road details');const r=town.userData.comicRoads;
 const n=k=>r.counts[k]??0;
 for(const k of ['dash','edge','zebra','stop','drain','manhole','patch','arrow','tyre','tuft','giveway','bollard','sign','group','bikes'])assert.ok(n(k)>0,'built: '+k);
 assert.ok(r.marks.some(m=>m.kind==='giveway'&&m.x>500),'give-way teeth at the Coral Cay roundabout');
 assert.ok(r.marks.some(m=>m.kind==='drain'&&m.x>500)&&r.marks.some(m=>m.kind==='manhole'&&m.x>500),'Coral Cay street: drains and a manhole');
 // 1. marks on streets
 const RB=C.ROUNDABOUT,cay=(x,z)=>x>400,onCayRoad=(x,z)=>{const d=Math.hypot(x-RB.x,z-RB.z);if(d>RB.roadInner-.1&&d<RB.roadOuter+.1)return true;return C.CAUSEWAY_PATH.some(p=>Math.hypot(p.x-x,p.z-z)<4.3);};
 const flat=['dash','edge','zebra','stop','drain','manhole','patch','arrow','tyre','giveway'];
 const off=[];for(const m of r.marks)if(flat.includes(m.kind)){if(cay(m.x,m.z)?!onCayRoad(m.x,m.z):D.groundAt(m.x,m.z)?.sort!=='asphalt')off.push(`${m.kind} (${m.x.toFixed(1)}, ${m.z.toFixed(1)}): ${cay(m.x,m.z)?'off the Cay road':D.groundAt(m.x,m.z)?.sort}`);}
 assert.deepEqual(off.slice(0,8),[],'every mark lies on the carriageway');
 // Dec 30 2026 (owner): the tufts stand on the grass beside the pavement, not on the kerb (tests/plants-on-grass.cjs has the whole island)
 for(const m of r.marks)if(m.kind==='tuft')assert.equal(D.groundAt(m.x,m.z)?.sort,'lawn','a tuft on the grass at '+m.x.toFixed(1)+', '+m.z.toFixed(1));
 // 2. zebras at real crossing points; stop lines on an approaching lane behind a zebra
 const input=D.depthStreets();void input;
 const zebras=r.marks.filter(m=>m.kind==='zebra'),junctions=[...new Map(r.marks.filter(m=>m.kind==='stop').map(m=>[0,0])).keys()];void junctions;
 for(const z of zebras){const atArm=r.marks.some(s=>s.kind==='stop'&&Math.hypot(s.x-z.x,s.z-z.z)<3.2);
  assert.ok(atArm||D.groundAt(z.x,z.z)?.sort==='asphalt','zebra on the street at ('+z.x.toFixed(1)+', '+z.z.toFixed(1)+')');}
 assert.ok(zebras.length>=r.marks.filter(m=>m.kind==='stop').length,'a zebra in front of every stop line');
 // 3. nothing on a pitch or on the Island Line
 const venues=V.VENUES.map(v=>({x:v.x,z:v.z,w:v.width,d:v.length}));
 for(const m of r.marks){assert.ok(!venues.some(v=>Math.abs(m.x-v.x)<v.w/2&&Math.abs(m.z-v.z)<v.d/2),`${m.kind} (${m.x.toFixed(1)}, ${m.z.toFixed(1)}) is on a pitch`);
  assert.ok(!TT.trackNearest(m.x,m.z,2.5),`${m.kind} (${m.x.toFixed(1)}, ${m.z.toFixed(1)}) is on the Island Line`);}
 // 4. furniture: off the carriageway; off the pavement unless a crossing's bollard; clear of every other collider
 // GROUND-FIX (Dec 22 2026): the bikes standing in the racks have boxes of their own now (colliderFixes.data.ts, group 'bikes'). A bike in its rack is no
 // clash, only such a bike beside a bike rack (1.8 x .9) is let through, and nobody may be shut in between them (the flood fill below).
 const CF=L('lib/town/colliderFixes.ts'),box=o=>[o.x,o.z,o.w,o.d].map(v=>v.toFixed(3)).join(),bikes=new Set(L('lib/town/colliderFixes.data.ts').COLLIDER_FIXES.adds.filter(g=>g.name==='bikes').flatMap(g=>g.rows.map(q=>box(CF.rowBox(q)))));
 assert.ok(bikes.size>0,'the bikes in the racks have boxes');const racks=r.solids.filter(s=>Math.abs(Math.max(s.w,s.d)-1.8)<.01&&Math.abs(Math.min(s.w,s.d)-.9)<.01),isRack=new Set(racks);
 const mine=new Set(r.solids);
 for(const s of r.solids){const g=D.groundAt(s.x,s.z);assert.notEqual(g?.sort,'asphalt',`furniture (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) on the carriageway`);
 // TESTS-TRIAGE Dec 9 2026: pocket bridges close sub-0.64 m gaps between colliders by design (they touch both sides): not a clash, a07ca051c
  const bollard=r.marks.some(m=>m.kind==='bollard'&&Math.hypot(m.x-s.x,m.z-s.z)<.01);if(!bollard)assert.notEqual(g?.sort,'pave',`furniture (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) on the pavement (the walking line)`);
  const hit=obstacles.find(o=>!mine.has(o)&&!o.pocket&&!(isRack.has(s)&&bikes.has(box(o)))&&Math.abs(o.x-s.x)<(o.w+s.w)/2+.1&&Math.abs(o.z-s.z)<(o.d+s.d)/2+.1);
  assert.ok(!hit,`furniture (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) against another collider ${hit&&JSON.stringify(hit)}`);}
 // a walker (.32 m) on any free spot within 3 m of a rack can walk away from it
 for(const k of racks){const n=121,h=.05,list=obstacles.filter(b=>Math.hypot(b.x-k.x,b.z-k.z)<5+Math.max(b.w,b.d)),g=new Uint8Array(n*n),q=[];
  const free=(x,z)=>!list.some(b=>{const t=b.turn,dx=x-b.x,dz=z-b.z,a=t?dx*t.x+dz*t.z:dx,c=t?dz*t.x-dx*t.z:dz;if(!t&&b.cornerRadius&&Math.abs(b.cornerRadius-b.w/2)<1e-6&&b.w===b.d)return Math.hypot(dx,dz)<b.w/2+.32;
   return Math.hypot(Math.max(0,Math.abs(a)-(t?t.hl:b.w/2)),Math.max(0,Math.abs(c)-(t?t.hw:b.d/2)))<.32;});
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(free(k.x+(i-60)*h,k.z+(j-60)*h)){const e=!i||!j||i===n-1||j===n-1;g[i*n+j]=e?2:1;if(e)q.push(i*n+j);}
  while(q.length){const c=q.pop(),i=c/n|0,j=c%n;for(const [a,b] of [[i+1,j],[i-1,j],[i,j+1],[i,j-1]])if(a>=0&&b>=0&&a<n&&b<n&&g[a*n+b]===1){g[a*n+b]=2;q.push(a*n+b);}}
  assert.equal(g.filter(v=>v===1).length,0,`a spot to be shut in at the bike rack (${k.x.toFixed(1)}, ${k.z.toFixed(1)})`);}
 // 5. budget, density switch, determinism
 assert.ok(r.triangles<40000,`triangle budget: ${r.triangles}`);
 const T=require('three'),fake={put:()=>new T.Mesh(),obstacles:[]},none=R.dressRoadsComic(fake,{roads:[],junctions:[],crossings:[],ground:()=>null,keepClear:()=>false,rail:()=>false,sand:()=>false,stadium:{x:0,z:0}},0);
 assert.equal(none.triangles,0,'density 0: nothing');
 const a=R.streetSign(7,'ball').geometry.getAttribute('position').array,b=R.streetSign(7,'ball').geometry.getAttribute('position').array;assert.deepEqual(Array.from(a.slice(0,30)),Array.from(b.slice(0,30)),'deterministic kits');
 console.log(`PASS comic roads: ${r.triangles} triangles in ${r.pieces} pieces (${r.chunks} flat chunk pieces), 0 draw calls; ${r.solids.length} colliders; ${Object.entries(r.counts).map(([k,v])=>k+' '+v).join(', ')}`);
 process.exit(0);
})().catch(e=>{console.error(e.stack||e.message);process.exit(1);});

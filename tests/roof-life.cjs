// Roof life (Dec 28 2026, lib/town/roofLife.ts, comic look only):
//  1. the pieces: finite, one tint a corner, paint flat on the deck (under 13 cm), a bounded cost for the whole island;
//  2. on the built island: every solid stands inside its own roof, on its floor, out of the roof ramps' run and the school's stair
//     landings; it is in the roof list with the size that is drawn; no ground collider is added;
//  3. every furnished level can still be landed on, and a landing never ends inside a solid;
//  4. no painted wall and no football ground on a roof (owner, Dec 29 2026).
const assert=require('node:assert/strict'),path=require('node:path');const base=path.join(__dirname,'..');
(async()=>{const {loadIslandWorld}=require('../scripts/island-world-load.cjs');const r=await loadIslandWorld(base,{search:'?look=comic'});const {world,scene,T:T3}=r,L=r.L??r.load;
 const R=L('lib/town/roofLife.ts');const rails=[],list=[];const cost=R.buildRoofLife({rails,put:(geometry,c,x,y,z)=>{const m={geometry,x,y,z,userData:{}};list.push(m);return m;}});
 // 0 (owner, Dec 29 2026): furniture only. No painted courts, pitches, drills, rings, squares or boards on any roof, and no goals or nets.
 assert.deepEqual([...new Set(R.ROOF_ROWS.map(r=>r[0]))].filter(k=>!['terrace','garden','plant','store','drying','lights'].includes(k)),[],'street roofs hold furniture only');
 {const src=require('node:fs').readFileSync(path.join(base,'lib/town/roofLife.ts'),'utf8');for(const w of ['court(','goal(','futnet','rondo','squares(','ladder(','arrow(','roundel','MURAL','lookUp'])assert.ok(!src.includes(w),'no football ground on the roofs: '+w);}
 // 1
 const total=Object.values(cost).reduce((a,b)=>a+b,0);assert.ok(total<20000,'the whole island\'s roofs stay under 20,000 triangles ('+total+')');let near=0;
 for(const m of list){const p=m.geometry.getAttribute('position'),n=m.geometry.getAttribute('normal');assert.equal(m.userData.vertexTint.length,p.count*3,'one tint a corner');for(const a of [p.array,n.array,m.userData.vertexTint])for(let i=0;i<a.length;i++)assert.ok(Number.isFinite(a[i]),'finite');if(m.userData.lampNear)near+=p.count/3;assert.ok(m.userData.skipRoofObstacle,'solids are listed one by one, never by a whole roof\'s box');}
 // 2
 const roofOf=q=>world.buildings.filter(b=>Math.abs(q.x-b.x)<=b.w/2&&Math.abs(q.z-b.z)<=b.d/2&&q.floor>=b.height-.02).sort((a,b)=>b.height-a.height)[0];
 for(const q of rails){const b=roofOf(q);assert.ok(b,`a solid at ${q.x}, ${q.z} stands on a building`);assert.ok(q.noLanding&&q.top>q.floor&&q.w>0&&q.d>0,'a solid with a size');
  assert.ok(Math.abs(q.x-b.x)+q.w/2<=b.w/2+.01&&Math.abs(q.z-b.z)+q.d/2<=b.d/2+.01,`${b.name??b.label}: a solid at ${q.x}, ${q.z} is inside the footprint`);
  assert.ok(world.roofObstacles.some(o=>Math.abs(o.x-q.x)<1e-6&&Math.abs(o.z-q.z)<1e-6&&Math.abs(o.top-q.top)<1e-6&&o.w===q.w&&o.d===q.d),'in the roof list as drawn');
  for(const name of ['BAKERY','RUA DO SOL','FISH MARKET']){const s=world.buildings.find(o=>(o.name??o.label)===name);if(b===s)assert.ok(q.floor>s.height+1||q.z+q.d/2<s.z+.2||q.z-q.d/2>s.z+5.2,name+': the roof ramps\' run stays open');}
  if(/HIGH SCHOOL/.test(b.name??b.label))for(const s of [-1,1])for(const [w,z0,z1] of [[24.5,9,11],[12.5,9,11],[26.2,11,18],[14.2,11,18]])assert.ok(Math.abs(q.x-(135+s*w))-q.w/2>1.25||q.z+q.d/2<z0||q.z-q.d/2>z1,'the school stairs stay open: '+q.x+', '+q.z);}
 // drawn where it was planned (Coral Cay's roofs stand on a hill: a piece lifted twice floated 2 m over them)
 {const key=(x,y,z)=>Math.round(x*40)*4e9+Math.round(y*40)*2e5+Math.round(z*40),want=new Map();list.forEach((m,i)=>{const p=m.geometry.getAttribute('position');want.set(key(m.x+p.getX(0),m.y+p.getY(0),m.z+p.getZ(0)),i);});const v=new T3.Vector3();scene.updateMatrixWorld(true);
  scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!/chunk/.test(o.name))return;const p=o.geometry.getAttribute('position');for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);for(const e of [0,-.004,.004]){const k=key(v.x+e,v.y+e,v.z+e);if(want.has(k))want.delete(k);}}});
  assert.deepEqual([...want.values()].map(i=>[list[i].x,list[i].y,list[i].z]),[],'every piece is drawn at its planned height');}
 assert.ok(!world.obstacles.some(o=>rails.some(q=>Math.abs(o.x-q.x)<1e-6&&Math.abs(o.z-q.z)<1e-6&&o.w===q.w&&o.d===q.d)),'nothing new on the ground');
 // 3
 const T=L('lib/town/rooftopTravel.ts'),TL=L('lib/town/trainLayout.ts'),rt=T.createRooftopTravel([...world.buildings,...world.walkSurfaces],world.obstacles,{x:0,z:0},world.roofObstacles,(x,z)=>TL.trainWalkHeight(x,z),world.landingExclusions,world.canopies);
 const levels=new Map();for(const q of rails){const b=roofOf(q),k=(b.name??b.label)+' '+b.x+','+b.z;let l=levels.get(k);if(!l)levels.set(k,l={b,floors:new Set()});l.floors.add(q.floor);}
 for(const [k,{b,floors}] of levels){const free=new Map();for(let x=b.x-b.w/2+.25;x<b.x+b.w/2;x+=.5)for(let z=b.z-b.d/2+.25;z<b.z+b.d/2;z+=.5){if(!rt.canLand(x,z,Infinity))continue;const y=rt.surface(x,z,Infinity);for(const f of floors)if(Math.abs(y-f)<.45)free.set(f,(free.get(f)??0)+1);
   assert.ok(!rails.some(q=>Math.abs(x-q.x)<q.w/2&&Math.abs(z-q.z)<q.d/2&&y>q.floor-.4&&y<q.top-.05),k+': no landing inside a solid');}
  for(const f of floors)assert.ok((free.get(f)??0)>=12,`${k}: at least 3 m2 to land on at ${f} (${(free.get(f)??0)/4} m2)`);}
 console.log(`roof life passed: ${total} triangles (${near} near only), ${list.length} pieces, ${rails.length} solids on ${levels.size} roofs, ${JSON.stringify(cost)}`);
})().catch(e=>{console.error(e);process.exit(1);});

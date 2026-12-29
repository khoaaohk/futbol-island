// Roof life (Dec 28 2026, lib/town/roofLife.ts, comic look only):
//  1. the pieces: finite, one tint a corner, paint flat on the deck (under 13 cm), a bounded cost for the whole island;
//  2. on the built island: every solid stands inside its own roof, on its floor, out of the roof ramps' run and the school's stair
//     landings; it is in the roof list with the size that is drawn; no ground collider is added;
//  3. every furnished level can still be landed on, and a landing never ends inside a solid;
//  4. the mural stays on its wall, under the line of the steps, and says one short, correct thing;
//  5. The Corner Flag's roof holds a corner kick; nobody lands on a string of flags over a street (they fell through it): the landing is beside it.
const assert=require('node:assert/strict'),path=require('node:path');const base=path.join(__dirname,'..'),PI2=Math.PI*2;
(async()=>{const {loadIslandWorld}=require('../scripts/island-world-load.cjs');const r=await loadIslandWorld(base,{search:'?look=comic'});const {world,scene,T:T3}=r,L=r.L??r.load;
 const R=L('lib/town/roofLife.ts');const rails=[],list=[];const cost=R.buildRoofLife({rails,put:(geometry,c,x,y,z)=>{const m={geometry,x,y,z,userData:{}};list.push(m);return m;}});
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
 // 4
 const mural=list[list.length-1],P=mural.geometry.getAttribute('position');assert.equal(mural.z,181);for(let i=0;i<P.count;i++){const x=mural.x+P.getX(i),y=P.getY(i),z=P.getZ(i);assert.ok(z>=.02&&z<.12,'flat on the wall');assert.ok(x>=53&&x<=73&&y>=.4,'on the wall');
  const step=x<57?10.23:10.23*(41-Math.min(40,Math.floor((x-57)/.4)+1))/41;assert.ok(y<=step+.001,`under the steps at ${x.toFixed(2)}, ${y.toFixed(2)}`);}
 assert.equal(R.MURAL_WORDS,'LOOK UP, THEN PASS');
 // 5
 {const cafe=world.buildings.find(b=>(b.name??b.label)==='THE CORNER');assert.ok(cafe,'The Corner Flag café');const up=rails.filter(q=>Math.abs(q.x-cafe.x)<cafe.w/2&&Math.abs(q.z-cafe.z)<cafe.d/2&&q.floor>cafe.height+1),flags=up.filter(q=>q.w<.3&&q.d<.3&&q.top-q.floor>1.4);
  assert.equal(flags.length,2,'a flag at each end of the goal line');assert.ok(Math.abs(flags[0].z-flags[1].z)>8&&Math.abs(flags[0].x-flags[1].x)<.01,'on one line');}
 {const S=L('lib/town/comicStreetBunting.ts');let lines=0,points=0,beside=0,strips=0;for(const l of Object.values(S.STREET_BUNTING).flat()){lines++;const h=Math.hypot(l.b[0]-l.a[0],l.b[2]-l.a[2]),mine=S.buntingStrips(l);strips+=mine.length;
   for(const n of mine){assert.ok(Math.min(n[2],n[3])<.9,'a strip is never a floor');const o=world.roofObstacles.find(o=>Math.abs(o.x-l.a[0]-n[0])<1e-6&&Math.abs(o.z-l.a[2]-n[1])<1e-6);assert.ok(o&&o.noLanding&&o.floor===0&&o.top===0,'in the roof list, no wall for a roof jump');}
   for(let s=1.2;s<h-1.2;s+=.2){const p=S.buntingPoint(l,s/h),x=l.a[0]+p[0],z=l.a[2]+p[2];points++;assert.ok(!rt.canLand(x,z,Infinity),`a landing falls through the flags at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    let near=false;for(let r=1.2;r<=3&&!near;r+=.6)for(let k=0;k<16&&!near;k++)near=rt.canLand(x+Math.cos(k*PI2/16)*r,z+Math.sin(k*PI2/16)*r,Infinity);if(near)beside++;}}
  assert.ok(lines>=20&&points>1000,`${lines} lines, ${points} points`);assert.ok(beside>.9*points,`a place to land within 3 m of ${beside} of ${points} points`);console.log(`flags over the streets: ${lines} lines, ${strips} strips, no landing at ${points} points along the cords, ${beside} with room within 3 m`);}
 console.log(`roof life passed: ${total} triangles (${near} near only), ${list.length} pieces, ${rails.length} solids on ${levels.size} roofs, ${JSON.stringify(cost)}`);
})().catch(e=>{console.error(e);process.exit(1);});

// The strings of flags over the streets (lib/town/comicStreetBunting.ts, Dec 29 2026). The roof code took a 3 cm cord for a floor: a player who came down on it was
// told to land there and fell through (Bakery Row at -16.7, -15.9: tests/roof-landing.cjs with LOOK=comic). Now nobody is sent to land on a cord, and there is room beside it.
const assert=require('node:assert/strict'),path=require('node:path'),base=path.join(__dirname,'..');
(async()=>{const {world,L,obstacles}=await require('../scripts/island-world-load.cjs').loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),{createRooftopTravel}=L('lib/town/rooftopTravel.ts'),S=L('lib/town/comicStreetBunting.ts');
 const rt=createRooftopTravel([...world.buildings,...world.walkSurfaces],obstacles,{x:0,z:0},world.roofObstacles,()=>0,world.landingExclusions,world.canopies);
 let lines=0,points=0,beside=0,strips=0;for(const l of Object.values(S.STREET_BUNTING).flat()){lines++;const h=Math.hypot(l.b[0]-l.a[0],l.b[2]-l.a[2]),mine=S.buntingStrips(l);strips+=mine.length;
  for(const n of mine){assert.ok(Math.min(n[2],n[3])<.9,'a strip is never a floor');const o=world.roofObstacles.find(o=>Math.abs(o.x-l.a[0]-n[0])<1e-6&&Math.abs(o.z-l.a[2]-n[1])<1e-6);assert.ok(o&&o.noLanding&&o.floor===0&&o.top===0,'in the roof list, no wall for a roof jump');}
  for(let s=1.2;s<h-1.2;s+=.2){const p=S.buntingPoint(l,s/h),x=l.a[0]+p[0],z=l.a[2]+p[2];points++;assert.ok(!rt.canLand(x,z,Infinity),`a landing falls through the flags at ${x.toFixed(2)}, ${z.toFixed(2)}`);
   let near=false;for(let r=1.2;r<=3&&!near;r+=.6)for(let k=0;k<16&&!near;k++)near=rt.canLand(x+Math.cos(k*Math.PI/8)*r,z+Math.sin(k*Math.PI/8)*r,Infinity);if(near)beside++;}}
 assert.ok(lines>=20&&points>1000,`${lines} lines, ${points} points`);assert.ok(beside>.9*points,`a place to land within 3 m of ${beside} of ${points} points`);
 console.log(`bunting landing passed: ${lines} lines over the streets, ${strips} strips, no landing at ${points} points along the cords, ${beside} with room within 3 m`);
})().catch(e=>{console.error(e);process.exit(1);});

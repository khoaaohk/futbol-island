// Life on the lawns (lib/town/lawnLife.ts, Dec 28 2026), measured in the island players get (comic look, new stadium):
//  1. it is there: palms, trees, beds, stones to the doors, within its cost;
//  2. nothing new stands on a road (the stadium's link roads too), a path, the promenade's deck, a square or a pitch, nor in the run-off behind a goal;
//  3. no way through closes: what is solid has free ground all round it (GAP), or touches its own group;
//  4. every front door keeps its step free, and the plants stand on the grass, not in the air.
const assert=require('node:assert/strict'),path=require('node:path'),base=path.resolve(__dirname,'..');
(async()=>{const r=await require('../scripts/island-world-load.cjs').loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),{scene,world}=r,L=r.L??r.load;let life,solids;scene.traverse(o=>{if(o.userData?.lawnLife){life=o.userData.lawnLife;solids=o.userData.lawnSolids;}});
 assert.ok(life,'the lawns are planted');const {VENUES}=L('lib/town/venues.ts'),{GAP}=L('lib/town/lawnLife.ts'),{HEROES,HERO_APART}=L('lib/town/lawnLife.ts'),n={};for(const p of life.plan)n[p.k]=(n[p.k]??0)+1;
 for(const [k,min,max] of [['palms',14,23],['tree',14,50],['bed',50,84],['stones',18,60],['door',25,120]])assert.ok(n[k]>=min&&n[k]<=max,`${k}: ${n[k]}`);
 assert.deepEqual(Object.keys(n).sort(),['bed','door','palms','stones','tree'],'nothing else is planted (loose tufts along the paving stood khaki beside the lawn, left out Dec 29 2026)');
 const tris=['palms','tree','bed','stones','door'].reduce((s,k)=>s+life[k],0);assert.ok(tris<62000,`${tris} triangles (palms' own fronds and trunks apart)`);assert.equal(life.near,9*(3*(n.palms+n.tree)+4*n.bed),'every single flower (9 triangles; three at a group, four at a bed) is near only');
 {const big=life.plan.filter(p=>p.hero);assert.ok(big.length>=5&&big.length<=HEROES,`${big.length} crafted trees`);for(const a of big){assert.equal(a.k,'tree');for(const b of big)assert.ok(a===b||Math.hypot(a.x-b.x,a.z-b.z)>=HERO_APART,'one a neighbourhood');}}
 assert.ok(life.tree<330*n.tree+140*2*n.tree,`the other trees are the streets' own (${life.tree} triangles in ${n.tree} groups)`);
 // 2
 const dist=(o,x,z)=>Math.hypot(Math.max(0,Math.abs(x-o.x)-(o.w??0)/2),Math.max(0,Math.abs(z-o.z)-(o.d??0)/2)),paved=[{kind:'promenade deck',...L('lib/town/eastCoast.ts').EAST_DECK},...world.roads,...world.surfaceAreas.filter(a=>a.kind!=='garden'&&a.kind!=='grass'),...L('lib/town/stadium2/roadLink.ts').RL_PIECES.map(({id,poly})=>{const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]),x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,d=Math.max(...zs)-z;return {kind:'link road '+id,x:x+w/2,z:z+d/2,w,d};})],pitches=VENUES.filter(v=>!((v.elevation??0)>0));
 for(const p of life.plan){const pts=p.k==='stones'?p.pts:[[p.x,p.z]],m=p.k==='stones'?.2:p.k==='door'?.3:1.6;for(const [x,z] of pts){for(const a of paved)assert.ok(dist(a,x,z)>=m,`${p.k} at ${x},${z} stands on a ${a.kind??'road'}`);
   for(const v of pitches){assert.ok(dist({x:v.x,z:v.z,w:v.width+6,d:v.length+6},x,z)>=1,`${p.k} at ${x},${z} on the pitch ${v.id}`);assert.ok(!(Math.abs(x-v.x)<v.goalWidth/2+3&&Math.abs(z-v.z)<v.length/2+7),`${p.k} at ${x},${z} behind a goal of ${v.id}`);}}}
 // 3
 assert.ok(solids.length>60,`${solids.length} solid plants`);const own=new Set(solids),gap=(a,b)=>Math.hypot(Math.max(0,Math.abs(a.x-b.x)-(a.w+b.w)/2),Math.max(0,Math.abs(a.z-b.z)-(a.d+b.d)/2));
 const tight=[];for(const s of solids){for(const b of world.buildings)if(gap(s,b)<GAP)tight.push(['wall',s.x,s.z,b.name??b.label]);for(const o of world.obstacles){if(o===s||(o.floor??0)>2.2)continue;const g=gap(s,o);if(own.has(o)?g>.35&&g<.85&&Math.hypot(s.x-o.x,s.z-o.z)>4:g<GAP)tight.push([own.has(o)?'two groups':'prop',s.x,s.z,o.x,o.z,g].map(v=>typeof v==='number'?+v.toFixed(2):v).join(' '));}}
 assert.deepEqual(tight.slice(0,12),[],`${tight.length} solid plants leave too little room to pass`);
 // 4
 for(const b of world.buildings){const door={x:b.x-b.w*.26,z:b.z+b.d/2+.8,w:1.5,d:1.5};for(const s of solids)assert.ok(gap(door,s)>.4,`a plant in the way of the door of ${b.name??b.label}`);}
 assert.ok(!life.plan.some(p=>p.x<-75.5),'the stadium\'s grounds keep their own planting');
 console.log(`PASS lawn life: ${JSON.stringify(n)}, ${tris} triangles + ${n.palms*2}-${n.palms*3} palms (${life.near} near only) in ${life.pieces} pieces, ${solids.length} solid`);
})().catch(e=>{console.error(e);process.exit(1);});

// Comic look trees (lib/town/comicTrees.ts, Nov 28 2026): every non-palm tree, bush, pine and hedge swell comes from one builder.
// Checks: each species builds (finite, flat-shaded foliage type, a colour per vertex, three tones, deterministic, in its triangle
// budget, near and low tier); a street / a park mixes species; the comic island builds the SAME trees in the same places as the
// shipped island (counts, tree assets, every collider identical to the comic island with the kit off, `&dev_ctrees=0`); the island's
// tree triangles do not go up (average a tree and total); the shipped look never touches the kit.   usage: node tests/comic-trees.cjs
const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const load=async search=>{const w=await loadIslandWorld(base,{search}),B=w.L('lib/town/broadleafTrees.ts');return {...w,B,stats:JSON.parse(JSON.stringify(B.TREE_STATS))};};
 const comic=await load('?look=comic'),K=comic.L('lib/town/comicTrees.ts'),T=comic.T;
 assert.ok(comic.B.comicTreeKit(),'comic look: the kit is installed');
 // 1. the kit
 const SPECIES=['shade','tall','blossom','fruit','street'],spots=[[3,7],[-41,12.5],[88,-73],[-190,81],[612,104],[120.5,-9]],table=[];
 const check=(name,g,shade,tris,max)=>{const P=g.getAttribute('position');assert.equal(shade.length,P.count*3,name+': a colour per vertex');assert.equal(P.count/3,tris,name+': non-indexed');
  assert.ok(!g.index&&g.getAttribute('normal')&&!g.getAttribute('uv'),name+': flat normals, no uv');assert.match(g.type,/Icosahedron/,name+': foliage to the landing code');
  for(const v of P.array)assert.ok(Number.isFinite(v),name+': finite');for(const v of shade)assert.ok(v>=0&&v<1.6,name+': colour in range');assert.ok(tris<=max,`${name}: ${tris} triangles > ${max}`);};
 for(const sp of SPECIES){const near=[],low=[];
  for(const [x,z] of spots){const t=K.comicTree(x,z,1,{species:sp}),l=K.comicTree(x,z,1,{species:sp,low:true}),again=K.comicTree(x,z,1,{species:sp});
   check(sp,t.leaves,t.shade,t.leaves.getAttribute('position').count/3,150);check(sp+' low',l.leaves,l.shade,l.leaves.getAttribute('position').count/3,64);
   assert.ok(t.triangles<=175,`${sp}: ${t.triangles} triangles`);assert.ok(l.triangles<=72,`${sp} low: ${l.triangles} (shipped low tier 72)`);near.push(t.triangles);low.push(l.triangles);
   assert.deepEqual(Array.from(t.leaves.getAttribute('position').array.slice(0,90)),Array.from(again.leaves.getAttribute('position').array.slice(0,90)),sp+': the same tree at the same spot');
   assert.equal(t.paint,'#ffffff');assert.equal(t.species,sp);assert.ok(t.lobes.length>=3&&t.lobes.length<=4,sp+': 3 or 4 clusters');assert.ok(t.top>2.6&&t.top<8.2,`${sp}: top ${t.top}`);assert.ok(t.reach>1&&t.reach<4.2,`${sp}: reach ${t.reach}`);
   assert.ok(t.bark.getAttribute('position').count/3>=26,sp+': a bent trunk and boughs');
   const tones=new Set();for(let i=0;i<t.shade.length;i+=9)tones.add(Math.round(t.shade[i+1]*8));assert.ok(tones.size>=3,sp+': three tones');
   {const P=t.bark.getAttribute('position');let r=0;for(let i=0;i<P.count;i++)if(P.getY(i)<.05)r=Math.max(r,Math.hypot(P.getX(i),P.getZ(i)));assert.ok(r<.45,`${sp}: the trunk's foot stays in its collider's place (${r.toFixed(2)})`);}}
  const hero=[3,7,11,19].map(s=>K.heroTree(s,5,sp));for(const h of hero){assert.equal(h.tint.length,h.positions.length);assert.ok(h.triangles<=600,`${sp} hero: ${h.triangles}`);}
  table.push(`${sp}: near ${Math.min(...near)}-${Math.max(...near)}, low ${Math.min(...low)}-${Math.max(...low)}, crafted ${Math.min(...hero.map(h=>h.triangles))}-${Math.max(...hero.map(h=>h.triangles))}`);}
 {const p=K.comicPine(5,9,1),l=K.comicPine(5,9,1,{low:true});check('pine',p.leaves,p.shade,p.triangles,72);check('pine low',l.leaves,l.shade,l.triangles,24);assert.ok(p.top>5.5&&p.top<8.5,'pine: the shipped envelope');table.push(`conifer: near ${p.triangles}, low ${l.triangles}`);
  const b=K.comicBush(5,9,.95),s=K.comicBush(5,9,1,{soft:true}),bl=K.comicBush(5,9,1,{soft:true,low:true});check('bush',b.leaves,b.shade,b.triangles,60);check('bush soft',s.leaves,s.shade,s.triangles,72);check('bush low',bl.leaves,bl.shade,bl.triangles,60);table.push(`bush: ${b.triangles} (soft ${s.triangles})`);
  const h=K.comicHedgeClump(4);assert.equal(h.getAttribute('position').count/3,6,'hedge swell: 6 triangles, as shipped');
  const lobe=K.comicLobe(1.5,3,7);check('orchard lobe',lobe,lobe.userData.leafShade,28,28);lobe.computeBoundingSphere();assert.ok(lobe.boundingSphere.radius<1.5*1.45,'orchard lobe: follows the fruit rig ball');table.push('orchard lobe: 20 / 28, hedge swell: 6');}
 // 2. species mix by position
 for(const ctx of ['street','park','summit']){const n={};for(let i=0;i<200;i++){const sp=K.speciesAt(i*7.3-300,i*3.1+(i%7)*11,ctx);n[sp]=(n[sp]||0)+1;}
  assert.ok(Object.keys(n).length>=3,ctx+': at least three species');assert.ok(Math.max(...Object.values(n))<=120,ctx+': no species above 60 %');}
 assert.equal(K.speciesAt(10,20,'street'),K.speciesAt(10,20,'street'));
 // 3. the island: the same trees in the same places, colliders untouched, triangles not up
 const off=await load('?look=comic&dev_ctrees=0'),ship=await load('');
 assert.equal(ship.B.comicTreeKit(),null,'shipped look: no kit');assert.equal(off.B.comicTreeKit(),null,'&dev_ctrees=0: no kit');
 assert.ok(!Object.keys(ship.stats.species).some(k=>k.startsWith('comic-')),'shipped look: shipped shapes only');
 const C=comic.stats,S=ship.stats,O=off.stats;
 for(const k of ['trees','bushes','pines','hedgeClumps']){assert.equal(C[k],O[k],k+': same count with and without the kit');assert.equal(C[k],S[k],k+': same count as the shipped island');}
 // the lawns' own trees stand in the comic look only and are counted apart: as many with the kit as without, none in the shipped look, and none dearer than a shipped tree
 assert.ok(C.lawnTrees>=20&&C.lawnTrees===O.lawnTrees&&!S.lawnTrees,`the lawns' trees: ${C.lawnTrees} with the kit, ${O.lawnTrees} without, ${S.lawnTrees} in the shipped look`);assert.ok(C.lawnTreeTriangles/C.lawnTrees<=S.treeTriangles/S.trees,'a lawn tree costs no more than a shipped one');
 assert.ok(Object.keys(C.species).length>=5,'all five species grow on the island: '+JSON.stringify(C.species));
 // The lawns' own palms, trees and beds (lawnLife.ts, Dec 28 2026) look for free ground between everything that is drawn, so a bush of
 // another shape may move one of them a step: tests/lawn-life.cjs checks those. Every other collider must be the same.
 const lawnOwn=w=>{let own=[];w.scene.traverse(o=>{if(o.userData?.lawnSolids)own=o.userData.lawnSolids;});return own;},ours=w=>{const own=lawnOwn(w);assert.ok(own.length>60&&own.every(o=>w.obstacles.includes(o)),'the lawns\' colliders are the world\'s own');const s=new Set(own);return JSON.stringify(w.obstacles.filter(o=>!s.has(o)));};
 assert.equal(ours(comic),ours(off),'every collider identical with the kit on and off');
 const planted=(w,kind)=>{const own=new Set(lawnOwn(w).map(o=>o.x+','+o.z));return (w.world.assets||[]).filter(a=>kind.test(a.kind)&&!own.has(a.x+','+a.z));}/* without the lawns' own, see above */,trees=w=>planted(w,/tree|planter|bush/).map(a=>[a.kind,a.x,a.z,a.w,a.d]);
 assert.ok(planted(comic,/tree|planter|bush/).length>=planted(ship,/tree|planter|bush/).length-24,'only the lawns\' own trees are left out');
 assert.equal(JSON.stringify(trees(comic)),JSON.stringify(trees(off)),'tree / planter assets: same place and collider size');
 {const key=a=>a.slice(0,5).join(','),only=w=>trees(w).filter(a=>a[0]==='tree'),comicSet=new Set(only(comic).map(key));let missing=0;for(const a of only(ship))if(!comicSet.has(key(a)))missing++;
  assert.ok(missing<=24,`the shipped trees keep their place and collider size in the comic look (${missing} differ: the comic dressers, kit on or off, replace about twenty with their own kits)`);}
 {const a=w=>planted(w,/^tree$/),ca=a(comic),oa=a(off);let dh=0;for(let i=0;i<ca.length;i++)if(Number.isFinite(ca[i].canopyHeight)&&Number.isFinite(oa[i].canopyHeight))dh=Math.max(dh,Math.abs(ca[i].canopyHeight-oa[i].canopyHeight)/Math.max(1,oa[i].canopyHeight));assert.ok(dh<.5,`height class kept (largest canopy height change ${(dh*100).toFixed(0)} %)`);}
 const avg=s=>s.treeTriangles/s.trees,total=s=>s.treeTriangles+s.bushTriangles+s.pineTriangles+s.hedgeTriangles;
 assert.ok(avg(C)<=avg(S),`a tree costs no more on average: ${avg(C).toFixed(0)} vs ${avg(S).toFixed(0)}`);assert.ok(C.bushTriangles<=S.bushTriangles&&C.pineTriangles<=S.pineTriangles&&C.hedgeTriangles<=S.hedgeTriangles);assert.ok(total(C)<=total(S));
 console.log('comic trees: ok\n '+table.join('\n '));
 console.log(` island (builders in broadleafTrees.ts): trees ${S.trees} x ${avg(S).toFixed(0)} = ${S.treeTriangles} -> ${avg(C).toFixed(0)} = ${C.treeTriangles}; bushes ${S.bushes}: ${S.bushTriangles} -> ${C.bushTriangles}; pines ${S.pines}: ${S.pineTriangles} -> ${C.pineTriangles}; hedge swells ${S.hedgeTriangles} -> ${C.hedgeTriangles}; total ${total(S)} -> ${total(C)}`);
 console.log(` the lawns' own trees: ${C.lawnTrees} x ${(C.lawnTreeTriangles/C.lawnTrees).toFixed(0)}`);console.log(' species on the island: '+JSON.stringify(C.species));
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});

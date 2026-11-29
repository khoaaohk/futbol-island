// Comic look hover / tap highlight (lib/graphics/comicHighlight.ts, Nov 28 2026).   usage: node tests/comic-hover.cjs
// 1. Shape: each roof type's part becomes the right silhouette (flat top, gable ridge end to end, hip ridge shortened, mansard's
//    inset deck, lean's high back edge, spire's apex); hull faces close (every edge shared by two faces).
// 2. The facade kit's buildings that are hover targets (the Arcade, Player Development) get their own massing (mansard / hip attic on
//    the shell), read from the island built with ?look=comic; the station's hip roof and the café's gable come with their kinds.
// 3. Lazy: createBuildingGlow under the comic look adds NOTHING to its root until the first hover; then one group, two meshes (2 draw
//    calls), triangles in the hundreds; hidden again once faded.
// 4. The shipped look (no ?look=comic): createBuildingGlow builds the green outline exactly as before (eagerly: edge outline, halo,
//    rising wash), never a comic mesh.
const assert=require('node:assert/strict'),path=require('node:path');
const base=path.resolve(__dirname,'..');
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const comic=await loadIslandWorld(base,{search:'?look=comic'});
 const T=comic.T,H=comic.L('lib/graphics/comicHighlight.ts');
 const rect=(w,d)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
 const geo=parts=>{const g=H.buildHighlightGeometry(parts),p=g.outline.getAttribute('position'),n=p.count/2,ys=[];for(let i=0;i<n;i++)ys.push([p.getX(i),p.getY(i),p.getZ(i)]);return {g,v:ys};};
 const tops=(v,y)=>v.filter(q=>Math.abs(q[1]-y)<1e-4);
 ok('roof types follow their massing',()=>{
  const P=(roof,ridge)=>({poly:rect(8,6),y0:0,eave:5,top:7,roof,ridge});
  {const t=tops(geo([{...P('flat'),eave:7}]).v,7);assert.equal(t.length,4,'flat: the four roof corners');}
  {const t=tops(geo([P('gable','x')]).v,7);assert.equal(t.length,2,'gable: two ridge ends');assert.deepEqual(t.map(q=>q[0]).sort((a,b)=>a-b),[-4,4],'gable ridge end to end along x');assert(t.every(q=>Math.abs(q[2])<1e-6));
   assert.equal(tops(geo([P('gable','x')]).v,5).length,4,'gable: four eave corners');}
  {const t=tops(geo([P('gable','z')]).v,7);assert.deepEqual(t.map(q=>q[2]).sort((a,b)=>a-b),[-3,3],'gable z: ridge along z');}
  {const t=tops(geo([P('hip','x')]).v,7);assert.equal(t.length,2);assert.deepEqual(t.map(q=>+q[0].toFixed(3)).sort((a,b)=>a-b),[-1,1],'hip: ridge shortened by half the depth each end');}
  {const t=tops(geo([P('mansard')]).v,7);assert.equal(t.length,4,'mansard: an inset deck');assert(t.every(q=>Math.abs(q[0])<4*.6&&Math.abs(q[2])<3*.6));}
  {const t=tops(geo([P('lean')]).v,7);assert.equal(t.length,2);assert(t.every(q=>q[2]===-3),'lean: high at the back (falls toward +z)');}
  {const t=tops(geo([P('spire')]).v,7);assert.equal(t.length,1,'spire: one apex');assert.deepEqual(t[0],[0,7,0]);}
  {const t=tops(geo([P('barrel','z')]).v,7);assert.equal(t.length,4,'barrel: a top inset across the ridge');assert.deepEqual([...new Set(t.map(q=>q[2]))].sort((a,b)=>a-b),[-3,3],'barrel: upright ends (full length)');assert(t.every(q=>Math.abs(q[0])<4*.7));}
 });
 ok('hull is closed (every edge in two faces) and its normals point out',()=>{
  for(const roof of ['flat','gable','hip','mansard','lean','spire','barrel']){const p={poly:H.rectPoly(0,0,9,7,1.2),y0:0,eave:4,top:roof==='flat'?4:6,roof};
   const g=H.buildHighlightGeometry([p]).outline,idx=g.index.array,n=g.getAttribute('position').count/2,edges=new Map();
   for(let i=0;i<idx.length/2;i+=3)for(let k=0;k<3;k++){const a=idx[i+k],b=idx[i+(k+1)%3];edges.set(a+','+b,(edges.get(a+','+b)||0)+1);}
   for(const [key] of edges){const [a,b]=key.split(',');assert(edges.has(b+','+a),roof+': edge '+key+' has no twin (open or mis-wound)');}
   const pos=g.getAttribute('position'),N=g.getAttribute('aN');for(let i=0;i<n;i++){const v=new T.Vector3(pos.getX(i),pos.getY(i)-(p.top/2),pos.getZ(i)),m=new T.Vector3(N.getX(i),N.getY(i),N.getZ(i));assert(v.dot(m)>0,roof+': normal points in');}}
 });
 ok('the Arcade and Player Development follow the facade kit',()=>{
  for(const [label,roof] of [['ARCADE','mansard'],['PLAYER DEVELOPMENT','hip']]){const f=H.HI_SHAPES.get(label);assert(f,label+' registered');const parts=f();
   assert(parts.length>=2,label+': shell plus its attic');assert(parts.some(p=>p.roof===roof),label+': its '+roof+' attic');
   const b=comic.world.buildings.find(q=>q.name===label),top=Math.max(...parts.map(p=>p.top));assert(top>b.height+.5,label+': the outline rises over the old box ('+top.toFixed(1)+' > '+b.height+')');
   const xs=parts[0].poly.map(q=>q[0]);assert(Math.abs((Math.min(...xs)+Math.max(...xs))/2-b.x)<.01,label+': on its shell');}
 });
 const G=comic.L('lib/graphics/buildingGlow.ts');
 ok('comic: nothing built until the first hover; then 2 meshes, triangles in the hundreds',()=>{
  const cases=[['arcade',14,12,6.2,new T.Vector3(103,0,-59)],['station',8,4.6,3.2],['cafe',10,7,3.9],['train',3,20,3.6],['ferry',8.3,17.3,4.8],['museum',30,9,5],['shop',16,14,7],['vending',4.6,2.9,1.66],['cabinet',1.9,1.35,3.1]];
  const tris=[];for(const [kind,w,d,h,at] of cases){const scene=new T.Scene(),root=new T.Group();if(at)root.position.copy(at);scene.add(root);const glow=G.createBuildingGlow(root,w,d,h,kind);
   assert.equal(root.children.length,0,kind+': no highlight object before a hover');glow.update(false,.016,false);assert.equal(root.children.length,0,kind+': still nothing when not hovered');assert.equal(glow.built,false);
   glow.update(true,.016,false);const meshes=[];root.traverse(o=>{if(o.isMesh)meshes.push(o);});assert.equal(meshes.length,2,kind+': two draw calls');
   assert(meshes.every(m=>m.material.depthWrite===false&&m.material.blendSrcAlpha===T.ZeroFactor&&m.material.blendDstAlpha===T.OneFactor),kind+': no depth writes, the target alpha (ink ground marker) kept');
   assert(glow.tris>20&&glow.tris<1600,kind+': '+glow.tris+' triangles');tris.push(kind+' '+glow.tris);assert(root.children[0].visible,kind+': shown');
   if(kind==='station'||kind==='cafe'){assert(glow.top.y>h+1,kind+': the roof rises over the walls');}
   for(let i=0;i<60;i++)glow.update(false,.05,false);assert.equal(root.children[0].visible,false,kind+': hidden once faded');
   glow.update(true,.016,true,'locked');glow.update(true,.016,true,'enter');glow.dispose();assert.equal(root.children.length,0,kind+': disposed');}
  console.log('     triangles while shown: '+tris.join(', '));
 });
 ok('arcade: the highlight stands on the kit massing, top over the old 6.2 m box',()=>{const root=new T.Group();root.position.set(103,0,-59);const glow=G.createBuildingGlow(root,14,12,6.2,'arcade');glow.update(true,.016,false);assert(glow.top.y>7,'top '+glow.top.y.toFixed(2));glow.dispose();});
 ok('comic character / NPC selection: light rim over an ink edge, a double ground ring, no orbit arcs',()=>{const C=comic.L('lib/graphics/characterGlow.ts'),root=new T.Group();root.add(new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()));
  const glow=C.createCharacterGlow(root,{comic:true});glow.update(true,1/30,false);const ring=root.getObjectByName('selection-ring');assert(ring&&ring.visible,'the ground ring');
  const arcs=[];root.traverse(o=>{if(o.name==='selection-orbit')arcs.push(o);});assert(arcs.length&&arcs.every(a=>!a.visible),'no orbit arcs');
  const shells=[];root.traverse(o=>{if(o.name==='character-selection-glow')shells.push(o);});assert(shells.every(m=>m.material.blendDstAlpha===T.OneFactor),'the target alpha kept');glow.dispose();
  const r2=new T.Group();r2.add(new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()));const g2=C.createCharacterGlow(r2);g2.update(true,1/30,false);assert(!r2.getObjectByName('selection-ring'),'without the flag: the shipped glow (no ring)');g2.dispose();});
 // the shipped look: a fresh sandbox without the flag
 const plain=await loadIslandWorld(base,{search:''});
 ok('shipped look: the green outline exactly as before',()=>{const P=plain.L('lib/graphics/buildingGlow.ts'),T2=plain.T,root=new T2.Group();const glow=P.createBuildingGlow(root,14,12,6.2,'arcade');
  const names=[];root.traverse(o=>{if(o.isMesh)names.push(o.name);});assert.deepEqual(names.sort(),['building-edge-halo','building-edge-outline','building-rising-glow'],'built eagerly, three meshes');
  assert.equal(glow.built,undefined,'not the comic highlight');assert.equal(plain.L('lib/graphics/comicHighlight.ts').HI_SHAPES.size,0,'no comic silhouettes registered');glow.dispose();});
 ok('small things (owner Nov 29): an edge-only outline that hugs them and a ring sized to them, never the inverted hull slab',()=>{
  const box=H.boxPart({w:2.3,h:3.65,d:1.4,x:0,y:1.825,z:0}),big=H.buildHighlightGeometry([box]),small=H.buildHighlightGeometry([box],true);
  assert(small.outline.getAttribute('aOther')&&!small.outline.getAttribute('aN'),'edge quads, not the hull shell');
  assert.equal(small.outline.getIndex().count/6,12*2,'one quad per box edge and layer');
  const ringR=g=>{const p=g.marks.getAttribute('position'),k=g.marks.getAttribute('aKind');let r=0;for(let i=0;i<p.count;i++)if(k.getX(i)===1)r=Math.max(r,Math.abs(p.getX(i))-1.15);return r;};
  assert(ringR(small)<=.75&&ringR(big)>1,'ring hugs the stall ('+ringR(small).toFixed(2)+' m) where a building keeps its wide ring');
  const B=comic.L('lib/graphics/buildingGlow.ts'),root=new T.Group();const g=B.createBuildingGlow(root,1.2,.7,2.9,'vending');g.update(true,1/30,false);let ok=false;root.traverse(o=>{if(o.name==='comic-highlight-outline'&&o.geometry.getAttribute('aOther'))ok=true;});assert(ok,'vending / cabinet kinds use it');g.dispose();
  const r2=new T.Group(),g2=B.createBuildingGlow(r2,14,12,6.2,'arcade');g2.update(true,1/30,false);let shell=false;r2.traverse(o=>{if(o.name==='comic-highlight-outline'&&o.geometry.getAttribute('aN'))shell=true;});assert(shell,'buildings keep the designed shell');g2.dispose();});
 console.log(failed?failed+' failed':'all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});

// A lesson draws only the watched pitch on its own lawn tile, in BOTH looks (Nov 28 2026; owner in the 11v11 lesson: "the entire
// island is showing when it should only be the field. whales are showing through", then "yes keep it simple only the field and not
// island", and the leak fix applies to the shipped look too). Was tests/comic-lesson-isolation.cjs (comic look only, pitch + 24 m,
// island ground kept). Run: node --max-old-space-size=6144 tests/lesson-isolation.cjs   (runs the comic world here, then the shipped
// world in a child process: the look flag is read once per process.)
// 1. Rule (lib/graphics/lessonIsolation.ts) on a synthetic scene: far things, a straddling road (mostly outside: skipped), a
//    straddling bench (mostly inside: kept), an island-wide ground batch, the lesson's own instanced players, the sky dome, a raised
//    pitch's floor; render-time only, the surround shown for lesson renders only, nothing leaks after exit.
// 2. The real world of each look (buildTown + fields) and the four lesson pitches: with ONLY the isolation applied (no
//    world.setVisible, no name list), what is drawn during a lesson render lies inside the surround region; the island ground
//    (land, lawn, sand) contributes no pixels; the pitch and its tile are drawn; after the render every visibility is as before.
// 3. Surround pins (lib/town/lessonSurround.ts): 3 m slab run-off + 8 m of lawn, rounded corners, skirt, shadow ring; shares the
//    lawn's / foundation's materials (no new program); invisible outside lessons.
// 4. Wiring pins: Town runs it in both looks, plans every lesson pitch with the tile, exits when the lesson ends.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const base=path.resolve(__dirname,'..');
const look=(process.argv.find(a=>a.startsWith('--look='))||'--look=comic').slice(7);
const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));
let failed=0;const ok=async(name,fn)=>{try{await fn();console.log(`ok   [${look}] ${name}`);}catch(e){failed++;console.log(`FAIL [${look}] ${name}\n  `+(e&&e.stack||e));}};
(async()=>{
const {T,L,scene}=await loadIslandWorld(base,{search:look==='comic'?'?look=comic':''});
const LI=L('lib/graphics/lessonIsolation.ts'),LS=L('lib/town/lessonSurround.ts');
const visibleMeshes=root=>{const out=[];root.updateWorldMatrix(true,true);
 root.traverse(o=>{if(!(o.isMesh||o.isPoints||o.isLine||o.isSprite))return;for(let p=o;p;p=p.parent)if(!p.visible)return;out.push(o);});return out;};

if(look==='comic'){
await ok('rule: far things and straddlers that are mostly outside go; the pitch, its players and mostly-inside pieces stay',()=>{
 const sc=new T.Scene(),geo=new T.BoxGeometry(2,2,2),mat=new T.MeshBasicMaterial();
 const add=(name,x,z,parent=sc,g=geo)=>{const m=new T.Mesh(g,mat);m.name=name;m.position.set(x,0,z);parent.add(m);return m;};
 const pitch=add('pitch',0,0),whale=add('whale',300,0),boat=add('boat',0,-400),sky=add('sky-dome',500,500);
 const group=new T.Group();group.name='cues';sc.add(group);const cueIn=add('cue-in',5,5,group),cueOut=add('cue-out',200,5,group);
 const ground=new T.Mesh(new T.PlaneGeometry(800,800).rotateX(-Math.PI/2),mat);ground.name='ground';sc.add(ground);
 const road=add('road',0,0,sc,new T.BoxGeometry(200,.1,6));// crosses the tile: 50 m of 200 inside
 const bench=add('bench',0,34,sc,new T.BoxGeometry(4,1,8));// straddles the 36 m edge by 2 m of 8
 const lamps=new T.InstancedMesh(geo,mat,10);lamps.name='lamps';for(let i=0;i<10;i++)lamps.setMatrixAt(i,new T.Matrix4().makeTranslation(i?-300+i*60:1,0,0));sc.add(lamps);
 const players=new T.InstancedMesh(geo,mat,4);players.name='players';for(let i=0;i<4;i++)players.setMatrixAt(i,new T.Matrix4().makeTranslation(i*4,0,i*3));sc.add(players);
 const beans=new T.InstancedMesh(geo,mat,12);beans.name='beans';beans.instanceMatrix.setUsage(T.DynamicDrawUsage);for(let i=0;i<12;i++)beans.setMatrixAt(i,new T.Matrix4().makeTranslation(i<2?i:-250+i*40,0,0));sc.add(beans);
 const batch=new T.Mesh(new T.PlaneGeometry(600,600).rotateX(-Math.PI/2),mat);batch.name='island-batch';sc.add(batch);
 const before=JSON.stringify(sc.children.map(o=>o.visible));
 const skip=LI.planLessonIsolation(sc,{x:0,z:0,width:30,length:50},new Set([pitch]));
 assert.deepEqual([...skip.map(o=>o.name)].sort(),['boat','cue-out','ground','island-batch','lamps','road','whale']);
 assert.equal(JSON.stringify(sc.children.map(o=>o.visible)),before,'planning never touches visibility');
 assert.ok(!skip.includes(sky)&&!skip.includes(players)&&!skip.includes(beans)&&!skip.includes(cueIn)&&!skip.includes(bench));
 // A raised pitch (the rooftop futsal court): what lies wholly below its floor goes too.
 const under=add('under-roof',0,0);under.position.y=-8;const roofSkip=LI.planLessonIsolation(sc,{x:0,z:0,width:30,length:50,floor:6},new Set([pitch]));
 assert.ok(roofSkip.includes(under)&&!roofSkip.includes(pitch)&&!roofSkip.includes(sky),'floor');
 assert.ok(!LI.planLessonIsolation(sc,{x:0,z:0,width:30,length:50},new Set([pitch])).includes(under),'no floor on a ground-level pitch');
});

await ok('rule: render-time only; the surround shows for lesson renders only; nothing leaks after (several lessons in a row)',()=>{
 const sc=new T.Scene(),geo=new T.BoxGeometry(1,1,1),mat=new T.MeshBasicMaterial(),far=new T.Mesh(geo,mat),near=new T.Mesh(geo,mat),tile=new T.Mesh(geo,mat);far.position.x=400;tile.visible=false;sc.add(far,near,tile);
 const seen=[];const renderer={render(s,c){seen.push([far.visible,near.visible,tile.visible]);}};const cam=new T.PerspectiveCamera();
 const iso=LI.createLessonIsolation(sc,renderer);
 for(let k=0;k<3;k++){iso.enter('9v9',{x:0,z:0,width:30,length:50},new Set([tile]),tile);renderer.render(sc,cam);assert.deepEqual(seen.pop(),[false,true,true]);assert.equal(far.visible,true,'restored after the render');assert.equal(tile.visible,false,'tile hidden again after the render');
  renderer.render(new T.Scene(),cam);assert.deepEqual(seen.pop(),[true,true,false],'other scenes untouched');
  iso.exit();renderer.render(sc,cam);assert.deepEqual(seen.pop(),[true,true,false],'after the lesson: island back, no tile');}
 far.visible=false;iso.enter('7v7',{x:0,z:0,width:30,length:50},new Set());renderer.render(sc,cam);assert.equal(far.visible,false,'a system\'s own hidden state is kept');
 iso.dispose();renderer.render(sc,cam);assert.deepEqual(seen.pop(),[false,true,false],'disposed: plain render');
});

await ok('surround pins: 3 m run-off + 8 m lawn, rounded tile, skirt, soft shadow ring',()=>{
 const S=LS.LESSON_SURROUND;assert.equal(S.runoff,3);assert.equal(S.grass,8);assert.equal(S.skirt,.6);assert.equal(S.shadow,6);assert.equal(S.shadowAlpha,.26);
 assert.equal(LI.LESSON_MARGIN_M,11,'the isolation region is the tile: slab run-off + lawn');
 assert.equal(JSON.stringify(LS.surroundHalf({width:60,length:100})),'{"hx":41,"hz":61}');
 const pts=LS.roundedRect(41,61,8);assert.equal(pts.length,4*(S.corner+1));for(const [x,z] of pts)assert.ok(Math.abs(x)<=41+1e-9&&Math.abs(z)<=61+1e-9);
});
}

const fields=L('lib/town/fields.ts').buildFormatFields(scene),venues=L('lib/town/venues.ts').VENUES;
// The lawn is one mesh in the shipped look and a Group of tile meshes ('interior-island-grass-tiles', comicTrim2('tiles')) in the comic look.
const [land,lawn,sand]=['curved-island-foundation','interior-island-grass','continuous-sandy-shore'].map(n=>fields.ground.find(o=>o.name===n||(n==='interior-island-grass'&&o.name==='interior-island-grass-tiles')));
const groundMeshes=g=>{const a=[];g.traverse(o=>{if(o.isMesh)a.push(o);});return a;};
const lawnMat=(lawn.isMesh?lawn:lawn.children[0]).material;
if(look==='comic')assert.ok(lawn.isGroup&&lawn.children.length>1&&lawn.children.every(c=>c.name==='interior-island-grass'&&c.material===lawnMat),'comic lawn = tiles sharing one material');
else assert.ok(lawn.isMesh,'shipped lawn = one mesh');
await ok('surround tiles: one per lesson pitch, invisible outside a lesson, on the lawn / foundation materials (no new program)',()=>{
 scene.updateMatrixWorld(true);assert.deepEqual([...fields.surrounds.keys()].sort(),['11v11','7v7','9v9','futsal']);
 for(const [id,g] of fields.surrounds){const v=venues.find(x=>x.id===id),lawnTile=g.getObjectByName('lesson-surround-lawn'),skirt=g.getObjectByName('lesson-surround-skirt'),shadow=g.getObjectByName('lesson-surround-shadow');
  assert.equal(g.visible,false,id+' tile hidden on the island');assert.equal(g.parent,scene);
  assert.equal(lawnTile.material,lawnMat,'shares the lawn material');assert.equal(skirt.material,land.material,'shares the foundation material');
  assert.ok(shadow.material.transparent&&!shadow.material.depthWrite);
  const b=new T.Box3().setFromObject(lawnTile),h=LS.surroundHalf(v);assert.ok(Math.abs(b.max.x-b.min.x-2*h.hx)<1e-3&&Math.abs(b.max.z-b.min.z-2*h.hz)<1e-3,id+' tile size');
  assert.ok(Math.abs(b.min.y-((v.elevation??0)+LS.LESSON_SURROUND.top))<1e-6&&b.min.y<(v.elevation??0)+.035,id+' tile top under the slab');}
});

for(const v of venues)await ok(`${look} world, ${v.id} lesson: only the pitch and its tile are drawn; ground gives no pixels; restored after`,()=>{
 const keep=new Set([...fields.roots.values(),...fields.surrounds.values()]),tile=fields.surrounds.get(v.id),area={x:v.x,z:v.z,width:v.width,length:v.length,floor:v.elevation??0};
 fields.roots.forEach((r,id)=>r.visible=id===v.id);// as Town does
 const before=[];scene.traverse(o=>before.push(o.visible));
 let during=null;const renderer={render(){during=visibleMeshes(scene);}};const iso=LI.createLessonIsolation(scene,renderer);
 const t=performance.now();iso.enter(v.id,area,keep,tile);const ms=performance.now()-t;renderer.render(scene,new T.PerspectiveCamera());iso.dispose();
 const after=[];scene.traverse(o=>after.push(o.visible));assert.deepEqual(after,before,'every visibility restored after the render');
 const b=LI.lessonBounds(area),box=new T.Box3(),leaks=[];
 for(const o of during){let r=o;while(r.parent&&r.parent!==scene)r=r.parent;if(LI.LESSON_KEEP_NAMES.includes(r.name))continue;
  box.setFromObject(o);if(box.isEmpty())continue;
  if(box.max.x<b.minX||box.min.x>b.maxX||box.max.z<b.minZ||box.min.z>b.maxZ)leaks.push(o.name||o.type);
  else if(r!==tile&&![...fields.roots.values()].includes(r)&&!r.userData.lessonKeep){/* drawn island pieces inside the region: must be mostly inside */
   const ix=Math.min(box.max.x,b.maxX)-Math.max(box.min.x,b.minX),iz=Math.min(box.max.z,b.maxZ)-Math.max(box.min.z,b.minZ),ax=box.max.x-box.min.x,az=box.max.z-box.min.z;
   if(!o.isInstancedMesh&&ax>1e-3&&az>1e-3&&ix*iz/(ax*az)<LI.LEAF_INSIDE)leaks.push((o.name||o.type)+' (mostly outside)');}}
 assert.deepEqual([...leaks],[],'drawn outside the surround region');
 for(const g of [land,lawn,sand])for(const m of groundMeshes(g))assert.ok(!during.includes(m),g.name+': the island ground contributes no pixels in a lesson');
 assert.ok(during.includes(tile.getObjectByName('lesson-surround-lawn'))&&during.includes(tile.getObjectByName('lesson-surround-skirt')),'the tile is drawn');
 for(const [id,g] of fields.surrounds)if(id!==v.id)assert.ok(!during.includes(g.children[0]),'other tiles stay hidden');
 assert.ok(visibleMeshes(fields.roots.get(v.id)).every(m=>during.includes(m)),'the whole pitch stays drawn');
 let outsideBefore=0;for(const o of visibleMeshes(scene)){box.setFromObject(o);if(!box.isEmpty()&&(box.max.x<b.minX||box.min.x>b.maxX||box.max.z<b.minZ||box.min.z>b.maxZ))outsideBefore++;}
 assert.ok(outsideBefore>300,`the island draws ${outsideBefore} meshes outside this pitch's tile without the lesson`);
 console.log(`     ${v.id}: ${during.length} meshes drawn in the lesson, ${outsideBefore} outside the tile on the island; plan ${ms.toFixed(1)} ms`);
 fields.roots.forEach(r=>r.visible=true);
});

if(look==='comic')await ok('wiring: Town runs it in both looks, plans every lesson pitch with its tile, exits after',()=>{
 const src=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');
 assert.match(src,/const lessonIsolation=createLessonIsolation\(scene,renderer\);/);
 assert.doesNotMatch(src,/comicOn\(\)\?createLessonIsolation/,'not gated to the comic look any more');
 assert.ok(src.includes("if(learning){const v=venueById(learning);if(v&&lessonIsolation.id!==learning){const match=scene.getObjectByName('match-'+learning);lessonIsolation.enter(learning,{x:v.x,z:v.z,width:v.width,length:v.length,floor:v.elevation??0},new Set([...fields.roots.values(),...fields.surrounds.values(),...(match?[match]:[])]),fields.surrounds.get(learning)??null);}"),'plans once per lesson pitch, keeps the pitch roots, the tiles and the lesson\'s match root');
 assert.ok(src.includes("}else{lessonIsolation.exit();if(!lessonIsolation.warmed&&(fieldMenu.current||settingsRef.current))lessonIsolation.warm();"),'exits after; warms under a menu');
 assert.match(src,/disposers\.add\(\(\)=>lessonIsolation\.dispose\(\)\)/);
 assert.match(fs.readFileSync(path.join(base,'lib/town/lessonCues.ts'),'utf8'),/root\.name='lesson-cues';[^;]*root\.userData\.lessonKeep=true;/,'the lesson cues (dynamic geometry, stale bounds) are kept');
});
let childFailed=0;
if(look==='comic'){const r=spawnSync(process.execPath,[...process.execArgv,__filename,'--look=shipped'],{stdio:'inherit'});childFailed=r.status?1:0;}
console.log(failed||childFailed?`[${look}] ${failed} failed${childFailed?' (+ shipped world failed)':''}`:`[${look}] all ok`);process.exit(failed||childFailed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});

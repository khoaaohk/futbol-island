// Comic look: a lesson draws the watched pitch, not the island (Nov 28 2026, owner on ?look=comic: "the entire island is showing
// when it should only be the field. whales are showing through"). Run: node --max-old-space-size=6144 tests/comic-lesson-isolation.cjs
// 1. Rule (lib/graphics/lessonIsolation.ts) on a synthetic scene: a far whale, a far boat, a straddling group, an island-wide
//    instanced lamp batch, the lesson's own instanced players, the kept ground and the sky dome.
// 2. The real comic world (buildTown with ?look=comic, every comic dresser / kit / ground chunk / sea animal it adds) plus the four
//    lesson pitches: with ONLY the isolation plan applied (no world.setVisible, no name list), nothing drawn lies wholly outside the
//    watched pitch's box, for each pitch. This is the "every dresser is covered" pin: coverage is by bounds, so a new dresser needs
//    no registration and cannot leak.
// 3. Wiring pins: Town plans for every lesson pitch, keeps the pitch roots + fields ground, exits when the lesson ends, and only
//    under the comic look (the shipped look is untouched; tests/comic-inert.cjs).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..');
const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));
let failed=0;const ok=async(name,fn)=>{try{await fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
(async()=>{
const {T,L,scene}=await loadIslandWorld(base,{search:'?look=comic'});
const LI=L('lib/graphics/lessonIsolation.ts');
const drawn=(root,skip)=>{const out=[];const s=new Set(skip);root.updateWorldMatrix(true,true);
 root.traverse(o=>{if(!(o.isMesh||o.isPoints||o.isLine||o.isSprite))return;for(let p=o;p;p=p.parent)if(!p.visible||s.has(p))return;out.push(o);});return out;};

await ok('rule: far things go, the pitch and its players stay, nothing is mutated',()=>{
 const sc=new T.Scene(),geo=new T.BoxGeometry(2,2,2),mat=new T.MeshBasicMaterial();
 const add=(name,x,z,parent=sc)=>{const m=new T.Mesh(geo,mat);m.name=name;m.position.set(x,0,z);parent.add(m);return m;};
 const pitch=add('pitch',0,0),whale=add('whale',300,0),boat=add('boat',0,-400),sky=add('sky-dome',500,500);
 const group=new T.Group();group.name='cues';sc.add(group);const cueIn=add('cue-in',5,5,group),cueOut=add('cue-out',200,5,group);
 const ground=new T.Mesh(new T.PlaneGeometry(800,800).rotateX(-Math.PI/2),mat);ground.name='ground';sc.add(ground);
 const lamps=new T.InstancedMesh(geo,mat,10);lamps.name='lamps';for(let i=0;i<10;i++)lamps.setMatrixAt(i,new T.Matrix4().makeTranslation(i?-300+i*60:1,0,0));sc.add(lamps);
 const players=new T.InstancedMesh(geo,mat,4);players.name='players';for(let i=0;i<4;i++)players.setMatrixAt(i,new T.Matrix4().makeTranslation(i*4,0,i*3));sc.add(players);
 // The bean batch is refilled every frame: at plan time it can still hold the walker and townsfolk far away (futsal lost its players).
 const beans=new T.InstancedMesh(geo,mat,12);beans.name='beans';beans.instanceMatrix.setUsage(T.DynamicDrawUsage);for(let i=0;i<12;i++)beans.setMatrixAt(i,new T.Matrix4().makeTranslation(i<2?i:-250+i*40,0,0));sc.add(beans);
 const batch=new T.Mesh(new T.PlaneGeometry(600,600).rotateX(-Math.PI/2),mat);batch.name='island-batch';sc.add(batch);
 const before=JSON.stringify(sc.children.map(o=>o.visible));
 const skip=LI.planLessonIsolation(sc,{x:0,z:0,width:30,length:50},new Set([pitch,ground]));
 assert.deepEqual([...skip.map(o=>o.name)].sort(),['boat','cue-out','island-batch','lamps','whale']);
 assert.equal(JSON.stringify(sc.children.map(o=>o.visible)),before,'planning never touches visibility');
 assert.ok(!skip.includes(sky)&&!skip.includes(players)&&!skip.includes(beans)&&!skip.includes(cueIn));
});

await ok('rule: render-time only, restored after every render (no leaked hidden state, several lessons in a row)',()=>{
 const sc=new T.Scene(),geo=new T.BoxGeometry(1,1,1),mat=new T.MeshBasicMaterial(),far=new T.Mesh(geo,mat),near=new T.Mesh(geo,mat);far.position.x=400;sc.add(far,near);
 const seen=[];const renderer={render(s,c){seen.push([far.visible,near.visible]);}};const cam=new T.PerspectiveCamera();
 const iso=LI.createLessonIsolation(sc,renderer);
 for(let k=0;k<3;k++){iso.enter('9v9',{x:0,z:0,width:30,length:50},new Set());renderer.render(sc,cam);assert.deepEqual(seen.pop(),[false,true]);assert.equal(far.visible,true,'restored after the render');
  renderer.render(new T.Scene(),cam);assert.deepEqual(seen.pop(),[true,true],'other scenes untouched');
  iso.exit();renderer.render(sc,cam);assert.deepEqual(seen.pop(),[true,true]);}
 far.visible=false;iso.enter('7v7',{x:0,z:0,width:30,length:50},new Set());renderer.render(sc,cam);assert.equal(far.visible,false,'a system\'s own hidden state is kept');
 iso.dispose();
});

const fields=L('lib/town/fields.ts').buildFormatFields(scene),venues=L('lib/town/venues.ts').VENUES;
for(const v of venues)await ok(`comic world, ${v.id} lesson: nothing drawn lies wholly outside the pitch box`,()=>{
 const keep=new Set([...fields.roots.values(),...fields.ground]);
 const skip=LI.planLessonIsolation(scene,{x:v.x,z:v.z,width:v.width,length:v.length},keep),b=LI.lessonBounds({x:v.x,z:v.z,width:v.width,length:v.length});
 const box=new T.Box3(),leaks=[];
 for(const o of drawn(scene,skip)){let r=o;while(r.parent&&r.parent!==scene)r=r.parent;if(keep.has(r)||LI.LESSON_KEEP_NAMES.includes(r.name))continue;
  box.setFromObject(o);if(box.isEmpty())continue;
  if(box.max.x<b.minX||box.min.x>b.maxX||box.max.z<b.minZ||box.min.z>b.maxZ)leaks.push(o.name||o.type);}
 assert.deepEqual([...leaks],[],'drawn outside the pitch box');
 let outsideBefore=0;for(const o of drawn(scene,[])){box.setFromObject(o);if(!box.isEmpty()&&(box.max.x<b.minX||box.min.x>b.maxX||box.max.z<b.minZ||box.min.z>b.maxZ))outsideBefore++;}
 assert.ok(outsideBefore>300,`the comic island draws ${outsideBefore} meshes outside this pitch before the plan`);
 const pitchDrawn=drawn(fields.roots.get(v.id),skip).length;assert.ok(pitchDrawn>0,'the pitch itself stays drawn');
 const area=(b.maxX-b.minX)*(b.maxZ-b.minZ);
 for(const o of drawn(scene,skip)){let r=o;while(r.parent&&r.parent!==scene)r=r.parent;if(keep.has(r)||LI.LESSON_KEEP_NAMES.includes(r.name))continue;box.setFromObject(o);
  if(!o.isInstancedMesh)assert.ok((box.max.x-box.min.x)*(box.max.z-box.min.z)<=LI.ISLAND_BATCH*area+1e-6,`${o.name}: an island-wide batch is drawn`);}
});

await ok('wiring: Town plans every lesson pitch under the comic look only, keeps pitch + ground, exits after',()=>{
 const src=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');
 assert.match(src,/const lessonIsolation=comicOn\(\)\?createLessonIsolation\(scene,renderer\):null;/);
 assert.match(src,/if\(lessonIsolation\)\{if\(learning\)\{const v=venueById\(learning\);if\(v\)lessonIsolation\.enter\(learning,\{x:v\.x,z:v\.z,width:v\.width,length:v\.length\},new Set\(\[\.\.\.fields\.roots\.values\(\),\.\.\.fields\.ground\]\)\);\}else lessonIsolation\.exit\(\);\}/);
 assert.match(src,/disposers\.add\(\(\)=>lessonIsolation\.dispose\(\)\)/);
 assert.match(fs.readFileSync(path.join(base,'lib/town/lessonCues.ts'),'utf8'),/root\.name='lesson-cues';[^;]*root\.userData\.lessonKeep=true;/,'the lesson cues (dynamic geometry, stale bounds) are kept');
 assert.equal(fields.ground.length,3);assert.deepEqual([...fields.ground.map(o=>o.name)].sort(),['continuous-sandy-shore','curved-island-foundation','interior-island-grass']);
});
console.log(failed?`${failed} failed`:'all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});

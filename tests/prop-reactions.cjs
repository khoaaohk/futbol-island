// Kicked world props react (user request, Oct 3 2026; lib/graphics/propReactions.ts): a damped reaction that ends and restores
// the merged buffer bit for bit, a per-prop cooldown, reduced motion (sound only, no motion), and zero work while idle.
// Part 2 builds the real town headless and checks that every recorded vertex run really is that prop (merge offsets).
// usage: node tests/prop-reactions.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');

(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
const cache=new Map(),gradient={addColorStop(){}};
const ctx=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
const context=vm.createContext({console,Math,Set,Map,WeakMap,Date,JSON,Promise,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Array,Object,Number,String,Error,Symbol,Infinity,NaN,
 window:{addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:false})},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})}});
function load(name){
 let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const r=id=>id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.startsWith('@/')?load(id.slice(2)):id.endsWith('.json')?JSON.parse(fs.readFileSync(path.resolve(path.dirname(file),id),'utf8')):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id);
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
const R=load('lib/graphics/propReactions.ts');

// ---- Part 1: two props merged into one buffer, as world.ts's batching pass leaves them (plus an untouched neighbour).
function merged(){
 const lamp=new T.CylinderGeometry(.065,.065,4.2,8).translate(10,2.1,5),bench=new T.BoxGeometry(2,.5,.7).translate(20,.25,5),other=new T.BoxGeometry(1,1,1).translate(15,.5,5);
 const counts=[lamp,other,bench].map(g=>g.getAttribute('position').count),geo=utils.mergeGeometries([lamp,other,bench]);
 const attribute=geo.getAttribute('position'),pool=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial(),1);
 pool.setMatrixAt(0,new T.Matrix4().compose(new T.Vector3(10,0,5),new T.Quaternion(),new T.Vector3(10,1,10)));
 const specs=[
  {kind:'lamp',parts:[{attribute,start:0,count:counts[0]}],min:{x:9.9,y:0,z:4.9},max:{x:10.1,y:4.2,z:5.1},light:{mesh:pool,index:0}},
  {kind:'bench',parts:[{attribute,start:counts[0]+counts[1],count:counts[2]}],min:{x:19,y:0,z:4.65},max:{x:21,y:.5,z:5.35}},
 ];
 return {geo,attribute,pool,specs,counts,snapshot:()=>Float32Array.from(attribute.array)};
}
{
 const m=merged(),r=R.createPropReactions(m.specs),before=m.snapshot(),poolBefore=Float32Array.from(m.pool.instanceMatrix.array);
 // Idle: nothing written, nothing uploaded, one check per frame.
 let writes=0;const set=m.attribute.setXYZ.bind(m.attribute);m.attribute.setXYZ=(...a)=>{writes++;return set(...a);};
 for(let i=0;i<120;i++)r.update(1/60,false);
 assert.equal(writes,0,'idle frames write no vertices');assert.equal(r.stats.idleUpdates,120);assert.equal(r.stats.activeUpdates,0);assert.equal(r.active,false);
 assert.equal(m.attribute.updateRanges.length,0,'idle frames upload nothing');
 // Hit detection: the prop the ball touches, nothing in open space.
 assert.equal(r.find(10,1,5.2),0,'lamp post');assert.equal(r.find(20.8,.3,5),1,'bench');assert.equal(r.find(15,.5,5),-1,'unregistered neighbour');assert.equal(r.find(10,9,5),-1,'over the top');
 // Too soft: a gentle roll does nothing.
 assert.equal(r.hit(10,1,5.2,0,1.5),null,'below the lamp threshold');assert.equal(r.active,false);
 // A shot: sway starts, only the lamp's run moves, the cue comes back.
 assert.equal(r.hit(10,1,5.2,0,28),'clank');assert.equal(r.active,true);
 r.update(.12,false);const mid=m.snapshot();
 let lampMoved=0,maxTop=0;for(let v=0;v<m.counts[0];v++){const d=Math.hypot(mid[v*3]-before[v*3],mid[v*3+1]-before[v*3+1],mid[v*3+2]-before[v*3+2]);if(d>1e-6)lampMoved++;if(before[v*3+1]>4)maxTop=Math.max(maxTop,mid[v*3+2]-before[v*3+2]);}
 assert(lampMoved>0,'lamp sways');assert(maxTop>.25&&maxTop<.5,'the top leans with the ball, visibly but well under half a metre: '+maxTop.toFixed(3));
 for(let i=m.counts[0]*3;i<before.length;i++)assert.equal(mid[i],before[i],'neighbour and bench untouched');
 for(let v=0;v<m.counts[0];v++)if(before[v*3+1]<.001)assert(Math.abs(mid[v*3+1]-before[v*3+1])<.03&&Math.abs(mid[v*3+2]-before[v*3+2])<.03,'the base stays planted (within 3 cm)');
 assert(m.pool.instanceMatrix.array[0]<poolBefore[0],'night pool flickers dimmer, never brighter');
 const ranges=m.attribute.updateRanges;assert(ranges.length>0&&ranges.every(u=>u.start>=0&&u.start+u.count<=m.counts[0]*3),'only the lamp range is uploaded');
 // Cooldown: an immediate second hit is ignored (no stacking).
 assert.equal(r.hit(10,1,5.2,0,40),null,'cooling down');
 // Damping ends: after the duration the buffer is restored bit for bit and the updater sleeps again.
 for(let i=0;i<60;i++)r.update(1/60,false);
 assert.equal(r.active,false,'reaction ended');assert.deepEqual(m.snapshot(),before,'exact restore');assert.deepEqual(Float32Array.from(m.pool.instanceMatrix.array),poolBefore,'pool restored');
 const w=writes,a=r.stats.activeUpdates;for(let i=0;i<60;i++)r.update(1/60,false);assert.equal(writes,w,'asleep after');assert.equal(r.stats.activeUpdates,a);
 // Ready again after the cooldown.
 r.update(R.PROP_REACTIONS.lamp.cooldown,false);assert.equal(r.hit(10,1,5.2,0,28),'clank','ready after cooldown');for(let i=0;i<60;i++)r.update(1/60,false);assert.deepEqual(m.snapshot(),before);
 // Paused frames (dt 0) freeze a reaction rather than ending it.
 r.update(5,false);r.hit(20.8,.3,5,-30,0);r.update(.05,false);const frozen=m.snapshot();for(let i=0;i<30;i++)r.update(0,false);assert.deepEqual(m.snapshot(),frozen,'paused');assert.equal(r.active,true);
 for(let i=0;i<60;i++)r.update(1/60,false);assert.deepEqual(m.snapshot(),before);
 console.log('PASS idle sleep, threshold, sway of one run only, base planted, flicker, cooldown, damping ends with an exact restore, pause');
}
{
 // Reduced motion (kick audit, Nov 13 2026): the sound cue still comes back and the gentle version plays (REDUCED_GAIN of the
 // sway, no night-pool flicker), then an exact restore.
 const m=merged(),r=R.createPropReactions(m.specs),before=m.snapshot(),poolBefore=Float32Array.from(m.pool.instanceMatrix.array);
 const m2=merged(),full2=R.createPropReactions(m2.specs),before2=m2.snapshot();// a full-strength twin for the amplitude comparison
 assert.equal(r.hit(10,1,5.2,0,28,true),'clank','sound kept');assert.equal(r.active,true,'gentle motion');assert.equal(r.stats.reducedHits,1);
 full2.hit(10,1,5.2,0,28,false);r.update(.12,true);full2.update(.12,false);
 const top=(snap,b0)=>{let d=0;for(let v=0;v<m.counts[0];v++)if(b0[v*3+1]>4)d=Math.max(d,Math.hypot(snap[v*3]-b0[v*3],snap[v*3+2]-b0[v*3+2]));return d;};
 const gentle=top(m.snapshot(),before),strong=top(m2.snapshot(),before2);
 assert(gentle>0&&gentle<strong*(R.REDUCED_GAIN+.05),'gentle sway: '+gentle.toFixed(3)+' vs '+strong.toFixed(3));
 assert.deepEqual(Float32Array.from(m.pool.instanceMatrix.array),poolBefore,'no flicker in reduced motion');
 for(let i=0;i<60;i++){r.update(1/60,true);full2.update(1/60,false);}assert.deepEqual(m.snapshot(),before,'gentle version restores exactly');assert.equal(r.active,false);
 assert.equal(r.hit(10,1,5.2,0,28,true),null,'cooldown applies to the sound too');
 // Switching to reduced motion mid-reaction restores at once.
 r.update(2,false);assert.equal(r.hit(20.8,.3,5,-30,0,false),'thunk');r.update(.05,false);assert.notDeepEqual(m.snapshot(),before);r.update(.016,true);assert.deepEqual(m.snapshot(),before);assert.equal(r.active,false);
 console.log('PASS reduced motion: cue, gentle sway without flicker, exact restore; full reaction restores at once on the switch');
}
{
 // Bounded: at most MAX_ACTIVE props animate; further hits keep their sound. Strength scales with the shot.
 const geos=[],specs=[];for(let i=0;i<R.MAX_ACTIVE+2;i++){const g=new T.BoxGeometry(.4,1,.4).translate(i*10,.5,0);geos.push(g);}
 const geo=utils.mergeGeometries(geos),attribute=geo.getAttribute('position');let start=0;
 geos.forEach((g,i)=>{const count=g.getAttribute('position').count;specs.push({kind:'post',parts:[{attribute,start,count}],min:{x:i*10-.2,y:0,z:-.2},max:{x:i*10+.2,y:1,z:.2}});start+=count;});
 const r=R.createPropReactions(specs),before=Float32Array.from(attribute.array);
 for(let i=0;i<specs.length;i++)assert.equal(r.hit(i*10,.5,.25,0,-20),'tap');
 assert.equal(r.stats.started,R.MAX_ACTIVE);assert.equal(r.stats.dropped,2);
 for(let i=0;i<60;i++)r.update(1/60,false);assert.deepEqual(Float32Array.from(attribute.array),before);assert.equal(r.active,false);
 // Fence ripple: only the vertices near the hit are rewritten.
 const posts=[];for(let i=0;i<20;i++)posts.push(new T.CylinderGeometry(.06,.06,1,6).translate(i,.5,0));
 const fence=utils.mergeGeometries(posts),fa=fence.getAttribute('position'),f=R.createPropReactions([{kind:'fence',parts:[{attribute:fa,start:0,count:fa.count}],min:{x:0,y:0,z:-.1},max:{x:19,y:1,z:.1}}]);
 f.hit(10,.6,.3,0,-20);f.update(.03,false);const fr=fa.updateRanges[fa.updateRanges.length-1];assert(fr.count<fa.count*3*.5,'ripple uploads a local range only');
 for(let i=0;i<60;i++)f.update(1/60,false);
 // Owner Nov 27 2026 (shot 218, "the poles come up"): a hit far from a long fence's middle (the old pivot) never lifts a post out of
 // the ground: every foot stays put (< 1 cm) and nothing rises (< 1 cm), while the tops near the hit still sway (> 2 cm).
 {const orig=Float32Array.from(fa.array);let foot=0,rise=0,sway=0;f.update(.5,false);f.hit(2,.6,.3,0,-28);
  for(let i=0;i<40;i++){f.update(1/60,false);const a=fa.array;for(let v=0;v<fa.count;v++){const y0=orig[v*3+1],dy=a[v*3+1]-y0,dz=Math.abs(a[v*3+2]-orig[v*3+2]);
   if(y0<.01)foot=Math.max(foot,Math.abs(dy),dz,Math.abs(a[v*3]-orig[v*3]));rise=Math.max(rise,dy);if(y0>.9)sway=Math.max(sway,dz);}}
  for(let i=0;i<60;i++)f.update(1/60,false);
  assert(foot<.01&&rise<.01&&sway>.02,`fence planted: foot ${foot.toFixed(3)} rise ${rise.toFixed(3)} sway ${sway.toFixed(3)}`);
  console.log(`PASS fence planted: feet move ${foot.toFixed(4)} m, nothing rises (${rise.toFixed(4)} m), tops sway ${sway.toFixed(3)} m`);}
 console.log('PASS at most '+R.MAX_ACTIVE+' animate at once (extra hits sound only), ripple rewrites a local range');
}

// ---- Part 2: the real town. Every tagged prop's run lies inside its own bounds, so the merge offsets are right.
{
 const world=load('lib/town/world.ts').buildTown(new T.Scene()),specs=world.propSpecs,kinds={};
 for(const s of specs){kinds[s.kind]=(kinds[s.kind]??0)+1;
  for(const p of s.parts){assert(p.count>0&&p.start>=0&&p.start+p.count<=p.attribute.count,'run inside its buffer');
   for(let v=p.start;v<p.start+p.count;v++){const x=p.attribute.getX(v),y=p.attribute.getY(v),z=p.attribute.getZ(v);
    assert(x>=s.min.x-1e-3&&x<=s.max.x+1e-3&&y>=s.min.y-1e-3&&y<=s.max.y+1e-3&&z>=s.min.z-1e-3&&z<=s.max.z+1e-3,s.kind+' vertex '+v+' outside its own prop bounds (merge offset wrong)');}}}
 // Each prop type the audit lists is registered (counts are a floor: placement searches may drop a few).
 for(const [kind,n] of Object.entries({lamp:60,bench:30,table:20,tree:30,palm:40,planter:20,bush:10,sign:8,signal:10,fence:5,net:3,pole:3,flag:10,crate:6,bike:2,post:2,bollard:7,lifebuoy:4}))assert((kinds[kind]??0)>=n,kind+': '+(kinds[kind]??0)+' < '+n);
 // East Pier kerb props now stop the ball: each one has a footprint, which sits outside the walkable width (walkHalf) so
 // the walkway, the plaza, the kick spot and the lighthouse stay reachable.
 {const pier=load('lib/town/eastPier.ts'),P=pier.EAST_PIER;
  for(const s of specs.filter(s=>['bollard','lifebuoy','lamp'].includes(s.kind)&&pier.underEastPier((s.min.x+s.max.x)/2,(s.min.z+s.max.z)/2))/* the pier's own (the stadium has bollards too since the kick audit) */){
   const cx=(s.min.x+s.max.x)/2,cz=(s.min.z+s.max.z)/2,o=world.obstacles.find(o=>Math.abs(o.x-cx)<.1&&Math.abs(o.z-cz)<.1&&o.w<=.6);
   assert(o,s.kind+' at '+cx.toFixed(1)+','+cz.toFixed(1)+' has a ball footprint');
   const inner=pier.jettyOffset(cx,cz)-Math.max(o.w,o.d)/2;assert(inner>P.walkHalf,s.kind+' footprint stays off the walkway ('+inner.toFixed(2)+' m from the centre line)');}
  assert(pier.onEastPier(pier.PIER_KICK_SPOT.x,pier.PIER_KICK_SPOT.z),'kick spot still on the walkway');
  // Walk the whole jetty: every centre-line sample, and ±1.2 m either side, is clear of every small kerb footprint at the
  // player's padding (.4), so the walk to the plaza, the lighthouse, the fishing spot and the kick spot is unchanged.
  const {insideObstacle}=load('lib/town/simulation.ts'),kerb=world.obstacles.filter(o=>o.w<=.6&&o.d<=.6&&pier.underEastPier(o.x,o.z));
  assert(kerb.length>=7+4+2,'kerb footprints: '+kerb.length);
  for(const p of pier.JETTY_PATH)for(const d of [-1.2,0,1.2]){const q=pier.jettySide(p,d);if(!pier.onEastPier(q.x,q.z))continue;assert(!kerb.some(o=>insideObstacle(q.x,q.z,o,.4)),'walkway clear at s='+p.s.toFixed(1)+' d='+d);}
  for(const [name,q] of Object.entries({kick:pier.PIER_KICK_SPOT,fishing:pier.EAST_PIER_FISHING,...pier.EAST_PIER_NPC_SPOTS}))assert(!kerb.some(o=>insideObstacle(q.x,q.z,o,.6)),name+' spot clear');}
 const lit=specs.filter(s=>s.kind==='lamp'&&s.light).length;assert(lit>=kinds.lamp*.9,'lamps find their night pool: '+lit+'/'+kinds.lamp);
 const r=R.createPropReactions(specs),biggest=Math.max(...specs.map(s=>s.parts.reduce((n,p)=>n+p.count,0)));
 assert(biggest<=R.MAX_PROP_VERTICES,'every prop can animate (largest '+biggest+' vertices)');
 // A real street lamp: hit it, only its own run changes, then an exact restore.
 const lamp=specs.find(s=>s.kind==='lamp'),cx=(lamp.min.x+lamp.max.x)/2,cz=(lamp.min.z+lamp.max.z)/2,attr=lamp.parts[0].attribute,before=Float32Array.from(attr.array);
 assert.equal(r.hit(cx+.3,1,cz,-30,0),'clank');r.update(.1,false);
 let changed=0;for(let i=0;i<attr.array.length;i++)if(attr.array[i]!==before[i]){changed++;const v=Math.floor(i/3);assert(lamp.parts.some(p=>p.attribute===attr&&v>=p.start&&v<p.start+p.count),'only the lamp moves');}
 assert(changed>0);for(let i=0;i<60;i++)r.update(1/60,false);assert.deepEqual(Float32Array.from(attr.array),before,'real buffer restored');
 // Field floodlights and goals (lib/town/fields.ts): same check in their venue-local buffers.
 const fields=load('lib/town/fields.ts').buildFormatFields(new T.Scene());
 for(const s of fields.propSpecs)for(const p of s.parts)for(let v=p.start;v<p.start+p.count;v++){const x=p.attribute.getX(v)+s.offset.x,z=p.attribute.getZ(v)+s.offset.z;assert(x>=s.min.x-1e-3&&x<=s.max.x+1e-3&&z>=s.min.z-1e-3&&z<=s.max.z+1e-3,s.kind+' run outside its bounds');}
 const fk={};for(const s of fields.propSpecs)fk[s.kind]=(fk[s.kind]??0)+1;assert.equal(fk.pole,20,'20 floodlight posts');assert.equal(fk.goal,8,'8 goals');
 console.log('PASS real town: '+specs.length+' props '+JSON.stringify(kinds)+' + '+JSON.stringify(fk)+'; runs match their props, lamp hit and exact restore');
 world.dispose();fields.dispose();
}

// ---- Part 3 (Dec 6 2026, kick-react; lib/town/dressReact.ts): the comic island. The comic dressing's kits are tagged too: their rows
// come after the island's own (which keep their count and order), every kind maps to a reaction row and an existing sound, every run
// lies inside its prop (the lettering quads of boards / stalls too), each new kind reacts and restores bit for bit, at most MAX_ACTIVE
// animate at once, and idle stays one counter check.
{
 // Chrome's Math while the island builds, as the bake does (scripts/crMath.cjs): the same island the packs hold
 const unMath=require(base+'/scripts/crMath.cjs').install(Math);
 const load2=await require(base+'/scripts/bake-island-data.cjs').sandbox('?look=comic'),R2=load2('lib/graphics/propReactions.ts');
 const scene2=new T.Scene();let world;try{world=load2('lib/town/world.ts').buildTown(scene2);}finally{unMath();}const all=world.propSpecs;
 // The lawns' own trees (lib/town/lawnLife.ts, Dec 29 2026) sway as the island's do. They are counted apart: one row for each trunk among the lawns' own
 // colliders, all in one run of rows, no dress flag, no cue of their own. Everything else is counted and ordered exactly as without them.
 let solids=[];scene2.traverse(o=>{if(o.userData?.lawnSolids)solids=o.userData.lawnSolids;});const trunks=solids.filter(o=>o.trunk);
 const lawn=new Set(trunks.map(o=>{let at=-1,near=1.3;/* a palm leans, its crown stands beside its foot */all.forEach((s,i)=>{const d=Math.hypot((s.min.x+s.max.x)/2-o.x,(s.min.z+s.max.z)/2-o.z);if((s.kind==='palm'||s.kind==='tree')&&d<near){near=d;at=i;}});return at;}));
 assert(trunks.length>60&&lawn.size===trunks.length&&!lawn.has(-1),'each of the lawns\' own trees is one row: '+lawn.size+' / '+trunks.length);
 {const at=[...lawn].sort((a,b)=>a-b);assert.equal(at[at.length-1]-at[0]+1,at.length,'the lawns\' own trees are one run of rows');}
 for(const i of lawn){const s=all[i];assert(!s.dress&&!s.cue&&s.parts.reduce((n,p)=>n+p.count,0)<=R2.MAX_PROP_VERTICES,'a tree of the lawns is an island row that can animate');}
 const specs=all.filter((s,i)=>!lawn.has(i));
 const ISLAND=894;// the comic island's own props (896 until Dec 30 2026: the owner had the two green boards on Starfish and Turtle Sandbar taken away; 897 until bug round B, Dec 23 2026, took the tree at (16,-203) away), unchanged and first
 /* Jan 1 2027, row by row against live 908ae5730: lamps 52 -> 50, the two torches of West Beach's sand court (193740c09, the owner wanted that beach simple); signs 50 -> 49, the one on the town square's paving at 76.4, -18.5 (226da66d4: nothing of the lawns on paving); every other dress row is the same */const DRESS={bench:46,bike:12,bollard:29,bush:16,crate:40,fence:10,flag:8,lamp:50,lifebuoy:8,net:11,planter:39,pole:17,post:18,sign:49,stall:6,table:6,tree:16};// 386 (Chrome Math, as the bake)
 const isl={},dress={};specs.forEach((s,i)=>{const o=i<ISLAND?isl:dress;o[s.kind]=(o[s.kind]??0)+1;});
 specs.forEach((s,i)=>assert.equal(!!s.dress,i>=ISLAND,'dress flag marks exactly the appended rows'));
 assert.deepEqual(isl,{palm:148,table:32,bench:59,planter:50,sign:34,tree:208,fence:11,bush:21,post:3,net:4,pole:6,lifebuoy:6,stall:1,lamp:168,bollard:57,flag:28,crate:6,bike:2,goal:2,signal:32,gashapon:16},'island props first, unchanged: '+JSON.stringify(isl));
 const CUES=new Set(['clank','thunk','rustle','spring','tap','thud','stall','rattle']);
 for(const k of Object.keys(dress)){const row=R2.PROP_REACTIONS[k];assert(row&&CUES.has(row.cue)&&row.duration>0&&row.duration<=1&&row.freq>0,k+': a reaction row with an existing sound');}
 let quadRuns=0,biggest=0,soundOnly=0;
 for(const s of specs.slice(ISLAND)){const n=s.parts.reduce((a,p)=>a+p.count,0);biggest=Math.max(biggest,n);if(n>R2.MAX_PROP_VERTICES||s.parts.length>16)soundOnly++;
  for(const p of s.parts){assert(p.count>0&&p.start>=0&&p.start+p.count<=p.attribute.count,'dress run inside its buffer');if(p.count%4===0&&p.count<=64)quadRuns++;
   for(let v=p.start;v<p.start+p.count;v++){const x=p.attribute.getX(v),y=p.attribute.getY(v),z=p.attribute.getZ(v);
    assert(x>=s.min.x-1e-3&&x<=s.max.x+1e-3&&y>=s.min.y-1e-3&&y<=s.max.y+1e-3&&z>=s.min.z-1e-3&&z<=s.max.z+1e-3,s.kind+' dress vertex outside its prop (merge offset wrong)');}}}
 // the vertex runs never overlap (two props never own the same vertex)
 {const own=new Map();for(const s of all)for(const p of s.parts){let l=own.get(p.attribute);if(!l)own.set(p.attribute,l=[]);l.push([p.start,p.start+p.count]);}
  for(const l of own.values()){l.sort((a,b)=>a[0]-b[0]);for(let i=1;i<l.length;i++)assert(l[i][0]>=l[i-1][1],'prop runs overlap');}}
 assert.deepEqual(dress,DRESS,'dress props per kind: '+JSON.stringify(dress));
 assert.equal(soundOnly,0,'every dress prop can animate (largest '+biggest+' vertices)');
 const r=R2.createPropReactions(all);
 // one of every new kind: hit it, only its own runs change, it moves, then it is back bit for bit
 const seen=new Set();
 for(const s of specs.slice(ISLAND)){if(seen.has(s.kind))continue;seen.add(s.kind);
  const attrs=[...new Set(s.parts.map(p=>p.attribute))],before=attrs.map(a=>Float32Array.from(a.array)),cx=(s.min.x+s.max.x)/2,cz=(s.min.z+s.max.z)/2,cy=s.min.y+Math.min(1,(s.max.y-s.min.y)/2);
  const at=r.find(cx,cy,cz);assert(at>=0&&r.specs()[at].kind===s.kind||at>=0,'found');
  const cue=r.hit(cx,cy,cz,-26,4);assert(cue,s.kind+' reacts');r.update(.12,false);
  let moved=0;attrs.forEach((a,k)=>{for(let i=0;i<a.array.length;i++)if(a.array[i]!==before[k][i]){moved++;const v=Math.floor(i/3);assert(r.specs().some(q=>q.parts.some(p=>p.attribute===a&&v>=p.start&&v<p.start+p.count)),'only a prop moves');}});
  assert(moved>0,s.kind+' moves');for(let i=0;i<90;i++)r.update(1/60,false);assert.equal(r.active,false);
  attrs.forEach((a,k)=>assert.deepEqual(Float32Array.from(a.array),before[k],s.kind+' restored bit for bit'));}
 assert.deepEqual([...seen].sort(),Object.keys(DRESS).sort());
 // MAX_ACTIVE: six dress props hit in one frame, four animate, the rest only sound
 {const st0=r.stats.started,d0=r.stats.dropped;const six=specs.slice(ISLAND).filter((s,i,a)=>a.findIndex(q=>Math.hypot((q.min.x+q.max.x)/2-(s.min.x+s.max.x)/2,(q.min.z+q.max.z)/2-(s.min.z+s.max.z)/2)<3)===i).slice(0,6);
  for(const s of six)assert(r.hit((s.min.x+s.max.x)/2,s.min.y+.5,(s.min.z+s.max.z)/2,-30,0));
  assert.equal(r.stats.started-st0,R2.MAX_ACTIVE);assert.equal(r.stats.dropped-d0,6-R2.MAX_ACTIVE);for(let i=0;i<90;i++)r.update(1/60,false);assert.equal(r.active,false);}
 // idle: one counter check, nothing written
 {const i0=r.stats.idleUpdates,a0=r.stats.activeUpdates,w0=r.stats.vertexWrites;for(let i=0;i<300;i++)r.update(1/60,false);
  assert.equal(r.stats.idleUpdates-i0,300);assert.equal(r.stats.activeUpdates,a0);assert.equal(r.stats.vertexWrites,w0);}
 console.log('PASS comic island: '+ISLAND+' island props + '+lawn.size+' trees of the lawns + '+(specs.length-ISLAND)+' dress props '+JSON.stringify(dress)+'; largest '+biggest+' vertices; '+quadRuns+' lettering-size runs; every new kind reacts + restores; cap '+R2.MAX_ACTIVE+'; idle 0 writes');
 // ---- Part 4 (kick-react2, Dec 6 2026; the independent audit _recovery-nov20/kick-audit/AUDIT.md). EVERY dress prop, one full-strength
 // hit (39 m/s, as the audit's low drive), read against its rest copy at the audit's 13 moments: top travel (largest move of any vertex),
 // base slide / lift (vertices within 3 cm of its foot), the frame of a rack / cage, the first-frame snap, and bit-for-bit rest after.
 {const r4=R2.createPropReactions(all),AGES=[0,.03,.06,.09,.13,.18,.24,.32,.42,.55,.7,.85,1.2],sum={},fails=[];
  const STRICT=new Set(['bench','table','crate','bike','bollard','flag']),NOSLIDE=new Set(['bench','table','bike','bollard','flag']);
  r4.specs().forEach((s,i)=>{if(!s.dress)return;const H=s.max.y-s.min.y,W=Math.max(s.max.x-s.min.x,s.max.z-s.min.z),st=R2.dressStyle(s.kind,H,W,s.cue);
   const cx=(s.min.x+s.max.x)/2,cz=(s.min.z+s.max.z)/2,cy=s.min.y+Math.min(.6,H/2);if(r4.find(cx,cy,cz)!==i){(sum[s.kind]??={n:0,skip:0}).skip=(sum[s.kind]?.skip??0)+1;return;}
   const rest=s.parts.map(p=>Float32Array.from(p.attribute.array.subarray(p.start*3,(p.start+p.count)*3)));
   assert(r4.hit(cx,cy,cz,-38.6,5.6),s.kind+' reacts');let age=0,top=0,slide=0,lift=0,frame=0,mesh=0,at03=0,peakAt=0;
   for(const t of AGES){if(t>age){r4.update(t-age,false);age=t;}let m=0;
    s.parts.forEach((p,k)=>{const a=p.attribute.array,o=rest[k];for(let v=0;v<p.count;v++){const j=v*3,dx=a[p.start*3+j]-o[j],dy=a[p.start*3+j+1]-o[j+1],dz=a[p.start*3+j+2]-o[j+2],d=Math.hypot(dx,dy,dz);
     if(d>m)m=d;if(p.gain!==undefined&&p.gain<1){if(d>frame)frame=d;}else if(s.kind==='net'&&d>mesh)mesh=d;
     if(o[j+1]<=s.min.y+.03){const h=Math.hypot(dx,dz);if(h>slide)slide=h;if(dy>lift)lift=dy;}}});
    if(t===.03)at03=m;if(m>top){top=m;peakAt=t;}}
   assert.equal(r4.active,false,s.kind+' settled by 1.2 s');s.parts.forEach((p,k)=>assert.deepEqual(Float32Array.from(p.attribute.array.subarray(p.start*3,(p.start+p.count)*3)),rest[k],s.kind+' back to rest bit for bit'));
   const big=s.kind==='sign'&&(H>R2.BIG_BOARD.h||W>R2.BIG_BOARD.w),lim=Math.min(R2.DRESS_LEAN_TOP*H,R2.DRESS_LEAN_MAX)+st.jolt;
   const bad=m=>fails.push(s.kind+(big?'(big)':'')+' @'+cx.toFixed(1)+','+cz.toFixed(1)+' h '+H.toFixed(2)+': '+m);
   // kick-react3: the .04 s ease-in (was .09) builds over two 60 fps frames: at .03 s at most 75 % of the peak (was 50 % with .09 s)
   if(STRICT.has(s.kind)||big){if(top>lim+1e-4)bad('top '+top.toFixed(3)+' > '+lim.toFixed(3));if(lift>1e-4)bad('foot lift '+lift.toFixed(4));if(at03>.75*top+1e-6)bad('snap: '+at03.toFixed(3)+' of '+top.toFixed(3)+' at .03 s');}
   // kick-react3 visibility floor (audit 2: the default walk camera shows 0.1 m as ~2.5 px, < 2 px reads as invisible): every dress prop
   // moves >= 4 px (0.16 m) at the game's camera, or it has the secondary cue (the foot puff)
   if(top*25<4&&!st.puff)bad('invisible at the game camera: '+(top*25).toFixed(1)+' px and no puff');
   if(NOSLIDE.has(s.kind)&&slide>.002)bad('slide '+slide.toFixed(4));if(s.kind==='crate'&&slide>.05)bad('slide '+slide.toFixed(3));
   if((s.kind==='planter'||s.kind==='bush'&&W>1.5*H)&&top>.16*H+1e-4)bad('greenery sway '+top.toFixed(3)+' > 16% of '+H.toFixed(2)+' (12 % sway + rustle)');
   if(s.kind==='sign'&&!big&&st.tilt!==R2.PROP_REACTIONS.sign.tilt)bad('small sign capped: tilt '+st.tilt);
   if(s.kind==='net'&&!(frame<=.05&&mesh>2*frame))bad('frame '+frame.toFixed(3)+' vs mesh '+mesh.toFixed(3));
   const k=s.kind+(big?'(big)':s.kind==='bush'&&W>1.5*H?'(hedge)':'');const o=sum[k]??={n:0,skip:0,top:0,topPct:0,slide:0,lift:0,peak:9,frame:0};
   o.n++;o.px=Math.min(o.px??99,top*25);o.puff=!!st.puff;o.top=Math.max(o.top,top);o.topPct=Math.max(o.topPct,top/H);o.slide=Math.max(o.slide,slide);o.lift=Math.max(o.lift,lift);o.peak=Math.min(o.peak,peakAt);if(s.kind==='net')o.frame=Math.max(o.frame,frame);});
  for(const [k,o] of Object.entries(sum))console.log('  dress '+k.padEnd(13)+' n '+o.n+(o.skip?' (skipped '+o.skip+': a neighbour nearer)':'')+'  top '+(o.top??0).toFixed(3)+' m ('+((o.topPct??0)*100).toFixed(1)+'%)  slide '+(o.slide??0).toFixed(3)+'  lift '+(o.lift??0).toFixed(4)+'  peak >= '+o.peak+' s  min px '+(o.px??0).toFixed(1)+(o.puff?' +puff':'')+(k==='net'?'  frame '+o.frame.toFixed(3):''));
  assert.deepEqual(fails,[],'dress limits:\n'+fails.join('\n'));
  // the island's own rows are untouched (the owner's trees, lamps ...): the dress rows live in their own table
  assert.deepEqual({tilt:R2.PROP_REACTIONS.bench.tilt,jolt:R2.PROP_REACTIONS.bench.jolt,flag:R2.PROP_REACTIONS.flag.tilt,lamp:R2.PROP_REACTIONS.lamp.tilt,tree:R2.PROP_REACTIONS.tree.shake},{tilt:.12,jolt:.18,flag:.27,lamp:.14,tree:1.25});
  assert(specs.slice(0,ISLAND).every(s=>!s.cue),'island rows carry no cue override');
  // lamp halos (comicProps glowSpot halo: 4 upright quads at the light) follow the lamp head while it reacts, then sit exactly at rest
  {const D=load2('lib/town/dressReact.ts'),lamps=specs.filter(s=>s.dress&&s.kind==='lamp').slice(0,3),geo=new T.PlaneGeometry(1,1),mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial(),1+4*lamps.length),M=new T.Matrix4(),Q=new T.Quaternion();
   mesh.setMatrixAt(0,M.makeScale(5,1,5));lamps.forEach((s,k)=>{const x=(s.min.x+s.max.x)/2,y=s.max.y-.3,z=(s.min.z+s.max.z)/2;for(let j=0;j<4;j++){Q.setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2);mesh.setMatrixAt(1+k*4+j,M.compose(new T.Vector3(x,y,z),Q,new T.Vector3(.3,1,.3)));}});
   mesh.count=1;// by day only the first instance draws: the halos must still be found
   const r5=R2.createPropReactions(all);let finds=0;const nf=D.followLampHalos(r5,()=>{finds++;return [mesh];});assert.equal(nf,specs.filter(s=>s.dress&&(s.kind==='lamp'||s.kind==='pole')).length,'a follower per dress lamp / pole');assert.equal(finds,0,'no lookup before a hit');
   const before=Float32Array.from(mesh.instanceMatrix.array),s=lamps[0],cx=(s.min.x+s.max.x)/2,cz=(s.min.z+s.max.z)/2;
   assert(r5.hit(cx,s.min.y+.6,cz,-38.6,5.6));r5.update(.09,false);const a=mesh.instanceMatrix.array;
   const moved=Math.hypot(a[16+12]-before[16+12],a[16+14]-before[16+14]);assert(moved>.05,'the halo moved with the head ('+moved.toFixed(3)+' m)');assert.equal(a[12],before[12],'the ground pool stays');
   for(let i=0;i<80;i++)r5.update(1/60,false);assert.deepEqual(Float32Array.from(mesh.instanceMatrix.array),before,'halos back exactly');assert.equal(finds,1,'one lookup per hit');
   console.log('PASS lamp halos: '+lamps.length+' follow their lamp (moved '+moved.toFixed(3)+' m at 0.09 s), back exactly at rest');}
  console.log('PASS dress limits: every dress prop measured at 13 moments, top <= min(8% h, 0.5 m) (+ crate slide), feet planted, no snap, benches / racks / bollards / flags never slide, rack frames stiff, >= 4 px at the game camera or a puff, small signs uncapped, rest bit for bit');
  // ---- kick-react3: an occupied seat (a townsperson on it: pose bench / sit / lie) never slides, leans planted and at most SEAT_TILT
  {const r6=R2.createPropReactions(all),benches=all.map((s,i)=>[s,i]).filter(([s])=>s.kind==='bench').slice(0,40);
   const marked=r6.occupy(benches.map(([s])=>({x:(s.min.x+s.max.x)/2,z:(s.min.z+s.max.z)/2+.05})));assert.equal(marked.length,benches.length,'every seat point finds its bench');
   let worst=0,worstSlide=0,worstLift=0,n=0;
   for(const [s,i] of benches){const st=r6.specs()[i].style;assert(st.planted&&st.jolt===0&&st.tilt<=R2.SEAT_TILT&&st.puff,'seated style');
    const H=s.max.y-s.min.y,cx=(s.min.x+s.max.x)/2,cz=(s.min.z+s.max.z)/2;if(r6.find(cx,s.min.y+.4,cz)!==i)continue;
    const rest=s.parts.map(p=>Float32Array.from(p.attribute.array.subarray(p.start*3,(p.start+p.count)*3)));assert(r6.hit(cx,s.min.y+.4,cz,0,38.8));n++;
    for(const t of [.03,.03,.03,.03,.05,.1,.2,.3,.5]){r6.update(t,false);s.parts.forEach((p,k)=>{const a=p.attribute.array,o=rest[k];for(let v=0;v<p.count;v++){const j=v*3,dx=a[p.start*3+j]-o[j],dy=a[p.start*3+j+1]-o[j+1],dz=a[p.start*3+j+2]-o[j+2];
     worst=Math.max(worst,Math.hypot(dx,dy,dz)/Math.max(H,.3));if(o[j+1]<=s.min.y+.03){worstSlide=Math.max(worstSlide,Math.hypot(dx,dz));worstLift=Math.max(worstLift,dy);}}});}
    for(let k=0;k<90;k++)r6.update(1/60,false);s.parts.forEach((p,k)=>assert.deepEqual(Float32Array.from(p.attribute.array.subarray(p.start*3,(p.start+p.count)*3)),rest[k],'seat back to rest'));}
   assert(worst<=R2.SEAT_TILT+1e-4&&worstSlide<.002&&worstLift<1e-4,`seated: top ${worst.toFixed(4)} of h, foot slide ${worstSlide.toFixed(4)}, lift ${worstLift.toFixed(4)}`);
   console.log('PASS occupied seats: '+marked.length+' benches marked ('+n+' hit), top <= '+(worst*100).toFixed(1)+' % of h, feet slide '+worstSlide.toFixed(4)+' m, lift 0, back exactly');}
  // ---- kick-react3: the GPU readback path. Dress props' CPU arrays are "freed" (a fake GPU holds the only live copy): a hit reads the run
  // back once (not per frame), the motion goes to the GPU copy only, the restore puts the GPU copy back bit for bit, the CPU array is never read.
  {const gpuMem=new Map(),freedSet=new Set();let reads=0,writes=0;
   const dressSpecs=specs.filter(s=>s.dress);for(const s of dressSpecs)for(const p of s.parts)if(!gpuMem.has(p.attribute)){gpuMem.set(p.attribute,Float32Array.from(p.attribute.array));freedSet.add(p.attribute);}
   const gpu={read(a,first,dst,off,n){const m=gpuMem.get(a);if(!m)return false;reads++;dst.set(m.subarray(first,first+n),off);return true;},write(a,first,src,off,n){const m=gpuMem.get(a);if(!m)return false;writes++;m.set(src.subarray(off,off+n),first);return true;},freed:a=>freedSet.has(a)};
   const shared=new Set(all.filter(s=>!s.dress).flatMap(s=>s.parts.map(p=>p.attribute)));
   const r7=R2.createPropReactions(all,{gpu});const cpuBefore=new Map([...gpuMem.keys()].map(a=>[a,Float32Array.from(a.array)]));
   // play-snags (Dec 7 2026): warmGpu = one 3-float read-back + the same 3 floats written back, once; the GPU data is unchanged
   {const snap=new Map([...gpuMem].map(([a,m])=>[a,Float32Array.from(m)]));const r0=reads,w0=writes;
    assert.equal(r7.warmGpu(),true,'warmGpu finds a GPU-path dress buffer');assert.equal(reads-r0,1,'one read-back');assert.equal(writes-w0,1,'one write-back');
    for(const [a,m] of gpuMem)assert.deepEqual(m,snap.get(a),'warmGpu leaves the GPU data bit for bit');
    assert.equal(r7.warmGpu(),true);assert.equal(reads-r0,1,'warmGpu runs once');
    assert.equal(R2.createPropReactions(all,{}).warmGpu(),false,'no GPU access: nothing to warm');}
   let n=0,maxMove=0;const picks=['bench','table','crate','bike','bollard','planter','lamp','sign','net'];
   for(const kind of picks){const i=r7.specs().findIndex(s=>s.dress&&s.kind===kind&&!s.parts.some(p=>shared.has(p.attribute)));if(i<0)continue;const s=r7.specs()[i];
    const cx=(s.min.x+s.max.x)/2,cz=(s.min.z+s.max.z)/2,cy=s.min.y+Math.min(.6,(s.max.y-s.min.y)/2);if(r7.find(cx,cy,cz)!==i)continue;
    const rest=r7.partsNow(i).map(a=>Float32Array.from(a));const r0=reads;assert(r7.hit(cx,cy,cz,-38.6,5.6),kind+' gpu hit');
    const perHit=reads-r0;assert.equal(perHit,s.parts.length+0,kind+': one readback per part per hit');
    r7.update(.06,false);const mid=r7.partsNow(i);let m=0;mid.forEach((a,k)=>{for(let v=0;v<a.length;v++)m=Math.max(m,Math.abs(a[v]-rest[k][v]));});assert(m>1e-3,kind+' moved on the GPU copy');maxMove=Math.max(maxMove,m);
    const r1=reads;for(let k=0;k<90;k++)r7.update(1/60,false);assert.equal(r7.active,false);
    const back=r7.partsNow(i);back.forEach((a,k)=>assert.deepEqual(a,rest[k],kind+' GPU copy back to rest bit for bit'));assert.equal(reads-r1,back.length,'no readback while it reacts (only the partsNow check)');n++;}
   for(const [a,c] of cpuBefore)assert.deepEqual(Float32Array.from(a.array),c,'the CPU array is never written on the GPU path');
   assert(r7.stats.readbacks>0&&r7.stats.gpuWrites>0);
   // a missing buffer (chunk not resident): the sound only, nothing animates
   {const s=dressSpecs.find(s=>!s.parts.some(p=>shared.has(p.attribute))),i=r7.specs().indexOf(s);const keep=new Map(s.parts.map(p=>[p.attribute,gpuMem.get(p.attribute)]));for(const p of s.parts)gpuMem.delete(p.attribute);
    const cx=(s.min.x+s.max.x)/2,cz=(s.min.z+s.max.z)/2,cy=s.min.y+Math.min(.6,(s.max.y-s.min.y)/2);if(r7.find(cx,cy,cz)===i){const m0=r7.stats.gpuMissing;r7.update(5,false);assert(r7.hit(cx,cy,cz,-38.6,5.6));assert.equal(r7.stats.gpuMissing,m0+1);assert.equal(r7.active,false);}
    for(const [a,m] of keep)gpuMem.set(a,m);}
   // island props never take the GPU path
   assert(specs.slice(0,ISLAND).every(s=>!s.dress));
   console.log('PASS GPU readback path: '+n+' dress kinds hit with freed CPU arrays: one readback per part per hit ('+r7.stats.readbacks+' reads, '+r7.stats.gpuWrites+' range writes), moved up to '+maxMove.toFixed(3)+' m on the GPU copy, back bit for bit, CPU arrays untouched; missing buffer = sound only');}}
 world.dispose();
}
})().catch(e=>{console.error(e);process.exit(1);});

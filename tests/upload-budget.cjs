// Budgeted first-frame upload (lib/graphics/uploadBudget.ts, mem_upload, audit/MEMLOAD-NOV30.md). Run: node tests/upload-budget.cjs
// The slice plan admits every item exactly once, nearest first, within the byte budget; the gate draws every visible plain mesh (and
// the hidden static shadow proxies) once through the renderer's own render, restores every flag it touched, uploads each texture
// once, flushes per slice, waits for the shader compile (bounded), and is wired in Town behind memOn('upload').
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript'),T=req('three');
const load=f=>{const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('exports','module','require',code)(m.exports,m,s=>s==='../loadBeacon'?{beacon(){}}:s==='./loadDiag'?{loadDiag:()=>null,DIAG_OBJECT_CAP:40}:s.startsWith('.')&&fs.existsSync(path.join(base,path.dirname(f),s+'.ts'))?load(path.join(path.dirname(f),s+'.ts')):req(s));return m.exports;};
const U=load('lib/graphics/uploadBudget.ts');let n=0;const ok=(name,fn)=>{const r=fn();n++;console.log('ok   '+name);return r;};
const MB=1048576;
ok('plan: every item once, nearest first, slices within the budget (a bigger item alone)',()=>{
 let seed=7;const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
 for(let trial=0;trial<200;trial++){const items=Array.from({length:1+Math.floor(rnd()*80)},(_,id)=>({id,dist:Math.floor(rnd()*600),bytes:Math.floor(rnd()*rnd()*30*MB)}));
  const budget=(4+Math.floor(rnd()*16))*MB,slices=U.planUploadSlices(items,budget),flat=slices.flat();
  assert.equal(flat.length,items.length);assert.deepEqual(new Set(flat.map(i=>i.id)).size,items.length,'each once');
  for(let i=1;i<flat.length;i++)assert.ok(flat[i-1].dist<flat[i].dist||flat[i-1].dist===flat[i].dist&&flat[i-1].id<flat[i].id,'nearest first');
  for(const s of slices){const b=s.reduce((a,i)=>a+i.bytes,0);assert.ok(s.length>0);assert.ok(b<=budget||s.length===1,'within budget');}}
 assert.deepEqual(U.planUploadSlices([],MB),[]);});
function world(){
 const scene=new T.Scene(),meshes=[];
 const tex=new T.DataTexture(new Uint8Array(64*64*4),64,64);tex.needsUpdate=true;const shared=new T.MeshStandardMaterial({map:tex});
 for(let i=0;i<30;i++){const g=new T.BoxGeometry(1,1,1,8,8,8),m=new T.Mesh(g,i%3?shared:new T.MeshBasicMaterial());m.name='island-chunk-'+i+':0:a';m.position.set(i*20,0,0);m.frustumCulled=true;scene.add(m);meshes.push(m);}
 const hidden=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());hidden.visible=false;scene.add(hidden);// a hidden thing is not uploaded early
 const proxy=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());proxy.name='static-shadow-batch';proxy.visible=false;scene.add(proxy);
 const skinned=new T.SkinnedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial());scene.add(skinned);
 const inst=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4);scene.add(inst);
 const grp=new T.Group();grp.visible=false;const under=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());grp.add(under);scene.add(grp);
 return {scene,meshes,hidden,proxy,skinned,inst,under,tex};
}
function fakeRenderer(log){let rt=null;const compiled=[];
 const r={shadowMap:{enabled:true},autoClear:true,getRenderTarget:()=>rt,setRenderTarget:t=>{rt=t;},initTexture:t=>log.tex.push(t),getContext:()=>({flush:()=>log.flush++}),
  compileAsync:(sc,cam,target)=>{(log.compiled=log.compiled||[]).push([...sc.children]);log.target=target;return new Promise(res=>{compiled.push(res);});},finishCompile:()=>compiled.forEach(f=>f()),render:()=>{throw new Error('wrapped render must not be used');}};
 return r;}
ok('gate: draws each visible plain mesh + the shadow proxy once, nearest first, through the base render; restores everything',()=>{
 const w=world(),log={drawn:[],tex:[],flush:0,states:[]},r=fakeRenderer(log);
 w.proxy.position.x=300;w.proxy.updateMatrixWorld();// near the spawn (within PROXY_RADIUS)
 for(const m of w.meshes)m.onBeforeRender=function mine(){};
 const before=w.meshes.map(m=>[m.visible,m.frustumCulled,m.onBeforeRender]);
 const baseRender=function(holder,cam){assert.equal(this,r);assert.ok(holder.isScene&&holder.overrideMaterial);assert.equal(r.shadowMap.enabled,false,'no shadow pass');assert.ok(r.getRenderTarget(),'into the 1x1 target');
  for(const o of holder.children){assert.equal(o.visible,true);assert.equal(o.frustumCulled,false);assert.notEqual(o.parent,holder,'never re-parented');log.drawn.push(o);}};
 const g=U.createUploadGate(r,baseRender,w.scene,new T.PerspectiveCamera(),{x:300,z:0},{textures:true,view:null},80000);
 assert.ok(g.stats.slices>1,'several slices');assert.equal(g.pending(),true);
 let guard=0;while(g.stats.done<g.stats.slices&&guard++<500)g.step();
 const want=new Set([...w.meshes,w.proxy]);assert.equal(log.drawn.length,want.size);for(const o of log.drawn)assert.ok(want.has(o),'only visible plain meshes + proxy');
 for(const o of [w.hidden,w.skinned,w.inst,w.under])assert.ok(!log.drawn.includes(o));
 const d=log.drawn.filter(o=>o!==w.proxy).map(o=>Math.abs(o.position.x-300));for(let i=1;i<d.length;i++)assert.ok(d[i-1]<=d[i]+1e-9,'nearest the spawn first');
 w.meshes.forEach((m,i)=>{assert.equal(m.visible,before[i][0]);assert.equal(m.frustumCulled,before[i][1]);assert.equal(m.onBeforeRender,before[i][2]);});
 assert.equal(w.proxy.visible,false,'proxy hidden again');assert.equal(r.shadowMap.enabled,true);assert.equal(r.autoClear,true);assert.equal(r.getRenderTarget(),null);
 assert.equal(log.tex.filter(t=>t===w.tex).length,1,'the shared texture once');assert.equal(log.flush,g.stats.slices,'one flush per slice');
 assert.equal(log.compiled.length,g.stats.slices,'one compile per slice');assert.equal(log.target,w.scene,'against the real lights');
 assert.ok(!log.compiled.flat().includes(w.proxy),'the depth-only proxy is not compiled');assert.equal(log.compiled.flat().length,w.meshes.length);
 assert.equal(g.pending(),true,'waits for the shader compile');r.finishCompile();return new Promise(res=>setTimeout(res,0)).then(()=>{assert.equal(g.pending(),false);g.dispose();assert.equal(g.pending(),false);});});
ok('gate: a compile that never ends holds the first frame at most UPLOAD_COMPILE_WAIT_MS after the last slice',()=>{
 const w=world(),log={drawn:[],tex:[],flush:0},r=fakeRenderer(log);const g=U.createUploadGate(r,()=>{},w.scene,new T.PerspectiveCamera(),{x:0,z:0});
 while(g.stats.done<g.stats.slices)g.step();assert.equal(g.pending(),true);
 const now=performance.now;try{const t=now.call(performance);performance.now=()=>t+U.UPLOAD_COMPILE_WAIT_MS+1;assert.equal(g.pending(),false);}finally{performance.now=now;}});
ok('a static shadow proxy beyond PROXY_RADIUS of the spawn is left for the sun box to reach',()=>{
 const w=world();w.proxy.position.set(U.PROXY_RADIUS+50,0,0);w.proxy.updateMatrixWorld();const drawn=[];
 const g=U.createUploadGate(fakeRenderer({}),h=>drawn.push(...h.children),w.scene,null,{x:0,z:0});while(g.pending())g.step();assert.ok(!drawn.includes(w.proxy));});
ok('view scope: near the spawn or in the widened spawn view only; the warm scope uploads no textures',()=>{
 const cam=new T.PerspectiveCamera(40,1,1,500);cam.position.set(0,20,30);cam.lookAt(0,0,0);cam.updateMatrixWorld();const f=U.spawnFrustum(cam);
 assert.equal(U.inSpawnView(f,{x:0,z:0},new T.Vector3(0,0,U.VIEW_NEAR-1),0),true,'near, behind');
 assert.equal(U.inSpawnView(f,{x:0,z:0},new T.Vector3(0,0,-300),5),true,'ahead, far');
 assert.equal(U.inSpawnView(f,{x:0,z:0},new T.Vector3(0,0,300),5),false,'behind, far');
 assert.equal(U.inSpawnView(f,{x:0,z:0},new T.Vector3(0,0,-700),5),false,'beyond the far plane');
 const w=world(),log={tex:[]},r=fakeRenderer(log);const g=U.createUploadGate(r,()=>{},w.scene,null,{x:0,z:0},{textures:false,view:null});while(g.pending())g.step();assert.equal(log.tex.length,0);});
ok('a second gate skips what the first uploaded (the warm build, then Town)',()=>{
 const w=world(),r=fakeRenderer({drawn:[],tex:[],flush:0});const g1=U.createUploadGate(r,()=>{},w.scene,null,{x:0,z:0});while(g1.pending())g1.step();
 assert.equal(g1.pending(),false,'no camera: no compile wait');
 const extra=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());w.scene.add(extra);const drawn=[];
 const g2=U.createUploadGate(r,(h)=>drawn.push(...h.children),w.scene,null,{x:0,z:0});while(g2.pending())g2.step();
 assert.deepEqual(drawn,[extra]);});
ok('wiring: the warm build uploads in its own slices after its compile, behind memOn(upload), and stops when Town takes it',()=>{
 const s=fs.readFileSync(path.join(base,'lib/town/islandWarm.ts'),'utf8');
 assert.match(s,/if\(memOn\('upload'\)\)\{const sc=scene!,r=renderer;[\s\S]{0,900}const gate=createUploadGate\(r,r\.render,sc,null,startPointNow\(\)\/\* lastspot: the decided start \(resume spot or the square\) \*\/,\{textures:false,view:null\},paceOk\?paceSliceBytes\(pb\):undefined,freeup\?m=>freeChunksAfterUpload\(sc,m,true\):undefined\);/);/* fl_pace (Dec 1): default slices unless &fl_pace=1 */
 assert.match(s,/gate\.step\(\);progStep\(\);slices\+\+;yield;if\(\(phase as Phase\)!=='compiling'\)\{gate\.dispose\(\);return false;\}\}/);/* prog-bg added progStep; fl_pace's paced branch sits before it */
 assert.ok(s.indexOf('dropStandIns();\n  // mem_upload')>s.indexOf('compiling=job;yield job;'),'after the compile');
 assert.match(fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8'),/const INITIAL_SPAWN=\{x:103,z:-20\};/,'same spawn as Town');});
ok('wiring: Town captures the base render first, builds the gate behind memOn(upload), one slice per frame before the first frame',()=>{
 const s=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');
 const made=s.indexOf("renderer=warm?.renderer??new T.WebGLRenderer("),cap=s.indexOf('const baseRender=renderer.render;');assert.ok(made>0&&cap>made,'captured right after creation');
 for(const w of ['createComicLook','createViewGate(renderer'])if(s.indexOf(w)>0)assert.ok(s.indexOf(w)>cap,w+' wraps after the capture');
 assert.match(s,/if\(memOn\('upload'\)\)\{try\{[^\n]*?uploadGate=createUploadGate\(renderer,baseRender,scene,null,sceneSpawn,\{textures:gateMode!=='geo'&&gateMode!=='notex',view:camera,realMaterials:gateMode==='notex',\.\.\.\(poOn\('tex'\)\?\{texView:camera,onDefer:poDeferTextures\}:\{\}\)\},poOn\('mix'\)\?PO_SLICE_BYTES:undefined,freeup\?m=>freeChunksAfterUpload\(scene,m\):undefined\);/);
 assert.match(s,/function animate\(now:number\)\{\n(?:      if\(firstFrame&&groundGate&&!disposed\)[^\n]*\n)?      if\(firstFrame&&uploadGate\?\.pending\(\)&&!disposed\)\{frame=requestAnimationFrame\(animate\);if\(!document\.hidden&&!glGone\)(?:uploadGate\.step\(\);|\{uploadGate\.step\(\);l2Tick\(\);\})last=now;accumulator=0;return;\}/);
 const M=load('lib/memSwitches.ts');assert.equal(M.memOn('upload','?x=1'),true);assert.equal(M.memOn('upload','?mem_upload=0'),false);assert.equal(M.memOn('upload','?mem=0'),false);assert.equal(M.memOn('gap','?mem_upload=0'),true);for(const k of ['freeup','slices','calm','links'])assert.equal(M.memOn(k,'?x=1'),false,k+' off on the default (device) path');});
setTimeout(()=>console.log(`\n${n} upload-budget checks passed`),20);

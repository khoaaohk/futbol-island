// mem_freeup + mem_slices (Nov 30 2026; lib/graphics/freeAtUpload.ts, geometryCopies.freeUploadedNow, uploadBudget afterSlice / only).
// Run: node tests/mem-freeup.cjs
// 1. freeUploadedNow: frees exactly once, only eligible attributes (uploaded, static, version 0, not keepCpu), never before upload,
//    keepShape keeps positions + index (the shadow proxies copy them at Town's mount).
// 2. freeChunksAfterUpload: nothing until the scene's fishing backdrop is ready; only top-level uploaded island chunks.
// 3. Play tapped early: the warm gate stopped part way; the ground gate (scope.only) uploads the rest in slices within the budget,
//    each slice's chunks freed right after their own upload (upload marks first), so the bake then uploads nothing.
// 4. Town / islandWarm wiring: the bake waits for the ground gate; the warm build builds the backdrop before freeing.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript'),T=req('three');
const tr=f=>ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const load=(f,map)=>{const m={exports:{}};new Function('exports','module','require','process',tr(f))(m.exports,m,s=>s in map?map[s]:req(s),{env:{NODE_ENV:'production'}});return m.exports;};
const G=load('lib/graphics/geometryCopies.ts',{'../loadSwitches':{loadSwitchOff:()=>false}});G.installUploadMarks();
let backdropReady=false;const built=[];
const FB={isChunk:o=>o instanceof T.Mesh&&o.name.startsWith('island-chunk-'),sharedBackdrop:s=>({step:()=>{backdropReady=true;built.push(s);return true;}}),sharedBackdropReady:()=>backdropReady};
const F=load('lib/graphics/freeAtUpload.ts',{'../memSwitches':{memOn:()=>true},'./geometryCopies':G,'./fishingBackdrop':FB});
// night-trim (Dec 9 2026): uploadBudget.ts imports ../lagSwitches (5bb30c400, lag_warmmiss part 2, Dec 3) and ./load2 since this test was written;
// the real modules are loaded here (Node: no window, so every switch is at its default), as the page would see them.
const LS=load('lib/lagSwitches.ts',{'./graphics/pxClass':load('lib/graphics/pxClass.ts',{})}),L2=load('lib/graphics/load2.ts',{'../lagSwitches':LS});
const U=load('lib/graphics/uploadBudget.ts',{'../loadBeacon':{beacon(){}},'./loadDiag':{loadDiag:()=>null,DIAG_OBJECT_CAP:40},'../lagSwitches':LS,'./load2':L2});
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok   '+name);};
const MB=1048576;
const geo=(verts)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(verts*3).map((_,i)=>i%5),3));
 g.setAttribute('normal',new T.BufferAttribute(new Float32Array(verts*3).fill(.5),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(verts*3).fill(.25),3));
 g.setIndex(new T.BufferAttribute(new Uint32Array(verts).map((_,i)=>i),1));return g;};
const upload=g=>{for(const k in g.attributes)g.attributes[k].onUploadCallback();g.index?.onUploadCallback();};
const chunk=(i,verts=4000)=>{const m=new T.Mesh(geo(verts),new T.MeshBasicMaterial());m.name=`island-chunk-${i}:0:a`;m.position.x=i*10;return m;};

ok('freeUploadedNow: uploaded + eligible only, exactly once, bounds first; never before upload; keepCpu / dynamic stay',()=>{
 const a=chunk(0),notUp=chunk(1),kept=chunk(2),dyn=chunk(3);upload(a.geometry);upload(kept.geometry);upload(dyn.geometry);
 G.keepCpu(kept.geometry.attributes.color);dyn.geometry.attributes.normal.setUsage(T.DynamicDrawUsage);
 const bytesA=4000*12*3+4000*4;
 const freed=G.freeUploadedNow([a,notUp,kept,dyn]);
 assert.equal(G.isFreed(a.geometry.attributes.position),true);assert.equal(G.isFreed(a.geometry.index),true);assert.ok(a.geometry.boundingSphere&&a.geometry.boundingSphere.radius>0,'bounds kept');
 for(const k of ['position','normal','color'])assert.equal(G.isFreed(notUp.geometry.attributes[k]),false,'never before upload');
 assert.equal(G.isFreed(kept.geometry.attributes.color),false,'keepCpu attribute');assert.equal(G.isFreed(kept.geometry.attributes.normal),true);
 assert.equal(G.isFreed(dyn.geometry.attributes.normal),false,'dynamic');
 assert.equal(freed,bytesA+(4000*12*2+4000*4)+(4000*12*2+4000*4));
 const reads=G.geometryFreeStats.reads;assert.equal(G.freeUploadedNow([a,kept,dyn]),0,'a second call frees nothing');assert.equal(G.geometryFreeStats.reads,reads,'and reads nothing freed');
 assert.equal(a.geometry.attributes.position.array.constructor,Float32Array,'array type kept');});
ok('keepShape: positions + index stay (the static shadow proxies copy them), normals / colours go',()=>{
 const c=chunk(4);upload(c.geometry);G.freeUploadedNow([c],true);
 assert.equal(G.isFreed(c.geometry.attributes.position),false);assert.equal(G.isFreed(c.geometry.index),false);
 assert.equal(G.isFreed(c.geometry.attributes.normal),true);assert.equal(G.isFreed(c.geometry.attributes.color),true);
 G.freeUploadedNow([c]);assert.equal(G.isFreed(c.geometry.attributes.position),true,'the later full free takes the rest');});
ok('freeChunksAfterUpload: nothing before the backdrop is ready; top-level uploaded chunks only',()=>{
 const scene=new T.Scene(),up=chunk(5),notUp=chunk(6),nested=chunk(7),other=new T.Mesh(geo(4000),new T.MeshBasicMaterial());other.name='prop';
 const grp=new T.Group();grp.add(nested);scene.add(up,notUp,grp,other);for(const m of [up,nested,other])upload(m.geometry);
 backdropReady=false;assert.equal(F.freeChunksAfterUpload(scene),0);assert.equal(G.isFreed(up.geometry.attributes.position),false,'backdrop first');
 assert.equal(F.prepareBackdropForFree(scene),true);assert.ok(F.freeChunksAfterUpload(scene)>0);
 assert.equal(G.isFreed(up.geometry.attributes.position),true);for(const m of [notUp,nested,other])assert.equal(G.isFreed(m.geometry.attributes.position),false);});
ok('Play early: the ground gate uploads the rest within the budget, freeing each slice before the next; nothing left for the bake',()=>{
 backdropReady=true;const scene=new T.Scene(),chunks=[];for(let i=0;i<40;i++){const c=chunk(100+i,20000);scene.add(c);chunks.push(c);}// 40 x ~1.0 MB
 const events=[];let drawn=0;
 const r={shadowMap:{enabled:true},autoClear:true,getRenderTarget:()=>null,setRenderTarget(){},initTexture(){},getContext:()=>({flush(){}})};
 const base=function(holder){let b=0;for(const o of holder.children){assert.equal(G.isFreed(o.geometry.attributes.position),false,'drawn before its free');upload(o.geometry);for(const k in o.geometry.attributes)b+=o.geometry.attributes[k].array.byteLength;b+=o.geometry.index.array.byteLength;drawn++;}events.push(['up',b,holder.children.length]);};
 const budget=4*MB,free=m=>{const f=F.freeChunksAfterUpload(scene,m);events.push(['free',f,m.length]);return f;};
 const warm=U.createUploadGate(r,base,scene,null,{x:0,z:0},{textures:false,view:null},budget,m=>F.freeChunksAfterUpload(scene,m,true));
 warm.step();warm.step();// Play tapped at slice 2
 const left=chunks.filter(c=>!G.isUploaded(c.geometry.attributes.position));assert.ok(left.length>20,'most of the island not uploaded yet');
 const ground=U.createUploadGate(r,base,scene,null,{x:0,z:0},{textures:false,view:null,only:scene.children.slice(),label:'ground'},budget,free);
 events.length=0;while(ground.pending())ground.step();
 const ups=events.filter(e=>e[0]==='up');const leftBytes=ups.reduce((a,e)=>a+e[1],0);assert.equal(leftBytes,left.length*800000,'exactly the rest');assert.ok(ups.length>=Math.ceil(leftBytes/budget)&&ups.length>1,'several slices');
 for(const [,b] of ups)assert.ok(b<=budget,'no slice over the budget: '+b);
 for(let i=0;i<events.length;i+=2){assert.equal(events[i][0],'up');assert.equal(events[i+1][0],'free');assert.ok(events[i+1][1]>0,'each slice freed before the next');}
 assert.equal(ground.stats.maxSlice<=budget,true);
 for(const c of chunks)assert.equal(G.isUploaded(c.geometry.attributes.position),true,'all on the GPU: the bake uploads nothing');
 // warm slices kept positions / index; the rest of the island's copies are gone now
 assert.equal(F.freeChunksAfterUpload(scene)>0,true,'Town mount frees what the warm build kept (positions + index)');
 for(const c of chunks)for(const k of ['position','normal','color'])assert.equal(G.isFreed(c.geometry.attributes[k]),true);});
ok('wiring: Town bakes after the ground gate, frees before the bake / per slice / after frame 0; the warm build builds the backdrop first',()=>{
 const town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8'),warm=fs.readFileSync(path.join(base,'lib/town/islandWarm.ts'),'utf8');
 assert.match(town,/const shoreWait=memOn\('upload'\)&&memPhoneOn\('slices'\)\?shorePendingBytes\(scene\):0;/);
 // fastload-2: with nothing pending the shore bakes at once (bakeShore), or with fl_shore just after frame 0 (flDefer): never before the ground gate
 assert.match(town,/const bakeOrLate=\(\)=>\{if\(!flShore\)\{bakeShore\(\);return;\}if\(!shoreLate\)\{shoreLate=flDefer\(\);beacon\('shore:late'\);\}\};/);
 assert.match(town,/if\(shoreWait>0\)beacon\(`shore:defer \$\{fmb\(shoreWait\)\}MB`\);else bakeOrLate\(\);/);
 assert.match(town,/if\(groundGate\.pending\(\)\)\{groundGate\.step\(\);return;\}[^\n]*groundGate\.dispose\(\);groundGate=null;bakeOrLate\(\);makeTownGate\(\);return;\}/);
 assert.match(town,/if\(freeup\)\{beacon\('free:backdrop'\);prepareBackdropForFree\(scene,Infinity\);/);
 assert.ok(town.indexOf('createStaticShadowBatches(renderer,scene')<town.indexOf("prepareBackdropForFree(scene,Infinity)"),'shadow proxies copy positions before the mount free');
 assert.match(warm,/if\(freeup\)\{bootMark\('warm:backdrop'\);while\(!prepareBackdropForFree\(scene!,8\)\)/);
 assert.match(warm,/freeup\?m=>freeChunksAfterUpload\(sc,m,true\):undefined/);
 const fm=fs.readFileSync(path.join(base,'lib/graphics/focusMode.ts'),'utf8');assert.ok(!fm.includes('createFishingBackdrop(scene)'),'focus mode uses the shared (pre-built) backdrop');});
console.log(`\n${n} mem-freeup checks passed`);

#!/usr/bin/env node
// prog-bg (Dec 1 2026): (1) fl_prog switch (both paths, `&fl_prog=0` off); (2) lib/graphics/progWarm.ts depthKey / depthTwins (the shadow
// pass's depth material per caster); (3) createProgWarm's queue on a fake renderer: KHR = several compiles per slice within SLICE_MS and
// completion polled only through isReady; no KHR = at most one NEW program per slice and GAP_MS between two; depth twins compiled with a
// render target bound and a fog-free light scene; nothing disposed (programs stay cached); (4) islandWarm wiring; (5) staleness of the
// generated program list lib/graphics/progList.json (recipes == PROG_RECIPES; every custom program key in it still exists in lib/).
// usage: node tests/prog-bg.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(file,stubs={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:id in stubs?stubs[id]:req(id));return m.exports;}

// ── 1. switch ──
{const fl=(search,packs)=>{globalThis.location={search};return tsLoad('lib/fastload.ts',{'./prebuiltPath':{prebuiltWanted:()=>packs,prebuiltPathPacks:()=>packs}});};
 assert.equal(fl('',false).flOn('prog'),true,'rc-on (Dec 2 2026): on by default (device path)');assert.equal(fl('',true).flOn('prog'),true,'rc-on: on by default (packs)');assert.equal(fl('?fl_prog=0',false).flOn('prog'),false,'fl_prog=0 off (device path)');
 assert.equal(fl('?fl_prog=1',false).flOn('prog'),true,'fl_prog=1: on for the device path too');assert.equal(fl('?fl_prog=1',true).flOn('prog'),true,'fl_prog=1: on for packs');
 assert.equal(fl('?fl_prog=0',true).flOn('prog'),false,'fl_prog=0 = fastload-2');assert.match(fl('?fl_prog=1&fl_pace=0',true).flSummary(),/G$/,'beacon letter');assert.match(fl('',true).flSummary(),/GQ$/,'rc-on: G + Q by default');
 const m=fl('?fl_prog=1',true);assert.equal(m.paceIdle(),false);m.paceSlice(true);assert.equal(m.paceIdle(),true);m.paceSlice(false);assert.equal(m.paceIdle(),false);}

// ── 2/3. progWarm ──
const marks=[];let comicScenes=null;
const stub=n=>()=>{throw new Error('recipe factory not stubbed: '+n);};
const P=tsLoad('lib/graphics/progWarm.ts',{'./safeCompileAsync':{},'./depthTwins':tsLoad('lib/graphics/depthTwins.ts'),'./player':{createPlayer:stub('player')},'./beanLook':{defaultBeanLookFor:()=>({}),DEFAULT_CASUAL_OUTFIT:{}},'./skyDome':{createSkyDome:stub('sky')},'./characterArrival':{createCharacterArrival:stub('arr')},
 './jetExhaust':{createJetExhaust:stub('jet')},'./rideTrail':{createRideTrail:stub('rt')},'./flightTrail':{createFlightTrail:stub('ft')},'./forceField':{createForceFields:stub('ff')},
 './manholeCovers':{createManholeCovers:stub('mh')},'../town/teachingGround':{createTeachingGround:stub('tg')},'./farFade':{bindFarFade:()=>{}},'./groundTint':{applyGroundTint:m=>m},'./comicGround':{pitchTurf:()=>true},'../town/shoreHills/gate':{cove:()=>null},'./trafficVehicles':{buildVehicleGeometry:stub('car'),createVehicleMaterial:stub('car'),CAR_STYLES:['sedan']},'./comicLook':{comicWarmScenes:()=>comicScenes,comicOn:()=>true},'./softLines':{softLineGeometry:()=>new T.BufferGeometry(),softLines:m=>m},'@/lib/boot/perfMarks':{bootMark:s=>marks.push(s)}});
{const {depthKey,DEPTH_SIDE}=P;
 assert.equal(DEPTH_SIDE[T.FrontSide],T.BackSide);assert.equal(DEPTH_SIDE[T.DoubleSide],T.DoubleSide);
 const std=new T.MeshStandardMaterial();const k1=depthKey(new T.Mesh(new T.BoxGeometry(),std),std);
 assert.equal(depthKey(new T.Mesh(new T.BoxGeometry(),std),new T.MeshStandardMaterial()),k1,'same state, same key');
 assert.notEqual(depthKey(new T.Mesh(new T.BoxGeometry(),std),new T.MeshStandardMaterial({side:T.DoubleSide})),k1,'side');
 assert.notEqual(depthKey(new T.Mesh(new T.BoxGeometry(),std),new T.MeshStandardMaterial({map:new T.Texture()})),k1,'map (three copies material.map onto the depth material)');
 const im=new T.InstancedMesh(new T.BoxGeometry(),std,2);assert.notEqual(depthKey(im,std),k1,'instanced');const k2=depthKey(im,std);im.setColorAt(0,new T.Color());assert.notEqual(depthKey(im,std),k2,'instance colour');
 const cm=new T.Mesh(new T.BoxGeometry(),std);cm.customDepthMaterial=new T.MeshDepthMaterial();assert.notEqual(depthKey(cm,std),k1,'custom depth material');}
{const {depthTwins}=P;const sc=new T.Scene(),g=new T.BoxGeometry(),m=new T.MeshStandardMaterial();
 const a=new T.Mesh(g,m),b=new T.Mesh(g,m),c=new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide})),hid=new T.Mesh(g,new T.MeshStandardMaterial({side:T.BackSide})),no=new T.Mesh(g,m);
 const custom=new T.MeshDepthMaterial();custom.onBeforeCompile=()=>{};const d=new T.Mesh(g,m);d.customDepthMaterial=custom;
 for(const o of [a,b,c,hid,d])o.castShadow=true;hid.visible=false;sc.add(a,b,c,hid,no,d);
 const sk=new T.SkinnedMesh(g,m);sk.castShadow=true;sc.add(sk);
 const {twins,skipped}=depthTwins(sc);
 assert.equal(twins.length,3,'a+b share a key; hidden and non-casters skipped');assert.equal(skipped,1,'skinned skipped');
 assert.ok(twins.some(t=>t.material===custom),'custom depth material kept as the same instance (its hook is in the key)');
 const dbl=twins.find(t=>t.userData.progDepth.side===T.DoubleSide);assert.ok(dbl&&dbl.material.isMeshDepthMaterial&&dbl.material.depthPacking===T.RGBADepthPacking,'fresh RGBA depth material');
 assert.equal(twins.find(t=>t.material!==custom&&t.userData.progDepth.side===T.BackSide).geometry,g,'twins share the caster geometry (nothing uploaded)');
 const again=depthTwins(sc,new Set(twins.map(()=>'x')));assert.equal(again.twins.length,3,'seen set is per call unless shared');}
function fakeRenderer(parallel){
 const programs=[],props=new WeakMap();let target=null;const calls=[];
 const r={extensions:{get:n=>n==='KHR_parallel_shader_compile'&&parallel?{}:null},info:{programs},properties:{get:m=>{if(!props.has(m))props.set(m,{});return props.get(m);}},
  getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},calls,syncGetters:0,
  compile(scene,camera,targetScene){const fog=!!(targetScene||scene).fog;scene.traverse(o=>{const mm=o.material;if(!mm)return;for(const x of Array.isArray(mm)?mm:[mm]){
   const key=x.type+'|'+x.side+'|'+(target?'rt':'screen')+'|'+(fog&&x.fog!==false?'fog':'')+'|'+(o.isInstancedMesh?'i':'m');calls.push(key);
   let p=programs.find(q=>q.cacheKey===key);if(!p){let done=false;p={cacheKey:key,isReady:()=>done,finish:()=>{done=true;}};programs.push(p);}r.properties.get(x).currentProgram=p;}});}};
 return r;}
async function queue(parallel){
 marks.length=0;comicScenes=null;
 const r=fakeRenderer(parallel),bg=new T.Color(),fog=new T.Fog(bg,1,2),sun=new T.DirectionalLight();sun.castShadow=true;
 const disposed=[];const mk=(side,cast)=>{const m=new T.MeshBasicMaterial({side});m.addEventListener('dispose',()=>disposed.push(m));const o=new T.Mesh(new T.BoxGeometry(),m);o.castShadow=cast;return o;};
 const recipes=[{id:'a',make:()=>[mk(T.FrontSide,true),mk(T.FrontSide,false)]},{id:'b',make:()=>[mk(T.DoubleSide,false)]},{id:'bad',make:()=>{throw new Error('x');}}];
 const pw=P.createProgWarm(r,bg,fog,[new T.HemisphereLight(),sun],{recipes});
 assert.ok(marks.includes('prog:skip bad'),'a failing recipe is skipped, not fatal');assert.match(marks.find(s=>s.startsWith('prog:start')),parallel?/ k$/:/ s$/);
 return {r,pw,disposed};}
(async()=>{
 {const {r,pw,disposed}=await queue(true);
  pw.step();assert.ok(pw.stats.done>=3,'KHR: several compiles in one slice (within SLICE_MS)');
  while(pw.stats.done<pw.stats.items)pw.step();
  assert.ok(r.calls.some(k=>k.startsWith('MeshDepthMaterial')&&k.includes('|rt|')&&!k.includes('fog')),'depth twin: render target bound, fog-free lights scene');
  assert.ok(r.calls.filter(k=>k.startsWith('MeshBasicMaterial')).every(k=>k.includes('|screen|fog|')),'scene proxies: canvas target, the warm fog');
  assert.equal(r.getRenderTarget(),null,'render target restored');
  pw.step();assert.ok(pw.pending(),'waits for completion (isReady polls only)');assert.ok(!marks.some(s=>s.startsWith('prog:end')));
  for(const p of r.info.programs)p.finish();pw.step();assert.ok(!pw.pending());assert.ok(marks.some(s=>/^prog:end \d+ \d+ms$/.test(s)));
  assert.equal(disposed.length,0,'no proxy material disposed: programs stay in the cache');
  const n=r.info.programs.length;pw.step();assert.equal(r.info.programs.length,n,'nothing after the end');}
 {const {r,pw}=await queue(false);
  pw.step();assert.equal(r.info.programs.length,1,'no KHR: one new program per slice');
  pw.step();assert.equal(r.info.programs.length,1,'... and none within GAP_MS');
  await new Promise(res=>setTimeout(res,P.GAP_MS+15));pw.step();assert.equal(r.info.programs.length,2,'next one after GAP_MS');
  pw.dispose();await new Promise(res=>setTimeout(res,P.GAP_MS+15));pw.step();assert.equal(r.info.programs.length,2,'disposed: stops');assert.equal(pw.pending(),false);}
 {marks.length=0;const r=fakeRenderer(true),q=new T.Scene();q.add(new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({toneMapped:false})));
  comicScenes={scenes:[q],camera:new T.OrthographicCamera(),post:true};const pw=P.createProgWarm(r,new T.Color(),null,[],{recipes:[]});
  while(pw.stats.done<pw.stats.items)pw.step();assert.deepEqual(r.calls.map(k=>k.split('|')[2]),['screen','rt'],'comic composite: canvas, and the post target when aa=post');}

 // ── 4. islandWarm wiring ──
 {const s=fs.readFileSync(path.join(base,'lib/town/islandWarm.ts'),'utf8');
  assert.match(s,/if\(renderer&&(?:!lw&&)?flOn\('prog'\)&&\(paceIdle\(\)\|\|prebuiltPathPacks\(\)\)\)/,'started from the first slice, behind the switch');
  assert.match(s,/progStep\(\);yield r\.value instanceof Promise/,'stepped once per build slice');
  assert.match(s,/gate\.step\(\);progStep\(\)/,'stepped in the upload slices');
  assert.match(s,/prog\.addDepth\(scene\)/,'island shadow-depth twins queued at the compile');
  assert.match(s,/flOn\('prelink'\)&&!prog/,'fl_prelink stand-ins only when fl_prog is off (same programs)');
  assert.match(s,/paceIdle\(\)/,'keeps going only in idle (title) slices after the build');
  assert.match(s,/const progStep=\(\)=>\{(?:if\(lw\)try\{lw\.tick\([^;]*\);\}catch\{(?:\/\*(?:[^*]|\*(?!\/))*\*\/)?\})?if\(!prog\|\|!\(paceIdle\(\)\|\|prebuiltPathPacks\(\)\)\)return;/,'eager slices step it only on the packs path (device path: CPU-bound build)');
  assert.match(s,/phase='taken';bootMark\('warm:taken'\);[\s\S]{0,400}prog\.dispose\(\)/,'Town taking the island drops the proxies');
  assert.match(s,/phase='disposed';build=null;prog\?\.dispose\(\)/,'dispose drops them too');}

 // ── 5. staleness of the generated list ──
 {const list=JSON.parse(fs.readFileSync(path.join(base,'lib/graphics/progList.json'),'utf8'));const src=fs.readFileSync(path.join(base,'lib/graphics/progWarm.ts'),'utf8');
  const ids=[...src.matchAll(/\{id:'([\w-]+)',make:/g)].map(m=>m[1]);assert.deepEqual(list.recipes,ids,'progList.json recipes == PROG_RECIPES (rerun tests/_prog-list.cjs)');
  assert.deepEqual(P.PROG_RECIPES.map(r=>r.id),ids);
  const all=[];const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else if(/\.tsx?$/.test(e.name))all.push(fs.readFileSync(f,'utf8'));}};walk(path.join(base,'lib'));const text=all.join('\n');
  // a custom key (customProgramCacheKey) is written literally or as a template ('bean-depth-'+kind+'-v1'): its leading words and its
  // version suffix must still be in lib/; a bumped version or a renamed hook fails here (regenerate the list from a new capture)
  for(const k of list.keys){if(!k.custom)continue;const seg=k.custom.split('|')[0].split(':')[0],w=seg.split('-');let ok=text.includes(seg);
   for(let n=w.length-1;!ok&&n>=2;n--)ok=text.includes(w.slice(0,n).join('-')+'-');const v=/-(v\d+)$/.exec(seg);if(v)ok=ok&&text.includes('-'+v[1]+"'");
   assert.ok(ok,'custom program key still in lib/: '+k.custom);}
  assert.ok(list.keys.length>=20,'the list holds the critical-path programs');}
 console.log('prog-bg: all checks passed');
})().catch(e=>{console.error(e);process.exit(1);});

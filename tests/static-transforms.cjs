#!/usr/bin/env node
// lag_static / lag_shvis / lag_cull (Dec 2 2026, LAG-JS-DEC2): two identical seeded scene graphs, one with the old walk (hiddenTransformGate
// without the switches) and one with lib/graphics/staticTransforms.ts, get the same mutations every frame: continuous movers, rare
// one-off moves (doors), manual-matrix writes without flags, matrixAutoUpdate flips, children added / removed / re-parented, viewGate-
// style hide-for-one-render, app visibility toggles, castShadow toggles, explicit updateMatrixWorld / getWorldPosition calls between
// frames. After every walk EVERY node's matrix and matrixWorld must be bit-equal between the two; the shadow pass must draw the same
// casters and three's cull the same meshes; the pruned walk must actually skip work. Run: node tests/static-transforms.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const T=require('three');
let clock=0;const perf={now:()=>clock};
const load=(file,req)=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,require:n=>req[n]??require(n),performance:perf,console,URLSearchParams,WeakSet,WeakMap,Map,Set,Math,Object});return m.exports;};
const ST=load('lib/graphics/staticTransforms.ts',{three:T});
const lagOff={lagOn:()=>false},lagOnAll={lagOn:()=>true};
const gateWith=lag=>load('lib/graphics/hiddenTransformGate.ts',{three:T,'../lagSwitches':lag,'./staticTransforms':ST}).createHiddenTransformGate;
const rng=seed=>{let s=seed>>>0;return ()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};};
const geo=new T.BoxGeometry(1,1,1);geo.computeBoundingSphere();
function build(seed){const r=rng(seed),scene=new T.Scene(),all=[scene];
 const mk=(depth)=>{const k=r();let o;if(k<.35&&depth>0)o=new T.Mesh(geo);else if(k<.8)o=new T.Group();else o=new T.Object3D();
  o.position.set((r()-.5)*400,r()*10,(r()-.5)*400);o.rotation.set(0,r()*6,0);o.scale.setScalar(.5+r());o.name='n'+all.length;o.castShadow=r()<.4;
  if(r()<.25){o.matrixAutoUpdate=false;o.updateMatrix();}all.push(o);
  if(depth<4){const n=depth===0?6:Math.floor(r()*4);for(let i=0;i<n;i++){const c=mk(depth+1);if(depth>0)c.position.multiplyScalar(.02);if(!c.matrixAutoUpdate)c.updateMatrix();o.add(c);}}
  if(r()<.08&&o.isGroup)o.visible=false;return o;};
 for(let i=0;i<40;i++)scene.add(mk(0));
 for(let i=0;i<30;i++){const m=new T.Mesh(geo);m.name='chunk'+i;m.position.set((r()-.5)*600,0,(r()-.5)*600);m.castShadow=i%3!==0;m.matrixAutoUpdate=false;m.updateMatrix();scene.add(m);all.push(m);}
 return {scene,all};}
const fakeRenderer=()=>{const drawn=[];return {drawn,shadowMap:{type:T.PCFShadowMap,enabled:true,render(lights,world){drawn.length=0;const walk=o=>{if(!o.visible)return;if(o.isMesh&&o.castShadow)drawn.push(o.name);for(const c of o.children)walk(c);};walk(world);}}};};
const project=(scene,cam)=>{const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)),out=[];
 const walk=o=>{if(!o.visible)return;if(o.isMesh&&(!o.frustumCulled||fr.intersectsObject(o)))out.push(o.name);for(const c of o.children)walk(c);};walk(scene);return out;};
// one "render" as three does it: walk, camera, onBeforeRender, project, shadow pass, onAfterRender
function render(w,cam){w.scene.updateMatrixWorld();cam.updateMatrixWorld();w.scene.onBeforeRender(w.renderer,w.scene,cam,null);const drawn=project(w.scene,cam);w.renderer.shadowMap.render([],w.scene,cam);const shadow=w.renderer.drawn.slice();w.scene.onAfterRender(w.renderer,w.scene,cam);return {drawn,shadow};}
let totalFrames=0,skipped=0,walkedRecs=0,plans=0,shv=0,culled=0;
for(const seed of [11,22,33,44]){
 const A=build(seed),B=build(seed);A.renderer=fakeRenderer();B.renderer=fakeRenderer();
 const gA=gateWith(lagOff)(A.scene,A.renderer),gB=gateWith(lagOnAll)(B.scene,B.renderer);assert(!gA.statics&&gB.statics,'switches pick the path');
 const r=rng(seed*3+7),n=A.all.length,movers=[];for(let i=0;i<15;i++)movers.push(1+Math.floor(r()*(n-1)));
 const cam=new T.PerspectiveCamera(60,.6,.5,300);
 const same=(frame,what)=>{assert.equal(A.all.length,B.all.length);for(let i=0;i<A.all.length;i++){const a=A.all[i],b=B.all[i];const ea=a.matrixWorld.elements,eb=b.matrixWorld.elements,la=a.matrix.elements,lb=b.matrix.elements;
  for(let k=0;k<16;k++){if(ea[k]!==eb[k])assert.fail(`seed ${seed} frame ${frame} ${what}: ${a.name} matrixWorld differs`);if(a.matrixAutoUpdate&&la[k]!==lb[k]&&a.parent&&visibleChain(a))assert.fail(`seed ${seed} frame ${frame}: ${a.name} matrix differs`);}}};
 const visibleChain=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
 for(let frame=0;frame<700;frame++){clock+=33;
  const apply=(W,fn)=>fn(W.all,W.scene);
  const rnd=[];for(let i=0;i<24;i++)rnd.push(r());
  const pick=x=>1+Math.floor(x*(n-1));
  for(const W of [A,B])apply(W,(all,scene)=>{
   for(const i of movers){const o=all[i];if(o.matrixAutoUpdate)o.position.x+=.01;else{o.matrix.elements[12]+=.01;if(i%2)o.matrixWorldNeedsUpdate=true;}}// manual writes, half without the flag
   if(rnd[0]<.05)all[pick(rnd[1])].rotation.y+=.3;// a door
   if(rnd[2]<.02){const o=all[pick(rnd[3])];o.matrixAutoUpdate=!o.matrixAutoUpdate;if(!o.matrixAutoUpdate)o.updateMatrix();}
   if(rnd[4]<.03){const p=all[pick(rnd[5])];if(p.children.length<8){const c=new T.Mesh(geo);c.name='x'+frame;c.position.set(1,2,3);if(rnd[6]<.5){c.matrixAutoUpdate=false;c.matrix.makeTranslation(4,5,6);}p.add(c);all.push(c);}}
   if(rnd[7]<.02){const p=all[pick(rnd[8])];const c=p.children[0];if(c&&c.children.length===0&&!all.slice(0,n).includes(c))p.remove(c);}
   if(rnd[9]<.01){const o=all[pick(rnd[10])],to=all[pick(rnd[11])];let ok=o!==scene&&o.parent;for(let p=to;p;p=p.parent)if(p===o)ok=false;if(ok)to.attach(o);}
   if(rnd[12]<.04){const o=all[pick(rnd[13])];o.visible=!o.visible;}
   if(rnd[14]<.03){const o=all[pick(rnd[15])];o.castShadow=!o.castShadow;}
   if(rnd[16]<.05){const o=all[pick(rnd[17])];o.getWorldPosition(new T.Vector3());}
   if(rnd[18]<.03){const o=all[pick(rnd[19])];o.updateMatrixWorld(rnd[20]<.5);}
   // area streaming: a chunk arrives on / leaves the scene itself (non-auto, matrix set, no flag)
   if(rnd[23]<.03){const c=new T.Mesh(geo);c.name='area'+frame;c.matrixAutoUpdate=false;c.matrix.makeTranslation(frame%50*7-150,0,frame%30*9-120);scene.add(c);all.push(c);}
   if(rnd[23]>.985){const c=scene.children.find(o=>o.name.startsWith('area'));if(c)scene.remove(c);}
  });
  cam.position.set(Math.sin(frame*.05)*150,40,Math.cos(frame*.07)*150);cam.lookAt(Math.sin(frame*.11)*80,0,0);
  // viewGate style: hide a few groups for this render only
  const hide=[];for(let k=0;k<4;k++){const i=pick(rnd[21+k%3]*((k+1)/4));hide.push(i);}
  const out={};for(const [W,key] of [[A,'a'],[B,'b']]){const h=[];for(const i of hide){const o=W.all[i];if(o.visible){o.visible=false;h.push(o);}}out[key]=render(W,cam);for(const o of h)o.visible=true;}
  same(frame,'after render');
  assert.deepEqual(out.b.drawn,out.a.drawn,`seed ${seed} frame ${frame}: three's cull draws the same meshes`);
  assert.deepEqual(out.b.shadow,out.a.shadow,`seed ${seed} frame ${frame}: the shadow pass draws the same casters`);
  const s=gB.statics.stats;skipped+=s.skipped;walkedRecs+=s.walked;shv+=s.shvisHidden;culled+=s.culled;totalFrames++;
 }
 plans+=gB.statics.stats.plans;
 gB.dispose();assert.equal(B.scene.updateMatrixWorld,T.Object3D.prototype.updateMatrixWorld,'dispose restores the scene walk');
 for(const o of B.all.slice(1))assert(!Object.prototype.hasOwnProperty.call(o,'updateMatrixWorld'),'dispose removes the record wrappers: '+o.name+' '+o.type);
}
assert(skipped>walkedRecs*2,`the pruned walk skips most static records (skipped ${skipped}, walked ${walkedRecs})`);
assert(shv>0&&culled>0,`shvis and cull did work (${shv} / ${culled})`);
console.log(`static-transforms: ${totalFrames} frames on 4 seeded graphs, every matrix bit-equal to the old walk; same draws + shadow casters; records skipped ${skipped} / walked ${walkedRecs}; ${plans} plans; shvis hid ${shv}, cull hid ${culled} node-renders.`);

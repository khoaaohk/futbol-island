#!/usr/bin/env node
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();
function load(file,patch){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(patch?patch(fs.readFileSync(file,'utf8')):fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,TextDecoder,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e.message).split('\n').slice(0,4).join('\n  '));}};
// LIVE-1 (owner Dec 18, "the train is missing"): the content gate never hides the trains (trainRunning.ts root 'island-line-trains':
// InstancedMesh cars, frustumCulled off, placed in the instance matrices) at any distance / place / phase; other units are still cut.
const K=load(path.join(base,'lib/town/camViews/content.ts'));
const mat=(x,z)=>({elements:[1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1]});
const M=(name,x,z,r,o={})=>({name,visible:true,isMesh:true,children:[],parent:null,userData:{},material:{name:'',customProgramCacheKey:()=>''},matrixWorld:mat(x,z),geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:r}},...o});
const G=(name,x,z,kids)=>{const g={name,visible:true,children:kids,parent:null,userData:{},matrixWorld:mat(x,z)};for(const k of kids)k.parent=g;return g;};
const IM=(name,cx,cz)=>M(name,0,0,9,{isInstancedMesh:true,frustumCulled:false,boundingSphere:{center:{x:cx,y:0,z:cz},radius:9}});
ok('L1 trains drawn in every place / phase: the root, the cars (sphere stale: taken where the train WAS), doors; a far car / unit still cut',()=>{
 for(const [sx,sz] of [[0,0],[400,0],[-300,250],[900,900]])for(const camX of [0,200,-400]){
  const cars=[IM('train-a',sx,sz),IM('train-b',sx+50,sz),IM('train-c',-sx,sz),IM('train-d',sx,-sz)],doors=IM('train-doors',sx,sz),plates=M('train-plates',sx,sz,40,{frustumCulled:false});
  const trains=G('island-line-trains',0,0,[...cars,doors,plates]),car=M('car',camX+300,0,3),street=G('island-street-cars',0,0,[car,M('car2',-600,500,3)]);
  /* a wide root holding a dynamic instanced batch next to plain units: the batch stays, the plain far unit is cut */
  const folk=G('island-folk',0,0,[IM('folk-batch',sx,sz),M('folk1',camX+320,0,2),M('folk2',-700,-500,2)]);
  const sc=G('scene',0,0,[trains,street,folk]);sc.fog={near:440,far:500};const cam={position:{x:camX,y:3,z:0}};
  for(const ph of [1/60,.3,4.1]){const gate=K.createContentGate({inStadium:()=>false,bowl:()=>null});gate.frame(sc,cam,true,130,500,ph);const undo=gate.before(sc,cam);
   for(const o of [trains,...cars,doors,plates,folk.children[0]])assert.equal(o.visible,true,o.name+' at '+sx+','+sz+' cam '+camX+' dt '+ph);
   assert.equal(car.visible,false,'a plain far unit is still cut');undo&&undo();}}
 assert.equal(K.TRAIN_ROOT,'island-line-trains');
 assert.ok(fs.readFileSync(path.join(base,'lib/town/trainRunning.ts'),'utf8').includes("root.name='island-line-trains'"),'the train system names its root so');});
console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);

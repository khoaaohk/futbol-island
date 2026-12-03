#!/usr/bin/env node
// lag-rigs (Dec 2 2026, _recovery-nov20/LAG-RIGS-DEC2.md): lag_rigoff (viewGate: townsfolk shadow volume swept to 3 m under their feet),
// lag_rigfar (townsfolk pose rate by distance from the player) and their wiring. Run: node tests/lag-rigs.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript'),T=require('three');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=(p,req={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,Math,WeakMap,Map,Set,Number,require:n=>req[n]??{}});return m.exports;};
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
// A scene with a camera looking down -z from (0,1.6,10), a low sun from +x, and five townsfolk units.
function world(rigOff){
 const VG=load('lib/graphics/viewGate.ts',{three:T,'../lagSwitches':{lagOn:n=>n==='rigoff'?rigOff:true}});
 const scene=new T.Scene(),sun=new T.DirectionalLight();sun.position.set(60,20,0);sun.target.position.set(0,0,0);scene.add(sun,sun.target);
 const camera=new T.PerspectiveCamera(50,430/739,.1,200);camera.position.set(0,1.6,10);camera.lookAt(0,1.6,0);camera.updateMatrixWorld();
 const root=new T.Group();root.userData.shadowFloorDrop=3;scene.add(root);
 const unit=(name,x,y,z)=>{const g=new T.Group();g.name=name;const m=new T.Mesh(new T.BoxGeometry(.6,1.75,.4));m.position.y=.875;g.add(m);g.position.set(x,y,z);root.add(g);return g;};
 // in view; behind the camera; off to the left far outside the view (shadow falls further left, away from the view);
 // just right of the view (its shadow falls toward -x, into the view); high on a ledge (y=20) right of the view: with the -8 sweep its long
 // shadow volume reaches the view, with the 3 m floor it does not.
 const U={inView:unit('in-view',0,0,0),behind:unit('behind',0,0,30),left:unit('left',-60,0,0),right:unit('right',14,0,-5),ledge:unit('ledge',40,20,-20)};
 const seen=[];const renderer={render(s,c){seen.push(Object.fromEntries(Object.entries(U).map(([k,o])=>[k,o.visible])));}};
 const gate=VG.createViewGate(renderer,scene,sun);gate.addUnitRoots([root]);scene.updateMatrixWorld(true);
 return {render:()=>{renderer.render(scene,camera);return seen[seen.length-1];},U};
}
ok('lag_rigoff: off-view units whose shadow cannot reach the view are hidden for the render, in-view / shadow-into-view kept, all restored after',()=>{
 for(const on of [false,true]){const w=world(on),v=w.render();
  assert.equal(v.inView,true);assert.equal(v.behind,false);assert.equal(v.left,false);assert.equal(v.right,true,'shadow falls into the view: kept');
  assert.equal(v.ledge,!on,'ledge unit: kept by the -8 sweep, hidden by the 3 m floor');
  for(const o of Object.values(w.U))assert.equal(o.visible,true,'restored after the render');}
});
ok('lag_rigoff: re-entry: a unit moved into the view is drawn in that same render (no hold-over)',()=>{
 const w=world(true);assert.equal(w.render().behind,false);w.U.behind.position.set(1,0,2);w.U.behind.updateMatrixWorld(true);assert.equal(w.render().behind,true);
});
const N=load('lib/graphics/islandNpcs.ts',{three:T});
ok('lag_rigfar: pose rate by distance (10 Hz up to 88 m, 7.5 Hz to 170 m, held beyond); off = 10 Hz everywhere',()=>{
 const far=[88,170];for(const d of [21,60,88])assert.equal(N.rigFarHz(d,true,far,10),10);
 for(const d of [88.01,120,170])assert.equal(N.rigFarHz(d,true,far,10),7.5);for(const d of [170.01,400])assert.equal(N.rigFarHz(d,true,far,10),0);
 for(const d of [21,100,400])assert.equal(N.rigFarHz(d,false,far,10),10);
 const M=q=>JSON.stringify(N.rigFarMetres(q));assert.equal(M(''),'[88,170]');assert.equal(M('?lag_rigfar_m=30,50'),'[30,50]');assert.equal(M('?lag_rigfar_m=10,50'),'[88,170]');assert.equal(M('?lag_rigfar_m=60,40'),'[88,170]');
});
ok('wiring: exclusions + switches',()=>{
 const npc=read('lib/graphics/islandNpcs.ts'),vg=read('lib/graphics/viewGate.ts');
 // the thinning applies only where the old 10 Hz rule did: beyond FAR_POSE, not travel / stunned / truck witnesses, freestylers keep POSE_HZ
 assert.match(npc,/const hz=entry\.freestyle\?POSE_HZ:rigFarHz\(distance,lagRigFar,rigFar,POSE_HZ\),bucket=hz\?Math\.floor\(\(poseClock\+entry\.poseSlot\)\*hz\):entry\.poseBucket;if\(bucket===entry\.poseBucket&&!entry\.definition\.travel&&!entry\.stunned&&!truckWitnesses\.has\(entry\.id\)&&\(entry\.freestyle\?distance>32&&entry\.routine\.mode!=='walk'&&entry\.routine\.mode!=='approach':distance>FAR_POSE\)\)/);
 assert.match(npc,/const lagRigFar=lagOn\('rigfar'\),rigFar=rigFarMetres\(\);/);assert.match(npc,/root\.userData\.shadowFloorDrop=LAG_RIG_SHADOW_DROP;/);
 assert.match(vg,/const rigOff=lagOn\('rigoff'\);/);assert.match(vg,/floorDrop=rigOff&&typeof root\.userData\.shadowFloorDrop==='number'\?root\.userData\.shadowFloorDrop:0;/);
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('lag-rigs: ok');

#!/usr/bin/env node
// y2-arrival (Dec 15 2026, owner: "move the arrival to the main entrance"; was round4-Q8 Dec 13 "between the stadium and globe"): with the switch on
// every stadium trip (Town go('stadium') -> westParkLayout STADIUM_ARRIVAL = stadium2Land S2_ARRIVAL; the resume spot; the bowl eject)
// lands on the plaza between the east facade and the World Globe, clear of every plaza collider; with the switch off it is today's
// (-135, -30); the landscape's keep-clear ring stays at the old spot (no baked prop moves). Run: node tests/stadium2-arrival.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(base,p),'utf8');
function graph(on){const cache=new Map();let LAND=null;
 function load(file){for(const c of [file,file+'.ts',file+'.tsx'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;
  if(file.endsWith('.json')){const m={exports:JSON.parse(fs.readFileSync(file,'utf8'))};cache.set(file,m);return m.exports;}
  const m={exports:{}};cache.set(file,m);
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,process,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Map,Set,
   require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});
  return m.exports;}
 const Land=load(path.join(base,'lib/town/stadium2Land'));if(on)LAND=Land;return {Land,load:f=>load(path.join(base,f))};}
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};

ok('switch OFF: the stadium arrival is today\'s (-135, -30, facing west)',()=>{
 const W=graph(false).load('lib/town/westParkLayout');assert.equal(W.STADIUM2,false);
 assert.equal(W.STADIUM_ARRIVAL.x,-135);assert.equal(W.STADIUM_ARRIVAL.z,-30);assert.equal(W.STADIUM_ARRIVAL.yaw,-Math.PI/2);});

const {Land,load}=graph(true),A=Land.S2_ARRIVAL;
const G=load('lib/town/stadium2/globe/placement.ts').globePlace(),LS=load('lib/town/stadium2/landscape.ts'),plan=LS.s2LandscapePlan();
const FACADE_X=LS.FC_WALK.minX;/* the east facade line (-205): the forecourt walks start on it */

ok('switch ON: every trip uses S2_ARRIVAL (westParkLayout STADIUM_ARRIVAL, Town go(stadium), the resume spot, the bowl eject)',()=>{
 const W=load('lib/town/westParkLayout');assert.equal(W.STADIUM_ARRIVAL,A);
 assert.match(read('components/Town.tsx'),/to==='stadium'\?STADIUM_ARRIVAL:/);
 assert.match(read('lib/town/stadium2Area.ts'),/cacheResumeSet\(L\.S2_ARRIVAL\)/);assert.match(read('lib/town/stadium2/mount.ts'),/return \{\.\.\.p,x:S2_ARRIVAL\.x,z:S2_ARRIVAL\.z,yaw:S2_ARRIVAL\.yaw\}/);});
ok('switch ON (y2-arrival, owner Dec 15: "move the arrival to the main entrance"): on the follow camera\'s line through the Main Entrance, 15-20 m out, facing it, out of its passage lead-in',()=>{
 const W=load('lib/town/westParkLayout'),E={x:W.STADIUM_GATE.x,z:W.STADIUM_GATE.z},vx=16,vz=33,vl=Math.hypot(vx,vz);assert.equal(E.x,FACADE_X);assert.equal(E.z,Land.S2_STADIUM.z);
 const dx=A.x-E.x,dz=A.z-E.z,d=Math.hypot(dx,dz),off=Math.abs(dx*vz-dz*vx)/vl;
 assert.ok(off<.5,'off the camera line '+off.toFixed(2));assert.ok(d>=15&&d<=20,'distance '+d.toFixed(2));
 assert.ok(Math.abs(Math.atan2(E.x-A.x,E.z-A.z)-A.yaw)<1e-9,'faces the entrance');
 assert.ok(Math.abs(A.z-E.z)>W.STADIUM_GATE.halfWidth+3,'out of the passage lead-in band (+3 m)');
 const F=Land.S2_FORECOURT;assert.ok(A.x>FACADE_X&&A.x<F.maxX&&A.z>F.minZ&&A.z<F.maxZ,'on the forecourt / plaza box');
 const K=Land.S2_ARRIVAL_KEEP;assert.ok(Math.hypot(A.x-K.x,A.z-K.z)<3,'within 3 m of the s2 bake\'s map-stadium arrival point (its arrival pack set), inside its 6 m keep-clear ring');});
ok('switch ON: >= 3 m clear of every plaza collider: pool rim, globe kiosks, trees, lamps, benches, planters, shrubs, hedges, the facade + shop fronts',()=>{
 const rim=Math.hypot(A.x-G.x,A.z-G.z)-G.R;assert.ok(rim>=3,'pool rim '+rim.toFixed(2));
 for(const k of G.kiosks)assert.ok(Math.hypot(A.x-k.x,A.z-k.z)-1>=3,'kiosk '+k.stat);
 const pts=[...plan.trees.map(p=>[p,1.6]),...plan.lamps.map(p=>[p,.3]),...plan.benches.map(p=>[p,1.2]),...plan.planters.map(p=>[p,1]),...plan.shrubs.map(p=>[p,.8])];
 for(const [p,r] of pts)assert.ok(Math.hypot(A.x-p.x,A.z-p.z)-r>=3,'prop at '+p.x+','+p.z);
 for(const h of plan.hedges){const dx=Math.max(0,Math.abs(A.x-h.x)-h.w/2),dz=Math.max(0,Math.abs(A.z-h.z)-h.d/2);assert.ok(Math.hypot(dx,dz)>=3,'hedge '+h.x+','+h.z);}
 assert.ok(A.x-FACADE_X>=3+1.8,'facade + shop front');for(const b of LS.S2_SHOP_STRIPS){const dx=Math.max(0,b.minX-A.x,A.x-b.maxX),dz=Math.max(0,b.minZ-A.z,A.z-b.maxZ);assert.ok(Math.hypot(dx,dz)>=3,'shop walk-up strip');}
 assert.equal(LS.s2KeepClear(A.x,A.z,0)!==null&&/gate|store|central|station/.test(LS.s2KeepClear(A.x,A.z,0)),false,'not in a gate mouth / store walk-up / central walk / station');});
ok('switch ON: no prompt fires on arrival (outside the shop walk-up reach and every globe kiosk reach)',()=>{
 for(const [x,z] of LS.S2_WALKUPS)assert.ok(Math.hypot(A.x-x,A.z-z)>3.2+13,'shop walk-up');
 for(const k of G.kiosks)assert.ok(Math.hypot(A.x-(k.x+Math.sin(k.yaw)*1.4),A.z-(k.z+Math.cos(k.yaw)*1.4))>3.4,'kiosk reach '+k.stat);});
ok('switch ON: the same land tile as before (no new pack on arrival); the baked plaza does not move (keep ring at the old spot)',()=>{
 const K=Land.S2_ARRIVAL_KEEP;assert.equal(K.x,-196.5);assert.equal(K.z,-36);assert.equal(LS.landTile(A.x,A.z),LS.landTile(K.x,K.z));assert.equal(LS.landTile(A.x,A.z),LS.GLOBAL_TILE);
 const src=read('lib/town/stadium2/landscape.ts');assert.match(src,/Math\.hypot\(x-S2_ARRIVAL_KEEP\.x,z-S2_ARRIVAL_KEEP\.z\)<6\+r\)return 'arrival'/);assert.doesNotMatch(src,/\bS2_ARRIVAL\b(?!_KEEP)/);});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('stadium2-arrival: all ok');

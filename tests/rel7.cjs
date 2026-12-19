#!/usr/bin/env node
// rel7 (REL-7, Dec 19 2026; owner: "make sure it works smoothly for flying, walking, and riding"): the phone stick turn-rate curve by
// deflection, the Behind-you yaw governor (walls never cut / jerk the view), a rim sweep never turns round, a drag turns the
// standing body (Town motion facing). Run: node tests/rel7.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');const base=path.resolve(__dirname,'..');
const ts=require('typescript'),T=require('three');const cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,TextDecoder,URLSearchParams,performance,require:id=>id==='three'?T:id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});return m.exports;}
const rd=f=>fs.readFileSync(path.join(base,f),'utf8');
const F=load(path.join(base,'lib/town/floatingStick.ts')),C=load(path.join(base,'lib/town/camViews/core.ts')),core=rd('lib/town/camViews/core.ts'),idx=rd('lib/town/camViews/index.ts'),town=rd('components/Town.tsx');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const rate=d=>{const v=F.floatStick({x:0,y:0},d,0);return Math.abs(C.ctlTurn('a2',v.x,Math.atan2(v.x,-v.y),C.CTL.a2.max.phone))*180/Math.PI;};
ok('R1 phone stick: a quarter push (8 + 25 % of the travel) turns 25-45 deg/s, a 40 px thumb >= 100 deg/s, full tilt 160-175; monotonic',()=>{
 const q=8+(F.FLOAT.full-8)*.25;assert.ok(rate(q)>=25&&rate(q)<=45,'quarter '+rate(q).toFixed(1));assert.ok(rate(40)>=100,'40 px '+rate(40).toFixed(1));assert.ok(rate(F.FLOAT.full)>=160&&rate(F.FLOAT.full)<=175,'full '+rate(F.FLOAT.full));
 let p=0;for(let d=0;d<=80;d++){const r=rate(d);assert.ok(r>=p-1e-9);p=r;}});
ok('R2 straight up (and up within 6 deg at any push: dz .12) = no turn at all',()=>{for(const d of [12,20,30,40,50,70])for(const a of [-6,-3,0,3,6]){const r=a*Math.PI/180,v=F.floatStick({x:0,y:0},Math.sin(r)*d,-Math.cos(r)*d);assert.equal(C.ctlTurn('a2',v.x,Math.atan2(v.x,-v.y),3),0,d+' px '+a+' deg');}});
ok('R3 the yaw governor: a2 / c Behind you only (ctl=a untouched), acceleration 600 deg/s^2, rate 180 deg/s, the pose turned round the walker + pulled in',()=>{
 assert.ok(Math.abs(C.YAW_GOV.acc-10.5)<1e-9&&Math.abs(C.YAW_GOV.max-Math.PI)<1e-9);assert.ok(/if\(target==='behind'&&CB\/\*/.test(core));assert.ok(/const t=armFree\(env\.px,env\.py,env\.pz,D,ctx\);if\(t<1\)/.test(core));});
ok('R4 a stick swept round the rim never starts the turn-round (REL-6 let a 0.35 s linger do it); pulled back through the centre does',()=>{
 assert.ok(/backIn&&!fSwept\/\*/.test(core),'no linger rule');assert.ok(/fCtrT>REL7_BACK\.recent/.test(core));assert.ok(C.REL7_BACK.centre>0&&C.REL7_BACK.centre<.5);});
ok('R5 a drag in Behind you / Eye level turns the standing body (Town motion facing <- CX.y, cleared by the stick / a ride / flight)',()=>{
 assert.ok(/cx\.y=d\.faceNow\(\)/.test(idx));assert.ok(/\(CX as \{y\?:number\}\)\.y\?\?\(Number\.isNaN\(dashFace\)\?arrivalFacing:dashFace\)/.test(town));/* BOOST-2: the dash facing in the fallback */assert.ok(/if\(fOn\|\|flyOn\|\|fRide\|\|!low\)dragFace=false/.test(core));});
console.log(failed?failed+' FAILED':'rel7: all ok');process.exit(failed?1:0);

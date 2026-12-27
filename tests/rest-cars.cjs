#!/usr/bin/env node
// PLAY (Dec 27 2026, a CHANGED rule: coordinator): which car keeps the picture of a standing player at 30 a second (lib/town/restCars.ts).
// 1. parked, waiting, hidden, far or behind the camera: the island may rest; driving in the picture: awake. 2. a car that comes into the
// picture from any side: the island is awake before any part of it can be seen, at least half a second at the fastest car's speed.
// 3. a car that stood wakes it in the picture of its first step. 4. a truck off its route counts by the speed it is driven at.
// 5. the town reads it in the resting rule only. usage: node tests/rest-cars.cjs
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),ts=require('typescript'),T=require('three');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=on=>{const m={exports:{}};vm.runInThisContext('(function(exports,module,require){'+ts.transpileModule(read('lib/town/restCars.ts'),{compilerOptions:{module:1,target:9}}).outputText+'\n})')(m.exports,m,n=>n.includes('lagSwitches')?{lagOn:k=>{assert.equal(k,'restcars');return on;}}:T);return m.exports;};
const {carKeepsAwake,REST_CAR}=load(true);let failed=0;const ok=(n,f)=>{try{const r=f();console.log('ok   '+n,r||'');}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
// the island's lens: behind and above the player, 40 degrees, a phone upright and a wide screen
const lens=(aspect,yaw=0)=>{const c=new T.PerspectiveCamera(40,aspect,1,500);c.position.set(-Math.sin(yaw)*14,9,-Math.cos(yaw)*14);c.lookAt(Math.sin(yaw)*4,1,Math.cos(yaw)*4);c.updateMatrixWorld(true);return c;};
const car=(x,z,o={})=>{const group=new T.Group();group.position.set(x,0,z);group.visible=o.hidden!==true;return{group,v:o.v??6,freeDriven:!!o.free,driveSpeed:o.drive??0};},PHONE=390/844,WIDE=16/9;
ok('who may rest and who may not',()=>{const c=lens(PHONE);
 assert.equal(carKeepsAwake([],0,0,c),false,'an empty street');assert.equal(carKeepsAwake([car(0,20)],0,0,c),true,'a car drives in the picture');
 assert.equal(carKeepsAwake([car(0,20,{v:0})],0,0,c),false,'parked or waiting at the lights');assert.equal(carKeepsAwake([car(0,-30)],0,0,c),false,'behind the camera');
 assert.equal(carKeepsAwake([car(0,46)],0,0,c),false,'farther than 45 m');assert.equal(carKeepsAwake([car(0,20,{hidden:true})],0,0,c),false,'not drawn');
 assert.equal(carKeepsAwake([car(0,-30),car(40,3),car(0,20,{v:0}),car(1,30)],0,0,c),true,'one of many is enough');});
ok('awake before a car can be seen, from every side',()=>{let least=1e9;const f=new T.Frustum(),M=new T.Matrix4(),s=new T.Sphere();const fastest=5.8+10*.25;/* streetTraffic.ts: the last of eleven cars */
 for(const a of[PHONE,WIDE])for(const yaw of[0,.8,2.4,-1.7]){const c=lens(a,yaw);f.setFromProjectionMatrix(M.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
  for(const depth of[4,9,16,28,40])for(const side of[-1,1]){let woke=null,seen=null;const dt=.05;for(let t=0;t<14&&seen===null;t+=dt){const u=side*(60-fastest*t),x=Math.cos(yaw)*u+Math.sin(yaw)*depth,z=-Math.sin(yaw)*u+Math.cos(yaw)*depth,k=car(x,z,{v:fastest});if(woke===null&&carKeepsAwake([k],0,0,c))woke=t;s.center.set(x,.7,z);s.radius=REST_CAR.body;if(f.intersectsSphere(s)&&Math.hypot(x,z)<REST_CAR.far-1)seen=t;}
   assert.ok(seen!==null,'the car crosses the picture');assert.ok(woke!==null&&woke<=seen,'awake first');if(Math.hypot(depth,0)<30&&woke>0)least=Math.min(least,seen-woke);}}
 assert.ok(least>=.5,'lead '+least.toFixed(2)+' s');return 'at least '+least.toFixed(2)+' s ahead at '+fastest+' m/s';});
ok('a car that stood wakes it with its first step',()=>{const c=lens(PHONE),k=car(0,20,{v:0});assert.equal(carKeepsAwake([k],0,0,c),false);k.v=.06;assert.equal(carKeepsAwake([k],0,0,c),true);});
ok('a truck off its route counts by its own speed',()=>{const c=lens(PHONE);assert.equal(carKeepsAwake([car(0,20,{v:0,free:true,drive:3})],0,0,c),true);assert.equal(carKeepsAwake([car(0,20,{v:0,free:true,drive:-2})],0,0,c),true,'backwards too');assert.equal(carKeepsAwake([car(0,20,{v:0,free:false,drive:3})],0,0,c),false,'back on its route the old number is stale');});
ok('the town: only the resting rule reads it, field players and a carried truck stay as they were',()=>{const t=read('components/Town.tsx');assert.equal(t.split('carKeepsAwake(').length,2);
 assert.ok(t.includes('const restNear=!paused&&games.stats.visiblePlayers===0&&streetTraffic.rider.index<0&&!carKeepsAwake(streetTraffic.cars,location.x,location.z,camera)'));assert.match(t,/trafficNear:streetTraffic\.cars\.some\(/,'a driver near the player: another rule, unchanged');});
ok('&lag_restcars=0: the rule of before, to the letter',()=>{const old=load(false).carKeepsAwake,c=lens(PHONE);for(const k of[car(0,20,{v:0}),car(0,-30),car(44,0,{v:0})])assert.equal(old([k],0,0,c),true,'any shown car near');for(const k of[car(0,46),car(0,20,{hidden:true})])assert.equal(old([k],0,0,c),false);assert.equal(old([],0,0,c),false);});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('rest-cars: ok');

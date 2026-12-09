#!/usr/bin/env node
// The stadium's sponsor heights (Dec 9 2026, stadium-screen). The sponsor layout (stadiumSeats.ts stadiumSponsorLayout) is LOCAL to
// the sponsor group, which stadiumSit.ts stands on STADIUM_BASE. Since the Nov 26 elevation push SCREEN.y / FASCIA.y are world
// heights, so the layout used them twice: the big screen's sponsor card hung 4.2 m too high (half above the frame), the roof
// banners floated above their fascia frames, and a flag banner on the plaza's ramp overlapped its flag. This pins the world boxes.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
function sandbox(){const loaded=new Map();return function load(file){file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const mod={exports:{}};loaded.set(file,mod.exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
  {module:mod,exports:mod.exports,require:s=>s.startsWith('.')?load(path.resolve(path.dirname(file),s.replace(/(\.ts)?$/,'.ts'))):require(s),console,Math,Date,Set,Map,Float32Array,Uint8Array,Uint16Array,Int16Array,Array,Object,JSON,Number,String,Boolean,Symbol,Error,Infinity,NaN,performance:{now:()=>0}});
 mod.exports=mod.exports;loaded.set(file,mod.exports);return mod.exports;};}
// The group's own height: STADIUM_BASE - 0.045 (stadiumSit.ts).
const sit=fs.readFileSync('lib/town/stadiumSit.ts','utf8');
assert.match(sit,/s\.group\.position\.set\(STADIUM\.x,STADIUM_BASE-\.045,STADIUM\.z\)/,'the sponsor group stands on STADIUM_BASE - 0.045');
const GROUP_DY=-.045;let checks=0;
for(const on of [true,false]){
 const load=sandbox(),E=load('lib/town/elevation.ts');E.setElevation(on);
 const S=load('lib/town/stadiumSeats.ts'),W=load('lib/town/westElevation.ts'),F=load('lib/town/plazaFlags.ts'),FD=load('lib/town/stadiumFeed.ts');
 const B=W.STADIUM_BASE,g=B+GROUP_DY,l=S.stadiumSponsorLayout(),tag=on?'elevation on':'elevation off';
 if(on)assert.ok(B>4,'the terrace is raised with elevation on');else assert.equal(B,0);
 // 1. The screen card: centred on the screen (the score screen's centre, SCREEN.y) and wholly inside the frame (stadiumWorld.ts box).
 const cy=g+l.screen.y,fh=FD.SCREEN_FRAME.h;
 assert.ok(Math.abs(cy-S.SCREEN.y)<.1,`${tag}: card centre ${cy.toFixed(2)} on the screen centre ${S.SCREEN.y}`);
 assert.ok(cy-l.screen.h/2>=S.SCREEN.y-fh/2&&cy+l.screen.h/2<=S.SCREEN.y+fh/2,`${tag}: card ${(cy-l.screen.h/2).toFixed(2)}..${(cy+l.screen.h/2).toFixed(2)} inside the frame ${S.SCREEN.y-fh/2}..${S.SCREEN.y+fh/2}`);
 assert.equal(l.screen.w,S.SCREEN.w);assert.equal(l.screen.h,S.SCREEN.h);checks++;
 // 2. The roof fascia banners: inside the back frame (ROOF.y - frameBelow .. ROOF.y + frameAbove).
 for(const q of l.fascia){const y0=g+q.y-q.h/2,y1=g+q.y+q.h/2;
  assert.ok(y0>=S.ROOF.y-S.ROOF.frameBelow&&y1<=S.ROOF.y+S.ROOF.frameAbove,`${tag}: fascia ${y0.toFixed(2)}..${y1.toFixed(2)} inside its frame`);checks++;}
 // 3. Each plaza flag banner hangs under its own flag cloth, clear of it, at the designed 4.6 m above the pole's ground.
 const poles=S.plazaFlagPoles();assert.equal(l.flags.length,poles.length);
 l.flags.forEach((q,i)=>{const lift=E.groundLift(poles[i].x,poles[i].z),top=g+q.y+q.h/2,cloth=lift+F.FLAG.y-F.FLAG.h/2;
  assert.ok(top<cloth-.2&&top>cloth-.6,`${tag}: flag ${i} banner top ${top.toFixed(2)} just under the cloth ${cloth.toFixed(2)}`);
  assert.ok(Math.abs(g+q.y-(lift+4.6+GROUP_DY))<1e-9,`${tag}: flag ${i} banner 4.6 m above its pole's ground`);checks++;});
 // 4. Boards and the gate panel stay where they were (local heights, unchanged).
 assert.ok(l.boards.every(b=>b.y===b.h/2));assert.equal(l.gate.y,9.4);checks++;
}
console.log(`stadium-screen-card: ${checks} checks passed`);

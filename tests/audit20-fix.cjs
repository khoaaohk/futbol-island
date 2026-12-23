#!/usr/bin/env node
// AUDIT20-FIX (Dec 20 2026, live audit AUDIT-LIVE-DEC20.md items 2-4): run: node tests/audit20-fix.cjs
//  1. the stadium's place prompts (Matchday Store / Club Shop "Enter", the World Globe kiosk) live in their own HUD roots on <body>;
//     their modules are let go by distance after a map trip / train (mount.ts S2_RELEASE_M, GLOBE_MOUNT.drop): dispose must hide them.
//  2. desktop North station: the pointer left on Collect stamp / Stamped held the station house's hover (distance -1), which out-ranked
//     Board for good; with a train at the platform the house's hover is demoted so Board (PRI_BOARD) wins.
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const body=(src,start)=>{const i=src.indexOf(start);assert(i>=0,'no '+start);let d=0;for(let j=src.indexOf('{',i);j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&--d===0)return src.slice(i,j+1);}throw new Error('unclosed '+start);};

ok('1. store fronts: dispose hides the Enter / Look inside prompt and forgets it',()=>{
 const d=body(read('lib/town/stadium2/storeFronts.ts'),'  dispose(){');
 assert.match(d,/if\(goEl\)\{?goEl\.hidden=true/);assert.match(d,/goEl=null/);assert.match(d,/near=null/);});
ok('1. world globe: dispose already hides the kiosk prompt (unchanged)',()=>{
 const d=body(read('lib/town/stadium2/globe/globe.ts'),'  dispose(){');
 assert.match(d,/if\(goEl\)goEl\.hidden=true/);});
ok('1. both are let go by distance (the leak path the fix covers)',()=>{
 const m=read('lib/town/stadium2/mount.ts');
 assert.match(m,/else if\(s&&d>S2_RELEASE_M\)\{s\.dispose\(\)/);assert.match(m,/else if\(gl&&gd>GLOBE_MOUNT\.drop&&!full\)\{gl\.dispose\(\)/);});
ok('1. the prompt hides on [hidden] (no display rule overriding it)',()=>{
 assert.match(read('app/globals.css'),/\.store-enter-prompt\[hidden\]\{display:none\}/);});

const mod={exports:{}};new Function('exports','module',ts.transpileModule(read('lib/ui/hudStack.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod.exports,mod);
const {createFocusArbiter,PRI_BOARD,PRI_STAMP}=mod.exports,walk={ridingTruck:false,flying:false,jobActive:false,inGarden:false};
// Town's demotion, copied from the line it pins below
const stampDist=(trainWant,stampWant)=>trainWant&&stampWant.distance<0?0:stampWant.distance;
ok('2. Town demotes a hovered station house while a train waits',()=>{
 assert.ok(read('components/Town.tsx').includes("if(stampWant)cands.push({kind:'enter',key:stampWant.key,distance:trainWant&&stampWant.distance<0?0:stampWant.distance"));});
ok('2. arbiter: a train at North + the pointer left on Stamped: Board wins (before: the stamp held focus)',()=>{
 const board={kind:'enter',key:'train-board',distance:4.2,pri:PRI_BOARD},stampW={key:'station-stamp',distance:-1};
 const before=createFocusArbiter(),after=createFocusArbiter();let kb=null,ka=null;
 for(let t=0;t<3000;t+=150){kb=before.choose([board,{kind:'enter',key:stampW.key,distance:stampW.distance,pri:PRI_STAMP}],walk,t)?.key;
  ka=after.choose([board,{kind:'enter',key:stampW.key,distance:stampDist(board,stampW),pri:PRI_STAMP}],walk,t)?.key;}
 assert.equal(kb,'station-stamp');assert.equal(ka,'train-board');});
ok('2. no train: the hovered house keeps its hover (Collect stamp unchanged)',()=>{
 const a=createFocusArbiter(),talk={kind:'talk',key:'ines',distance:.5};
 assert.equal(a.choose([talk,{kind:'enter',key:'station-stamp',distance:stampDist(null,{distance:-1}),pri:PRI_STAMP}],walk,0)?.key,'station-stamp');});
ok('2. a hovered train still wins as before (Board distance -1)',()=>{
 const a=createFocusArbiter();assert.equal(a.choose([{kind:'enter',key:'train-board',distance:-1,pri:PRI_BOARD},{kind:'enter',key:'station-stamp',distance:0,pri:PRI_STAMP}],walk,0)?.key,'train-board');});


ok('5. train roof: the chosen view runs (no roof claim bit), the train under the feet is no camera box',()=>{
 const s=read('lib/town/camViews/index.ts');assert.match(s,/export const ROOF_VIEWS=true;/);assert.match(s,/\(p===2&&!ROOF_VIEWS\?64:0\)/);
 assert.match(s,/for\(let k=0;k<T\.states\.length;k\+\+\)if\(k!==ride\)for/);assert.match(s,/fillCars\(T as never,P\.x,P\.z,CARS,\(F as \{roofRide\?:\{k:number\}\}\)\.roofRide\?\.k\?\?-1,oneOnly\)/)/* Dec 22 2026: oneOnly = the single arm sees the two cars as one closed body */;
 assert.match(read('components/Town.tsx'),/CX\.f\(camera,roofCamOn\?2:1\)/);});
ok('8. stray Kick Wall bunting: folded at chunk fill inside STRAY_CUT; the source entry is unchanged (bake ids)',()=>{
 const s=read('lib/town/islandPacksThree.ts');assert.match(s,/STRAY_CUT:readonly \(readonly number\[\]\)\[\]=\[\[60\.7,66\.3,1\.7,3\.25,-20\.95,-20\.15\]\]/);assert.ok(s.includes('if(STRAY_CUT.length&&c.box)STRAY.n+=strayCut(g,c.box);return g;'));
 assert.ok(read('lib/town/comicPlazaDress.ts').includes("['bunting',60.6,-20.55,66.4,-20.55,2.95,2]"));
 // the fold, on a tiny geometry stand-in: a triangle inside the box collapses, one with a corner outside stays
 const fn=s.slice(s.indexOf('function strayCut'),s.indexOf('export function chunkToGeometry'));const js=ts.transpileModule('const T={DataUtils:{fromHalfFloat:x=>x}};const STRAY_CUT=[[60.7,66.3,1.7,3.25,-20.95,-20.15]];'+fn+';module.exports=strayCut;',{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const m={exports:{}};new Function('module','exports',js)(m,m.exports);const P=[61,2.5,-20.5, 62,2.6,-20.5, 61.5,2.9,-20.6, 61,2.5,-20.5, 62,2.6,-20.5, 70,2.9,-20.6];
 const A={getX:i=>P[i*3],getY:i=>P[i*3+1],getZ:i=>P[i*3+2],setXYZ:(i,x,y,z)=>{P[i*3]=x;P[i*3+1]=y;P[i*3+2]=z;},count:6};
 const n=m.exports({getAttribute:()=>A,index:null},[0,0,-30,100,10,0]);assert.equal(n,1);assert.deepEqual(P.slice(3,9),[61,2.5,-20.5,61,2.5,-20.5]);assert.equal(P[15],70);});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('audit20-fix: all ok');

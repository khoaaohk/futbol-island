#!/usr/bin/env node
// night-E (BUILD 2, S2_DEFER on, WebKit iPhone: the first s2PlazaJoints call was ONE ~100 ms step of the deferred bowl build, the only task
// > 50 ms after control): s2PlazaJoints__steps yields between the joint lines; drained it equals the plain call (same rects, same order),
// each step is small, the memo is shared, and dress.ts takes it inside s2Dress__steps with yield*.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
(async()=>{const LS=load(path.join(base,'lib/town/stadium2/landscape.ts'));const g=LS.s2PlazaJoints__steps();let n=0,r=g.next(),worst=0,t=performance.now();while(!r.done){const t1=performance.now();worst=Math.max(worst,t1-t);t=t1;n++;r=g.next();}
 const sliced=r.value,plain=LS.s2PlazaJoints();assert.ok(sliced===plain,'memo shared (the drained generator set it)');
 assert.ok(n>=20,'steps '+n);console.log(`ok   ${n} steps, longest ${worst.toFixed(1)} ms (Node, cold), ${plain.length} rects`);
 const D=fs.readFileSync(path.join(base,'lib/town/stadium2/dress.ts'),'utf8');assert.match(D,/yield;for\(const r of yield\* s2PlazaJoints__steps\(\)\)/,'dress yield*s it');
 console.log('stadium2-joints-steps: ok');})().catch(e=>{console.error('FAIL',e&&e.message||e);process.exit(1);});

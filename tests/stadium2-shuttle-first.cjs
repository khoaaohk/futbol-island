// stadium-fix7 (Dec 11 2026): stadium2Land.ts carries only stadium2/shuttleFirst.ts (first-load JS), GENERATED from stadium2/shuttleLine.ts
// (the lazy chunk's line). Every value must equal the line's own, and stadium2Land must not re-export the whole line again.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.join(__dirname,'..');
function load(rel){const m={exports:{}};const out=ts.transpileModule(fs.readFileSync(path.join(ROOT,rel),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;vm.runInNewContext(out,{module:m,exports:m.exports,Math,require:()=>{throw new Error('no imports expected in '+rel);}});return m.exports;}
const F=load('lib/town/stadium2/shuttleFirst.ts'),L=load('lib/town/stadium2/shuttleLine.ts');
for(const k of Object.keys(F)){const want=L[k];assert.ok(want!==undefined,k+' exists in shuttleLine');assert.deepEqual(JSON.parse(JSON.stringify(F[k])),JSON.parse(JSON.stringify(k==='SHUTTLE_MAP'?{points:want.points,colour:want.colour,pins:want.pins,on:want.on,links:want.links}/* ROUND4-Q10: + the switch and the links */:want)),k+' equals shuttleLine (regenerate shuttleFirst.ts)');}
const land=fs.readFileSync(path.join(ROOT,'lib/town/stadium2Land.ts'),'utf8');assert.ok(!/export \* from '\.\/stadium2\/shuttleLine'/.test(land),'stadium2Land does not export * the whole shuttle line (first-load JS)');
console.log('stadium2-shuttle-first ok:',Object.keys(F).length,'values');

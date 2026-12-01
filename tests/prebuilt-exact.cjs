#!/usr/bin/env node
// Prebuilt island EXACTNESS (Nov 30 2026): the island the Node bake makes (scripts/bake-island.cjs) must be byte for byte the island
// Chrome builds (?prebuilt=0). Reference: tests/fixtures/island-chunks-chrome.json, dumped from Chrome (phone profile; the desktop
// profile is identical) by `node scripts/pbexact-dump.cjs --fixture <baseUrl>` against a production build of this code (regenerate it
// whenever the island's builders change on purpose; `node scripts/pbexact-dump.cjs --compare <baseUrl>` checks a live build).
// 1. scripts/crMath.cjs returns Chrome's values for the fixture's Math probes (Node's fdlibm differs from Chrome in ~2% of sin /
//    cos / exp calls and ~17% of atan2 calls; the sin-hash scatter turns one ulp into a moved tree or a missing kerb piece).
// 2. the bake's per-chunk digest (counts, every attribute's bytes, index, pieces, shadowCount) equals Chrome's for all chunks.
// usage: node tests/prebuilt-exact.cjs            (SKIP_BAKE=1: only part 1)
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process');
const base=path.resolve(__dirname,'..');
const fx=JSON.parse(fs.readFileSync(path.join(base,'tests/fixtures/island-chunks-chrome.json'),'utf8'));
const cr=require(path.join(base,'scripts/crMath.cjs')),{uncompact,compareDigests}=require(path.join(base,'scripts/pbexact-digest.cjs'));
// 1. Math
const native={};for(const k of cr.NAMES)native[k]=Math[k];const f=cr.makeFns(native);
const bad={},tot={};
for(const [fn,a,b,want] of fx.math){tot[fn]=(tot[fn]||0)+1;const got=fn==='atan2'||fn==='pow'?f[fn](a,b):f[fn](a);if(!Object.is(got,want)){(bad[fn]=bad[fn]||[]).push([a,b,got,want]);}}
// Known: Chrome's atan is not correctly rounded for some |x| > 1, and its pow is the platform libm's (Apple libm on macOS); the
// build's 244 atan calls and its pow calls (three.js colour conversions, Catmull-Rom) still give Chrome's bytes (part 2).
for(const fn of Object.keys(bad)){
 if(fn==='atan'){assert.ok(bad.atan.every(r=>Math.abs(r[0])>1),'atan differs from Chrome for |x| <= 1: '+JSON.stringify(bad.atan[0]));continue;}
 if(fn==='pow')continue;// probes are mostly rows where Node differs from Chrome, so no rate here
 assert.fail(`crMath.${fn} differs from Chrome in ${bad[fn].length}/${tot[fn]} probes, e.g. ${JSON.stringify(bad[fn][0])}`);}
console.log(`math: ${fx.math.length} Chrome probes; crMath equals Chrome except atan ${bad.atan?bad.atan.length:0}/${tot.atan} (|x|>1), pow ${bad.pow?bad.pow.length:0}/${tot.pow} (known, see above)`);
// 1b. the client port lib/crMath.ts (image mode installs it around the builder slices on every engine) = the bake's crMath, probe for probe
{const ts=require(require('node:module').createRequire(base+'/package.json').resolve('typescript'));const code=ts.transpileModule(fs.readFileSync(path.join(base,'lib/crMath.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,require);const f2=mod.exports.makeFns(native);let n=0;
 for(const [fn,a,b] of fx.math){const x=fn==='atan2'||fn==='pow'?[a,b]:[a];assert.ok(Object.is(f2[fn](...x),f[fn](...x)),'lib/crMath.ts differs: '+fn+' '+a);n++;}
 const g=Math.random,r=[];for(let i=0;i<20000;i++){const x=(g()-.5)*2e4;for(const fn of ['sin','cos','exp','atan']){const v=fn==='exp'?x/50:x;assert.ok(Object.is(f2[fn](v),f[fn](v)),'lib/crMath.ts differs: '+fn+' '+v);}r.push(x);}
 console.log(`lib/crMath.ts: ${n} Chrome probes + 80000 random calls identical to scripts/crMath.cjs`);}
// 1c. prebuilt-4: lib/crMathProbe.ts (image mode skips crMath on an engine that returns Chrome's value for every probe) = fixture rows
{const ts=require(require('node:module').createRequire(base+'/package.json').resolve('typescript'));const code=ts.transpileModule(fs.readFileSync(path.join(base,'lib/crMathProbe.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,id=>id==='./crMath'?{install:()=>()=>{}}:require(id));const P=mod.exports.MATH_PROBES;
 const key=r=>JSON.stringify(r);const fxRows=new Set(fx.math.map(([fn,a,b,w])=>key(fn==='atan2'||fn==='pow'?[fn,a,b,w]:[fn,a,w])));
 for(const r of P)assert.ok(fxRows.has(key(r)),'crMathProbe row not in the Chrome fixture: '+key(r));
 const fns=new Set(P.map(r=>r[0]));assert.ok(fns.size>=11&&P.length>=200,'probe table too small');
 assert.equal(mod.exports.engineMatchesBake(),false,"Node's fdlibm must fail the probe (it differs from Chrome)");
 console.log(`crMathProbe: ${P.length} Chrome rows over ${fns.size} functions; Node fails the probe (crMath stays on for non-Chrome engines)`);}
if(process.env.SKIP_BAKE)process.exit(0);
// 2. the bake against Chrome's chunks
const out=path.join(os.tmpdir(),`prebuilt-exact-${process.pid}.json`);
execFileSync(process.execPath,['--max-old-space-size=6144',path.join(base,'scripts/bake-island.cjs'),'--look='+fx.look,'--digest='+out],{stdio:['ignore','inherit','inherit']});
const node=JSON.parse(fs.readFileSync(out,'utf8'));fs.unlinkSync(out);
const r=compareDigests(uncompact(fx.chunks),node,{draw:false});
if(r.mismatches)console.log(r.lines.slice(0,20).join('\n'));
assert.equal(r.mismatches,0,`bake differs from Chrome in ${r.mismatches} chunks`);
assert.equal(node.length,fx.chunks.length);
console.log(`prebuilt-exact: ${node.length} ${fx.look} chunks, bake = Chrome byte for byte (fixture ${fx.made}, ${fx.source.split(';')[0]})`);

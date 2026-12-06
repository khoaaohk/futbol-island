// Bench facing (benches job, Dec 6 2026; lib/town/benchFacing.ts, _recovery-nov20/BENCHES-DEC6.md): every island bench states its facing,
// the 'auto' rule looks at the nearest pitch / water / plaza, and the islanders who sit on island benches sit on the seat looking where the
// bench looks. Static source + data checks (no world build): node tests/bench-facing.cjs
const fs=require('fs'),path=require('path'),ts=require('typescript'),assert=require('node:assert/strict');const cache=new Map();
const resolveTs=(dir,r)=>{for(const e of ['.ts','.tsx','/index.ts']){const f=path.resolve(dir,r+e);if(fs.existsSync(f))return f;}return path.resolve(dir,r);};
function loadTs(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);
 new Function('exports','module','require',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText)(m.exports,m,r=>r.startsWith('.')?loadTs(resolveTs(path.dirname(file),r)):require(r));
 cache.set(file,m.exports);return m.exports;}
const F=loadTs('lib/town/benchFacing.ts'),src=f=>fs.readFileSync(f,'utf8');
const deg=a=>Math.round(((a*180/Math.PI)%360+360)%360);
// 1. no bench call without a facing (world.ts + westPark.ts): bench(x, z, <face>)
for(const f of ['lib/town/world.ts','lib/town/westPark.ts']){const s=src(f);let n=0;
 for(const m of s.matchAll(/(?<![\w.])bench\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)){if(/^x:number/.test(m[1]))continue;n++;
  const args=m[1].split(/,(?![^{[]*[}\]])/);assert.ok(args.length>=3,f+': bench call without a facing: bench('+m[1]+')');}
 assert.ok(n>=3,f+': found its bench calls ('+n+')');}
assert.match(src('lib/town/world.ts'),/function bench\(x:number,z:number,face:BenchFace(,from\?:readonly \[number,number\])?\)/,'bench() takes a required facing');
assert.match(src('lib/town/world.ts'),/m\.rotation\.y=yaw/,'the bench parts turn with the bench');
// 2. the rule
const near=(a,b,t=1)=>Math.abs(((a-b+540)%360)-180)<=t;
const rule=(x,z)=>F.benchRule(x,z);
for(const [x,z,want,what] of [[95,74,90,'11v11 (east)'],[175,74,270,'11v11 (west)'],[26,-46.5,180,'7v7 (north)'],[5,-7,0,'futsal (south)'],[135.5,-129,90,'9v9 (east)'],[185,-97,270,'9v9 (west)'],[86,198,270,'volleyball (west)']]){
 const r=rule(x,z);assert.ok(r,'rule finds something at '+x+','+z);assert.ok(near(deg(r.yaw),want),what+': yaw '+deg(r.yaw)+' want '+want);}
{const r=rule(-185.7,104.6);assert.equal(r.target,'Lily Pond');}
// benches3: a pitch counts only beside it (<= 12 m) and seen: the old 9v9 ring spots (27 m, across the street) get no pitch
assert.equal(rule(112,-129),null,'27 m from the 9v9: no pitch');assert.equal(rule(36,-46.5)?.kind,'pitch','beside the 7v7');
assert.equal(F.benchRule(26,-46.5,()=>true),null,'a blocked line to the pitch does not count');
assert.equal(rule(518.6,-175.8),null,'open lawn far from everything: no pick (needs an override)');
assert.equal(F.benchYaw(0,0,'N'),Math.PI);assert.equal(F.benchYaw(0,0,'S'),0);assert.equal(F.benchYaw(0,0,'E'),Math.PI/2);
assert.ok(near(deg(F.benchYaw(76,-25,{toward:F.BENCH_SQUARE})),deg(Math.atan2(10,-11))));
// 3. the islanders on island benches sit 5 cm forward of the seat, looking where the bench looks
const {TOWNSFOLK_CAST}=loadTs('lib/town/townsfolkCast.ts');
const SEATS={margit:[76,-25,{toward:F.BENCH_SQUARE}],kwame:[105,-25,{toward:F.BENCH_SQUARE}],wei:[15,-46.5,'auto'],pieter:[190,-51,'SW'],hiroshi:[83,-215,'N'],
 bisi:[135.5,-129,'auto'],lan:[135.5,-88.5,'auto'],mbali:[185,-97,'auto'],rohan:[95,125,'auto'],chidi:[122,200,'S'],losa:[103,200,'S'],seoyeon:[213,200,'S'],rodrigo:[208.5,208,'S']};
for(const [id,[x,z,face]] of Object.entries(SEATS)){const n=TOWNSFOLK_CAST.find(c=>c.id===id||c.id.endsWith('-'+id)||c.name.toLowerCase()===id);assert.ok(n,'cast has '+id);
 const s=F.benchSeat(x,z,F.benchYaw(x,z,face));assert.ok(Math.hypot(n.x-s.x,n.z-s.z)<.01,id+' sits on the seat: '+n.x+','+n.z+' want '+s.x.toFixed(3)+','+s.z.toFixed(3));
 assert.ok(near(deg(n.workYaw??0),deg(s.yaw)),id+' looks where the bench looks: '+deg(n.workYaw??0)+' want '+deg(s.yaw));assert.equal(n.pose,'bench');}
assert.equal(F.BENCH_AUTO_MISSES.length,0,'no auto bench left without a point of interest');
console.log('bench-facing: ok ('+Object.keys(SEATS).length+' seated islanders, rule + call sites)');

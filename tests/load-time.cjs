// load-time (Dec 3 2026, _recovery-nov20/LOAD-TIME-DEC3.md): the four DARK load switches.
//   lag_townslice: lib/town/townSlice.ts runTownMount (off = drained in one call, on = time slices, unmount finishes then tears down)
//   lag_eagerpace: lib/fastload.ts paceSlice(idle=false) / paceWasCut, and its wiring in components/root/islandPreload.ts
//   lag_eagergap / lag_texpar: wiring pins (islandPreload gate, islandTextures lanes), all four in LAG_DEFAULT_OFF
const fs=require('fs'),vm=require('vm'),ts=require('typescript'),assert=require('node:assert/strict');
const load=(file,ctx={})=>{const src=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};const req=()=>new Proxy({},{get:(t,k)=>k==='__esModule'?true:(()=>false)});
 vm.runInNewContext(src,{module:m,exports:m.exports,require:req,Number,URLSearchParams,setTimeout,MessageChannel,console,...ctx});return m.exports;};
let clock=0;const perf={now:()=>clock};
// ---- townSlice ----
const S=load('lib/town/townSlice.ts',{performance:perf,location:{search:''}});
assert.equal(S.TOWN_SLICE_MS,40);
const order=[];const mount=(costs,tear)=>(function*(){for(let i=0;i<costs.length;i++){order.push('s'+i);clock+=costs[i];if(i<costs.length-1)yield;}return tear;})();
{order.length=0;clock=0;let torn=0;const q=[];const c=S.runTownMount(mount([10,10,10],()=>torn++),false,{schedule:f=>q.push(f)});
 assert.deepEqual(order,['s0','s1','s2'],'off: whole build in the call');assert.equal(q.length,0,'off: nothing queued');c();assert.equal(torn,1,'off: teardown runs');}
{order.length=0;clock=0;let torn=0,slices=0;const q=[];const c=S.runTownMount(mount([30,30,5,50,5],()=>torn++),true,{ms:40,schedule:f=>q.push(f),onDone:n=>{slices=n;}});
 assert.deepEqual(order,['s0','s1'],'on: first slice stops once 40 ms are spent');assert.equal(q.length,1);
 q.shift()();assert.deepEqual(order,['s0','s1','s2','s3'],'slice 2: a segment that runs over ends its slice');q.shift()();
 assert.deepEqual(order,['s0','s1','s2','s3','s4']);assert.equal(q.length,0,'done: nothing more queued');assert.equal(slices,3);c();assert.equal(torn,1);}
{order.length=0;clock=0;let torn=0;const q=[];const c=S.runTownMount(mount([50,50,50],()=>torn++),true,{ms:40,schedule:f=>q.push(f)});
 assert.deepEqual(order,['s0']);c();assert.deepEqual(order,['s0','s1','s2'],'unmount mid-build: the build is finished first');assert.equal(torn,1,'then torn down');
 q.shift()();assert.deepEqual(order,['s0','s1','s2'],'a queued slice after unmount does nothing');}
{clock=0;const q=[];let err=null;const g=(function*(){clock+=50;yield;throw new Error('boom');})();
 S.runTownMount(g,true,{ms:40,schedule:f=>q.push(f),onError:e=>{err=e;}});q.shift()();assert.equal(String(err&&err.message),'boom','a throw in a slice goes to onError');}
{clock=0;const g=(function*(){return undefined;})();const c=S.runTownMount(g,true,{schedule:()=>{throw new Error('never');}});c();/* early return (no host) */}
// ---- fastload pacing ----
const F=load('lib/fastload.ts',{performance:perf,location:{search:''},localStorage:{getItem:()=>null}});
clock=0;F.paceSlice(true,30);assert.equal(F.paceIdle(),true,'old call = idle slice');assert.equal(F.paceDue(),false);clock=31;assert.equal(F.paceDue(),true);assert.equal(F.paceWasCut(),true);
clock=100;F.paceSlice(true,40,false);assert.equal(F.paceIdle(),false,'eager paced slice is not idle (prog-bg / warm title steps stay off)');assert.equal(F.paceWasCut(),false,'cut flag reset per slice');
clock=139;assert.equal(F.paceDue(),false);assert.equal(F.paceWasCut(),false);clock=140;assert.equal(F.paceDue(),true);assert.equal(F.paceWasCut(),true);
F.paceSlice(false);assert.equal(F.paceDue(),false);assert.equal(F.paceIdle(),false);assert.equal(F.EAGER_PACE_MS,40);
// ---- wiring pins ----
const lag=fs.readFileSync('lib/lagSwitches.ts','utf8');
const ON4=['eagergap','texpar','eagerpace','townslice'];for(const n of ['texpar','eagerpace','townslice','eagergap']){assert(new RegExp(`\\|'${n}'`).test(lag),'LagSwitch has '+n);const dark=new RegExp(`LAG_DEFAULT_OFF:readonly LagSwitch\\[\\]=\\[[^\\]]*'${n}'`).test(lag);assert(ON4.includes(n)?!dark:dark,n+(ON4.includes(n)?' ON (Dec 4 2026 push 10)':' ships DARK'));}
const pre=fs.readFileSync('components/root/islandPreload.ts','utf8');
assert(/const ep=w\.mode==='eager'&&!fast&&eagerPaceOn\(\)/.test(pre),'eagerpace only for eager, non-fast slices');
assert(/paceSlice\(w\.mode==='idle'\|\|ep,[^;]*,w\.mode==='idle'\);/.test(pre),'paced eager slice keeps paceIdle false');
assert(/cutLast=ep&&paceWasCut\(\);paceSlice\(false\);/.test(pre)&&/if\(cutLast\)await nextTask\(\);else await gate\(w\);/.test(pre),'a cut slice resumes in the next task');
assert(/memOn\('gap'\)&&!\(eagerGapOn\(\)&&!\('requestIdleCallback' in window\)\)/.test(pre),'eagergap only where there is no idle callback');
const tex=fs.readFileSync('lib/town/islandTextures.ts','utf8');
assert(/setWorkerLimit\(phone\(\)&&!texParOn\(\)\?1:TEX_PAR_LANES\)/.test(tex),'texpar: 2 workers on phones only with the switch');
assert(/const lanes=texParOn\(\)\?TEX_PAR_LANES:1;/.test(tex),'texpar: one lane when off');
const town=fs.readFileSync('components/Town.tsx','utf8');
// TESTS-TRIAGE Dec 9 2026: the mount call is now assigned to stopMount (not returned) inside the one-go bridge wait, 9b408d95e
assert(/const townMount=function\*\(\):TownMount\{/.test(town)&&/(?:return |stopMount=)runTownMount\(townMount\(\),sliced,/.test(town)&&/const sliced=lagOn\('townslice'\);/.test(town),'Town mount runs through runTownMount');
assert((town.match(/^    yield;/mg)||[]).length>=40,'Town mount has its segment yields');
console.log('load-time ok');

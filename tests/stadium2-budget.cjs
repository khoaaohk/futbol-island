#!/usr/bin/env node
// stadium-land-b (Dec 10 2026; MEMORY-RULES R10 / plan L5): the west extension's measured budget, pinned as caps BEHIND the switch.
// Numbers: Mac, Playwright WebKit iPhone 13 profile (release mode), production build, pre-built path, per frame (all passes), from
// _recovery-nov20/stadium/land-b/measure.cjs. 'XS' = to be confirmed on the iPhone XS (only Mac numbers exist).
//   node tests/stadium2-budget.cjs                      the table is well formed; lag_stadium2 stays default OFF while any cap is TBM / XS
//   node tests/stadium2-budget.cjs --measure=<json>     checks a measure.cjs result (iphone) against the caps
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
// measured Dec 10 (switch OFF -> ON): square 273 / 597k / 264 / 44 / 99.6 MB -> 271 / 593k / 264 / 43 / 100.9 MB; West station view
// (off: today's station) 100 / 265k -> 79 / 171k, programs 269 = 269, textures 48 = 48; on the train passing it 106 / 276k -> 86 / 184k;
// air over the west 119 / 287k -> 92 / 222k; trips town -> West station -> town x3: resident 101.9 / peak 115.3 / 101.9 every trip.
const CAPS={
 square:{draws:{off:273,cap:281},tris:{off:597038,cap:615000},programs:{cap:'= off'},residentMB:{off:99.6,cap:102.6/* off + 3: the 2 west view tiles (t-4_-2, t-3_-3) */},state:'XS'},
 station:{draws:{cap:100},tris:{cap:265000},programs:{cap:'= off'},textures:{cap:'= off'},residentMB:{cap:120},state:'XS'},
 trainpass:{draws:{cap:106},tris:{cap:276000},state:'XS'},
 air:{draws:{cap:119},tris:{cap:287000},state:'XS'},
 trips:{residentBackMB:3/* after within +-3 of before, every trip */,peakMB:150/* MEMORY-RULES section 2: peak on a trip west <= 150 */,programsGrow:0,texturesGrowAfterTrip1:0,geometriesGrow:40,state:'XS'},
};
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
ok('caps table: every view has numbers and a state (XS = confirm on the iPhone XS)',()=>{for(const [k,v] of Object.entries(CAPS)){assert.ok(['XS','TBM','pinned'].includes(v.state),k);}});
ok('R10: lag_stadium2 is default OFF while any cap is TBM / XS',()=>{const pending=Object.values(CAPS).some(v=>v.state!=='pinned');
 const L=fs.readFileSync(path.join(ROOT,'lib/lagSwitches.ts'),'utf8');const m=/LAG_DEFAULT_OFF:readonly LagSwitch\[\]=\[([\s\S]*?)\];/.exec(L);
 if(pending)assert.ok(m&&/'stadium2'/.test(m[1]),'stadium2 must stay in LAG_DEFAULT_OFF until every cap is confirmed');});
// stadium-fix4 (Dec 11 2026): +0 shader programs. The bowl's own material sites (every other stadium mesh joins the island's linked paint
// batches): the label atlas = world.ts sign()'s MeshStandardMaterial(map + emissiveMap) program, the store fronts = a CLONE of a material
// the island already linked (fallback Lambert only if none linked in 60 s). Any other new material / shader patch = a new program = a
// compile freeze on the XS. Browser proof: _recovery-nov20/stadium/fix4/prog.cjs -> --programs=<prog-iphone-*.json> below.
ok('+0 programs: the stadium chunk creates no material / shader besides the label atlas and the store-front clone',()=>{
 const dir=path.join(ROOT,'lib/town/stadium2'),files=[...fs.readdirSync(dir).filter(f=>f.endsWith('.ts')).map(f=>path.join(dir,f)),...fs.readdirSync(path.join(ROOT,'lib/town')).filter(f=>/^stadium2\w*\.ts$/.test(f)).map(f=>path.join(ROOT,'lib/town',f))];
 const seen=[];for(const f of files){const code=fs.readFileSync(f,'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');
  for(const m of code.matchAll(/new T\.(\w*Material)\b|\b(ShaderMaterial|RawShaderMaterial|onBeforeCompile\s*=|customProgramCacheKey\s*=(?!=))/g))/* ROUND4-Q7: an assignment, not a comparison (mount.ts READS the island grass material's key to find it) */seen.push(path.basename(f)+':'+(m[1]||m[2]).replace(/\s*=$/,''));}
 assert.deepEqual(seen.sort(),['mount.ts:MeshStandardMaterial','storeFronts.ts:MeshLambertMaterial'].sort(),'material sites: '+seen.join(', '));});
const pf=(process.argv.find(a=>a.startsWith('--programs='))||'').slice(11);
/* stadium-shape2 (SHAPE2-DEC11 item 1): the program IDENTITY key, order-independent and stricter than fix4's. three.js r169's cacheKey
   (WebGLPrograms.getProgramCacheKey) is order-independent except fields 0 / 1 of a ShaderMaterial / RawShaderMaterial key: the
   customVertexShaderID / customFragmentShaderID of WebGLShaderCache, a session-wide counter (_id++) handed to each distinct shader
   string the first time it is seen (and handed out again after a stage is freed). fix4 collapsed both to 'S' (every ShaderMaterial with
   the same parameters then looked alike: a NEW ShaderMaterial could hide behind an old one). Now they are replaced by the SHA-1 of the
   program's final GLSL (vertex + fragment as sent to shaderSource; prog2.cjs records it as `sk`). The program's `name` is not used: for
   a built-in program shared by several materials it is the first one to compile (order again), and it is not part of three's identity.
   Built-in keys stay as three makes them (shaderID + parameters + customProgramCacheKey): a material whose onBeforeCompile inlines a
   stadium constant compiles ONE program in either mode, the same key; its GLSL differs (listed, not failed: SHAPE2-DEC11 table). */
if(pf){const r=JSON.parse(fs.readFileSync(pf,'utf8'));const K=q=>{const a=q.k.split(',');if(/^\d+$/.test(a[0])&&/^\d+$/.test(a[1])){assert.ok(q.sk,'a ShaderMaterial program without its GLSL hash: record with _recovery-nov20/stadium/shape2/prog2.cjs');a[0]='glsl:'+q.sk;a[1]='';}return a.join(',');};
 for(let i=0;i<r.on.per.length;i++){const on=r.on.per[i],off=r.off.per[i];ok(`programs ${on.id}: ON ${on.progs.length} <= OFF ${off.progs.length}, every ON program also in OFF (order-independent key)`,()=>{
  assert.equal(on.id,off.id);assert.ok(on.progs.length<=off.progs.length,'count');const O=new Set(off.progs.map(K));
  const extra=on.progs.filter(q=>!O.has(K(q))).map(q=>(q.n||'(unnamed)')+' '+JSON.stringify((on.users[q.id]||[]).slice(0,2)));assert.deepEqual(extra,[],'new with the switch on');});}}
const mf=(process.argv.find(a=>a.startsWith('--measure='))||'').slice(10);
if(mf){const r=JSON.parse(fs.readFileSync(mf,'utf8')),get=(mode,id)=>r.find(o=>o.mode===mode&&o.id===id);
 for(const id of ['square','station','trainpass','air'])ok(`measure ${id}: inside the caps`,()=>{const on=get('on',id),off=get('off',id),c=CAPS[id];assert.ok(on,'no on row');
  for(const k of ['draws','tris','residentMB','textures','programs']){if(!c[k])continue;const cap=c[k].cap==='= off'?off?.[k]:c[k].cap;if(cap==null)continue;assert.ok(on[k]<=cap,`${k} ${on[k]} > ${cap}`);}});
 ok('measure trips: resident back within +-3 MB, peak <= 150, programs +0, textures +0 after trip 1',()=>{const t=get('on','trips').trips,c=CAPS.trips;
  for(const x of t){assert.ok(Math.abs(x.after-x.before)<=c.residentBackMB,`resident ${x.before} -> ${x.after}`);assert.ok(x.peak<=c.peakMB,'peak '+x.peak);assert.ok(x.progs[1]-x.progs[0]<=c.programsGrow,'programs');assert.ok(Math.abs(x.geoAfter-x.geoBefore)<=c.geometriesGrow,'geometries');}
  for(let i=1;i<t.length;i++)assert.ok(t[i].tex[1]-t[i].tex[0]<=c.texturesGrowAfterTrip1,'textures after trip 1');});}
console.log(failed?`\n${failed} FAILED`:'\nstadium2-budget: all ok');process.exit(failed?1:0);

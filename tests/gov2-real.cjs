#!/usr/bin/env node
// lag_gov2 (pace-real, Dec 2 2026; lib/graphics/heatTier.ts gov2Sample; _recovery-nov20/PACE-REAL-DEC2.md): the sustained governor steps a
// phone down only on REAL slowness (frames missing their slot by a display tick while the frame WORK is over budget, or >= 100 ms frames),
// never on 60 Hz vsync quantisation. Fed with the real iPhone 17 Pro Max traces (live push 1, Dec 2: _recovery-nov20/real-17/*-raw.json,
// rows [t, rAF dt, renders, ..., cbMs, leg]): the old p75 rule steps it down, gov2 must not. A synthetic slow phone must step down within
// ~8 s and come back up when it recovers. Run: node tests/gov2-real.cjs
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),assert=require('node:assert/strict');
const load=p=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,Math,require:()=>({})});return m.exports;};
const {ThermalGovernor,DEFAULT_GOVERNOR}=load('lib/graphics/heatTier.ts');
const SLOT=1000/30,TICK=1000/60;
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
/** Feed presented frames {interval, work, slot} the way islandHeat.afterRender does on a governed phone (30 fps-normalised). */
function feed(g,frames,t0=0){let t=t0;const ch=[];for(const f of frames){t+=f.interval;const k=SLOT/f.slot;const r=g.sample(t,f.interval*k,f.work*k,120,'',f.interval>=f.slot+TICK*.5);if(r!==-1)ch.push({t:Math.round(t),tier:r,why:g.log[g.log.length-1].reason});}return {t,ch};}
/** Real trace -> presented frames: interval = rAF dt summed since the last rendered tick, work = that frame's rAF-callback ms. */
function real(file,leg,slot=SLOT){const dir=path.join(__dirname,'..','..','_recovery-nov20','real-17');const p=path.join(dir,file);if(!fs.existsSync(p))return null;
 const j=JSON.parse(fs.readFileSync(p,'utf8'));const rows=j[leg];if(!rows)return null;const out=[];let acc=0,seen=false;
 for(const r of rows){acc+=r[1];if(r[2]>0){if(seen)out.push({interval:acc,work:r[9],slot});acc=0;seen=true;}}return out;}
const p75=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length*.75)];};
ok('defaults: gov2 off in the class (Town turns it on via lag_gov2), miss share 40 %, work 24 ms, >= 100 ms share 3 %, calm work 20 ms',()=>{
 assert.equal(DEFAULT_GOVERNOR.gov2,false);assert.equal(DEFAULT_GOVERNOR.gov2MissShare,.4);assert.equal(DEFAULT_GOVERNOR.gov2WorkMs,24);assert.equal(DEFAULT_GOVERNOR.gov2BigShare,.03);assert.equal(DEFAULT_GOVERNOR.gov2CalmWorkMs,20);
});
const legs=[['s2-base-raw.json','walk'],['s2-base-raw.json','fly'],['s2-base-raw.json','stadium'],['s2-base-raw.json','cove'],['s2-res_2-raw.json','walk'],['s2-res_2-raw.json','cove'],['s2-lag_px_0-raw.json','walk'],['s2-lag_px_0-raw.json','cove']];
let realSeen=0;
for(const [file,leg] of legs){const fr=real(file,leg);if(!fr||fr.length<100)continue;realSeen++;
 ok(`real iPhone 17 Pro Max ${file.replace('-raw.json','')} ${leg} (${fr.length} frames, interval p75 ${p75(fr.map(f=>f.interval)).toFixed(0)} ms, work p75 ${p75(fr.map(f=>f.work)).toFixed(0)} ms), looped 3x: gov2 never steps`,()=>{
  const all=[...fr,...fr,...fr];const g=new ThermalGovernor({sustain:true,gov2:true});const r=feed(g,all);
  assert.equal(r.ch.length,0,JSON.stringify(r.ch));assert.equal(g.tier,0);
  const o=new ThermalGovernor({sustain:true});const ro=feed(o,all);console.log(`       old p75 rule on the same frames: ${ro.ch.filter(c=>c.why.startsWith('gov:down')).length} gov:down`);
 });}
ok('the real traces are present (at least the walk / fly / stadium legs; skipped outside .claude/worktrees)',()=>{if(!fs.existsSync(path.join(__dirname,'..','..','_recovery-nov20','real-17')))return;assert.ok(realSeen>=3,`only ${realSeen} legs found`);});
ok('real stand leg (20 fps rest, slot 50 ms): no gov2 step (the learned-baseline rule, unchanged, is not this rule)',()=>{const fr=real('s2-base-raw.json','stand',50);if(!fr)return;const g=new ThermalGovernor({sustain:true,gov2:true});const r=feed(g,[...fr,...fr]);assert.equal(r.ch.filter(c=>c.why.startsWith('gov:')).length,0,JSON.stringify(r.ch));});
// synthetic 60 Hz streams
let seed=3;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
const synth=(secs,f)=>{const out=[];let t=0;while(t<secs*1000){const x=f(t);out.push(x);t+=x.interval;}return out;};
const cool17=t=>({interval:rnd()<.45?50:33.3,work:9+rnd()*10,slot:SLOT});// the 17: 33 / 50 mix (pacing), work 9-19 ms
const slow=t=>({interval:rnd()<.5?50:66.7,work:28+rnd()*6,slot:SLOT});// over budget: work p75 ~31 ms, every frame misses
const fine=t=>({interval:33.3,work:10+rnd()*6,slot:SLOT});
ok('synthetic cool flagship (45 % of frames at 50 ms, work 9-19 ms) for 5 min: no step (the old rule steps down)',()=>{
 const fr=synth(300,cool17);const g=new ThermalGovernor({sustain:true,gov2:true});assert.equal(feed(g,fr).ch.length,0);
 const o=new ThermalGovernor({sustain:true});assert.ok(feed(o,fr).ch.some(c=>c.why.startsWith('gov:down')));
});
ok('synthetic slow phone (work p75 ~31 ms, intervals 50 / 67): down within ~8 s; the line carries work + miss share; recovers -> back up after 25 s, never above where it started',()=>{
 const g=new ThermalGovernor({sustain:true,gov2:true});const a=feed(g,synth(20,slow));const d=a.ch.find(c=>c.why.startsWith('gov:down'));
 assert.ok(d&&d.t<=8500,JSON.stringify(a.ch));assert.match(d.why,/^gov:down 1 p75 \d+ ms work \d+ miss \d+%$/);
 const b=feed(g,synth(60,fine),a.t);const u=b.ch.find(c=>c.why.startsWith('gov:up'));assert.ok(u,JSON.stringify(b.ch));assert.ok(u.t-a.t>=25000&&u.t-a.t<=40000,String(u.t-a.t));assert.equal(g.tier,0);
});
ok('a slow phone never goes below govMaxTier (2)',()=>{const g=new ThermalGovernor({sustain:true,gov2:true});feed(g,synth(120,slow));assert.equal(g.tier,2);});
ok('>= 100 ms frames over 3 % step down even when the work looks small (GPU-bound / async submit)',()=>{
 const g=new ThermalGovernor({sustain:true,gov2:true});const r=feed(g,synth(20,()=>({interval:rnd()<.06?117:33.3,work:8,slot:SLOT})));assert.ok(r.ch.some(c=>c.why.startsWith('gov:down')),JSON.stringify(r.ch));
});
ok('a 20 fps rest slot (50 ms) at 50 / 67 with light work: no step (misses at rest are pacing)',()=>{
 const g=new ThermalGovernor({sustain:true,gov2:true});assert.equal(feed(g,synth(60,()=>({interval:rnd()<.4?66.7:50,work:14,slot:50}))).ch.length,0);
});
// vsync2 (Dec 3 2026; _recovery-nov20/VSYNC2-DEC2.md): the real iPhone XS on push 2 (lag_vsync v1 misread) presented 17 / 67 ms frames
// (walking in town, ticks 1:42 2:192 4:350; standing 1:68 2:494 4:193) with work 11-15 ms. gov2's own rule must not step on that (work in
// budget, tick 16.7 = the pacer off / in fallback). The XS's push-2 steps were the start-up and learned-baseline rules ("start-up: median
// 45 ms", "throttling: median 45 ms vs baseline 26 ms"), which read the raw interval median: the fix is that the pacer never presents
// 17 / 67 again (vsync-pace.cjs), so the same phone at 33 ms must not step either.
const xsMix=w=>{const r=rnd()*(w?584:755);const k=w?(r<42?1:r<234?2:4):(r<68?1:r<562?2:4);return {interval:k*TICK,work:11+rnd()*4,slot:SLOT};};
ok('XS push-2 trace (17 / 67 ms stretches, work 11-15 ms), walk + stand 3 min each: gov2\'s sustained rule never steps (tick 16.7)',()=>{
 const fr=[...synth(180,()=>xsMix(true)),...synth(180,()=>xsMix(false))];const g=new ThermalGovernor({sustain:true,sustainOnly:true,gov2:true});const r=feed(g,fr);
 assert.equal(r.ch.length,0,JSON.stringify(r.ch));
 const full=new ThermalGovernor({sustain:true,gov2:true});const rf=feed(full,fr);console.log(`       the full phone governor on the same frames (start-up + learned-baseline rules, as on the XS): ${rf.ch.map(c=>c.why).join(' | ')||'no step'}`);
});
ok('the same XS work presented at 33 ms (what vsync2 should give): the full phone governor (start-up, baseline, gov2) never steps in 5 min',()=>{
 const g=new ThermalGovernor({sustain:true,gov2:true});const r=feed(g,synth(300,()=>({interval:33.3,work:11+rnd()*4,slot:SLOT})));assert.equal(r.ch.length,0,JSON.stringify(r.ch));
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('gov2-real ok');

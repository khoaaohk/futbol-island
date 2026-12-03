#!/usr/bin/env node
// smooth-15 (Dec 2 2026): lag_gov, the sustained-slowness rule of the heat governor (lib/graphics/heatTier.ts govSample; default OFF).
// Off = today's governor exactly (same tier trace on the same frames); on: down after sustained p75 > 40 ms, never below govMaxTier (2),
// up only after 25 s calm and never above the tier it left, flaps double the wait, short bursts / rest-normalised frames never step.
// Run: node tests/smooth-gov.cjs
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),assert=require('node:assert/strict');
const load=p=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,Math,require:()=>({})});return m.exports;};
const {ThermalGovernor,DEFAULT_GOVERNOR}=load('lib/graphics/heatTier.ts');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
function run(g,ms,frame,start=0){let t=start;const ch=[];while(t<start+ms){const f=frame(g.tier,t);t+=f.interval;const r=g.sample(t,f.interval,9,f.load??(120+(t/3000|0)%5*40),'');if(r!==-1)ch.push({t:Math.round(t),tier:r,why:g.log[g.log.length-1].reason});}return {t,ch};}
const slowAt=ms=>(tier)=>({interval:tier===0?ms:1000/30});// slow only at tier 0 (3.0)

ok('defaults (the class option; Town turns it on via lag_gov, default ON since Dec 2): off, 40 ms / 7 s down, 36 ms / 25 s up, floor tier 2',()=>{
 assert.equal(DEFAULT_GOVERNOR.sustain,false);assert.equal(DEFAULT_GOVERNOR.govSlowMs,40);assert.equal(DEFAULT_GOVERNOR.govDownMs,7000);
 assert.equal(DEFAULT_GOVERNOR.govCalmMs,36);assert.equal(DEFAULT_GOVERNOR.govUpMs,25000);assert.equal(DEFAULT_GOVERNOR.govMaxTier,2);
});
ok('off = today: a phone at a steady 50 ms (learned as normal, changing scene load) never steps; same trace as before the rule existed',()=>{
 const a=new ThermalGovernor(),b=new ThermalGovernor({sustain:false});
 const f=()=>({interval:50});const ra=run(a,5*60e3,f),rb=run(b,5*60e3,f);
 assert.equal(a.tier,0);assert.deepEqual(ra.ch,rb.ch);assert.equal(ra.ch.length,0);
});
ok('on: sustained 50 ms at tier 0 -> tier 1 after ~7 s; probes back up after 25 s, and each failed probe doubles the wait (no seesaw)',()=>{
 const g=new ThermalGovernor({sustain:true});const r=run(g,10*60e3,slowAt(50));
 const ups=r.ch.filter(c=>c.tier===0).map(c=>c.t),gaps=ups.slice(1).map((u,i)=>u-ups[i]);
 assert(gaps.every((x,i)=>i===0||x>gaps[i-1]*1.5),'wait between probes grows: '+gaps);assert(ups.length<=5,'at most 5 probes in 10 min: '+ups.length);
 assert(r.ch[0].tier===1&&r.ch[0].t>=7000&&r.ch[0].t<=9500,'first down at 7-9.5 s: '+JSON.stringify(r.ch[0]));assert(/^gov:down 1/.test(r.ch[0].why));
 assert.equal(r.ch[1].tier,0);assert(/^gov:up 0/.test(r.ch[1].why));assert(r.ch[1].t-r.ch[0].t>=25000);
 assert.equal(r.ch[2].tier,1);assert.equal(g.tier,1);
 assert(g.gov.upNeeded>=50000,'the flap doubled the calm needed: '+g.gov.upNeeded);
});
ok('on: never below govMaxTier (2.0) however slow; the old severe rule (p90 >= 100 ms) still acts as before',()=>{
 const g=new ThermalGovernor({sustain:true});run(g,3*60e3,()=>({interval:66.7}));assert.equal(g.tier,2,'66.7 ms everywhere stops at tier 2');
 const s=new ThermalGovernor({sustain:true});run(s,3*60e3,()=>({interval:120,load:120}));assert.equal(s.tier,4,'severe keeps its own rule');
});
ok('on: bursts (2 s slow every 8 s), a fast phone (33 ms) and jitter around 36 ms never step',()=>{
 for(const f of [(tier,t)=>({interval:t%8000<2000?50:1000/30}),()=>({interval:1000/30}),()=>({interval:33.3+rnd()*4})]){const g=new ThermalGovernor({sustain:true});const r=run(g,5*60e3,f);assert.equal(r.ch.length,0,JSON.stringify(r.ch));}
});
ok('on: hysteresis: slow 10 s -> down; fast again 20 s -> still down; 25 s+ -> up; never above the tier it started from',()=>{
 const g=new ThermalGovernor({sustain:true});let slow=true;const r=run(g,90e3,(tier,t)=>({interval:t<12000?50:1000/30}));
 assert.equal(r.ch[0].tier,1);const up=r.ch.find(c=>c.tier===0);assert(up&&up.t-r.ch[0].t>=25000,'up after >= 25 s calm');assert.equal(g.tier,0);
 const r2=run(g,120e3,()=>({interval:1000/30}),r.t);assert.equal(r2.ch.length,0,'no step above tier 0');void slow;
});
ok('on: gaps (> 250 ms: menus, background) restart the window and are never judged',()=>{
 const g=new ThermalGovernor({sustain:true});const r=run(g,60e3,(tier,t)=>({interval:t%3000<40?400:1000/30}));assert.equal(r.ch.length,0);
});
ok('desktop (sustainOnly, govMaxTier 1): a 60 fps desktop never steps; a 25 fps one steps to tier 1 and no further; no start-up / baseline rules',()=>{
 const fast=new ThermalGovernor({sustain:true,sustainOnly:true,govMaxTier:1});assert.equal(run(fast,120e3,()=>({interval:1000/60})).ch.length,0);
 const jank=new ThermalGovernor({sustain:true,sustainOnly:true,govMaxTier:1});assert.equal(run(jank,120e3,(tier,t)=>({interval:t%2000<300?120:1000/60})).ch.length,0,'short spikes: p75 stays low');
 const slow=new ThermalGovernor({sustain:true,sustainOnly:true,govMaxTier:1});const r=run(slow,120e3,()=>({interval:45}));assert.equal(r.ch.length,1);assert.equal(r.ch[0].tier,1);assert(/^gov:down 1/.test(r.ch[0].why));
 const town=fs.readFileSync('lib/graphics/islandHeat.ts','utf8');assert.match(town,/govDesk\?\{sustain:true,sustainOnly:true,govMaxTier:1\}/);assert.match(town,/else if\(govDesk&&!held\)/);
 // rc-lag1: the desktop judges a deliberate rest slot against 30 fps (the browser run stepped a 60 fps desktop down at the 20 fps idle rest)
 assert.match(town,/const kd=Math\.min\(1,\(1000\/30\)\/Math\.max\(frameMsNow\(\),idleCap,1\)\);(?:\/\*[^*]*\*\/)?const next=governor\.sample\(now,interval\*kd,work\*kd,/);
 {const kd=(slot)=>Math.min(1,(1000/30)/Math.max(slot,1));const rest=new ThermalGovernor({sustain:true,sustainOnly:true,govMaxTier:1});assert.equal(run(rest,120e3,()=>({interval:50*kd(50)})).ch.length,0,'20 fps rest on time: never steps');assert.equal(kd(1000/60),1,'no slot: raw');const late=new ThermalGovernor({sustain:true,sustainOnly:true,govMaxTier:1});assert.equal(run(late,120e3,()=>({interval:110*kd(50)})).ch.length,1,'rest frames 2x late still step');}
});
process.exitCode=failed?1:0;console.log(failed?failed+' failed':'all ok');

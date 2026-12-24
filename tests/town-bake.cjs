#!/usr/bin/env node
// TOWN BAKE ORACLE (P3, Dec 1 2026; scripts/bake-town.cjs, lib/town/townBake.ts). In the Node harness of the island bake
// (scripts/bake-island-data.cjs bakeWorld, the same vm loader tests/prebuilt-image.cjs uses):
//  1. the townsfolk built from the BAKED plan (isWalkable / safeNpcPath made to throw: never called) deep-equal the townsfolk the device
//     computes today (ids, homes, start positions, routes) for all 205 NPC_DIALOGUES;
//  2. the baked ride ramps (through JSON, as shipped) deep-equal planRideRamps + planRoofRamps;
//  3. the switch-off path is today's: the computed townsfolk / ramps hash to the PIN recorded with the fastload-2 code (37701928, before
//     town-bake touched islandNpcs.ts); a world or NPC edit changes the pin legitimately: PIN=print prints the new values;
//  4. the reader (townBake.ts) gives nothing without `pb_town`, and falls back (null) on a missing block, another bake id, another
//     version, a wrong NPC count / definition hash, other ramp inputs, a wrong shore size;
//  5. the shore raster has the expected size and is deterministic (two runs, same bytes) and has land where the island is.
// usage: node --expose-gc --max-old-space-size=6144 tests/town-bake.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),D=require(base+'/scripts/bake-island-data.cjs'),B=require(base+'/scripts/bake-town.cjs');
const T=require('node:module').createRequire(base+'/package.json')('three');
/* night-trim (Dec 9 2026): npcs pin refreshed 1db559c7139c8dca -> 0038465fdd5ee91c: the townsfolk seats moved on purpose in c19e01c28 (benches: every
   bench states its facing) and 7bd4e52ce (benches3: Bisi / Lan / Mbali / Pieter / Seo-yeon re-seated); checks 1 + 2 (baked == computed) were green throughout */
/* RC-49c (Dec 16 2026): npcs pin refreshed 0038465fdd5ee91c -> f469c183603c419b: 910397a13 (Z1 5a, owner Dec 16 "gates on both sides") moves
   each crossing's far gate post, AND its 0.3 m collider (trainRunning buildCrossing obstacles), across the path in the comic look, in BOTH
   worlds (comicOn, not the stadium switch). One townsperson changes: Rui's wander route gains one waypoint (-62.17, 103.40) so it goes round
   the new post (833 -> 834 route points); homes, starts and the other 204 are identical. Proven: the same tip with the old collider spot gives
   the old pin. A recorded fingerprint updated for an intended world change, not a looser check: checks 1 + 2 (baked == computed) stay green */
/* GROUND-FIX (Dec 22 2026): npcs pin refreshed f469c183603c419b -> 120b313e99d28818: things that were walked through are solid now, so 8 of the 205
   stand up to 1 m aside or walk another way round (runner-amara, video-keiko, sandbar-nia, summit-esperanza, summit-desta, folk-hamza, folk-abebe,
   folk-eleni); the other 197 are identical to 874541e57, compared one by one */
/* RELEASE surf (Dec 24 2026): 120b313e99d28818 -> 1afe019ba3e28ba4: a lamp was moved out of a tree (5c0279bd5), so enzo's way has one waypoint more; the other 204 are identical, compared one by one */
const PIN={npcs:'1afe019ba3e28ba4',ramps:'474ee59b12395941'};
const sha=x=>crypto.createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0,16);
const view=entries=>entries.map(e=>({id:e.id,home:e.home,route:e.route}));
(async()=>{
 const t0=Date.now(),r=await D.bakeWorld('?look=comic');
 const t=B.bakeTown(r,'gp-test');const c=t.ctx,computed=view(t.entries);
 console.log(`bake: ${t.stats.npc} townsfolk, ${t.stats.ramps} ramps, npc ${t.stats.npcMs} ms, shore ${t.stats.shoreMs} ms (${t.stats.tris} tris, ${t.stats.objects} meshes, ${t.stats.top} top-level ground; sky atlas gzip ${t.stats.skyAtlasGzip} B)`);
 // 3. pin (switch off = today's computation)
 if(process.env.PIN==='print')console.log('PIN',JSON.stringify({npcs:sha(computed),ramps:sha(c.ramps)}));
 else{assert.equal(sha(computed),PIN.npcs,'computed townsfolk differ from the fastload-2 pin');assert.equal(sha(c.ramps),PIN.ramps,'computed ramps differ from the pin');console.log('ok 3 switch-off path = pinned fastload-2 computation');}
 // 1. baked plan -> the same townsfolk, without one walkability query
 const crm=require(base+'/scripts/crMath.cjs'),un=crm.install(Math);let baked;
 try{const N=c.L('lib/graphics/islandNpcs.ts'),boom=()=>{throw new Error('isWalkable called with a baked plan');};
  const npcs=N.createIslandNpcs(new T.Scene(),{isWalkable:boom,heightAt:c.placement.heightAt},undefined,undefined,Int32Array.from(JSON.parse(JSON.stringify(t.block)).npc));baked=view(npcs.entries);
  assert.equal(JSON.stringify(Array.from(npcs.plan())),JSON.stringify(t.block.npc),'plan codes echo');}finally{un();}
 assert.equal(baked.length,computed.length);for(let i=0;i<computed.length;i++)assert.deepEqual(baked[i],computed[i],'townsperson '+computed[i].id);
 const moved=t.block.npc.filter((v,i)=>i%3===0&&v>0).length,wander=t.block.npc.filter((v,i)=>i%3===1&&v).length,travel=t.block.npc.filter((v,i)=>i%3===2&&v>=0).length;
 console.log(`ok 1 baked townsfolk deep-equal computed (${computed.length}; spot moved ${moved}, wander routes ${wander}, travel lines ${travel}; routes ${computed.reduce((n,e)=>n+e.route.length,0)} points)`);
 // 2. ramps through JSON
 assert.equal(JSON.stringify(JSON.parse(JSON.stringify(t.block.ramps))),JSON.stringify(c.ramps));/* cross-realm objects: compared as JSON (key order included) */console.log(`ok 2 baked ramps deep-equal computed (${c.ramps.length})`);
 // 4. the reader, in its own small sandbox with a location
 const reader=(search,pbPath=false)=>{const beacons=[],mods={'../prebuiltPath':{pbSwitchDefault:()=>pbPath}};/* rc-on (Dec 2 2026): pb_town defaults ON on the pre-built path (pbSwitchDefault), off on the device path */const ctx=vm.createContext({location:{search},window:{},URLSearchParams,JSON,Math,Int32Array,Array,Object,String,Number});
  const load=(f)=>{const m={exports:{}};vm.runInContext('(function(exports,module,require){'+ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText+'\n})',ctx)(m.exports,m,id=>id.endsWith('loadBeacon')?{beacon:s=>beacons.push(s)}:mods[id]);return m.exports;};
  return {TB:load('lib/town/townBake.ts'),beacons};};
 const NPC=c.L('lib/town/npcDialogues.ts').NPC_DIALOGUES,seen={...t.block.rampSig},shoreB=new Uint8Array(t.block.shore.raw),blk=()=>JSON.parse(JSON.stringify(t.block));
 {const {TB}=reader('');TB.setTownBake(blk(),'gp-test',shoreB);assert.equal(TB.townNpcPlan(NPC),null);assert.equal(TB.townRamps(seen),null);assert.equal(TB.townShore(t.block.shore.w,t.block.shore.h),null);}
 // rc-on: no param on the DEVICE path (above) = off; no param on the PRE-BUILT path = on; `&pb_town=0` = off on both
 {const {TB}=reader('',true);TB.setTownBake(blk(),'gp-test',shoreB);assert.equal(JSON.stringify(Array.from(TB.townNpcPlan(NPC))),JSON.stringify(t.block.npc),'pb_town default on (pre-built path)');}
 for(const pb of [false,true]){const {TB}=reader('?pb_town=0',pb);TB.setTownBake(blk(),'gp-test',shoreB);assert.equal(TB.townNpcPlan(NPC),null,'pb_town=0 off');assert.equal(TB.townBakeOn(),false);}
 {const {TB}=reader('?pb_town=1',false);assert.equal(TB.townBakeOn(),true,'pb_town=1 on any path (as before)');}
 {const {TB,beacons}=reader('?pb_town=1');TB.setTownBake(blk(),'gp-test',shoreB);assert.equal(JSON.stringify(Array.from(TB.townNpcPlan(NPC))),JSON.stringify(t.block.npc));assert.equal(JSON.stringify(TB.townRamps(seen)),JSON.stringify(c.ramps));assert.equal(TB.townShore(t.block.shore.w,t.block.shore.h),shoreB);assert.ok(beacons.includes('town:baked'));
  assert.equal(TB.townRamps({...seen,obstacles:seen.obstacles+1}),null);assert.equal(TB.townShore(t.block.shore.w+1,t.block.shore.h),null);assert.equal(TB.townNpcPlan(NPC.slice(1)),null);
  assert.equal(TB.townNpcPlan(NPC.map((d,i)=>i===7?{...d,x:d.x+1}:d)),null,'definition hash');}
 for(const [why,b,gp,sh] of [['missing',null,'gp-test',shoreB],['bake id','x','other',shoreB],['version',{...blk(),v:99},'gp-test',shoreB],['shore bytes',blk(),'gp-test',new Uint8Array(5)]]){
  const {TB,beacons}=reader('?pb_town=1');TB.setTownBake(b==='x'?blk():b,gp,sh);
  if(why==='shore bytes'){assert.equal(TB.townShore(t.block.shore.w,t.block.shore.h),null);assert.ok(TB.townNpcPlan(NPC));}else{assert.equal(TB.townNpcPlan(NPC),null);assert.equal(TB.townRamps(seen),null);}
  assert.ok(beacons.some(s=>s.startsWith('town:fallback')),why);}
 console.log('ok 4 reader: off without pb_town; fallback on missing / bake id / version / count / definitions / ramp inputs / shore size');
 // 5. shore raster
 const s2=B.shoreRaster(r);assert.equal(Buffer.compare(Buffer.from(s2.planes),Buffer.from(t.shore.planes)),0,'raster deterministic');
 const n=t.shore.w*t.shore.h,A=t.shore.planes.subarray(3*n),drawn=A.reduce((k,v)=>k+(v?1:0),0);assert.ok(drawn>n*.2&&drawn<n,'drawn '+drawn);
 console.log(`ok 5 shore raster ${t.shore.w}x${t.shore.h} deterministic, ${(100*drawn/n).toFixed(1)} % drawn`);
 console.log(`town-bake oracle: all ok in ${((Date.now()-t0)/1000).toFixed(0)} s`);
})().catch(e=>{console.error(e);process.exit(1);});

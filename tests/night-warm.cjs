#!/usr/bin/env node
// lag_nightwarm (Dec 3 2026, _recovery-nov20/NIGHT-WARM-DEC3.md): night needs no new shader programs.
// (1) the switch: default ON since Dec 4 2026 (push 10), &lag_nightwarm=1 on, lag=0 off; (2) the spot guard on three's real lights_fragment_begin:
// wraps exactly the spot loop body, balanced braces, idempotent, untouched elsewhere; (3) the island's real field lighting: with the switch
// the VISIBLE light set (what three keys programs on: counts by type) is identical day / sunset / night and through the fade, so the night
// switch links 0 new lit programs (and the warm queue's light signature does not change: no `warm:lights` re-warm); spots at intensity 0
// by day (= colour 0 = skipped by the guard); without the switch today's night-only pool; (4) wiring pins (fieldLighting, islandWarm).
'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict'),T=require('three'),ts=require('typescript');
process.chdir(path.resolve(__dirname,'..'));
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
(async()=>{const utils=await import('three/examples/jsm/utils/BufferGeometryUtils.js'),gradient={addColorStop(){}};const ctx=new Proxy({createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
 const LAG=path.resolve('lib/lagSwitches.ts');
 function loader(over){const cache=new Map();
  function load(file){file=path.resolve(file);if(file===LAG&&over){const real=loadRaw(file);return {...real,lagOn:(n,...a)=>n in over?over[n]:real.lagOn(n,...a)};}return loadRaw(file);}
  function loadRaw(file){if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,Math,Float32Array,URLSearchParams,document:{createElement:()=>({getContext:()=>ctx})},require:id=>id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):require(id)});return m.exports;}
  return load;}
 const chunk0=T.ShaderChunk.lights_fragment_begin;
 await ok('switch: ON by default (Dec 4 2026 push 10), &lag_nightwarm=0 off, lag=0 off',()=>{const L=loader(null)('lib/lagSwitches.ts');
  assert(!L.LAG_DEFAULT_OFF.includes('nightwarm'));assert.equal(L.lagOn('nightwarm',''),true);assert.equal(L.lagOn('nightwarm','?lag_nightwarm=0'),false);assert.equal(L.lagOn('nightwarm','?lag_nightwarm=1'),true);assert.equal(L.lagOn('nightwarm','?lag=0&lag_nightwarm=1'),false);});
 await ok('spot guard: wraps the spot loop body only, balanced, idempotent',()=>{const NW=loader({nightwarm:true})('lib/graphics/nightWarm.ts');
  const g=NW.guardSpotChunk(chunk0);assert(g,'markers found in three r'+T.REVISION);
  const cnt=(s,c)=>s.split(c).length-1;assert.equal(cnt(g,'{')-cnt(chunk0,'{'),1);assert.equal(cnt(g,'}')-cnt(chunk0,'}'),1);
  const a=g.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )'),b=g.indexOf('#endif',g.indexOf('#pragma unroll_loop_end',a)),m=g.indexOf(NW.SPOT_GUARD_MARK);
  assert(m>a&&m<b,'guard inside the spot block');assert(g.indexOf('spotLights[ i ]')<m&&g.indexOf('getSpotLightInfo')>m,'after the pick, before the light math');
  assert(/RE_Direct\([^;]*;\s*\}\s*\}\s*#pragma unroll_loop_end/.test(g.slice(a,b)),'closes right after RE_Direct, inside the loop');
  assert.equal(g.replace(/\n\t\t\/\* nightwarm spot guard \*\/ if \( spotLight\.color\.r \+ spotLight\.color\.g \+ spotLight\.color\.b > 0\.0 \) \{/,'').replace(/(RE_Direct\([^;]*;)\n\t\t\}/,'$1'),chunk0,'nothing else changed');
  assert.equal(NW.guardSpotChunk(g),null,'idempotent');assert.equal(NW.guardSpotChunk('no lights'),null);});
 const visibleSet=scene=>{const c={};scene.traverseVisible(o=>{if(o.isLight)c[o.type]=(c[o.type]||0)+1;});return JSON.stringify(c);};
 for(const lights of [true,false])await ok(`field lighting (lag_lights=${lights?1:0}): with nightwarm the light set never changes; without, night adds the pool`,()=>{
  T.ShaderChunk.lights_fragment_begin=chunk0;
  for(const warm of [true,false]){const load=loader({nightwarm:warm,lights}),scene=new T.Scene();scene.add(new T.HemisphereLight(),new T.DirectionalLight());
   const fields=load('lib/town/fields.ts').buildFormatFields(scene),pool=scene.getObjectByName('field-floodlight-pool'),spots=pool.children.filter(o=>o.isSpotLight);
   assert.equal(spots.length,lights?1:4);const camera=new T.PerspectiveCamera(50,1,.1,500);camera.position.set(0,60,80);camera.lookAt(0,0,0);camera.updateMatrixWorld();
   fields.primeLighting?.('day');const sets=new Set([visibleSet(scene)]);
   for(const [mode,steps] of [['day',3],['sunset',3],['night',40],['day',40],['night',2]]){for(let i=0;i<steps;i++){fields.updateLighting(mode,camera,null,1/30,false);sets.add(visibleSet(scene));
     if(mode!=='night'&&pool.userData.blend===0)assert(spots.every(s=>s.intensity===0),'day: spots at 0 (colour 0, skipped by the guard)');}}
   if(warm){assert.equal(sets.size,1,'one light set day and night: '+[...sets].join(' / '));assert(T.ShaderChunk.lights_fragment_begin.includes('nightwarm spot guard'),'guard installed');}
   else{assert.equal(sets.size,2,'today: a day set and a night set');}
   fields.dispose?.();}
  T.ShaderChunk.lights_fragment_begin=chunk0;});
 await ok('wiring: fieldLighting + islandWarm stand-in lights follow the switch',()=>{
  const fl=fs.readFileSync('lib/town/fieldLighting.ts','utf8'),iw=fs.readFileSync('lib/town/islandWarm.ts','utf8');
  assert.match(fl,/const warmPool=nightWarmOn\(\)&&installSpotGuard\(\)/);assert.equal((fl.match(/lightRoot\.visible=poolVisible\([^)]*warmPool\)/g)||[]).length,2,'prime + update');
  assert.doesNotMatch(fl,/lightRoot\.visible=night\|\|blend>0/);
  assert.match(iw,/readTimeOfDay\(\)==='night'\|\|nightWarmOn\(\)&&installSpotGuard\(\)\)/);});
 if(failed){console.log(failed+' failed');process.exit(1);}console.log('night-warm: all ok');
})();

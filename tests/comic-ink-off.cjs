#!/usr/bin/env node
// Outlines OFF by default (owner Dec 6 2026, "let's apply outlines off"; _recovery-nov20/RC-22-DEC6.md). The comic ink pass (outline,
// paper grain, far haze, under-water line tint) and the phones' edge smoother are off on every device; `&lag_ink=1` = push 21's look.
// Checks: the switch parses as a dark lag switch; the island + room installers never turn the pass on, never hand its programs to the
// background compile and never allocate its targets without the switch; the tier >= 2 auto-drop still applies with it; the water steps
// stay tied to the heat tier (not to the switch); the canvas has no MSAA unless `&aa=msaa` asks (outlines off only). Run: node tests/comic-ink-off.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=(p,req={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,Math,WeakMap,Map,Set,require:n=>req[n]??{}});return m.exports;};
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};

ok('lag_ink: default OFF everywhere, =1 on, =0 / lag=0 off',()=>{
 const L=load('lib/lagSwitches.ts',{'./graphics/pxClass':{strongIphonePage:()=>false,xsClassPage:()=>false}});
 assert.ok(L.LAG_DEFAULT_OFF.includes('ink'));
 assert.equal(L.lagOn('ink',''),false);assert.equal(L.lagOn('ink','?lag_ink=1'),true);assert.equal(L.lagOn('ink','?lag_ink=0'),false);
 assert.equal(L.lagOn('ink','?lag_ink=1&lag=0'),false);
 assert.equal((L.LAG_DEFAULT_ON_CLASS_XS||{}).ink,undefined,'no device class restores it yet');
 const X=load('lib/lagSwitches.ts',{'./graphics/pxClass':{strongIphonePage:()=>true,xsClassPage:()=>true}});
 assert.equal(X.lagOn('ink',''),false,'XS / strong iPhone class: off too');
});

ok('island installer: pass gated by the switch AND the heat tier; nothing compiled ahead / allocated without it',()=>{
 const s=read('lib/graphics/comicLook.ts');
 assert.match(s,/export function comicInkOn\(\):boolean\{return lagOn\('ink'\);\}/);
 assert.match(s,/const inkOn=comicInkOn\(\);let passOn=inkOn&&effectiveTier\(\)<2;subscribeHeatTier\(\(\)=>\{passOn=inkOn&&effectiveTier\(\)<2;\}\);/,'tier >= 2 still drops it when on; a tier change never turns it on when off');
 assert.match(s,/if\(inkOn\)warmScenes\.set\(renderer,/,'the 3 pass programs are not handed to prog-bg when off');
 // every target allocation sits behind the render wrapper, whose first line returns to the plain render when !passOn
 assert.match(s,/if\(!passOn\|\|renderer\.getRenderTarget\(\)!==null\|\|!cam\.isPerspectiveCamera/,'no pass -> plain render (straight to the canvas)');
 assert.match(s,/want\(ratios\)\{if\(!passOn\)return;/,'lag_rt: no idle target sets while off');assert.match(s,/ready\(ratio\)\{if\(!passOn\)return true;/);
 const allocs=(s.match(/makeTarget\(w,h,|new T\.WebGLRenderTarget\(/g)||[]).length;assert.ok(allocs>0);
 assert.match(s,/export function comicCanvasMsaa\(\):boolean\{if\(comicInkOn\(\)\)return false;/,'canvas MSAA only with outlines off + &aa=msaa');
});

ok('rooms: same switch, canvas MSAA as at tier 2, warm into a throw-away target without the composite',()=>{
 const s=read('lib/graphics/comicRoomLook.ts');
 assert.match(s,/const inkOn=comicInkOn\(\);let passOn=inkOn&&effectiveTier\(\)<2;/);
 assert.match(s,/if\(!comicOn\(\)\|\|!comicInkOn\(\)[^|]*\|\|effectiveTier\(\)>=2\)return true;/);
 assert.match(s,/if\(!inkOn\)\{[^\n]*t\.dispose\(\);\}return;\}/);
});

ok('quality: canvas antialias = comicCanvasMsaa() under the look (false by default = the tier-2 look)',()=>{
 assert.match(read('lib/graphics/quality.ts'),/antialias: comicCanvasMsaa\(\)/);
});

ok('the heat tier, not the switch, still drives the water steps (shore ripples / clear water)',()=>{
 for(const f of ['lib/graphics/waterSurface.ts','lib/graphics/heatTier.ts'])if(fs.existsSync(path.join(ROOT,f)))assert.doesNotMatch(read(f),/comicInkOn|lagOn\('ink'\)/,f);
 const users=require('child_process').execFileSync('git',['grep','-l','comicInkOn\\|lagOn(.ink.)','--','lib','components','app'],{cwd:ROOT,encoding:'utf8'}).trim().split('\n').sort();
 assert.deepEqual(users,['lib/graphics/comicLook.ts','lib/graphics/comicRoomLook.ts'],'only the two installers read the switch');
});

if(failed){console.log(failed+' failed');process.exit(1);}console.log('comic-ink-off: all ok');

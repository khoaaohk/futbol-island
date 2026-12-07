#!/usr/bin/env node
// load2 (Dec 4 2026, _recovery-nov20/LOAD2-DEC4.md): lag_load2 (ON since Dec 5 2026; =0 = push 12) parts a / b / c: switch parsing, the title order rule, wiring pins.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(rel,mocks={}){const src=fs.readFileSync(path.join(base,rel),'utf8');const out=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 const m={exports:{}};new Function('require','module','exports',out)(n=>{if(n in mocks)return mocks[n];if(n==='three')return T;throw new Error('unmocked '+n+' in '+rel);},m,m.exports);return m.exports;}
const src=r=>fs.readFileSync(path.join(base,r),'utf8');
let fails=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){fails++;console.log('FAIL '+name+'\n  '+String(e&&e.stack||e).split('\n').slice(0,3).join('\n  '));}};
const L2=tsLoad('lib/graphics/load2.ts');
ok('switch: off without the query; =1 all parts; =a,c some; lag=0 off; =0 off',()=>{
 for(const p of ['a','b','c'])assert.equal(L2.load2On(p,''),true);/* ON by default since Dec 5 2026 */
 for(const p of ['a','b','c'])assert.equal(L2.load2On(p,'?lag_load2=0'),false);
 for(const p of ['a','b','c'])assert.equal(L2.load2On(p,'?lag_load2=1'),true);
 assert.deepEqual(['a','b','c'].map(p=>L2.load2On(p,'?lag_load2=a,c')),[true,false,true]);
 assert.equal(L2.load2On('a','?lag_load2=1&lag=0'),false);assert.equal(L2.load2On('b','?lag_load2=0'),false);
 const lag=src('lib/lagSwitches.ts');assert.ok(!/LAG_DEFAULT_OFF:readonly LagSwitch\[\]=\[[^\]]*'load2'/.test(lag),'not DARK: ON since Dec 5 2026');
});
ok('a: title order rule = near the spawn (bounds within L2_NEAR_M), far away = not first',()=>{
 const g=new T.BoxGeometry(2,2,2);g.computeBoundingSphere();
 const near=new T.Mesh(g,new T.MeshBasicMaterial());near.position.set(110,0,-30);near.updateMatrixWorld(true);
 const far=new T.Mesh(g,new T.MeshBasicMaterial());far.position.set(-400,0,300);far.updateMatrixWorld(true);
 const big=new T.Mesh(new T.PlaneGeometry(900,900),new T.MeshBasicMaterial());big.position.set(-300,0,0);big.updateMatrixWorld(true);big.geometry.computeBoundingSphere();
 assert.equal(L2.nearSpawnFirst(near),true);assert.equal(L2.nearSpawnFirst(far),false);assert.equal(L2.nearSpawnFirst(big),true,'a big chunk reaching the spawn');
});
ok('a: wiring: title chain at once + early title warm on a SURE packs choice; loadWarm order rule; Town hold ticks in the gates',()=>{
 const ip=src('components/root/islandPreload.ts'),lw=src('lib/graphics/loadWarm.ts'),town=src('components/Town.tsx');
 assert.ok(ip.includes("if(document.readyState==='complete'||load2On('a'))"));
 assert.ok(ip.includes("if(load2On('a')&&c.packs&&c.sure){bootMark('l2:title-early');titlePacksReady();}"));
 assert.ok(lw.includes("first:load2On('a')?nearSpawnFirst"));
 assert.equal((town.match(/l2Tick\(\);/g)||[]).length,3,'ground, upload and canvas gates tick the hold');
 assert.ok(/const l2Tick=\(\)=>\{if\(!l2a\|\|!lwH\|\|disposed\)return;try\{lwPrimeOnce\(\);lwH\.hold\(scene,camera\);\}/.test(town));
 assert.ok(town.includes('if(firstFrame&&lwH&&!lwPrimed&&!disposed)lwPrimeOnce();'),'the normal path primes as before');
});
ok('b: warmmiss v2: warmMissOn includes b; stand-ins queued after the world (no qF) at warm:built; room warm waits for a drained queue',()=>{
 const wm=src('lib/graphics/warmMiss.ts'),iw=src('lib/town/islandWarm.ts'),lw=src('lib/graphics/loadWarm.ts'),ub=src('lib/graphics/uploadBudget.ts');
 assert.ok(wm.includes("return lagOn('warmmiss')||load2On('b');"));assert.ok(wm.includes("lw.add(warmMissObjects(),false,!load2On('b'))"));
 assert.ok(iw.includes("if(!load2On('b'))addWarmMiss(lw);"));assert.ok(/bootMark\('warm:built'\);\n if\(lw&&load2On\('b'\)\)try\{addWarmMiss\(lw\);\}/.test(iw));
 assert.ok(/const q=lw\?\.pending\(\)\?\?0;if\(q>0\)\{setTimeout\(wait,L2_ROOM_POLL_MS\);return;\}/.test(iw));
 assert.ok(lw.includes(":load2On('b')?null"));assert.ok(ub.includes("return lagOn('warmmiss')||load2On('b');"),'shared upload override kept');
});
ok('c: frame-0 prime: once, behind the card, before the hold check, no-block SOFT, frame0 beacons quiet during it',()=>{
 const town=src('components/Town.tsx'),cl=src('lib/graphics/comicLook.ts');
 const i=town.indexOf('if(firstFrame&&l2c&&l2Primed<l2Slices')/* firstvisit2: l2Slices = fv2PrimeSlices(L2_PRIME_SLICES), 3 by default */,j=town.indexOf('if(firstFrame&&lwH&&!disposed&&lwH.hold(scene,camera))');assert.ok(i>0&&j>i,'prime sits right before the hold check');
 assert.ok(town.includes('comicPrimeQuiet(true);noBlockPrimeSoft(renderer,()=>renderer.render(scene,camera));'));assert.ok(town.includes('finally{comicPrimeQuiet(false);for(const o of hide)o.visible=true;if(fv2PreIn)'),'hidden groups restored in the same task');assert.equal(L2.L2_PRIME_SLICES,3);assert.ok(town.includes('&&(l2Primed>0||lwH.hold(scene,camera))){'),'the prime starts only while the hold is still waiting');
 const k=town.indexOf('if(firstFrame&&l2c&&l2Primed===l2Slices&&l2Skips>0'),m=town.indexOf('if(firstFrame&&!linkTried){linkTried=true;');assert.ok(k>j&&m>k,'second prime after the hold, before the link gate');
 const nb=src('lib/graphics/noBlockPrograms.ts');assert.ok(nb.includes('if(l2p&&soft){if(S.ready||parallel&&poll(S,t)){finish(S,t);return;}remember(S,t);pendingHit=S;throw PENDING;}'),'prime soft: complete = first use now, compiling = skipped');
 assert.ok(cl.includes("if(!diagPassed&&!primeQuiet)beacon('frame0:comic-scene');"));assert.ok(cl.includes("if(!diagPassed&&!primeQuiet){diagPassed=true;beacon('frame0:ink');}"));
});
if(fails){console.log(fails+' FAILED');process.exit(1);}console.log('load2: all ok');

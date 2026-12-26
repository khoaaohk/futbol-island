// calm-start (Dec 26 2026): the end of the loading card and the HUD's mount. The first slow pictures stay behind the card (lib/graphics/cardSettle.ts), the HUD is made in slices between the pictures and
// is never late, and its mount does not make the page lay out several times. Run: node tests/calm-card.cjs
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),assert=require('node:assert/strict');const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok   '+name);};
const mod={exports:{}};new Function('exports','require','module',ts.transpileModule(read('lib/graphics/cardSettle.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod.exports,require,mod);const C=mod.exports;
/** pictures of these lengths until the card may go: [pictures, ms] */
const go=(lengths,max=C.SETTLE_MS)=>{let t=1000;const s=C.createSettle(max,()=>t);let i=0;while(!s()){t+=lengths[Math.min(i,lengths.length-1)];i++;assert.ok(i<999,'never');}return [i,t-1000];};
ok('a phone that is ready loses three pictures; slow pictures stay behind the card until three in a row are in time; SETTLE_MS at most',()=>{
 assert.deepEqual(go([16]),[3,48]);assert.deepEqual(go([33]),[3,99],'30 a second is in time');assert.deepEqual(go([100,70,16]),[5,218]);assert.deepEqual(go([30,30,60,16]),[6,168],'in a row');
 const [k,ms]=go([90]);assert.ok(ms>=C.SETTLE_MS&&ms<C.SETTLE_MS+90,`${k} ${ms}`);assert.ok(C.SETTLE_MS<=400,'the card may not grow by more');assert.deepEqual(go([90],0),[0,0],'&settle_ms=0: as before');});
ok('&settle_ms=<n>, anything else = the usual',()=>{assert.equal(C.settleMax(''),C.SETTLE_MS);assert.equal(C.settleMax('?settle_ms=0'),0);assert.equal(C.settleMax('?a=1&settle_ms=600'),600);assert.equal(C.settleMax('?settle_ms=x'),C.SETTLE_MS);});
ok('the island asks it only when the card could go (everything essential drawn, or the longest wait over), and only with the conductor; those pictures are still the card\'s (nothing blocks, no new programs)',()=>{
 const t=read('components/Town.tsx'),i=t.indexOf('if(!essHold&&(noBlockClean(renderer)||performance.now()-nbHold>NB_HOLD_MS)&&(!conductor.on||(settle??=createSettle(settleMax(window.location.search)))()');assert.ok(i>0);
 const then=t.slice(i,i+900);assert.ok(then.indexOf('loadWarmPause(renderer,false)')>0&&then.indexOf('noBlockPrime(renderer,false)')>then.indexOf('loadWarmPause(renderer,false)')&&then.indexOf('setSceneReady(true)')>0);});
ok('the HUD: asked for a little before its time as a transition (React works it off in slices), and for certain a little after',()=>{
 const t=read('components/Town.tsx');assert.match(t,/const soon=conductor\.on\?window\.setTimeout\(\(\)=>startTransition\(hud\),Math\.max\(0,at-HUD_AHEAD_MS\)\):0,timer=window\.setTimeout\(hud,conductor\.on\?at\+HUD_LATE_MS:at\);/);assert.match(t,/window\.clearTimeout\(soon\);window\.clearTimeout\(timer\);/);
 const [,a,l]=/HUD_AHEAD_MS=(\d+),HUD_LATE_MS=(\d+)/.exec(t);assert.ok(+a<=150&&+l<=250,'never early under the card, never felt late');});
ok('the page lays out once when the HUD comes: closed windows do not scroll, and the camera\'s reading writes after its last read',()=>{
 assert.match(read('components/EndgameDialog.tsx'),/if\(open\)body\.current\?\.scrollTo\?\.\(\{top:0\}\);\},\[open,title,onBack\]\)/);assert.match(read('components/IslandSettings.tsx'),/useEffect\(\(\)=>\{if\(!open\)return;[^\n]*body\.current\.scrollTop=0;close\.current\?\.focus\(\{preventScroll:true\}\);\},\[tab\]\)/);
 const c=read('lib/town/camViews/index.ts'),w=c.indexOf("setProperty('--fi-cv-ball-b'"),r=c.indexOf(".hud-stack'))top=Math.max(");assert.ok(r>0&&w>r,'the write comes last');assert.ok(c.includes("getPropertyValue('--fi-cv-ball-b')!==ballB"),'and only when it changed');});
console.log(`calm-card: ${n} passed`);

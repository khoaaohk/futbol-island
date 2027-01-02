#!/usr/bin/env node
// rc-28 (Dec 8 2026, bundle trim; _recovery-nov20/RC-28-DEC8.md): code the first frame does not need stays out of the JS before the first
// frame. Pins: the pocket-bridge rows load as a lazy chunk in the browser (Node keeps them synchronous), lag_stadpre / beachpre / stationpre
// (arrivePrep.ts) and lag_fps60 (fps60.ts + fps60Badge.ts) load only with their switch on. Run: node tests/bundle-trim.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');let failed=0;
const ok=(name,fn)=>{try{fn();console.log('ok  ',name);}catch(e){failed++;console.log('FAIL',name,'\n ',e.message);}};
const walk=d=>fs.readdirSync(path.join(ROOT,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):/\.(ts|tsx)$/.test(e.name)?[path.join(d,e.name)]:[]);
const src=[...walk('lib'),...walk('components'),...walk('app')].map(f=>[f,read(f)]);
const staticImporters=re=>src.filter(([f,s])=>re.test(s)).map(([f])=>f);
ok('pocket bridges: the client build swaps pocketBridgesSync for the null stand-in; world.ts reads them through pocketBridges.ts',()=>{
 assert.match(read('next.config.mjs'),/if \(!isServer\) config\.plugins\.push\(new wp\.NormalModuleReplacementPlugin\(\/\[\\\\\/\]pocketBridgesSync\$\/, r => \{ r\.request = r\.request \+ '\.web'; \}\)\);/);
 assert.match(read('lib/town/pocketBridgesSync.web.ts'),/POCKET_BRIDGES_SYNC:[^=]+=null;/);
 assert.match(read('lib/town/pocketBridgesSync.ts'),/export \{POCKET_BRIDGES as POCKET_BRIDGES_SYNC\} from '\.\/pocketBridges\.data';/);
 assert.match(read('lib/town/pocketBridges.ts'),/pending=\(S2P\?import\('\.\/pocketBridges\.s2\.data'\):import\('\.\/pocketBridges\.data'\)\)/);/* stadium-join: the switch-on rows are their own lazy chunk too (stadium2-land) */
 assert.deepEqual(staticImporters(/from '[^']*pocketBridges\.data'/),['lib/town/pocketBridgesSync.ts']);
 // GROUND-FIX (Dec 22 2026): the collider corrections' rows leave the first download the same way
 assert.deepEqual(staticImporters(/^(?!import type).*from '[^']*colliderFixes\.data'/m),['lib/town/pocketBridgesSync.ts']);assert.match(read('lib/town/pocketBridgesSync.web.ts'),/COLLIDER_FIXES_SYNC:[^=]+=null;/);assert.match(read('lib/town/colliderFixes.ts'),/pending=import\('\.\/colliderFixes\.data'\)/);
 const w=read('lib/town/world.ts');assert.match(w,/if\(typeof window!=='undefined'\)startPocketBridges\(\);/);
 assert.match(w,/if\(!B&&!bakedData\)\{startPocketBridges\(\);const t0=performance\.now\(\);\n\s*while\(!\(B=pocketBridgesNow\(\)\)&&!pocketBridgesFailed\(\)&&!oneGo&&performance\.now\(\)-t0<POCKET_BRIDGES_WAIT_MS\)yield;/);
 assert.match(w,/if\(B\)for\(const b of B\)obstacles\.push\(\{x:b\[0\],z:b\[1\],w:b\[2\],d:b\[3\],pocket:true\}\);/);
});
ok('pocket bridges in Node: synchronous, the same rows as in the file',()=>{
 const ts=require(path.join(ROOT,'node_modules/typescript'));const m={exports:{}};
 new Function('module','exports',ts.transpileModule(read('lib/town/pocketBridges.data.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
 const rows=m.exports.POCKET_BRIDGES.length;assert(rows>300&&rows<900,rows+' rows');
});
ok('the shop\'s jersey painter and the store\'s ball stay out of the first load: the island takes only the lettering and the saved best (Jan 1 2027)',()=>{
 assert.match(read('lib/graphics/backNameTexture.ts'),/from '\.\.\/shop\/jerseyType';/);assert.doesNotMatch(read('lib/shop/jerseyType.ts'),/from '(?!\.\/jersey')/);
 assert.deepEqual(staticImporters(/from '[^']*\/jerseyPaint'/).sort(),['components/shop/JerseyStudio.tsx','components/shop/jerseyScene.ts','lib/shop/jerseyShape.ts','lib/town/stadium2/itemArt.ts']);
 assert.match(read('components/Town.tsx'),/from '@\/lib\/konbini\/konbiniBallRecord';/);assert.doesNotMatch(read('lib/konbini/konbiniBallRecord.ts'),/^import/m);
 assert.deepEqual(staticImporters(/from '[^']*\/konbiniBall'/).sort(),['components/KonbiniRoom.tsx','lib/konbini/konbiniScene.ts']);
});
ok('arrivePrep (lag_stadpre / beachpre / stationpre, DARK) is reached only through arriveLazy.ts, loaded with a switch on',()=>{
 assert.deepEqual(staticImporters(/from '[^']*\/arrivePrep'/),[]);
 const a=read('lib/town/arriveLazy.ts');assert.match(a,/if\(typeof window!=='undefined'&&arriveSwitchOn\(\)\)import\('\.\/arrivePrep'\)/);
 assert.match(a,/return mod\?mod\.wrapTravel\(to,dest,commit\):commit;/);
 assert.match(read('components/Town.tsx'),/import \{wrapTravel,arriveTick,arrivePorts,stadPreOn\} from '@\/lib\/town\/arriveLazy';/);
});
ok('fps60 (lag_fps60, DARK) + its badge load only with the switch on; Town / frameStats use fps60Lazy.ts',()=>{
 assert.deepEqual(staticImporters(/import \{[^}]*\} from '[^']*\/fps60(Badge)?'/),[]);
 assert.match(read('lib/town/fps60Lazy.ts'),/if\(typeof window!=='undefined'&&lagOn\('fps60'\)\)Promise\.all\(\[import\('\.\/fps60'\),import\('\.\/fps60Badge'\)\]\)/);
 const t=read('components/Town.tsx');assert.match(t,/const F6=lagOn\('fps60'\)\?fps60Mod\(\):null;if\(lagOn\('fps60'\)&&!F6\)beacon\('fps60:lazy miss'\);[^\n]*const f60=F6\?\(\(\)=>\{/);
 assert.match(read('lib/perf/frameStats.ts'),/import \{fps60Status\} from '\.\.\/town\/fps60Lazy';/);
});
// rc-28b: a ONE-GO device build (runSteps cannot yield) now waits in Town for the bridge chunk first (<= 500 ms), then builds anyway
const pending=[];
function bridgesMod(delayMs,fail){const ts=require('typescript');const out=ts.transpileModule(read('lib/town/pocketBridges.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};const req=n=>{if(/pocketBridgesSync$/.test(n))return {POCKET_BRIDGES_SYNC:null};if(/pocketBridges\.data$/.test(n)){if(fail)throw new Error('chunk failed');return {POCKET_BRIDGES:[[1,2,3,4]]};}throw new Error('unexpected '+n);};
 const P=globalThis.Promise;const slowPromise={resolve:()=>({then:(f)=>new P(r=>setTimeout(r,delayMs)).then(f)})};
 new Function('module','exports','require','Promise',out)(m,m.exports,req,{resolve:slowPromise.resolve,all:P.all.bind(P)});return m.exports;}
const aok=(name,fn)=>pending.push(fn().then(()=>console.log('ok  ',name),e=>{failed++;console.log('FAIL',name,'\n ',e.message);}));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
ok('one-go bridge wait: Town wires beforeOneGoBuild(comic && warmOneGoNeeded) around runTownMount; cap 500 ms',()=>{
 const B=bridgesMod(0);assert.equal(B.POCKET_BRIDGES_ONEGO_WAIT_MS,500);
 assert.match(read('components/Town.tsx'),/const cancelWait=beforeOneGoBuild\(comicOn\(\)&&warmOneGoNeeded\(\),\(\)=>\{if\(!unmounted\)stopMount=runTownMount\(townMount\(\),sliced,/);
 assert.match(read('lib/town/islandWarm.ts'),/export function warmOneGoNeeded\(\):boolean\{return phase==='idle'\|\|phase==='taken'\|\|phase==='disposed'\|\|!scene\|\|phase==='building'&&!world;\}/);
});
aok('one-go bridge wait: not needed -> runs at once, no beacon, chunk not started',async()=>{const B=bridgesMod(10);const log=[];let ran=0;B.beforeOneGoBuild(false,()=>ran++,{beacon:s=>log.push(s)});assert.equal(ran,1);assert.deepEqual(log,[]);assert.equal(B.pocketBridgesNow(),null);});
aok('one-go bridge wait: rows arrive in 40 ms -> waits, then builds WITH them (beacon wait)',async()=>{const B=bridgesMod(40);const log=[];let ran=0,rowsAtGo=null;B.beforeOneGoBuild(true,()=>{ran++;rowsAtGo=B.pocketBridgesNow();},{beacon:s=>log.push(s)});assert.equal(ran,0);await wait(120);assert.equal(ran,1);assert.deepEqual(rowsAtGo,[[1,2,3,4]]);assert.match(log[0],/^w:bridges onego wait \d+$/);});
aok('one-go bridge wait: rows already here -> runs at once, no beacon',async()=>{const B=bridgesMod(0);B.startPocketBridges();await wait(20);assert.ok(B.pocketBridgesNow());const log=[];let ran=0;B.beforeOneGoBuild(true,()=>ran++,{beacon:s=>log.push(s)});assert.equal(ran,1);assert.deepEqual(log,[]);});
aok('one-go bridge wait: slow chunk -> cap, builds without (beacon cap), once only',async()=>{const B=bridgesMod(300);const log=[];let ran=0;B.beforeOneGoBuild(true,()=>ran++,{capMs:60,beacon:s=>log.push(s)});await wait(30);assert.equal(ran,0);await wait(80);assert.equal(ran,1);assert.match(log[0],/^w:bridges onego cap \d+$/);await wait(300);assert.equal(ran,1);assert.equal(log.length,1);});
aok('one-go bridge wait: failed chunk -> builds at once after the failure (beacon failed)',async()=>{const B=bridgesMod(10,true);const log=[];let ran=0;B.beforeOneGoBuild(true,()=>ran++,{beacon:s=>log.push(s)});await wait(60);assert.equal(ran,1);assert.match(log[0],/^w:bridges onego failed \d+$/);assert.equal(B.pocketBridgesFailed(),true);});
aok('one-go bridge wait: cancelled (unmount) before the rows -> never runs',async()=>{const B=bridgesMod(40);let ran=0;const c=B.beforeOneGoBuild(true,()=>ran++);c();await wait(120);assert.equal(ran,0);});
ok('rc-33: welcomeWarm (lag_welcomeprep / welcomewarm, DARK) loads only through welcomeLazy.ts with a switch on; prime-order tex only with its part on',()=>{
 assert.match(read('components/Town.tsx'),/import \{startWelcomeWarm,whenWelcomeWarm,welcomePaced,welcomeAfterFrame0,whenWelcomeReady3,welcomeLight,whenWelcomeOpen4\} from '@\/lib\/town\/welcomeLazy';/);
 const w=read('lib/town/welcomeLazy.ts');assert.match(w,/load=!welcomeDark\(\)\?Promise\.resolve\(null\):w6\(\)\?f0Seen\.then\(\(\)=>import\('\.\/welcomeWarm'\)\)\.then\(m=>m,\(\)=>null\):import\('\.\/welcomeWarm'\)/);assert.match(w,/if\(typeof window!=='undefined'&&welcomeDark\(\)&&!w6\(\)\)void ww\(\);/);/* welcome6: =6 fetches it only after frame 0 */assert.doesNotMatch(w,/from '\.\/welcomeWarm'/);
 assert.deepEqual(staticImporters(/from '@\/lib\/town\/welcomeWarm'|from '\.\/welcomeWarm'/).sort(),['components/CharacterPreview.tsx','components/IslandOnboarding.tsx'],'only the lazy welcome chunks import welcomeWarm');
 assert.deepEqual(staticImporters(/from '\.\/primeOrderTex'|from '@\/lib\/graphics\/primeOrderTex'/),[],'primeOrderTex: dynamic import only');
});
aok('rc-33: welcomeLazy bridges with the switches off: no chunk, the open waits call open (async), start / frame-0 calls do nothing',async()=>{
 const ts=require('typescript');let imported=0;const code=ts.transpileModule(read('lib/town/welcomeLazy.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText.replace(/Promise\.resolve\(\)\.then\(\(\) => __importStar\(require\('\.\/welcomeWarm'\)\)\)/g,'(imported++,Promise.resolve(null))');
 const m={exports:{}};new Function('exports','require','module','window',code)(m.exports,x=>x==='@/lib/lagSwitches'?{lagOn:()=>false,lagLevel:()=>null}:require(x),m,{});
 const W=m.exports;assert.equal(W.welcomeDark(),false);assert.equal(W.welcomePaced(),false);assert.equal(W.welcomeLight(),false);
 W.startWelcomeWarm({});W.welcomeAfterFrame0(()=>false);let n=0;W.whenWelcomeOpen4(()=>n++,()=>true);W.whenWelcomeReady3(()=>n++,()=>true);const stop=W.whenWelcomeWarm(()=>n++);stop();
 await wait(5);assert.equal(n,2,'open called for the two live waits, not for the cancelled one');assert.equal(imported,0,'welcomeWarm never fetched');
});
ok('night-trim: the pass-lesson engine (learningPass.ts + lib/passPuzzle) loads only through learningPassLazy.ts when a lesson starts',()=>{
 const t=read('components/Town.tsx');assert.doesNotMatch(t,/from '@\/lib\/town\/learningPass'/);assert.match(t,/from '@\/lib\/town\/learningPassLite'/);assert.match(t,/from '@\/lib\/town\/learningPassLazy'/);
 assert.match(t,/const setPhase=\(phase:LessonPhase\|null\)=>\{lessonRef\.current=phase;setLesson\(phase\);lessonTime=0;if\(phase\)loadLessonEngine\(\);\};/);
 assert.match(t,/const LE=lessonEngine\(\);if\(input\.current\.kick&&!LE\)loadLessonEngine\(\);[^\n]*\n\s*if\(input\.current\.kick&&LE\)\{[^\n]*lessonWorld=LE\.createLessonWorld\(/,'the call for the ball waits for the engine (kick stays pending)');
 const z=read('lib/town/learningPassLazy.ts');assert.match(z,/import\('\.\/learningPass'\)/);assert.doesNotMatch(z,/from '\.\/learningPass'/);
 assert.match(read('lib/town/learningPass.ts'),/export \* from '\.\/learningPassLite';/);assert.doesNotMatch(read('lib/town/learningPassLite.ts'),/^import \{[^}]*\} from '\.\.\/passPuzzle/m);
 assert.deepEqual(staticImporters(/from '@\/lib\/town\/learningPass'|from '\.\/learningPass'|from '\.\.\/town\/learningPass'/).sort(),[],'tests-triage: nothing imports the engine file statically (CoachLesson takes its words from learningPassCopy, so its panel never waits for the engine chunk)');
 const c=read('components/CoachLesson.tsx');assert.match(c,/from '@\/lib\/town\/learningPassCopy'/);assert.match(c,/from '@\/lib\/town\/learningPassLite'/);
 assert.doesNotMatch(read('lib/town/learningPassCopy.ts'),/^import (?!type )[^\n]*from/m,'learningPassCopy imports types only');
});
ok('night-trim: arcadeToday counts expert puzzles from expertIds.ts (= EXPERT_SCENARIOS ids), not the scenario data',()=>{
 assert.doesNotMatch(read('lib/arcade/arcadeToday.ts'),/passPuzzle\/expert'/);
 const ts=require('typescript'),load=f=>{const m={exports:{}};new Function('exports','module','require',ts.transpileModule(read(f),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m,require);return m.exports;};
 assert.deepEqual([...load('lib/passPuzzle/expertIds.ts').EXPERT_IDS],load('lib/passPuzzle/expert.ts').EXPERT_SCENARIOS.map(x=>x.id),'add a new expert scenario id to lib/passPuzzle/expertIds.ts');
});
ok('night-trim: the train talk pools are a lazy chunk (first train ride); nothing imports them statically in the game',()=>{
 const k=read('lib/town/trainPassengerTalk.ts');assert.doesNotMatch(k,/^import \{[^}]*\} from '\.\/trainPassengerTalkPools'/m);assert.match(k,/import\('\.\/trainPassengerTalkPools'\)/);
 assert.match(k,/if\(k>=0&&!P\)loadTalkPools\(\);/);assert.match(k,/if\(!P&&!base\.boarder\)\{loadTalkPools\(\);return null;\}/);
 assert.deepEqual(staticImporters(/^import \{[^}]*\} from '[^']*trainPassengerTalkPools'/m),[],'value imports of the pools: dynamic only');
});
ok('TRIM-1: the game reads card demand from cardDemand.json (= cardTiers.json without the note / why texts); nothing in the app imports cardTiers.json',()=>{
 const full=JSON.parse(read('lib/town/cardTiers.json')),slim=JSON.parse(read('lib/town/cardDemand.json'));
 const want={thresholds:full.thresholds,overrides:full.overrides,cards:Object.fromEntries(Object.entries(full.cards).map(([n,c])=>[n,{demand:c.demand}]))};
 assert.equal(JSON.stringify(slim),JSON.stringify(want),'cardDemand.json must equal cardTiers.json minus note / why (same order): regenerate it from cardTiers.json after a demand / threshold / override edit');
 assert.deepEqual(staticImporters(/from '[^']*cardTiers\.json'/),[],'app code imports cardDemand.json, never the full cardTiers.json');
 assert.deepEqual(staticImporters(/from '\.\/cardDemand\.json'/).sort(),['lib/town/cardFoil.ts','lib/town/cardTiers.ts']);
});
ok('trim-dec22: texts and tables the first frame does not read stay out of the first load (site url, stamp card, book checks, fish tales)',()=>{
 const ts=require('typescript'),load=f=>{const m={exports:{}};new Function('exports','module','require',ts.transpileModule(read(f),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m,id=>id.startsWith('.')?load(path.join(path.dirname(f),id)+'.ts'):require(id));return m.exports;};
 assert.match(read('lib/multiplayer/invite.ts'),/from '\.\.\/site\/siteUrl'/);assert.doesNotMatch(read('lib/multiplayer/invite.ts'),/site\/seo'/);assert.doesNotMatch(read('lib/site/siteUrl.ts'),/^import/m);
 assert.doesNotMatch(read('lib/konbini/foodStore.ts'),/konbiniContent'/);const K=load('lib/konbini/konbiniContent.ts');assert.equal(load('lib/konbini/stampCard.ts').STAMP_CARD_SIZE,K.MAGAZINES.length,'lib/konbini/stampCard.ts = the number of magazines');
 assert.deepEqual(staticImporters(/^import \{[^}]*\} from '[^']*\/bookChecks'/m),['components/BookGameCheck.tsx'],'only the book reader imports the questions');
 const B=load('lib/learning/bookChecks.ts').BOOK_CHECKS,want=Object.fromEntries(Object.entries(B).map(([k,c])=>[k,[c.concept,c.format]]));
 assert.deepEqual({...load('lib/learning/bookCheckLessons.ts').BOOK_CHECK_LESSONS},want,'bookCheckLessons.ts = concept + format of bookChecks.ts');
 assert(read('next.config.mjs').includes("if (!isServer) config.plugins.push(new wp.NormalModuleReplacementPlugin(/[\\\\/]fish(Stories|Chapters)$/, r => { if (!/[\\\\/]fishTales\\.ts$/.test(r.contextInfo?.issuer || '')) r.request = r.request + '.web'; }));"));
 const R=load('lib/town/fishing/fishChapters.ts'),W=load('lib/town/fishing/fishChapters.web.ts');assert.deepEqual(Object.keys(W).sort(),Object.keys(R).sort());assert.deepEqual(W.SPECIES_CHAPTER_AT,R.SPECIES_CHAPTER_AT);assert.deepEqual(W.LEGEND_CHAPTER_AT,R.LEGEND_CHAPTER_AT);
 assert.deepEqual(staticImporters(/^import '@\/lib\/town\/fishing\/fishTales'/m).sort(),['components/FishbookExtras.tsx','components/FishingHost.tsx']);
 // the browser's order of events: empty tables, then fishTales.ts fills every one of them
 const signatures=load('lib/town/fishing/shoreSignatures.ts');
 const shore=[...signatures.SIGNATURE_FISH_WAVE1,...signatures.SIGNATURE_FISH_WAVE2,...signatures.SIGNATURE_FISH_WAVE3];
 assert(shore.length>=77&&shore.every(f=>!f.story),'signature stories stay out of the initial species data');
 const FISH=[{id:'shrimp'},{id:'x',story:'own'},...shore],m={exports:{}};new Function('exports','module','require',ts.transpileModule(read('lib/town/fishing/fishTales.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m,id=>({'./fishCatalog':{FISH},'./fishStories':load('lib/town/fishing/fishStories.ts'),'./fishChapters':R,'./fishChapters.web':W})[id]);
 const stories=load('lib/town/fishing/fishStories.ts').FISH_STORIES;
 for(const fish of shore)assert(fish.story?.length>=60&&fish.story===stories[fish.id],fish.id+' is readable on the catch card and in the book');
 assert.equal(FISH[0].story,load('lib/town/fishing/fishStories.ts').FISH_STORIES.shrimp);assert.equal(FISH[1].story,'own');assert.deepEqual(W.SPECIES_CHAPTERS,R.SPECIES_CHAPTERS);assert.deepEqual(W.LEGEND_CHAPTERS,R.LEGEND_CHAPTERS);
});
Promise.all(pending).then(()=>{if(failed){console.log(failed+' FAILED');process.exit(1);}console.log('bundle-trim ok');});

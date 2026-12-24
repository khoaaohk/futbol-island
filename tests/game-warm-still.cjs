// perf-dec23b: a game's scene (a stop of 100-240 ms) is built ahead only while the player in the arcade stands still, nearest game first; a tap never waits for that.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),ts=require('typescript');
const js=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/arcade/gameWarm.ts'),'utf8'),{compilerOptions:{module:1,target:9}}).outputText;
const wait=ms=>new Promise(r=>setTimeout(r,ms));const built=[];
global.window=global;global.requestAnimationFrame=f=>setTimeout(f,16);global.cancelAnimationFrame=clearTimeout;global.location={search:''};global.document={createElement:()=>({})};
const game=id=>()=>{built.push(id);return {stage:{scene:{children:[],background:null,fog:null}}};};
const stubs={'./games/tennisGame':{createTennisGame:game('tennis')},'./games/pinballGame':{createPinballGame:game('pinball')},'./games/runnerGame3d':{createRunnerGame3d:game('runner')},'@/lib/loadBeacon':{beacon(){}},
 './islandGameRenderer':{islandGameRenderer:()=>({dispose(){}})},'./gameRendererHost':{gameRendererHost:()=>null,setGameRendererHost(){}},'../graphics/progWarm':{createProgWarm:()=>({step(){},pending:()=>false,dispose(){},stats:{programs:0,items:0,parallel:true}})}};
const m={exports:{}};new Function('exports','require','module',js)(m.exports,k=>stubs[k]??{},m);const W=m.exports;
(async()=>{const walk=setInterval(()=>W.gameWarmWalking(true),20);W.gameWarmWalking(true);
 for(const id of ['tennis','pinball','runner'])W.startGameWarm(id,{});await wait(900);assert.deepEqual(built,[],'walking: no scene is built');
 W.preferGameWarm('runner');clearInterval(walk);await wait(1500);assert.equal(built[0],'runner','standing at a game: that one first');assert.deepEqual([...built].sort(),['pinball','runner','tennis'],'then the others, each once');
 for(const id of built)assert.equal(W.gameWarmReady(id),true);
 // a tap while walking
 const n={exports:{}};built.length=0;new Function('exports','require','module',js)(n.exports,k=>stubs[k]??{},n);const V=n.exports,again=setInterval(()=>V.gameWarmWalking(true),20);V.gameWarmWalking(true);
 V.startGameWarm('tennis',{});V.startGameWarm('pinball',{});await wait(200);const t=Date.now();V.startGameWarm('pinball',{},{hurry:true});await V.waitGameWarm('pinball');clearInterval(again);assert.ok(V.gameWarmReady('pinball')&&Date.now()-t<700,'Play tapped: at once, also while walking');
 console.log('game-warm-still: ok');process.exit(0);})().catch(e=>{console.error(e);process.exit(1);});

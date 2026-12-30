#!/usr/bin/env node
'use strict';
// A page that opens the game without the title (the reload after a save code was typed in, /play?panel=about) prepares the island once, in slices, as Play does;
// Town built it in one go there (4.6 s of frozen page on a fast chip, 18.6 s on one slowed four times) and could not wait for the packs.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..'),FILE=process.env.ROOT_SWITCH||path.join(base,'components/root/RootSwitch.tsx');
const js=ts.transpileModule(fs.readFileSync(FILE,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const tick=async()=>{for(let i=0;i<10;i++)await new Promise(r=>setImmediate(r));};
/** RootSwitch with a made-up rest: view 'game', nothing loaded yet. covered = Play has just switched to the game under the title. */
function open({covered=false,game='Game',view='game',loaded=null}={}){
 const said=[],effects=[],sets=[];let ready;const island=new Promise(r=>{ready=r;}),m={exports:{}};
 const map={react:{useEffect:f=>effects.push(f),useLayoutEffect(){},useState:v=>{const i=sets.length;sets.push([]);return [typeof v==='function'?v():v,x=>{sets[i].push(typeof x==='function'?x():x);}];}},'react-dom':{flushSync:f=>f()},'react/jsx-runtime':{jsx:()=>null,jsxs:()=>null,Fragment:0},
  '@/components/islandLoadingBoot':{continueLoaderFrom:()=>said.push('loader goes on'),ISLAND_COVER_DONE:'done',islandCovered:()=>covered},'./gameLoader':{loadGame:async()=>{said.push('code');return game;},loadedGame:()=>loaded},'./useRootView':{useRootView:()=>view},
  '@/lib/pwa/homeScreen':{listenForInstallPrompt(){}},'@/lib/orientationMode':{requestIslandOrientation(){}},'./islandPreload':{warmIsland:x=>said.push('prepare '+x)},'@/components/landing/waterLaunch':{waitForGame:()=>{said.push('wait');return island;}}};
 const win={addEventListener(){},removeEventListener(){}},doc={documentElement:{dataset:{}},querySelector:()=>null};
 new Function('exports','module','require','window','document','matchMedia',js)(m.exports,m,i=>{if(i in map)return map[i];throw new Error('import '+i);},win,doc,()=>({matches:true}));
 m.exports.default({landing:null,loader:null});const ends=effects.map(f=>f()).filter(Boolean);return {said,sets,ready,leave(){for(const f of ends)f();}};}
let n=0;const ok=async(name,fn)=>{await fn();n++;console.log('ok   '+name);};
(async()=>{
 await ok('no title: the island is prepared once, and the game comes when it stands, not before',async()=>{
  const p=open();await tick();assert.deepEqual(p.said,['prepare play','wait']);assert.deepEqual(p.sets[0],[],'Town waits for the island');
  p.ready();await tick();assert.deepEqual(p.said,['prepare play','wait','code','loader goes on']);assert.deepEqual(p.sets[0],['Game']);});
 await ok('after Play (the title still covers the page) nothing is prepared a second time',async()=>{const p=open({covered:true});await tick();assert.ok(!p.said.some(s=>/prepare|wait/.test(s)),p.said.join());assert.deepEqual(p.sets[0],['Game']);});
 await ok('the title itself, and a game that is here already: nothing',async()=>{for(const o of [{view:'landing'},{loaded:'Game'}]){const p=open(o);await tick();assert.deepEqual(p.said,[]);}});
 await ok('the code never comes: the card with Try again; left in the meantime: nothing is mounted',async()=>{const p=open({game:null});p.ready();await tick();assert.deepEqual(p.sets[1],[true]);const q=open();q.leave();q.ready();await tick();assert.deepEqual(q.sets[0],[]);});
 console.log(`no-title-island: PASS (${n})`);
})().catch(e=>{console.error('no-title-island: FAIL',e&&e.stack||e);process.exit(1);});

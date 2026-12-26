#!/usr/bin/env node
// calm-start (Dec 26 2026): the way back in (/play?from=arcade | resume | a shop) has no title and no tap. What the title prepares must be prepared there too, and an island that nobody takes must leave nothing
// behind: no picture painted on a dead renderer, no job that still waits. Run: node tests/calm-return.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
/** a fresh copy of the modules, `stubs` by path from the root */
const loader=stubs=>{const seen=new Map();const load=f=>{if(f in stubs)return stubs[f];if(seen.has(f))return seen.get(f).exports;const m={exports:{}};seen.set(f,m);
 const at=id=>{const b=id.startsWith('@/')?id.slice(2):path.join(path.dirname(f),id);for(const e of ['.ts','.tsx','/index.ts'])if(b+e in stubs||fs.existsSync(path.join(base,b+e)))return b+e;throw new Error('no '+id+' from '+f);};
 new Function('exports','module','require',ts.transpileModule(read(f),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m,id=>/^[.@]\/|^\.\./.test(id)?load(at(id)):req(id));return m.exports;};return load;};
let n=0;const ok=async(name,f)=>{await f();n++;console.log('ok   '+name);};const soon=async()=>{for(let i=0;i<6;i++)await new Promise(r=>setImmediate(r));};
/** the island's sea with a real conductor on a clock of its own; the painters write down what they do */
function page(){let now=0;const timers=[],log=[],C=loader({'lib/lagSwitches.ts':{lagOn:()=>true}})('lib/conductor.ts');
 const c=C.createConductor({now:()=>now,setTimer:(fn,ms)=>{const t={fn,at:now+ms};timers.push(t);return t;},clearTimer:t=>{t.fn=null;},hidden:()=>false});
 const painter=(who,names)=>r=>{let gone=false;const own=log.filter(x=>x.startsWith(who+' made')).length+1;log.push(who+' made');return {swell:who+own+'.swell',foam:who+own+'.foam',ripple:who+own+'.ripple',bed:who+own+'.bed',
  softly:async wait=>{for(const k of names){await wait?.();if(gone)break;if(r.dead)throw new Error('painted on a dead renderer');log.push(k);await null;}},read:async()=>null,dispose(){gone=true;log.push(who+' gone');}};};
 const S=loader({'lib/conductor.ts':{conductor:c,TURN_MS:C.TURN_MS},'lib/surf/surfPaint.ts':{paintSea:painter('surf',['ripple','bed 1','bed 2'])},'lib/graphics/seaSurfPaint.ts':{paintSeaPictures:painter('sea',['swell','foam'])}})('lib/graphics/seaSurfText.ts');
 const run=async ms=>{const end=now+ms;for(;;){const t=timers.filter(x=>x.fn&&x.at<=end).sort((a,b)=>a.at-b.at)[0];if(!t)break;now=Math.max(now,t.at);const f=t.fn;t.fn=null;f();await soon();}now=end;await soon();};
 return {c,S,log,run,made:()=>log.filter(x=>!/made|gone/.test(x))};}
let ended=false;process.on('exit',code=>{if(!ended&&!code){console.error('stopped before the last line: a promise nobody settles');process.exitCode=1;}});
(async()=>{
await ok('the return page runs the title\'s own warm-up, and everything the calm start prepares ahead is inside it: nothing in the title\'s or the loader\'s own files',()=>{
 const back=read('components/IslandReturnWarm.tsx'),w=read('lib/town/islandWarm.ts'),steps=w.slice(w.indexOf('function* warmIslandSteps'),w.indexOf('export const L2_ROOM_POLL_MS'));assert.ok(back.includes('const steps=warmIslandSteps();')&&steps.length>4000);
 for(const call of ['.seaAhead(renderer)','world.islandShore.early(renderer,scene)','conductor.title(paceIdle(),0)','conductor.title(paceIdle())','essTitleFirst()','installLoadWarm(renderer)'])assert.ok(steps.includes(call),call);
 for(const f of [...fs.readdirSync(path.join(base,'components/root')).map(x=>'components/root/'+x),'components/IslandReturnWarm.tsx'])assert.ok(!/seaAhead|islandShore\.early|conductor|loadWarm'/.test(read(f)),f+' prepares something by itself: the other way in would miss it');});
await ok('no title at rest (the return page, a quick tap): the sea\'s pictures wait for the card\'s waiting pictures, one in each, and Town takes them over: painted once',async()=>{
 const p=page(),r={};p.S.seaAhead(r);await soon();await p.run(3000);assert.deepEqual(p.made(),[],'the loading has the main thread to itself');p.c.title(false);/* its warm-up is done */await p.run(1000);assert.deepEqual(p.made(),[]);
 for(let i=1;i<=5;i++){p.c.card();await p.run(16);assert.equal(p.made().length,i,'one picture of the sea in one picture of the card');}
 p.S.paintSeaSurf(r);await p.run(50);assert.equal(p.S.FROTH.value,'sea1.foam');assert.deepEqual(p.log.filter(x=>/made/.test(x)),['surf made','sea made']);});
await ok('a card that hardly waits (a warm shader cache): all of them in the first pictures of play, one in each, also in the quiet seconds',async()=>{
 const p=page(),r={};p.S.seaAhead(r);await soon();p.c.title(false);p.S.paintSeaSurf(r);await soon();p.c.control();for(let i=0;i<14&&p.made().length<5;i++){const was=p.made().length;p.c.frame(false);await p.run(16);assert.ok(p.made().length-was<=1);}
 assert.deepEqual(p.made(),['swell','foam','ripple','bed 1','bed 2']);assert.equal(p.S.FROTH.value,'sea1.foam');});
await ok('an island nobody takes: its pictures are freed, nothing is painted on the dead renderer, the next island makes its own; so does Town with a renderer of its own',async()=>{
 const p=page(),r={};p.S.seaAhead(r);await soon();p.c.title(true);await p.run(20);const some=p.made().length;assert.ok(some<5,'in the middle of it');
 r.dead=true;p.S.seaDrop();p.c.reset();await soon();p.c.title(true);await p.run(400);assert.equal(p.made().length,some,'nothing more');assert.deepEqual(p.log.filter(x=>/gone/.test(x)).sort(),['sea gone','surf gone']);assert.deepEqual(p.c.waiting,[]);
 const r2={};p.S.paintSeaSurf(r2);await soon();p.c.control();for(let i=0;i<14;i++){p.c.frame(false);await p.run(16);}assert.equal(p.S.FROTH.value,'sea2.foam');
 const q=page(),old={},own={};q.S.seaAhead(old);await soon();old.dead=true;q.S.paintSeaSurf(own);await soon();q.c.control();for(let i=0;i<14;i++){q.c.frame(false);await q.run(16);}assert.equal(q.S.FROTH.value,'sea2.foam');assert.equal(q.log.filter(x=>/gone/.test(x)).length,2,'the first ones are freed');
 p.S.seaDrop();/* twice, or never begun: nothing */const w=read('lib/town/islandWarm.ts');assert.ok(/export function disposeWarmIsland\(\)\{\n if\(phase==='taken'[^\n]*\n[^\n]*\n SEA_SURF\.m\?\.seaDrop\(\);conductor\.reset\(\);/.test(w),'the drop is where the island goes, after the check that Town does not hold it');});
ended=true;console.log('calm-return: '+n+' passed');
})().catch(e=>{console.error(e);process.exit(1);});

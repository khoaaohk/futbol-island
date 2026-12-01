#!/usr/bin/env node
// prebuilt-4 (Dec 1 2026): lib/graphics/linkGate.ts passes items that link nothing (their program already exists) inside one step,
// and still awaits + gaps every item that makes a NEW program (one link at a time). Fake renderer: a program per distinct `prog` tag.
// usage: node tests/link-skip.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function load(search){globalThis.location={search};const code=ts.transpileModule(fs.readFileSync(path.join(base,'lib/graphics/linkGate.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:req(id));return m.exports;}
async function run(search){
 const {createLinkGate}=load(search);
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.1,500);cam.position.set(0,10,20);cam.lookAt(0,0,0);
 // 60 objects, 60 distinct materials (60 link keys), 12 distinct programs
 for(let i=0;i<60;i++){const mat=new T.MeshBasicMaterial();mat.userData.prog=i%12;const m=new T.Mesh(new T.BoxGeometry(1,1,1),mat);m.position.set(i%10-5,0,-Math.floor(i/10));scene.add(m);}
 const programs=[],have=new Set();let asyncCalls=0,inFlight=0,maxInFlight=0;
 const compile=h=>{for(const o of h.children){const p=o.material.userData.prog;if(!have.has(p)){have.add(p);programs.push(p);}}};
 const renderer={info:{programs},compile,compileAsync(h){compile(h);asyncCalls++;inFlight++;maxInFlight=Math.max(maxInFlight,inFlight);return new Promise(r=>setTimeout(()=>{inFlight--;r();},2));}};
 const beacons=[];let gaps=0;
 const g=createLinkGate(renderer,scene,cam,{x:0,z:0},{beacon:s=>beacons.push(s),gap:fn=>{gaps++;const t=setTimeout(fn,1);return()=>clearTimeout(t);}});
 let frames=0;while(g.pending()&&frames<5000){g.step();frames++;await new Promise(r=>setTimeout(r,0));}
 return {stats:g.stats,asyncCalls,gaps,frames,maxInFlight,links:programs.length};
}
(async()=>{
 const on=await run('?prebuilt=1'),off=await run('?prebuilt=1&pb_linkskip=0');
 assert.equal(on.stats.items,60);assert.equal(on.links,12);assert.equal(off.links,12);
 assert.equal(on.asyncCalls,12,'only the 12 items that make a program are awaited');assert.equal(on.gaps,12);assert.equal(on.stats.skipped,48);
 assert.equal(off.asyncCalls,60,'pb_linkskip=0: every item awaited (prebuilt-3)');assert.equal(off.gaps,60);
 assert.equal(on.maxInFlight,1);assert.equal(on.stats.links,12);assert.equal(on.stats.done,60);
 console.log(`link-skip: 60 items / 12 programs: ${on.asyncCalls} awaited + gapped (was ${off.asyncCalls}), ${on.frames} steps (was ${off.frames}); one link at a time`);
})().catch(e=>{console.error(e);process.exit(1);});

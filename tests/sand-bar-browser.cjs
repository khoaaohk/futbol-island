#!/usr/bin/env node
// sand-bar-browser (SAND-13, switch lag_sand): the sandbar in the GPU simulation, in a REAL browser without a Next build: a giant from either
// side runs over the low crest and out into the other sea, both seas run dry to their own shore again, sand is kept, a small wave leaves the
// middle dry, nothing breaks. Run: node tests/sand-bar-browser.cjs (Chrome; port 10327)
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),ts=require('typescript'),{chromium}=require('playwright'),DIR=fs.mkdtempSync(path.join(os.tmpdir(),'sand-bar-'));
for(const f of ['sandPhysics','sandPhysicsCore','sandPhysicsGlsl'])fs.writeFileSync(path.join(DIR,f+'.js'),ts.transpileModule(fs.readFileSync(path.join(ROOT,'lib/sand',f+'.ts'),'utf8')/* as tests/sand-physics-browser.cjs: the slow fade of thin fans is off while sand is counted */.replace('c.r-=b0*uDt*.012','c.r-=0.'),{compilerOptions:{module:ts.ModuleKind.ES2020,target:ts.ScriptTarget.ES2020}}).outputText.replace(/from '\.\/(\w+)'/g,"from './$1.js'").replace(/from 'three'/g,"from './three.module.js'"));
for(const f of ['three.module.js','three.core.js']){const p=path.join(ROOT,'node_modules/three/build',f);if(fs.existsSync(p))fs.copyFileSync(p,path.join(DIR,f));}
fs.writeFileSync(path.join(DIR,'page.html'),'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><body><script type="module" src="page.js"></script>');
fs.writeFileSync(path.join(DIR,'page.js'),`import * as T from './three.module.js';import {createSandPhysics} from './sandPhysics.js';import * as C from './sandPhysicsCore.js';
const tick=()=>new Promise(r=>setTimeout(r,0));
window.__run=async()=>{const shader=[],canvas=document.createElement('canvas');document.body.appendChild(canvas);const renderer=new T.WebGLRenderer({canvas});renderer.setSize(64,64,false);renderer.debug.onShaderError=(gl,p,v,f)=>shader.push(gl.getShaderInfoLog(v)+gl.getShaderInfoLog(f));
 const area={x0:0,z0:-2,w:16,d:23},cell=.08,sim=createSandPhysics({renderer,area,cell,bar:true}),out={shader,giant:[]};
 const run=async s=>{for(let n=Math.round(s*30);n>0;n-=5){sim.debug.steps(Math.min(5,n));await tick();sim.debug.sync();}},vol=async()=>{sim.debug.sync();const f=await sim.readField();let v=0,bad=sim.stats.bad;for(const b of f.built)Number.isFinite(b)?v+=b:bad++;return {v:v*cell*cell,bad};};
 const over=()=>{let f=0,d=0;for(let x=1;x<16;x+=.5){const s=sim.surfaceAt(x,C.BAR_Z);d=Math.max(d,sim.waterAt(x,C.BAR_Z));f+=sim.waterAt(x,C.BAR_Z)*s.vz*.5;}return [d,f];},wet=z=>{let d=0;for(let x=4;x<12;x+=.5)d=Math.max(d,sim.waterAt(x,z));return d;};
 sim.tower(6,8.4);sim.tower(10,8.4);sim.wall([[6,8.4],[10,8.4]]);await run(2);const a=await vol();
 for(const side of [0,1]){sim.setWaves([]);const w=C.waveOf(.12,sim.time);sim.addWave({...w,side});let crest=0,reach=0;for(let i=0;i<20;i++){await run(.4);crest=Math.max(crest,over()[0]);reach=Math.max(reach,wet(C.BAR_Z+(side?1:-1)*4.2));}out['small'+side]={crest,reach};await run(8);}
 for(const side of [0,1]){sim.setWaves([]);const w=C.waveOf(1,sim.time);sim.addWave({...w,height:w.height*1.12,length:w.length*1.12,side});let deep=0,through=0,other=0;for(let i=0;i<40;i++){await run(.4);const [d,f]=over();deep=Math.max(deep,d);through+=f*.4*(side?-1:1);other=Math.max(other,wet(C.BAR_Z+(side?-1:1)*3));}
  await run(12);out.giant.push({side,deep,through,other,leftTop:wet(C.BAR_Z),leftNear:wet(C.BAR_Z-3),leftFar:wet(C.BAR_Z+3)});}
 await run(5);const b=await vol();out.sand=[a.v,b.v];out.bad=b.bad;sim.setWaves([]);await run(110);out.asleep=sim.stats.tilesW+sim.stats.tilesS===0;out.gl=renderer.getContext().getError();sim.dispose();renderer.dispose();return out;};window.__ready=true;`);
const srv=http.createServer((q,s)=>{const f=path.join(DIR,path.basename(q.url.split('?')[0]));if(!fs.existsSync(f)){s.writeHead(404);return s.end();}s.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':'text/html'});s.end(fs.readFileSync(f));}).listen(10327,'127.0.0.1');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});try{const p=await b.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('http://127.0.0.1:10327/page.html');await p.waitForFunction(()=>window.__ready,null,{timeout:15000});const o=await p.evaluate(()=>window.__run());console.log(JSON.stringify(o));
  assert.deepEqual(errs,[]);assert.deepEqual(o.shader,[]);assert.equal(o.bad,0);assert.equal(o.gl,0);
  for(const s of [0,1]){assert.ok(o['small'+s].reach>.01,'a small wave comes up side '+s);assert.ok(o['small'+s].crest<.01,'... and leaves the crest dry');}
  for(const g of o.giant){assert.ok(g.deep>.15,'giant over the crest from side '+g.side);assert.ok(g.through>4,'it runs through to the other sea: '+g.through);assert.ok(g.other>.1);assert.ok(g.leftTop<.02&&g.leftNear<.03&&g.leftFar<.03,'dry again on both sides '+JSON.stringify(g));}
  assert.ok(Math.abs(o.sand[1]-o.sand[0])/Math.max(1,Math.abs(o.sand[0]))<.2,'sand kept '+o.sand);assert.ok(o.asleep,'asleep when calm');console.log('sand-bar-browser: passed');
 }finally{await b.close();srv.close();fs.rmSync(DIR,{recursive:true,force:true});}})().catch(e=>{console.error(e.message);process.exit(1);});

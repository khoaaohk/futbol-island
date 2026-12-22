#!/usr/bin/env node
// sand-physics-browser (SAND-5, switch lag_sand): the GPU sand + water simulation (lib/sand/sandPhysics.ts) in a REAL WebGL2 browser,
// without a Next build (headless Chrome, --mute-audio, one page, closed at the end). Runs it with float targets and with the integer
// ones (devices that cannot draw to 32-bit float): shaders compile, a dry pile is a round cone at its angle, an untouched castle does
// not move, sand is conserved through waves, no NaN, a full-strength wave floods the back of the beach and drains, strokes show and can
// be picked before any step, undo, save + load, a lost context comes back. Run: node tests/sand-physics-browser.cjs (Chrome; port 10318)
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),ts=require('typescript'),{chromium}=require('playwright'),DIR=fs.mkdtempSync(path.join(os.tmpdir(),'sand-phys-'));
// sand is counted with one rule off: thin fans and rills on the bare beach fade back to its own shape in a minute or two (on purpose, so the beach
// never digs itself away); everything else (slides, bites, carried sand) must keep every grain
const FADE='c.r-=b0*uDt*.012',read=f=>{const s=fs.readFileSync(path.join(ROOT,'lib/sand',f+'.ts'),'utf8');if(f!=='sandPhysicsGlsl')return s;assert.ok(s.includes(FADE),'the fade rule has moved');return s.replace(FADE,'c.r-=0.');};
for(const f of ['sandPhysics','sandPhysicsCore','sandPhysicsGlsl'])fs.writeFileSync(path.join(DIR,f+'.js'),ts.transpileModule(read(f),{compilerOptions:{module:ts.ModuleKind.ES2020,target:ts.ScriptTarget.ES2020}}).outputText.replace(/from '\.\/(\w+)'/g,"from './$1.js'").replace(/from 'three'/g,"from './three.module.js'"));
fs.copyFileSync(path.join(ROOT,'node_modules/three/build/three.module.js'),path.join(DIR,'three.module.js'));
fs.writeFileSync(path.join(DIR,'page.html'),'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><body><script type="module" src="page.js"></script>');
fs.writeFileSync(path.join(DIR,'page.js'),`import * as T from './three.module.js';import {createSandPhysics} from './sandPhysics.js';import * as C from './sandPhysicsCore.js';
const tick=()=>new Promise(r=>setTimeout(r,0));
window.__run=async format=>{const shader=[],canvas=document.createElement('canvas');document.body.appendChild(canvas);const renderer=new T.WebGLRenderer({canvas});renderer.setSize(64,64,false);renderer.debug.onShaderError=(gl,p,v,f)=>shader.push(gl.getShaderInfoLog(v)+gl.getShaderInfoLog(f));
 const area={x0:0,z0:-2,w:12,d:14},cell=.08,sim=createSandPhysics({renderer,area,cell,format}),out={format:sim.format,shader};
 const run=async s=>{for(let n=Math.round(s*30);n>0;n-=15){sim.debug.steps(Math.min(15,n));await tick();}},vol=async()=>{sim.debug.sync();const f=await sim.readField();let v=0,bad=sim.stats.bad;for(const b of f.built)Number.isFinite(b)?v+=b:bad++;return {v:v*cell*cell,bad,f};};
 // strokes before any step: on the field, on the CPU copy
 await run(2);sim.debug.sync();const steps=sim.stats.steps,h0=sim.heightAt(3,8);sim.pile([[3,8]],.2);sim.advance(.001);out.pickAtOnce=sim.heightAt(3,8)-h0;out.stepsForStroke=sim.stats.steps-steps;let f=(await vol()).f;out.fieldAtOnce=Math.max(...f.built);
 for(let i=0;i<120;i++){sim.pile([[3,8]],1/30);await run(1/30);}await run(8);f=(await vol()).f;
 {const cx=3/cell-.5,cz=(8+2)/cell-.5,at=(a,r)=>C.bilinear(f.built,f.cols,f.rows,cx+Math.cos(a)*r/cell,cz+Math.sin(a)*r/cell)+C.sandGround(3+Math.cos(a)*r,8+Math.sin(a)*r)-C.sandGround(3,8),top=at(0,0),rs=[];let sl=0;for(let k=0;k<16;k++){const a=k*Math.PI/8;let r=0;while(at(a,r)>top*.75)r+=.005;const r7=r;while(at(a,r)>top*.35)r+=.005;rs.push(r);sl+=top*.4/(r-r7)/16;}out.cone={top,round:(w=>Math.min(...w)/Math.max(...w))(rs.slice(0,8).map((r,i)=>r+rs[i+8]))/* widths in 8 directions */,deg:Math.atan(sl)*57.3};}
 sim.reset();const t=sim.tower(4,6);sim.tower(8,6);sim.wall([[4,6],[8,6]]);await run(2);const a=await vol(),shot=sim.snapshot();await run(60);const b=await vol();await run(35);out.still=Math.max(...a.f.built.map((v,i)=>Math.abs(v-b.f.built[i])));out.asleep=sim.stats.tilesW+sim.stats.tilesS===0;
 const surf=C.createSurf(2,'rough');for(let i=0;i<40;i++){const w=[];surf.fill(sim.time,5,w);w.forEach(sim.addWave);await run(1);}const c=await vol();out.drift=(c.v-a.v)/a.v;out.bad=c.bad;
 sim.setWaves([]);sim.strike(1);out.back=0;for(let i=0;i<14;i++){await run(1);out.back=Math.max(out.back,sim.waterAt(6,11.6));}await run(30);out.left=sim.waterAt(6,9);out.driftBig=((await vol()).v-a.v)/a.v;out.health=sim.towerHealth(t);
 out.undo=sim.restore(shot);const d=await vol();out.undoError=Math.max(...a.f.built.map((v,i)=>Math.abs(v-d.f.built[i])));
 const save=JSON.parse(JSON.stringify(await sim.save()));sim.reset();out.loaded=sim.load(save);const e=await vol();out.saveBytes=JSON.stringify(save).length;let me=0;for(let i=0;i<e.f.built.length;i++)me+=Math.abs(e.f.built[i]-d.f.built[i]);out.loadError=me/e.f.built.length;
 const gl=renderer.getContext(),x=gl.getExtension('WEBGL_lose_context');x.loseContext();await new Promise(r=>setTimeout(r,100));out.quietWhenLost=sim.advance(.05)===false;x.restoreContext();await new Promise(r=>setTimeout(r,300));const g=await vol();out.backAfterLoss=(g.v-e.v)/e.v;out.gl=gl.getError();sim.dispose();renderer.dispose();return out;};window.__ready=true;`);
const srv=http.createServer((q,s)=>{const f=path.join(DIR,path.basename(q.url.split('?')[0]));if(!fs.existsSync(f)){s.writeHead(404);return s.end();}s.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':'text/html'});s.end(fs.readFileSync(f));}).listen(10318,'127.0.0.1');
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});try{
 for(const fmt of ['float','uint']){const p=await b.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('http://127.0.0.1:10318/page.html');await p.waitForFunction(()=>window.__ready);const o=await p.evaluate(f=>window.__run(f),fmt);console.log(JSON.stringify(o));
  assert.deepEqual(errs,[]);assert.deepEqual(o.shader,[]);assert.equal(o.format,fmt);assert.ok(o.pickAtOnce>.05&&o.fieldAtOnce>.05&&o.stepsForStroke===0,'strokes at once');assert.ok(o.cone.round>.88,'round');assert.ok(o.cone.deg>29&&o.cone.deg<38,'angle '+o.cone.deg);
  assert.ok(o.still<.02,'still');assert.ok(o.asleep,'asleep');assert.equal(o.bad,0);assert.ok(Math.abs(o.drift)<.01,'drift '+o.drift);assert.ok(Math.abs(o.driftBig)<.02,'giant drift '+o.driftBig);assert.ok(o.back>.03,'flood reaches the back');assert.ok(o.left<.02,'drains');
  assert.ok(o.undo&&o.undoError<.002,'undo');assert.ok(o.loaded&&o.loadError<.006,'load');assert.ok(o.quietWhenLost&&Math.abs(o.backAfterLoss)<.05,'context loss');assert.equal(o.gl,0);await p.close();console.log('ok  '+fmt);}
 }finally{await b.close();srv.close();fs.rmSync(DIR,{recursive:true,force:true});}})().catch(e=>{console.error(e.message);process.exit(1);});

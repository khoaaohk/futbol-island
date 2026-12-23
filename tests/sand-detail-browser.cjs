#!/usr/bin/env node
// sand-detail-browser (SAND-2, Dec 21 2026, switch lag_sand): the GPU sand detail layer (lib/sand/sandDetail.ts) + the view's shaders
// (lib/sand/sandShaders.ts) in a REAL WebGL2 browser, without a Next build: the sand modules are transpiled to a temp folder and run
// on a bare page (headless Chrome, --mute-audio, one page, closed at the end). Both render-target formats are exercised: FLOAT and the
// HALF-FLOAT fallback (`sand_gpu=half` in the game). Each run builds the "Back four", digs, piles, runs ~20 s of waves and checks:
// every shader compiles (no WebGL errors), no NaN / Inf in the fine field, towers still stand before the waves (> 0.8 m), water and
// wet sand appear in the waves, and half float stays close to float.
// Run: node tests/sand-detail-browser.cjs   (needs Chrome; port 10306)
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),ts=require('typescript'),{chromium}=require('playwright');
const DIR=fs.mkdtempSync(path.join(os.tmpdir(),'sand-detail-'));
const todo=['sandSim','sandSpots','sandDetail','sandShaders'],made=new Set();while(todo.length){const f=todo.pop();if(made.has(f))continue;made.add(f);let js=ts.transpileModule(fs.readFileSync(path.join(ROOT,'lib/sand',f+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2020,target:ts.ScriptTarget.ES2020}}).outputText;
 for(const m of js.matchAll(/from '\.\/(\w+)'/g))todo.push(m[1]);/* whatever they import from their own folder comes along */
 fs.writeFileSync(path.join(DIR,f+'.js'),js.replace(/from '\.\/(\w+)'/g,"from './$1.js'").replace(/from 'three'/g,"from './three.module.js'"));}
for(const f of ['three.module.js','three.core.js']){const s=path.join(ROOT,'node_modules/three/build',f);if(fs.existsSync(s))fs.copyFileSync(s,path.join(DIR,f));}
fs.writeFileSync(path.join(DIR,'page.html'),'<!doctype html><meta charset="utf-8"><body><script type="module" src="page.js"></script>');
fs.writeFileSync(path.join(DIR,'page.js'),`import * as T from './three.module.js';
import {createSandSim,GRID_FINE,BEACH} from './sandSim.js';import {applyPreset,SAND_SPOTS} from './sandSpots.js';
import {createSandDetail,pickDetailFormat,detailCaps,DETAIL_FINE} from './sandDetail.js';import {SAND_VERT,SAND_FRAG,WATER_VERT,WATER_FRAG,OUTER_VERT,OUTER_FRAG} from './sandShaders.js';
window.__run=()=>{const canvas=document.createElement('canvas');document.body.appendChild(canvas);const renderer=new T.WebGLRenderer({canvas});renderer.setSize(480,360,false);
 const fmt=pickDetailFormat(detailCaps(renderer.getContext()),new URLSearchParams(location.search).get('fmt'));if(!fmt)return {fmt};
 const sim=createSandSim(GRID_FINE),{cols,rows}=sim.grid,n=cols*rows,data=new Float32Array(n*4),field=new T.DataTexture(data,cols,rows,T.RGBAFormat,T.FloatType);field.minFilter=field.magFilter=T.LinearFilter;
 const detail=createSandDetail({renderer,render:(s,c)=>renderer.render(s,c),sim,coarse:field,format:fmt,size:DETAIL_FINE});sim.setHook(detail.hook);
 const pack=()=>{for(let i=0,k=0;i<n;i++,k+=4){data[k]=sim.h[i];data[k+1]=sim.w[i];data[k+2]=sim.wet[i];data[k+3]=sim.foam[i];}field.needsUpdate=true;};
 applyPreset(sim,SAND_SPOTS[0].preset);for(let x=3;x<6;x+=.2)sim.dig(x,6.2,.42,.08);sim.pile(12,9,.42,.3);pack();detail.flush(0);
 const U={uField:{value:field},uDetail:{value:detail.texture},uDCell:{value:detail.cellF},uCell:{value:new T.Vector2(1/cols,1/rows)},uCellM:{value:sim.cell},uTime:{value:1},uSea:{value:BEACH.sea},uWetTo:{value:BEACH.sea+.05},uAppear:{value:1},
  uSandCol:{value:new T.Vector3(.93,.85,.66)},uSeaCol:{value:new T.Vector3(.16,.6,.74)},uSun:{value:new T.Vector3(-.52,.62,-.58).normalize()}};
 const scene=new T.Scene(),mk=(v,f,o={})=>new T.ShaderMaterial({uniforms:U,vertexShader:v,fragmentShader:f,toneMapped:false,...o}),g=()=>{const p=new T.PlaneGeometry(16,12,96,72);p.rotateX(-Math.PI/2);p.translate(8,0,6);return p;};
 for(const [v,f,d] of [[SAND_VERT,SAND_FRAG,{DETAIL:''}],[WATER_VERT,WATER_FRAG,{DETAIL:''}],[SAND_VERT,SAND_FRAG,{}],[WATER_VERT,WATER_FRAG,{}],[OUTER_VERT,OUTER_FRAG,{}]])scene.add(new T.Mesh(g(),mk(v,f,{defines:d})));
 const cam=new T.PerspectiveCamera(42,4/3,.1,200);cam.position.set(8,9,20);cam.lookAt(8,0,7);renderer.render(scene,cam);
 const built=detail.probe();sim.startWaves();for(let i=0;i<620;i++){sim.step(1/30);pack();detail.flush(1/30);}U.uDetail.value=detail.texture;renderer.render(scene,cam);
 const waves=detail.probe();const err=renderer.getContext().getError();detail.dispose();renderer.dispose();return {fmt,built,waves,err,passes:detail.stats.passes};};
window.__ready=true;`);
const srv=http.createServer((q,s)=>{const f=path.join(DIR,decodeURI(q.url.split('?')[0]));if(!f.startsWith(DIR)||!fs.existsSync(f)){s.writeHead(404);return s.end();}s.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':'text/html'});fs.createReadStream(f).pipe(s);}).listen(10306,'127.0.0.1');
(async()=>{let b;const res={};let code=0;
 try{b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
  for(const fmt of ['float','half']){const p=await b.newPage(),errs=[];p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errs.push(m.text().slice(0,300));});p.on('pageerror',e=>errs.push(e.message));
   await p.goto('http://127.0.0.1:10306/page.html?fmt='+fmt);await p.waitForFunction(()=>window.__ready);res[fmt]=await p.evaluate(()=>window.__run());res[fmt].errs=errs;await p.close();}
  for(const fmt of ['float','half']){const r=res[fmt];assert.equal(r.fmt,fmt,fmt+' targets are available on this machine');assert.deepEqual(r.errs,[],fmt+': no shader / WebGL errors');assert.equal(r.err,0);
   assert.equal(r.built.nan+r.waves.nan,0,fmt+': no NaN / Inf');assert.ok(r.built.maxBuilt>.8,fmt+': towers stand ('+r.built.maxBuilt+')');assert.ok(r.waves.water>.2&&r.waves.wet>.3,fmt+': the waves wet the beach');}
  assert.ok(Math.abs(res.float.waves.maxBuilt-res.half.waves.maxBuilt)<.12&&Math.abs(res.float.waves.wet-res.half.waves.wet)<.08,'half float stays close to float');
  console.log('sand-detail-browser: float',JSON.stringify(res.float.waves),'half',JSON.stringify(res.half.waves),'passes',res.float.passes);
 }catch(e){console.error('FAIL',e.message,JSON.stringify(res).slice(0,800));code=1;}finally{if(b)await b.close();srv.close();fs.rmSync(DIR,{recursive:true,force:true});process.exit(code);}})();

#!/usr/bin/env node
// PLAY (Dec 27 2026, lag_shtext, lib/graphics/shaderTexts.ts): a finished program lets go of its shader texts.
// 1. the order of the calls: text emptied, taken off its program, then deleted; both shaders; once a context. 2. what was never attached is deleted as before. 3. =0: the context is not touched.
// 4. three's own program code (r169), run on a made-up context: it still deletes its shaders at the first use, only AFTER everything it asks them, and nothing asks a shader afterwards. 5. the island's renderer gets it.
// usage: node tests/shader-texts.cjs
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=on=>{const m={exports:{}};vm.runInThisContext('(function(exports,module,require){'+ts.transpileModule(read('lib/graphics/shaderTexts.ts'),{compilerOptions:{module:1,target:9}}).outputText+'\n})')(m.exports,m,n=>{assert.ok(n.includes('lagSwitches'),n);return{lagOn:k=>{assert.equal(k,'shtext');return on;}};});return m.exports;};
let failed=0;const ok=(n,f)=>{try{const r=f();console.log('ok   '+n,r||'');}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
/** a context that writes down what it is asked, and knows WebGL's rule: a deleted shader lives as long as a program holds it */
const context=()=>{const calls=[],proto={};for(const k of ['attachShader','detachShader','deleteShader','shaderSource'])proto[k]=function(a,b){calls.push([k,a,b]);
  if(k==='attachShader')b.held=true;if(k==='detachShader'){assert.equal(b.deleted,undefined,'a deleted shader is taken off too late');b.held=false;}if(k==='shaderSource')a.text=b;if(k==='deleteShader'&&a)a.deleted=true;};
 const gl=Object.create(proto);return{gl,calls,proto};};
const alive=s=>!s.deleted||s.held;
ok('text emptied, taken off, deleted: in this order, both shaders',()=>{const{freeShaderTexts,shaderTextStats}=load(true),{gl,calls}=context(),r={getContext:()=>gl};freeShaderTexts(r);const own=gl.deleteShader;freeShaderTexts(r);freeShaderTexts({getContext:()=>gl});assert.equal(gl.deleteShader,own,'one wrapper a context, however many ask');
 const p={},v={text:'v'.repeat(9)},f={text:'f'.repeat(9)};gl.attachShader(p,v);gl.attachShader(p,f);calls.length=0;gl.deleteShader(v);gl.deleteShader(f);
 assert.deepEqual(calls.map(c=>c[0]),['shaderSource','detachShader','deleteShader','shaderSource','detachShader','deleteShader']);assert.equal(calls[1][1],p);assert.equal(calls[1][2],v);assert.equal(calls[4][2],f);
 for(const s of [v,f]){assert.equal(s.text,'');assert.equal(alive(s),false,'nothing holds it any more');}assert.equal(shaderTextStats.freed,2);});
ok('never attached, asked twice, nothing at all: as before',()=>{const{freeShaderTexts,shaderTextStats}=load(true),{gl,calls}=context();freeShaderTexts({getContext:()=>gl});const s={text:'x'};gl.deleteShader(s);gl.deleteShader(null);assert.deepEqual(calls.map(c=>c[0]),['deleteShader','deleteShader']);assert.equal(s.text,'x');
 const p={},t={text:'y'};gl.attachShader(p,t);gl.deleteShader(t);gl.deleteShader(t);assert.equal(calls.filter(c=>c[0]==='detachShader').length,1);assert.equal(shaderTextStats.freed,1);});
ok('=0, no context, a context that cannot: untouched',()=>{const{gl}=context();load(false).freeShaderTexts({getContext:()=>gl});assert.deepEqual(Object.keys(gl),[]);const m=load(true);m.freeShaderTexts({});m.freeShaderTexts({getContext:()=>null});const old={deleteShader(){}};m.freeShaderTexts({getContext:()=>old});assert.deepEqual(Object.keys(old),['deleteShader']);});
ok("three's own program code: asks its shaders nothing once they are gone",()=>{const T=require('three');assert.equal(T.REVISION,'169');
 const src=fs.readFileSync(path.join(path.dirname(require.resolve('three')),'../src/renderers/webgl/WebGLProgram.js'),'utf8'),use=src.slice(src.indexOf('function onFirstUse('),src.indexOf('let cachedUniforms;')),del=use.indexOf('gl.deleteShader');assert.ok(del>0,'the first use deletes them');
 assert.ok(use.lastIndexOf('getShaderInfoLog')<del&&use.lastIndexOf('onShaderError')<del,'the error report comes before');const after=use.slice(use.lastIndexOf('gl.deleteShader')).split('\n').slice(1).join('\n');assert.ok(!/glVertexShader|glFragmentShader/.test(after),'after them only the program is asked');
 /* one reader of a text in three's WebGL renderer: the error report (getShaderErrors), called from the first use alone, before the delete */assert.equal(src.split('getShaderSource').length,2);const er=src.indexOf('function getShaderErrors('),rd=src.indexOf('getShaderSource');assert.ok(er>0&&rd>er&&rd<src.indexOf('\n}',er),'read inside the error report');
 const calls=[...src.matchAll(/getShaderErrors\(/g)].map(m=>m.index).filter(i=>i!==er+'function '.length);assert.equal(calls.length,2);for(const i of calls)assert.ok(i>src.indexOf('function onFirstUse(')&&i<src.indexOf('gl.deleteShader'),'called before the delete');
 const dir=path.join(path.dirname(require.resolve('three')),'../src'),walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
 const readers=walk(dir).filter(f=>!f.includes('webgl-fallback')/* the WebGPU renderer's: not in the game */&&/getShaderSource|getAttachedShaders|getTranslatedShaderSource/.test(fs.readFileSync(f,'utf8'))).map(f=>path.basename(f));assert.deepEqual(readers,['WebGLProgram.js'],'nobody else in three reads a text back');});
ok("the island's renderer gets it, before the canvases' own switch is asked",()=>{const s=read('lib/graphics/canvasRelease.ts');assert.match(s,/export function bindCanvasRelease\(renderer:T\.WebGLRenderer\)\{\n if\(renderer\)freeShaderTexts\(renderer\)/);
 assert.ok(read('components/Town.tsx').includes('bindCanvasRelease(renderer)')&&/\n bindCanvasRelease\(r\)/.test(read('lib/town/islandWarm.ts')));
 const walk=d=>fs.readdirSync(path.join(ROOT,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):/\.tsx?$/.test(e.name)?[d+'/'+e.name]:[]);const bad=['lib','components'].flatMap(walk).filter(f=>/getAttachedShaders|getTranslatedShaderSource|\.getShaderSource\(/.test(read(f)));assert.deepEqual(bad,[],'nobody in the game reads a text back');});
if(failed)process.exit(1);

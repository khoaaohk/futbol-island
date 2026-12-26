#!/usr/bin/env node
// calm-start (Dec 26 2026): lib/graphics/sceneLights.ts: a compile for the island's scene gets the lights without a walk over it, the SAME ones in the same order. three's own compile (r169) on a fake:
// its two walks and the light set they give are what is compared. usage: node tests/scene-lights.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
const load=f=>{const m={exports:{}};new Function('exports','module','require',ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m,id=>id==='three'?T:req(id));return m.exports;};
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
// three's WebGLRenderer.compile, the part that finds the lights (node_modules/three/src/renderers/WebGLRenderer.js)
const three=fs.readFileSync(path.join(base,'node_modules/three/src/renderers/WebGLRenderer.js'),'utf8');
let seen=0;const make=()=>({out:[],compile(scene,camera,targetScene=null){if(targetScene===null)targetScene=scene;const got=[];const take=o=>{if(o.isLight&&o.layers.test(camera.layers))got.push(o.name+(o.castShadow?'s':''));};
 targetScene.traverseVisible(o=>{seen++;take(o);});if(scene!==targetScene)scene.traverseVisible(o=>{seen++;take(o);});this.out.push(got.join());return got.join();}});
const island=()=>{const s=new T.Scene(),cam=new T.PerspectiveCamera();const L=(n,parent=s,C=T.PointLight)=>{const l=new C();l.name=n;parent.add(l);return l;};
 for(let i=0;i<40;i++){const g=new T.Group();for(let k=0;k<25;k++)g.add(new T.Object3D());s.add(g);}
 const hemi=L('hemi',s,T.HemisphereLight),sun=L('sun',s,T.DirectionalLight);sun.castShadow=true;const pool=new T.Group();s.add(pool);const spot=L('spot',pool,T.SpotLight),far=L('layer');far.layers.set(3);
 return {s,cam,hemi,sun,pool,spot};};
ok('three still finds a compile\'s lights with targetScene.traverseVisible (the call this module answers)',()=>assert.match(three,/targetScene\.traverseVisible\( function \( object \) \{\s*if \( object\.isLight && object\.layers\.test\( camera\.layers \) \)/));
ok('same lights, same order, no walk: by day, with the pool hidden (itself or its group), with a hidden sun, with a light in the object',()=>{
 const S=load('lib/graphics/sceneLights.ts'),I=island(),plain=make(),r=make(),box=new T.Mesh(),lamp=new T.Group();lamp.add(new T.PointLight());lamp.children[0].name='lamp';
 assert.equal(S.holdSceneLights(r,I.s),4);
 const same=o=>{const a=plain.compile(o,I.cam,I.s);seen=0;const b=r.compile(o,I.cam,I.s);assert.equal(b,a);assert.ok(seen<12,'objects walked: '+seen);return b;};
 assert.equal(same(box),'hemi,suns,spot');I.spot.visible=false;assert.equal(same(box),'hemi,suns');I.spot.visible=true;I.pool.visible=false;assert.equal(same(box),'hemi,suns');I.pool.visible=true;I.sun.visible=false;assert.equal(same(box),'hemi,spot');I.sun.visible=true;
 assert.equal(same(lamp),'hemi,suns,spot,lamp');I.s.remove(I.pool);assert.equal(same(box),'hemi,suns','a light that left');I.s.add(I.pool);
 const n=new T.PointLight();n.name='new';I.s.add(n);assert.notEqual(plain.compile(box,I.cam,I.s),r.compile(box,I.cam,I.s),'(a light that joins later: hold again)');S.holdSceneLights(r,I.s);same(box);});
ok('the scene itself, another scene, no scene: three\'s own walk; the scene\'s traverseVisible is its own again after every call, also after a throw; a stand-in names its scene (lightsOf)',()=>{
 const S=load('lib/graphics/sceneLights.ts'),I=island(),r=make(),box=new T.Mesh();S.holdSceneLights(r,I.s);S.holdSceneLights(r,I.s);
 const all=()=>{let k=0;I.s.traverseVisible(()=>k++);return k;};assert.ok(all()>1000);
 seen=0;r.compile(I.s,I.cam);assert.ok(seen>1000);seen=0;r.compile(I.s,I.cam,I.s);assert.ok(seen>1000,'what is compiled is the scene');const other=island();seen=0;assert.equal(r.compile(box,I.cam,other.s),'hemi,suns,spot');assert.ok(seen>1000);
 const stand={isScene:true,lightsOf:I.s,traverseVisible(cb){I.s.traverseVisible(o=>{if(o.isLight)cb(o);});}};seen=0;assert.equal(r.compile(box,I.cam,stand),'hemi,suns,spot');assert.ok(seen<12);
 const own={isScene:true,lightsOf:null,traverseVisible(cb){cb(I.sun);}};assert.equal(r.compile(box,I.cam,own),'suns','a stand-in with lights of its own');
 const bad=make();bad.compile=()=>{throw new Error('x');};const J=island();S.holdSceneLights(bad,J.s);assert.throws(()=>bad.compile(box,J.cam,J.s));assert.equal(Object.prototype.hasOwnProperty.call(J.s,'traverseVisible'),false);assert.equal(all()>1000,true);
 S.dropSceneLights(I.s);seen=0;r.compile(box,I.cam,I.s);assert.ok(seen>1000,'the island is gone');});
ok('wiring: after the light set of frame 0, before the load warm\'s hold; gone with the island; off with the conductor; the load warm\'s stand-in names the scene',()=>{
 const t=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8'),f=t.slice(t.indexOf('function lwPrimeOnce()'));assert.ok(f.indexOf('fields.primeLighting')>0&&f.indexOf('fields.primeLighting')<f.indexOf('if(conductor.on)holdSceneLights(renderer,scene);'));
 assert.ok(t.includes('dropSceneLights(scene);'));assert.ok(fs.readFileSync(path.join(base,'lib/graphics/loadWarm.ts'),'utf8').includes('lightsOf:lights?null:scene'));});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('scene-lights: all ok');

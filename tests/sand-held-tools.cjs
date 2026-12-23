#!/usr/bin/env node
// sand-held-tools (Dec 22 2026): the rake and the smoothing board in the hand (lib/sand/sandTools.ts): a tooth in every groove, the head across the
// stroke, the handle on the player's side, no spinning when a child scrubs back and forth. Run: node tests/sand-held-tools.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:1,target:9,esModuleInterop:true}}).outputText,f);
const T=require('three'),H=require(path.join(__dirname,'../lib/sand/sandTools.ts')),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
for(const [half,gap] of [[.45,.18],[.48,.32],[.75,.3]]){const n=Math.floor(half/gap+1e-6),teeth=H.rakeParts(half,gap).map(p=>{p.g.applyMatrix4(p.m);p.g.computeBoundingBox();return p.g.boundingBox;}).filter(b=>b.min.y<-.04);
 assert.equal(teeth.length,2*n+1);teeth.forEach((b,i)=>assert.ok(Math.abs((b.min.x+b.max.x)/2-(i-n)*gap)<.002,'a tooth in its groove'));}
for(const cam of [2.2,-2.2,.4,3.1])for(let a=0;a<6.28;a+=.1){const t=H.toolTurn(cam+.6,Math.sin(a),Math.cos(a),cam);assert.ok(Math.abs(Math.sin(t-a))<1e-6,'the head stands across the stroke');assert.ok(Math.abs(wrap(t-cam))<=1.7501,'its handle is on your side');
 assert.ok(Math.abs(wrap(H.toolTurn(t,-Math.sin(a),-Math.cos(a),cam)-t))<1e-6,'back and forth: it does not spin');}
assert.equal(H.toolTurn(1,0,0,2),1);
for(const k of ['rake','board']){const g=H.toolShade(k,.45),p=g.getAttribute('position'),e=g.getAttribute('edge');assert.equal(p.count,e.count);for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));}
let n=0;for(const p of [...H.rakeParts(.45,.18),...H.boardParts(.6)])n+=(p.g.index?p.g.index.count:p.g.getAttribute('position').count)/3;console.log('sand-held-tools: passed, '+n+' triangles for both');

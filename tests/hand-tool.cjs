#!/usr/bin/env node
// One button for the pole and the shovel (lib/town/handTool.ts): nothing to choose, nothing to put away.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const src=fs.readFileSync(path.join(__dirname,'../lib/town/handTool.ts'),'utf8'),m={exports:{}};
new Function('exports','module','require',ts.transpileModule(src,{compilerOptions:{module:'commonjs',target:'es2020'}}).outputText)(m.exports,m,()=>({newIsland:require('./summit-harness.cjs').createLoader()('lib/newIsland.ts').newIsland}));
const {createHandTool,handsWanted,offer}=m.exports;
assert(handsWanted('?hands=1')&&!handsWanted('?hands=0')&&!handsWanted(''));
const h=createHandTool();let told=0,used=[],begins=true;h.subscribe(()=>told++);h.onUse(t=>{used.push(t);if(begins)h.setBusy(true);});
assert.equal(offer(h.view()),null,'inland: no button');assert.equal(h.use(),false);
h.setReach({rod:true,shovel:false});h.setReach({rod:true,shovel:false});assert.equal(told,1,'the same reach tells nobody');assert.equal(offer(h.view()),'rod');
h.setReach({rod:true,shovel:true});assert.equal(offer(h.view()),'shovel','beside a mark on the beach: the shovel');
assert(h.use());assert.deepEqual(used,['shovel']);assert.equal(h.view().tool,'shovel');assert.equal(offer(h.view()),null,'no button while it runs');assert.equal(h.use(),false,'busy');
h.setReach({rod:true,shovel:false});h.setBusy(false);assert.equal(h.view().tool,null,'done: it goes away by itself');assert.equal(offer(h.view()),'rod');
begins=false;assert(h.use());assert.equal(h.view().tool,null,'a cast that could not begin leaves the hands empty');
console.log('PASS hand-tool');

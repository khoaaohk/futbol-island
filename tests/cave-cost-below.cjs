#!/usr/bin/env node
// What the sea cave costs under water (?shore=1&cave=1): draws, triangles, bytes, download. Jan 2 2027. usage: node tests/cave-cost-below.cjs [-v]
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),zlib=require('zlib'),ts=require('typescript'),{loader}=require('../scripts/west/load.cjs'),V=process.argv.includes('-v'),say=(...a)=>V&&console.log(...a);
const L=loader({search:'?look=comic&lag_stadium2=1&shore=1&cave=1',cove:true}),C=L('lib/cave/cavePlan.ts').PLAN,W=L('lib/town/shoreWest/index.ts'),R=L('lib/cave/caveRock.ts'),Wet=L('lib/cave/caveWet.ts'),tr=L('lib/cave/caveTrail.ts'),{createWater}=(()=>{try{return L('lib/under/water.ts');}catch{return{};}})();
const shape=R.caveShape(C,W.clearRock),s=R.skinNow(shape),geo=R.rockMeshes(s,new (require('three')).MeshBasicMaterial());
const tri=geo.map(m=>m.geometry.index.count/3);say('faces',tri.join(' '));for(const t of tri)assert.ok(t<=5600,'a piece of '+t);
const most=Math.max(...Wet.SHOWS.map(l=>l.reduce((a,k)=>a+tri[k],0))),draws=Math.max(...Wet.SHOWS.map(l=>l.length))+2;say('most at once: draws',draws,'faces',most);assert.ok(draws<=12);/* lane C's animals, the surface, the diver and the floor share the other 14 */assert.ok(most<=24000);
let bytes=0;for(const m of geo){for(const k in m.geometry.attributes)bytes+=m.geometry.attributes[k].array.byteLength;bytes+=m.geometry.index.array.byteLength;}say('corners',(bytes/1e6).toFixed(2),'MB');assert.ok(bytes<2e6);assert.ok(tr.trailLights(C).length<400);
const size=f=>{const o=ts.transpileModule(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),{compilerOptions:{target:99,module:99,removeComments:true}}).outputText;return zlib.gzipSync(o).length;},kb=['caveRock','caveTrail','caveSea','caveRides','caveWet','caveDress','caveLight'].map(f=>size('lib/cave/'+f+'.ts')/1024);say('download',kb.map(v=>v.toFixed(1)).join(' + '),'KB (unminified)');assert.ok(kb.reduce((a,b)=>a+b,0)<40);
console.log('cave-cost-below: ok');

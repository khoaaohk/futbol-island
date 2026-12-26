#!/usr/bin/env node
// calm-start (Dec 26 2026): things that used to be made in the first pictures (or in the picture that first showed them) and now wait for a turn of lib/conductor.ts: the train passengers' poses, the deep-sea
// boats, the dive spots' shoals, the roof slopes, the beach finds. Each: nothing at once, made in its turn, at once when it is needed, there in the end, and never missing when the turns stop. usage: node tests/calm-late.cjs
'use strict';
const assert=require('node:assert/strict'),T=require('three'),fs=require('node:fs'),path=require('node:path');const {L,read}=require('./lib/tsLoad.cjs');
let n=0;const ok=async(name,f)=>{await f();n++;console.log('ok   '+name);};const soon=()=>new Promise(r=>setImmediate(r));
const hand=()=>{const asks=[];return {asks,turn:(name,o={})=>new Promise(go=>asks.push({name,o,go})),async give(ms=9){const a=asks.shift();a.go(ms);await soon();return a;}};};
const D=L('lib/graphics/divePreview.ts'),W=L('lib/graphics/waterSurface.ts'),B=L('lib/town/fishing/deepSeaBoat.ts');
let ended=false;process.on('exit',code=>{if(!ended&&!code){console.error('stopped before the last line: a promise nobody settles');process.exitCode=1;}});
(async()=>{
await ok('dive spots: a slot\'s shoal waits for its turn; in sight it asks for one at once, then fades in; a spot seen before is there at once',async()=>{
 const c=hand(),scene=new T.Scene(),spots=D.DIVE_SPOTS??L('lib/town/water/diveSpots.ts').DIVE_SPOTS,p=D.createDivePreview(scene,()=>4,undefined,undefined,c),U=W.WATER_UNIFORMS.uDiveSpots.value;
 const put=(i,s)=>U[i].set(s?s.x:0,s?s.z:0,s?s.r??8:0,s?1:0);const list=spots.slice(0,2);assert.ok(list.length===2);U.forEach((_,i)=>put(i,null));put(0,list[0]);
 const far=[list[0].x+600,list[0].z];p.update(.016,...far,0);assert.equal(p.stats.built,0);assert.equal(c.asks.length,1);assert.equal(c.asks[0].o.now(),0,'out of sight: it can wait');p.update(.016,...far,0);assert.equal(c.asks.length,1,'asked once');
 p.update(.016,list[0].x+60,list[0].z,0);assert.ok(c.asks[0].o.now()>0,'in sight: at once');assert.equal(p.stats.draws,0,'nothing half made is drawn');assert.equal(p.stats.clear[0],0,'the sea stays closed over it until then');
 await c.give();assert.equal(p.stats.built,1);for(let i=0;i<60;i++)p.update(.016,list[0].x+60,list[0].z,0);assert.equal(p.stats.draws,1);assert.ok(p.stats.clear[0]>.99);
 put(0,list[1]);p.update(.016,...far,0);assert.equal(c.asks.length,1);put(0,list[0]);p.update(.016,list[0].x+60,list[0].z,0);p.update(.1,list[0].x+60,list[0].z,0);assert.equal(p.stats.draws,1,'seen before: no turn needed');
 // the turns stop (the island before this one was let go): at once from here on
 await c.give(-1);put(0,list[1]);p.update(.016,list[1].x+60,list[1].z,0);p.update(.1,list[1].x+60,list[1].z,0);assert.equal(p.stats.draws,1);p.dispose();
 U.forEach((_,i)=>put(i,null));put(0,list[0]);const q=D.createDivePreview(new T.Scene(),()=>4);q.update(.016,...far,0);assert.equal(q.stats.built,1,'no turns given: at once, as before');q.dispose();U.forEach((_,i)=>put(i,null));});
await ok('deep-sea boats: the model is made ahead in a turn; near one that has none yet: at once; let go and come back: a turn again; the turns stop: at need; nothing is left behind',async()=>{
 const c=hand(),scene=new T.Scene(),cam=new T.PerspectiveCamera(),b=B.createDeepSeaBoat(scene,undefined,c),M=b.boat.mooring,at=d=>b.update({x:M.x+d,z:M.z,camera:cam,dt:.016,reduced:false});
 const k0=B.boatGeometryCount();assert.equal(c.asks.length,1);at(200);assert.equal(b.built,false);assert.equal(c.asks.length,1);await c.give();assert.equal(B.boatGeometryCount(),k0+1);at(200);assert.equal(b.built,true);
 at(400);assert.equal(b.built,false);assert.equal(B.boatGeometryCount(),k0);at(200);assert.equal(b.built,false);assert.equal(c.asks.length,1);at(120);assert.equal(b.built,true,'close: it does not wait');await c.give();at(400);
 at(200);await c.give(-1);at(200);assert.equal(b.built,true,'no more turns: at need');b.dispose();assert.equal(B.boatGeometryCount(),k0);
 const d=B.createDeepSeaBoat(scene,undefined,c);await c.give();assert.equal(B.boatGeometryCount(),k0+1);d.dispose();assert.equal(B.boatGeometryCount(),k0,'made ahead, never used');
 const e=B.createDeepSeaBoat(scene);e.update({x:M.x+200,z:M.z,camera:cam,dt:.016,reduced:false});assert.equal(e.built,true,'no turns given: as before');e.dispose();});
await ok('train passengers: on sight the riders wait for their poses, which come faster then; the ridden train has them at once; the turns stop: at once',async()=>{
 const real=L('lib/conductor.ts'),PX=L('lib/town/trainPassengers.ts'),was=real.conductor.turn,c=hand();real.conductor.turn=c.turn;
 try{const mk=()=>{const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.1,500),pax=PX.createTrainPassengers(scene,{away:()=>true}),states=[0,1,2].map(i=>({s:200+i*300,at:-1,next:1,t:60,doors:0,dwellLeft:0,v:10}));
   const run={states,carMatrixOf:(k,q,out)=>{out.identity();if(q%2)out.makeRotationY(Math.PI);out.setPosition(states[k].s,1,-q*12.4);return out;}};return {pax,look(x,ride=-1){cam.position.set(x,4,12);cam.lookAt(x,1,-6);cam.updateMatrixWorld();pax.update(run,60,cam,ride,0,false);return pax.shown;}};};
  const a=mk();assert.equal(c.asks.length,1);assert.equal(a.look(1000),0);assert.equal(c.asks[0].o.now(),0);assert.equal(a.look(200),0);assert.ok(c.asks[0].o.now()>0,'a train in sight');let k=0;while(c.asks.length&&k++<400)await c.give(1);assert.ok(k>3,'in '+k+' turns');assert.ok(a.look(200)>0);a.pax.dispose();
  const b=mk();assert.ok(b.look(200,0)>0,'the train I ride');await c.give(1);assert.equal(c.asks.length,0,'then nothing more is asked for');b.pax.dispose();
  const d=mk();await c.give(-1);assert.ok(d.look(200)>0,'no more turns: at first sight, as before');d.pax.dispose();
 }finally{real.conductor.turn=was;}});
await ok('trains are drawn once out of sight one part at a time, a few pictures each, and only parts that are not in sight; a train in view goes on',async()=>{
 const px=new Proxy(function(){},{get:(_,k)=>k===Symbol.toPrimitive?()=>0:k==='width'||k==='height'||k==='length'?8:px,set:()=>true,apply:()=>px});const had=globalThis.document;globalThis.document={createElement:()=>({width:0,height:0,style:{},getContext:()=>px})};
 const R=L('lib/town/trainRunning.ts'),S=L('lib/town/trainSchedule.ts'),TT=L('lib/town/trainTrack.ts');const mk=()=>{const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.1,900),run=R.createTrainRunning(scene);
  const parts=()=>{const l=[];scene.traverse(o=>{if(o.isMesh&&o.visible&&/^train-(a|b|c|d|glass|wraps|doors?)/.test(o.name)){let p=true;for(let q=o.parent;q;q=q.parent)if(!q.visible)p=false;if(p&&!(o.isInstancedMesh&&!o.count))l.push(o.name);}});return l;};
  return {scene,run,cam,parts,step(x,z,t){cam.position.set(x,6,z);cam.lookAt(x,2,z-10);cam.updateMatrixWorld(true);return run.update({dt:.016,camera:cam,player:{x,y:0,z},nowSec:t});}};};
 const a=mk(),t0=1765500000;a.step(9000,9000,t0);assert.deepEqual(a.parts(),[],'far away: none in sight');a.run.prime(true);const seen=new Map();let pics=0;for(let i=0;i<60;i++){a.step(9000,9000,t0+i*.016);const l=a.parts();assert.ok(l.length<=1,'one part a picture: '+l);if(l.length){pics++;seen.set(l[0],(seen.get(l[0])??0)+1);}}
 assert.ok(seen.size>=S.TRAIN_COUNT+2,'each part once: '+[...seen.keys()]);for(const [k,v] of seen)assert.ok(v>=2&&v<=6,k+' '+v);assert.deepEqual(a.parts(),[],'and hidden again');
 const b=mk();b.step(9000,9000,t0);b.run.prime();b.step(9000,9000,t0);assert.ok(b.parts().length>=S.TRAIN_COUNT,'&lag_calm=0: all in one picture, as before');b.step(9000,9000,t0);assert.deepEqual(b.parts(),[]);
 const c=mk(),w=S.trainAt(0,t0),q=TT.trackAt(w.s-12);{c.step(q.x,q.z+14,t0);const n=c.parts().filter(x=>/^train-[a-d]$/.test(x));assert.ok(n.length,'a train in view');const mesh=x=>{let m=null;c.scene.traverse(o=>{if(o.name===x)m=o;});return m;},wraps=mesh('train-wraps').visible,low=()=>{const m=mesh(n[0]),y=Math.min(...Array.from({length:m.count},(_,k)=>m.instanceMatrix.array[k*16+13])),w=mesh('train-wraps').geometry.attributes.position.array;let v=0;if(wraps)for(let k=1;k<w.length;k+=3)v=Math.min(v,w[k]);return Math.min(y,v);};
  assert.ok(wraps,'with its pictures');c.run.prime(true);for(let i=0;i<30;i++){c.step(q.x,q.z+14,t0);assert.ok(c.parts().includes(n[0])&&low()>-100,'the train in view stays where it is, picture '+i);}}
 if(had===undefined)delete globalThis.document;else globalThis.document=had;});
await ok('beach finds: no spot checks in the first seconds, all of them after',async()=>{const s=read('lib/graphics/beachFinds.ts');assert.ok(s.includes('if(d<NEAR_BUILD&&!ports.quiet?.()){step(isle);work=true;}'));assert.ok(read('components/Town.tsx').includes('createBeachFinds(scene,{quiet:()=>conductor.on&&conductor.quiet,'));});
ended=true;console.log('calm-late: '+n+' passed');
})().catch(e=>{console.error(e);process.exit(1);});

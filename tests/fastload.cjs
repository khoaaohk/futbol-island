#!/usr/bin/env node
// fastload-1 (Dec 1 2026): (1) lib/fastload.ts switches: every lever off unless pre-built (title: wanted; others: packs path), `&fl_<x>=0`
// turns one off; fl:all fires once after arm when every deferred piece is done. (2) lib/graphics/linkGate.ts `split`: the spawn view's
// programs first (pendingView), the rest after frame 0 through step(true), still one link in flight at a time; without split the gate
// is exactly the old one (same order, pendingView == pending).
// usage: node tests/fastload.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(file,stubs={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:id in stubs?stubs[id]:req(id));return m.exports;}

// ── 1. switches ──
function fl(search,wanted,packs){globalThis.location={search};return tsLoad('lib/fastload.ts',{'./prebuiltPath':{prebuiltWanted:()=>wanted,prebuiltPathPacks:()=>packs}});}
{let m=fl('',false,false);for(const k of ['title','links','npcs','shore','order'])assert.equal(m.flOn(k),false,'off without pre-built: '+k);
 m=fl('?prebuilt=1',true,false);assert.equal(m.flOn('title'),true);assert.equal(m.flOn('links'),false,'links waits for the packs path');
 m=fl('?prebuilt=1',true,true);for(const k of ['title','links','npcs'])assert.equal(m.flOn(k),true,k);
 m=fl('?prebuilt=1&fl_links=0&fl_title=0',true,true);assert.equal(m.flOn('links'),false);assert.equal(m.flOn('title'),false);assert.equal(m.flOn('npcs'),true);
 const out=[];const a=m.flDefer(),b=m.flDefer();m.flArm(s=>out.push(s));assert.equal(out.length,0);a();a();assert.equal(out.length,0,'done twice counts once');b();
 assert.equal(out.length,1);assert.match(out[0],/^fl:all \d+$/);m.flDefer()();assert.equal(out.length,1,'fires once');
 const n=fl('',true,true);const o2=[];n.flArm(s=>o2.push(s));assert.equal(o2.length,1,'nothing deferred: fires at arm');}

// ── 2. link gate split ──
async function gate(split){
 globalThis.location={search:'?prebuilt=1'};const {createLinkGate}=tsLoad('lib/graphics/linkGate.ts');
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.1,500);cam.position.set(0,2,0);cam.lookAt(0,2,-10);cam.updateMatrixWorld();cam.updateProjectionMatrix();
 // 10 in front (in view), 6 behind the camera within NEAR_M (not in view); each its own program
 const add=(i,z)=>{const mat=new T.MeshBasicMaterial();mat.userData.prog=i;const me=new T.Mesh(new T.BoxGeometry(1,1,1),mat);me.position.set(0,1,z);scene.add(me);};
 for(let i=0;i<10;i++)add(i,-5-i*3);for(let i=0;i<6;i++)add(10+i,4+i*2);
 const programs=[],have=new Set();let inFlight=0,maxInFlight=0;const order=[];
 const compile=h=>{for(const o of h.children){const p=o.material.userData.prog;if(!have.has(p)){have.add(p);programs.push(p);order.push(p);}}};
 const renderer={info:{programs},compile,compileAsync(h){compile(h);inFlight++;maxInFlight=Math.max(maxInFlight,inFlight);return new Promise(r=>setTimeout(()=>{inFlight--;r();},1));}};
 const g=createLinkGate(renderer,scene,cam,{x:0,z:0},{beacon:()=>{},gap:fn=>{const t=setTimeout(fn,1);return()=>clearTimeout(t);},split});
 let f=0;while((split?g.pendingView():g.pending())&&f<5000){g.step();f++;await new Promise(r=>setTimeout(r,0));}
 const atFrame0=programs.length;
 let late=0;while(g.pending()&&late<5000){g.step(true);late++;await new Promise(r=>setTimeout(r,0));}
 return {atFrame0,total:programs.length,order,view:g.stats.view,maxInFlight,items:g.stats.items};
}
(async()=>{
 const on=await gate(true),off=await gate(false);
 assert.equal(on.items,16);assert.equal(off.items,16);
 assert.equal(on.view,10,'10 items in the spawn view');assert.equal(on.atFrame0,10,'frame 0 waits only for the view');
 assert.deepEqual(on.order.slice(0,10).sort((a,b)=>a-b),[0,1,2,3,4,5,6,7,8,9],'view programs first');
 assert.equal(on.total,16,'the rest link after frame 0');assert.equal(on.maxInFlight,1,'one link at a time');
 assert.equal(off.atFrame0,16,'without split: everything before frame 0 (as before)');assert.equal(off.view,16);
 assert.deepEqual(off.order.slice(0,3),[10,0,11],'without split: nearest first, as before');
 console.log('fastload: ok',JSON.stringify({on:{f0:on.atFrame0,total:on.total},off:{f0:off.atFrame0}}));
})().catch(e=>{console.error(e);process.exit(1);});

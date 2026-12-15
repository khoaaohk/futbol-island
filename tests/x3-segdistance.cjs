#!/usr/bin/env node
// X3-load N3 (Dec 15 2026): westParkLayout.segDistance (indexed, exact pruning) must return BIT-IDENTICAL results to the old plain loop
// on every real call the island build makes (switch ON and OFF, Node build via scripts/island-world-load.cjs), plus a dense grid round
// every polyline it was asked about; onWalkPath's segNear early-out must give the same yes / no as `oldSegDistance < lim`; and the
// indexed version must be >= 5x faster than the old loop on the ON build's real calls (medians of 3 alternated replays).
// Usage: node tests/x3-segdistance.cjs
const assert=require('node:assert/strict'),path=require('path'),fs=require('fs');
const base=path.resolve(__dirname,'..');const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).slice(0,1500));}};
/** The pre-X3 function, verbatim (46485985b lib/town/westParkLayout.ts:201). */
const oldSeg=(x,z,pts)=>{let best=Infinity;for(let i=0;i<pts.length-1;i++){const [ax,az]=pts[i],[bx,bz]=pts[i+1],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(x-ax-t*dx,z-az-t*dz));}return best;};
const rel='lib/town/westParkLayout.ts';let src=fs.readFileSync(path.join(base,rel),'utf8');
assert.ok(src.includes('export const segDistance=(')&&src.includes('const segNear=('),'westParkLayout.ts: segDistance / segNear not found');
src=src.replace('export const segDistance=(','const segDistanceX3=(').replace('const segNear=(','const segNearX3=(')+`
export const segDistance=(x:number,z:number,pts:readonly P[])=>{const r=segDistanceX3(x,z,pts);(performance as any).__x3.seg.push([x,z,pts,r]);return r;};
const segNear=(x:number,z:number,pts:readonly P[],lim:number)=>{const r=segNearX3(x,z,pts,lim);(performance as any).__x3.near.push([x,z,pts,lim,r]);return r;};
export const __x3fast=segDistanceX3,__x3near=segNearX3;`;
async function capture(search){const rec={seg:[],near:[]};performance.__x3=rec;const r=await loadIslandWorld(base,{search,sources:{[rel]:src}});
 const M=r.L(rel);performance.__x3={seg:[],near:[]};return {rec,fast:M.__x3fast,near:M.__x3near};}
const same=(a,b)=>Object.is(a,b);
(async()=>{
 const runs={};
 for(const [name,search] of [['ON','?lag_stadium2=1'],['OFF','']]){const c=runs[name]=await capture(search);
  await ok(`${name}: ${c.rec.seg.length} real segDistance calls bit-identical (as returned during the build and replayed indexed)`,()=>{
   assert.ok(c.rec.seg.length>1000,'too few calls recorded: '+c.rec.seg.length);let bad=0,ex='';
   for(const [x,z,p,r] of c.rec.seg){const o=oldSeg(x,z,p);if(!same(o,r)||!same(o,c.fast(x,z,p))){if(!bad)ex=`(${x},${z}) n=${p.length}: old ${o} build ${r} replay ${c.fast(x,z,p)}`;bad++;}}
   assert.equal(bad,0,bad+' differ, e.g. '+ex);});
  await ok(`${name}: ${c.rec.near.length} onWalkPath segNear answers = old segDistance < lim`,()=>{let bad=0,ex='';
   for(const [x,z,p,lim,r] of c.rec.near){const o=oldSeg(x,z,p)<lim;if(o!==r||o!==c.near(x,z,p,lim)){if(!bad)ex=`(${x},${z}) lim ${lim}`;bad++;}}assert.equal(bad,0,bad+' differ, e.g. '+ex);});
  await ok(`${name}: dense grid (0.37 m, every polyline's box + 30 m) bit-identical`,()=>{const lines=[...new Set([...c.rec.seg.map(r=>r[2]),...c.rec.near.map(r=>r[2])])];let n=0,bad=0,ex='';
   for(const p of lines){c.fast(0,0,p);c.fast(0,0,p);let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const [x,z] of p){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
    const step=Math.max(.37,Math.max(x1-x0,z1-z0)/400);for(let x=x0-30;x<=x1+30;x+=step)for(let z=z0-30;z<=z1+30;z+=step){n++;const o=oldSeg(x,z,p),f=c.fast(x,z,p);if(!same(o,f)){if(!bad)ex=`(${x},${z}) old ${o} new ${f}`;bad++;}
     for(const lim of [.5,1.3,2.2,4]){if((o<lim)!==c.near(x,z,p,lim)){if(!bad)ex=`near (${x},${z}) lim ${lim}`;bad++;}}}}
   console.log(`     ${lines.length} polylines, ${n} grid points`);assert.equal(bad,0,bad+' differ, e.g. '+ex);});
 }
 /* The timing runs the new block compiled in THIS realm: the world's modules run in a vm context whose Math calls cross realms (not
  * inlined), which would slow the new code ~25x against an old loop compiled here. Same text as the module (between the X3 markers). */
 const ts=require(path.join(base,'node_modules/typescript')),full=fs.readFileSync(path.join(base,rel),'utf8'),blk=full.slice(full.indexOf('/* X3-load (N3'),full.indexOf('/** segDistance(x,z,pts)<lim'));
 const here=new Function(ts.transpileModule('type P=readonly [number,number];'+blk.replace('export const segDistance','const segDistance')+';return segDistance;',{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText)();
 await ok('ON: indexed segDistance >= 5x faster than the old loop on the real calls (same realm, medians of 3 alternated replays)',()=>{const c={fast:here},calls=runs.ON.rec.seg;
  for(const [x,z,p,r] of calls)assert.ok(Object.is(here(x,z,p),r),'same-realm build differs at ('+x+','+z+')');
  const time=f=>{const t=performance.now();let s=0;for(const [x,z,p] of calls)s+=f(x,z,p);return [performance.now()-t,s];};
  for(let i=0;i<2;i++){time(oldSeg);time(c.fast);}const to=[],tn=[];for(let i=0;i<3;i++){to.push(time(oldSeg)[0]);tn.push(time(c.fast)[0]);}
  const med=a=>a.slice().sort((a,b)=>a-b)[1],o=med(to),n=med(tn);console.log(`     ${calls.length} calls: old ${o.toFixed(1)} ms, indexed ${n.toFixed(1)} ms (x${(o/n).toFixed(1)})`);
  assert.ok(o/n>=5,`only x${(o/n).toFixed(2)} faster`);});
 console.log(failed?`${failed} FAILED`:'all ok');process.exit(failed?1:0);
})();

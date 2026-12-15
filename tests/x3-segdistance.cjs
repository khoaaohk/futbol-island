#!/usr/bin/env node
// X3-load N3 (Dec 15 2026): westParkLayout.segDistance hands over to the land chunk's box-tree version (lib/town/segDistanceTree.ts
// s2SegDist) when the switch is on. It must return BIT-IDENTICAL results to the old plain loop on every real call the island build
// makes (switch ON and OFF, Node build via scripts/island-world-load.cjs) and on a dense grid round every polyline it was asked about,
// and be >= 5x faster than the old loop on the ON build's real calls (same realm, medians of 3 alternated replays).
// Usage: node tests/x3-segdistance.cjs
const assert=require('node:assert/strict'),path=require('path'),fs=require('fs');
const base=path.resolve(__dirname,'..');const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));
const ts=require(path.join(base,'node_modules/typescript'));
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).slice(0,1500));}};
/** The pre-X3 function, verbatim (46485985b lib/town/westParkLayout.ts:201). */
const oldSeg=(x,z,pts)=>{let best=Infinity;for(let i=0;i<pts.length-1;i++){const [ax,az]=pts[i],[bx,bz]=pts[i+1],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(x-ax-t*dx,z-az-t*dz));}return best;};
const rel='lib/town/westParkLayout.ts';let src=fs.readFileSync(path.join(base,rel),'utf8');const head='export const segDistance:';
assert.ok(src.includes(head),'westParkLayout.ts: '+head+' not found');
src=src.replace(head,'const segDistanceX3:')+`
export const segDistance=(x:number,z:number,pts:readonly P[])=>{const r=segDistanceX3(x,z,pts);(performance as any).__x3.push([x,z,pts,r]);return r;};
export const __x3impl=segDistanceX3;`;
/* The new tree compiled in THIS realm (the world's modules run in a vm context whose Math calls cross realms and are not inlined: timing
   them against a loop compiled here would be unfair). */
const tree=new Function('const exports={};'+ts.transpileModule(fs.readFileSync(path.join(base,'lib/town/segDistanceTree.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText+';return exports.s2SegDist;')();
async function capture(search){const rec=[];performance.__x3=rec;const r=await loadIslandWorld(base,{search,sources:{[rel]:src}});performance.__x3=[];return {rec,impl:r.L(rel).__x3impl,land:r.L('lib/town/stadium2Land.ts')};}
(async()=>{
 const runs={};
 for(const [name,search] of [['ON','?lag_stadium2=1'],['OFF','']]){const c=runs[name]=await capture(search);
  await ok(`${name}: segDistance is ${name==='ON'?'the land chunk\'s s2SegDist':'the plain loop'}`,()=>{if(name==='ON')assert.equal(c.impl,c.land.s2SegDist);else assert.notEqual(c.impl,c.land.s2SegDist);});
  await ok(`${name}: ${c.rec.length} real segDistance calls bit-identical (as returned during the build, replayed, and by the same-realm tree)`,()=>{
   assert.ok(c.rec.length>1000,'too few calls recorded: '+c.rec.length);let bad=0,ex='';
   for(const [x,z,p,r] of c.rec){const o=oldSeg(x,z,p);if(!Object.is(o,r)||!Object.is(o,c.impl(x,z,p))||!Object.is(o,tree(x,z,p))){if(!bad)ex=`(${x},${z}) n=${p.length}: old ${o} build ${r}`;bad++;}}
   assert.equal(bad,0,bad+' differ, e.g. '+ex);});
  await ok(`${name}: dense grid (0.37 m, every polyline's box + 30 m) bit-identical`,()=>{const lines=[...new Set(c.rec.map(r=>r[2]))];let n=0,bad=0,ex='';
   for(const p of lines){let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const [x,z] of p){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
    const step=Math.max(.37,Math.max(x1-x0,z1-z0)/400);for(let x=x0-30;x<=x1+30;x+=step)for(let z=z0-30;z<=z1+30;z+=step){n++;const o=oldSeg(x,z,p),f=tree(x,z,p);if(!Object.is(o,f)){if(!bad)ex=`(${x},${z}) old ${o} new ${f}`;bad++;}}}
   console.log(`     ${lines.length} polylines, ${n} grid points`);assert.equal(bad,0,bad+' differ, e.g. '+ex);});
 }
 await ok('edge cases: empty, one point, two points, repeated points',()=>{for(const p of [[],[[1,2]],[[0,0],[3,4]],[[0,0],[0,0],[0,0],[5,5],[5,5],[1,1],[1,1],[2,9]]])for(const [x,z] of [[0,0],[10,-3],[2.5,2.5],[1e5,-1e5]])assert.ok(Object.is(oldSeg(x,z,p),tree(x,z,p)),JSON.stringify([p,x,z]));});
 await ok('ON: the tree >= 5x faster than the old loop on the real calls (same realm, medians of 3 alternated replays)',()=>{const calls=runs.ON.rec;
  const time=f=>{const t=performance.now();let s=0;for(const [x,z,p] of calls)s+=f(x,z,p);return performance.now()-t;};
  for(let i=0;i<2;i++){time(oldSeg);time(tree);}const to=[],tn=[];for(let i=0;i<3;i++){to.push(time(oldSeg));tn.push(time(tree));}
  const med=a=>a.slice().sort((a,b)=>a-b)[1],o=med(to),n=med(tn);console.log(`     ${calls.length} calls: old ${o.toFixed(1)} ms, tree ${n.toFixed(1)} ms (x${(o/n).toFixed(1)})`);
  assert.ok(o/n>=5,`only x${(o/n).toFixed(2)} faster`);});
 console.log(failed?`${failed} FAILED`:'all ok');process.exit(failed?1:0);
})();

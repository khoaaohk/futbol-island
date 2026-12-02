#!/usr/bin/env node
// lag_npc (Dec 2 2026, LAG-JS-DEC2): advanceNpcRoutines(..., lean=true) must make exactly the same decisions as the old O(n^2) path.
// Fixed seeds, crowds of 6-140 townsfolk (workers, route walkers, free walkers), visitors / stuns / frozen ids toggled over time,
// 1 500 steps each: every actor's position and routine are compared after EVERY step (bit-equal). Run: node tests/npc-lean.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'..','lib/town/npcBehavior.ts'),'utf8');
const mod={exports:{}};vm.runInNewContext(ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports:mod.exports,module:mod,Math,Map,Object,Set});
const {createNpcRoutine,advanceNpcRoutines}=mod.exports;
const rng=seed=>{let s=seed>>>0;return ()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};};
function crowd(seed,n,size){const r=rng(seed),actors=[];
 for(let i=0;i<n;i++){const x=(r()-.5)*size,z=(r()-.5)*size,y=r()<.15?Math.round(r()*3)*.1:0,worker=r()<.25,route=[];const k=r()<.5?2+Math.floor(r()*4):1;
  for(let j=0;j<k;j++)route.push({x:x+(r()-.5)*12,y,z:z+(r()-.5)*12,pause:r()<.5?r()*3:undefined});
  const a={id:'npc-'+String(Math.floor(r()*1e6)).padStart(6,'0')+'-'+i,position:{x,y,z},home:{x:x+(r()-.5)*2,z:z+(r()-.5)*2},worker,route,routine:createNpcRoutine(i,worker,{x,y,z}),near:false,stunned:false};
  if(r()<.3)a.routeTravel=(p,q)=>Math.floor(q.x*3+q.z*5)%11!==0; // deterministic per position
  a.routine.socialCooldown=r()<.6?0:a.routine.socialCooldown;actors.push(a);}
 return actors;}
const clone=list=>list.map(a=>({...a,position:{...a.position},home:{...a.home},route:a.route.map(p=>({...p})),routine:{...a.routine,target:{...a.routine.target}}}));
const snap=list=>JSON.stringify(list.map(a=>[a.position.x,a.position.y,a.position.z,a.routine]));
const canTravel=(p,q)=>Math.floor(q.x*7-q.z*3)%13!==0&&Math.abs(q.x)<200;
let cases=0,steps=0,socials=0,blocks=0;
for(const [seed,n,size] of [[1,6,10],[2,24,30],[3,60,40],[4,90,60],[5,140,70],[6,40,12],[7,120,25],[20261202,80,50]]){
 const A=crowd(seed,n,size),B=clone(A),r=rng(seed*7+1);
 for(let step=0;step<1500;step++){
  // the same visitor / stun / frozen changes on both copies
  if(step%37===0){const i=Math.floor(r()*n);A[i].near=B[i].near=!A[i].near;}
  if(step%53===0){const i=Math.floor(r()*n);A[i].stunned=B[i].stunned=!A[i].stunned;}
  const frozen=new Set();if(step%5===0)for(let j=0;j<3;j++)frozen.add(A[Math.floor(r()*n)].id);
  const dt=step%97===0?0:step%11===0?.2:.033+r()*.04;
  advanceNpcRoutines(A,dt,canTravel,frozen,false);advanceNpcRoutines(B,dt,canTravel,new Set(frozen),true);
  const sa=snap(A),sb=snap(B);if(sa!==sb){const i=A.findIndex((a,k)=>JSON.stringify([a.position,a.routine])!==JSON.stringify([B[k].position,B[k].routine]));assert.fail(`seed ${seed} step ${step}: actor ${i} differs\n off  ${JSON.stringify([A[i].position,A[i].routine])}\n lean ${JSON.stringify([B[i].position,B[i].routine])}`);}
  steps++;socials+=A.filter(a=>a.routine.mode==='social').length;blocks+=A.filter(a=>a.routine.mode==='approach').length;
 }
 cases++;
}
assert(socials>1000&&blocks>1000,'the scenarios exercise conversations ('+socials+' social, '+blocks+' approach actor-steps)');
console.log(`npc-lean: ${cases} crowds, ${steps} steps, lean === off after every step (${socials} social / ${blocks} approach actor-steps).`);

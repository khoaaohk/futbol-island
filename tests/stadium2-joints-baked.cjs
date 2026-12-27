#!/usr/bin/env node
// calm-start (Dec 26 2026): the plaza's joints come from a table in the browser (lib/town/stadium2/plazaJoints.ts); it must be exactly what the plan gives today, and the bowl's build must use it.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),ROOT=path.resolve(__dirname,'..');
const {createLoader}=require('./summit-harness.cjs'),G=require('../scripts/gen-plaza-joints.cjs');
const load=createLoader(),J=G.joints(),T=load('lib/town/stadium2/plazaJoints.ts').PLAZA_JOINTS;
assert.ok(J.length>60,'the plan has its joints');assert.equal(T.length,J.length*4);
J.forEach((r,i)=>['x0','x1','z0','z1'].forEach((k,n)=>assert.equal(T[i*4+n],r[k],`joint ${i} ${k}: the plan changed, run node scripts/gen-plaza-joints.cjs`)));
assert.equal(fs.readFileSync(G.FILE,'utf8'),G.text(),'the file is the script\'s own');
// a fresh page: the table is there before the first step, and the generator then has nothing left to compute
const fresh=createLoader()('lib/town/stadium2/landscape.ts');fresh.s2PlazaJointsFrom(T);const g=fresh.s2PlazaJoints__steps(),r=g.next();assert.equal(r.done,true,'no step left');assert.deepEqual(JSON.parse(JSON.stringify(r.value)),JSON.parse(JSON.stringify(J)));
// a plan that was already computed wins over the table (Node, the bakes)
const c=createLoader()('lib/town/stadium2/landscape.ts'),own=c.s2PlazaJoints();c.s2PlazaJointsFrom([0,1,2,3]);assert.ok(c.s2PlazaJoints()===own);
assert.match(fs.readFileSync(path.join(ROOT,'lib/town/stadium2/mount.ts'),'utf8'),/s2PlazaJointsFrom\(PLAZA_JOINTS\)/,'the browser\'s build takes the table');
// The plan of the page players get: the whole island world with the big stadium on (the first table was made without its land: 95 joints instead of 79).
(async()=>{const {loadIslandWorld}=require('../scripts/island-world-load.cjs'),W=await loadIslandWorld(ROOT,{search:'?look=comic&lag_stadium2=1'}),P=JSON.parse(JSON.stringify(W.L('lib/town/stadium2/landscape.ts').s2PlazaJoints()));
 assert.equal(P.length*4,T.length,'the island with the stadium has '+P.length+' joints, the table '+T.length/4);P.forEach((r,i)=>['x0','x1','z0','z1'].forEach((k,n)=>assert.equal(T[i*4+n],r[k],`joint ${i} ${k} differs from the real island's`)));
 console.log('stadium2-joints-baked: ok');process.exit(0);})().catch(e=>{console.error(e);process.exit(1);});

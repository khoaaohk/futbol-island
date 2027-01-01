#!/usr/bin/env node
// The cove's wave (?cove=1, lib/town/shoreHills/coveWave.ts) lays down only what is in the picture. It was 37,408 triangles whenever a corner of the bay was in view (audit, Dec 30 2026).
//  1. phone views from the beach, the hill, the air: under 11,000 triangles, 3,500 on average with four waves under way; none with the back to the sea; none with no wave under way
//  2. near the eye the whole outline and every metre of coast, far off every second metre; pieces join without a gap
//  3. today's sheet beside the cove: seen only where it is
// usage: node tests/cove-wave.cjs [-v]
const assert=require('node:assert/strict'),{createLoader}=require('./summit-harness.cjs'),T=require('three'),load=createLoader();load('lib/town/shoreHills/island.ts');
const C=load('lib/town/shoreHills/index.ts'),{coveWave}=load('lib/town/shoreHills/coveWave.ts'),S=12;
// columns every metre, 5 m off the cove's shore line
const L=C.coveShore(),P=[];let left=0;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],l=Math.hypot(b.x-a.x,b.z-a.z);for(;left<l;left++)P.push([a.x+(b.x-a.x)*left/l,a.z+(b.z-a.z)*left/l]);left-=l;}
const n=P.length,data=new Float32Array(n*S),join=new Uint8Array(n);P.forEach(([x,z],i)=>{const a=P[Math.max(0,i-3)],b=P[Math.min(n-1,i+3)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let u=-(b[1]-a[1])/l,v=(b[0]-a[0])/l;if(C.newLandDistance(x+u*8,z+v*8)<4||load('lib/town/elevation.ts').insidePolygon(load('lib/town/shoreline.ts').ISLAND_SHORE,x+u*8,z+v*8)){u=-u;v=-v;}data.set([x,z,x+u*5,z+v*5,x+u*15,z+v*15,1,i,-.4,-.4,-.4,-.4],i*S);join[i]=i<n-1?1:0;});
const A=Array.from({length:6},()=>new T.Vector4()),water={uWaterDetail:{value:1},uIsleTex:{value:null},uIsleBox:{value:null},uWaterTime:{value:0}},cols={data:data.slice(),join,n};
const w=coveWave({T,PEAK_GLSL:'',CREST_LAG:'',FRONTS:4,LACE_M:3.2,keep(){}},{water,sea:{uSeaA:{value:A}},surf:{uSf:{value:null}},foam:{value:null}},cols,S);assert.ok(w&&w.columns>200,'columns '+w?.columns);
const cam=new T.PerspectiveCamera(63,393/760,.1,500),geo=w.mesh.geometry,see=(p,q)=>{cam.position.set(...p);cam.lookAt(...q);cam.updateMatrixWorld();for(let i=0;i<3;i++)w.mesh.onBeforeRender(null,null,cam);return geo.instanceCount*geo.index.count/3;};
assert.equal(see([-20,2.4,117],[-20,0,140]),0,'no wave under way: nothing is laid down');
A[0].set(4,.7,0,1);A[2].set(-2,.8,1,2);A[3].set(-8,.6,0,3);A[5].set(-14.5,.8,1,4);let most=0,sum=0,k=0;
for(const [x,y,z] of [[-14,2.4,117],[-60,2.4,112],[8,2.4,131],[17,2.4,166],[-10,2.6,214],[-24,11.7,220],[-20,1,150],[-60,8,175],[10,14,95],[-30,30,80],[-90,2.5,118]])for(let a=0;a<16;a++){const t=see([x,y,z],[x+20*Math.cos(a*Math.PI/8),y-1.5,z+20*Math.sin(a*Math.PI/8)]);most=Math.max(most,t);sum+=t;k++;}
assert.ok(most<11000&&sum/k<3500,`the wave: ${most} triangles at most, ${Math.round(sum/k)} on average`);assert.equal(see([-20,2.4,95],[-20,2,70]),0,'with the back to the sea');
// 2
const near=see([-20,2.4,117],[-20,0,140]);assert.ok(near>800,'the beach has a wave: '+near);const b=geo.attributes.aBit.array,by=new Map();for(let i=0;i<geo.instanceCount;i++){const [c,e,f,part]=b.subarray(i*4,i*4+4);assert.ok(e-c===(part===2?2:1)||part===2&&e-c===1);assert.ok([0,2,3,5].includes(f));const o=by.get(f+','+c)??[];o.push(part);by.set(f+','+c,o);}
let whole=0,far=0;for(const p of by.values()){if(p[0]===2){assert.equal(p.length,1);far++;}else{assert.deepEqual(p,[0,1],'both halves of the outline');whole++;}}assert.ok(whole>20&&far>4,whole+' '+far);
// 3
const today=new Float32Array(48);today.set([-140,140,-138,145,-134,155,1],0);today.set([-141,140,-139,145,-135,155,1],12);cam.position.set(-100,3,120);cam.lookAt(-140,0,145);cam.updateMatrixWorld();assert.ok(w.sees(cam,today,1));cam.lookAt(0,0,145);cam.updateMatrixWorld();assert.ok(!w.sees(cam,today,1));w.dispose();
console.log(`cove-wave: ok, ${w.columns} columns, ${most} triangles at most, ${Math.round(sum/k)} on average in ${k} views`);

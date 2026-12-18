// RAMP-1 (Dec 18 2026): rampSurface's off-ramp reject (lib/town/rideRamps.ts) must give bit-identical heights to the old full scan.
// The old implementation is kept here as the reference; 200 k random points + points on / just inside / just outside every edge and corner + the reject ring.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path');const cache=new Map();function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,Math,require:id=>id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):require(id)});cache.set(file,m.exports);return m.exports;}
const {rampSurface}=load('lib/town/rideRamps.ts');
// Reference: af402486e rampLocal + rampSurface, verbatim.
function rampLocalOld(r,p){const dx=p.x-r.x,dz=p.z-r.z;return {side:dx*Math.cos(r.yaw)-dz*Math.sin(r.yaw),along:dx*Math.sin(r.yaw)+dz*Math.cos(r.yaw)};}
function rampSurfaceOld(ramps,x,z){for(const r of ramps){const p=rampLocalOld(r,{x,z});if(Math.abs(p.side)<=r.width/2&&p.along>=0&&p.along<=r.length)return (r.base??0)+p.along/r.length*r.height;}return 0;}
let seed=12345;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
// The live shapes (planRideRamps: 3.4 × 6 × 1.35 at yaw 0 / π / ±π/2; planRoofRamps: 4 × 3 roof jumps with a base, the 4 × 8 landing at yaw + π) + random ones.
const ramps=[{x:95,z:-35,yaw:0,width:3.4,length:6,height:1.35},{x:190,z:135,yaw:Math.PI,width:3.4,length:6,height:1.35},{x:110,z:-212,yaw:Math.PI/2,width:3.4,length:6,height:1.35},{x:60,z:20,yaw:-Math.PI/2,width:3.4,length:6,height:1.35},
 {x:40,z:12.7,yaw:Math.PI/2,width:4,length:3,height:1.1,base:7.5},{x:52,z:12.7,yaw:Math.PI/2,width:4,length:3,height:1.4,base:8,cannon:true},{x:64,z:12.7,yaw:Math.PI/2+Math.PI,width:4,length:8,height:3,landingOnly:true}];
for(let i=0;i<12;i++)ramps.push({x:rnd()*400-200,z:rnd()*400-200,yaw:rnd()*Math.PI*4-Math.PI*2,width:.5+rnd()*6,length:.5+rnd()*12,height:rnd()*3,base:rnd()<.5?rnd()*10:undefined});
let n=0;const check=(x,z)=>{n++;const a=rampSurfaceOld(ramps,x,z),b=rampSurface(ramps,x,z);if(!Object.is(a,b))assert.fail(`differs at (${x}, ${z}): old ${a} new ${b}`);for(const r of ramps){const a1=rampSurfaceOld([r],x,z),b1=rampSurface([r],x,z);if(!Object.is(a1,b1))assert.fail(`ramp alone differs at (${x}, ${z})`);}};
for(let i=0;i<200000;i++)check(rnd()*500-250,rnd()*500-250);
const eps=[0,1e-15,-1e-15,1e-12,-1e-12,1e-9,-1e-9,1e-6,-1e-6,1e-3,-1e-3,.05,-.05];
for(const r of ramps){const c=Math.cos(r.yaw),s=Math.sin(r.yaw),at=(side,along)=>[r.x+side*c+along*s,r.z-side*s+along*c];
 for(const side of [-r.width/2,0,r.width/2])for(let k=0;k<=24;k++){const along=r.length*k/24;for(const e of eps)for(const f of eps){const [x,z]=at(side+e,along+f);check(x,z);check(x*(1+Number.EPSILON),z);check(x,z*(1-Number.EPSILON));}}
 for(let k=0;k<=24;k++){const side=-r.width/2+r.width*k/24;for(const along of [0,r.length])for(const e of eps)for(const f of eps){const [x,z]=at(side+e,along+f);check(x,z);}}
 for(let k=0;k<720;k++){const t=k/720*Math.PI*2;for(const d of [r.width+2*r.length,(r.width+2*r.length)/Math.SQRT2,r.width+r.length,Math.hypot(r.length,r.width/2)])for(const e of eps)check(r.x+Math.cos(t)*(d+e),r.z+Math.sin(t)*(d+e));}}
for(const [x,z] of [[NaN,0],[0,NaN],[Infinity,0],[-Infinity,5],[95,Infinity],[NaN,NaN],[-0,-0],[1e300,-1e300]])check(x,z);
console.log('ramp-surface-equal ok:',n,'points,',ramps.length,'ramps, bit-identical');

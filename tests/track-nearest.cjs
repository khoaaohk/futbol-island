#!/usr/bin/env node
// prebuilt-5 (Dec 1 2026): trackNearest (the pruned search) returns exactly what trackNearestRef (the old loop) returns: every field,
// bit for bit, over a dense grid round the whole line (both sides, every reach / from / to the builders use) plus random points.
// usage: node tests/track-nearest.cjs
const assert=require('node:assert/strict'),path=require('node:path');
const {sandbox}=require(path.resolve(__dirname,'../scripts/bake-island-data.cjs'));
(async()=>{
 const load=await sandbox('?look=comic');const TT=load('lib/town/trainTrack.ts');const {TRACK,trackNearest,trackNearestRef,SUMMIT_TRACK}=TT;
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;for(let i=0;i<TRACK.n;i++){minX=Math.min(minX,TRACK.x[i]);maxX=Math.max(maxX,TRACK.x[i]);minZ=Math.min(minZ,TRACK.z[i]);maxZ=Math.max(maxZ,TRACK.z[i]);}
 const ranges=[[16,0,TRACK.length],[36,SUMMIT_TRACK.landWest,SUMMIT_TRACK.landEast],[12,0,TRACK.length],[4,0,TRACK.length],[32,0,TRACK.length],[50,0,TRACK.length],[2.5,100,900]];
 let n=0,hits=0,seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
 const same=(x,z,[reach,from,to])=>{const a=trackNearest(x,z,reach,from,to),b=trackNearestRef(x,z,reach,from,to);n++;if(b)hits++;
  if(!a||!b){assert.equal(a,b,`null mismatch at ${x},${z} ${reach}`);return;}
  for(const k of ['s','d','side','i'])if(!Object.is(a[k],b[k]))assert.fail(`${k} differs at ${x},${z} reach ${reach}: ${a[k]} vs ${b[k]}`);};
 const t0=Date.now();
 for(let x=minX-40;x<=maxX+40;x+=0.73)for(let z=minZ-40;z<=maxZ+40;z+=0.91){const r=ranges[(Math.floor(x*3)+Math.floor(z*7))&3];same(x,z,r);}
 for(let i=0;i<300000;i++){const k=Math.floor(rnd()*TRACK.n),x=TRACK.x[k]+(rnd()-.5)*70,z=TRACK.z[k]+(rnd()-.5)*70;same(x,z,ranges[i%ranges.length]);}
 // exactly on rows and on segment ends (ties between two segments' shared end)
 for(let i=0;i<TRACK.n;i++)for(const r of ranges)same(TRACK.x[i],TRACK.z[i],r);
 // speed
 const P=[];for(let i=0;i<200000;i++){const k=Math.floor(rnd()*TRACK.n);P.push(TRACK.x[k]+(rnd()-.5)*80,TRACK.z[k]+(rnd()-.5)*80);}
 let t=Date.now();for(let i=0;i<P.length;i+=2)trackNearestRef(P[i],P[i+1],36);const ref=Date.now()-t;t=Date.now();for(let i=0;i<P.length;i+=2)trackNearest(P[i],P[i+1],36);const fast=Date.now()-t;
 console.log(`track-nearest: ${n} queries (${hits} hits) identical in ${Date.now()-t0} ms; 100k reach-36 queries: ref ${ref} ms, pruned ${fast} ms`);
})().catch(e=>{console.error(e);process.exit(1);});

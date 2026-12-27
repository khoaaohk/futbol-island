#!/usr/bin/env node
// calm-start (Dec 26 2026): two sums of the loading phase made shorter (the kerb and lawn outlines of lib/town/townDepth.ts, the map's contour lines of lib/town/summitIsle.ts) must give exactly what they
// gave before: the old way stands here as the reference. Run: node tests/load-sums.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const loaded=new Map(),load=file=>{file=path.resolve(base,file);if(loaded.has(file))return loaded.get(file).exports;const mod={exports:{}};loaded.set(file,mod);
 const src=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const find=id=>{const b=id.startsWith('@/')?path.join(base,id.slice(2)):path.resolve(path.dirname(file),id);for(const e of ['.ts','.tsx','/index.ts','.json',''])if(fs.existsSync(b+e)&&fs.statSync(b+e).isFile())return b+e;throw new Error('no '+id+' from '+file);};
 new Function('exports','module','require',src)(mod.exports,mod,id=>id.startsWith('.')||id.startsWith('@/')?(f=>f.endsWith('.json')?JSON.parse(fs.readFileSync(f,'utf8')):load(f))(find(id)):req(id));return mod.exports;};
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok   '+name);};
const D=load('lib/town/townDepth.ts'),S=load('lib/town/summitIsle.ts');
const q3=v=>Math.round(v*1000)/1000;
/** The segments as they were found until Dec 26 2026: every rectangle asked at every place. */
function before(rects){const inside=(x,z)=>{for(const r of rects)if(Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2)return true;return false;},E=1e-4,uniq=a=>[...new Set(a.map(q3))].sort((p,q)=>p-q),xs=uniq(rects.flatMap(r=>[r.x-r.w/2,r.x+r.w/2])),zs=uniq(rects.flatMap(r=>[r.z-r.d/2,r.z+r.d/2])),segs=[];
 for(const along of [false,true]){const lines=along?zs:xs,knots=along?xs:zs;for(const e of lines){let run=null;const flush=()=>{if(run)segs.push(along?[run.from,e,run.to,e,0,run.n]:[e,run.from,e,run.to,run.n,0]);run=null;};
  for(let i=0;i<knots.length-1;i++){const a=knots[i],b=knots[i+1],m=(a+b)/2,lo=along?inside(m,e-E):inside(e-E,m),hi=along?inside(m,e+E):inside(e+E,m),k=lo===hi?0:lo?1:-1;if(run&&k&&run.n===k&&Math.abs(run.to-a)<1e-6)run.to=b;else{flush();if(k)run={from:a,to:b,n:k};}}flush();}}return segs;}
let seed=7;const rand=()=>(seed=(seed*16807)%2147483647)/2147483647;
ok('the outline of overlapping, touching and lone rectangles: the same segments in the same order, 40 random towns',()=>{let all=0;
 for(let t=0;t<40;t++){const rects=[];for(let i=0;i<4+t;i++){const g=t%2?1:.25;rects.push({x:Math.round(rand()*60/g)*g,z:Math.round(rand()*60/g)*g,w:g*(1+Math.floor(rand()*40)),d:g*(1+Math.floor(rand()*40))});}
  if(t%5===0){const r=rects[0];rects.push({x:r.x+r.w,z:r.z,w:r.w,d:r.d},{x:r.x,z:r.z+r.d/2+1,w:r.w,d:2},{...r});}
  const was=before(rects),is=D.buildOutline(rects).segs.map(s=>[s.ax,s.az,s.bx,s.bz,s.nx,s.nz]);assert.deepEqual(is,was,'town '+t);all+=was.length;}
 assert.ok(all>1500,'segments compared: '+all);});
ok('the contour lines of the isle: the same points, one walk for all of them',()=>{const H=[8,16,24,32,40,48],P=S.SUMMIT_PEAK;
 const old=(height,count)=>Array.from({length:count},(_,k)=>{const a=k/count*Math.PI*2,rc=S.peakCoastRadius(a);let r=0;for(let rr=rc;rr>0;rr-=1){const x=P.x+Math.cos(a)*rr,z=P.z+Math.sin(a)*rr;if(S.summitGround(x,z)>=height){r=rr;break;}}return {x:P.x+Math.cos(a)*r,z:P.z+Math.sin(a)*r};});
 const now=S.summitContours(H,144);assert.equal(now.length,6);H.forEach((h,i)=>assert.deepEqual(now[i],old(h,144),h+' m'));
 const top=S.summitContours([8,500],24);assert.deepEqual(top[1],old(500,24),'a height nobody reaches: the peak itself');assert.deepEqual(top[0],old(8,24));const near=[8,8.05,8.1,30,30.05];S.summitContours(near,36).forEach((l,i)=>assert.deepEqual(l,old(near[i],36),'two lines crossed in one step: '+near[i]));});
ok('the map draws those lines in their colours, once',()=>{const m=fs.readFileSync(path.join(base,'components/SummitIsleMap.tsx'),'utf8');assert.ok(m.includes('contours??=summitContours(HEIGHTS,144)')&&m.includes('HEIGHTS=[8,16,24,32,40,48]'));});
console.log('load-sums: '+n+' passed');

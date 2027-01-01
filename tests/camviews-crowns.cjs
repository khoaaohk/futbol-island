#!/usr/bin/env node
// Crowns the lens must go under or round on the raised town (?shore=1): 1. a weeping willow of comicParkDress.ts is in no other list, so camViews/index.ts WILLOWS names each one (x, z, height)
// 2. the crowns' heights are taken over their own ground (raiseRecords puts the town's lift on canopyHeight: with it the boxes stood that much too high and the lens went through the leaves).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');const base=path.resolve(__dirname,'..'),seen=new Map(),at=p=>[p+'.ts',p+'.tsx',p+'/index.ts',p].find(q=>fs.existsSync(q)&&fs.statSync(q).isFile());
function load(f){f=path.resolve(base,f);if(seen.has(f))return seen.get(f).exports;const m={exports:{}};seen.set(f,m);if(f.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(f,'utf8'));return m.exports;}
 new Function('exports','module','require',ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;}
const src=fs.readFileSync(path.join(base,'lib/town/camViews/index.ts'),'utf8'),W=JSON.parse(/export const WILLOWS:[^=]*=(\[\[.*?\]\]);/.exec(src)[1]);
const D=load('lib/town/comicParkDress.ts'),rows=Object.values(D).flatMap(v=>v&&Array.isArray(v.rows)?v.rows:[]).filter(r=>r[0]==='tree'&&r[4]===3);
assert.ok(rows.length>0,'no willow found');assert.equal(W.length,rows.length,'every willow is known to the camera');for(const r of rows)assert.ok(W.some(w=>Math.hypot(w[0]-r[1],w[1]-r[2])<1.2&&Math.abs(w[2]-r[5])<.05),'no crown for the willow at '+r[1]+','+r[2]);
const line=src.split('\n').find(l=>l.includes('const ch=a.canopyHeight-(S?.townLift(a.x,a.z)??0)'));assert.ok(line&&line.includes('floor:gy+Math.max(CROWN.floor,ch-')&&line.includes('top:gy+ch+CROWN.top'),'a crown over its own ground');
console.log('camviews crowns passed: '+W.length+' willow');

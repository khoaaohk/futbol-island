#!/usr/bin/env node
// The raised town's lazy chunks and the ground's paint (?shore=1): the road to Coral Cay lost grass and sand paint in build 7, because lampWays.ts imported waterSurface.ts, which brought
// groundTint.ts and westParkLayout.ts in BEFORE setShore(): what they ask of shore() as they load was answered with nothing, and Gate A's trail fell back to its old line too.
//  1. no module these chunks bring in asks shore() while it loads   2. both load orders: the road's grass and sand carry the tint's own program, the park's trails their way up
// Dec 31 2026. usage: node tests/shore-order.cjs   (about 50 s)
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),base=path.join(__dirname,'..'),ts=require('typescript');
// 1
if(!process.env.ONLY2){const seen=new Map(),res=(f,id)=>{const p=id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(f),id);return [p+'.ts',p+'.tsx',path.join(p,'index.ts'),p].find(c=>fs.existsSync(c)&&fs.statSync(c).isFile());};
 const js=f=>ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:1,target:9,jsx:2}}).outputText;
 const go=(f,from)=>{if(!f||seen.has(f)||f.endsWith('.json'))return;const s=js(f);seen.set(f,from);for(const m of s.matchAll(/require\("([.@][^"]+)"\)/g))if(!/=> *(\w+\()?$/.test(s.slice(0,m.index)))go(res(f,m[1]),f);};
 for(const f of ['lib/town/shoreHills/index.ts','lib/town/shoreWest/join.ts','lib/town/shoreAll/index.ts'])go(path.join(base,f),null);
 const chain=f=>{const o=[];for(;f;f=seen.get(f))o.push(path.relative(base,f));return o.join(' < ');},early=['lib/graphics/groundTint.ts','lib/graphics/waterSurface.ts','lib/town/westParkLayout.ts','lib/town/surfaceEdges.ts'].map(f=>path.join(base,f)).filter(f=>seen.has(f));
 console.log('   modules in the chunks',seen.size);assert.deepEqual(early.map(chain),[],'loaded before the town is handed over');
 // asked at the module's own level: brackets counted on the syntax tree
 for(const f of seen.keys()){const s=ts.createSourceFile(f,fs.readFileSync(f,'utf8'),99,true);const walk=n=>{if(ts.isFunctionLike(n))return;if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)&&['shore','stadiumUp'].includes(n.expression.text))assert.fail('asks the town as it loads: '+chain(f));ts.forEachChild(n,walk);};walk(s);}}
// 2
const SEARCH='?look=comic&lag_stadium2=1&shore=1';
async function build(first){const r=await require('../scripts/island-world-load.cjs').loadIslandWorld(base,{search:SEARCH,sources:first==='tint'?{'lib/town/shoreAll/gate.ts':fs.readFileSync(path.join(base,'lib/town/shoreAll/gate.ts'),'utf8')+"\nimport '../../graphics/groundTint';\n"}:undefined});
 const key=m=>m.customProgramCacheKey?.()??'',green=r.scene.getObjectByName('road-isles-green');assert(green);
 const sand=new Map(),put=(g,c)=>{const m=new r.T.Mesh(g,new r.T.MeshStandardMaterial({color:c}));sand.set(m,c);return m;};r.L('lib/town/shoreAll/gate.ts').shore().sandStrips(put,true);
 const keys=new Set([...sand.keys()].map(m=>key(m.material)));console.log('  ',first,'first: grass',key(green.material).slice(0,40),'| sand',[...keys].map(k=>k.slice(0,40)).join(' , '),'of',sand.size);
 assert.match(key(green.material),/^ground-tint-grass/);for(const k of keys)assert.match(k,/^ground-tint-sand/);return r;}
(async()=>{const r=await build('shore'),P=r.L('lib/town/westParkLayout.ts').PARK_TRAILS;assert(P.some(t=>t.id==='stadium-ride')&&P.find(t=>t.id==='north').legs,'the ways up to the raised stadium');await build('tint');console.log('shore-order: ok');process.exit(0);})().catch(e=>{console.error(String(e.stack||e).slice(0,900));process.exit(1);});

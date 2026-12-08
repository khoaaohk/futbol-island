#!/usr/bin/env node
// rc-28 (Dec 8 2026, bundle trim; _recovery-nov20/RC-28-DEC8.md): code the first frame does not need stays out of the JS before the first
// frame. Pins: the pocket-bridge rows load as a lazy chunk in the browser (Node keeps them synchronous), lag_stadpre / beachpre / stationpre
// (arrivePrep.ts) and lag_fps60 (fps60.ts + fps60Badge.ts) load only with their switch on. Run: node tests/bundle-trim.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');let failed=0;
const ok=(name,fn)=>{try{fn();console.log('ok  ',name);}catch(e){failed++;console.log('FAIL',name,'\n ',e.message);}};
const walk=d=>fs.readdirSync(path.join(ROOT,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):/\.(ts|tsx)$/.test(e.name)?[path.join(d,e.name)]:[]);
const src=[...walk('lib'),...walk('components'),...walk('app')].map(f=>[f,read(f)]);
const staticImporters=re=>src.filter(([f,s])=>re.test(s)).map(([f])=>f);
ok('pocket bridges: the client build swaps pocketBridgesSync for the null stand-in; world.ts reads them through pocketBridges.ts',()=>{
 assert.match(read('next.config.mjs'),/if \(!isServer\) config\.plugins\.push\(new wp\.NormalModuleReplacementPlugin\(\/\[\\\\\/\]pocketBridgesSync\$\/, r => \{ r\.request = r\.request \+ '\.web'; \}\)\);/);
 assert.match(read('lib/town/pocketBridgesSync.web.ts'),/POCKET_BRIDGES_SYNC:[^=]+=null;/);
 assert.match(read('lib/town/pocketBridgesSync.ts'),/export \{POCKET_BRIDGES as POCKET_BRIDGES_SYNC\} from '\.\/pocketBridges\.data';/);
 assert.match(read('lib/town/pocketBridges.ts'),/pending=import\('\.\/pocketBridges\.data'\)/);
 assert.deepEqual(staticImporters(/from '[^']*pocketBridges\.data'/),['lib/town/pocketBridgesSync.ts']);
 const w=read('lib/town/world.ts');assert.match(w,/if\(typeof window!=='undefined'\)startPocketBridges\(\);/);
 assert.match(w,/if\(!B&&!bakedData\)\{startPocketBridges\(\);const t0=performance\.now\(\);\n\s*while\(!\(B=pocketBridgesNow\(\)\)&&!pocketBridgesFailed\(\)&&!oneGo&&performance\.now\(\)-t0<POCKET_BRIDGES_WAIT_MS\)yield;/);
 assert.match(w,/if\(B\)for\(const b of B\)obstacles\.push\(\{x:b\[0\],z:b\[1\],w:b\[2\],d:b\[3\],pocket:true\}\);/);
});
ok('pocket bridges in Node: synchronous, the same 383 rows',()=>{
 const ts=require(path.join(ROOT,'node_modules/typescript'));const m={exports:{}};
 new Function('module','exports',ts.transpileModule(read('lib/town/pocketBridges.data.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
 assert.equal(m.exports.POCKET_BRIDGES.length,383);
});
ok('arrivePrep (lag_stadpre / beachpre / stationpre, DARK) is reached only through arriveLazy.ts, loaded with a switch on',()=>{
 assert.deepEqual(staticImporters(/from '[^']*\/arrivePrep'/),[]);
 const a=read('lib/town/arriveLazy.ts');assert.match(a,/if\(typeof window!=='undefined'&&arriveSwitchOn\(\)\)import\('\.\/arrivePrep'\)/);
 assert.match(a,/return mod\?mod\.wrapTravel\(to,dest,commit\):commit;/);
 assert.match(read('components/Town.tsx'),/import \{wrapTravel,arriveTick,arrivePorts,stadPreOn\} from '@\/lib\/town\/arriveLazy';/);
});
ok('fps60 (lag_fps60, DARK) + its badge load only with the switch on; Town / frameStats use fps60Lazy.ts',()=>{
 assert.deepEqual(staticImporters(/import \{[^}]*\} from '[^']*\/fps60(Badge)?'/),[]);
 assert.match(read('lib/town/fps60Lazy.ts'),/if\(typeof window!=='undefined'&&lagOn\('fps60'\)\)Promise\.all\(\[import\('\.\/fps60'\),import\('\.\/fps60Badge'\)\]\)/);
 const t=read('components/Town.tsx');assert.match(t,/const F6=lagOn\('fps60'\)\?fps60Mod\(\):null;if\(lagOn\('fps60'\)&&!F6\)beacon\('fps60:lazy miss'\);[^\n]*const f60=F6\?\(\(\)=>\{/);
 assert.match(read('lib/perf/frameStats.ts'),/import \{fps60Status\} from '\.\.\/town\/fps60Lazy';/);
});
if(failed){console.log(failed+' FAILED');process.exit(1);}console.log('bundle-trim ok');

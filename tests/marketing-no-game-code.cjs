#!/usr/bin/env node
// Marketing pages load no game code (asset-stable2, Dec 8 2026; owner Dec 5: game releases must not rename the marketing site's assets;
// _recovery-nov20/ASSET-STABLE2-DEC8.md). The Dec 5 separation leaked: components/Icon.tsx (on every marketing page) called
// lagOn('panels'), so lib/lagSwitches.ts (+ lib/graphics/pxClass.ts) sat in a shared chunk every marketing page loads, and 8 of the 11
// pushes 17-27 renamed it. A file whose modules include game code changes name whenever the game changes, so:
//  1. always: lib/lagPanels.ts (Icon's import-free reader) answers exactly like lagOn('panels') for every query form;
//  2. always: the static import graph of the marketing routes (app/layout, app/(site)/**, app/es/**, error / not-found pages) reaches no
//     game-only module on the CLIENT side ('use client' files and everything they import; server components ship no JS; `import()` and
//     `import type` are not followed: lazy chunks are not part of the page's files);
//  3. with MNG_DIST=<build dir> (or ASSET_DIST_B / ASSET_DIST_A, the release gate's builds): every JS file each marketing page loads
//     (app-build-manifest.json: every /(site)/* and /es/* page with its layouts + the root main files) is looked up in the build's
//     fi-chunk-modules.json (next.config.mjs ChunkModulesReport) and FAILS on any game-only module inside it.
// Usage: node tests/marketing-no-game-code.cjs   |   MNG_DIST=.next-x node tests/marketing-no-game-code.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
// Game-only source: whatever a game release edits. A marketing page must not load a chunk containing any of these.
const GAME_ONLY=[
 /^lib\/(lagSwitches|loadSwitches|memSwitches|fastload|playSession|gameDeployPin|prebuiltPath|muCoop)\.ts$/,
 /^lib\/(town|graphics|rooms|konbini|museum|shop|perf)\//,
 /^components\/(Town|ArcadeRoom|IslandOnboarding|CharacterCustomizer|CharacterPreview|CostumePreviews)\.tsx$/,
 /^components\/(rooms|root)\//,
 /^node_modules\/three\//,
];
// Shared on purpose (content the marketing pages show, or analytics id lists): card art / data used by the card pages, the counter ids.
const SHARED=[
 /^lib\/town\/(cardCollection|cardRewards|countryArt|pixelPortrait)\.ts$/,/^lib\/town\/(cardRoster|positionPlayers|playerAppearance|playerPhotos(\.[a-z]+)?)\.json$/,
 /^lib\/graphics\/holoFoil\//,/^lib\/perf\/frameStatIds\.ts$/,
 /^components\/root\/useRootView\.ts$/,/* import-free hook over lib/rootViewState.ts (asset-stable2) */
];
const gameOnly=f=>GAME_ONLY.some(r=>r.test(f))&&!SHARED.some(r=>r.test(f));
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+String(e&&e.message||e).split('\n').slice(0,40).join('\n  '));}};
const load=(p,req={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,Math,Map,Set,WeakMap,require:n=>req[n]??{}});return m.exports;};

ok('lib/lagPanels.ts: no imports, and panelsOn(q) === lagOn("panels", q) for every query form',()=>{
 assert.ok(!/^\s*import\s/m.test(read('lib/lagPanels.ts')),'lib/lagPanels.ts must stay import-free');
 const {panelsOn}=load('lib/lagPanels.ts'),{lagOn}=load('lib/lagSwitches.ts');
 for(const q of ['','?','?lag=0','?lag=1','?lag_panels=0','?lag_panels=1','?lag_panels=2','?lag_panels=','?x=1&lag_panels=0','?lag=0&lag_panels=1','?lag_res=0','?lag_panels=0&lag=1'])
  assert.equal(panelsOn(q),lagOn('panels',q),`query ${JSON.stringify(q)}`);
 assert.match(read('components/Icon.tsx'),/from '@\/lib\/lagPanels'/);assert.ok(!/from\s+['"]@\/lib\/lagSwitches['"]/.test(read('components/Icon.tsx')),'Icon must not import lib/lagSwitches');
});

ok('import-free copies agree with the game modules they stand in for (updateMark, installKey, sharedSets)',()=>{
 for(const f of ['lib/updateMark.ts','lib/saves/installKey.ts','lib/gashapon/sharedSets.ts','lib/rootViewState.ts'])assert.ok(!/^\s*import\s(?!type\b)/m.test(read(f)),f+' must stay import-free');
 const U=load('lib/updateMark.ts'),PS=load('lib/playSession.ts');assert.equal(U.PLAY_MARK_KEY,PS.PLAY_MARK_KEY);
 const mk=init=>{const d={...init};return {getItem:k=>d[k]??null,setItem:(k,v)=>{d[k]=v;},removeItem:k=>{delete d[k];},d};};
 for(const v of [undefined,'null','{"v":1,"at":5}','{"v":1,"at":5,"ok":1,"left":7}','{"v":2,"at":5}','{"v":1}','not json']){
  const a=mk(v===undefined?{}:{[U.PLAY_MARK_KEY]:v}),b=mk(v===undefined?{}:{[U.PLAY_MARK_KEY]:v});U.markUpdateReload(99,a);PS.markUpdateReload(99,b);assert.deepEqual(a.d,b.d,'mark '+v);}
 assert.match(read('lib/buildUpdate.ts'),/from '\.\/updateMark'/);
 assert.match(read('lib/saves/snapshot.ts'),new RegExp(`INSTALL_ID_KEY='${load('lib/saves/installKey.ts').INSTALL_ID_KEY}'`),'installKey = snapshot.ts INSTALL_ID_KEY');
 assert.match(read('lib/analytics/deviceMarks.ts'),/from '\.\.\/saves\/installKey'/);
 assert.match(read('lib/gashapon/toys.ts'),/import \{gashaponSetOf\} from '\.\/sharedSets'/);assert.ok(!/^import \{[^}]*\} from '\.\/machines'/m.test(read('lib/gashapon/toys.ts')),'toys.ts: type-only import of ./machines');
 assert.match(read('components/root/useRootView.ts'),/from '@\/lib\/rootViewState'/);
});

// --- 2. static client import graph from the marketing routes ------------------------------------------------------------------------
const EXT=['','.ts','.tsx','.js','.jsx','.mjs','/index.ts','/index.tsx','/index.js'];
function resolve(from,spec){
 let base;if(spec.startsWith('@/'))base=path.join(ROOT,spec.slice(2));else if(spec.startsWith('.'))base=path.resolve(path.dirname(from),spec);else return null;// packages: three is checked via the build
 for(const e of EXT){const f=base+e;if(fs.existsSync(f)&&fs.statSync(f).isFile())return f;}return null;
}
const strip=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:'"`\\])\/\/[^\n]*/g,'$1');
function staticImports(src){
 const out=[];const s=strip(src);
 for(const m of s.matchAll(/(?:^|[;\n}])\s*(import|export)\s+(type\s+)?([^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/g)){if(m[2])continue;if(m[1]==='export'&&!m[3])continue;out.push(m[4]);}
 return out;
}
const isClient=src=>{let i=0;for(;;){while(/\s/.test(src[i]||''))i++;if(src.startsWith('//',i)){const k=src.indexOf('\n',i);if(k<0)return false;i=k+1;}else if(src.startsWith('/*',i)){const k=src.indexOf('*/',i+2);if(k<0)return false;i=k+2;}else break;}return /^['"]use client['"]/.test(src.slice(i,i+14));};
function marketingEntries(){
 const out=[];const walk=d=>{for(const e of fs.readdirSync(path.join(ROOT,d),{withFileTypes:true})){const p=d+'/'+e.name;if(e.isDirectory())walk(p);else if(/^(page|layout|error|not-found|template|loading)\.(tsx|ts|jsx|js)$/.test(e.name))out.push(p);}};
 walk('app/(site)');walk('app/es');for(const f of ['app/layout.tsx','app/error.tsx','app/not-found.tsx','app/global-error.tsx'])if(fs.existsSync(path.join(ROOT,f)))out.push(f);
 return out;
}
ok('static graph: no marketing route reaches a game-only module on the client side',()=>{
 const seen=new Map();// abs file -> client?
 const bad=[];const stack=marketingEntries().map(f=>[path.join(ROOT,f),false,[f]]);
 assert.ok(stack.length>50,'marketing entries found: '+stack.length);
 while(stack.length){const [f,client0,chain]=stack.pop();const src=fs.readFileSync(f,'utf8');const client=client0||isClient(src);
  const prev=seen.get(f);if(prev===true||prev===client)continue;seen.set(f,client);
  const rel=path.relative(ROOT,f).split(path.sep).join('/');
  if(client&&gameOnly(rel)){bad.push(chain.join(' -> '));continue;}
  for(const spec of staticImports(src)){const r=resolve(f,spec);if(r&&/\.(tsx?|jsx?|mjs)$/.test(r))stack.push([r,client,[...chain,path.relative(ROOT,r).split(path.sep).join('/')]]);}
 }
 assert.deepEqual(bad,[],'client import chains into game-only code:\n'+bad.slice(0,20).join('\n'));
 assert.ok(seen.size>200,'graph walked '+seen.size+' files');
});

// --- 3. the build: modules inside every file a marketing page loads ------------------------------------------------------------------
const DIST=process.env.MNG_DIST||process.env.ASSET_DIST_B||process.env.ASSET_DIST_A;
if(DIST)ok(`build ${DIST}: no file loaded by a marketing page contains a game-only module`,()=>{
 const d=path.resolve(ROOT,DIST),J=f=>JSON.parse(fs.readFileSync(path.join(d,f),'utf8'));
 assert.ok(fs.existsSync(path.join(d,'fi-chunk-modules.json')),`${DIST}/fi-chunk-modules.json missing (next.config.mjs ChunkModulesReport; build with this branch)`);
 const mods=J('fi-chunk-modules.json'),am=J('app-build-manifest.json').pages,bm=J('build-manifest.json');
 const pages=Object.keys(am).filter(k=>/^\/(\(site\)|es)\/.*page$/.test(k));assert.ok(pages.length>40,'marketing pages in the build: '+pages.length);
 const files=new Set([...(bm.rootMainFiles||[]),...(bm.polyfillFiles||[])]);
 for(const p of pages){const segs=p.split('/');for(let i=1;i<segs.length;i++){const k=segs.slice(0,i).join('/')+'/layout';for(const f of am[k==='/layout'?'/layout':k]||[])files.add(f);}for(const f of am[p])files.add(f);}
 const bad=[];let n=0;
 for(const f of files){if(!f.endsWith('.js'))continue;const list=mods[f];if(!list){if(!/webpack-|polyfills|main-app|framework|main-/.test(f))bad.push(`${f}: not in fi-chunk-modules.json`);continue;}n++;for(const m of list)if(gameOnly(m))bad.push(`${f}: ${m}`);}
 assert.deepEqual(bad,[],'game code in marketing files:\n'+bad.slice(0,30).join('\n'));
 console.log(`     ${pages.length} marketing pages, ${files.size} files, ${n} looked up`);
});
if(failed){console.log(`marketing-no-game-code: FAIL (${failed})`);process.exit(1);}
console.log(`marketing-no-game-code: ok${DIST?` (build ${DIST})`:' (static graph; set MNG_DIST=<build> for the build check)'}`);

// Marketing assets stay put across game releases (Dec 5 2026, owner; ~/Desktop/SEO/Futbol SEO releases vs crawling Dec 5.md).
// Builds nothing. Always: the wiring (next.config.mjs drops Next's `?dpl=`, the build id lives in the webpack runtime only, the game
// pins its own lazy chunks) and lib/gameDeployPin.ts's behaviour. With ASSET_DIST_A (and ASSET_DIST_B) set to finished build dirs it
// also runs scripts/dev/release/asset-stability.cjs on them (the release gate's check; same worktree path for both builds).
// Usage: node tests/marketing-assets-stable.cjs   |   ASSET_DIST_A=.next-a ASSET_DIST_B=.next-b node tests/marketing-assets-stable.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');

const cfg=read('next.config.mjs');
assert.match(cfg,/^delete process\.env\.NEXT_DEPLOYMENT_ID;$/m,'next.config.mjs must delete NEXT_DEPLOYMENT_ID at load (no ?dpl= on assets)');
assert.ok(cfg.indexOf('delete process.env.NEXT_DEPLOYMENT_ID')<cfg.indexOf('export default'),'the delete runs when the file loads');
assert.ok(!/\bdeploymentId\s*:/.test(cfg),'no deploymentId in the Next config (it would bring ?dpl= back)');
assert.match(cfg,/if \(!dev && !isServer\) clientBuildIdFromRuntime\(config\)/,'client builds read the build id from the webpack runtime');
assert.match(cfg,/NEXT_PUBLIC_BUILD_ID: BUILD_ID/,'the server keeps the inlined build id (/api/build-id)');
assert.match(read('components/root/gameLoader.ts'),/^pinGameChunks\(\);$/m,'the game loader pins the game chunks to its deployment');

// lib/gameDeployPin.ts
const src=ts.transpileModule(read('lib/gameDeployPin.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2019}}).outputText;
const load=(wr,server=false)=>{const m={exports:{}},g={module:m,exports:m.exports,process:{env:{}},encodeURI,__webpack_require__:wr};if(!server)g.window={};vm.runInNewContext(src,g);return m.exports;};
const fake=()=>({u:id=>`static/chunks/${id}.abc.js`,k:id=>`static/css/${id}.css`,miniCssF:id=>`static/css/m${id}.css`});
{const w=fake(),P=load(w);
 assert.equal(P.deployPinSuffix('dpl_AbC123'),'?dpl=dpl_AbC123');
 for(const b of ['','local-mxagn5qp','e8510596b0f0','dpl_','dpl_a b'])assert.equal(P.deployPinSuffix(b),'',b);
 assert.equal(P.pinGameChunks('local-x'),false,'local builds: nothing');assert.equal(w.u(7),'static/chunks/7.abc.js');
 assert.equal(P.pinGameChunks('dpl_X1'),true);
 assert.equal(w.u(7),'static/chunks/7.abc.js?dpl=dpl_X1');assert.equal(w.k(3),'static/css/3.css?dpl=dpl_X1');assert.equal(w.miniCssF(3),'static/css/m3.css?dpl=dpl_X1');
 assert.equal(P.pinGameChunks('dpl_X2'),false,'once per page');assert.equal(w.u(7),'static/chunks/7.abc.js?dpl=dpl_X1','no double suffix');}
{const w=fake(),P=load(w,true);assert.equal(P.pinGameChunks('dpl_X1'),false,'server (prerender): never, require() of ./chunks/<id>.js would break');assert.equal(w.u(7),'static/chunks/7.abc.js');}
{const P=load(undefined);assert.equal(P.pinGameChunks('dpl_X1'),false,'no webpack runtime (server / tests): nothing');}

const A=process.env.ASSET_DIST_A,B=process.env.ASSET_DIST_B;
if(A){const {check}=require('../scripts/dev/release/asset-stability.cjs');const {errs,rows}=check(path.resolve(root,A),B&&path.resolve(root,B),Number(process.env.ASSET_ALLOW||0));
 for(const r of rows)console.log('  '+r);assert.deepEqual(errs,[],errs.join('\n'));}
console.log(`marketing-assets-stable: ok${A?` (builds: ${A}${B?` vs ${B}`:''})`:' (wiring + gameDeployPin; set ASSET_DIST_A/B to compare builds)'}`);

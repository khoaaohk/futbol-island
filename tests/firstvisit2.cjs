#!/usr/bin/env node
'use strict';
// firstvisit2 (Dec 6 2026, .claude/worktrees/_recovery-nov20/FIRSTVISIT2-DEC6.md): lib/graphics/firstVisit2.ts (DARK &lag_fv2=1) parts +
// the wiring pins (default = no fv2 code path runs: every caller is behind fv2On / fv2Log / fv2DlBudget). Run: node tests/firstvisit2.cjs
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), assert = require('node:assert');
const base = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(base, f), 'utf8');
let N = 0; const ok = (name, fn) => { fn(); N++; console.log('ok   ' + name); };
function load() {
  const code = ts.transpileModule(read('lib/graphics/firstVisit2.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  // the real lagOn rule for a LAG_DEFAULT_OFF switch: on only with lag_<name>=1, off with lag=0 (pinned in tests/lag-switches.cjs)
  const lag = { lagOn: (n, q) => { const p = new URLSearchParams(q || ''); return p.get('lag') !== '0' && p.get('lag_' + n) === '1'; } };
  const req = m => (m === '../lagSwitches' ? lag : require(m));
  const mod = { exports: {} }; new Function('exports', 'require', 'module', code)(mod.exports, req, mod); return mod.exports;
}
const F = load();
ok('switch: every part off by default / with lag=0 / with fv2=0; all on with lag_fv2=1; fv2_off turns single parts off', () => {
  for (const p of F.FV2_PARTS) {
    assert.equal(F.fv2On(p, ''), false); assert.equal(F.fv2On(p, '?lag_fv2=0'), false); assert.equal(F.fv2On(p, '?lag_fv2=1&lag=0'), false);
    assert.equal(F.fv2On(p, '?lag_fv2=1'), true); assert.equal(F.fv2On(p, '?lag_fv2=1&fv2_off=' + p), false);
    assert.equal(F.fv2On(p, '?fv2_off=' + p), false);
  }
  assert.equal(F.fv2On('dl', '?lag_fv2=1&fv2_off=sh,pre'), true); assert.equal(F.fv2On('sh', '?lag_fv2=1&fv2_off=sh,pre'), false);
  assert.deepEqual([...F.FV2_PARTS], ['dl', 'sh', 'pre']);
});
ok('labels: fv2_log=1 or lag_fv2=1 only', () => {
  assert.equal(F.fv2Log(''), false); assert.equal(F.fv2Log('?fv2_log=1'), true); assert.equal(F.fv2Log('?lag_fv2=1'), true); assert.equal(F.fv2Log('?fv2_log=0'), false);
  assert.equal(F.fv2On('dl', '?fv2_log=1'), false, 'labels never turn a part on');
});
ok('dl budget: only after the tap, before the hold, not in play; null when off', () => {
  assert.deepEqual(F.fv2DlBudget(true, false, 'title', true), { k: 6, cap: 16, sliceMs: 10 });
  assert.deepEqual(F.fv2DlBudget(true, false, 'load', true), { k: 6, cap: 16, sliceMs: 10 });
  assert.equal(F.fv2DlBudget(false, false, 'title', true), null); assert.equal(F.fv2DlBudget(true, true, 'load', true), null);
  assert.equal(F.fv2DlBudget(true, false, 'play', true), null); assert.equal(F.fv2DlBudget(true, false, 'title', false), null);
});
ok('wiring pins: default paths untouched (every fv2 call is gated)', () => {
  const ssc = read('lib/graphics/staticShadowCache.ts'), lw = read('lib/graphics/loadWarm.ts'), town = read('components/Town.tsx'), sc = read('lib/graphics/scrollingShadowCache.ts'), lag = read('lib/lagSwitches.ts');
  assert.match(lw, /const dl=fv2DlBudget\(stats\.tapIssued>=0,holdStart>=0,mode\);\n\s*if\(dl&&k>0\)\{[^\n]*issueRound\(now\(\),dl\.k,dl\.sliceMs,dl\.cap\);\}\n\s*else if\(k>0\)issueRound\(now\(\),k,mode==='title'\?LW_TITLE_SLICE_MS:mode==='play'\?LW_PLAY_SLICE_MS:LW_SLICE_MS\);/);
  assert.match(lw, /cap=capIn\?\?\(backoff\(t\)\?LW_BACKOFF_IN_FLIGHT:LW_MAX_IN_FLIGHT\)/, 'no cap passed = today\'s cap');
  assert.match(town, /,l2Slices=L2_PRIME_SLICES;/, 'prime slices unchanged (3): the static shadow cache builds in primef with every group visible');
  assert.match(town, /if\(l2Primed===0&&!fv2ShDone&&\(fv2On\('sh'\)\|\|fv2On\('pre'\)\)\)\{fv2ShDone=true;fv2PreStart\(\);if\(fv2On\('sh'\)\)fv2ShadowFrame\(\);/);
  assert.match(town, /c\.near=\.1;c\.far=\.2;c\.updateProjectionMatrix\(\);c\.position\.y\+=\.001;c\.updateMatrixWorld\(\);/, 'the sh frame never counts as a stable frame of the static shadow cache');
  assert.match(town, /function fv2PreStart\(\)\{if\(!fv2On\('pre'\)\)return;/);
  const nb = read('lib/graphics/noBlockPrograms.ts');
  assert.match(nb, /fv2Soft=opts\.fv2Soft\?\?\(fv2On\('pre'\)\|\|fv3On\('pre2'\)\);/);
  assert.match(nb, /if\(fv2Soft&&m==='frame'&&essentialDraw\(cObj,cCam,cScene,cGeo,cMat\)&&fv2SoftEssential\(cObj\)\)\{pendingHit=S;throw PENDING;\}/);
  assert.match(nb, /if\(ess2&&m==='frame'&&essentialDraw\(cObj,cCam,cScene,cGeo,cMat\)&&\(lastBySize\|\|softEssential\(cObj\)\)\)\{pendingHit=S;throw PENDING;\}/, 'essready=2 rule untouched');
  assert.match(lw, /if\(made\.length&&lwpLog&&curMode==='play'&&lwpSaid<FV2_LOG_SC\)/); assert.match(lw, /const lwpLog=fv2Log\(\);/);
  assert.match(ssc, /const scLog=fv2Log\(\);/); assert.match(ssc, /stats\.builds\+\+;if\(scLog&&stats\.builds<=FV2_LOG_SC\)/);
  assert.match(sc, /const scLog=fv2Log\(\);let scSaid=0;/); assert.match(sc, /if\(scLog&&scSaid<FV2_LOG_SC\)/);
  assert.match(lag, /'roomslice','fv2'|'ink','roomslice',\/\*[^*]*\*\/'fv2'/, 'fv2 in LAG_DEFAULT_OFF');
});
console.log(`firstvisit2: ${N} ok`);

'use strict';
// prime-order (Dec 8 2026, .claude/worktrees/_recovery-nov20/PRIME-ORDER-DEC8.md): lib/graphics/primeOrder.ts (DARK &lag_primeorder=1) parts,
// the first-view texture rule (tex), the load warm's issue gates (lwq / ord), and the wiring pins (default = no prime-order path runs:
// every caller is behind poOn / lagOn('primeorder')). Run: node tests/primeorder.cjs
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), assert = require('node:assert');
const base = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(base, f), 'utf8');
const T = require('three');
let N = 0; const ok = (name, fn) => { fn(); N++; console.log('ok   ' + name); };
function load(f = 'lib/graphics/primeOrder.ts') {
  const code = ts.transpileModule(read(f), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const lag = { lagOn: (n, q) => { const p = new URLSearchParams(q || ''); return p.get('lag') !== '0' && p.get('lag_' + n) === '1'; } };
  const req = m => (m === '../lagSwitches' ? lag : require(m));
  const mod = { exports: {} }; new Function('exports', 'require', 'module', code)(mod.exports, req, mod); return mod.exports;
}
const P = load(), PT = load('lib/graphics/primeOrderTex.ts');/* rc-33: the tex rule + drip are their own chunk */
ok('switch: every part off by default / lag=0 / lag_primeorder=0; on with lag_primeorder=1; po_off turns single parts off', () => {
  assert.deepEqual([...P.PO_PARTS], ['log', 'tex', 'mix', 'lwq', 'ord']);
  for (const p of P.PO_PARTS) {
    assert.equal(P.poOn(p, ''), false); assert.equal(P.poOn(p, '?lag_primeorder=0'), false); assert.equal(P.poOn(p, '?lag_primeorder=1&lag=0'), false);
    assert.equal(P.poOn(p, '?lag_primeorder=1'), true); assert.equal(P.poOn(p, '?lag_primeorder=1&po_off=' + p), false); assert.equal(P.poOn(p, '?po_off=' + p), false);
  }
  assert.equal(P.poOn('tex', '?lag_primeorder=1&po_off=lwq,ord'), true); assert.equal(P.poOn('ord', '?lag_primeorder=1&po_off=lwq,ord'), false);
  const L = read('lib/lagSwitches.ts');
  /* GATE-3ROWS (Dec 17 2026): later dark switches (stadium2, camviews) are appended after primeorder; the list is only read with .includes (lagSwitches.ts read()), so its order means nothing: pin membership, not position. */
  const OFF = L.match(/LAG_DEFAULT_OFF:readonly LagSwitch\[\]=\[([\s\S]*?)\];/)[1].replace(/\/\*[\s\S]*?\*\//g, ''), TYPE = L.match(/export type LagSwitch=([^;]*);/)[1];
  assert.ok(/(^|,)'primeorder'(,|$)/.test(OFF.replace(/\s/g, '')), 'primeorder in LAG_DEFAULT_OFF'); assert.match(TYPE, /\|'primeorder'(\||$)/, 'primeorder in LagSwitch');
  assert.doesNotMatch(L.slice(L.indexOf('LAG_DEFAULT_ON_CLASS_XS')), /primeorder:/, 'not on for the XS class');
});
ok('off: the load warm gates read false (no page switch in node: window undefined)', () => {
  assert.equal(P.poTierAOnly(), false); assert.equal(P.poIssueBlocked(), false);
  P.poTownPhase(true); assert.equal(P.poTierAOnly(), false, 'lwq off: the phase flag stays false');
  P.poQuietFrame(); assert.equal(P.poIssueBlocked(), false, 'ord off: nothing blocked');
  assert.equal(P.poDeferredCount(), 0);
});
ok('tex: the first-view rule (near ring, alpha casters in the sun box, widened real frustum)', () => {
  const cam = new T.PerspectiveCamera(50, 375 / 812, 0.5, 900); cam.position.set(0, 23, 30); cam.lookAt(-16, 0, -3); cam.updateMatrixWorld(true);
  const fr = PT.poViewFrustum(cam), cp = { x: 0, z: 30 }, v = (x, y, z) => new T.Vector3(x, y, z);
  assert.ok(fr);
  assert.equal(PT.poNeedsTextures(fr, cp, v(10, 0, 50), 1, false), true, 'within PO_NEAR_M of the camera');
  assert.equal(PT.poNeedsTextures(fr, cp, v(-16, 0, -3), 2, false), true, 'the look-at point');
  assert.equal(PT.poNeedsTextures(fr, cp, v(0, 0, 130), 2, false), false, 'behind the camera, 100 m');
  assert.equal(PT.poNeedsTextures(fr, cp, v(0, 0, 90), 2, true), true, 'alpha-tested caster inside the sun box');
  assert.equal(PT.poNeedsTextures(fr, cp, v(0, 0, 130), 2, true), false, 'alpha-tested caster beyond the sun box');
  assert.equal(PT.poNeedsTextures(null, cp, v(0, 0, 900), 1, false), true, 'no frustum (orthographic): everything, as before');
  assert.equal(PT.PO_NEAR_M, 30); assert.equal(P.PO_SLICE_BYTES, 4 * 1048576); assert.equal(PT.PO_DRIP_BYTES, 1.5 * 1048576);
});
ok('wiring: every caller is behind poOn / lagOn(primeorder); the gate path without texView is unchanged', () => {
  const town = read('components/Town.tsx');
  assert.match(town, /beacon\('town:renderer'\);if\(lagOn\('primeorder'\)\)\{poBeacon\(beacon\);if\(poOn\('log'\)\)poLoadTap\(renderer\);poTownPhase\(true\);\}/);
  assert.match(town, /\.\.\.\(poOn\('tex'\)\?poTexScope\(camera\):\{\}\)\},poOn\('mix'\)\?PO_SLICE_BYTES:undefined,/);
  const po = read('lib/graphics/primeOrder.ts');/* rc-33: tex loads on demand, only with the part on; a miss = tex off for that session */
  assert.match(po, /if\(typeof window!=='undefined'&&poOn\('tex'\)\)import\('\.\/primeOrderTex'\)/); assert.doesNotMatch(po, /from '\.\/primeOrderTex'/);
  assert.match(po, /if\(!texMod\)\{beaconFn\('po:tex miss'\);return \{\};\}/);
  assert.match(town, /if\(firstFrame&&l2c&&l2Primed===0&&poOn\('ord'\)\)poQuietFrame\(\);/); assert.match(town, /&&\(l2Primed>0\|\|lwH\.hold\(scene,camera\)\)\)\{frame=requestAnimationFrame\(animate\);/, 'the prime condition untouched');
  assert.match(town, /bootMark\('town:frame0-start'\);if\(poOn\('log'\)\)poFrame0Start\(renderer\);/);
  assert.match(town, /fv3RoomStart\(\);\/\* lag_fv3 room \(off: returns at once\) \*\/if\(lagOn\('primeorder'\)\)\{if\(poOn\('log'\)\)poFrame0End\(renderer\);poTownPhase\(false\);if\(poOn\('tex'\)\)poStartDrip\(renderer,\(\)=>disposed\);\}/);
  const ub = read('lib/graphics/uploadBudget.ts');
  assert.match(ub, /const po=scope\.textures&&scope\.texView&&scope\.texRule&&scope\.onDefer\?/, 'po null unless the gate was given texView + texRule + onDefer');
  assert.match(ub, /if\(po&&!po\.rule\.poNeedsTextures\(/); assert.doesNotMatch(ub, /from '\.\/primeOrder/, 'no prime-order import in the gate'); assert.match(ub, /if\(po&&scope\.onDefer\)\{/);
  assert.match(ub, /export const UPLOAD_BUDGET_BYTES=12\*1048576;/);
  const lw = read('lib/graphics/loadWarm.ts');
  assert.match(lw, /if\(poIssueBlocked\(\)\)return;/); assert.match(lw, /const it=qA\.shift\(\)\?\?\(poTierAOnly\(\)\?undefined:nextB\(\)\);/);
  assert.match(read('lib/town/islandWarm.ts'), /lw=installLoadWarm\(renderer\);if\(conductor\.on\)\{[^\n]*?\}\/\* calm-start: the sea's four pictures \*\/if\(poOn\('log'\)\)poLoadTap\(renderer\);/);
  assert.match(read('lib/town/islandWarm.ts'), /bootMark\('warm:upload-start'\);if\(lagOn\('primeorder'\)\)poTownPhase\(true\);/);
});
ok('upload slices unchanged (planUploadSlices) and a 4 MB budget only cuts finer', () => {
  const code = ts.transpileModule(read('lib/graphics/uploadBudget.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const stub = { beacon() {}, loadDiag: () => null, DIAG_OBJECT_CAP: 0, lagOn: () => false, load2On: () => false, };
  const mod = { exports: {} }; new Function('exports', 'require', 'module', code)(mod.exports, m => (m === 'three' ? T : stub), mod);
  const items = Array.from({ length: 20 }, (_, i) => ({ id: i, dist: 20 - i, bytes: 1.5 * 1048576 }));
  const a = mod.exports.planUploadSlices(items), b = mod.exports.planUploadSlices(items, P.PO_SLICE_BYTES);
  assert.equal(a.length, 3); assert.equal(b.length, 10); assert.deepEqual(a.flat().map(x => x.id), b.flat().map(x => x.id), 'same order, every item once');
});
console.log(N + ' passed');

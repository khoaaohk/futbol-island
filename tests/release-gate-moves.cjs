// (moves-truth, Dec 6 2026) Self-test for the release gate's skill-move lanes (scripts/dev/release/gate.cjs + gate-tests.txt).
// Why: tests/skill-move-clearance.cjs exited 1 on origin/main from 9ed52c0b2 (toeStall 1.4 mm) while three lanes reported "exit 0"
// (their tools ran it with --report, which never fails) and the release gate did not run it at all.
// Checks: (1) every skill-move gate test is in gate-tests.txt and exists; (2) none is quarantined or skipped (run-tests would then run
// nothing for it); (3) gate.cjs runs each test through scripts/run-tests.cjs and calls anything but exit 0 a FAIL; (4) run-tests itself
// returns non-zero when the one test it runs exits 1 (a temporary failing test), and 0 for a passing one.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const MOVE_GATES = ['skill-move-clearance', 'skill-move-framing', 'skill-move-framing-air', 'skill-move-ball-occludes', 'skill-moves', 'skill-move-pages', 'bean-motion', 'bean-form', 'presentation-only', 'moves-game-cost'];
const listed = rd('scripts/dev/release/gate-tests.txt').split('\n').map(s => s.replace(/#.*/, '').trim()).filter(Boolean);
for (const n of MOVE_GATES) { assert(listed.includes(n), `gate-tests.txt lists ${n}`); assert(fs.existsSync(path.join(ROOT, 'tests', n + '.cjs')), `tests/${n}.cjs exists`); }
const q = JSON.parse(rd('tests/quarantine.json')), m = JSON.parse(rd('tests/manifest.json'));
for (const n of MOVE_GATES) { const f = `tests/${n}.cjs`; assert(!q[f], `${f} is not quarantined`); assert(!(m.skip || {})[f], `${f} is not skipped`); }
const gate = rd('scripts/dev/release/gate.cjs');
assert(/scripts\/run-tests\.cjs'.*'--no-retry'.*'--only', f/.test(gate), 'gate.cjs runs each listed test through run-tests --no-retry --only <file>');
assert(gate.includes("const status = r.status === 0 ? 'PASS' : 'FAIL';"), 'gate.cjs: any non-zero exit is a FAIL');
assert(gate.includes('return { ok: !bad.length'), 'gate.cjs: one FAIL fails the gate');
// the same call gate.cjs makes, on a temporary test that exits 1 (then one that exits 0)
const tag = `zz-gate-selftest-${process.pid}`, res = {};
try {
  for (const [k, body] of [['fail', 'process.exit(1);\n'], ['pass', 'process.exit(0);\n']]) {
    const f = `tests/${tag}-${k}.cjs`; fs.writeFileSync(path.join(ROOT, f), `// temporary (tests/release-gate-moves.cjs), removed after the run\n${body}`);
    res[k] = cp.spawnSync(process.execPath, ['scripts/run-tests.cjs', '--jobs', '1', '--no-retry', '--only', f], { cwd: ROOT, encoding: 'utf8', timeout: 120000 }).status;
  }
} finally { for (const k of ['fail', 'pass']) fs.rmSync(path.join(ROOT, `tests/${tag}-${k}.cjs`), { force: true }); }
assert.notEqual(res.fail, 0, 'run-tests exits non-zero when its only test exits 1 (so the gate prints FAIL)');
assert.equal(res.pass, 0, 'run-tests exits 0 when its only test passes');
console.log(`release-gate-moves: ${MOVE_GATES.length} skill-move gates listed, none quarantined; a test exiting 1 -> run-tests exit ${res.fail} -> gate FAIL; passing -> ${res.pass} — ok`);

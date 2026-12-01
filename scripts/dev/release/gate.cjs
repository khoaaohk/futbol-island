#!/usr/bin/env node
'use strict';
const L = require('./lib.cjs'), fs = require('fs'), path = require('path'), cp = require('child_process');
const c = L.cli(`
gate.cjs [--list] [--only=a,b] [--stop] [--tail=N] [--json=file]
  The load-path iteration gate: runs the tests named in gate-tests.txt, quietly and in sequence, through scripts/run-tests.cjs (one at a
  time: manifest flags / env / TS cache apply, quarantined tests are reported). Prints one line per test (PASS/FAIL/MISSING + seconds) and
  a total. Expect about 10-15 minutes. Names missing on the branch are MISSING and skipped. Exit 1 if any test FAILs.
  --list  show what would run   --only=a,b  just these   --stop  stop at the first failure   --tail=N  failure lines shown (default 12)
  This is the iteration gate, NOT a replacement for the full suite (npm run test:quiet) before a push. Run it from the checkout under test.`);
const ROOT = L.ROOT;
const names = fs.readFileSync(path.join(__dirname, 'gate-tests.txt'), 'utf8').split('\n').map(s => s.replace(/#.*/, '').trim()).filter(Boolean);
const pick = c.str('only', '') ? c.str('only').split(',') : names;
const fileOf = n => ['.cjs', '.mjs'].map(e => `tests/${n}${e}`).find(f => fs.existsSync(path.join(ROOT, f)));
if (c.opt.list) { for (const n of pick) console.log((fileOf(n) || 'MISSING ' + n)); process.exit(0); }
L.run('gate', async () => {
  const res = [], t0 = Date.now(), tail = c.num('tail', 12);
  for (const n of pick) {
    const f = fileOf(n); if (!f) { res.push({ name: n, status: 'MISSING', s: 0 }); console.log(`MISSING ${n}`); continue; }
    const t = Date.now();
    const r = cp.spawnSync(process.execPath, ['scripts/run-tests.cjs', '--jobs', '1', '--no-retry', '--only', f, '--tail', String(tail)], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 20 * 60 * 1000 });
    const out = (r.stdout || '') + (r.stderr || ''), s = +((Date.now() - t) / 1000).toFixed(1);
    const status = r.status === 0 ? 'PASS' : 'FAIL';
    res.push({ name: n, status, s, out: status === 'FAIL' ? out.split('\n').slice(-tail - 6).join('\n') : undefined });
    console.log(`${status} ${n} ${s}s`);
    if (status === 'FAIL') { console.log(res[res.length - 1].out.split('\n').map(l => '    ' + l).join('\n')); if (c.opt.stop) break; }
  }
  const total = +((Date.now() - t0) / 1000).toFixed(0), bad = res.filter(r => r.status === 'FAIL'), miss = res.filter(r => r.status === 'MISSING');
  const f = L.saveJson(c.opt, 'gate', res);
  return { ok: !bad.length, line: `gate ${bad.length ? 'FAIL' : 'PASS'} ${res.filter(r => r.status === 'PASS').length}/${res.length - miss.length} tests passed in ${total} s (${miss.length} missing: ${miss.map(r => r.name).join(',') || 'none'})${bad.length ? ' failed: ' + bad.map(r => r.name).join(',') : ''} json ${f}` };
});

#!/usr/bin/env node
'use strict';
const L = require('./lib.cjs'), fs = require('fs'), path = require('path'), cp = require('child_process');
const c = L.cli(`
gate.cjs --base=<served build> [--full] [--minutes=4] [--list] [--only=a,b] [--stop] [--tail=N] [--timeout=s] [--bake-from=<public/island dir>] [--json=file]
  The load-path iteration gate: runs the tests named in gate-tests.txt, quietly and in sequence, through scripts/run-tests.cjs (one at a
  time: manifest flags / env / TS cache apply, quarantined tests are reported). Prints one line per test (PASS/FAIL/MISSING + seconds) and
  a total. Expect about 10-15 minutes. Names missing on the branch are MISSING and skipped. Exit 1 if any test FAILs.
  --list  show what would run   --only=a,b  just these   --stop  stop at the first failure   --tail=N  failure lines shown (default 12)   --timeout=s  per-test limit (default 600; the runner's own 240 s is too short on a busy Mac: prebuilt-data needs about 5 min)
  Several tests read the island bake (public/island/current.json). If it is missing the gate copies it from --bake-from (same commit!)
  or, without that, runs the bake first (about 100 s, 4 GB, takes the heavy lock). A stale bake from another commit gives false results.
  REQUIRED last step (owner, Dec 3 2026): island-presence.cjs flies around the whole island on the served build --base and fails the gate
  if any part of the island is missing (desktop Chrome + iPhone; --full = all five profiles; --minutes = flight length, default 4). A
  run without --base cannot pass (gate FAIL). --only without 'island-presence' is a partial run and says so (not a release pass).
  This is the iteration gate, NOT a replacement for the full suite (npm run test:quiet) before a push. Run it from the checkout under test.`);
const ROOT = L.ROOT;
const names = fs.readFileSync(path.join(__dirname, 'gate-tests.txt'), 'utf8').split('\n').map(s => s.replace(/#.*/, '').trim()).filter(Boolean);
const pick = c.str('only', '') ? c.str('only').split(',') : names;
const testPick = pick.filter(n => n !== 'island-presence');
const fileOf = n => ['.cjs', '.mjs'].map(e => `tests/${n}${e}`).find(f => fs.existsSync(path.join(ROOT, f)));
if (c.opt.list) { for (const n of testPick) console.log((fileOf(n) || 'MISSING ' + n)); if (!c.str('only', '') || pick.includes('island-presence')) console.log('scripts/dev/release/island-presence.cjs (required, needs --base)'); process.exit(0); }
async function ensureBake() {
  const cur = path.join(ROOT, 'public/island/current.json'); if (fs.existsSync(cur)) return 'existing bake';
  const from = c.str('bake-from', '');
  if (from) { fs.mkdirSync(path.join(ROOT, 'public'), { recursive: true }); cp.execFileSync('cp', ['-R', path.resolve(from), path.join(ROOT, 'public/island')]); return 'bake copied from ' + from; }
  if (!(await L.waitSwap(9000, 600))) throw new Error('swap above 9000M: no bake run');
  await L.heavyLock(); cp.spawnSync(process.execPath, ['scripts/bake-island-build.cjs'], { cwd: ROOT, stdio: 'ignore', timeout: 12 * 60 * 1000 });
  if (!fs.existsSync(cur)) throw new Error('the bake failed (no public/island/current.json)'); return 'bake run';
}
L.run('gate', async () => {
  console.log(await ensureBake());
  const res = [], t0 = Date.now(), tail = c.num('tail', 12);
  for (const n of testPick) {
    const f = fileOf(n); if (!f) { res.push({ name: n, status: 'MISSING', s: 0 }); console.log(`MISSING ${n}`); continue; }
    const t = Date.now();
    const r = cp.spawnSync(process.execPath, ['scripts/run-tests.cjs', '--jobs', '1', '--no-retry', '--only', f, '--tail', String(tail), '--timeout', String(c.num('timeout', 600))], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 20 * 60 * 1000 });
    const out = (r.stdout || '') + (r.stderr || ''), s = +((Date.now() - t) / 1000).toFixed(1);
    const status = r.status === 0 ? 'PASS' : 'FAIL';
    res.push({ name: n, status, s, out: status === 'FAIL' ? out.split('\n').slice(-tail - 6).join('\n') : undefined });
    console.log(`${status} ${n} ${s}s`);
    if (status === 'FAIL') { console.log(res[res.length - 1].out.split('\n').map(l => '    ' + l).join('\n')); if (c.opt.stop) break; }
  }
  // the REQUIRED fly-around (island-presence.cjs): no --base = no pass
  const partial = !!c.str('only', '') && !pick.includes('island-presence');
  if (!partial) {
    const base = c.str('base', ''), t = Date.now();
    if (!base) { res.push({ name: 'island-presence', status: 'FAIL', s: 0, out: 'island-presence is required: pass --base=<served build> (e.g. http://localhost:9672)' }); console.log('FAIL island-presence 0s (no --base: the fly-around check is required)'); }
    else {
      const args = [path.join(__dirname, 'island-presence.cjs'), base, '--table', '--profiles=' + (c.opt.full ? 'desktop,bigdesk,deskwk,iphone,pixel' : 'desktop,iphone'), '--minutes=' + c.num('minutes', 4)];
      // rc-lag6 (Dec 3 2026): streamed, not spawnSync: each profile x variant result line shows as it finishes (rc-lag5 printed nothing for 45 min)
      const r = await new Promise(done => { const ch = cp.spawn(process.execPath, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }); let buf = '', part = '';
        const kill = setTimeout(() => ch.kill('SIGTERM'), 120 * 60 * 1000);
        const eat = d => { const t = String(d); buf += t; part += t; const ls = part.split('\n'); part = ls.pop(); for (const l of ls) if (/^(island-presence|  (desktop|bigdesk|deskwk|iphone|pixel) \S+ (PASS|FAIL))/.test(l)) console.log('    ' + l); };
        ch.stdout.on('data', eat); ch.stderr.on('data', d => { buf += String(d); }); ch.on('close', code => { clearTimeout(kill); done({ status: code, stdout: buf, stderr: '' }); }); });
      const out = (r.stdout || '') + (r.stderr || ''), status = r.status === 0 ? 'PASS' : 'FAIL', s = +((Date.now() - t) / 1000).toFixed(1);
      res.push({ name: 'island-presence', status, s, out: status === 'FAIL' ? out.split('\n').slice(-60).join('\n') : undefined });
      console.log(`${status} island-presence ${s}s`); if (status === 'FAIL') console.log(out.split('\n').slice(-60).map(l => '    ' + l).join('\n'));
    }
  }
  const total = +((Date.now() - t0) / 1000).toFixed(0), bad = res.filter(r => r.status === 'FAIL'), miss = res.filter(r => r.status === 'MISSING');
  const f = L.saveJson(c.opt, 'gate', res);
  return { ok: !bad.length, line: `gate ${bad.length ? 'FAIL' : 'PASS'} ${res.filter(r => r.status === 'PASS').length}/${res.length - miss.length} tests passed in ${total} s (${miss.length} missing: ${miss.map(r => r.name).join(',') || 'none'})${bad.length ? ' failed: ' + bad.map(r => r.name).join(',') : ''} json ${f}${partial ? ' (PARTIAL --only run: not a release pass, island-presence not run)' : ''}` };
});

#!/usr/bin/env node
'use strict';
const L = require('./lib.cjs'), fs = require('fs'), path = require('path'), cp = require('child_process');
const c = L.cli(`
gate.cjs --base=<served build> [--no-waivers] [--full] [--minutes=4] [--list] [--only=a,b] [--stop] [--tail=N] [--timeout=s] [--bake-from=<public/island dir>] [--json=file]
  The load-path iteration gate: runs the tests named in gate-tests.txt, quietly and in sequence, through scripts/run-tests.cjs (one at a
  time: manifest flags / env / TS cache apply, quarantined tests are reported). Prints one line per test (PASS/FAIL/MISSING + seconds) and
  a total. Expect about 10-15 minutes. Names missing on the branch are MISSING and skipped. Exit 1 if any test FAILs.
  --list  show what would run   --only=a,b  just these   --stop  stop at the first failure   --tail=N  failure lines shown (default 12)   --timeout=s  per-test limit (default 600; the runner's own 240 s is too short on a busy Mac: prebuilt-data needs about 5 min)
  Several tests read the island bake (public/island/current.json). If it is missing the gate copies it from --bake-from (same commit!)
  or, without that, runs the bake first (about 100 s, 4 GB, takes the heavy lock). A stale bake from another commit gives false results.
  REQUIRED last step (owner, Dec 3 2026): island-presence.cjs flies around the whole island on the served build --base and fails the gate
  if any part of the island is missing (desktop Chrome + iPhone; --full = all five profiles; --minutes = flight length, default 4). A
  run without --base cannot pass (gate FAIL). --only without 'island-presence' is a partial run and says so (not a release pass).
  WAIVERS (rc-lag12, Dec 4 2026): GATE_WAIVERS below names known island-presence failures that are accepted while their fix ships dark.
  A waived run passes only if EVERY failing presence row matches a waiver (rule + profile) and the waiver's guard still holds; any other
  failure fails the gate as before. --no-waivers ignores them. Each waiver is removed in the commit that flips its fix ON.
  This is the iteration gate, NOT a replacement for the full suite (npm run test:quiet) before a push. Run it from the checkout under test.`);
const ROOT = L.ROOT;
// Known, accepted island-presence failures (explicit + dated). REMOVE an entry in the commit that flips its fix ON.
// 2026-12-04 .. 12-05: arearefill-dark-B (empty chunks at B on the phone profiles while lag_arearefill was DARK) DELETED on Dec 5 2026
// (rc-lag19): lag_arearefill flipped ON and the presence tour returns from a far train ride by map travel like a player (B limit 0).
const GATE_WAIVERS = [];
function waive(json) { // -> null (no waiver applies) or { ids, rows } when every failing row is covered
  if (c.opt['no-waivers']) return null;
  let all; try { all = JSON.parse(fs.readFileSync(json, 'utf8')); } catch { return null; }
  const rows = [], ids = new Set();
  for (const r of all || []) for (const row of r.rows || []) {
    const w = GATE_WAIVERS.find(w => w.kind.test(row.kind || '') && w.profiles.includes(r.profile));
    if (!w) return null;
    if (!w.guard()) { console.log(`    waiver ${w.id} (${w.date}) no longer applies (its fix is ON): DELETE it from gate.cjs`); return null; }
    ids.add(w.id); rows.push(`${r.profile}/${r.variant}: ${row.kind} ${row.B || row.C || ''}`.slice(0, 220));
  }
  return rows.length ? { ids: [...ids], rows } : null;
}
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
  // night-fixes (Dec 6 2026): the gate holds _recovery-nov20/heavy.lock for its whole run (tests + the presence flight are load-sensitive)
  // instead of relying on the caller: taken here with an owner file (released on exit / SIGINT / SIGTERM by lib.cjs), unless the lock's
  // owner is one of this process's ancestors (the caller already took it). The bake below reuses it (re-entrant).
  if (!c.opt['no-lock']) { if (L.heavyLockHeldByCaller()) console.log('heavy lock: held by the caller'); else { await L.heavyLock('release-gate'); console.log('heavy lock: taken by the gate'); } }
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
  const stopped = () => c.opt.stop && res.some(r => r.status === 'FAIL');
  const partial = !!c.str('only', '') && !pick.includes('island-presence');
  // walk-start (Dec 7 2026): the new-player row: a fresh profile starts on the ground in walk mode at the square (desktop + iPhone);
  // returning + &walkstart=0 keep the jetpack arrival (ground-start.cjs). Needs --base like the presence flight; runs before it.
  if (!stopped() && (!partial || pick.includes('ground-start')) && c.str('base', '')) {
    const t = Date.now(), r = cp.spawnSync(process.execPath, [path.join(__dirname, 'ground-start.cjs'), c.str('base'), '--profiles=desktop,iphone'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 24, timeout: 30 * 60 * 1000 });
    const out = (r.stdout || '') + (r.stderr || ''), s = +((Date.now() - t) / 1000).toFixed(1), status = r.status === 0 ? 'PASS' : 'FAIL';
    res.push({ name: 'ground-start', status, s, out: status === 'FAIL' ? out.split('\n').slice(-12).join('\n') : undefined });
    console.log(`${status} ground-start ${s}s`); for (const l of out.split('\n').filter(l => /^  \S+ \S+ (PASS|FAIL)/.test(l))) console.log('    ' + l.slice(0, 240));
  }
  // lastspot (Dec 7 2026): the resume row: play to a far spot, reload warm -> starts there on the ground with nothing missing; Cache
  // Storage cleared -> the square (last-spot.cjs). The presence flight below stays deterministic: its profiles are clean (no saved spot).
  if (!stopped() && (!partial || pick.includes('last-spot-row')) && c.str('base', '')) {
    const t = Date.now(), r = cp.spawnSync(process.execPath, [path.join(__dirname, 'last-spot.cjs'), c.str('base'), '--profiles=desktop,iphone'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 24, timeout: 30 * 60 * 1000 });
    const out = (r.stdout || '') + (r.stderr || ''), s = +((Date.now() - t) / 1000).toFixed(1), status = r.status === 0 ? 'PASS' : 'FAIL';
    res.push({ name: 'lastspot', status, s, out: status === 'FAIL' ? out.split('\n').slice(-12).join('\n') : undefined });
    console.log(`${status} lastspot ${s}s`); for (const l of out.split('\n').filter(l => /^  \S+ \S+ (PASS|FAIL)/.test(l))) console.log('    ' + l.slice(0, 240));
  }
  if (!stopped() && !partial) {
    const base = c.str('base', ''), t = Date.now();
    if (!base) { res.push({ name: 'island-presence', status: 'FAIL', s: 0, out: 'island-presence is required: pass --base=<served build> (e.g. http://localhost:9672)' }); console.log('FAIL island-presence 0s (no --base: the fly-around check is required)'); }
    else {
      // rc-17 (Dec 5 2026): the presence rows are load-sensitive (the 6 s map-hold cap failed iphone/offline at load 15 on a game-identical
      // build). Wait (up to --load-wait minutes, default 60) for the 1-minute load average to drop under --max-load (default 6), and print
      // the load at the start; the run still goes ahead after the wait, flagged. TODO: also hold _recovery-nov20/heavy.lock while flying.
      { const os = require('os'), max = c.num('max-load', 6), until = Date.now() + c.num('load-wait', 60) * 60000; while (os.loadavg()[0] >= max && Date.now() < until) await new Promise(r => setTimeout(r, 30000));
        console.log(`island-presence starts at load ${os.loadavg().map(x => x.toFixed(1)).join(' ')}${os.loadavg()[0] >= max ? ` (STILL >= ${max}: a presence FAIL may be machine load; re-run calm)` : ''}`); }
      const pj = path.join(require('os').tmpdir(), 'fi-release', `gate-presence-${process.pid}-${Date.now()}.json`);
      const profiles = c.opt.full ? ['desktop', 'bigdesk', 'deskwk', 'iphone', 'pixel'] : ['desktop', 'iphone'];
      const variants = ['normal', 'offline'];
      const args = [path.join(__dirname, 'island-presence.cjs'), base, '--table', '--json=' + pj,
        '--profiles=' + profiles.join(','), '--variants=' + variants.join(','), '--minutes=' + c.num('minutes', 4)];
      // rc-lag6 (Dec 3 2026): streamed, not spawnSync: each profile x variant result line shows as it finishes (rc-lag5 printed nothing for 45 min)
      const r = await new Promise(done => { const ch = cp.spawn(process.execPath, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }); let buf = '', part = '';
        const kill = setTimeout(() => ch.kill('SIGTERM'), 120 * 60 * 1000);
        const eat = d => { const t = String(d); buf += t; part += t; const ls = part.split('\n'); part = ls.pop(); for (const l of ls) if (/^(island-presence|  (desktop|bigdesk|deskwk|iphone|pixel) \S+ (PASS|FAIL))/.test(l)) console.log('    ' + l); };
        ch.stdout.on('data', eat); ch.stderr.on('data', d => { buf += String(d); }); ch.on('close', code => { clearTimeout(kill); done({ status: code, stdout: buf, stderr: '' }); }); });
      const out = (r.stdout || '') + (r.stderr || ''), s = +((Date.now() - t) / 1000).toFixed(1);
      let status = r.status === 0 ? 'PASS' : 'FAIL';
      const wv = status === 'FAIL' ? waive(pj) : null;
      let problem = '';
      if (status === 'PASS') {
        try {
          const { verifyFlight } = require('./preview-devices.cjs');
          const records = JSON.parse(fs.readFileSync(pj, 'utf8'));
          for (const profile of profiles) for (const variant of variants) verifyFlight(records, profile, variant);
        } catch (err) {
          status = 'FAIL';
          problem = '\n' + err.message;
        }
      }
      if (wv) { status = 'PASS'; console.log(`    WAIVED (${wv.ids.join(',')}): every presence failure is a known, dated, accepted one:`); for (const l of wv.rows) console.log('      ' + l); }
      res.push({ name: 'island-presence', status, s, waived: wv || undefined, out: status === 'FAIL' ? (out + problem).split('\n').slice(-60).join('\n') : undefined });
      console.log(`${status} island-presence ${s}s${wv ? ' (WAIVED: ' + wv.ids.join(',') + ')' : ''}`); if (status === 'FAIL') console.log((out + problem).split('\n').slice(-60).map(l => '    ' + l).join('\n'));
    }
  }
  const total = +((Date.now() - t0) / 1000).toFixed(0), bad = res.filter(r => r.status === 'FAIL'), miss = res.filter(r => r.status === 'MISSING');
  const f = L.saveJson(c.opt, 'gate', res);
  return { ok: !bad.length, line: `gate ${bad.length ? 'FAIL' : 'PASS'} ${res.filter(r => r.status === 'PASS').length}/${res.length - miss.length} tests passed in ${total} s (${miss.length} missing: ${miss.map(r => r.name).join(',') || 'none'})${bad.length ? ' failed: ' + bad.map(r => r.name).join(',') : ''} json ${f}${res.some(r => r.waived) ? ' (island-presence WAIVED: ' + res.filter(r => r.waived).map(r => r.waived.ids.join(',')).join(',') + ', see GATE_WAIVERS)' : ''}${partial ? ' (PARTIAL --only run: not a release pass, island-presence not run)' : ''}` };
});

#!/usr/bin/env node
'use strict';
// noblock2 (Dec 3 2026, _recovery-nov20/NOBLOCK2-DEC2.md): the settled picture with lag_noblock ON must equal OFF.
//   node scripts/dev/release/noblock-picture.cjs <base> [--profiles=iphone,desktop] [--views=id,id] [--shots=dir] [--q=extra query]
// Runs views-diff.cjs twice on ONE served build: ON vs OFF, and OFF vs OFF (the same-build spread: NPCs, water, the feed move).
// A view FAILS when its ON/OFF mean is above max(1.0, 2 x its OFF/OFF mean + 0.5) and above views-diff's own per-view threshold
// logic is not used (that one is for releases). views-diff waits for area residency + 2.5 s + two equal shots, i.e. "everything had
// time to compile"; day views and the night view (main-night) both run. Earlier "9 / 12 views differ" (NOBLOCK-DEC2) came from an older
// copy of views-diff without the residency wait: the diffs were a camera still easing + a toast, not missing objects.
const cp = require('child_process'), path = require('path'), fs = require('fs'), os = require('os');
const args = process.argv.slice(2), pos = args.filter(a => !a.startsWith('--')), opt = k => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : ''; };
if (!pos[0]) { console.log('usage: noblock-picture.cjs <base> [--profiles=iphone,desktop] [--views=a,b] [--shots=dir] [--q=extra]'); process.exit(2); }
const base = pos[0], profiles = opt('profiles') || 'iphone,desktop', views = opt('views'), shots = opt('shots'), extra = opt('q') ? '&' + opt('q') : '';
const vd = path.join(__dirname, 'views-diff.cjs'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nbpic-'));
function run(qa, qb, tag) {
  const json = path.join(tmp, tag + '.json');
  const a = [vd, base, base, '--profiles=' + profiles, '--query-a=' + qa + extra, '--query-b=' + qb + extra, '--json=' + json];
  if (views) a.push('--views=' + views); if (shots && tag === 'onoff') a.push('--shots=' + shots);
  const r = cp.spawnSync(process.execPath, a, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
  let rows = []; try { const j = JSON.parse(fs.readFileSync(json, 'utf8')); rows = j.rows || j; } catch { throw new Error(tag + ': no json (' + (r.stdout || '').slice(-300) + ')'); }
  return rows;
}
const on = run('lag_noblock=1', 'lag_noblock=0', 'onoff'), same = run('lag_noblock=0', 'lag_noblock=0&nbpic=1', 'same');
const key = r => r.profile + ':' + r.view, sm = new Map(same.map(r => [key(r), r])); let bad = 0;
console.log('profile:view'.padEnd(28) + 'on/off'.padStart(8) + 'off/off'.padStart(9) + '  limit  verdict');
for (const r of on) { const s = sm.get(key(r)), sv = s && s.mean != null ? s.mean : 0, lim = Math.max(1, 2 * sv + .5), ok = r.size !== false && (r.mean ?? 99) <= lim; if (!ok) bad++;
  console.log(key(r).padEnd(28) + String(r.mean).padStart(8) + String(sv).padStart(9) + lim.toFixed(2).padStart(7) + '  ' + (ok ? 'same' : 'DIFF')); }
console.log(`noblock-picture ${bad ? 'FAIL' : 'PASS'} ${on.length - bad}/${on.length} views: ON = OFF within the same-build spread`);
process.exit(bad ? 1 : 0);

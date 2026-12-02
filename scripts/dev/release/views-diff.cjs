#!/usr/bin/env node
'use strict';
const L = require('./lib.cjs'), fs = require('fs'), path = require('path');
const VIEWS = [ // [id, x, z, yaw, time]; x = 'spawn' = no teleport; 'station' = trainRide.stationSpot(2,0). Edit here or pass --views=file.json.
  ['spawn', 'spawn'], ['main-1', 0, 0, 0], ['main-2', 80, -40, 0], ['plaza', 80, -105, 0], ['stadium-out', -205, 70, 0], ['stadium-in', -205, -30, 0] /* STADIUM in lib/town/westParkLayout.ts: centre -205,-30, bowl 124 x 164 */,
  ['harbour', 108, 196, 0], ['beach', -63, 94, 0], ['summit', 640, 130, 0], ['coral-cay', 619, -111, 0], ['train-station', 'station', 0, 0, 'day', 30] /* 6th = own mean threshold: a moving train */, ['main-night', 0, 0, 0, 'night'],
];
const c = L.cli(`
views-diff.cjs <baseA> <baseB> [--profiles=iphone,desktop] [--views=id,id|file.json] [--mean=3] [--shots[=dir]] [--query-a=q] [--query-b=q] [--spawn-teleport] [--table] [--json=file]
  --query-a / --query-b: extra query for A / B (e.g. the SAME build twice, --query-a=pb_snap=0 --query-b=pb_snap=1; env VD_QA / VD_QB also read).
  --spawn-teleport: the spawn view teleports to the spawn point (103, -20) first, so the intro camera's timing does not differ between runs.
  Pixel diff of 12 fixed views between two served builds (e.g. the live release and the candidate): ${VIEWS.map(v => v[0]).join(', ')}.
  Each view = Play, ?time=day (night for main-night), seeded Math.random, __fi2.teleport, 2.5 s settle, screenshot. Profiles: iphone = WebKit
  iPhone 13, desktop = Chrome 1440x900. Prints max + mean absolute channel difference per view (0-255) and flags mean > --mean (default 3).
  Quiet by default: only the numbers. --shots[=dir] also writes A / B / diff PNGs (default dir ~/Desktop/views-diff).
  Calibrate the noise floor first: run with the SAME base twice (animated NPCs / water move: a few units of mean noise is normal).
  Runtime about 3-5 min per profile per build. PASS = no view above the mean threshold and the sizes match. Points: stadium from westParkLayout STADIUM; look at --shots once after changing any view.`);
const A = L.baseUrl(c.pos[0]), B = L.baseUrl(c.pos[1]), TH = c.num('mean', 3);
const QA = c.str('query-a', process.env.VD_QA || ''), QB = c.str('query-b', process.env.VD_QB || ''), SPAWN_TP = !!c.opt['spawn-teleport'];
const withQ = (q) => (q ? '&' + q.replace(/^[?&]+/, '') : '');
let views = VIEWS; const vs = c.str('views', '');
if (vs) views = vs.endsWith('.json') ? JSON.parse(fs.readFileSync(vs, 'utf8')) : VIEWS.filter(v => vs.split(',').includes(v[0]));
const SEED = () => { let a = 123456789; Math.random = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

async function shootAll(base, profile, query = '') {/* A and B may be the same served build with two queries */
  const out = {}, b = await L.launch(L.PROFILES[profile].eng);
  try {
    const ctx = await L.newContext(b, profile, { welcome: true }); await ctx.addInitScript(SEED);
    for (const time of ['day', 'night']) {
      const mine = views.filter(v => (v[4] || 'day') === time); if (!mine.length) continue;
      const p = await ctx.newPage(); await L.openTitle(p, base, 'time=' + time + withQ(query));
      const r = await L.play(p, { timeout: 200000 }); if (!r.ok) throw new Error(`${base} ${profile}: not playable`);
      await p.waitForTimeout(2500);
      for (const [id, x, z, yaw] of mine) {
        if (x === 'spawn' && SPAWN_TP) await p.evaluate(() => { const f = window.__fi2; if (f.flight && f.rideRef && f.rideRef.current !== 'jetpack') f.flight.height = 0; f.teleport(103, -20, 0); });
        if (x !== 'spawn') await p.evaluate(([x, z, yaw]) => { const f = window.__fi2; if (x === 'station') { const s = f.trainRide.stationSpot(2, 0); x = s.x; z = s.z; yaw = s.yaw; } if (f.flight && f.rideRef && f.rideRef.current !== 'jetpack') f.flight.height = 0; f.teleport(x, z, yaw || 0); }, [x, z, yaw]);
        await p.waitForTimeout(1200); { const t = Date.now(); while (Date.now() - t < 90000) { const a = await p.evaluate(() => window.__fiArea ? window.__fiArea() : null).catch(() => null); if (!a || a.phase === 'off' || (a.phase === 'resident' && !a.pending && !a.queue)) break; await p.waitForTimeout(500); } } // area-load-2: wait for residency
        await p.waitForTimeout(2500);
        // far views stream chunks in: re-shoot until two shots 1 s apart agree (mean < 0.3), at most 6 tries
        let prev = await p.screenshot({ type: 'png' }), cur = prev;
        for (let k = 0; k < 6; k++) { await p.waitForTimeout(1000); cur = await p.screenshot({ type: 'png' }); const d = diff(prev, cur); prev = cur; if (d.size && d.mean < 0.3) break; }
        out[id] = cur;
      }
      await p.close();
    }
  } finally { await b.close(); }
  return out;
}
function diff(pa, pb) {
  const { PNG } = require(path.join(L.ROOT, 'node_modules/pngjs')), a = PNG.sync.read(pa), b = PNG.sync.read(pb);
  if (a.width !== b.width || a.height !== b.height) return { size: false };
  const d = new PNG({ width: a.width, height: a.height }); let max = 0, sum = 0;
  for (let i = 0; i < a.data.length; i += 4) { let m = 0; for (let k = 0; k < 3; k++) { const v = Math.abs(a.data[i + k] - b.data[i + k]); sum += v; if (v > m) m = v; } if (m > max) max = m; const e = Math.min(255, m * 4); d.data[i] = e; d.data[i + 1] = e; d.data[i + 2] = e; d.data[i + 3] = 255; }
  return { size: true, max, mean: +(sum / (a.width * a.height * 3)).toFixed(2), png: PNG.sync.write(d) };
}
L.run('views-diff', async () => {
  const profiles = c.str('profiles', 'iphone,desktop').split(','), rows = [];
  const dir = c.opt.shots ? (typeof c.opt.shots === 'string' ? c.opt.shots : path.join(process.env.HOME, 'Desktop/views-diff')) : null; if (dir) fs.mkdirSync(dir, { recursive: true });
  for (const pf of profiles) {
    const sa = await shootAll(A, pf, QA), sb = await shootAll(B, pf, QB);
    for (const [id] of views) {
      const d = diff(sa[id], sb[id]); rows.push({ profile: pf, view: id, size: d.size, max: d.max, mean: d.mean, flag: !d.size || d.mean > (views.find(v => v[0] === id)[5] || TH) ? 'DIFF' : '' });
      if (dir) { fs.writeFileSync(path.join(dir, `${pf}-${id}-A.png`), sa[id]); fs.writeFileSync(path.join(dir, `${pf}-${id}-B.png`), sb[id]); if (d.png) fs.writeFileSync(path.join(dir, `${pf}-${id}-diff.png`), d.png); }
    }
  }
  const f = L.saveJson(c.opt, 'views-diff', rows);
  if (c.opt.table) console.log(L.table(rows, ['profile', 'view', 'size', 'max', 'mean', 'flag']));
  const bad = rows.filter(r => r.flag);
  return { ok: !bad.length, line: `views-diff ${bad.length ? 'FAIL' : 'PASS'} ${rows.length - bad.length}/${rows.length} views within mean ${TH} (max mean ${Math.max(0, ...rows.map(r => r.mean || 0))})` + (bad.length ? ' over: ' + bad.map(r => r.profile + ':' + r.view).join(',') : '') + (dir ? ' shots ' + dir : '') + ` json ${f}` };
});

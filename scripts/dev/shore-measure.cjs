#!/usr/bin/env node
'use strict';
// lag_shore (Dec 3 2026, _recovery-nov20/SHORE-PREBAKE-DEC3.md): the longest main-thread stall (rAF gap) between `game:interactive` and +5 s,
// time to controllable, the shore beacon lines and (Chrome) the JS heap peak, `&lag_shore=0` vs the default, on one served build.
// usage: node scripts/dev/shore-measure.cjs <base> [--profiles=iphone,pixel,desktop] [--runs=3] [--query=extra] [--net=slow4g] [--offline-file]
//   pixel = Chrome Pixel 7 with 4x CPU (CDP); iphone = WebKit iPhone 13 (no CPU throttle in WebKit); --offline-file aborts /island/p/shore-field-*.
const L = require('./release/lib.cjs');
const c = L.cli(`shore-measure.cjs <base> [--profiles=iphone,pixel,desktop] [--runs=3] [--query=q] [--net=slow4g] [--offline-file] [--no-cache-storage]`);
const base = L.baseUrl(c.pos[0]), profiles = c.str('profiles', 'iphone,pixel,desktop').split(','), N = c.num('runs', 3), extra = c.str('query', ''), net = c.str('net', '');
const PROBE = () => { const W = window; W.__sm = { gaps: [], heap: 0 }; let last = 0;
  const f = t => { const now = Date.now(); if (last && now - last > 24) W.__sm.gaps.push([last, now - last]); last = now; try { const m = performance.memory; if (m && m.usedJSHeapSize > W.__sm.heap) W.__sm.heap = m.usedJSHeapSize; } catch {} requestAnimationFrame(f); };
  requestAnimationFrame(f); };
L.run('shore-measure', async () => {
  const rows = [];
  for (const prof of profiles) {
    const eng = L.PROFILES[prof].eng, b = await L.launch(eng);
    for (let r = 0; r < N; r++) for (const q of ['lag_shore=0', '']) {
      const ctx = await L.newContext(b, prof, { welcome: true }); await ctx.addInitScript(PROBE);
      if (c.has && c.has('no-cache-storage') || process.argv.includes('--no-cache-storage')) await ctx.addInitScript(() => { try { delete window.caches; Object.defineProperty(window, 'caches', { value: undefined }); } catch {} });
      const p = await ctx.newPage(); const W = L.watch(p);
      if (process.argv.includes('--offline-file')) await p.route(/shore-field-/, rt => rt.abort());
      if (prof === 'pixel') await L.cdp(p, { cpu: 4, net: net || undefined }); else if (net && eng === 'chrome') await L.cdp(p, { net });
      const qq = [q, extra].filter(Boolean).join('&');
      await L.openTitle(p, base, qq); const pl = await L.play(p);
      await p.waitForTimeout(8000);
      const res = await p.evaluate(() => { let rec = null; try { rec = JSON.parse(localStorage.getItem('fi2-load-beacon-v1')); } catch {} const sm = window.__sm;
        const step = n => { const s = rec && rec.steps.find(x => x[0] === n || x[0].startsWith(n)); return s ? rec.t0 + s[1] : null; };
        const gi = step('game:interactive'), win = gi ? sm.gaps.filter(g => g[0] + g[1] > gi && g[0] < gi + 5000) : [];
        const lines = rec ? rec.steps.filter(s => /^shore:|^area:shore|^town:fallback shore/.test(s[0])).map(s => `${s[0]}@${gi ? ((rec.t0 + s[1] - gi) / 1000).toFixed(2) : s[1]}`) : [];
        const top = win.slice().sort((a, b) => b[1] - a[1]).slice(0, 3).map(g => `${g[1]}@${((g[0] - gi) / 1000).toFixed(2)}`);
        return { gi: !!gi, maxGap: win.reduce((m, g) => Math.max(m, g[1]), 0), top, lines, heapMB: sm.heap ? +(sm.heap / 1048576).toFixed(1) : null }; });
      rows.push({ prof, run: r + 1, q: q || 'default', ctrl: pl.playToReady, ...res, errs: W.errs.length });
      console.log(JSON.stringify(rows[rows.length - 1]));
      await ctx.close();
    }
    await b.close();
  }
  const agg = {};
  for (const r of rows) { const k = r.prof + ' ' + r.q; (agg[k] ??= []).push(r); }
  for (const [k, rs] of Object.entries(agg)) { const med = a => { const s = a.filter(x => x != null).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
    console.log(`${k.padEnd(22)} maxGap ${rs.map(r => r.maxGap).join('/')} (med ${med(rs.map(r => r.maxGap))})  ctrl ${rs.map(r => r.ctrl).join('/')}  heapMB ${rs.map(r => r.heapMB).join('/')}`); }
  L.saveJson({}, 'shore-measure', rows);
  return { ok: true, line: 'shore-measure done ' + rows.length + ' runs' };
});

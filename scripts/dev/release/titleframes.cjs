#!/usr/bin/env node
'use strict';
// title-smooth (Dec 2 2026): per-frame timeline of the first N s on the title (no taps), each long frame attributed to its cause.
const L = require('./lib.cjs');
const c = L.cli(`
titleframes.cjs <baseUrl> [--profiles=iphone,deskwk,pixel] [--secs=15] [--runs=N] [--query=q] [--over=50] [--table] [--json=file] [--welcome]
  Sits on /play's title for --secs (no taps) and records every animation frame (rAF deltas), the fi: marks, the load beacon's steps
  (w:<builder step>), each webpack chunk's script execution (src, size) and every module factory's evaluation time (wrapped at push,
  self time per module), Chrome long tasks + long-animation-frame script attribution. Each frame > --over ms is attributed:
  'eval <chunk> <ms>' (module evaluation inside the frame), 'parse <chunk>' (a chunk script executed), 'step <w:...>' (builder step),
  'mark <fi:...>' (warm phases: compile, upload), 'loaf <url>' (Chrome). Profiles: iphone = WebKit iPhone 13, deskwk = WebKit 1440x900,
  pixel = Chrome Pixel 7 with 4x CPU, desktop = Chrome 1440x900. Summary per run: frames > 100 / > 50 ms, longest frame.`);
const base = L.baseUrl(c.pos[0]);
const profiles = c.str('profiles', 'iphone').split(','), N = c.num('runs', 1), SECS = c.num('secs', 15), OVER = c.num('over', 50);

const PROBE = () => {
  const W = window, now = () => performance.now();
  const R = W.__tf = { fr: [], mods: [], chunks: [], steps: [], lt: [], loaf: [] };
  let last = now(); const raf = t => { R.fr.push([Math.round(t), Math.round(t - last)]); last = t; requestAnimationFrame(raf); }; requestAnimationFrame(raf);
  // module evaluation: wrap every factory as webpack registers it (self time = own time minus nested requires)
  const stack = [];
  const wrapData = data => {
    try {
      const src = (document.currentScript && document.currentScript.src || '').replace(/^.*\/chunks\//, '');
      R.chunks.push([Math.round(now()), src, data[0] && data[0][0]]);
      const mods = data[1];
      for (const id of Object.keys(mods)) {
        const f = mods[id];
        if (typeof f !== 'function') continue;
        mods[id] = function () {
          const t = now(); stack.push(0);
          try { return f.apply(this, arguments); } finally {
            const d = now() - t, kids = stack.pop(); if (stack.length) stack[stack.length - 1] += d;
            const self = d - kids; if (self > 0.5) R.mods.push([Math.round(t), +self.toFixed(1), id, src]);
          }
        };
      }
    } catch {}
  };
  const arr = [];
  let cur = function (data) { wrapData(data); return Array.prototype.push.call(arr, data); };
  Object.defineProperty(arr, 'push', { configurable: true, get: () => cur, set: f => { cur = function (data) { wrapData(data); return f.apply(this, arguments); }; } });
  W.webpackChunk_N_E = arr;
  // load beacon writes (w:<step> builder steps) with the time they were written
  try {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'fi2-load-beacon-v1') { try { const s = String(v), i = s.lastIndexOf('["'); if (i >= 0) R.steps.push([Math.round(now()), s.slice(i + 2, s.indexOf('"', i + 2))]); } catch {} }
      return set.apply(this, arguments);
    };
  } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) R.lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch {}
  try {
    new PerformanceObserver(l => {
      for (const e of l.getEntries()) R.loaf.push([Math.round(e.startTime), Math.round(e.duration), (e.scripts || []).slice(0, 4).map(s => [Math.round(s.duration), (s.sourceURL || '').replace(/^.*\/chunks\//, '').slice(0, 40), (s.invoker || '').slice(0, 40), Math.round(s.forcedStyleAndLayoutDuration || 0)])]);
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch {}
};

function attribute(R, sizes, over) {
  const marks = R.marks, out = [];
  for (const [t, d] of R.fr) {
    if (d <= over || t > SECS * 1000) continue;
    const a = t - d, b = t, causes = [];
    const ev = {};
    for (const [mt, self, id, src] of R.mods) if (mt >= a - 1 && mt <= b) { const k = src || '?'; ev[k] = ev[k] || { ms: 0, top: [] }; ev[k].ms += self; ev[k].top.push([self, id]); }
    for (const [k, v] of Object.entries(ev)) { v.top.sort((x, y) => y[0] - x[0]); causes.push(`eval ${k.slice(0, 28)}(${sizes[k] ? Math.round(sizes[k] / 1024) + 'K' : '?'}) ${Math.round(v.ms)}ms top ${v.top.slice(0, 3).map(x => x[1] + ':' + Math.round(x[0])).join(',')}`); }
    for (const [ct, src] of R.chunks) if (ct >= a - 1 && ct <= b) causes.push(`parse ${String(src).slice(0, 28)}(${sizes[src] ? Math.round(sizes[src] / 1024) + 'K' : '?'})`);
    const st = R.steps.filter(s => s[0] >= a && s[0] <= b).map(s => s[1]);
    const prev = R.steps.filter(s => s[0] < a).pop();
    if (st.length) causes.push('steps ' + st.slice(0, 5).join(' '));
    else if (prev) causes.push('in ' + prev[1]);
    const mk = marks.filter(m => m[0] >= a && m[0] <= b).map(m => m[1]);
    if (mk.length) causes.push('marks ' + mk.slice(0, 5).join(' '));
    for (const lf of R.loaf) if (lf[0] < b && lf[0] + lf[1] > a) causes.push('loaf ' + lf[2].map(s => s[0] + 'ms ' + s[1] + ' ' + s[2]).join(' | '));
    out.push({ t: Math.round(a), ms: d, cause: causes.join(' ; ') || 'unattributed (GC / style / layout / decode / compile)' });
  }
  return out;
}

async function visit(profile, run) {
  const real = profile === 'deskwk' ? 'desktop' : profile, eng = profile === 'deskwk' ? 'webkit' : L.PROFILES[real].eng;
  const b = await L.launch(eng);
  try {
    const ctx = await L.newContext(b, real, { welcome: !!c.opt.welcome }); await ctx.addInitScript(PROBE);
    const p = await ctx.newPage(); const w = L.watch(p);
    if (profile === 'pixel') { const s = await p.context().newCDPSession(p); await s.send('Emulation.setCPUThrottlingRate', { rate: 4 }); }
    await L.openTitle(p, base, c.str('query', ''));
    const t0 = await p.evaluate(() => performance.now());
    await p.waitForTimeout(Math.max(0, SECS * 1000 - t0 + 300));
    const R = await p.evaluate(() => { const R = window.__tf; R.marks = performance.getEntriesByType('mark').filter(m => m.name.startsWith('fi:')).map(m => [Math.round(m.startTime), m.name.slice(3, 40)]); R.res = performance.getEntriesByType('resource').filter(e => /\/chunks\//.test(e.name)).map(e => [e.name.replace(/^.*\/chunks\//, ''), e.encodedBodySize || e.transferSize || 0, e.decodedBodySize || 0]); return R; });
    await ctx.close();
    const sizes = {}; for (const [n, , dec] of R.res) sizes[n] = dec;
    const fr = R.fr.filter(x => x[0] < SECS * 1000 && x[0] > 300), d = fr.map(x => x[1]);
    const long = attribute(R, sizes, OVER);
    // module evaluation per chunk overall (ms) and the longest single synchronous eval run (modules back to back)
    const per = {}; for (const [, self, , src] of R.mods) per[src] = (per[src] || 0) + self;
    const topChunks = Object.entries(per).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, v]) => `${k.slice(0, 26)} ${Math.round(v)}ms ${sizes[k] ? Math.round(sizes[k] / 1024) + 'K' : ''}`);
    const marks = R.marks.filter(m => /warm:(start|built|parked|compile-start|compile-end|ready)|game-chunk|fl:title|prefetch:start/.test(m[1])).map(m => m[1] + '@' + (m[0] / 1000).toFixed(1));
    return { profile, run, frames: fr.length, over100: d.filter(x => x > 100).length, over50: d.filter(x => x > 50).length, max: Math.max(0, ...d), long, topChunks, marks, errs: w.errs.length };
  } finally { await b.close(); }
}

L.run('titleframes', async () => {
  const rows = [];
  for (let r = 0; r < N; r++) for (const profile of profiles) rows.push(await visit(profile, r + 1));
  const f = L.saveJson(c.opt, 'titleframes', rows);
  if (c.opt.table || c.opt.verbose) for (const r of rows) {
    console.log(`${r.profile} run ${r.run}: frames ${r.frames}, >100 ms ${r.over100}, >50 ms ${r.over50}, longest ${r.max} ms; marks ${r.marks.join(' ')}`);
    console.log('  eval by chunk: ' + r.topChunks.join(' | '));
    for (const x of r.long.sort((a, b) => b.ms - a.ms).slice(0, c.num('top', 12))) console.log(`  ${String(x.ms).padStart(4)} ms @${(x.t / 1000).toFixed(2)}s  ${x.cause.slice(0, 330)}`);
  }
  return { ok: rows.length > 0, line: `titleframes ${rows.map(r => `${r.profile}#${r.run} >100:${r.over100} >50:${r.over50} max:${r.max}`).join(' ; ')} json ${f}` };
});

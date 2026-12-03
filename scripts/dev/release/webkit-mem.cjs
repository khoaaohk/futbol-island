#!/usr/bin/env node
'use strict';
const L = require('./lib.cjs');
const c = L.cli(`
webkit-mem.cjs <baseUrl> [query] [--runs=N] [--max=MB] [--title] [--at=10,30,120] [--table] [--json=file]
  WebKit (iPhone 13 emulation) WebContent process footprint, the number iOS kills on, measured with macOS 'footprint' (phys_footprint, MB).
  default   Play -> before frame 0 / peak / +20 s after controllable, N runs (default 1, about 60-90 s each).
  --title   sit on the title and sample at 10 / 30 / 120 s (--at=a,b,c to shorten) + the maximum seen.
  query     extra query for /play, e.g. prebuilt=0   --max=MB  FAIL if peak (or title max) exceeds it (default: report only)
  Known limits: headless macOS WebKit, not a real iPhone; the footprint ceiling on a 4 GB iPhone is lower than the Mac's.`);
const base = L.baseUrl(c.pos[0]), query = c.pos[1] || '', N = c.num('runs', 1), MAX = c.num('max', Infinity);
const at = c.str('at', '10,30,120').split(',').map(Number);

async function oneRun() {
  const sample = L.footprintSampler(), b = await L.launch('webkit');
  try {
    const ctx = await L.newContext(b, 'iphone', { welcome: true }), p = await ctx.newPage(); sample();
    await L.openTitle(p, base, query);
    const t0 = Date.now(), el = () => (Date.now() - t0) / 1000;
    if (c.opt.title) {
      const T = {}; let max = 0;
      for (const a of at) { while (el() < a) { max = Math.max(max, sample()); await p.waitForTimeout(1000); } T['t' + a] = sample(); max = Math.max(max, T['t' + a]); }
      return { mode: 'title', ...T, max };
    }
    const S = []; let f0 = null, tReady = null; const tp0 = Date.now(), t = () => (Date.now() - tp0) / 1000;
    const tap = async l => { try { if (await l.count() && await l.first().isVisible()) await l.first().click({ timeout: 1500 }); } catch {} };
    const before = sample();
    while (t() < 240) {
      const v = sample(); S.push([t(), v]);
      if (f0 === null && await p.evaluate(() => performance.getEntriesByName('fi:town:frame0-end').length > 0).catch(() => false)) f0 = t();
      if (!tReady && await p.evaluate(L.READY).catch(() => false)) tReady = t();
      if (tReady && t() - tReady >= 20) break;
      if (!tReady) { await tap(p.locator('[data-title-start]')); await tap(p.getByRole('button', { name: 'Get my code' })); await tap(p.getByRole('button', { name: 'I saved it' })); await tap(p.getByRole('button', { name: /^Play/ })); }
      await p.waitForTimeout(200);
    }
    const pre = S.filter(s => f0 !== null && s[0] < f0).pop();
    return { mode: 'play', ready: tReady !== null, title: before, beforeF0: pre ? pre[1] : null, peak: Math.max(...S.map(s => s[1])), plus20: S[S.length - 1][1], procs: sample.mine(), otherProcs: sample.late(), f0s: f0 && +f0.toFixed(1), readyS: tReady && +tReady.toFixed(1) };
  } finally { await b.close(); }
}
L.run('webkit-mem', async () => {
  const runs = []; for (let i = 0; i < N; i++) runs.push(await oneRun());
  const f = L.saveJson(c.opt, 'webkit-mem', runs);
  if (c.opt.table) console.log(L.table(runs, c.opt.title ? ['mode', ...at.map(a => 't' + a), 'max'] : ['mode', 'ready', 'title', 'beforeF0', 'peak', 'plus20', 'f0s', 'readyS']));
  const worst = Math.max(...runs.map(r => (r.mode === 'title' ? r.max : r.peak) || 0)), ok = runs.every(r => r.mode === 'title' || r.ready) && worst <= MAX && worst > 0;
  const l = c.opt.title ? `title ${at.map(a => `${a}s=${runs[0]['t' + a]}`).join(' ')} max ${worst} MB` : `before-f0 ${runs.map(r => r.beforeF0).join('/')} peak ${runs.map(r => r.peak).join('/')} +20s ${runs.map(r => r.plus20).join('/')} MB`;
  return { ok, line: `webkit-mem ${ok ? 'PASS' : 'FAIL'} ${N} run(s) ${l}${MAX < Infinity ? ' (limit ' + MAX + ')' : ''} json ${f}` };
});

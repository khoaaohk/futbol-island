#!/usr/bin/env node
'use strict';
const L = require('./lib.cjs');
const c = L.cli(`
timings.cjs <baseUrl> [--profiles=iphone,pixel,desktop] [--dwell=0,1,3,6,20] [--runs=N] [--no-warm] [--query=q] [--table] [--json=file] [--max-ctrl=s] [--salt-js=file]
  Play -> frame 0 / controllable, per title dwell (seconds sitting on the title before the first tap), cold (fresh context) then warm
  (same context, second visit). Profiles: iphone = WebKit iPhone 13, pixel = Chrome Pixel 7 with 4x CPU, desktop = Chrome 1440x900.
  Per row: tapPill = tap on Play -> pill pressed (data-loading), f0 = tap -> fi:town:frame0-end, ctrl = tap -> controllable (wallet + __fi2.world),
  fullSits = seconds the pill's fill read 100% before the game was controllable, titleBlock = longest rAF gap (ms) while on the title.
  Cheapest: --profiles=iphone --dwell=0 --no-warm (about 25 s). Full default = 3 profiles x 5 dwells x cold+warm (about 25-40 min, run in the background).
  card = tap -> the loading card starts leaving ([data-main-island-loading] exiting / gone). --salt-js=<file exporting SALT>: cold shaders
  (a per-run never-true statement in every shader, so no browser / OS shader cache hits; harness only).
  PASS = every row got controllable (and ctrl <= --max-ctrl if given). Headless emulation, not a real phone; Chrome pixel uses the device build.`);
const base = L.baseUrl(c.pos[0]);
const profiles = c.str('profiles', 'iphone,pixel,desktop').split(','), dwells = c.str('dwell', '0,1,3,6,20').split(',').map(Number), N = c.num('runs', 1), MAXC = c.num('max-ctrl', Infinity);

const SALTJS = c.str('salt-js', ''), SALT = SALTJS ? require(require('path').resolve(SALTJS)).SALT : null;
const PROBE = () => {
  const W = window; W.__tm = { gaps: [], fill: [], click: null, pressed: null, ready: null, full: null, card: null, cardSeen: false };
  let last = performance.now(); const raf = t => { const g = t - last; if (g > 60) W.__tm.gaps.push([t, Math.round(g)]); last = t; requestAnimationFrame(raf); }; requestAnimationFrame(raf);
  // rc-dark (Dec 1): pressed = the first animation frame after data-loading appears (MutationObserver + rAF), not the 50 ms poll below:
  // with the island ready at the tap (title warm parked) Town's synchronous mount starts right after that frame and the poll could only
  // run ~1 s later (it read 1.0-1.1 s for a pill painted in ~10 ms)
  try { new MutationObserver(() => { if (W.__tm.pressed === null && W.__tm.seen !== true && document.querySelector('[data-landing-play][data-loading]')) { W.__tm.seen = true; requestAnimationFrame(t => { if (W.__tm.pressed === null) W.__tm.pressed = t; }); } }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-loading'] }); } catch {}
  document.addEventListener('click', e => { if (W.__tm.click === null && e.target && e.target.closest && e.target.closest('[data-landing-play]')) W.__tm.click = performance.now(); }, true);
  setInterval(() => {
    const t = performance.now(), b = document.querySelector('[data-landing-play][data-loading]');
    if (b && W.__tm.pressed === null && W.__tm.seen !== true) W.__tm.pressed = t;
    if (b) { const m = /(\d+)%/.exec(b.getAttribute('aria-label') || ''); if (m && +m[1] >= 100 && W.__tm.full === null) W.__tm.full = t; }
    { const cd = document.querySelector('[data-main-island-loading]'); if (cd && !/exiting/.test(String(cd.className))) W.__tm.cardSeen = true; else if (W.__tm.cardSeen && W.__tm.card === null) W.__tm.card = t; }
    if (W.__tm.ready === null && document.querySelector('[data-job-wallet]') && W.__fi2 && W.__fi2.world && W.__fi2.teleport) W.__tm.ready = t;
  }, 50);
};
async function visit(ctx, profile, dwell, label) {
  const p = await ctx.newPage(); const w = L.watch(p);
  await L.openTitle(p, base, c.str('query', ''));
  if (profile === 'pixel') await L.cdp(p, { cpu: 4 });
  await p.waitForTimeout(dwell * 1000);
  const t0 = Date.now(); let ok = false;
  while (Date.now() - t0 < 200000) {
    if (await p.evaluate(() => window.__tm && window.__tm.ready !== null && (window.__tm.card !== null || !window.__tm.cardSeen)).catch(() => false)) { ok = true; break; }
    const pill = p.locator('[data-landing-play]:not([data-loading])');
    for (const s of ['[data-title-start]']) { const l = p.locator(s); if (await l.count() && await l.first().isVisible().catch(() => false)) await l.first().click({ timeout: 1500 }).catch(() => {}); }
    for (const n of ['Get my code', 'I saved it']) { const b = p.getByRole('button', { name: n }); if (await b.count().catch(() => 0) && await b.first().isVisible().catch(() => false)) await b.first().click({ timeout: 1500 }).catch(() => {}); }
    if (await pill.count().catch(() => 0) && await pill.first().isVisible().catch(() => false)) await pill.first().click({ timeout: 1500 }).catch(() => {});
    await p.waitForTimeout(300);
  }
  const m = await p.evaluate(() => { const T = window.__tm || {}; const f0 = performance.getEntriesByName('fi:town:frame0-end')[0]; return { ...T, f0: f0 ? f0.startTime : null }; }).catch(() => ({}));
  await p.waitForTimeout(500);
  const s = x => (x !== null && x !== undefined && m.click !== null ? +((x - m.click) / 1000).toFixed(2) : null);
  const titleBlock = Math.max(0, ...(m.gaps || []).filter(g => m.click === null || g[0] < m.click).map(g => g[1]));
  await p.close();
  return { profile, dwell, temp: label, ok: ok && m.ready !== null, tapPill: s(m.pressed) === null ? null : +(s(m.pressed) * 1000).toFixed(0), f0: s(m.f0), ctrl: s(m.ready), card: s(m.card), fullSits: m.full !== null && m.ready !== null ? +((m.ready - m.full) / 1000).toFixed(1) : null, titleBlock, errs: w.errs.length };
}
L.run('timings', async () => {
  const rows = [];
  for (const profile of profiles) for (const dwell of dwells) for (let r = 0; r < N; r++) {
    const b = await L.launch(L.PROFILES[profile].eng);
    try {
      const ctx = await L.newContext(b, profile, { welcome: true }); await ctx.addInitScript(PROBE); if (SALT) await ctx.addInitScript(SALT, 1000 + Math.floor(Math.random() * 899000));
      rows.push({ run: r + 1, ...(await visit(ctx, profile, dwell, 'cold')) });
      if (!c.opt['no-warm']) rows.push({ run: r + 1, ...(await visit(ctx, profile, dwell, 'warm')) });
    } finally { await b.close(); }
  }
  const f = L.saveJson(c.opt, 'timings', rows);
  if (c.opt.table) console.log(L.table(rows, ['profile', 'dwell', 'temp', 'run', 'ok', { name: 'tapPill ms', get: r => r.tapPill }, { name: 'f0 s', get: r => r.f0 }, { name: 'ctrl s', get: r => r.ctrl }, { name: 'card s', get: r => r.card }, { name: 'fullSits s', get: r => r.fullSits }, { name: 'titleBlock ms', get: r => r.titleBlock }, 'errs']));
  const bad = rows.filter(r => !r.ok || (r.ctrl || 0) > MAXC), worst = Math.max(0, ...rows.map(r => r.ctrl || 0)), blk = Math.max(0, ...rows.map(r => r.titleBlock));
  return { ok: !bad.length && rows.length > 0, line: `timings ${bad.length ? 'FAIL' : 'PASS'} ${rows.length - bad.length}/${rows.length} rows controllable, worst ctrl ${worst} s, longest title block ${blk} ms, max fill-at-full ${Math.max(0, ...rows.map(r => r.fullSits || 0))} s json ${f}` };
});

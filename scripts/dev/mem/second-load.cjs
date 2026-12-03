#!/usr/bin/env node
'use strict';
// mem-unload (Dec 2): WebKit iPhone profile, footprint of the page's WebContent + GPU processes across a SECOND game load in
// the same tab. node scripts/dev/mem/second-load.cjs <base> <kind> [--runs=N] [--play=60] [--inject=lose|none] [--json=f]
// kinds: reload | privacy-back | privacy-link | arcade-back | blank90 | newtab
// Limits: macOS headless WebKit (no iOS jetsam). Processes are claimed when they appear during this run (another agent's
// WebKit page started meanwhile would be counted: the log prints pids so a stray one is visible).
const L = require('../release/lib.cjs'); const cp = require('child_process');
const c = L.cli('second-load.cjs <base> <kind> [--runs=N] [--play=60] [--inject=lose]');
const base = L.baseUrl(c.pos[0]), kind = c.pos[1] || 'privacy-back', N = c.num('runs', 1), PLAY = c.num('play', 60), INJ = c.str('inject', 'none');
const pids = re => { try { return cp.execSync(`pgrep -f '${re}'`).toString().trim().split(/\s+/).map(Number); } catch { return []; } };
// Other agents launch Playwright WebKit all the time on this Mac. This probe runs its OWN copy of the WebKit build (.mu-webkit/wk-mu,
// a copy of ms-playwright/webkit-2359; MU_WEBKIT=<dir> to point elsewhere) so its WebContent / GPU processes have a unique path.
const WKDIR = process.env.MU_WEBKIT || require('path').resolve(__dirname, '../../../.mu-webkit/wk-mu');
const WC = 'wk-mu/com.apple.WebKit.WebContent', GPU = 'wk-mu/com.apple.WebKit.GPU';
function sampler() {
  const f = () => { let wc = 0, gpu = 0, nwc = 0; for (const x of pids(WC)) { wc += L.footprintMB(x); nwc++; f.seen.add(x); } for (const x of pids(GPU)) gpu += L.footprintMB(x);
    return { wc: Math.round(wc), gpu: Math.round(gpu), tot: Math.round(wc + gpu), nwc }; };
  f.seen = new Set(); f.claim = () => {}; f.mine = () => ({ wc: [...f.seen] }); return f;
}
const launchMine = () => L.pw().webkit.launch({ headless: true, executablePath: WKDIR + '/pw_run.sh' });
const LOG = () => { const w = window, log = (e, x) => { try { const a = JSON.parse(sessionStorage.getItem('mu-log') || '[]'); a.push([e, Math.round(performance.now()), location.pathname, x]); sessionStorage.setItem('mu-log', JSON.stringify(a)); } catch {} };
  w.addEventListener('pagehide', e => log('pagehide', e.persisted)); w.addEventListener('pageshow', e => log('pageshow', e.persisted));
  w.addEventListener("freeze", () => log("freeze")); document.addEventListener("visibilitychange", () => log("vis", document.visibilityState)); log("ua", sessionStorage.getItem("fi2-unload-at")); try { log('nav', (performance.getEntriesByType('navigation')[0] || {}).type); } catch {} };
const LOSE = () => { const ctxs = []; const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { const r = g.call(this, t, o); if (r && /webgl/.test(t) && !ctxs.includes(r)) ctxs.push(r); return r; };
  addEventListener('pagehide', () => { for (const x of ctxs) { try { const e = x.getExtension('WEBGL_lose_context'); e && e.loseContext(); } catch {} } }); };
async function watchLoad(p, smp, maxS = 200) { // tap through to ready, sample; returns {peak, ready, readyS, plus20}
  const t0 = Date.now(), t = () => (Date.now() - t0) / 1000; let peak = { tot: 0 }, tReady = null, last; const tl = [];
  const tap = async l => { try { if (await l.count() && await l.first().isVisible()) await l.first().click({ timeout: 1500 }); } catch {} };
  while (t() < maxS) { last = smp(); tl.push([+t().toFixed(1), last.tot, last.nwc]); if (last.tot > peak.tot) peak = last;
    if (!tReady && await p.evaluate(L.READY).catch(() => false)) tReady = t();
    if (tReady && t() - tReady >= 20) break;
    if (!tReady) { await tap(p.locator('[data-title-start]')); await tap(p.getByRole('button', { name: 'Get my code' })); await tap(p.getByRole('button', { name: 'I saved it' })); await tap(p.getByRole('button', { name: /^Play(?!\s*with)/ })); }
    await p.waitForTimeout(300); }
  return { peak, readyS: tReady && +tReady.toFixed(1), plus20: last, tl };
}
async function hold(p, smp, s) { let mx = { tot: 0 }, last; const t0 = Date.now(); while (Date.now() - t0 < s * 1000) { last = smp(); if (last.tot > mx.tot) mx = last; await p.waitForTimeout(1000); } return { max: mx, end: last }; }
async function waitAlone() { const t0 = Date.now(); while (Date.now() - t0 < 60000) { if (!pids(WC).length) return; await new Promise(r => setTimeout(r, 5000)); } }
async function oneRun() {
  await waitAlone();
  const smp = sampler(), b = await launchMine(); const R = { kind, inject: INJ };
  try {
    const ctx = await L.newContext(b, 'iphone', { welcome: true }); await ctx.addInitScript(LOG); if (INJ === 'lose') await ctx.addInitScript(LOSE);
    let p = await ctx.newPage(); smp();
    await L.openTitle(p, base, process.env.MU_Q || ""); const l1 = await watchLoad(p, smp); R.peak1 = l1.peak; R.ready1 = l1.readyS;
    const h1 = await hold(p, smp, Math.max(0, PLAY - 20)); R.steady1 = h1.end;
    smp.claim(); if (kind === 'reload') { await p.evaluate(() => location.reload()); }
    else if (kind === 'privacy-back' || kind === 'privacy-link') { await p.goto(base + '/privacy', { waitUntil: 'load' }); R.away = (await hold(p, smp, 15)).end;
      if (kind === 'privacy-back') { smp.claim(); await p.goBack({ waitUntil: 'commit' }).catch(() => {}); }
      else { smp.claim(); await p.evaluate(() => { let a = document.querySelector('a[href="/play"]'); if (!a) { a = document.createElement('a'); a.href = '/play'; a.textContent = 'play'; document.body.appendChild(a); } a.click(); }); } }
    else if (kind === 'arcade-back') { await p.goto(base + '/arcade?game=kitrush', { waitUntil: 'load' }); R.away = (await hold(p, smp, 15)).end; smp.claim(); await p.goBack({ waitUntil: 'commit' }).catch(() => {}); }
    else if (kind === 'blank90') { await p.goto('about:blank'); R.away5 = (await hold(p, smp, 5)).end; R.away = (await hold(p, smp, 85)).end; smp.claim(); await p.goto(base + "/play" + (process.env.MU_Q ? "?" + process.env.MU_Q : ""), { waitUntil: "commit" }); }
    else if (kind === 'newtab') { const old = p; await old.close(); await new Promise(r => setTimeout(r, 3000)); R.away = smp(); smp.claim(); p = await ctx.newPage(); await p.goto(base + "/play" + (process.env.MU_Q ? "?" + process.env.MU_Q : ""), { waitUntil: "commit" }); }
    const t2 = Date.now(); const l2 = await watchLoad(p, smp); R.peak2 = l2.peak; R.ready2 = l2.readyS; R.plus20b = l2.plus20; R.tl2 = l2.tl;
    R.log = await p.evaluate(() => sessionStorage.getItem('mu-log')).catch(() => null); R.procs = smp.mine(); R.secs2 = Math.round((Date.now() - t2) / 1000);
  } catch (e) { R.err = String(e).slice(0, 200); } finally { await b.close(); }
  return R;
}
L.run('second-load', async () => {
  const runs = []; for (let i = 0; i < N; i++) { const r = await oneRun(); runs.push(r);
    const f = x => x ? `${x.tot}(${x.wc}+${x.gpu})` : '-';
    console.log(`${kind}${INJ !== 'none' ? '+' + INJ : ''} #${i + 1}: peak1 ${f(r.peak1)} steady1 ${f(r.steady1)} away ${f(r.away)} peak2 ${f(r.peak2)} +20 ${f(r.plus20b)} ready ${r.ready1}/${r.ready2}s ${r.err || ''}`);
    console.log("   tl2 " + JSON.stringify((r.tl2 || []).filter((x, i) => i % 3 === 0).slice(0, 25).map(x => x[0] + ":" + x[1] + (x[2] > 1 ? "x" + x[2] : "")))); console.log("   log " + (r.log || '').slice(0, 400) + ' procs ' + JSON.stringify(r.procs)); }
  const fj = L.saveJson(c.opt, 'second-load-' + kind, runs);
  return { ok: runs.every(r => !r.err && r.ready2), line: `second-load ${kind} ${N} run(s) json ${fj}` };
});

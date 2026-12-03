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
const WC = 'WebKit.WebContent', GPU = 'WebKit.GPU';
function sampler() { // other agents launch WebKit all the time on this Mac: claim ONE GPU + ONE WebContent process (the lowest new pids above
  // my own Playwright browser pid) at the start, and at most ONE new WebContent within 3 s of f.claim() (my newPage / navigation); the rest are strays
  const seen = new Set([...pids(WC), ...pids(GPU)]); const mine = { wc: new Set(), gpu: new Set() }; let open = Date.now() + 15000, quota = { wc: 1, gpu: 1 }, bpid = 0;
  const f = () => { const now = Date.now(); if (!bpid) { try { const rows = cp.execSync('ps -axo pid=,ppid=,command=').toString().split('\n').map(l => l.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map(m => [+m[1], +m[2], m[3]]); const par = new Map(rows.map(r => [r[0], r[1]])); const mineP = x => { for (let i = 0; i < 6 && x > 1; i++) { x = par.get(x); if (x === process.pid) return true; } return false; }; const r = rows.find(r => /Playwright\.app\/Contents\/MacOS\/Playwright/.test(r[2]) && mineP(r[0])); bpid = r ? r[0] : 0; } catch {} }
    for (const [re, k] of [[WC, 'wc'], [GPU, 'gpu']]) { const fresh = pids(re).filter(x => !seen.has(x)).sort((a, b) => a - b);
      for (const x of fresh) { if (!bpid) continue; seen.add(x); if (now < open && quota[k] > 0 && x > bpid) { mine[k].add(x); quota[k]--; } else f.stray.push(x); } }
    const alive = new Set([...pids(WC), ...pids(GPU)]); let wc = 0, gpu = 0, nwc = 0;
    for (const x of mine.wc) if (alive.has(x)) { wc += L.footprintMB(x); nwc++; } for (const x of mine.gpu) if (alive.has(x)) gpu += L.footprintMB(x);
    return { wc: Math.round(wc), gpu: Math.round(gpu), tot: Math.round(wc + gpu), nwc }; };
  f.stray = []; f.claim = () => { open = Date.now() + 3000; quota = { wc: 1, gpu: 0 }; }; f.mine = () => ({ bpid, wc: [...mine.wc], gpu: [...mine.gpu], stray: f.stray.length }); return f;
}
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
async function waitAlone() { const t0 = Date.now(); while (Date.now() - t0 < 60000) { if (!pids("Playwright.app/Contents/MacOS/Playwright").length) return; await new Promise(r => setTimeout(r, 5000)); } }
async function oneRun() {
  await waitAlone();
  const smp = sampler(), b = await L.launch('webkit'); const R = { kind, inject: INJ };
  try {
    const ctx = await L.newContext(b, 'iphone', { welcome: true }); await ctx.addInitScript(LOG); if (INJ === 'lose') await ctx.addInitScript(LOSE);
    let p = await ctx.newPage(); smp();
    await L.openTitle(p, base); const l1 = await watchLoad(p, smp); R.peak1 = l1.peak; R.ready1 = l1.readyS;
    const h1 = await hold(p, smp, Math.max(0, PLAY - 20)); R.steady1 = h1.end;
    smp.claim(); if (kind === 'reload') { await p.evaluate(() => location.reload()); }
    else if (kind === 'privacy-back' || kind === 'privacy-link') { await p.goto(base + '/privacy', { waitUntil: 'load' }); R.away = (await hold(p, smp, 15)).end;
      if (kind === 'privacy-back') { smp.claim(); await p.goBack({ waitUntil: 'commit' }).catch(() => {}); }
      else { smp.claim(); await p.evaluate(() => { let a = document.querySelector('a[href="/play"]'); if (!a) { a = document.createElement('a'); a.href = '/play'; a.textContent = 'play'; document.body.appendChild(a); } a.click(); }); } }
    else if (kind === 'arcade-back') { await p.goto(base + '/arcade?game=kitrush', { waitUntil: 'load' }); R.away = (await hold(p, smp, 15)).end; smp.claim(); await p.goBack({ waitUntil: 'commit' }).catch(() => {}); }
    else if (kind === 'blank90') { await p.goto('about:blank'); R.away5 = (await hold(p, smp, 5)).end; R.away = (await hold(p, smp, 85)).end; smp.claim(); await p.goto(base + '/play', { waitUntil: 'commit' }); }
    else if (kind === 'newtab') { const old = p; await old.close(); await new Promise(r => setTimeout(r, 3000)); R.away = smp(); smp.claim(); p = await ctx.newPage(); await p.goto(base + "/play", { waitUntil: "commit" }); }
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

#!/usr/bin/env node
'use strict';
// mu-return (Dec 3 2026, _recovery-nov20/MU-RETURN-DEC3.md): the real-phone death path. /play -> (the in-page room's Play hop URL)
// /arcade?game=puzzle -> the game's "Arcade" back -> the room's Exit -> /play?from=arcade. Per arm: the URL at each hop (switches
// kept?), the /play response's COOP header, the game-exit glow, the island back + ready, footprint peaks (WebKit: own WebKit copy;
// Chrome: the browser's renderer + GPU children), save keys kept, fi2-crash-v1 after the return and after one reload.
// node scripts/dev/mem/arcade-trip.cjs <base> <iphone|pixel> <arm> [--runs=N] [--play=30]
// arms: default | replace (default build; the Exit's /play URL opened with location.replace) | mureturn (&lag_mureturn=1) | mucoop (&mu_coop=1)
const L = require('../release/lib.cjs'); const cp = require('child_process'), path = require('path'), fs = require('fs');
const c = L.cli('arcade-trip.cjs <base> <profile> <arm> [--runs=N] [--play=30]');
const base = L.baseUrl(c.pos[0]), prof = c.pos[1] || 'iphone', arm = c.pos[2] || 'default', N = c.num('runs', 1), PLAY = c.num('play', 30);
const C = (() => { const ts = require(L.ROOT + '/node_modules/typescript'); const m = { exports: {} }; new Function('exports', 'module', 'require', ts.transpileModule(fs.readFileSync(L.ROOT + '/lib/carryQuery.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText)(m.exports, m, require); return m.exports; })();
const EXTRA = 'lag_res=1&pb_probe=1&mem_probe=1'; // carried-key probes (no effect: lag_res default on, the other two unread)
const Q = EXTRA + (arm === 'mureturn' ? '&lag_mureturn=1' : arm === 'mucoop' ? '&mu_coop=1' : '');
const pids = re => { try { return cp.execSync(`pgrep -f '${re}'`).toString().trim().split(/\s+/).map(Number).filter(Boolean); } catch { return []; } };
const kids = pid => { try { return cp.execSync(`pgrep -P ${pid}`).toString().trim().split(/\s+/).map(Number).filter(Boolean); } catch { return []; } };
const args = pid => { try { return cp.execSync(`ps -o args= -p ${pid}`).toString(); } catch { return ''; } };
const WKDIR = process.env.MU_WEBKIT || path.resolve(__dirname, '../../../.mu-webkit/wk-mu');
const UDD = path.resolve(__dirname, '../../../.mu-webkit/chrome-' + process.pid);
function sampler() { // WebKit: own copy's WebContent + GPU; Chrome: renderer + gpu children of the browser started with our user-data-dir
  return () => { let wc = 0, gpu = 0, nwc = 0;
    if (prof === 'iphone') { for (const x of pids('wk-mu/com.apple.WebKit.WebContent')) { wc += L.footprintMB(x); nwc++; } for (const x of pids('wk-mu/com.apple.WebKit.GPU')) gpu += L.footprintMB(x); }
    else { const root = pids('user-data-dir=' + UDD).find(p => !/--type=/.test(args(p))); if (root) for (const k of kids(root)) { const a = args(k); if (/--type=renderer/.test(a) && !/--extension-process/.test(a)) { wc += L.footprintMB(k); nwc++; } else if (/--type=gpu-process/.test(a)) gpu += L.footprintMB(k); } }
    return { wc: Math.round(wc), gpu: Math.round(gpu), tot: Math.round(wc + gpu), nwc }; };
}
async function watchLoad(p, smp, maxS = 200) {
  const t0 = Date.now(), t = () => (Date.now() - t0) / 1000; let peak = { tot: 0 }, tReady = null;
  const tap = async l => { try { if (await l.count() && await l.first().isVisible()) await l.first().click({ timeout: 1500 }); } catch {} };
  while (t() < maxS) { const s = smp(); if (s.tot > peak.tot) peak = s;
    if (!tReady && await p.evaluate(L.READY).catch(() => false)) tReady = t();
    if (tReady && t() - tReady >= 15) break;
    if (!tReady) { await tap(p.locator('[data-title-start]')); await tap(p.getByRole('button', { name: 'Get my code' })); await tap(p.getByRole('button', { name: 'I saved it' })); await tap(p.getByRole('button', { name: /^Play(?!\s*with)/ })); }
    await p.waitForTimeout(300); }
  return { peak, readyS: tReady && +tReady.toFixed(1) };
}
async function hold(p, smp, s) { let mx = { tot: 0 }; const t0 = Date.now(); while (Date.now() - t0 < s * 1000) { const v = smp(); if (v.tot > mx.tot) mx = v; await p.waitForTimeout(1000); } return mx; }
const keysOf = u => { const s = new URL(u).searchParams, o = {}; for (const [k, v] of s) if (C.carriedKey(k)) o[k] = v; return o; };
const store = p => p.evaluate(() => { let n = 0; const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^fi2?-/.test(k)) { n++; } } return { n, crash: localStorage.getItem('fi2-crash-v1'), wallet: localStorage.getItem('fi2-wallet-v1') ? 1 : 0, died: sessionStorage.getItem('fi2-died') }; }).catch(e => ({ err: String(e).slice(0, 80) }));
async function oneRun() {
  const smp = sampler(), R = { prof, arm, hops: [] };
  let ctx, b;
  if (prof === 'iphone') { b = await L.pw().webkit.launch({ headless: true, executablePath: WKDIR + '/pw_run.sh' }); ctx = await L.newContext(b, 'iphone', { welcome: true }); }
  else { const P = L.pw(), d = { ...P.devices['Pixel 7'] }; delete d.defaultBrowserType;
    ctx = await P.chromium.launchPersistentContext(UDD, { ...d, channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--ignore-gpu-blocklist'] });
    await ctx.addInitScript(L.MUTE); await ctx.addInitScript(() => { try { localStorage.setItem('fi-staff', '1'); localStorage.setItem('fi2-welcome-v1', 'completed'); } catch {} }); }
  const heads = []; ctx.on('response', r => { try { if (r.request().isNavigationRequest() && /\/(play|island-return|arcade|mu-r\.html)/.test(new URL(r.url()).pathname)) heads.push([new URL(r.url()).pathname + new URL(r.url()).search, r.status(), r.headers()['cross-origin-opener-policy'] || '-']); } catch {} });
  try {
    const p = ctx.pages()[0] || await ctx.newPage(); smp();
    await L.openTitle(p, base, Q); const l1 = await watchLoad(p, smp); R.peak1 = l1.peak; R.ready1 = l1.readyS; R.pb = await L.pbChoice(p);
    await hold(p, smp, Math.max(0, PLAY - 15)); R.s1 = await store(p);
    // hop 1: the URL the in-page room's Play builds (ArcadeRoom leave -> carryQuery -> withComicQuery adds look=comic in a comic build)
    let u1 = C.carryQuery('/arcade?game=puzzle', new URL(p.url()).search); if (!/[?&]look=/.test(u1)) u1 += '&look=comic';
    await p.evaluate(u => location.assign(u), u1); await p.waitForURL(/\/arcade\?/, { timeout: 30000 });
    const back = p.getByRole('button', { name: 'Arcade', exact: true }); await back.first().waitFor({ state: 'visible', timeout: 60000 }); R.hops.push(['game', keysOf(p.url())]);
    R.away = await hold(p, smp, 12);
    await back.first().click(); R.glow = await p.waitForSelector('[data-game-exit]', { timeout: 2500 }).then(() => 1).catch(() => 0);
    const exit = p.getByRole('button', { name: 'Exit', exact: true }); await exit.first().waitFor({ state: 'visible', timeout: 30000 }); await p.waitForTimeout(1500); R.hops.push(['room', keysOf(p.url())]);
    if (arm === 'replace') { let u = C.carryQuery('/play?from=arcade', new URL(p.url()).search); if (!/[?&]look=/.test(u)) u += '&look=comic'; await p.evaluate(x => location.replace(x), u); await p.waitForURL(/\/play/, { timeout: 30000 }); } // the same URL Exit builds, opened with replace
    else { await exit.first().click(); await p.waitForURL(/\/play/, { timeout: 30000 }); }
    R.hops.push(['play', keysOf(p.url()), new URL(p.url()).search]);
    const l2 = await watchLoad(p, smp); R.peak2 = l2.peak; R.ready2 = l2.readyS; R.s2 = await store(p);
    // one reload (the mu path bounces through mu-r.html): crash flag after it
    await p.reload({ waitUntil: 'commit' }); const l3 = await watchLoad(p, smp, 150); R.ready3 = l3.readyS; R.peak3 = l3.peak; R.s3 = await store(p); R.url3 = new URL(p.url()).search;
  } catch (e) { R.err = String(e).slice(0, 220); } finally { R.heads = heads; await ctx.close().catch(() => {}); if (b) await b.close().catch(() => {}); try { fs.rmSync(UDD, { recursive: true, force: true }); } catch {} }
  return R;
}
L.run('arcade-trip', async () => {
  const runs = []; for (let i = 0; i < N; i++) { const r = await oneRun(); runs.push(r); const f = x => x ? `${x.tot}(${x.wc}+${x.gpu})` : '-';
    console.log(`${prof} ${arm} #${i + 1}: pb ${r.pb} peak1 ${f(r.peak1)} away ${f(r.away)} peak2 ${f(r.peak2)} peak3 ${f(r.peak3)} ready ${r.ready1}/${r.ready2}/${r.ready3}s glow ${r.glow} ${r.err || ''}`);
    console.log('   hops ' + JSON.stringify(r.hops)); console.log('   heads ' + JSON.stringify(r.heads)); console.log('   store ' + JSON.stringify([r.s1, r.s2, r.s3]) + ' url3 ' + r.url3); }
  const fj = L.saveJson(c.opt, `arcade-trip-${prof}-${arm}`, runs);
  return { ok: runs.every(r => !r.err && r.ready2), line: `arcade-trip ${prof} ${arm} json ${fj}` };
});

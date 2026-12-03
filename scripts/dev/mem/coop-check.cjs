#!/usr/bin/env node
'use strict';
// mem_unload COOP (dark, ?mu_coop=1): does sessionStorage (per-tab marks: fi2-tab id, fi2-playing-v1, fi2-in-game) survive the COOP
// process swap /privacy -> /play?mu_coop=1 -> /privacy -> Back? Is the canvas alive after Back? Does a RELOAD bounce once through
// /mu-r.html (time added, no loop, history length unchanged), and land in the game again?
// node scripts/dev/mem/coop-check.cjs <base> <webkit|chrome> [--q=mu_coop=1]
const L = require('../release/lib.cjs');
const c = L.cli('coop-check.cjs <base> <webkit|chrome> [--q=mu_coop=1]');
const base = L.baseUrl(c.pos[0]), eng = c.pos[1] || 'webkit', Q = c.str('q', 'mu_coop=1');
const alive = p => p.evaluate(() => [...document.querySelectorAll('canvas')].map(x => { const g = x.getContext('webgl2') || x.getContext('webgl'); return g ? (g.isContextLost() ? 'lost' : 'ok') : null; }).filter(Boolean).join(',')).catch(e => 'ERR ' + String(e).slice(0, 60));
const ss = p => p.evaluate(() => { const o = {}; for (let i = 0; i < sessionStorage.length; i++) { const k = sessionStorage.key(i); if (/^fi2-(tab|playing|in-game|mu-bounce|resume)|^probe/.test(k)) o[k] = (sessionStorage.getItem(k) || '').slice(0, 24); } return o; }).catch(e => 'ERR ' + String(e).slice(0, 60));
const frameReady = p => p.evaluate(L.READY).catch(() => false);
L.run('coop-check', async () => {
  const b = eng === 'chrome' ? await L.pw().chromium.launch({ channel: 'chrome', headless: true, ignoreDefaultArgs: ['--disable-back-forward-cache'], args: ['--mute-audio'] })
    : await L.pw().webkit.launch({ headless: true, ...(process.env.MU_WEBKIT ? { executablePath: process.env.MU_WEBKIT + '/pw_run.sh' } : {}) });
  L.onCleanup(() => b.close());
  const out = { eng, q: Q };
  const ctx = await L.newContext(b, 'iphone', { welcome: true }); await ctx.addInitScript(() => { const log = (e, x) => { try { const a = JSON.parse(sessionStorage.getItem('probe-log') || '[]'); a.push([e, location.pathname + location.search.slice(0, 22), x]); sessionStorage.setItem('probe-log', JSON.stringify(a)); } catch {} };
    let nt = '?'; try { nt = performance.getEntriesByType('navigation')[0].type; } catch {} log('start', nt + ' mark=' + (sessionStorage.getItem('fi2-playing-v1') || '').replace(/"v":1,|"at":\d+,?/g, ''));
    const ph = ev => () => { try { const a = JSON.parse(localStorage.getItem('probe-ph') || '[]'); a.push(ev + ' ' + location.pathname + ' ' + performance.now().toFixed(0) + (ev === 'vis' ? document.visibilityState : '')); localStorage.setItem('probe-ph', JSON.stringify(a)); } catch {} }; for (const ev of ['pagehide', 'beforeunload', 'unload', 'freeze']) addEventListener(ev, ph(ev)); document.addEventListener('visibilitychange', ph('vis')); addEventListener('pagehide', e => log('pagehide', String(e.persisted) + ' mark=' + (sessionStorage.getItem('fi2-playing-v1') || '').replace(/"v":1,|"at":\d+,?/g, ''))); addEventListener('pageshow', e => log('pageshow', e.persisted)); });
  const p = await ctx.newPage();
  const navs = []; const t0 = Date.now(); p.on('framenavigated', f => { if (f === p.mainFrame()) navs.push([Date.now() - t0, f.url().replace(/^https?:\/\/[^/]+/, '')]); });
  const coopOf = r => r ? (r.headers()['cross-origin-opener-policy'] || '-') : 'no-resp';
  let r = await p.goto(base + '/privacy', { waitUntil: 'load' }); out.privacyCoop = coopOf(r);
  await p.evaluate(() => sessionStorage.setItem('probe-a', 'from-privacy'));
  r = await p.goto(base + '/play?' + Q, { waitUntil: 'domcontentloaded' }); out.playCoop = coopOf(r);
  out.ss_enter = await ss(p);
  const pl = await L.play(p, { timeout: 150000 }); out.play1 = pl.ok; await p.waitForTimeout(6000); out.ss_inGame = await ss(p); out.alive1 = await alive(p);
  out.hist1 = await p.evaluate(() => history.length);
  await p.evaluate(() => { const a = document.createElement('a'); a.href = '/privacy'; document.body.appendChild(a); a.click(); }); await p.waitForURL(/\/privacy/, { timeout: 30000 }); await p.waitForTimeout(2500);
  out.ss_leave = await ss(p);
  await p.goBack({ waitUntil: 'commit' }).catch(() => {}); await p.waitForTimeout(2500); out.lsBack = await p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^fi2-(ld2:|crash)|^probe-ph/.test(k)) o[k] = (localStorage.getItem(k) || '').slice(0, 100); } return o; }).catch(() => null); out.backUrl = p.url().replace(/^https?:\/\/[^/]+/, ''); out.aliveBack = await alive(p);
  out.play2 = (await L.play(p, { timeout: 150000 })).ok; await p.waitForTimeout(4000); out.alive2 = await alive(p); out.ss_back = await ss(p);
  // reload: bounce?
  const h0 = await p.evaluate(() => history.length); const n0 = navs.length, tr = Date.now() - t0;
  await p.evaluate(() => location.reload());
  await p.waitForTimeout(6000);
  out.reloadNavs = navs.slice(n0).map(([t, u]) => [t - tr, u.slice(0, 50)]);
  const playCommits = out.reloadNavs.filter(x => /^\/play/.test(x[1]));
  out.bounced = out.reloadNavs.some(x => /mu-r\.html/.test(x[1]));
  { const iR = out.reloadNavs.findIndex(x => /mu-r\.html/.test(x[1])), back = iR >= 0 && out.reloadNavs.slice(iR + 1).find(x => /^\/play/.test(x[1])); out.bounceAddedMs = back ? back[0] - playCommits[0][0] : 0; }
  out.hist0 = h0; out.histAfterReload = await p.evaluate(() => history.length); out.histSame = out.histAfterReload === h0; out.histLater = null;
  out.navType = await p.evaluate(() => performance.getEntriesByType('navigation')[0].type).catch(() => '?');
  out.ss_reload = await ss(p);
  out.play3 = (await L.play(p, { timeout: 150000 })).ok; await p.waitForTimeout(3000); out.alive3 = await alive(p);
  await p.waitForTimeout(12000); out.histLater = await p.evaluate(() => history.length); out.navsAfter = navs.slice(n0).map(([t, u]) => [t - tr, u.slice(0, 50)]); // no loop: no more navigations while playing
  // Back from the game after the reload goes to /privacy (the bounce added no entry)
  await p.goBack({ waitUntil: 'commit' }).catch(() => {}); await p.waitForTimeout(1500); out.backAfterReload = p.url().replace(/^https?:\/\/[^/]+/, '');
  out.ls = await p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^fi2-(ld2:|crash|died|loading)|^probe-ph/.test(k)) o[k] = (localStorage.getItem(k) || '').slice(0, 160); } return o; }).catch(() => null);
  out.died = await p.evaluate(() => sessionStorage.getItem('fi2-died')).catch(() => null);
  out.log = await p.evaluate(() => sessionStorage.getItem('probe-log')).catch(() => null);
  await b.close();
  console.log(JSON.stringify(out, null, 0));
  return { ok: out.play1 && out.play2 && out.play3 && !/lost|ERR/.test(out.aliveBack + out.alive2 + out.alive3), line: `coop-check ${eng} ${Q}` };
});

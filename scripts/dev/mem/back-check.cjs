#!/usr/bin/env node
'use strict';
// mem-unload: after play -> /privacy -> history.back() and play -> reload, the game is playable again (no dead canvas), the log
// shows pagehide / pageshow (persisted?) and the localStorage save survives. node scripts/dev/mem/back-check.cjs <base> <webkit|chrome>
const L = require('../release/lib.cjs');
const base = L.baseUrl(process.argv[2]), eng = process.argv[3] || 'webkit';
const LOG = () => { const log = (e, x) => { try { const a = JSON.parse(sessionStorage.getItem('mu-log') || '[]'); a.push([e, location.pathname, x]); sessionStorage.setItem('mu-log', JSON.stringify(a)); } catch {} };
  addEventListener('pagehide', e => log('pagehide', e.persisted)); addEventListener('pageshow', e => log('pageshow', e.persisted)); };
const alive = p => p.evaluate(() => { const c = [...document.querySelectorAll('canvas')].map(c => { const g = c.getContext('webgl2') || c.getContext('webgl'); return g ? (g.isContextLost() ? 'lost' : 'ok') : null; }).filter(Boolean); return { canvases: c, frames: (performance.getEntriesByName('fi:town:frame0-end').length) }; }).catch(e => ({ err: String(e).slice(0, 80) }));
const saveSnap = p => p.evaluate(() => { let n = 0, keys = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^fi2?-/.test(k)) { keys++; n += (localStorage.getItem(k) || '').length; } } return { keys, bytes: n, wallet: localStorage.getItem('fi2-wallet-v1') }; }).catch(() => null);
(async () => { const b = eng === 'chrome' ? await L.pw().chromium.launch({ channel: 'chrome', headless: true, ignoreDefaultArgs: ['--disable-back-forward-cache'], args: ['--mute-audio'] }) : await L.launch('webkit'); // Chrome: Playwright turns the back / forward cache off by default: on here
  const out = {};
  try { const ctx = await L.newContext(b, 'iphone', { welcome: true }); await ctx.addInitScript(LOG); const p = await ctx.newPage();
    await L.openTitle(p, base, process.env.MU_Q || ""); out.play1 = (await L.play(p)).ok; await p.waitForTimeout(8000); out.save1 = await saveSnap(p);
    await p.goto(base + '/privacy', { waitUntil: 'load' }); await p.waitForTimeout(3000); await p.goBack({ waitUntil: 'commit' }).catch(() => {});
    await p.waitForTimeout(1500); out.afterBack = await alive(p); out.play2 = (await L.play(p, { timeout: 120000 })).ok; await p.waitForTimeout(3000); out.alive2 = await alive(p); out.save2 = await saveSnap(p);
    await p.evaluate(() => location.reload()); out.play3 = (await L.play(p, { timeout: 120000 })).ok; await p.waitForTimeout(3000); out.alive3 = await alive(p);
    out.log = await p.evaluate(() => sessionStorage.getItem('mu-log')); out.unloadAt = await p.evaluate(() => sessionStorage.getItem('fi2-unload-at'));
  } catch (e) { out.err = String(e).slice(0, 200); } finally { await b.close(); }
  console.log(eng, JSON.stringify(out)); })();

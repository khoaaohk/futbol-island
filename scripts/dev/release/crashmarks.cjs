#!/usr/bin/env node
'use strict';
const L = require('./lib.cjs');
const CASES = { qr: 'second tab opened while tab 1 loads, twice (QR-scan pattern)', hidden60: 'tab hidden 60 s mid-load, then a second tab', 'death-same': 'real death of the same tab, reopened in place + "fixing" card',
  dup2: 'duplicate tab (window.open) while loading, twice', death: 'page killed mid-load (no pagehide), next visit, twice' };
const c = L.cli(`
crashmarks.cjs <baseUrl> [case ...] [--table] [--json=file] [--hidden=60] [--eng=webkit|chrome]
  Crash-mark harness (persistent profile = a phone's storage): after each action, the level / failure count / sharpness / card.
  Columns: crash = fi2-crash-v1, pbFail = fi2-pb-fail-v1 / loading marks, pr = renderer pixel ratio (sharpness), sharp = sharp: beacons,
  card = "fixing" card visible, pb = pre-built active/phase. No case = all five (about 8-12 min).
  Cases: ${Object.keys(CASES).join(', ')}
  PASS = every case ends with a playable game on the final normal visit and no uncaught page errors. The table is for reading the levels
  against the design. SIMULATED deaths: storage is left as a killed page leaves it (no pagehide / hidden events); not a real iOS kill.`);
const base = L.baseUrl(c.pos[0]);
const pick = c.pos.slice(1).length ? c.pos.slice(1) : Object.keys(CASES);
const bad = pick.filter(k => !CASES[k]); if (bad.length) { console.error('unknown case: ' + bad.join(', ')); process.exit(2); }

async function runCase(cs) {
  const profile = c.str('eng', 'webkit') === 'chrome' ? 'pixel' : 'iphone';
  const ctx = await L.persistentContext(profile), rows = [], errs = [];
  await ctx.addInitScript(() => { for (const ev of ['pagehide', 'beforeunload', 'unload', 'visibilitychange']) window.addEventListener(ev, e => { if (window.__killing) e.stopImmediatePropagation(); }, true);
    document.addEventListener('visibilitychange', e => { if (window.__killing) e.stopImmediatePropagation(); }, true); });
  const watchE = p => { p.on('pageerror', e => errs.push(String(e.message).slice(0, 140))); };
  const st = async (step, p, extra = {}) => { const s = await p.evaluate(() => { const g = k => localStorage.getItem(k); const F = window.__fi2; let sh = []; try { sh = JSON.parse(g('fi2-load-beacon-v1')).steps.map(s => s[0]).filter(s => /^(sharp:|pb:choose|pb:fallback)/.test(s)).slice(0, 2); } catch {}
      const marks = Object.keys(localStorage).filter(k => /^fi2-ld2:|pb-loading|loading-v1/.test(k)).length;
      return { crash: Number(g('fi2-crash-v1') || 0), pbFail: (g('fi2-pb-fail-v1') || '-').slice(0, 30), marks, pr: F && F.renderer ? F.renderer.getPixelRatio() : null, sharp: sh.join(' | ').slice(0, 50), card: !!document.querySelector('[data-title-fixing-try]'), died: sessionStorage.getItem('fi2-died') || '-', pb: F && F.prebuilt ? F.prebuilt.active + '/' + F.prebuilt.phase : null }; }).catch(e => ({ err: e.message.slice(0, 60) }));
    rows.push({ case: cs, step, ...s, ...extra }); };
  const tapPlayOnce = async p => { for (let i = 0; i < 25; i++) { const l = p.locator('[data-title-start]'); if (await l.count() && await l.first().isVisible().catch(() => false)) await l.first().click({ timeout: 1500 }).catch(() => {});
      for (const n of ['Get my code', 'I saved it']) { const b = p.getByRole('button', { name: n }); if (await b.count().catch(() => 0) && await b.first().isVisible().catch(() => false)) await b.first().click({ timeout: 1500 }).catch(() => {}); }
      const pl = p.getByRole('button', { name: /^Play/ }); if (await pl.count().catch(() => 0) && await pl.first().isVisible().catch(() => false)) { await pl.first().click({ timeout: 1500 }).catch(() => {}); return true; } await p.waitForTimeout(600); } return false; };
  const midLoad = async p => { await tapPlayOnce(p); await p.waitForFunction(() => Object.keys(localStorage).some(k => k.startsWith('fi2-ld2:')), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(800); };
  const open = async (p, u = '') => { await L.openTitle(p, base, u); await p.waitForTimeout(1500); };
  let ready = true;
  const finalVisit = async tag => { const p = await ctx.newPage(); watchE(p); await open(p); await st(tag + ' title', p); const r = await L.play(p, { timeout: 200000 }); await p.waitForTimeout(3000); await st(tag + ' played', p, { ready: r.ok }); if (!r.ok) ready = false; await p.close(); };
  let p = ctx.pages()[0] || await ctx.newPage(); watchE(p);
  if (cs === 'qr') { for (let k = 0; k < 2; k++) { await open(p); await midLoad(p); await st(`tab1 mid ${k}`, p); const p2 = await ctx.newPage(); watchE(p2); await open(p2); await st(`tab2 open ${k}`, p2);
      const r = await L.play(p2, { timeout: 200000 }); await p2.waitForTimeout(3000); await st(`tab2 played ${k}`, p2, { ready: r.ok }); if (!r.ok) ready = false; await p.close(); p = p2; }
    await p.close(); await finalVisit('next'); }
  if (cs === 'hidden60') { await open(p); await midLoad(p); await L.hideTab(p, true); await st('hidden', p); await p.waitForTimeout(c.num('hidden', 60) * 1000);
    const p2 = await ctx.newPage(); watchE(p2); await open(p2); await st('tab2 after hidden', p2); await p2.close(); await p.close(); await finalVisit('next'); }
  if (cs === 'death') { await open(p); await midLoad(p); await st('mid', p); await p.evaluate(() => { window.__killing = true; }); await p.close({ runBeforeUnload: false }); await finalVisit('next'); await finalVisit('next2'); }
  if (cs === 'dup2') { for (let k = 0; k < 2; k++) { await open(p); await midLoad(p); await p.waitForFunction(() => !!localStorage.getItem('fi2-pb-loading-v1'), null, { timeout: 30000 }).catch(() => {}); await st(`orig mid ${k}`, p);
      const [np] = await Promise.all([ctx.waitForEvent('page'), p.evaluate(u => { window.open(u, '_blank'); }, base + '/play')]); watchE(np); await np.waitForLoadState('domcontentloaded'); await np.waitForTimeout(3000); await st(`dup open ${k}`, np);
      const r2 = await L.play(np, { timeout: 200000 }); await np.waitForTimeout(3000); await st(`dup played ${k}`, np, { ready: r2.ok }); if (!r2.ok) ready = false;
      const r1 = await L.play(p, { timeout: 120000 }); await st(`orig played ${k}`, p, { ready: r1.ok }); await np.close(); await p.close(); p = await ctx.newPage(); watchE(p); }
    await p.close(); await finalVisit('next'); }
  if (cs === 'death-same') { await open(p); await midLoad(p); await st('mid', p); await p.evaluate(() => { window.__killing = true; }); await open(p); await st('reopen title', p);
    await p.click('[data-title-fixing-try]', { timeout: 3000 }).catch(() => {}); const r = await L.play(p, { timeout: 200000 }); await p.waitForTimeout(4000); await st('after try', p, { ready: r.ok }); if (!r.ok) ready = false; await p.close(); await finalVisit('next'); }
  await ctx.close();
  return { rows, ok: ready && !errs.length, errs: errs.slice(0, 3) };
}
L.run('crashmarks', async () => {
  const all = [], res = [];
  for (const k of pick) { try { const r = await runCase(k); res.push({ case: k, ok: r.ok, errs: r.errs }); all.push(...r.rows); } catch (e) { res.push({ case: k, ok: false, errs: ['ERROR ' + String(e.message).slice(0, 100)] }); } }
  const f = L.saveJson(c.opt, 'crashmarks', { res, rows: all });
  if (c.opt.table) console.log(L.table(all, ['case', 'step', 'crash', 'pbFail', 'marks', 'pr', 'sharp', 'card', 'died', 'pb', 'ready']));
  const badc = res.filter(r => !r.ok);
  return { ok: !badc.length, line: `crashmarks ${badc.length ? 'FAIL' : 'PASS'} ${res.length - badc.length}/${res.length} cases (${all.length} rows)` + (badc.length ? ' failing: ' + badc.map(r => r.case + (r.errs[0] ? '(' + r.errs[0].slice(0, 40) + ')' : '')).join(',') : '') + ` json ${f}` };
});

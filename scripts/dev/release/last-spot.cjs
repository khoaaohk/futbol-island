#!/usr/bin/env node
'use strict';
// last-spot (lastspot, Dec 7 2026; lib/town/lastSpot.ts, _recovery-nov20/LASTSPOT-DEC7.md): the release gate's resume row.
// Gate (default): per profile, a returning profile plays (square start), goes to a far spot (stadium plaza) and walks a little (the
// game saves the last safe ground point), reloads with the cache warm -> must start THERE (<= 6 m: the 5 m nudge + a step), walking,
// on the ground, `lastspot:start` beacon, no island pack fetched over the network before ready, nothing lost / empty in view, 0 page
// errors; then Cache Storage is cleared and the reload must start at the square.
// --measure: cold PROCESS / warm cache loads (a persistent profile relaunched for every load) at --spots, resume vs `&lastspot=0`
// (the square) on the same profile: tap -> ready, frame0 beacon, network bytes before ready, frames > 100 ms in the first 10 s,
// presence (lost / empty in view). --shot=dir: the first playable frame of the first resume load per spot.
const L = require('./lib.cjs'), fs = require('fs'), os = require('os'), path = require('path');
const c = L.cli(`last-spot.cjs <base> [--profiles=desktop,iphone] [--measure] [--spots=square,stadium,...] [--runs=2] [--shot=dir] [--json=f]`);
const BASE = L.baseUrl(c.pos[0]), PROFS = c.str('profiles', 'desktop,iphone').split(',');
const SQUARE = { x: 103, z: -20 };
// pb_choose=0: the pre-built (packs) path on every load. A fresh headless profile otherwise reads this machine's network estimate as slow
// (`pb:off slow est`) and builds on the device: no manifest = no bake id = nothing saved (a real returning player has packs warm: no estimate).
const Q = 'time=day&pb_choose=0';
const SPOTS = { square: [98, -26, 2.6], stadium: [-141, -38, -1.57], westbeach: [-63, 94, 0.8], cay: [572, -106, 3.1], summit: [651.9, 133.8, 1.6] /* lastspot2: 646,133 was inside a collider (the player could not move off it); 651.9,133.8 saves + resumes (tester) */, kitshop: [170, -166, 0] };
const PAGE = fs.readFileSync(path.join(__dirname, 'island-presence-page.js'), 'utf8');
const ENV_ERR = /access control checks|Access-Control-Allow-Origin|relay|WebSocket|ERR_CONNECTION_REFUSED|Failed to load resource/i;
const FT = () => { window.__wsFt = []; const f = t => { window.__wsFt.push(t); if (window.__wsFt.length < 20000) requestAnimationFrame(f); }; requestAnimationFrame(f); };
const ev = (p, fn, a) => p.evaluate(fn, a).catch(e => ({ __err: String(e.message || e).slice(0, 160) }));
const state = p => ev(p, () => { const f = window.__fi2, q = f.player.root.position; return { mode: f.rideRef && f.rideRef.current, x: +q.x.toFixed(2), y: +q.y.toFixed(2), z: +q.z.toFixed(2), yaw: +f.player.root.rotation.y.toFixed(2) }; });
const saved = p => ev(p, () => { try { return JSON.parse(localStorage.getItem('fi2-last-spot-v1')); } catch { return null; } });
const netBytes = (p, t1) => ev(p, t => { let all = 0, isl = 0, n = 0; for (const e of performance.getEntriesByType('resource')) { if (e.startTime > t) continue; const b = e.transferSize || 0; all += b; if (/\/island\//.test(e.name)) { isl += b; if (b > 0) n++; } } return { all, isl, islReqs: n }; }, t1);
async function frames(p, t0) { return ev(p, t => { const a = window.__wsFt || [], out = []; for (let i = 1; i < a.length; i++) if (a[i] >= t && a[i] <= t + 10000) out.push(a[i] - a[i - 1]); return { n: out.length, over100: out.filter(x => x > 100).length, max: out.length ? Math.round(Math.max(...out)) : null }; }, t0); }
async function presence(p, s) { const near = await ev(p, ([x, z]) => window.__ipGame(x, z, 150, 2000), [s.x, s.z]); const empty = await ev(p, () => window.__ipEmpty(150, 220)); return { lost: near && !near.__err ? near.lost : 'err', inview: near && near.inview, empty: empty && !empty.__err ? empty.view : 'err' }; }
// go to a spot, walk a step (the game offers the point on the next HUD tick; the first one is written at once), wait for streaming
async function goSave(p, spot) {
  const [x, z, yaw] = SPOTS[spot]; await ev(p, a => { window.__fi2.selectRide('walk'); window.__fi2.teleport(a[0], a[1], a[2]); }, [x, z, yaw]); await p.waitForTimeout(2500);
  await p.keyboard.down('ArrowUp'); await p.waitForTimeout(500); await p.keyboard.up('ArrowUp'); await p.waitForTimeout(12000);
  return saved(p);
}
async function loadOnce(p, query) {
  await L.openTitle(p, BASE, query); const r = await L.play(p); if (!r.ok) throw new Error('not playable');
  const t = await ev(p, () => performance.now()); return { r, t };
}

async function gateOne(profile) {
  // a PERSISTENT profile (a real phone keeps Cache Storage across loads; Playwright WebKit's ephemeral context empties it on every
  // navigation: measured 90 entries -> 0 after a reload), clean (no saved spot), returning (welcome done)
  const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'fi-lastspot-gate-')); const res = { profile }; const ok = [];
  const ctx = await persistent(profile, udd); L.onCleanup(async () => { await ctx.close().catch(() => {}); try { fs.rmSync(udd, { recursive: true, force: true }); } catch {} });
  const p = ctx.pages()[0] || await ctx.newPage(); const w = L.watch(p);
  try {
    await loadOnce(p, Q); res.first = await state(p);
    ok.push(['first load at the square (clean profile: no saved spot)', Math.hypot(res.first.x - SQUARE.x, res.first.z - SQUARE.z) < 4.5]);
    res.save = await goSave(p, 'stadium'); ok.push(['a far spot saved', !!res.save && Math.hypot(res.save.x - SPOTS.stadium[0], res.save.z - SPOTS.stadium[1]) < 6]);
    const packsBefore = w.packReqs; await loadOnce(p, Q); res.resume = await state(p); res.packNet = w.packReqs - packsBefore;
    const bea = (await L.beaconSteps(p)).map(s => s[0]); res.beacon = bea.find(n => /^lastspot:/.test(n)) || null;
    await p.waitForTimeout(4000); res.pres = await presence(p, res.resume);
    const d = res.save ? Math.hypot(res.resume.x - res.save.x, res.resume.z - res.save.z) : 99; res.dist = +d.toFixed(2);
    ok.push(['warm reload starts at the saved spot (<= 6 m)', d <= 6], ['walk mode, on the ground (not the 28 m arrival)', res.resume.mode === 'walk' && res.resume.y < 8], ['lastspot:start beacon', /^lastspot:start/.test(res.beacon || '')],
      ['no island pack over the network before ready', res.packNet === 0], ['nothing lost in view', res.pres.lost === 0], ['no empty slot in view', !res.pres.empty]);
    await ev(p, async () => { for (const k of await caches.keys()) await caches.delete(k); });
    await loadOnce(p, Q); res.cleared = await state(p);
    ok.push(['Cache Storage cleared -> the square', Math.hypot(res.cleared.x - SQUARE.x, res.cleared.z - SQUARE.z) < 4.5]);
    res.errors = w.errs.filter(e => !ENV_ERR.test(e)); ok.push(['0 page errors', !res.errors.length]);
  } catch (e) { res.err = String(e.message || e).slice(0, 200); ok.push(['ran', false]); }
  await leave(ctx, p); try { fs.rmSync(udd, { recursive: true, force: true }); } catch {}
  res.checks = ok.map(([n, v]) => (v ? 'ok ' : 'FAIL ') + n); res.pass = ok.every(x => x[1]);
  console.log(`  ${profile} lastspot ${res.pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ first: res.first, save: res.save && { x: res.save.x, z: res.save.z }, resume: res.resume, dist: res.dist, beacon: res.beacon, packNet: res.packNet, pres: res.pres, cleared: res.cleared, checks: res.checks.filter(x => x.startsWith('FAIL')), err: res.err, errors: res.errors && res.errors.slice(0, 3) })}`);
  return res;
}

// ---- --measure: a persistent profile, relaunched for every load (cold process, warm cache) ----
async function persistent(profile, udd, init) {
  const pw = require(path.join(L.ROOT, 'node_modules', 'playwright')); const pr = L.PROFILES[profile];
  const o = pr.viewport ? { viewport: pr.viewport } : (() => { const d = { ...pw.devices[pr.device] }; delete d.defaultBrowserType; return d; })();
  const ctx = pr.eng === 'webkit' ? await pw.webkit.launchPersistentContext(udd, { ...o, headless: true }) : await pw.chromium.launchPersistentContext(udd, { ...o, headless: true, channel: 'chrome', args: ['--mute-audio', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  await ctx.addInitScript(L.MUTE); await ctx.addInitScript(r => { try { localStorage.setItem('fi-staff', '1'); localStorage.setItem('fi2-welcome-v1', 'completed'); if (r) localStorage.setItem('fi2-last-spot-v1', r); } catch {} }, init || null);
  await ctx.addInitScript(FT); await ctx.addInitScript({ content: PAGE });
  return ctx;
}
async function leave(ctx, p) { return leaveImpl(ctx, p); }
const leaveImpl = async (ctx, p) => { try { await p.goto('about:blank'); } catch {} await ctx.close().catch(() => {}); };
async function measureSpot(profile, spot, runs) {
  const udd = fs.mkdtempSync(path.join(os.tmpdir(), 'fi-lastspot-')); const out = { profile, spot, rows: [] };
  try {
    let ctx = await persistent(profile, udd), p = ctx.pages()[0] || await ctx.newPage();
    await loadOnce(p, Q); await p.waitForTimeout(8000); const rec = await goSave(p, spot); out.saved = rec && { x: rec.x, z: rec.z };
    await leave(ctx, p); if (!rec) throw new Error('nothing saved at ' + spot);
    const recStr = JSON.stringify(rec);
    for (let i = 0; i < runs; i++) for (const kind of ['resume', 'square']) {
      ctx = await persistent(profile, udd, recStr); p = ctx.pages()[0] || await ctx.newPage(); const w = L.watch(p);
      const row = { kind, i };
      try {
        const { r, t } = await loadOnce(p, Q + (kind === 'square' ? '&lastspot=0' : ''));
        row.tapToReady = r.playToReady; const steps = await L.beaconSteps(p); const f0 = steps.find(s => /^town:frame0/.test(s[0])); row.frame0 = f0 ? Math.round(f0[1]) : null;
        row.beacon = (steps.map(s => s[0]).find(n => /^lastspot:/.test(n)) || '-').slice(0, 40); row.start = await state(p); row.net = await netBytes(p, t); row.packReqs = w.packReqs;
        if (c.str('shot', '') && kind === 'resume' && i === c.num('shot-run', 0)) { await p.waitForTimeout(1500); fs.mkdirSync(c.str('shot'), { recursive: true }); await p.screenshot({ path: path.join(c.str('shot'), `${spot}-${profile}.png`) }).catch(() => {}); }
        await p.waitForTimeout(10500); row.frames = await frames(p, t); row.pres = await presence(p, row.start);
        row.errors = w.errs.filter(e => !ENV_ERR.test(e)).length;
      } catch (e) { row.err = String(e.message || e).slice(0, 120); }
      await leave(ctx, p); out.rows.push(row);
      console.log(`  ${profile} ${spot} ${kind}#${i} ${JSON.stringify(row)}`);
    }
  } finally { try { fs.rmSync(udd, { recursive: true, force: true }); } catch {} }
  return out;
}

L.run('last-spot', async () => {
  if (c.opt.measure) {
    const all = []; const spots = c.str('spots', Object.keys(SPOTS).join(',')).split(',');
    for (const pr of PROFS) for (const s of spots) all.push(await measureSpot(pr, s, c.num('runs', 2)));
    L.saveJson(c.opt, 'last-spot-measure', all);
    return { ok: true, line: `last-spot measure ${all.length} spot runs` };
  }
  const all = []; for (const pr of PROFS) all.push(await gateOne(pr));
  L.saveJson(c.opt, 'last-spot', all); const bad = all.filter(r => !r.pass);
  return { ok: !bad.length, line: `last-spot ${bad.length ? 'FAIL' : 'PASS'} ${all.length - bad.length}/${all.length}` };
});

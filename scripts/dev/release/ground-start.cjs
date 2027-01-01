#!/usr/bin/env node
'use strict';
// ground-start (walk-start, Dec 7 2026; lib/town/walkStart.ts, _recovery-nov20/WALK-START-DEC7.md): the release gate's new-player row.
// A fresh profile (no welcome record, no progress) must start ON THE GROUND in walk mode at the square spawn with the ball at the feet,
// walk with real keys, take off on the jetpack at once (no lock), and log 0 page errors; a returning profile (welcome done) and
// `&walkstart=0` must keep the jetpack arrival. --frames also prints frame0 (load beacon) + the first 10 s of frame times.
const L = require('./lib.cjs');
const c = L.cli(`ground-start.cjs <base> [--profiles=desktop,iphone] [--frames] [--query=q] [--only=new|returning|off] [--json=f] [--shot=dir]`);
const BASE = L.baseUrl(c.pos[0]), PROFS = c.str('profiles', 'desktop,iphone').split(','), ONLY = c.str('only', ''), Q = c.str('query', '');
const SPAWN = { x: 103, z: -20 };
const PAGE = require('fs').readFileSync(require('path').join(__dirname, 'island-presence-page.js'), 'utf8');
const ENV_ERR = /access control checks|Access-Control-Allow-Origin|relay|WebSocket|ERR_CONNECTION_REFUSED|Failed to load resource/i; // the party relay refuses 127.0.0.1 (RC-25)
const FT = () => { window.__wsFt = []; const f = t => { window.__wsFt.push(t); if (window.__wsFt.length < 20000) requestAnimationFrame(f); }; requestAnimationFrame(f); };
const ev = (p, fn, a) => p.evaluate(fn, a).catch(e => ({ __err: String(e.message || e).slice(0, 160) }));
const state = p => ev(p, () => { const f = window.__fi2, q = f.player.root.position; let ball = null; try { f.scene.traverse(o => { if (!ball && o.name === 'player-ball' && o.visible) ball = { x: +o.position.x.toFixed(2), y: +o.position.y.toFixed(2), z: +o.position.z.toFixed(2) }; }); } catch {} return { mode: f.rideRef && f.rideRef.current, x: +q.x.toFixed(2), y: +q.y.toFixed(2), z: +q.z.toFixed(2), yaw: +f.player.root.rotation.y.toFixed(2), ball }; });
async function frames(p, tReadyPerf) {
  const r = await ev(p, t0 => { const a = window.__wsFt || [], out = []; for (let i = 1; i < a.length; i++) if (a[i] >= t0 && a[i] <= t0 + 10000) out.push(a[i] - a[i - 1]); const top = out.slice().sort((x, y) => y - x).slice(0, 3).map(x => Math.round(x)); out.sort((x, y) => x - y); const n = out.length; return { n, top, max: n ? +out[n - 1].toFixed(0) : null, p95: n ? +out[Math.floor(n * .95)].toFixed(0) : null, over50: out.filter(x => x > 50).length, over100: out.filter(x => x > 100).length }; }, tReadyPerf);
  return r;
}
// the new player's welcome, end to end (Next through the steps, the save-code sub-steps when saving is set up, Explore at the end)
async function welcomeThrough(p) {
  const seen = []; for (let i = 0; i < 24; i++) {
    const open = await ev(p, () => !!document.querySelector('dialog[open]')); if (!open || open.__err) return { done: true, taps: seen };
    let hit = false; for (const re of [/^Get my code/, /^I saved it/, /^Next$/, /^Explore/, /^Let.s (go|play)/, /^Play$/, /^Done$/]) { const b = p.getByRole('button', { name: re }); if (await b.count().catch(() => 0) && await b.first().isVisible().catch(() => false)) { await b.first().click({ timeout: 1500 }).catch(() => {}); seen.push(String(re).slice(2, 10)); hit = true; break; } }
    await p.waitForTimeout(hit ? 600 : 1000);
  }
  return { done: false, taps: seen };
}
async function one(profile, kind) {
  const P = L.PROFILES[profile]; const b = await L.launch(P.eng);
  const ctx = await L.newContext(b, profile, { welcome: kind === 'returning' }); await ctx.addInitScript(FT); await ctx.addInitScript({ content: PAGE });
  const p = await ctx.newPage(); const w = L.watch(p); const res = { profile, kind };
  try {
    await L.openTitle(p, BASE, ['time=day', kind === 'off' ? 'walkstart=0' : '', Q].filter(Boolean).join('&'));
    const r = await L.play(p); if (!r.ok) throw new Error('not playable');
    const tReady = await ev(p, () => performance.now()); res.ready = await state(p);
    const steps = await L.beaconSteps(p); const f0 = steps.find(s => s[0] === 'town:frame0-end' || /^town:frame0/.test(s[0])); res.frame0 = f0 ? Math.round(f0[1]) : null; res.playToReady = r.playToReady;
    await p.waitForTimeout(10500); if (c.opt.frames) res.frames = await frames(p, tReady);
    res.start = await state(p);
    if (c.str('shot', '')) await p.screenshot({ path: require('path').join(c.str('shot'), `${profile}-${kind}-welcome.png`) }).catch(() => {});
    if (kind !== 'returning') res.welcome = await welcomeThrough(p);
    // presence from the start view: chunks in the game camera's view near the player that it did not draw, empty slots in view, warm / block beacons
    res.near = await ev(p, ([x, z]) => window.__ipGame(x, z, 150, 2000), [res.start.x, res.start.z]); res.empty = await ev(p, () => window.__ipEmpty(150, 220));
    res.blocks = (await L.beaconSteps(p)).map(s => s[0]).filter(n => /BLOCK|nb:block|warm-?miss|wm:/i.test(n)).slice(0, 8);
    res.obstaclesNear = await ev(p, ([x, z]) => { try { return (window.__fi2.world.obstacles || []).filter(o => Math.hypot((o.x || 0) - x, (o.z || 0) - z) < 1.2).length; } catch { return null; } }, [res.start.x, res.start.z]);
    if (c.str('shot', '')) await p.screenshot({ path: require('path').join(c.str('shot'), `${profile}-${kind}.png`) }).catch(() => {});
    const ok = [];
    if (res.welcome) ok.push(['welcome end to end', res.welcome.done]);
    if (kind === 'new') {
      const up = +(await ev(p, () => globalThis.__fiShore && globalThis.__fiShore.LEVEL || 0)) || 0;/* Jan 1 2027: the whole town stands higher on the new island (lib/town/shoreAll); every height below is over its ground */ res.up = up;
      ok.push(['walk mode', res.start.mode === 'walk'], ['at the square spawn (public arrival ring 1.5-4 m)', Math.hypot(res.ready.x - SPAWN.x, res.ready.z - SPAWN.z) < 4.5 && res.ready.mode === 'walk'], ['on the ground', res.start.y - up < 1.5 && res.start.y - up > -.5], ['ball at the feet', !!res.start.ball && Math.hypot(res.start.ball.x - res.start.x, res.start.ball.z - res.start.z) < 1.6 && res.start.ball.y - up < 1.2]);
      // close the welcome if it is over the island, then walk with real keys
      await p.mouse.click(5, 300).catch(() => {}); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(2200); await p.keyboard.up('ArrowUp'); await p.waitForTimeout(400);
      res.walked = await state(p); const d = Math.hypot(res.walked.x - res.start.x, res.walked.z - res.start.z); res.walkedM = +d.toFixed(1);
      ok.push(['walks (keys)', d > 2 && res.walked.mode === 'walk' && res.walked.y - up < 1.5]);
      await ev(p, () => window.__fi2.selectRide('jetpack')); await p.waitForTimeout(2500); res.jet = await state(p);
      ok.push(['jetpack free at once', res.jet.mode === 'jetpack' && res.jet.y - up > 3]);
    } else ok.push(['jetpack arrival kept', res.start.mode === 'jetpack' && res.start.y > 10]);
    res.errors = w.errs.filter(e => !ENV_ERR.test(e)); ok.push(['0 page errors', !res.errors.length], ['nothing lost in view near the player', !!res.near && !res.near.__err && res.near.frames > 0 && !res.near.lost], ['no empty chunk slot in view', !res.empty || res.empty.__err || !res.empty.view]);
    res.checks = ok.map(([n, v]) => (v ? 'ok ' : 'FAIL ') + n); res.pass = ok.every(x => x[1]);
  } catch (e) { res.pass = false; res.err = String(e.message || e).slice(0, 200); }
  await b.close().catch(() => {});
  console.log(`  ${profile} ${kind} ${res.pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ ready: res.ready, start: res.start, up: res.up, walkedM: res.walkedM, jet: res.jet && res.jet.y, frame0: res.frame0, frames: res.frames, near: res.near && { inview: res.near.inview, lost: res.near.lost }, empty: res.empty && res.empty.view, blocks: res.blocks, obst: res.obstaclesNear, checks: res.checks, err: res.err, errors: res.errors && res.errors.slice(0, 3) })}`);
  return res;
}
L.run('ground-start', async () => {
  const all = [];
  for (const pr of PROFS) for (const k of ['new', 'returning', 'off']) if (!ONLY || ONLY.split(',').includes(k)) all.push(await one(pr, k));
  L.saveJson(c.opt, 'ground-start', all);
  const bad = all.filter(r => !r.pass);
  return { ok: !bad.length, line: `ground-start ${bad.length ? 'FAIL' : 'PASS'} ${all.length - bad.length}/${all.length}` };
});

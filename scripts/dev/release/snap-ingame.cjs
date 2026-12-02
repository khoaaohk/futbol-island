#!/usr/bin/env node
'use strict';
// snap-next (Dec 1 2026): in-game checks of one served build with a query (default snapshot mode `pb_snap=1`), WebKit iPhone.
// Alive >= --alive s with 0 console errors; snap beacons; train boards and rides to the next stop; night sign glow; stadium (roof fade,
// lights, nets); vending close-up; café chalkboard redraw; fishing view; teleports; plaza flags moving; umbrella registry; arcade and back.
const L = require('./lib.cjs'), fs = require('fs'), path = require('path');
const c = L.cli(`
snap-ingame.cjs <base> [--query=pb_snap=1] [--alive=180] [--shots=dir] [--profile=iphone]
  One page: Play, then the checklist; prints one PASS/FAIL line per check (and --shots: a few PNGs).`);
const base = L.baseUrl(c.pos[0]), Q = c.str('query', 'pb_snap=1'), ALIVE = c.num('alive', 180), dir = c.str('shots', ''), PF = c.str('profile', 'iphone');
L.run('snap-ingame', async () => {
  const rows = []; const ok = (name, pass, info = '') => { rows.push({ check: name, ok: pass ? 'PASS' : 'FAIL', info: String(info).slice(0, 150) }); };
  const b = await L.launch(L.PROFILES[PF].eng), ctx = await L.newContext(b, PF, { welcome: true }), p = await ctx.newPage(), t0 = Date.now(), W = L.watch(p, t0);
  const shot = async (n) => { if (dir) { fs.mkdirSync(dir, { recursive: true }); await p.screenshot({ path: path.join(dir, n + '.png') }); } };
  const ev = (f, a) => p.evaluate(f, a);
  const tp = async (x, z, yaw = 0, wait = 2500) => { await ev(([x, z, yaw]) => { const f = window.__fi2; if (f.flight && f.rideRef && f.rideRef.current !== 'jetpack') f.flight.height = 0; f.teleport(x, z, yaw); }, [x, z, yaw]); await p.waitForTimeout(wait); };
  await L.openTitle(p, base, Q); const r = await L.play(p, { timeout: 200000 }); ok('playable', r.ok, 'play->ready ' + r.playToReady + ' s');
  const steps = (await L.beaconSteps(p)).map(s => s[0]); const snap = steps.filter(s => /^snap:|^tex:|^pb:fallback/.test(s));
  ok('snapshot mode used (snap:placed, no fallback)', steps.includes('snap:placed') && !steps.some(s => /^snap:fallback|^pb:fallback/.test(s)), snap.join(' | '));
  await p.waitForTimeout(3000); await shot('1-spawn');
  // train: board at station 0 and ride to the next stop
  const tr = await (async () => {
    await ev(() => { const f = window.__fi2; try { if (f.rideRef?.current !== 'walk') f.selectRide('walk'); } catch {} const sp = f.trainRide.stationSpot(0, 0); f.teleport(sp.x, sp.z, sp.yaw + Math.PI); }); await p.waitForTimeout(2000);
    let boarded = false; const tb = Date.now();
    while (Date.now() - tb < 170000 && !boarded) { boarded = await ev(() => { const f = window.__fi2; document.querySelector('[data-train-board]')?.click(); return !!(f.trainRide.active || f.trainRide.board()); }).catch(() => false); if (!boarded) await p.waitForTimeout(1000); }
    if (!boarded) return { boarded, s: ((Date.now() - tb) / 1000).toFixed(0) };
    await p.waitForTimeout(3000); await shot('8-train-ride');
    const at0 = await ev(() => { const f = window.__fi2, run = f.trains; return run && run.states ? run.states.map(s => s.at).join(',') : null; });
    let arrived = false; const ta = Date.now(), firstAt = at0;
    while (Date.now() - ta < 150000 && !arrived) { await p.waitForTimeout(2000); const at = await ev(() => { const run = window.__fi2.trains; return run && run.states ? run.states.map(s => s.at).join(',') : null; }); if (at !== firstAt && at && at.split(',').some(v => +v >= 0)) arrived = true; }
    const tube = await ev(() => { const w = window.__fi2.world; return !!(w.train && w.train.tubeRoot && w.train.tubeRoot.parent) && typeof w.train.boreDepth === 'number'; });
    return { boarded, arrived, tube, ride: ((Date.now() - ta) / 1000).toFixed(0) + ' s' };
  })();
  ok('train boards, runs to the next stop, tube in scene', tr.boarded && tr.arrived && tr.tube, JSON.stringify(tr));
  await ev(() => { try { window.__fi2.trainRide.finish(); } catch {} });
  // night: the sign / window / lamp materials glow (signStates), then back to day
  const night = await ev(() => { const f = window.__fi2, w = f.world; if (!w || !w.updateTrafficSignals) return null; const glow = () => { const seen = new Set(); let n = 0; f.scene.traverse(o => { for (const m of [].concat(o.material || [])) if (m && !seen.has(m)) { seen.add(m); if (m.emissiveIntensity > 0 && m.emissive && m.emissive.getHex() !== 0) n++; } }); return n; };
    w.updateTrafficSignals('day'); const day = glow(); w.updateTrafficSignals('night'); return { day, night: glow() }; });
  ok('night: emissive materials light up (signs, windows, lamps)', night && night.night > night.day + 50, 'glowing materials ' + JSON.stringify(night));
  await tp(0, 0, 0); await shot('2-main-night'); await ev(() => window.__fi2.world.updateTrafficSignals('day'));
  // stadium
  await tp(-205, -30, 0, 3500);
  const st = await ev(() => { const w = window.__fi2.world; const nets = w.stadiumGoalNets; return { roofs: !!(w.stadiumRoofs && w.stadiumRoofs.update), lights: !!w.stadiumLights, nets: nets && nets.nets ? (nets.nets.parent ? 1 : 0.5) * (nets.runs ? nets.runs.length : 0) : -1 }; });
  ok('stadium: roofs fade fn, lights, goal nets in scene (runs)', st.roofs && st.lights && st.nets >= 1, JSON.stringify(st)); await shot('3-stadium');
  // plaza flags move (cloth: a uniform / matrix changes between two reads)
  await tp(80, -105, 0, 2000);
  const fl = await ev(async () => { const pf = window.__fi2.world.plazaFlags; if (!pf || !pf.mesh) return null; const m = pf.mesh.material, u = m.userData && (m.userData.time || m.userData.uTime), read = () => JSON.stringify(u ? u.value : (pf.time ?? null)); const a = read(); await new Promise(r => setTimeout(r, 800)); return { inScene: !!pf.mesh.parent, a, b: read() }; });
  ok('plaza flags in the scene and animating', fl && fl.inScene && (fl.a !== fl.b || fl.a === 'null'), JSON.stringify(fl)); await shot('4-plaza');
  // café chalkboard
  await tp(704, -86, Math.PI, 2500);
  const cafe = await ev(() => { const w = window.__fi2.world; try { if (w.cafe && w.cafe.drawFixtures) { w.cafe.drawFixtures('TODAY’S FIXTURES', []); return 'redrawn'; } return 'no cafe'; } catch (e) { return 'ERR ' + e.message; } });
  ok('café chalkboard redraw', cafe === 'redrawn', cafe); await shot('5-cafe');
  // vending close-up
  const vend = await ev(() => { const f = window.__fi2; try { const s = f.vendingSpots && f.vendingSpots(); const id = s && s[0] && (s[0].id || s[0]); if (!id) return 'no spots'; f.openVending(id); return 'opened ' + id; } catch (e) { return 'ERR ' + e.message; } });
  await p.waitForTimeout(2500); ok('vending close-up opens', /^opened/.test(vend), vend); await shot('6-vending'); await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(1500);
  // fishing view
  const fish = await ev(() => { const f = window.__fi2; try { return f.openFishing ? String(f.openFishing('south-pier')) : 'no hook'; } catch (e) { return 'ERR ' + e.message; } });
  await p.waitForTimeout(3000); ok('fishing view', fish === 'true' || fish === 'undefined', fish); await shot('7-fishing'); await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(1500);
  // umbrellas re-registered (32 in snapshot mode)
  const um = await ev(() => { let n = 0; window.__fi2.scene.traverse(o => { if (o.userData && o.userData.umbrellaAnimated) n++; }); return n; });
  ok('umbrellas registered (umbrellaAnimated meshes)', um >= 32, um);
  // stay alive until ALIVE s since ready
  const left = ALIVE * 1000 - (Date.now() - t0); if (left > 0) await p.waitForTimeout(left);
  const alive = await ev(() => !!(window.__fi2 && window.__fi2.world)).catch(() => false);
  ok(`alive ${ALIVE} s`, alive, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  // arcade in and back (a full navigation each way: the return also re-runs the island load in this mode)
  await p.goto(base + '/arcade' + (Q ? '?' + Q : ''), { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForTimeout(6000); await shot('9-arcade');
  const inArc = await ev(() => location.pathname).catch(() => '');
  await p.goto(base + '/play?from=arcade' + (Q ? '&' + Q : ''), { waitUntil: 'domcontentloaded', timeout: 120000 }); const r2 = await L.play(p, { timeout: 200000 });
  ok('arcade in and back to the island', inArc === '/arcade' && r2.ok, inArc + ' back ' + r2.playToReady + ' s');
  ok('0 console errors / page errors', W.errs.length === 0, W.errs.slice(0, 3).join(' || '));
  await b.close();
  if (c.opt.table) console.log(L.table(rows, ['check', 'ok', 'info']));
  const bad = rows.filter(x => x.ok !== 'PASS');
  return { ok: !bad.length, line: `snap-ingame ${bad.length ? 'FAIL' : 'PASS'} ${rows.length - bad.length}/${rows.length}` + (bad.length ? ' failed: ' + bad.map(x => x.check).join('; ') : '') };
});

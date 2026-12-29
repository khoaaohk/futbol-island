#!/usr/bin/env node
'use strict';
// dl-area (Dec 5 2026, _recovery-nov20/DL-AREA-DEC5.md): the first-visit download, critical bytes first (lib/town/dlArea.ts, DARK:
// `&lag_dlarea=1`). Checks: the switch (default off, `=log`, `lag=0`), the ledger buckets / lines, the critical gate (shore-field file
// waits for the spawn packs / frame 0 / the cap), the title build's picture wait, and the title pack prefetch in lanes on the real bake
// (islandPacks.ts prefetchIsland: 1 request at a time by default, DL_PACK_LANES with the switch, same files, nearest first, the meter
// counting busy wall time, a failure stops every lane).
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript'), assert = require('node:assert/strict');
const base = path.resolve(__dirname, '..'), req = require('node:module').createRequire(base + '/package.json');
function loadTs(file, map = {}, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync(path.join(base, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} }; const names = Object.keys(globals);
  new Function('exports', 'module', 'require', ...names, code)(mod.exports, mod, id => map[id] ?? req(id), ...names.map(n => globals[n])); return mod.exports;
}
const src = f => fs.readFileSync(path.join(base, f), 'utf8');
(async () => {
  // ---- the switch: DARK ----
  assert.match(src('lib/lagSwitches.ts'), /'lookkeep','dlarea'/, 'dlarea is in LAG_DEFAULT_OFF');
  const beacons = []; let tapped = false; const timers = [];
  const D = loadTs('lib/town/dlArea.ts', { '../loadBeacon': { beacon: s => beacons.push(s) }, './prebuiltSignals': { playTapped: () => tapped } },
    { setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout: () => {} });
  assert.equal(D.dlAreaModeOf(''), 'off'); assert.equal(D.dlAreaModeOf('?lag_dlarea=1'), 'on'); assert.equal(D.dlAreaModeOf('?lag_dlarea=log'), 'log');
  assert.equal(D.dlAreaModeOf('?lag=0&lag_dlarea=1'), 'off'); assert.equal(D.dlAreaModeOf('?lag_dlarea=0'), 'off');
  // ---- night-fixes (Dec 6): the mode is read from the URL at /play time (a client-side navigation from /privacy kept 'off') ----
  { const loc = { pathname: '/privacy', search: '' }; const bufs = []; const perf = { now: () => 0, setResourceTimingBufferSize: n => bufs.push(n) };
    const D2 = loadTs('lib/town/dlArea.ts', { '../loadBeacon': { beacon: () => {} }, './prebuiltSignals': { playTapped: () => false } }, { window: {}, location: loc, performance: perf });
    // the module reads globalThis.location: point it at the fake page
    const saved = globalThis.location; globalThis.location = loc;
    try { assert.equal(D2.dlAreaMode(), 'off', '/privacy without the switch'); assert.deepEqual(bufs, []);
      loc.pathname = '/play'; loc.search = '?lag_dlarea=1'; assert.equal(D2.dlAreaMode(), 'on', 'client-side navigation into /play: the switch is read there');
      loc.search = ''; assert.equal(D2.dlAreaMode(), 'on', 'cached once read on /play');
      assert.match(src('lib/town/dlArea.ts'), /play:\/\^\\\/play\(\\\/\|\$\)\/\.test\(String\(l\?\.pathname\?\?''\)\)/); assert.match(src('lib/town/dlArea.ts'), /if\(typeof window!=='undefined'&&play\)\{mode=m;if\(m!=='off'\)rtBuffer\(\);\}/);
    } finally { if (saved === undefined) delete globalThis.location; else globalThis.location = saved; } }
  // ---- off: nothing waits, nothing is said, the picture wait is the old rule ----
  D.__dlResetForTest('off');
  let done = false; await D.dlAfterCritical().then(() => { done = true; }); assert.ok(done, 'off: the gate is open');
  D.dlMark('merge'); D.dlMark('phase1'); D.dlMark('f0'); D.dlTexWait(5000); assert.deepEqual(beacons, [], 'off: no dl: line');
  assert.equal(D.dlTexWaitOk(0, 1199, 1200), true); assert.equal(D.dlTexWaitOk(0, 1200, 1200), false);
  // ---- buckets + ledger ----
  const W = loadTs('lib/town/dlLedger.ts', { '../loadBeacon': { beacon: s => beacons.push(s) } }), B = W.dlBucket;/* its own file since Dec 29 2026: fetched only with the switch */ assert.match(src('lib/town/dlArea.ts'), /void import\('\.\/dlLedger'\)/); assert.doesNotMatch(src('lib/town/dlArea.ts'), /^import[^\n]*dlLedger/m); assert.equal(B('/island/p/012c470336d190f6.bin'), 'p'); assert.equal(B('/island/p/114de7739fc1069a.ktx2'), 't'); assert.equal(B('/island/p/5849a89230e7a85a.rgbz'), 't');
  assert.equal(B('/basis/r169/basis_transcoder.wasm'), 't'); assert.equal(B('/island/p/shore-field-d9b8ccb0b8de.bin.gz'), 's'); assert.equal(B('/island/p/leftovers-505339c11e67.bin'), 's');
  assert.equal(B('/island/comic-x/packs/manifest.json?x=1'), 's'); assert.equal(B('https://h/_next/static/chunks/88292-ab.js'), 'j'); assert.equal(B('/audio/welcome.m4a'), 'a'); assert.equal(B('/splash/cat.webp'), 'o');
  const es = [{ name: '/island/p/012c470336d190f6.bin', transferSize: 1048576, responseEnd: 100 }, { name: '/x.js', encodedBodySize: 0, transferSize: 0, responseEnd: 50 },
    { name: '/_next/static/chunks/a.js', encodedBodySize: 524288, responseEnd: 200 }, { name: '/m.mp3', transferSize: 2097152, responseEnd: 70000 }];
  const l0 = W.dlLedger(es, 1000, 0, 1500); assert.equal(l0.n, 2); assert.equal(l0.b.p, 1048576); assert.equal(l0.b.j, 524288);
  assert.equal(W.dlLedgerText('f0', l0), 'dl:f0 1.5MB 2 p1.0 t.0 j.5 s.0 o.0');
  assert.equal(W.dlLedgerText('60', W.dlLedger(es, 1000, 1500, 61500)), 'dl:60 .0MB 0 p.0 t.0 j.0 s.0 a.0 o.0');
  assert.equal(W.dlLedger(es, 1000, 1500, 71500).b.a, 2097152);
  // ---- on: the gate waits for the spawn packs, frame 0 or the cap ----
  D.__dlResetForTest('on'); beacons.length = 0;
  const order = []; const g = D.dlAfterCritical().then(() => order.push('gate')); await null; await null; assert.deepEqual(order, [], 'on: waits');
  D.dlMark('merge'); D.dlMark('phase1'); await g; assert.deepEqual(order, ['gate']); assert.ok(beacons.includes('dl:critical phase1'), beacons.join());
  D.__dlResetForTest('on'); timers.length = 0; let capped = false; const g2 = D.dlAfterCritical().then(() => { capped = true; });
  assert.equal(timers.length, 1); assert.equal(timers[0].ms, D.DL_CRITICAL_CAP_MS); timers[0].f(); await g2; assert.ok(capped, 'the cap opens the gate');
  D.__dlResetForTest('on'); beacons.length = 0; D.dlMark('prefetch'); let at = false; await D.dlAfterCritical().then(() => { at = true; }); assert.ok(at, 'title prefetch done = open');
  // ---- on: the title build's picture wait ----
  D.__dlResetForTest('on'); tapped = false;
  assert.equal(D.dlTexWaitOk(0, 5000, 1200), true, 'title: still waiting at 5 s'); assert.equal(D.dlTexWaitOk(0, D.DL_TITLE_TEX_MS, 1200), false, 'title cap');
  tapped = true; assert.equal(D.dlTexWaitOk(0, 6000, 1200), true, 'tap seen at 6 s'); assert.equal(D.dlTexWaitOk(0, 7100, 1200), true); assert.equal(D.dlTexWaitOk(0, 7300, 1200), false, 'at most TEX_WAIT_MS after the tap');
  D.__dlResetForTest('on'); tapped = true; D.dlTexWaitOk(500, 500, 1200); assert.equal(D.dlTexWaitOk(500, 1699, 1200), true); assert.equal(D.dlTexWaitOk(500, 1700, 1200), false, 'a build after the tap: the old rule');
  // ---- on / log: ledger lines ----
  D.__dlResetForTest('log'); beacons.length = 0; D.dlTexWait(900); D.dlTexWait(1500); assert.deepEqual(beacons, ['dl:wait tex 1500ms']);
  // ---- the title pack prefetch on the real bake ----
  let cur; try { cur = JSON.parse(src('public/island/current.json')).comic; } catch { console.log('dl-area: PASS (pure parts; prefetch SKIPPED: no bake)'); return; }
  const dir = path.join(base, 'public/island', cur, 'packs');
  const L = loadTs('lib/town/islandPacks.ts');
  const server = (failAt = -1, lat = 3) => { const s = { calls: [], inflight: 0, peak: 0, starts: [] }; s.fetch = async (url, init = {}) => {
    const n = s.calls.push(url); s.inflight++; s.peak = Math.max(s.peak, s.inflight);
    try { await new Promise(r => setTimeout(r, lat)); if (init.signal && init.signal.aborted) throw new DOMException('aborted', 'AbortError');
      if (/\.bin$/.test(url) && failAt >= 0 && s.calls.filter(u => /\.bin$/.test(u)).length === failAt + 1) throw new TypeError('network down');
      const file = url.startsWith('/island/p/') ? path.join(base, 'public/island/p', path.basename(url)) : path.join(dir, path.basename(url));
      if (!fs.existsSync(file)) return new Response('nope', { status: 404 }); return new Response(fs.readFileSync(file)); } finally { s.inflight--; } }; return s; };
  const cacheStub = () => { const stores = new Map(); return { open: async n => { if (!stores.has(n)) stores.set(n, new Map()); const m = stores.get(n);
    return { match: async u => m.has(u) ? new Response(m.get(u)) : undefined, put: async (u, r) => { m.set(u, new Uint8Array(await r.arrayBuffer())); }, delete: async u => m.delete(u) }; }, keys: async () => [...stores.keys()], delete: async n => stores.delete(n) }; };
  const BASE = '/island/' + cur + '/packs/';
  const pf = async (search, failAt, lat) => { globalThis.location = { search }; const s = server(failAt, lat); const t0 = Date.now(); const before = L.prefetchMeter();
    const r = await L.prefetchIsland(BASE, { fetchImpl: s.fetch, caches: cacheStub(), stallMs: 60000, retries: 0 }); const m = L.prefetchMeter();
    return { r, s, wall: Date.now() - t0, bytes: m.bytes - before.bytes, ms: m.ms - before.ms, packs: s.calls.filter(u => /\/p\/[0-9a-f]{16}\.bin$/.test(u)) }; };
  // SPEED-1 (Dec 29 2026): `lag_packfirst` is the default now; these rows are the order before it (`&lag_packfirst=0`)
  const a = await pf('?pb_area=1&lag_packfirst=0'), b = await pf('?pb_area=1&lag_packfirst=0&lag_dlarea=1'), c = await pf('?pb_area=1&lag=0&lag_dlarea=1');
  assert.ok(a.r.ok && b.r.ok && c.r.ok); assert.equal(a.r.cached, b.r.cached); assert.equal(a.packs.length, b.packs.length);
  assert.deepEqual([...b.packs].sort(), [...a.packs].sort(), 'the same files'); assert.deepEqual(b.packs.slice(0, 3), a.packs.slice(0, 3), 'nearest first');
  assert.equal(a.s.peak, 1); assert.equal(c.s.peak, 1, 'lag=0 = one lane'); assert.equal(b.s.peak, 3, 'three lanes');
  assert.equal(a.bytes, b.bytes, 'meter bytes equal'); assert.ok(b.ms >= b.wall - 5, `meter >= busy wall time (${b.ms} ms >= ${b.wall} ms)`);
  // night-fixes (Dec 6, RC-18 Pixel slow line): with a real wait per request (each pack 12 ms to its first byte) the 3-lane meter must read
  // the line like ONE lane does (busy wall + the hidden time to first byte x 2/3), or choosePackPath picks packs on a slow line
  { const a2 = await pf('?pb_area=1&lag_packfirst=0', -1, 12), b2 = await pf('?pb_area=1&lag_packfirst=0&lag_dlarea=1', -1, 12); const r = b2.ms / a2.ms;
    assert.ok(b2.wall < a2.wall * 0.6, `3 lanes are faster on the wall (${b2.wall} vs ${a2.wall} ms)`); assert.ok(r > 0.8 && r < 1.25, `3-lane meter ${b2.ms} ms ~ 1-lane meter ${a2.ms} ms (ratio ${r.toFixed(2)})`);
    console.log(`ok   per-lane meter: 1 lane ${a2.ms} ms, 3 lanes ${b2.ms} ms (wall ${b2.wall} ms)`); }
  const f = await pf('?pb_area=1&lag_packfirst=0&lag_dlarea=1', 4); assert.equal(f.r.ok, false, 'a failed pack = prefetch not ok');
  await new Promise(r => setTimeout(r, 50)); const after = f.packs.length; await new Promise(r => setTimeout(r, 100)); assert.equal(f.packs.length, after, 'every lane stopped');
  assert.ok(after <= 4 + 3, `no lane went on (${after} pack requests)`);
  // ---- SPEED-1, the default: list, index, the small files beside the first pack, then PACK_LANES packs at once; nobody asks twice ----
  { const d = await pf('?pb_area=1', -1, 8), name = u => path.basename(u).replace(/-[0-9a-f]{12}\..*$/, ''), isPack = u => /\/p\/[0-9a-f]{16}\.bin$/.test(u);
    assert.ok(d.r.ok); assert.deepEqual([...d.packs].sort(), [...a.packs].sort(), 'the same packs'); assert.equal(d.packs[0], a.packs[0], 'nearest first'); assert.equal(d.r.cached, a.r.cached);
    const order = d.s.calls.map(u => isPack(u) ? 'pack' : name(u)), small = ['gameplay', 'chunks-meta', 'town', 'materials', 'handles', 'leftovers'];
    assert.equal(order[0], 'manifest.json'); assert.ok(order.indexOf('world-index.json') <= 2); for (const k of small) assert.ok(order.includes(k) && order.indexOf(k) < order.indexOf('pack', order.indexOf('pack') + 1) + small.length, k + ' comes with the first pack: ' + order.slice(0, 12));
    assert.ok(order.slice(0, 9).filter(k => k === 'pack').length <= 2, 'one pack at a time until the small files are in: ' + order.slice(0, 12)); assert.equal(new Set(d.s.calls).size, d.s.calls.length, 'no file twice');
    const tail = d.s.calls.slice(order.lastIndexOf('leftovers') + 3); assert.ok(tail.every(isPack)); assert.ok(d.s.peak >= L.PACK_LANES && d.s.peak <= small.length + 2, `${L.PACK_LANES} at once (${d.s.peak})`); assert.ok(d.wall < a.wall * (8 / 3) * .6, `faster than one at a time (${d.wall} ms)`);
    // the loader takes what is here: list, index, data, snapshot: no request at all; the next page load of the same file asks again
    const again = server(), io = { fetchImpl: again.fetch, caches: cacheStub() }, m = await L.loadManifest(BASE, io); assert.equal(m.packs.length, a.packs.length);
    const idx = JSON.parse(new TextDecoder().decode(await L.fetchIslandFile(BASE + 'world-index.json', io))).files, u = k => idx[k].file.startsWith('/') ? idx[k].file : BASE + idx[k].file;
    for (const k of ['gameplay', 'chunks-meta', 'town']) assert.equal((await L.fetchIslandFile(u(k), io)).length, idx[k].gzip, k);
    for (const k of ['materials', 'handles', 'leftovers']) assert.equal((await L.cachedIslandFile(u(k), idx[k].gzip, io)).length, idx[k].gzip, k);
    assert.deepEqual(again.calls, [], 'nothing is asked for twice'); await L.fetchIslandFile(u('gameplay'), io); assert.equal(again.calls.length, 1, 'taken once');
    // a line that breaks in the middle: every lane stops, and the loader asks itself for what did not come
    const g = await pf('?pb_area=1', 6); assert.equal(g.r.ok, false); await new Promise(r => setTimeout(r, 60)); const k2 = g.s.calls.length; await new Promise(r => setTimeout(r, 80)); assert.equal(g.s.calls.length, k2, 'every lane stopped');
    const own = server(), io2 = { fetchImpl: own.fetch, caches: cacheStub(), retries: 0 }; for (const k of ['gameplay', 'handles']) assert.equal((k === 'handles' ? await L.cachedIslandFile(u(k), idx[k].gzip, io2) : await L.fetchIslandFile(u(k), io2)).length, idx[k].gzip, k + ' after a break');
    console.log(`ok   the default: ${d.packs.length} packs + ${small.length} small files in ${d.wall} ms at 8 ms a file, ${d.s.peak} at once at most`); }
  console.log(`dl-area: PASS (prefetch ${a.packs.length} packs: 1 lane ${a.wall} ms, 3 lanes ${b.wall} ms; meter ${b.ms} ms busy)`);
})().catch(e => { console.error('dl-area: FAIL', e && e.stack || e); process.exit(1); });

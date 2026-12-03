#!/usr/bin/env node
'use strict';
const L = require('./lib.cjs');
const CASES = {
  stall: 'packs after the 4th never answer (held)', reset: 'connection reset on every pack after the 12th', blockall: 'every pack request fails',
  hangall: 'every /island/ request hangs', manifesthang: 'manifest / world-index / chunks-meta / gameplay hang', manifest500: 'manifest.json answers 500',
  corrupt: 'pack #3 has flipped bytes', '404one': 'pack #6 answers 404 once', offline: 'network goes offline 2 s after the title', bw20k: 'packs via a 20 KB/s proxy',
  bw150k: 'packs via a 150 KB/s proxy', hidden: 'tab hidden 20 s, 4 s after Play', block: 'main thread blocked 400 ms every 1.5 s once packs flow', cpu6slow4g: 'Chrome Pixel, 6x CPU, Slow 4G, ?prebuilt=1',
  snap404: 'snapshot mode (?pb_snap=1): the leftovers file (named in world-index) answers 404 -> today\'s image mode, playable',
};
const c = L.cli(`
failures.cjs <baseUrl> [case ...] [--table] [--json=file] [--timeout=s] [--block=ms@every]
  The pre-built path failure table. One fresh browser per case (WebKit iPhone, plain /play = the pre-built path; cpu6slow4g uses
  Chrome Pixel because only Chrome can throttle). Per case: seconds Play -> playable, end state, whether a failure was counted
  (localStorage fi2-pb-fail-v1), pack requests, page errors. No case given = all (about 10-20 min). Exit 1 if any case never gets playable.
  Cases: ${Object.keys(CASES).join(', ')}
  Runtime: 20-120 s per case. --table prints the table. Simulated network faults only: not a real phone.`);
const base = L.baseUrl(c.pos[0]);
const pick = c.pos.slice(1).length ? c.pos.slice(1) : Object.keys(CASES);
const unknown = pick.filter(k => !CASES[k]); if (unknown.length) { console.error('unknown case: ' + unknown.join(', ')); process.exit(2); }

async function runCase(name) {
  const chromeCase = name === 'cpu6slow4g', profile = chromeCase || process.env.FP === 'pixel' ? 'pixel' : process.env.FP === 'desktop' ? 'desktop' : 'iphone'; // P6: FP=pixel runs every case on Chrome Pixel (with Q=pb_all=1)
  const b = await L.launch(L.PROFILES[profile].eng);
  const held = [], per = {}; let packN = 0, firstPackAt = null, proxy = null, snapFile = null;
  try {
    if (name === 'bw20k' || name === 'bw150k') proxy = await L.throttleProxy(base, name === 'bw20k' ? 20000 : 150000);
    const ctx = await L.newContext(b, profile, { welcome: true }), p = await ctx.newPage(), w = L.watch(p);
    await ctx.route(/\/island\//, async r => {
      const u = r.request().url(), pk = L.isPack(u);
      if (pk) { packN++; per[u] = (per[u] || 0) + 1; if (!firstPackAt) firstPackAt = Date.now(); }
      if (name === 'snap404' && /world-index/.test(u)) { const res = await r.fetch(); const buf = Buffer.from(await res.body()); try { snapFile = JSON.parse(buf.toString()).files.leftovers.file.split('/').pop(); } catch {} return r.fulfill({ response: res, body: buf }); }
      if (name === 'snap404' && snapFile && u.split('?')[0].endsWith('/' + snapFile)) return r.fulfill({ status: 404, body: 'nf' });
      if (name === 'blockall' && pk) return r.abort('failed');
      if (name === 'hangall') { held.push(r); return; }
      if (name === 'manifesthang' && /manifest\.json|world-index|chunks-meta|gameplay/.test(u)) { held.push(r); return; }
      if (name === 'manifest500' && /manifest\.json/.test(u)) return r.fulfill({ status: 500, body: 'x' });
      if (name === 'stall' && pk && packN > 4) { held.push(r); return; }
      if (name === 'reset' && pk && packN > 12) return r.abort('connectionreset');
      if (name === 'corrupt' && pk && packN === 3) { const res = await r.fetch(); const buf = Buffer.from(await res.body()); for (let k = 100; k < buf.length; k += 97) buf[k] ^= 0x5a; return r.fulfill({ response: res, body: buf }); }
      if (name === '404one' && pk && packN === 6) return r.fulfill({ status: 404, body: 'nf' });
      if (proxy && pk) return r.continue({ url: u.replace(/:\/\/[^/]+/, '://127.0.0.1:' + proxy.port) });
      return r.continue();
    });
    await L.openTitle(p, base, (chromeCase ? 'prebuilt=1' : name === 'snap404' ? 'pb_snap=1' : '') + (process.env.Q ? '&' + process.env.Q : '')); // area-load-2: Q appended
    if (chromeCase) await L.cdp(p, { cpu: 6, net: 'slow4g' });
    if (name === 'offline') { await p.waitForTimeout(2000); await ctx.setOffline(true); }
    const timers = [];
    if (name === 'block') { const [ms, ev] = c.str('block', '400@1500').split('@').map(Number); timers.push(setInterval(() => { if (firstPackAt) L.blockMain(p, ms); }, ev)); }
    if (name === 'hidden') timers.push(setTimeout(async () => { await L.hideTab(p, true).catch(() => {}); setTimeout(() => L.hideTab(p, false).catch(() => {}), 20000); }, 4000));
    const pl = await L.play(p, { timeout: c.num('timeout', 150) * 1000 });
    timers.forEach(t => { clearInterval(t); clearTimeout(t); });
    if (name === 'offline') await ctx.setOffline(false);
    await p.waitForTimeout(4000);
    const rec = await L.failRecord(p), chunks = pl.ok ? await L.chunkCount(p) : null, pbst = await L.pbState(p), choice = await L.pbChoice(p);
    const title = await p.evaluate(() => document.querySelector('[data-title-state]')?.getAttribute('data-title-state') || (document.querySelector('[data-title-fixing-try]') ? 'fixing-card' : null)).catch(() => null);
    for (const h of held) h.abort().catch(() => {});
    return { case: name, eng: L.PROFILES[profile].eng + '/' + profile, ok: pl.ok, secToPlayable: pl.playToReady, end: pl.ok ? (pbst || 'device') + (chunks ? ' ' + chunks + 'ch' : '') : 'NOT PLAYABLE (' + (title || 'no title') + ')', choice, snap: name === 'snap404' ? (await L.beaconNames(p, /^snap:/)).join('|').slice(0, 90) : undefined, counted: rec ? rec.slice(0, 40) : 'no', packReqs: w.packReqs, errs: w.errs.length, err0: w.errs[0] ? w.errs[0].slice(0, 80) : undefined };
  } finally { await b.close(); if (proxy) await proxy.close(); }
}
L.run('failures', async () => {
  const rows = [];
  for (const k of pick) { try { rows.push(await runCase(k)); } catch (e) { rows.push({ case: k, ok: false, end: 'ERROR ' + String(e.message).slice(0, 80) }); } }
  const f = L.saveJson(c.opt, 'failures', rows);
  if (c.opt.table) console.log(L.table(rows, ['case', 'eng', 'ok', 'secToPlayable', 'end', 'counted', 'packReqs', 'errs', 'snap']));
  const bad = rows.filter(r => !r.ok);
  return { ok: !bad.length, line: `failures ${bad.length ? 'FAIL' : 'PASS'} ${rows.length - bad.length}/${rows.length} playable` + (bad.length ? ' not playable: ' + bad.map(r => r.case).join(',') : ' (slowest ' + Math.max(...rows.map(r => r.secToPlayable || 0)) + ' s)') + ` json ${f}` };
});

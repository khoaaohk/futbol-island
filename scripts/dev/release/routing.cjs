#!/usr/bin/env node
'use strict';
const L = require('./lib.cjs');
const c = L.cli(`
routing.cjs <baseUrl> [--only=iphone,ipad,desktop,pixel,iphone-pb0] [--table] [--json=file] [--timeout=s]
  Plain /play routing on a served build (one browser at a time, each to a controllable game):
    iphone, ipad   WebKit  -> pre-built path: beacon "pb:choose packs", island chunks > 0, pack requests > 0
    desktop, pixel Chrome  -> 0 requests to /island/ (device build)
    iphone-pb0     WebKit iPhone with ?prebuilt=0 -> device build: 0 /island/ requests, no pb:choose packs
  P6 (pb_all, dark; rows with --only=... or --p6):
    desktop-all, pixel-all   Chrome ?pb_all=1 (fast line)  -> pre-built path
    deskwk-all               WebKit desktop ?pb_all=1      -> pre-built path (no Network Information: the measured prefetch)
    pixel-all-slow4g, -fast4g  Chrome Pixel 4x CPU Slow 4G / Fast 4G ?pb_all=1 -> device build from the start (why slow: 0 island requests)
    pixel-all-savedata       Chrome Pixel ?pb_all=1 with Save-Data -> device build, 0 /island/ requests
  Runtime ~1-3 min (about 20-40 s per row). Exit 1 if any row FAILs. --table prints the rows.`);
const base = L.baseUrl(c.pos[0]);
const ROWS = [
  { id: 'iphone', profile: 'iphone', q: '', want: 'packs' },
  { id: 'ipad', profile: 'ipad', q: '', want: 'packs' },
  { id: 'desktop', profile: 'desktop', q: '', want: 'packs' },
  { id: 'pixel', profile: 'pixel', q: '', want: 'packs' },
  { id: 'iphone-pb0', profile: 'iphone', q: 'prebuilt=0', want: 'device' },
  { id: 'pixel-pball0', profile: 'pixel', q: 'pb_all=0', want: 'device' }, // after the PREBUILT_DEFAULT_ON flip: &pb_all=0 = push 1 rules (Android -> device build)
  { id: 'desktop-all', profile: 'desktop', q: 'pb_all=1', want: 'packs', p6: true },
  { id: 'deskwk-all', profile: 'deskwk', q: 'pb_all=1', want: 'packs', p6: true },
  { id: 'pixel-all', profile: 'pixel', q: 'pb_all=1', want: 'packs', p6: true },
  { id: 'pixel-all-fast4g', profile: 'pixel', q: 'pb_all=1', cpu: 4, net: 'fast4g', want: 'device', p6: true },
  { id: 'pixel-all-slow4g', profile: 'pixel', q: 'pb_all=1', cpu: 4, net: 'slow4g', want: 'device', p6: true },
  { id: 'pixel-all-savedata', profile: 'pixel', q: 'pb_all=1', saveData: true, want: 'device', p6: true },
];
L.run('routing', async () => {
  const only = c.str('only', '') ? c.str('only').split(',') : null, rows = [];
  for (const r of ROWS.filter(r => only ? only.includes(r.id) : (c.opt.p6 ? true : !r.p6))) {
    const b = await L.launch(r.eng || L.PROFILES[r.profile].eng);
    try {
      const ctx = await L.newContext(b, r.profile, { welcome: true }), p = await ctx.newPage(), w = L.watch(p);
      if (r.saveData) await ctx.addInitScript(() => { try { Object.defineProperty(navigator, 'connection', { configurable: true, get: () => ({ saveData: true, effectiveType: '4g', downlink: 10, addEventListener() {} }) }); } catch {} });
      if (r.cpu || r.net) await L.cdp(p, { cpu: r.cpu, net: r.net });
      await L.openTitle(p, base, r.q);
      const pl = await L.play(p, { timeout: c.num('timeout', 150) * 1000 });
      await p.waitForTimeout(3000);
      const choice = await L.pbChoice(p), chunks = await L.chunkCount(p), pbst = await L.pbState(p);
      const isPb = /^pb:choose packs/.test(choice || '');
      const ok = pl.ok && (r.want === 'packs' ? isPb && chunks > 0 && w.packReqs > 0 : r.want === 'chose-device' ? /^pb:choose device/.test(choice || '') && !/^true/.test(pbst || '') : !isPb && w.island.length === 0);
      rows.push({ id: r.id, want: r.want, ok, ready: pl.ok, playToReady: pl.playToReady, choice, pb: pbst, chunks, packReqs: w.packReqs, islandReqs: w.island.length, errs: w.errs.length });
      await ctx.close();
    } finally { await b.close(); }
  }
  const f = L.saveJson(c.opt, 'routing', rows);
  if (c.opt.table) console.log(L.table(rows, ['id', 'want', 'ok', 'ready', 'playToReady', 'choice', 'pb', 'chunks', 'packReqs', 'islandReqs', 'errs']));
  const bad = rows.filter(r => !r.ok), ok = !bad.length && rows.length > 0;
  return { ok, line: `routing ${ok ? 'PASS' : 'FAIL'} ${rows.length - bad.length}/${rows.length} rows` + rows.map(r => ` ${r.id}:${r.want === 'packs' ? 'pb(' + r.chunks + ' chunks)' : r.islandReqs + ' island reqs'}${r.ok ? '' : '!'}`).join('') + ` json ${f}` };
});

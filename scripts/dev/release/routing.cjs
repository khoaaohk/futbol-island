#!/usr/bin/env node
'use strict';
const L = require('./lib.cjs');
const c = L.cli(`
routing.cjs <baseUrl> [--only=iphone,ipad,desktop,pixel,iphone-pb0] [--table] [--json=file] [--timeout=s]
  Plain /play routing on a served build (one browser at a time, each to a controllable game):
    iphone, ipad   WebKit  -> pre-built path: beacon "pb:choose packs", island chunks > 0, pack requests > 0
    desktop, pixel Chrome  -> 0 requests to /island/ (device build)
    iphone-pb0     WebKit iPhone with ?prebuilt=0 -> device build: 0 /island/ requests, no pb:choose packs
  Runtime ~1-3 min (about 20-40 s per row). Exit 1 if any row FAILs. --table prints the rows.`);
const base = L.baseUrl(c.pos[0]);
const ROWS = [
  { id: 'iphone', profile: 'iphone', q: '', want: 'packs' },
  { id: 'ipad', profile: 'ipad', q: '', want: 'packs' },
  { id: 'desktop', profile: 'desktop', q: '', want: 'device' },
  { id: 'pixel', profile: 'pixel', q: '', want: 'device' },
  { id: 'iphone-pb0', profile: 'iphone', q: 'prebuilt=0', want: 'device' },
];
L.run('routing', async () => {
  const only = c.str('only', '') ? c.str('only').split(',') : null, rows = [];
  for (const r of ROWS.filter(r => !only || only.includes(r.id))) {
    const b = await L.launch(L.PROFILES[r.profile].eng);
    try {
      const ctx = await L.newContext(b, r.profile, { welcome: true }), p = await ctx.newPage(), w = L.watch(p);
      await L.openTitle(p, base, r.q);
      const pl = await L.play(p, { timeout: c.num('timeout', 150) * 1000 });
      await p.waitForTimeout(3000);
      const choice = await L.pbChoice(p), chunks = await L.chunkCount(p), pbst = await L.pbState(p);
      const isPb = /^pb:choose packs/.test(choice || '');
      const ok = pl.ok && (r.want === 'packs' ? isPb && chunks > 0 && w.packReqs > 0 : !isPb && w.island.length === 0);
      rows.push({ id: r.id, want: r.want, ok, ready: pl.ok, playToReady: pl.playToReady, choice, pb: pbst, chunks, packReqs: w.packReqs, islandReqs: w.island.length, errs: w.errs.length });
      await ctx.close();
    } finally { await b.close(); }
  }
  const f = L.saveJson(c.opt, 'routing', rows);
  if (c.opt.table) console.log(L.table(rows, ['id', 'want', 'ok', 'ready', 'playToReady', 'choice', 'pb', 'chunks', 'packReqs', 'islandReqs', 'errs']));
  const bad = rows.filter(r => !r.ok), ok = !bad.length && rows.length > 0;
  return { ok, line: `routing ${ok ? 'PASS' : 'FAIL'} ${rows.length - bad.length}/${rows.length} rows` + rows.map(r => ` ${r.id}:${r.want === 'packs' ? 'pb(' + r.chunks + ' chunks)' : r.islandReqs + ' island reqs'}${r.ok ? '' : '!'}`).join('') + ` json ${f}` };
});

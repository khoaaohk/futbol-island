#!/usr/bin/env node
'use strict';
// lag_shore: the shore field as the GAME made it: `&shore_sum=1` makes islandShore.ts hash the field arrays at the bake, before any upload frees
// them (window.__fiShoreSum); without it (older builds) hashed in the page (strip geometry of every 'island-shore-water' mesh + the CPU field
// read at every 2 m texel centre), for `&lag_shore=0` (single-task bake) vs the default (pre-built file / sliced). Same hash = same field.
// usage: node scripts/dev/shore-browser-sum.cjs <base> [--profiles=desktop,iphone] [--query=q]
const L = require('./release/lib.cjs');
const c = L.cli('shore-browser-sum.cjs <base> [--profiles=desktop,iphone] [--query=q]');
const base = L.baseUrl(c.pos[0]), profiles = c.str('profiles', 'desktop,iphone').split(','), extra = c.str('query', '');
const SUM = () => { if (window.__fiShoreSum) return { exact: window.__fiShoreSum.sum, path: window.__fiShoreSum.how, sum: window.__fiShoreSum.sum }; const F = window.__fi2, meshes = []; F.scene.traverse(o => { if (o.isMesh && o.name === 'island-shore-water') meshes.push(o); });
  let h = 0x811c9dc5 >>> 0, n = 0; const mix = u8 => { const w = u8.length >> 2, dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); for (let i = 0; i < w; i++) { h = Math.imul(h ^ dv.getUint32(i * 4, true), 0x01000193); h ^= h >>> 15; } n += u8.length; };
  const b = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  for (const m of meshes) { const g = m.geometry; for (const k of ['position', 'lift', 'shore', 'vis', 'open', 'beach']) mix(b(g.attributes[k].array)); mix(b(g.index.array)); }
  const f = F.world.islandShore.field; if (!f) return { meshes: meshes.length, sum: null };
  const cpu = new Float32Array(651 * 313 * 2); let i = 0; for (let y = 0; y < 313; y++) for (let x = 0; x < 651; x++) { const wx = -422 + 2 * (x + .5), wz = -322 + 2 * (y + .5); cpu[i++] = f.distance(wx, wz); cpu[i++] = f.lift(wx, wz); }
  const stripSum = (h >>> 0).toString(16) + ':' + n; mix(b(cpu));
  return { meshes: meshes.length, strip: stripSum, sum: (h >>> 0).toString(16) + ':' + n, path: F.world.islandShore.stats.path }; };
L.run('shore-browser-sum', async () => {
  for (const prof of profiles) { const b = await L.launch(L.PROFILES[prof].eng);
    for (const q of ['lag_shore=0', '']) { const ctx = await L.newContext(b, prof, { welcome: true }), p = await ctx.newPage();
      await L.openTitle(p, base, [q, 'shore_sum=1', extra].filter(Boolean).join('&')); const pl = await L.play(p);
      let r = null; for (let k = 0; k < 40; k++) { r = await p.evaluate(SUM).catch(e => ({ err: String(e).slice(0, 80) })); if (r && r.sum) break; await p.waitForTimeout(500); }
      const lines = await L.beaconNames(p, /^shore:|^town:fallback shore/);
      console.log(JSON.stringify({ prof, q: q || 'default', ok: pl.ok, ...r, lines })); await ctx.close(); }
    await b.close(); }
  return { ok: true, line: 'shore-browser-sum done' };
});

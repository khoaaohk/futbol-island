// Where the sea net meets the bent front edge of the wave (owner's picture 111, Dec 23 2026: pale triangles on flat water): no slit, no wedge, and the net never stands above the wave.
// The net is laid out here as the shader does it, with the numbers the shader is built from. node tests/surf-edge.cjs [old = the rule before, must fail]
const assert = require('assert'), { load } = require('../scripts/surf/bundle.cjs');
const W = load('lib/surf/waveShape.ts'), { seaNet, netRow, ROW, TUCK } = load('lib/surf/surfWave.ts'), old = process.argv.includes('old');
const rule = old ? { wide: 0, reach: .04, per: 0, most: 1, slope: 0, under: .001 } : TUCK, WAVES = [[1.3, 1, 3.4], [2.8, 1, 3.4], [5.8, .9, 3.2], [6.6, 1, 4.2], [9, .9, 3.4]];
let looked = 0, worst = 0, bad = 0, first = '';
for (const dir of [1, -1]) for (const tier of [0, 1, 2]) for (const [H, hollow, tunnelLen] of WAVES) {
  const net = seaNet(tier), spec = { ...W.DEFAULT_WAVE, H, hollow, tunnelLen, dir }, at = (D, t) => W.waveAt(D, t, 0, spec).pos, sea = W.seaOf(spec, 0);
  for (let lx = -.4; lx < 3.4; lx += .55) for (let lD = -4; lD < 5; lD += .71) {
    const X = lx * H, Z = lD * H, cols = net.z.map((z, c) => [z, c]).filter(([z]) => Math.abs(z) < 34).map(([z]) => {
      const zz = Z + dir * z, D = dir * zz / H, f = at(D, 1), b = at(D, 0), places = { lens: X, back: b.x, front: f.x, H, gap: sea.gap, ...W.swellPlaces(zz, 0, spec, sea) }; return { zz, f, p: net.rows.map(([a, kind]) => { const x = netRow(a, kind, places), st = kind < ROW.TO ? kind : kind < ROW.SWELL ? 1 : .1 * H;
        if (x <= b.x) return [x, 0]; if (x >= f.x) return [x, f.y * Math.exp(-(x - f.x) / (1.2 * H))]; if (x - b.x < st) return [b.x + .04 * H, -.1 * H];
        if (f.x - x < st + rule.wide * H) { const e = -Math.min(rule.reach + rule.per * Math.abs(z), rule.most) * H; return [f.x + e, f.y * (old ? Math.exp(e / (1.2 * H)) : 1) + rule.slope * e - rule.under * H]; }
        return [x, f.y - 1.4 * H]; }) }; });
    // the height of the net at a place: the highest of its triangles there (a, b, d and b, e, d, as in waveGeometry)
    const height = (x, z) => { let y = -99; for (let c = 0; c < cols.length - 1; c++) { const p = cols[c], q = cols[c + 1]; if ((z - p.zz) * (z - q.zz) > 0) continue; for (let i = 0; i < net.rows.length - 1; i++) { if (Math.min(p.p[i][0], q.p[i][0]) > x + .01 || Math.max(p.p[i + 1][0], q.p[i + 1][0]) < x - .01) continue;
      const a = [...p.p[i], p.zz], b = [...q.p[i], q.zz], d = [...p.p[i + 1], p.zz], e = [...q.p[i + 1], q.zz]; for (const [A, B, C] of [[a, b, d], [b, e, d]]) { const det = (B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2]); if (Math.abs(det) < 1e-9) continue; const u = ((x - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (z - A[2])) / det, v = ((B[0] - A[0]) * (z - A[2]) - (x - A[0]) * (B[2] - A[2])) / det; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) y = Math.max(y, A[1] + u * (B[1] - A[1]) + v * (C[1] - A[1])); } } } return y; };
    for (let z = Z - 11.9; z < Z + 12; z += .83) { const D = dir * z / H, f = at(D, 1); if (Math.abs(f.x - X) > 12) continue; looked++;
      const out = f.y - height(f.x + .004 * H, z), inn = height(at(D, .985).x, z) - at(D, .985).y; worst = Math.max(worst, out / H);
      if (out > (tier === 2 ? .1 * H : Math.max(.025 * H, .04)) || inn > (tier === 2 ? .025 : .004) * H) { // the coarsest net has no room for a row that dives under a wave of 1.3 m: 3 cm there
        bad++; first ||= `dir ${dir} tier ${tier} H ${H} lens ${X.toFixed(1)},${(Z / H).toFixed(1)} D ${D.toFixed(2)}: the sea lies ${out.toFixed(2)} m under the edge, ${inn.toFixed(3)} m over the floor`; } }
  }
}
console.log(`${looked} places on the edge of the wave, ${bad} open, deepest step ${worst.toFixed(3)} H`);
if (old) assert(bad > 0, 'the check must see the old fault'); else assert.equal(bad, 0, first);
console.log('surf-edge: ok');

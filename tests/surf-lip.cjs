// The rendered lip and its foam. The board follows the unmodified surface, so the CPU curve alone can't catch a misplaced landing.
const assert = require('node:assert/strict');
const { load } = require('../scripts/surf/bundle.cjs');
const { SurfWave } = load('lib/surf/surfWave.ts'), { surfUniforms } = load('lib/surf/surfLight.ts');
const { HOLLOWS } = load('lib/surf/rideWaves.ts'), { DEFAULT_WAVE, WAVE_ROWS: R } = load('lib/surf/waveShape.ts');
const { LANDING_GLSL, SPRAY_VERT } = load('lib/surf/foamShaders.ts');
const { createBelly, duckUniforms } = load('lib/surf/duckWater.ts');
const U = surfUniforms(), belly = createBelly(duckUniforms(U));
// Run the vertex shader's landing offset with the same blended tables the meshes use.
const offset = new Function('b', 'g', 'drop', 'vec2', LANDING_GLSL.slice(LANDING_GLSL.indexOf('{')).replace('float early', 'const early'));
const vec2 = (x, y) => [x, y], mix = (a, b, f) => a + (b - a) * f;
const drops = require('node:fs').readFileSync(require.resolve('../lib/surf/rideSurfer.ts'), 'utf8');
const drip = new Function('d', 'vec2', 'smoothstep', drops.match(/vec2 dripEdge\(float d\)(\{[^}]*\})/)[1].replace('float rise', 'const rise'));
const smoothstep = (a, b, v) => {
  const f = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return f * f * (3 - 2 * f);
};
assert(SPRAY_VERT.includes('lipLanding(b,g,ROW(uWaveArc,k).z)'));
assert(belly.mesh.material.vertexShader.includes('lipLanding(b,g,q.z)'));
for (const hollow of HOLLOWS) {
  const wave = new SurfWave(U, 0, { ...DEFAULT_WAVE, hollow }, [-.4, .19]);
  const data = U.uWaveTab.value.image.data, arc = U.uWaveArc.value.image.data;
  const rows = Array.from({ length: 33 }, (_, i) => i + 40);
  assert(wave.mesh.material.every(m => m.vertexShader.includes('lipLanding(b,g,q.z)')));
  const point = (k, b = 3) => {
    const i = Math.floor(b), f = b - i, g = f * f * (3 - 2 * f), j = 4 * (i * R + k);
    const at = (a, q) => mix(a[j + q], a[j + q + 4 * R], g);
    const [x, y] = offset(b, g, at(arc, 2), vec2);
    return { x: at(data, 0) + x, y: at(data, 1) + y };
  };
  const start = point(60, 2), mid = point(60, 2.5), end = point(60);
  assert(mid.x > (start.x + end.x) / 2 + .05, 'the tip travels forward before it falls');
  assert(mid.y > (start.y + end.y) / 2 + .03, 'the tip arcs above a straight fall');
  let last = start;
  for (let step = 1; step <= 60; step++) {
    const p = point(60, 2 + step / 60);
    assert(p.x >= last.x && p.y <= last.y, 'the throw never doubles back');
    last = p;
  }
  let error = 0;
  // Before wind and local tears, the curtain of rain should leave the visible lip.
  for (let step = 0; step <= 180; step++) {
    const d = (step - 10) / 100, b = d <= .5 ? 1 + (.6 + d) / 1.1 : 2 + (d - .5) / 1.2;
    const p = point(60, b), [x, y] = drip(d, vec2, smoothstep);
    error = Math.max(error, Math.hypot(p.x - x, p.y - y));
  }
  assert(error < .05, 'rain source misses the lip by ' + error.toFixed(3) + ' H');
  const line = rows.map(k => point(k)), crossings = line.slice(1).filter(({ y }, i) => (y < 0) !== (line[i].y < 0));
  const reach = Math.max(...line.map(p => p.x));
  console.log('hollow', hollow, 'furthest reach', reach.toFixed(3), 'H, tip height', point(60).y.toFixed(3), 'H, max rain error', error.toFixed(3), 'H');
  assert(reach < 1.85, 'the back of the lip runs through the foam ridge');
  assert.equal(crossings.length, 2, 'one entry and one exit through sea level');
  assert(crossings.every(p => Math.abs(p.x - 1.66) < .22), 'the falling water meets the white ridge');
  assert(point(60).y < -.06 && point(60).y > -.14, 'the actual tip lands below the water');
  assert(point(50).y > .6, 'the outside of the curl stays high');
  wave.dispose();
}
belly.dispose();

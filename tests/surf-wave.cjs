// The surf wave's shape: no self-crossing, normals out of the water, table = curve, CPU = the GLSL formulas.
const assert = require("assert"), fs = require("fs"), path = require("path"), ts = require("typescript");
const src = fs.readFileSync(path.join(__dirname, "../lib/surf/waveShape.ts"), "utf8");
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const m = { exports: {} }; new Function("module", "exports", "require", js)(m, m.exports, require);
const W = m.exports, R = W.WAVE_ROWS;
assert(!/from ["']three/.test(src), "waveShape stays free of three.js");

// 1. the table is the curve
for (const h of [1, 0.6, 0]) {
  const T = W.waveTable(h);
  for (let s = 0; s < 5; s++) for (let k = 0; k < R; k++) {
    const p = W.evalCurve(T.controls[s], k / (R - 1));
    for (let j = 0; j < 4; j++) assert(Math.abs(p[j] - T.data[(s * R + k) * 4 + j]) < 1e-5, `table ${h} ${s} ${k}`);
    if (k) assert(T.arc[s * R + k] > T.arc[s * R + k - 1], "length grows");
  }
}

// 2. no self-crossing up to stage 3.4 (a less hollow tunnel tangles a little earlier while it collapses: the foam covers it from 3.2)
const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
const crossings = (spec, D) => {
  const c = []; for (let k = 0; k < R; k++) c.push(W.sideView(D, k / (R - 1), spec).slice(0, 2));
  let n = 0;
  for (let i = 0; i < R - 1; i++) for (let j = i + 2; j < R - 1; j++)
    if (side(c[i], c[i + 1], c[j]) * side(c[i], c[i + 1], c[j + 1]) < 0 && side(c[j], c[j + 1], c[i]) * side(c[j], c[j + 1], c[i + 1]) < 0) n++;
  return n;
};
for (const hollow of [1, 0.85, 0.6, 0]) for (const tunnelLen of [1.2, 3.8, 6]) {
  const spec = { ...W.DEFAULT_WAVE, hollow, tunnelLen };
  for (let b = 0; b <= (hollow === 1 ? 3.401 : hollow === 0.85 ? 3.351 : hollow ? 3.201 : 4); b += 0.05) assert.equal(crossings(spec, W.dOfStage(b, tunnelLen)), 0, `hollow ${hollow} stage ${b.toFixed(2)}`);
}

// 3. normals and frames, both directions
for (const dir of [1, -1]) {
  const spec = { ...W.DEFAULT_WAVE, dir }, time = 12.3;
  for (let D = -30; D < 30; D += 0.13) for (let t = 0; t <= 1; t += 0.021) {
    const p = W.waveAt(D, t, time, spec), n = p.normal;
    assert(Math.abs(Math.hypot(n.x, n.y, n.z) - 1) < 1e-6, "unit normal");
    assert(Math.abs(n.x * p.tangent.x + n.y * p.tangent.y) < 1e-6, "normal stands on the side view");
    assert(Math.abs(n.x * p.along.x + n.y * p.along.y + n.z * p.along.z) < 1e-6, "normal stands on the crest line");
    // against finite differences of the real surface
    const e = 1e-4, a = W.waveAtZ(p.pos.z + e, t, time, spec).pos, b = W.waveAtZ(p.pos.z - e, t, time, spec).pos;
    const dx = (a.x - b.x) / (2 * e), dy = (a.y - b.y) / (2 * e), l = Math.hypot(dx, dy, 1);
    const near = [0, 1, 2, 3, 3.05, 4].some(k => Math.abs(D - W.dOfStage(k, spec.tunnelLen)) < 0.01);
    if (!near) assert(Math.abs((n.x * dx + n.y * dy + n.z) / l) < 2e-3, `slope along z at D ${D.toFixed(2)} t ${t.toFixed(2)}`);
  }
  const up = (D, t) => W.waveAt(D, t, time, spec).normal.y;
  assert(up(6, 0.1) > 0.8 && up(-3, 0.92) > 0.8 && up(-3, 0.98) > 0.9, "back and trough face up");
  let roof = 1; for (let t = 0.6; t < 0.75; t += 0.01) roof = Math.min(roof, up(-3, t));
  assert(roof < -0.9, "tunnel roof faces down");
  assert(Math.abs(W.zOfD(W.dOfZ(7, time, spec), time, spec) - 7) < 1e-9, "z and D invert");
}

// 4. stage: inverse, slope, and the shader's own text run as JavaScript
const plain = text => text.replace(/uniform .*\n/, "").replace(/float (\w+)\(float (\w+), float (\w+)\)\s*\{/g, "function $1($2,$3){").replace(/float (\w+)\(float (\w+)\)\s*\{/g, "function $1($2){").replace(/float (\w+) =/g, "let $1 =");
const F = W.waveForm.u, uForm = [0, 1, 2, 3, 4, 5].map(i => ({ get x() { return F[i * 4]; }, get y() { return F[i * 4 + 1]; }, get z() { return F[i * 4 + 2]; }, get w() { return F[i * 4 + 3]; } }));
const G = new Function("clamp", "uForm", `const {sin,cos,abs}=Math;${plain(W.WAVE_GLSL)}; return { waveStage, waveStageSlope, waveCrest, waveCrestSlope };`)((v, a, b) => Math.min(b, Math.max(a, v)), uForm);
for (const L of [1.2, 3.8, 6]) for (let D = -34.003; D < 34; D += 0.037) {
  assert(Math.abs(G.waveStage(D, L) - W.stageOf(D, L)) < 1e-9);
  assert(Math.abs(G.waveStageSlope(D, L) - W.stageSlope(D, L)) < 1e-9);
  assert(Math.abs(G.waveCrest(D, L) - W.crestHeight(D, L)) < 1e-9);
  assert(Math.abs(G.waveCrestSlope(D, L) - (W.crestHeight(D + 1e-5, L) - W.crestHeight(D - 1e-5, L)) / 2e-5) < 1e-4);
  const b = W.stageOf(D, L); if (b > 0 && b < 4) assert(Math.abs(W.dOfStage(b, L) - D) < 1e-5);
}

// 5. the board: on the water, nearest place finds itself, the height dial goes up
const spec = W.DEFAULT_WAVE;
for (let D = -5; D < 4; D += 0.5) {
  let last = -9;
  for (let s = 0; s <= 1; s += 0.1) {
    const p = W.waveFoot(D, s, 3, spec);
    assert(p.pos.y >= last - 0.02, `higher s is higher water, D ${D} s ${s.toFixed(1)}`); last = p.pos.y;
    const q = W.sideView(D, W.nearestT(D, p.pos.x, p.pos.y, spec), spec);
    assert(Math.hypot(q[0] * spec.H - p.pos.x, q[1] * spec.H - p.pos.y) < 1e-3, "nearestT");
  }
}

// 6. the open sea: the shader's text and swellAt agree within 2 cm, the slopes are the height's own, the wave itself is left alone, and a change of wave moves nothing
{
  const js = plain(W.WAVE_GLSL)
    + W.SWELL_GLSL.replace(/uniform .*\n/, "").replace(/#define swellPlace\(free\) (.*)\n/, "const swellPlace = free => $1;\n").replace(/float swY.*\n/, "").replace("void swellAt(float x, float z, float way, float H, float L, float dir, float near)", "function swellAt(x, z, way, H, L, dir, near)").replace(/\bfloat /g, "let ").replace("int(mod(k - 1.0, 8.0) + 0.5)", "(k - 1) % 8");
  const S = new Function("uSea", "uSeaD", "uSet", "clamp", "smoothstep", "uForm", `const {floor,sin,cos,max,abs,sign,exp}=Math;let swY,swX,swZ,swD,swV,swK;${js};return (...a)=>{swellAt(...a);return {y:swY,sx:swX,sz:swZ,D:swD,v:swV,k:swK};}`);
  const cl = (v, a, b) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const q = cl((v - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); }, wrap = v => ((v % 96) + 96) % 96;
  let worst = 0, top = 0;
  for (const name of ["puddle", "green", "huge"]) for (const dir of [1, -1]) {
    const spec = { ...W.WAVE_PRESETS[name], dir }, time = 41.7, sea = W.seaOf(spec, time, 3); sea.lag = .4;
    const gpu = S({ x: sea.gap, y: sea.no, z: sea.lag, w: wrap(sea.run) }, { x: sea.first, y: sea.each, z: time % 3600, w: spec.H }, sea.heights, cl, ss, uForm);
    for (let x = -620; x < 140; x += 2.3) for (let z = -190; z < 420; z += 7.1) {
      const a = W.swellAt(x, z, time, spec, sea), b = gpu(x, wrap(z), dir * z - spec.peelSpeed * time, spec.H, spec.tunnelLen, dir, 1), e = 1e-3;
      worst = Math.max(worst, Math.abs(a.y - b.y)); top = Math.max(top, a.y);
      assert(Math.abs(a.y - b.y) < .02 && Math.abs(a.sx - b.sx) < .01 && Math.abs(a.sz - b.sz) < .01, `sea ${name} ${x} ${z}`);
      const h = (p, q) => W.swellAt(p, q, time, spec, sea).y;
      if (Math.abs(Math.abs(x / sea.gap % 1) - .5) > .01) assert(Math.abs((h(x + e, z) - h(x - e, z)) / (2 * e) - a.sx) < .02 && Math.abs((h(x, z + e) - h(x, z - e)) / (2 * e) - a.sz) < .02, `sea slope ${name} ${x} ${z}`);
      if (x > -5 * spec.H && x < 5.4 * spec.H) assert(Math.abs(a.y) < 1e-9, "the wave keeps its own shape");
    }
    // the next wave becomes the wave: its neighbours stay where they are, and it is the clean swell the wave draws at D > 5
    const next = { ...spec, H: sea.heights[0] }, after = { ...sea, no: sea.no + 1, lag: 1, heights: [...sea.heights.slice(1), 1], first: sea.each }; sea.lag = 0;
    const t2 = (spec.peelSpeed * time - sea.first) / spec.peelSpeed;
    for (let x = -300; x < -1.6 * sea.gap; x += 3) for (let z = -90; z < 200; z += 11) assert(Math.abs(W.swellAt(x, z, time, spec, sea).y - W.swellAt(x + sea.gap, z, t2, next, { ...after, run: sea.run - sea.gap }).y) < .02, "change of wave: swells behind");
    W.setWaveForm(next.H, 1, time, 1); // right after the change the lumps far ahead are not there yet
    for (let D = 9; D < 30; D += 2) for (let t = .05; t < .95; t += .05) { const p = W.waveAt(D, t, t2, next).pos, y = W.swellAt(p.x - sea.gap, p.z, time, spec, sea).y; assert(Math.abs(y - p.y) < .012 * next.H + .02 /* was .06 H + .27 m: a jump of the whole face passed for none, Dec 27 2026 */, `change of wave: the wave, D ${D} t ${t.toFixed(2)}: ${y.toFixed(2)} ${p.y.toFixed(2)}`); }
    W.setWaveForm(9);
  }
  assert(top > .8);
}

// 7. one skin from the wall over the crest to the back: no switch at a row, and the place the water is painted from runs on across the tip
{
  const src = require('fs').readFileSync(require('path').join(__dirname, '../lib/surf/surfWave.ts'), 'utf8'), vert = src.slice(src.indexOf('const VERT'), src.indexOf('const FRAG')), frag = src.slice(src.indexOf('const FRAG'), src.indexOf('export class SurfWave'));
  for (const text of [vert, frag]) assert(!/step\((?:t,\.\d+|\.\d+,t)\)/.test(text.replace(/smoothstep/g, 'soft')), 'a hard switch along the way up the wave');
  const t0 = W.waveTable(1), ARC0 = t0.data[(W.WAVE_ROWS - 1) * 4] - t0.arc[W.WAVE_ROWS - 1]; // the way along the surface counts from there (surfWave.ts)
  const line = vert.split('\n').find(l => l.includes('float drawn=')).replace(/\/\*.*?\*\//g, '').replace('float drawn=', 'const drawn=').replace('${T3(ARC0 - .1)}', (ARC0 - .1).toFixed(4)).replace(/q\.x/g, 'qx').replace(/P\.x/g, 'Px').replace(/(\d)\.(?!\d)/g, '$1');
  const flow = new Function('qx', 'Px', 'H', 'e', 't', 'tip', 'b', 'exp', 'max', 'mix', 'smoothstep', line + ';return flow'), mix = (a, b, k) => a + (b - a) * k, soft = (a, b, v) => { const q = Math.min(1, Math.max(0, (v - a) / (b - a))); return q * q * (3 - 2 * q); };
  for (const H of [2.8, 5.8, 9]) for (const hollow of [.9, 1]) for (const s of [0, 1]) {
    const T = W.waveTable(hollow), N = W.WAVE_ROWS, o = s * N, tipAt = .525 * (N - 1), k0 = Math.floor(tipAt), at = mix(T.arc[o + k0], T.arc[o + k0 + 1], tipAt - k0);
    let was = null; for (let k = Math.ceil(.36 * N); k < .9 * N; k++) { const q = o + k, f = flow(T.arc[q] + ARC0, T.data[q * 4] * H, H, 0, k / (N - 1), (T.arc[q] - at) * H, s, Math.exp, Math.max, mix, soft);
      if (was) { const way = Math.hypot(T.data[q * 4] - T.data[q * 4 - 4], T.data[q * 4 + 1] - T.data[q * 4 - 3]) * H; assert(Math.abs(f - was.f) < 3.2 * way + .02, `painting jumps at row ${k}, H ${H}, stage ${s}: ${(f - was.f).toFixed(2)} m on ${way.toFixed(2)} m`); } was = { f }; }
  }
}

// 8. the lumps: every wave has its own, 10 to 18 % in the height of the crest, no fold in the wall, normals still right, the bend is the shader's own, no jump in time
{
  const bend = new Function("clamp", "uForm", `const {sin,cos,abs}=Math;const S=(a,b,v)=>{const q=clamp((v-a)/(b-a),0,1);return {x:q*q*(3-2*q),y:6*q*(1-q)/(b-a)};};return (D,t,L,x,xt)=>{${W.WAVE_BEND_GLSL.slice(W.WAVE_BEND_GLSL.indexOf("vec2 i =")).replace(/waveSmooth/g, "S").replace(/vec2 i =/, "let i =").replace(/\bfloat /g, "let ").replace(/return vec2\((.*)\);\s*\}\s*$/, "return [x,xt,$1];")}};`)((v, a, b) => Math.min(b, Math.max(a, v)), uForm);
  const AHEAD = +/export const AHEAD = ([\d.]+)/.exec(require('fs').readFileSync(require('path').join(__dirname, '../lib/surf/surfWave.ts'), 'utf8'))[1];
  const seen = [];
  for (const [H, hollow, tunnelLen] of [[2.8, 1, 3.4], [5.8, .9, 3.2], [9, .9, 3.4]]) for (let no = 0; no < 8; no++) for (const clock of [0, 3.3, 71.9]) {
    W.setWaveForm(H, no, clock); const spec = { ...W.DEFAULT_WAVE, H, hollow, tunnelLen }; let lo = 9, hi = 0;
    for (let D = -5; D < 6; D += .05) { const h = W.crestHeight(D, tunnelLen); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (H > 5) { assert(hi - lo > .05 && hi - lo < .2, `lumps ${H} ${no} ${hi - lo}`); if (!clock) seen.push(+(hi - lo).toFixed(3)); }
    for (let D = AHEAD; D < 6; D += .05) assert(W.stageOf(D, tunnelLen) < 1.55, `H ${H} wave ${no}: a lip at D ${D.toFixed(2)}, but the part of the mesh ahead of AHEAD (surfWave.ts) draws none`);
    for (let b = 0; b <= 3.2; b += .1) assert.equal(crossings(spec, W.dOfStage(b, tunnelLen)), 0, `H ${H} wave ${no} stage ${b.toFixed(1)} crosses itself`);
    for (let D = -6.01; D < 9; D += .37) for (let t = .02; t < 1; t += .047) {
      const p = W.waveAt(D, t, 5, spec), e = 1e-4, a = W.waveAtZ(p.pos.z + e, t, 5, spec).pos, c = W.waveAtZ(p.pos.z - e, t, 5, spec).pos, dx = (a.x - c.x) / (2 * e), dy = (a.y - c.y) / (2 * e), l = Math.hypot(dx, dy, 1), n = p.normal;
      if (![0, 1, 2, 3, 3.05, 4].some(k => Math.abs(D - W.dOfStage(k, tunnelLen)) < .01)) assert(Math.abs((n.x * dx + n.y * dy + n.z) / l) < 3e-3, `slope with lumps H ${H} D ${D.toFixed(2)} t ${t.toFixed(2)}`);
      const u = W.sideView(D, t + e, spec), v = W.sideView(D, t - e, spec); assert(Math.abs((u[0] - v[0]) * n.x + (u[1] - v[1]) * n.y) / Math.hypot(u[0] - v[0], u[1] - v[1]) < 4e-3, "slope along the side view");
      const C = W.waveTable(hollow).controls, s = W.stageOf(D, tunnelLen), i = Math.min(3, Math.floor(s)), f = s - i, g = f * f * (3 - 2 * f), A = W.evalCurve(C[i], t), B = W.evalCurve(C[i + 1], t), q = bend(D, t, tunnelLen, A[0] + (B[0] - A[0]) * g, A[2] + (B[2] - A[2]) * g), y = W.sideView(D, t, spec);
      assert(Math.abs(q[0] - y[0]) < 1e-9 && Math.abs(q[1] - y[2]) < 1e-8, "bend = GLSL");
    }
    const was = W.waveAt(-2, .8, 0, spec).pos; W.setWaveForm(H, no, clock + 1 / 60); const is = W.waveAt(-2, .8, 0, spec).pos; assert(Math.hypot(is.x - was.x, is.y - was.y) < .035, "the form moves calmly " + Math.hypot(is.x - was.x, is.y - was.y));
  }
  W.setWaveForm(9); console.log("crest lumps, share of H, waves 0..7 at 5.8 m and 9 m:", seen.join(" "));
}
console.log("surf-wave: ok");

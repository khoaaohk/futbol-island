/**
 * The wave and the whole sea around it as ONE mesh and ONE draw: 97 x 5 numbers (waveShape.ts) bent into shape by the vertex shader.
 * The mesh stands still around the breaking point (its columns are fixed in D); what moves is the water in it: along the crest at the peel speed,
 * up the face and round the lip at the speed of the sea. No reflections, no copies of the screen, no second pass, nothing see-through.
 */
import * as T from 'three';
import { TIP_T, TROUGH_T, SWELL_GLSL, SWELL_ROWS_GLSL, WAVE_BEND_GLSL, WAVE_GLSL, WAVE_ROWS, WAVE_STAGES, waveSpeed, waveTable, type WaveSpec } from './waveShape';
import { REEF_TILE } from './surfPaint';
import { EDGE_GLSL, FOAM_FIELD, ROLL_GLSL, WHITE } from './foamShaders'; // foam hook 1 of 3
import { SKY_GLSL, type SurfUniforms } from './surfLight';

/** Metres after which every pattern repeats: tile sizes divide it, so the running water wraps without a jump and stays exact on phones. */
export const WRAP = 96;

/** Metres of water (in H) the sunlight crosses before it reaches each point of the five curves: the lip glows because this is short there, for no other reason. */
const paths = new Map<string, Float32Array>(); // worked out once for each curve and light: it is too long for the picture in which a new wave comes
export function sunPaths(hollow: number, sun: { x: number; y: number }): Float32Array {
  const key = hollow + '/' + sun.x + '/' + sun.y; let known = paths.get(key); if (!known) paths.set(key, known = sunPathsOf(hollow, sun)); return known;
}
function sunPathsOf(hollow: number, sun: { x: number; y: number }): Float32Array {
  const { data } = waveTable(hollow), out = new Float32Array(WAVE_ROWS * WAVE_STAGES), l = Math.hypot(sun.x, sun.y), dx = sun.x / l, dy = sun.y / l;
  const hits: number[] = [];
  for (let s = 0; s < WAVE_STAGES; s++) for (let k = 0; k < WAVE_ROWS; k++) {
    const o = (s * WAVE_ROWS + k) * 4, x = data[o], y = data[o + 1]; hits.length = 0;
    for (let q = 0; q < WAVE_ROWS - 1; q++) {
      if (q === k || q === k - 1) continue;
      const a = (s * WAVE_ROWS + q) * 4, ax = data[a] - x, ay = data[a + 1] - y, ex = data[a + 4] - data[a], ey = data[a + 5] - data[a + 1], det = ex * dy - ey * dx;
      if (Math.abs(det) < 1e-9) continue;
      const far = (ex * ay - ey * ax) / det, u = (dx * ay - dy * ax) / det;
      if (u >= 0 && u < 1 && far > 1e-4) hits.push(far);
    }
    hits.sort((a, b) => a - b);
    let wet = -data[o + 3] * dx + data[o + 2] * dy < 0, from = 0, sum = 0;
    for (const h of hits) { if (wet) sum += h - from; wet = !wet; from = h; }
    out[s * WAVE_ROWS + k] = sum * l;
  }
  // soft: the light spreads in water
  const soft = out.slice();
  for (let s = 0; s < WAVE_STAGES; s++) for (let k = 0; k < WAVE_ROWS; k++) {
    let sum = 0, n = 0; for (let q = -2; q <= 2; q++) { const j = k + q; if (j < 0 || j >= WAVE_ROWS) continue; const w = 3 - Math.abs(q); sum += w * out[s * WAVE_ROWS + j]; n += w; }
    soft[s * WAVE_ROWS + k] = sum / n;
  }
  return soft;
}

export type SurfTier = 0 | 1 | 2;
const GRID = [{ step: 1, near: 56, far: 9 }, { step: 1, near: 52, far: 8 }, { step: 2, near: 50, far: 7 }];

/** Columns in D: close where the wave breaks, wide apart far away. */
export function columns(tier: SurfTier, H: number): number[] {
  const g = GRID[tier], out: number[] = [], lo = -9, hi = 6;
  // closest where the lip leaves the wall (D -1.6 .. .8): its outline against the sky must be a curve
  const w = (D: number) => 1 / (0.05 + 0.055 * Math.max(0, Math.abs(D + 0.4) - 1.2));
  const N = 600; let sum = 0; const cum = [0];
  for (let i = 0; i < N; i++) { sum += w(lo + ((i + 0.5) / N) * (hi - lo)); cum.push(sum); }
  for (let j = 0, i = 0; j <= g.near; j++) { const a = (j / g.near) * sum; while (i < N - 1 && cum[i + 1] < a) i++; out.push(lo + ((i + (a - cum[i]) / (cum[i + 1] - cum[i])) / N) * (hi - lo)); }
  const reach = 1800 / H;
  for (let j = 1; j <= g.far; j++) { const u = j / g.far, far = 0.55 * j + (u ** 5) * reach + 14 * u * u; out.push(hi + far); out.unshift(lo - far); }
  return out;
}

/** How the sea net is tucked under the edge of the wave (tests/surf-wave.cjs lays it out with the same numbers): the rows nearer to the edge than their own step and `wide` more (H; room must be left for one that dives), so far under (H, more per metre from the lens), down the slope of the wave's floor and a hair lower. */
export const TUCK = { wide: 1.4, reach: .24, per: .042, most: .55, slope: .05, under: .007 };
const T3 = (v: number) => v.toFixed(4);
/** The way along a wave's surface counts from here (H): so flat water before a wave that does not break yet has the same number as the open sea there, x. */
const ARC0 = (() => { const t = waveTable(1), k = WAVE_ROWS - 1; return t.data[k * 4] - t.arc[k]; })();

/**
 * THE ROWS OF THE OPEN SEA COME IN WITH THE SWELLS (Dec 27 2026, owner: "the waves coming in are not smooth, there is a small glitch at times"). They were laid out from the lens alone, up to 7 m apart where the
 * swells come from, and moved on by 2.2 m whenever the lens had: two or three times a second every coming swell was cut at other places and its face jumped, by 2 points of a phone's picture as a rule, by up to 9,
 * and its light with it. Now a row belongs to one place of one swell (its crest, its feet, a place between them) for as long as that swell is there: nothing of a coming wave moves but the wave. As a swell becomes the
 * next one (or the wave itself) it gets more rows: they lie so close that the straight pieces leave its true curve by about half a point of the picture at that distance. Round the lens lies a net that goes with
 * the lens without any steps: the short waves run through it anyway.
 *
 * A corner of the net is [a, metres along the crest from the lens, kind]:
 *  kind < 100    a row of the lens's net: a = metres from the lens, kind = the wider of the two steps beside it (never beyond the front foot of the first swell)
 *  ROW.TO        between the lens's net and the front edge of the wave, when the wave is further off than the net reaches: a 0..1; 2 = deep under the middle of the wave
 *  ROW.SWELL     a = k + u: swell number k (0 = the wave itself), u 0..0.5 from its front foot over the crest (.25) to its back foot, .5..1 over the flat behind it
 *  ROW.FAR       a = metres behind the last swell with rows of its own: from there to the horizon the sea is level (waveShape.ts swellAt)
 * netRow is the shader's rule in words a test can read (tests/surf-edge.cjs, tests/surf-rows.cjs): keep the two alike.
 */
export const ROW = { TO: 100, SWELL: 200, FAR: 300 }, NET = { /** The lens's net ends so far before the place where the rows of the swells may begin, metres from the lens. */ reach: 32, swells: 6 };
/** Places on the face of a swell (0 crest, 1 foot) so that every straight piece leaves the curve by the same: .042, .021, .017, .0095 and .0057 of its height with 3, 4, 5, 6 and 8 pieces; and on its back, 1 to 3 pieces. */
const FACE: Record<number, number[]> = { 3: [.218, .636], 4: [.15, .594, .805], 5: [.133, .302, .557, .737], 6: [.099, .208, .53, .663, .811], 8: [.076, .156, .249, .496, .601, .705, .825] }, BACK = [[1], [.466, 1], [.212, .613, 1]];
export function seaNet(tier: SurfTier) {
  const near = [1.1, 1.4, 2.4][tier], low = tier === 2, last = (v: number[]) => v[v.length - 1], as = (kind: number, list: number[]) => list.map(v => [v, kind] as const);
  const line = (from: number, grow: number, most: number, until: number, rest: number[]) => { const out = [near / 2]; let s = near; while (last(out) < until) { if (last(out) > from) s = Math.min(most, s * grow); out.push(last(out) + s); } for (const f of rest) out.push(last(out) * f); return out; };
  const lens = line(4.5, 1.26, 9, 21, []), side = low ? line(8, 1.3, 7.5, 50, [1.25, 1.35, 1.5, 1.9, 2.5, 2.9, 2.9]) : line(8.5, 1.3, 5.5, 50, [1.16, 1.2, 1.3, 1.5, 1.9, 2.4, 2.6, 2.6]);
  // from the lens out to sea: [pieces of the face, pieces of the back] of the six swells; the back of a coming swell hardly anybody sees
  const swells = as(ROW.SWELL, (low ? [[6, 2], [5, 1], [4, 1], [3, 1], [3, 1], [3, 1]] : [[8, 3], [6, 2], [5, 2], [4, 1], [3, 1], [3, 1]]).flatMap(([face, back], i) => [1, ...FACE[face].slice().reverse(), 0, ...BACK[back - 1].map(v => -v)].map(q => i + 1 + (1 - q) / 4).concat(i ? [] : [1.75])));
  const far = as(ROW.FAR, [30, 160, 500, 1700]), between = [...as(ROW.TO, [.5, 1, 2]), ...as(ROW.SWELL, [.5, .75])], beach = [6.5, 14, 23, 34, 52, 85, 160, 420, 1250, 5000];
  const land = [...lens, ...beach.map(v => last(lens) + v)], step = (v: number[], i: number) => Math.min(99, Math.max(v[i] - (v[i - 1] ?? -v[0]), (v[i + 1] ?? v[i]) - v[i]));
  const rows = [...[...between, ...swells, ...far].reverse(), ...lens.map((v, i) => [-v, step(lens, i)] as const).reverse(), ...land.map((v, i) => [v, step(land, i)] as const)];
  return { rows, z: [...side.slice().reverse().map(v => -v), ...side], /** The rows from here to there (first, last) are drawn with all columns, those further out on both sides with every second one: far from the lens the near columns lie closer than anybody can see. */ full: [swells.length + far.length, rows.length - beach.length] as const };
}
/** Where a row of the net lies at one place along the crest, metres in the wave's frame. lens = as in uLens; back, front = the edges of the wave there; crest, foot, tail = of swell k: its crest, its front foot and its back foot. */
export function netRow(a: number, kind: number, at: { lens: number; back: number; front: number; H: number; gap: number; crest(k: number): number; foot(k: number): number; tail(k: number): number }): number {
  const first = at.foot(1), last = Math.max(at.lens - NET.reach, first), mix = (p: number, q: number, k: number) => p + (q - p) * k;
  if (kind < ROW.TO) return a < 0 ? Math.max(at.lens + a, first) : at.lens + a;
  if (kind === ROW.TO) return Math.min(last, a > 1.5 ? .5 * (at.front + at.back) : mix(last, at.front - .02 * at.H, a));
  if (kind === ROW.FAR) return -(NET.swells + .55) * at.gap - a;
  const k = Math.floor(a + 1e-4), u = a - k; if (!k) return mix(Math.max(Math.min(at.back + .02 * at.H, last), first), first, (u - .5) * 2);
  const v = 1 - 4 * u, c = at.crest(k); return Math.min(at.back, u < .501 ? (v > 0 ? mix(c, at.foot(k), v) : mix(c, at.tail(k), -v)) : mix(at.tail(k), at.foot(k + 1), (u - .5) * 2));
}

/**
 * Five groups, one shader in five lengths (PART): 4 wall and floor ahead of the break, where there is neither lip nor tunnel nor any foam yet (the largest piece of the picture from beside the wave), 1 inside of the tunnel, 0 the lip (everything), 3 wall and floor before the tunnel, without the lip, 2 open sea, back of the wave, and the wave where it is still or again only a swell.
 * A phone's chip pays for code a point walks past (a fifth of the whole picture), so a point gets the short text wherever the left out parts would add nothing AT ALL: the limits
 * below keep .45 H from the places where they begin (stages of waveShape.ts, the lip comes earlier or later by at most .4), and the parts meet without a line.
 */
/** From here on (D) no wave has thrown its lip (stage under 1.55, tests/surf-wave.cjs) and no foam lies before it. */
export const AHEAD = .23;
export interface WaveParts { index: Uint16Array; groups: { start: number; count: number; materialIndex: number }[] }
const cuts = new Map<string, WaveParts>(); // only the tunnel's length moves the limits: each cut is worked out once (rideHost.ts asks for all of them before the first picture)
export function waveParts(tier: SurfTier, L: number): WaveParts {
  const key = tier + '/' + L, known = cuts.get(key); if (known) return known;
  const parts: number[][] = [[], [], [], [], []], cols = columns(tier, 6)/* the limits lie among the near columns, which are the same at every height */, C = cols.length, rows = waveRows(tier), net = seaNet(tier), N = net.z.length, fine = fineRows(tier), first = (rows.length + fine.length) * C;
  const partOf = (k0: number, k1: number, D0: number, D1: number) => k0 >= 70 && D0 > AHEAD ? 4 : k1 <= 38 || D0 > 1 || D1 < -L - 4.2 ? 2 : L > 2.5 /* a short tunnel is nowhere full: its inside fades */ && k0 >= 70 && k1 <= 92 && D1 < -1.55 && D0 > -L - 1.35 ? 0 : k0 >= 70 ? 3 : 1;
  // half rows on the wall inside the tunnel, columns lo to hi; up to `pair` one column does for two. 
  const lo = cols.findIndex((D) => D >= -L - 0.9), hi = cols.findLastIndex((D) => D <= -0.4), odd = (r: number) => rows[r][0] % 1 > 0;
  /** Here is neither lip nor tunnel: the half rows made for them are left out. */
  const plain = (r: number, c: number) => { if (!odd(r) && !odd(r + 1)) return false; const k0 = Math.floor(rows[r][0]), part = partOf(k0, k0 + 1, cols[c], cols[c + 1]); return part === 4 || part === 2 && k0 > 38; };
  let pair = lo; while (cols[pair + 2] <= -1.35) pair += 2;
  /** One field of the wall: corners a b (upper row), d e (lower), m n = the points half way down its two sides, a1 d1 = half way along its two rows; a point is left out (-1) where the field beside it does not have it, so no slit opens. */
  const field = (to: number[], a: number, b: number, d: number, e: number, m: number, n: number, a1: number, d1: number) => {
    if (m < 0 && n < 0) { to.push(a, b, d, b, e, d); return; }
    if (m >= 0 && n >= 0) { if (a1 < 0) to.push(a, b, m, b, n, m); else to.push(a, a1, m, a1, n, m, a1, b, n); if (d1 < 0) to.push(m, n, d, n, e, d); else to.push(m, d1, d, m, n, d1, n, e, d1); return; }
    const p = m < 0 ? n : m; if (a1 < 0) to.push(a, b, p); else to.push(a, a1, p, a1, b, p); if (m < 0) to.push(a, p, d); else to.push(b, e, p); if (d1 < 0) to.push(p, e, d); else to.push(p, e, d1, p, d1, d); };
  // beach side first: what is near hides what is behind before that is drawn
  for (let r = rows.length - 2; r >= 0; r--) for (let c = 0; c < C - 1; c++) { const a = r * C + c, b = a + 1, d = a + C, e = d + 1, k0 = rows[r][0], k1 = rows[r + 1][0], D0 = cols[c], D1 = cols[c + 1];
    const part = partOf(k0, k1, D0, D1);
    if (part === 4 && tier < 2 && k0 < (tier ? 84 : 86)/* weight 1 has half rows from 85 on: across them a strip was left out, a slit of 14 cm along the foot of the wave (found Dec 27 2026 by tests/surf-mesh.cjs) */) {// ahead of the break nothing runs over the wall that would show it: two rows in one, and at the edge to the full rows the point between them is kept, so no slit opens
      if (k0 % 2) continue; const m = d, f = a + 2 * C, g = f + 1; if (cols[c - 1] > AHEAD) parts[4].push(a, b, f, b, g, f); else parts[4].push(a, b, m, b, g, m, m, g, f); continue; }
    if (plain(r, c)) { if (odd(r + 1)) field(parts[part], a, b, d + C, e + C, c && !plain(r, c - 1) ? d : -1, c < C - 2 && !plain(r, c + 1) ? e : -1, -1, -1); continue; }
    if (fine.length && hi - lo > 2 && c >= lo && c < hi && k0 >= FINE.from && k1 <= FINE.to[tier]) {
      const two = c < pair ? 2 : 1; if (two === 2 && (c - lo) % 2) continue;
      const m = (rows.length + k0 - FINE.from) * C + c, last = cols[c + two], to = two === 1 || partOf(k0, k1, D1, last) === part ? part : 0;
      field(parts[to], a, a + two, d, d + two, c === lo ? -1 : m, c + two === hi ? -1 : m + two, two === 2 && k0 === FINE.from ? a + 1 : -1, two === 2 && k1 === FINE.to[tier] ? d + 1 : -1); continue; }
    parts[part].push(a, b, d, b, e, d); }
  const thin = (i: number) => i < net.full[0] || i > net.full[1];
  for (let i = net.rows.length - 2; i >= 0; i--) for (let c = 0; c < N - 1;) { const t0 = thin(i), t1 = thin(i + 1), by = t0 || t1 ? Math.min(2, N - 1 - c) : 1, a = first + i * N + c, b = a + by, d = a + N, e = d + by; c += by;
    if (by === 1 || t0 && t1) parts[2].push(a, b, d, b, e, d); else if (t0) parts[2].push(a, d + 1, d, a, b, d + 1, b, e, d + 1); else parts[2].push(a, a + 1, d, a + 1, e, d, a + 1, b, e); }/* where thin rows meet full ones the point between is kept: no slit */
  const index = new Uint16Array(parts.reduce((n, p) => n + p.length, 0)), groups: WaveParts['groups'] = []; let at = 0;
  for (const p of [0, 1, 3, 4, 2]) { groups.push({ start: at, count: parts[p].length, materialIndex: p }); index.set(parts[p], at); at += parts[p].length; }
  const made = { index, groups }; cuts.set(key, made); return made;
}
function waveRows(tier: SurfTier): [number, number][] {
  const rows: [number, number][] = [], step = GRID[tier].step;
  for (let k = 0; k < WAVE_ROWS; k++) {
    // the long flat ends and the gentle back need fewer rows than the lip and the wall
    const t = k / (WAVE_ROWS - 1), skip = t < 0.3 ? 8 : t < 0.42 || t > 0.945 ? 2 : 1; // the smooth wall (t .67 to .9) needs them all, not for its shape but for the long lines of light: with half of them they had corners in the tunnel
    if (k % (skip * step) === 0 || k === WAVE_ROWS - 1) rows.push([k, 0]);
    // half rows where the curve is tight: roof, nose of the lip and the foot of the wall (the shader rounds them)
    if (tier < 2 && t > (tier ? 0.88 : 0.5) && t < (tier ? 0.93 : 0.62)) rows.push([k + 0.5, 0]);
  }
  return rows;
}
/** Half rows on the wall inside the tunnel (rows of the wave's table, per weight): a metre from the lens every whole row was a corner in the lines of light. Their points lie behind those of the other rows. */
const FINE = { from: 62, to: [88, 82, 0] } as const;
const fineRows = (tier: SurfTier): number[] => Array.from({ length: Math.max(0, FINE.to[tier] - FINE.from) }, (_, i) => FINE.from + i + 0.5);
/** The longest tunnel any wave can have (H): it needs the most triangles. */
const LONGEST = 6.5;
export function waveGeometry(tier: SurfTier, spec: Pick<WaveSpec, 'H' | 'tunnelLen'>): T.BufferGeometry {
  const cols = columns(tier, spec.H), rows: [number, number][] = [...waveRows(tier), ...fineRows(tier).map((k): [number, number] => [k, 0])], net = seaNet(tier), N = net.z.length, C = cols.length, first = rows.length * C, pos = new Float32Array((first + net.rows.length * N) * 3);
  if (pos.length / 3 > 65535) throw new Error('surf wave: too many points for its index');
  rows.forEach(([k, e], r) => cols.forEach((D, c) => pos.set([k, D, e], (r * C + c) * 3)));
  // the open sea: where the wave stands it dives under it
  net.rows.forEach(([a, kind], i) => net.z.forEach((z, c) => pos.set([a, z, kind], (first + i * N + c) * 3)));
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.userData.wall = first;
  geo.setIndex(new T.BufferAttribute(new Uint16Array(waveParts(tier, LONGEST).index.length + 600/* a little more for some shorter ones */), 1)); partWave(geo, tier, spec.tunnelLen);
  return geo;
}

const VERT = `${WAVE_GLSL}${WAVE_BEND_GLSL}${SWELL_GLSL}${SWELL_ROWS_GLSL}${EDGE_GLSL}${ROLL_GLSL}
uniform vec4 uNear[3];uniform highp sampler2D uWaveTab,uWaveArc;uniform vec4 uWave,uRun,uBig;uniform vec2 uLens;uniform float uCalm,uTube;uniform vec3 uLow;uniform mediump vec3 uIsle[8];varying mediump vec4 vAir;
varying vec3 vP,vN,vFl,vT,vBd;varying vec4 vFo,vI;uniform sampler2D uRipple;
void main(){
 float H=uWave.x,L=uWave.y,dir=uWave.z,D=position.y,e=0.,t=position.x/96.,sink=0.,tuck=0.,out_=0./* metres of open sea behind the wave */;int k=int(position.x+.01);bool net=position.z>0.;
 if(net){// a corner of the sea net: on the seaward or on the beach side of the wave, else under it
  D=(uLens.y*dir+position.y)/H;/* mirrored with the wave: else its triangles turn their backs and the sea is gone */float b0=waveStage(D,L),i0=min(floor(b0),3.),f0=b0-i0;int s0=int(i0+.5);f0=f0*f0*(3.-2.*f0);
  float ox,wide=position.z,back=mix(texelFetch(uWaveTab,ivec2(0,s0),0).x,texelFetch(uWaveTab,ivec2(0,s0+1),0).x,f0)*H,front=mix(texelFetch(uWaveTab,ivec2(96,s0),0).x,texelFetch(uWaveTab,ivec2(96,s0+1),0).x,f0)*H;
  {// the rows (netRow above, in the same order)
   float z0=(uRun.z+dir*D*H)*.06544985,way=D*H,foot1=swellFoot(1.,z0,way),last=max(uLens.x-${T3(NET.reach)},foot1),a=position.x;
   if(wide<${ROW.TO}.){ox=uLens.x+a;if(a<0.)ox=max(ox,foot1);}
   else if(wide<${ROW.SWELL}.){ox=min(last,a>1.5?.5*(front+back):mix(last,front-.02*H,a));wide=1.;}
   else if(wide<${ROW.FAR}.){float k0=floor(a+.0001),u=a-k0;wide=.1*H;
    if(k0<.5)ox=mix(max(min(back+.02*H,last),foot1),foot1,(u-.5)*2.);
    else if(u<.501){float v=1.-4.*u,c=swellTop(k0,z0);ox=min(back,v>0.?mix(c,swellFoot(k0,z0,way),v):mix(c,c-4.1*swellOwn(k0),-v));}
    else ox=min(back,mix(swellTop(k0,z0)-4.1*swellOwn(k0),swellFoot(k0+1.,z0,way),(u-.5)*2.));}
   else{ox=-${T3(NET.swells + .55)}*uSea.x-a;wide=.1*H;}}
  if(ox<=back){k=0;e=ox-back;}else if(ox>=front){k=96;e=ox-front;}else if(ox-back<wide){k=0;e=.04*H;sink=.001*H;}else if(front-ox<wide+${T3(TUCK.wide)}*H){k=96;e=-min(${T3(TUCK.reach)}+${T3(TUCK.per)}*abs(position.y),${T3(TUCK.most)})*H;sink=-${T3(TUCK.slope)}*e+${T3(TUCK.under)}*H;tuck=1.;}/* the edge of the wave bends along the crest and the net has straight pieces: tucked under by a hand's width only, slits opened between them and showed the bare reef, a reddish band with a dark edge. It reaches far under now, down the slope of the wave's own floor; and more than one row of the net is tucked: next to a corner that was dropped deep the cell fell away and left a wedge *//* the two meet almost edge to edge: deeper under it one looked into the step from low over the water, a dark line right across the sea */else{k=ox-back<front-ox?0:96;e=ox-(k==0?back:front);sink=1.4*H;}
  out_=back-ox;
  t=float(k)/96.;}
 float b=waveStage(D,L),i=min(floor(b),3.),f=b-i,g=f*f*(3.-2.*f),hi=waveCrest(D,L);int s=int(i+.5);
 vec4 A=texelFetch(uWaveTab,ivec2(k,s),0),B=texelFetch(uWaveTab,ivec2(k,s+1),0),c=mix(A,B,g),q=mix(texelFetch(uWaveArc,ivec2(k,s),0),texelFetch(uWaveArc,ivec2(k,s+1),0),g);
 if(fract(position.x)>.3&&!net){vec4 A1=texelFetch(uWaveTab,ivec2(k+1,s),0),B1=texelFetch(uWaveTab,ivec2(k+1,s+1),0),c1=mix(A1,B1,g);vec2 m=.5*(c.xy+c1.xy)+(c.zw-c1.zw)/768.;
  q=.5*(q+mix(texelFetch(uWaveArc,ivec2(k+1,s),0),texelFetch(uWaveArc,ivec2(k+1,s+1),0),g));A.xy=.5*(A.xy+A1.xy);B.xy=.5*(B.xy+B1.xy);c=vec4(m,.5*(c.zw+c1.zw));}
 vec2 zz=(B.xy-A.xy)*6.*f*(1.-f)*waveStageSlope(D,L)*dir;if(!net){vec2 bent=waveBend(D,t,L,c.x,c.z);zz.x=zz.x*bent.y+bent.x*dir;}zz.y=zz.y*hi+c.y*waveCrestSlope(D,L)*dir;
 vec2 tt=vec2(c.z,c.w*hi);vec3 N=normalize(vec3(-tt.y,tt.x,zz.x*tt.y-zz.y*tt.x)),P=vec3(c.x*H,c.y*hi*H,dir*D*H);
 vec4 swell=vec4(0.);
 if(net){P.x+=e;
  float away=length(vec2(P.x-cameraPosition.x,uRun.z+P.z-cameraPosition.z)),fall=max(tuck,exp(-abs(e)/(1.2*H)));swellAt(P.x,uRun.z+P.z,D*H,H,L,dir,1.-smoothstep(25.,45.,away));
  P.y=P.y*fall+swY-sink;float dim=1.-.9*smoothstep(72.,140.,cameraPosition.x-P.x);/* the swells far out are thinner than a line of the picture: with their whole slope they were bright green dashes that came and went under the horizon. By metres out to sea only: a swell that becomes the wave is nearer than that */N=normalize(mix(vec3(0.,1.,0.),N,fall)+vec3(-swX,0.,-swZ)*dim);float cap=(1.-smoothstep(.15,1.,abs(swV)))*dim;if(swK==0.)cap=0.;swell=vec4(cap,swD,swV,swK);}
 float z=uRun.z+P.z,tip=q.w*H,w6=6.2831853/${WRAP}.;
 // the lip is alive: it swells, thins and tears along the crest (only near the tip, where nobody rides)
 float nose=(t*96.-59.)/10.;// the edge of the lip runs in long tongues and tears, deeper the farther it has fallen: its whole nose (rows 50 to 68; from the tunnel one sees row 62 to 66 as the edge) moves back, so it stays round and thick; never finer than three columns of the mesh (.1 H)
 if(!net&&abs(nose)<2.4&&b>1.05)P.xy-=lipOut(b)*exp(-nose*nose)*lipBack(z,uBig.w,uRun.x,b)*H;P.xy+=lipLanding(b,g,q.z)*H;/* outwards as it falls: who lies in the water under it keeps the room */
 // where the water of this place is on its way: up the face and round the lip to the tip; behind the wave the open sea slides away
 float drawn=1.6*H*exp(-max(P.x-1.5*H,0.)/(4.*H))/* before the wave the water is drawn seawards, faster the nearer; all the wall and the lip have the same: at the tip both sides must read the same place */,front=q.x*H+e+drawn,sea=P.x,ahead=P.x+${T3(ARC0 - .1)}*H+drawn/* before broken water plain metres: the length along the curve jumps there and folded the ripples into chevrons */,flow=t>.525?mix(front,ahead,smoothstep(3.02,3.4,b)*smoothstep(1.2,2.4,P.x/H)):mix(sea,q.x*H+1.6*H-2.*tip*smoothstep(.9,1.7,b),smoothstep(.2,.3,t));
 flow=mix(flow,sea,uSea.z*uSea.z*(3.-2.*uSea.z));/* A swell that is the wave from this picture on: the whole sea keeps its pattern where it lay and glides into the wave's. All of it, close to the lens too, jumped by 13 m in one picture whenever the next wave took its turn (owner, Dec 27 2026: "a small glitch at times"). */
 float x=P.x/H,xb=max(-x,0.),back=smoothstep(.47,.36,t),rl=smoothstep(L+1.5,L+3.2,-D);
 float Db=D+xb*uWave.w;
 float trail=back*smoothstep(-1.5,-3.2,Db)*(.34+.5*exp(-xb*.5))*exp(-xb*H*.014)*smoothstep(-90.,-30.,Db*1.);
 float apron=(1.-back)*smoothstep(.74,.82,t)*(max(smoothstep(.75,1.4,-D)*.92*exp(-pow((x-2.15)/.55,2.))*smoothstep(1.5,1.75,x),smoothstep(1.0,1.9,-D)*1.05*exp(-pow(max(1.56-x,0.)/.24,2.))*smoothstep(2.05,1.7,x)*smoothstep(-L-5.,-L-2.,D))+rl*(1.-smoothstep(1.8,4.6,x))*.62)*smoothstep(-60.,-14.,D);
 float white=smoothstep(mix(1.9,3.08,uRun.w),mix(3.,3.4,uRun.w),b)*smoothstep(.18,.30,t)*smoothstep(.96,.90,t)*(1.-smoothstep(.60,.63,t)*smoothstep(3.9,3.5,b))/* none on the wall and the roof inside: drawn out along the water it was a bundle of pale scratches at the back of the tunnel (owner, Dec 29 2026); there WHITE goes over into the water */*mix(.22,.98,smoothstep(.3,.95,hi))*mix(1.,.55,smoothstep(-L-1.5,-L-9.,D)),feather=smoothstep(.75,1.5,b)*(1.-smoothstep(2.6,3.2,b))*exp(-pow((t-.47)/.045,2.))*.62;
 vFo=vec4(max(max(trail,apron),max(white,feather)),smoothstep(1.55,2.5,b)*(1.-smoothstep(3.1,3.5,b))*smoothstep(.49,.53,t)*(1.-smoothstep(1.2,2.1,x)),back,smoothstep(-.62,.75,b)*(1.-smoothstep(3.3,4.,b))*smoothstep(.34,.54,t));
 if(!net&&t>.40&&t<.60&&D<-1.4&&D>-L-6.){// where the falling lip dips into the white water it bursts into foam itself: from outside a straight line lay there, one sheet cut into the other
  vec4 r=rollAt(D,L,uRun.w);vec2 o=(P.xy/H-vec2(r.x,r.y-.12*r.w))/max(vec2(r.z,1.12*r.w),vec2(.02));vFo.x=max(vFo.x,.80*smoothstep(.32,.0,(length(o)-1.)*min(r.z,r.w)));}
 vFl=vec3(z,flow,tip);vBd=vec3(0.);
 if(!net){// the slow large noise that bends the relief of the wall: so slow that a place every column is enough
  vec2 o=vec2(z,flow+uRun.y)*w6;float u=o.y,c=uRun.x,s1=sin(5.*o.x+3.*u+1.2*sin(2.*o.x-3.*u+.1308997*c)),s2=sin(9.*o.x-4.*u+2.1+.9*sin(3.*o.x+5.*u-.0994838*c)),s3=sin(4.*o.x+5.*u+4.+1.1*sin(6.*o.x-2.*u+.1692969*c));vBd=vec3(.17*s1+.11*s2,.04*s3,.13*s2-.11*s3);/* the second number small: the strokes lie aslant, and with .14 the broad ones folded over themselves on 3 % of the wall, faint round edges as of a bubble (Dec 29 2026) *//* waves, not a picture: its points lay a metre apart, and from two metres away every one of them was a hard corner in the lines of light (Dec 28 2026) */}
vI=vec4(t,b,q.y*H,H);// (w: the height the light of this place counts by: a swell has its own; flat water none of the wave's, else the whole sea near a small first wave changed its colour as a big one took its turn)
 if(uTube>.004&&uCalm<.5){// by day the light comes through the roof of the tunnel in broad bands that wander slowly past you (owner's list, point 3): the water is thinner there. Low sun and night keep the light they have
  float w=D*H,s=uRun.x;vI.z*=1.-.9*uTube*(1.-2.*uCalm)*smoothstep(.47,.58,t)*(1.5*smoothstep(-.1,.8,.62*sin(w*1.9+.7*sin(w*.53+.3141593*s)-flow*.16+1.0471976*s)+.38*sin(w*3.3-1.3*sin(w*.71-.2094395*s)+flow*.09+.6283185*s))-.5);}
 if(net)vI.w=mix(max(H,2.8),swell.w>0.?uSet[int(mod(swell.w-1.,8.)+.5)]:uSeaD.w,smoothstep(0.,.3,swell.x));
 else if(uForm[2].w>0.){// a swell a moment ago: it has just the light the open sea gave it, and grows into the wave's own by and by (its face went from rose to blue in one picture, Dec 27 2026)
  float s=clamp((4.8-D)/4.2,0.,1.),v=x<-.024?(x+.024)/-4.1:(x+.024)/(3.75*(1.-.8*s*s*(3.-2.*s))),cap=1.-smoothstep(.15,1.,v),y=uForm[2].w*smoothstep(0.,2.,D);
  vFo.w=mix(vFo.w,cap*(.35+.6*(1.-smoothstep(1.5,7.,D))),y);vI.z=mix(vI.z,.7*H,y*cap);vBd*=1.-y;}
 if(swell.w!=0.){// a swell: light comes through its crest as it steepens; it tears white where it breaks (off to the side) and leaves a line of foam
  float steep=1.-smoothstep(1.5,7.,swell.y),brk=(1.-smoothstep(-.6,1.1,swell.y))*smoothstep(-16.,-5.,swell.y),v=swell.z;vFo.w=swell.x*(.35+.6*steep);vI.z=mix(vI.z,.7*(swell.w>0.?uSet[int(mod(swell.w-1.,8.)+.5)]:H)/* as thick as ITS wave, not as the one in the middle */,swell.x);
  float foam=swell.w>0.?max(brk*exp(-pow((v-.12)/.34,2.))*1.05,smoothstep(-1.,-7.,swell.y)*smoothstep(-60.,-14.,swell.y)*exp(-pow((v+.75)/.5,2.))*.55):smoothstep(-1.5,-6.,swell.y)*exp(-pow((v-.1)/.55,2.))*.3;
  vFo.x=max(vFo.x*(1.-swell.x),foam*smoothstep(1.,.75,abs(v)));/* nothing of a swell may begin with a step at its edge */}vT=vec3(net?normalize(vec2(1.,-N.x/N.y)):normalize(tt),D);vN=N;
 vec4 wp=modelMatrix*vec4(P,1.);vP=wp.xyz;
 {/* the air over the sea: the island's own colour and density (seaSurfText.ts SURF_OVER), the horizon's at the very end */float dist=distance(cameraPosition,vP),low_=1.-clamp((cameraPosition.y-vP.y)/dist,0.,1.),end=smoothstep(500.,2600.,dist)*.6;vAir=vec4(mix(uIsle[6],uLow,end),max((1.-exp(-dist*uIsle[7].z))*(.12+.65*low_),end));}{// Round everybody on a board the water counts as lying up to half a metre further off: it is drawn as flat pieces, which reach over the round true surface and cut the board (owner, Dec 23). Nothing moves on the screen.
  vec4 e=viewMatrix*wp;gl_Position=projectionMatrix*e;float off=0.;for(int i=0;i<3;i++){vec3 g=wp.xyz-uNear[i].xyz;off=max(off,uNear[i].w*smoothstep(36.,6.,dot(g,g)));}
  if(off>0.&&e.z<-.2){e.z-=min(off,-e.z*.25);vec4 f=projectionMatrix*e;gl_Position.z=f.z/f.w*gl_Position.w;}}}
`;

const FRAG = `precision highp float;
varying vec3 vP,vN,vFl,vT,vBd;varying vec4 vFo,vI;varying mediump vec4 vAir;
uniform vec4 uWave,uRun,uBig;uniform float uTube,uLean,uPix,uCalm,uShelf;uniform vec2 uFloorAt;uniform sampler2D uGlowTab,uFlow,uSkin,uRipple,uSeaRip,uReefTop,uReefBed;uniform vec4 uRip[8];uniform int uRipN;uniform mediump vec3 uDeep,uBody,uShallow,uFoam,uShade,uGem,uLeaf,uGold,uRose,uReef,uIsle[8];
${SKY_GLSL}${FOAM_FIELD}${WHITE}
float reach_(float b){return smoothstep(1.05,1.7,b)*(1.-smoothstep(3.3,3.9,b));}
void main(){
 // every part below runs only where it can be seen (wall, tunnel, lip, foam, reef, mirror): on a phone a point of open water costs about half of one in the lip
 float H=uWave.x,K=1./uBig.z,dir=uWave.z,t=vI.x,b=vI.y,D=vT.z,run=uRun.y;vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;
 mediump float face=vFo.w*smoothstep(.96,.86,t);
#if PART==0||PART==3
 mediump float in1=vFo.y;
#else
 const mediump float in1=PART==1?1.:0.;
#endif
 mediump float far=smoothstep(12.,90.,dist),mist=0.;
 // the water's own coordinates: metres along the crest (o.x), metres along the way up (o.y). Seen by someone who rides along, water comes towards them AND climbs: the lines
 // are drawn out along that way (uLean = the two speeds' ratio), so they slide along themselves: they sweep out of the exit and over your head and never flicker, at 30 pictures a second too
 vec2 o=vec2(vFl.x,vFl.y+run),w=vec2(o.x-dir*uLean*o.y,o.y);
 float calm0=smoothstep(.30,.55,vN.y);mediump vec4 a=vec4(.4),r=texture2D(uRipple,o.yx*vec2(1./6.,1./8.)*K),r2=r.grab;
 if(PART==0||PART!=4&&vFo.x>.012||(PART==1||TWO==0&&calm0>.01)&&dist<62.)a=texture2D(uFlow,w*vec2(1./4.,1./12.)*K);/* only foam, the tunnel's streaks and tier 2's net of light use it: flat water saves the read since Dec 26 2026 */mediump vec4 a2=a.garb;
 // the relief of the wall: three sizes with no common tile, each bent by the same slow large noise in another way and each at its own speed up the wall.
 // calm glassy places lie beside busy ones; all of it is a height and a slope: what you see is the light on it, there are no painted lines
 mediump float wet=max(max(face,in1)*1.06-.06,0.)/* the last hint of it shows nothing and cost its reads */,h=.5,hb=.5,busy=0.;mediump vec2 sl=vec2(0.),broad=vec2(0.);
 if(wet>.01){
  vec2 bend=vBd.xy;busy=smoothstep(-.10,.13,vBd.z);
  vec3 nx=floor(vec3(13.,29.,67.)*K+.5),ny=floor(vec3(5.,11.,29.)*K+.5),m=dir*(floor(uLean*nx+.5)+vec3(-1.,2.,-3.));
#define LAYER(i,off,amp,soft) texture2D(uSkin,vec2((o.x+amp*bend.x)*nx.i-m.i*o.y,(o.y+amp*bend.y*2.)*ny.i)/96.+off,soft)/* a plain read: the branch begins where its weight is 0, no edge of it is ever seen */
  mediump float by=uTube*smoothstep(1.,3.,dist);
  mediump vec4 s1=LAYER(x,vec2(0.),3.6,0.6*by),s2=LAYER(y,vec2(.37,-.11*uRun.x),1.9,0.4*by);
  mediump float k2=(.25+.75*busy)*(1.-.25*by*step(5.,H))/* the lens in the tunnel of a wave over 5 m (in a small one all of it is close to you: calmer, its roof lost a fifth of the sunset's amber, Dec 29 2026; ask the height, not uBig.z: the ride holds that at 2 for the whole visit, rideHost.ts): the broad swellings carry the look, the finer ones ride on some of them (they were a grey comb beside you); right beside the lens all of them stay, else it was a pale blot */,k3=0.;broad=s1.rg-.5;sl=broad+(s2.rg-.5)*.85*k2;hb=.5+(s1.b-.5)*.95;h=hb+(s2.b-.5)*.6*k2;
#if TWO
  k3=(.35+.65*busy)*smoothstep(5.5,2.5,dist)*(1.-.5*by+.5*(uTube-by));if(k3>.03){mediump vec4 s3=LAYER(z,vec2(.71,-.33*uRun.x),.9,0.);sl+=(s3.rg-.5)*.6*k3;h+=(s3.b-.5)*.28*k3;}
#endif
  mediump float line=wet*(1.-.7*smoothstep(2.0,2.4,b)*(1.-smoothstep(2.95,3.05,b))*smoothstep(.40,.46,t)*(1.-smoothstep(.50,.53,t)));/* on the outside of the falling lip the way up is measured anew at every stage: its lines stood there in arches */sl*=line;h=mix(.5,h,line);sl.y=sl.y*.4-dir*uLean*sl.x*.5;
 }
#if TWO
 // the fine foam: only where there is any
 if(PART==0&&(vFo.x>.06||in1>.01&&abs(vFl.z)<.3*H)||(PART==1||PART==3)&&vFo.x>.06){a2=texture2D(uFlow,w*vec2(1./1.6,1./6.)+.37);r2=texture2D(uRipple,w*vec2(1./2.,1./3.)+uRun.x*.02);}
#endif
 // ripples lean the surface: along the crest and along the way up
 mediump vec3 N=normalize(vN);
#if PART==1
 const mediump float calm=0.;
#else
 mediump float calm=smoothstep(.55,.95,vN.y)*(1.-in1);
#endif

#if TWO
 float rough=calm*smoothstep(36.,20.,dist);if(rough>.06){/* near the lens the island's own ripples (short and round, 6 m a picture, its own drift): the surf's long strokes are drawn for a tall wall; lying flat they catch the low sun as pink hair (Dec 26 2026) */mediump vec4 k=texture2D(uSeaRip,vec2(vP.x+run,vFl.x)/6.+uRun.x*vec2(.055,.07));r=mix(r,k,rough);}
#endif
 mediump float hush=1.-smoothstep(25.,170.,dist);
 mediump vec2 rp=((r.yx-.5)*(.7+.6*calm)+(r2.xy-.5)*(.8-.45*calm))*(1.-.65*far)*(.12+.88*hush)*(1.-.8*wet)+sl.yx*2.6;
 // rings from boards, hands and landings
 float ring=0.;
#if PART!=1
 if(uRipN>0&&calm>.3&&dist<30.)for(int i=0;i<uRipN;i++){vec4 q=uRip[i];vec2 g=vP.xz-q.xy;float d=length(g),f=d-.25-q.z*1.5;if(abs(f)<1.3){float k=sin(f*7.)*exp(-f*f*2.6)*q.w*exp(-q.z*.9)/(1.+d*.25);rp+=vec2(g.y,g.x)/max(d,.05)*k*.55;ring+=max(k,0.);}}
#endif

 mediump vec3 lean=vec3(vT.xy*rp.y,rp.x),n=normalize(N+lean*vec3(.5,.5,.55));
 float nv=max(dot(n,V),0.),nl=dot(N,uSun),Rb=reach_(b),dt=abs(vFl.z);
#if PART==0
 bool lip=Rb>.004&&dt<.5*H;
#else
 const bool lip=false;
#endif

 // round the nose of the lip water runs together from both sides: no lines there, they would meet in chevrons
 if(lip)h=mix(h,.5+.5*(r.b-.5),Rb*(1.-smoothstep(.08*H,.30*H,dt)));
 // light through the water: thin water is gold and green, thicker emerald, thick deep blue green (through = the share that comes out)
 mediump float to=.5-.5*dot(V,uSun),path=(vI.z+in1*1.2*smoothstep(.70,.86,t))*clamp(1.75-1.5*h,.3,1.7)*(1.3-.5*to)+(.35*(1.-h)+.95*smoothstep(.62,.04,vP.y/vI.w))*wet+.85*smoothstep(.55,.12,to)*(1.-in1);/* with the sun behind you nothing shines through: the thrown lip was brown from the front */mediump vec4 lit=texture2D(uGlowTab,vec2(path/6.,.5));mediump float thr=lit.a;
 mediump float hgt=clamp(vP.y/vI.w,0.,1.2);mediump vec3 body=mix(uDeep,uBody,smoothstep(-.05,.75,hgt+.35*(h-.5)));
 // the clear water: the view bends at the surface and goes down to the reef. The long way through the wall draws the reef out and up into it, and hides it by and by
 mediump float flat_=smoothstep(.45,.98,N.y)*(1.-smoothstep(.12,.45,hgt)),shade=mix(.66,1.,thr);
 /* flat water is the island's sea (surfLight.ts isleWater): its bank, its body, its deep. It had its own, paler numbers: pale mint one second after the deck's teal (owner, Dec 26 2026: "you can see the water is different") */mediump vec3 low=mix(mix(uIsle[0],uIsle[1],max(.42*smoothstep(10.,4.,dist),smoothstep(24.,85.,dist))),uIsle[2],smoothstep(100.,240.,dist));float clear=1.-smoothstep(10.,40.,dist/(.6+.4*uBig.z)),foot=smoothstep(.28,.0,hgt);clear*=smoothstep(.03,.40,max(flat_,foot*(1.-.5*in1)));/* up on the wall there is no reef to see: a third of the picture saves its three reads */
 clear=max(0.,clear*1.17-.17);/* what would hardly show is not drawn: it ends softly here, not with an edge */
 if(clear>.01&&V.y>-.3){
  vec3 dn=refract(-V,normalize(mix(vec3(0.,1.,0.),N,.35))/* a third of the lean of the wall: the normal changes its course from one piece of the mesh to the next, and with all of it every coral at the foot of the wave was cut along those pieces */+lean*mix(.15,.08,in1)*(1.-.85*wet)/* the streaks of the wall do not bend the reef: they cut the corals under its foot into blocks */,.752);dn.y-=.42*(1.-flat_)*smoothstep(1.,.1,hgt);/* the wall bends the view down more than real water does: the reef climbs into it */
  float down=max(-dn.y,.07),off=max(cameraPosition.x-vP.x-7.*uBig.z,0.)*.13,deepTo=vP.y+uBig.x+off,way0=deepTo/down,d1=way0/uBig.x;clear*=1.05*exp(-max(d1-1.,0.)*(.30+.22*uCalm))*smoothstep(.04,.20,-dn.y);
  if(clear>.03){
  // which copy to read comes from how far the light goes, not from the ripples: the reef keeps still
  float tile=(uBig.z>1.5?.75:1.)/${REEF_TILE}.,lod=log2((dist+way0)*uPix*tile*512.*inversesqrt(down))+.1;vec2 at0=vec2(vP.x+run,vFl.x)+uFloorAt,bed=at0+dn.xz*way0,swim=(rp.yx-sl*2.6)/* the ripples, not the streaks of the wall */*calm*.42*min(deepTo,2.)*smoothstep(26.,8.,dist);/* the picture down there sways with the slope of the water over it */
  // the coral heads first; the floor under them only where they leave it open
  mediump vec4 c=vec4(0.);
#if TWO
  c=textureLod(uReefTop,(at0+swim+dn.xz*max(deepTo-uBig.y,0.)/down)*tile,max(lod+1.,2.0));/* never sharper than water lets it: corners go round */float px=clamp(lod*.12,.10,.3);c.a=smoothstep(.34-px,.66+px,c.a)*mix(1.,.82,uCalm)*smoothstep(2.6,1.2,off/uBig.z);
#endif
  mediump vec3 g=c.rgb;if(c.a<.97)g=mix(textureLod(uReefBed,(bed+swim*.6)*tile,max(lod,.8)).rgb,g,c.a);
#if TWO
  mediump float net0=.3;if(lod<1.2)net0=mix(textureLod(uFlow,bed/6.+(r.xy-.5)*.10+uRun.x*vec2(.01,.015),lod+2.).a,.3,smoothstep(.5,1.2,lod));// far off the net is one even grey
#else
  mediump float net0=a.a;
#endif
  // red goes first, then the rest: the water's own colour takes over
  // the floor lies under THIS water: sand and corals take its colour and keep a little of their own, the corals more (pink, gold and violet at every hour; the owner, Dec 24 2026: "sandy and shallow like that")
   g*=g;g=mix(g,vec3(.79,.79,.65),.9*uShelf*(1.-c.a));/* as the island's bank round the deck, on the way out from there (seaSurfText.ts bed) */g*=(vec3(.86)+uSunCol*smoothstep(.10,.85,net0)*(.34+.30*c.a)*(1.-.55*uShelf))*(low*mix(vec3(1.05,1.32,2.05)-uShelf*vec3(.18,0.,.44)/* without the sand's own yellow: with it the teal went green */,vec3(.6),c.a)+uReef*mix(vec3(.035,.08,.14),vec3(1.,.62,.72)-uShelf*vec3(.26,.07,.06),c.a)*exp(-vec3(.22,.05,.04)*d1));low=mix(low,g,clear);}else clear=0.;
 }else clear=0.;
 body=mix(body,low,flat_);
 mediump vec3 col=body*mix(.66+.3*max(nl,0.)+.12*N.y,1.,flat_)/* the island's colours are what the hour's light has made of them already */,glow=body;mediump float wall=vFo.w*(1.-flat_)*smoothstep(-.02,.30,hgt+.3*in1);
 if(max(wall,in1)>.004){
  glow=lit.rgb;// thick: deep blue green, thinner: emerald, green, amber; thinnest of all the sky behind burns through (surfLight.ts glowTab)
  col=mix(col,glow*(.82+.3*to),wall);
 }
 col=mix(col,low*mix(.75,1.,thr),clear*(1.-flat_)*.85*(1.-.3*in1*smoothstep(.05,.3,hgt))*foot);
 // the relief takes the light: slopes towards the bright side are lit, the others lie in shade
 if(wet>.004){float up=dot(n-N,vec3(.25,.80,.55*dir));col*=1.+wet*clamp(1.15*up+.55*(h-.5),-.45,.75);
  if(in1>.004)col*=1.-(in1*vec3(.26,.14,.12)+vec3(.34,.27,.20)*in1*smoothstep(-.9,-4.6,D))*(1.-.6*flat_);}
 col+=uBody*.28*in1*flat_;
 // flat water takes its light and its sky as the island's sea does (seaSurfText.ts SURF_OVER, the same sums): a side that leans to the eye shows the water, one that leans away the low bright sky, one that turns to the sun catches it: rose at sunset, silver at night
 mediump float still=calm*max(smoothstep(.34,.06,hgt),smoothstep(45.,90.,dist));/* the wave itself keeps its own light */if(still>.02){mediump vec2 tip2=mix(N.xz,n.xz,.62*(1.-uShelf*(.35+.50*smoothstep(4.,13.,dist))));mediump float fa=-dot(tip2,V.xz),el=clamp(V.y-fa*2.2,0.,1.),fl=1.-el,sh=smoothstep(.02,-.14,fa),gl=smoothstep(.09,.36,abs(dot(tip2,uSunH))+.5*fa)*smoothstep(-.45,.75,sin((vP.x+run)*.1308997+2.*sin(vFl.x*.1308997)+.3*uRun.x))/* in groups that wander, with calm water between them */;
  col=mix(col,mix(col*(1.-.26*sh),mix(uIsle[3],uIsle[4],.5*el),min((.03+.55*fl*fl*fl)*(uIsle[7].x+uIsle[7].y*gl-.3*sh),.5))+uIsle[5]*gl,still);}
 // the sky on the water; in the tunnel what it mirrors is the bright way out and the green roof
 vec3 nm=normalize(mix(n,normalize(N+vec3(vT.xy*broad.x,broad.y)*vec3(1.3,1.3,1.43)),0.3*wet*uTube)),R=reflect(-V,nm);float gz=1.-nv,g4=gz*gz;g4*=g4;mediump float fr=(.02+.75*g4*(.42+.58*gz))*(1.-.38*max(face,in1));
 fr*=1.-still;/* it has its sky already */float skin=.8*in1*flat_*(1.-smoothstep(12.,42.,dist));if(skin>.02){// the skin of the water in the tunnel: soft patches of sky and thin bright streaks run over the reef with it
  float pat=smoothstep(.25,.85,r.b*.5+r.a*.4+(n.x*V.x+n.z*V.z)*.9),streak=smoothstep(.44,.92,a.r*.62+r.a*.5)*smoothstep(.30,.75,r.b);fr=max(fr,skin*(.03+mix(.14,.06,uCalm)*pat+mix(.12,.05,uCalm)*streak));}if(ring>.02)fr=max(fr,.5*ring*calm);
 fr*=1.-uCalm*1.1*(1.-.45*face)*(1.-in1)*(1.-.5*smoothstep(60.,300.,dist));/* a low sun paints its own path (below); the rest of the sea keeps its teal */
 mediump vec3 mir=mix(uMid,uZenith,.5);if(fr>.07&&in1<.99)mir=mix(mir,skyAt(vec3(R.x,abs(R.y),R.z)),smoothstep(.07,.12,fr));
 if(in1>.004)mir=mix(mir,mix(mix(glow,uBody,.4),mix(uLow,uShallow,.45+.17*uTube)*1.1,smoothstep(.80,.99,R.z*dir)),in1);
 mir=mix(mir,mix(uMid,uZenith,.35),.6*min(uCalm*2.,1.)*(1.-face)*(1.-in1));
 col=col*(1.-.62*fr)+mir*fr*max(1.05-.55*col,0.);
 // under the roof the way out is the lamp: it runs along roof and wall in ribbons, amber low, rose high, sharp where a slope turns towards it. They are whole or not at all: half of it on teal would be mud
 float way=R.z*dir+.10*N.y+(mix(h,hb,.3*uTube*step(5.,H))-.5)*.5;if(in1>.004&&way>.80){float near=smoothstep(-5.5,-.9,D),wd_=mix(.085,.03,smoothstep(2.,10.,dist))+.02*uTube/* close by the slope changes from point to point of the picture: a sharp border showed them as stairs */,li=1.12-.011*uTube-.10*near/* inside, the smooth wall mirrors less of the way out: this gives the amber back the room it has with the folded one (Dec 29 2026) */,k=(.92*smoothstep(li-wd_,li+wd_,way)+.08*smoothstep(.80,1.05,way))*smoothstep(.15,.7,gz)*(1.-.8*flat_)*mix(.18,1.,smoothstep(.18,.72,hgt))*smoothstep(.6,3.6,dist)*(1.+.1*uTube);/* the foot stays deep blue green */
  col=mix(col,col*.10+.97*mix(uGold,uRose,smoothstep(-.10,.40,R.y+(r.b-.5)*.4))*(.66+.25*near+.28*h),in1*k*(.55+.42*near)*min(.55+uCalm,1.));}
 // small suns
 float rs=dot(R,uSun);if(rs>.55&&nl>-.06){if(uCalm>0.)col+=uSunCol*exp(14.*(rs-1.))*.55*uCalm*smoothstep(0.,.10,nl+.06)*(1.-smoothstep(0.,.3,in1))*(1.-.5*face)*(.55+.9*r.b);
 if(rs>.95){// a field of sparks, never one round spot; none under the roof (only a low sun shines in along the tunnel)
  float sp=exp(60.*(rs-1.));col+=uSunCol*smoothstep(.57,.82,r2.b*.62+r.b*.38+.26*(sp-.62))*smoothstep(.12,.5,sp)*.70*(1.-.85*wet)*(1.-smoothstep(0.,.3,in1)*mix(.6,1.,smoothstep(.2,.4,uSun.y)))*smoothstep(.02,.30,nl);}}
 // foam: a torn edge where it is thin, solid where it is thick
 // most of the wall and the roof carry none: they stop here
#if PART!=4
 if(vFo.x>.012||lip||PART==0&&t<.72&&vFl.z>0.&&b>2.45&&hgt<.6){
 mediump float fo=0.,dens=vFo.x*mix(.55,1.,smoothstep(.45,.85,vFo.x))+.02*face*(1.-in1)*(1.-uTube),web=a.g*.62+a2.g*.48,soft=.07+.09*(1.-smoothstep(.4,.9,vFo.x))+min(far*.4,.3);if(!lip)web=mix(web,a2.g*.80+a.g*.30,in1*clamp(uBig.z-1.,0.,1.));web=mix(web,.12+r.a*.50+r.b*.38,calm);/* on flat water foam lies in round flecks, not in lines */
 // foam hook 2 and 3: foam that lies on the sea (behind the crest, in front of the broken wave) comes from foamShaders.ts; on the wall and the lip it is painted here; the two fade into each other
 float lies=max(1.-smoothstep(.40,.47,t),smoothstep(.76,.84,t)*(1.-in1*smoothstep(.62,.36,vFo.x)));lies=max(lies,smoothstep(3.25,3.6,b));float lay=vFo.x*lies;if(lay>.06)col=foamField(col,vec2(vFl.x,vP.x+run+max(1.02*H-vP.y,0.)*smoothstep(.46,.52,t)*smoothstep(.98,.90,t))/* down the front of the broken wave the picture runs with it, else it was drawn out into flat cream */,lay,N,V,dist,uRun.x,K>.75?1.:2.);dens*=1.-lies;
 // the outside of the falling lip, seen from the air: the same foam, running down with the water
 
#if PART==0
 float fall=!lip||t<.40?0.:Rb*smoothstep(1.7,2.9,b+(r.b-.5)*.9)*smoothstep(.40,.47,t)*(1.-smoothstep(.05*H,.17*H,vFl.z))*(1.-smoothstep(.57,.62,t));float dip=Rb*smoothstep(.06,.30,vFo.x)*smoothstep(.48,.52,t)*(1.-smoothstep(.57,.62,t));fall=max(fall,dip);/* and where it dips into the white water: the lip's own lines stood there as a row of teeth */
 // where the lip has landed the white water climbs up its inner side: heaps with a torn top that thin out into the wall, instead of an edge
 float climb=vFl.z>0.&&t<.72&&b>2.45&&hgt<.6?smoothstep(2.45,2.95,b)*(1.-smoothstep(3.5,3.9,b))*(1.-smoothstep(.02,.24+.34*smoothstep(-1.9,-4.4,D),hgt)):0.;
 {mist=climb*.9;float down=(min(vFo.x*.8,.45+.3*dip)*fall+(.10+.66*smoothstep(.40*H,.04*H,dt+vBd.z*.9*H+(r.b-.5)*.25*H))*fall);if(down>.04){col=foamField(col,vec2(vFl.x,vFl.z-run),down,N,V,dist,uRun.x,1.);dens*=(1.-fall)*(1.-climb);}}/* both run with the water of the lip: one look, and one size, for a change of size half way down was a straight seam across the curtain */
#else
 const float fall=0.;
#endif
 if(lip||dens>.02&&web>1.-dens-soft){// most of the wall has none: it stops here
  // the thrown lip: a white, scalloped band round the tip, with drips drawn out along the water's way
  mediump float tipK=0.,lipF=0.;
  if(lip){float rim=(t-.655)*mix(9.,22.,smoothstep(.655,.70,t));rim=exp(-rim*rim)*Rb*smoothstep(.50,.92,gz);if(rim>.03)col=mix(col,uFoam*.60+uSunCol*.40+uBody*.15,min(rim*(.35+.9*smoothstep(.42,.70,a.r*.5+r2.b*.5)),.92));/* light and froth caught in the round of the edge: seen almost along the water, so it goes by the angle */float wd=(.025+.025*b)*H;tipK=Rb*(1.-smoothstep(.1*H,.5*H,dt));lipF=Rb*(1.-smoothstep(wd*.3,wd*mix(2.4,1.7,step(vFl.z,0.)),dt))*1.12*(1.-fall);dens=max(dens,lipF*(.62+.5*a.r+.3*r.b));web=mix(web,.30+.9*(r.b-.5)+.45*r.a+.3*(r2.b-.5),tipK*.3);}
  // a big wave draws its long lines twice as large: near the lens the fine ones carry the foam; and it never closes under the roof
  float rf=max(in1,.8*tipK);dens=min(dens,mix(1.2,.80,rf));
  fo=smoothstep(1.-dens-soft,1.-dens+soft,web)*smoothstep(.02,.12,dens);
  // lace: small holes the water shows through
  fo*=mix(1.,.15+.85*smoothstep(.32,.56,r2.b*.5+a2.g*.35+r2.a*.25+.10*(dens-.6)),rf);
  // thin foam is lace, half clear; only thick foam is white
  fo*=mix(.30+.45*smoothstep(.35,.62,r2.b*.6+r.b*.4),1.,smoothstep(.42,.85,max(dens,lipF)));
  float light=clamp(.35+.5*nl+.5*mix(a.b*.6+a2.b*.5-.45,(r.b-.5)*1.1+(r.a-.5)*.5,clamp(lipF,0.,1.))+.35*thr,0.,1.);// on the lip the leaned lines meet from both sides: there the foam takes its shade from the round lumps
  col=mix(col,mix(uShade,uFoam,smoothstep(.25,.80,light))*mix(vec3(1.),uSunCol,.25*thr),fo*.96);
 }
 // far away the sea becomes the sky's edge
 }
#endif
#if PART!=4
 // where the tunnel closes the wall, the roof and the floor go over into the white water: first its breath, then heaps, crowns first
 float E=closes(uWave.y,uRun.w),px=length(fwidth(vP))*.7;if(t>.60&&(D<1.7-E||mist>.01)){float milk=smoothstep(.605,.64,t)*(1.-smoothstep(1.4,2.1,vP.x/H))*smoothstep(1.1-E,-1.2-E,D),k=max(milk*(1.-.62*smoothstep(.30,.95,flat_)),mist);vec3 p=vec3(vP.xy,D*H*dir);float t_=uRun.x*uPace;
  if(max(k,milk)>.004){col=mix(col,milk_(.36),smoothstep(0.,.8,max(k,milk))*mix(.5,.85,flat_)*smoothstep(.25,1.1,dist/H));/* milky first; not right before the lens, there it was a grey film over the wall */if(k>.03){float e=turns(D,E);vec4 q=whiteWater(uFoamTex,heaps(p,vFl.x,H,e,t_,px),p,normalize(vN),k,e,1.,H,dir,t_,px);col=mix(col,q.rgb,q.a);}}
  // out of its foot foam runs flat over the floor towards you, drawn over to the wall, and thins out
  float out_=smoothstep(.0,.55,flat_)*smoothstep(1.7-E,-.4-E,D)*(1.-smoothstep(1.55,2.05,vP.x/H));out_=out_*smoothstep(.10,.42,out_);if(out_>.02){teal_=1.;col=foamField(col,vec2((p.z*dir-t_*1.3)*.55,vP.x+t_*1.1),out_*.80,vec3(0.,1.,0.),V,dist,t_,1.2);}}
#endif
 col=mix(col,vAir.rgb,vAir.a);
 // to the screen's own scale: three roots instead of three powers, never more than .007 off
 mediump vec3 rt=sqrt(max(col,0.));gl_FragColor=vec4(rt*(1.138-.138*rt),1.);
}`;

/** The same mesh for a tunnel of another length: which triangles get which shader. */
export function partWave(geo: T.BufferGeometry, tier: SurfTier, L: number): void {
  const cut = waveParts(tier, L), index = geo.index!; (index.array as Uint16Array).fill(0, cut.index.length).set(cut.index); index.needsUpdate = true; geo.groups = cut.groups;
}
/** The same mesh for a wave of another height: only the places of its columns are written, so nothing is made or thrown away while a wave comes. */
export function stretchWave(geo: T.BufferGeometry, tier: SurfTier, H: number): void {
  const at = geo.getAttribute('position') as T.BufferAttribute, a = at.array, cols = columns(tier, H), C = cols.length, n = geo.userData.wall as number;
  for (let i = 0; i < n; i++) a[i * 3 + 1] = cols[i % C];
  at.clearUpdateRanges(); at.addUpdateRange(0, n * 3); at.needsUpdate = true;
}

export class SurfWave {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial[]>;
  private tab: T.DataTexture; private arc: T.DataTexture; private drawn = ''; private high: number; private long: number;
  constructor(private U: SurfUniforms, private tier: SurfTier, spec: WaveSpec, light: readonly [number, number]) {
    const mat = [1, 0, 2, 3, 4].map(PART => new T.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, defines: { TWO: tier === 2 ? 0 : 1, PART } }));
    const data = (n: number) => { const t = new T.DataTexture(new Float32Array(WAVE_ROWS * WAVE_STAGES * n), WAVE_ROWS, WAVE_STAGES, T.RGBAFormat, T.FloatType); return t; };
    this.high = spec.H; this.long = spec.tunnelLen; this.tab = data(4); this.arc = data(4); U.uWaveTab.value = this.tab; U.uWaveArc.value = this.arc;
    this.mesh = new T.Mesh(waveGeometry(tier, spec), mat); this.mesh.frustumCulled = false; this.mesh.name = 'surf-wave';
    this.setSpec(spec, light);
  }
  get triangles() { return this.mesh.geometry.index!.count / 3; }
  setSpec(spec: WaveSpec, light: readonly [number, number]) {
    const form = spec.hollow + '/' + light; if (form !== this.drawn) { this.drawn = form; this.curves(spec, light); }
    this.U.uWaveTab.value = this.tab; this.U.uWaveArc.value = this.arc;
    this.U.uWave.value.set(spec.H, spec.tunnelLen, spec.dir, spec.peelSpeed / waveSpeed(spec.H));
    this.U.uLean.value = Math.round((6 * spec.peelSpeed) / waveSpeed(spec.H)) / 6;
    this.U.uBig.value.set(Math.max(1.4, .8 * spec.H), Math.min(1.8, Math.max(.5, .25 * spec.H)), spec.H > 5 ? 2 : 1, Math.max(3, Math.round((18 * 2.6) / spec.H))); // sixths: every tile still wraps at WRAP
    for (const m of this.mesh.material) m.side = spec.dir > 0 ? T.FrontSide : T.BackSide;
    if (spec.tunnelLen !== this.long) { this.long = spec.tunnelLen; partWave(this.mesh.geometry, this.tier, spec.tunnelLen); }
    if (spec.H !== this.high) { this.high = spec.H; stretchWave(this.mesh.geometry, this.tier, spec.H); }
  }
  /** The five curves and the light in them, as pictures: only when the curve or the light is another one. */
  private curves(spec: WaveSpec, light: readonly [number, number]) {
    const table = waveTable(spec.hollow), A = this.arc.image.data as unknown as Float32Array, sun = sunPaths(spec.hollow, { x: light[0], y: light[1] });
    (this.tab.image.data as unknown as Float32Array).set(table.data);
    // TIP_T is the flow seam. The turning point of the falling lip lies farther round the curve.
    const tip = TIP_T * (WAVE_ROWS - 1), k0 = Math.floor(tip), f = tip - k0;
    const nose = 3 * WAVE_ROWS + 60, depth = Math.min(.28, table.data[nose * 4 + 1] + .10);
    for (let s = 0; s < WAVE_STAGES; s++) { const o = s * WAVE_ROWS, at = table.arc[o + k0] * (1 - f) + table.arc[o + k0 + 1] * f; for (let k = 0; k < WAVE_ROWS; k++) {
      // Submerge the nose where the foam ridge starts. Pulling the seam into the sea folded the outer wall over itself.
      const w = s === 3 ? Math.max(0, 1 - Math.abs(table.arc[o + k] - table.arc[nose]) / .62) : 0;
      A.set([table.arc[o + k] + ARC0, sun[o + k], depth * w * w * (3 - 2 * w), table.arc[o + k] - at], (o + k) * 4);
    } }
    this.tab.needsUpdate = this.arc.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.forEach(m => m.dispose()); this.tab.dispose(); this.arc.dispose(); }

}
export { TROUGH_T };

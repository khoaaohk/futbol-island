/**
 * The shape of the surf wave: pure numbers, no three.js, shared by the drawing (vertex shader) and the ride (CPU).
 *
 * AXES   x = towards the beach, y = up, z = along the crest (world metres). Still water is y = 0.
 *        H = wave height in metres. The wave stands still in x; it breaks along z.
 * D      = distance along the crest from the breaking point in units of H. D > 0: still clean. D < 0: already thrown.
 * b      = stage: 0 swell, 1 wall, 2 throw, 3 tunnel, 4 foam.
 * t      = 0..1 along the side view: sea side, crest, lip top, tip (0.50-0.55), under the lip, tunnel wall, trough (0.92), beach.
 *
 * Research and tested values: SURF-WAVES-DEC22.md, sections 2.2 to 2.8. The exported names are a contract with the ride: keep them.
 */

export interface WaveSpec {
  /** Wave height in metres. */
  H: number;
  /** 0 = soft foam, 1 = open tunnel. Use 0, or 0.6 and above (0.3 tangles the lip). */
  hollow: number;
  /** Speed of the breaking point along the crest, m/s. */
  peelSpeed: number;
  /** Length of the fully open tunnel, in units of H (3.8 = the tested value). */
  tunnelLen: number;
  /** +1: breaks towards +z. -1: towards -z. */
  dir: 1 | -1;
}

export interface Vec3Like { x: number; y: number; z: number }

export interface WavePoint {
  /** World position. */
  pos: Vec3Like;
  /** Unit, along the side view, growing t (over the crest, round the lip, down the wall, out to the beach). z = 0. */
  tangent: Vec3Like;
  /** Unit, out of the water. */
  normal: Vec3Like;
  /** Unit, along the crest on the surface, pointing where the wave breaks to (dir). */
  along: Vec3Like;
  stage: number;
  D: number;
  t: number;
}

export const DEFAULT_WAVE: WaveSpec = { H: 2.6, hollow: 1, peelSpeed: 6, tunnelLen: 3.8, dir: 1 };

/** The breaks of the plan (2.5). Tunnel first: it is the one the first page shows. */
export const WAVE_PRESETS: Record<"puddle" | "wall" | "green" | "giant" | "huge", WaveSpec> = {
  puddle: { H: 1.2, hollow: 0, peelSpeed: 3.2, tunnelLen: 1, dir: 1 },
  wall: { H: 2, hollow: 0.6, peelSpeed: 4.8, tunnelLen: 1.6, dir: 1 },
  green: { H: 2.6, hollow: 1, peelSpeed: 6, tunnelLen: 3.8, dir: 1 },
  giant: { H: 3.8, hollow: 0.85, peelSpeed: 6.9, tunnelLen: 4.6, dir: 1 },
  /** Three storeys high: the surfer is a small figure on it. The water's big patterns double from H = 5 on (surfWave.ts uBig). */
  huge: { H: 9, hollow: 0.9, peelSpeed: 11, tunnelLen: 3.4, dir: 1 },
};

/** Rows of the table along the side view, and stages. */
export const WAVE_ROWS = 97;
export const WAVE_STAGES = 5;
export const TROUGH_T = 0.92;
export const TIP_T = 0.525;

const SPANS = 11;
const CONTROL: readonly (readonly number[])[] = [
  [-5,0,-4,0,-3,.06,-2,.30,-1.1,.72,-.35,1.0,.35,.98,.95,.76,1.5,.47,2.05,.23,2.7,.07,3.4,0,4.4,0,5.4,0],
  [-5,0,-4,0,-2.8,.06,-1.8,.30,-1,.70,-.45,1.03,-.05,1.16,.22,1.05,.26,.78,.30,.48,.52,.16,1.15,-.06,2.7,-.03,5.4,0],
  [-5,0,-4,0,-2.7,.07,-1.7,.33,-.9,.74,-.30,1.08,.35,1.22,.92,1.08,.62,.98,.06,.94,-.10,.42,.55,-.10,2.1,-.06,5.4,0],
  [-5,0,-4,0,-2.6,.08,-1.6,.36,-.8,.78,-.15,1.10,.75,1.20,1.62,.62,1.60,-.30,1.02,.98,-.42,1.08,-.30,-.22,1.5,-.10,5.4,0],
  [-5,0,-4,0,-2.8,.06,-1.8,.22,-1,.42,-.3,.58,.35,.64,.95,.60,1.40,.46,1.70,.30,1.95,.15,2.35,.04,3.2,0,5.4,0],
];

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const mix = (a: number, b: number, g: number) => a + (b - a) * g;

/** The control points of stage k with the hollowness dial applied (2.4). */
export function stageControls(stage: number, hollow: number): number[] {
  const own = CONTROL[stage];
  if ((stage !== 2 && stage !== 3) || hollow >= 1) return own.slice();
  const wall = stage === 2 ? 0.7 : 0.3;
  return own.map((v, i) => mix(wall * CONTROL[1][i] + (1 - wall) * CONTROL[4][i], v, hollow));
}

/** Uniform cubic B-spline: writes x, y, dx/dt, dy/dt (units of H). */
export function evalCurve(P: ArrayLike<number>, t: number, out: number[] = [0, 0, 0, 0]): number[] {
  const f = Math.min(clamp(t, 0, 1) * SPANS, SPANS - 1e-7);
  const i = Math.floor(f), s = f - i, r = 1 - s, s2 = s * s, s3 = s2 * s;
  const w0 = (r * r * r) / 6, w1 = (3 * s3 - 6 * s2 + 4) / 6, w2 = (-3 * s3 + 3 * s2 + 3 * s + 1) / 6, w3 = s3 / 6;
  const d0 = (-r * r) / 2, d1 = (3 * s2 - 4 * s) / 2, d2 = (-3 * s2 + 2 * s + 1) / 2, d3 = s2 / 2;
  const a = i * 2;
  out[0] = w0 * P[a] + w1 * P[a + 2] + w2 * P[a + 4] + w3 * P[a + 6];
  out[1] = w0 * P[a + 1] + w1 * P[a + 3] + w2 * P[a + 5] + w3 * P[a + 7];
  out[2] = SPANS * (d0 * P[a] + d1 * P[a + 2] + d2 * P[a + 4] + d3 * P[a + 6]);
  out[3] = SPANS * (d0 * P[a + 1] + d1 * P[a + 3] + d2 * P[a + 5] + d3 * P[a + 7]);
  return out;
}

export interface WaveTable {
  /** WAVE_ROWS x WAVE_STAGES x 4: x, y, dx/dt, dy/dt. Row t = k / 96, stage after stage. */
  data: Float32Array;
  /** WAVE_ROWS x WAVE_STAGES: length along the curve in units of H, 0 at the trough, negative towards the lip. */
  arc: Float32Array;
  /** Control points per stage. */
  controls: number[][];
}

const tables = new Map<number, WaveTable>();

/** The baked table for one hollowness (cached). The drawing uploads it, the ride reads the same curves. */
export function waveTable(hollow: number): WaveTable {
  const key = Math.round(clamp(hollow, 0, 1) * 1000);
  const known = tables.get(key);
  if (known) return known;
  const data = new Float32Array(WAVE_ROWS * WAVE_STAGES * 4), arc = new Float32Array(WAVE_ROWS * WAVE_STAGES);
  const controls: number[][] = [], p = [0, 0, 0, 0];
  for (let s = 0; s < WAVE_STAGES; s++) {
    const P = stageControls(s, key / 1000);
    controls.push(P);
    let length = 0, px = 0, py = 0;
    for (let k = 0; k < WAVE_ROWS; k++) {
      for (let q = k ? 1 : 8; q <= 8; q++) {
        evalCurve(P, (k - 1 + q / 8) / (WAVE_ROWS - 1), p);
        if (k) length += Math.hypot(p[0] - px, p[1] - py);
        px = p[0]; py = p[1];
      }
      const o = s * WAVE_ROWS + k;
      data.set(p, o * 4);
      arc[o] = length;
    }
    const zero = arc[s * WAVE_ROWS + Math.round(TROUGH_T * (WAVE_ROWS - 1))];
    for (let k = 0; k < WAVE_ROWS; k++) arc[s * WAVE_ROWS + k] -= zero;
  }
  const table = { data, arc, controls };
  tables.set(key, table);
  return table;
}

/** Stage from D (2.4): straight lines between fixed places; the open tunnel is `tunnelLen` long. */
export function stageOf(D: number, tunnelLen: number): number {
  const e = 1.7 + tunnelLen;
  if (D >= 5) return 0;
  if (D >= 0.6) return (5 - D) / 4.4;
  if (D >= -0.5) return 1 + (0.6 - D) / 1.1;
  if (D >= -1.7) return 2 + (-0.5 - D) / 1.2;
  if (D >= -e) return 3 + (0.05 * (-1.7 - D)) / tunnelLen;
  if (D >= -e - 2) return 3.05 + (0.95 * (-e - D)) / 2;
  return 4;
}

/** d stage / d D (never positive). */
export function stageSlope(D: number, tunnelLen: number): number {
  const e = 1.7 + tunnelLen;
  if (D >= 5) return 0;
  if (D >= 0.6) return -1 / 4.4;
  if (D >= -0.5) return -1 / 1.1;
  if (D >= -1.7) return -1 / 1.2;
  if (D >= -e) return -0.05 / tunnelLen;
  if (D >= -e - 2) return -0.475;
  return 0;
}

/** The D at which a stage is reached (inverse of stageOf). */
export function dOfStage(b: number, tunnelLen: number): number {
  const e = 1.7 + tunnelLen;
  if (b <= 0) return 5;
  if (b <= 1) return 5 - 4.4 * b;
  if (b <= 2) return 0.6 - 1.1 * (b - 1);
  if (b <= 3) return -0.5 - 1.2 * (b - 2);
  if (b <= 3.05) return -1.7 - (tunnelLen * (b - 3)) / 0.05;
  return -e - (2 * (Math.min(b, 4) - 3.05)) / 0.95;
}

/**
 * Height along the crest, 1 wherever anyone rides (from the end of the foam roll to D = 6).
 * Far ahead the swell gets lower, far behind the foam roll sinks away: the wave has two ends you can see.
 */
export function crestHeight(D: number, tunnelLen: number): number {
  const a = clamp((D - 6) / 16, 0, 1), c = clamp((-4.7 - tunnelLen - D) / 14, 0, 1);
  return 1 - 0.55 * a * a * (3 - 2 * a) - 0.8 * c * c * (3 - 2 * c);
}

function crestHeightSlope(D: number, tunnelLen: number): number {
  const a = clamp((D - 6) / 16, 0, 1), c = clamp((-4.7 - tunnelLen - D) / 14, 0, 1);
  return (-0.55 * 6 * a * (1 - a)) / 16 + (0.8 * 6 * c * (1 - c)) / 14;
}

/** World z of the breaking point. */
export const peelZ = (time: number, spec: WaveSpec) => spec.dir * spec.peelSpeed * time;
export const dOfZ = (z: number, time: number, spec: WaveSpec) => (spec.dir * z - spec.peelSpeed * time) / spec.H;
export const zOfD = (D: number, time: number, spec: WaveSpec) => spec.dir * (D * spec.H + spec.peelSpeed * time);

const A = [0, 0, 0, 0], B = [0, 0, 0, 0];

/** Side view at D, in units of H: x, y, dx/dt, dy/dt. Exact curve, no table steps. */
export function sideView(D: number, t: number, spec: WaveSpec, out: number[] = [0, 0, 0, 0]): number[] {
  const C = waveTable(spec.hollow).controls, b = stageOf(D, spec.tunnelLen);
  const i = Math.min(3, Math.floor(b)), f = b - i, g = f * f * (3 - 2 * f), high = crestHeight(D, spec.tunnelLen);
  evalCurve(C[i], t, A); evalCurve(C[i + 1], t, B);
  out[0] = mix(A[0], B[0], g); out[1] = mix(A[1], B[1], g) * high;
  out[2] = mix(A[2], B[2], g); out[3] = mix(A[3], B[3], g) * high;
  return out;
}

const v3 = (): Vec3Like => ({ x: 0, y: 0, z: 0 });
export const wavePoint = (): WavePoint => ({ pos: v3(), tangent: v3(), normal: v3(), along: v3(), stage: 0, D: 0, t: 0 });

/** Everything about the water at (D, t). Pass `out` to stay free of garbage. */
export function waveAt(D: number, t: number, time: number, spec: WaveSpec, out: WavePoint = wavePoint()): WavePoint {
  const { H, tunnelLen, dir } = spec, C = waveTable(spec.hollow).controls;
  const b = stageOf(D, tunnelLen), i = Math.min(3, Math.floor(b)), f = b - i, g = f * f * (3 - 2 * f);
  evalCurve(C[i], t, A); evalCurve(C[i + 1], t, B);
  const high = crestHeight(D, tunnelLen), x = mix(A[0], B[0], g), y = mix(A[1], B[1], g);
  const tx = mix(A[2], B[2], g), ty = mix(A[3], B[3], g) * high;
  const dg = 6 * f * (1 - f) * stageSlope(D, tunnelLen) * dir; // d blend / d(z / H)
  const zx = (B[0] - A[0]) * dg, zy = (B[1] - A[1]) * dg * high + y * crestHeightSlope(D, tunnelLen) * dir;
  out.D = D; out.t = t; out.stage = b;
  out.pos.x = x * H; out.pos.y = y * high * H; out.pos.z = zOfD(D, time, spec);
  const tl = 1 / (Math.hypot(tx, ty) || 1);
  out.tangent.x = tx * tl; out.tangent.y = ty * tl; out.tangent.z = 0;
  const nz = zx * ty - zy * tx, nl = 1 / (Math.hypot(tx, ty, nz) || 1);
  out.normal.x = -ty * nl; out.normal.y = tx * nl; out.normal.z = nz * nl;
  const al = dir / Math.hypot(zx, zy, 1);
  out.along.x = zx * al; out.along.y = zy * al; out.along.z = al;
  return out;
}

/** The same with a world z instead of D. */
export const waveAtZ = (z: number, t: number, time: number, spec: WaveSpec, out?: WavePoint) => waveAt(dOfZ(z, time, spec), t, time, spec, out);

/** Upper end of the part of the face a board can use: 0.62 up to the wall, sliding to 0.78 in the tunnel (2.7). */
export const tTop = (stage: number) => 0.62 + 0.16 * clamp((stage - 1) / 2, 0, 1);
/** Height on the face s (0 bottom, 1 top) to t. */
export const tOfHeight = (s: number, stage: number) => mix(TROUGH_T, tTop(stage), s);

/** Where a board at (D, height s) touches the water. */
export function waveFoot(D: number, s: number, time: number, spec: WaveSpec, out?: WavePoint): WavePoint {
  return waveAt(D, tOfHeight(s, stageOf(D, spec.tunnelLen)), time, spec, out);
}

/** The t on the open side (tip to beach) or on any side nearest to a place (x, y in metres) in the side view at D. */
export function nearestT(D: number, x: number, y: number, spec: WaveSpec, from = TIP_T, to = 1): number {
  const px = x / spec.H, py = y / spec.H, p = [0, 0, 0, 0];
  const away = (t: number) => { sideView(D, t, spec, p); return (p[0] - px) ** 2 + (p[1] - py) ** 2; };
  let best = from, least = Infinity;
  for (let k = 0; k <= 48; k++) { const t = mix(from, to, k / 48), a = away(t); if (a < least) { least = a; best = t; } }
  for (let step = (to - from) / 96; step > 1e-5; step /= 2) {
    if (best - step >= from && away(best - step) < least) { best -= step; least = away(best); }
    else if (best + step <= to && away(best + step) < least) { best += step; least = away(best); }
  }
  return best;
}

/** How fast the wave itself travels, m/s: sqrt(g d) with the breaking depth d = H / 0.78. The water in front comes in at this speed. */
export const waveSpeed = (H: number) => Math.sqrt((9.81 * H) / 0.78);
/** Speed of the water up the face at height y (metres), in the frame of the wave. */
export const waterSpeedAt = (y: number, H: number) => Math.sqrt(Math.max(0, waveSpeed(H) ** 2 - 2 * 9.81 * Math.max(0, y)));

/**
 * The same formulas for the vertex shader. Needs `uniform sampler2D uWaveTab` (97 x 5, RGBA float, nearest),
 * `uniform sampler2D uWaveArc` (97 x 5, R float, nearest), uWave = (H, tunnelLen, dir, peel z times dir).
 */
export const WAVE_GLSL = /* glsl */ `
float waveStage(float D, float L){
  float e = 1.7 + L;
  if (D >= 5.0) return 0.0;
  if (D >= 0.6) return (5.0 - D) / 4.4;
  if (D >= -0.5) return 1.0 + (0.6 - D) / 1.1;
  if (D >= -1.7) return 2.0 + (-0.5 - D) / 1.2;
  if (D >= -e) return 3.0 + 0.05 * (-1.7 - D) / L;
  if (D >= -e - 2.0) return 3.05 + 0.95 * (-e - D) / 2.0;
  return 4.0;
}
float waveStageSlope(float D, float L){
  float e = 1.7 + L;
  if (D >= 5.0) return 0.0;
  if (D >= 0.6) return -1.0 / 4.4;
  if (D >= -0.5) return -1.0 / 1.1;
  if (D >= -1.7) return -1.0 / 1.2;
  if (D >= -e) return -0.05 / L;
  if (D >= -e - 2.0) return -0.475;
  return 0.0;
}
float waveCrest(float D, float L){
  float a = clamp((D - 6.0) / 16.0, 0.0, 1.0);
  float c = clamp((-4.7 - L - D) / 14.0, 0.0, 1.0);
  return 1.0 - 0.55 * a * a * (3.0 - 2.0 * a) - 0.8 * c * c * (3.0 - 2.0 * c);
}
float waveCrestSlope(float D, float L){
  float a = clamp((D - 6.0) / 16.0, 0.0, 1.0);
  float c = clamp((-4.7 - L - D) / 14.0, 0.0, 1.0);
  return -0.55 * 6.0 * a * (1.0 - a) / 16.0 + 0.8 * 6.0 * c * (1.0 - c) / 14.0;
}
`;

/* ------------------------------------------------------------------------------------------------------------------------------------
 * THE SEA AROUND THE WAVE: swells behind it (k = 1, 2, ... the next waves of the set) and the low rolls of those already broken in front (k = -1, -2).
 * They all come at the wave's own speed, so in the wave's frame (x = 0 at the wave) they stand still, one `gap` apart; only the chop moves. Each breaks when it
 * comes to the place where this one broke, so its own D is the wave's D plus the way the breaking point runs in one gap.
 *
 * CHANGE OF WAVE WITHOUT A JUMP. The next wave stands at x = -sea.gap. To make it the wave: x += sea.gap for everything that floats, sea.no += 1, heights.shift() (its
 * H is the new spec.H), sea.lag = 1 and let lag run down to 0 in about 6 s. Its breaking point is `first` metres behind the present one (against dir).
 */
export interface Sea {
  /** Crest to crest, metres. */
  gap: number;
  /** H (as in WaveSpec) of the next waves, nearest first, 8 of them. Far out a swell is a little under half its H. */
  heights: number[];
  /** Number of the wave at x = 0; gives each swell its own bend and length. */
  no: number;
  /** 1 right after a change of wave, then down to 0. */
  lag: number;
  /** How far the breaking point of the next wave is behind this one's, metres along the crest; and of each further one behind the one before. */
  first: number; each: number;
  /** Metres the sea has run under the wave (ground x = x + run). */
  run: number;
  /** Seconds that never jump (the wave's own time does at a change of wave): moves the chop. */
  clock: number;
}
export interface SwellPoint { /** Height over still water, metres. */ y: number; /** dy/dx, dy/dz. */ sx: number; sz: number; /** Its own D, which swell (0 = none: the wave itself), place on it (-1 back foot, 0 crest, 1 front foot). */ D: number; k: number; v: number }
/** Three bigger ones, then calm. */
export const SET_PATTERN = [1, 0.94, 0.8, 0.5, 0.42, 0.5, 0.62] as const;
export const swellGap = (H: number) => Math.max(38, 9.5 * H);
/** The sea that belongs to a wave when nobody says otherwise. */
export function seaOf(spec: WaveSpec, time: number, no = 0): Sea {
  const gap = swellGap(spec.H), c = waveSpeed(spec.H), each = (gap / c) * spec.peelSpeed;
  return { gap, no, lag: 0, first: each, each, run: c * time, clock: time, heights: Array.from({ length: 8 }, (_, i) => spec.H * SET_PATTERN[(((no + i + 1) % 7) + 7) % 7]) };
}
const step3 = (a: number, b: number, v: number) => { const q = clamp((v - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); };
const W96 = (2 * Math.PI) / 96;

/** Height and slope of the open sea at a place of the wave's frame. 0 inside the wave itself (-5 H < x < 5.4 H): there waveAt counts. */
export function swellAt(x: number, z: number, time: number, spec: WaveSpec, sea: Sea = seaOf(spec, time), out: SwellPoint = { y: 0, sx: 0, sz: 0, D: 0, k: 0, v: 0 }): SwellPoint {
  const { H, dir } = spec, way = dir * z - spec.peelSpeed * time, k = Math.floor(-x / sea.gap + 0.5), n = sea.no + k, q = k + sea.lag;
  out.k = k; out.y = out.sx = out.sz = out.v = 0; out.D = way / H;
  if (k !== 0) {
    const own = k > 0 ? sea.heights[(k - 1) % 8] : H, D = (way + (k > 0 ? sea.first + (k - 1) * sea.each : k * sea.each)) / own;
    // far ones are bent and uneven along their crest; they straighten as they come in
    const free = k > 0 ? step3(1, 3.5, q) : 0, a1 = z * W96 + n * 2.4, a2 = z * W96 * 2 + n * 4.1;
    const bend = free * (3.2 * Math.sin(a1) + 1.1 * Math.sin(a2)), bendZ = free * W96 * (3.2 * Math.cos(a1) + 2.2 * Math.cos(a2));
    const part = 1 - free * (0.22 - 0.22 * Math.sin(a1 * 2 + 1.3)), partZ = free * 0.44 * W96 * Math.cos(a1 * 2 + 1.3);
    const steep = step3(5, 0.6, D), u = (x + k * sea.gap + bend) / own - 0.05, wide = u < 0 ? 3.9 : 3.2 - 1.1 * steep, v = u / wide, e = Math.max(0, 1 - v * v);
    const far = 1 - step3(400, 1100, -x), low = k > 0 ? 1 : 0.16 /* a broken one runs on as a low roll */, top = 0.94 * own * crestHeight(D, spec.tunnelLen) * far * low, bell = e * e * e, slope = (-6 * v * e * e) / (wide * own);
    out.D = D; out.v = clamp(v, -1, 1); out.y = top * part * bell; out.sx = top * part * slope;
    out.sz = 0.94 * far * low * crestHeightSlope(D, spec.tunnelLen) * dir * part * bell + top * (partZ * bell + part * slope * bendZ);
    const s5 = clamp((5 - D) / 4.4, 0, 1); if (u > 0) out.sz += (top * part * 6 * v * v * e * e * 1.1 * 6 * s5 * (1 - s5) * dir) / (4.4 * own * wide); // it steepens along the crest
  }
  // chop: short, low, with the wind, over the ground (not with the wave)
  const w = step3(5.4, 7, Math.abs(x) / H) * (1 - step3(120, 260, Math.abs(x))), t = sea.clock % 3600, X = x + sea.run;
  const c1 = X * W96 * 7 + z * W96 * 3 - t * 2.2, c2 = X * W96 * 4 - z * W96 * 6 - t * 2.1, c3 = X * W96 * 11 + z * W96 * 9 - t * 3, c4 = X * W96 * 15 - z * W96 * 13 - t * 3.6;
  const h = 0.06 * Math.sin(c1) + 0.05 * Math.sin(c2) + 0.045 * Math.sin(c3) + 0.03 * Math.sin(c4), g = clamp((Math.abs(x) / H - 5.4) / 1.6, 0, 1);
  out.y += w * h;
  out.sx += w * W96 * (0.42 * Math.cos(c1) + 0.2 * Math.cos(c2) + 0.495 * Math.cos(c3) + 0.45 * Math.cos(c4)) + (h * 3.75 * g * (1 - g) * Math.sign(x)) / H;
  out.sz += w * W96 * (0.18 * Math.cos(c1) - 0.3 * Math.cos(c2) + 0.405 * Math.cos(c3) - 0.39 * Math.cos(c4));
  return out;
}

/**
 * swellAt for the vertex shader (after WAVE_GLSL). uSea = gap, no, lag, run; uSeaD = first, each, clock (wrapped at 3600); uSet = heights.
 * `way` = dir z - peelSpeed time. Fills swY, swX, swZ (height, slopes), swD, swV, swK. `near` = 1 within 25 m of the lens (there it is swellAt to the centimetre), 0 from 45 m on: the shortest chop would fall between the far corners of the mesh. Written in plain floats: tests/surf-wave.cjs runs this text.
 */
export const SWELL_GLSL = /* glsl */ `
uniform vec4 uSea; uniform vec3 uSeaD; uniform float uSet[8];
float swY, swX, swZ, swD, swV, swK;
void swellAt(float x, float z, float way, float H, float L, float dir, float near){
  float W = 0.06544984694978735, k = floor(-x / uSea.x + 0.5), n = uSea.y + k, q = k + uSea.z;
  swK = k; swY = 0.0; swX = 0.0; swZ = 0.0; swV = 0.0; swD = way / H;
  if (k != 0.0) {
    float own = H, lead = k * uSeaD.y;
    if (k > 0.0) { own = uSet[int(mod(k - 1.0, 8.0) + 0.5)]; lead = uSeaD.x + (k - 1.0) * uSeaD.y; }
    float D = (way + lead) / own, free = k > 0.0 ? smoothstep(1.0, 3.5, q) : 0.0, a1 = z * W + n * 2.4, a2 = z * W * 2.0 + n * 4.1;
    float bend = free * (3.2 * sin(a1) + 1.1 * sin(a2)), bendZ = free * W * (3.2 * cos(a1) + 2.2 * cos(a2));
    float part = 1.0 - free * (0.22 - 0.22 * sin(a1 * 2.0 + 1.3)), partZ = free * 0.44 * W * cos(a1 * 2.0 + 1.3);
    float steep = 1.0 - smoothstep(0.6, 5.0, D), u = (x + k * uSea.x + bend) / own - 0.05, wide = u < 0.0 ? 3.9 : 3.2 - 1.1 * steep, v = u / wide, e = max(0.0, 1.0 - v * v);
    float far = 1.0 - smoothstep(400.0, 1100.0, -x), low = k > 0.0 ? 1.0 : 0.16, top = 0.94 * own * waveCrest(D, L) * far * low, bell = e * e * e, slope = -6.0 * v * e * e / (wide * own);
    swD = D; swV = clamp(v, -1.0, 1.0); swY = top * part * bell; swX = top * part * slope;
    swZ = 0.94 * far * low * waveCrestSlope(D, L) * dir * part * bell + top * (partZ * bell + part * slope * bendZ);
    float s5 = clamp((5.0 - D) / 4.4, 0.0, 1.0); if (u > 0.0) swZ += top * part * 6.0 * v * v * e * e * 1.1 * 6.0 * s5 * (1.0 - s5) * dir / (4.4 * own * wide);
  }
  float w = smoothstep(5.4, 7.0, abs(x) / H) * (1.0 - smoothstep(120.0, 260.0, abs(x))), t = uSeaD.z, X = x + uSea.w;
  float c1 = X * W * 7.0 + z * W * 3.0 - t * 2.2, c2 = X * W * 4.0 - z * W * 6.0 - t * 2.1, c3 = X * W * 11.0 + z * W * 9.0 - t * 3.0, c4 = X * W * 15.0 - z * W * 13.0 - t * 3.6;
  float h = 0.06 * sin(c1) + 0.05 * sin(c2) + near * (0.045 * sin(c3) + 0.03 * sin(c4)), g = clamp((abs(x) / H - 5.4) / 1.6, 0.0, 1.0);
  swY += w * h;
  swX += w * W * (0.42 * cos(c1) + 0.2 * cos(c2) + near * (0.495 * cos(c3) + 0.45 * cos(c4))) + h * 3.75 * g * (1.0 - g) * sign(x) / H;
  swZ += w * W * (0.18 * cos(c1) - 0.3 * cos(c2) + near * (0.405 * cos(c3) - 0.39 * cos(c4)));
}
`;

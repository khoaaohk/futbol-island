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

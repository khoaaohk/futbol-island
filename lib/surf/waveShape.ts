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

/* ------------------------------------------------------------------------------------------------------------------------------------
 * THE FORM: no wave is even. On top of the five curves lie travelling lumps: the crest is higher here and lower there, the lip falls earlier or later, the tunnel breathes
 * wider and narrower, the wall has bumps. One wave stands in the world, so its form is ONE thing shared by everybody (drawing, board, hand, lens): the world sets it once a
 * frame with setWaveForm, everything else only asks waveAt, sideView, stageOf, crestHeight and their GLSL twins. Without a world it rests as at time 0.
 */
export interface WaveForm {
  /** six times four numbers, the shader's uForm: [0] crest, long lumps (per D, phase, share, how much is missing far ahead) [1] crest, short lumps, w = how far this wave has run out and sunk (0..0.94, written by whoever rides: rideSim.ts) [2] lip earlier / later, w = how much of its steepness and foam a wave that was a swell a moment ago still has to grow (1 to 0, rideSim.ts) [3] tunnel width; w = height of the bumps in H [4], [5] two bumps (along D, along t, phase) */
  u: Float32Array;
}
const shared = globalThis as unknown as { __surfForm?: WaveForm };
/** Shared by every copy of this file on the page (tests load several). */
export const waveForm: WaveForm = (shared.__surfForm ??= { u: new Float32Array(24) });
/** Four characters: share of the long and short lumps, how unevenly the lip falls (D), breath of the tunnel, bumps on the wall (m), length of the long lumps (m). */
const CHARACTERS = [
  { long: 0.04, short: 0.03, lip: 0.17, breath: 0.05, bump: 0.12, span: 25 }, // the usual one
  { long: 0.03, short: 0.022, lip: 0.1, breath: 0.03, bump: 0.08, span: 30 }, // a long clean wall
  { long: 0.055, short: 0.025, lip: 0.2, breath: 0.06, bump: 0.12, span: 24 }, // two peaks
  { long: 0.042, short: 0.03, lip: 0.2, breath: 0.075, bump: 0.16, span: 24 }, // steep, restless
] as const;
/** `no` = number of the wave (its own look), clock = seconds that never jump, lag = 1 right after a change of wave: far ahead its lumps then only grow in (0 = all there). */
export function setWaveForm(H: number, no = 0, clock = 0, lag = 0): void {
  const r = (n: number) => { const v = Math.sin(no * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }, T = 2 * Math.PI, u = waveForm.u, c = CHARACTERS[((no % 4) + 4) % 4];
  const per = (m: number) => (T * H) / m, turn = (n: number, speed: number) => (((r(n) + clock * speed) % 1) + 1) % 1 * T;
  const k3 = per(13 + 5 * r(9)), there = 1 - lag * lag * (3 - 2 * lag)/* right after the change none of them: it was an even swell, and its crest stepped up and down by a hand in one picture */, big = Math.max(1, Math.sqrt(H / 5.8)); // on a giant they are longer and lower: who waits in front of it is thrown about enough
  // the lumps come towards the rider at about a third of the speed of the breaking point: high and low places are ridden through
  u.set([per(c.span * big), turn(1, 0.105), c.long / big * there, Math.max(0.35, lag), per((11 + 3 * r(8)) * big), turn(2, 0.2), c.short / big * there, u[7], k3, turn(3, 0.16), Math.min(c.lip, 0.4 / k3), u[11], per(19), turn(4, 0.09), c.breath, c.bump / H,
    per(7.3), 9, turn(5, 0.35), 0, per(4.4), -17, turn(6, 0.52), 0]);
}
if (!waveForm.u[0]) setWaveForm(9); // at rest: the form of the biggest wave, where the lens has least room
const wave3 = [0, 0];
/** Smooth 0..1 and its slope. */
const soft = (a: number, b: number, v: number, o: number[]) => { const q = clamp((v - a) / (b - a), 0, 1); o[0] = q * q * (3 - 2 * q); o[1] = (6 * q * (1 - q)) / (b - a); return o; };
/** The D the stage is read at: a little ahead or behind. Only where the lip is about to fall or has fallen: who waits in front of the wall is lifted calmly. */
const lipD = (D: number) => { const u = waveForm.u; if (D >= 2.4) return D; soft(0.9, 2.4, D, wave3); return D + (1 - wave3[0]) * u[10] * Math.sin(u[8] * D + u[9]); };
const lipSlope = (D: number) => { const u = waveForm.u, a = u[8] * D + u[9]; if (D >= 2.4) return 1; soft(0.9, 2.4, D, wave3); return 1 + u[10] * ((1 - wave3[0]) * u[8] * Math.cos(a) - wave3[1] * Math.sin(a)); };
/** Sideways: the breath of the tunnel and the bumps. Adds to P = [x, y, dx/dt, dy/dt] and gives dx/dD (over what the stage does). */
function bendSide(D: number, t: number, L: number, P: number[]): number {
  const u = waveForm.u, x = P[0], ax = Math.abs(x), o = wave3;
  soft(-0.8, 0.6, -D, o); const i0 = o[0], i1 = -o[1]; soft(L + 1, L + 3, -D, o); const in_ = i0 * (1 - o[0]), inD = i1 * (1 - o[0]) + i0 * o[1];
  soft(2, 4.5, ax, o); const f = x * (1 - o[0]), fx = 1 - o[0] - ax * o[1], sn = Math.sin(u[12] * D + u[13]), cs = Math.cos(u[12] * D + u[13]), q = u[14] * in_ * sn, qD = u[14] * (inD * sn + in_ * u[12] * cs);
  soft(4, 9, D, o); const v0 = 1 - o[0], v1 = -o[1]; soft(L + 0.7, L + 2.2, -D, o); const v = v0 * (1 - o[0]), vD = v1 * (1 - o[0]) + v0 * o[1];
  soft(0.58, 0.68, t, o); const w0 = o[0], w1 = o[1]; soft(0.84, 0.92, t, o); const w = w0 * (1 - o[0]), wt = w1 * (1 - o[0]) - w0 * o[1];
  const a = u[16] * D + u[17] * t + u[18], b = u[20] * D + u[21] * t + u[22], B = u[15] * (0.62 * Math.sin(a) + 0.38 * Math.sin(b)), BD = u[15] * (0.62 * u[16] * Math.cos(a) + 0.38 * u[20] * Math.cos(b)), Bt = u[15] * (0.62 * u[17] * Math.cos(a) + 0.38 * u[21] * Math.cos(b));
  P[0] = x + q * f + v * w * B; P[2] = P[2] * (1 + q * fx) + v * (wt * B + w * Bt); P[4] = 1 + q * fx;
  return qD * f + w * (vD * B + v * BD);
}

/** Stage from D (2.4): straight lines between fixed places; the open tunnel is `tunnelLen` long. */
export function stageOf(D: number, tunnelLen: number): number { return (1 - waveForm.u[11]) * grownStage(D, tunnelLen); }
function grownStage(D: number, tunnelLen: number): number {
  const e = 1.7 + tunnelLen; D = lipD(D);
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
  const e = 1.7 + tunnelLen, k = lipSlope(D) * (1 - waveForm.u[11]); D = lipD(D);
  if (D >= 5) return 0;
  if (D >= 0.6) return -k / 4.4;
  if (D >= -0.5) return -k / 1.1;
  if (D >= -1.7) return -k / 1.2;
  if (D >= -e) return (-0.05 * k) / tunnelLen;
  if (D >= -e - 2) return -0.475 * k;
  return 0;
}

/** The D at which a stage is reached (inverse of stageOf). */
export function dOfStage(b: number, tunnelLen: number): number {
  const e = 1.7 + tunnelLen, E = b <= 0 ? 5 : b <= 1 ? 5 - 4.4 * b : b <= 2 ? 0.6 - 1.1 * (b - 1) : b <= 3 ? -0.5 - 1.2 * (b - 2) : b <= 3.05 ? -1.7 - (tunnelLen * (b - 3)) / 0.05 : -e - (2 * (Math.min(b, 4) - 3.05)) / 0.95;
  let D = E; for (let i = 0; i < 6; i++) D -= (lipD(D) - E) / lipSlope(D); return D;
}

/**
 * Height along the crest: about 1 wherever anyone rides, a few percent higher and lower in the lumps of the form.
 * Far ahead the swell gets lower, far behind the foam roll sinks away: the wave has two ends you can see.
 */
export function crestHeight(D: number, tunnelLen: number): number { return crestEnds(D, tunnelLen) * lumps(D) * (1 - waveForm.u[7]); }
const crestHeightSlope = (D: number, tunnelLen: number) => (crestEndsSlope(D, tunnelLen) * lumps(D) + crestEnds(D, tunnelLen) * lumpsSlope(D)) * (1 - waveForm.u[7]);
const lumps = (D: number) => { const u = waveForm.u; soft(4, 9, D, wave3); return 1 + (1 - u[3] * wave3[0]) * (u[2] * Math.sin(u[0] * D + u[1]) + u[6] * Math.sin(u[4] * D + u[5])); };
const lumpsSlope = (D: number) => { const u = waveForm.u, a = u[0] * D + u[1], b = u[4] * D + u[5]; soft(4, 9, D, wave3); return (1 - u[3] * wave3[0]) * (u[2] * u[0] * Math.cos(a) + u[6] * u[4] * Math.cos(b)) - u[3] * wave3[1] * (u[2] * Math.sin(a) + u[6] * Math.sin(b)); };
/** The two ends of the wave, without lumps: also the height of every other swell of the sea. */
function crestEnds(D: number, tunnelLen: number): number {
  const a = clamp((D - 6) / 16, 0, 1), c = clamp((-4.7 - tunnelLen - D) / 14, 0, 1);
  return 1 - 0.55 * a * a * (3 - 2 * a) - 0.8 * c * c * (3 - 2 * c);
}
function crestEndsSlope(D: number, tunnelLen: number): number {
  const a = clamp((D - 6) / 16, 0, 1), c = clamp((-4.7 - tunnelLen - D) / 14, 0, 1);
  return (-0.55 * 6 * a * (1 - a)) / 16 + (0.8 * 6 * c * (1 - c)) / 14;
}

/** World z of the breaking point. */
export const peelZ = (time: number, spec: WaveSpec) => spec.dir * spec.peelSpeed * time;
export const dOfZ = (z: number, time: number, spec: WaveSpec) => (spec.dir * z - spec.peelSpeed * time) / spec.H;
export const zOfD = (D: number, time: number, spec: WaveSpec) => spec.dir * (D * spec.H + spec.peelSpeed * time);

const A = [0, 0, 0, 0], B = [0, 0, 0, 0], BENT = [0, 0, 0, 0, 1];

/** Side view at D, in units of H: x, y, dx/dt, dy/dt. Exact curve, no table steps. */
export function sideView(D: number, t: number, spec: WaveSpec, out: number[] = [0, 0, 0, 0]): number[] {
  const C = waveTable(spec.hollow).controls, b = stageOf(D, spec.tunnelLen);
  const i = Math.min(3, Math.floor(b)), f = b - i, g = f * f * (3 - 2 * f), high = crestHeight(D, spec.tunnelLen);
  evalCurve(C[i], t, A); evalCurve(C[i + 1], t, B);
  out[0] = mix(A[0], B[0], g); out[1] = mix(A[1], B[1], g) * high;
  out[2] = mix(A[2], B[2], g); out[3] = mix(A[3], B[3], g) * high;
  BENT[0] = out[0]; BENT[2] = out[2]; bendSide(D, t, spec.tunnelLen, BENT); out[0] = BENT[0]; out[2] = BENT[2];
  return out;
}

const v3 = (): Vec3Like => ({ x: 0, y: 0, z: 0 });
export const wavePoint = (): WavePoint => ({ pos: v3(), tangent: v3(), normal: v3(), along: v3(), stage: 0, D: 0, t: 0 });

/** Everything about the water at (D, t). Pass `out` to stay free of garbage. */
export function waveAt(D: number, t: number, time: number, spec: WaveSpec, out: WavePoint = wavePoint()): WavePoint {
  const { H, tunnelLen, dir } = spec, C = waveTable(spec.hollow).controls;
  const b = stageOf(D, tunnelLen), i = Math.min(3, Math.floor(b)), f = b - i, g = f * f * (3 - 2 * f);
  evalCurve(C[i], t, A); evalCurve(C[i + 1], t, B);
  const high = crestHeight(D, tunnelLen), y = mix(A[1], B[1], g);
  BENT[0] = mix(A[0], B[0], g); BENT[2] = mix(A[2], B[2], g); const xD = bendSide(D, t, tunnelLen, BENT), x = BENT[0];
  const tx = BENT[2], ty = mix(A[3], B[3], g) * high;
  const dg = 6 * f * (1 - f) * stageSlope(D, tunnelLen) * dir; // d blend / d(z / H)
  const zx = (B[0] - A[0]) * dg * BENT[4] + xD * dir, zy = (B[1] - A[1]) * dg * high + y * crestHeightSlope(D, tunnelLen) * dir;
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
 * `uniform sampler2D uWaveArc` (97 x 5, R float, nearest), uWave = (H, tunnelLen, dir, peel z times dir), uForm = waveForm.u (6 vec4; left at 0 the wave is even).
 */
export const WAVE_GLSL = /* glsl */ `
uniform vec4 uForm[6];
float waveSoft(float q){ return q * q * (3.0 - 2.0 * q); }
float waveLipD(float D){ return D + (1.0 - waveSoft(clamp((D - 0.9) / 1.5, 0.0, 1.0))) * uForm[2].z * sin(uForm[2].x * D + uForm[2].y); }
float waveGrown(float D, float L){
  float e = 1.7 + L; D = waveLipD(D);
  if (D >= 5.0) return 0.0;
  if (D >= 0.6) return (5.0 - D) / 4.4;
  if (D >= -0.5) return 1.0 + (0.6 - D) / 1.1;
  if (D >= -1.7) return 2.0 + (-0.5 - D) / 1.2;
  if (D >= -e) return 3.0 + 0.05 * (-1.7 - D) / L;
  if (D >= -e - 2.0) return 3.05 + 0.95 * (-e - D) / 2.0;
  return 4.0;
}
float waveStage(float D, float L){ return (1.0 - uForm[2].w) * waveGrown(D, L); }
float waveStageSlope(float D, float L){
  float e = 1.7 + L, q = clamp((D - 0.9) / 1.5, 0.0, 1.0), a = uForm[2].x * D + uForm[2].y, k = 1.0 + uForm[2].z * ((1.0 - waveSoft(q)) * uForm[2].x * cos(a) - 4.0 * q * (1.0 - q) * sin(a)); D = waveLipD(D); k *= 1.0 - uForm[2].w;
  if (D >= 5.0) return 0.0;
  if (D >= 0.6) return -k / 4.4;
  if (D >= -0.5) return -k / 1.1;
  if (D >= -1.7) return -k / 1.2;
  if (D >= -e) return -0.05 * k / L;
  if (D >= -e - 2.0) return -0.475 * k;
  return 0.0;
}
float waveEnds(float D, float L){
  float a = clamp((D - 6.0) / 16.0, 0.0, 1.0);
  float c = clamp((-4.7 - L - D) / 14.0, 0.0, 1.0);
  return 1.0 - 0.55 * a * a * (3.0 - 2.0 * a) - 0.8 * c * c * (3.0 - 2.0 * c);
}
float waveEndsSlope(float D, float L){
  float a = clamp((D - 6.0) / 16.0, 0.0, 1.0);
  float c = clamp((-4.7 - L - D) / 14.0, 0.0, 1.0);
  return -0.55 * 6.0 * a * (1.0 - a) / 16.0 + 0.8 * 6.0 * c * (1.0 - c) / 14.0;
}
float waveCrest(float D, float L){
  float q = waveSoft(clamp((D - 4.0) / 5.0, 0.0, 1.0));
  return (1.0 - uForm[1].w) * waveEnds(D, L) * (1.0 + (1.0 - uForm[0].w * q) * (uForm[0].z * sin(uForm[0].x * D + uForm[0].y) + uForm[1].z * sin(uForm[1].x * D + uForm[1].y)));
}
float waveCrestSlope(float D, float L){
  float r = clamp((D - 4.0) / 5.0, 0.0, 1.0), a = uForm[0].x * D + uForm[0].y, b = uForm[1].x * D + uForm[1].y, h = uForm[0].z * sin(a) + uForm[1].z * sin(b), m = 1.0 - uForm[0].w * waveSoft(r);
  return (1.0 - uForm[1].w) * (waveEndsSlope(D, L) * (1.0 + m * h) + waveEnds(D, L) * (m * (uForm[0].z * uForm[0].x * cos(a) + uForm[1].z * uForm[1].x * cos(b)) - uForm[0].w * 1.2 * r * (1.0 - r) * h));
}
`;
/** bendSide for the vertex shader (after WAVE_GLSL): x and dx/dt are changed, the answer is (dx/dD to add, factor for the stage's own dx/dD). */
export const WAVE_BEND_GLSL = /* glsl */ `
vec2 waveSmooth(float a, float b, float v){ float q = clamp((v - a) / (b - a), 0.0, 1.0); return vec2(q * q * (3.0 - 2.0 * q), 6.0 * q * (1.0 - q) / (b - a)); }
vec2 waveBend(float D, float t, float L, inout float x, inout float xt){
  vec2 i = waveSmooth(-0.8, 0.6, -D), o = waveSmooth(L + 1.0, L + 3.0, -D), k = waveSmooth(2.0, 4.5, abs(x));
  float in_ = i.x * (1.0 - o.x), inD = -i.y * (1.0 - o.x) + i.x * o.y, f = x * (1.0 - k.x), fx = 1.0 - k.x - abs(x) * k.y;
  float sn = sin(uForm[3].x * D + uForm[3].y), cs = cos(uForm[3].x * D + uForm[3].y), q = uForm[3].z * in_ * sn, qD = uForm[3].z * (inD * sn + in_ * uForm[3].x * cs);
  i = waveSmooth(4.0, 9.0, D); o = waveSmooth(L + 0.7, L + 2.2, -D); float v = (1.0 - i.x) * (1.0 - o.x), vD = -i.y * (1.0 - o.x) + (1.0 - i.x) * o.y;
  i = waveSmooth(0.58, 0.68, t); o = waveSmooth(0.84, 0.92, t); float w = i.x * (1.0 - o.x), wt = i.y * (1.0 - o.x) - i.x * o.y;
  float a = uForm[4].x * D + uForm[4].y * t + uForm[4].z, b = uForm[5].x * D + uForm[5].y * t + uForm[5].z, A = uForm[3].w, B = A * (0.62 * sin(a) + 0.38 * sin(b)), BD = A * (0.62 * uForm[4].x * cos(a) + 0.38 * uForm[5].x * cos(b)), Bt = A * (0.62 * uForm[4].y * cos(a) + 0.38 * uForm[5].y * cos(b));
  x += q * f + v * w * B; xt = xt * (1.0 + q * fx) + v * (wt * B + w * Bt);
  return vec2(qD * f + w * (vD * B + v * BD), 1.0 + q * fx);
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
  /** H of the wave before this one, which runs on in front (left out: like this one). */
  was?: number;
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
/** Where the crest of a swell stands, in H from its place: the crest of the wave at stage 0; .05 far out. */
const SWELL_AT = -0.024;
/** A swell's side view: height = exp(-q^2 (a + b q)), q in H from its crest: a, b behind it, a, b before it; and where its feet are counted, behind and before (there it is .01 high). */
const SWELL_CURVE = [0.2801, -0.0029, 0.2715, 0.0218], SWELL_FEET = [4.1, 3.75];
const W96 = (2 * Math.PI) / 96, C0 = [1, 0], C1 = [1, 0], C2 = [1, 0];

/** Height and slope of the open sea at a place of the wave's frame. 0 inside the wave itself (-5 H < x < 5.4 H): there waveAt counts. */
export function swellAt(x: number, z: number, time: number, spec: WaveSpec, sea: Sea = seaOf(spec, time), out: SwellPoint = { y: 0, sx: 0, sz: 0, D: 0, k: 0, v: 0 }): SwellPoint {
  const { H, dir } = spec, way = dir * z - spec.peelSpeed * time, k = Math.floor(-x / sea.gap + 0.5), n = sea.no + k, q = k + sea.lag;
  out.k = k; out.y = out.sx = out.sz = out.v = 0; out.D = way / H;
  if (k !== 0) {
    const own = k > 0 ? sea.heights[(k - 1) % 8] : sea.was ?? H, D = (way + (k > 0 ? sea.first + (k - 1) * sea.each : k * sea.each)) / own;
    // far ones are bent and uneven along their crest; they straighten as they come in
    const free = k > 0 ? step3(1, 3.5, q) : 0, a1 = z * W96 + n * 2.4, a2 = z * W96 * 2 + n * 4.1;
    const bend = free * (3.2 * Math.sin(a1) + 1.1 * Math.sin(a2)), bendZ = free * W96 * (3.2 * Math.cos(a1) + 2.2 * Math.cos(a2));
    const part = 1 - free * (0.22 - 0.22 * Math.sin(a1 * 2 + 1.3)), partZ = free * 0.44 * W96 * Math.cos(a1 * 2 + 1.3);
    const u = (x + k * sea.gap + bend) / own - SWELL_AT - (0.05 - SWELL_AT) * free, back = u < 0, s5 = clamp((4.8 - D) / 4.2, 0, 1), thin = back ? 1 : 1 - 0.8 * s5 * s5 * (3 - 2 * s5)/* it steepens towards the break */, q0 = Math.abs(u) / thin, end = clamp((q0 - (back ? 3.5 : 3.9)) / 0.6, 0, 1), left = 1 - end * end * (3 - 2 * end)/* 4.1 H behind its crest and 4.5 H before it it is over */;
    // THE WAVE'S OWN PROFILE before it steepens (stage 0 of its curves), to .004 H: a swell that becomes the wave does not change its shape in that picture (it did by .075 H, 20 cm at its foot: 6 points of a phone's picture, Dec 27 2026)
    const A = back ? SWELL_CURVE[0] : SWELL_CURVE[2], B = back ? SWELL_CURVE[1] : SWELL_CURVE[3], body = Math.exp(-q0 * q0 * (A + B * q0)), bell = body * left, fall = body * (left * q0 * (2 * A + 3 * B * q0) + 10 * end * (1 - end));
    const sixth = clamp((sea.lag - x / sea.gap - 5) / 1.5, 0, 1), six = 1 - sixth * sixth * (3 - 2 * sixth)/* the sea net has rows for six swells (surfWave.ts); a new one rises there by and by */, far = (1 - step3(400, 1100, sea.lag * sea.gap - x)) * six;
    const low = k > 0 ? 1 : 0.06 /* a broken one runs on as a low roll */, high = 0.979 - 0.039 * free /* as it comes in its crest stands exactly where the wave will have it */, top = high * own * crestEnds(D, spec.tunnelLen) * far * low, slope = ((back ? 1 : -1) * fall) / (thin * own);
    out.D = D; out.v = clamp(back ? u / SWELL_FEET[0] : q0 / SWELL_FEET[1], -1, 1); out.y = top * part * bell; out.sx = top * part * slope + (six > 0 ? (out.y / six) * 4 * sixth * (1 - sixth) / sea.gap : 0);
    out.sz = high * far * low * crestEndsSlope(D, spec.tunnelLen) * dir * part * bell + top * (partZ * bell + part * slope * bendZ);
    if (!back) out.sz += (top * part * fall * q0 * 0.8 * 6 * s5 * (1 - s5) * dir) / (4.2 * own * thin); // it steepens along the crest
  }
  // chop: short, low, with the wind, over the ground (not with the wave)
  // and not on a wave: this one, the one before it while its chop comes back, and the next one while its own goes. Nothing of it changes in the picture in which the wave changes
  const at = (s: number, own: number, much: number, o: number[]) => { const q = clamp((Math.abs(s) / own - 5.4) / 1.6, 0, 1); o[0] = 1 - much * (1 - q * q * (3 - 2 * q)); o[1] = (much * 3.75 * q * (1 - q) * Math.sign(s)) / own; };
  at(x, H, 1, C0); at(x + sea.gap, sea.heights[0], 1 - sea.lag, C1); at(x - sea.gap, sea.was ?? H, sea.lag, C2);
  const w = C0[0] * C1[0] * C2[0] * (1 - step3(120, 260, Math.abs(x - sea.lag * sea.gap))), t = sea.clock % 3600, X = x + sea.run;
  const c1 = X * W96 * 5 + z * W96 * 2 - t * 1.86, c2 = X * W96 * 2 - z * W96 * 3 - t * 1.52, c3 = X * W96 * 11 + z * W96 * 9 - t * 3, c4 = X * W96 * 15 - z * W96 * 13 - t * 3.6;
  const h = 0.09 * Math.sin(c1) + 0.1 * Math.sin(c2) + 0.03 * Math.sin(c3) + 0.02 * Math.sin(c4);
  out.y += w * h;
  out.sx += w * W96 * (0.45 * Math.cos(c1) + 0.2 * Math.cos(c2) + 0.33 * Math.cos(c3) + 0.3 * Math.cos(c4)) + h * (C0[1] * C1[0] * C2[0] + C0[0] * (C1[1] * C2[0] + C1[0] * C2[1]));
  out.sz += w * W96 * (0.18 * Math.cos(c1) - 0.3 * Math.cos(c2) + 0.27 * Math.cos(c3) - 0.26 * Math.cos(c4));
  return out;
}

/**
 * swellAt for the vertex shader (after WAVE_GLSL). uSea = gap, no, lag, run; uSeaD = first, each, clock (wrapped at 3600), was; uSet = heights.
 * `way` = dir z - peelSpeed time. Fills swY, swX, swZ (height, slopes), swD, swV, swK. `near` = 1 within 25 m of the lens (there it is swellAt to the centimetre), 0 from 45 m on: the shortest chop would fall between the far corners of the mesh. Written in plain floats: tests/surf-wave.cjs runs this text.
 */
export const SWELL_GLSL = /* glsl */ `
uniform vec4 uSea; uniform vec4 uSeaD; uniform float uSet[8];
#define swellPlace(free) (-0.024 + 0.074 * (free))
float swY, swX, swZ, swD, swV, swK;
void swellAt(float x, float z, float way, float H, float L, float dir, float near){
  float W = 0.06544984694978735, k = floor(-x / uSea.x + 0.5), n = uSea.y + k, q = k + uSea.z;
  swK = k; swY = 0.0; swX = 0.0; swZ = 0.0; swV = 0.0; swD = way / H;
  if (k != 0.0) {
    float own = uSeaD.w, lead = k * uSeaD.y;
    if (k > 0.0) { own = uSet[int(mod(k - 1.0, 8.0) + 0.5)]; lead = uSeaD.x + (k - 1.0) * uSeaD.y; }
    float D = (way + lead) / own, free = k > 0.0 ? smoothstep(1.0, 3.5, q) : 0.0, a1 = z * W + n * 2.4, a2 = z * W * 2.0 + n * 4.1;
    float bend = free * (3.2 * sin(a1) + 1.1 * sin(a2)), bendZ = free * W * (3.2 * cos(a1) + 2.2 * cos(a2));
    float part = 1.0 - free * (0.22 - 0.22 * sin(a1 * 2.0 + 1.3)), partZ = free * 0.44 * W * cos(a1 * 2.0 + 1.3);
    float u = (x + k * uSea.x + bend) / own - swellPlace(free), s5 = clamp((4.8 - D) / 4.2, 0.0, 1.0), thin = u < 0.0 ? 1.0 : 1.0 - 0.8 * s5 * s5 * (3.0 - 2.0 * s5), q0 = abs(u) / thin, end = clamp((q0 - (u < 0.0 ? 3.5 : 3.9)) / 0.6, 0.0, 1.0), left = 1.0 - end * end * (3.0 - 2.0 * end);
    float A = u < 0.0 ? 0.2801 : 0.2715, B = u < 0.0 ? -0.0029 : 0.0218, body = exp(-q0 * q0 * (A + B * q0)), bell = body * left, fall = body * (left * q0 * (2.0 * A + 3.0 * B * q0) + 10.0 * end * (1.0 - end));
    float sixth = clamp((uSea.z - x / uSea.x - 5.0) / 1.5, 0.0, 1.0), six = 1.0 - sixth * sixth * (3.0 - 2.0 * sixth), far = (1.0 - smoothstep(400.0, 1100.0, uSea.z * uSea.x - x)) * six;
    float low = k > 0.0 ? 1.0 : 0.06, high = 0.979 - 0.039 * free, top = high * own * waveEnds(D, L) * far * low, slope = (u < 0.0 ? 1.0 : -1.0) * fall / (thin * own);
    swD = D; swV = clamp(u < 0.0 ? u / 4.1 : q0 / 3.75, -1.0, 1.0); swY = top * part * bell; swX = top * part * slope + swY / max(six, 0.001) * 4.0 * sixth * (1.0 - sixth) / uSea.x;
    swZ = high * far * low * waveEndsSlope(D, L) * dir * part * bell + top * (partZ * bell + part * slope * bendZ);
    if (u >= 0.0) swZ += top * part * fall * q0 * 0.8 * 6.0 * s5 * (1.0 - s5) * dir / (4.2 * own * thin);
  }
  float s1 = x + uSea.x, s2 = x - uSea.x, g0 = clamp((abs(x) / H - 5.4) / 1.6, 0.0, 1.0), g1 = clamp((abs(s1) / uSet[0] - 5.4) / 1.6, 0.0, 1.0), g2 = clamp((abs(s2) / uSeaD.w - 5.4) / 1.6, 0.0, 1.0);
  float e0 = g0 * g0 * (3.0 - 2.0 * g0), e1 = 1.0 - (1.0 - uSea.z) * (1.0 - g1 * g1 * (3.0 - 2.0 * g1)), e2 = 1.0 - uSea.z * (1.0 - g2 * g2 * (3.0 - 2.0 * g2));
  float w = e0 * e1 * e2 * (1.0 - smoothstep(120.0, 260.0, abs(x - uSea.z * uSea.x))), t = uSeaD.z, X = x + uSea.w;
  float c1 = X * W * 5.0 + z * W * 2.0 - t * 1.86, c2 = X * W * 2.0 - z * W * 3.0 - t * 1.52, c3 = X * W * 11.0 + z * W * 9.0 - t * 3.0, c4 = X * W * 15.0 - z * W * 13.0 - t * 3.6;
  float h = 0.09 * sin(c1) + 0.1 * sin(c2) + near * (0.03 * sin(c3) + 0.02 * sin(c4));
  swY += w * h;
  swX += w * W * (0.45 * cos(c1) + 0.2 * cos(c2) + near * (0.33 * cos(c3) + 0.3 * cos(c4))) + h * 3.75 * (g0 * (1.0 - g0) * sign(x) / H * e1 * e2 + e0 * ((1.0 - uSea.z) * g1 * (1.0 - g1) * sign(s1) / uSet[0] * e2 + e1 * uSea.z * g2 * (1.0 - g2) * sign(s2) / uSeaD.w));
  swZ += w * W * (0.18 * cos(c1) - 0.3 * cos(c2) + near * (0.27 * cos(c3) - 0.26 * cos(c4)));
}
`;
/** For the rows of the sea net (surfWave.ts), after SWELL_GLSL: swell k at one place along the crest (z0 = z in 96ths of a turn, `way` as in swellAt): its H, the x of its crest, the x of its front foot. swellPlaces is the same for the CPU. */
export const SWELL_ROWS_GLSL = /* glsl */ `
float swellOwn(float k){ return uSet[int(mod(k - 1.0, 8.0) + 0.5)]; }
float swellTop(float k, float z0){ float n = uSea.y + k, free = smoothstep(1.0, 3.5, k + uSea.z); return -k * uSea.x - free * (3.2 * sin(z0 + n * 2.4) + 1.1 * sin(z0 * 2.0 + n * 4.1)) + swellPlace(free) * swellOwn(k); }
float swellFoot(float k, float z0, float way){ return swellTop(k, z0) + swellOwn(k) * 3.75 * (1.0 - 0.8 * (1.0 - smoothstep(0.6, 4.8, (way + uSeaD.x + (k - 1.0) * uSeaD.y) / swellOwn(k)))); }
`;
/** Crest, front foot and back foot of swell k at one place along the crest (metres in the wave's frame). */
export function swellPlaces(z: number, time: number, spec: WaveSpec, sea: Sea) {
  const own = (k: number) => sea.heights[(k - 1) % 8], a = z * W96, way = spec.dir * z - spec.peelSpeed * time;
  const crest = (k: number) => { const n = sea.no + k, free = step3(1, 3.5, k + sea.lag); return -k * sea.gap - free * (3.2 * Math.sin(a + n * 2.4) + 1.1 * Math.sin(a * 2 + n * 4.1)) + (SWELL_AT + (.05 - SWELL_AT) * free) * own(k); };
  return { crest, foot: (k: number) => crest(k) + own(k) * SWELL_FEET[1] * (1 - .8 * step3(4.8, .6, (way + sea.first + (k - 1) * sea.each) / own(k))), tail: (k: number) => crest(k) - SWELL_FEET[0] * own(k) };
}


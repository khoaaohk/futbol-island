// Pose v1.3 (Cap.Anim, Nov 27 2026; multiplayer smoothness overhaul, see .claude/worktrees/_recovery-nov20/mp-smooth/HANDOFF.md).
// A Cap.Anim client appends POSE_EXT_LEN integers to every C.Pose: [1, seq, ...PoseBody(8), ...PoseExt(9)] (length 19), and a Cap.Anim
// recipient gets them back in a 5th S.Live slot: [33, t, poses, balls, ext] with ext = flat [id, ...PoseExt] (stride LIVE_EXT_STRIDE)
// for the entries of `poses` that carry one. Everyone else (old relays, old clients) never sees a longer frame:
//  - a client sends the tail only after the relay offered Cap.Anim in S.CapsX (an old relay never sends S.CapsX);
//  - a relay sends S.Live with 5 slots only to members that answered C.Caps with Cap.Anim (an old client's parser wants exactly 4).
// The tail carries what the receiver cannot rebuild from speed / mode: a precise heading (16-bit), the flight pitch, the velocity (the
// interpolator's tangents), the sender's gait phase (so the friend's feet step on the sender's beat) and one action layer (kick /
// juggle / charge / wind-up / jump, with its normalized progress) so a kick starts and lands when it did on the sender's screen.
export const POSE_EXT_LEN = 9;
export const LIVE_EXT_STRIDE = 1 + POSE_EXT_LEN;
/** Slot index inside the tail. */
export const PX = { Yaw16: 0, Pitch: 1, Vx: 2, Vy: 3, Vz: 4, Gait: 5, Act: 6, ActT: 7, ActF: 8 } as const;
/** The action layer (PX.Act). ActT = the action's own 0..1 value * 255: Kick progress, Juggle phase (0..1 of a two-touch cycle),
 *  Charge / Windup amount, Jump progress. ActF bits: Kick/Juggle 1 = right foot, 2 = power kick; Jump bits 0..5 = height (dm). */
export const Act = { None: 0, Kick: 1, Juggle: 2, Charge: 3, Windup: 4, Jump: 5 } as const;
export type Act = (typeof Act)[keyof typeof Act];
export const ACT_MAX = 5;
/** Velocity in dm/s, each axis within +-VEL_MAX_DMS (40 m/s: faster than any mode's relay limit). Pitch in degrees. Gait 0..255 = one
 *  stride cycle (2 pi), -1 = no gait (riding, swimming, flying, still). */
export const VEL_MAX_DMS = 400;
export const PITCH_MAX_DEG = 90;
export type PoseExt = number[];

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);
const inR = (n: unknown, lo: number, hi: number): boolean => isInt(n) && n >= lo && n <= hi;

/** True when `v` (array-like, read from `o`) is a valid tail. Allocation-free. */
export function extOk(v: ArrayLike<unknown>, o = 0): boolean {
  if (v.length < o + POSE_EXT_LEN) return false;
  return inR(v[o], 0, 65535) && inR(v[o + 1], -PITCH_MAX_DEG, PITCH_MAX_DEG) && inR(v[o + 2], -VEL_MAX_DMS, VEL_MAX_DMS) &&
    inR(v[o + 3], -VEL_MAX_DMS, VEL_MAX_DMS) && inR(v[o + 4], -VEL_MAX_DMS, VEL_MAX_DMS) && inR(v[o + 5], -1, 255) &&
    inR(v[o + 6], 0, ACT_MAX) && inR(v[o + 7], 0, 255) && inR(v[o + 8], 0, 255);
}

const TAU = Math.PI * 2;
const q = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(Number.isFinite(v) ? v : 0)));

/** What the sender's frame knows (all optional but the heading). Units: radians, m/s, 0..1. */
export type LocalAnim = { yaw: number; pitch?: number; vx?: number; vy?: number; vz?: number;
  /** The rig's gait phase (radians, any winding) or NaN when the rig is not stepping. */
  gait?: number; act?: number; actT?: number; actF?: number };

/** Fills `out` (length POSE_EXT_LEN, reused) from a LocalAnim. Allocation-free. */
export function encodeExt(a: LocalAnim, out: PoseExt): PoseExt {
  out[0] = (Math.round(((a.yaw % TAU) + TAU) % TAU / TAU * 65536)) & 65535;
  out[1] = q(((a.pitch ?? 0) * 180) / Math.PI, -PITCH_MAX_DEG, PITCH_MAX_DEG);
  out[2] = q((a.vx ?? 0) * 10, -VEL_MAX_DMS, VEL_MAX_DMS);
  out[3] = q((a.vy ?? 0) * 10, -VEL_MAX_DMS, VEL_MAX_DMS);
  out[4] = q((a.vz ?? 0) * 10, -VEL_MAX_DMS, VEL_MAX_DMS);
  const g = a.gait;
  out[5] = g === undefined || !Number.isFinite(g) ? -1 : Math.floor((((g % TAU) + TAU) % TAU) / TAU * 256) & 255;
  const act = q(a.act ?? 0, 0, ACT_MAX);
  out[6] = act; out[7] = act ? q((a.actT ?? 0) * 255, 0, 255) : 0; out[8] = act ? q(a.actF ?? 0, 0, 255) : 0;
  return out;
}

/** Decoded tail (reused object). */
export type DecodedExt = { yaw: number; pitch: number; vx: number; vy: number; vz: number; gait: number; act: number; actT: number; actF: number };
export function decodeExt(v: ArrayLike<number>, o: number, out: DecodedExt): DecodedExt {
  out.yaw = (v[o] * TAU) / 65536; out.pitch = (v[o + 1] * Math.PI) / 180;
  out.vx = v[o + 2] / 10; out.vy = v[o + 3] / 10; out.vz = v[o + 4] / 10;
  out.gait = v[o + 5] < 0 ? -1 : ((v[o + 5] + 0.5) * TAU) / 256;
  out.act = v[o + 6]; out.actT = v[o + 7] / 255; out.actF = v[o + 8];
  return out;
}

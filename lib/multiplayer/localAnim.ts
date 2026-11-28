// Pose v1.3 (Nov 27 2026): what the LOCAL player's rig is doing this frame, for the pose tail (multiplayer/protocol/anim.ts).
// Town passes the motion object it hands to player.update through noteLocalMotion (no copy, no allocation); the party runtime reads it
// back once per pose send with localAnimOf. Only the few layers a friend's rig can replay are mapped: the gait phase and one action
// (kick, keep-up, charge, wind-up, jump). Everything else (rides, swimming, emotes) the receiver already rebuilds from the mode / emote.
import { Act, type LocalAnim } from '../../multiplayer/protocol';
import type { PlayerMotion } from '../graphics/player';

let last: PlayerMotion | undefined;
/** Town: wrap the motion passed to player.update (returns it unchanged). */
export function noteLocalMotion<M extends PlayerMotion | undefined>(m: M): M { last = m; return m; }

const out: LocalAnim = { yaw: 0, pitch: 0, vx: 0, vy: 0, vz: 0, gait: NaN, act: 0, actT: 0, actF: 0 };
const c01 = (v: number) => (v > 0 ? (v < 1 ? v : 1) : 0);

/** The action layer of a motion (exported for tests). */
export function actionOf(m: PlayerMotion | undefined, o: { act?: number; actT?: number; actF?: number }): void {
  o.act = Act.None; o.actT = 0; o.actF = 0;
  if (!m) return;
  const side = (m.kickSide ?? -1) > 0 ? 1 : 0;
  if (m.kick !== undefined && m.kick > 0) { o.act = Act.Kick; o.actT = c01(m.kick); o.actF = side | (m.powerKick ? 2 : 0); }
  else if (m.juggle !== undefined) { o.act = Act.Juggle; o.actT = c01(((m.juggle % 1) + 1) % 1); o.actF = side; }
  else if (m.shotCharge !== undefined) { o.act = Act.Charge; o.actT = c01(m.shotCharge); o.actF = side; }
  else if (m.windup !== undefined && m.windup > 0) { o.act = Act.Windup; o.actT = c01(m.windup); o.actF = side; }
  else if (m.jump) { o.act = Act.Jump; o.actT = c01(m.jump.progress); o.actF = Math.max(0, Math.min(63, Math.round(m.jump.height * 10))); }
}

/** The tail's inputs for the local player now: heading (rad), flight pitch (rad), velocity (m/s), the rig's gait phase (NaN when the
 *  rig is not stepping: riding, swimming, flying, still) and the action layer. Reused object. */
export function localAnimOf(yaw: number, pitch: number, vx: number, vy: number, vz: number, gaitPhase: number | undefined, onFoot: boolean): LocalAnim {
  out.yaw = yaw; out.pitch = pitch; out.vx = vx; out.vy = vy; out.vz = vz;
  const travel = last?.travelMode;
  out.gait = onFoot && gaitPhase !== undefined && (!travel || travel === 'walk') && !last?.swim && !last?.flight && Math.hypot(vx, vz) > 0.3 ? gaitPhase : NaN;
  actionOf(onFoot ? last : undefined, out);
  return out;
}

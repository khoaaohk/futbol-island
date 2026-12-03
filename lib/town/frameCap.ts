/** Phone frame cap for the island render loop (see docs/performance-guide.md, "Phone 30 fps cap").
 *
 * Rendered frames sit on a fixed grid of `interval` ms slots. A rAF callback renders when it reaches the next slot
 * (minus a small tolerance for vsync jitter), and the slot then advances by exactly one interval, so the grid never
 * creeps toward `now` and the rate can never exceed 1000 / interval. After a missed slot (a long frame, a dropped
 * vsync run or waking from sleep) the grid restarts at `now` instead of bursting to catch up.
 *
 * Works for 60 Hz (every 2nd vsync), 90 Hz (every 3rd) and 120 Hz ProMotion (every 4th) timestamps. The simulation's
 * `dt` is still measured from the previous rendered frame's real timestamp, so physics timing does not change. */
export const PHONE_FRAME_MS = 1000 / 30;
/** Early-arrival allowance for jittery timestamps. Well below one 120 Hz vsync (8.3 ms), so the 3rd 120 Hz vsync
 * (25 ms after a slot) can never pass for the 33.3 ms slot. */
export const FRAME_SLOT_TOLERANCE_MS = 3;

/** Returns the slot to store when the frame at `now` should render, or -1 to skip it.
 * `slot` is the value returned for the previous rendered frame (0 before the first one). */
export function frameCapSlot(now: number, slot: number, interval = PHONE_FRAME_MS, tolerance = FRAME_SLOT_TOLERANCE_MS, late = Infinity): number {
  if (!(slot > 0) || !Number.isFinite(slot)) return now;
  const gap = now - slot;
  if (gap < interval - tolerance) return -1;
  if (gap < Math.min(2 * interval - tolerance, interval + late)) return slot + interval;
  return now;
}
/** lag_grid (Dec 2 2026, FEEL-PACING-HUD-DEC2.md finding 3; FIRST-STEP-DEC2.md): pass as `late` and a frame that arrives more than this
 *  many ms after its slot restarts the grid at `now` (as a missed slot always did) instead of keeping the old grid, where the next frame
 *  came one vsync early to catch up (60 Hz: 50 -> 17 ms pairs; 120 Hz: 42 -> 25). 4 ms: above the timestamp jitter of an on-time
 *  frame, below one vsync at 120 Hz (8.3 ms), so any frame late by a whole vsync (60 / 90 / 120 Hz) re-anchors. Default Infinity = the
 *  old grid (every caller but the island loop, and `&lag_grid=0`). */
export const FRAME_LATE_MS = 4;

/** Town's largest frame step (s). It was 0.05 (one 20 fps frame), so every frame later than that (a missed refresh at the 24 fps
 *  tier: 58 ms; at the 30 fps cap: 50 ms + a few ms of timestamp wobble) silently dropped the excess: the fixed 60 Hz simulation
 *  fell behind the frames shown, a small stutter in anything fast (the zipline's camera at 25 m/s, Oct 15 2026). 1/15 s keeps a
 *  stall from becoming a jump (at most four ticks in one frame) and covers every capped rate's late frame. */
export const FRAME_DT_MAX = 1 / 15;

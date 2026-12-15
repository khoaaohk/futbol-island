/**
 * week-W6 / audit optimisation O4 (Dec 14 2026): the "watching" rest. PREPARED, OFF (WATCH_REST_ON): the owner looks first.
 *
 * Why: standing still on foot rests at 20 fps after 3 s (Town.tsx footRest + idleRide.ts IDLE_FOOT_AFTER_MS), but only when no field
 * players are on screen (`restNear` needs games.stats.visiblePlayers===0). Seated in the MLS GO Stadium the exhibition is always on
 * screen, so the longest idle state of a visit renders a full 30 fps (WEEK-AUDIT-DEC14 section 4: seat 30 rendered fps, 107 draws;
 * plaza / ring / mid / roof rest at 20).
 * What: seated (Sit and watch), a live match, a phone (governed), and no touch / key for WATCH_REST_AFTER_MS: render at WATCH_REST_FPS.
 * Any input (or standing up) restores 30 on the next frame, exactly as the foot rest does (idleRide.stir). The match SIMULATION keeps
 * its rate (frameCap FRAME_DT_MAX 1/15 s covers a 24 or 20 fps frame); only fewer frames are drawn.
 * Saving at 24: 1,800 -> 1,440 frames a minute (-20 %); at 20: -> 1,200 (-33 %, the audit's figure).
 * Risk (the reason it is OFF): the ball and the players move across the seat view; fewer frames = bigger screen jumps per frame
 * (scripts/dev/stadium-watch-rate.cjs measures them). 24 is the cinema rate; 20 may read as judder on a fast pass.
 *
 * Town hook (NOT applied: Town.tsx is first-load code at the byte cap; the hook is about +60 B gzip and must ship with an equal trim):
 *   after `const idleFrame=idleRide.interval(...)` (Town.tsx ~2420) make it `let` and add
 *   `if(!idleFrame&&stadiumSit.seated&&coarse){const w=S2G()?.watchMs?.(stadiumSit.live);if(w&&idleRide.interval(now,true,WATCH_REST_AFTER_MS))idleFrame=w;}`
 *   (idleRide.interval with riding=true never moves its input clock; S2RT gets `watchMs` from this file in stadium2Land.ts).
 */
export const WATCH_REST_ON = false;
/** No input for this long while seated before the rest starts (the audit: 5 s). */
export const WATCH_REST_AFTER_MS = 5000;
/** The watching rate: 24 (cinema) by default; the owner's eye decides between 24 and 20. */
export const WATCH_REST_FPS = 24;

/** The frame slot (ms) to rest at while seated and watching, or 0 = no rest (switch off, no live match). */
export function watchMs(live: boolean, on: boolean = WATCH_REST_ON, fps: number = WATCH_REST_FPS): number {
  if (!on || !live) return 0;
  return 1000 / Math.min(30, Math.max(15, fps));
}

/** Frames a minute at a rate, and the saving against the seated 30 fps (for the hand-back / the owner's sheet). */
export function watchSaving(fps: number = WATCH_REST_FPS) {
  const per = Math.round(fps * 60), base = 30 * 60;
  return {framesPerMinute: per, saved: base - per, savedPct: Math.round((1 - per / base) * 100)};
}

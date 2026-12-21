/** Phone movement stick (Oct 23 2026, owner): a bigger ring, a see-through knob, and a FLOATING base — a press anywhere in the
 *  left control zone anchors the ring at the thumb. All steering math is relative to the live ring size, so a bigger ring keeps the
 *  same dead zone and full-tilt feel (lib/town/walkControl.ts works on the normalised vector). */

/** Phones only: coarse pointer and a phone-sized viewport (portrait width or landscape height). Tablets/desktop keep the fixed stick. */
export const PHONE_STICK_QUERY = '(pointer:coarse) and (max-width:600px),(pointer:coarse) and (max-height:500px)';
/** Knob diameter as a share of the ring diameter (CSS: .joystick>span is 45% of --stick-size). */
export const STICK_KNOB_RATIO = .62;
/** Max knob travel = ring radius − knob radius. At the old 132 px ring this is ~36 px, the previous fixed value. */
export const stickTravel = (diameter: number) => diameter * (1 - STICK_KNOB_RATIO) / 2;
/** Rim-glow threshold as a share of the travel (was 30 of 36 px). */
export const STICK_EDGE_RATIO = 30 / 36;

export type Rect = { left: number; top: number; right: number; bottom: number };
export type Insets = { top: number; right: number; bottom: number; left: number };

/** Pointer offset from the ring centre → knob offset in px (clamped to the travel) and the normalised stick vector (|v| ≤ 1). */
export function stickInput(dx: number, dy: number, travel: number) {
  const scale = Math.min(1, travel / Math.max(1, Math.hypot(dx, dy))), px = dx * scale, py = dy * scale;
  return { px, py, x: px / travel, y: py / travel };
}

/** The left control zone where a press anchors the stick: below the HUD row, above the bottom safe area, left of the screen
 *  middle (landscape) or of the right-side button column (portrait, where half the width is narrower than the ring). */
export function stickZone(vw: number, vh: number, insets: Insets, hudBottom: number, buttonsLeft: number): Rect {
  const portrait = vh >= vw, buttonEdge = buttonsLeft - 12;
  /* MOBILE-FIX-1 A (audit 2): portrait = the left STICK_ZONE_SHARE of the screen whatever the button column does (the Emotes button at
     x 166 cut it to 8..195 on foot); a press on a button still goes to the button (its element is the target, not the canvas) */
  /* LANDSCAPE (Dec 21 2026): sideways the zone is sized by thumb reach from the left safe edge (LAND_REACH px), not by a share of a very wide screen */
  const right = portrait ? vw * STICK_ZONE_SHARE : Math.min(vw * .5, insets.left + LAND_REACH, buttonEdge);
  /* LANDSCAPE: sideways the notch side is still glass under the thumb: the zone starts at the edge guard (12 px: camViews ignores edge swipes there), the ring is drawn inside the safe area */
  return { left: portrait ? insets.left + 8 : 12, top: Math.max(insets.top, hudBottom) + 12, right, bottom: vh - insets.bottom - 8 };
}

export const STICK_ZONE_SHARE = .55;
/** Landscape: how far right of the left safe edge a press still anchors the stick (px): a left thumb's comfortable reach on a phone held sideways. */
export const LAND_REACH = 420;
/** MOBILE-FIX-1 A (owner: "make the mobile controllers smooth and easier to use"; audit 2: a press near the zone edge got a ring that was
 *  NOT under the thumb = an instant push): the floating stick's NEUTRAL point is always exactly where the thumb touched down. `o` = that
 *  origin (mutated: a "dragging base": past `full` px the origin follows the thumb, so a reversal answers at once). Dead zone `dead` px,
 *  then a soft curve to full tilt at `full` px. The magnitude it returns starts just past walkControl's STICK_DEAD_ZONE (shapeStick), so
 *  the first walking step is at `dead` px. The ring is drawn where it fits (clampAnchor): visual only. */
export const FLOAT = { dead: 8, full: 50, curve: 1.35, dz: .12 } as const; // REL-7: full tilt at 50 px (was 60): a 40 px thumb travel turns briskly
export function floatStick(o: { x: number; y: number }, x: number, y: number) {
  let dx = x - o.x, dy = y - o.y; const m = Math.hypot(dx, dy);
  if (m > FLOAT.full) { const k = FLOAT.full / m; o.x = x - dx * k; o.y = y - dy * k; dx *= k; dy *= k; }
  const d = Math.min(m, FLOAT.full);
  if (d <= FLOAT.dead) return { x: 0, y: 0, followed: m > FLOAT.full };
  const u = (d - FLOAT.dead) / (FLOAT.full - FLOAT.dead), mag = FLOAT.dz + .001 + (1 - FLOAT.dz - .001) * Math.pow(u, FLOAT.curve);
  return { x: dx / d * mag, y: dy / d * mag, followed: m > FLOAT.full };
}
/** Clamp the ring centre so the whole ring (radius r) stays inside the zone; a zone smaller than the ring centres it. */
export function clampAnchor(x: number, y: number, zone: Rect, r: number) {
  const fit = (v: number, lo: number, hi: number) => lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));
  return { x: fit(x, zone.left + r, zone.right - r), y: fit(y, zone.top + r, zone.bottom - r) };
}

/** The zone's DOM inputs: the HUD row (its stack plus any top-row button ending above HUD_ROW_MAX px) and the right-side column. */
export const STICK_HUD_SELECTOR = '.hud-stack,.town-top-actions,.town-app button', HUD_ROW_MAX = 160;
export const STICK_RIGHT_SELECTOR = '.travel-actions button,.town-minimap';

export const inRect = (x: number, y: number, r: Rect) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

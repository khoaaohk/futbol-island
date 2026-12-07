import { comicOn, urlSearch, comicCanvasMsaa } from './comicLook';
import { pxDecide, pxClamp } from './lagPixels';
import { tabLandCap, tabClampRung } from './tabPx';/* lag_tabpx (DARK): the tablet pixel budget */
import { sharpDecide, sharpShiftNow, SHARP_TOP } from './detailBudget';
import { lagOn } from '../lagSwitches';/* xs-nostepup: lag_nostepup */
import { graphicsCrashLevel as crashLevel, resumedThisSession, stepUpPinned } from '../playSession';/* crashmark-fix (v): no penalty while the pre-built island is the next try */
/** Phone/tablet defaults (user decision, Sep 26 2026, heat pass 4): pixel ratio 1.5 at all times and a 1024² sun shadow map. Phones and
 * tablets = coarse pointer or DPR > 2 (same detection as MotionResolution). Desktop is unchanged.
 * MSAA stays ON: the approved "antialias off at DPR ≥ 2" was checked at 390×844 DPR 3 and iPad and left thin pitch lines broken into
 * dashes (the centre circle read as dotted) and stair-stepped sign/roof edges, so it was kept on as the user asked in that case.
 * PHONE_ANTIALIAS_OFF_AT_DPR2 is the ready lever (read at renderer creation). */
// Quality pass (user decision Sep 26 2026): phones start at 1.75 while cool; the thermal governor (heatTier.ts) drops to 1.5, then 1.25.
// Budget pass (Sep 27 2026): with the shadow box now fitted to what is visible, a cool phone draws its shadows at 1536² (tier 0); the
// governor's tiers 1+ cap it at 1024² again (heatTier TIERS shadowSize).
export const PHONE_PIXEL_RATIO = 1.75, PHONE_SHADOW_SIZE = 1536, PHONE_ANTIALIAS_OFF_AT_DPR2 = false;
export function phoneGraphicsFor(devicePixelRatio: number, coarsePointer: boolean) {
  const phone = dynamicResolutionEnabled(devicePixelRatio, coarsePointer), dpr = devicePixelRatio || 1;
  return phone
    ? { phone, pixelRatio: Math.min(dpr, PHONE_PIXEL_RATIO), shadowSize: PHONE_SHADOW_SIZE, antialias: !(PHONE_ANTIALIAS_OFF_AT_DPR2 && dpr >= 2) }
    : { phone, pixelRatio: Math.min(dpr, 2), shadowSize: 2048, antialias: true };
}
export function graphicsQuality() {
  const dpr = window.devicePixelRatio || 1, coarse = window.matchMedia('(pointer: coarse)').matches;
  // Development-only A/B hook for before/after captures: the pre-Sep-26 phone defaults (DPR 2 when still, 2048², MSAA).
  if (process.env.NODE_ENV !== 'production' && (window as Window & { __fiLegacyQuality?: boolean }).__fiLegacyQuality)
    return { phone: dynamicResolutionEnabled(dpr, coarse), pixelRatio: Math.min(dpr, 2), shadowSize: 2048, antialias: true };
  const q = phoneGraphicsFor(dpr, coarse);
  // `?look=comic` prototype (lib/graphics/comicLook.ts): the flat style + ink lines hold up at less resolution, so phones draw at 1.5
  // (was 1.75) with a 1024² shadow map (was 1536²; the banded shadow edge is crisp anyway). The canvas has no MSAA (it only receives the
  // ink pass's one full-screen triangle); the scene target keeps 4x MSAA.
  // Nov 29 2026: phones start at COMIC_PHONE_SHARP (the ladder below; Town hands the tier steps to MotionResolution.useLadder), and
  // the owner's &res= / &shadow= switches override both numbers.
  if (comicOn()) {
    const forced = forcedRenderRatio(), shadow = forcedShadowSize();
    return { ...q, antialias: comicCanvasMsaa()/* false unless outlines off + &aa=msaa (RC-22-DEC6.md) */, pixelRatio: forced ?? (q.phone ? Math.min(dpr, COMIC_PHONE_SHARP, lostPageCap(), typeof tabLandCap === 'function' ? tabLandCap(0) : Infinity/* lag_tabpx (DARK): Infinity unless a tablet with the switch */) : q.pixelRatio), shadowSize: shadow ?? (q.phone ? (sharpForced() ? COMIC_PHONE_SHADOW : crashLevel() >= 2 ? CRASH_TWICE_SHADOW : resumedThisSession() || crashLevel() ? LOST_PAGE_SHADOW : COMIC_PHONE_SHADOW) : q.shadowSize) };
  }
  return q;
}
/** Comic look on phones / tablets: the resolution ladder (owner, Nov 29 2026, first real-iPhone test: 'it doesn't feel as sharp and
 *  clear as desktop'; the phone was only slightly warm after 10+ minutes). An iPhone screen is 3x, so at 1.75 one render pixel covered
 *  ~1.7 screen pixels and every stair in the ink showed. The heat governor's tier (heatTier.ts) picks the SHARP value:
 *    tier 0 (cool) COMIC_PHONE_SHARP, then COMIC_TIER_SHARP per tier (see the constants below for the current numbers);
 *  while the view moves, one notch (0.25) below the tier's sharp value, never below 1.25; at rest (incl. the 8 s idle rest) the tier's
 *  sharp value (the picture is what people look at when they stop). Never above the screen's own ratio. The shipped look's numbers
 *  and desktop are untouched. COMIC_PHONE_SHARP is the one constant to raise (2.25) once a real phone shows the heat allows it. */
/* Nov 30 2026 (owner, after trying `?res=3&shadow=2048` on his iPhone: "that's the sharpness i'm looking for", phone "not hot"): a cool
   phone now draws at the screen's own ratio (up to 3.0) with the 1536 shadow map; the governor still steps down as the phone warms:
   tier 0 3.0, tier 1 2.5, tier 2 2.0, tier 3 1.5, tier 4 1.25 (shadow map back to 1024 from tier 1: heatTier TIERS). */
export const COMIC_PHONE_SHARP = 3.0, COMIC_PHONE_FLOOR = 1.25, COMIC_NOTCH = .25, COMIC_PHONE_SHADOW = 1536/* owner, Nov 30: 'let's go with 1536' (everything sharp, shadows one step lower: less memory than 2048; the shipped look's phone size) */;
export const COMIC_TIER_SHARP: readonly number[] = [COMIC_PHONE_SHARP, 2.5, 2.0, 1.5, 1.25];
/** Memory-aware cap (Nov 30 2026, lib/playSession.ts): a tab that already lost its page once this session (iOS reloads a tab that
 *  grows too large; a WebGL context that could not come back) holds 2.0 at most and a 1024 shadow map: the render targets at 3.0 on an
 *  iPhone are ~2.25x the 2.0 ones (KICKOUT-MEMORY-NOV29.md). The owner's &res= / &shadow= switches are not capped. */
export const LOST_PAGE_RATIO = 2.0, LOST_PAGE_SHADOW = 1024;
/** Crash mark (Nov 30 2026, lib/playSession.ts crashLevel: a game load died on this device before it was stable): 1.5 and a 1024 shadow
 *  map until one session survives 2 minutes. */
export const CRASH_MARK_RATIO = 1.5;
/** A second load in a row died (at the conservative settings): the lowest rung, a 512 shadow map, and no post smoother (comicLook.ts). */
export const CRASH_TWICE_RATIO = 1.25, CRASH_TWICE_SHADOW = 512;
/** Start cap + step-up (owner, Nov 30 2026, option B; one player's iPhone died on every game load at 3.0): every phone LOADS at
 *  COMIC_PHONE_CAP (2.0, the live fallback 7bdedf48) and Town lifts the cap to the screen's ratio (the 3.0 ladder) only after
 *  STEP_UP_AFTER_MS of smooth (tier 0), visible, still play with no crash mark and no pin (stepUpSharp). Levers:
 *    PHONE_STEP_UP = false        -> "always 2.0" (the fallback as live now);
 *    PHONE_FULL_FROM_START = true -> "3.0 from the first frame" (the Nov 30 morning default).
 *  A page that dies while stepping up pins the device to 2.0 (playSession.ts stepUpPinned; 7 days or a new build). */
export const COMIC_PHONE_CAP = 2.0, PHONE_STEP_UP = true, PHONE_FULL_FROM_START = false, STEP_UP_AFTER_MS = 20_000;
let steppedUp = false, stepBlocked = false;
/** xs-nostepup (Dec 6 2026, owner-approved; _recovery-nov20/SHARPER-DEC6.md): lag_nostepup (default ON on the older @3 iPhone class only,
 *  lib/lagSwitches.ts LAG_DEFAULT_ON_CLASS_XS): the step-up never lifts the 2.0 start cap there (2.0 standing / 1.75 moving; heat tiers
 *  still step down). `&lag_nostepup=0` restores the step-up. Every other class: off, unchanged. */
export const noStepUpOn = (): boolean => { try { return typeof lagOn === 'function' && lagOn('nostepup') === true; } catch { return false; } };
/** Town: the session ran smoothly; lift the start cap (call motionResolution.setTier after; playSession.markSteppingUp first). */
export function stepUpSharp() { if (!stepBlocked && !noStepUpOn()/* xs-nostepup */) { steppedUp = true; if (typeof pxDecide === 'function') pxDecide(); /* lag_px: the pixel budget (lagPixels.ts) */ if (typeof sharpDecide === 'function') sharpDecide(); /* lag_sharp (detailBudget.ts) */ } }
/** The heat governor / start-up guard stepped this session down: no step-up to the screen ratio for the rest of it. */
export function blockStepUp() { stepBlocked = true; steppedUp = false; }
export const stepUpAllowed = () => !sharpForced() && PHONE_STEP_UP && !PHONE_FULL_FROM_START && !steppedUp && !stepBlocked && !crashLevel() && !stepUpPinned() && !resumedThisSession();
type CapState = { crash?: number; resumed?: boolean; pinned?: boolean; stepped?: boolean; blocked?: boolean; stepUp?: boolean; full?: boolean; noStep?: boolean };
/** Real-iPhone test switch (Nov 30 2026, non-production hosts only: anything but futbolisland.app): `&sharp=3` = a phone draws at its
 *  full 3.0 cap from the first frame, `&sharp=2` pins 2.0; both ignore the crash mark / resume / pin lowering (ratio and shadow). */
export function sharpForced(): 2 | 3 | null {
  try {
    if (typeof window === 'undefined' || !window.location) return null;
    if (/(^|\.)futbolisland\.app$/.test(window.location.hostname)) return null;
    const v = new URLSearchParams(urlSearch()).get('sharp'); return v === '3' ? 3 : v === '2' ? 2 : null;
  } catch { return null; }
}
export function phoneRatioCap(o: CapState = {}) {
  const sharp = sharpForced(); if (sharp === 3) return Infinity; if (sharp === 2) return 2.0;
  const crash = o.crash ?? crashLevel(), resumed = o.resumed ?? resumedThisSession(), full = o.full ?? PHONE_FULL_FROM_START;
  if (crash >= 2) return CRASH_TWICE_RATIO;
  if (crash) return CRASH_MARK_RATIO;
  if (resumed) return LOST_PAGE_RATIO;
  if (full) return Infinity;
  const pinned = o.pinned ?? stepUpPinned(), stepped = o.stepped ?? steppedUp, blocked = o.blocked ?? stepBlocked, stepUp = o.stepUp ?? PHONE_STEP_UP;
  return stepUp && stepped && !pinned && !blocked && !(o.noStep ?? noStepUpOn())/* xs-nostepup: read only once stepped */ ? Infinity : COMIC_PHONE_CAP;
}
/** `&heat=1` readout: why the phone draws at its current top ratio. */
export function phoneRatioState(o: CapState = {}): string {
  { const sharp = sharpForced(); if (sharp) return `sharp test ${sharp}`; }
  const crash = o.crash ?? crashLevel();
  if (crash) return `crash mark ${crash} (${crash >= 2 ? CRASH_TWICE_RATIO : CRASH_MARK_RATIO})`;
  if (o.resumed ?? resumedThisSession()) return 'resumed (2.0)';
  if (o.full ?? PHONE_FULL_FROM_START) return 'full from start';
  if (o.pinned ?? stepUpPinned()) return 'pinned 2.0';
  if (!(o.stepUp ?? PHONE_STEP_UP)) return 'always 2.0';
  if (o.blocked ?? stepBlocked) return 'start cap (stepped down)';
  return (o.stepped ?? steppedUp) ? 'stepped up' : 'start cap 2.0';
}
export const lostPageCap = () => phoneRatioCap();
/** The moving step per tier (Nov 30 2026, PIXELS-NOV30.md): how far under the tier's sharp value the view draws while it moves.
 *  Was one COMIC_NOTCH on every tier; tiers 0-1 now step 0.5 (3.0 still / 2.5 moving, 2.5 / 2.0). Set an entry back to COMIC_NOTCH to
 *  revert one tier. `&step=<0|.25|.5|.75>` overrides every tier (owner's A / B; 0 = no moving step). */
export const COMIC_TIER_STEP: readonly number[] = [.5, .5, COMIC_NOTCH, COMIC_NOTCH, COMIC_NOTCH];
export function forcedMoveStep(): number | null {
  try { const raw = new URLSearchParams(urlSearch()).get('step'); if (raw === null || raw === '') return null; const v = Number(raw); return [0, .25, .5, .75].includes(v) ? v : null; } catch { return null; }
}
export function comicPhoneLadder(tier: number, dpr: number) {
  const t0 = Math.max(0, Math.min(4, tier | 0)), t = typeof sharpShiftNow === 'function' && sharpShiftNow() && lostPageCap() > SHARP_TOP ? Math.min(4, t0 + sharpShiftNow()) : t0/* lag_sharp: one rung lower after the step-up (detailBudget.ts) */, sharp = Math.min(dpr || 1, COMIC_TIER_SHARP[t], lostPageCap()), step = forcedMoveStep() ?? (sharp > 2.25 ? COMIC_TIER_STEP[t] : COMIC_NOTCH)/* the 0.5 moving step was tuned for 3.0 / 2.5; at the 2.0 start cap and below, one notch (no grain while walking) */;
  const rung = { sharp, moving: Math.min(sharp, Math.max(COMIC_PHONE_FLOOR, sharp - step)) };
  const px = typeof pxClamp === 'function' ? pxClamp(rung) : rung/* lag_px: <= 2.6 MP after the step-up (lagPixels.ts) */;
  return typeof tabClampRung === 'function' && typeof tabLandCap === 'function' ? tabClampRung(px, tabLandCap(t)) : px/* lag_tabpx (DARK, tabPx.ts): a tablet's land budget, stepped by the tier; Infinity (unchanged) everywhere else */;
}
/** Owner's tuning switches (comic look, LIVE builds too): `&res=<1..3>` a fixed render ratio (no moving / rest / tier steps);
 *  `&shadow=<512|1024|1536|2048>` the sun's shadow-map size (no tier cap). Anything else is ignored. */
export function forcedRenderRatio(): number | null {
  try { const v = Number(new URLSearchParams(urlSearch()).get('res')); return v >= 1 && v <= 3 ? v : null; } catch { return null; }
}
export function forcedShadowSize(): number | null {
  try { const v = Number(new URLSearchParams(urlSearch()).get('shadow')); return [512, 1024, 1536, 2048].includes(v) ? v : null; } catch { return null; }
}
/** Phones and tablets draw the island at a lower pixel ratio while the view moves and return to full sharpness once it
 * has been still for `settleMs` (heat audit pass 2, user-approved proposal A). Moving drops immediately; going sharp
 * needs continuous stillness, so jittery input cannot thrash the drawing buffer. `sharpNow` (menus, quizzes: a frozen
 * or read-carefully frame) returns to full sharpness at once. Desktop (fine pointer, DPR ≤ 2) is never enabled. */
export const MOVING_PIXEL_RATIO = 1.5, SHARP_SETTLE_MS = 500;
/** lag_res hysteresis (MotionResolution.useHysteresis). */
export const LAG_DROP_MS = 0, LAG_SETTLE_MS = 1500, LAG_GAP_MS = 3000;
/** lag_step (MotionResolution.useStepDelay). */
export const STEP_DROP_MS = 1000, STEP_STILL_MS = 250, STEP_HOLD_MS = 6000;
/** Heat offsets Oct 19 2026: once a rest (Town's 20 fps idle cap: no input, nothing travelling) has held this long, a phone draws at the
 *  REST_PIXEL_RATIO (1.75 -> 1.5, 27 % fewer pixels) until the next input or movement. Works on phones whose moving step is off. Tier 1+ already caps at 1.5, so this only bites a
 *  cool phone at tier 0; desktop (never enabled) is untouched. */
export const REST_SOFT_MS = 8000, REST_PIXEL_RATIO = 1.5;
export function dynamicResolutionEnabled(devicePixelRatio: number, coarsePointer: boolean) { return coarsePointer || devicePixelRatio > 2; }
export class MotionResolution {
  sharp: number; moving: number; enabled: boolean;
  /** Phones/tablets (the `enabled` device flag) whose sharp ratio is above REST_PIXEL_RATIO: the rest step applies (even with the moving step off). */
  restEnabled: boolean;
  private ladder: ((tier: number) => { sharp: number; moving: number }) | null = null; private fixed = false;
  /** Comic look on phones (comicPhoneLadder): the heat tier picks the sharp and moving ratios (setTier, from islandHeat) instead of
   *  capping one number; the 8 s rest step is off (rest keeps the tier's sharp value). The settle logic below is unchanged. */
  useLadder(fn: (tier: number) => { sharp: number; moving: number }, tier = 0) { if (this.fixed) return; this.ladder = fn; this.restEnabled = false; this.setTier(tier); }
  get laddered() { return this.ladder !== null; }
  setTier(tier: number) {
    if (!this.ladder || this.fixed) return; const s = this.ladder(tier);
    this.sharp = s.sharp; this.moving = Math.min(s.moving, s.sharp); this.enabled = this.moving < this.sharp; this.restEnabled = false;
  }
  /** `&res=`: one fixed ratio; no moving, rest, tier or scene caps. */
  fix(ratio: number) { this.fixed = true; this.ladder = null; this.sharp = this.moving = ratio; this.enabled = this.restEnabled = false; this.limit = Infinity; }
  private current: number; private stillSince = -1; private restSince = -1; switches = 0;
  constructor(sharp: number, enabled: boolean, moving = MOVING_PIXEL_RATIO, private settleMs = SHARP_SETTLE_MS) {
    this.sharp = sharp; this.moving = Math.min(moving, sharp); this.enabled = enabled && this.moving < sharp; this.restEnabled = enabled && REST_PIXEL_RATIO < sharp; this.current = sharp;
  }
  get ratio() { return this.current; }
  /** Heat pass 4: a hot-phone tier (lib/graphics/heatTier) caps the ratio, on every device; Infinity = no cap (default). */
  private limit = Infinity;
  setLimit(max: number) { if (!this.fixed) this.limit = max > 0 ? max : Infinity; }
  /** lag_rt (lib/graphics/rtSets.ts): the ratios this device draws at next (standing + moving at the current tier, under the heat cap). */
  get wantSharp() { return this.fixed ? this.sharp : Math.min(this.sharp, this.limit); }
  get wantMoving() { return this.fixed || !this.enabled ? this.wantSharp : Math.min(this.moving, this.limit); }
  /** Call once per rendered frame before drawing. Returns the pixel ratio to switch to, or 0 when unchanged. `cap` (Explore life, Oct 2026):
   *  a scene's own ceiling (the reef room on a phone: lib/town/water/diveCurrent.ts divePixelCap). */
  /** Still and settled at the sharp ratio (a moment where a ratio change does not show as a hitch: Town's step-up). */
  settled(now: number) { return this.stillSince >= 0 && now - this.stillSince >= this.settleMs && this.current === this.sharp; }
  /** lag_res (lib/lagSwitches.ts, HITCHES-DEC1 item 1): every ratio switch resizes the canvas and every render target (50-83 ms on a
   *  phone-class CPU). Hysteresis on the way UP only (lag-3, Dec 1: the first version also delayed the drop by 1.5 s of continuous
   *  movement, so teleport hops between short walks never reached the moving ratio and drew a new, expensive scene at the sharp one:
   *  11-14 extra 67 ms frames, hotter than live). Now: any movement (walk, camera move, a teleport / camera cut, which moves the view)
   *  drops at once as on live; the return to sharp needs LAG_SETTLE_MS still AND LAG_GAP_MS since the last drop, so start / stop walking
   *  costs at most one down / up pair per 3 s. Never sharper than live at any moment (heat <= live). Menus / quizzes (sharpNow), heat caps
   *  and scene caps still apply at once. Off: the old rule (drop at once, sharp after settleMs). LAG_DROP_MS is kept for reference (0). */
  private hysteresis = false; private lastMoveSwitch = -Infinity;
  useHysteresis(on: boolean) { this.hysteresis = on; if (on) this.settleMs = Math.max(this.settleMs, LAG_SETTLE_MS); }
  /** lag_step (first-step, Dec 2 2026; FIRST-STEP-DEC2.md): every ratio switch reallocates the canvas + the comic targets. On = (1) the
   *  drop to the moving ratio waits for STEP_DROP_MS of continuous movement (a still gap under STEP_STILL_MS does not restart it), so the
   *  first step after a rest never resizes and short moves never switch at all; (2) a heat-tier / ladder change that arrives while moving
   *  at the moving ratio is held until the player stops (one resize instead of two) or STEP_HOLD_MS passed. Menus (sharpNow), a scene
   *  cap and a LOWER heat limit still apply at once (heat first). */
  private stepDelay = false; private movingSince = -1; private holdSince = -1; private dropped = false; private switchedDrop = false;
  useStepDelay(on: boolean) { this.stepDelay = on; }
  update(now: number, moving: boolean, sharpNow = false, resting = false, cap = Infinity): number {
    if (!this.enabled && !this.restEnabled && this.limit === Infinity && cap === Infinity && this.current === this.sharp) return 0;
    let next = this.sharp;
    if (this.enabled) {
      next = this.current;
      if (sharpNow) { next = this.sharp; this.stillSince = -1; }
      else if (moving) {
        this.stillSince = -1;
        if (!this.stepDelay) next = this.moving;
        else { if (this.movingSince < 0) this.movingSince = now; if (this.dropped || now - this.movingSince >= STEP_DROP_MS) { this.dropped = true; next = this.moving; } }
      }
      else { if (this.stillSince < 0) this.stillSince = now; if (this.stepDelay && now - this.stillSince >= STEP_STILL_MS) { this.movingSince = -1; this.dropped = false; } if (now - this.stillSince >= this.settleMs && (!this.hysteresis || now - this.lastMoveSwitch >= LAG_GAP_MS)) next = this.sharp; }
      if (next !== this.current && !sharpNow && next === this.moving) this.lastMoveSwitch = now;
    }
    if (this.restEnabled) {
      if (resting && !sharpNow && !moving) { if (this.restSince < 0) this.restSince = now; if (now - this.restSince >= REST_SOFT_MS) next = Math.min(next, REST_PIXEL_RATIO); }
      else this.restSince = -1;
    }
    if (!this.fixed) next = Math.min(next, this.limit, cap);
    if (this.stepDelay && this.enabled && moving && !sharpNow && cap === Infinity && next !== this.current && this.dropped && this.switchedDrop && !(next < this.current && this.limit < this.current)) {
      if (this.holdSince < 0) this.holdSince = now;
      if (now - this.holdSince < STEP_HOLD_MS) return 0;
    }
    this.holdSince = -1;
    if (next === this.current) return 0;
    this.switchedDrop = this.stepDelay && moving && this.dropped;
    this.current = next; this.switches++; return next;
  }
}
export class FrameBudget {
  private samples = 0;
  private total = 0;
  private cooldown = 240;
  sample(milliseconds: number, pixelRatio: number): number {
    if (this.cooldown-- > 0 || milliseconds > 150) return pixelRatio;
    this.total += milliseconds; this.samples++;
    if (this.samples < 120) return pixelRatio;
    const average = this.total / this.samples;
    this.samples = 0; this.total = 0; this.cooldown = 600;
    return average > 25 ? Math.max(1, pixelRatio - .25) : pixelRatio;
  }
}

/** MOBILE-FIX-1 B (owner: "make the mobile controllers smooth and easier to use"; MOBILE-AUDIT 4): a browser does not make a `click`
 *  for a SECOND finger, so the click-only HUD controls (Camera view, Paths, Friends, Settings, the coins pocket) and the in-world pills
 *  (Talk, Collect, Sit, Enter, Board...) did nothing while the stick thumb was down. One shared press rule for them: a touch / pen press
 *  that starts on the control and lifts having moved < PRESS.move px fires the control's own click path (`el.click()`, detail 0) on that
 *  pointer's `pointerup`, whichever finger it is; the browser's own follow-up click (when it makes one) is swallowed, so nothing fires
 *  twice. A press that moved away (a drag off the button) fires nothing (release-inside). Mouse and keyboard keep the native click.
 *  Controls that act on pointerdown (the action buttons, the map toggle: they stamp data-touch-action-until on down) are left alone.
 *  Listeners: press / release only, never per frame. */
export const PRESS = { move: 16, swallowMs: 700, swallowPx: 40 } as const;
/** what the rule covers: buttons inside the HUD rows and the prompt pills */
export const PRESS_SCOPE = 'nav[data-hud-triggers],.town-top-actions,.hud-stack,[data-job-wallet],.store-enter-prompt,.npc-talk-prompt,.travel-mode,[data-hud-press]';
export const PRESS_SEL = 'button,[role="button"],a[href]';
/** never: pointerdown-driven controls (keep their instant response), hold buttons, disabled ones */
export const PRESS_SKIP = '.touch-actions,.minimap-toggle,.joystick,[data-job-hold],[data-job-skip],:disabled,[aria-disabled="true"]';

type Press = { id: number; x: number; y: number; far: boolean };
/** Pure rule (tests/mobile-fix1.cjs): down / move / up per pointer id; up() = fire or not; click() = swallow this native click? */
export function createPressRule() {
  const live = new Map<number, Press>(); let sw = { t: -1e9, x: 0, y: 0 };
  return {
    down(id: number, x: number, y: number) { live.set(id, { id, x, y, far: false }); },
    move(id: number, x: number, y: number) { const p = live.get(id); if (p && !p.far && Math.hypot(x - p.x, y - p.y) >= PRESS.move) p.far = true; },
    /** `acted` = the control already acted on pointerdown (its own handler) */
    up(id: number, x: number, y: number, t: number, acted = false) {
      const p = live.get(id); if (!p) return false; live.delete(id); this.move(id, x, y);
      sw = { t, x, y }; return !p.far && !acted;
    },
    cancel(id: number) { live.delete(id); },
    /** a trusted click soon after a tracked release, near its point, before any new press: the browser's copy */
    click(x: number, y: number, t: number) { if (t - sw.t <= PRESS.swallowMs && Math.hypot(x - sw.x, y - sw.y) <= PRESS.swallowPx) { sw.t = -1e9; return true; } return false; },
    /** a new press (any pointer, anywhere) ends the swallow window: the next click belongs to it */
    fresh() { sw.t = -1e9; },
    get size() { return live.size; },
  };
}

export function installHudPress(doc: Document = document): () => void {
  const rule = createPressRule(), els = new Map<number, HTMLElement>();
  const target = (e: Event) => { const t = e.target as Element | null, el = t?.closest?.<HTMLElement>(PRESS_SEL); return el && el.closest(PRESS_SCOPE) && !el.closest(PRESS_SKIP) ? el : null; };
  const down = (e: PointerEvent) => {
    rule.fresh(); if (e.pointerType === 'mouse') return; const el = target(e); if (!el) return;
    rule.down(e.pointerId, e.clientX, e.clientY); els.set(e.pointerId, el);
  };
  const move = (e: PointerEvent) => { if (els.has(e.pointerId)) rule.move(e.pointerId, e.clientX, e.clientY); };
  const up = (e: PointerEvent) => {
    const el = els.get(e.pointerId); if (!el) return; els.delete(e.pointerId);
    const now = performance.now(), acted = Number(el.dataset.touchActionUntil ?? 0) > now;
    if (rule.up(e.pointerId, e.clientX, e.clientY, now, acted) && el.isConnected && !el.matches(PRESS_SKIP)) { try { el.click(); } catch { /* never break input */ } }
  };
  const cancel = (e: PointerEvent) => { els.delete(e.pointerId); rule.cancel(e.pointerId); };
  const click = (e: MouseEvent) => { if (e.isTrusted && rule.click(e.clientX, e.clientY, performance.now())) { e.preventDefault(); e.stopImmediatePropagation(); } };
  const o = { capture: true, passive: true } as AddEventListenerOptions;
  doc.addEventListener('pointerdown', down, o); doc.addEventListener('pointermove', move, o); doc.addEventListener('pointerup', up, o); doc.addEventListener('pointercancel', cancel, o);
  doc.addEventListener('click', click, true);
  return () => {
    doc.removeEventListener('pointerdown', down, o); doc.removeEventListener('pointermove', move, o); doc.removeEventListener('pointerup', up, o); doc.removeEventListener('pointercancel', cancel, o);
    doc.removeEventListener('click', click, true);
  };
}

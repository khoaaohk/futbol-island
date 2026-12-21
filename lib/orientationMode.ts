/** LANDSCAPE (Dec 21 2026): the island itself now plays either way up; see requestIslandOrientation below.
 *  App orientation on phones (Oct 26 2026, owner, docs/STRIKERS_LANDSCAPE_OCT26.md). The app is portrait-only on phones
 *  (components/RotateLock.tsx), with one exception: Island Strikers plays sideways. A screen that wants landscape calls
 *  requestLandscape() while mounted; RotateLock then shows its "turn sideways" card for upright phones instead of the
 *  "turn upright" card for sideways ones, and pauses the game the same way (a window blur). Releasing it restores portrait.
 *  No polling: one tiny subscriber list, notified only when the mode changes. */
/** 'any' (Nov 11 2026, owner: "the break away game should not be turned sideways to play"): Breakaway Run plays upright AND sideways,
 *  so while it is open no card shows in either direction (requestAnyOrientation). */
export type OrientationMode = 'portrait' | 'landscape' | 'any';

/** Phones held sideways (touch, short side): the portrait-only app shows "Turn your phone upright". */
export const PORTRAIT_ONLY_QUERY = '(pointer:coarse) and (orientation:landscape) and (max-height:500px) and (min-width:540px)';
/** Phones held upright (touch, narrow side): Strikers shows "Turn your phone sideways". Tall tablets (wider than 500 px) still
 *  play upright with the portrait tuning. */
/** Narrow, tall mouse windows and upright tablets never see a card (round 3, Oct 26 2026, docs/ARCADE_STRIKERS_R3_OCT26.md): Strikers
 *  letterboxes a landscape game frame there instead (LiveArcadeMatch.module.css "Landscape frame"), so the pitch is always sideways. */
export const LANDSCAPE_ONLY_QUERY = '(pointer:coarse) and (orientation:portrait) and (max-width:500px)';

/** The media query that shows the wrong-orientation card in a mode. */
export const wrongOrientationQuery = (mode: OrientationMode) => mode === 'any' ? 'not all' : mode === 'landscape' ? LANDSCAPE_ONLY_QUERY : PORTRAIT_ONLY_QUERY;

let mode: OrientationMode = 'portrait', holders = 0, anyHolders = 0, islandHolders = 0, pins = 0;
const listeners = new Set<() => void>();

export const getOrientationMode = () => mode;
export function subscribeOrientationMode(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

/** Installed apps (and fullscreen) get a real lock where the browser allows it; elsewhere the card does the job. */
export function lockScreenOrientation(next: OrientationMode) {
  try { (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.(next)?.catch(() => {}); } catch { /* not allowed outside fullscreen or an installed app */ }
}

function setMode(next: OrientationMode) {
  if (next === mode) return;
  mode = next;
  if (typeof document !== 'undefined') { if (next !== 'portrait') document.documentElement.dataset.orientation = next; else delete document.documentElement.dataset.orientation; }
  lockScreenOrientation(next);
  for (const listener of listeners) listener();
}
/** LANDSCAPE (owner, Dec 21 2026: "the option to rotate the game"): the island (title screen, the game, its rooms) plays either way up
 *  (requestIslandOrientation); the Arcade stays as it was (owner: "we will revisit that later"): while it is open Town pins portrait
 *  (pinPortraitOnly), so the room and its upright games show the card exactly as before. Order: a landscape game (Strikers) > an
 *  either-way game (Breakaway Run) > the Arcade's portrait pin > the island's either-way > portrait (every other screen). */
/** Owner Dec 21 2026 11:45: "let's turn off phone rotation for now, we have too many issues to fix": the island's either-way mode is
 *  OFF (phones are portrait-only again, as before Dec 21). Testers can still opt in on one load with ?landscape=1. Flip to true to re-enable. */
export const ISLAND_LANDSCAPE = false;
const islandLandscapeOn = () => ISLAND_LANDSCAPE || (typeof location !== 'undefined' && /[?&]landscape=1(?:&|$)/.test(location.search));
const resolve = (): OrientationMode => holders ? 'landscape' : anyHolders ? 'any' : pins ? 'portrait' : islandHolders && islandLandscapeOn() ? 'any' : 'portrait';
const counted = (add: (n: number) => void) => { add(1); setMode(resolve()); let released = false; return () => { if (released) return; released = true; add(-1); setMode(resolve()); }; };

/** Ask for landscape while a screen is mounted; returns the release. Counted, so a remount never leaves the app sideways. */
export const requestLandscape = () => counted(n => { holders = Math.max(0, holders + n); });
/** Either way up while a screen is mounted (Breakaway Run); returns the release. A landscape request wins while both are held. */
export const requestAnyOrientation = () => counted(n => { anyHolders = Math.max(0, anyHolders + n); });
/** The island plays upright and sideways (the title screen and Town hold this while mounted); returns the release. */
export const requestIslandOrientation = () => counted(n => { islandHolders = Math.max(0, islandHolders + n); });
/** The Arcade inside the island keeps the app's portrait-only rule while it is open; returns the release. */
export const pinPortraitOnly = () => counted(n => { pins = Math.max(0, pins + n); });
/** True while the "turn your phone upright" card covers the screen (a live MediaQueryList is passed in: one property read). */
export const portraitCardShown = (sideways: { matches: boolean } | null | undefined) => !!sideways?.matches && mode === 'portrait';
/** The Arcade opened inside the island (Town's pin): the card's Back button shows there too. */
export const arcadePinned = () => pins > 0;

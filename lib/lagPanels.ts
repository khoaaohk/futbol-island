/**
 * lag_panels, read WITHOUT lib/lagSwitches.ts (asset-stable2, Dec 8 2026; _recovery-nov20/ASSET-STABLE2-DEC8.md).
 * components/Icon.tsx is used by the marketing pages too. It used to call lagOn('panels'), which put the game's whole switch table
 * (lib/lagSwitches.ts + lib/graphics/pxClass.ts) into a chunk every marketing page loads, so each game release that edited the table
 * renamed that file for Googlebot. This module has NO imports. Same answer as lagOn('panels'): ON unless `lag=0` or `lag_panels=0`
 * (tests/marketing-no-game-code.cjs checks that the two agree, so moving 'panels' into a default-off list must update this file too).
 */
export function panelsOn(q?: string): boolean {
 let s = q;
 if (s === undefined) { try { s = typeof window !== 'undefined' && window.location && typeof window.location.search === 'string' ? window.location.search : ''; } catch { s = ''; } }
 try { const p = new URLSearchParams(s); return p.get('lag') !== '0' && p.get('lag_panels') !== '0'; } catch { return true; }
}

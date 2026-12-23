/**
 * How heavy the surf water may be on this phone: the island's own heat signals (lib/graphics/heatTier.ts, docs/performance-guide.md) turned into the three
 * tiers of the water. Two sources, the hotter one counts:
 *  1. the shared heat tier: Battery saver (always the lightest), a forced test tier, and the island's governor when the game runs in the same page;
 *  2. on the bare page our own ThermalGovernor, fed with the time between pictures: 6 s settle, then 3 s measured: median over 40 ms = one tier down; while
 *     riding: slowest quarter over 40 ms for 7 s = one tier down, calm (36 ms or less) for 25 s = one up again. Not the `gov2` rule: that one asks for long
 *     script work, and what makes this page slow is the graphics chip, which only shows in the time between pictures. The result is kept for the session.
 *  heat 0 -> water 0, at most 1.5 points a pixel | 1 -> water 1, 1.4 | 2 and 3 -> water 2, 1.25 | 4 (Battery saver) -> water 2, 1.25, 24 pictures a second
 */
import { batterySaverOn, effectiveTier, subscribeHeatTier, ThermalGovernor, type HeatTier } from '../graphics/heatTier';
import type { SurfTier } from './surfWave';

const KEY = 'fi2-surf-heat';
const stored = (): HeatTier | null => { try { const v = sessionStorage.getItem(KEY), n = Number(v); return v !== null && (n === 0 || n === 1 || n === 2) ? n : null; } catch { return null; } };
export interface SurfHeat { readonly heat: HeatTier; readonly tier: SurfTier; readonly ratio: number; /** Shortest time between pictures (ms), 0 = no wish. */ readonly gap: number; sample(now: number, interval: number, work: number, draws: number): void; pause(): void; dispose(): void }

export function surfHeat(governed: boolean, changed: () => void): SurfHeat {
  const own = governed && !batterySaverOn() ? new ThermalGovernor({ sustain: true, gov2: false, govMaxTier: 2 }) : null, before = own ? stored() : null;
  if (own) { if (before !== null) own.startCalibrated(before); else own.beginCalibration(); }
  const now = () => Math.max(own?.tier ?? 0, effectiveTier()) as HeatTier; let heat = now();
  const look = () => { const n = now(); if (n !== heat) { heat = n; changed(); } }, off = subscribeHeatTier(look);
  return {
    get heat() { return heat; }, get tier() { return Math.min(2, heat) as SurfTier; }, get ratio() { return heat === 0 ? 1.5 : heat === 1 ? 1.4 : 1.25; }, get gap() { return heat === 4 ? 1000 / 24 : 0; },
    sample(at, interval, work, draws) { if (own && own.sample(at, interval, work, draws) !== -1) { try { sessionStorage.setItem(KEY, String(Math.min(2, own.tier))); } catch { /* private browsing */ } look(); } },
    pause() { own?.sample(0, 0, 0, 0); own?.calPause(); }, // a gap, a menu, a picture taken by hand: the clocks start over
    dispose: off,
  };
}

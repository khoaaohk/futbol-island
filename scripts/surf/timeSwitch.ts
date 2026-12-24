// Test page only: Day / Sunset / Night, live, no reload. In the game the island's own setting decides (lib/town/fishing/timeOfDay.ts); this row never shows there.
// Add one line to the page's entry: import './timeSwitch'. ?sky=day|sunset|night wins once; the choice stays after a reload.
import type { SurfWorld } from '../../lib/surf/surfWorld';
import { TIME_OPTIONS, TIME_LABELS, type TimeOfDay } from '../../lib/town/fishing/timeOfDay';
const KEY = 'surf-test-time', is = (v: string | null): v is TimeOfDay => TIME_OPTIONS.includes(v as TimeOfDay);
const query = new URLSearchParams(location.search), asked = query.get('sky') ?? query.get('time');
let saved: string | null = null; try { saved = localStorage.getItem(KEY); } catch { /* private browsing */ }
let now: TimeOfDay = is(asked) ? asked : is(saved) ? saved : 'sunset';
const world = () => (window as unknown as { __surfRide?: { world: SurfWorld } }).__surfRide?.world;

const style = document.createElement('style');
style.textContent = `.surf-time{position:fixed;z-index:41;right:max(18px,env(safe-area-inset-right));top:calc(76px + env(safe-area-inset-top,0px));display:flex;gap:8px}
.surf-time button{--face:#fff1d3;--edge:#d9bf85;box-sizing:border-box;min-width:44px;height:44px;padding:0 12px;border:3px solid var(--btn-rim,#fff2cd);border-radius:999px;background:var(--face);color:var(--btn-ink,#244d40);box-shadow:0 4px 0 var(--edge);font:800 14px/1 var(--btn-font,ui-rounded,-apple-system,Arial,sans-serif);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.surf-time button[aria-pressed=true]{--face:var(--btn-gold,#e9c16b);--edge:var(--btn-gold-edge,#a8863d)}.surf-time button:active{translate:0 3px;box-shadow:0 1px 0 var(--edge)}.surf-time button:focus-visible{outline:3px solid #244d40;outline-offset:2px}
@media (max-width:700px){.surf-time{right:auto;top:auto;left:max(14px,env(safe-area-inset-left));bottom:calc(22px + env(safe-area-inset-bottom,0px));gap:6px}.surf-time button{padding:0 10px}}`;
const row = document.createElement('div'); row.className = 'surf-time'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Time of day');
// the water takes every touch as steering: this row keeps its own
for (const e of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'click', 'keydown']) row.addEventListener(e, v => v.stopPropagation());
const show = () => row.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.time === now)));
for (const t of TIME_OPTIONS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.time = t; b.textContent = TIME_LABELS.en[t]; b.addEventListener('click', () => { now = t; try { localStorage.setItem(KEY, t); } catch { /* fine */ } world()?.setSky(t); show(); b.blur(); }); row.append(b); }
show();
// the ride makes its world a moment after the page: hand it the time as soon as it is there, and again if it is made anew
let given: SurfWorld | undefined; const look = () => { const w = world(); if (w && w !== given) { given = w; w.setSky(now); } setTimeout(look, given ? 500 : 60); };
const begin = () => { document.head.append(style); document.body.append(row); look(); }; if (document.body) begin(); else addEventListener('DOMContentLoaded', begin);

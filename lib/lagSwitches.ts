/**
 * Play-lag switches (Dec 1 2026, comic-look audit/HITCHES-DEC1.md: measured causes of laggy play on a phone-class CPU). Each one removes a
 * hitch or per-frame cost with the same picture and the same play. res / free / players / gc default ON (`&lag_<name>=0` restores the old
 * behaviour for that one); compile and npc default OFF (release-2, Dec 1 bench: no gain / slightly worse; `&lag_compile=1` /
 * `&lag_npc=1` turn them on). `&lag=0` turns all off. The page's first read is kept (a later history.replaceState that drops the query does not flip a switch
 * mid-session); never throws (no window reads as "on").
 *   lag_res=0       the moving step changes renderer.setPixelRatio again at every start / stop of movement (canvas + render-target
 *                   reallocation, 50-83 ms each); on = hysteresis on the way up only: any movement or teleport drops at once (as
 *                   before), the return to sharp needs 1.5 s at rest and 3 s since the last drop (never sharper than off: heat <= off)
 *   lag_compile=1   (OFF by default) compile of the pooled materials (comic fx, bean rigs, glints, shirt numbers) right after frame 0 with the
 *                   loading card held (cap 1.5 s, card fallback 2.5 s; lib/graphics/playCompile.ts)
 *   lag_free=0      the geometry-copy free pass runs in one task 8 s into play and every 15 s again; on = the first pass (backdrop
 *                   ready, the big copies) in a 6 ms slice after every frame, later passes in <= 4 ms idle / frame slices (lag-2)
 *   lag_players=0   a match field builds every player rig in the frame it wakes; on = at most 2 rigs per frame, nearest first
 *   lag_gc=0        the per-frame ball-target lists are rebuilt as new arrays / objects every frame; on = reused scratch arrays
 *   lag_area=0      area streaming as rc-on: phase-2 uploads in any animation frame (also the one the island draws in) and releases while
 *                   flying; on = uploads only in the spare beat after the island's frame, <= 4 ms + 1 MB a beat, no release while flying
 *                   (lib/town/areaResidency.ts lagArea reads the same query; smooth-15)
 *   lag_gov=0       (ON by default since Dec 2: owner) off = today's governor; on = the heat governor also steps one tier DOWN when the rolling p75
 *                   frame time stays over 40 ms for 7 s (an absolute budget, not the learned per-scene normal), never below tier 2 (2.0), and
 *                   back up after 25 s at or under 36 ms (heatTier.ts govSample; smooth-15, SMOOTH-15-DEC2.md); desktop: that rule alone on raw
 *                   frame times (a 60 fps desktop never steps), floor tier 1 (1.5)
 *   lag_px=0        the comic step-up lifts a phone / tablet to its screen's ratio (up to 3.0) whatever the screen size; on = the drawn
 *                   pixels after the step-up stay <= 2.6 MP (never below 2.0; a phone measured fast at 2.0 is exempt; lib/graphics/lagPixels.ts)
 *   lag_flyres=0    the step-up clock runs while flying / riding and fires mid-flight after 40 s; on = it holds while flying, riding or
 *                   moving faster than 6.5 m/s and the step-up waits for 2 s of standing / walking (lagPixels.ts; LAG-PIXELS-DEC2.md)
 *   lag_warm=1      (OFF by default, rc-lag1 Dec 2: dark for real-phone tests) on = the warm queue links shader programs before first sight in
 *                   idle frames, rooms prepare through it with pinned programs, costume previews wait for linked shaders (lib/graphics/warmQueue.ts)
 *   lag_npc=1       (OFF by default; off = every townsperson updates every frame and rooftop.update runs at each call site); on = far townsfolk (> 60 m) every
 *                   2nd frame with doubled dt, rooftop.update once per rendered frame
 *   lag_field=0     (Dec 2) the lag field sends nothing (lib/perf/frameStats.ts: smoothness totals from real players' devices)
 *   lag_grid=0      (first-step, Dec 2) a late island frame keeps the 33.3 ms grid and the next one comes a vsync early (50 -> 17 ms pairs);
 *                   on = a frame later than 4 ms past its slot restarts the grid (lib/town/frameCap.ts FRAME_LATE_MS)
 *   lag_audio=0     (first-step, Dec 2) the island AudioContext is constructed on the first island touch (~170-250 ms in Chrome);
 *                   on = it is constructed suspended while the island loads and the first touch only resumes it (lib/audio/islandSound.ts prepare)
 *   lag_vsync=0     (pace-real, Dec 2) the island's frame cap is the 33.3 ms time grid (rAF timestamp jitter on a real 60 Hz iPhone: 33 / 50 / 17 ms mix);
 *                   on = at a measured ~60 / ~120 Hz rAF it counts whole display ticks (30 fps = every 2nd / 4th, rest 3rd / 6th; lib/town/frameCap.ts VsyncPacer)
 *   lag_gov2=0      (pace-real) lag_gov's phone rule is p75 interval > 40 ms for 7 s (60 Hz 33 / 50 quantisation steps a cool iPhone 17 down);
 *                   on = down only when > 40 % of frames miss their slot by a display tick AND work p75 > 24 ms, or >= 100 ms frames > 3 % (heatTier.ts gov2Sample)
 *   lag_pxmove=0    (pace-real) lag_px's strong-phone rule samples every start-period frame (standing ones cost more on the 17), <= 12 ms;
 *                   on = iPhones by DEVICE CLASS (2024+ screens 402x874 / 440x956 / 420x912 exempt, withdrawn one way if moving work > 14 ms;
 *                   every older iPhone capped whatever its work), iPads capped, others: moving frames <= 11 ms over >= 150 (lagPixels.ts PX_CLASS_SIZES)
 *   lag_hover=0     (pace-real) lag_flyres counts the arrival hover as flying (no step-up while hovering); on = airborne under 2.5 m/s for 2 s is calm
 */
export type LagSwitch='res'|'compile'|'free'|'players'|'gc'|'npc'|'gov'|'area'|'warm'|'px'|'flyres'|'field'|'grid'|'audio'|'vsync'|'gov2'|'pxmove'|'hover';
/** Switches that stay off unless the URL asks (`&lag_<name>=1`): measured no gain (HITCHES bench, Dec 1). */
export const LAG_DEFAULT_OFF:readonly LagSwitch[]=['compile','npc','warm'];/* rc-lag1 Dec 2: warm ships dark (no gain shown on the Mac, more flight hitches, +357 MB in one WebKit run): &lag_warm=1 per device */
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
function read(name:LagSwitch,q:string):boolean{const off=LAG_DEFAULT_OFF.includes(name);try{const p=new URLSearchParams(q);if(p.get('lag')==='0')return false;const v=p.get('lag_'+name);return off?v==='1':v!=='0';}catch{return !off;}}
const first=new Map<LagSwitch,boolean>();
/** True when the `name` lag fix is on (default on, except LAG_DEFAULT_OFF). `q`: test a given query string instead of the page's. */
export function lagOn(name:LagSwitch,q?:string):boolean{
 if(q!==undefined)return read(name,q);
 const c=first.get(name);if(c!==undefined)return c;
 const v=read(name,search());if(typeof window!=='undefined')first.set(name,v);return v;
}

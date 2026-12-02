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
 *   lag_npc=1       (OFF by default; off = every townsperson updates every frame and rooftop.update runs at each call site); on = far townsfolk (> 60 m) every
 *                   2nd frame with doubled dt, rooftop.update once per rendered frame
 * Stadium lag (Dec 2 2026, _recovery-nov20/STADIUM-LAG-DEC2.md "fixes" + "verified"; rules in lib/town/stadiumLag.ts). feed, lights,
 * matchidle, stadheat default ON (`&lag_<name>=0` restores the old behaviour); feedfps, stadres default OFF (visible / owner's call). The
 * earlier "more > 52 ms frames in flight with lag_feed" was run order + machine load (always off first): 4 ABBA pairs, on <= off, and the
 * far-from-stadium frames do the same GL work either way (verified section):
 *   lag_feed=0      (ON) the big screen's live feed renders with the main pass's output settings (shares the island's programs),
 *                   a budgeted prewarm before the first picture, never starts in flight / on a ride / running past, a picture only while
 *                   readable or seated, a 256x144 target below 144 px on the display, freed on leaving; &lag_feedfps=1 (OFF): 8 / 6 fps
 *   lag_lights=0    (ON) ONE real night spot light over the lit pitch instead of four (same mean brightness on the pitch; in the scene all
 *                   night, intensity 0 when no pitch is near: no recompiles inside night)
 *   lag_matchidle=0 (ON) the stadium's exhibition, not watched (pitch out of view, or the player outside the bowl with the camera below
 *                   its rim): its sim ticks at 10 Hz, back to full rate the frame it is watched (no catch-up step), and its players no longer block the 20 fps standing rest
 *   lag_stadheat=0  (ON) the heat system's start-up check runs again on entering / leaving the stadium area (one existing tier down while
 *                   there if over budget, back up on leaving; never below tier 3, hysteresis)
 *   lag_stadres=1   (OFF, owner's call; superseded by the general pixel limit) phones above 2.0 draw at 2.0 inside the stadium area while a match is on; no effect at <= 2.0
 */
export type LagSwitch='res'|'compile'|'free'|'players'|'gc'|'npc'|'feed'|'feedfps'|'lights'|'matchidle'|'stadheat'|'stadres';
/** Switches that stay off unless the URL asks (`&lag_<name>=1`): measured no gain (HITCHES bench, Dec 1); the stadium feed's fps diet and
 *  resolution limit (visible / owner's call, Dec 2). */
export const LAG_DEFAULT_OFF:readonly LagSwitch[]=['compile','npc','feedfps','stadres'];
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
function read(name:LagSwitch,q:string):boolean{const off=LAG_DEFAULT_OFF.includes(name);try{const p=new URLSearchParams(q);if(p.get('lag')==='0')return false;const v=p.get('lag_'+name);return off?v==='1':v!=='0';}catch{return !off;}}
const first=new Map<LagSwitch,boolean>();
/** True when the `name` lag fix is on (default on, except LAG_DEFAULT_OFF). `q`: test a given query string instead of the page's. */
export function lagOn(name:LagSwitch,q?:string):boolean{
 if(q!==undefined)return read(name,q);
 const c=first.get(name);if(c!==undefined)return c;
 const v=read(name,search());if(typeof window!=='undefined')first.set(name,v);return v;
}

/**
 * Play-lag switches (Dec 1 2026, comic-look audit/HITCHES-DEC1.md: measured causes of laggy play on a phone-class CPU). Each one removes a
 * hitch or per-frame cost with the same picture and the same play. res / free / players / gc default ON (`&lag_<name>=0` restores the old
 * behaviour for that one); compile and npcfar default OFF (release-2, Dec 1 bench: no gain / slightly worse; `&lag_compile=1` /
 * `&lag_npcfar=1` turn them on). `&lag=0` turns all off. The page's first read is kept (a later history.replaceState that drops the query does not flip a switch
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
 *   lag_npcfar=1    (OFF by default: not identical; was lag_npc until Dec 2) far townsfolk (> 60 m) step their routine every 2nd frame with doubled dt
 * JS-frame fixes (Dec 2 2026, _recovery-nov20/JS-FRAME-PROFILE-DEC2.md + LAG-JS-DEC2.md), default ON, each the same picture and play as off:
 *   lag_npc=0       townsfolk routines search every actor for a partner / a body in the way with Math.hypot; on = the same decisions from
 *                   a list of free actors and squared distances (lib/town/npcBehavior.ts `lean`)
 *   lag_static=1    (OFF by default: identical, but no measured gain, LAG-JS-DEC2) static subtrees are checked against a snapshot and
 *                   walked only when something in them changed (lib/graphics/staticTransforms.ts; dev check `?lag_static_check=1`)
 *   lag_shvis=1     (OFF: no measured gain) the sun's shadow pass skips static subtrees with no shadow caster
 *   lag_cull=1      (OFF: no measured gain) static regions whose box misses the camera are hidden before three's per-object cull
 *   lag_panels=0    panels as before; on = the backpack stays mounted after its first open, memoised HUD icons / minimap
 * Rigs + Look preview (Dec 2 2026, _recovery-nov20/LAG-RIGS-DEC2.md):
 *   lag_lookkeep=0  the Look preview builds a WebGL renderer + compiles its shaders on every open / Look-Backpack switch; on = the last
 *                   closed preview stage is kept hidden (one extra context at most) and reused, fresh rig each opening (components/CharacterPreview.tsx)
 *   lag_rigoff=0    townsfolk shadow volumes swept to y = -8 (viewGate); on = to 3 m under their feet, so more off-view rigs skip the walk + shadow
 *   lag_rigfar=0    townsfolk pose at 10 Hz beyond 20 m at any distance; on (owner Dec 2) = 7.5 Hz beyond 88 m, pose held beyond 170 m
 *                   (`&lag_rigfar_m=a,b`); NOT yet audited (animation audit gate)
 */
export type LagSwitch='res'|'compile'|'free'|'players'|'gc'|'npc'|'npcfar'|'static'|'shvis'|'cull'|'panels'|'lookkeep'|'rigoff'|'rigfar';
/** Switches that stay off unless the URL asks (`&lag_<name>=1`): measured no gain (HITCHES bench, Dec 1) or not identical. */
export const LAG_DEFAULT_OFF:readonly LagSwitch[]=['compile','npcfar','static','shvis','cull'];
function search():string{try{if(typeof window==='undefined'||!window.location)return '';const s=window.location.search;return typeof s==='string'?s:'';}catch{return '';}}
function read(name:LagSwitch,q:string):boolean{const off=LAG_DEFAULT_OFF.includes(name);try{const p=new URLSearchParams(q);if(p.get('lag')==='0')return false;const v=p.get('lag_'+name);return off?v==='1':v!=='0';}catch{return !off;}}
const first=new Map<LagSwitch,boolean>();
/** True when the `name` lag fix is on (default on, except LAG_DEFAULT_OFF). `q`: test a given query string instead of the page's. */
export function lagOn(name:LagSwitch,q?:string):boolean{
 if(q!==undefined)return read(name,q);
 const c=first.get(name);if(c!==undefined)return c;
 const v=read(name,search());if(typeof window!=='undefined')first.set(name,v);return v;
}

/**
 * Comic look, water-heavy places: the sun's shadow map is redrawn every 2nd frame (owner, Nov 28 2026: "go with the beach savings";
 * ROLLOUT-1.md MORNING SUMMARY 7 option C). Sand and sea fill these views, so the comic look's edge savings are small there and the
 * shadow pass (25 to 35 % of the frame, the same in both looks) is the one big lever left.
 *
 * How it stays correct: on a skipped frame three's WebGLShadowMap does not run at all, so `light.shadow.matrix` (only written by
 * `shadow.updateMatrices` inside that pass) still belongs to the map that was drawn: receivers sample last frame's map with last frame's
 * matrix, and static shadows never swim even though islandShadows.ts moves the box (texel-snapped) every frame. What can lag is a moving
 * caster, by one rendered frame. So the map is drawn EVERY frame while anything the eye follows moves fast:
 *  - the local player (any ride) faster than SHADOW_SKIP_LIMITS.speed (a brisk walk; running and flying refresh every frame),
 *  - the camera turning faster than SHADOW_SKIP_LIMITS.turn a frame (the box refits; a pan never shows a stale box edge),
 *  - the player's ball out of the feet faster than SHADOW_SKIP_LIMITS.ball (a kick), a near train moving,
 *  - and never in a lesson / watch view, a joined live match or knockout (players read the ball by its shadow).
 * It rides on the heat system's existing every-2nd-frame cadence (islandHeat.ts setSkip, beside focus mode and the quiet rest).
 *
 * Where: SHADOW_SKIP_PLACES (circles round the measured water-heavy spots). Comic look only; the shipped look never calls this.
 * Switch: `&shadowskip=0` off everywhere, `&shadowskip=1` on everywhere (testing; the speed / match rules still apply),
 * none: on for phones and tablets (the heat-governed devices) inside the places; desktop off (no heat budget there, and its static
 * shadow cache already reuses the scenery's depth when the camera rests).
 */
import {comicOn,urlSearch} from './comicLook';

export type ShadowSkipMode='off'|'auto'|'force';
/** Water-heavy places (world x, z, radius m), from the Nov 28 budget runs (comic / current over 0.82 at the play camera). */
export const SHADOW_SKIP_PLACES=[
 {id:'nutmeg-cove',x:702,z:-84,r:30},// Coral Cay café cove (scatter box 690..714 x -90..-78; spot 705.5, -82.8)
 {id:'kick-about-sands',x:16,z:-228,r:52},// North Beach (scatter box -30..62 x -243..-222; spots 12,-214 / 26,-221 / -14,-219)
 {id:'east-jetty',x:335.5,z:68,r:26},// the harbour's East Jetty
 {id:'summit-nw',x:616,z:101,r:24},// Summit Isle, the north-west view out to sea
] as const;
/** Above these, the map is drawn every frame: m/s (player, ball), radians per frame (camera turn). */
export const SHADOW_SKIP_LIMITS:{speed:number;ball:number;turn:number}={speed:2.2,ball:3,turn:.006};// mutable for play-tests only (window.__fi2.shadowSkip.limits)

let modeCache:ShadowSkipMode|null=null;
/** off: not the comic look, or `&shadowskip=0`; force: `&shadowskip=1`; auto: the place rule (phones only). */
export function shadowSkipMode():ShadowSkipMode{
 if(modeCache===null){let m:ShadowSkipMode='off';try{if(comicOn()){const v=new URLSearchParams(urlSearch()).get('shadowskip');m=v==='0'?'off':v==='1'?'force':'auto';}}catch{m='off';}modeCache=m;}
 return modeCache;
}
export function inShadowSkipPlace(x:number,z:number):string|null{for(const p of SHADOW_SKIP_PLACES)if((x-p.x)**2+(z-p.z)**2<=p.r*p.r)return p.id;return null;}

export type ShadowSkipFrame={phone:boolean;x:number;z:number;/** lesson, watch view, joined live match / knockout */blocked:boolean;
 /** local player ground+air speed, m/s */speed:number;/** camera turn since the last frame, rad */turn:number;/** the player's ball speed, m/s (0 at the feet) */ball:number;trainNear:boolean};
/** Pure: may this frame reuse the previous shadow map (every 2nd frame)? */
export function shadowSkipWanted(mode:ShadowSkipMode,f:ShadowSkipFrame):boolean{
 if(mode==='off'||f.blocked)return false;
 if(f.speed>SHADOW_SKIP_LIMITS.speed||f.turn>SHADOW_SKIP_LIMITS.turn||f.ball>SHADOW_SKIP_LIMITS.ball||f.trainNear)return false;
 return mode==='force'||(f.phone&&inShadowSkipPlace(f.x,f.z)!==null);
}

// CAM-P0 (Dec 16 2026; CAM-P0b: the whole feature is lazy): the camera views' chunk, booted by ONE line in components/Town.tsx when
// lag_camviews is on (`import(...).then(m=>m.boot(CX))`). First-load code is only Town's CX object (the stick axes + one hook) and that
// line. Everything else lives here: the HUD camera button (built here, in Friends' old spot; the nav gets data-camviews, and the CSS in
// IslandSettings.module.css / IslandJobs.module.css moves Friends beside Settings), the chip + four-view list, the C key, the train's
// "Get off" width for Friends' place, the director's frame (read from window.__fi2: the walker, velocity, ride, ball, lessons, match),
// the spring arm's boxes (built from __fi2.world) and the remembered view. No loop of its own: it runs inside Town's frame; the DOM
// checks run at most 5 times a second.
import {fingerId} from '../../fingerId';import {createOwnCams,type LowCam} from './ownCams';
import {createRideClear} from './rideClear';
import {aimHole,holeMaterial,addBoard,addShade,stepShades} from '../viewHole';
import {createDirector,boxGrid,VIEWS,DEFAULT_VIEW,VIEW_LABEL,LOW_FAR,LAND_GUARD,XS_CAP,NEAR_HIDE,type ViewId,type CtlId,type CtlBack,type Frame,type Cam,type ArmCtx,type Box,type Grid,GET_OFF,LOOK,lookShare} from './core';
/* FAR-2: the far layer's code rides in this (lazy) chunk: its own chunk cost +8 B of first load (the webpack runtime's chunk map) */
import {createFarLayer,farComic,type FarLayer} from './far';
import {createTierCtl,tierClass,tierInputs,tierQuery,tierMem,MID} from './tier';/* REL-10: pure, no imports of its own */
import {createContentGate,contentDist,camFar,CAM_FAR,STADIUM_PAD,CONTENT_K,shadowCap,shadowAim,BUDGET,type Node as CNode} from './content';
import {propCamBoxes,carPieces,CAR_CAM,carAxis,vendingCamBoxes,splitEaves,type CarBox} from './props';/* CAM-FIX-6 (C), CAM-FIX-7 */
import {installRoofSlope} from '../roofSlope';import {conductor} from '../../conductor';/* ROOF-1: no imports of its own (nothing first-load) */
import {shore} from '../shoreAll/gate';import {awningBoxes} from './awnings';/* CTL-2 (1): the comic facades' awnings as camera boxes */
import {light2Wanted,light2Look} from './light2';/* LIGHT-2: the round-2 character light values (DARK, ?lag_light2=1) */
import {createRideSoft} from './rideSoft';/* RIDE-SOFT: no imports of its own */
import {gaitFrame} from './gait';/* WALK-1/2: the smooth boot plant + touch accent (player.ts GaitSlot on the local rig) + the ball as drawn, switch on only */
/* CAM-P0b: this chunk imports NOTHING the first-load chunks also use (each shared module made webpack regroup the Game chunk set:
   +330 B gzip before the first frame), and carries its CSS as a string (no CSS chunk = no entry in the webpack runtime's CSS map).
   The numbers below are copies, pinned to their sources by tests/camviews-core.cjs: */
/** lib/town/stadium2Land.ts S2_STADIUM; lib/town/venues.ts STADIUM_VENUE (westParkLayout STADIUM x / z / pitchW / pitchL). */
export const S2={x:-287.5,z:-53.5,bowlW:165,bowlL:205},OLD_STADIUM={x:-205,z:-30,width:63,length:100};
/** CAM-P0c: boxes the wall grid lacks (CAM-SPIKE §B1: the camera went inside the Summit station house and the lighthouse): the station
 *  houses' roofs + walls (lib/town/trainCamClear.ts HOUSES, as axis boxes round the hip roof; `s2` = gone or moved with the new stadium's
 *  rail-stops) and the lighthouse tower to its cap (lib/town/lighthouseGallery.ts LIGHTHOUSE, eastPier.ts JETTY_BEACON). Pinned by
 *  tests/camviews-core.cjs. */
/** CAM-P0c: the new bowl's outer wall for the camera (rotate sweep: Original turned 270 deg at the plaza stood inside the east facade:
 *  a black + grey screen): its footprint to ~28 m (estimate of the facade top; the raise then goes over it). New stadium only. */
export const S2_BOWL_BOX:Box={x:S2.x,z:S2.z,w:S2.bowlW,d:S2.bowlL,floor:-1,top:28};
/** CAM-P0f: the bowl's rounded corners (radius ~46 m: Gate B sits on the corner wall 13.4 / 14 m in from the box corner) as three boxes:
 *  the full box's square corners pulled the Behind you arm to 0 m just outside Gate B (walker hidden). */
const S2_CR=46,S2_CI=13.5;export const S2_BOWL_BOXES:Box[]=[{...S2_BOWL_BOX,d:S2.bowlL-2*S2_CR},{...S2_BOWL_BOX,w:S2.bowlW-2*S2_CR},{...S2_BOWL_BOX,w:S2.bowlW-2*S2_CI,d:S2.bowlL-2*S2_CI}];
/** VIEW-FIX (Dec 31 2026): the bowl's rounded corners (r S2_CR) up to the drawn wall: the boxes above leave up to 12 m of it out, so with the player just outside a corner the lens stood in the stadium, behind the wall's ribs. Slices `w` m wide, 4 m deep;
 *  none at the corner gates (`gate`, deg from the long side's normal: there the way is open). ?shore=1 only (armCtx) */
export const S2_ARC={w:2.4,gate:[35,54]} as const;
export const S2_ARC_BOXES:readonly Box[]=(()=>{const o:Box[]=[],R=S2_CR,{w,gate}=S2_ARC,cx=S2.bowlW/2-R,cz=S2.bowlL/2-R,rad=Math.PI/180;for(const a of [1,-1])for(const b of [1,-1])for(const side of [0,1]){const end=side?R*Math.sin(gate[0]*rad):R*Math.cos(gate[1]*rad);
 for(let u=0;u<end;u+=w){const v=Math.min(w,end-u),m=u+v/2,h=Math.sqrt(R*R-m*m);o.push(side?{x:S2.x+a*(cx+h-2),z:S2.z+b*(cz+m),w:4,d:v,floor:-1,top:28}:{x:S2.x+a*(cx+m),z:S2.z+b*(cz+h-2),w:v,d:4,floor:-1,top:28});}}return o;})();
/** CAM-P0k (audit 2 M8: Close dragged round at the stadium's arrival spot: a dark canopy top in no camera box hid the walker): the new
 *  stadium's overhead pieces (stadium2/dress.ts 6 + storeFronts.ts; baseY 4.2): the Main Entrance's black canopy (5 m out of the east
 *  wall at x -205, 15 m wide, its top 13.35 m), the West Gate's (3.5 m, 13 m wide, 12.75 m) and the two shop awnings + name boards on the
 *  east facade (26 m bands, 7-12 m up). In the roofs grid (new stadium only): Close / a turned Original rise over them, Behind's arm
 *  never ends inside one. */
export const S2_OVERHEAD:readonly Box[]=[{x:-202.5,z:-53.5,w:5,d:15,floor:12.8,top:13.6},{x:-371.75,z:-53.5,w:3.5,d:13,floor:12.2,top:13},
 {x:-205.3,z:-87.5,w:2.6,d:26.5,floor:7,top:12.2},{x:-205.3,z:-19.5,w:2.6,d:26.5,floor:7,top:12.2}];
export const CAM_BOXES:readonly (Box&{s2?:boolean;name?:string})[]=[{x:14.61,z:-198.54,w:11.71,d:7.29,floor:-.45,top:5.49,s2:true},{x:-297.53,z:-30.51,w:7.19,d:11.66,floor:-.45,top:5.49,s2:true},
 {x:160.5,z:217.03,w:11.63,d:6.36,floor:-.45,top:5.49},{x:503.74,z:192.26,w:13.53,d:12.69,floor:.45,top:6.39},/* CAM-P0l: Coral Cay's roof box from 3 m (the walker on the platform stood INSIDE it: no legal lens spot beside him, arm 0.01 m); its house is the solid box at the end */{x:588.66,z:-81.77,w:12.31,d:8.32,floor:3,top:5.49},
 {x:343,z:68,w:7,d:7,floor:-1,top:17.8},
 /* CAM-P0l: Coral Cay station's house walls (its obstacle footprint), solid to the roof */{x:588.7,z:-81.8,w:8.7,d:5.7,floor:-.45,top:5.49},
 /* CAM-FIX-7 (5; audit R2 220-0038: the board filled the screen): the COMMUNITY GARDEN gate board over the path (world.ts sign('COMMUNITY GARDEN',13,1.1,207,2.5,5.5): 13 x 1.1 m, 1.95-3.05 m up; only its two posts are obstacles); named = never a see-through fence */{x:207,z:5.5,w:13.2,d:.3,floor:1.85,top:3.15,name:'garden-sign'}];
/** lib/town/water/waterDepth.ts WATER_LEVEL; lib/graphics/pxClass.ts XS_CLASS_SIZES (@3x). */
export const PARKING=[-3,34,-10,46] as const/* lib/town/venues.ts parkingSurfaceHeight */,WATER_Y=-.43,XS_SIZES:readonly (readonly [number,number])[]=[[375,812],[414,896]];
const xsClass=()=>{try{if(!/iPhone|iPod/.test(navigator.userAgent)||Math.round(devicePixelRatio)!==3)return false;const a=Math.min(screen.width,screen.height),b=Math.max(screen.width,screen.height);return XS_SIZES.some(([x,y])=>x===a&&y===b);}catch{return false;}};
const CSS=`/* CAM-P0l (owner 213 / 214: \"these two btns need more spacing\": the halos of Paths + camera and Friends + Settings touched): the pair gap
   ~0.3 x the 44 px button: 20 px on a desktop row, 13 px on phones, 10 px at <= 380 (the coins bar keeps >= 120 px at 375); the same variable drives both
   pairs, the bar's ends and the train's Get off spacing (one number: they match to the pixel). <= 340 the pairs are stacked (unchanged). */
.town-app:has(nav[data-hud-triggers][data-camviews]){--island-hud-pair-gap:13px}
@media(min-width:600.02px) and (pointer:fine){.town-app:has(nav[data-hud-triggers][data-camviews]){--island-hud-pair-gap:20px}}
@media(max-width:380px){.town-app:has(nav[data-hud-triggers][data-camviews]){--island-hud-pair-gap:10px}}
button[data-cam-ready]{touch-action:manipulation}
.fi-cv-chip{position:fixed;z-index:38;margin:0;box-sizing:border-box;height:30px;padding:0 13px;border:2px solid #fff2cd;border-radius:999px;background:#244d40;color:#fff2cd;font:800 13px/26px var(--font-body,Arial),sans-serif;white-space:nowrap;pointer-events:none;animation:fiCvChip 1.25s ease-out forwards}
/* CAM-P0d: Eye level's ball marker (the ball rides at the walker's feet, under the view): bottom centre, above the thumb stick's top */
.fi-cv-ball{position:fixed;z-index:30;left:50%;bottom:var(--fi-cv-ball-b,24px);width:46px;height:46px;margin-left:-23px;box-sizing:border-box;border:3px solid #fff2cd;border-radius:50%;background:#244d40;pointer-events:none;transition:opacity .25s}
.fi-cv-ball svg{position:absolute;inset:3px}
.fi-cv-ball[data-ball=loose]{opacity:.62}
.fi-cv-ball i{position:absolute;left:50%;top:-12px;width:0;height:0;margin-left:-7px;border:7px solid transparent;border-bottom:9px solid #fff2cd;border-top:0;transform-origin:7px 32px;display:none}
.fi-cv-ball[data-ball=loose] i{display:block}
.fi-cv-ball[data-pulse]{animation:fiCvBall .8s ease-out 3}
@keyframes fiCvBall{0%{transform:scale(1)}35%{transform:scale(1.14)}100%{transform:scale(1)}}
@media(prefers-reduced-motion:reduce){.fi-cv-ball[data-pulse]{animation:none}}
/* CAM-P0d (owner pick pending; default): on a phone row (<=434 px: the fish + fruit counters already hide there) the "N on now" pill
   under Friends shows the number only: "2 on now" touched the coins bar's corner at 375 */
@media(max-width:434.98px){[data-party-open] [data-public-badge][style*="--fi-cv-n"]{font-size:0;padding:0 7px;min-width:20px;box-sizing:border-box;text-align:center}[data-party-open] [data-public-badge][style*="--fi-cv-n"]::before{content:var(--fi-cv-n);font-size:12px}}
@keyframes fiCvChip{0%{opacity:0;transform:translateY(-4px)}12%{opacity:1;transform:none}78%{opacity:1}100%{opacity:0}}
.fi-cv-menu{position:fixed;z-index:38;display:flex;flex-direction:column;gap:4px;box-sizing:border-box;min-width:168px;padding:6px;border:3px solid #fff2cd;border-radius:22px;background:#fff1d3;box-shadow:0 5px 0 #a8863d,0 14px 30px #193f3740}
.fi-cv-item{display:flex;align-items:center;justify-content:space-between;gap:12px;box-sizing:border-box;min-height:44px;padding:0 14px;border:0;border-radius:16px;background:transparent;color:#244d40;font:800 15px/1 var(--font-body,Arial),sans-serif;text-align:left;cursor:pointer;touch-action:manipulation}
.fi-cv-item[aria-checked=true]{background:#244d40;color:#fff2cd}
.fi-cv-item[aria-checked=true]::after{content:'';width:12px;height:7px;margin-top:-3px;border-left:3px solid currentColor;border-bottom:3px solid currentColor;rotate:-45deg}
.fi-cv-item:focus-visible{outline:3px solid #244d40;outline-offset:2px}
@media(hover:hover) and (pointer:fine){.fi-cv-item:not([aria-checked=true]):hover{background:#f4cc7c66}}
@media(prefers-reduced-motion:reduce){.fi-cv-chip{animation-name:fiCvChipStill}@keyframes fiCvChipStill{0%,85%{opacity:1}100%{opacity:0}}}
/* the HUD move (owner: Friends to the right beside Settings, the camera in Friends' old spot): ALL of it lives here, not in the
   first-load CSS files (their growth made Next's splitChunks regroup the Game chunk set: +300 B gzip before the first frame). Same
   selectors as before, CSS-module classes as attributes at the same weight: .triggers = nav[data-hud-triggers], .wallet[data-job-wallet]
   = [data-job-wallet][data-job-wallet], .basketOnly = [class*=basketOnly]. Phones: the coins bar clears two buttons on the right
   (chips hide 52 px sooner); <= 340 px both second buttons drop under their corner; fishing + train hide the camera; Friends sits
   left of the train's Get off pill (--train-exit-w, measured in dom()). */
nav[data-hud-triggers][data-camviews] [data-party-open]{margin-left:auto}
nav[data-hud-triggers][data-camviews] [data-party-open]~button:last-child{margin-left:0}
.town-app[data-fishing] nav[data-hud-triggers][data-camviews] [data-party-open]~button:last-child{margin-left:auto}
nav[data-hud-triggers] [data-cam-view]{position:relative}
nav[data-hud-triggers] [data-cam-view][data-cam-forced]{opacity:.55}
.town-app:is([data-fishing],[data-train-riding]) nav[data-hud-triggers] [data-cam-view]{display:none}
.town-app[data-train-riding]:has([data-train-exit]) nav[data-hud-triggers][data-camviews] [data-party-open]{margin-right:calc(var(--train-exit-w,116px) + var(--island-hud-pair-gap,8px))}
@media(max-width:340px){nav[data-hud-triggers][data-camviews] [data-cam-view]{position:absolute;left:0;top:calc(var(--island-hud-row-height,44px) + 8px)}
nav[data-hud-triggers][data-camviews] [data-party-open]{left:auto;right:0}
nav[data-hud-triggers][data-camviews] [data-party-open]~button:last-child{margin-left:auto}}
@media(max-width:660px),(max-height:480px) and (orientation:landscape),(max-device-width:480px) and (max-aspect-ratio:1/1){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet]{left:calc(var(--hud-bar-left) + var(--btn-icon,44px) + var(--island-hud-pair-gap,8px))!important}.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet]{right:calc(var(--island-hud-edge,18px) + env(safe-area-inset-right,0px) + var(--btn-icon,44px) * 2 + var(--island-hud-pair-gap,8px) * 2)!important}.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open] [data-party-badge]) [data-job-wallet][data-job-wallet]{right:calc(var(--island-hud-edge,18px) + env(safe-area-inset-right,0px) + var(--btn-icon,44px) * 2 + var(--island-hud-pair-gap,8px) * 2 + 1px)!important}}
@media(max-width:340px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet]{left:var(--hud-bar-left)!important}.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet],.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open] [data-party-badge]) [data-job-wallet][data-job-wallet]{right:calc(var(--island-hud-edge,18px) + env(safe-area-inset-right,0px) + var(--btn-icon,44px) + var(--island-hud-pair-gap,8px))!important}}
@media(max-width:486.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet] [class*="basketOnly"]{display:none}}
@media(max-width:498.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet][data-coin-digits="4"] [class*="basketOnly"],.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [class*="basketOnly"]{display:none}}
@media(max-width:505.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [class*="basketOnly"]{display:none}}
@media(max-width:424.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet] [data-fuel] small{display:none!important}}
@media(min-width:487px) and (max-width:506.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet]:not([data-coin-digits="4"]):not([data-coin-digits="5"]) [data-fuel] small{display:none!important}}
@media(min-width:499px) and (max-width:518.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet][data-coin-digits="4"] [data-fuel] small{display:none!important}}
@media(min-width:506px) and (max-width:525.98px){.town-app:not([data-fishing]):has(nav[data-hud-triggers][data-camviews]>[data-party-open]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [data-fuel] small{display:none!important}}
@media(max-width:434.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet] [class*="basketOnly"]{display:none}}
@media(max-width:446.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet][data-coin-digits="4"] [class*="basketOnly"],.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [class*="basketOnly"]{display:none}}
@media(max-width:453.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [class*="basketOnly"]{display:none}}
@media(max-width:372.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet] [data-fuel] small{display:none!important}}
@media(min-width:435px) and (max-width:454.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet]:not([data-coin-digits="4"]):not([data-coin-digits="5"]) [data-fuel] small{display:none!important}}
@media(min-width:447px) and (max-width:466.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet][data-coin-digits="4"] [data-fuel] small{display:none!important}}
@media(min-width:454px) and (max-width:473.98px){.town-app:not([data-fishing]):not(:has(nav[data-hud-triggers]>[data-party-open])):has(nav[data-hud-triggers][data-camviews]) [data-job-wallet][data-job-wallet][data-coin-digits="5"] [data-fuel] small{display:none!important}}
@media(max-width:340px){.town-app:has(nav[data-hud-triggers][data-camviews]):not(:has(nav[data-hud-triggers]>[data-party-open])) .hud-stack{top:calc(var(--island-hud-row-top) + 2 * var(--island-hud-row-height) + 8px + var(--island-hud-row-gap))}}`;
const styles={chip:'fi-cv-chip',menu:'fi-cv-menu',item:'fi-cv-item'};
function css(){if(document.getElementById('fi-cv-css'))return;const st=document.createElement('style');st.id='fi-cv-css';st.textContent=CSS;document.head.appendChild(st);}

/** CAM-SH: hide the player's own foot ring (camera views on, every view)? Not in its "hidden behind a building" state (depth test off:
 *  the orange X-ray ring + pin = where you are). Pure (tests/camviews-core.cjs 24). */
export function hideFootRing(r:object,view?:string){const m=(r as {material?:{depthTest?:boolean}}).material;return !m||m.depthTest!==false||view!=='classic';}
/** RING-2 (owner Dec 18: "i'm still seeing the player ring"): the layer the hidden foot ring is moved to. CAM-FIX-5 used layer 1 (mask 2),
 *  but Town's camera ENABLES layer 1 for the sky dome (Town.tsx skyDome: camera.layers.enable(1)), so the ring was still drawn. Layer 27:
 *  used by nothing (1 sky, 29 static shadow cache, 31 room first-use / bean heads). */
export const RING_OFF_MASK=1<<27;
/** CAM-SH: the player's own effects (by object name; tests/camviews-sh.cjs checks every name exists in its module): jet downwash puffs,
 *  flight streaks / heli wake, ride dust, landing dust, the sonic burst, the pack break-up, the parachute glide trail, the swim splash. */
export const PLAYER_FX=['jetpack-downwash','flying-car-trail','helicopter-wake','ride-dust-trail','landing-dust','jetpack-sonic-burst','jetpack-breakup','parachute-glide-trail','ride-splash'] as const;
/** CAM-SH: 1 with the lens 2.5 m or more from the head, 0 at 0.8 m, smooth between. */
export const LENS_FADE={from:.8,to:2.5} as const;
/** CAM-SH: the player's effects' render order with the camera views on (above every world label; transparent pass only) */
export const FX_ORDER=20;
/** CAM-FIX-5 (RC-51 smoke: switching to Eye level in flight, the flyer still drawn ~0.7 s, filling the frame as the lens came in): in Eye
 *  level flying the flyer + pack go once the lens is within LENS_FADE.to of the head (k < 1) or the blend is past EYE_FLY_HIDE: hidden before
 *  the lens reaches the body, never drawn once the blend has ended */
export const EYE_FLY_HIDE=.55;
export const eyeFlyGone=(k:number,blend:number)=>k<1||blend>=EYE_FLY_HIDE;
export function lensFade(dist:number){const u=Math.max(0,Math.min(1,(dist-LENS_FADE.from)/(LENS_FADE.to-LENS_FADE.from)));return u*u*(3-2*u);}
type Inst={isInstancedMesh?:boolean;count:number;instanceMatrix:{array:Float32Array|number[];needsUpdate:boolean}};
/** CAM-SH: an instanced effect's instances within LENS_FADE.to of the lens shrink about their own centre (scale x lensFade). The effects
 *  rewrite every matrix each frame they are drawn, so this never compounds. Pure on the array (tests). */
export function nearFade(o:Inst,cx:number,cy:number,cz:number){if(!o.isInstancedMesh)return 0;const a=o.instanceMatrix.array;let n=0;
 for(let i=0;i<o.count;i++){const j=i*16,dx=a[j+12]-cx,dy=a[j+13]-cy,dz=a[j+14]-cz;if(dx*dx+dy*dy+dz*dz>=LENS_FADE.to*LENS_FADE.to)continue;const k=lensFade(Math.hypot(dx,dy,dz));for(let q=0;q<11;q++)if(q!==3&&q!==7)a[j+q]*=k;n++;}
 if(n)o.instanceMatrix.needsUpdate=true;return n;}
export const CAM_VIEW_KEY='fi2-camview-v1';
type V3={x:number;y:number;z:number};
type Fi2={vehicle?:{root:{visible:boolean}};shadowFit?:{areaCap:number;setAreaCap(c:number):void};rooftop?:{surface(x:number,z:number,from:number):number};player?:{root:{position:V3;rotation:{y:number};visible:boolean}};velocity?:{x:number;z:number};rideRef?:{current:string};
 liveJoin?:{joined?:boolean};lessonPass?:{phase?:unknown};walkBall?:{state:{mode:string;x:number;y:number;z:number;yaw:number}};
 emoteTest?:{moveFx?:{s:unknown}};dive?:{diving?:boolean};
 world?:{walls?:Box[];roofObstacles?:Box[];obstacles?:Box[];canopies?:{x:number;z:number;w:number;d:number;height:number}[];assets?:{kind:string;x:number;z:number;w?:number;visualW?:number;canopyHeight?:number;/** trees on a hill: their canopyHeight counts from sea level */baseY?:number}[]};
 trains?:{roofAt(x:number,z:number,out:{k:number;x:number;u:number;y:number},pad?:number):boolean};water?:{swimming?:boolean;state?:{phase?:string;eyeY?:number}};waterProbe?:{level?:number};rideSplash?:{mesh?:{visible:boolean}}};
export type CX={c:number;s:number;/** REL-7 (h): the heading a standing body faces after a drag (Town: motion facing) */y?:number;/** BOOST-2: the heading a dash goes along (flying, Behind you / Eye level) */b?:number;/** BOOST-2: Town's velocity (window.__fi2.velocity is dev-only) */v?:{x:number;z:number};/** RING-2: the party's 'do not draw my colour ring' flag (lib/multiplayer: meRingOff), handed over by Town */m?:{on:boolean};f?:(c:never,p:number)=>void;/** ROOF-1: Town's rooftop surfaces (never on window off localhost: debug-hooks rule) */r?:RoofRt;/** LIGHT-1: the beans' low-view light switch (lib/graphics/beanLow.ts, first-load: handed over by Town, not imported) */l?:(on:boolean,look?:{A:readonly number[];B:readonly number[];C?:readonly number[];D?:readonly number[]})=>boolean};
type RoofRt={/** ONE-ARM: the bare ground (Town: venues.ts fieldSurfaceHeight; no import here) */soil?(x:number,z:number):number;/** CONTACT-1: how far the player is drawn under the walk height (Town: drawnFloor.ts standing; no import here) */standing?:{drop:number};surface(x:number,z:number,from:number):number;L?:{x:number;z:number;w:number;d:number;height:number}[]};
/** ROOF-1: the walkable surface: __fi2.rooftop (dev hosts) or Town's own (CX.r, every host: on futbolisland.app __fi2.rooftop is absent,
 *  so the views had no ground / floor there before ROOF-1). */
let RT:RoofRt|null=null;const rtop=():RoofRt|undefined=>((g.__fi2?.rooftop as RoofRt|undefined)??RT??undefined);/* Town passes its PerspectiveCamera-typed object */
 /* The west cliffs (?shore=1): who is more than 3 m under a rock's top finds the sea there, not the rock (the arch: shoreWest/index.ts groundFor), and bare rock is no ground at all. So on a leap off a brink, and for a swimmer at a cliff's foot, the arm went into the stone: the player
    hidden, then the rock from inside (audit, Dec 31 2026). The arm knows the rock itself, but for what hangs over it (the arch). Asked with the ground, so held cell by cell; the switch's global read as it stands, as RIDE-SOFT below. */
 /* CLIFF-CAM: the bare ground for the far views, the same whoever asks: in the west the rock's top (not the stairs, not the sea under the arch), elsewhere the walked ground without roofs and decks */
 const west=(x:number)=>x>-344?undefined:(globalThis as {__fiCove?:{WEST?:{rock?:(x:number,z:number)=>number;belly?:(x:number,z:number)=>number}}|null}).__fiCove?.WEST;
 const HILL={top:(x:number,z:number)=>{const t=west(x)?.rock?.(x,z)??NaN;return t===t?t:x>=PARKING[0]&&x<=PARKING[1]&&z>=PARKING[2]&&z<=PARKING[3]?-99:rtop()?.soil?.(x,z)??-99;},belly:(x:number,z:number)=>west(x)?.belly?.(x,z)??NaN};
 let feet=0;const westRock=(x:number,z:number)=>x>-344?NaN:(globalThis as {__fiCove?:{WEST?:{rockTop?:(x:number,z:number,h:number)=>number}}|null}).__fiCove?.WEST?.rockTop?.(x,z,feet)??NaN;
type G=typeof globalThis&{__ct?:unknown;__fiCV?:Runtime;__fi2?:Fi2;__fiStadium2Land?:{S2RT?:{hub?:{view:()=>string}|null}}|null};
const g=globalThis as G;
/** Places that keep their own camera (owner Dec 16): the stadium that is actually in the world. CAM-P0c: the new stadium (its land
 *  chunk is up) = the bowl's footprint + its own inside zones (hub view 'inside': the gate tunnels, the concourse) only: the plaza, the
 *  globe pool, the east square and the road are open island (all four views). The old stadium only without it. */
const s2Land=()=>g.__fiStadium2Land?.S2RT as {hub?:{view:()=>string}|null;mod?:unknown}|undefined;
/** CAM-P0g: over the bowl's footprint + `pad` m (the content gate's "follows the bowl" test; no module yet = the box) */
function inBowl(x:number,z:number,pad:number){const rt=s2Land(),ib=(rt?.mod as {inS2Bowl?:(x:number,z:number,m:number)=>boolean}|null|undefined)?.inS2Bowl;
 return rt?(ib?ib(x,z,-pad):Math.abs(x-S2.x)<S2.bowlW/2+pad&&Math.abs(z-S2.z)<S2.bowlL/2+pad):Math.abs(x-OLD_STADIUM.x)<OLD_STADIUM.width/2+pad&&Math.abs(z-OLD_STADIUM.z)<OLD_STADIUM.length/2+pad;}
const ZH={on:false,t:9};
/** CAM-P0k (owner Dec 17, 208: "make sure the camera carries to walking on the live game as well"): the pitch + its apron (to the first
 *  rows: sides 40 m, ends 57.5 m from the centre, layout.ts sides.inner, less 2 m) are open to the CHOSEN view; the rest of the bowl
 *  (rows, concourse, tunnels, gate passages, shop rooms) keeps the stadium's own cameras. Hysteresis: the claim is taken only `m` m off
 *  the zone, given back only `m` m into it (with ST_HYST.dwell). Pure (tests/camviews-core.cjs 23c). */
export const PITCH_ZONE={hx:36,hz:53.5,m:1.5};/* build 2: the claim is taken 2.5 m before the first rows / the tunnel mouth (was at the mouth: one steep frame) */
export function onPitch(x:number,z:number,m:number,c:{x:number;z:number}=S2){return Math.abs(x-c.x)<PITCH_ZONE.hx+m&&Math.abs(z-c.z)<PITCH_ZONE.hz+m;}
/** CAM-P0k (owner 207: the exhibition not drawn from the rim): the match's effects are drawn whenever the camera can see the pitch: within
 *  the bowl's outline + 30 m, or over the rim within `D` + 100 m of the centre. Pure (23d). */
export function seesPitch(camIn30:boolean,camY:number,distC:number,D:number){return camIn30||camY>ST_HYST.rimY&&distC<D+100;}
/** CAM-P0i: the hand-over rule (pure: tests/camviews-core.cjs 21): `deep` = far enough in to take, `still` = not yet far enough out to give
 *  back; one change per ST_HYST.dwell s. `s.t` counts the time since the last change (the caller adds dt). */
export function zoneHold(s:{on:boolean;t:number},deep:boolean,still:boolean,dt:number){s.t+=dt;const want=s.on?still:deep;if(want!==s.on&&s.t>=ST_HYST.dwell){s.on=want;s.t=0;}return s.on;}
/** CAM-P0j (audit 2, M1: from the stands the bowl was not drawn: 'stadium2-inner' hidden for 40-60 s after an earlier visit): the bowl's
 *  inner shell is drawn whenever the walker or the camera is inside the outline (the stadium's own rule, mount.ts: inside / air = drawn);
 *  a hide left on it by anyone is undone here. Pure (tests/camviews-core.cjs 22a). Returns true when it repaired. */
export function bowlGuard(inner:{visible:boolean}|null|undefined,walkerIn:boolean,camIn:boolean){if(!inner||inner.visible||!(walkerIn||camIn))return false;inner.visible=true;return true;}
export const BOWL_GUARD={repairs:0};
function stadiumHeld(x:number,z:number,y:number,fly:boolean,dt:number){const rt=s2Land();let deep:boolean,still:boolean;
 if(rt){const ib=(rt.mod as {inS2Bowl?:(x:number,z:number,m:number)=>boolean}|null|undefined)?.inS2Bowl,box=(m:number)=>Math.abs(x-S2.x)<S2.bowlW/2-m&&Math.abs(z-S2.z)<S2.bowlL/2-m,inn=(m:number)=>ib?ib(x,z,m):box(m);
  const hub=rt.hub?.view()==='inside'&&inn(0);deep=(inn(ST_HYST.enter)||hub)&&!onPitch(x,z,PITCH_ZONE.m);still=(inn(-ST_HYST.leave)||hub)&&!onPitch(x,z,-PITCH_ZONE.m);}
 else{const box=(m:number)=>Math.abs(x-OLD_STADIUM.x)<OLD_STADIUM.width/2+28-m&&Math.abs(z-OLD_STADIUM.z)<OLD_STADIUM.length/2+28-m;deep=box(ST_HYST.enter);still=box(-ST_HYST.leave);}
 if(fly&&y>ST_HYST.rimY){deep=false;still=false;}
 return zoneHold(ZH,deep,still,dt);}
function inStadium(x:number,z:number){
 const rt=s2Land();
 /* CAM-P0f: the bowl's real (rounded) outline + 2 m once its module is up (was the 165 x 205 box: at Gate B the hold lasted to ~18 m out) */
 if(rt){const ib=(rt.mod as {inS2Bowl?:(x:number,z:number,m:number)=>boolean}|null|undefined)?.inS2Bowl;return (ib?ib(x,z,-2):Math.abs(x-S2.x)<S2.bowlW/2&&Math.abs(z-S2.z)<S2.bowlL/2)||rt.hub?.view()==='inside';}
 return Math.abs(x-OLD_STADIUM.x)<OLD_STADIUM.width/2+28&&Math.abs(z-OLD_STADIUM.z)<OLD_STADIUM.length/2+28;
}
/** DOM flags set by the modes that own the camera (globals.css uses the same ones). */
const DOM_CLAIMS:[string,string][]=[['fishing','.town-app[data-fishing]'],['practice','.town-app[data-practice]'],['match','.town-app[data-live-join]'],['train','.town-app[data-train-riding]'],['gashapon','html[data-gashapon-open]']];
/** CAM-FIX-6: no saved choice (absent / invalid / storage blocked) = DEFAULT_VIEW (Behind you); a saved choice wins (Original stays Original) */
export const savedView=(v:string|null|undefined):ViewId=>(VIEWS as readonly string[]).includes(v??'')?v as ViewId:DEFAULT_VIEW;
const safeGet=()=>{try{return savedView(localStorage.getItem(CAM_VIEW_KEY));}catch{return DEFAULT_VIEW;}};
const safeSet=(v:ViewId)=>{try{localStorage.setItem(CAM_VIEW_KEY,v);}catch{/* private mode: not remembered */}};

/** The spring arm's boxes (CAM-SPIKE §B1: the camera went inside things the wall grid lacks): Town's walls / roof rails / obstacles, plus
 *  a crown over every trunk-sized obstacle (trees: the trunk collider alone let the arm pass through the canopy) and the canopies
 *  (awnings, landable slabs) as thin slabs. Rebuilt only when the world's lists grow (the baked data arrives after the first frames). */
/** Ground under the arm: the game's own walkable surface at or below the walker's level (terrain, Summit, pitches; not roofs above). */
let groundFrom=0,floorY=0,waterFloor=-50,trainNear=false;
/** CAM-P0i: crowns from the island's own tree list (world.assets: the crown's reach + height): the old rule (every square 0.3-0.7 m
 *  obstacle is a tree) took the plaza's lamp posts for trees: a 3.2 m crown box at the moped / bike spots pulled the arm to the
 *  handlebar (audit 3, 8), while the park's trees (1 m trunks) had none: the lens rose INTO their crowns (audit 7: the dark sheet is the
 *  crown's inked outline seen from inside). Box: 80 % of the reach, from max(2.1, height - 0.55 x reach) to height + 0.9 over its ground. */
/** ONE-ARM: the crown of a tree that stands on a hill, from its record (measured against all 206 drawn ones, Dec 22 2026): q = trunk over crown width tells the forms apart: a slim column (.104) and a pine (.156) have leaves
 *  nearly down to the ground, the round and wide ones over the lower third; palms as everywhere. top = the drawn top (on the main island it is the ball's rest, .7 m under it) */
export function hillCrown(kind:string,x:number,z:number,q:number,vw:number,base:number,top:number):Box&{low?:boolean}{const h=top-base,palm=kind==='palm',slim=!palm&&q<.112,r=vw*(slim?.6:CROWN.reach);
 return {x,z,w:r,d:r,low:!palm,floor:palm?Math.max(base+Math.min(CROWN.floor,h*.6),top-vw*CROWN.drop):top-h*(slim||q>.151?.79:.65),top:top+(palm?CROWN.top:.2)};}
export const CROWN_KINDS=new Set(['tree','palm','fruit-tree','small-tree']),CROWN={reach:.8,floor:2.1,drop:.55,top:.9,/** a broad tree's lowest leaves, as a share of its height (measured on 150 drawn ones: .40 to .56) */hang:.42};
/** Weeping willows (comicParkDress.ts, kind 3): x, z of the trunk's head, height. Their strands hang nearly to the ground, so for the lens they are a wall, as a pine is; no other list knows them. ?shore=1 only */
export const WILLOWS:readonly (readonly [number,number,number])[]=[[-188.15,96.74,6.6]];
const TRAIN_OUT={k:0,x:0,u:0,y:0};
/** CAM-FIX-7 (2): the cars of the trains within CAR_REACH m, as camera boxes in the walls grid (props.ts carPieces), refilled every frame
 *  while a train is near (trainNear: the usual frame has none and does nothing). From the train system's own car matrices
 *  (trainRunning.ts carMatrixOf: the logical car, no rattle); a 16-float shim stands in for THREE.Matrix4 (no three import here). */
export const CAR_REACH=45,/** CAM-4 (1): m/s */CAR_MOVING=.5;
/** a collider marked noCam (lib/town: boards, lamps, pots, barrels, bollards) is solid for the player and nothing to the camera */
const seen=(o:object)=>!(o as {noCam?:boolean}).noCam;
const CARS:CarBox[]=[];/* ONE-ARM: where each car was, for its direction */const carAt:{x:number;z:number;s:number}[]=[];
/* CAM-FIX-9 (6; AUDIT-R3 C2: a waiting islander between the lens and the player filled the middle of the picture): the characters the frame
   scan found (beans: townsfolk, field players, other players; rescanned every 4 s), read where they stand now for the director's side-step */
let folkSrc:readonly {visible:boolean;matrixWorld:{elements:ArrayLike<number>}}[]=[];const FOLK_OUT:{x:number;y:number;z:number}[]=[];
export function folkNear(src:readonly {visible:boolean;matrixWorld:{elements:ArrayLike<number>}}[],x:number,z:number,r:number,out=FOLK_OUT){out.length=0;for(const b of src){if(!b.visible)continue;const m=b.matrixWorld.elements;if(Math.abs(m[12]-x)<=r&&Math.abs(m[14]-z)<=r)out.push({x:m[12],y:m[13],z:m[14]});}return out;}
const carM={elements:new Float64Array(16),makeBasis(x:V3,y:V3,z:V3){const e=this.elements;e[0]=x.x;e[1]=x.y;e[2]=x.z;e[4]=y.x;e[5]=y.y;e[6]=y.z;e[8]=z.x;e[9]=z.y;e[10]=z.z;return this;},setPosition(x:number,y:number,z:number){const e=this.elements;e[12]=x;e[13]=y;e[14]=z;return this;}};
/** AUDIT20-FIX item 5 (owner Dec 20: "allow changing camera when riding on the train"): on a moving train's roof (Town roofCamOn, frame pass 2)
 *  the chosen view runs (Behind you / Close / Eye level follow the walker, whom the roof carries every frame); false = the old 'roof'
 *  claim (Original only, the camera button greyed). */
export const ROOF_VIEWS=true;
/** AUDIT20-FIX item 5: `ride` = the train whose roof the walker stands on (Town roofRide.k): its cars are part of the walker (no box: no pull-in / crane off the car under the feet) */
export function fillCars(T:{states?:readonly unknown[];carMatrixOf?(k:number,c:number,out:never):unknown}|undefined,px:number,pz:number,out:CarBox[]=CARS,ride=-1,/** ONE-ARM: the two cars are one closed body: no window between them */join=false){out.length=0;if(!T?.carMatrixOf||!T.states)return out;
 for(let k=0;k<T.states.length;k++)if(k!==ride)for(let c=0,ex=0,ez=0,eu=0,ev=0,en=0;c<2;c++){T.carMatrixOf(k,c,carM as never);const e=carM.elements;if(Math.abs(e[12]-px)+Math.abs(e[14]-pz)>CAR_REACH)continue;const l=Math.hypot(e[8],e[10])||1,n0=out.length;carPieces(e[12],e[13],e[14],e[8]/l,e[10]/l,out);
  if(join){const u=e[8]/l,v=e[10]/l;if(en){/* from the end of the first car to the end of this one */const s=(ex-e[12])*u+(ez-e[14])*v>0?1:-1,q=(e[12]-ex)*eu+(e[14]-ez)*ev>0?1:-1,H=CAR_CAM.len/2,ax=ex+eu*q*H,az=ez+ev*q*H,bx=e[12]+u*s*H,bz=e[14]+v*s*H,p=Math.hypot(ax-bx,az-bz)/2+.1;if(p<1.2)out.push({name:'train-car',x:(ax+bx)/2,z:(az+bz)/2,w:2*(Math.abs(u)*p+Math.abs(v)*CAR_CAM.half),d:2*(Math.abs(v)*p+Math.abs(u)*CAR_CAM.half),floor:e[13]+CAR_CAM.floor,top:e[13]+CAR_CAM.top,ux:u,uz:v});}en=1;ex=e[12];ez=e[14];eu=u;ev=v;}
  /* CAM-4 (1): a MOVING car (the train's own speed) is an object for the crane / lift (core.ts isArch), still solid for the lens */const v=Math.abs((T.states[k] as {v?:number}).v??0),q=carAt[k*2+c]??(carAt[k*2+c]={x:e[12],z:e[14],s:1}),go=(e[12]-q.x)*e[8]+(e[14]-q.z)*e[10];if(go)q.s=Math.sign(go);q.x=e[12];q.z=e[14];
  if(v>CAR_MOVING)for(let i=n0;i<out.length;i++){const o=out[i] as CarBox&{vx?:number;vz?:number};o.mv=true;/* ONE-ARM: which way it goes (m/s) */o.vx=e[8]/l*q.s*v;o.vz=e[10]/l*q.s*v;}}
 return out;}
/** the walls grid + the cars (one array per query, as boxGrid's own) */
const withCars=(a:Grid):Grid=>({query(x,z,r){const o=a.query(x,z,r);if(!CARS.length)return o;for(const c of CARS)if(Math.abs(c.x-x)<=c.w/2+r&&Math.abs(c.z-z)<=c.d/2+r)o.push(c);return o;}});
/** CAM-STATION: the sand castles' part of the obstacles (lib/sand/sandIsland.ts SAND_CAM, on globalThis: no shared module). Their boxes come and go while the
 *  player walks (170 m round each beach): they are not in the camera's grid and not in its key (each push rebuilt every grid, ~13 ms on a Mac); the
 *  boulders are asked live, at their drawn height. */
const sandCam=()=>(globalThis as {__fiSandCam?:{n:number;rocks:Box[]}}).__fiSandCam;
export const withSand=(a:Grid,rocks:()=>readonly Box[]|undefined=()=>sandCam()?.rocks):Grid=>({query(x,z,r){const o=a.query(x,z,r),l=rocks();if(l)for(const c of l)if(Math.abs(c.x-x)<=c.w/2+r&&Math.abs(c.z-z)<=c.d/2+r)o.push(c);return o;}});
/** CAM-FIX-6 (D): read by the far globe (globalThis.__fiCamFar; never set with the switch off) */
const CAMFAR={far:0};(g as {__fiCamFar?:{far:number}}).__fiCamFar=CAMFAR;
/** CTL-2 (1): the comic look is on (lib/graphics/comicLook.ts comicOn, copied: this chunk shares no module with first load): the awnings are comic paint */
export function comicLook(){try{const look=new URLSearchParams(typeof location==='undefined'?'':location.search).get('look');let def=false;try{def=process.env.NEXT_PUBLIC_LOOK_DEFAULT==='comic';}catch{/* no process (tests) */}return look==='comic'||def&&look!=='classic';}catch{return false;}}
/** REL-9 (Dec 19, browser check): the CTL-2 awning camera boxes made the Nursery / the Corner WORSE than live (turn on the spot under the
 *  Nursery awning: the view followed 32 % of the turn vs 98 %; walk-away 2.85 s vs 0.05; the Corner: the walker off screen 43 frames vs 4,
 *  walk-away 1.03 s vs 0.05) and the walker was still hidden behind the awning at 180 deg in both: dropped (off) until the awning case
 *  has a better answer. awnings.ts stays (lazy chunk; tests/ctl2.cjs C1 keeps the table true to the facades). */
export const CTL2_AWNINGS=false;
const risen=<B extends Box>(l:readonly B[]):B[]=>{const S=shore();return S?l.map(b=>{const u=S.townLift(b.x,b.z);return u?{...b,floor:(b.floor??0)+u,top:(b.top??0)+u}:b;}):l as B[];};/* ?shore=1: boxes written with today's heights stand on the raised town and stadium */
let cwCan:Grid|undefined;const cwCanopyGrid=()=>cwCan??=boxGrid(risen(awningBoxes()));/* CAM-WALLS: built once (122 rows) */
function armCtx(awn=true/* CTL-2: the awning boxes (not for ?ctl=a: today's scheme bit for bit) */){
 let key='',ctx:ArmCtx|undefined;
 return ()=>{const w=g.__fi2?.world;if(!w)return ctx;const P0=g.__fi2?.player?.root.position,pin=!!s2Land()&&!!P0&&inBowl(P0.x,P0.z,0);/* CAM-P0k: inside the bowl its solid camera box is not a wall (Close on the pitch rose to a top-down view) */
  const vend=(g.__fi2 as {vending?:{entries?:readonly {box?:never}[]}}|undefined)?.vending?.entries??[];
  const k=`${w.walls?.length}:${w.roofObstacles?.length}:${(w.obstacles?.length??0)-(sandCam()?.n??0)}:${w.canopies?.length}:${w.assets?.length}:${!!s2Land()}:${pin}:${vend.length}`;if(k===key)return ctx;key=k;
  const slabs:Box[]=[];for(const c of w.canopies??[])slabs.push({x:c.x,z:c.z,w:c.w,d:c.d,floor:c.height-.35,top:c.height+.3});const slabG=boxGrid(slabs);
  /* CAM-P0j (audit 2, M5: the plaza palms' crowns from 2.1 m (the arm pulled to 0.33): the walkable surface counts every landable deck /
     canopy whatever its height (rooftopTravel surface: landableDeckHeight ignores `from`), so a crown under a deck, and the arm's "ground"
     under an awning, read the deck. A surface that IS a slab's top is not ground: the lowest surface just outside the slab is */
  const onSlab=(x:number,z:number,y:number)=>slabG.query(x,z,0).some(b=>Math.abs((b.top??0)-.3-y)<.6&&Math.abs(x-b.x)<=b.w/2&&Math.abs(z-b.z)<=b.d/2);
  const crowns:Box[]=[],sf=rtop(),hillTrees=oneWanted(),S=shore();for(const a of w.assets??[])if(CROWN_KINDS.has(a.kind)&&a.visualW&&a.canopyHeight){if(hillTrees&&a.baseY!==undefined){/* ONE-ARM: their height counted twice (72 trees on Summit, the Cay and the main island stood up to 50 m too high for the camera: one filled half the picture and hid the player) */crowns.push(hillCrown(a.kind,a.x,a.z,(a.w??0)/a.visualW,a.visualW,a.baseY,a.canopyHeight));continue;}let gy=Math.max(0,sf?.surface(a.x,a.z,-Infinity)??0);if(gy>0&&onSlab(a.x,a.z,gy)){const o=a.visualW+1;gy=Math.max(0,Math.min(...[[o,0],[-o,0],[0,o],[0,-o]].map(([u,v])=>sf?.surface(a.x+u,a.z+v,-Infinity)??0)));}const r=a.visualW*CROWN.reach;const ch=a.canopyHeight-(S?.townLift(a.x,a.z)??0)/* a height over their own ground: with the raised town (raiseRecords) it carries the lift already, and the crowns stood that much too high for the lens: it went through the leaves */;crowns.push({x:a.x,z:a.z,w:r,d:r,floor:gy+Math.max(CROWN.floor,ch-a.visualW*CROWN.drop),top:gy+ch+CROWN.top,...(S&&a.kind==='tree'?{hang:gy+(ch+.7)*CROWN.hang,trunk:Math.max(.25,(a.w??0)*.55)}:{})} as Box);}if(S)for(const [x,z,h] of WILLOWS){const y=sf?.surface(x,z,-Infinity)??0,r=h*.92*CROWN.reach;crowns.push({x,z,w:r,d:r,floor:y+h*.1,top:y+h*1.05,low:true} as Box);}
  const tr=()=>g.__fi2?.trains;
  /* CAM-FIX-6 (C): camera-only boxes for the station / halt name boards, the halts' shelters (wall + lean-to roof) and the beach umbrellas, from the train obstacles + the beach prop list that built them (props.ts) */
  const pc=propCamBoxes((w.obstacles??[]) as never,(w.assets??[]) as never,(x,z)=>Math.max(0,sf?.surface(x,z,-Infinity)??0));
  const cb=splitEaves(risen(CAM_BOXES.filter(b=>!(b.s2&&s2Land()))),(w.obstacles??[]) as never);/* CAM-FIX-7: the houses solid, their eaves roof */
  ctx={walls:withSand(withCars(boxGrid([...(w.walls??[]).filter(seen)/* noCam: a board, a lamp, a pot that is solid for the player only */,...vendingCamBoxes(vend),...cb.walls,...(s2Land()&&!pin?risen(S?[...S2_BOWL_BOXES,...S2_ARC_BOXES]:S2_BOWL_BOXES):[]),...pc.walls])),()=>(globalThis as {__fiHouseCam?:readonly Box[]}).__fiHouseCam/* the house on stilts (lib/town/stilt/camera.ts): its walls, roofs and floors, known when it is there */),roofs:boxGrid([...(w.roofObstacles??[]).filter(seen),...cb.roofs,...slabs,...(s2Land()?risen(S2_OVERHEAD):[]),...pc.roofs,...(awn&&CTL2_AWNINGS&&comicLook()?risen(awningBoxes()):[])]),crowns:boxGrid(crowns),obs:withSand(boxGrid((w.obstacles??[]).filter(o=>!(o as {sand?:boolean}).sand&&seen(o)))),
   ground:(x,z)=>{let y=rtop()?.surface(x,z,groundFrom)??-50;if(y>floorY+.8&&onSlab(x,z,y))y=floorY;/* CAM-P0j: a deck / awning top over the arm is no ground */const t=westRock(x,z);if(t>y)y=t;return Math.max(y,waterFloor);},soil:(x,z)=>x>=PARKING[0]&&x<=PARKING[1]&&z>=PARKING[2]&&z<=PARKING[3]?-99/* the parking house is a house */:rtop()?.soil?.(x,z)??-99,brink:(x,z,y)=>{const t=x>-344?NaN:westRock(x,z);return t===t?y>t+1.2:x<-344&&!!(globalThis as {__fiCove?:{WEST?:unknown}|null}).__fiCove?.WEST;},floor:()=>floorY,canopy:awn&&comicLook()?cwCanopyGrid():undefined/* CAM-WALLS: the awnings as roofs to go under (never walls) */,
   vehicle:(x,y,z)=>{if(!trainNear)return false;const T=tr();return !!T&&T.roofAt(x,z,TRAIN_OUT,.3)&&y<TRAIN_OUT.y+.3&&y>TRAIN_OUT.y-4.8;},
   /* CAM-FIX-7 (2): the platform's long axis while a train stands / passes within 8 m (Get off faces along it) */axis:(x,z)=>CARS.length?carAxis(CARS,x,z,GET_OFF.r):null,folk:(x,z,r)=>folkNear(folkSrc,x,z,r)};
  return ctx;};
}
/** CAM-P0i (audit 5 + 14: the view flipped high / low three times in 6 s at the bowl's edge; flying along the outline flapped): the
 *  stadium's own camera only >= `enter` m inside the outline, given back only >= `leave` m outside it, at most one change per `dwell` s;
 *  over the rim in the air (> rimY) the bowl never claims (flying over is open island) unless the flyer comes down inside it. */
export const ST_HYST={enter:1.5,leave:3,dwell:.6,rimY:26};
const AIM_OFF=.35,PROMPT={r:16,up:13/* CAM-FIX-5 (audit 3B fault 3: no Enter at the Coaches Centre in Behind / Eye): its anchor is 11.8 m up (Town.tsx entries), over the old 11 m: never placed */,y:-.25,top:.7}/* CAM-P0j (audit 2, 18: the Arcade / Museum / Coaches "Enter" anchors sit 6-10 m up the facade, 12-15 m off) */,PR={on:false,cam:null as unknown,x:0,y:0,z:0};type ProjProto={project:(c:unknown)=>V3;__cv?:boolean};let projOf:ProjProto|null=null;
const PLAY=new Set(['charging','windup','shot','juggle','wall-juggle','sky']);

const MOVE_KEYS=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);
const CAM_SVG='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2.5" y="7" width="13" height="10" rx="2.5"/><path d="m15.5 11 6-3.2v8.4l-6-3.2"/></svg>';

/* CAM-P0c: name tags, talk cards and prompts (sprites drawn over the world: depthTest off) were sized for the top-down view: in Close
   / Behind you / Eye level the "Mr. Okafor" card filled a corner and was cut by the screen edge. While a view other than Original is
   drawn, every such sprite is (a) capped on screen (TAG px wide, the name stays ~12 px), (b) kept inside the safe area: never under the
   HUD rows (measured), the screen sides or the bottom controls. Done in the sprite's onBeforeRender (after the scene's matrices, before
   the draw; re-derived from its parent each call: idempotent), so no system's own tag code changes and Original draws exactly as today. */
/** CAM-P0d: Behind / Eye hide characters beyond this of the walker (m; heat: see core.ts LOW_FAR) */
const FOLK_FAR={desktop:50,phone:40};
/** CAM-5 (6; AUDIT-LIVE-DEC19B: after map jumps on the phone a townsperson stood between the lens and the walker, a big blue cap filling the lower
 *  left): a character in the FOREGROUND of the lens line (within LENS_LINE.near m of the lens, LENS_LINE.side m of the line to the walker, at
 *  least LENS_LINE.gap m short of the walker) is hidden with the near-lens rule below (Behind you / Close; not Eye level, not Original) */
export const LENS_LINE={near:3.5,side:1.2,gap:1} as const;
export function folkOnLens(x:number,z:number,cx:number,cz:number,px:number,pz:number){const lx=px-cx,lz=pz-cz,L=Math.hypot(lx,lz);if(L<LENS_LINE.gap+.3)return false;const ux=lx/L,uz=lz/L,dx=x-cx,dz=z-cz,t=dx*ux+dz*uz;
 return t>-.3&&t<Math.min(LENS_LINE.near,L-LENS_LINE.gap)&&Math.abs(dx*uz-dz*ux)<LENS_LINE.side;}
const TAG={w:156,wPhone:128,side:10,bottom:96,bottomPhone:200,bottomLand:120};
type M4={elements:number[]};
type Spr={matrixWorld:M4&{multiplyMatrices(a:M4,b:M4):unknown};matrix:M4;parent:{matrixWorld:M4}|null;material:{depthTest?:boolean;depthFunc?:number}};
/** drawn over the world: depthTest off, or the comic plates' always-pass depth test (lib/graphics/comicPlates.ts solidPlate) */
const overlay=(m?:{depthTest?:boolean;depthFunc?:number})=>!!m&&(m.depthTest===false||m.depthFunc===1);
type LensCam=Cam&{matrixWorld:M4;matrixWorldInverse:M4};
type Obj3={visible:boolean;position:V3;parent:Obj3|null;getObjectByName(n:string):Obj3|undefined;clone():Obj3;add(o:Obj3):unknown;scale:{setScalar(v:number):unknown};rotation:{x:number}};
const tagState={on:false,cam:null as unknown,top:70,bottom:96,phone:false,/** FAR-4: the whole-island tier */whole:false,/** CAM-SH: the player (feet) + flying, for the label rule */px:0,py:-1e9,pz:0,fly:false};
/** CAM-SH (owner 219: "the job sign is on top of the players boost animation"): a world label drawn over the world (always-pass) never
 *  covers the PLAYER: the player's box (0.6 m each side, feet to 2.1 m; while flying the exhaust column to 3.2 m under the feet) seen
 *  from the lens, scaled to the label's depth; a label farther than the player (by > 0.5 m) that overlaps it is not drawn this frame.
 *  Labels past LABEL_FAR.from m shrink away by LABEL_FAR.to (clutter in the low views). Pure: (view-space label centre x / y / depth,
 *  its half size, the player's view-space feet x / y / depth) -> scale 0..1 (tests/camviews-sh.cjs). */
export const LABEL_FAR={from:60,to:75} as const;
export function labelScale(vx:number,vy:number,dep:number,hw:number,hh:number,px:number,py:number,pd:number,fly:boolean){
 let k=1;if(dep>LABEL_FAR.from)k=Math.max(0,1-(dep-LABEL_FAR.from)/(LABEL_FAR.to-LABEL_FAR.from));
 if(pd>.05&&dep>pd+.5){const f=dep/pd,x0=(px-.6)*f,x1=(px+.6)*f,y0=(py-(fly?3.2:.1))*f,y1=(py+2.1)*f;if(vx+hw>x0&&vx-hw<x1&&vy+hh>y0&&vy-hh<y1)k=0;}
 return k;}
function tagHook(this:Spr,_r:unknown,_s:unknown,camera:unknown){
 if(!tagState.on||camera!==tagState.cam||!overlay(this.material)||!this.parent)return;
 const cam=camera as LensCam;this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);
 const e=this.matrixWorld.elements,iv=cam.matrixWorldInverse.elements,x=e[12],y=e[13],z=e[14];
 const vx=iv[0]*x+iv[4]*y+iv[8]*z+iv[12],vy=iv[1]*x+iv[5]*y+iv[9]*z+iv[13],vz=iv[2]*x+iv[6]*y+iv[10]*z+iv[14],dep=-vz;if(dep<.05)return;
 const H=2*dep*Math.tan(cam.fov*Math.PI/360),W=H*cam.aspect,ppm=innerHeight/H,sx=Math.hypot(e[0],e[1],e[2]),sy=Math.hypot(e[4],e[5],e[6]);
 const k=Math.min(1,(tagState.phone?TAG.wPhone:TAG.w)/Math.max(1e-6,sx*ppm)),hw=sx*k/2,hh=sy*k/2;
 if(Math.abs(vx)>W/2+hw||vy>H/2+hh*2||vy<-H/2-hh)return;/* its townsperson is off screen: the tag is not pulled in */
 const mx=TAG.side/ppm,lo=-H/2+hh+tagState.bottom/ppm,hi=H/2-hh-tagState.top/ppm,lx=-W/2+hw+mx,rx=W/2-hw-mx;
 const nx=lx>rx?0:Math.min(Math.max(vx,lx),rx),ny=lo>hi?(lo+hi)/2:Math.min(Math.max(vy,lo),hi);
 {const px=tagState.px,py=tagState.py,pz=tagState.pz,qx=iv[0]*px+iv[4]*py+iv[8]*pz+iv[12],qy=iv[1]*px+iv[5]*py+iv[9]*pz+iv[13],qz=iv[2]*px+iv[6]*py+iv[10]*pz+iv[14];
  const ls=labelScale(vx,vy,dep,hw,hh,qx,qy,-qz,tagState.fly);if(ls<1){if(ls<=0){for(let i=0;i<3;i++){e[i]=0;e[4+i]=0;e[8+i]=0;}return;}for(let i=0;i<3;i++){e[i]*=ls;e[4+i]*=ls;}}}/* CAM-SH: never over the player; far labels shrink away */
 for(let i=0;i<3;i++){e[i]*=k;e[4+i]*=k;}
 if(nx!==vx||ny!==vy){const m=cam.matrixWorld.elements;for(let i=0;i<3;i++)e[12+i]=m[i]*nx+m[4+i]*ny+m[8+i]*vz+m[12+i];}
}
let tagProto:{onBeforeRender:unknown}|null=null;
/** CAM-FIX-5: the walker's head-wear (the bean's 'bean-hat', hair, helmets, headbands): hidden in Eye level (the lens sits inside the bean's top) */
export const HAT_RE=/(^|-)(hat|hair|helmet|headband|cap)(-|$)/;

/** CAM-FIX-5: the stick's full tilt = Town's knob travel (lib/town/floatingStick.ts stickTravel: ring x (1 - 0.62) / 2); was ring x 0.32 */
export const STICK_TRAVEL=.19;
/** MOBILE-FIX-1 A: a COPY of lib/town/floatingStick.ts FLOAT + floatStick (CAM-P0b: this chunk imports nothing first-load; pinned equal by
 *  tests/mobile-fix1.cjs): the floating stick read from its touch-down point (Town writes it on .joystick as data-ox / data-oy) */
export const FLOAT={dead:8,full:50,curve:1.35,dz:.12} as const;
export function floatStick(o:{x:number;y:number},x:number,y:number){let dx=x-o.x,dy=y-o.y;const m=Math.hypot(dx,dy);
 if(m>FLOAT.full){const k=FLOAT.full/m;o.x=x-dx*k;o.y=y-dy*k;dx*=k;dy*=k;}const d=Math.min(m,FLOAT.full);if(d<=FLOAT.dead)return {x:0,y:0,followed:m>FLOAT.full};
 const u=(d-FLOAT.dead)/(FLOAT.full-FLOAT.dead),mag=FLOAT.dz+.001+(1-FLOAT.dz-.001)*Math.pow(u,FLOAT.curve);return {x:dx/d*mag,y:dy/d*mag,followed:m>FLOAT.full};}
/** CAM-FIX-5: the thumb's offset from the ring's centre (px) -> the stick vector (|v| <= 1), as Town reads it */
export function stickVec(dx:number,dy:number,w:number){const T=Math.max(1,w*STICK_TRAVEL),m=Math.hypot(dx,dy),k=m>T?1/m:1/T;return {x:dx*k,y:dy*k};}
/** BOOST-1 (owner, phone: "the boost btn on behind view doesn't work properly on mobile, it changes the camera angle slightly then works";
 *  MOBILE-AUDIT part 1: a press just OFF the button (the 18 px strip right of it, the ~62 px under it on an iPhone, the gaps between the
 *  action buttons) with a thumb roll > 8 px became a VIEW DRAG). A press that STARTS in a no-drag zone never turns the view: `margin` px
 *  round every HUD control, round each control cluster's box (the gaps between its buttons), and the strip from a control to a screen
 *  edge closer than `edge` px (under / right of the boost button down to the edge, the safe-area inset included). A short still tap in
 *  a zone (< tapMs, < tapPx) goes to the ONE control whose edge is within `near` px (two within reach: nothing). The drag threshold is
 *  `touch` px for a finger (thumb rolls), `mouse` px for a mouse; a drag starting within `afterPress` ms of a button press by the same
 *  pointer is ignored. Pure (tests/camviews-nodrag.cjs). */
export const NODRAG={margin:28,edge:100,near:24,tapMs:250,tapPx:16,mouse:8,touch:14,afterPress:150} as const;
export type Rc={l:number;t:number;r:number;b:number};
export function noDragZones(ctl:readonly Rc[],clusters:readonly Rc[],W:number,H:number):Rc[]{
 const m=NODRAG.margin,E=NODRAG.edge,out:Rc[]=[];
 for(const c of [...ctl,...clusters]){if(!(c.r>c.l&&c.b>c.t))continue;
  out.push({l:c.l<=E?-1e5:c.l-m,t:c.t<=E?-1e5:c.t-m,r:W-c.r<=E?1e5:c.r+m,b:H-c.b<=E?1e5:c.b+m});}
 return out;}
export const inZones=(x:number,y:number,z:readonly Rc[])=>z.some(r=>x>=r.l&&x<=r.r&&y>=r.t&&y<=r.b);
/** the one control whose edge is within NODRAG.near px of (x, y), or -1 (none, or two within reach: ambiguous) */
export function nearMiss(x:number,y:number,ctl:readonly Rc[]){let k=-1;
 for(let i=0;i<ctl.length;i++){const c=ctl[i],dx=Math.max(c.l-x,0,x-c.r),dy=Math.max(c.t-y,0,y-c.b);if(Math.hypot(dx,dy)<=NODRAG.near){if(k>=0)return -1;k=i;}}
 return k;}
/** the view drag of the low views (one pointer at a time). `zone` = the press starts in a no-drag zone; `near` = the control to forward a
 *  near-miss tap to (-1: none); `fire` activates it. up() says what the release was: a drag (the game never gets it), a forwarded
 *  near-miss, a still tap in a zone, a plain tap on the view, or not ours. */
/** MOBILE-FIX-1: E (audit 11, 12) a touch that starts within EDGE_PX of a side edge never turns the view (iOS back swipe); a second
 *  finger on the view while one is down (a pinch) stops the turn and blocks both until the first lifts (`hold()`: Town's pinch flag,
 *  the stick let go); F (audit 9) the turn is the finger's whole travel from its touch-down once past the threshold (a flick used to lose
 *  the first move event's distance: 30.8 vs 41.5 deg per 100 px), so the degrees depend on distance only. */
export const EDGE_PX=12;
/** MOBILE-FIX-1 G (audit 7, measured on live at the stadium plaza (-160,-84), Behind you, still: a bike 'Front wheelie' lifts the rider's
 *  root 0.4 m off the floor (the bike pitched 34 deg) and the arm by the wall re-solved: the lens rose 4.6 m, pitch -18.6 -> -45 deg for
 *  the whole trick): on a ground ride (scooter / bike / moped; not Eye level, which is the head) the low views follow the FLOOR under the player, and
 *  height over it only past TRICK_LIFT m (a ladder / a long fall still lift the view, continuously). A trick, a hop or a kick-up never
 *  moves the view. */
export const TRICK_LIFT=1,TRICK_RIDES:ReadonlySet<string>=new Set(['scooter','bike','moped']);/* ground rides only: never on foot (ladders, trains, seats), flying or in the water */
export function createViewGesture(o:{orbit(dx:number,live:boolean):void;/** LOOK-UP: the drag's vertical part (rad, + = up), the dead cone already applied */pitch?(dy:number):void;W():number;zone(x:number,y:number):boolean;near(x:number,y:number):number;fire(i:number):void;hold?():boolean}){
 let dragY=0,ex=0,ey=0;/* LOOK-UP */let down=-1,drag=-1,x0=0,y0=0,dragX=0,t0=0,touch=false,nz=false,blocked=false,pressId=-1,pressT=-1e9,second=-1;
 const stop=()=>{blocked=nz=true;if(drag>=0){drag=-1;o.orbit(0,false);}};
 return {
  get down(){return down;},
  press(id:number,t:number){pressId=fingerId(id);pressT=t;},
  start(id:number,x:number,y:number,t:number,isTouch:boolean){id=fingerId(id);if(down>=0&&down!==id){if(isTouch&&touch)second=id;return;}down=id;x0=dragX=x;y0=y;t0=t;touch=isTouch;nz=o.zone(x,y);blocked=nz||isTouch&&(x<EDGE_PX||x>o.W()-EDGE_PX);second=-1;},
  move(id:number,x:number,y:number,t:number){id=fingerId(id);if(id!==down)return;
   if(second>=0||o.hold?.()){if(!blocked||drag>=0)stop();return;}
   if(drag!==down){if(blocked||Math.hypot(x-x0,y-y0)<=(touch?NODRAG.touch:NODRAG.mouse))return;if(id===pressId&&t-pressT<NODRAG.afterPress){blocked=true;return;}drag=down;dragX=x0;dragY=y0;ex=ey=0;}
   o.orbit((x-dragX)*Math.PI/Math.max(320,o.W()),true);
   if(o.pitch){/* LOOK-UP: same deg per px as the turn; the recent travel's direction (~LOOK.mem px) within the cone of level = no tilt */const mx=x-dragX,my=y-dragY,k=Math.exp(-Math.hypot(mx,my)/LOOK.mem);ex=ex*k+mx;ey=ey*k+my;const g=lookShare(ex,ey);if(g>0&&my)o.pitch(-my*g*Math.PI/Math.max(320,o.W()));}
   dragX=x;dragY=y;},
  end(id:number,x:number,y:number,t:number):'drag'|'near'|'zone'|'tap'|'none'{id=fingerId(id);if(id===second){second=-1;blocked=true;return 'none';}if(id!==down)return 'none';down=-1;
   if(drag===id){drag=-1;o.orbit(0,false);return 'drag';}
   if(!nz)return 'tap';
   if(touch&&t-t0<=NODRAG.tapMs&&Math.hypot(x-x0,y-y0)<NODRAG.tapPx){const i=o.near(x0,y0);if(i>=0){o.fire(i);return 'near';}}
   return 'zone';},
  cancel(id:number){id=fingerId(id);if(id===second){second=-1;return;}if(id!==down)return;if(drag===id){drag=-1;o.orbit(0,false);}down=-1;},
 };}
/** BOOST-1: the HUD controls a view drag keeps clear of (rects read on each press on the view: a handful, never per frame) */
const HUD_SEL='button,a[href],[role="button"],[data-job-wallet]',HUD_CLUSTERS='.travel-actions,.town-top-actions,nav[data-hud-triggers],.town-minimap';
function hudControls(){const els:HTMLElement[]=[],rs:Rc[]=[],cl:Rc[]=[];const W=innerWidth,H=innerHeight;
 try{for(const el of document.querySelectorAll<HTMLElement>(HUD_SEL)){if(el.closest('[hidden],[aria-hidden="true"],[inert],.joystick'))continue;const r=el.getBoundingClientRect();
   if(r.width<1||r.height<1||r.right<0||r.bottom<0||r.left>W||r.top>H||r.width>W*.9&&r.height>H*.5)continue;els.push(el);rs.push({l:r.left,t:r.top,r:r.right,b:r.bottom});}
  for(const c of document.querySelectorAll(HUD_CLUSTERS)){let b:Rc|null=null;for(let i=0;i<els.length;i++)if(c.contains(els[i])){const r=rs[i];b=b?{l:Math.min(b.l,r.l),t:Math.min(b.t,r.t),r:Math.max(b.r,r.r),b:Math.max(b.b,r.b)}:{...r};}if(b)cl.push(b);}}catch{/* no DOM */}
 return {els,rs,zones:noDragZones(rs,cl,W,H)};}
/** a forwarded near-miss: the button's own click path (Town's action buttons and JobActionButton take a click with detail 0 as one tap;
 *  no pointer events are made up, so nothing fires twice). A hold button (data-job-hold) has no click path: it is left alone. */
function fireControl(el:HTMLElement|undefined){if(!el||el.matches('[data-job-hold]'))return;try{el.click();}catch{/* never break input */}}
function createRuntime(){
 const cw=ctlWanted(),solids=armCtx(cw.ctl!=='a');(g as {__fiRide?:unknown}).__fiRide=createRideClear(solids);/* the ride camera (trainRide.ts) looks at the same solids */const d=createDirector(solids,{b:/[?&]camswing=0(&|$)/.test(location.search),fast:!/[?&]camturn=slow(&|$)/.test(location.search),ctl:cw.ctl,ctlBack:cw.back,one:oneWanted(),pull:pullWanted(),hill:HILL});/* CAM-FIX-5 (owner: turning felt slow): CAM-SH's faster side turn (126 deg/s, eased in) is the default for keys + stick; &camturn=slow = the old 62 deg/s *//* CAM-P0f: walking + riding turn the view like flying (default); &camswing=0 = the earlier design B */
 const phone=(()=>{try{return matchMedia('(pointer:coarse)').matches;}catch{return false;}})();tagState.phone=phone;
 const budgetOff=/[?&]cambudget=0(&|$)/.test(location.search);
 const gaitLive=gaitWanted();/* REL-2: WALK-1/2 (boot landing + ball easing) is built, not audited: DARK unless ?lag_gait=1 (lib/lagSwitches.ts 'gait') *//* CAM-P0k: A/B of the far budget */
 if(/[?&]camtrace=1(&|$)/.test(location.search))void import('./camTrace').then(m=>m.installCamTrace()).catch(()=>{});/* CAM-P0k: dev-only hide tracer (its own chunk) */
 const xs=xsClass(),lowFar=xs?LOW_FAR.xs:phone?LOW_FAR.phone:LOW_FAR.desktop,folkFar=phone?FOLK_FAR.phone:FOLK_FAR.desktop,eyeBall=!/[?&]eyeball=0(&|$)/.test(location.search);
 const held=new Set<string>(),stick={x:0,y:0,id:-1};let cand=-1;
 /* FEEL-1: with a scheme other than today's, the axes are refreshed the moment the stick / keys change (Town moves BEFORE the frame hook
    reads the stick: a thumb sweep showed the old axes for one frame = the walker's heading off the view by the sweep's step) */
 const sxy=()=>[stick.x+(held.has('d')||held.has('arrowright')?1:0)-(held.has('a')||held.has('arrowleft')?1:0),stick.y+(held.has('s')||held.has('arrowdown')?1:0)-(held.has('w')||held.has('arrowup')?1:0)] as const;
 const freshAx=()=>{/* FLY-TURN: every scheme (flight is turn-with-view in all of them; axesNow returns null when it has nothing to refresh) */if(!cx)return;const [x,y]=sxy(),a=d.axesNow(x,y);if(a){cx.c=a.c;cx.s=a.s;}};
 addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(MOVE_KEYS.has(k)){held.add(k);freshAx();}},true);
 addEventListener('keyup',e=>{held.delete(e.key.toLowerCase());freshAx();},true);addEventListener('blur',()=>{held.clear();stick.x=stick.y=0;stick.id=-1;cand=-1;});
 /* the thumb stick: its pushed direction from the ring's centre. CAM-FIX-5 (phone night Q3: stick Back never turned round, the side turn
    ~20 deg / 3 s, a stick press also turned the view): a phone's stick FLOATS (components/Town.tsx: a press anywhere in the left control zone
    anchors the ring at the thumb, the press lands on the CANVAS, not on .joystick), so the old ".joystick under the finger" test never read
    it: the view got no stick at all, and the thumb's own slide was taken for a view drag. Now a canvas press that Town anchors the ring for
    (.joystick[data-anchored] right after its handler) IS the stick: read against the anchored ring, the same travel as Town's
    (floatingStick.ts stickTravel), and never a view drag (adopt). The fixed stick (tablet / desktop) is read as before. */
 const joy=()=>document.querySelector<HTMLElement>('.touch-controls .joystick');
 const pad=(e:PointerEvent,j:HTMLElement|null|undefined)=>{if(!j)return false;const ds=j.dataset;if(ds.floating==='true'){/* MOBILE-FIX-1 A: the floating stick reads from its touch-down point, as Town does (floatStick); not anchored (a pinch, released) = centred */const v=ds.anchored&&ds.ox?floatStick({x:+ds.ox,y:+(ds.oy??0)},e.clientX,e.clientY):{x:0,y:0};stick.x=v.x;stick.y=v.y;}else{const r=j.getBoundingClientRect(),v=stickVec(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2,r.width);stick.x=v.x;stick.y=v.y;}stick.id=e.pointerId;freshAx();return true;};
 const adopt=(e:PointerEvent)=>{if(e.pointerId!==cand||stick.id>=0)return;const j=joy();if(!j?.dataset.anchored)return;cand=-1;pad(e,j);vg.cancel(e.pointerId);};
 addEventListener('pointerdown',e=>{if(pad(e,(e.target as Element|null)?.closest?.<HTMLElement>('.joystick')))return;const j=joy();cand=j&&!j.dataset.anchored&&(e.target as Element|null)?.tagName==='CANVAS'?e.pointerId:-1;},true);
 addEventListener('pointerdown',adopt);/* bubble: after Town's document handler anchored the ring */
 addEventListener('pointermove',e=>{adopt(e);if(e.pointerId===stick.id){const j=joy();if(j)pad(e,j);}},true);
 const up=(e:PointerEvent)=>{if(e.pointerId===cand)cand=-1;if(e.pointerId===stick.id){stick.x=stick.y=0;stick.id=-1;}};addEventListener('pointerup',up,true);addEventListener('pointercancel',up,true);
 // turn the view (owner: "be able to rotate angles from that same perspective"): a drag on the game view itself (the canvas: never the
 // stick, a button or a prompt), mouse (any button) or one finger, after 8 px (shorter = a tap, which the game still gets: a townsperson,
 // a prompt); CAM-P0c: the same arc per share of the screen on a phone and a desktop (a full-width drag = 180 deg), no inertia (kids: no
 // spin); a drag's release never reaches the game as a tap. Double-click / double-tap on the view = back to the view's own angle.
 let lastTap=0,dragged=0,hud:ReturnType<typeof hudControls>|null=null;
 const onView=(e:Event)=>(e.target as Element|null)?.tagName==='CANVAS';
 /* BOOST-1: the drag itself is createViewGesture (pure); the HUD's rects are read on each press on the view (they move with rides / the HUD) */
 const vg=createViewGesture({orbit:(dx,live)=>d.orbitBy(dx,live),pitch:dy=>d.pitchBy(dy),W:()=>innerWidth,zone:(x,y)=>inZones(x,y,(hud=hudControls()).zones),near:(x,y)=>hud?nearMiss(x,y,hud.rs):-1,fire:i=>fireControl(hud?.els[i]),hold:()=>!!joy()?.dataset.pinch});
 const isTouch=(e:PointerEvent)=>e.pointerType!=='mouse';
 addEventListener('pointerdown',e=>{if(!onView(e)){if((e.target as Element|null)?.closest?.(HUD_SEL))vg.press(e.pointerId,performance.now());return;}if(e.pointerId===stick.id||d.forced)return;/* CAM-FIX-6 (F; owner, phone: "a one-finger drag does not rotate the view during jetpack flight"): flying, the left thumb holds the stick, so the drag is the SECOND touch, which `!e.isPrimary` threw away (on foot he stood still and dragged with the first finger). Any one finger on the view that is not the stick is the drag; one drag at a time */vg.start(e.pointerId,e.clientX,e.clientY,performance.now(),isTouch(e));},true);
 addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&e.buttons===0&&vg.down===e.pointerId){vg.cancel(e.pointerId);return;}/* LOOK-2: a mouse released outside the window (no pointerup): the drag ends, so a held tilt can ease back */vg.move(e.pointerId,e.clientX,e.clientY,performance.now());},true);
 addEventListener('blur',()=>{if(vg.down>=0)vg.cancel(vg.down);});/* LOOK-2 */
 addEventListener('pointerup',e=>{const r=vg.end(e.pointerId,e.clientX,e.clientY,performance.now());if(r==='none')return;if(r==='drag'||r==='near'){dragged=performance.now();e.stopPropagation();return;}if(r!=='tap'||!onView(e))return;const t=performance.now();if(t-lastTap<320){d.resetOrbit();lastTap=0;}else lastTap=t;},true);
 addEventListener('pointercancel',e=>vg.cancel(e.pointerId),true);
 addEventListener('click',e=>{if(performance.now()-dragged<400&&onView(e)){e.stopPropagation();dragged=0;}},true);
 addEventListener('contextmenu',e=>{if(onView(e))e.preventDefault();},true);
 let hatT=0;const hats:Obj3[]=[];let footRing:Obj3|null|undefined,fxOf:unknown=null;const fxList:Obj3[]=[];let aimed=false,liveFx:Obj3|null=null,scanT=0,eyeT=0,eyeLent=false,domT=0,last=0,lift=0,hid:{visible:boolean}[]=[],flags=0,reduced=false,cx:CX|null=null,ring:Obj3|null=null,head:Obj3|null=null,headOf:unknown=null;
 /* CAM-P0g: the content distance + haze of the low views (content.ts): one wrap of the renderer's render, restored after each call */
 let bowlMesh:{visible:boolean;parent:unknown}|null=null,bowlLook=0,innerMesh:{visible:boolean;parent:unknown}|null=null,innerLook=0;
 const bowlShown=():boolean|null=>{const rt=s2Land();if(!rt)return null;const h=rt.hub as {pending?:()=>boolean}|null|undefined;if(h?.pending?.())return false;
  if((!bowlMesh||!bowlMesh.parent)&&performance.now()-bowlLook>2000){bowlLook=performance.now();bowlMesh=null;let sc=g.__fi2?.player?.root as unknown as {parent:unknown;getObjectByName?(n:string):unknown}|undefined;while(sc&&sc.parent)sc=sc.parent as typeof sc;bowlMesh=(sc?.getObjectByName?.('stadium2-outer') as typeof bowlMesh)??null;}
  if(!bowlMesh)return false;for(let n:{visible:boolean;parent:unknown}|null=bowlMesh;n;n=n.parent as typeof n)if(!n.visible)return false;return true;};
 /* FAR-4 (owner Dec 18, 234 / 235): the WHOLE-ISLAND tier (content.ts: baked batches never hidden by distance in the low views) on the
    game's own strong-device class: not a coarse pointer (phone / tablet) and not the XS class (pxClass.ts): the same split the views
    already use for LOW_FAR / BUDGET (never the window size); lag_whole (default ON there, ?lag_whole=0 / ?lag=0 off). It needs no far layer. */
 /* REL-10 (owner Dec 19: "the island ... should already be loaded" on devices that can handle it; "xs can stay like that"): the
    tier controller (tier.ts): desktop = whole as before; strong phones / tablets (class + measured probe) whole too, with a sticky
    runtime guard down to MID (the far stand-ins); the XS / 4 GB class and other phones = live. The gate reads `whole` per scan. */
 const tc=createTierCtl(tierClass(tierInputs()),tierQuery(location.search,tierMem));tagState.whole=tc.whole;(g as unknown as {__fiWhole?:boolean}).__fiWhole=tc.whole;/* REL-10: globeView.ts globeFull */
 const cg=createContentGate({get whole(){return tc.whole;},get hold(){return tc.tier==='mid'?MID.hold:0;},inStadium:(x,z)=>inBowl(x,z,STADIUM_PAD),bowl:bowlShown,phone,/* FAR-2: the local player's own ride (__fi2.vehicle) is never content */own:()=>{const v=(g.__fi2 as unknown as {vehicle?:{root?:unknown}}|undefined)?.vehicle?.root;return v?[v]:[];}});
 /* FAR-1 (lag_far, default OFF; only with the camera views): the island's far layer (far.ts, inside this lazy chunk), loaded after the first
    low-view frames, kept resident, drawn past farNear inside the gate's render */
 /** FAR-LAND: the real pieces go first: the far file waits while area packs are fetched / uploaded (areaResidency.ts read-out) */
 const areaBusy=()=>{const a=(g as unknown as {__fiArea?:()=>{phase:string;pending:number;queue:number}}).__fiArea?.();return !!a&&(a.phase==='phase1'||a.pending>0||a.queue>0);};
 let farL:FarLayer|null=null,farAsked=false;/* REL-10: stand-ins wanted = tc.far (live: farOn()&&!whole); drawn only while not whole */let farOnGate=false;let wrapped:unknown=null,seen=-1,miss=0,capSet:number|null=null,capTown=Infinity;
 /* CAM-P0h (the cost after P0g): the island's load diagnostics (lib/graphics/loadDiag.ts) put renderer.render back to what it was when
    they started, 31 s after load: a wrap made before that was dropped and never made again (wrapped===r), so the low views drew the
    whole island to the long far plane for the rest of the session (west park flying: 1,377 draws, Original 88). Now: a low view's
    frames that never reach the gate (3 in a row) wrap the renderer again; the gate's nesting guard keeps a double wrap harmless. */
 const wrap=(r:{render:(s:unknown,c:unknown)=>unknown}|undefined)=>{if(!r)return;if(wrapped===r){if(cg.S.calls!==seen){seen=cg.S.calls;miss=0;return;}if(++miss<3)return;}miss=0;wrapped=r;seen=cg.S.calls;const orig=r.render;r.render=function(this:unknown,s:unknown,c:unknown){const undo=cg.before(s,c);if(!undo)return orig.call(this,s,c);const t0=performance.now();try{return orig.call(this,s,c);}finally{undo();const n=(this as {info?:{render?:{calls?:number}}}).info?.render?.calls;if(typeof n==='number'){cg.S.draws=n;tc.render(performance.now()-t0,n);/* REL-10: the probe / guard sample */}}};};/* CAM-P0k: the view's measured draws feed the far budget */
 const fr:Frame={dt:0,px:0,py:0,pz:0,face:0,vx:0,vz:0,bits:0,reduced:false,phone,lowFar,cap:xs?XS_CAP:undefined,lift:0};
 const beans:{position:V3;visible:boolean;matrixWorld:{elements:ArrayLike<number>}}[]=[];folkSrc=beans;let mark:HTMLElement|null=null,markS='',markA=NaN;
 function dom(F:Fi2){
  for(const [k,sel] of DOM_CLAIMS){let on=false;try{on=!!document.querySelector(sel);}catch{/* no DOM */}if(on)d.claim(k);else d.release(k);}
  flags=(F.lessonPass?.phase?4:0)|(F.liveJoin?.joined?32:0);
  try{reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;}catch{/* old browser */}
  // the train: Friends sits left of "Get off" (IslandSettings.module.css reads its width)
  const ex=document.querySelector<HTMLElement>('[data-train-exit]');if(ex)document.documentElement.style.setProperty('--train-exit-w',ex.offsetWidth+'px');
  mountButton();
  {const pb=document.querySelector<HTMLElement>('[data-party-open] [data-public-badge]');if(pb){const n=+(pb.parentElement?.dataset.publicCount||0),t='"'+(n>30?'30+':n)+'"';if(pb.style.getPropertyValue('--fi-cv-n')!==t)pb.style.setProperty('--fi-cv-n',t);}}
  // CAM-P0d: the ball marker sits above the thumb stick's top (phone) or 24 px up (desktop)
  const j=document.querySelector('.touch-controls .joystick')?.getBoundingClientRect(),ballB=(j&&j.height?Math.max(24,Math.round(innerHeight-j.top+10)):24)+'px';/* set below: a write between two reads makes the page lay out twice */
  // tags: the safe area under the HUD rows (the top buttons, the coins bar, the talk pill) and above the bottom controls
  let top=60;for(const el of document.querySelectorAll('nav[data-hud-triggers],[data-job-wallet],.hud-stack'))top=Math.max(top,el.getBoundingClientRect().bottom);
   {const st=document.documentElement.style;if(st.getPropertyValue('--fi-cv-ball-b')!==ballB)st.setProperty('--fi-cv-ball-b',ballB);}
  tagState.top=Math.min(innerHeight*.3,top+8);tagState.bottom=phone?(innerWidth>innerHeight?TAG.bottomLand:TAG.bottomPhone):TAG.bottom;
  // the townsfolk (their name tags carry userData.npcId; the tag's parent is the townsperson) and the sprites' class for the tag hook:
  // one scene walk every 4 s (switch on only; townsfolk far away arrive after the first frames)
  scanT-=.2;if(scanT<=0&&F.player){scanT=4;type Nd={name?:string;isSprite?:boolean;userData?:{npcId?:unknown;beanSync?:unknown};parent:Nd|null;material?:{depthTest?:boolean;depthFunc?:number};traverse?(f:(o:Nd)=>void):void};let sc=F.player.root as unknown as Nd;while(sc.parent)sc=sc.parent;beans.length=0;const me=F.player.root as unknown as Nd;
   liveFx=null;sc.traverse?.(o=>{if(o.name==='live-effects-stadium')liveFx=o as unknown as Obj3;/* CAM-P0d: every character (townsfolk, field players, volleyball, freestylers, other players): the rig root carries beanSync */if(o.userData&&'beanSync' in o.userData&&o!==me&&o.name!=='main-character')beans.push(o as unknown as typeof beans[number]);if(!o.isSprite)return;const ov=overlay(o.material);if(!tagProto&&ov){const pr=Object.getPrototypeOf(o) as {onBeforeRender:unknown};tagProto=pr;pr.onBeforeRender=tagHook;}
    /* a sprite with its own onBeforeRender (the comic plates' alpha step) keeps it and runs the cap after it */
    const w=o as unknown as {onBeforeRender:(...a:unknown[])=>void;__cvTag?:boolean};if(ov&&!w.__cvTag&&Object.prototype.hasOwnProperty.call(o,'onBeforeRender')){const own=w.onBeforeRender;w.__cvTag=true;w.onBeforeRender=function(this:Spr,...a:unknown[]){own.apply(this,a);(tagHook as (...x:unknown[])=>void).apply(this,a);};}});}
  // RADAR-1 (owner Dec 19 2026): the mini-map's view cone moved to the minimap itself (components/IslandOverview.tsx, from Town's drawn camera):
  // this span (centred on the 'View map' button, sized by `.town-minimap svg{width:100%}` = detached in Safari; the director's yaw only) is gone.
 }
 /* CAM-SH: the low views' shadow box re-centred on the ground the view looks at (content.ts shadowAim), after Town's own fit in the same
    frame (its update is wrapped once; Original / Close never move it: aim.on is false there). The move is in whole shadow texels along
    the sun's right / up axes (the comic shadow cache's rule: no shimmer), the depth range and the box size are Town's. */
 const aim={on:false,px:0,pz:0,keep:null as {x:number;z:number}|null,light:null as null|{position:V3&{copy(v:unknown):unknown;add(v:unknown):unknown};target:{position:V3&{copy(v:unknown):unknown}};shadow:{camera:{right:number;top:number};mapSize:{x:number;y:number}}},moves:0};
 function aimHook(sf:unknown,F:Fi2,P:V3){aim.on=true;aim.px=P.x;aim.pz=P.z;const s=sf as {update(c:unknown):void;__aim?:1};if(s.__aim)return;const orig=s.update.bind(s);
  s.update=(c:unknown)=>{orig(c);if(!aim.on)return;try{recentre(c as {position:V3;getWorldDirection?(v:V3):V3},F);}catch{/* never break the frame */}};s.__aim=1;}
 function recentre(c:{position:V3;matrixWorld?:{elements:number[]}},F:Fi2){
  if(!aim.light){((F as unknown as {scene?:unknown}).scene as {traverse(f:(o:{isDirectionalLight?:boolean;castShadow?:boolean})=>void):void}|undefined)?.traverse(o=>{if(!aim.light&&o.isDirectionalLight&&o.castShadow)aim.light=o as never;});if(!aim.light)return;}
  const L=aim.light,t=L.target.position,lp=L.position,e=c.matrixWorld?.elements;if(!e)return;
  const fx=-e[8],fy=-e[9],fz=-e[10],gy=floorY,look=fy<-.02?(c.position.y-gy)/-fy*Math.hypot(fx,fz):Infinity,side=2*Math.min(L.shadow.camera.right,L.shadow.camera.top);
  const k=shadowAim(aim.px,aim.pz,fx,fz,Number.isFinite(look)?Math.max(0,look-Math.hypot(c.position.x-aim.px,c.position.z-aim.pz)):Infinity,side,aim.keep);if(k!==aim.keep){aim.keep=k;aim.moves++;}
  // the sun's basis (three's lookAt from the light to its target): depth = toward the target, right = up x back, up = back x right
  let bx=lp.x-t.x,by=lp.y-t.y,bz=lp.z-t.z;const bl=Math.hypot(bx,by,bz)||1;bx/=bl;by/=bl;bz/=bl;let rx=bz,rz=-bx;const rl=Math.hypot(rx,rz)||1;rx/=rl;rz/=rl;const ux=by*rz,uy=bz*rx-bx*rz,uz=-by*rx;
  const gx=k.x,gz=k.z,cx=t.x,cy=t.y,cz=t.z,dr=(gx-cx)*rx+(gz-cz)*rz,du=(gx-cx)*ux+(gy-cy)*uy+(gz-cz)*uz;
  const tX=2*L.shadow.camera.right/L.shadow.mapSize.x,tY=2*L.shadow.camera.top/L.shadow.mapSize.y,sr=Math.round(dr/tX)*tX,su=Math.round(du/tY)*tY;if(!sr&&!su)return;
  const mx=rx*sr+ux*su,my=uy*su,mz=rz*sr+uz*su;t.x+=mx;t.y+=my;t.z+=mz;lp.x+=mx;lp.y+=my;lp.z+=mz;}
 /* REL-11 (owner Dec 19: "when using boost it should still maintain the same view and not shift the view at all"): from a jetpack dash
    until the flyer's coast after it is back to the speed it had before (the dash is 128 m/s, then the flight's own momentum glides on
    ~17 m), Town's follow camera keeps the offset to the flyer it had the frame before the dash (Town's ease at 14/s - 20/s + the phone's
    1.2 m bound let it lag 0.7-7 m in Close / Original). Set before Town's ease and again before the director reads it (exact); after it
    Town's own ease takes over from a pose within ~0.2 m of its own. Every view reads this pose; ?lag_camviews=0 has no chunk = as live. */
 /** ms: this frame's time, the one the game itself moves by (Town hands it over). Not the clock when the camera's turn comes: the work before it takes longer in one frame than in the next, and the view turned as unevenly */let frameT=0;
 const RD={on:false,age:0,s:0,t:0,x:0,y:0,z:0,px:NaN,py:0,pz:0};
 function rigidDash(cam:Cam,P:V3,dash:boolean){
  const now=frameT,dt=Math.min(.25,(now-RD.t)/1000),sp=dt>0&&RD.px===RD.px?Math.hypot(P.x-RD.px,P.z-RD.pz)/dt:0;RD.t=now;
  if(RD.on){RD.age+=dt;if(!dash&&(sp<=RD.s+3||RD.age>2.5))RD.on=false;}else if(dash&&RD.px===RD.px){RD.on=true;RD.age=0;RD.x=cam.position.x-RD.px;RD.y=cam.position.y-RD.py;RD.z=cam.position.z-RD.pz;}else RD.s=sp;
  if(RD.on)cam.position.set(P.x+RD.x,P.y+RD.y,P.z+RD.z);
  RD.px=P.x;RD.py=P.y;RD.pz=P.z;}
 /* ONE-ARM: the plane behind the player's back (core.ts lay) for the draw only: after three's own culling (its shadow pass comes between that and the first draw call),
    off again when the scene is drawn. While the thing before the player is left out of the picture, the game's orange pin for a hidden player stays away. Hooked in
    the first time it is needed. Not with the ink pass (&lag_ink=1): it reads the usual depth. */
 const oneOnly=oneWanted(),inkPass=/[?&]lag_ink=1(&|$)/.test(location.search);let hooked=false;
 /* ONE-ARM: a lens that stands in a steep bank looks out of it, for the ground is drawn from above only; under the player's feet the picture would be open to the sky's colour. There the same hill is drawn once more, BANK m lower under the player and never under the water sheet around the island (its heights are scaled, so sea level stays where it is), in those frames only: hidden by the real ground everywhere else, the right colours and light by itself, nothing to load or to compile */
 type Hill={name:string;isMesh?:boolean;visible:boolean;material:{name?:string};parent:{add(o:unknown):void;remove(o:unknown):void}|null;matrix:{elements:number[]};castShadow:boolean;matrixAutoUpdate:boolean;matrixWorldAutoUpdate:boolean;raycast:unknown;onBeforeRender:unknown;clone(deep:boolean):Hill;updateMatrixWorld(f:boolean):void};
 const BANK=5,SHEET=-.3,hillOn=hillWanted();let hills:[Hill,Hill][]|null=null,hillsOn=false,hillsT=0,hillsK=0;
 /* the hill's chunks go by their material's name (built on the phone or ready-made: comicSummit.ts / summitIsleWorld.ts); looked up at the first gap and at most every 5 s from then on (chunks come and go with the areas) */
 function hillScan(sc:{traverse(f:(o:unknown)=>void):void}){const src:Hill[]=[],old=hills??[];sc.traverse(o=>{const m=o as Hill;if(m.isMesh&&m.name!=='camera-bank'&&/^summit-isle-(hill|ground)$/.test(m.material?.name??''))src.push(m);});const use=src.some(m=>m.material.name==='summit-isle-hill')?src.filter(m=>m.material.name==='summit-isle-hill'):src;
  for(const [m,t] of old)if(!use.includes(m))t.parent?.remove(t);
  hills=use.map(m=>{const had=old.find(q=>q[0]===m);if(had)return had;const t=m.clone(false);t.name='camera-bank';t.castShadow=false;t.raycast=()=>{};t.onBeforeRender=m.onBeforeRender;t.visible=false;t.matrixAutoUpdate=t.matrixWorldAutoUpdate=false;hillsK=0;m.parent?.add(t);return [m,t];});}
 function bank(sc:{traverse(f:(o:unknown)=>void):void},on:boolean){if(on){const t=performance.now();if(!hills||t-hillsT>5000){hillsT=t;hillScan(sc);}
   const k=Math.max(.05,1-BANK/Math.max(.1,rtop()?.soil?.(fr.px,fr.pz)??50));if(Math.abs(k-hillsK)>1e-4){hillsK=k;for(const [m,t] of hills??[]){const a=m.matrix.elements,b=t.matrix.elements;for(const i of [1,5,9,13])b[i]=a[i]*k;b[13]+=SHEET;t.matrixWorldAutoUpdate=true;/* (the ready-made chunks have it off) */t.updateMatrixWorld(true);t.matrixWorldAutoUpdate=false;}}}
  hillsOn=on;for(const [m,t] of hills??[]){t.visible=on&&m.visible&&!!m.parent;if(on)t.material=m.material;}}
 function hookDraw(cam0:Cam){type Hook=(this:unknown,r:{shadowMap?:{render:(...a:unknown[])=>unknown}},s:unknown,c:unknown,...a:unknown[])=>void;
  const sc=(g.__fi2 as unknown as {scene?:{onBeforeRender:Hook;onAfterRender:(...a:unknown[])=>void;getObjectByName(n:string):{visible:boolean}|undefined;traverse(f:(o:unknown)=>void):void}}|undefined)?.scene;if(!sc)return;hooked=true;
  let cam:unknown=null,sm:unknown=null,pin:{visible:boolean}|undefined,was=false,calm=0,on:unknown=null;const before=sc.onBeforeRender,after=sc.onAfterRender;
  sc.onBeforeRender=function(r,s,c,...a){before.call(this,r,s,c,...a);if(c!==tagState.cam&&c!==cam0)return;if(hillOn&&d.gap)bank(sc,true);const t=performance.now();if(d.hides)calm=t+1200;/* (it fades out for a moment after) */
   if(t<calm){if(!pin)pin=sc.getObjectByName('hidden-player-pin');if(pin?.visible){pin.visible=false;was=true;}}
   const m=r.shadowMap;if(!d.cut||inkPass||!m)return;cam=c;if(sm!==m){sm=m;const own=m.render;m.render=function(...x){const v=own.apply(this,x);if(cam){on=cam;cam=null;d.lay(on as Cam);}return v;};}};
  sc.onAfterRender=function(...a){if(a[2]===tagState.cam||a[2]===cam0){/* (not after a picture drawn within ours, with another camera) */cam=null;if(on){d.unlay(on as Cam);on=null;}if(was){was=false;if(pin)pin.visible=true;}if(hillsOn)bank(sc,false);}after.apply(this,a);};}
 const own=createOwnCams(pullWanted());/* OWN-CAM: the stadium's and the tunnel's own cameras */
 /* RIDE-SOFT (?cove=1): the switch's global read as it stands (shoreHills/gate.ts COVE_KEY: a first-load module, not imported here) */
 const softRide=createRideSoft();type Box4={COVE_BOX:{minX:number;maxX:number;minZ:number;maxZ:number}};
 function rideLift(dt:number,wheels:boolean){const b=(globalThis as {__fiCove?:Box4|null}).__fiCove?.COVE_BOX,soil=rtop()?.soil;if(!b||!soil)return 0;const v=cx?.v,x=fr.px,z=fr.pz;return softRide.update(dt,wheels&&x>b.minX&&x<b.maxX&&z>b.minZ&&z<b.maxZ,x,z,fr.py,v?.x??0,v?.z??0,soil);}
 /* what stands between the lens and the player gives way in the picture (viewHole.ts): in the views behind the player, eased in and out, not with the lens at the head */
 /* Hidden Beach (Jan 1 2027): the wooden stairs and the palms in front of the cliff hid the player in the far view too, turned round */const inCove=(x:number,z:number)=>x>-470&&x<-418&&z>-214&&z<-178&&!!west(x);
 /* in the sea cave the lens has a free line of its own (lib/cave/caveWalk.ts): no hole in its rock */const inCave=()=>!!(globalThis as {__fiCave?:{dry?:{state:{active:boolean}}|null}|null}).__fiCave?.dry?.state.active;
 let holeT=0,holeK=0,holed=false;function hole(cam:Cam,P:V3|undefined,F:{scene?:{traverse(f:(o:unknown)=>void):void}}){const now=performance.now(),dt=Math.min(.1,(now-holeT)/1000);holeT=now;if(!P)return;const c=cam.position,on=(d.writing&&d.target!=='classic'||d.target==='classic'&&inCove(P.x,P.z))&&Math.hypot(c.x-P.x,c.y-P.y-1.15,c.z-P.z)>1.5;holeK=Math.max(0,Math.min(1,holeK+(on&&!inCave()?dt:-dt)*4));aimHole(c,cam.quaternion,P,holeK);stepShades(c,cam.quaternion,P,dt,on);
  if(!holed&&F.scene){holed=true;/* before the first picture: the umbrellas a ball can pop and the stations' boards have paints of their own */F.scene.traverse(o=>{const m=o as {userData:{umbrellaAnimated?:boolean};position:V3;geometry?:{boundingBox:{min:V3;max:V3}|null;computeBoundingBox():void};material?:Parameters<typeof holeMaterial>[0]},a=m.material,G=m.geometry;if(G&&m.userData.umbrellaAnimated){G.boundingBox??(G.computeBoundingBox(),0);const B=G.boundingBox,r=B?B.max.z:0,t=B?B.max.y-B.min.y:9;/* a canopy, not its beds */if(r>1.9&&t<.8&&t>.5)addShade(m.position.x,m.position.y,m.position.z,r,t);}if(G&&/^train-board-/.test((o as {name?:string}).name??'')){G.boundingBox??(G.computeBoundingBox(),0);const B=G.boundingBox;if(B)addBoard((B.min.x+B.max.x)/2,B.min.y,(B.min.z+B.max.z)/2,B.max.y-B.min.y,Math.hypot(B.max.x-B.min.x,B.max.z-B.min.z)/2);for(const l of (m.userData as {legs?:{x:number;y:number;z:number;h:number;r:number}[]}).legs??[])addBoard(l.x,l.y,l.z,l.h,l.r);}if(a&&(m.userData.umbrellaAnimated||a.userData?.nightShade))holeMaterial(a);});}}
 function frame(cam:Cam,p:number,at?:number){
  const F=g.__fi2,pl=F?.player;
  if(p===0){frameT=at!==undefined&&oneOnly?at:performance.now();for(const o of hid)o.visible=true;hid.length=0;d.pre(cam);if(pl)rigidDash(cam,pl.root.position,(F as {jetActions?:{state?:{phase?:string}}}).jetActions?.state?.phase==='dash');return;}
  if(p===3){d.end(cam);hole(cam,pl?.root.position,F as never);if((d.hides||d.gap)&&!hooked)hookDraw(cam);tagState.on=d.writing&&d.target!=='classic';tagState.cam=cam;if(camLightOn&&LS)LS(tagState.on,L2);return;}/* LIGHT-1: the beans' view-relative light while Close / Behind you / Eye level draws (a write only on a change) */
  if(!pl){return;}
  const now=frameT,dt=last?Math.min(.25,(now-last)/1000):0;last=now;
  if(gaitLive)gaitFrame(F as never,dt);
  domT-=dt;if(domT<=0){domT=.2;dom(F);}
  const P=pl.root.position;groundFrom=P.y+1;feet=P.y;floorY=rtop()?.surface(P.x,P.z,groundFrom)??P.y;/* ROOF-1: the roof planes (roofSlope.ts) once their install ran */if(!slopeDone)slopeDone=installRoofSlope(RT,F.world as never)!==false;
  const flyNow=F.rideRef?.current==='jetpack';
  if(stadiumHeld(P.x,P.z,P.y,flyNow,dt))d.claim('stadium');else d.release('stadium');
  /* CAM-P0i: the bowl's inside camera (stadium2/interiorView.ts classify) waits for this hand-over in Behind you / Eye level: its zones
     OUTSIDE the outline (the gate lead-in, the wall walk) exist for Original's fixed camera, and its own edge had no dwell */
  (g as {__fiCamLow?:{on:boolean;allow:boolean}}).__fiCamLow={on:d.view!=='classic'||!ZH.on&&!!s2Land()&&onPitch(P.x,P.z,PITCH_ZONE.m),allow:ZH.on};own(d,(g as {__fiCamLow?:LowCam}).__fiCamLow!,(F as unknown as {tunnelWalk?:{state:{active:boolean;low?:number}}}).tunnelWalk?.state,ZH.on);/* CAM-P0k: on the pitch Original is the island's own (turnable) camera too *//* CAM-P0j (audit 2, M2 / 16: the north walkway's own camera took Close and held it): Close waits for the hand-over too */
  /* CAM-P0i: swimming: the water surface is the lens's floor (the near plane cut under it: the khaki band), Eye's lens 0.45 m over it */
  const swim=!!F.water?.swimming,lvl=F.waterProbe?.level;waterFloor=swim?(typeof lvl==='number'?lvl:WATER_Y):-50;fr.swimY=swim?waterFloor+.45:undefined;
  {const T=F.trains;trainNear=!!T&&T.roofAt(P.x,P.z,TRAIN_OUT,30);if(trainNear)fillCars(T as never,P.x,P.z,CARS,(F as {roofRide?:{k:number}}).roofRide?.k??-1,oneOnly);else CARS.length=0;}/* CAM-FIX-7 (2) */fr.ride=!!F.rideRef&&F.rideRef.current!=='walk'&&F.rideRef.current!=='jetpack';
  const bs=F.walkBall?.state,want=bs&&(bs.mode==='sky'||bs.mode==='shot')?Math.min(1,Math.max(0,(bs.y-P.y-3)/8)):0;lift+=(want-lift)*(reduced?1:1-Math.exp(-dt*2.5));
  fr.dt=dt;fr.px=P.x;{const w=F.water?.state;fr.py=w?.phase==='under'&&typeof w.eyeY==='number'?w.eyeY/* a splash-down: the lens follows its own soft line to the swimmer's height, not the body under and up */:P.y+(rtop()?.standing?.drop??0)/* CONTACT-1: the walk height */;}fr.pz=P.z;fr.face=pl.root.rotation.y;fr.vx=F.velocity?.x??0;fr.vz=F.velocity?.z??0;{const v=cx?.v;fr.jv=v?Math.hypot(v.x,v.z):0;}/* BOOST-2: the teleport test's speed from Town (CX.v): on futbolisland.app __fi2.velocity is not there (lib/dev/debugHooks.ts), the director saw 0 m/s, so a 30 fps dash frame (4.3 m > LEGAL.jump 4) read as a teleport and the view took the SPINNING body's yaw for 0.3 s (the swing and back). Only the teleport test reads it: the speed-driven view terms stay as production has them (0) */fr.reduced=reduced;fr.lift=lift;fr.alt=P.y-floorY;
  fr.chute=(F as {jetActions?:{state?:{phase?:string}}}).jetActions?.state?.phase==='parachute';/* CAM-FIX-7 (6) */
  fr.bits=(F.rideRef?.current==='jetpack'?1:0)|(F.dive?.diving?2:0)|flags|(p===2&&!ROOF_VIEWS?64:0);if(TRICK_RIDES.has(F.rideRef?.current??'')&&d.view!=='eye'){const al=fr.alt??0;if(al>0)fr.py=floorY+Math.max(0,al-TRICK_LIFT);}/* MOBILE-FIX-1 G */fr.soft=rideLift(dt,TRICK_RIDES.has(F.rideRef?.current??'')&&(fr.alt??0)<TRICK_LIFT&&!(fr.bits&3));/* CAM-P0c: swimming keeps the view; only diving (under water) keeps the dive camera */
  // Eye level: the ball at the feet is never in view (CAM-SPIKE §D): ball play (a kick wind-up, a shot, keep-ups), a skill move and
  // CAM-P0c dribbling hand over to Behind you, back to Eye level 1.5 s after (not remembered: the chosen view stays Eye level)
  const bd=bs?Math.hypot(bs.x-P.x,bs.z-P.z):99;
  const play=!!bs&&PLAY.has(bs.mode)||!!F.emoteTest?.moveFx?.s;/* CAM-P0c: not plain dribbling: the island's ball is always at the feet ('attached'), so Eye level would never walk */if(play&&!(fr.bits&1))eyeT=1.5;else if(eyeT>0)eyeT-=dt;/* CAM-P0c: flying keeps Eye level (a pilot's view) */
  if(d.view==='eye'&&eyeT>0&&!eyeLent){eyeLent=true;d.setView('behind');}else if(eyeLent&&d.view==='behind'&&eyeT<=0){eyeLent=false;d.setView('eye');}else if(eyeLent&&d.view!=='behind')eyeLent=false;
  fr.camFar=camFar(phone?CAM_FAR.phone:CAM_FAR.desktop,cam.position.y-WATER_Y,0);/* CAM-P0g: the low views' far plane (content.ts): never under the island's own (core: max with far0) */
  if(RD.on)cam.position.set(P.x+RD.x,P.y+RD.y,P.z+RD.z);/* REL-11: exact through the dash (Town's ease share + its height lock undone; its view direction is fixed, so the look is unchanged) */
  fr.land=phone&&tc.tier!=='strong'&&cam.aspect>LAND_GUARD.aspect;/* LANDREL heat guard (core.ts LAND_GUARD): weak / mid phones sideways */
  d.post(cam,fr);
  /* CAM-FIX-6 (D): the far globe (stadium2/globe/globeFar.ts) is a landmark while a view other than Original draws: it reads this camera's far plane (0 = Original's own rule) */
  CAMFAR.far=d.writing&&d.target!=='classic'?cam.far:0;
  // CAM-P0f: world prompts (Enter, Talk, Board, Sit, Play, pick-ups, stores, ...) in Behind you / Eye level: an anchor within PROMPT.r m
  // of the walker that the low lens cannot project (behind it / at it) is placed centre-low above the stick instead of hidden
  if(!projOf){projOf=Object.getPrototypeOf(P) as ProjProto;if(!projOf.__cv){const orig=projOf.project;projOf.__cv=true;projOf.project=function(this:V3,c:unknown){if(!PR.on||c!==PR.cam)return orig.call(this,c);const x=this.x,y=this.y,z=this.z;orig.call(this,c);if(this.z>=-1&&this.z<=1&&this.y<=PROMPT.top)return this;/* CAM-P0i (audit 18): an anchor over the low lens (a door sign, a talker's head 1 m away) projected into the top band: the prompt sat top-centre under the coins pocket */
    const dx=x-PR.x,dz=z-PR.z,dd=dx*dx+dz*dz;if(dd>PROMPT.r*PROMPT.r||y>PR.y+PROMPT.up||dd<.36&&y<PR.y+2)return this;this.x=0;this.y=PROMPT.y;this.z=0;return this;};}}
  PR.on=d.writing&&(d.target==='behind'||d.target==='eye')&&!(fr.bits&1);PR.cam=cam;PR.x=P.x;PR.y=P.y;PR.z=P.z;
  // CAM-P0g: low views: content (buildings / trees / props batches, small groups, moving units) to the content distance (130 / 190 m at
  // eye height, more with the camera's height), ground overlays to the haze's end, land / sea / sky / the bowl to the far plane
  {const low=d.writing&&(d.target==='behind'||d.target==='eye');if(low){wrap((F as unknown as {renderer?:{render:(s:unknown,c:unknown)=>unknown}}).renderer);let sc=pl.root as unknown as CNode;while(sc.parent)sc=sc.parent;
    const h=cam.position.y-Math.min(floorY,WATER_Y);{const q=cam.quaternion;cg.S.fx=-2*(q.x*q.z+q.w*q.y);cg.S.fy=-2*(q.y*q.z-q.w*q.x);cg.S.fz=-(1-2*(q.x*q.x+q.y*q.y));cg.S.half=Math.atan(Math.tan(cam.fov*Math.PI/360)*Math.max(1,cam.aspect));cg.S.budget=budgetOff?Infinity:phone?BUDGET.phone:BUDGET.desktop;}
    if(tc.far&&!farAsked){farAsked=true;farL=createFarLayer({phone,comic:farComic()});}
    if(farL)farL.tick(sc as never,s2Land()?'s2':'comic',farL.S.state==='wait'&&areaBusy()?0:dt);
    /* REL-10: the tier step (probe / guard: __fi2.heat = lib/graphics/islandHeat.ts) and the far layer plugged in only while not whole */
    {const ht=(F as unknown as {heat?:{tier?:number;saver?:boolean}}).heat;const wasW=tc.whole;tc.frame(dt,ht?.tier??0,!!ht?.saver,!!farL?.ready());if(wasW&&!tc.whole)cg.soften();/* REL-10 (D): no pop storm on a step-down */tagState.whole=tc.whole;/* REL-10: the full globe on the strong tier (globeView.ts globeFull) */(g as unknown as {__fiWhole?:boolean}).__fiWhole=tc.whole;const fo=!!farL&&tc.far&&!tc.whole;if(fo!==farOnGate){farOnGate=fo;if(!fo)farL?.off();cg.setFar(fo?farL:null);}}
    cg.frame(sc,cam,true,contentDist(fr.land?LAND_GUARD.far/* LANDREL heat guard */:tc.tier==='mid'&&!xs?MID.far:lowFar/* REL-10: MID's longer content distance */,h,cam.far,xs?XS_CAP:Infinity,phone?CONTENT_K.phone:CONTENT_K.desktop),cam.far,dt);
    /* CAM-P0h: the shadow box capped (content.ts SHADOW_LOW); Town's own cap (phone landscape) kept when smaller, given back after */
    const sf=F.shadowFit;if(sf){if(sf.areaCap!==capSet)capTown=sf.areaCap;const w=Math.min(capTown,shadowCap(phone,h));if(sf.areaCap!==w)sf.setAreaCap(w);capSet=w;aimHook(sf,F,P);}}
   else{aim.on=false;aim.keep=null;cg.frame(null as never,cam,false,0,0,dt);const sf=F.shadowFit;if(sf&&capSet!==null){if(sf.areaCap===capSet)sf.setAreaCap(capTown);capSet=null;}}}
  // CAM-P0f cost: the stadium match's live effects (ball trail, sparkle, rings: 8 draws) are walled in: hidden while the walker is outside the bowl
  if(liveFx&&liveFx.visible&&d.writing&&!inStadium(P.x,P.z)&&!seesPitch(inBowl(cam.position.x,cam.position.z,30),cam.position.y,Math.hypot(cam.position.x-S2.x,cam.position.z-S2.z),cg.S.D||lowFar)){liveFx.visible=false;hid.push(liveFx);}/* CAM-P0j: only while a view draws (a claim = the frame as with the switch off) */
  {const rt0=s2Land();if(rt0){if((!innerMesh||!innerMesh.parent)&&now-innerLook>2000){innerLook=now;let sc=pl.root as unknown as {parent:unknown;getObjectByName?(n:string):unknown};while(sc.parent)sc=sc.parent as typeof sc;innerMesh=(sc.getObjectByName?.('stadium2-inner') as typeof innerMesh)??null;}
   const c=cam.position;if(innerMesh&&!innerMesh.visible&&bowlGuard(innerMesh,inBowl(P.x,P.z,0),inBowl(c.x,c.z,0))){BOWL_GUARD.repairs++;if(g.__ct)console.warn('[camtrace] bowl guard repaired stadium2-inner');}}}
  // CAM-P0f (owner: "a shot goes where the camera looks"): Behind you / Eye level: a shot whose wind-up starts more than AIM_OFF off the
  // view's forward (the walker steering sideways, a look-around while standing) is aimed along the view (assist / goal finishes within it stay)
  if(bs&&bs.mode==='windup'){if(!aimed&&d.writing&&(d.target==='behind'||d.target==='eye')){const w=Math.atan2(Math.sin(d.yaw-bs.yaw),Math.cos(d.yaw-bs.yaw));if(Math.abs(w)>AIM_OFF)bs.yaw=d.yaw;}aimed=true;}else aimed=false;
  // the stick (core.ts STICK): keys or the thumb stick, read against the view on screen (Original = .857 / .515)
  if(cx){cx.y=d.faceNow();/* REL-7 (h) */cx.b=d.dashHeading();/* BOOST-2 */const a=d.stickInput(stick.x+(held.has('d')||held.has('arrowright')?1:0)-(held.has('a')||held.has('arrowleft')?1:0),stick.y+(held.has('s')||held.has('arrowdown')?1:0)-(held.has('w')||held.has('arrowup')?1:0));cx.c=a.c;cx.s=a.s;}
  /* CAM-SH (owner Dec 17: "remove the ring that's below the player, for walking, riding and flying"): with the camera views on, the
     player's own idle foot ring (Town.tsx 'player-foot-ring', cream #fff0b7, sized per ride) is not drawn in ANY view (Original too):
     -1 draw. Town sets its visibility every frame before this hook, so nothing to restore. KEPT: the same ring in its "hidden behind a
     building" state (orange, depth test off + the pin: hiddenPlayerMarker.ts: where you are), the Eye level loose-ball ring (below),
     aim / lesson / live-game / party rings (their own meshes). Switch off = this module never loads = the ring as today. */
  if(footRing===undefined){let sc=pl.root as unknown as Obj3;while(sc.parent)sc=sc.parent;footRing=sc.getObjectByName('player-foot-ring')??null;}
  if(footRing){const L=(footRing as unknown as {layers:{mask:number}}).layers,m=hideFootRing(footRing,d.view)?RING_OFF_MASK:1;if(L.mask!==m)L.mask=m;}if(cx?.m)cx.m.on=true;/* RING-2 (via Town's CX: the lazy chunk imports nothing first-load): the party's own colour ring (my colour, tilted with the flying body: the teal / maroon ring in the owner's Dec 18 pictures) is not drawn either; RING-2: the orange behind-a-building state only in Original (the other views keep the player in view; its pin above the head stays) *//* CAM-FIX-5 (audit 3B fault 8: Close, the player behind a building and no marker): the ring is no longer made invisible (Town's
     behind-a-building marker only runs while ring.visible: hiddenPlayerMarker.ts): it is moved off the camera's layer (not drawn: still -1 draw) and back
     on in its orange X-ray state */
  const eye=d.writing&&d.target==='eye';
  // Eye level: only the head is hidden (the body and its shadow stay: you see your own shadow); other views: the arm pulled right in
  // hides the walker for the frame (never the inside of the body). Restored at the next frame's start.
  /* CAM-SH (owner 218: "when changing camera angles, this shows. it needs to disappear more smoothly"): the flyer, its ride / pack and
     its own effects go TOGETHER by the lens's distance to the head (lensFade: 1 past 2.5 m, 0 at 0.8 m), not at the blend's start: the
     body + ride + pack when the fade is under half (never the inside of the body), the effects shrink with it (instance scale about
     each puff: no new material, no ghosts) and are not drawn at all in Eye level while flying (none emitted in front of the lens). The
     same near-fade in every view: puffs within 2.5 m of the lens shrink (Behind you sat in the exhaust's path when climbing). */
  tagState.px=P.x;tagState.py=P.y;tagState.pz=P.z;tagState.fly=!!(fr.bits&1);
  {const c=cam.position,k=d.writing&&d.target!=='classic'?lensFade(Math.hypot(c.x-P.x,c.y-P.y-1.3,c.z-P.z)):1,flying=!!(fr.bits&1);
   if(fxOf!==pl.root){fxOf=pl.root;fxList.length=0;let sc=pl.root as unknown as Obj3;while(sc.parent)sc=sc.parent;for(const n of PLAYER_FX){const o=sc.getObjectByName(n);if(o){fxList.push(o);(o as unknown as {renderOrder:number}).renderOrder=FX_ORDER;}}}/* CAM-SH (219): the player's effects draw after the world's labels (job badges 3, the hidden pin 11): a label behind them never paints over them */
   const gone=eye&&flying&&eyeFlyGone(k,d.blend)||k<=0;
   for(const o of fxList){if(!o.visible)continue;if(gone||eye&&flying){o.visible=false;hid.push(o);continue;}if(d.writing&&d.target!=='classic')nearFade(o as unknown as Inst,c.x,c.y,c.z);}
   if(flying&&gone&&pl.root.visible){pl.root.visible=false;hid.push(pl.root);const v=F.vehicle?.root;if(v&&v.visible){v.visible=false;hid.push(v);}}}
  if(eye&&fr.bits&1){/* flying: above (the flyer by the lens's distance) */}
  else if(eye){if(fr.swimY!==undefined){const sp=F.rideSplash?.mesh;if(sp&&sp.visible){sp.visible=false;hid.push(sp);}}/* CAM-P0i: the swimmer's own splash at the lens */if(headOf!==pl.root||hatT<=0){headOf=pl.root;hatT=2;head=(pl.root as unknown as Obj3).getObjectByName('player-head')??null;hats.length=0;(pl.root as unknown as {traverse(f:(o:Obj3&{name:string})=>void):void}).traverse(o=>{if(HAT_RE.test(o.name))hats.push(o);});}hatT-=dt;if(head&&head.visible){head.visible=false;hid.push(head);}for(const o of hats)if(o.visible){o.visible=false;hid.push(o);}/* CAM-FIX-5 (audit 3B fault 2: the bean's own hat as an orange wedge on 12 of 12 roofs + the zipline deck): the bean wears it on the torso, not under player-head */if(d.eyeBack>.08&&pl.root.visible){pl.root.visible=false;hid.push(pl.root);}/* CAM-FIX-5: the lens pulled back behind the head (a wall ahead): the body too */}
  else if(d.near<NEAR_HIDE&&pl.root.visible){pl.root.visible=false;hid.push(pl.root);}
  // CAM-P0d: every character type (beans: townsfolk, field players, volleyball, other players) near the lens is hidden; in the low views
  // (Behind / Eye) characters beyond FOLK_FAR of the walker are hidden too (heat: they drew 30+ calls on the horizon line, one watering
  // townsperson = 16; core.ts LOW_FAR has the measured grid)
  if(d.writing&&d.target!=='classic'){const c=cam.position,low=d.target==='behind'||d.target==='eye',ff=folkFar*folkFar;for(const r of beans){if(!r.visible)continue;const m=r.matrixWorld.elements,x=m[12],y=m[13],z=m[14];
   if(low&&(x-P.x)*(x-P.x)+(z-P.z)*(z-P.z)>ff||Math.abs(x-c.x)<2.2&&Math.abs(z-c.z)<2.2&&Math.hypot(x-c.x,y+1-c.y,z-c.z)<(d.target==='eye'?2:1.4)/* CAM-P0i: Eye level: a townsperson within 2 m of the lens filled a third of the screen (the lighthouse) */||d.target!=='eye'&&folkOnLens(x,z,c.x,c.z,P.x,P.z)){r.visible=false;hid.push(r);}}}
  // Eye level's ball marker (football teaching: "the ball is here"): the walker's own foot ring (same mesh + material: +0 programs),
  // a second copy at the ball on the ground while the ball is loose or at the feet within 25 m
  if(eye&&bs&&bd>2.5&&bd<25&&(bs.mode==='attached'||bs.mode==='return'||bs.mode==='drop')){/* the ball away from the feet (a loose ball): its ring */if(!ring){let sc=pl.root as unknown as Obj3;while(sc.parent)sc=sc.parent;const fr0=sc.getObjectByName('player-foot-ring');if(fr0){ring=fr0.clone();ring.scale.setScalar(.72);sc.add(ring);}}
   if(ring){const gy=rtop()?.surface(bs.x,bs.z,P.y+1)??P.y;ring.position.x=bs.x;ring.position.y=gy+.04;ring.position.z=bs.z;ring.visible=true;}}
  else if(ring&&ring.visible)ring.visible=false;
  // CAM-P0d: Eye level's ball marker (football teaching: where the ball is): at the feet = ready to kick / pass / shoot (pulses 3 times
  // when it comes back to the feet); loose = dimmed, its notch points to the ball on screen. Hidden in other views and while flying.
  const ms=!eyeBall||!(eye||eyeLent)||fr.bits&1||!bs?'':bs.mode==='attached'&&bd<2.5?'feet':bd>=2.5&&bd<60?'loose':'';/* CAM-P0f: the loose state also during the Behind hand-over (the ball away from the feet > 2.5 m), so a shot shows it */
  if(ms!==markS){if(ms&&!mark){mark=document.createElement('div');mark.className='fi-cv-ball';mark.dataset.camBall='';mark.setAttribute('role','img');
    mark.innerHTML='<svg viewBox="-20 -20 40 40" width="34" height="34" aria-hidden="true"><circle r="17" fill="#fff2cd"/><path d="M0-6 5.7-1.9 3.5 4.9h-7L-5.7-1.9Z" fill="#244d40"/><path d="M0-6V-17M5.7-1.9 15.8-5.3M3.5 4.9 9.8 13.6M-3.5 4.9-9.8 13.6M-5.7-1.9-15.8-5.3" stroke="#244d40" stroke-width="2.4"/></svg><i></i>';document.body.appendChild(mark);}
   if(mark){if(!ms)mark.style.display='none';else{mark.style.display='';mark.dataset.ball=ms;mark.setAttribute('aria-label',ms==='feet'?'Ball at your feet':'Ball is loose');if(ms==='feet'&&!reduced){mark.removeAttribute('data-pulse');void mark.offsetWidth;mark.setAttribute('data-pulse','');}}}markS=ms;markA=NaN;}
  if(ms==='loose'&&mark&&bs){const a=Math.atan2(bs.x-P.x,bs.z-P.z)-d.yaw,w=Math.atan2(Math.sin(a),Math.cos(a));if(!(Math.abs(w-markA)<.03)){markA=w;(mark.lastChild as HTMLElement).style.transform=`rotate(${(-w).toFixed(3)}rad)`;}}
 }
 return {d,frame,cg,guard:BOWL_GUARD,setCx(c:CX){cx=c;},far:()=>farL,/** REL-10: the tier read-out */tier:()=>tc.info(),/** LANDREL: the sideways heat guard (read-out; the object only for the measuring run) */land:()=>!!fr.land,landGuard:LAND_GUARD};
}
export type Runtime=ReturnType<typeof createRuntime>;

let ui:{btn:HTMLButtonElement|null;chip:HTMLElement|null;chipT:ReturnType<typeof setTimeout>|undefined;menu:HTMLElement|null}={btn:null,chip:null,chipT:undefined,menu:null};
function rt(){if(!g.__fiCV){g.__fiCV=createRuntime();g.__fiCV.d.subscribe(sync);const v=safeGet();if(v!=='classic')g.__fiCV.d.setView(v,true);/* CAM-FIX-6: instant = the first drawn frame is already the view (core setView: no blend from Original) */}return g.__fiCV;}
function sync(){const b=ui.btn,d=g.__fiCV?.d;if(!b||!d)return;const forced=d.forced;b.dataset.camView=d.view;b.toggleAttribute('data-cam-forced',forced);
 b.setAttribute('aria-label',`Camera view: ${VIEW_LABEL[d.view]}${forced?' (Original here)':''}. Tap for the next view, double-tap or hold to reset the angle, hold for the list`);}
function chip(text:string){
 const b=ui.btn;if(!b)return;ui.chip?.remove();clearTimeout(ui.chipT);
 const c=document.createElement('p');c.className=styles.chip;c.setAttribute('role','status');c.setAttribute('aria-live','polite');c.dataset.camChip='';c.textContent=text;
 const r=b.getBoundingClientRect();c.style.top=`${Math.round(r.bottom+10)}px`;c.style.left=`${Math.round(r.left)}px`;
 document.body.appendChild(c);ui.chip=c;ui.chipT=setTimeout(()=>{c.remove();if(ui.chip===c)ui.chip=null;},1250);
}
export function choose(v:ViewId){const r=rt();r.d.clearTilt();/* REL-11 */r.d.setView(v);safeSet(v);sync();chip(r.d.forced?'Original view here':VIEW_LABEL[v]);}
/* CAM-P0j (audit 2, M2: the button dead for 7+ minutes): a press first lets go of a stale hold (nothing claims, nobody moves the camera);
   only a live owner (the bowl, a seat, a lesson, the train...) keeps the chip */
export function cycle(){const d=rt().d;d.clearTilt();/* REL-11 */if(d.forced&&!d.heal()){chip('Original view here');return;}choose(VIEWS[(VIEWS.indexOf(d.view)+1)%VIEWS.length]);}
/** CAM-FIX-5: the camera button's hold (ms) and double-tap window (ms) */
export const LONG_MS=500,DOUBLE_MS=350;
/** CAM-FIX-5: the button's tap rule (pure; tests): a tap within DOUBLE_MS of the last = 'reset' (+ `undo`: the view the first tap cycled
 *  away from); a tap on a turned view waits for a second one ('wait'); else 'cycle' (at once, remembered for the undo). */
export function tapRule(){let last=-1e9,from:ViewId|null=null;
 const f=(t:number,view:ViewId,turned:boolean,pending:boolean):{k:'reset'|'wait'|'cycle';undo?:ViewId|null}=>{
  if(pending){last=-1e9;from=null;return {k:'reset',undo:null};}
  if(t-last<DOUBLE_MS&&from){const u=from;last=-1e9;from=null;return {k:'reset',undo:u};}
  if(turned){from=null;return {k:'wait'};}last=t;from=view;return {k:'cycle'};};
 return Object.assign(f,{cycled(view:ViewId,t:number){last=t;from=view;}});}
function closeMenu(focusBtn=false){const m=ui.menu;if(!m)return;ui.menu=null;m.remove();document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',menuKey,true);ui.btn?.setAttribute('aria-expanded','false');if(focusBtn)ui.btn?.focus({preventScroll:true});}
function outside(e:Event){if(ui.menu&&!ui.menu.contains(e.target as Node)&&e.target!==ui.btn)closeMenu();}
function menuKey(e:KeyboardEvent){const m=ui.menu;if(!m)return;const items=[...m.querySelectorAll<HTMLButtonElement>('button')],i=items.indexOf(document.activeElement as HTMLButtonElement);
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu(true);}
 else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();items[(i+(e.key==='ArrowDown'?1:items.length-1))%items.length]?.focus();}
 else if(e.key==='Tab'){closeMenu();}}
export function picker(){
 const b=ui.btn;if(!b)return;if(ui.menu){closeMenu(true);return;}const d=rt().d;
 const m=document.createElement('div');m.className=styles.menu;m.setAttribute('role','menu');m.setAttribute('aria-label','Camera view');m.dataset.camMenu='';
 for(const v of VIEWS){const it=document.createElement('button');it.type='button';it.className=styles.item;it.setAttribute('role','menuitemradio');it.setAttribute('aria-checked',String(v===d.view));it.dataset.camPick=v;
  it.textContent=VIEW_LABEL[v];it.addEventListener('click',()=>{closeMenu(true);choose(v);});m.appendChild(it);}
 if(d.turned){const it=document.createElement('button');it.type='button';it.className=styles.item;it.setAttribute('role','menuitem');it.dataset.camReset='';it.textContent='Reset angle';it.addEventListener('click',()=>{closeMenu(true);d.resetOrbit();});m.appendChild(it);}
 const r=b.getBoundingClientRect();m.style.top=`${Math.round(r.bottom+10)}px`;m.style.left=`${Math.round(r.left)}px`;
 document.body.appendChild(m);ui.menu=m;b.setAttribute('aria-expanded','true');
 document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',menuKey,true);
 (m.querySelector('[aria-checked=true]') as HTMLButtonElement|null)?.focus({preventScroll:true});
}
function mountButton(){
 const nav=document.querySelector<HTMLElement>('nav[data-hud-triggers]');if(!nav)return;
 if(ui.btn&&nav.contains(ui.btn))return;
 const settings=nav.lastElementChild as HTMLElement|null,paths=nav.firstElementChild;if(!settings||!paths)return;
 const b=document.createElement('button');b.type='button';b.className=settings.className;b.dataset.camView='classic';b.title='Camera view · C';b.innerHTML=CAM_SVG;
 paths.after(b);nav.dataset.camviews='';attach(b);
}
/** Wire the HUD button (built by mountButton: same classes as Settings, right after Paths = Friends' old spot). */
export function attach(btn:HTMLButtonElement){
 rt();if(ui.btn===btn)return api;ui.btn=btn;btn.dataset.camReady='';btn.setAttribute('aria-haspopup','menu');btn.setAttribute('aria-expanded','false');
 let hold:ReturnType<typeof setTimeout>|undefined,longed=false;
 /* CAM-FIX-5 (phone night Q2: a double-tap on the button did not reset the angle): a HOLD (LONG_MS) on a turned view resets its angle
    ("Angle reset"); on an unturned view it opens the list as before. A double-tap (DOUBLE_MS) resets too: a first tap that already cycled is
    undone (never two views later); the button no longer zooms on iOS (touch-action: manipulation, the CSS). Desktop double-click = the same. */
 btn.addEventListener('pointerdown',e=>{if(e.button!==0)return;longed=false;clearTimeout(hold);hold=setTimeout(()=>{longed=true;const d=rt().d;if(d.swung&&!d.forced){d.resetOrbit();chip('Angle reset');}else picker();},LONG_MS);});
 const cancel=()=>clearTimeout(hold);btn.addEventListener('pointerup',cancel);btn.addEventListener('pointerleave',cancel);btn.addEventListener('pointercancel',cancel);
 let pend:ReturnType<typeof setTimeout>|undefined;const tap=tapRule();
 btn.addEventListener('click',e=>{if(longed){longed=false;e.preventDefault();return;}if(ui.menu){closeMenu();return;}const d=rt().d;
  const a=tap(performance.now(),d.view,d.swung&&!d.forced,!!pend);/* REL-11: a tilt alone never makes a tap wait / reset: the tap cycles as always and the switch clears the tilt */clearTimeout(pend);pend=undefined;
  if(a.k==='reset'){if(a.undo&&a.undo!==d.view)choose(a.undo);d.resetOrbit();chip('Angle reset');return;}
  if(a.k==='wait'){pend=setTimeout(()=>{pend=undefined;tap.cycled(d.view,performance.now());cycle();},DOUBLE_MS);return;}cycle();});
 btn.addEventListener('contextmenu',e=>{e.preventDefault();clearTimeout(hold);picker();});
 sync();return api;
}
const busyKeys=()=>!!document.querySelector('.town-app:is([data-train-riding],[data-live-join],[data-practice]),dialog[open]');
/** lag_camviews (lib/lagSwitches.ts semantics, read here: this chunk imports nothing the first-load chunks use): on with
 *  ON by default since LIVE-1 (Dec 18), off with ?lag_camviews=0 or ?lag=0. tests/camviews-hud.cjs pins it to lagOn('camviews'). */
/** FAR-1: lag_far (the far layer) on with ?lag_far=1 (and the camera views), never with ?lag=0 / lag_far=0. */
export function gaitWanted(q=typeof location==='undefined'?'':location.search){try{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&p.get('lag_gait')==='1';}catch{return false;}}/* REL-2: the WALK-1/2 gait in the views, default OFF */
/** FAR-4: the far layer's DEFAULT (outside the whole-island tier, i.e. phones / tablets / the XS class). THE SWITCH: `true` turns
 *  lag_far on by default there (?lag_far=0 off); flip only after the build + audit + a real phone (FAR-4.md).
 *  REL-10: the runtime now takes the tier controller (tier.ts: MID draws the stand-ins by default); farOn / wholeOn are kept as the
 *  live rule for the WEAK / desktop tiers (tier.ts reproduces them; tests/whole-tiers.cjs checks the two agree). */
export const FAR_DEFAULT=true;
export function farOn(q=typeof location==='undefined'?'':location.search){try{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&(p.get('lag_far')==='1'||FAR_DEFAULT&&p.get('lag_far')!=='0');}catch{return false;}}
/** ONE-ARM: lag_onehill, default ON: the hill drawn once more, lower, where the lens looks out of a steep bank; =0 = the gap stays open (tests/camviews-ride.cjs) */
export function hillWanted(q=typeof location==='undefined'?'':location.search){try{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&p.get('lag_onehill')!=='0';}catch{return true;}}
/** PULL-BACK (Dec 23 2026): lag_turnback, default ON: the player walks where the thumb pulls while the view turns round; =0 = the walk follows the turning view (an arc). tests/camviews-pull.cjs */
export function pullWanted(q=typeof location==='undefined'?'':location.search){try{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&p.get('lag_turnback')!=='0';}catch{return true;}}
/** ONE-ARM (Dec 22 2026): lag_onearm, default ON, ?lag_onearm=0 / ?lag=0 = the camera as it was. tests/camviews-ride.cjs pins it to lagOn('onearm'). */
export function oneWanted(q=typeof location==='undefined'?'':location.search){try{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&p.get('lag_onearm')!=='0';}catch{return true;}}
/** FAR-4: lag_whole (the whole-island tier on strong devices): default ON, ?lag_whole=0 / ?lag=0 off. */
export function wholeOn(q=typeof location==='undefined'?'':location.search){try{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&p.get('lag_whole')!=='0';}catch{return true;}}
/** LIGHT-1: `&camlight=0` keeps the low views' character light off (A / B). */
/** FEEL-1: the dev control scheme (core.ts CTL): &ctl=a2 | c | b (and &ctlback=turn | step) is remembered on this device (localStorage
 *  'fi-ctl'). REL-6 (owner Dec 18: "we need the new easier to use controls up and running"): absent + nothing stored = a2 (turn-with-view)
 *  for everyone; &ctl=a gives the old scheme back and is remembered on the device too. Read only by this lazy chunk. */
export function ctlWanted(q=typeof location==='undefined'?'':location.search,st:{getItem(k:string):string|null;setItem(k:string,v:string):void;removeItem?(k:string):void}|null=(()=>{try{return localStorage;}catch{return null;}})()):{ctl:CtlId;back?:CtlBack}{
 const ok=(v:string|null|undefined):v is CtlId=>v==='a'||v==='a2'||v==='b'||v==='c',okB=(v:string|null|undefined):v is CtlBack=>v==='turn'||v==='step';
 try{const p=new URLSearchParams(q),c=p.get('ctl'),b=p.get('ctlback');
  if(ok(c)){try{st?.setItem('fi-ctl',c+(okB(b)?':'+b:''));}catch{}return {ctl:c,back:okB(b)?b:undefined};}
  const v=(()=>{try{return st?.getItem('fi-ctl')??'';}catch{return '';}})(),[c2,b2]=v.split(':');if(ok(c2))return {ctl:c2,back:okB(b)?b:okB(b2)?b2:undefined};
  return {ctl:'a2',back:okB(b)?b:undefined};}catch{return {ctl:'a2'};}}
export function camLightFlag(q=typeof location==='undefined'?'':location.search){try{return new URLSearchParams(q).get('camlight')!=='0';}catch{return true;}}
const camLightOn=camLightFlag();let LS:CX['l']|null=null;const L2=light2Wanted()?light2Look():undefined;/* LIGHT-2: ?lag_light2=1 (DARK) = round 2's look (light2.ts); off = LIGHT-1's */
export function camViewsOn(q=typeof location==='undefined'?'':location.search){try{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&p.get('lag_camviews')!=='0';}catch{return true;}}/* LIVE-1: ON by default; ?lag_camviews=0 / ?lag=0 off */
let booted=false,slopeDone=false;
/** Town calls this once per mount when lag_camviews is on: hook + button + C key. */
export function boot(cx:CX){
 RT=cx.r??null;LS=cx.l??null;slopeDone=false;/* ROOF-1: pitched roofs as planes (lib/town/roofSlope.ts, installed by the frame once the world is there; &lag_roofslope=0 off) */
 css();const r=rt();r.setCx(cx);cx.f=r.frame as (c:never,p:number)=>void;mountButton();
 /* calm-start (Dec 26 2026, lib/conductor.ts): the roof planes take 70 ms on a slow phone in one go: in a turn while the loading card waits (or on a title at rest); without a turn the frame does it, as before */
 if(conductor.on)void conductor.turn('roofs',{rank:0}).then(ms=>{if(ms>=0&&!slopeDone&&RT===(cx.r??null))slopeDone=installRoofSlope(RT,g.__fi2?.world as never)!==false;});
 if(booted)return;booted=true;
 addEventListener('keydown',e=>{if((e.key!=='c'&&e.key!=='C')||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented)return;const t=e.target as HTMLElement|null;
  if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))||busyKeys())return;cycle();});
 // the comic look's own dev chase camera (?cam=low, comicLook.ts) draws after everyone: it owns the camera while it is on
 if(/[?&]cam=low\b/.test(location.search))r.d.claim('comic-low');
}
/** SMART-S12 (Dec 17 2026): the dark lag_boxcull / lag_freeze slices ride in this chunk (rowSlide.ts boots them; no chunk of their own). */
export {bootSmart} from './smart';
const api={attach,cycle,picker,choose,boot,runtime:rt};
export default api;

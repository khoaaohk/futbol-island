// CAM-P0 (Dec 16 2026; owner: "start work on the new camera angles"): the island camera views, behind the dark switch lag_camviews.
// Lazy chunk (lib/town/camViewsBoot.ts loads it on the first press of the camera button, the C key, or when this device remembers a
// view other than Classic). Pure maths + one director; no THREE import (the camera is duck-typed), Node-testable (tests/camviews-*.cjs).
//
// ONE owner of the island camera per frame (the SIT-RESTORE / X6-M2 lessons):
//  - Town's follow camera stays the source for Classic. With the view on Classic and settled the director writes NOTHING (byte- and
//    behaviour-identical to today). Town calls pre() before its follow ease (puts Town's OWN last follow pose back, so a view never
//    drags Town's eased pose: the M2 bug), post() right after the follow camera's lookAt (the base pose every override then starts
//    from) and end() after the override chain (vending / gashapon / fishing / live match / practice / emote / jobs / cannon / easel /
//    zipline / the new stadium's interior view / stadium sit / cafe seat / stadium shake).
//  - Claims: any system may claim(owner) / release(owner). Town passes its own claims as bits each frame (flying, water, lessons, the
//    tunnel, the train, a live match, the train roof, the emote camera); the DOM flags (fishing, practice, gashapon, live join, train)
//    and the stadium bowl's footprint claim too; and end() DETECTS any other writer (the camera or its lens not where the view left
//    it) and claims for it. While any claim holds, the view is Classic (the owner's own camera on Town's untouched pose); ~0.6 s after
//    the last release it eases back to the player's chosen view.
//  - The lens (fov / far) has one owner: the director only changes it while it writes, captures the base when it starts and hands it
//    back ONCE when it stops (only if the lens is still what it set: another owner's lens is never touched).
//  - Every smoothed quantity steps on a fixed 1/30 s clock (Y4 bug 2): uneven phone frames do not move the camera off its path.
/* Owner Dec 16 (after the test camera): "only behind, close, and eye level for now. don't worry about sides. keep the original. but be
   able to rotate angles from that same perspective". The button cycles Original -> Close -> Behind you -> Eye level. 'side' stays as a
   code path only (not in the cycle or the list). Every view can be turned round the walker (orbit), keeping its own height / distance. */
import {ONE,newOne,oneArm,backPlane} from './oneArm';import {cliffClear,newCliff,CLIFF,type Hill} from './cliffClear';
export type ViewId='classic'|'close'|'behind'|'eye'|'side';
/** CAM-FIX-6 (owner Dec 18: "by default the view should be behind you from now on"): the button's cycle / the list's order starts at the
 *  default, Behind you, then the next-closest look (Close), Original, Eye level. Was Original -> Close -> Behind you -> Eye level. */
export const VIEWS:readonly ViewId[]=['behind','close','classic','eye'];
/** CAM-FIX-6: the view a player with no saved choice (fi2-camview-v1 absent / invalid) starts in, with the camera views on */
export const DEFAULT_VIEW:ViewId='behind';
export const VIEW_LABEL:Record<ViewId,string>={classic:'Original',close:'Close',behind:'Behind you',eye:'Eye level',side:'Side'};
/** Today's stick mapping (Town.tsx: ix = sx*.857 + sy*.515, iz = -sx*.515 + sy*.857). Classic returns THIS object. */
export const AX0={c:.857,s:.515};
export const STEP=1/30;
/** Blend times (s): a view change, the return after a claim, a soft hand-over to Classic (take-off, into the water). */
/** MOBILE-FIX-1 D (audit 14: Behind you -> Close by the button = a 35 deg cut, 2 of 42 frames with the player off screen): a view chosen by
 *  the player eases in VIEW_EASE_S from the pose last DRAWN (Ld: after the arm, the dolly, the wall pose; it was the pre-arm pose D), and the
 *  blend swings round the player (direction + distance, never a straight line through the head), so the player stays on screen. */
export const VIEW_EASE_S=.35;
export const SWITCH_S=.9,RETURN_S=.6,SOFT_S=.45,RELEASE_HOLD_S=.25;
/** Low views see less far: far plane (the haze follows it: lib/graphics/horizonHaze.ts) for Behind / Side. CAM-SPIKE-DEC16 §A (Mac,
 *  iPhone WebKit profile, worst of 8 headings): 220 m peaks at +20 % draws vs today's worst spot, 160 m at -3 %, 0 extra pack fetches;
 *  500 m is ~2x: never. 220 m on desktop + iPhone 12 class and newer, 160 m on the XS / 4 GB class (lib/graphics/pxClass xsClassPage). */
export const LOW_FAR={desktop:150,phone:130,xs:130};/* CAM-P0j (audit 2, item 15: desktop 2.1-2.5x Original's draws at the plaza / Lily Pond / ferry / a street): desktop 190 -> 150 m */
/** CAM-P0d cost pass (Mac, iPhone WebKit profile, 8 spots x walking + flying at 40 m): at 220 m Behind / Eye drew up to 1.9x Original's
 *  draws at the same spot (the plaza 66 -> 122, Coral Cay 89 -> 177: island chunks + characters 40-220 m out on the horizon line; one
 *  watering townsperson alone = 16 draws). A grid of far x character cut-offs over the 8 spots (walking + flying): phone 130 m +
 *  characters beyond 40 m hidden in the low views (index.ts FOLK_FAR) is the first pair within +25 % everywhere; desktop 190 m + 50 m (+50 %).
 *  Tilting the low views down does not help (the horizon stays in the frame: only sky is cut). XS / 4 GB class: never past XS_CAP. */
export const XS_CAP=160;
/** Phone portrait (CAM-SPIKE §B4): the walker's feet sat at screen y -0.42, under the joystick + buttons. The look point drops by this
 *  much (m, scaled by portraitK) so the walker sits near y -0.2. Sky ball / shot (§D): the view backs off and looks up by LIFT x 0..1. */
export const PORTRAIT_DROP={behind:1.2,side:.9},LIFT={back:4,up:4.5,look:4};
/** Closer than this (m) from the walker's head, the walker is hidden for the frame (the arm pulled right in: never inside the body). */
export const NEAR_HIDE=.7;/* CAM-P0i: was 1.2 m: the over-the-shoulder pose (~1.25 m) and a stall's tight arm (0.8 m) hid the walker; the near plane now stays off the body (nearW) */
/** Controls (owner Dec 16: "the controls need to be better"; "when moving up key and moving forward, it turns to the side"): the stick's
 *  meaning is taken from the camera on screen at the PRESS and locked until every movement key / the thumb is let go: never because the
 *  walker or the camera turned. W held = a straight line away from the camera; a reverse mid-press walks straight back, no flip. */
export const STICK={dead:.2,resample:Infinity,/** CAM-P0c: a thumb within this of straight up (rad, 8 deg) counts as straight (no slow steer from a thumb a hair off) */straight:.14,/** follow cone (rad): Behind / Eye turn toward the walker only while it travels within this of the view's forward */cone:.61};/* CAM-P0b control test 8: re-taking on a direction change (0.6 rad) SPIRALS when the thumb sweeps a circle (the camera follows the walker, each re-take adds its turn: 460 deg of camera for 240 of thumb). So: locked from the press until every movement input is let go. */
/** Desktop right-drag orbit (Behind / Side): rad per px, the limit, the ease back (/s) after the button is let go. */
export const ORBIT={perPx:.006,max:Math.PI*.75,back:2.2};
export const CLOSE_K=.5;
export const BEHIND={back:6.5,up:3,look:1.5,ahead:2.5,fov:55,fovPortrait:66};
/** LANDREL heat guard (AGENTS.md: phone heat is primary; LANDSCAPE.md: Behind you sideways drew up to 2.75x portrait's draws, plaza 176 vs
 *  64): a PHONE held sideways (camera aspect > `aspect`) on the WEAK / MID tiers (tier.ts). The low views' content distance base is `far` m
 *  (not LOW_FAR.phone 130 / MID.far 180; the haze follows it: contentFog) and Behind you's lens is at most `fov` deg. STRONG phones (they
 *  already draw the whole island) and desktop: unchanged. Chosen from a headless sweep (844x390 vs 390x844, weak tier, draws x portrait at
 *  plaza / north beach / stadium front): 80 m + 50 deg 1.50 / 1.29 / 1.15; 70 + 45 1.33 / 1.16 / 1.08; 65 + 45 1.29 / 1.09 / 1.05 (target <= ~1.3).
 *  Distance alone stalls at the plaza (dense near sides): the narrower lens is the second lever. Mutable (runtime `landGuard`) only for
 *  measuring; never written by the game. */
export const LAND_GUARD={aspect:1.3,far:65,fov:45};
/** CAM-P0c (owner: "while in any view and trying to fly. it zooms out. it should be the same perspective when flying"): flying keeps
 *  the chosen view. Original = today's flight camera; Close = Close on the flight camera, easing out with speed by up to `close`
 *  (+30 %); Behind you = the same chase, its offsets scaled by up to `back` / `up` with speed; Eye level = a pilot's view tilted down by
 *  `down` m at 10 m ahead (~17 deg), no roll. `spd` = the speed (m/s) of the full scale. Eased in / out over `ease` s (fixed clock).
 *  Behind / Eye steer toward the stick within `cone` (rad: D / A held = a gentle turn, `turn`), S never swings the view round. */
export const FLY={/** (CAM-P0c cost table: at 40 m up on the iPhone profile Behind / Eye drew up to 2x Original's flight view at +1.5 m per m) the far grows only above farFrom m */farFrom:60,/** Behind / Eye far plane while flying: + this many m per m above the ground (capped at the flight camera's own far): from the
 *  sky launch (207 m up) the island was beyond 220 m and only sky showed */farPerM:1.5,close:.3,back:.5,up:.5,down:1.9,spd:25,ease:.8,cone:1.75,turn:{rate:.7,max:1.2}};
/** Eye level (CAM-SPIKE cam=eye): the eyes at 1.6 m, looking 10 m ahead and a little down; fov 62 (68 phone portrait) for kids' comfort, no bob. */
export const EYE={up:1.6,ahead:10,down:1.1,fov:62,fovPortrait:65,/** CAM-P0c: the eye sits this far in front of the head's middle (the head alone is hidden; the body + its shadow stay) */fwd:.18,/** CAM-P0c: standing with the ball at the feet, the eyes look down at it (m more drop at 10 m ahead: ~39 deg), eased */peek:7};
/** CAM-FIX-5: Eye level's lens vs walls: kept `off` m off any face (was LEGAL.wallOff 0.25), a face within `look` m straight ahead pulls
 *  the lens back along the view by up to `back` m behind the head's centre (eased at `rate` /s) */
export const EYE_WALL={off:.35,look:.6,back:.45,rate:8};
/** CAM-FIX-5: the distance (m) from the head (x, y, z) along the level direction (ux, uz) to the first wall / roof / box face (poles skipped), up to L */
export function wallAhead(ctx:ArmCtx,x:number,y:number,z:number,ux:number,uz:number,L:number,fy=0){let t=1;const bx=x+ux*L,bz=z+uz*L;
 for(const [g,obs] of [[ctx.walls,false],[ctx.roofs,false],[ctx.obs,true]] as const){if(!g)continue;for(const o of g.query((x+bx)/2,(z+bz)/2,L/2+.1)){if(pole(o))continue;const tp=o.top??(obs?obsTop(o,fy):fy+12),fl=o.floor??-50;if(y<=fl||y>=tp)continue;
  if(Math.abs(x-o.x)<o.w/2&&Math.abs(z-o.z)<o.d/2)continue;/* the head inside its footprint (a doorway, a roof over you) */const e=segEntry(x,y,z,bx,y,bz,o,0,fl,tp);if(e<t)t=e;}}
 return t*L;}
export const SIDE={out:8,up:2.4,look:1.1,fov:50,fovPortrait:64};
/** Heading: travel low-pass (s), ease rate (/s), the turn-round cap (a reverse swings round in ~0.8 s), the speed below which it holds. */
export const TURN={lp:.35,rate:3.2,max:Math.PI/.8,min:.8},SIDE_TURN={lp:1,rate:1.2,max:Math.PI/1.6,min:.8};
/** Spring arm: margin kept off a box (m), shortest arm (m), let-out speed (m/s), ground clearance (m), pivot height (m). */
/** GROUND-4: how fast the ground may shorten the arm in the air (m/s): 0.6 m in a frame at 30 a second */
export const FLY_IN=18;
export const ARM={margin:.4,min:1.3,out:4,ground:.6,pivot:1.6};
/** CAM-P0i (Fable audit CAM-AUDIT-1, majors 1-4, 7-8, 13: the camera inside a wall, a hillside, a station, a crown; the walker gone for
 *  seconds): ONE rule for the low views' lens. It is never (a) under the ground + `ground` m, (b) inside a building / wall / roof box up to
 *  its top (the boxes the walker collides with), a tree crown or (c) a train car. The arm keeps at least `minFoot` / `minRide` m: when the
 *  straight arm is shorter it LIFTS round the head (`lifts`, shares of RAISE.max) or, under a crown, drops under it (`under` m over the
 *  head); only when nothing is that long does it take the over-the-shoulder pose (`shoulder`, ~1.25 m: the walker stays drawn). Obstacles
 *  thinner than `thin` (fences, posts, poles, benches, trunks) never pull the arm (they pulled it to 0 m from 0.4 m away: the walker hidden
 *  for 9 s at Summit). Lift: up at `upRate` /s, down after `downHold` s clear at `downRate` /s. `wallOff`: Eye level's lens kept off a wall. */
export const LEGAL={ground:.3,minFoot:2.2,minRide:3.2,lifts:[.2,.4,.6,.8,1],under:.3,shoulder:{back:1.1,side:.5,up:.3},thin:.8,upRate:9,downRate:2.5,downHold:.5,wallOff:.25,jump:4,slide:1.5,
 /** CAM-P0j (audit 2, M5 / M7: Behind dropped to a straight-down, player-less view by traffic-light poles, lamp posts, shop fronts, on sand):
  *  a box no wider than `pole` m both ways (posts, poles, sign legs, trunks, bollards) never changes the low views' camera (it may pass
  *  through the view); the lift round the head stops at `liftE` rad over the level (55 deg) and `liftUp` m over the unlifted lens */
 pole:1,liftE:55*Math.PI/180,liftUp:6,/** a real building face within `flush` m of the head: the lift may go to `flushE` (the Coaches Centre, the station houses) */flush:2.5,flushE:75*Math.PI/180,
 /** a short arm (under `shortArm` m: the shoulder pose, a lift that met a wall) looks down at the walker's chest by up to `shortLook` (the walker
  *  was at / under the bottom edge: Coaches Centre, the stations, audit 2 M7) */shortArm:4.5,shortLook:.75,
 /** CAM-P0j (M3 / M4): Eye level's lens is the walker's head (feet + EYE.up), never lifted by a roof / deck; its pitch follows the slope under
  *  the feet (ground at the feet vs `slopeAt` m ahead on the walker's own level; an uneven rise or one over `slopeStep` m = a step / kerb / roof,
  *  not a slope), at most `slopeMax` rad (12 deg), eased at `slopeRate` /s */
 slopeAt:2.5,slopeStep:2,slopeMax:12*Math.PI/180,slopeRate:3};
/** CAM-P0i: the near plane (Town's is 1 m: the lens 0.4 m off a wall saw 0.6 m INTO it: the yellow Coaches Centre screen, the white
 *  Summit hillside). The low views draw with the largest of these whose near-plane rectangle (and every smaller one) is clear. */
/** CAM-P0i: Eye level's look point stays this far over the ground ahead (a steep slope up) */
export const EYE_SLOPE=1.2;
/** CAM-P0k: the wall slide (Behind you, a wall within LEGAL.flush m of the head and an arm shorter than `short` m or steeper than `steep`
 *  rad): `side` m beside the walker, `back` m behind (first clear), `up` m over the pivot, `ahead` m look point at `chest` m. Pinned by 23e. */
export const SLIDE={short:2.6,steep:.61,side:1.3,off:.75,up:.2,ahead:.5,chest:1.1,probe:3,rate:6,min:1.25,pitch:35*Math.PI/180} as const;
/** CAM-FIX-5: the crane (a wall / alley / stair behind the walker): used when the straight arm is under `short` m; the lens `back` m at most
 *  behind (free at head height, `pad` m off boxes), raised until `dist` m from the head (at least `minUp` m of clear column), looking at
 *  `ahead` m in front of the walker at `look` m; target eased at `rate` /s, weight in at `inRate`, out at `outRate` after `hold` s clear */
export const CRANE={short:4.5,back:5,pad:.35,dist:6.3,minUp:2.5,ahead:2.2,look:.9,rate:5,inRate:6,outRate:2,hold:.6} as const;
/** CAM-FIX-5: a station house's assumed top over the walker's ground (trainWorld.ts station houses: eaves ~4.6, ridge ~6.4 m) */
export const STATION_TOP=6.4;
/** CAM-FIX-8 (AUDIT-R2 part 6: the camera on the head with the back to a wall): when every spot is short, Behind you widens the vertical
 *  field of view until the walker (1.8 m) is at most `desk` / `phone` of the screen height, up to `max` deg; eased in at `inRate`, held
 *  `hold` s, out at `outRate` (no pumping) */
export const WIDE={desk:.33,phone:.37,max:80,inRate:6,outRate:1.5,hold:.6} as const;
/** CAM-FIX-7 (1, 3; audit R2 200-0016: waiting on the Kick-about Sands platform facing the stopped train, the shelter wall + its roof behind:
 *  arm 0.21 m, the player 1.0 of the screen; LIVE-1 smoke: the (-31, -66) alley, 67-90 %): the DOLLY. When the wanted arm is long but comes
 *  out under `need` m and the crane cannot rise (a canopy / roof / awning overhead), the lens goes to the best clear spot round the walker:
 *  along the view's back direction turned by `turns` (rad), along the long axes of the boxes within `axisR` m (a platform's shelter wall,
 *  an alley's walls) and of a train car within reach (ArmCtx.axis); `far` .. `near` m out (steps of `step`), at `ups` m over the head pivot
 *  (high first; under a canopy the high ones are illegal: never inside it). A spot counts only with a clear line from the head AND the
 *  chest, `pad` m off every face (never in a wall or a train car). Score: distance (to `far`), + `back` x how much it is behind the view,
 *  + `keep` for the spot in use (no flip-flop). Searched every `every` s (at once when the spot in use turns illegal); the spot is held
 *  RELATIVE to the walker (moves with them), eased like the crane, looking at the chest `ahead` m along the view. */
export const DOLLY={need:4,far:6.5,near:3,step:.75,ups:[1,.4,-.2,2.2,3.4],turns:[0,.5,-.5,1,-1,Math.PI/2,-Math.PI/2,2.1,-2.1],axisR:4,axisMin:3,pad:.35,back:1.2,keep:1.5,
 every:.25,rate:5,inRate:6,outRate:2,hold:.6,look:1.1,ahead:1} as const;
/** CAM-FIX-9 (AUDIT-R3 C1): the dolly's solution is sticky (see the dolly in post()): re-picked after `bad` s with the walker hidden (at once
 *  when illegal), or walking, for a spot `margin` better for `better` s / one within `behind` rad of behind the travel while the one in use
 *  is more than `front` rad off it; the same side `same` bonus, never the other side within `side` s (`mid` rad round straight behind /
 *  in front count as no side). Moves round the walker: bearing spring `w` (critically damped), at most `rate` rad/s; distance + height at
 *  `dist` /s. Hand-over to the plain arm after it is clear `clear` s (behind the travel once walking `walk` s). */
export const DOLLY9={nearK:2,damp:1.3,slide:1.2,swMax:2,hard:.85,look:.5,cut:.7,full:.95,ahead:1.5,bad:.4,margin:1.5,better:1,front:1.75,behind:1.05,same:.6,side:3,mid:.35,w:7,rate:Math.PI,dist:6,clear:.3,walk:.5} as const;
/** CAM-FIX-10 (AUDIT-R4): the sticky spot only where the arm behind is blocked by a real wall / building RIGHT NOW. `small`: an arm cut
 *  short by a box no more than SHIFT_MAX m across, 1 m or more from the walker (a kiosk, planter, bench, sign, trunk) or a tree crown: the
 *  SHIFT first; the dolly only to a spot within `walkCone` of straight behind (a side spot only when none is valid standing: a shelter
 *  board at a platform). `walkCone`: walking, the dolly's spots lie within this of straight behind the travel (rad, 46
 *  deg: passing a corner swung 69-91 deg). `resetK`: Reset view's pull toward the spot nearest behind the facing (search nearB weight; also the turn-follow re-pick). `early`: steering, the
 *  dolly takes over once the arm is under this share of its length. `steerClear`: steering, the hand-over waits this long (s) for a clear arm. */
export const DOLLY10={walkCone:.8,resetK:8,early:.85,steerClear:.1} as const;
/** CAM-FIX-7 (4, 5; audit R2: a street lamp post by a bench, the High School roof's vending machine, the COMMUNITY GARDEN board): a thin or
 *  single prop between the lens and the walker: the lens first SHIFTS sideways (across the view) by the smallest of `steps` m that clears
 *  the head and chest lines (posts / poles included, grown by `post` m: the arm itself sees through them), before the arm pulls in. Eased
 *  (`rate`/s), the side kept while it works, back to 0 after `hold` s clear. */
/** CAM-FIX-9 (6): a character near the sight line (see the side-step in post()): r at the lens end, rWalker at the walker's, ignored within
 *  `near` m of the walker, `hold` s in the line (and moved less than `still` m: waiting, not walking past) before the lens moves, `clear` m
 *  off the line after the step (a 1.2 m step at the lens moves the line by 1.2 x the share of the way to the walker) */
export const FOLK={r:1.5,rWalker:.6,near:1,hold:.5,clear:.5,still:.4} as const;
export const SHIFT={steps:[.3,.6,.9,1.2],rate:5,hold:.5,post:.12} as const,SHIFT_MAX=3;
/** CAM-FIX-7 (6; audit R2 250-*: under the parachute the canopy was above the top edge and ~20 s of the picture were sea + sky): Behind
 *  you under the parachute pulls back to `back` m and rises to `up` m over the walker (the canopy: parachute.ts dome 5.2-6.4 m up), looking
 *  at `look` m over the walker, `ahead` m on: the canopy, the walker and the ground below (the landing) in one frame. Eased at `rate`/s.
 *  CAM-FIX-9 (5; AUDIT-R3 C4: only the cords + the rim showed, behind the lesson banner: the fix-7 pose (15 m back, 5.2 up, looking 1 m
 *  under the walker) put the canopy top at 0.77-0.88 of the half-height, and the flight's horizon rule (flyHorizon) lifted the look further):
 *  now 14 m back, 13 m up, looking at 3 m over the walker (canopy top ~0.36 desktop / 0.29 phone, feet ~-0.28, pitch ~-32 deg: the ground
 *  below in frame); flyHorizon is off under the canopy. Close: the pose rises by `closeUp` m (the frame's middle on canopy + walker). */
export const CHUTE={back:14,up:13,look:3,ahead:1,rate:1.3,closeUp:3.2} as const;
/** CAM-FIX-7 (2): getting off a train, the view faces ALONG the platform (the car's axis within `r` m, the end with the longer free arm),
 *  not across the track (the walker steps off facing away from it: Behind you looked through the standing train). */
export const GET_OFF={r:8} as const;

export const NEARS=[.08,.12,.18,.25,.35,.5,.7,1];
/** CAM-P0c Close / a turned Original (high views): a building between the lens and the walker for > hold s RAISES the camera round the
 *  walker toward overhead (never a pull-in: from 22 m up a pull-in dived through tree crowns, owner picture Close 270 deg), in steps of
 *  1/steps, eased at rate /s; it comes back down after down s clear. max = the share of the way to overhead (0.85 = ~80 deg). */
export const RAISE={hold:.3,down:.8,steps:4,rate:2.2,max:.85};
/** CAM-P0f (owner: "when walking and riding, turning should also turn the view like the flying"): Behind you / Eye level on foot and
 *  on the rides steer EXACTLY like flight (FLY.cone, FLY.turn: view turn rate ~0.69 x the stick's angle off screen-up, rad/s, capped
 *  1.2; W / a thumb within 8 deg = straight). The stick stays read against the view on screen. Down (beyond the cone) on the ground:
 *  the walker / ride goes back toward the camera; held BACK s it turns round: the stick's meaning is frozen (no spiral) and the view
 *  swings round behind the travel at TURN (~0.9 s) until the stick is let go. Rides: the turn slows by up to RIDE.slow from RIDE.from to
 *  RIDE.to m/s, and the view looks a little into the turn (lead = view turn rate x RIDE.lead s, at most RIDE.leadMax rad, eased).
 *  The earlier controls (design B: steer only within STICK.cone, S never swings) stay behind the dev URL &camswing=0. */
/** CAM-P0g (owner: "when flying going backwards, it also doesn't change and turn the camera"; faster): Down held BACK s turns round on
 *  foot, on rides AND in flight; the swing eases out at BACK_TURN (180 deg to within 15 deg of behind ~0.45 s after the reverse; ~1 s from the press; was ~1.85 s); a tap
 *  shorter than BACK never swings. */
export const BACK_TURN={rate:5.5,max:6};
/** CAM-SH (owner Dec 17: "fix the turning back to make it more responsive and turn quicker and smoother"): the turn-round is a
 *  rate- and acceleration-limited yaw controller (no wait: it starts on the press frame). The yaw eases in at `acc` rad/s^2 up to `max`
 *  rad/s and eases out on the braking curve w ~ sqrt(2 acc d) (in whole steps), landing on the target with no overshoot; a new target (release, a second
 *  press) only re-aims it (the rate carries over: no fight, no step). The first BACK_BRUSH s is the start of the turn: let go before it =
 *  the view eases back (an accidental brush). Behind on foot 180 deg to within 15 deg in ~0.50 s (peak 412 deg/s); Eye ~0.54 s (355
 *  deg/s); rides ~0.55 s; flight ~0.60 s (366 deg/s). Was: a 0.2 s wait, then 344 deg/s from the first frame (a step), ~1.0 / 0.87 s. */
export const BACK_CTL={foot:{acc:46,max:7.2},eye:{acc:52,max:6.2},ride:{acc:44,max:7},fly:{acc:36,max:6.4}} as const;
/** a stick / key more than this off screen-up (rad, 120 deg) is "back" (the turn-round); less = a steer */
export const BACK_CONE=2.09,BACK_BRUSH=.12;
/** CAM-SH proposal (&camturn=fast, the owner feels both): side turns at about twice today's rate (FLY.turn 0.7 / 1.2 rad/s), eased in at
 *  `acc` rad/s^2 so a held side turn does not start with a jolt. CAM-FIX-5: the DEFAULT in the game (index.ts passes fast unless &camturn=slow); the director's own default (tests) stays the old curve. */
export const SIDE_FAST={rate:1.4,max:2.2,acc:9};
/** FEEL-1 (owner Dec 18: "the turning is still not great and easy to use for desktop and mobile"; "when turning the camera should go with
 *  it for the behind and first person view"): selectable control schemes for Behind you + Eye level (on foot, rides, flight), dev URL
 *  &ctl=a2 | c | b | a (index.ts ctlWanted; remembered). REL-6: the GAME default is a2 (ctlWanted); 'a' = the old scheme, bit for bit
 *  (also the director's own default when opt.ctl is absent: the older Node tests). Close + Original: unchanged.
 *  a2 = TURN-WITH-VIEW, analogue: the walker always travels along the view heading h (the camera is rigidly behind); the stick's
 *       SIDEWAYS amount sets the turn rate (dead zone dz, curve power, max per device); forward speed kept up to `full` off up, then
 *       eased down to kMin at 90 deg (a pure sideways push = turn on the spot with tiny steps); stick back = a quick turn-round
 *       (back 'turn': the walker turns WITH the view on a tight arc at backSpd) or back 'step' (back-pedal toward the camera for stepT s,
 *       then the view + walker come round together).
 *  c  = HYBRID: also rigid, but the turn rate follows the stick's ANGLE: within ±cone a slow precision turn (coneMax at the cone's
 *       edge), beyond it rising progressively (curve) to max at 90 deg; back = 'step'.
 *  b  = (hidden comparison only: breaks the owner's rule) camera-relative move: the stick is a direction on screen, the view eases
 *       behind the travel on its own after `delay` s (rate k x the angle off behind, <= max; x upSlow within upCone of straight up;
 *       none for awayT s while travelling toward the camera; paused during a drag and for dragPause s after).
 *  All: the yaw rate w follows its target with a critically damped spring (omega `spring`) whose acceleration is capped at `acc`
 *  rad/s^2 (10.5 = 600 deg/s^2); the turn-round has its own (backAcc, backMax: quicker by design, see FEEL-1.md). Rides: the rate
 *  slows by up to rideSlow at RIDE.to m/s. Values are rad, rad/s, s; phone / desk where they differ. */
/** FLY-TURN (owner Dec 18, on live: "when using the left keyboard key, it goes sideways, doesn't turn"; "when turning the camera should go
 *  with it for the behind and first person view"): IN FLIGHT, Behind you + Eye level steer turn-with-view (CTL.a2's curves, `fly` rate,
 *  back = the turn-round) in EVERY scheme (today's 'a' and 'b' too; &camswing=0 keeps design B). Was (scheme a): Left = travel to
 *  screen-left (camera-relative) while the view chased at <= 126 deg/s: the flyer crossed the screen side-on, 55-65 deg off the view.
 *  The jetpack's velocity follows its command with a time constant (Town stepPlayer: TRAVEL_MODES.jetpack.acceleration 5 /s = 0.2 s), so
 *  at a turn rate w the travel would trail the view by atan(w tau) (24 deg at 126 deg/s): the command leads the view by that angle
 *  (<= leadMax rad), plus fb x what is left of the path's angle off the view, so the flight path stays on the view's line. tau .15 +
 *  fb 2 = tuned in tests/camviews-flyturn.cjs (the feedback carries part of the 0.2 s lag): path <= 4.5 deg off the view, drift <= 0.4 m/s. */
/** REL-6: on foot (Behind you, a2 / c), the command's lead over the view while turning = atan(w x tau), <= max rad (see footLead) */
export const FOOT_LEAD={tau:.14,max:.6};/* REL-7 (e): kept: .15+ puts the modelled body ahead of the view (camviews-feel F9 T4, a model without Town velocity lag) */
/** REL-6: a2 / c walking: a held dolly spot further than this (rad) off behind the travel lets go at once (DOLLY10.walkCone = 46 deg spots stay) */
export const REL6_FREE=.5;/* REL-7 (f): .85 held a side spot 1-2.6 s on a walk-away */
/** REL-6: a stick swept round the rim into the back cone starts the turn-round only after this long there (s) */
export const REL6_SWEEP=.35;
/** REL-7 (a, b): the drawn Behind-you yaw's offset from the heading (walls: pull-in / crane / slide / dolly) eases: omega rad/s, its
 *  acceleration <= acc rad/s^2 (600 deg/s^2), its rate <= max rad/s (180 deg/s): a wall never cuts or jerks the view */
export const YAW_GOV={o:12,acc:10.5,max:Math.PI};
/** REL-7 (d): the stick counts as pulled back from the CENTRE (a turn-round) only if it was within `centre` (share of full tilt) of the
 *  middle at most `recent` s before it reached the back cone, or it jumped there (a key / a flick); swept round the rim it never is */
/** CTL-2 (2): walking away from a held side view (a2 / c): REL-7 took 0.9-1.8 s to bring the view within 20 deg of the travel (the swing
 *  waited 0.12 s + the ramp to walking speed, then eased at <= 180 deg/s and the governor at <= 600 deg/s^2). While the walker MOVES: the
 *  swing starts after 0.05 s, comes in with the arm instead of a cut, and runs on a quicker spring
 *  (w rad/s, <= rate rad/s); the governor may then catch up at <= acc rad/s^2 / max rad/s while its error is > off rad (or its rate
 *  could not stop in the error at the normal 600 deg/s^2). 1200 deg/s^2 + 360 deg/s cover 70 deg in ~0.35 s (600 + 180: 0.54 s);
 *  standing and turning keep 600 / 180. */
/** CTL-2 (5): the governor's share of the drawn yaw's acceleration bound (the heading moves in 30 Hz steps under 60 Hz frames: 1.0 measured 635 deg/s^2) */
export const CTL2_SUM=.9;
export const CTL2_CATCH={off:.785,acc:21,max:2*Math.PI,w:16,rate:2*Math.PI,/** (3) the crane's let-go rate (1/s) while a2 / c turn in place (CRANE.outRate 2: the view's yaw trailed the turn ~0.5 s) */craneOut:6,/** the walk-away swing needs an arm this long behind (m; = DOLLY.need: 2.2 gave 0.62-0.80 s but lifted the short arm to -51 deg in the Rua alley, tests/ctl2.cjs C5) */arm:4};
export const REL7_BACK={centre:.35,recent:.3,/** (f) a2 / c: moving this long (s) lets a held side spot go (CTL-2 (2): .12 + the 0.09 s to walking speed was a third of the walk-away) */walk:.05};
export const FLY_TURN={tau:.15,leadMax:.9,/** + this x the flight path's angle off the view (Town's velocity, a frame late): pulls a residual drift back onto the line */fb:2};
/** ONE-ARM's control half (Dec 22 2026): the turn-round belongs to a thumb that points DOWN (phone: within 35 deg of straight down; keys: down + a side still counts), it ends
 *  when the thumb is back above `out`; "right and a bit down" keeps turning at the full rate (it made one 400 deg/s half-turn and then walked straight on). acc / max: the
 *  half-turn itself, softer (0.79 s instead of 0.50; at 30 fps its rate changes by 1.5 deg a frame instead of 2). */
export const BACK_SOFT={phone:145*Math.PI/180,keys:2.3,outPhone:125*Math.PI/180,outKeys:2,acc:24,max:5.8} as const;
/** PULL-BACK (Dec 23 2026, lag_turnback): while the half-turn runs the player goes where the thumb pulls (on the picture of the press), not along the turning view: from a stand that was 0.5 m (a moped 4 m)
 *  AWAY from the thumb, then as far to the side. aim: s after the press in which the thumb may still correct where to; side: s in which it may still choose the way round; down: this near to straight down (rad) = straight
 *  down, a hair to the side the view goes round, so that the body turns that way too. */
export const BACK_PULL={aim:.15,side:.07,down:.03,other:.3} as const;
const BACK_EYE_A2={acc:BACK_CTL.eye.acc,max:BACK_CTL.eye.max};
export type CtlId='a'|'a2'|'b'|'c';export type CtlBack='turn'|'step';
export const CTL={
 a2:{dz:.12,curve:.9/* REL-7: 1.6 with the floating stick's own ^1.35 (MOBILE-FIX-1) gave 6 deg/s at a quarter push */,max:{phone:3,desk:2.6},fly:2.2,rideSlow:.35,spring:18,acc:10.5,full:.79,kMin:{foot:.06,ride:.5,fly:.35},back:'turn' as CtlBack,backAcc:32,backMax:7,backSpd:.55,stepT:.3,exit:1.75},
 c:{dz:.07,cone:.61,coneMax:.6,curve:1.5,max:{phone:3,desk:2.6},fly:2.2,rideSlow:.35,spring:18,acc:10.5,full:1.05,kMin:{foot:.06,ride:.5,fly:.35},back:'step' as CtlBack,backAcc:32,backMax:7,backSpd:.55,stepT:.3,exit:1.75},
 b:{delay:.25,k:2.5,max:2.09,upSlow:.3,upCone:.26,awayT:.6,away:2.09,dragPause:1.5,spring:12,acc:10.5}
};
/** FEEL-1: the analogue turn target (rad/s, + = view turns left / counter-clockwise as h grows) for a2 / c from the stick (sx right, sy down,
 *  raw angle `ang` off screen-up, + = right); pure, tests. */
export function ctlTurn(id:'a2'|'c',sx:number,ang:number,max:number){
 if(id==='a2'){const P=CTL.a2,x=Math.abs(sx);if(x<=P.dz)return 0;const u=Math.min(1,(x-P.dz)/(1-P.dz));return -Math.sign(sx)*max*Math.pow(u,P.curve);}
 const P=CTL.c,a=Math.min(Math.PI/2,Math.abs(ang));if(a<=P.dz)return 0;
 const w=a<=P.cone?P.coneMax*(a-P.dz)/(P.cone-P.dz):P.coneMax+(max-P.coneMax)*Math.pow((a-P.cone)/(Math.PI/2-P.cone),P.curve);return -Math.sign(ang)*w;}
/** FEEL-1: the forward-speed share for a stick `a` rad off up (1 up to `full`, smoothstep down to kMin at 90 deg, kMin beyond) */
export function ctlSpeed(a:number,full:number,kMin:number){a=Math.abs(a);if(a<=full)return 1;const u=clamp01((a-full)/(Math.PI/2-full)),s=u*u*(3-2*u);return 1+(kMin-1)*s;}
/** FEEL-1: one step of the yaw-rate spring (critically damped, omega o, its acceleration capped at acc): [w, w'] */
export function rateStep(w:number,wv:number,want:number,dt:number,o:number,acc:number):[number,number]{
 /* the rate is the spring's position, w' (the yaw acceleration) its velocity: semi-implicit, then |w'| <= acc */
 wv+=(o*o*(want-w)-2*o*wv)*dt;if(wv>acc)wv=acc;else if(wv< -acc)wv=-acc;w+=wv*dt;if(Math.abs(want-w)<1e-4&&Math.abs(wv)<1e-3){w=want;wv=0;}return [w,wv];}
/** One step of the turn-round controller (pure, tests): heading `h` with rate `w` toward `target`; `sg` = the side to go round when the
 *  target is (almost) straight behind (+1 / -1; 0 = the rate's side, else +1). Returns [h, w]. */
export function backStep(h:number,w:number,target:number,dt:number,c:{acc:number;max:number},sg=0):[number,number]{
 let d=angWrap(target-h);if(Math.abs(d)>Math.PI-.05){const s=sg||(Math.abs(w)>1e-3?Math.sign(w):Math.sign(d)||1);if(Math.sign(d)!==s)d+=s*2*Math.PI;}
 const dv=c.acc*dt,wd=Math.sign(d)*Math.min(c.max,dv*(Math.sqrt(1+8*Math.abs(d)/(dv*dt))-1)/2);/* the braking curve in whole steps (lands with no rate step) */w+=Math.max(-dv,Math.min(dv,wd-w));
 if(w*d>0&&Math.abs(w)*dt>=Math.abs(d)){w=Math.abs(d)<dv*dt?0:d/dt;return [angWrap(h+d),w];}
 return [angWrap(h+w*dt),w];}
export const SWING={rate:2.2,max:Math.PI/1.2},BACK=.2,RIDE={from:6,to:28,slow:.2,lead:.1,leadMax:.12,leadRate:3};
/** The classic view line (Town.tsx: lookAt = camera - (16, 23, 33)). */
const CD=(()=>{const l=Math.hypot(16,23,33);return {x:-16/l,y:-23/l,z:-33/l};})();
export type Pose={x:number;y:number;z:number;lx:number;ly:number;lz:number;fov:number;far:number};
export type Env={/** CAM-FIX-6: Town's sideways miss (classicAim, eased): Original / Close move by it */aim?:number;px:number;py:number;pz:number;/** Town's follow camera */fx:number;fy:number;fz:number;aspect:number;phone:boolean;fov0:number;far0:number;/** LOW_FAR for this device */lowFar:number;/** sky ball / shot pull-back 0..1 */lift:number;/** CAM-P0d: hard far cap (the XS class: XS_CAP everywhere, flying too) */cap?:number;/** CAM-P0g: the low views' camera far plane (content.ts camFar) */camFar?:number;/** orbit yaw (rad): Original / Close turn round the walker */orbit?:number;/** 0..1 flying (CAM-P0c) */fly?:number;/** low-passed speed m/s */spd?:number;/** height above the ground (m) */alt?:number;/** 0..1 Eye level looks down at the ball at the feet */peek?:number;/** CAM-P0i: swimming: Eye level's lens never under this (the water + 0.45 m) */swimY?:number;/** CAM-FIX-7 (6): 0..1 under the parachute (eased) */chute?:number;/** LANDREL: the sideways heat guard is on (LAND_GUARD) */land?:boolean};
export const newPose=():Pose=>({x:0,y:0,z:0,lx:0,ly:0,lz:0,fov:40,far:500});
const clamp01=(v:number)=>v<0?0:v>1?1:v;
export const portraitK=(aspect:number)=>clamp01((1.3-aspect)/.5);
export const angWrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const smoother=(u:number)=>{u=clamp01(u);return u*u*u*(u*(u*6-15)+10);};
/** The classic look point: on Town's view line, nearest the walker's chest. */
function classicLook(e:Env,o:Pose){const t=(e.px-e.fx)*CD.x+(e.py+1.2-e.fy)*CD.y+(e.pz-e.fz)*CD.z;o.lx=e.fx+CD.x*t;o.ly=e.fy+CD.y*t;o.lz=e.fz+CD.z*t;}
/** CAM-FIX-6 (owner Dec 18, desktop ~1190 x 660: "the player is not centered on the screen. they are to the left a bit"): Town's walking
 *  follow offset on a wide screen is (18, 23, 30) (walkControl.ts walkCameraOffset, kept for wide views since A7) while the view line is
 *  (16, 23, 33): the line passes ~3.1 m RIGHT of the walker, so the walker sits LEFT of centre (measured on the live game, switch off:
 *  0.443 of the width at 1190 x 660, 0.435 at 1440 x 900, 0.442 at 1920 x 1080, 0.458 at 2200 x 900; portrait phones 0.50: their
 *  offset is the centred (16, 23, 33)). With the camera views on, Original and Close are moved sideways along the view's right by this
 *  much (the walker's signed offset, m: < 0 = left), so the line runs through the walker. Pure (tests/camviews-fix6.cjs). Zero where Town
 *  already frames on the line: flying (16, 33), a ride on a phone (mobileTravel: 16, 33), portrait (k = 1). The walking LEAD
 *  (walkCameraLead: 0.3 s of travel, symmetric about the travel direction, by design) is Town's and is kept. */
export const AIM_RATE=4;
export const AIM_RIGHT=(()=>{const n=Math.hypot(33,16);return {x:33/n,z:-16/n};})();
/** COPIES (this chunk imports nothing the first-load chunks use: index.ts CAM-P0b), pinned to lib/town/walkControl.ts by
 *  tests/camviews-fix6.cjs: walkCameraOffset (18 - 2k, 30 + 3k, k = (1.3 - aspect) / .5) and cameraDollyFor (LANDSCAPE_FRAME walk). */
export function walkOffsetCopy(aspect:number){const k=Math.min(1,Math.max(0,(1.3-aspect)/.5));return {x:18-2*k,z:30+3*k};}
export function dollyCopy(aspect:number,phone:boolean){if(!phone||!(aspect>1))return 1;const full=Math.min(2.4,Math.max(1,aspect/(.46*2))),u=Math.min(1,(aspect-1)/.3),r=u*u*(3-2*u);return 1/(1+(full-1)*r);}
export function classicAim(aspect:number,phone:boolean,fly:boolean,ride:boolean){if(fly||ride&&phone||!(aspect>0))return 0;const o=walkOffsetCopy(aspect);
 return -(o.x*AIM_RIGHT.x+o.z*AIM_RIGHT.z)*dollyCopy(aspect,phone);}
/** A view's pose: pure (player, heading, env) -> camera pose + lens. `h` = the camera's horizontal heading (forward = (sin h, cos h)). */
export function viewPose(id:ViewId,e:Env,h:number,o:Pose):Pose{
 o.fov=e.fov0;o.far=e.far0;
 const fs=(e.fly||0)*Math.min(1,(e.spd||0)/FLY.spd);
 if(id==='classic'||id==='close'){classicLook(e,o);const k=id==='close'?CLOSE_K*(1+FLY.close*fs):1;o.x=o.lx+(e.fx-o.lx)*k;o.y=o.ly+(e.fy-o.ly)*k;o.z=o.lz+(e.fz-o.lz)*k;if(id==='close'&&e.chute){const u=CHUTE.closeUp*e.chute;o.y+=u;o.ly+=u;}/* CAM-FIX-9 (5) */
  {const m=e.aim||0;if(m){o.x+=m*AIM_RIGHT.x;o.z+=m*AIM_RIGHT.z;o.lx+=m*AIM_RIGHT.x;o.lz+=m*AIM_RIGHT.z;}}/* CAM-FIX-6: the walker on the view line (centred) */
  const a=e.orbit||0;if(a){const c=Math.cos(a),sn=Math.sin(a),turn=(x:number,z:number)=>{const dx=x-e.px,dz=z-e.pz;return [e.px+dx*c+dz*sn,e.pz-dx*sn+dz*c];};[o.x,o.z]=turn(o.x,o.z);[o.lx,o.lz]=turn(o.lx,o.lz);}
  return o;}
 const sx=Math.sin(h),sz=Math.cos(h),k=portraitK(e.aspect),L=e.lift||0;o.far=Math.max(e.far0,e.camFar||0);/* CAM-P0g: the low views keep the island's far plane (sea, land, sky to the horizon); LOW_FAR is now the CONTENT distance (content.ts) */
 if(id==='behind'){const b0=BEHIND.back+LIFT.back*L,u0=BEHIND.up+LIFT.up*L,b=b0*(1+FLY.back*fs),u=u0*(1+FLY.up*fs);o.x=e.px-sx*b;o.y=e.py+u;o.z=e.pz-sz*b;o.lx=e.px+sx*BEHIND.ahead;o.ly=e.py+BEHIND.look-PORTRAIT_DROP.behind*k+LIFT.look*L;
  /* BOOST-1 (MOBILE-AUDIT: a boost from a hover dipped the pitch 2.2 deg in 0.1 s and eased back ~1 s after the dash: the arm grows back x FLY.back but up x FLY.up toward a fixed look point = a steeper look): the arm still grows with the speed, the look point rises with it so the pitch is the hover pose's at every speed */
  if(fs>0){const hd0=b0+BEHIND.ahead;o.ly=o.y+(o.ly-e.py-u0)*(b+BEHIND.ahead)/hd0;}o.lz=e.pz+sz*BEHIND.ahead;o.fov=BEHIND.fov+(BEHIND.fovPortrait-BEHIND.fov)*k;if(e.land)o.fov=Math.min(o.fov,LAND_GUARD.fov);/* LANDREL heat guard */
  {const c=e.chute||0;if(c>0){o.x+=(e.px-sx*CHUTE.back-o.x)*c;o.y+=(e.py+CHUTE.up-o.y)*c;o.z+=(e.pz-sz*CHUTE.back-o.z)*c;o.lx+=(e.px+sx*CHUTE.ahead-o.lx)*c;o.ly+=(e.py+CHUTE.look-o.ly)*c;o.lz+=(e.pz+sz*CHUTE.ahead-o.lz)*c;}}/* CAM-FIX-7 (6) */
  return o;}
 if(id==='eye'){o.x=e.px+sx*EYE.fwd;o.y=e.py+EYE.up;o.z=e.pz+sz*EYE.fwd;o.lx=e.px+sx*EYE.ahead;o.ly=e.py+EYE.up-EYE.down-FLY.down*(e.fly||0)-EYE.peek*(e.peek||0);o.lz=e.pz+sz*EYE.ahead;o.fov=EYE.fov+(EYE.fovPortrait-EYE.fov)*k;if(e.swimY!==undefined&&o.y<e.swimY){const d=e.swimY-o.y;o.y+=d;o.ly+=d;}/* CAM-P0i (audit 6: the lens at the water line, a khaki band under the surface): a swimmer's head-up view */return o;}
 const so=SIDE.out+LIFT.back*L;o.x=e.px-sx*so;o.y=e.py+SIDE.up+LIFT.up*L;o.z=e.pz-sz*so;o.lx=e.px;o.ly=e.py+SIDE.look-PORTRAIT_DROP.side*k+LIFT.look*L;o.lz=e.pz;o.fov=SIDE.fov+(SIDE.fovPortrait-SIDE.fov)*k;return o;
}
/** CAM-FIX-6 (E; owner, phone, Dec 18: "in Behind you over the sea the jetpack camera points steeply down at the water so the island is
 *  never in frame"): in flight Behind you looks where you are going: the view's pitch is never steeper than the angle that puts the
 *  horizon at `top` of the screen height (0.8: inside the upper third), over water as over land, whatever raised the lens (the lift / a
 *  raise round a roof / the sky ball). Never so flat that the flyer's chest leaves the frame (kept `keep` x half the vertical fov below the
 *  centre at most). `w` = the flight blend (0 on foot: nothing). Pure: changes the look point's height only (tests/camviews-fix6.cjs E). */
export const FLY_HOR={top:.8,keep:.8,chest:1} as const;
export function flyHorizon(o:Pose,cx:number,cy:number,cz:number,w:number){if(!(w>0))return;
 const hx=o.lx-o.x,hz=o.lz-o.z,hd=Math.hypot(hx,hz);if(hd<1e-6)return;const half=o.fov*Math.PI/360,pitch=Math.atan2(o.ly-o.y,hd);
 const lim=-Math.atan((2*FLY_HOR.top-1)*Math.tan(half));if(pitch>=lim)return;
 const ch=Math.atan2(cy-o.y,Math.hypot(cx-o.x,cz-o.z)),keep=ch+FLY_HOR.keep*half;/* the chest's elevation + the room below the centre */
 const want=Math.max(pitch,Math.min(lim,keep)),p=pitch+(want-pitch)*w;o.ly=o.y+Math.tan(p)*hd;}
/** One heading step toward `target` (the turn-round cap: never faster than max rad/s). */
export function turnStep(h:number,target:number,dt:number,t:{rate:number;max:number}){const d=angWrap(target-h);let s=d*(1-Math.exp(-t.rate*dt));const cap=t.max*dt;if(s>cap)s=cap;else if(s< -cap)s=-cap;return angWrap(h+s);}

// ---- the spring arm (trainCamClear.ts / walkControl segmentHitsBox ideas): boxes from Town's wall / roof / obstacle grids ----
export type Box={x:number;z:number;w:number;d:number;floor?:number;top?:number};
export type Grid={query(x:number,z:number,r:number):Box[]};
export type ArmCtx={/** the player is off a cliff's brink there (?shore=1, the west): how fast they fall counts for the arm (oneArm.ts) */brink?:(x:number,z:number,y:number)=>boolean;walls?:Grid;roofs?:Grid;obs?:Grid;ground?:(x:number,z:number)=>number;/** ONE-ARM: the bare earth there, without decks and roofs (-99: under a building that is part of the ground) */soil?:(x:number,z:number)=>number;/** CAM-P0c: the ground under the walker (boxes with no top stand on it: a flyer at 28 m was boxed in by walls 'py + 12' tall) */floor?:()=>number;
 /** CAM-P0i: tree / palm crowns (world.assets: visualW + canopyHeight; the lamp posts are no longer taken for trees) */crowns?:Grid;/** CAM-P0i: inside a train car (trains.roofAt) */vehicle?:(x:number,y:number,z:number)=>boolean;/** CAM-FIX-7 (2): the long axis of a train car within reach (a platform's axis while a train stands), or null */axis?:(x:number,z:number)=>{x:number;z:number}|null;/** CAM-WALLS: the comic awning slabs (awnings.ts): a roof to go UNDER (cwRoofAt / cwCanopyFree), never a wall */canopy?:Grid;/** CAM-FIX-9 (6): the characters (not the walker) standing within r m of (x, z) */folk?:(x:number,z:number,r:number)=>readonly {x:number;y:number;z:number}[]};
/** REL-9 (9; owner Dec 19, real phone: "riding near trees or npcs the camera shows the player from above and pans back"; "other objects
 *  too"): only ARCHITECTURE moves the low views' camera (the lift round the head, the crane, the dolly, the wall slide): building walls /
 *  roofs / eaves, awnings, the stadium, train cars, station houses: a box ARCH.min m or more on its longer side (or an awning / a car
 *  slice / a station house). Trees (crowns), townsfolk / players, lamps, signs, poles, benches, kiosks, stalls, vending machines, planters,
 *  umbrellas, sheds, fences: never a rise; on foot they may still shorten the arm along its own line (and the side shift), on a ride they
 *  do nothing (the lens is still kept out of them: legalAt / nearFor). Rides: the crane / lift only after the architecture has blocked
 *  the arm ARCH.rideHold s AND would still block it ARCH.rideAhead s ahead along the travel (brushing a corner never pops the view up). */
export const ARCH={min:6,rideHold:.4,rideAhead:.6,/** a ride's lens in a crown this long before the arm shortens for it */crownHold:.3,/** CAM-5 (1): a moving ride (> grazeV m/s) whose arm architecture cuts for less than this (s) keeps it (a corner brushed: the lens itself legal) */graze:.15,grazeV:3} as const;
export const isArch=(o:Box)=>!!(o as {awn?:boolean}).awn||(o as {name?:string}).name==='train-car'?!(o as {mv?:boolean}).mv/* CAM-4 (1; owner: a passing train must not pop the view up and back): a MOVING car is an object here (the arm pulls in along its line; legalAt keeps the lens out of it) */:Math.max(o.w,o.d)>=ARCH.min;
const archOf=new WeakMap<ArmCtx,ArmCtx>();
const archGrid=(g:Grid|undefined,keep:(o:Box)=>boolean):Grid|undefined=>g&&{query:(x,z,r)=>g.query(x,z,r).filter(keep)};
export function archCtx(ctx:ArmCtx):ArmCtx{let a=archOf.get(ctx);if(!a){a={...ctx,walls:archGrid(ctx.walls,isArch),roofs:archGrid(ctx.roofs,isArch),
 obs:archGrid(ctx.obs,o=>isArch(o)||!!(o as {train?:boolean}).train&&Math.min(o.w,o.d)>=2/* a station house / waiting room */),crowns:undefined,folk:undefined};archOf.set(ctx,a);}return a;}
/** CAM-P0i: what the arm hit last (debug + the audit's "log the object") */
export type ArmHit={src:string;box:Box|null};
/** CAM-P0b: the chunk's own box grid (lib/town/obstacleGrid.ts's idea; not imported: a module shared with the first-load chunks made
 *  webpack regroup them, +330 B gzip before the first frame). Moving boxes (getters / `dynamic`) are checked every query. */
export function boxGrid(items:readonly Box[],cell=16):Grid{
 const m=new Map<string,Box[]>(),live:Box[]=[];
 for(const o of items){if((o as {dynamic?:boolean}).dynamic||Object.getOwnPropertyDescriptor(o,'x')?.get){live.push(o);continue;}
  for(let x=Math.floor((o.x-o.w/2)/cell);x<=Math.floor((o.x+o.w/2)/cell);x++)for(let z=Math.floor((o.z-o.d/2)/cell);z<=Math.floor((o.z+o.d/2)/cell);z++){const k=x+':'+z;let b=m.get(k);if(!b)m.set(k,b=[]);b.push(o);}}
 return {query(x,z,r){const out=new Set<Box>();
  for(let cx=Math.floor((x-r)/cell);cx<=Math.floor((x+r)/cell);cx++)for(let cz=Math.floor((z-r)/cell);cz<=Math.floor((z+r)/cell);cz++)for(const o of m.get(cx+':'+cz)??[])if(Math.abs(o.x-x)<=o.w/2+r&&Math.abs(o.z-z)<=o.d/2+r)out.add(o);
  for(const o of live)if(Math.abs(o.x-x)<=o.w/2+r&&Math.abs(o.z-z)<=o.d/2+r)out.add(o);return [...out];}};
}
/** Entry fraction (0..1) of a -> b into the box grown by m; 1 = no hit; a start inside the box ignores it (a doorway, under a roof). */
export function segEntry(ax:number,ay:number,az:number,bx:number,by:number,bz:number,o:Box,m:number,fl:number,tp:number){
 let t0=0,t1=1;const sl=(a:number,d:number,lo:number,hi:number)=>{if(Math.abs(d)<1e-9)return a>=lo&&a<=hi;let u=(lo-a)/d,v=(hi-a)/d;if(u>v){const s=u;u=v;v=s;}if(u>t0)t0=u;if(v<t1)t1=v;return t0<=t1;};
 const hw=o.w/2+m,hd=o.d/2+m;
 if(ax>o.x-o.w/2&&ax<o.x+o.w/2&&az>o.z-o.d/2&&az<o.z+o.d/2&&ay>fl&&ay<tp)return 1;
 /* CAM-P0i: a start inside the MARGIN (the walker's head 0.33 m off the Coaches Centre's wall, at a fence) entered the grown box at t=0
    whatever way the arm pointed: the arm went to 0 m in every direction (the lens in the head, the near plane in the wall). Now only the
    real box counts there (an arm pointing away from it is free), less the margin along the arm. */
 if(ax>o.x-hw&&ax<o.x+hw&&az>o.z-hd&&az<o.z+hd&&ay>fl-m&&ay<tp+m){const L=Math.hypot(bx-ax,by-ay,bz-az)||1;
  return sl(ax,bx-ax,o.x-o.w/2,o.x+o.w/2)&&sl(az,bz-az,o.z-o.d/2,o.z+o.d/2)&&sl(ay,by-ay,fl,tp)&&t1>t0+1e-6?Math.max(0,t0-m/L):1;}/* CAM-FIX-5 (CAM-AUDIT-3: the History Museum forecourt x = 153, player off screen at 8 of 8 headings): a head exactly ON a face (the walker against the West Wing's east wall) 'entered' it at t = 0 whatever way the arm pointed (a touch, no overlap): the arm 0.3 m at every heading. A touch is no hit. */
 return sl(ax,bx-ax,o.x-hw,o.x+hw)&&sl(az,bz-az,o.z-hd,o.z+hd)&&sl(ay,by-ay,fl-m,tp+m)?t0:1;
}
/** CAM-P0i: an obstacle's assumed top over the walker's ground (obstacles carry no height): thin ones (fences, posts, poles, benches,
 *  trunks) none (they never pull the arm), up to 2 m across 1.4 m (bins, planters, kiosks), bigger 2.4 m (huts, sheds; the station
 *  houses and buildings have their own boxes). */
export const obsTop=(o:Box,fy:number)=>(o as {train?:boolean}).train&&Math.min(o.w,o.d)>=2?fy+STATION_TOP/* CAM-FIX-5 (audit 3B fault 4: West Beach station, the camera inside the house; station 4 lost 4/8): a station house / waiting room is a train obstacle with no height: it was taken for a 2.4 m hut and the lens sat over it, inside the real 6 m house */:Math.min(o.w,o.d)<LEGAL.thin?-Infinity:Math.min(o.w,o.d)<2?fy+1.1:fy+2.4;/* CAM-P0j (M7, the Cay farm stall: its 4.2 x 1.6 m counter was a 2.4 m wall under a 2.9 m canopy: the walker hidden 4 of 8): narrower than 2 m one way = a counter / bench / planter / low wall (1.1 m; was 1.4 m and only under 2 m both ways) */
/** CAM-P0i (free walk, the store door): an unnamed wall no thicker than 15 cm and at most 4.5 m tall is a fence / rail / mesh (the
 *  ball court's wire fence pulled the arm to 4 cm: the walker hidden behind a fence you can see through): it never pulls the arm (the
 *  lens is still kept off it: pushOff, nearFor). */
export const seeThrough=(o:Box&{name?:string})=>!o.name&&Math.min(o.w,o.d)<=.15&&(o.top??99)-(o.floor??0)<=4.5;
/** CAM-P0j: a pole (posts, poles, sign legs, trunks: no wider than LEGAL.pole both ways): never moves the low views' camera */
export const pole=(o:Box)=>Math.max(o.w,o.d)<=LEGAL.pole;
/** CAM-FIX-7 (4): does a post / pole (the boxes the arm sees through: `pole`) stand on the line from the lens P to the walker's chest
 *  (feet + 1 m)? Obstacles carry no height: one no wider than 0.5 m both ways (a lamp post, a sign leg) is taken 3.5 m tall. */
export function postHit(P:{x:number;y:number;z:number},px:number,py:number,pz:number,ctx:ArmCtx,fy=py){const mx=(P.x+px)/2,mz=(P.z+pz)/2,r=Math.hypot(P.x-px,P.z-pz)/2+1;
 for(const [g,ob] of [[ctx.walls,0],[ctx.roofs,0],[ctx.obs,1]] as const){if(!g)continue;for(const o of g.query(mx,mz,r)){if(!pole(o))continue;const fl=o.floor??(ob?fy:-50),tp=o.top??(ob?(Math.max(o.w,o.d)<=.5?fy+3.5:-Infinity):fy+12);if(!(tp>fl))continue;
  if(segEntry(P.x,P.y,P.z,px,py+1,pz,o,SHIFT.post,fl,tp)<1)return true;}}
 return false;}
/** CAM-FIX-7: the walker seen from the lens P: the lines from P to the chest (feet + 1 m) and the head (+ 1.5 m) enter no box (walls, roofs,
 *  obstacles at their assumed tops; poles and see-through fences excepted, no margin). The arm's own test starts at the head and forgives
 *  a box the head is already in the margin of (a board 0.3 m off): from the lens side that box still hides the walker. */
export function sightClear(P:{x:number;y:number;z:number},px:number,py:number,pz:number,ctx:ArmCtx,fy=py){const mx=(P.x+px)/2,mz=(P.z+pz)/2,r=Math.hypot(P.x-px,P.z-pz)/2+1;
 for(const [g,ob] of [[ctx.walls,0],[ctx.roofs,0],[ctx.obs,1]] as const){if(!g)continue;for(const o of g.query(mx,mz,r)){if(pole(o)||seeThrough(o))continue;const fl=o.floor??-50,tp=o.top??(ob?obsTop(o,fy):fy+12);if(!(tp>fl))continue;
  if(Math.abs(px-o.x)<o.w/2&&Math.abs(pz-o.z)<o.d/2&&py+1>fl-.3&&py<tp)continue;/* the walker stands in / on it (a roof's own block, a doorway): as the arm's rule */
  for(const y of [1,1.5])if(segEntry(P.x,P.y,P.z,px,py+y,pz,o,0,fl,tp)<1)return false;}}
 return true;}
/** The arm's free fraction from the pivot (walker's head) to camera c: the first box it would enter, less the margin. */
export function armFree(px:number,py:number,pz:number,c:{x:number;y:number;z:number},ctx:ArmCtx,hit?:ArmHit){
 const ax=px,ay=py+ARM.pivot,az=pz,dx=c.x-ax,dy=c.y-ay,dz=c.z-az,len=Math.hypot(dx,dy,dz);if(len<1e-6)return 1;
 const mx=(ax+c.x)/2,mz=(az+c.z)/2,r=Math.hypot(dx,dz)/2+2;let t=1;
 const fy=ctx.floor?Math.min(py,ctx.floor()):py;
 const scan=(g:Grid|undefined,defTop:number,src:string)=>{if(!g)return;for(const o of g.query(mx,mz,r)){if(seeThrough(o)||pole(o))continue;const fl=o.floor??-50,tp=o.top??(src==='obs'?obsTop(o,fy):defTop);if(tp<Math.min(ay,c.y)-ARM.margin)continue;/* CAM-P0j (audit 2, M5: the street / plaza / square crowns pulled the arm to 0.34 or lifted it to 55 deg): a crown only matters where the LENS would sit in it (its leaves between the lens and the walker are seen through, as from a person's eyes) */
   if(src==='crown'&&!(Math.abs(c.x-o.x)<o.w/2+ARM.margin&&Math.abs(c.z-o.z)<o.d/2+ARM.margin&&c.y>fl-ARM.margin&&c.y<tp+ARM.margin))continue;
   const e=segEntry(ax,ay,az,c.x,c.y,c.z,o,ARM.margin,fl,tp);if(e<t){t=e;if(hit){hit.src=src;hit.box=o;}}}};
 scan(ctx.walls,fy+12,'walls');scan(ctx.roofs,fy+12,'roofs');scan(ctx.crowns,fy+7,'crown');scan(ctx.obs,fy+2.4,'obs');
 // the ground under the arm (Summit / the west hills / a pitch): 6 samples
 /* CAM-P0f: a pivot already under it (swimming, wading) skips it: the swimmer's arm was 0 m (the lens at the walker, Behind + Eye) */
 if(ctx.ground&&ay>=ctx.ground(ax,az)+ARM.ground)for(let i=1;i<=6;i++){const f=i/6,x=ax+dx*f,y=ay+dy*f,z=az+dz*f,g=ctx.ground(x,z)+ARM.ground;if(y<g&&f<t){t=Math.max(0,f-.2);if(hit){hit.src='ground';hit.box=null;}break;}}
 return t>=1?1:Math.max(Math.min(t,.3/len),t);
}
/** CAM-P0i: is the point (x, y, z) a legal place for the lens (rule (a)-(c) of LEGAL; `pad` m round the boxes)? */
export function legalAt(x:number,y:number,z:number,ctx:ArmCtx,pad=0,fy=0,noPole=false){
 if(ctx.ground&&y<ctx.ground(x,z)+LEGAL.ground*(pad>0?1:0))return false;
 const inn=(g:Grid|undefined,defTop:number,obs?:boolean)=>{if(!g)return false;for(const o of g.query(x,z,pad+.1)){if(noPole&&pole(o))continue;const tp=o.top??(obs?obsTop(o,fy):defTop),fl=o.floor??-50;if(Math.abs(x-o.x)<o.w/2+pad&&Math.abs(z-o.z)<o.d/2+pad&&y>fl-pad&&y<tp+pad)return true;}return false;};
 if(inn(ctx.walls,fy+12)||inn(ctx.roofs,fy+12)||inn(ctx.crowns,fy+7)||inn(ctx.obs,fy+2.4,true))return false;
 return !ctx.vehicle?.(x,y,z);
}
/** CAM-P0i: the near plane for a lens at p looking at l (fov deg, aspect): the largest NEARS level whose near-plane rectangle (centre +
 *  4 corners) and every smaller level's are clear of the boxes / ground / cars. A lens with nothing within 1.8 m keeps 1 m (one grid
 *  query per grid: the usual frame). */
export function nearFor(p:{x:number;y:number;z:number},l:{x:number;y:number;z:number},fov:number,aspect:number,ctx:ArmCtx,fy=0){
 let fx=l.x-p.x,fyv=l.y-p.y,fz=l.z-p.z;const fl=Math.hypot(fx,fyv,fz)||1;fx/=fl;fyv/=fl;fz/=fl;
 /* the boxes within reach of the biggest rectangle: one query per grid (no allocation per point) */
 const R=1.8,bx:Box[]=[],tops:number[]=[];const add=(g:Grid|undefined,defTop:number,obs?:boolean)=>{if(!g)return;for(const o of g.query(p.x,p.z,R)){const tp=o.top??(obs?obsTop(o,fy):defTop);if(tp>-Infinity){bx.push(o);tops.push(tp);}}};
 add(ctx.walls,fy+12);add(ctx.roofs,fy+12);add(ctx.crowns,fy+7);add(ctx.obs,fy+2.4,true);
 const gr=ctx.ground,car=ctx.vehicle&&ctx.vehicle(p.x+fx,p.y+fyv,p.z+fz);
 if(!bx.length&&!car&&(!gr||p.y-R>gr(p.x,p.z)&&p.y+fyv*1.5-R>gr(p.x+fx*1.5,p.z+fz*1.5)))return 1;
 const free=(x:number,y:number,z:number,low:boolean)=>{for(let i=0;i<bx.length;i++){const o=bx[i];if(Math.abs(x-o.x)<o.w/2&&Math.abs(z-o.z)<o.d/2&&y>(o.floor??-50)&&y<tops[i])return false;}
  if(low&&gr&&y<gr(x,z))return false;return !(car&&ctx.vehicle!(x,y,z));};
 // the right / up axes of the near plane
 let rx=-fz,rz=fx;const rl=Math.hypot(rx,rz)||1;rx/=rl;rz/=rl;const ux=-fyv*rz,uy=rz*fx-rx*fz,uz=fyv*rx;
 const th=Math.tan(fov*Math.PI/360),tw=th*aspect;let best=NEARS[0];
 for(const n of NEARS){const cx=p.x+fx*n,cy=p.y+fyv*n,cz=p.z+fz*n;let ok=true;
  for(const [a,b] of [[0,0],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=cx+rx*a*n*tw+ux*b*n*th,y=cy+uy*b*n*th,z=cz+rz*a*n*tw+uz*b*n*th;if(!free(x,y,z,b<=0||uy<0)){ok=false;break;}}
  if(!ok)break;best=n;}
 return best;
}

// ---- the director ----
export type Cam={position:{x:number;y:number;z:number;set(x:number,y:number,z:number):unknown};quaternion:{x:number;y:number;z:number;w:number};fov:number;far:number;near:number;aspect:number;lookAt(x:number,y:number,z:number):unknown;updateProjectionMatrix():unknown};
/** Town's claim bits (components/Town.tsx post()). */
export const CLAIM_BITS=['flying','water','lesson','tunnel','train','match','roof','emote'] as const;
const SOFT=new Set(['flying','water']);
export type Frame={/** height above the ground (m) */alt?:number;/** RIDE-SOFT (rideSoft.ts): m the lens of Behind you rides over the bike's own height on the cove's steep ground */soft?:number;peek?:number;dt:number;px:number;py:number;pz:number;face:number;vx:number;vz:number;/** BOOST-2: Town's travel speed for the teleport test only (index.ts; __fi2.velocity is dev-only) */jv?:number;bits:number;reduced:boolean;phone?:boolean;lowFar?:number;cap?:number;lift?:number;/** CAM-P0g */camFar?:number;/** CAM-P0i: on a ride (bike, moped, scooter, board): the longer shortest arm */ride?:boolean;/** CAM-P0i: swimming: the lens floor (m) */swimY?:number;/** CAM-FIX-7 (6): under the parachute (jetActions phase 'parachute') */chute?:boolean;/** LANDREL: a weak / mid phone sideways (index.ts; LAND_GUARD) */land?:boolean};
/** CAM-P0c: the camera turned up round the walker's head toward overhead by r (0..1 of RAISE.max); the look point stays. */
export function raisePose(p:Pose,px:number,py:number,pz:number,r:number,o:Pose,maxE=Math.PI/2,maxUp=Infinity){
 const ay=py+ARM.pivot,dx=p.x-px,dy=p.y-ay,dz=p.z-pz,hd=Math.hypot(dx,dz),L=Math.hypot(hd,dy);o.lx=p.lx;o.ly=p.ly;o.lz=p.lz;o.fov=p.fov;o.far=p.far;
 if(r<=0||hd<1e-4){o.x=p.x;o.y=p.y;o.z=p.z;return o;}
 const e=Math.atan2(dy,hd);let e2=e+(Math.PI/2-e)*RAISE.max*Math.min(1,r);if(e2>maxE)e2=Math.max(e,maxE);if(ay+L*Math.sin(e2)>p.y+maxUp)e2=Math.max(e,Math.asin(Math.min(1,(p.y+maxUp-ay)/L)));const k=L*Math.cos(e2)/hd;o.x=px+dx*k;o.z=pz+dz*k;o.y=ay+L*Math.sin(e2);return o;
}
/** CAM-FIX-5 (phone night: Behind / Eye arrived facing AWAY from the place at the Arcade, Kit Shop, the fields, the museum...): Town's
 *  map travel / teleports stand the walker FACING THE CLASSIC CAMERA (Town.tsx arrivalFacing = atan2(16, 33)) unless the pin has its own
 *  facing (the stadium: the Main Entrance; the stations); every pin is composed for the classic view, whose forward is the reverse
 *  (atan2(-16, -33): "the gate is the first frame's centre-top"). So an arrival at that default facing takes the classic forward as the
 *  view's heading (the place ahead), an explicit facing is kept. Instant (no swing). */
export const ARRIVE_FACE=Math.atan2(16,33),CLASSIC_FWD=Math.atan2(-16,-33);
export const arrivalHeading=(face:number)=>Math.abs(angWrap(face-ARRIVE_FACE))<.02?CLASSIC_FWD:face;
/** ONE-ARM: the ease between the arm and the ladder (s); how much of a turn-round is left, signed */
const REZ_S=.45;const backLeft=(h:number,tg:number,sg:number)=>{let d=angWrap(tg-h);if(sg&&d*sg<0&&Math.abs(d)>.5)d+=sg*2*Math.PI;return d;};
export function createDirector(ctxOf:()=>ArmCtx|undefined=()=>undefined,opt:{b?:boolean;fast?:boolean;ctl?:CtlId;ctlBack?:CtlBack;/** ONE-ARM: the single camera arm on the ground (oneArm.ts, lag_onearm) */one?:boolean;/** PULL-BACK: lag_turnback */pull?:boolean;/** CLIFF-CAM: the bare ground Original and Close keep out of the way of (cliffClear.ts) */hill?:Hill}={}){
 const oneS=newOne(),rez={t:9,x:0,y:0,z:0,lx:0,ly:0,lz:0};let oneWas=false,cutAt=0,cutP=0,cutOn=false,laid=false;const L4=[0,0,0,0];/* ONE-ARM: the plane behind the player's back: wanted (end()), in the projection (lay .. unlay) */
 /* FEEL-1: the control scheme (CTL); 'a' = today's code path untouched */
 const ctl:CtlId=opt.ctl&&opt.ctl in CTL?opt.ctl:'a',CB=ctl==='a2'||ctl==='c'?{...CTL[ctl],back:opt.ctlBack??CTL[ctl].back}:null,pull=!!opt.pull&&CB?.back==='turn',CBB=ctl==='b'?CTL.b:null;
 /* FEEL-1 state: yaw rate + its acceleration / back mode (0 none, 1 back-pedal, 2 turning round, 3 held after the turn) + its clock, target, side, start heading / raw stick (x, angle) / drag clocks / B's travel clocks / the travel line used for the axes */
 let armLast=1/* GROUND-4 */;let fSwept=false,fBackT=0,fPrevOn=false,fPrevAb=0;/* REL-6 */const c6=newC6(),c6H={x:NaN,y:0,z:0,lx:0,ly:0,lz:0,px:0,py:0,pz:0,t:0};/* CAM-6 (1), (3) */const sc=newStCam();/* CAM-STATION */let gvOn=false,gvOff=0,gvW=0,rawM=0,fCtrT=9,dragFace=false;/* REL-7: the yaw governor; the stick's size + time since it was near the centre */
 let fRide=false,fOn=false,fw=0,fwv=0,fbm=0,fbt=0,fbTg=0,fbSg=0,fbH0=0,rawX=0,rawAng=0,dragT=9,fTravT=0,fAwayT=0,fK=1,fDir=0;
 /* PULL-BACK: fbAx = the view's heading at the press (the picture the thumb points on); where the half-turn goes and the player walks; is this stick, in this very frame, the start of one? (step() decides by the same rule, a frame later; pb = the stick of the last stickInput: down in the back cone, swept into it round the rim, on, its angle) */
 let fbAx=0,pbIn=false,pbSw=false,pbOn=false,pbAb=0;const backCone=()=>!!opt.one&&!!CB&&!flyOn?env.phone?BACK_SOFT.phone:BACK_SOFT.keys:BACK_CONE;
 const backSide=(a:number)=>Math.abs(Math.abs(a)-Math.PI)>.03?-Math.sign(a):Math.abs(fw)>.05?Math.sign(fw):1,backAim=(ax:number,a:number,sg:number)=>angWrap(ax+(a*sg>0||Math.abs(a)>Math.PI-BACK_PULL.down?sg*(Math.PI-BACK_PULL.down):-a));
 const swept=(ab:number)=>pbIn?pbSw:pbOn&&ab-pbAb<.6&&fCtrT+STEP>REL7_BACK.recent,pulls=(ab:number,on:boolean)=>pull&&!flyOn&&on&&(fbm===0||fbm===4)&&ab>=backCone()&&!swept(ab);
 const designB=!!opt.b,RT={rate:FLY.turn.rate,max:FLY.turn.max};let backT=0,lockReq=false,lead=0,turnW=0;const fast=!!(opt as {fast?:boolean}).fast;let sideW=0;
 /* FLY-TURN: turn-with-view (the FEEL-1 a2 / c path) in flight in every scheme; the command's lead for the jetpack's velocity lag */
 /* REL-6 (FEEL-1 "a build must check": the body trailed the view by ~21 deg at a full turn on foot): Town's body faces its TRAVEL eased at
    turnSmoothing 10 /s (player.ts:1017, first-load: not touched), so on foot in Behind you the command leads the view by atan(w x FOOT_LEAD.tau):
    the eased body then sits on the view's line */
 const footLead=()=>!flyOn&&!fRide&&target==='behind'?Math.max(-FOOT_LEAD.max,Math.min(FOOT_LEAD.max,Math.atan(fw*FOOT_LEAD.tau))):0;
 const flyRigid=()=>flyOn&&!designB,flyLead=()=>{if(!flyOn)return 0;const sp=Math.hypot(fvx,fvz),e=sp>1?angWrap(h-Math.atan2(fvx,fvz)):0;return Math.max(-FLY_TURN.leadMax,Math.min(FLY_TURN.leadMax,Math.atan(fw*FLY_TURN.tau)+FLY_TURN.fb*e));};let fvx=0,fvz=0;
 /* CAM-SH turn-round: on / time since the press / the target / rate / side / the press's view heading / was the stick back last step */
 const bk={on:false,t:0,tg:0,w:0,sg:0,h0:0,was:false};
 let chosen:ViewId='classic';
 const claims=new Set<string>(),frameClaims=new Set<string>();
 // blend: from a frozen snapshot (relative to the walker) to the live target view
 const snap={dx:0,dy:0,dz:0,lx:0,ly:0,lz:0,fov:40,far:500};let target:ViewId='classic',u=1,uPrev=1,dur=SWITCH_S,fromSnap=false,arcSet=false/* CAM-5 (5) */;
 let h=0,hPrev=0,sideH=0,sideHPrev=0,side=1,tvx=0,tvz=0,arm=1,armPrev=1,acc=0,inited=false,sideT=0;
 let flyOn=false,flyK=0,look=0,inAng=0,inOn=false,lockAx:{c:number;s:number}|null=null,resetH=false,raise=0,raisePrev=0,raiseTo=0,blockT=0,clearT=0,yaw=Math.atan2(-16,-33);const outAx={c:AX0.c,s:AX0.s},E=newPose();
 let orbit=0,orbitHeld=false,orbitReset=false,resamples=0,lastFace=0,writing=false,held=false,heldHard=false,releaseT=0,detected=false,lastAx:{c:number;s:number}=AX0;
 const lens={fov0:40,far0:500,near0:1,mine:false,fov:NaN,far:NaN,near:NaN};
 /* CAM-P0i (east gate: the bowl's view saved Eye level's lens at its start and put it back at its end, after the view had let go: the
    director took that lens for a foreign one and held 'override' for good): the last 8 lenses it wrote; one of them on the camera while it
    does not write = its own, handed back to the base */
 const ring=new Float64Array(24).fill(NaN);let ri=0;const mine=(c:Cam)=>{for(let i=0;i<8;i++)if(ring[i*3]===c.fov&&ring[i*3+1]===c.far&&ring[i*3+2]===c.near)return true;return false;};
 const unstale=(c:Cam)=>{if(!lens.mine&&(c.fov!==lens.fov0||c.far!==lens.far0||c.near!==lens.near0)&&mine(c)){c.fov=lens.fov0;c.far=lens.far0;c.near=lens.near0;c.updateProjectionMatrix();}};
 let eyeShift=0,capE=LEGAL.liftE,capUp=LEGAL.liftUp,liftCap=LEGAL.liftE,eyeTilt=0,liftK=0,liftDownT=0,armLen=6.5,snapArm=true,shoulder=false,nearW=1,carry:{c:number;s:number}|null=null,wasWriting=false;const lastP={x:NaN,z:NaN},hitRec:ArmHit={src:'',box:null},S2=newPose();
 /* CAM-FIX-5: the crane (CRANE) */let craneK=0,craneT=9,craneH=0,archT=0,crownT=0/* REL-9 (9) */,crU=0,crY=0/* CAM-5 (1): the lens under a crown (weight, height over the feet) */;const craneP={x:NaN,y:0,z:0};/* CAM-P0k: the wall slide (SLIDE) */let slideK=0,slideSd=0;const slideP={x:NaN,y:0,z:0},S3=newPose();
 /* CAM-FIX-6 */let aimE=0;const SH={on:false,x:0,y:0,z:0,wx:NaN,wy:NaN,wz:NaN};/* CLIFF-CAM */const cliffS=newCliff(),cliff=(P:Pose,f:Frame)=>{if(!opt.hill||f.bits&2/* a dive has its own camera */){cliffS.px=NaN;return false;}return cliffClear(P,cliffS,opt.hill,f.px,f.py,f.pz,f.dt,arriveT>0,!!(f.bits&1)&&(f.jv??0)>CLIFF.fly);};
 /* CAM-FIX-8: the wide lens (WIDE) */let wideA=0,wideT=9;/* CAM-FIX-7: the parachute pose, off a train, the dolly (DOLLY), the sideways shift (SHIFT) */let chuteK=0,offTrain=false,dollyK=0,dollyS=0;const dollyP={x:NaN,y:0,z:0},dollyW={x:NaN,y:0,z:0};let shiftE=0,shiftT=0,shiftSd=0;const S4=newPose();
 /* CAM-FIX-9: the sticky dolly (DOLLY9): on / the eased bearing, distance, height, bearing rate (relative to the head) / side + its age / time hidden / time a better spot won / the hand-over clock / swinging back to the arm / the look blend / skip one spring step / since the last hand-over / time walking */
 let folkQ:{x:number;z:number}|null=null;const folkP={x:0,z:0};let folkT=0,folkE=0,folkSd=0,folkH=0,dlSwT=0,dlTk=0,dlBadT=0,dlWhy=0,dlRef=0,dlDir=0,steerOff=false,dlOn=false,dlB=0,dlR=0,dlY=0,dlW=0,dlSide=0,dlSideT=9,dlBad=0,dlBetter=0,dlHo=0,dlSwing=false,dlLook=0,dlSkip=false,dlCool=9,walkT=0,dlReset=false,hoWhy=0,dlFast=false;const dlPrev={x:0,y:0,z:0};const S5=newPose();
 const F={x:0,y:0,z:0},W={x:0,y:0,z:0,qx:0,qy:0,qz:0,qw:1};
 /* CAM-P0j: the pose last DRAWN (end(): whoever wrote it), relative to the walker; `freeze` = the release hold redraws it (audit 2 item 10:
    the 0.25 s hold after the bowl's camera let go drew Town's high Original pose: one high frame on every walk-out); `livePos` = a foreign
    writer moved the camera this frame; `pj` = the walker's last position (a teleport / map travel = the view's heading is the facing) */
 const Ld={ok:false,dx:0,dy:0,dz:0,lx:0,ly:0,lz:0,fov:40,far:500};let quick=false,lastDetected=false,freeze=false,livePos=false,arriveT=0,lastCam:Cam|null=null,lensOnly=0;const pj={x:NaN,z:NaN};
 const cwS=newCw(),cwU=newPose(),arr={on:false,h:0,x:0,z:0}/* CAM-5 (3): the arrival heading held */;/* CAM-WALLS */let cwObj=false/* CAM-4 (1): the arm was shortened by a tree / prop (not architecture) this frame */;
 /** REL-12 (CAM-WALLS + LOOK-3): the ORDER under a roof. The wall rules pick the spot (cwStep's choice is made on the untilted spot, so a tilt
  *  only lowers the ladder lens it is compared with); the up tilt's lowering then applies ON TOP of that spot (the same lookArm as the open-ground lens: down toward
  *  floor + 0.7 m, in toward the up arm); its floor (coneGround, LOOK-3) may lift it back up but never above the under-roof height (under the
  *  slab: the canopy-under spot is never undone by the tilt's floor). Before: the spot dropped the tilt (nursery: 1.41 m / 6.5 m back) or the
  *  tilt dropped the spot (cw fading out), by heading */
 const cwTilt=(U:Pose)=>{if(!(lkU>0))return;const y1=U.y;lookArm(U,env.px,env.pz,lkU,lkC,lkFl);const g=ctxOf()?.ground;if(g){const gy=coneGround(g,U.x,U.z)+Math.max(LOOK.arm.behind.y,ARM.ground+.1);if(U.y<gy){const ny=Math.min(gy,y1);U.ly+=ny-U.y;U.y=ny;}}};
 /** CAM-WALLS (5): an arrival (map travel / teleport) whose view heading has no room behind (a shelter wall: Kick-about Sands, the phone
  *  lens 1 m behind the head for 6 s+) takes the heading round the walker with the most room, from the first frame */
 const cwArr=(hd:number)=>{const c=CB&&chosen==='behind'&&!flyOn&&!fRide?ctxOf():undefined;return c?cwArriveHeading(c,F0.px,F0.py,F0.pz,hd):hd;},F0={px:0,py:0,pz:0};
 const LK=newLook(),S6=newPose(),lkPd={p:NaN,x:NaN,z:NaN}/* CAM-4 (4): the last drawn tilted pitch */;const LKC={x:0,y:0,z:0};let lkRide=false,lkPhone=false,lkFly=false,lkE=0,lkUp=0/* LOOK-3: the lowered lens's lift out of boxes (m) */,lkU=0,lkFl=0,lkC:{dh:number;y:number}=LOOK.arm.behind/* REL-12: the up tilt's lowering (share, floor, arm) for the under-roof spot */,pendV:ViewId|null=null;/* LOOK-UP; LOOK-2: lkE = the tilt's extra pitch drawn (rate-capped), pendV = a view switch waiting for the tilt to ease off */
 const A=newPose(),B=newPose(),D=newPose(),env:Env={px:0,py:0,pz:0,fx:0,fy:0,fz:0,aspect:1,phone:false,fov0:40,far0:500,lowFar:LOW_FAR.desktop,lift:0};let near=99;
 const desired={c:AX0.c,s:AX0.s};
 const listeners=new Set<()=>void>();const emit=()=>{for(const f of listeners)f();};
 function claimed(){return claims.size>0||frameClaims.size>0||detected;}
 function startBlend(to:ViewId,d:number,from?:Pose){
  const p=from??D;snap.dx=p.x-env.px;snap.dy=p.y-env.py;snap.dz=p.z-env.pz;snap.lx=p.lx-env.px;snap.ly=p.ly-env.py;snap.lz=p.lz-env.pz;snap.fov=p.fov;snap.far=p.far;
  fromSnap=true;target=to;u=uPrev=0;dur=d;snapArm=true;arcSet=false;raise=raisePrev=raiseTo=blockT=clearT=0;/* GROUND-4: the pose it leaves is raised already (RAISE): raised once more it jumped 4 m on the press, and what was left dropped 6 m when the swing was over */
 }
 /** CAM-P0j: back to the chosen view after the last claim: from the pose last drawn (the bowl's / the seat's camera), not Town's high one */
 function returnTo(face:number){const off=offTrain;if(offTrain){offTrain=false;face=alongTrack(face);}if(Ld.ok){D.x=env.px+Ld.dx;D.y=env.py+Ld.dy;D.z=env.pz+Ld.dz;D.lx=env.px+Ld.lx;D.ly=env.py+Ld.ly;D.lz=env.pz+Ld.lz;D.fov=Ld.fov;D.far=Ld.far;}else viewPose('classic',env,h,D);
  headingInit(face);if(chosen==='side')pickSide(face);startBlend(chosen,RETURN_S);
  /* CAM-FIX-9 (AUDIT-R3 C2: the first 1-2 frames after Get off showed the carriage side / interior, 3 of 3 exits): off a train the view starts
     AT the along-platform pose on the exit frame (no blend from the ride camera through the train, no release-hold redraw of it) */
  if(off&&chosen!=='classic'){u=uPrev=1;fromSnap=false;snapArm=true;}}
 /** CAM-FIX-7 (2): a train car's axis within reach (the platform's long axis): the end whose Behind you arm is freer (ties: the nearer to
     `face`); `face` itself when no car is near */
 function alongTrack(face:number){const ctx=ctxOf(),a=ctx?.axis?.(env.px,env.pz);if(!ctx||!a)return face;const h1=Math.atan2(a.x,a.z),h2=angWrap(h1+Math.PI);
  const fr=(hh:number)=>{viewPose('behind',env,hh,S4);return armFree(env.px,env.py,env.pz,S4,ctx);},f1=fr(h1),f2=fr(h2);
  if(Math.abs(f1-f2)>.05)return f1>f2?h1:h2;return Math.abs(angWrap(h1-face))<=Math.abs(angWrap(h2-face))?h1:h2;}
 function headingInit(face:number){const fx=Math.sin(face),fz=Math.cos(face);h=hPrev=Math.atan2(fx,fz);tvx=fx*.01;tvz=fz*.01;sideH=sideHPrev=angWrap(h+side*Math.PI/2);}
 function pickSide(face:number){// broadcast rule (CAM-P0b): stay on the current side (the stick keeps its meaning); swap only when this side is
  // blocked (arm < 60 % free: a wall, a narrow street) AND the other side is clearly more open. Only when the view starts or returns, never mid-walk.
  const ctx=ctxOf();if(!ctx){return;}const sc=(s:number)=>{const hh=angWrap(face+s*Math.PI/2);viewPose('side',env,hh,B);return armFree(env.px,env.py,env.pz,B,ctx);};
  const a=sc(side),b=sc(-side);if(a<.6&&b>a+.25)side=-side as 1|-1;sideH=sideHPrev=angWrap(face+side*Math.PI/2);}
 let pvx=0,pvz=0;
 function step(f:Frame,k:number){/* CAM-P0b: inside a long frame the velocity turns; interpolate its angle + speed (not the vector: a straight
  line through a reverse shrinks + skews it, 11.4 mm off the even-frame path on a 0.4 s reverse) */
  const s0=Math.hypot(pvx,pvz),s1=Math.hypot(f.vx,f.vz);let vx:number,vz:number;
  if(s0>.05&&s1>.05){const a0=Math.atan2(pvx,pvz),a=a0+angWrap(Math.atan2(f.vx,f.vz)-a0)*k,sp=s0+(s1-s0)*k;vx=Math.sin(a)*sp;vz=Math.cos(a)*sp;}else{vx=pvx+(f.vx-pvx)*k;vz=pvz+(f.vz-pvz)*k;}
  uPrev=u;hPrev=h;sideHPrev=sideH;armPrev=arm;
  if(u<1)u=Math.min(1,u+STEP/dur);
  const a=1-Math.exp(-STEP/TURN.lp);tvx+=(vx-tvx)*a;tvz+=(vz-tvz)*a;
  /* design B (control test 8): the stick is always read against the view on screen, and the view only turns toward the walker while it
     travels within STICK.cone of the view's forward (steering); sideways, diagonal and backward travel leave the view still (no spiral) */
  /* CAM-P0c (owner: "holding Up veered sideways"; Behind drifted 0.42 m in the first second): the view steers by the stick's own angle
     off screen-up (the INTENT), not the walker's velocity: W / straight Up = travel along the view's forward = nothing to steer, the
     line stays straight from the first step; a thumb pushed up-and-right within the cone keeps turning the view (a steer). */
  const spd=Math.hypot(tvx,tvz),mv=spd>TURN.min,low=target==='behind'||target==='eye',h0=h;
  fRide=!!f.ride;if(fOn||flyOn||fRide||!low)dragFace=false;/* REL-7 (h): the stick / a ride / flight / another view takes the body back */
  if(low&&(CB||CBB&&target==='eye'||flyRigid())){/* FEEL-1 a2 / c (B's Eye level = a2: no body to follow): turn-with-view, analogue */const P=CB??CTL.a2,id=CB?ctl as 'a2'|'c':'a2';
   const rk=flyOn?0:clamp01((spd-RIDE.from)/(RIDE.to-RIDE.from)),max=(flyOn?P.fly:env.phone?P.max.phone:P.max.desk)*(1-P.rideSlow*rk),ab=Math.abs(rawAng),soft=!!opt.one&&!!CB&&!flyOn,cone=soft?env.phone?BACK_SOFT.phone:BACK_SOFT.keys:BACK_CONE,exit=soft?env.phone?BACK_SOFT.outPhone:BACK_SOFT.outKeys:P.exit,bT=soft?BACK_SOFT:{acc:P.backAcc,max:P.backMax},backIn=fOn&&ab>=cone;
   /* REL-6 (phone: a thumb circling the rim flipped the view 180 deg at every pass through the bottom): a stick SWEPT into the back cone
      by a small continuous step from a side push (no let-go, no jump) is not a turn-round unless held there REL6_SWEEP s */
   fCtrT=!fOn||rawM<REL7_BACK.centre?0:fCtrT+STEP;if(!backIn)fSwept=false;else if(fBackT===0)fSwept=fPrevOn&&fPrevAb<cone&&ab-fPrevAb<.6/* entered by a small continuous step round the rim */&&fCtrT>REL7_BACK.recent/* REL-7 (d): and not just pulled back through the centre */;fBackT=backIn?fBackT+STEP:0;fPrevOn=fOn;fPrevAb=ab;
   if((fbm===0||fbm===4)&&backIn&&!fSwept/* REL-7 (d): a sweep round the rim never turns round (REL-6 let a 0.35 s linger there do it) */){fbH0=fbm===4?fbH0:h;fbt=0;fbSg=backSide(rawAng);fbm=P.back==='step'?1:2;fbTg=angWrap(h+Math.PI);if(pull&&!flyOn){fbAx=h;fbTg=backAim(h,rawAng,fbSg);}}
   if(fbm===1){fbt+=STEP;[fw,fwv]=rateStep(fw,fwv,0,STEP,P.spring,P.acc);h=angWrap(h+fw*STEP);if(!fOn||ab<exit)fbm=0;else if(fbt>=P.stepT){fbm=2;fbt=0;fbH0=h;fbTg=angWrap(h+Math.PI);}}
   else if(fbm===2){fbt+=STEP;if(pull&&!flyOn&&fbt<=BACK_PULL.aim&&fOn&&ab>=exit){if(fbt<BACK_PULL.side&&rawAng*fbSg>0&&ab<Math.PI-BACK_PULL.other)fbSg=-fbSg;fbTg=backAim(fbAx,rawAng,fbSg);}
    if(fbt-STEP<BACK_BRUSH&&(!fOn||ab<exit))fbm=4;/* FLY-TURN: the time HELD (fbt counts this step too: a 0.1 s tap was read as 0.13 s and turned right round) *//* a brush: the rate carries into the normal turn */
    else if(f.reduced){h=fbTg;fw=fwv=0;fbm=fOn&&ab>=exit?3:0;}else{[h,fw]=backStep(h,fw,fbTg,STEP,target==='eye'?BACK_EYE_A2:bT,fbSg);/* FLY-TURN: Eye level keeps CAM-SH's gentler first-person cap (<= 360 deg/s) */fwv=0;if(Math.abs(angWrap(fbTg-h))<1e-4&&fw===0)fbm=fOn&&ab>=exit?3:0;}}
   else if(fbm===4){/* FLY-TURN: a brush of back eases back to the press's heading (as CAM-SH; was: the rate coasted on ~40 deg) */[h,fw]=backStep(h,fw,fbH0,STEP,bT);fwv=0;if(Math.abs(angWrap(fbH0-h))<1e-4&&fw===0)fbm=0;}
   else if(fbm===3){[fw,fwv]=rateStep(fw,fwv,0,STEP,P.spring,P.acc);h=angWrap(h+fw*STEP);if(!fOn||ab<exit)fbm=0;}
   if(fbm===0){const want=fOn?ctlTurn(id,soft&&ab>Math.PI/2?Math.sign(rawX)*rawM*(ab<=cone?1:(Math.PI-ab)/(Math.PI-cone)):rawX,rawAng,max):0;[fw,fwv]=rateStep(fw,fwv,want,STEP,P.spring,P.acc);h=angWrap(h+fw*STEP);}
   if(fw!==0)resetH=false;
   turnW=angWrap(h-h0)/STEP;lead=0;/* rigid: no look into the turn (the view IS the heading) */}
  else if(CBB&&low){/* FEEL-1 b (hidden comparison): camera-relative move, the view eases behind the travel on its own */const P=CBB;dragT=orbitHeld?0:dragT+STEP;
   const moving=fOn&&spd>TURN.min,off=angWrap(Math.atan2(tvx,tvz)-h);if(moving){fTravT+=STEP;fAwayT=Math.abs(off)>P.away?fAwayT+STEP:0;}else fTravT=fAwayT=0;
   let want=0;if(moving&&fTravT>=P.delay&&dragT>=P.dragPause&&!(Math.abs(off)>P.away&&fAwayT<P.awayT)){want=Math.max(-P.max,Math.min(P.max,P.k*off));if(Math.abs(rawAng)<P.upCone)want*=P.upSlow;}
   [fw,fwv]=rateStep(fw,fwv,want,STEP,P.spring,P.acc);h=angWrap(h+fw*STEP);if(fw!==0)resetH=false;turnW=angWrap(h-h0)/STEP;lead=0;}
  else if(!designB&&low){/* CAM-P0f: walk + ride = flight (see FLY / RIDE) */const rk=flyOn?0:clamp01((spd-RIDE.from)/(RIDE.to-RIDE.from));
   /* CAM-SH turn-round: from the press frame (no wait); the target = the travel under the axes frozen at the press (fixed: the swing never
      bends the path); let go in the first BACK_BRUSH s = back to the press's heading (a brush), later = behind the walker's facing */
   const backIn=inOn&&Math.abs(inAng)>=BACK_CONE;
   if(backIn&&!bk.was){const ax=lockAx??desired;bk.h0=Math.atan2(-ax.s,-ax.c);bk.t=0;if(!bk.on){bk.on=true;bk.w=0;}bk.sg=Math.abs(Math.abs(inAng)-Math.PI)>.03?-Math.sign(inAng):0;}
   bk.was=backIn;
   if(bk.on){if(inOn&&lockAx){bk.t+=STEP;bk.tg=angWrap(Math.atan2(-lockAx.s,-lockAx.c)-inAng);/* held (any direction): the travel under the frozen axes (a thumb circle: the view follows the walker) */}else bk.tg=bk.t<BACK_BRUSH?bk.h0:lastFace;
    if(!bk.sg&&backIn&&Math.abs(angWrap(lastFace-bk.h0))>.05&&Math.abs(angWrap(lastFace-bk.h0))<Math.PI-.05)bk.sg=Math.sign(angWrap(lastFace-bk.h0));/* go round the side the walker turns */
    if(f.reduced){h=bk.tg;bk.w=0;}else{const c=target==='eye'?BACK_CTL.eye:flyOn?BACK_CTL.fly:f.ride||rk>0?BACK_CTL.ride:BACK_CTL.foot;[h,bk.w]=backStep(h,bk.w,bk.tg,STEP,c,backIn?bk.sg:0);}
    resetH=false;if(!(inOn&&lockAx)&&Math.abs(angWrap(bk.tg-h))<1e-4&&bk.w===0)bk.on=false;}
   else if((mv||!flyOn)&&inOn&&inAng!==0&&Math.abs(inAng)<BACK_CONE&&!steerOff/* CAM-FIX-10: steering works while the dolly holds (the stick is player-relative: h is the CONTROL heading, the lens stays where it is until the arm behind h is clear) */)/* CAM-P0i (audit 9): pinned at a fence / sign / pier wall the walker cannot move: the view still turns (in place) */{RT.rate=FLY.turn.rate*(1-RIDE.slow*rk);RT.max=FLY.turn.max*(1-RIDE.slow*rk);
    if(fast){/* CAM-SH &camturn=fast: twice the rate, eased in (acc) */const want=Math.max(-SIDE_FAST.max,Math.min(SIDE_FAST.max,-inAng*SIDE_FAST.rate))*(1-RIDE.slow*rk);sideW+=Math.max(-SIDE_FAST.acc*STEP,Math.min(SIDE_FAST.acc*STEP,want-sideW));h=angWrap(h+sideW*STEP);}
    else h=turnStep(h,angWrap(h-inAng),STEP,RT);resetH=false;}
   if(!(inOn&&inAng!==0&&Math.abs(inAng)<BACK_CONE)||bk.on)sideW=0;
   turnW=angWrap(h-h0)/STEP;const lt=Math.max(-RIDE.leadMax,Math.min(RIDE.leadMax,turnW*RIDE.lead))*rk;lead=f.reduced?0:lead+(lt-lead)*(1-Math.exp(-RIDE.leadRate*STEP));}
  else if(mv&&inOn&&inAng!==0&&Math.abs(inAng)<(flyOn?FLY.cone:STICK.cone)){h=turnStep(h,angWrap(h-inAng),STEP,flyOn?FLY.turn:TURN);resetH=false;}
  if(!low){lead=0;turnW=0;}
  if(look!==0&&!orbitHeld){look*=f.reduced?0:Math.exp(-ORBIT.back*STEP);if(Math.abs(look)<1e-3)look=0;}/* a look-around while flying eases back */
  if(resetH){h=turnStep(h,lastFace,STEP,TURN);if(Math.abs(angWrap(lastFace-h))<2e-3){h=lastFace;resetH=false;}}
  flyK=flyOn?Math.min(1,flyK+STEP/FLY.ease):Math.max(0,flyK-STEP/FLY.ease);
  raisePrev=raise;raise+=(raiseTo-raise)*(f.reduced?1:1-Math.exp(-RAISE.rate*STEP));if(Math.abs(raiseTo-raise)<1e-4)raise=raiseTo;
  if(Math.hypot(tvx,tvz)>SIDE_TURN.min){const want=angWrap(Math.atan2(tvx,tvz)+side*Math.PI/2);sideH=f.reduced?want:turnStep(sideH,want,STEP,SIDE_TURN);}
  arm=Math.min(1,arm+ARM.out*STEP/Math.max(2,armLen));/* CAM-P0i: ARM.out m/s along the arm (was a share of 8 m per s whatever its length) */
  if(!orbitHeld&&orbit!==0&&orbitReset){orbit=angWrap(orbit);orbit*=f.reduced?0:Math.exp(-ORBIT.back*STEP);if(Math.abs(orbit)<1e-3){orbit=0;orbitReset=false;}}
 }
 /** CAM-P0i: the wanted pose D lifted round the head (r > 0, raisePose) or dropped toward under a crown (r < 0: the lens at the head + LEGAL.under), into E */
 function poseAt(r:number,ay:number,ctx?:ArmCtx,fy=0){if(r>0){raisePose(D,env.px,env.py,env.pz,r,E,capE,capUp);}else{E.x=D.x;E.y=D.y;E.z=D.z;E.lx=D.lx;E.ly=D.ly;E.lz=D.lz;E.fov=D.fov;E.far=D.far;if(r<0)E.y=D.y+(ay+LEGAL.under-D.y)*-r;}
  /* a wall the arm runs along (the walker against it, the view turned along it): the lens slides out of it sideways (up to LEGAL.slide m in) instead of pulling in */
  if(ctx)pushOff(ctx,env.px,env.pz,fy,E,ARM.margin,LEGAL.slide,false);}
 /** CAM-P0i: the lens D kept LEGAL.wallOff off every box face near it (pushed out along the face's normal; the look point moves with it).
  *  A box whose footprint holds the walker's head (a doorway, its roof over you) is left alone. */
 function pushOff(ctx:ArmCtx,ax:number,az:number,fy:number,P:Pose=D,m=LEGAL.wallOff,deep=Infinity,look=true){const x0=P.x,z0=P.z;
  for(const [g,obs] of [[ctx.walls,false],[ctx.roofs,false],[ctx.obs,true]] as const){if(!g)continue;for(const o of g.query(P.x,P.z,m+.1)){if(pole(o))continue;const tp=o.top??(obs?obsTop(o,fy):fy+12),fl=o.floor??-50;if(P.y<=fl-m||P.y>=tp+m)continue;
   const ex=Math.abs(P.x-o.x)-o.w/2,ez=Math.abs(P.z-o.z)-o.d/2;if(ex>=m||ez>=m||Math.max(ex,ez)< -deep)continue;if(Math.abs(ax-o.x)<o.w/2&&Math.abs(az-o.z)<o.d/2)continue;
   if(ex>ez)P.x=o.x+(P.x>=o.x?1:-1)*(o.w/2+m);else P.z=o.z+(P.z>=o.z?1:-1)*(o.d/2+m);if(P===D&&!hitRec.src){hitRec.src=obs?'obs':'walls';hitRec.box=o;}}}
  if(look){P.lx+=P.x-x0;P.lz+=P.z-z0;}}
 function lerpHeading(a:number,b:number,t:number){return angWrap(a+angWrap(b-a)*t);}
 function live(id:ViewId,al:number,o:Pose){env.fly=smoother(flyK);env.spd=Math.hypot(tvx,tvz);return viewPose(id,env,(id==='side'?lerpHeading(sideHPrev,sideH,al):lerpHeading(hPrev,h,al))+(id==='behind'||id==='eye'?look+lead:0),o);}
 function setLens(cam:Cam,fov:number,far:number,near:number){
  lens.mine=true;
  if(cam.fov!==fov||cam.far!==far||cam.near!==near){cam.fov=fov;cam.far=far;cam.near=near;cam.updateProjectionMatrix();}if(lens.fov!==fov||lens.far!==far||lens.near!==near){ring[ri*3]=fov;ring[ri*3+1]=far;ring[ri*3+2]=near;ri=(ri+1)%8;}lens.fov=fov;lens.far=far;lens.near=near;
 }
 function handBackLens(cam:Cam){lens.mine=false;/* also after another owner put back the lens it saw from the view (a seat that sat down mid-view): SIT-RESTORE *//* CAM-P0e: per property: the train saves the view's fov at boarding (its claim arrives up to 0.2 s after its first frame) and puts it back
  at Get off while the far is already the island's: the joint test never matched -> 'override' held for good (fov 66 at Original's pose) */
  const f=cam.fov===lens.fov&&cam.fov!==lens.fov0,r=cam.far===lens.far&&cam.far!==lens.far0,n=cam.near===lens.near&&cam.near!==lens.near0;if(f||r||n){if(f)cam.fov=lens.fov0;if(r)cam.far=lens.far0;if(n)cam.near=lens.near0;cam.updateProjectionMatrix();}}
 const api={
  get view(){return pendV??chosen;},
  get target(){return target;},
  /** OWN-CAM (ownCams.ts): the pose last drawn, relative to the walker; the camera that had the picture lets go this frame: the view takes over in it */
  get last(){return Ld.ok?Ld:null;},handOver(){quick=true;},
  get writing(){return writing&&!freeze;},/* CAM-P0j: the release hold's redraw of the last owner's pose is not the view */
  get forced(){return chosen!=='classic'&&(held||claimed());},
  owners(){return [...claims,...frameClaims,...(detected?['override']:[])];},
  subscribe(f:()=>void){listeners.add(f);return()=>{listeners.delete(f);};},
  setView(id:ViewId,instant=false){/* LOOK-2 (REL-11: the camera button while tilted drew a 47-61 deg frame step; a live switch is 17.6): while a tilt is drawn the switch WAITS for it to ease off (<= LOOK.stepMax a frame, LOOK.wSwitch), then runs from the level pose exactly as live */
   if(!instant&&inited&&!held&&!claimed()&&(Math.abs(LK.v)>LOOK.swEps||pendV!==null)){pendV=id===chosen?null:id;LK.t=0;LK.ret=-1;emit();return;}pendV=null;
   if(id===chosen)return;chosen=id;resetH=false;LK.t=LK.v=LK.w=0;LK.ret=-1;lkE=0;/* LOOK-UP: the switch eases from the drawn pose */raiseTo=0;if(inited&&Math.hypot(tvx,tvz)<TURN.min){h=hPrev=lastFace;}if(!held&&!claimed()){if(!writing&&id!=='classic'){/* from settled Classic */viewPose('classic',env,h,D);}
    const ld=!instant&&writing&&Ld.ok?{x:env.px+Ld.dx,y:env.py+Ld.dy,z:env.pz+Ld.dz,lx:env.px+Ld.lx,ly:env.py+Ld.ly,lz:env.pz+Ld.lz,fov:Ld.fov,far:Ld.far} as Pose:undefined;
    startBlend(id,instant?1e-6:ld?VIEW_EASE_S:SWITCH_S,ld);if(instant){/* CAM-FIX-6: start AT the end state (the boot's saved / default view): no frame of the snapshot (before the first post() the snapshot is of an empty env) */u=uPrev=1;fromSnap=false;}if(id==='side'&&inited)pickSide(Math.atan2(tvx,tvz));}emit();},
  claim(owner:string){if(!claims.has(owner)){claims.add(owner);emit();}},
  release(owner:string){if(claims.delete(owner))emit();},
  /** The stick axes with the hold rule: a held stick keeps the meaning it had until it is let go. Classic = AX0 itself. */

  get ax(){return lastAx;},
  /** The pushed direction this frame (screen axes: x right, y down; keys or the thumb stick). Re-takes the camera's axes only on an
   *  input change (STICK). Returns the axes Town's heading sites use. */
  stickInput(sx:number,sy:number){const m=Math.hypot(sx,sy);inOn=m>=STICK.dead;inAng=inOn?Math.atan2(sx,-sy):0;if(Math.abs(inAng)<STICK.straight)inAng=0;
   {/* FEEL-1: the raw stick (Town's own dead zone, 0.12); FLY-TURN: every scheme (flight) */fOn=m>=.12;rawM=m;rawX=fOn?sx:0;rawAng=m>.01?Math.atan2(sx,-sy):0;}
   let pb=false;if(pull){const ab=Math.abs(rawAng),into=fOn&&ab>=backCone();pb=pulls(ab,fOn);pbSw=into&&swept(ab);pbIn=into;pbOn=fOn;pbAb=ab;}
   /* CAM-P0i (audit 5: Up from the plaza, the stadium's camera took over and the stick turned into Original's axes: the walker turned
      67 deg and ran along the facade): a stick HELD into a stadium / foreign-camera claim keeps the view's axes until it is let go */
   if(!writing){const keep=inOn&&chosen!=='classic'&&(!!carry||wasWriting)&&api.owners().every(k=>k==='stadium'||k==='override');wasWriting=false;
    if(keep){if(!carry)carry={c:lastAx.c,s:lastAx.s};return lastAx=carry;}carry=null;lockAx=null;lastAx=AX0;return lastAx;}
   wasWriting=true;carry=null;
   if((ctl!=='a'||flyRigid())&&(target==='behind'||target==='eye')){/* FEEL-1: the axes put the stick's own direction onto the travel line fDir, scaled by the speed share fK (Town: move = R(axes) x stick) */lockAx=null;lockReq=false;
    const P=CB??CTL.a2,hd=h/* the stepped heading: it leads the drawn one by ~1 frame on average, which Town's one-frame-late read of the axes cancels (the drawn heading measured worse) */,stepB=P.back==='step',useA2=!!CB||target==='eye'||flyRigid(),kMin=flyOn?P.kMin.fly:fRide?P.kMin.ride:P.kMin.foot;
    if(!useA2){fDir=angWrap(h-rawAng);fK=1;}else if(fbm===1||fbm===2&&stepB){fDir=fbm===1?angWrap(h-rawAng):angWrap(fbH0-rawAng);fK=1;}else if(fbm===2){if(pull&&!flyOn){fDir=fbTg;fK=fRide?P.backSpd:1;}else{fDir=hd+flyLead();fK=P.backSpd;}}else if(fbm===3){fDir=hd+flyLead();fK=1;}else if(pb){fDir=backAim(hd,rawAng,backSide(rawAng));fK=fRide?P.backSpd:1;}else{fDir=hd+flyLead()+footLead();fK=ctlSpeed(rawAng,P.full,kMin);}
    const a=fDir+rawAng;outAx.c=-Math.cos(a)*fK;outAx.s=-Math.sin(a)*fK;return lastAx=outAx;}
   if(!inOn||!(target==='behind'||target==='eye')){lockAx=null;lockReq=false;backT=0;steerOff=false;}else{if(!designB&&Math.abs(inAng)>=BACK_CONE)lockReq=true;/* CAM-SH: frozen on the press frame */if(lockReq&&!lockAx)lockAx={c:desired.c,s:desired.s};}if(lockAx)return lastAx=lockAx;
   outAx.c=desired.c;outAx.s=desired.s;return lastAx=outAx;},
  /** FEEL-1: the axes for a stick that changed since the last frame (index.ts, on the pointer / key event), from the current state;
   *  null = today's scheme or not a low view (nothing to refresh) */
  axesNow(sx:number,sy:number){if(ctl==='a'&&!flyRigid()||!writing||!(target==='behind'||target==='eye'))return null;const m=Math.hypot(sx,sy);if(m<=.01)return null;const ang=Math.atan2(sx,-sy);
   const P=CB??CTL.a2,useA2=!!CB||target==='eye'||flyRigid(),kMin=flyOn?P.kMin.fly:fRide?P.kMin.ride:P.kMin.foot;let a:number,k=1;
   if(!useA2||fbm===1)a=h;else if(fbm===2&&P.back==='step')a=fbH0;else if(pull&&!flyOn&&fbm===2||pulls(Math.abs(ang),m>=.12)){a=(fbm===2?fbTg:backAim(h,ang,backSide(ang)))+ang;k=fRide?P.backSpd:1;}else{a=h+flyLead()+(fbm===0?footLead():0)+ang;k=fbm===2?P.backSpd:fbm===3?1:ctlSpeed(ang,P.full,kMin);}
   outAx.c=-Math.cos(a)*k;outAx.s=-Math.sin(a)*k;return lastAx=outAx;},
  /** Desktop right-drag: dx px this move (0 + held=false on release). */
  /** A drag on the view: rad this move (0 + held=false on release). Original / Close turn round the walker (held); Behind you / Eye
   *  level turn the view's own heading (CAM-P0c: no ease back: the stick then walks where you look). */
  /** REL-7 (h; owner: the camera and the player turn together): after a drag in Behind you / Eye level, standing on foot (a2 / c), the
   *  heading the body faces (Town: motion facing), else undefined */
  faceNow(){return dragFace&&writing&&(target==='behind'||target==='eye')?h:undefined;},
  /** BOOST-2: flying in Behind you / Eye level the view IS the heading (turn-with-view): a dash / boost goes along it (Town: jetActions.start),
   *  not along the body's last travel (a drag while hovering turns the view and leaves the body ~15 deg off); undefined = the body's yaw */
  dashHeading(){return writing&&flyRigid()&&(target==='behind'||target==='eye')?h:undefined;},
  orbitBy(rad:number,held:boolean){orbitHeld=held;if(!rad)return;/* CAM-FIX-6 (F): flying, a drag turns the view and it STAYS turned, as on foot (was a look-around that eased back on release: "it does not rotate") */if(target==='behind'||target==='eye'){h=angWrap(h-rad);hPrev=angWrap(hPrev-rad);resetH=false;if(CB&&!flyOn&&!fRide)dragFace=true;/* REL-7 (h) */return;}
   if(target==='side'){sideH=angWrap(sideH-rad);sideHPrev=angWrap(sideHPrev-rad);return;}orbitReset=false;orbit=angWrap(orbit-rad);},
  /** LOOK-UP: a drag's vertical part (rad this move, + = up; index.ts has already taken the dead cone off). Not in a claim, Side, a blend. */
  pitchBy(rad:number){if(!rad||held||claimed()||target==='side'||u<1)return;if(LK.hi===0&&LK.lo===0&&lastCam){/* settled Original (Town's own camera: no frame of ours yet): its limits from that camera */const q=lastCam.quaternion,fy=-2*(q.y*q.z-q.w*q.x);const p0=Math.asin(Math.max(-1,Math.min(1,fy)));[LK.lo,LK.hi]=flyOn?lookLimitsFly(target,p0):lookLimits(target,p0,lastCam.fov,lkRide,lkPhone);}LK.t=Math.max(LK.lo,Math.min(LK.hi,LK.t+rad));LK.ret=-1;LK.mv=0;},
  /** LOOK-UP: the tilt drawn / wanted (rad over the view's own pitch) */
  get look(){return {v:LK.v,t:LK.t,lo:LK.lo,hi:LK.hi,arm:LK.arm};},
  /** Back to the view's own angle (double-click / double-tap, or 'Reset angle' in the list): eased. */
  resetOrbit(){if(LK.t!==0&&LK.ret<0){LK.ret=0;LK.from=LK.t;}/* LOOK-UP */if(target==='behind'||target==='eye')resetH=true;else if(orbit!==0)orbitReset=true;},
  get orbit(){return orbit;},
  /** turned away from the view's own angle (the list's "Reset angle") */
  get turned(){return orbit!==0||Math.abs(LK.t)>.05||(target==='behind'||target==='eye')&&Math.abs(angWrap(h-lastFace))>.15;},
  /** REL-11: turned round (orbit / heading) only, a tilt not counted: the camera button's tap rule (a tilt never turns a tap into Reset angle) */
  get swung(){return orbit!==0||(target==='behind'||target==='eye')&&Math.abs(angWrap(h-lastFace))>.15;},
  /** REL-11: clear a look-up / down tilt (eased), nothing else */
  clearTilt(){if(LK.t!==0&&LK.ret<0){LK.ret=0;LK.from=LK.t;}},
  /** the drawn camera's horizontal heading (forward = (sin, cos)): the mini-map's view cone */
  get yaw(){return yaw;},
  get raise(){return raise;},
  /** CAM-FIX-5: the view blend's progress 0..1 (smootherstep; 1 = settled) */
  get blend(){return smoother(u);},
  /** CAM-FIX-5: Eye level's lens this far (m) behind the head's centre (a wall ahead): the body is hidden */
  get eyeBack(){return target==='eye'&&writing?Math.max(0,eyeShift-EYE.fwd):0;},
  get resamples(){return resamples;},
  /** Town, before its follow ease: put Town's own follow pose back if the view moved the camera last frame. */
  /** ONE-ARM: the plane behind the player's back stands in the projection only while the picture is drawn (index.ts hookDraw: after three's own culling, off again
   *  when the draw is over), so taps, labels, prompts and every culling rule always work with the usual one. hides = the thing before the player is not drawn */
  get cut(){return cutOn;},get hides(){return cutOn||writing&&oneWas&&oneS.near>0;},/* the lens looks out of a bank: index.ts draws the hill once more, lower, under the open foot of the picture */get gap(){return writing&&oneWas&&oneS.gap;},
  lay(cam:Cam){if(!cutOn||laid)return;laid=true;const e=(cam as unknown as {projectionMatrix:{elements:number[]}}).projectionMatrix.elements;for(let i=0;i<4;i++)L4[i]=e[i*4+2];backPlane(e,cutP,cutAt);},
  unlay(cam:Cam){if(!laid)return;laid=false;const e=(cam as unknown as {projectionMatrix:{elements:number[]}}).projectionMatrix.elements;for(let i=0;i<4;i++)e[i*4+2]=L4[i];},
  pre(cam:Cam){cutOn=false;if(writing)cam.position.set(F.x,F.y,F.z);else if(SH.on){/* CAM-FIX-6: Town's own follow pose back (only if nobody moved the camera since) */if(cam.position.x===SH.wx&&cam.position.y===SH.wy&&cam.position.z===SH.wz){cam.position.x-=SH.x;cam.position.y-=SH.y;cam.position.z-=SH.z;}}SH.on=false;},
  /** Town, right after the follow camera's lookAt. */
  post(cam:Cam,f:Frame){
   F.x=cam.position.x;F.y=cam.position.y;F.z=cam.position.z;lastCam=cam;
   /* CAM-P0j (audit 2, M2) watchdog: 'override' held for 30 frames by a LENS alone (the camera at Town's own pose, nothing claims): the base
      lens goes back on before the override chain; a live owner writes its lens again this frame (still held, nothing drawn differently), a
      camera that stopped and left its lens behind lets go (the view returns by itself) */
   if(lensOnly>=30){lensOnly=0;if(cam.fov!==lens.fov0||cam.far!==lens.far0||cam.near!==lens.near0){cam.fov=lens.fov0;cam.far=lens.far0;cam.near=lens.near0;cam.updateProjectionMatrix();}}
   env.px=f.px;env.py=f.py;env.pz=f.pz;env.fx=F.x;env.fy=F.y;env.fz=F.z;env.aspect=cam.aspect;env.phone=!!f.phone;env.lowFar=f.lowFar??LOW_FAR.desktop;env.cap=f.cap;env.land=!!f.land;env.camFar=f.camFar;env.lift=f.lift??0;env.alt=f.alt??0;env.peek=f.peek??0;env.orbit=orbit;near=99;
   if(!lens.mine&&!detected&&!claimed()){unstale(cam);lens.fov0=cam.fov;lens.far0=cam.far;lens.near0=cam.near;}env.fov0=lens.fov0;env.far0=lens.far0;
   {const a=classicAim(cam.aspect,!!f.phone,!!(f.bits&1),!!f.ride);aimE=!inited||f.reduced?a:aimE+(a-aimE)*(1-Math.exp(-AIM_RATE*Math.min(f.dt,.25)));if(Math.abs(aimE)<1e-4)aimE=0;env.aim=aimE;}/* CAM-FIX-6: eased like Town's own follow (rate 4): no step on take-off / landing */
   F0.px=f.px;F0.py=f.py;F0.pz=f.pz;/* CAM-WALLS (5) */
   lastFace=f.face;if(!inited){inited=true;headingInit(arrivalHeading(f.face));}
   /* CAM-P0j (audit 2, M6: Eye at the Main Entrance from the map-arrival spot: Up walked back out): a teleport / map travel / arrival = the
      view's heading is the walker's set facing from the first frame (and for 0.3 s while it settles), the stick re-read from it */
   else if(pj.x===pj.x&&Math.hypot(f.px-pj.x,f.pz-pj.z)>LEGAL.jump+Math.max(Math.hypot(f.vx,f.vz),f.jv??0)*Math.min(f.dt,.25)*1.5){arriveT=.3;lockAx=null;lockReq=false;backT=0;bk.on=false;bk.w=0;fbm=0;fw=fwv=0;carry=null;resetH=false;look=0;LK.t=LK.v=LK.w=0;LK.ret=-1;lkE=0;/* LOOK-UP */headingInit(cwArr(arrivalHeading(f.face)));}
   pj.x=f.px;pj.z=f.pz;if(arriveT>0){arriveT-=f.dt;if(!inOn){arr.h=cwArr(arrivalHeading(f.face));headingInit(arr.h);arr.x=f.px;arr.z=f.pz;arr.on=!!CB;}else arr.on=false;}
   /* CAM-5 (3; AUDIT-LIVE-DEC19B: the Kick-about Sands phone arrival: frame 1 right (6.6 m) but ~0.3 s later, when arriveT ended, 1.2-2.8 m, back by 1 s):
      the arrival's heading is KEPT until the walker moves (ARR_HOLD.move m, the stick, a drag, flight / a ride, another view) or its spot has no room
      any more (cwArmAt < CW.arrOk) */
   else if(arr.on){const c=chosen==='behind'&&!inOn&&!orbitHeld&&!flyOn&&!f.ride&&Math.hypot(f.px-arr.x,f.pz-arr.z)<=ARR_HOLD.move?ctxOf():undefined;
    if(c&&cwArmAt(c,f.px,f.py,f.pz,arr.h)>=CW.arrOk)headingInit(arr.h);else arr.on=false;}
   const was=frameClaims.size;frameClaims.clear();for(let i=1;i<CLAIM_BITS.length;i++)if(f.bits&1<<i)frameClaims.add(CLAIM_BITS[i]);/* bit 0 (flying) is no claim since CAM-P0c: every view flies (step: flyK) */
   {const was=flyOn;flyOn=!!(f.bits&1);fvx=f.vx;fvz=f.vz;/* FLY-TURN: take-off / landing under today's scheme switches the steering path: no turn state carries across */
    if(was!==flyOn&&!CB){fbm=0;fw=fwv=0;bk.on=false;bk.w=0;lockAx=null;lockReq=false;sideW=0;}}
   /* CAM-FIX-7 */{const c=f.chute?1:0;chuteK=f.reduced||!inited?c:chuteK+(c-chuteK)*(1-Math.exp(-CHUTE.rate*Math.min(f.dt,.25)));if(Math.abs(c-chuteK)<1e-3)chuteK=c;env.chute=smoother(chuteK);
    if(claims.has('train')||frameClaims.has('train'))offTrain=true;else if(!held)offTrain=false;
    /* CAM-FIX-9 (4): the ride camera's last write (seen by end() as a foreign writer) does not hold the view one more frame after Get off */if(offTrain&&detected&&!claims.has('train')&&!frameClaims.has('train'))detected=false;}
   /* OWN-CAM */const now=quick&&Ld.ok&&claims.size===0&&frameClaims.size===0;quick=false;if(now)detected=lastDetected=false;
   const c=claimed(),hard=detected||claims.size>0||[...frameClaims].some(k=>!SOFT.has(k));
   if(c){releaseT=0;
    if(!held){held=true;heldHard=hard;if(writing&&!hard){startBlend('classic',SOFT_S);}else{target='classic';u=uPrev=1;}if(was===0||hard)emit();}
    else if(hard&&!heldHard){heldHard=true;target='classic';u=uPrev=1;}
   }else if(held){releaseT+=f.dt;if(releaseT>=RELEASE_HOLD_S||now||offTrain&&chosen!=='classic'/* CAM-FIX-9: off a train at once */){held=false;heldHard=false;if(chosen!=='classic')returnTo(f.face);emit();}}
   if(f.dt>0){const fd=Math.min(f.dt,.25),a0=acc;acc+=fd;let n=0;while(acc>=STEP){acc-=STEP;n++;step(f,Math.min(1,(n*STEP-a0)/fd));}pvx=f.vx;pvz=f.vz;}
   const al=acc/STEP;
   /* LOOK-UP: the tilt's frame (limits from the last drawn frame's own pitch; a claim snaps it off). FLIGHT: it holds (no return on
      movement, a boost leaves it alone); landing eases it back (the foot rules take over) */
   if(pendV!==null&&(Math.abs(LK.v)<=LOOK.swEps||held||c)){const v=pendV,wr=writing;pendV=null;LK.t=LK.v=LK.w=0;if(target==='classic'&&orbit===0)writing=false;/* from Original: as from its settled camera (live: the 0.9 s switch) */api.setView(v);writing=wr;}/* LOOK-2: the waiting switch, once level */
   if(held||c||target==='side'){LK.t=LK.v=LK.w=0;LK.ret=-1;LK.mv=0;}
   else{if(lkFly&&!flyOn&&LK.t!==0&&LK.ret<0){LK.ret=0;LK.from=LK.t;}const eyeFoot=target==='eye'&&!f.ride;lkRide=!!f.ride;lkPhone=!!f.phone&&env.aspect<1/* LOOK-3: phone portrait */;lookTick(LK,f.dt,{drag:orbitHeld,moving:!flyOn&&Math.max(Math.hypot(f.vx,f.vz),f.jv??0)>TURN.min/* REL-11: f.vx / f.vz are 0 on futbolisland.app (__fi2.velocity is dev-only): Town's speed (jv) */,hold:flyOn?Infinity:eyeFoot?LOOK.eyeHold:LOOK.hold,back:eyeFoot?LOOK.eyeBack:LOOK.back,w:pendV!==null?LOOK.wSwitch:LOOK.w});
    LK.arm+=((dollyK>0||craneK>0||slideK>0?0:1)-LK.arm)*(1-Math.exp(-LOOK.armRate*Math.min(f.dt,.25)));if(LK.arm>.999)LK.arm=1;else if(LK.arm<.001)LK.arm=0;}
   lkFly=flyOn;const settledClassic=target==='classic'&&u>=1&&orbit===0&&LK.v===0&&LK.t===0;
   if(heldHard&&held&&!c&&Ld.ok&&chosen!=='classic'){/* CAM-P0j: the release hold redraws the last drawn pose (the lens stays the last owner's) */
    cam.position.set(env.px+Ld.dx,env.py+Ld.dy,env.pz+Ld.dz);cam.lookAt(env.px+Ld.lx,env.py+Ld.ly,env.pz+Ld.lz);writing=true;freeze=true;near=99;W.x=cam.position.x;W.y=cam.position.y;W.z=cam.position.z;W.qx=cam.quaternion.x;W.qy=cam.quaternion.y;W.qz=cam.quaternion.z;W.qw=cam.quaternion.w;return;}
   freeze=false;
   if(settledClassic||heldHard){if(writing){writing=false;}yaw=Math.atan2(-16,-33);raise=raisePrev=raiseTo=0;if(!(lens.mine&&claims.has('tunnel')))handBackLens(cam);/* OWN-CAM: the tunnel's camera keeps this view's lens (it popped from 66 to 40 deg and back) */
    if(!heldHard&&aimE){/* CAM-FIX-6: settled Original: Town's own pose moved sideways (same orientation), undone in pre() */SH.x=aimE*AIM_RIGHT.x;SH.z=aimE*AIM_RIGHT.z;SH.y=0;cam.position.x+=SH.x;cam.position.z+=SH.z;SH.on=true;}
    /* CLIFF-CAM: ... and off a cliff that stands in the way (the follow pose itself stays Town's: pre() takes all of it back) */
    if(heldHard)cliffS.px=NaN;else{const c=cam.position;D.x=c.x;D.y=c.y;D.z=c.z;D.lx=c.x-16;D.ly=c.y-23;D.lz=c.z-33;if(cliff(D,f)){if(!SH.on)SH.x=SH.z=0;SH.x+=D.x-c.x;SH.y=D.y-c.y;SH.z+=D.z-c.z;SH.on=true;c.set(D.x,D.y,D.z);cam.lookAt(D.lx,D.ly,D.lz);}}
    SH.wx=cam.position.x;SH.wy=cam.position.y;SH.wz=cam.position.z;
    return;}
   // the pose: frozen snapshot -> live target, smootherstep on the fixed clock
   live(target,al,B);
   let lkP0=0;const lkF=smoother(flyK);{const p0=pitchOf(B),[lo,hi]=flyOn?lookLimitsFly(target,p0):lookLimits(target,p0,B.fov,!!f.ride,lkPhone);LK.lo=lo;LK.hi=hi;lkP0=p0;/* LOOK-UP stage A: the lens (orbit views) */if(!(LK.v>0)||lkF>=1){lkUp=0;lkU=0;}
    if(LK.v!==0&&target!=='eye'&&target!=='side'){if(lkF>0){/* flight: the lens orbits round the look point (over the flyer to look down, under it to look up). LOOK-2: Behind you's orbit runs AFTER the wall ladder (stage B): the ladder ran on the orbited lens high over the flyer and stepped (cruise 13.8 deg frames, a dash 154 deg); here S6 = its untilted lens */S6.x=B.x;S6.y=B.y;S6.z=B.z;S6.lx=B.lx;S6.ly=B.ly;S6.lz=B.lz;if(target!=='behind'){lookOrbitAt(S6,env.px,env.py+LOOK.q,env.pz,pitchToward(B,env.px,env.py+LOOK.q,env.pz)+LOOK.flyLens*LK.v);
      const g=ctxOf()?.ground;if(g){const gy=g(S6.x,S6.z)+LOOK.arm.behind.y;if(S6.y<gy){S6.ly+=gy-S6.y;S6.y=gy;}}}}
     if(lkF>=1){B.x=S6.x;B.y=S6.y;B.z=S6.z;B.lx=S6.lx;B.ly=S6.ly;B.lz=S6.lz;}else{if(LK.v>0){const fy0=ctxOf()?.floor?.()??env.py,fl=Math.min(env.py,fy0),y0=B.y;lkU=Math.min(1,LK.v/Math.max(hi,1e-3))*LK.arm;lkC=lookArmOf(target,!!f.ride,lkPhone);lkFl=fl;lookArm(B,env.px,env.pz,lkU,lkC,fl);
      const g=ctxOf()?.ground;if(g){const gy=coneGround(g,B.x,B.z)/* LOOK-3: the ground round the lens (a ramp's / kerb's edge under the lowered lens dropped it 0.8 m in one frame: an 8.4 deg pitch step) */+Math.max(LOOK.arm.behind.y,ARM.ground+.1);if(B.y<gy){B.ly+=gy-B.y;B.y=gy;}}/* Close / Original: no arm floor of their own. LOOK-2: Behind you too: the lens lowered over rising ground behind (the plaza steps) met the ladder's ground rule and the arm pulled in to 0.8 m (the back filled the frame) */
      /* LOOK-3 (LOOK-2's rooftop caveat: on the plaza's roof-finale ramp (60, -22) the lens lowered to the walker's floor + 0.7 m sat behind a
         1.6 m prop box (60, -24: obsTop = the walker's floor + 1.1) and the ladder pulled the arm in to 0.82 m: the back filled the frame):
         the lowered lens is lifted (never above its unlowered height) until the line from the head is clear of every box; up at once,
         down eased (LOOK.clearDown /s) so passing a prop does not bob */
      const cx2=ctxOf();let need=0;if(cx2&&y0>B.y){const P=LKC;P.x=B.x;P.z=B.z;const clear=(y:number)=>{P.y=y;return armFree(env.px,env.py,env.pz,P,cx2)>=LOOK.clearFree;};
       if(!clear(B.y)){let lo=B.y,hi2=y0;if(clear(hi2)){for(let i=0;i<LOOK.clearIt;i++){const m=(lo+hi2)/2;if(clear(m))hi2=m;else lo=m;}need=hi2-B.y;if(need>LOOK.clearMax)need=0;/* a tall box (the nursery's awning / a facade: build 1 lifted the lens 4.4 m and the tilt dropped to 6 deg): the ladder's pull-in as before */}/* not clear even unlowered (a wall right behind): the ladder's pull-in as before */}}
      lkUp=need>=lkUp||f.reduced?need:lkUp+(need-lkUp)*(1-Math.exp(-LOOK.clearDown*f.dt));if(lkUp>1e-4){B.y+=lkUp;B.ly+=lkUp;}}
     else lookOrbit(B,p0+LK.v);
     if(lkF>0){B.x+=(S6.x-B.x)*lkF;B.y+=(S6.y-B.y)*lkF;B.z+=(S6.z-B.z)*lkF;B.lx+=(S6.lx-B.lx)*lkF;B.ly+=(S6.ly-B.ly)*lkF;B.lz+=(S6.lz-B.lz)*lkF;}/* take-off / landing: the foot lens <-> the flight lens with the flight blend */}}}
   /* ONE-ARM (oneArm.ts): Behind you on the ground, on foot and on every ride: one arm, always straight behind the heading; the ladder below stays for flight, Eye level and the switch off */
   const oneOn=!!opt.one&&!!CB&&target==='behind'&&!flyOn;let oneCtx:ArmCtx|undefined;
   if(oneOn){oneCtx=ctxOf();if(oneCtx){const bk=fbm===2;oneS.back=f.ride?ONE.backRide:ONE.back;oneS.asp=env.aspect;oneArm(B,oneS,oneCtx,env.px,env.py,env.pz,lerpHeading(hPrev,h,al),oneCtx.floor?Math.min(env.py,oneCtx.floor()):env.py,f.dt,fw,fwv,arriveT>0||!(Math.hypot(env.px-oneS.px,env.pz-oneS.pz)<=LEGAL.jump+Math.max(Math.hypot(f.vx,f.vz),f.jv??0)*Math.min(f.dt,.25)),bk?backLeft(h,fbTg,fbSg):0,bk?BACK_SOFT.max:0,bk&&pull?fbTg:NaN,f.soft);}}else oneS.on=false;
   const ue=smoother(uPrev+(u-uPrev)*al);
   if(fromSnap&&ue<1&&CB&&!arcSet){arcSet=true;const dh=Math.abs(angWrap(Math.atan2(B.x-env.px,B.z-env.pz)-Math.atan2(snap.dx,snap.dz)));dur=Math.max(dur,1.875*dh/SWITCH_ARC.rate);/* CAM-5 (5): a wide swing takes longer (<= SWITCH_ARC.rate; GROUND-4: at its fastest, 1.875 x the mean: Behind to Close in a turn whipped round 20 deg a frame) */}
   if(fromSnap&&ue<1&&CB&&blendArc(D,snap,B,env.px,env.py,env.pz,ue)){/* CAM-5 (5) */}
   else if(fromSnap&&ue<1){{/* MOBILE-FIX-1 D: round the player (nlerp of the direction, lerp of the length), not a straight line through the head */const ax=snap.dx,ay=snap.dy,az=snap.dz,bx=B.x-env.px,by=B.y-env.py,bz=B.z-env.pz,la=Math.hypot(ax,ay,az),lb=Math.hypot(bx,by,bz);
     if(la>1e-3&&lb>1e-3){const nx=ax/la+(bx/lb-ax/la)*ue,ny=ay/la+(by/lb-ay/la)*ue,nz=az/la+(bz/lb-az/la)*ue,n=Math.hypot(nx,ny,nz),L=la+(lb-la)*ue;if(n>1e-3){D.x=env.px+nx/n*L;D.y=env.py+ny/n*L;D.z=env.pz+nz/n*L;}else{D.x=env.px+ax+(bx-ax)*ue;D.y=env.py+ay+(by-ay)*ue;D.z=env.pz+az+(bz-az)*ue;}}else{D.x=env.px+ax+(bx-ax)*ue;D.y=env.py+ay+(by-ay)*ue;D.z=env.pz+az+(bz-az)*ue;}}
    D.lx=env.px+snap.lx+(B.lx-env.px-snap.lx)*ue;D.ly=env.py+snap.ly+(B.ly-env.py-snap.ly)*ue;D.lz=env.pz+snap.lz+(B.lz-env.pz-snap.lz)*ue;D.fov=snap.fov+(B.fov-snap.fov)*ue;D.far=snap.far+(B.far-snap.far)*ue;}
   else{D.x=B.x;D.y=B.y;D.z=B.z;D.lx=B.lx;D.ly=B.ly;D.lz=B.lz;D.fov=B.fov;D.far=B.far;}
   // the spring arm: pull in at once, let out at ARM.out m/s (fixed clock). CAM-P0i: + the lens rule (LEGAL), the lift, the near plane
   const ctx=ctxOf(),low=target==='behind'||target==='eye'||target==='side',high=!low&&(target==='close'||orbit!==0||LK.v!==0);nearW=lens.near0;
   /* CAM-STATION (owner, Dec 22 2026: walking round the stations "the camera was very glitchy", "happens when turning"): between a station house / shelter
      and a train the ladder's steps (dolly, crane, slide, governor, CAM-6) handed the lens to one another every frame, or left the view where it was
      while the player turned. Phone portrait, on foot, Behind you, within ST_CAM.near m of the railway's own pieces: none of them runs; the lens stays
      behind the player and only its arm changes (stationCam). Everywhere else nothing changes. */
   const stOn=!!ctx&&target==='behind'&&!!CB&&!flyOn&&!f.ride&&!f.reduced&&env.aspect<1&&stationZone(sc,ctx,env.px,env.pz);
   if(oneOn&&ctx){const fy=ctx.floor?Math.min(env.py,ctx.floor()):env.py,ax=env.px,ay=env.py+ARM.pivot,az=env.pz;
    /* the ladder starts afresh behind it */arm=armPrev=1;liftK=0;liftDownT=0;shoulder=false;snapArm=true;dlOn=dlSwing=false;dlCool=0;dollyK=0;dollyP.x=dollyW.x=NaN;dlLook=0;craneK=0;slideK=0;wideA=0;gvOn=false;gvW=0;cwObj=false;armLen=Math.hypot(D.x-ax,D.y-ay,D.z-az);hitRec.src='';hitRec.box=null;
    if(ue<1){const t=armFree(env.px,env.py,env.pz,D,ctx);if(t<1){D.x=ax+(D.x-ax)*t;D.y=ay+(D.y-ay)*t;D.z=az+(D.z-az)*t;}}
    nearW=nearFor(D,{x:D.lx,y:D.ly,z:D.lz},D.fov,env.aspect,ctx,fy);if(oneS.steep>0)nearW=Math.min(nearW,oneS.side?.1:.35);{const dh=Math.hypot(D.x-ax,D.y-ay,D.z-az);if(dh<2.2)nearW=Math.min(nearW,NEARS.reduce((b,n)=>n<=dh-.6?n:b,NEARS[0]));}if(ue>=1&&oneS.near>nearW)nearW=oneS.near;}
   else if(stOn&&ctx){const fy=ctx.floor?Math.min(env.py,ctx.floor()):env.py;stationCam(D,sc,ctx,env.px,env.py,env.pz,fy,f.dt);
    /* the ladder starts afresh behind it */arm=armPrev=1;liftK=0;liftDownT=0;shoulder=false;snapArm=true;dlOn=dlSwing=false;dlCool=0;dollyK=0;dollyP.x=dollyW.x=NaN;dlLook=0;craneK=0;slideK=0;wideA=0;gvOn=false;gvW=0;cwObj=false;armLen=Math.hypot(D.x-env.px,D.y-env.py-ARM.pivot,D.z-env.pz);hitRec.src='';hitRec.box=null;
    cam6Step(D,c6,ctx,env.px,env.py,env.pz,0,fy,f.dt,true,false);
    nearW=nearFor(D,{x:D.lx,y:D.ly,z:D.lz},D.fov,env.aspect,ctx,fy);if(armLen<2.2)nearW=Math.min(nearW,NEARS.reduce((b,n)=>n<=armLen-.6?n:b,NEARS[0]));}
   else if(ctx&&low){const ax=env.px,ay=env.py+ARM.pivot,az=env.pz,fy=ctx.floor?Math.min(env.py,ctx.floor()):env.py;
    const jumped=snapArm||!(Math.hypot(ax-lastP.x,az-lastP.z)<=LEGAL.jump);lastP.x=ax;lastP.z=az;snapArm=false;hitRec.src='';hitRec.box=null;
    if(target==='eye'){shoulder=false;liftK=0;arm=armPrev=1;
     /* CAM-FIX-5 (phone night tour-eye: the lens flat against a wall at spawn, the Arcade, the Kit Shop, a fence at the 11v11 / futsal
        pins): a wall / fence / box within EYE_WALL.look m straight ahead of the lens pulls the lens BACK along the view (behind the head's
        centre by up to EYE_WALL.back m; only into a legal spot: open space behind), eased; the body is hidden while it is back (index.ts
        eyeBack). Then the lens is kept EYE_WALL.off m off every face (slides along it). Not while flying. */
     {let want=0;if(!flyOn){const fx=D.lx-D.x,fz=D.lz-D.z,fl=Math.hypot(fx,fz)||1,ux=fx/fl,uz=fz/fl,L=EYE_WALL.look+EYE.fwd,dw=wallAhead(ctx,ax,D.y,az,ux,uz,L,fy);
       if(dw<L){want=Math.min(EYE_WALL.back+EYE.fwd,L-dw);while(want>.02&&!legalAt(D.x-ux*want,D.y,D.z-uz*want,ctx,EYE_WALL.off,fy))want-=.1;want=Math.max(0,want);}
       eyeShift=jumped||f.reduced?want:eyeShift+(want-eyeShift)*(1-Math.exp(-EYE_WALL.rate*f.dt));D.x-=ux*eyeShift;D.z-=uz*eyeShift;}else eyeShift=0;}
     /* Eye level: the lens is the head; kept EYE_WALL.off off any box face (along the face's normal) and over the ground: never inside */
     pushOff(ctx,ax,az,fy,D,EYE_WALL.off);
     /* CAM-P0j (audit 2, M3 + M4): the CAM-P0i lens floor read the top surface under the LENS (a roof / deck as soon as the lens was over a
        footprint: 6.3 m at the garage entrance, 16 m at Gate C) and the look point's "1.2 m over the ground ahead" took a building's roof for
        ground (26-50 deg up at every door). Now the lens is the head (feet + EYE.up, viewPose) whatever is above or ahead; the pitch follows
        the slope under the feet only (+-12 deg, eased); a wall ahead fills the view as it would for a person (the lens kept wallOff off it) */
     {let want=0;if(ctx.ground){const fx=D.lx-D.x,fz=D.lz-D.z,fl=Math.hypot(fx,fz)||1,g0=ctx.ground(ax,az),gm=ctx.ground(ax+fx/fl*LEGAL.slopeAt/2,az+fz/fl*LEGAL.slopeAt/2),g1=ctx.ground(ax+fx/fl*LEGAL.slopeAt,az+fz/fl*LEGAL.slopeAt),dg=g1-g0;
       /* a slope = an even rise (the half-way sample on the line); a step / kerb / roof edge is not */
       if(Math.abs(dg)<=LEGAL.slopeStep&&Math.abs(dg-2*(gm-g0))<.35&&Math.abs(g0-env.py)<.6)want=Math.max(-LEGAL.slopeMax,Math.min(LEGAL.slopeMax,Math.atan2(dg,LEGAL.slopeAt)));}
      eyeTilt=jumped||f.reduced?want:eyeTilt+(want-eyeTilt)*(1-Math.exp(-LEGAL.slopeRate*f.dt));if(Math.abs(eyeTilt)>1e-4)D.ly+=Math.tan(eyeTilt)*Math.hypot(D.lx-D.x,D.lz-D.z);}}
    else{
     const len=Math.hypot(D.x-ax,D.y-ay,D.z-az);armLen=len;const minL=Math.min(len*.98,f.ride?LEGAL.minRide:LEGAL.minFoot);
     /* REL-9 (9): the architecture-only context (the triggers) and, on a ride, the hold + the look ahead along the travel */
     const old=ctl==='a'/* ?ctl=a: today's scheme bit for bit */,actx=old?ctx:archCtx(ctx),rctx:ArmCtx=old?ctx:f.ride?{...actx,crowns:ctx.crowns/* the lens never INSIDE a crown (armFree: crowns count only there) */}:ctx;
     poseAt(0,ay,ctx,fy);const archL=armFree(env.px,env.py,env.pz,E,actx)*len,archBad=archL<Math.max(minL,CRANE.short);archT=archBad?archT+f.dt:0;
     const rideGo=old||!f.ride||jumped||craneK>.05||Math.abs(liftK)>.05/* started: no toggling */||archL<LEGAL.minRide&&(archT>ARCH.graze||!(Math.max(Math.hypot(f.vx,f.vz),f.jv??0)>ARCH.grazeV))/* a wall right behind (riding into it), not a corner brushed: at once. CAM-5 (1; AUDIT-LIVE-DEC19B: a bike rounding the Cafe Mare corner (-24.5, -31.5) at speed: ONE frame of a 0.6 m cut craned to 7.6 m, -73 deg): moving, after ARCH.graze s */||archT>=ARCH.rideHold&&armFree(env.px+tvx*ARCH.rideAhead,env.py,env.pz+tvz*ARCH.rideAhead,{x:E.x+tvx*ARCH.rideAhead,y:E.y,z:E.z+tvz*ARCH.rideAhead},actx)*len<Math.max(minL,CRANE.short);
     // the lift wanted now: the first of straight, lifted (round the head), under (a crown) whose arm is at least minL
     /* CAM-P0j (M7: the Summit Isle station canopy, the farm stall): under a roof / canopy over the head the lens goes UNDER it first (lower, the
        arm >= minL), before any lift over it */
     const roofOver=!!ctx.roofs&&ctx.roofs.query(ax,az,0).some(o=>!pole(o)&&(o.floor??-50)>ay+.5&&(o.floor??-50)<ay+5&&Math.abs(ax-o.x)<o.w/2&&Math.abs(az-o.z)<o.d/2);
     const order=roofOver?[0,-1,...LEGAL.lifts]:[0,...LEGAL.lifts,-1];
     /* the 55 deg / +6 m cap holds everywhere but against a tall wall or roof edge within 1 m of the head (a facade right behind the walker:
        the Coaches Centre, 21a): there the lift may go on round the head (RAISE.max), as only a real building does */
     /* CAM-P0l (Coral Cay station, Behind 2 of 8: the arm ended at 0.01-0.04 m against the station house, an OBSTACLE box right behind): huts /
        houses among the obstacles (>= 2 m across both ways: obsTop's 2.4 m class) count as a flush face too */
     const flush=([[actx.walls,0],[actx.roofs,0],[actx.obs,1]] as const).some(([g,ob])=>!!g&&g.query(ax,az,LEGAL.flush).some(o=>!pole(o)&&!seeThrough(o)&&(ob?Math.min(o.w,o.d)>=2&&(o.floor??-50)<=ay+.5&&(!flyOn||(o.top??obsTop(o,fy))>ay)/* GROUND-4: in the air a house far below is no wall behind the flyer (the parachute's lens swung round 200 m up) */:(o.top??fy+12)>ay+1)&&Math.hypot(Math.max(0,Math.abs(ax-o.x)-o.w/2),Math.max(0,Math.abs(az-o.z)-o.d/2))<LEGAL.flush));
     const capT=LEGAL.liftE;liftCap=jumped||f.reduced?capT:liftCap+(capT-liftCap)*(1-Math.exp(-LEGAL.upRate*f.dt));capE=capT;capUp=LEGAL.liftUp;/* CAM-P0k: no 75 deg lift at a flush wall any more: the slide below */
     let want=NaN;if(rideGo){for(const r of order){poseAt(r,ay,ctx,fy);if(armFree(env.px,env.py,env.pz,E,actx)*len>=minL){want=r;break;}}}else want=0;
     shoulder=want!==want;if(shoulder)want=0;
     const more=Math.abs(want)>Math.abs(liftK)+1e-4||want*liftK<0;
     if(jumped||f.reduced){liftK=want;liftDownT=0;}
     else if(more){liftK+=(want-liftK)*(1-Math.exp(-LEGAL.upRate*f.dt));liftDownT=0;if(Math.abs(want-liftK)<.01)liftK=want;}
     else if(want!==liftK){liftDownT+=f.dt;if(liftDownT>=LEGAL.downHold){liftK+=(want-liftK)*(1-Math.exp(-LEGAL.downRate*f.dt));if(Math.abs(want-liftK)<.01)liftK=want;}}
     capE=Math.max(liftCap,Math.min(capE,LEGAL.liftE));poseAt(liftK,ay,ctx,fy);if(f.ride&&!old)armFree(env.px,env.py,env.pz,E,ctx,hitRec)/* debug: what WOULD have cut it */;const freeAr=f.ride&&!old?armFree(env.px,env.py,env.pz,E,actx):1;let free=armFree(env.px,env.py,env.pz,E,rctx,f.ride&&!old?undefined:hitRec);if(f.ride&&!old&&freeAr<1-1e-6&&archT>0&&archT<=ARCH.graze&&!jumped&&Math.max(Math.hypot(f.vx,f.vz),f.jv??0)>ARCH.grazeV&&legalAt(E.x,E.y,E.z,ctx,.2,fy,true)){free=1;/* CAM-5 (1): a corner brushed at speed: the arm kept (the lens legal) */}
     else if(f.ride&&!old){if(free<freeAr-1e-6){crownT+=f.dt;if(crownT<ARCH.crownHold&&!jumped)free=freeAr;/* a crown passed on a ride: nothing (the lens may brush the leaves for < 0.3 s) */}else crownT=0;}
     /* CAM-FIX-7 (4, 5): a single prop (a box no more than SHIFT_MAX m across) or a post between the lens and the walker: the smallest sideways
        shift (SHIFT.steps, the side in use first) whose head + chest lines are clear, before the arm pulls in; nothing clears: as before */
     if(target==='behind'&&!flyOn&&!f.ride){const hh=lerpHeading(hPrev,h,al),rx=Math.cos(hh),rz=-Math.sin(hh);
      const clear=(o:number)=>{S4.x=E.x+rx*o;S4.y=E.y;S4.z=E.z+rz*o;return armFree(env.px,env.py,env.pz,S4,ctx)>=.999&&armFree(env.px,env.py-.6,env.pz,S4,ctx)>=.999&&!postHit(S4,env.px,env.py,env.pz,ctx,fy)&&sightClear(S4,env.px,env.py,env.pz,ctx,fy)&&legalAt(S4.x,S4.y,S4.z,ctx,.2,fy,true);};
      const hb=hitRec.box as Box|null/* set by armFree (TS keeps the null of the reset above) */,small=free<1&&!!hb&&Math.max(hb.w,hb.d)<=SHIFT_MAX&&Math.hypot(Math.max(0,Math.abs(ax-hb.x)-hb.w/2),Math.max(0,Math.abs(az-hb.z)-hb.d/2))>=1/* between, not AT the walker (a board 0.3 m off: no shift clears it) */,post=free>=1&&postHit(E,env.px,env.py,env.pz,ctx,fy);let tgt=0;
      if(small||post){for(const st of SHIFT.steps){for(const sd of shiftSd?[shiftSd,-shiftSd]:[1,-1])if(clear(st*sd)){tgt=st*sd;break;}if(tgt)break;}}
      if(tgt){shiftT=0;shiftSd=Math.sign(tgt);}else if(shiftE!==0){shiftT+=f.dt;if(shiftT<SHIFT.hold&&clear(shiftE))tgt=shiftE;}
      shiftE=jumped||f.reduced?tgt:shiftE+(tgt-shiftE)*(1-Math.exp(-SHIFT.rate*f.dt));if(tgt===0&&Math.abs(shiftE)<.01){shiftE=0;shiftSd=0;}
      if(shiftE){E.x+=rx*shiftE;E.z+=rz*shiftE;hitRec.src='';hitRec.box=null;free=armFree(env.px,env.py,env.pz,E,ctx,hitRec);}}
     else{shiftE=0;shiftSd=0;}
     /* the eased lift still too short (a wall swung into): take the wanted one at once, as the arm pulls in at once */
     if(free*len<minL&&!shoulder&&liftK!==want){liftK=want;liftDownT=0;poseAt(liftK,ay,ctx,fy);hitRec.src='';hitRec.box=null;free=armFree(env.px,env.py,env.pz,E,rctx,hitRec);}
     const freeA=old?free:f.ride?freeAr:armFree(env.px,env.py,env.pz,E,actx)/* REL-9 (9): the arm architecture alone leaves (the dolly / crane triggers) */;/* GROUND-4: coming down over a slope the ground cut 2.4 m off the arm in one frame: in the air it comes in at FLY_IN m/s, the lens kept over the ground meanwhile */const soft=flyOn&&!jumped&&!f.reduced&&hitRec.src==='ground'&&!!ctx.ground?Math.max(free,Math.min(arm,armLast)-FLY_IN*f.dt/len):free;if(soft<arm||jumped)arm=armPrev=soft;const k=armLast=Math.min(armPrev+(arm-armPrev)*al,soft);
     D.x=ax+(E.x-ax)*k;D.y=ay+(E.y-ay)*k;D.z=az+(E.z-az)*k;if(k>free+1e-6)D.y=Math.max(D.y,ctx.ground!(D.x,D.z)+LEGAL.ground);
     /* nothing reaches minL (a closet, a narrow stair): over the shoulder, the walker drawn (never the inside of the body) */
     if(shoulder&&k*len<minL){const hh=lerpHeading(hPrev,h,al),sx=Math.sin(hh),sz=Math.cos(hh),S=LEGAL.shoulder;let bf=-1,bs=1;
      for(const sd of [1,-1]){S2.x=ax-sx*S.back+sz*S.side*sd;S2.y=ay+S.up;S2.z=az-sz*S.back-sx*S.side*sd;const fr=armFree(env.px,env.py,env.pz,S2,ctx);if(fr>bf){bf=fr;bs=sd;}}
      const sl=Math.hypot(S.back,S.side,S.up);if(bf*sl>k*len){S2.x=ax-sx*S.back+sz*S.side*bs;S2.y=ay+S.up;S2.z=az-sz*S.back-sx*S.side*bs;D.x=ax+(S2.x-ax)*bf;D.y=ay+(S2.y-ay)*bf;D.z=az+(S2.z-az)*bf;}}
     if(ctx.ground){const g=ctx.ground(D.x,D.z)+ARM.ground;if(D.y<g)D.y=g;}
     /* CAM-FIX-7 (1, 3): the DOLLY (see DOLLY): the arm came out short. CAM-FIX-8: tried BEFORE the crane (the crane = top-down, the last resort) */
     let dollyWant=false;{const dh0=Math.hypot(D.x-ax,D.y-ay,D.z-az),headIn=!!ctx.walls&&ctx.walls.query(ax,az,0).some(o=>!pole(o)&&!seeThrough(o)&&Math.abs(ax-o.x)<o.w/2&&Math.abs(az-o.z)<o.d/2&&ay>(o.floor??-50)&&ay<(o.top??99)&&!legalAt(D.x,D.y,D.z,ctx));
      /* CAM-FIX-9 (AUDIT-R3 C1: the Rua alley re-framed every 1.2 s to a different spot; walking away from the awning alley / the museum wing
         snapped 95 deg in 0.2 s / overshot 78 deg; the wall view held while the player walked off in a new direction): the dolly's solution is
         STICKY (DOLLY9). Kept (the same spot relative to the walker) while valid; re-picked at once when the lens would be illegal, after
         DOLLY9.bad s with the walker hidden, or (walking) for a spot DOLLY9.margin better for DOLLY9.better s / one behind the new travel while
         the one in use is in front of it; the same side first, never the other side within DOLLY9.side s. The lens moves between spots ROUND
         the walker (the side whose arc is clear; a bearing spring, critically damped, <= DOLLY9.rate rad/s; distance + height eased); no clear
         arc = a cut. While it holds, the view's heading is the drawn one (no unseen steer) and a held stick keeps its meaning (the walker goes
         straight while the lens moves). The hand-over back to the plain arm is the same eased swing, ONE, started only after that arm (behind
         the travel when walking DOLLY9.walk s, else behind the view; never while steering in place) and the way round to it have been clear
         DOLLY9.clear s; the view's heading takes that heading then (no swing past it). */
      /* CAM-FIX-10 (a): what cut the arm: a small box / a crown is a thin obstacle (the shift + the pull-in, never the sticky spot) */
      const hbx=hitRec.box as Box|null,smallHit=(hitRec.src==='crown'||(hitRec.src==='walls'||hitRec.src==='obs')&&!!hbx&&Math.max(hbx.w,hbx.d)<=SHIFT_MAX&&(hbx as {name?:string}).name!=='train-car'/* a car is cut in slices: a car */&&Math.hypot(Math.max(0,Math.abs(ax-hbx.x)-hbx.w/2),Math.max(0,Math.abs(az-hbx.z)-hbx.d/2))>=1/* between, not AT the walker (a shelter's end wall right behind = a wall, as the SHIFT rule) */);
      const dhA=old?dh0:Math.max(dh0,freeA*len),plainBad=dhA<DOLLY.need||flush&&Math.atan2(D.y-ay,Math.hypot(D.x-ax,D.z-az))>SLIDE.steep/* lifted steep round the head at a wall (the slide's case) */||headIn/* CAM-FIX-8: the head inside a solid block (a teleport / respawn): the arm forgives the block and put the lens inside it (the museum's BLANK screen) */||!sightClear(D,env.px,env.py,env.pz,actx,fy)/* a box at the walker the arm forgives (its head in the box's margin) hides them from the lens */;
      const can=!flyOn&&!f.ride&&target==='behind'&&len>=CRANE.short,spd=Math.hypot(tvx,tvz);walkT=spd>TURN.min?walkT+f.dt:0;dlSideT+=f.dt;dlCool+=f.dt;
      const walking=walkT>=DOLLY9.walk,ht=Math.atan2(tvx,tvz);
      if(!can||f.reduced&&!plainBad){dlOn=false;dlSwing=false;}
      /* CAM-FIX-10: steering (the view turning) into a wall: the dolly takes over while the arm is only starting to pull in (a spot no nearer than it), not after it went short (the Rua turn: 6.2 -> 4.6 -> 7 m) */
      const steering=ctl==='a'?inOn&&inAng!==0&&Math.abs(inAng)<BACK_CONE:Math.abs(fw)>.05&&fbm!==1&&fbm!==2/* FEEL-1: turning = the yaw rate */,steerIn=steering&&!flush&&!headIn,early=!plainBad&&steerIn&&dh0<len*DOLLY10.early;
      if(can&&(dlOn||!(CB&&steering)/* REL-6: a2 / c turning: never a held side spot (the view turns with the player; the plain arm pulls in) */&&craneK<.5&&(plainBad||early)&&(dlCool>=DOLLY9.clear||dh0<LEGAL.minFoot||jumped))){
       /* the obstacle the walker stands on / in (a roof's own building block, taken as 2.4 m over the floor) is no wall for the spot */
       const og=ctx.obs,dctx:ArmCtx=og?{...ctx,obs:{query:(x,z,r)=>og.query(x,z,r).filter(o=>!(Math.abs(ax-o.x)<o.w/2&&Math.abs(az-o.z)<o.d/2))}}:ctx;
       const wg=ctx.walls,inB=(o:Box)=>Math.abs(ax-o.x)<o.w/2&&Math.abs(az-o.z)<o.d/2&&ay>(o.floor??-50)&&ay<(o.top??99),rg=ctx.roofs,atHead=(o:Box)=>!(o as {awn?:boolean}).awn/* CTL-2 (1): an awning over the head hides the walker from every spot over it */&&Math.abs(ax-o.x)<o.w/2+.8&&Math.abs(az-o.z)<o.d/2+.8&&(o.floor??-50)<ay+.5&&(o.top??99)>ay-.3,
        sctx:ArmCtx=wg&&wg.query(ax,az,0).some(inB)||rg&&rg.query(ax,az,.8).some(atHead)?{...dctx,walls:wg&&{query:(x,z,r)=>wg.query(x,z,r).filter(o=>!inB(o))},roofs:rg&&{query:(x,z,r)=>rg.query(x,z,r).filter(o=>!atHead(o))}}:dctx;/* CAM-FIX-8 (the audit's museum blank: the head 0.6 m INSIDE the museum block, a test teleport): the box the head is in does not block the lines; nor a canopy / awning slat AT the head (within 0.8 m, 0.3 under .. 0.5 over the pivot: the arm forgives it, the chest line did not: the crane went straight up) */
       /* 0 = a valid spot; 1 = the walker hidden from it (sight); 2 = illegal (inside / at a box, or the head cannot reach it) */
       const why=(x:number,y:number,z:number,ox=0,oz=0,strict=false)=>{S4.x=ax+ox+x;S4.y=ay+y;S4.z=az+oz+z;if(!strict)pushOff(dctx,ax+ox,az+oz,fy,S4,LEGAL.wallOff,DOLLY9.slide,false);/* the spot in use slides along a face it moves into (as the drawn lens does), up to DOLLY9.slide m deep */if(!legalAt(S4.x,S4.y,S4.z,dctx,0,fy,true))return 2;const fh=armFree(env.px+ox,env.py,env.pz+oz,S4,sctx);if(strict&&fh<DOLLY9.hard)return 2;/* in a box / its line well into one: at once; within the pad / margin, or the walker hidden: after DOLLY9.bad s */
        if(strict&&(fh<.98||!legalAt(ax+ox+x,ay+y,az+oz+z,dctx,DOLLY.pad,fy,true)||armFree(env.px+ox,env.py-.6,env.pz+oz,S4,sctx)<.98))return 1;/* a new spot: clear of every pad / margin; the spot in use may graze one */
        return fh>=DOLLY9.hard&&sightClear(S4,env.px+ox,env.py,env.pz+oz,sctx,fy)&&armFree(env.px+ox,env.py-.6,env.pz+oz,S4,sctx)>=DOLLY9.hard?0:1;};/* the spot in use: its line through a corner = hidden (DOLLY9.bad s), not illegal */
       const lox=spd>TURN.min?tvx*DOLLY9.look:0,loz=spd>TURN.min?tvz*DOLLY9.look:0;/* walking: a spot must stay legal DOLLY9.look s on (it moves with the walker) */
       const ok=(x:number,y:number,z:number)=>why(x,y,z,0,0,true)===0&&(!lox&&!loz||why(x,y,z,lox,loz)!==2);
       /* the side of the walker a spot is on, against the heading the dolly started with (stable while the walker turns): -1 / +1, 0 near straight behind / in front */
       const sideOf=(x:number,z:number)=>{const fx=-Math.sin(dlRef),fz=-Math.cos(dlRef),a=Math.atan2(fx*z-fz*x,fx*x+fz*z);return Math.abs(a)<DOLLY9.mid||Math.abs(a)>Math.PI-DOLLY9.mid?0:Math.sign(a);};
       const hr=walking&&!inOn?ht:lerpHeading(hPrev,h,al)/* CAM-FIX-10: with a stick the walker moves against h (player-relative): behind h; carried / pushed: behind the travel */,bx=-Math.sin(hr),bz=-Math.cos(hr);
       const score=(x:number,y:number,z:number)=>{const q=Math.hypot(x,z)||1;return q+DOLLY.back*(x*bx+z*bz)/q+(y>1?.2-.4*(y-1)/* CAM-FIX-8: the raised spots (over a low canopy / hedge / car) only when the normal heights are blocked */:.2*y);};
       const search=(dh:number,round=false,nearB=NaN,nk:number=DOLLY9.nearK,cone=false):{sc:number;x:number;y:number;z:number;side:number}|null=>{/* nearB: prefer spots near that bearing (the entry: the least turn round the walker) *//* round: only spots with a clear way round from the lens now */const dirs:[number,number][]=[];for(const t of DOLLY.turns){const c=Math.cos(t),sn=Math.sin(t);dirs.push([bx*c-bz*sn,bx*sn+bz*c]);}
        /* CAM-FIX-10: h is no longer the drawn heading while the dolly holds: the spots round the lens in use are candidates too (a passing train: the next valid spot is near the one in use) */
        if(dlOn){const cx=Math.sin(dlB),cz=Math.cos(dlB);for(const t of [0,.5,-.5,1,-1]){const c=Math.cos(t),sn=Math.sin(t);dirs.push([cx*c-cz*sn,cx*sn+cz*c]);}}
        const ca=ctx.axis?.(ax,az);if(ca)dirs.push([ca.x,ca.z],[-ca.x,-ca.z]);let wx=false,wz=false;
        for(const g of [ctx.walls,ctx.roofs])if(g)for(const o of g.query(ax,az,DOLLY.axisR)){if(pole(o))continue;if(o.w>=DOLLY.axisMin&&o.w>=o.d*1.5)wx=true;else if(o.d>=DOLLY.axisMin&&o.d>=o.w*1.5)wz=true;}
        if(wx)dirs.push([1,0],[-1,0]);if(wz)dirs.push([0,1],[0,-1]);
        if(cone){const cc=Math.cos(DOLLY10.walkCone);for(let i=dirs.length-1;i>=0;i--)if(dirs[i][0]*bx+dirs[i][1]*bz<cc)dirs.splice(i,1);}/* CAM-FIX-10 (e) */
        const lockSide=dlOn&&dlSide!==0&&dlSideT<DOLLY9.side;let best=-Infinity,bq=0,bs=0;const bw=[0,0,0];
        for(const pass of lockSide?[1,0]:[0]){for(const [dx,dz] of dirs){let hit=false;if(pass&&sideOf(dx,dz)===-dlSide)continue;for(let q=DOLLY.far;q>=DOLLY.near-1e-6&&!hit;q-=DOLLY.step)for(const u of DOLLY.ups){if(!ok(dx*q,u,dz*q)||round&&arc(Math.atan2(dx,dz),q,u)[1]>1)continue;
          const sc=score(dx*q,u,dz*q)+(dlSide&&sideOf(dx,dz)===dlSide?DOLLY9.same:0)+(nearB===nearB?nk*Math.cos(angWrap(Math.atan2(dx,dz)-nearB)):0);if(sc>best){best=sc;bq=q;bs=sideOf(dx,dz);bw[0]=dx*q;bw[1]=u;bw[2]=dz*q;}hit=true;break;}}if(best>-Infinity)break;}
        return bq>(dh<DOLLY.need?dh+.5:DOLLY.near-1e-6)?{sc:best,x:bw[0],y:bw[1],z:bw[2],side:bs}:null;};
       /* the way round from the lens now to (b, r, y): the side whose arc (8 steps at the nearer distance) is clear; [direction, blocked steps] */
       const arc=(b:number,r:number,y:number):[number,number]=>{const sh=angWrap(b-dlB);if(Math.abs(sh)<=.35)return [0,0];const rr=Math.max(2.5,Math.min(dlR,r)),yy=(dlY+y)/2;let bd=0,bn=99;
        for(const sg of Math.abs(sh)>2.1?[Math.sign(sh),-Math.sign(sh)]:[Math.sign(sh)]){const span=sg===Math.sign(sh)?Math.abs(sh):2*Math.PI-Math.abs(sh);let c=0;for(let i=1;i<8;i++){const bb=dlB+sg*span*i/8;S5.x=ax+Math.sin(bb)*rr;S5.y=ay+yy;S5.z=az+Math.cos(bb)*rr;if(armFree(env.px,env.py,env.pz,S5,sctx)<.9)c++;}if(c<bn){bn=c;bd=sg;}}
        return [bd,bn];};
       const polar=(x:number,y:number,z:number)=>{dlB=Math.atan2(x,z);dlR=Math.hypot(x,z);dlY=y;dlW=0;dlDir=0;};
       const take=(r:{x:number;y:number;z:number;side:number},urgent=true)=>{const [d,n]=arc(Math.atan2(r.x,r.z),Math.hypot(r.x,r.z),r.y);if(n>1&&!urgent)return false;/* not urgent: only a spot with a clear way round (else the one in use stays a little longer) */dollyW.x=r.x;dollyW.y=r.y;dollyW.z=r.z;if(r.side&&dlSide&&r.side!==dlSide)dlSideT=0;if(r.side)dlSide=r.side;dlBad=dlBetter=0;
        if(n>1)polar(r.x,r.y,r.z);/* no clear way round: a cut (never through a wall to the head) */else{dlDir=d;dlW=0;}return true;};
       if(!dlOn){/* enter: from the lens last drawn (not this frame's pulled-in arm), round the walker to the spot (the nearest way: a walker stepping round a corner kept the view's side, no 100 deg cut) */const nb=Ld.ok&&!jumped?Math.atan2(Ld.dx,Ld.dz):NaN,r0=walking||smallHit?search(dh0,false,nb,DOLLY9.nearK,true)??(walking?null:search(dh0,false,nb)):search(dh0,false,nb),r=r0&&early&&Math.hypot(r0.x,r0.y,r0.z)<dh0+.3?null:r0;/* CAM-FIX-10 (a, e): walking / a small obstacle = a spot near behind (walking: else none, the arm pulls in as live) */
        if(r){dlOn=true;dlSwing=false;dlLook=0;dlHo=0;dlSide=0;dlRef=hr;dollyS=DOLLY.every;
         if(Ld.ok&&!jumped&&Math.hypot(Ld.dx,Ld.dz)>Math.hypot(D.x-ax,D.z-az))polar(Ld.dx,Ld.dy-ARM.pivot,Ld.dz);else polar(D.x-ax,D.y-ay,D.z-az);
         S5.x=ax+Math.sin(dlB)*dlR;S5.y=ay+dlY;S5.z=az+Math.cos(dlB)*dlR;if(jumped||armFree(env.px,env.py,env.pz,S5,sctx)*Math.hypot(dlR,dlY)<LEGAL.minFoot)polar(r.x,r.y,r.z);/* a start the head cannot see (inside a block now): the spot at once */
         {dlTk=1;take(r);}/* CAM-FIX-10: the walker keeps going straight while the lens moves: the stick is read against h (desired, below), not the drawn lens */}}
       else if(jumped){/* REL-4B (jump scan: after a teleport / map travel from a dolly spot the view kept that bearing at the open plaza, standing, whatever the arrival heading): a jump to a spot where the plain arm is fine lets the dolly go (the view takes the arrival heading); only a bad arrival re-searches */const r=plainBad?search(dh0):null;if(r){polar(r.x,r.y,r.z);{dlTk=2;take(r);}dlSwing=false;dlLook=0;}else{dlOn=false;dlSwing=false;}}
       else if(!dlSwing){
        /* the hand-over: the plain arm behind the travel (walking) / behind the view (standing, not steering in place) + a clear way round to it, for DOLLY9.clear s */
        /* CAM-FIX-10 (AUDIT-R4: reset view left the held side view on): Reset view = the control heading takes the facing at once; the
           hand-over below then swings behind it at once when that arm is clear, else the dolly re-picks the valid spot nearest behind */
        if(resetH){h=hPrev=lastFace;resetH=false;dlReset=true;}
        /* CAM-FIX-10 (AUDIT-R4 "for your ruling" 1: standing, the held side view never let go: one picture for all headings, the stadium plaza):
           the hand-over is checked standing too, behind the control heading h (the travel once walking): the sticky spot is ONLY for an arm
           that is blocked right now */
        const hoH=walking&&!inOn?ht:h;let armOk=false,ad=0;
        {viewPose('behind',env,hoH,S5);const L5=Math.hypot(S5.x-ax,S5.y-ay,S5.z-az);const af=armFree(env.px,env.py,env.pz,S5,ctx)*L5>=Math.min(L5*DOLLY9.full,DOLLY.need+1),sc=af&&sightClear(S5,env.px,env.py,env.pz,ctx,fy);armOk=sc&&!headIn;hoWhy=!af?1:!sc?2:headIn?3:0;
         if(armOk&&walking){/* still clear a step on (the walker past a corner: the arm behind went into it mid-swing) */const ux=Math.sin(ht)*DOLLY9.ahead,uz=Math.cos(ht)*DOLLY9.ahead;S4.x=S5.x+ux;S4.y=S5.y;S4.z=S5.z+uz;armOk=armFree(env.px+ux,env.py,env.pz+uz,S4,ctx)*L5>=DOLLY.need;if(!armOk)hoWhy=4;}
         if(armOk){const [d,n]=arc(Math.atan2(S5.x-ax,S5.z-az),Math.hypot(S5.x-ax,S5.z-az),S5.y-ay);armOk=n<=1;ad=d;if(!armOk)hoWhy=5;
          if(!armOk&&dlReset){/* reset with no clear way round: a cut to the plain arm (never through a wall) */dlReset=false;dlOn=false;dlSwing=false;dlCool=0;}}}
        dlHo=armOk?dlHo+f.dt:0;
        /* REL-6 (field: the view turned 25 deg while the player turned 1287; walk-away held 1.9-2.2 s): in a2 / c the held spot lets go at once
           (one eased swing behind h) when the player turns, or walks with the spot > REL6_FREE rad off behind the travel */
        const forceGo=!!CB&&!dlSwing&&(steering||(walking||walkT>=REL7_BACK.walk/* REL-7 (f): the held side spot waited DOLLY9.walk (0.5 s) + the ramp: 1.1 s before the swing */)&&Math.abs(angWrap(dlB-Math.atan2(-Math.sin(ht),-Math.cos(ht))))>REL6_FREE);
        if(dlHo>=(steering?DOLLY10.steerClear:DOLLY9.clear)||dlReset&&armOk||forceGo){dlFast=forceGo&&!steering/* CTL-2 (2) */;dlSwing=true;dlSwT=0;dlHo=0;dlW=0;dlDir=ad;h=hPrev=hoH;resetH=false;dlSkip=true;dlReset=false;liftK=0;liftDownT=0;/* CAM-FIX-10: the lift eased up behind the held (blocked) control heading is not the new arm's *//* CAM-FIX-10: steering goes on through the swing (its target is the arm behind h) */}
        else if(dlOn&&dlReset){/* reset, the arm behind the facing blocked: the valid spot nearest behind it */dlReset=false;const r=search(dh0,false,Math.atan2(-Math.sin(h),-Math.cos(h)),DOLLY10.resetK);if(r){dlTk=6;take(r);}}
        else if(dlOn){const w=why(dollyW.x,dollyW.y,dollyW.z),soon=w!==2&&(lox||loz)&&why(dollyW.x,dollyW.y,dollyW.z,lox,loz)===2;/* walking: illegal DOLLY9.look s on: re-pick now, while the move round can still be eased */dlWhy=soon?3+w:w;dlBadT=dlBad;dlBad=w===0?0:dlBad+f.dt;dollyS-=f.dt;let r:ReturnType<typeof search>=null;
         const badT=ctx.axis?.(ax,az)||!!ctx.walls?.query(ax,az,DOLLY.far+1).some(o=>(o as {name?:string}).name==='train-car')?0:DOLLY9.bad;/* a train within reach moves: hidden behind a car = re-pick at once */
         if(w===2||dlHo<=0&&(soon&&dollyS<=0||dlBad>=badT&&w===1)/* the plain arm is about to take over: no re-pick in the meantime */){if(soon)dollyS=DOLLY.every;r=search(dh0,true)??(w===2?search(dh0):null);if(r&&w!==2&&dlBad<badT&&Math.hypot(r.x,r.z)<Math.hypot(dollyW.x,dollyW.z)-.5)r=null;/* ahead of time: never in closer (an in-and-out); it waits */if(r){dlTk=3;take(r,w===2);}else if(w===2){dlSwing=true;dlFast=false;dlSkip=false;dlDir=0;}}
         else if(steering&&dollyS<=0){/* CAM-FIX-10 (c): the view turning while the dolly holds: every DOLLY.every s the valid spot nearest behind the control heading, reached round a clear arc (never a cut), when it is nearer behind than the one in use */
          dollyS=DOLLY.every;const hb=Math.atan2(-Math.sin(h),-Math.cos(h)),off=(x:number,z:number)=>Math.abs(angWrap(Math.atan2(x,z)-hb));r=search(dh0,true,hb,DOLLY10.resetK);if(r&&off(r.x,r.z)<off(dollyW.x,dollyW.z)-.35&&Math.hypot(r.x,r.z)>=Math.hypot(dollyW.x,dollyW.z)-.5){dlPrev.x=dollyW.x;dlPrev.y=dollyW.y;dlPrev.z=dollyW.z;if(take(r,false))dlTk=7;}}
         else if(walking&&dollyS<=0){dollyS=DOLLY.every;r=search(dh0);
          if(r){const cs=w===0?score(dollyW.x,dollyW.y,dollyW.z):-Infinity,rb=(x:number,z:number)=>Math.abs(angWrap(Math.atan2(x,z)-Math.atan2(bx,bz)));
           /* item 3: the spot in use is in front of the new travel and one behind it is valid: come round now */
           if(rb(dollyW.x,dollyW.z)>DOLLY9.front&&rb(r.x,r.z)<DOLLY9.behind){dlTk=4;take(r);}
           else{dlBetter=r.sc>cs+DOLLY9.margin?dlBetter+DOLLY.every:0;if(dlBetter>=DOLLY9.better){dlTk=5;take(r);}}}}
         else if(!walking)dlBetter=0;
         }}
       if(dlOn)dollyWant=true;}
      else if(!can){dlOn=false;dlSwing=false;}
      if(dlOn){/* the lens round the walker: bearing (critically damped, rate-capped: no overshoot; the chosen way round), distance + height eased */
       let tb:number,tr:number,ty:number;if(dlSwing){dlSwT+=f.dt;tb=Math.atan2(D.x-ax,D.z-az);tr=Math.hypot(D.x-ax,D.z-az);ty=D.y-ay;if(dlSwT<DOLLY9.swMax&&!dlFast/* CTL-2 (2): walking away the arm comes in with the target (it only lengthens on) */)tr=Math.max(tr,dlR);/* never in during the swing (the arm lets out behind it: an in-and-out); a real block pulls the drawn lens in */}else{tb=Math.atan2(dollyW.x,dollyW.z);tr=Math.hypot(dollyW.x,dollyW.z);ty=dollyW.y;}
       const skip=dlSkip;dlSkip=false;/* the swing's first frame: this frame's arm is still the old heading's */
       if(f.reduced){dlB=tb;dlR=tr;dlY=ty;dlW=0;}else if(skip){}else{const n=Math.max(1,Math.ceil(f.dt/STEP-1e-6)),dt=f.dt/n,w0=dlSwing&&dlFast?CTL2_CATCH.w:DOLLY9.w,wr=dlSwing&&dlFast?CTL2_CATCH.rate:DOLLY9.rate;
        for(let i=0;i<n;i++){let d=angWrap(dlB-tb);if(dlDir&&d*dlDir>0&&Math.abs(d)>.02)d-=dlDir*2*Math.PI;/* the long way round (its side is the clear one) */else if(Math.abs(d)<.35)dlDir=0;
         if(Math.abs(d)<1e-4&&Math.abs(dlW)<1e-3){dlB=tb;dlW=0;break;}dlW+=(-w0*w0*d-2*DOLLY9.damp*w0*dlW)*dt;/* a touch over critical: no overshoot from the stepped clock */if(dlW>wr)dlW=wr;else if(dlW< -wr)dlW=-wr;
         const nd=d+dlW*dt;if(nd*d<0){dlB=tb;dlW=0;}else dlB=angWrap(dlB+dlW*dt);}
        const k=1-Math.exp(-DOLLY9.dist*f.dt);dlR+=(tr-dlR)*k;dlY+=(ty-dlY)*k;
        /* the eased lens would be pulled in hard (its line through a corner): a cut to the target (never a close-up on the way) */S5.x=ax+Math.sin(dlB)*dlR;S5.y=ay+dlY;S5.z=az+Math.cos(dlB)*dlR;if(!dlSwing&&armFree(env.px,env.py,env.pz,S5,ctx)<DOLLY9.cut){if(dlTk===7){/* CAM-FIX-10: a turn-follow move whose way round got cut: given up (back to the spot it left), never a cut */dollyW.x=dlPrev.x;dollyW.y=dlPrev.y;dollyW.z=dlPrev.z;dlTk=8;dlW=0;dlDir=0;}else{dlB=tb;dlR=tr;dlY=ty;dlW=0;dlDir=0;}}}
       if(dlSwing&&!dlSkip&&Math.hypot(D.x-ax,D.y-ay,D.z-az)<(dlFast?CTL2_CATCH.arm:DOLLY.need)){/* the arm went short mid-swing: back to the held spot (no swing into a wall) */dlSwing=false;dlBad=0;dlDir=0;dlLook=0;}
       if(dlSwing&&!skip){const rest=Math.abs(angWrap(dlB-tb));dlLook=Math.max(dlLook,1-Math.min(1,rest/.6));if(rest<.02&&Math.hypot(D.x-ax,D.z-az)>=dlR-.15&&Math.abs(dlY-ty)<.15){dlOn=false;dlSwing=false;dlCool=0;}}}
      dollyK=dlOn?1:0;if(!dlOn){dollyP.x=NaN;dollyW.x=NaN;dlLook=0;}else{arm=armPrev=1;/* the plain arm under the dolly is not drawn: no let-out lag at the hand-over *//* CAM-FIX-10: h is NOT the drawn heading while the dolly holds (CAM-FIX-9 made it so: a turn on the spot then walked the player to screen-right instead of turning them, AUDIT-R4): h is the control heading, it turns at the designed rate and the hand-over swings behind it once the arm there is clear */}}
     /* CAM-P0k (audit 1's Coaches Centre + the stations: pitch -43..-65 deg / the walker lost with arm 0.04 against a wall right behind):
        a wall right behind and an arm that came out short or steep: the lens SLIDES to an over-the-shoulder spot BESIDE the walker along
        the wall (the side with more room), >= SLIDE.min m off, looking at the chest ahead (pitch within SLIDE.pitch); eased in and out,
        the spot itself eased (no pop turning in place) */
     /* CAM-FIX-5 (CAM-AUDIT-3B fault 1, NO-GO: next to any wall / in an alley / on a stair the arm came out short and the slide put the lens
        1.3 m beside the head: the player filled a third to half of the screen, all the way along a wall): the CRANE. When the straight arm
        is shorter than CRANE.short, the lens keeps the view's yaw and goes UP over the room there is behind the walker (b: free at head
        height, up to CRANE.back) until it is CRANE.dist from the head (so the player stays small: <= ~22 % of the screen), looking down at a
        point CRANE.ahead m in front of the walker. Only where the column over that spot is clear (a roof / canopy / umbrella over it: the
        old slide). Eased in (target and weight), held CRANE.hold s before it lets go: walking along a wall the spot moves with the walker
        and the view stays steady. */
     let craneWant=false;{const dh0=Math.hypot(D.x-ax,D.y-ay,D.z-az);
      const el0=Math.atan2(D.y-ay,Math.hypot(D.x-ax,D.z-az));
      const dhA=old?dh0:Math.max(dh0,freeA*len);
      if(!flyOn&&rideGo&&!dollyWant&&dollyK<.5&&len>=CRANE.short&&(dhA<DOLLY.need/* CAM-FIX-8: a 4-4.5 m arm stays (the wide lens keeps the walker small); the crane is the last resort */&&freeA*len<CRANE.short||flush&&el0>SLIDE.steep)){/* the wanted arm is long but blocked */const hh=lerpHeading(hPrev,h,al),sx=Math.sin(hh),sz=Math.cos(hh);let b=0,bx=ax,bz=az;
       /* the farthest spot straight back (up to CRANE.back) once pushed CRANE.pad off the faces: along a wall it slides along it (a view turned
          into the wall keeps a long, low arm beside the wall); a wall square behind leaves it at the walker (the lens goes straight up) */
       for(let q=CRANE.back;q>=0;q-=.5){S3.x=ax-sx*q;S3.y=ay+1;S3.z=az-sz*q;S3.lx=S3.lz=0;pushOff(ctx,ax,az,fy,S3,CRANE.pad,Infinity,false);if(legalAt(S3.x,ay,S3.z,ctx,CRANE.pad*.9,fy,true)&&armFree(env.px,env.py,env.pz,{x:S3.x,y:ay+1,z:S3.z},ctx)>=.97/* CAM-FIX-8: a spot the head reaches (not pushed out on the wall's far side) */){bx=S3.x;bz=S3.z;b=Math.hypot(bx-ax,bz-az);break;}}
       const want=Math.sqrt(Math.max(0,CRANE.dist*CRANE.dist-b*b));let top=0;for(let y=.5;y<=want+1e-6;y+=.5){if(!legalAt(bx,ay+y,bz,ctx,CRANE.pad,fy,true))break;top=y;}
       let cy=Math.max(Math.min(top,want),CRANE.minUp*.4);/* CAM-WALLS (2): capped to CW.pitch (a2 / c on foot) */const cyCap=CB&&!f.ride?(b<CW.sideB?Math.min(cy,CW.craneUp)/* a wall square behind: the lens straight over the head (it must look down to see the walker): only lower */:cwCraneCap(b+CRANE.ahead,cy)):cy;if(cyCap===cyCap)cy=cyCap;if(cyCap===cyCap&&top>=CRANE.minUp&&armFree(env.px,env.py,env.pz,{x:bx,y:ay+cy-ARM.pivot+ARM.pivot,z:bz},ctx)>=.97/* the line from the head clear (never over a canopy / roof over the walker) */){craneWant=true;const tx=bx-ax,ty=cy,tz=bz-az;/* relative to the head: it moves with the walker */if(craneP.x!==craneP.x||jumped||f.reduced){craneP.x=tx;craneP.y=ty;craneP.z=tz;}else{const r=1-Math.exp(-CRANE.rate*f.dt);craneP.x+=(tx-craneP.x)*r;craneP.y+=(ty-craneP.y)*r;craneP.z+=(tz-craneP.z)*r;}craneH=hh;}}
      const cTurn=!!CB&&Math.abs(fw)>.05&&fbm!==1&&fbm!==2/* CTL-2 (3): a2 / c turning in place: the crane never holds a spot (it froze the view's yaw while the player turned: 23-40 % followed) */;if(craneWant)craneT=0;else craneT+=cTurn?CRANE.hold:f.dt;const cw=!flyOn&&(craneWant||craneT<CRANE.hold&&craneP.x===craneP.x)?1:0;
      craneK=jumped||f.reduced||flyOn?cw:craneK+(cw-craneK)*(1-Math.exp(-(cw>craneK?CRANE.inRate:cTurn?CTL2_CATCH.craneOut:CRANE.outRate)*f.dt));if(cw===0&&craneK<.01){craneK=0;craneP.x=NaN;}}
     {const dh=Math.hypot(D.x-ax,D.y-ay,D.z-az),el=Math.atan2(D.y-ay,Math.hypot(D.x-ax,D.z-az));let want=0;
      if(flush&&!f.ride&&!craneWant&&craneK<.5&&!dollyWant&&dollyK<.5&&(dh<SLIDE.short||el>SLIDE.steep)){/* the nearest flush face: its normal n (away from the wall) and its tangent t; the spot is along t, off the face by
        SLIDE.off: it does not move while the walker turns in place */
       let nd=Infinity,nx=0,nz=0;for(const [g,ob] of [[ctx.walls,0],[ctx.roofs,0],[ctx.obs,1]] as const)if(g)for(const o of g.query(ax,az,LEGAL.flush)){if(pole(o)||seeThrough(o)||(ob?Math.min(o.w,o.d)<2||flyOn&&(o.top??obsTop(o,fy))<=ay:(o.top??fy+12)<=ay+1)||(o.floor??-50)>ay+.5)continue;
        const qx=Math.max(o.x-o.w/2,Math.min(ax,o.x+o.w/2)),qz=Math.max(o.z-o.d/2,Math.min(az,o.z+o.d/2)),dd=Math.hypot(ax-qx,az-qz);if(dd<nd&&dd>1e-4){nd=dd;nx=(ax-qx)/dd;nz=(az-qz)/dd;}else if(dd<=1e-4&&nd>1e-4){/* CAM-FIX-5: the head ON the face (the museum's x = 153): the nearest face's outward normal */const ex=o.w/2-Math.abs(ax-o.x),ez=o.d/2-Math.abs(az-o.z);nd=1e-4;if(ex<=ez){nx=Math.sign(ax-o.x)||1;nz=0;}else{nx=0;nz=Math.sign(az-o.z)||1;}}}
       let best=-1,bp:number[]|null=null,bsd=0;
       if(nd<Infinity)for(const sd of slideSd?[slideSd,-slideSd]:[1,-1]){const tx=-nz*sd,tz=nx*sd;let room=0;for(let q=.5;q<=SLIDE.probe;q+=.5){if(!legalAt(ax+tx*q+nx*(SLIDE.off-nd),ay,az+tz*q+nz*(SLIDE.off-nd),ctx,.1,fy))break;room=q;}
        const X=ax+tx*SLIDE.side+nx*(SLIDE.off-nd),Z=az+tz*SLIDE.side+nz*(SLIDE.off-nd),Y=ay+SLIDE.up;
        if(room>=SLIDE.side&&legalAt(X,Y,Z,ctx,.1,fy)&&room>best){best=room;bp=[X,Y,Z];bsd=sd;}if(bp&&sd===slideSd)break;/* the side in use is kept while it has room */}
       if(bp){want=1;slideSd=bsd;if(slideP.x!==slideP.x||jumped||f.reduced){slideP.x=bp[0];slideP.y=bp[1];slideP.z=bp[2];}else{const r=1-Math.exp(-SLIDE.rate*f.dt);slideP.x+=(bp[0]-slideP.x)*r;slideP.y+=(bp[1]-slideP.y)*r;slideP.z+=(bp[2]-slideP.z)*r;}}}
      slideK=jumped||f.reduced||want&&dh<SLIDE.min/* the plain arm would sit at the head: at once, as the arm pulls in */?want:slideK+(want-slideK)*(1-Math.exp(-SLIDE.rate*f.dt));if(want===0&&slideK<.01){slideK=0;slideSd=0;slideP.x=NaN;}
      if(slideK>0&&slideP.x===slideP.x){const hh=lerpHeading(hPrev,h,al),k=smoother(slideK);D.x+=(slideP.x-D.x)*k;D.y+=(slideP.y-D.y)*k;D.z+=(slideP.z-D.z)*k;
       /* CAM-FIX-5 (museum forecourt, the view turned straight into the wall: the walker off a portrait screen's side): the look point ahead never more than half the half-width of the frame off the walker */const sa=Math.min(SLIDE.ahead,.5*Math.hypot(slideP.x-env.px,slideP.z-env.pz)*Math.tan(D.fov*Math.PI/360)*Math.min(1,env.aspect)),lx=env.px+Math.sin(hh)*sa,lz=env.pz+Math.cos(hh)*sa,ly=env.py+SLIDE.chest;D.lx+=(lx-D.lx)*k;D.ly+=(ly-D.ly)*k;D.lz+=(lz-D.lz)*k;}}
     /* CAM-P0j: a short or steep arm looks at the walker (its look point eased toward the chest): never the walker at / under the bottom edge */
     /* CAM-FIX-7: the dolly's spot (relative to the walker), looking at the chest DOLLY.ahead m along the view */
     if(dlOn){/* CAM-FIX-9: the eased spot round the walker, pulled in short of any box on the way (never inside one), looking at the chest
        DOLLY.ahead m on along the line from the lens (steady: the view does not swing with a steer in place); the hand-over swing blends to
        the plain arm's own look point */
      const sb=Math.sin(dlB),cb=Math.cos(dlB);S4.x=ax+sb*dlR;S4.y=ay+dlY;S4.z=az+cb*dlR;{const og=ctx.obs,dc:ArmCtx=og?{...ctx,obs:{query:(x,z,r)=>og.query(x,z,r).filter(o=>!(Math.abs(ax-o.x)<o.w/2&&Math.abs(az-o.z)<o.d/2))}}:ctx;pushOff(dc,ax,az,fy,S4,LEGAL.wallOff,DOLLY9.slide,false);let fr=dlSwing||Math.abs(dlW)>1e-3||Math.abs(angWrap(dlB-Math.atan2(dollyW.x,dollyW.z)))>.02?armFree(env.px,env.py,env.pz,S4,dc):1;
       if(dlSwing&&fr<DOLLY9.cut&&!dlFast/* CTL-2 (2): the walk-away swing is pulled in along its line (fr below), never cut */){/* CAM-FIX-10 (the Rua turn: the lens pulled onto the head mid-swing): a swing whose line is cut hard ends at once on the plain arm (a cut, never a close-up) */dlOn=false;dlSwing=false;dlCool=0;dlLook=1;fr=1;S4.x=D.x;S4.y=D.y;S4.z=D.z;}
       if(fr<1){S4.x=ax+(S4.x-ax)*fr;S4.y=ay+(S4.y-ay)*fr;S4.z=az+(S4.z-az)*fr;}}
      const lx=env.px-sb*DOLLY.ahead,ly=env.py+DOLLY.look,lz=env.pz-cb*DOLLY.ahead,k=smoother(dlLook);
      dollyP.x=S4.x-ax;dollyP.y=S4.y-ay;dollyP.z=S4.z-az;D.lx=lx+(D.lx-lx)*k;D.ly=ly+(D.ly-ly)*k;D.lz=lz+(D.lz-lz)*k;D.x=S4.x;D.y=S4.y;D.z=S4.z;}
     if(craneK>0&&craneP.x===craneP.x){const k=smoother(craneK),sx=Math.sin(craneH),sz=Math.cos(craneH),d0=Math.hypot(D.x-ax,D.y-ay,D.z-az),d1=Math.hypot(craneP.x,craneP.y,craneP.z);D.x+=(ax+craneP.x-D.x)*k;D.y+=(ay+craneP.y-D.y)*k;D.z+=(az+craneP.z-D.z)*k;
      {/* the blend between the two spots never comes nearer the head than both ends (a straight lerp cut the corner: 4.6 m) */const dm=Math.hypot(D.x-ax,D.y-ay,D.z-az),want=Math.min(d0,d1);if(dm>1e-3&&dm<want){const r=want/dm,X=ax+(D.x-ax)*r,Y=ay+(D.y-ay)*r,Z=az+(D.z-az)*r;if(legalAt(X,Y,Z,ctx,.2,fy,true)){D.x=X;D.y=Y;D.z=Z;}}}
      const lx=env.px+sx*CRANE.ahead,ly=env.py+CRANE.look,lz=env.pz+sz*CRANE.ahead;D.lx+=(lx-D.lx)*k;D.ly+=(ly-D.ly)*k;D.lz+=(lz-D.lz)*k;}
     cwObj=!old&&hitRec.src==='crown'&&craneK<.01&&dollyK<.01&&slideK<.01&&freeA*len>Math.hypot(D.x-ax,D.y-ay,D.z-az)+CW.objCut;/* CAM-4 (1): the plain arm, cut by a tree crown (a prop at a wall keeps cwFrame: build 1 drew the head off screen 13-15 frames at the Nursery / the Corner) */
     /* CAM-5 (1; AUDIT-LIVE-DEC19B: walking away from a tree (the Community Park crown (-9, -14)) the trailing lens entered its crown from behind and the
        arm was pulled in along its line to 0.6-0.9 m at head height, the look kept (CAM-4): the walker below the frame 6-9 frames, 1.3 s to let out;
        before CAM-4 cwFrame looked down at the waist: the -47 deg rise-and-return): the lens goes UNDER the crown at the arm's architecture length
        (lowered to the crown's floor less ARM.margin, never under CROWN_UNDER.min over the feet), the pitch kept; snapped in (the cut is at once),
        eased out at CROWN_UNDER.out /s on its own column (dropped at once if that column is not clear) */
     if(CB&&!old&&target==='behind'&&!flyOn&&!f.ride){let want=false;const B=hitRec.box as Box|null;
      if(cwObj&&B){const y=Math.min(E.y,(B.floor??0)-ARM.margin-.05),L=Math.min(1,freeA);if(y>=env.py+CROWN_UNDER.min){S5.x=ax+(E.x-ax)*L;S5.y=y;S5.z=az+(E.z-az)*L;
        if(legalAt(S5.x,S5.y,S5.z,ctx,.2,fy,true)&&armFree(env.px,env.py,env.pz,S5,ctx)>=.98){want=true;crU=1;crY=y-env.py;const dy=D.y-y;D.lx+=S5.x-D.x;D.lz+=S5.z-D.z;D.ly-=dy;D.x=S5.x;D.y=S5.y;D.z=S5.z;}}}
      if(!want&&crU>0){crU=jumped||f.reduced?0:crU*Math.exp(-CROWN_UNDER.out*f.dt);if(crU<.01)crU=0;else{const y=env.py+crY,Y=D.y+(y-D.y)*crU;if(Y<D.y){S5.x=D.x;S5.y=Y;S5.z=D.z;if(armFree(env.px,env.py,env.pz,S5,ctx)>=.98&&legalAt(D.x,Y,D.z,ctx,.2,fy,true)){D.ly-=D.y-Y;D.y=Y;}else crU=0;}}}}
     else crU=0;
     {const dh0=Math.hypot(D.x-ax,D.y-ay,D.z-az),dh=old?dh0:Math.max(dh0,freeA*len)/* REL-9 (9): an arm shortened by a tree / prop keeps its look (no tilt down onto the walker) */,el=Math.atan2(D.y-ay,Math.hypot(D.x-ax,D.z-az)),q=Math.min(1,Math.max(Math.max(0,(LEGAL.shortArm-dh)/(LEGAL.shortArm-1.2)),(el-.35)/.7))*LEGAL.shortLook*(1-slideK)*(1-craneK)*(1-dollyK);/* CAM-P0k: the slide has its own look */
      if(q>0){D.lx+=(env.px-D.lx)*q;D.ly+=(env.py+1-D.ly)*q;D.lz+=(env.pz-D.lz)*q;}}
     /* CAM-FIX-9 (6; AUDIT-R3 C2: a waiting islander between the lens and the player filled the middle of the picture, 2 of 12 frames): a
        character near the sight line (within FOLK.r m at the lens end, FOLK.rWalker at the walker's, not within FOLK.near of the walker) for
        FOLK.hold s is a thin obstacle: the lens side-steps (across the view, the smallest of SHIFT.steps that leaves every such character
        FOLK.clear m off the line; the side in use first; only to a legal spot the head sees), eased; back after SHIFT.hold s with none.
        People walking past (in the line < FOLK.hold s) move nothing. */
     {let tgt=0;const fl=target==='behind'&&!flyOn&&!f.ride&&ctx.folk?ctx.folk(ax,az,DOLLY.far+2):null;
      if(fl&&fl.length){const vx=D.lx-D.x,vz=D.lz-D.z,vl=Math.hypot(vx,vz)||1,rx=vz/vl,rz=-vx/vl;
       /* the worst clearance (m) of the characters in the line from a lens at (X, Z): < 0 = one is in it (inside its r(t)) */
       const inLine=(X:number,Z:number,need:boolean)=>{let worst=Infinity;folkQ=null;const sx=env.px-X,sz=env.pz-Z,L2=sx*sx+sz*sz||1;for(const q of fl){if(Math.hypot(q.x-env.px,q.z-env.pz)<FOLK.near||Math.abs(q.y-env.py)>1.5)continue;const t=((q.x-X)*sx+(q.z-Z)*sz)/L2;if(t<.03||t>.97)continue;
         const pd=Math.abs((q.x-X)*sz-(q.z-Z)*sx)/Math.sqrt(L2),r=need?FOLK.clear:FOLK.r+(FOLK.rWalker-FOLK.r)*t;if(pd-r<worst){worst=pd-r;folkQ=q;}}return worst;};
       const hit=inLine(D.x,D.z,false)<0,qq=folkQ as {x:number;z:number}|null;/* the same character, standing (a walker crossing the line resets the clock) */if(hit&&qq&&folkT>0&&Math.hypot(qq.x-folkP.x,qq.z-folkP.z)<=FOLK.still)folkT+=f.dt;else if(hit&&qq){folkT=f.dt*.001;folkP.x=qq.x;folkP.z=qq.z;}else folkT=0;
       if(folkT>=FOLK.hold||folkE!==0){const tryS=(o:number)=>{const X=D.x+rx*o,Z=D.z+rz*o;S4.x=X;S4.y=D.y;S4.z=Z;return inLine(X,Z,true)>=0&&legalAt(X,D.y,Z,ctx,.2,fy,true)&&armFree(env.px,env.py,env.pz,S4,ctx)>=.98;};
        if(folkT>=FOLK.hold){for(const st of SHIFT.steps){for(const sd of folkSd?[folkSd,-folkSd]:[1,-1])if(tryS(st*sd)){tgt=st*sd;break;}if(tgt)break;}if(tgt){folkSd=Math.sign(tgt);folkH=0;}}
        if(!tgt&&folkE!==0){folkH+=f.dt;if(folkH<SHIFT.hold&&tryS(folkE))tgt=folkE;}}}
      else folkT=0;
      folkE=jumped||f.reduced?tgt:folkE+(tgt-folkE)*(1-Math.exp(-SHIFT.rate*f.dt));if(tgt===0&&Math.abs(folkE)<.01){folkE=0;folkSd=0;}
      if(folkE){const vx=D.lx-D.x,vz=D.lz-D.z,vl=Math.hypot(vx,vz)||1,rx=vz/vl,rz=-vx/vl;D.x+=rx*folkE;D.z+=rz*folkE;D.lx+=rx*folkE;D.lz+=rz*folkE;}}
     /* a train car: pulled in until outside it */
     {const inCar=()=>!!ctx.vehicle?.(D.x,D.y,D.z)||!!ctx.walls?.query(D.x,D.z,0).some(o=>(o as {name?:string}).name==='train-car'&&D.y>(o.floor??-50)&&D.y<(o.top??99)&&Math.abs(D.x-o.x)<o.w/2&&Math.abs(D.z-o.z)<o.d/2);/* CAM-FIX-7: + the car boxes (a train moving into an eased / held spot) */
      for(let i=0;i<8&&inCar();i++){D.x=ax+(D.x-ax)*.7;D.y=ay+(D.y-ay)*.7;D.z=az+(D.z-az)*.7;hitRec.src='train';}}
     pushOff(ctx,ax,az,fy);/* a grazing arm (the walker 0.33 m off a wall, the arm along it) left the lens 5 cm off the face */
     if(CB&&target==='behind'&&!flyOn&&!f.ride){/* CAM-WALLS (1) under a roof, (2) pitch, (3) the head on screen */cwStep(D,cwS,ctx,env.px,env.py,env.pz,lerpHeading(hPrev,h,al),Math.hypot(B.x-ax,B.z-az),fy,f.dt,jumped||f.reduced,cwU,cwTilt);}else{cwS.k=0;cwS.x=NaN;}
     /* CAM-FIX-8: the last step of the ladder (SHIFT -> DOLLY -> CRANE -> this): a lens still too near for the walker's share of the
        frame (an arm held short under station eaves / an awning: 0.36-0.38 of a desktop screen) widens the field of view instead */
     {let want=0;if(target==='behind'&&!flyOn){const d=Math.hypot(D.x-env.px,D.y-env.py-.9,D.z-env.pz),cap=env.aspect<1?WIDE.phone:WIDE.desk,t=1.8/(2*Math.max(.5,d)*cap);
       want=Math.max(0,Math.min(WIDE.max-D.fov,Math.atan(t)*360/Math.PI-D.fov));if(LK.v>0)want*=1-Math.min(1,LK.v/Math.max(LK.hi,1e-3));/* LOOK-UP: the low lens looking up is meant to be near (only the upper body in frame) */}
      if(want>wideA+.05)wideT=0;else wideT+=f.dt;const tgt=want>wideA||wideT>=WIDE.hold?want:wideA;
      wideA=jumped||f.reduced?want:wideA+(tgt-wideA)*(1-Math.exp(-(tgt>wideA?WIDE.inRate:WIDE.outRate)*f.dt));if(wideA<.01&&want===0)wideA=0;D.fov+=wideA;}
      /* REL-7 (a, b): the wall ladder (arm pull-in, crane, slide, dolly hand-over) moved the drawn view's yaw OFF the heading in steps
         (rides at speed in town: 9-28 deg frame steps, 2,000-9,000 deg/s^2; a turn on the spot with the back to a wall: one-frame cuts of
         160+ deg). The offset (drawn yaw - heading) is eased: critically damped (YAW_GOV.o), acceleration <= acc, rate <= max: the pose is
         turned round the walker by what is left (the walker stays where it is on screen), then pulled in short of any box on the new line.
         The heading itself (already rate- and acceleration-capped) passes through untouched: in the open the offset is 0 and nothing moves. */
      if(target==='behind'&&CB/* a2 / c (ctl=a: today's code bit for bit) */){const hh=lerpHeading(hPrev,h,al),fx=D.lx-D.x,fz=D.lz-D.z;
       if(Math.hypot(fx,fz)>1e-4){const off=angWrap(Math.atan2(fx,fz)-hh);
        if(jumped||f.reduced||!gvOn||u<1&&fromSnap){gvOff=off;gvW=0;}
        else{const dt=Math.min(f.dt,.1),e=angWrap(off-gvOff),o=YAW_GOV.o;if(Math.abs(e)<1e-4&&Math.abs(gvW)<1e-3){gvOff=off;gvW=0;}else{let a=o*o*e-2*o*gvW;
         /* CTL-2 (2): moving and far off (or too fast to stop in the error at the normal cap): the catch-up limits */const moving=!f.ride&&Math.hypot(f.vx,f.vz)>TURN.min/* on foot: a ride keeps 600 / 180 (REL-7's town jerks) */,cat=moving&&(Math.abs(gvOff)>CTL2_CATCH.off/* the view still far off the heading (the walk-away swing: the heading IS the travel) */||gvW*e>0&&gvW*gvW/(2*YAW_GOV.acc)>Math.abs(e)),A=cat?CTL2_CATCH.acc:YAW_GOV.acc,M=cat?CTL2_CATCH.max:YAW_GOV.max;
         /* CTL-2 (5): the drawn yaw = heading + offset: the offset's acceleration is bounded so that the SUM stays within A (the heading's own
            rate spring already uses up to 600 deg/s^2 at a key press: the two added up to 745-963 on scooter / moped); not in a turn-round */const hA=fbm===2?0:fwv;
         a=Math.max(-A*CTL2_SUM-hA,Math.min(A*CTL2_SUM-hA,a));gvW=Math.max(-M,Math.min(M,gvW+a*dt));gvOff=angWrap(gvOff+gvW*dt);if(Math.abs(angWrap(off-gvOff))<1e-4&&Math.abs(gvW)<.02){gvOff=off;gvW=0;}}}
        gvOn=true;const r=angWrap(gvOff-off);
        if(Math.abs(r)>1e-5){const c=Math.cos(r),s=Math.sin(r),rot=(x:number,z:number):[number,number]=>{const dx=x-env.px,dz=z-env.pz;return [env.px+dx*c+dz*s,env.pz-dx*s+dz*c];};[D.x,D.z]=rot(D.x,D.z);[D.lx,D.lz]=rot(D.lx,D.lz);
         /* short of any box on the new line: the look point moves WITH the lens (pulling the lens alone toward the head re-aimed the view: 35-70 deg one-frame steps by the Nursery / the Corner) */
         const t=armFree(env.px,env.py,env.pz,D,ctx);if(t<1){const X=ax+(D.x-ax)*t,Y=ay+(D.y-ay)*t,Z=az+(D.z-az)*t;D.lx+=X-D.x;D.ly+=Y-D.y;D.lz+=Z-D.z;D.x=X;D.y=Y;D.z=Z;}}}}
      else gvOn=false;}
    cam6Step(D,c6,ctx,env.px,env.py,env.pz,lerpHeading(hPrev,h,al),fy,f.dt,jumped||!!f.reduced,!!CB&&target==='behind'&&!flyOn&&!f.ride&&!cwObj&&(!CAM6.phoneOnly||env.aspect<1));/* CAM-6 (1): the wall slide round the walker (after the yaw governor, before cwFrame) */
    if(CB&&target==='behind'&&!flyOn&&!f.ride&&!cwObj)cwFrame(D,ctx,env.px,env.py,env.pz,fy,env.aspect);/* CAM-4 (1; REL-12 tree routes: a walk past a crown drew a -39 deg look down and back: cwFrame's waist / pitch rules re-aimed the arm a TREE had shortened): not on an arm cut by a tree / prop (pulled in along its own line only, the look kept: REL-9) *//* CAM-WALLS (2) (3) (4): on the widened, yaw-governed lens */
    nearW=nearFor(D,{x:D.lx,y:D.ly,z:D.lz},D.fov,env.aspect,ctx,fy);
    if(target!=='eye'){const dh=Math.hypot(D.x-ax,D.y-ay,D.z-az);if(dh<2.2)nearW=Math.min(nearW,NEARS.reduce((b,n)=>n<=dh-.6?n:b,NEARS[0]));}/* a short arm (the over-the-shoulder pose): the near plane never cuts the walker */
    stationOut(D,sc,ctx,env.px,env.py,env.pz,fy,f.dt,target==='behind'&&!f.reduced);/* CAM-STATION: leaving the zone, eased */
   }
   else{arm=armPrev=1;liftK=0;shoulder=false;snapArm=true;}
   /* CAM-P0c: Close / a turned Original: a building between the lens and the walker for RAISE.hold s raises the camera (steps), back down
      after RAISE.down s clear. Only the walls grid (buildings, station houses, the lighthouse): trees and awnings are seen through, as today. */
   if(ctx&&high&&ctx.walls){const tall={walls:ctx.walls,roofs:ctx.roofs},free=(r:number)=>armFree(env.px,env.py,env.pz,raisePose(D,env.px,env.py,env.pz,r,E),tall)>=1,n=RAISE.steps,at=Math.round(raiseTo*n);
    /* CAM-P0j (audit 2, M8: Close dragged round at the stadium's arrival spot / the Kit Shop door: the lens INSIDE the facade / a roof = a
       black void): a lens inside a building box rises at once (no hold) to the first step outside; roofs count as buildings here */
    const inBox=(r:number)=>{raisePose(D,env.px,env.py,env.pz,r,E);return !legalAt(E.x,E.y,E.z,tall);};
    if(inBox(raise)){let k=at;while(k<n&&(inBox(k/n)||!free(k/n)))k++;raiseTo=Math.min(n,k)/n;raise=raisePrev=Math.max(raise,raiseTo);blockT=clearT=0;}
    if(!free(raiseTo)){clearT=0;blockT+=f.dt;if(blockT>=RAISE.hold){blockT=0;let k=at+1;while(k<n&&!free(k/n))k++;raiseTo=Math.min(n,k)/n;}}
    else{blockT=0;if(at>0&&free((at-1)/n)){clearT+=f.dt;if(clearT>=RAISE.down){clearT=0;let k=0;while(k<at-1&&!free(k/n))k++;raiseTo=k/n;}}else clearT=0;}}
   else{raiseTo=0;blockT=clearT=0;}
   {const rr=raisePrev+(raise-raisePrev)*al;if(rr>1e-4)raisePose(D,env.px,env.py,env.pz,rr,D);}
   /* CAM-P0j (M8): still inside a building box at the top step (a tall facade beside the walker): pulled in along the arm until outside it */
   if(ctx&&high&&ctx.walls){const tall={walls:ctx.walls,roofs:ctx.roofs};if(!legalAt(D.x,D.y,D.z,tall)){const t=armFree(env.px,env.py,env.pz,D,tall),ax=env.px,ay=env.py+ARM.pivot,az=env.pz;D.x=ax+(D.x-ax)*t;D.y=ay+(D.y-ay)*t;D.z=az+(D.z-az)*t;}}
   if(LK.v!==0||lkE!==0&&target!=='eye'){/* LOOK-UP stage B: the view's tilt on the lens the ladder left (up: never past the pitch that keeps the player low in frame; Eye level: the head) */
    if(target==='behind'&&lkF>0){/* LOOK-2: Behind you's flight orbit round the flyer (stage A's, moved here: after the ladder; rigid with the flyer, so a dash changes nothing) */lookOrbitAt(D,env.px,env.py+LOOK.q,env.pz,pitchToward(D,env.px,env.py+LOOK.q,env.pz)+LOOK.flyLens*LK.v*lkF);
     const g=ctx?.ground;if(g){const gy=g(D.x,D.z)+LOOK.arm.behind.y;if(D.y<gy){D.ly+=gy-D.y;D.y=gy;}}
     if(ctx?.walls){const tall={walls:ctx.walls,roofs:ctx.roofs};if(!legalAt(D.x,D.y,D.z,tall)){const t=armFree(env.px,env.py,env.pz,D,tall),ax=env.px,ay=env.py+ARM.pivot,az=env.pz;D.x=ax+(D.x-ax)*t;D.y=ay+(D.y-ay)*t;D.z=az+(D.z-az)*t;}}}
    const pc=pitchOf(D);
    if(target==='eye'){const R=LOOK.range.eye,Q=LOOK.fly.eye,lo=(R[0]+(Q[0]-R[0])*lkF)*LK_D,hi=(R[1]+(Q[1]-R[1])*lkF)*LK_D;lookAim(D,Math.max(lo,Math.min(hi,pc+LK.v)));}
    else{/* LOOK-2: the up tilt is added to the pitch the ladder left (pc; flight: the view's own, lkP0): it was lkP0 + tilt, so where the ladder looked down at the walker (a short arm) a small tilt jumped to the view's own pitch and its end dropped back in one frame (REL-11: the camera button 47-61 deg, walking 14 / 23 deg) */const fp0=framePitch(D,env.px,env.py+LOOK.q,env.pz,D.fov),fp=lkPhone&&target==='behind'?fp0+(Math.min(fp0,framePitch(D,env.px,env.py+(f.ride?LOOK.phone.qRide:LOOK.phone.q),env.pz,D.fov,LOOK.phone.k))-fp0)*(1-lkF)/* CAM-4 (3): phone, the shoulders above the HUD band */:fp0,base=pc+(lkP0-pc)*lkF,pf=LK.v>0?Math.max(pc,Math.min(base+LK.v,fp)):Math.max(pc,Math.min(lkP0+LK.lo,lkP0));/* down: the lens orbit carries it, never steeper than the view's floor */let p=pf;
     if(LK.v>0&&lkF<1){/* LOOK-2: on foot / a ride, up: the waist kept in frame (under a canopy / a short arm the chin rule alone let the walker leave the bottom), never above the ladder's own pitch's limit */const pw=Math.min(pf,Math.max(pc,waistPitch(D,env.px,env.py,env.pz,D.fov)));p=pf+(pw-pf)*(1-lkF);}
     if(lkF>0){/* flight: the asked pitch, the flyer kept between LOOK.k below and LOOK.kTop above the centre */const e=Math.atan2(env.py+LOOK.q-D.y,Math.hypot(env.px-D.x,env.pz-D.z)),th=Math.tan(D.fov*Math.PI/360),pF=Math.max(e-Math.atan(LOOK.kTop*th),Math.min(e+Math.atan(LOOK.k*th),lkP0+LK.v));p=p+(pF-p)*lkF;}
     if(LK.v===0)p=pc;/* the last frames of the extra easing out */
     /* LOOK-2 (REL-11: walking tilted drew one-frame pitch steps of 14 / 23 deg: the arm pulled in at once and the chin limit jumped with it): the tilt's extra pitch over the ladder's moves <= LOOK.stepMax a frame */
     const e0=p-pc;lkE=f.reduced?e0:lkE+Math.max(-LOOK.stepMax,Math.min(LOOK.stepMax,e0-lkE));if(Math.abs(lkE)<1e-5&&LK.v===0)lkE=0;else lookAim(D,pc+lkE);}/* never steeper down than the ladder left it (a short / steep arm looks at the player: LEGAL.shortLook) */}
   else lkE=0;
   /* CAM-4 (4; REL-12: walking off the plaza ramp's 1.5 m edge while tilted drew one 13 deg (desk) / 21 deg (phone) pitch step: the ladder's
      own pitch (pc) stepped at the landing; LOOK-2's cap holds only the tilt's extra): while a tilt is drawn the drawn pitch moves <= LOOK.stepMax
      a frame (not on a cut: a teleport / map travel, a view switch, reduced motion, flight) */
   {const pd=pitchOf(D),cut=f.reduced||arriveT>0||lkF>0||target==='eye'||!(Math.hypot(env.px-lkPd.x,env.pz-lkPd.z)<=LEGAL.jump);
    if(CB&&lkE!==0&&!cut&&lkPd.p===lkPd.p&&Math.abs(pd-lkPd.p)>LOOK.stepMax)lookAim(D,lkPd.p+Math.sign(pd-lkPd.p)*LOOK.stepMax);
    lkPd.p=CB&&lkE!==0&&lkF===0&&target!=='eye'?pitchOf(D):NaN;lkPd.x=env.px;lkPd.z=env.pz;}
   /* CAM-5 (4; AUDIT-LIVE-DEC19B: a take-off while looking up (desktop): the flyer rose out of the top of the frame for 20-23 frames: the flight
      rule's kTop came in with the take-off blend (lkF) while the climb outran the lens): while flying with a tilt drawn, the flyer (feet + LOOK.q) is never
      above LOOK.flyTop of the half-height over the centre (the look rises to it; not in Eye level) */
   if(CB&&flyOn&&target!=='eye'&&(lkE!==0||LK.v!==0)){const e=Math.atan2(env.py+LOOK.q-D.y,Math.hypot(env.px-D.x,env.pz-D.z)),lo=e-Math.atan(LOOK.flyTop*Math.tan(D.fov*Math.PI/360)),pd=pitchOf(D);if(pd<lo)lookAim(D,lo);}
   if(target==='behind'&&flyK>0)flyHorizon(D,env.px,env.py+FLY_HOR.chest,env.pz,smoother(flyK)*(1-(env.chute||0))*(LK.v<0?1-smoother(-LK.v/LOOK.flyHor):1));/* LOOK-UP: a look down is not pulled back to the horizon (faded out over the first LOOK.flyHor) *//* CAM-FIX-9 (5): not under the canopy (it lifted the look: the canopy behind the HUD) *//* CAM-FIX-6 (E) */
   /* CAM-6 (3; REL-13 park walk: walking +z along RUA DO SOL's west face with the head ON the face (x 7.96, the face at 8) the arm collapsed to
      0.6 m looking up +37 deg for 1-3 frames until the dolly's spot (6.7 m) took over): a lens that collapses in one frame (from >= CAM6.collFrom m
      to < CAM6.coll m, Behind you on foot, no jump / switch) keeps last frame's lens, moved with the walker, for <= CAM6.hold s while that spot
      is legal (a box test: the head line is the one that failed): the ladder's next spot takes over from a long arm */
   {const hdN=Math.hypot(D.x-env.px,D.z-env.pz),mv=Math.hypot(env.px-c6H.px,env.pz-c6H.pz),ok=f.dt>0&&mv/f.dt>=CAM6.walk/* walking (a turn on the spot: the wall slide's / the ladder's) */&&!!CB&&target==='behind'&&!flyOn&&!f.ride&&u>=1&&arriveT<=0&&!f.reduced&&mv<=LEGAL.jump&&c6H.x===c6H.x;
    if(ok&&hdN<CAM6.coll&&(c6H.t>0||Math.hypot(c6H.x-c6H.px,c6H.z-c6H.pz)>=CAM6.collFrom)&&c6H.t<CAM6.hold&&ctx){const dx=env.px-c6H.px,dz=env.pz-c6H.pz,dy=env.py-c6H.py;if(legalAt(c6H.x+dx,c6H.y+dy,c6H.z+dz,ctx,.1,env.py,true)){D.x=c6H.x+dx;D.y=c6H.y+dy;D.z=c6H.z+dz;D.lx=c6H.lx+dx;D.ly=c6H.ly+dy;D.lz=c6H.lz+dz;c6H.t+=f.dt;}else c6H.t=CAM6.hold;}
    else if(hdN>=CAM6.coll)c6H.t=0;
    c6H.x=D.x;c6H.y=D.y;c6H.z=D.z;c6H.lx=D.lx;c6H.ly=D.ly;c6H.lz=D.lz;c6H.px=env.px;c6H.py=env.py;c6H.pz=env.pz;if(!ok)c6H.t=0;}
   if(opt.one){if(oneOn!==oneWas&&target==='behind'&&u>=1&&Ld.ok&&writing&&arriveT<=0){rez.t=0;rez.x=Ld.dx-(D.x-env.px);rez.y=Ld.dy-(D.y-env.py);rez.z=Ld.dz-(D.z-env.pz);rez.lx=Ld.lx-(D.lx-env.px);rez.ly=Ld.ly-(D.ly-env.py);rez.lz=Ld.lz-(D.lz-env.pz);if(Math.hypot(rez.x,rez.y,rez.z)<.03||Math.hypot(rez.x,rez.y,rez.z)>9)rez.t=9;}oneWas=oneOn;
    if(rez.t<REZ_S){rez.t+=f.dt;const q=1-smoother(Math.min(1,rez.t/REZ_S));D.x+=rez.x*q;D.y+=rez.y*q;D.z+=rez.z*q;D.lx+=rez.lx*q;D.ly+=rez.ly*q;D.lz+=rez.lz*q;}}
   if(target==='close'||target==='classic')cliff(D,f);else if(oneOn&&opt.hill&&ue>=1&&!(f.bits&2)){if(cliffClear(D,cliffS,opt.hill,f.px,f.py,f.pz,f.dt,arriveT>0,false,oneS.clip,1.5)){const r=Math.hypot(D.x-env.px,D.z-env.pz);if(r-oneS.clip<.2)oneS.clip=0;}}else{cliffS.e=cliffS.ev=cliffS.kv=0;cliffS.k=1;cliffS.px=env.px;cliffS.pz=env.pz;cliffS.vx=cliffS.vz=0;}/* CLIFF-CAM: the last word on the far views' lens (Behind you: oneArm.ts) */
   cam.position.set(D.x,D.y,D.z);cam.lookAt(D.lx,D.ly,D.lz);setLens(cam,D.fov,D.far,nearW);writing=true;near=Math.hypot(D.x-env.px,D.y-env.py-ARM.pivot,D.z-env.pz);if(oneOn&&oneS.clip>0&&ue>=1){cutAt=Math.hypot(D.x-env.px,D.z-env.pz)-oneS.clip;cutP=Math.atan2(D.ly-D.y,Math.hypot(D.lx-D.x,D.lz-D.z));}else cutAt=0;
   W.x=D.x;W.y=D.y;W.z=D.z;W.qx=cam.quaternion.x;W.qy=cam.quaternion.y;W.qz=cam.quaternion.z;W.qw=cam.quaternion.w;
   {const fx=D.lx-D.x,fz=D.lz-D.z,l=Math.hypot(fx,fz);if(l>1e-6){yaw=Math.atan2(fx,fz);
    if(target==='classic'){const a=Math.atan2(AX0.s,AX0.c)+orbit;desired.s=Math.sin(a);desired.c=Math.cos(a);}/* Original: today's Up (5.1 deg off screen-up), turned with the view */
    else{const a=dollyK&&target==='behind'?h/* CAM-FIX-10: the dolly's lens is not behind h: the stick stays player-relative (as on live), read against the control heading */:Math.atan2(fx,fz)-(target==='behind'||target==='eye'?lead:0);desired.s=-Math.sin(a);desired.c=-Math.cos(a);}}}/* CAM-P0f: the ride's look into the turn is not a steer *//* CAM-P0c: Close too = Up is exactly straight up the screen (was today's 5.1 deg offset) */
  },
  /** Town, after the override chain: anyone else moved the camera or its lens -> they own it (claim 'override') until they stop. */
  end(cam:Cam){
   let moved:boolean;const q=cam.quaternion;livePos=false;const wasDet=lastDetected,wasDetected=(_c:Cam)=>wasDet&&!detected&&[...claims,...frameClaims].every(k=>k==='stadium');
   if(writing){moved=Math.abs(cam.position.x-W.x)+Math.abs(cam.position.y-W.y)+Math.abs(cam.position.z-W.z)>1e-3||Math.abs(q.x*W.qx+q.y*W.qy+q.z*W.qz+q.w*W.qw)<1-1e-7||!freeze&&(cam.fov!==lens.fov||cam.far!==lens.far);livePos=moved;}
   else{unstale(cam);const sx=SH.on?SH.x:0,sy=SH.on?SH.y:0,sz=SH.on?SH.z:0,pm=Math.abs(cam.position.x-F.x-sx)+Math.abs(cam.position.y-F.y-sy)+Math.abs(cam.position.z-F.z-sz)>1e-3,ld=cam.fov!==lens.fov0||cam.far!==lens.far0,hard=claims.size>0||frameClaims.size>0;livePos=pm;
    moved=chosen!=='classic'&&(pm||ld);lensOnly=moved&&!pm&&!hard?lensOnly+1:0;}
   if(moved!==detected){detected=moved;if(moved){held=true;heldHard=true;}emit();}
   /* CAM-FIX-5 (audit 3B fault 7: walking out of the Main / NW / NE gates in Behind / Eye, ONE high Original frame): the bowl's camera
      stopped writing this frame, so Town's own high follow pose was about to be drawn before the release hold's first redraw (next frame).
      Draw the last drawn pose now (as the release hold does) */
   if(!writing&&!moved&&chosen!=='classic'&&Ld.ok&&wasDetected(cam)){cam.position.set(env.px+Ld.dx,env.py+Ld.dy,env.pz+Ld.dz);cam.lookAt(env.px+Ld.lx,env.py+Ld.ly,env.pz+Ld.lz);writing=true;freeze=true;W.x=cam.position.x;W.y=cam.position.y;W.z=cam.position.z;W.qx=q.x;W.qy=q.y;W.qz=q.z;W.qw=q.w;}
   lastDetected=detected;
   /* the pose drawn this frame, relative to the walker (forward = -z of the camera's quaternion) */
   {const fx=-2*(q.x*q.z+q.w*q.y),fy=-2*(q.y*q.z-q.w*q.x),fz=-(1-2*(q.x*q.x+q.y*q.y));Ld.ok=inited;Ld.dx=cam.position.x-env.px;Ld.dy=cam.position.y-env.py;Ld.dz=cam.position.z-env.pz;Ld.lx=Ld.dx+fx*10;Ld.ly=Ld.dy+fy*10;Ld.lz=Ld.dz+fz*10;Ld.fov=cam.fov;Ld.far=cam.far;}
   cutOn=cutAt>.1&&writing&&!moved&&!freeze;
  },
  /** CAM-P0j (M2): the camera button's press: a stale hold (nothing claims, nobody moves the camera) is let go and the chosen view comes
   *  back at once; false = a live owner holds the camera (its chip). */
  heal(){if(claims.size>0||frameClaims.size>0||livePos)return false;
   /* CAM-P0j (M2): nobody moves the camera: a lens left on it (a camera that stopped without handing its lens back) is the stale part:
      the base lens goes back on, then the view */
   const c=lastCam;if(c&&(c.fov!==lens.fov0||c.far!==lens.far0||c.near!==lens.near0)){c.fov=lens.fov0;c.far=lens.far0;c.near=lens.near0;c.updateProjectionMatrix();}
   if(detected||held){detected=false;held=false;heldHard=false;releaseT=0;freeze=false;if(chosen!=='classic'&&inited)returnTo(lastFace);emit();}return true;},
  /** Distance (m) from the walker's head to the camera this frame (99 = the view is not writing). */
  get near(){return near;},
  /** For scripts and tests. */
  get cliff(){return cliffS;},
  debug(){if(opt.one&&oneS.on)return {...api.debug0(),one:[+oneS.r.toFixed(3),+oneS.goal.toFixed(3),+oneS.hard.toFixed(3),+oneS.y.toFixed(3),+oneS.cut.toFixed(3),+oneS.v.toFixed(2),+oneS.clip.toFixed(2),+oneS.near.toFixed(2),oneS.gap?1:0]};return api.debug0();},
  debug0(){const hd=lerpHeading(hPrev,h,acc/STEP),b=hitRec.box as (Box&{name?:string})|null;return {c6:[+(c6.o*180/Math.PI).toFixed(0),c6.sd,c6.rel?1:0,+c6.k.toFixed(2),+c6.r.toFixed(1)],cw:+cwS.k.toFixed(2),gov:[+(gvOff*180/Math.PI).toFixed(1),+(gvW*180/Math.PI).toFixed(0)],ho:hoWhy,crane:+craneK.toFixed(2),slide:+slideK.toFixed(2),dolly:+dollyK.toFixed(2),swing:dlSwing,dside:dlSide,why:dlWhy,tk:dlTk,bad:+dlBadT.toFixed(2),dw:[dollyW.x,dollyW.y,dollyW.z].map(v=>+v.toFixed(1)),db:[dlB,dlR,dlY].map(v=>+v.toFixed(2)),walkT:+walkT.toFixed(2),shift:+shiftE.toFixed(2),folk:+folkE.toFixed(2),slideSd,hd,view:chosen,target,u,writing,held,owners:api.owners(),arm,h,side,fov:lens.fov,far:lens.far,near:lens.near,lead,turnW,locked:!!lockAx,lift:+liftK.toFixed(2),shoulder,hit:hitRec.src?hitRec.src+(b?':'+(b.name||'')+'@'+b.x.toFixed(1)+','+b.z.toFixed(1)+' '+b.w.toFixed(1)+'x'+b.d.toFixed(1)+(b.top!==undefined?' top'+(+b.top).toFixed(1):''):''):'',carry:!!carry};},
 };
 return api;
}
export type Director=ReturnType<typeof createDirector>;
/** LOOK-UP (owner Dec 19: "for walking and riding, allow panning up with the mouse and finger on mobile. one example is when near the
 *  globe, i want the player to be able to look up"): the VERTICAL part of a view drag tilts the view, on foot and on every ride, in all
 *  four views (flight unchanged: the drag only turns there). `lk` = the tilt added to the view's own pitch (rad, + = up), limited to the
 *  view's absolute pitch range (deg: Behind you / Close -35..+55, Eye level -60..+75, Original its own pitch..+25 = horizon + 25).
 *  - Behind you / Close / Original, up: the lens drops toward the ground behind the player (floor + LOOK.arm.y, never under 0.5 m) and
 *    comes in to LOOK.arm.dh m (eased with the tilt), then the view tilts up, never past the pitch that keeps the player's chin (feet +
 *    LOOK.q) LOOK.k of the half-height below the centre (the player in the lower third: Behind tops out ~48 deg desktop / ~53 phone
 *    portrait on open ground). The wall ladder (lift, shift, pull-in, ground) runs on that lens as on any other; a held dolly / crane /
 *    slide keeps its lens (only the tilt). Down: the lens orbits up round the look point (the distance kept).
 *  - Eye level: the head turns up / down (no arm).
 *  - Gesture (index.ts createViewGesture): the same degrees per px as the turn; a mostly-sideways drag (within LOOK.cone of level,
 *    over the last ~LOOK.mem px of travel) adds no tilt, full tilt from LOOK.full (smooth between): pure turning stays level.
 *  - Smooth: critically damped (LOOK.w), <= LOOK.max rad/s, never more than LOOK.stepMax in one frame.
 *  - Return: the tilt HOLDS while the player stands or keeps the finger down; after LOOK.hold s of moving (walking / riding) with no drag
 *    it eases back to the view's own pitch over LOOK.back s (steering is never stuck on the sky). Eye level on foot holds longer
 *    (LOOK.eyeHold / eyeBack: the first-person habit of looking round while walking). A double-tap / "Reset angle" eases it back too.
 *  - Off (snapped to 0): any claim (the stadium's camera, rooms, the train, fishing, lessons + their aiming, the map, emotes, water),
 *    a view switch (the switch eases from the drawn pose), a teleport. Flying eases it to 0. */
const LK_D=Math.PI/180;
export const LOOK={cone:8*LK_D,full:20*LK_D,mem:40,w:14,max:Math.PI,stepMax:6*LK_D,hold:1.2,back:.8,eyeHold:3,eyeBack:1.2,
 range:{behind:[-35,55],close:[-35,55],classic:[-90,25],eye:[-60,75],side:[0,0]} as Record<ViewId,readonly [number,number]>,
 arm:{behind:{dh:2.8,y:.7},ride:{dh:3.2,y:.7},close:{dh:2.8,y:.7},classic:{dh:14,y:.7}},
 /** LOOK-3 (LOOK-2 phone sheet: nursery / halt-west / moped-up: the head and back filled the lower third, the rider half cut): on a phone (portrait) the
  *  up-tilt arm stays this long when clear behind (the walker ~30 % of the screen height, head + shoulders in frame); desktop as before */armPhone:{behind:{dh:5,y:.7},ride:{dh:5.4,y:.7},close:{dh:4.4,y:.7}},
 /** CAM-4 (3; REL-12 phone sheet: the moped rider cropped, the head cut under the nursery / West Beach halt canopies, behind the stick / ride
  *  buttons): on a phone (portrait, Behind / Close) the up tilt also keeps this point (over the feet; a rider sits lower) k of the half-height (Behind you; its arm 4.4 -> 5 m, ride 4.8 -> 5.4: the walker <= ~30 %)
  *  below the centre: the shoulders above the bottom HUD band (its lower ~25 %) */phone:{q:1.35,qRide:1.2,k:.5},q:1.5,k:.72,armRate:4,
 /** LOOK-2 (REL-11 phone: the head filled the lower frame at 1.6 m; under the West halt canopy the walker left the frame): the arm stays >= 2.8 m on foot
  *  (Behind / Close, when clear behind) and the up tilt never lifts the WAIST (feet + waist.y) past waist.k of the half-height below the centre */waist:{y:1,k:.96},
 /** LOOK-2: a view switch while tilted waits until the tilt drawn is within swEps (rad) of level, the tilt easing off with this spring */swEps:.4*LK_D,wSwitch:24,/** LOOK-2: the walking clock resets after a stop this long (s). LOOK-3: 0.3 -> 1.5 (the plaza ramp: walking off its 1.5 m edge, the landing held the walker ~1.2 s and the clock restarted: the tilt never eased in a 3 s walk) */stopReset:1.5,
 /** LOOK-3: the lowered lens is lifted until the head's line is this clear (armFree share); bisection steps; the lift eases down at this rate (/s) */clearFree:.97,clearIt:6,clearDown:2.5,/** LOOK-3: only a prop-height lift (m); more = a building: left to the ladder */clearMax:1.2,/** LOOK-3: the lens floor's cone (coneGround) */cone2:{r:1.5,n:6,k:1,rise:3.5},
 /** FLIGHT (owner Dec 19: "also allow panning down when flying to look down too"): absolute pitch ranges (deg) */
 fly:{behind:[-70,35],close:[-70,35],classic:[-80,0],eye:[-80,60],side:[0,0]} as Record<ViewId,readonly [number,number]>,
 /** flight: the lens orbits this share of the tilt (the view the rest: the flyer sits above the centre looking down, below it looking up) */flyLens:.85,
 /** flight: the flyer never more than this x the half-height above the centre */kTop:.6,/** CAM-5 (4): a flyer with a tilt drawn: never above this share of the half-height over the centre */flyTop:.8,/** flight: flyHorizon fades out over this much look-down */flyHor:10*LK_D} as const;
/** FLIGHT: the tilt limits (rad, relative to the view's own pitch p0); Original never above the horizon */
export function lookLimitsFly(id:ViewId,p0:number){const r=LOOK.fly[id]??[0,0];return [Math.min(0,r[0]*LK_D-p0),Math.max(0,r[1]*LK_D-p0)] as const;}
export type LookS={t:number;v:number;w:number;mv:number;st:number;ret:number;from:number;lo:number;hi:number;arm:number};
export const newLook=():LookS=>({t:0,v:0,w:0,mv:0,st:0,ret:-1,from:0,lo:0,hi:0,arm:1});
/** the view's pitch (rad, + = up) */
export const pitchOf=(o:Pose)=>Math.atan2(o.ly-o.y,Math.hypot(o.lx-o.x,o.lz-o.z));
/** the gesture's tilt share for a drag direction (ex, ey = recent travel): 0 within LOOK.cone of level, 1 from LOOK.full */
export function lookShare(ex:number,ey:number){const a=Math.atan2(Math.abs(ey),Math.abs(ex));if(a<=LOOK.cone)return 0;if(a>=LOOK.full)return 1;const u=(a-LOOK.cone)/(LOOK.full-LOOK.cone);return u*u*(3-2*u);}
/** the look direction tilted to pitch p (the horizontal bearing and the look distance kept) */
export function lookAim(o:Pose,p:number){const fx=o.lx-o.x,fy=o.ly-o.y,fz=o.lz-o.z,hd=Math.hypot(fx,fz),L=Math.hypot(hd,fy);if(hd<1e-6)return;const c=Math.cos(p)*L/hd;o.lx=o.x+fx*c;o.lz=o.z+fz*c;o.ly=o.y+Math.sin(p)*L;}
/** the highest pitch that keeps (px, qy, pz) LOOK.k of the half-height below the frame's centre (vertical fov in deg) */
export function framePitch(o:{x:number;y:number;z:number},px:number,qy:number,pz:number,fov:number,k:number=LOOK.k){return Math.atan2(qy-o.y,Math.hypot(px-o.x,pz-o.z))+Math.atan(k*Math.tan(fov*Math.PI/360));}
/** LOOK-2: the highest pitch that keeps the waist (feet py + LOOK.waist.y) LOOK.waist.k of the half-height below the centre */
export function waistPitch(o:{x:number;y:number;z:number},px:number,py:number,pz:number,fov:number){return Math.atan2(py+LOOK.waist.y-o.y,Math.hypot(px-o.x,pz-o.z))+Math.atan(LOOK.waist.k*Math.tan(fov*Math.PI/360));}
/** Up (u 0..1): the lens down toward floor + c.y and in toward c.dh m (never further / higher than it is), the look point moved with it */
export function lookArm(o:Pose,px:number,pz:number,u:number,c:{dh:number;y:number},floorY:number){const wx=o.x-px,wz=o.z-pz,d0=Math.hypot(wx,wz);if(d0<1e-4||!(u>0))return;
 const dT=d0+(Math.min(d0,c.dh)-d0)*u,yT=o.y+(Math.min(o.y,floorY+c.y)-o.y)*Math.min(1,u*1.5),nx=px+wx/d0*dT,nz=pz+wz/d0*dT,ex=nx-o.x,ey=yT-o.y,ez=nz-o.z;
 o.x=nx;o.y=yT;o.z=nz;o.lx+=ex;o.ly+=ey;o.lz+=ez;}
/** Down (p < the view's pitch): the lens orbits up round the look point to pitch p (the distance kept) */
export function lookOrbit(o:Pose,p:number){const dx=o.x-o.lx,dy=o.y-o.ly,dz=o.z-o.lz,hd=Math.hypot(dx,dz),L=Math.hypot(hd,dy);if(hd<1e-4)return;const nh=L*Math.cos(p);o.x=o.lx+dx/hd*nh;o.y=o.ly-L*Math.sin(p);o.z=o.lz+dz/hd*nh;}
/** LOOK-3: the highest ground within LOOK.cone2.r m of (x, z), falling off LOOK.cone2.k m per m of distance (a 1:1 cone): the lowered lens's floor
 *  changes by no more than its own travel when it crosses a step / ramp edge up to `rise` m (25 samples, only while tilted up) */
export function coneGround(g:(x:number,z:number)=>number,x:number,z:number){const g0=g(x,z);let y=g0;const {r,n,k,rise}=LOOK.cone2;for(let i=1;i<=n;i++){const d=r*i/n,o=d*k;for(const [u,v] of CONE_DIRS){const h=g(x+u*d,z+v*d);if(h-g0>rise)continue;/* a roof / deck beside the lens (the nursery: 8 m) is a building, not a ramp: the ladder's */const q=h-o;if(q>y)y=q;}}return y;}
const CONE_DIRS=[[1,0],[-1,0],[0,1],[0,-1]] as const;
/** the pitch (rad) from the lens toward (x, y, z) */
export const pitchToward=(o:{x:number;y:number;z:number},x:number,y:number,z:number)=>Math.atan2(y-o.y,Math.hypot(x-o.x,z-o.z));
/** FLIGHT: the lens orbits round (cx, cy, cz) (the flyer) to see it at pitch p (the distance and bearing kept), the look point moved with it */
export function lookOrbitAt(o:Pose,cx:number,cy:number,cz:number,p:number){const dx=cx-o.x,dz=cz-o.z,hd=Math.hypot(dx,dz);if(hd<1e-4)return;const L=Math.hypot(hd,cy-o.y),nx=cx-dx/hd*L*Math.cos(p),nz=cz-dz/hd*L*Math.cos(p),ny=cy-L*Math.sin(p);
 o.lx+=nx-o.x;o.ly+=ny-o.y;o.lz+=nz-o.z;o.x=nx;o.y=ny;o.z=nz;}
/** the arm used for an up tilt */
export const lookArmOf=(id:ViewId,ride:boolean,phone=false)=>{const A=phone?LOOK.armPhone:LOOK.arm;return id==='behind'?(ride?A.ride:A.behind):id==='close'?A.close:LOOK.arm.classic;};
/** the tilt limits (rad, relative to the view's own pitch p0) for a view: its absolute range, and up no higher than the open-ground
 *  frame limit at the full arm (orbit views) */
export function lookLimits(id:ViewId,p0:number,fov:number,ride:boolean,phone=false){const r=LOOK.range[id]??[0,0];let hi=r[1]*LK_D;
 if(id!=='eye'&&id!=='side'){const c=lookArmOf(id,ride,phone),th=Math.tan(fov*Math.PI/360);hi=Math.min(hi,Math.atan2(LOOK.q-c.y,c.dh)+Math.atan(LOOK.k*th),Math.atan2(LOOK.waist.y-c.y,c.dh)+Math.atan(LOOK.waist.k*th));if(phone&&id==='behind')hi=Math.min(hi,Math.atan2((ride?LOOK.phone.qRide:LOOK.phone.q)-c.y,c.dh)+Math.atan(LOOK.phone.k*th));/* CAM-4 (3) */}
 return [id==='classic'?0:Math.min(0,r[0]*LK_D-p0),Math.max(0,hi-p0)] as const;}
/** one frame of the tilt: the return rule, then the critically damped follow (rate + per-frame step capped) */
export function lookTick(s:LookS,dt:number,o:{drag:boolean;moving:boolean;hold:number;back:number;w?:number}){if(!(dt>0))return;dt=Math.min(dt,.25);
 if(s.t<s.lo)s.t=s.lo;else if(s.t>s.hi)s.t=s.hi;
 if(o.drag){s.mv=0;s.ret=-1;s.st=0;}else if(o.moving){s.mv+=dt;s.st=0;}else if((s.st+=dt)>LOOK.stopReset)s.mv=0;/* LOOK-2: a stop shorter than stopReset (a bump, a kerb) keeps the walking clock */
 if(s.ret<0&&s.mv>o.hold&&s.t!==0){s.ret=0;s.from=s.t;}
 if(s.ret>=0){s.ret+=dt;const u=Math.min(1,s.ret/o.back);s.t=s.from*(1-smoother(u));if(u>=1){s.t=0;s.ret=-1;}}
 const v0=s.v,W=o.w??LOOK.w;let r=dt;while(r>1e-9){const h=Math.min(r,1/120);r-=h;const a=W*W*(s.t-s.v)-2*W*s.w;s.w=Math.max(-LOOK.max,Math.min(LOOK.max,s.w+a*h));s.v+=s.w*h;}
 if(s.v-v0>LOOK.stepMax)s.v=v0+LOOK.stepMax;else if(v0-s.v>LOOK.stepMax)s.v=v0-LOOK.stepMax;
 if(Math.abs(s.t-s.v)<1e-4&&Math.abs(s.w)<1e-3){s.v=s.t;s.w=0;}}

// ---- CAM-WALLS (Dec 19 2026; AUDIT-LIVE-DEC19 M1, M2, m4, m5): Behind you on foot against walls and under roofs (a2 / c only: ?ctl=a bit for bit) ----
/** (1) UNDER: a roof over the walker (an awning, a station / halt canopy, a verandah: a slab CW.over..CW.top m over the feet, at most
 *  CW.thick deep) is a roof over the player, not a wall to climb over: the lens goes UNDER it at head height (CW.pad under its floor, at most
 *  CW.headUp over the pivot) straight back along the view, as far as the walls let it (CW.armMin .. the view's own arm), looking at
 *  CW.look m CW.ahead m on. Eased in at CW.inRate, out at CW.outRate; at once after a teleport / map travel (the first frame is the spot).
 *  (2) PITCH: the crane (it rose to 7.6 m over a walker with the back to a wall) is capped to CW.pitch down at its look point; with less
 *  than CW.sideB m of room straight back (the lens straight over the head: it must look down to see the walker) at CW.craneUp m over
 *  the pivot (tried: no crane there = the lens in the head; the slide = the view stopped following the turn: ctl2 C4 25 %); any lens still steeper comes down its own column (legal, head-visible spots only) until the head is in frame
 *  at CW.pitch. (3) ON SCREEN: the head kept within CW.keep of the half-frame (the look point turns toward it). A drag's tilt is added after. */
/** CAM-5 (5; AUDIT-LIVE-DEC19B: the phone camera button Behind you -> Close drew a 53 deg yaw step in one frame (a 180 deg swing: the lens went
 *  over the head and the look flipped): the nlerp round the player + the straight look-point lerp turn the view in one frame when the two ends
 *  face apart. A view switch (a2 / c) blends ROUND the player: the lens bearing along the shorter arc, its radius and height lerped, the look
 *  direction's yaw along the same arc and its pitch lerped (the look length kept). False (the old blend) only when both ends are over the head (< 0.3 m out). */
/** CAM-5 (5): the bearing swing of a view switch at most this fast on average (rad/s; 300 deg/s) */
export const SWITCH_ARC={rate:300*Math.PI/180} as const;
export function blendArc(D:Pose,a:{dx:number;dy:number;dz:number;lx:number;ly:number;lz:number;fov:number;far:number},B:Pose,px:number,py:number,pz:number,t:number){
 const ra=Math.hypot(a.dx,a.dz),bx=B.x-px,bz=B.z-pz,rb=Math.hypot(bx,bz);if(ra<.3&&rb<.3)return false;
 /* an end straight over the head (the phone's Close / Original from above) has no bearing: it takes the other end's (no swap to the old blend mid-way: 47-52 deg pitch steps) */
 const ha0=Math.atan2(a.dx,a.dz),hb0=Math.atan2(bx,bz),ha=ra<.3?hb0:ha0,hb=rb<.3?ha0:hb0,dh=angWrap(hb-ha),h=ha+dh*t,r=ra+(rb-ra)*t;D.x=px+Math.sin(h)*r;D.y=py+a.dy+(B.y-py-a.dy)*t;D.z=pz+Math.cos(h)*r;
 const fx=a.lx-a.dx,fy=a.ly-a.dy,fz=a.lz-a.dz,gx=B.lx-B.x,gy=B.ly-B.y,gz=B.lz-B.z,fh=Math.hypot(fx,fz),gh=Math.hypot(gx,gz),La=Math.hypot(fh,fy),Lb=Math.hypot(gh,gy);
 const ya=fh>1e-3?Math.atan2(fx,fz):gh>1e-3?Math.atan2(gx,gz):ha,yb=gh>1e-3?Math.atan2(gx,gz):ya,pa=Math.atan2(fy,fh),pb=Math.atan2(gy,gh),yw=ya+(dh+angWrap((yb-hb)-(ya-ha)))*t/* the look turns with the lens (the same way round) */,pt=pa+(pb-pa)*t,L=La+(Lb-La)*t;
 D.lx=D.x+Math.sin(yw)*Math.cos(pt)*L;D.ly=D.y+Math.sin(pt)*L;D.lz=D.z+Math.cos(yw)*Math.cos(pt)*L;D.fov=a.fov+(B.fov-a.fov)*t;D.far=a.far+(B.far-a.far)*t;return true;}
/** CAM-5 (3): an arrival's heading is held until the walker has moved this far (m) */
export const ARR_HOLD={move:.3} as const;
/** CAM-5 (1): the lens under a crown: never lower than `min` m over the feet; eased back up at `out` /s */
export const CROWN_UNDER={min:1.2,out:3} as const;
export const CW={pitch:40*Math.PI/180,over:1.2,top:5,thick:1.5,edge:.35,pad:.25,headUp:.4,minUnder:1,armMin:1.8,arm:6.5,step:.5,look:1.3,ahead:1.5,inRate:9,outRate:3,follow:10,head:1.7,keep:.8,lowMin:1.2,waist:1,craneMin:1,sideB:1.2,craneUp:2.6,fade:.8,rise:1.1,riseFrom:1.1,riseFull:.4,keepFrom:1,keepFade:1.5,arrOk:3,arrBetter:1.5,/** CAM-4 (1): an arm this much (m) shorter than architecture alone leaves = cut by a tree / prop */objCut:.3,/** CAM-4 (5) */folkW:1.5,folkNear:.4,arrTurns:[Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,3*Math.PI/4,-3*Math.PI/4,Math.PI]} as const;
export type CwState={k:number;on:boolean;x:number;y:number;z:number;lx:number;ly:number;lz:number};
export const newCw=():CwState=>({k:0,on:false,x:NaN,y:0,z:0,lx:0,ly:0,lz:0});
const cwSlab=(o:Box)=>o.floor!==undefined&&o.top!==undefined&&o.top-o.floor<=CW.thick&&!pole(o);
/** the floor of the lowest roof slab over (x, z) (footprint grown by `edge`) CW.over..CW.top m over the feet; NaN: none */
export function cwRoofAt(ctx:ArmCtx,x:number,py:number,z:number,edge:number=CW.edge){let f=NaN;
 for(const g of [ctx.canopy,ctx.roofs])if(g)for(const o of g.query(x,z,edge)){if(!cwSlab(o))continue;const fl=o.floor as number;if(fl<py+CW.over||fl>py+CW.top)continue;if(Math.abs(x-o.x)<o.w/2+edge&&Math.abs(z-o.z)<o.d/2+edge&&!(fl>=f))f=fl;}
 return f;}
/** the share of the line a -> q clear of the awning slabs (ArmCtx.canopy: in no other camera box) */
export function cwCanopyFree(ctx:ArmCtx,ax:number,ay:number,az:number,q:{x:number;y:number;z:number}){const g=ctx.canopy;if(!g)return 1;let t=1;
 for(const o of g.query((ax+q.x)/2,(az+q.z)/2,Math.hypot(q.x-ax,q.z-az)/2+1)){const e=segEntry(ax,ay,az,q.x,q.y,q.z,o,.05,o.floor??-50,o.top??99);if(e<t)t=e;}return t;}
/** (1) the spot under the roof over the walker: straight back along heading h first, then along the bearing of the ladder's lens `L`
 *  (a dolly / slide spot beside the wall, lowered under the roof: its look kept, lowered with it); false: no roof / no clear spot */
export function cwUnder(ctx:ArmCtx,px:number,py:number,pz:number,h:number,arm:number,fy:number,out:Pose,L?:Pose):boolean{
 const fl=cwRoofAt(ctx,px,py,pz);if(fl!==fl)return false;const y=Math.min(fl-CW.pad,py+ARM.pivot+CW.headUp);if(y<py+CW.minUnder)return false;
 const q={x:0,y,z:0},dirs:[number,number,number][]=[[-Math.sin(h),-Math.cos(h),Math.min(arm,CW.arm)]];
 if(L){const lx=L.x-px,lz=L.z-pz,ld=Math.hypot(lx,lz);if(ld>CW.armMin)dirs.push([lx/ld,lz/ld,Math.min(ld,CW.arm)]);}
 for(let i=0;i<dirs.length;i++){const [sx,sz,r0]=dirs[i];
  for(let r=r0;r>=CW.armMin-1e-6;r-=CW.step){q.x=px+sx*r;q.z=pz+sz*r;
   if(!legalAt(q.x,y,q.z,ctx,.2,fy,true)||armFree(px,py,pz,q,ctx)<.98||cwCanopyFree(ctx,px,py+ARM.pivot,pz,q)<.98)continue;
   const f2=cwRoofAt(ctx,q.x,py,q.z,.1);if(f2===f2&&y>f2-CW.pad)continue;/* under every slab over the lens too */
   out.x=q.x;out.y=y;out.z=q.z;if(i===0||!L){out.lx=px-sx*CW.ahead;out.ly=py+CW.look;out.lz=pz-sz*CW.ahead;}else{out.lx=L.lx;out.ly=L.ly-(L.y-y);out.lz=L.lz;}return true;}}
 return false;}
/** (2) the crane's height (over the pivot; hl = the lens's level distance to its look point) capped so that its look (CRANE.ahead m on at CRANE.look) is no steeper than CW.pitch (the wide
 *  lens and cwFrame keep the head in frame); NaN: not CW.craneMin m within that */
export function cwCraneCap(hl:number,cy:number){const m=Math.tan(CW.pitch)*hl-(ARM.pivot-CRANE.look);return m<CW.craneMin?NaN:Math.min(cy,m);}
/** (2) + (3) on the finished lens: down its own column to the head-visible height for CW.pitch, then the head kept on screen */
export function cwFrame(D:Pose,ctx:ArmCtx,px:number,py:number,pz:number,fy:number,aspect:number){
 const half=D.fov*Math.PI/360,hx=px-D.x,hz=pz-D.z,hd=Math.hypot(hx,hz);
 /* (4) a lens pulled in onto the head (a wall square behind / a corner: 0.2-0.8 m, the head filled the frame or left it: the museum
    wing 31 frames) rises over the head by up to CW.rise m (a short look down at the walker), only through clear, legal space */
 {const up=CW.rise*clamp01((CW.riseFrom-hd)/(CW.riseFrom-CW.riseFull)),y0=py+ARM.pivot+up;if(up>0&&D.y<y0){let y=y0;for(;y>D.y;y-=.2)if(legalAt(D.x,y,D.z,ctx,.15,fy,true)&&armFree(px,py,pz,{x:D.x,y,z:D.z},ctx)>=.97&&Number.isNaN(cwRoofAt(ctx,D.x,py,D.z,.2))/* no roof over the lens (under one it stays under) */)break;if(y>D.y)D.y=y;}}
 let p=pitchOf(D);
 /* a lens over the head (nearer than CW.sideB) has to look down to see the walker: the limit fades from CW.pitch (at CW.sideB m) to none
    (at CW.sideB - CW.fade m): no step where the lens crosses it */
 const w=clamp01((hd-CW.sideB+CW.fade)/CW.fade),pl=CW.pitch+(1-w)*(Math.PI/2-CW.pitch);
 if(p< -pl){
  const yMax=Math.max(py+CW.lowMin,py+CW.head+hd*Math.tan(Math.min(1.4,pl+CW.keep*half)));
  if(w>0&&D.y>yMax){let y=yMax;for(;y<D.y;y+=.25)if(legalAt(D.x,y,D.z,ctx,.1,fy,true)&&armFree(px,py,pz,{x:D.x,y,z:D.z},ctx)>=.97&&cwCanopyFree(ctx,px,py+ARM.pivot,pz,{x:D.x,y,z:D.z})>=.97)break;
   if(y<D.y)D.y=y;}
  p=pitchOf(D);if(p< -pl){lookAim(D,-pl);p=-pl;}}
 /* (3) the head in frame: vertically (below the bottom edge: look down to it), and sideways (turn the look point toward it) */
 const pw=Math.atan2(py+CW.waist-D.y,Math.max(hd,.05)),ph=Math.atan2(py+CW.head-D.y,Math.max(hd,.05)),lim=CW.keep*half;if(pw<p-lim){p=Math.max(-1.5,pw+lim);lookAim(D,p);}if(ph>p+lim)lookAim(D,Math.min(1.2,ph-lim));/* the waist above the bottom edge (the body in frame); the head below the top wins *//* a lens under an awning, below the head */
 if(hd<CW.keepFrom)return;
 const halfW=Math.atan(Math.tan(half)*aspect),fx=D.lx-D.x,fz=D.lz-D.z,fl=Math.hypot(fx,fz);if(fl<1e-4)return;
 const off=angWrap(Math.atan2(hx,hz)-Math.atan2(fx,fz)),wH=clamp01((hd-CW.keepFrom)/CW.keepFade),limW=CW.keep*halfW+(Math.PI-CW.keep*halfW)*(1-wH)/* a lens near the walker: the bearing swings fast (no yaw steps): faded out */;
 if(Math.abs(off)>limW){const r=off-Math.sign(off)*limW,c=Math.cos(r),s=Math.sin(r);/* the look point turned round the lens by r (yaw) */D.lx=D.x+fx*c+fz*s;D.lz=D.z-fx*s+fz*c;}}
/** (1) eased: the under-roof spot (relative to the walker) blended over the ladder's lens */
export function cwStep(D:Pose,s:CwState,ctx:ArmCtx,px:number,py:number,pz:number,h:number,arm:number,fy:number,dt:number,snap:boolean,U:Pose,tilt?:(U:Pose)=>void){
 const want=cwUnder(ctx,px,py,pz,h,arm,fy,U,D)&&(Math.hypot(D.x-px,D.z-pz)<Math.hypot(U.x-px,U.z-pz)-.3||D.y>U.y+.15);
 if(want&&tilt)tilt(U);/* REL-12: the up tilt on top of the chosen spot */

 if(want){const nx=U.x-px,ny=U.y-py,nz=U.z-pz,lx=U.lx-px,ly=U.ly-py,lz=U.lz-pz;
  if(s.x!==s.x||snap||s.k<.01){s.x=nx;s.y=ny;s.z=nz;s.lx=lx;s.ly=ly;s.lz=lz;}else{const r=1-Math.exp(-CW.follow*dt);s.x+=(nx-s.x)*r;s.y+=(ny-s.y)*r;s.z+=(nz-s.z)*r;s.lx+=(lx-s.lx)*r;s.ly+=(ly-s.ly)*r;s.lz+=(lz-s.lz)*r;}}
 s.on=want;const t=want?1:0;s.k=snap?t:s.k+(t-s.k)*(1-Math.exp(-(t>s.k?CW.inRate:CW.outRate)*dt));if(!want&&s.k<.01){s.k=0;s.x=NaN;}
 if(s.k>0&&s.x===s.x){const k=smoother(s.k);D.x+=(px+s.x-D.x)*k;D.y+=(py+s.y-D.y)*k;D.z+=(pz+s.z-D.z)*k;D.lx+=(px+s.lx-D.lx)*k;D.ly+=(py+s.ly-D.ly)*k;D.lz+=(pz+s.lz-D.lz)*k;}}
/** (5) the arrival heading: h while its arm behind (at the lens height used there: under a roof or Behind's) is CW.arrOk m; else the one of
 *  CW.arrTurns round the walker with the longest clear arm, if it is CW.arrBetter m longer */
export function cwArmAt(ctx:ArmCtx,px:number,py:number,pz:number,h:number){const fl=cwRoofAt(ctx,px,py,pz),y=fl===fl?Math.min(fl-CW.pad,py+ARM.pivot+CW.headUp):py+ARM.pivot+1,sx=-Math.sin(h),sz=-Math.cos(h),q={x:0,y,z:0},fy=ctx.floor?Math.min(py,ctx.floor()):py;
 for(let r=CW.arm;r>=.5;r-=CW.step){q.x=px+sx*r;q.z=pz+sz*r;if(legalAt(q.x,y,q.z,ctx,.2,fy,true)&&armFree(px,py,pz,q,ctx)>=.98&&cwCanopyFree(ctx,px,py+ARM.pivot,pz,q)>=.98)return r;}return 0;}
/** CAM-4 (5; North station phone arrival: a townsperson filled the foreground): a character between the lens (arm a back along h) and the
 *  walker, within CW.folkW m of that line */
export function cwFolkOnLine(ctx:ArmCtx,px:number,pz:number,h:number,a:number){if(!ctx.folk)return false;const sx=-Math.sin(h),sz=-Math.cos(h),L=Math.min(Math.max(a,CW.armMin),CW.arm);
 for(const q of ctx.folk(px+sx*L/2,pz+sz*L/2,L/2+CW.folkW)){const dx=q.x-px,dz=q.z-pz,t=dx*sx+dz*sz;if(t<CW.folkNear||t>L+.5)continue;if(Math.abs(dx*sz-dz*sx)<CW.folkW)return true;}return false;}
export function cwArriveHeading(ctx:ArmCtx,px:number,py:number,pz:number,h:number){const a0=cwArmAt(ctx,px,py,pz,h);
 if(a0>=CW.arrOk){if(!cwFolkOnLine(ctx,px,pz,h,a0))return h;/* CAM-4 (5): room, but a character in the foreground: the nearest turn with room and nobody on the line */
  for(const t of CW.arrTurns){const a=cwArmAt(ctx,px,py,pz,h+t);if(a>=CW.arrOk&&!cwFolkOnLine(ctx,px,pz,h+t,a))return angWrap(h+t);}return h;}
 let best=h,ba=a0;
 for(const t of CW.arrTurns){const a=cwArmAt(ctx,px,py,pz,h+t);if(a>ba+1e-6){ba=a;best=angWrap(h+t);}}return ba>=a0+CW.arrBetter?best:h;}

/** CAM-6 (1; REL-13 phone wall spins: the museum wing / the Nursery / the Corner / the garden house: with the back to a wall, turning on the spot,
 *  the arm behind collapsed to 0.4-0.9 m in 2-3 frames (the lens's bearing crossed the wall's plane), the crane then rose over the head
 *  (-57..-68 deg) and the walker (+1 m) left a portrait frame for ~12 frames): the lens SLIDES round the walker to the nearest bearing with a
 *  free arm (>= need m) on the side it came from, a long, low arm along the wall, looking at the walker's chest (the walker centred). When the
 *  heading has turned past the wall's middle (the other side's edge is the nearer one) the lens swings round the open side to it (<= rate rad/s:
 *  no cut, the walker centred all the way), never over the head. Eased out once the ladder's own arm behind is free again. a2 / c, Behind you,
 *  on foot only (?ctl=a: never called). */
export const CAM6={phoneOnly:true,walk:1,coll:1.2,collFrom:3,hold:0/* REL-14: (3) the walking collapse hold OFF (it was on desktop too: its release stepped the desktop Community Park weave 15.7 deg vs live 2.9; unproven in Node). Was .2 */,drop:1.5,room:1.9,walkNeed:2,walkHd:1.5,walkPitch:-45*Math.PI/180,need:4,need2:2.6,arm:6,step:7.5*Math.PI/180,rate:4.5,minHd:2,steep:-40*Math.PI/180,out:3,inRate:8,outRate:3,chest:1.1,ahead:1.5,y0:1.45,yk:.25,pad:.3,swap:.15,lookRate:12} as const;
export type C6={o:number;sd:number;rel:boolean;k:number;r:number;pb:number;lk:number;mx:number;mz:number;ph:number};
export const newC6=():C6=>({o:0,sd:0,rel:false,k:0,r:0,pb:NaN,lk:0,mx:NaN,mz:0,ph:NaN});
const c6Q={x:0,y:0,z:0};
const c6Y=(ctx:ArmCtx,px:number,py:number,pz:number,x:number,z:number,r:number)=>{let y=py+CAM6.y0+CAM6.yk*r;for(const fl of [cwRoofAt(ctx,px,py,pz),cwRoofAt(ctx,x,py,z,.1)])if(fl===fl)y=Math.min(y,fl-CW.pad);return Math.max(y,py+CW.minUnder);};
/** the free arm (m) along bearing b at the slide's height: the longest legal spot (<= CAM6.arm) the head sees */
export function c6Free(ctx:ArmCtx,px:number,py:number,pz:number,b:number,fy:number){const sx=Math.sin(b),sz=Math.cos(b);
 for(let r=CAM6.arm;r>=.5;r-=.5){c6Q.x=px+sx*r;c6Q.z=pz+sz*r;c6Q.y=c6Y(ctx,px,py,pz,c6Q.x,c6Q.z,r);if(legalAt(c6Q.x,c6Q.y,c6Q.z,ctx,CAM6.pad,fy,true)&&armFree(px,py,pz,c6Q,ctx)>=.98&&cwCanopyFree(ctx,px,py+ARM.pivot,pz,c6Q)>=.98)return r;}return 0;}
function c6Need(ctx:ArmCtx,px:number,py:number,pz:number,bd:number,sd:number,fy:number){let r2=NaN;for(let r=0;r<=Math.PI+1e-6;r+=CAM6.step){const L=c6Free(ctx,px,py,pz,bd+sd*r,fy);if(L>=CAM6.need)return r;if(L>=CAM6.need2&&r2!==r2)r2=r;}return r2;/* a long arm first; else the nearest >= need2 */}
export function cam6Step(D:Pose,s:C6,ctx:ArmCtx,px:number,py:number,pz:number,hh:number,fy:number,dt:number,reset:boolean,on:boolean){
 if(reset||!on){s.o=0;s.sd=0;s.rel=false;s.k=0;s.r=0;s.pb=NaN;s.lk=0;s.mx=NaN;s.ph=NaN;return;}
 const bd=Math.atan2(-Math.sin(hh),-Math.cos(hh)),hd=Math.hypot(D.x-px,D.z-pz),L0=c6Free(ctx,px,py,pz,bd+s.o,fy),blocked=L0<CAM6.need2,bad=blocked||hd<CAM6.minHd||pitchOf(D)<CAM6.steep||s.ph-hd>CAM6.drop/* the ladder's arm pulled in hard in one frame */;s.ph=hd;
 if(!bad&&s.k===0&&Math.abs(s.o)<1e-3){if(hd>.5)s.pb=Math.atan2(D.x-px,D.z-pz);return;}
 if(bad&&s.k<.5&&!s.rel&&s.pb===s.pb){s.o=angWrap(s.pb-bd);s.sd=Math.abs(s.o)>.02?Math.sign(s.o):0;}/* engaging: from the bearing drawn last frame (the yaw governor's offset kept: no yaw step) */
 /* the bearing offset: to the edge on the side in use; past the middle, round the open side to the other edge */
 let oT=s.o;const mv=s.mx===s.mx&&dt>0&&Math.hypot(px-s.mx,pz-s.mz)/dt>CAM6.walk;s.mx=px;s.mz=pz;/* walking (Town's velocity is 0 on production: the walker's own move) */
 if(!s.rel){if(s.sd===0){const a=c6Need(ctx,px,py,pz,bd,1,fy),b=c6Need(ctx,px,py,pz,bd,-1,fy);if(a!==a&&b!==b){oT=0;}else if(b!==b||a===a&&a<=b){oT=a;if(a>0)s.sd=1;}else{oT=-b;if(b>0)s.sd=-1;}/* one side may have no room (NaN) */}
  else if(mv&&c6Free(ctx,px,py,pz,bd,fy)>=CAM6.walkNeed)oT=0;/* walking away: back behind once there is room (no hold) */
  else{const nS=c6Need(ctx,px,py,pz,bd,s.sd,fy),nO=c6Need(ctx,px,py,pz,bd,-s.sd,fy);if(nS===0){oT=0;}else if(nO===nO&&(nS!==nS||nO<nS-CAM6.swap)){s.rel=true;oT=s.sd*(2*Math.PI-nO);}else oT=nS===nS?s.sd*nS:s.o;}}
 else{const nO=c6Need(ctx,px,py,pz,bd,-s.sd,fy);if(nO!==nO){s.rel=false;}else oT=s.sd*(2*Math.PI-nO);}
 if(oT!==oT)oT=s.o;{const d=oT-s.o,m=CAM6.rate*dt;s.o+=Math.max(-m,Math.min(m,d));}if(s.o!==s.o){s.o=0;s.sd=0;s.rel=false;}/* never NaN */
 if(s.rel&&Math.abs(oT-s.o)<1e-3){s.o=angWrap(s.o);s.sd=-s.sd;s.rel=false;}
 if(!s.rel&&Math.abs(s.o)<1e-3&&oT===0){s.o=0;s.sd=0;}
 let L=c6Free(ctx,px,py,pz,bd+s.o,fy);if(L<CAM6.need2&&!mv){const sg=s.sd||1;for(const m of [1,-1,2,-2,3,-3])if(c6Free(ctx,px,py,pz,bd+s.o+sg*m*CAM6.step,fy)>=CAM6.need2){s.o+=sg*m*CAM6.step;L=c6Free(ctx,px,py,pz,bd+s.o,fy);break;}}/* the bearing in use blocked (the edge moved on / a stricter spot than the ladder's): nudged to a free one beside it (<= 3 steps) */
 const act=(bad||Math.abs(s.o)>.02||s.rel)&&!(mv&&hd>=CAM6.walkHd&&pitchOf(D)>=CAM6.walkPitch)&&(L>=CAM6.room||s.rel)/* no room on the slide's bearing: the ladder's own */,b=bd+s.o;/* walking, the ladder's own lens fair: handed back to it (eased out) */L=Math.max(.5,L);
 s.r=s.k<.01||L<s.r?L:s.r+(L-s.r)*(1-Math.exp(-CAM6.out*dt));
 const t=act?1:0;s.k=act&&(blocked||hd<CAM6.minHd)?1:s.k+(t-s.k)*(1-Math.exp(-(t>s.k?CAM6.inRate:CAM6.outRate)*dt));s.lk=s.lk+(s.k-s.lk)*(s.k>s.lk?1-Math.exp(-CAM6.lookRate*dt):1);/* the look eased in (the ladder's look may point 40 deg off the walker: a dolly) */if(!act&&s.k<.01){s.k=0;s.lk=0;s.o=0;s.sd=0;if(hd>.5)s.pb=Math.atan2(D.x-px,D.z-pz);return;}
 const sx=Math.sin(b),sz=Math.cos(b),x=px+sx*s.r,z=pz+sz*s.r,y=c6Y(ctx,px,py,pz,x,z,s.r),k=smoother(s.k),kl=smoother(s.lk);
 D.lx+=x-D.x;D.ly+=y-D.y;D.lz+=z-D.z;/* the look moves with the lens first (kept direction) */D.lx-=(x-D.x)*(1-k);D.ly-=(y-D.y)*(1-k);D.lz-=(z-D.z)*(1-k);
 {/* round the walker (bearing, radius, height: a straight blend cut past the head: 0.5 m), then short of any box on the line */const bL=Math.atan2(D.x-px,D.z-pz),rL=Math.hypot(D.x-px,D.z-pz),bb=bL+angWrap(b-bL)*k,rr=rL+(s.r-rL)*k,X=px+Math.sin(bb)*rr,Z=pz+Math.cos(bb)*rr,Y=D.y+(y-D.y)*k;D.lx+=X-x*k-D.x*(1-k);D.lz+=Z-z*k-D.z*(1-k);D.x=X;D.y=Y;D.z=Z;
  const t=armFree(px,py,pz,D,ctx);if(t<1){const ax=px,ay=py+ARM.pivot,az=pz;D.x=ax+(D.x-ax)*t;D.y=ay+(D.y-ay)*t;D.z=az+(D.z-az)*t;}}
 D.lx+=(px-sx*CAM6.ahead-D.lx)*kl;D.ly+=(py+CAM6.chest-D.ly)*kl;D.lz+=(pz-sz*CAM6.ahead-D.lz)*kl;if(Math.hypot(D.x-px,D.z-pz)>.5)s.pb=Math.atan2(D.x-px,D.z-pz);}

/* ---------------------------------------------------------------- CAM-STATION (Dec 22 2026): the camera at a railway station / halt ------------------ */
/** near / leave: m from the railway's pieces; min / far: m from the chest (never nearer than min; a short arm goes up over the shoulder to far); pad: m kept
 *  off the boxes themselves; in / out: m/s the arm shortens / lengthens; ahead: s the turn and the walk are looked ahead, so the arm is short when it gets there;
 *  side: rad/s to a side when a low roof leaves no room behind; back: 1/s, handing over to the ladder outside the zone */
export const ST_CAM={near:9,leave:11,min:1.8,far:2.1,pad:.14,rMin:.45,in:15,/** m/s, when cut off */rush:30,out:6,ahead:.45,n:10,rise:7,side:5,/** rad/s2 */acc:70,/** the room a side is left / taken with (m) */keep:.2,step:Math.PI/24,scan:10,tau:.06,look:1.5,chest:1.1,back:5} as const;
type StCam={on:boolean;zx:number;zz:number;/** drawn: bearing, radius, height over the feet, the side offset */b:number;r:number;y:number;s:number;/** the rates */sv:number;want:number;w:number;vx:number;vz:number;px:number;pz:number;pb:number;/** leaving */k:number};
const newStCam=():StCam=>({on:false,zx:NaN,zz:0,b:0,r:NaN,y:0,s:0,sv:0,want:0,w:0,vx:0,vz:0,px:NaN,pz:0,pb:0,k:0});
export function stationZone(o:StCam,ctx:ArmCtx,px:number,pz:number){if(!(Math.hypot(px-o.zx,pz-o.zz)<.5)){o.zx=px;o.zz=pz;o.on=!!ctx.obs?.query(px,pz,o.on?ST_CAM.leave:ST_CAM.near).some(b=>(b as {train?:boolean}).train);}return o.on;}
/** the line head -> lens against the boxes as they are (+ pad). armFree keeps ARM.margin (0.4 m) round them: walking along a standing train a car's panel is
 *  within that of the HEAD every metre or so, so every direction was `blocked` and the lens dropped onto the head */
function stSees(ctx:ArmCtx,px:number,py:number,pz:number,x:number,y:number,z:number,fy:number){const P=ST_CAM.pad,hy=py+ARM.pivot,dx=x-px,dy=y-hy,dz=z-pz,r=Math.hypot(dx,dz)/2+P+.1;
 for(const [g,ob] of [[ctx.walls,0],[ctx.roofs,0],[ctx.obs,1]] as const){if(!g)continue;for(const o of g.query((x+px)/2,(z+pz)/2,r)){if(pole(o)||seeThrough(o))continue;const f0=o.floor??-50,t0=o.top??(ob?obsTop(o,fy):fy+12);if(!(t0>f0))continue;
  /* the head itself within the pad of a board / post: that box as it is; within the box (a turned board's box is wider than the board): not that box */
  const at=(q:number)=>Math.abs(px-o.x)<o.w/2+q&&Math.abs(pz-o.z)<o.d/2+q&&hy>f0-q&&hy<t0+q;let p:number=P;if(at(P)){if(at(1e-4))continue;p=0;}const fl=f0-p,tp=t0+p;
  let a=0,b=1;const ax=(q:number,d:number,lo:number,hi:number)=>{if(Math.abs(d)<1e-6){if(q<=lo||q>=hi)a=2;}else{const t0=(lo-q)/d,t1=(hi-q)/d;a=Math.max(a,Math.min(t0,t1));b=Math.min(b,Math.max(t0,t1));}};
  ax(px,dx,o.x-o.w/2-p,o.x+o.w/2+p);if(a<b)ax(pz,dz,o.z-o.d/2-p,o.z+o.d/2+p);if(a<b)ax(hy,dy,fl,tp);if(a<b)return false;}}
 return legalAt(x,y,z,ctx,P,fy,true);}
/** the lens's height over the feet at radius r: along the plain arm (radius R, height Y), a short arm up over the shoulder, under any roof */
function stY(ctx:ArmCtx,px:number,py:number,pz:number,s:number,c:number,r:number,R:number,Y:number){let y=ARM.pivot+(Y-ARM.pivot)*Math.min(1,r/R);const u=clamp01((3.2-r)/2),e=u*u*(3-2*u);if(e>0)y=Math.max(y,y+(1+Math.sqrt(Math.max(0,ST_CAM.far*ST_CAM.far-r*r))+.35-y)*e);
 const X=px+s*r,Z=pz+c*r,cap=(k:ArmCtx,v:number)=>{for(const fl of [cwRoofAt(k,px,py,pz),cwRoofAt(k,X,py,Z,.1)])if(fl===fl)v=Math.min(v,fl-py-CW.pad);return Math.max(v,CW.minUnder);},u0=cap(ctx,y);
 /* a low awning on the house front (South: 1.7 m over the platform) held a short arm down at the player's back: there the lens goes over it, when it is clear of it */
 if(ctx.canopy&&r<ST_CAM.min&&Math.hypot(r,u0-1)<ST_CAM.min){const v=cap({...ctx,canopy:undefined},y);if(v>u0&&!ctx.canopy.query(X,Z,.1).some(o=>Math.abs(X-o.x)<o.w/2+.1&&Math.abs(Z-o.z)<o.d/2+.1&&py+v<(o.top??99)+.1))return v;}
 return u0;}
/** the longest radius the head is seen from on a bearing (NaN = none) */
function stR(ctx:ArmCtx,px:number,py:number,pz:number,b:number,R:number,Y:number,fy:number){const s=Math.sin(b),c=Math.cos(b),ok=(r:number)=>stSees(ctx,px,py,pz,px+s*r,py+stY(ctx,px,py,pz,s,c,r,R,Y),pz+c*r,fy);if(ok(R))return R;
 let hi=R;for(let i=1;i<=ST_CAM.scan;i++){const r=R+(ST_CAM.rMin-R)*i/ST_CAM.scan;if(ok(r)){let lo=r;for(let k=0;k<4;k++){const m=(lo+hi)/2;if(ok(m))lo=m;else hi=m;}return lo;}hi=r;}return NaN;}
export function stationCam(D:Pose,o:StCam,ctx:ArmCtx,px:number,py:number,pz:number,fy:number,dt:number){
 const R=Math.max(.6,Math.hypot(D.x-px,D.z-pz)),Y=D.y-py,b0=Math.atan2(D.x-px,D.z-pz),fresh=!(o.r===o.r)||!(Math.hypot(px-o.px,pz-o.pz)<=LEGAL.jump);dt=Math.max(1e-3,Math.min(dt,.1));
 if(fresh){o.w=o.vx=o.vz=0;o.s=o.sv=o.want=0;}else{const q=1-Math.exp(-dt/ST_CAM.tau),cap=(v:number,m:number)=>Math.max(-m,Math.min(m,v));if(o.k===0)o.s=angWrap(o.b-b0);/* coming in: from the bearing drawn */o.w+=(cap(angWrap(b0-o.pb)/dt,7)-o.w)*q;o.vx+=(cap((px-o.px)/dt,8)-o.vx)*q;o.vz+=(cap((pz-o.pz)/dt,8)-o.vz)*q;}
 o.k=1;o.px=px;o.pz=pz;o.pb=b0;
 const room=(b:number,m:number)=>{const r=stR(ctx,px,py,pz,b,R,Y,fy);if(r!==r)return false;return Math.hypot(r,stY(ctx,px,py,pz,Math.sin(b),Math.cos(b),r,R,Y)-1)>=m;};
 /* behind the player; to the nearest side with room only where there is none (a wall right behind under a low roof) */
 const bA=b0+(fresh?0:o.w*.2)/* where the turn is in a moment: the swing starts before the wall is there */,M=ST_CAM.min+.1,K=ST_CAM.keep;
 if((fresh||o.want===0)?!(room(b0,M)&&room(bA,M)):!(room(b0,M+K)&&room(bA,M+K))){if(o.want===0||!room(bA+o.want,M)){let best=NaN;const g0=Math.sign(o.want||o.s||o.w)||1;for(let i=1;i<=24&&best!==best;i++)for(const g of [g0,-g0])if(room(bA+g*i*ST_CAM.step,M+K)){best=g*Math.min(24,i+1)*ST_CAM.step;if(!room(bA+best,M))best=g*i*ST_CAM.step;break;}if(best===best)o.want=best;}}
 else o.want=0;
 if(fresh){o.s=o.want;o.sv=0;}else{const d=o.want-o.s,v=Math.sign(d)*Math.min(ST_CAM.side,Math.abs(d)*9),m=ST_CAM.acc*dt;o.sv+=Math.max(-m,Math.min(m,v-o.sv));o.s+=o.sv*dt;if(o.want===0&&Math.abs(o.s)<1e-3&&Math.abs(o.sv)<.02)o.s=o.sv=0;}
 const b=b0+o.s,s=Math.sin(b),c=Math.cos(b),now=stR(ctx,px,py,pz,b,R,Y,fy);let r=now===now?now:ST_CAM.rMin;
 if(!fresh){let T=r;if(Math.abs(o.w)>.05||Math.hypot(o.vx,o.vz)>.5)for(let i=1;i<=ST_CAM.n;i++){const t=ST_CAM.ahead*i/ST_CAM.n,f=stR(ctx,px+o.vx*t,py,pz+o.vz*t,b+o.w*t,R,Y,fy);if(f===f)T=Math.min(T,f+ST_CAM.in*t*.6);}
  let n=Math.min(T,o.r+Math.min(ST_CAM.out*dt,Math.max(0,T-o.r)*(1-Math.exp(-6*dt))));const m=o.r-ST_CAM.in*dt;
  if(n<m&&stSees(ctx,px,py,pz,px+s*m,py+stY(ctx,px,py,pz,s,c,m,R,Y),pz+c*m,fy))n=m;
  else{/* cut off at once (a post, a board's end): in fast, not in one frame, as long as the lens itself is in the open: the thing crosses the picture for a tenth of a second */const q=o.r-ST_CAM.rush*dt;if(n<q&&(now!==now/* the player inside a box (Summit's turned house: its box covers part of the platform): no spot is right, no reason to jump */||legalAt(px+s*q,py+stY(ctx,px,py,pz,s,c,q,R,Y),pz+c*q,ctx,ST_CAM.pad,fy,true)))n=q;}r=Math.max(ST_CAM.rMin,Math.min(R,n));}
 let y=stY(ctx,px,py,pz,s,c,r,R,Y);if(!fresh){const m=(Math.hypot(r,o.y-1)<ST_CAM.min?2:1)*ST_CAM.rise*dt,q=o.y+Math.max(-m,Math.min(m,y-o.y));if(Math.abs(q-y)>1e-4&&stSees(ctx,px,py,pz,px+s*r,py+q,pz+c*r,fy))y=q;}
 /* the look: the plain one (turned with the side offset), towards the chest just ahead on a short arm */
 const la=.6+(ST_CAM.look-.6)*clamp01((Math.hypot(r,y-1)-1.3)/.8)/* very near (passing a house wall under its eaves): the player kept in the picture */,e=clamp01((1-r/R)/.6),k=e*e*(3-2*e),cs=Math.cos(o.s),sn=Math.sin(o.s),lx=D.lx-px,lz=D.lz-pz,LX=px+lx*cs+lz*sn,LZ=pz-lx*sn+lz*cs;
 D.x=px+s*r;D.y=py+y;D.z=pz+c*r;D.lx=LX+(px-s*la-LX)*k;D.ly+=(py+ST_CAM.chest-D.ly)*k;D.lz=LZ+(pz-c*la-LZ)*k;o.b=b;o.r=r;o.y=y;}
/** outside the zone: the drawn bearing / radius / height remembered (coming in starts from them) and, just out of it, eased over to the ladder's lens */
export function stationOut(D:Pose,o:StCam,ctx:ArmCtx,px:number,py:number,pz:number,fy:number,dt:number,on:boolean){
 if(!on){o.k=0;o.r=NaN;return;}const bD=Math.atan2(D.x-px,D.z-pz),rD=Math.hypot(D.x-px,D.z-pz);
 if(o.k>0&&o.r===o.r&&Math.hypot(px-o.px,pz-o.pz)<=LEGAL.jump){o.k*=Math.exp(-ST_CAM.back*Math.min(dt,.1));if(o.k<.02)o.k=0;const k=o.k,b=bD+angWrap(o.b-bD)*k,r=rD+(o.r-rD)*k,y=D.y+(o.y+py-D.y)*k,x=px+Math.sin(b)*r,z=pz+Math.cos(b)*r;
  if(k>0&&stSees(ctx,px,py,pz,x,y,z,fy)){const q=angWrap(b-bD),cs=Math.cos(q),sn=Math.sin(q),lx=D.lx-px,lz=D.lz-pz;D.lx=px+lx*cs+lz*sn;D.lz=pz-lx*sn+lz*cs;D.x=x;D.y=y;D.z=z;}else o.k=0;}
 else o.k=0;o.px=px;o.pz=pz;o.pb=bD;o.b=Math.atan2(D.x-px,D.z-pz);o.r=Math.hypot(D.x-px,D.z-pz);o.y=D.y-py;}

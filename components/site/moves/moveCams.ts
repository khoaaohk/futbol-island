import {Vector3,type PerspectiveCamera as Camera} from 'three';
import {SKILL_MOVES,type SkillMove,skillAllContacts,skillEnd} from '@/lib/graphics/librarySkillMoves';
/** The viewer's camera views (shared by SkillMoveViewer and the off-screen visibility tool, so both use the same numbers). */
export type View='front'|'side'|'behind'|'top';
/** `box`: (dec4j) the phone follow window's ground size as a fraction of the default ~1.7 m (smaller = the bean bigger).
 *  `end`: (dec4l) the viewer's clip ends at this move progress (a freeze + fade, no run-out); undefined = play to p 1 + run-out. */
export type Cam={view:View;adj?:Partial<Record<View,{dt?:number;phi?:number}>>;box?:number;
 /** (dec4o) the phone follow window's top (m) for this move (default FOLLOW_TOP, the hips): croqueta frames the whole bean (head in) */
 top?:number;
 /** (dec4r item 3) a gentle camera move during the clip, on the phone's default view only: from progress p0 to p1 (smoothstep) the
  *  view angles turn by dt (mirrored with the foot, like adj) and dphi; held before p0 and after p1 (camArc) */
 arc?:{p0:number;p1:number;dt:number;dphi:number;
  /** (batch3a) a KEYED camera move instead of the one p0..p1 sweep: [p, dt, dphi] keys (offsets from the default view, dt mirrored
   *  with the foot), smoothstep between keys, held outside them (p0 / p1 / dt / dphi are then unused) */
  k?:readonly (readonly [number,number,number])[]}};
// (dec4l item 4) Defaults re-chosen with resume-dec4l/tools/visible.cjs (504 cameras: 3 views x 7 swings x 3 heights, both feet): the
// camera with the most ball + contact-boot visible over the key frames at phone size, minus the defender drawn over the legs.
// Step-over Side (Behind hid half the ball behind the legs .46-.60); croqueta a high Side (the Front ghost sat on touch 1);
// body feint Behind swung further (.9); inside cut a front-quarter Side (the rear three-quarter hid the ball behind the legs in the
// run-in, 29-51 %); outside cut Side as before.
// (dec4o item 3) croqueta: a HIGH FRONT view (phi .35, whole bean: top 1.6): the knock between the feet goes ACROSS the screen (98 %
// of its screen travel; Side showed it toward the camera), the ghost over the ball <= 8 % x opacity, ball >= 92 % visible, head in.
// (dec4o item 4) body feint Behind swung to a rear quarter (dt 1.3): the jog's ball (p .06) was 52 % hidden behind the body at dt .9. Other views keep their earlier adjustments.
// (dec4p item 1) Defaults re-chosen with tests/skill-move-framing.cjs (the PLAYING viewer's frames, whole-bean camera path, both
// phones, both feet): each camera faces the TOUCHING SURFACE (mirrored per foot by camAngles' sd): outside cut a rear quarter on
// the kicking side (the outside of the boot faces it), step-over and body feint a rear quarter on the other side (the take-away is
// the other boot's outside), inside cut from behind (the inside of the boot faces the ball, the ball beyond it). Search tables:
// _recovery-nov20/skill-moves/resume-dec4p/search/.
export const MOVE_CAM:Partial<Record<SkillMove,Cam>>={croqueta:{view:'front',adj:{side:{dt:0,phi:.8},front:{dt:.75,phi:1.35},behind:{dt:1.23,phi:.6}},arc:{p0:.3016,p1:.5556,dt:.7,dphi:.1}},stepover:{view:'behind',adj:{side:{dt:-.3,phi:1.1},behind:{dt:.83,phi:1.1}}},scissors:{view:'behind',adj:{side:{dt:-.3,phi:1.1},behind:{dt:-.5,phi:1}}},bodyFeint:{view:'behind',adj:{behind:{dt:.83,phi:1.23}}},insideCut:{view:'behind',adj:{side:{dt:-.6,phi:1.1},behind:{dt:-.07,phi:1.35}}},outsideCut:{view:'behind',adj:{behind:{dt:-.37,phi:1.1}}}};
// (batch3, Dec 5) BATCH 3 moves' default views, searched with tests/skill-move-framing.cjs CAMS= (both feet, 390 + 375). Kept in their
// own statement so the three batches merge without touching the line above. Fake shot: a LOW rear quarter on the kicking side
// (behind dt .1, phi 1.45): the backswing comes toward the camera, the inside of the boot faces it at the cut (boot 100 %), the
// ball clear of the standing leg after the cut (>= 70 %).
// (b3c, Dec 5) the Cruyff turn's default view, searched with tests/skill-move-framing.cjs CAMS= (both feet, 390 + 375), in its own
// statement so the batch-3 builders merge without touching the lines above.
Object.assign(MOVE_CAM,{cruyffTurn:{view:'side',adj:{side:{dt:.3,phi:1.35}}}} satisfies Partial<Record<SkillMove,Cam>>);
// (roulette, Dec 5 2026) a FIXED side view from the side of the first (dragging) sole, a little high (phi .95): the camera never orbits
// with the spin; both sole touches show the sole on top of the ball and the run-out touch shows the boot (framecheck c), mirrored per foot.
Object.assign(MOVE_CAM,{roulette:{view:'side',adj:{side:{dt:-3.4,phi:1.15}}}} satisfies Partial<Record<SkillMove,Cam>>);
// (batch3a, Dec 5: the builder's own look found the ball HIDDEN behind the bean p 0-.17 from that low rear view, the wind-up seen only
// from behind and the ghost's block behind the bean) a KEYED camera move, searched with tests/skill-move-framing.cjs (the new
// whole-clip check bv: ball >= 60 % visible on every frame) + a / c / o / al / i, both feet, both phones: the run-up from a HIGH rear
// quarter on the STANDING-foot side (dt -1, phi 1: the ball beside the body from the first frame, the defender beside him), held
// through the plant; the wind-up seen as the view swings round behind (the heel drawn up, the foot stopping over the ball); the
// cut from the low rear quarter on the kicking side (dt .1, phi 1.45: the inside of the boot faces the lens); after the cut it
// eases round to the kicking side (dt .4) so the pushing-off standing leg does not hide the ball in the run-out.
// (batch3d) margin at the cut: the camera eases back toward behind (dt .65) for the cut itself (.47-.53: the shin no longer
// hides the ball, 81 % visible at the touch, was 70 %), then on round to the kicking side as before.
Object.assign(MOVE_CAM,{fakeShot:{view:'behind',adj:{behind:{dt:-1,phi:1}},arc:{p0:0,p1:1,dt:0,dphi:0,k:[[0,0,0],[.2,0,0],[.245,-.15,-.05],[.3,0,.1],[.36,.4,.55],[.42,.95,.55],[.47,.65,.45],[.53,.65,.45],[.6,1.1,.45],[.7,1.4,.35]]}}} satisfies Partial<Record<SkillMove,Cam>>);
// (batch3a) drag back: a HIGH SIDE view on the dragging foot's side (side, phi 1). (batch3d, al gated on the whole clip) From the
// side the near forearm lay across the near thigh on ~99 frames whatever the arms did (a high side camera projects the near arm down
// onto the legs). Now keyed: the REAR QUARTER (dt 1.2) for the sole on the ball, the roll and the start of the turn (the arms out
// beside the body, sole boot 100 %, ball >= 80 % every frame), swinging with the turn to the front quarter for the outside touch
// (boot 100 %) and sinking lower (dphi +.3) for the run-out, where the bent run swing stays clear of the legs (min 0.44 forearm widths).
Object.assign(MOVE_CAM,{dragBack:{view:'side',adj:{side:{dt:0,phi:1}},arc:{p0:0,p1:1,dt:0,dphi:0,k:[[0,1.2,0],[.42,1.2,0],[.74,-.75,.15],[.92,-.9,.3]]}}} satisfies Partial<Record<SkillMove,Cam>>);
// (nutmeg2, Dec 5 2026) nutmeg: a rear quarter on the KICKING side, a little high (behind dt -1.15, phi 1.1): the inside of the poking
// boot faces the ball on the near side (poke 100 % boot, 77 % ball), the defender's open feet and the ball rolling between them are
// beyond it, and the run-out touch with the other foot is seen past the body (100 %). Searched with tests/skill-move-framing.cjs CAMS
// (_recovery-nov20/skill-moves/nutmeg2-dec5): straight behind / high behind hid the ball under the body at the start; the front
// quarters (either side) put the ghost over the bean and hid the poking boot; the pass side hid the poking boot behind the ball.
// (nutmeg2-dec6) RESTAGED: the attacker goes round on the CAMERA side, so the camera starts SIDE-ON on the kicking side (poke boot
// 100 %, the ball rolling between the legs), and swings ~80 deg toward the FRONT (a little higher) as he goes round, so attacker and
// defender stand side by side on screen (gs) and the ball ahead of the runner is never behind him; it swings back to the side for the
// collect (the boot in front of the ball). Searched with tests/skill-move-framing.cjs (nutmeg2-dec6/tools/fr.sh).
Object.assign(MOVE_CAM,{nutmeg:{view:'side',adj:{side:{dt:0,phi:1.1}},arc:{p0:0,p1:1,dt:0,dphi:0,k:[[0,0,0],[.36,.25,0],[.47,-.5,-.1],[.62,-1.4,-.2],[.75,-1.4,0],[.95,-.3,0],[1.2,0,0]]}}});
// (b5, Dec 5 2026) elastico: see the searched default below (EL_CAM)
/** (night2, Dec 5 2026, audit dec5g note 2) per-move view lists: a move listed here offers ONLY these views in the viewer's View menu
 *  (every other move: front, side, behind, top). Elastico: Behind hides the ball under the body at both touches. */
export const MOVE_VIEWS:Partial<Record<SkillMove,readonly View[]>>={elastico:['front','side','top']};
/** (pub3, Dec 6 2026, audit H) the same for the solo (air) skills, by solo id: Behind hides the ball under the body for the whole
 *  crossover and the whole toe stall, so those two offer front, side and top only. */
export const SOLO_VIEWS:Readonly<Record<string,readonly View[]>>={crossover:['front','side','top'],toeStall:['front','side','top']};
Object.assign(MOVE_CAM,{elastico:{view:'front',adj:{front:{dt:-1.6,phi:1.3}},arc:{p0:0,p1:1,dt:0,dphi:0,k:[[0,.35,0],[.25,.2,0],[.45,0,0],[.7,-.3,0],[1,-.7,0],[1.25,-.8,0]]}}} satisfies Partial<Record<SkillMove,Cam>>);
// (dec4q item 3) inside cut from behind a little higher (phi 1.1 -> 1.35): the ball at the cut was 70-73 % visible (the inside of the
// boot and the shin in front of it), now 83-86 % (run-out touch 77-80 %), the boot still 100 %, the bean 51-56 % of the stage.
// (scissors-dec5, audit dec5a) scissors re-keyed as its own move (the kicking boot circles outside -> front -> across, its OWN outside
// takes the ball): a rear quarter on the KICKING side, higher (behind dt -.5, phi 1.0): the circling boot >= 94 % visible on every
// frame of the circle (framecheck cv), the touching boot 100 %, the ball >= 94 % (search: scissors-dec5/gate/cam-search.txt).
// Behind, every move: higher and a little off the kicking side, so the ball shows between the legs instead of under the body.
export const BEHIND={dt:.2,phi:.86};
// (dec4r item 3, audit dec4e: croqueta "a big egg on short legs" from high behind, knock 1's boot not seen) croqueta: a LOW FRONT
// quarter on the side the knock travels from (front dt .75, phi 1.35: ~13 deg above the grass, a player's proportions) that turns
// gently (arc: 40 deg round toward the side + 6 deg lower, smoothstep from knock 1 to knock 2): knock 1's inside surface meeting the
// ball is seen from the front quarter, knock 2's and the run-out touch from the side. No single view shows both knocks low: the
// two inside surfaces face opposite ways and from the front the ball hides one boot (search: resume-dec4r/croqueta-search.txt).
/** The base angles of a view (theta round the move's start frame, phi from straight up), before a move's `adj`. */
export const viewBase=(v:View,sd:number)=>v==='front'?{theta:0,phi:1.1}:v==='side'?{theta:sd*Math.PI/2,phi:1.08}:v==='behind'?{theta:Math.PI,phi:1.05}:{theta:sd*.35,phi:.16};
export const camAngles=(move:SkillMove|undefined,v:View,sd:number,solo=false)=>{const a=viewBase(v,sd),cam=move&&!solo?MOVE_CAM[move]:undefined;
 const j=cam?.adj?.[v]??(v==='behind'&&!solo?BEHIND:undefined);if(j){a.theta+=sd*(j.dt??0);if(j.phi!==undefined)a.phi=j.phi;}return a;};
/** (dec4l, audit dec4c P2 "every ending reads as chasing a loose ball") Where the viewer's clip of a ground move ENDS (move
 *  progress): the take-away touch + 0.25 s (the burst's first strides, the ball just leaving the boot), and never before the
 *  last teaching step has had 0.06 of the move on screen. The clip then holds that frame and fades (no run-out is shown), so the
 *  bean is never seen jogging behind a loose ball. Why not a second touch in stride: the library rig has no contact / lock track
 *  after the move (see resume-dec4l/HANDOFF.md item 1). The gate still plays the whole move + run-out (the motion is unchanged). */
export const CLIP_TAIL_S=.25;
/** (dec4m) A move with a solved run-out (touches in the gait: the second touch in stride) plays to just after that touch (skillEnd)
 *  and then holds + fades; the take-away cut below stays the fallback for a move without one. */
/** (dec4p item 3, audit dec4d: body feint / croqueta ended with the ball ~0.5 m+ ahead) A solved run-out's hold frame: the run-out
 *  touch + HOLD_AFTER_TOUCH s, i.e. the frame just after the boot has played the ball, while it is still at his feet (<= 0.6 m from
 *  the hips, checked by tests/skill-move-framing.cjs f), never past the solved end. The motion is unchanged; only where the clip stops. */
export const HOLD_AFTER_TOUCH=.05;
const _ends=new Map<SkillMove,number>();
export const clipEnd=(move:SkillMove):number=>{const s=SKILL_MOVES[move];const e=skillEnd(move);if(e>1){let v=_ends.get(move);if(v===undefined){const t=skillAllContacts(move).filter(c=>c.p>1);v=t.length?Math.min(e,t[t.length-1].p+HOLD_AFTER_TOUCH/s.seconds):e;_ends.set(move,v);}return v;}if(!s?.ball||!s.contacts.length||!s.steps?.length||!MOVE_CAM[move])return 1;
 const last=s.contacts[s.contacts.length-1].p,lastStep=s.steps[s.steps.length-1].p;return Math.min(1,Math.max(last+CLIP_TAIL_S/s.seconds,lastStep+.06));};
/** (dec4l item 3c, audit dec4c P3 "the ghost overlaps the key beat in 4 of 5 default views") How much the ghost defender hides the
 *  move on screen, 0..1 (1 = thin it to a faint outline): its silhouette (centre `g` at 0.75 m, ~0.42 m half-width) overlaps the
 *  bean's legs, the bean's body or the ball (`pts`) in this camera, WHETHER IT STANDS NEARER THE CAMERA OR BEYOND (the dec4i rule
 *  only thinned it when nearer, so it stayed solid behind the bean's torso in the body feint's sell). A continuous function of the
 *  frame's geometry, so stills, seeks and the visibility tool agree. */
export function ghostFade(cam:Camera,g:Vector3,pts:readonly Vector3[]):number{
 // two points down the ghost: its body (0.75 m) and its legs (0.2 m), so a ball beside its feet counts too
 const dG=g.distanceTo(cam.position),tx=Math.tan(cam.fov/2*Math.PI/180)*cam.aspect,half=.42/(Math.max(.5,dG)*tx);let k=0;
 const sm=(a:number,b:number,v:number)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
 for(const gy of [g.y,.2]){_gp.set(g.x,gy,g.z).project(cam);
  for(let i=0;i<pts.length;i++){_gq.copy(pts[i]).project(cam);const nd=Math.hypot(_gq.x-_gp.x,(_gq.y-_gp.y)/Math.max(1e-3,cam.aspect)*.6)/half,ball=i===pts.length-1&&pts.length>2;k=Math.max(k,ball?sm(BALL_FADE[0],BALL_FADE[1],nd):sm(1.8,1.1,nd));}}return k;}
/** (dec4q item 1) the ball's own thinning ramp (in ghost half-widths, start -> full): wider than the bean's (1.8 -> 1.1), so the
 *  ghost is already a faint outline (<= 8 % body) when the ball's disc reaches its DRAWN silhouette (framecheck i2: 0 frames over
 *  3 % of the ball on a ghost drawn > 10 %; with 1.8 -> 1.1 the step-over's ball crossed a 67-11 % ghost .36-.51). */
export const BALL_FADE=[2.3,1.5];
const _gp=new Vector3(),_gq=new Vector3();
/** (dec4q item 1b, audit dec4d: "the ball rolls over the ghost after the take-away", step-over .63-.83) Once the take-away touch
 *  (the move's last contact) has beaten the defender, the ghost fades OUT: full until GHOST_OUT_LEAD s before that touch, gone
 *  GHOST_OUT_S s after it (smoothstep), before the ball's screen path reaches it. 0..1, multiplies the ghost's opacity; a pure
 *  function of progress (stills, seeks and framecheck agree). Per-move times in GHOST_OUT (s before, s after the touch). */
export const GHOST_OUT_S=.1,GHOST_OUT_LEAD=.04;
// (scissors-dec5, audit dec5a POLISH 'the ghost is gone before the take-away, defender beaten is never shown') the scissors' ghost
// stays drawn, wrong-footed on the side of the fake, ~0.35 s after the take-away (the ball leaves the other way, never over it: framecheck i / i2)
const GHOST_OUT:Partial<Record<SkillMove,[number,number]>>={scissors:[.04,.35]};
// (roulette2, Dec 5 2026) the roulette's beaten defender chases from behind: [-.95, 1.3] s around the last touch (was gone at p .61)
Object.assign(GHOST_OUT,{roulette:[-.55,.85]} satisfies Partial<Record<SkillMove,[number,number]>>);
// (batch3d) the fake shot's defender is seen SOLD and BEATEN: drawn full until 0.3 s after the cut (lead -.3: the fade starts after
// the touch), gone 0.5 s after it
Object.assign(GHOST_OUT,{fakeShot:[-.3,.5]});
export function ghostOut(move:SkillMove,p:number):number{const s=SKILL_MOVES[move];const gs=GHOST_STAY[move];if(gs?.out){const u=Math.min(1,Math.max(0,(p-gs.out[0])/Math.max(1e-6,gs.out[1]-gs.out[0])));return 1-u*u*(3-2*u);}if(!s?.contacts.length||gs)return 1;const [lead,after]=GHOST_OUT[move]??[GHOST_OUT_LEAD,GHOST_OUT_S];
 const t=s.contacts[s.contacts.length-1].p,a=t-lead/s.seconds,b=t+after/s.seconds,u=Math.min(1,Math.max(0,(p-a)/Math.max(1e-6,b-a)));return 1-u*u*(3-2*u);}
/** (dec4l item 5, audit dec4c P5 "the bean fills ~35-40 % of the stage; the boot is too small to see which part touches") The phone
 *  follow window's height (m): the grass to the hips, so legs + ball fill the frame and the head may crop (was 1.45, the shoulders). */
export const FOLLOW_TOP=.8;
const _arc0=[0,0] as const;
/** (dec4r item 3) the clip's camera move at progress p (MOVE_CAM arc): [dtheta, dphi] added to the default view's angles on a phone */
export function camArc(move:SkillMove|undefined,v:View,p:number,sd:number):readonly [number,number]{const c=move?MOVE_CAM[move]:undefined,a=c?.arc;if(!a||v!==c!.view)return _arc0;
 if(a.k)return camArcKeys(a.k,p,sd);
 const u=Math.min(1,Math.max(0,(p-a.p0)/Math.max(1e-6,a.p1-a.p0))),k=u*u*(3-2*u);return [sd*a.dt*k,a.dphi*k];}

// ---------------------------------------------------------------------------------------------- (batch 4) juggling cameras
/** (Dec 5 2026, the juggling foundation) Default cameras for the air moves (solo clips on libraryJuggle.ts). Each view's angles are
 *  the shared viewBase plus a per-move adjustment: `dt` turns the camera toward the TRICK foot's side (mirrored per foot by sd),
 *  `phi` = the polar angle (1.57 = level with the grass). LOW three-quarter (batch 4b: phi 1.4 = 10 deg above level, 40-57 deg off
 *  the front): a laces touch seen from the front at ball height hides the boot BEHIND the ball, so the camera looks across the boot's
 *  top, both feet's touches read, the whole flight to the apex, never the ball behind a leg (tests/skill-move-framing-air.cjs c). */
export const SOLO_CAM:Readonly<Record<string,{[v in View]?:{dt:number;phi:number}}>>={
 lacesKeepUps:{front:{dt:.9,phi:1.4}},
 thighKeepUps:{side:{dt:-.17,phi:1.45}},// fix-air: a little lower, the flat top of the thigh shows under the ball (framing-air c 100 %)
 alternatingKeepUps:{front:{dt:1,phi:1.4}},
 aroundWorld:{front:{dt:.8,phi:1.4}},// batch 4c: .8 (the lower, further-out pop hid 31 % of the boot top at .7)
 footThighLadder:{side:{dt:-.17,phi:1.45}},
 toeBounce:{front:{dt:1.3,phi:1.45}},
 crossover:{front:{dt:.7,phi:1.4}},
 toeStall:{front:{dt:.9,phi:1.4}},// night2: the stall rests on the same laces contact as laces keep-ups: the same low three-quarter
};
export const soloCamAngles=(id:string,v:View,sd:number)=>{const a=viewBase(v,sd),j=SOLO_CAM[id]?.[v];if(j){a.theta+=sd*j.dt;a.phi=j.phi;}return a;};
/** (batch3a) a keyed camera move (Cam.arc.k): [dtheta, dphi] at progress p, smoothstep between the keys, held outside them */
export function camArcKeys(K:readonly (readonly [number,number,number])[],p:number,sd:number):readonly [number,number]{
 if(p<=K[0][0])return [sd*K[0][1],K[0][2]];for(let i=1;i<K.length;i++)if(p<=K[i][0]){const a=K[i-1],b=K[i],u=(p-a[0])/Math.max(1e-6,b[0]-a[0]),k=u*u*(3-2*u);return [sd*(a[1]+(b[1]-a[1])*k),a[2]+(b[2]-a[2])*k];}
 const l=K[K.length-1];return [sd*l[1],l[2]];}
/** (nutmeg, Dec 5 2026) THE DEFENDER IS THE MOVE: a per-move exception to "thin the ghost when it hides the move, fade it out after the
 *  take-away". For these moves the ghost stays drawn for the whole clip and the run-out (ghostOut = 1) and its thinning is capped
 *  (`thin`: the most of ghostFade's 0..1 it takes; 1 - .92 x thin of its body opacity stays), so the dark navy defender with its
 *  feet apart reads on every frame. The camera is chosen so the ghost is never drawn over the ball outside the short window in which
 *  the ball rolls between its feet (tests/skill-move-framing.cjs: BA_SKIP).
 *  (nutmeg2) `out`: [p0, p1] the ghost fades out over this progress window (smoothstep), once the attacker is past him and he has
 *  turned to chase: the follow camera then runs on with the attacker and the beaten defender would sit under the control bar. */
export const GHOST_STAY:Partial<Record<SkillMove,{thin:number;out?:[number,number]}>>={nutmeg:{thin:.35,out:[.62,.72]}};
/** the viewer's thinning for a move: ghostFade's k, capped for a GHOST_STAY move */
export const ghostThin=(move:SkillMove|undefined,k:number)=>{const g=move?GHOST_STAY[move]:undefined;return g?Math.min(g.thin,k):k;};

import {beanMathOn,splineKeys} from './beanMath';
// Skill moves for the procedural player rig (docs/player-moves/MOVES.md; hooks in docs/bean-characters/CONTRACT.md,
// "Skill moves lane"). Pure maths, no three.js and no allocation per frame.
//
// A move is authored once for `side = +1` (the active foot is the rig's `right-*` leg, +x) and mirrored for −1.
// The rig reads `PlayerMotion.skill = {type, progress, side}` and this module writes the pose into the rig's
// one-shot reaction channels (the same channels lane B's reactions and signature moves use), so the existing leg
// solver, foot locks, spine and arm blending do the rest:
//   • legs: a rig-local ankle target per leg (x, z, lift, toe) with a weight; a weight-bearing ("hold") leg is
//     world-planted by the rig's kick-support lock, so the body can turn and travel over it;
//   • body: pelvis drop/pitch/yaw/roll, torso pitch/yaw/roll, chest arch, head pitch/yaw/roll;
//   • arms: shoulder x/z and elbow targets per arm.
// The host owns the root: it moves the player by `skillFrame` (travel + heading, in the frame the move started in)
// and the ball by `skillBall`. `applySkill` does both in one call. Every ball contact is pinned at module load:
// the touching boot's keyframe is solved from the ball path, so boot and ball meet by construction
// (tests/skill-moves.cjs checks it on the solved rig).
//
// Teaching purpose (AGENTS.md): each move is a named, real football skill with a coaching line (`teach`) and its
// history where it is verified (`history`), so a child sees HOW a dribbler beats a defender, protects the ball or
// checks their shoulder, and can name the move.

export type SkillMove='bodyFeint'|'stepover'|'scissors'|'cruyffTurn'|'dragBack'|'croqueta'|'elastico'|'roulette'|'rainbowFlick'|'shield'|'shoulderCharge'|'scan'
  // Batch 2 (docs/player-moves/MOVES.md § F): turns, finishing, defending, goalkeeping and celebrations.
  |'insideCut'|'outsideCut'|'fakeShot'|'nutmeg'|'chipShot'|'trivela'|'toePoke'|'finesseShot'|'knuckleball'|'blockTackle'|'pokeTackle'
  |'keeperThrow'|'keeperRoll'|'keeperPunt'|'airplane'|'kneeSlide'|'thankPasser'|'highFive'|'fistBump';
/** `progress` 0 → 1 over `SKILL_MOVES[type].seconds`; `side` is the active foot (−1 left rig leg, +1 right). */
export type SkillMotion={type:SkillMove;progress:number;side:-1|1};
export type SkillSurface='inside'|'outside'|'sole'|'toe'|'heel'|'flick'|'toeLift'|'laces'|'instep';
/** What a move teaches (the preview groups its arrows by it). */
export type SkillGroup='dribble'|'shoot'|'defend'|'keeper'|'celebrate'|'vision';
/** `to` (optional): the touch is a ROLL that lasts until this progress: the boot stays on the ball (a sole drag) and the ball moves with it. */
export type SkillContact={p:number;leg:'s'|'o';surface:SkillSurface;to?:number;
  /** (dec4m) a touch IN STRIDE: the leg is the gait's (no keys), the rig steers its stride so this boot arrives in late swing at p */
  gait?:1;
  /** (dec4n) the gait phase its boot is steered to (default the rig's GAIT_TOUCH) */
  ph?:number;
  /** (roulette, Dec 5 2026) metres the contact track's target sits INTO the ball while the boot is on it (default 0), and the extra
   *  press the clearance then allows: a sole carried through a fast spin is drawn ~2-5 mm high of the clearance model's boot (the
   *  drawn pitch / roll lag a frame); this seats the drawn sole on the crown. Only moves that set it take the new path. */
  sink?:number;
  /** (roulette) a sole's approach: the speed (m/s) it comes DOWN onto the ball (default 0.8). Slower = the drawn boot stays on its
   *  exact track through the landing at 1/240 s (0.8 m/s stopping in one 1/240 s step is past the follower's exact-track limit). */
  down?:number};
/** A named teaching step (the move library's pages and 3D viewer, Nov 26 2026): starts at progress `p`; `show` is the
 *  progress of its still picture (default `p`). Steps rise, sit inside the move, and every contact falls in one. */
export type SkillStep={p:number;name:string;say:string;show?:number};
export type SkillSpec={
  label:string;seconds:number;group:SkillGroup;
  /** Start of the action, follow-through and recovery (anticipation runs from 0 to the first). */
  phases:readonly [number,number,number];
  contacts:readonly SkillContact[];
  priority:1|2|3;teach:string;history?:string;trigger:string;
  /** true: a ball move (skillBall returns a position); false: body only (scan, shoulder charge). */
  ball:boolean;
  /** The host may freeze progress inside this window to hold the pose (shield). */
  holdWindow?:readonly [number,number];
  /** Teaching steps, the single source for the page text and the viewer's step buttons (text and 3D never disagree). */
  steps?:readonly SkillStep[];
  /** The move library viewer's ghost defender (Nov 26 2026): where a real defender stands and how it reacts (see DEFENDERS). */
  defender?:SkillDefender;
};
/** A ghost defender's pose: `set` = low side-on defending stance, `lunge` = steps in and stabs a foot at the ball,
 *  `lean+` / `lean-` = weight shifted toward start-frame +x / −x (biting on a fake), `chase` = turned and running. */
export type DefenderPose='set'|'lunge'|'lean+'|'lean-'|'chase'|'wide';
/** One defender key: at progress p, the defender's centre (x, z, start frame of side +1: +z is the attacker's forward, +x
 *  the side of the move's active rig leg), `face` (its rotation about y: π faces the attacker, π/2 faces +x) and its pose. */
export type DefenderKey=readonly [p:number,x:number,z:number,face:number,pose:DefenderPose];
export type SkillDefender={keys:readonly DefenderKey[]};
export const SKILL_BALL_RADIUS=.19;
/** Rig-frame metres from the ankle joint to the ball centre for each boot surface (σ = +1 for a +x leg). */
const SURFACE:Record<SkillSurface,(σ:number)=>[number,number,number]>={
  // (Polish, Nov 26 2026) inside / outside / sole / toe are solved against the drawn boot (skillClearance.ts BOOT_ELLIPSOID) and a
  // 10 % thicker shin: the ball presses the boot by 3 mm and clears the shin, so it sits against the instep IN FRONT of the ankle
  // (z .2: the front of the instep), never round the lower leg (owner: "the foot is going through the ball"). Solver: skill-moves/polish/calib.cjs.
  inside:σ=>[-σ*.187,.1,.2],outside:σ=>[σ*.187,.1,.2],sole:()=>[0,-.279,.052],toe:()=>[0,.115,.315],
  heel:()=>[0,.115,-.26],flick:()=>[0,.2,-.16],toeLift:()=>[0,.13,.3],laces:()=>[0,.03,.24],
  // (dec4m) a DRIBBLE touch on the laces with the toe pointed down (touches in the gait): solved against the drawn boot ellipsoid, the
  // ball centre .19 m out along the normal of the top of the forefoot near the toe (z .13). With the toe down .6 rad the ball sits
  // ~.27 m ahead of an ankle ~.13 m up (where the gait's boot is in late swing anyway) and the shin clears it.
  instep:()=>[0,.198,.188],
};
export const skillSurfaceOffset=(surface:SkillSurface,legSide:number):[number,number,number]=>SURFACE[surface](legSide);
/** Authored foot yaw (radians, + toe out, for that leg) at progress p: 0 when the move has none or feet are off. */
export const skillFootYaw=(type:SkillMove,p:number,leg:'s'|'o')=>{const L=MOVES[type][leg];STOPS=MOVES[type].stops;return FEET&&L?.yaw?ks(p<0?0:p,L.yaw):0;};
/** Reaction channel layout (mirrors REACT in player.ts; tests/skill-moves.cjs asserts they match). */
export const SKILL_CHANNELS={pelvisPitch:0,pelvisYaw:1,pelvisRoll:2,pelvisDrop:3,torsoPitch:4,torsoYaw:5,torsoRoll:6,headPitch:7,headYaw:8,headRoll:9,chestArch:10,lumbarBend:11,toesUp:12,hold:13,arm:14,leg:22,foot:34,size:38} as const;
/** (Feet, batch C) Dev switch: `?feet=0` restores the old flat, forward-pointing boots (no foot yaw / roll, no heel-toe gait,
 *  old plant spot) for a side-by-side comparison. Read once at module load; always on outside a browser. */
export const FEET=!(typeof location!=='undefined'&&typeof URLSearchParams!=='undefined'&&new URLSearchParams(location.search).get('feet')==='0');

/** (Polish 3) Authored boot pitch (toe, + = pointed) and roll at p for a library move's leg: the touch surface turns with them. [0,0] otherwise. */
export const skillFootTilt=(type:SkillMove,p:number,leg:'s'|'o'):[number,number]=>{const d=MOVES[type],L=d[leg];return FEET&&L&&d.spec.steps?[L.toe?kf(p<0?0:p,L.toe):0,L.roll?kf(p<0?0:p,L.roll):0]:[0,0];};
type K=number[];
const smooth=(v:number)=>{const t=v<0?0:v>1?1:v;return t*t*(3-2*t);};
/** (polish2, Dec 5 2026; audits dec4f/dec5d/dec5f "zombie arm": a stiff arm pointing straight forward in the run-out) THE shared
 *  run-out arm swing of every `armRun` move: from p 1 its own carriage blends (over `blend` s) into this bent sprint swing opposite
 *  the legs: upper arm near the body (sz), swinging fore / aft (amp around sx), elbow near 90 deg (el), hands between hip and chest.
 *  The per-move armRun's high abduction (sz 1.2-1.85) only ROLLED the arm (forearm forward = the "zombie" arm from behind). */
const RUN_OUT={sx:-.5,sz:.95,el:-1.9,amp:.45,elS:.2,fx:-.5,fe:-.8,rest:[-.4,.9,-1.9] as [number,number,number],blend:.4};
const _ro=new WeakMap<object,typeof RUN_OUT>(),runOutOf=(o:Partial<typeof RUN_OUT>)=>{let v=_ro.get(o);if(!v)_ro.set(o,v={...RUN_OUT,...o});return v;};
/** Smoothstep keyframes [t0,v0,t1,v1,…]; holds the end values outside. */
const kf=(p:number,k:readonly number[])=>{if(p<=k[0])return k[1];for(let i=2;i<k.length;i+=2)if(p<=k[i]){const a=k[i-2];return k[i-1]+(k[i+1]-k[i-1])*smooth((p-a)/(k[i]-a||1));}return k[k.length-1];};
/** (Maths phase 1) Pose channels run through the keys as a monotone cubic spline (continuous velocity, no overshoot, the key
 *  values themselves unchanged) instead of stopping at every key. Root travel, heading, blend weights and the support switch keep
 *  `kf`: their timing is gameplay. `STOPS` = the current move's explicit hold times (MoveDef.stops). `?math=0` = `kf`. */
let STOPS:readonly number[]|undefined;
/** HOLD flag for a whole move: every key is reached at rest (the smoothstep it was authored on). */
const HOLD_ALL:number[]=[];
const ks=(p:number,k:readonly number[])=>beanMathOn()&&STOPS!==HOLD_ALL?splineKeys(p,k,STOPS):kf(p,k);
const PIN=NaN;
/** `yaw`: the boot turns OUT (+) or IN (−) about the ankle, radians; `roll`: + lifts the boot's OUTSIDE edge (the sole shows
 *  to the outside), − lifts the inside edge (the outside of the boot leads). Both are per leg, mirrored with the leg. */
type LegDef={w:K;x?:K;z?:K;lift?:K;toe?:K;yaw?:K;roll?:K};
type ArmDef={w:K;sx:K;sz:K;el:K};
type Body=Partial<Record<'pelvisDrop'|'pelvisPitch'|'pelvisYaw'|'pelvisRoll'|'torsoPitch'|'torsoYaw'|'torsoRoll'|'headPitch'|'headYaw'|'headRoll'|'chestArch',K>>;
/** Ball waypoint [p, x, y, z, ease to the next, bend]: h hold, s smooth, l linear, o ease-out (a pushed ball), b ballistic.
 *  `bend` (ballistic only, metres, + toward the side +1 leg) bows the flight sideways: a curled or swerving strike. */
type BallKey=[number,number,number,number,'h'|'s'|'l'|'o'|'b'|'r',number?,1?];
/** (dec4g, audit A22 "ball truth between touches") Grass rolling deceleration, m/s^2. A football on mown grass slows by
 *  rolling resistance mu*g with mu ~ .05-.15 (0.5-1.5 m/s^2) plus a little air drag; .8 sits inside that and inside A22's band
 *  (0.2-1.5). Key ease 'r' = a ROLLING segment: straight line, constant deceleration [5] (default this), so the speed at the
 *  start follows from distance + time (v0 = D/T + aT/2) and a ball that would stop early stops and stays. */
export const SKILL_ROLL_DECEL=.8;
/** The viewer's / gate's run-out for the ball: it rolls on at SKILL_ROLL_DECEL (not an exponential brake). */
export function skillRollTail(v:{bx:number;bz:number},dt:number){const s=Math.hypot(v.bx,v.bz);if(s<=1e-9)return;const k=Math.max(0,s-SKILL_ROLL_DECEL*dt)/s;v.bx*=k;v.bz*=k;}
/** (dec4i, audit dec4b V1 "the run-out undoes the last beat") The run-out after p 1, shared by the viewer, the gate and the tools.
 *  It used to decay the bean's speed by exp(-2.4 t) while the ball rolled on, so the clip ended with the bean jogging at 0.4 m/s and
 *  the ball 1.1-1.3 m ahead under the caption "Burst away". Now the bean BURSTS: it accelerates (RUN_A, up to RUN_VMAX) and steers
 *  onto the ball's line, the ball rolls on (skillRollTail, no other speed change: A22), and the run-out ENDS the moment the bean has
 *  caught up (root within RUN_GAP of the ball: its next stride would touch it), or after RUN_TMAX. `face` follows the run. World
 *  frame, metres and m/s; `t` = seconds since p 1. Library moves only. */
export type SkillRunOut={x:number;z:number;vx:number;vz:number;bx:number;bz:number;bvx:number;bvz:number;t:number;face:number;calm?:boolean;s0?:number;tmax?:number};
const RUN_MIN=1.2,RUN_A=2.4,RUN_D=1.6,RUN_K=3,RUN_VMAX=3.1,RUN_GAP=.72,RUN_TMIN=.35,RUN_TMAX=.8,RUN_TURN=1.4,RUN_FACE=3,RUN_DIP=0,RUN_DIPT=.25;
/** The run-out's cap for a move (MoveDef.runOut), seconds; undefined = the default (RUN_TMAX). */
export const skillRunOutMax=(type:SkillMove)=>MOVES[type].runOut;
export function skillRunOut(o:SkillRunOut,dt:number){
  const s=Math.hypot(o.vx,o.vz);if(o.t===0){o.calm=s<RUN_MIN||!(Math.hypot(o.bvx,o.bvz)>.3);o.s0=s;}
  // (the dip stays at 0: a slow-down at the hand-over popped the knees more than a steady burst)
  // a move that does not leave running (a turn-back, a shield, a celebration) keeps the old eased stop for .8 s
  if(o.calm){const k=Math.exp(-dt*2.4);o.x+=o.vx*dt;o.z+=o.vz*dt;o.vx*=k;o.vz*=k;const v={bx:o.bvx,bz:o.bvz};skillRollTail(v,dt);o.bvx=v.bx;o.bvz=v.bz;o.bx+=o.bvx*dt;o.bz+=o.bvz*dt;o.t+=dt;return;}
  const ax=o.bx+o.bvx*.3-o.x,az=o.bz+o.bvz*.3-o.z,want=Math.atan2(ax,az);
  let dir=s>1e-6?Math.atan2(o.vx,o.vz):want,d=Math.atan2(Math.sin(want-dir),Math.cos(want-dir));dir+=Math.max(-RUN_TURN*dt,Math.min(RUN_TURN*dt,d));
  const gap=Math.hypot(o.bx-o.x,o.bz-o.z),vt=Math.min(RUN_VMAX,Math.hypot(o.bvx,o.bvz)+RUN_K*(gap-RUN_GAP)),s1=o.t<RUN_DIPT?(o.s0??s)*(1-RUN_DIP*Math.sin(Math.PI*(o.t+dt)/RUN_DIPT)):vt>s?Math.min(vt,s+RUN_A*dt):Math.max(vt,s-RUN_D*dt);o.vx=Math.sin(dir)*s1;o.vz=Math.cos(dir)*s1;o.x+=o.vx*dt;o.z+=o.vz*dt;
  const f=Math.atan2(Math.sin(dir-o.face),Math.cos(dir-o.face));o.face+=Math.max(-RUN_FACE*dt,Math.min(RUN_FACE*dt,f));
  const v={bx:o.bvx,bz:o.bvz};skillRollTail(v,dt);o.bvx=v.bx;o.bvz=v.bz;o.bx+=o.bvx*dt;o.bz+=o.bvz*dt;o.t+=dt;}
export const skillRunOutDone=(o:SkillRunOut)=>o.calm?o.t>=.8-1e-9:o.t>=(o.tmax??RUN_TMAX)-1e-9||o.t>=Math.min(RUN_TMIN,o.tmax??1)&&Math.hypot(o.bx-o.x,o.bz-o.z)<=RUN_GAP+.03;
/** (dec4g) Ball keys from PHYSICS: the ball starts at (x0, z0) (start frame, side +1) rolling with velocity (vx, vz) m/s at p0,
 *  rolls at a constant deceleration `a`, and changes velocity ONLY at the touches [p, vx, vz] (the boot's contact times: list
 *  the same p in spec.contacts so the boot is pinned onto the ball there). Keys end on a hold at p 1, so the run-out carries
 *  the last velocity on (skillRollTail). Library moves only. */
function rollBall(seconds:number,p0:number,x0:number,z0:number,vx:number,vz:number,touches:readonly (readonly [number,number,number])[],a=SKILL_ROLL_DECEL):BallKey[]{
  const keys:BallKey[]=[];let p=p0,x=x0,z=z0;
  const go=(p1:number)=>{const T=(p1-p)*seconds,s=Math.hypot(vx,vz);keys.push([p,x,R,z,'r',a]);
    if(s>1e-9){const d=s>a*T?s*T-.5*a*T*T:s*s/(2*a),s1=Math.max(0,s-a*T);x+=vx/s*d;z+=vz/s*d;vx*=s1/s;vz*=s1/s;}p=p1;};
  for(const t of touches){go(t[0]);vx=t[1];vz=t[2];}
  go(1);keys.push([1,x,R,z,'h']);return keys;
}
/** (dec4n) rollBall from a NEW p 0 spot (xs, zs): the ball reaches the same place at the first touch as the original keys (start
 *  x0 z0, velocity vx vz, decel a) did, rolling straight there, so the move's first keyed touch is untouched. */
function rollFrom(seconds:number,xs:number,zs:number,x0:number,z0:number,vx:number,vz:number,touches:readonly (readonly [number,number,number])[],a=SKILL_ROLL_DECEL):BallKey[]{
  const T=touches[0][0]*seconds,s=Math.hypot(vx,vz),d=s>a*T?s*T-.5*a*T*T:s*s/(2*a),fx=x0+vx/s*d,fz=z0+vz/s*d,D=Math.hypot(fx-xs,fz-zs),s1=D/T+.5*a*T;
  return rollBall(seconds,0,xs,zs,(fx-xs)/D*s1,(fz-zs)/D*s1,touches,a);
}
/** (Polish) A ball key written relative to the PLAYER at that moment (x to the side +1 leg's side, z ahead of the hips, in the
 *  root's own frame: travel and heading applied at module load), so the ball can be keyed to stay a believable, boot-clear
 *  distance from the feet while the body travels and turns: `[p, x, y, z, ease, bend, 1]`. */
type MoveDef={
  spec:SkillSpec;s?:LegDef;o?:LegDef;
  /** Weight-bearing leg over progress: +1 = the other (o) leg, −1 = the active (s) leg, 0 = none (gait). Stepwise. */
  hold?:K;body:Body;armS?:ArmDef;armO?:ArmDef;
  /** (dec4u, audit dec4g: the outside cut's near forearm hanging across the thigh in the hand-over into the run gait) The move's own
   *  arms OWN the lead-in, the hand-over after p 1 and the run-out to the clip's hold frame: a bent sprint swing driven by the rig's
   *  gait phase (opposite the legs, the gait's own phase law), centre sx / out sz / elbow el, swing amp (+ = back) and elbow swing
   *  elS; over the last `settle` s before the clip end it calms to `rest` [sx, sz, el]. The keyed armS / armO blend over it by
   *  their own weight. Library rig only (libraryPlayer's `runArm`); a move without it keeps the run gait's arms. */
  armRun?:{sx:number;sz:number;el:number;amp:number;elS:number;rest:[number,number,number];settle:number;
    /** (polish2) this move's departures from the shared run-out swing RUN_OUT (a camera that needs the elbows higher / wider) */
    out?:Partial<typeof RUN_OUT>};
  /** (b3c) THE PIVOT: a turn over a PLANTED foot (Cruyff turn; for the drag back / roulette too). `leg` is planted (hold) at start-frame
   *  point `at`; from p0 to p1 the root's travel is WRITTEN (pivotKeys) so that foot sits at `path` in the body's frame ([u 0-1 of the
   *  window, x, z], smoothstep between) whatever the heading: the hips orbit the foot, the legs never cross. `yaw` (+ toe out, like a
   *  leg's yaw) is that boot's heading relative to the BODY while `w` > 0 (the rig's planted boot otherwise keeps its world heading
   *  and gives only at +-.7 rad): it turns with the body on its heel, the ankle stays locked (A4). */
  pivot?:{leg:'s'|'o';at:[number,number];p0:number;p1:number;path:[number,number,number][];n?:number;w:K;yaw:K};
  heading?:K;travelX?:K;travelZ?:K;ball?:BallKey[];squash?:[number,number][];
  /** (Maths phase 1) HOLD flags: key times every pose channel reaches at rest (zero velocity), e.g. a sole held on the ball. */
  stops?:number[];
  /** (dec4e) Root travel (and heading) flow THROUGH their keys as a monotone C1 spline instead of the per-key smoothstep that
   *  stops the root dead at every key; a key that is a real turn-back or hold (the travel reverses or stays) still stops. */
  flow?:boolean;
  /** (dec4e, with `flow`) The root's travel speed at p 1 (start frame, m/s, side +1): the run-out carries it on (the viewer's tail
   *  decays it), so a move that ends running does not stop dead on its last key. Default 0 (the last key is reached at rest). */
  exitV?:[number,number];
  /** (dec4g, with `flow`) The root's travel velocity at p 0 (start frame, m/s, side +1): the move starts mid-jog. The host runs a
   *  lead-in before p 0 at this velocity (skillLeadIn), so the bean arrives already running and the ball already rolling. */
  entryV?:[number,number];
  /** (roulette2, Dec 5 2026) a move that starts from rest (no entryV) but warms up IN its own p 0 pose (skillLeadIn returns the start
   *  point, standing): the keyed arms (armS / armO / armRun) own frame 0, so the rest arms never hang over the thighs for a frame */
  standIn?:true;
  /** (dec4i) Cap on the burst run-out after p 1 (seconds): the clip ends there, still at full speed (skillRunOut). */
  runOut?:number;
  /** (dec4m, "touches in the gait") The run-out's SECOND TOUCH: after p 1 the bean bursts onto the ball (the skillRunOut rule, closing
   *  to TAIL_GAP) and the gait's `leg` plays it in stride with `surface` once the ball is TOUCH_GAP ahead of the hips; the ball leaves
   *  `push` m/s faster than the bean and the clip ends `after` s later. Solved at load into a 1/240 s table (frame1 / ball1 past p 1). */
  tail?:{leg:'s'|'o';surface:SkillSurface;push?:number;after?:number;gap?:number;
    /** earliest touch, seconds after p 1 (default TOUCH_MIN): time for the gait to settle and the stride steering to work */
    min?:number;
    /** (roulette2) the ball's distance ahead of the hips (m, along the bean's facing) when the gait's boot plays it (default TOUCH_GAP) */
    reach?:number;
    /** touches in the run-out (default 1), each when the ball is TOUCH_GAP ahead again at least `every` s after the last (the same leg: one per stride) */
    n?:number;every?:number;
    /** (dec4n) a steady dribble: the bean holds this speed (m/s) on its line instead of the burst rule */
    pace?:number;
    /** (dec4n) touches after the first exactly every `cycle` s (a whole number of gait cycles at `pace`: the boot comes round in
     *  late swing without a stutter); the push then brings the ball back to TOUCH_GAP for the next touch */
    cycle?:number;
    /** (roulette, Dec 5 2026) the gait phase the touching boot is steered to (default the rig's GAIT_TOUCH), as `lead.ph` */
    ph?:number};
  /** (dec4n, "the lead-in dribble") a SOLVED approach before p 0: the bean jogs in at entryV and plays the ball once in stride with
   *  the gait's `leg` (`surface`) when it is TOUCH_GAP ahead of the hips, `push` m/s along the run; the ball then rolls into the
   *  move's own p 0 state (keyed by rollFrom: ~0.42 m ahead, the speed its first touch needs). `pre`: seconds of jog shown before it. */
  lead?:{leg:'s'|'o';surface:SkillSurface;push?:number;pre?:number;gap?:number;
    /** the gait phase the boot is steered to at the touch (default: the rig's GAIT_TOUCH; the lead-in jogs in the move's gait) */
    ph?:number};
};
const R=SKILL_BALL_RADIUS;
/** (dec4m) dev: which gait leg plays each move's run-out touch (tuned on the rig's phase at p 1) */
const TL:Record<string,['s'|'o']>={bodyFeint:['o'],nutmeg:['s'],scissors:['o'],stepover:['o'],croqueta:['o'],insideCut:['o'],outsideCut:['o']};
// Body channels mirrored with the side (lateral): x, yaw and roll flip for a left-footed move.
const LATERAL=new Set(['pelvisYaw','pelvisRoll','torsoYaw','torsoRoll','headYaw','headRoll']);

// ------------------------------------------------------------------------------------------------ the moves
// Conventions (side +1): the active foot is the +x leg (lane x ≈ +.12), the other foot the −x leg (−.12).
// Leg x/z are rig-local ankle positions (metres), lift is the ankle height above standing (.075), toe + = pointed.
// torsoRoll − leans the chest toward +x; torsoYaw/pelvisYaw/headYaw + turn toward +x; heading + turns toward +x.
// ------------------------------------------------------------------------------------------------ (batch3a) carried ball
/** (batch3a, Dec 5: the drag back's sole left the ball, A20, and its ball was keyed, A22) A ball CARRIED by a boot from p1 to p2 (a sole
 *  roll): a cubic Hermite from (x1, z1) moving (vx1, vz1) m/s to (x2, z2) moving (vx2, vz2), written as n linear keys, so the ball's
 *  velocity is continuous inside the carry and changes only while the boot is on it (both ends are listed contacts of that boot).
 *  Start frame, side +1. Returns the keys from p1 up to (not including) p2. */
function carryBall(seconds:number,p1:number,x1:number,z1:number,vx1:number,vz1:number,p2:number,x2:number,z2:number,vx2:number,vz2:number,n=12):BallKey[]{
  const T=(p2-p1)*seconds,h=(u:number,a:number,b:number,va:number,vb:number)=>{const u2=u*u,u3=u2*u;return (2*u3-3*u2+1)*a+(u3-2*u2+u)*T*va+(-2*u3+3*u2)*b+(u3-u2)*T*vb;};
  const keys:BallKey[]=[];for(let i=0;i<n;i++){const u=i/n;keys.push([p1+(p2-p1)*u,h(u,x1,x2,vx1,vx2),R,h(u,z1,z2,vz1,vz2),'l']);}return keys;
}
const MOVES:Record<SkillMove,MoveDef>={
  highFive:{
    spec:{label:'High five',group:'celebrate',seconds:1.5,phases:[.18,.52,.82],contacts:[],priority:1,ball:false,teach:'Acknowledge a teammate and celebrate together.',trigger:'Face a teammate and meet their raised hand.'},
    body:{torsoPitch:[0,0,.3,-.05,.52,.04,.75,0,1,0],headPitch:[0,0,.3,-.12,.65,-.08,1,0]},
    armS:{w:[0,0,.2,1,.76,1,1,0],sx:[0,-.3,.3,-2.1,.48,-2.25,.58,-2.15,.76,-1.2,1,0],sz:[0,0,.3,.08,.65,.08,1,0],el:[0,-.7,.3,-.15,.52,-.08,.68,-.3,1,-.7]},
    armO:{w:[0,0,.22,.5,.7,.5,1,0],sx:[0,0,1,0],sz:[0,0,.35,-.25,1,0],el:[0,-.25,1,-.25]},
    squash:[[.52,-.5]],
  },
  fistBump:{
    spec:{label:'Fist bump',group:'celebrate',seconds:1.35,phases:[.18,.5,.82],contacts:[],priority:1,ball:false,teach:'Encourage your teammate after the effort, not only after a goal.',trigger:'Meet a teammate hand-to-hand at chest height.'},
    body:{torsoPitch:[0,0,.4,.06,.65,.02,1,0],headPitch:[0,0,.48,.12,.75,0]},
    armS:{w:[0,0,.2,1,.78,1,1,0],sx:[0,0,.35,-1.4,.5,-1.57,.7,-1,1,0],sz:[0,0,.3,.06,.7,.06,1,0],el:[0,-.8,.35,-.2,.5,-.08,.7,-.6,1,-.8]},
    squash:[[.5,-.65]],
  },

  // Matthews feint: dip the shoulder and fake a step toward the active side (the weight really goes there), push
  // off it and take the ball away the other way with the outside of the other boot.
  bodyFeint:{
    spec:{label:'Body feint',group:'dribble',seconds:1.05,phases:[.16,.56,.7],contacts:[{p:.5556,leg:'o',surface:'outside'}],priority:1,ball:true,
      teach:'Sell it with your body: make the defender lean one way, then go the other way.',
      history:'Sir Stanley Matthews made the shoulder-drop feint famous: dip one way, burst away with the outside of the other foot.',
      trigger:'A dribbler meets a defender square on, 1.5 to 3 m away.',
      steps:[
        {p:0,name:'Approach',say:'Dribble straight at the defender with the ball close, a small touch with your kicking foot. Keep your head up and wait until they are about two big steps away.',show:.06},
        {p:.16,name:'Dip and step',say:'Drop your shoulder and step your kicking foot out wide, beside the ball, as if you are going that way.',show:.27},
        {p:.34,name:'Sell it',say:'Let your weight really land on that foot and lean over it, head and eyes going that way too. The defender leans with you.',show:.4},
        {p:.44,name:'Push off',say:'Push off hard from that foot, back the other way. Your other foot comes across to the ball.',show:.5},
        {p:.52,name:'Outside touch',say:'Touch the ball the other way with the outside of your other foot, into the side the defender has just left.',show:.57},
        {p:.66,name:'Burst away',say:'Sprint after the ball with big pushes and touch it on again with that same foot, before the defender gets their balance back.',show:.85},
      ]},
    // (dec4h) jogs in at 2.5 m/s (entryV) onto a ball rolling from the first frame (rollBall, untouched until the outside touch);
    // the other foot is keyed to plant wide of the ball as the bean brakes into the dip; touch on a frame (.5556); defender 0.5 m further.
    hold:[0,0,.15,0,.16,1,.38,1,.41,-1,.64,-1,.66,1,.84,1,.86,-1,.92,-1,.96,0],
    s:{w:[0,0,.06,0,.16,1,.42,1,.66,1,.86,1,.94,0],x:[.2,.12,.3,.28,.39,.33,.66,.33,.76,.2,.86,.12],z:[.2,0,.39,.14,.66,0,.76,.18,.86,.3],lift:[.2,0,.29,.12,.39,0,.66,0,.75,.12,.86,0],toe:[.2,0,.3,.15,.39,0],
      // (Feet) the fake step lands toe-out, pointing where the dribbler pretends to go
      yaw:[.2,0,.3,.35,.42,.3,.5,0]},
    o:{w:[.02,0,.08,1,.72,1,.8,0],x:[.05,-.14,.12,-.25,.38,-.41,.45,-.2,.5,-.11,.5556,PIN,.68,-.13],z:[.05,.1,.12,.2,.38,-.06,.45,0,.5,.17,.5556,PIN,.68,.44],lift:[.05,.03,.09,.04,.12,0,.38,0,.45,.05,.5,.07,.5556,PIN,.62,.05,.68,0],toe:[.43,0,.56,.05,.68,0],
      // (Feet) the escape touch: toe turned in, inside edge up, so the OUTSIDE of the boot pushes the ball away
      yaw:[.43,0,.5,-.2,.56,-.3,.68,0],roll:[.43,0,.56,-.2,.68,0]},
    body:{pelvisDrop:[0,0,.3,.1,.44,.09,.56,.04,.7,.04,1,0],torsoRoll:[0,0,.18,0,.38,-.26,.46,-.25,.66,.1,.84,.05,1,0],torsoYaw:[0,0,.38,.32,.5,.26,.62,-.24,.85,-.06,1,0],pelvisRoll:[0,0,.38,-.07,.5,-.06,.62,.05,1,0],
      pelvisYaw:[0,0,.36,.14,.52,.12,.64,-.18,1,0],torsoPitch:[0,.05,.4,.14,.62,.3,.85,.22,1,.08],headPitch:[0,.15,.3,.1,.52,.3,.62,0,1,0],headRoll:[0,0,.38,.14,.66,0]},
    armS:{w:[0,0,.18,1,.75,1,.95,0],sx:[0,0,.38,-.3,.62,-.35,.8,.2],sz:[0,.2,.38,.6,.62,.3],el:[0,-1.2,.38,-.9,.62,-1.5]},
    armO:{w:[0,0,.18,1,.75,1,.95,0],sx:[0,0,.38,.35,.62,.4,.8,-.3],sz:[0,.2,.38,.4,.62,.3,.8,.3],el:[0,-1.2,.38,-.95,.62,-1.55]},
    flow:true,entryV:[0,2.5],exitV:[-1.25,1.55],tail:{leg:TL.bodyFeint[0],surface:'instep',push:.2,gap:.36},heading:[0,0,.5,0,.8,-.7,1,-.7],travelX:[0,0,.14,0,.46,.21,.64,.06,1,-.62],travelZ:[0,0,.1,.24,.2,.43,.3,.6,.42,.8,.5556,1,.68,1.14,1,1.8],
    ball:rollFrom(1.05,.02,.45,0,.97,-.34,1.1,[[.5556,-2.2,2.2]]),lead:{leg:'s',surface:'instep',gap:.55,ph:2.6},squash:[[.4,-1.4],[.5556,.9]],
  },
  // Stepover (pedalada): the active boot goes over the top and round the front of the ball, lands beside it and
  // the body leans that way; the other boot takes it away with the outside.
  stepover:{
    spec:{label:'Stepover',group:'dribble',seconds:1.15,phases:[.14,.44,.64],contacts:[{p:.5797,leg:'o',surface:'outside'}],priority:1,ball:true,
      teach:'Your foot goes round the ball, not on it. Lean with it, then go the other way.',
      history:'Called the pedalada in Brazil; Ronaldo Nazário and Cristiano Ronaldo made the stepover a trademark.',
      trigger:'1v1 at walking or jogging pace with the defender in front.',
      steps:[
        {p:0,name:'Jog at the defender',say:'Dribble toward the defender at jogging speed, the ball just in front of you, between your feet. Get close, about two big steps away.',show:.08},
        {p:.14,name:'Lift your foot',say:'Lift your stepping foot and bring it across, to the inside of the ball. Your other foot holds all your weight.',show:.24},
        {p:.28,name:'Step over the ball',say:'Swing your foot over the top and round the front of the ball, from the inside to the outside. Do not touch the ball.',show:.34},
        {p:.4,name:'Land and lean',say:'Put that foot down wide, beside the ball, and lean your body and shoulders the same way. The defender thinks you are going there.',show:.46},
        {p:.52,name:'Take it the other way',say:'Now push the ball the other way with the outside of your other foot.',show:.58},
        {p:.66,name:'Burst away',say:'Run after the ball fast and touch it on again with that same foot, before the defender can get back across. Two quick touches and you are gone.',show:.84},
      ]},
    // (dec4g, after the Dec 4 audit) jogs in at 2.5 m/s (entryV, lead-in) onto a ball that ROLLS from the first frame (rollBall: it
    // slows on the grass, nothing moves it until the other boot's touch); the bean slows into the move; the step is a LOW circle
    // (ankle <= ~15 cm) close round the front of the rolling ball, from its inside to its outside, never touching it.
    // (dec4h) the circle clears the ball by >= 20 mm with the whole leg (A1, no KNOWN entry): the hips shift over the planted foot
    // (travelX -.1, the support plants wider) so the stepping foot has room on the ball's inside; the ball (1.1 m/s, grass .4 m/s^2)
    // is caught up to ~.22 m ahead of the hips as the foot crosses its front, and the hips dip (.09) there for reach; the circle's
    // outward sweep is kept small so the drawn boot lands at .45 (not late across the ball); the touching boot turns in a little more.
    hold:[0,0,.15,0,.16,1,.44,1,.46,-1,.64,-1,.66,1,.82,1,.84,-1,.9,-1,.94,0],
    s:{w:[0,0,.07,0,.16,1,.45,1,.62,1,.86,1,.94,0],x:[.16,.07,.2,-.03,.24,-.15,.28,-.16,.31,.12,.34,.38,.37,.42,.4,.35,.45,.3,.62,.16,.74,.2,.84,.12],z:[.16,-.04,.2,.13,.24,.26,.28,.4,.31,.56,.34,.52,.37,.36,.4,.29,.45,.28,.62,.25,.74,.2,.84,.3],lift:[.16,.06,.2,.1,.24,.08,.28,.07,.31,.065,.34,.06,.37,.045,.4,.02,.45,0,.62,0,.72,.12,.84,0],toe:[.16,0,.3,.35,.45,0],
      // (Feet) the boot wraps the ball as it circles: toe in across the front, sole tilted toward the ball, then it opens to land
      yaw:[.16,0,.22,-.3,.27,-.6,.32,-.8,.37,-.5,.41,0,.45,.35,.52,.2],roll:[.16,0,.24,-.2,.31,-.38,.38,-.1,.45,0]},
    o:{w:[.03,0,.1,1,.7,1,.78,0],x:[.03,-.12,.12,-.25,.47,-.12,.53,-.08,.5797,PIN,.66,-.24],z:[.03,0,.12,.2,.47,-.23,.53,.04,.5797,PIN,.66,.32],lift:[.03,.04,.07,.06,.11,0,.47,0,.53,.08,.5797,PIN,.61,.035,.645,0],
      yaw:[.47,0,.53,-.6,.58,-.85,.66,-.2,.74,0],roll:[.47,0,.58,-.28,.66,0]},
    body:{pelvisDrop:[0,0,.2,.02,.32,.09,.46,.08,.58,.04,1,0],torsoRoll:[0,0,.16,.05,.3,-.12,.44,-.28,.56,-.2,.68,.14,.85,.05,1,0],torsoYaw:[0,0,.3,.15,.44,.3,.58,.1,.7,-.2,1,0],
      pelvisYaw:[0,0,.3,.2,.44,.15,.66,-.15,1,0],torsoPitch:[0,.06,.3,.12,.6,.18,.85,.18,1,.08],headPitch:[0,.3,.5,.3,.62,.1,1,0]},
    armS:{w:[0,0,.14,1,.78,1,.95,0],sx:[0,0,.3,-.3,.44,.1,.68,.45,.85,.3],sz:[0,.25,.3,.6,.44,.8,.68,.3],el:[0,-1.2,.3,-.9,.44,-.8,.68,-1.5]},
    armO:{w:[0,0,.14,1,.78,1,.95,0],sx:[0,0,.3,.2,.44,-.1,.62,-.9,.9,-.6],sz:[0,.25,.3,.5,.44,.3,.68,.25,.85,.25],el:[0,-1.2,.3,-.9,.68,-1.55]},
    flow:true,entryV:[0,2.5],exitV:[-1.8,1.8],tail:{leg:TL.stepover[0],surface:'instep'},heading:[0,0,.5,0,.8,-.76,1,-.76],travelX:[0,0,.12,0,.25,-.1,.36,0,.46,.14,.5797,.25,.64,.27,1,-.25],travelZ:[0,0,.16,.346,.2,.42,.24,.52,.28,.62,.31,.67,.35,.695,.4,.705,.46,.71,.58,.715,1,1.52],
    ball:rollBall(1.15,0,.14,.53,0,1.1,[[.5797,-1.98,1.98]],.4),squash:[[.45,-1.6],[.58,.9]],
  },
  // Scissors (reverse step-over): the kicking boot goes OUT past the ball's outside, sweeps round the FRONT of the rolling ball the
  // other way (outside to inside, the opposite of the step-over) and lands ACROSS the body on the ball's far side, the shoulders drop
  // that way; then the SAME boot takes the ball back the other way with its outside (the game's own scissors in skillMoves.ts).
  scissors:{
    spec:{label:'Scissors',group:'dribble',seconds:1.15,phases:[.14,.4,.6],contacts:[{p:.52,leg:'s',surface:'outside'}],priority:2,ball:true,
      teach:'Your foot sweeps round the front of the rolling ball from the outside in, without touching it, and lands across your body. Lean that way, then take the ball back out with the outside of the same foot.',
      trigger:'1v1 at a jog with the defender backing off in front of you.',
      steps:[
        {p:0,name:'Dribble at the defender',say:'Dribble at the defender at a jog, the ball rolling just in front of you. Get close, about two big steps away.',show:.08},
        {p:.14,name:'Foot to the outside',say:'Lift your kicking foot and take it out past the outside of the ball. Your other foot holds all your weight.',show:.22},
        {p:.26,name:'Round the front',say:'Sweep that foot round the front of the ball, from the outside to the inside, a big circle. Do not touch the ball.',show:.31},
        {p:.37,name:'Land across and lean',say:'Put the foot down across your body, on the far side of the ball, and drop your shoulder that way. The defender thinks you are going there.',show:.44},
        {p:.48,name:'Same foot takes it',say:'Now push the ball back the other way with the outside of that same foot.',show:.53},
        {p:.64,name:'Burst away',say:'Sprint after the ball and touch it on again, away from the side the defender leaned to.',show:.84},
      ]},
    // (scissors-dec5, audit dec5a: the batch2 clip was the step-over's animation) RE-KEYED as its own move. Jogs in at 2.5 m/s onto a
    // ball that ROLLS from the first frame (rollBall, no touch until the take-away); the other foot plants and holds the weight while
    // the kicking boot goes out wide (.2-.25), round the front of the ball LIFTED (ankle ~.2 m up: a big circle a phone can read) and
    // lands across the body on the ball's far side (.43), weight still on the other foot; the body sells it that way (torsoRoll +,
    // torsoYaw -); the same boot's outside takes the ball out to its own side (.52); the run-out goes that way.
    hold:[0,0,.14,0,.16,1,.6,1,.62,-1,.72,-1,.76,0],
    s:{w:[.04,0,.12,1,.66,1,.74,0],x:[.12,.12,.2,.3,.25,.4,.3,.32,.34,.1,.38,-.08,.43,-.06,.48,-.02,.52,PIN,.56,.2,.6,.3],z:[.12,0,.2,.1,.25,.3,.3,.5,.34,.62,.38,.54,.43,.22,.48,.26,.52,PIN,.56,.38,.6,.34],
      lift:[.12,0,.2,.14,.25,.18,.3,.2,.34,.2,.38,.12,.43,0,.47,0,.5,.03,.52,PIN,.56,.04,.6,0],toe:[.14,0,.25,.3,.38,.2,.43,0,.52,.1,.6,0],
      // (Feet) toe leads the sweep across the front (turned in), lands pointing ahead; the take-away: toe in, inside edge up (outside leads)
      yaw:[.12,0,.22,.2,.28,-.2,.34,-.6,.4,-.4,.44,-.15,.52,-.3,.59,0],roll:[.3,0,.38,-.15,.44,0,.52,-.2,.59,0]},
    o:{w:[.03,0,.1,1,.58,1,.7,0],x:[.03,-.12,.12,-.24,.58,-.18],z:[.03,0,.12,.26,.58,-.2],lift:[.03,.04,.07,.06,.11,0]},
    body:{pelvisDrop:[0,0,.2,.02,.32,.06,.46,.08,.56,.04,1,0],torsoRoll:[0,0,.16,-.05,.3,.08,.44,.26,.52,.18,.62,-.02,.8,-.02,1,0],torsoYaw:[0,0,.3,-.15,.44,-.3,.56,-.05,.7,.2,1,0],
      pelvisYaw:[0,0,.3,-.15,.44,-.15,.62,.15,1,0],torsoPitch:[0,.06,.3,.12,.6,.18,.85,.16,1,.08],headPitch:[0,.3,.5,.3,.62,.1,1,0]},
    armS:{w:[0,0,.15,1],sx:[0,0,.3,.15,.45,-.1,.55,-.2,.62,-.3,.72,-.9,.8,-1.35,.9,-1.3,1,-1.0],sz:[0,.6,.3,.9,.45,1.0,.55,1.0,.62,1.3,.72,.9,.8,.7,1,.5],el:[0,-1.6,.3,-1.5,.55,-1.7,.65,-2.0,.8,-2.5,.9,-2.5,1,-2.3]},
    armO:{w:[0,0,.15,1],sx:[0,0,.3,-.15,.45,.15,.55,.2,.7,-.2,.85,-0.9,1,-0.9],sz:[0,.6,.3,.7,.45,.6,.55,.7,.7,.7,1,0.5],el:[0,-1.6,.3,-1.5,.55,-1.6,1,-2.2]},
    armRun:{sx:-1.2,sz:.5,el:-2.3,amp:.2,elS:.15,rest:[-.7,.5,-1.8],settle:.12,out:{sx:-.9,sz:1.0,el:-2.2,amp:.35}},
    flow:true,entryV:[0,2.5],exitV:[1.6,1.7],tail:{leg:TL.scissors[0],surface:'instep'},heading:[0,0,.5,0,.6,.15,.8,.7,1,.75],travelX:[0,0,.2,0,.3,-.03,.45,-.14,.52,-.13,.6,-.1,1,.55],travelZ:[0,0,.16,.346,.2,.42,.24,.52,.28,.62,.31,.67,.35,.695,.4,.705,.46,.71,.52,.72,.6,.76,1,1.45],
    ball:rollBall(1.15,0,.12,.57,0,1.1,[[.52,1.9,1.7]],.4),squash:[[.43,-1.2],[.52,.9]],
  },
  // Cruyff turn: shape to pass or cross, then drag the ball back behind the standing leg with the inside of the
  // boot, pivot on the standing foot and go the other way.
  // (b3c, Dec 5 2026: re-keyed; batch3-dec5 HELD it on A1 / A2 / A5 / A22) Mid-dribble onto a ball rolling slowly ahead (physics:
  // 0.33 -> 0.08 m/s on the grass); one stride, the standing foot plants BESIDE and a little AHEAD of the ball (p .26); a real
  // wind-up (heel up behind, arms out, eyes up: the fake); the leg swings forward past the OUTSIDE of the ball, the toe turns in
  // and the INSIDE of the boot comes back onto it moving back with it (solved contact p .49: the ball leaves at 1.6 m/s, 146 deg
  // from the run, and passes behind the standing heel); THE PIVOT (MoveDef.pivot): the body turns 158 deg over the planted foot,
  // the root orbiting it so that foot stays on its own side of the hips (it used to end twisted under the body, crossing the other
  // leg), the boot turning with the body on its heel; the kicking foot lands beside it, the standing foot steps out the new way and
  // the solved run-out plays the ball twice in stride.
  cruyffTurn:{
    spec:{label:'Cruyff turn',group:'dribble',seconds:1.7,phases:[.26,.49,.76],contacts:[{p:.49,leg:'s',surface:'inside'}],priority:1,ball:true,
      teach:'Pretend to kick, hide the ball behind your standing leg, then turn away.',
      history:'Johan Cruyff made it famous at the 1974 World Cup against Sweden, leaving defender Jan Olsson behind.',
      trigger:'A winger with a defender blocking the pass or cross in front.',
      steps:[
        {p:0,name:'Approach',say:'Run with the ball just in front of you, head up so you can see the defender.',show:.06},
        {p:.12,name:'Plant',say:'Step your standing foot down beside the ball, a little ahead of it, knee bent. All your weight goes onto it.',show:.27},
        {p:.28,name:'Shape to pass or shoot',say:'Swing your kicking leg back as if you are going to pass or shoot. Arms out, eyes up. The defender must believe it.',show:.34},
        {p:.42,name:'Drag it behind',say:'Instead of kicking, swing your foot past the ball, turn your toe in and pull the ball back behind your standing leg with the inside of your foot.',show:.5},
        {p:.54,name:'Turn',say:'Spin on your standing foot, hips and shoulders turning the same way as the ball. Your kicking foot lands beside it.',show:.64},
        {p:.8,name:'Accelerate away',say:'Push off and run after the ball the new way. Touch it on with your kicking foot in your stride, before the defender can turn round.',show:.9},
      ]},
    hold:[0,0,.11,0,.12,-1,.25,-1,.26,1,.77,1,.79,-1,.87,-1,.91,0],
    // one stride in (o stance keyed against the root's travel, then the s boot lands and takes the weight), the standing foot plants at
    // start-frame (-.24, .90) = local (-.24, .26) at .26; after the turn it steps out along the new line (.78-.86)
    o:{w:[0,1,.88,1,.94,0],x:[0,-.12,.12,-.12,.19,-.22,.26,-.27,.7,-.13,.8,-.13,.88,-.13],z:[0,0,.12,-.32,.19,0,.26,.38,.7,-.06,.8,-.06,.88,.3],
      lift:[0,0,.12,0,.14,.1,.19,.12,.24,.04,.26,0,.8,0,.84,.1,.88,0]},
    // THE FAKE and THE DRAG: lands under the hips (.12), heel up behind for the wind-up (.33-.35, floats), swings forward past the
    // outside of the ball (.38-.41), toe turned in, and the inside comes back onto it (.49 pinned; the contact track brings it in
    // along the ball's exit); then it lifts clear, rides round with the body on its own side and lands beside the standing foot (.75)
    s:{w:[0,1,.88,1,.94,0],x:[0,.12,.12,.2,.26,.2,.3,.19,.32,.18,.34,.18,.38,.34,.41,.42,.45,.38,.49,PIN,.53,.3,.58,.2,.7,.15,.77,.14],
      z:[0,0,.06,.04,.12,.04,.26,-.12,.3,-.24,.32,-.3,.34,-.3,.38,-.05,.41,.3,.45,.42,.49,PIN,.53,.3,.58,.1,.7,-.04,.77,.04],
      lift:[0,0,.06,.12,.12,0,.26,0,.3,.2,.32,.3,.34,.31,.38,.3,.41,.2,.45,.05,.49,PIN,.53,.09,.58,.1,.7,.07,.77,0],toe:[.26,0,.32,.6,.34,.6,.41,.1,.45,0],
      yaw:[.35,0,.38,-.1,.41,-.6,.45,-1.35,.49,-1.45,.53,-1,.58,-.3,.7,0],roll:[.41,0,.47,.15,.53,.15,.6,0]},
    // (b3c) THE PIVOT: the planted foot (start frame -.24, .90) stays on its own side of the hips through the turn: from (-.24, .06)
    // in the body's frame at the drag to (-.12, 0) as the hips come over it and (-.13, -.06) when the turn ends; the boot turns with the body
    pivot:{leg:'o',at:[-.27,.86],p0:.49,p1:.78,path:[[0,-.27,.16],[.5,-.13,.05],[1,-.13,-.06]],n:9,w:[.54,0,.62,1,.76,1,.82,0],yaw:[0,.1]},
    body:{pelvisDrop:[0,0,.26,.08,.35,.07,.49,.12,.62,.12,.76,.08,1,.02],
      torsoPitch:[0,.12,.26,.12,.35,.05,.43,.28,.49,.34,.6,.28,.76,.24,1,.12],chestArch:[.26,0,.35,.14,.43,0],
      // hips open for the wind-up (+), the chest counter-turns; then the hips LEAD the turn (−) and the chest follows
      pelvisYaw:[0,0,.26,0,.35,.35,.43,0,.49,-.1,.57,-.45,.68,-.3,.8,0],torsoYaw:[0,0,.26,0,.35,-.3,.43,.15,.49,.05,.57,-.2,.68,-.12,.8,0],
      torsoRoll:[0,0,.35,.15,.43,.05,.49,.12,.6,.22,.76,.06,1,0],
      // eyes up at the fake's target, down to the ball for the drag, then the head leads the turn
      headPitch:[0,0,.2,-.05,.35,0,.43,.4,.52,.42,.62,.15,.74,0,1,0],headYaw:[0,0,.48,0,.53,-.4,.62,-.5,.72,-.15,.82,0]},
    // wind-up arms: the standing-side arm forward and out, the kicking-side arm OUT wide and up (from the side a low arm lay across the
    // swinging leg: framecheck al); bent and out through the drag and the turn (off the thighs); armRun owns the run-in and the run-out
    armS:{w:[0,0,.18,0,.26,1,.88,1,.96,0],sx:[.26,0,.34,.3,.36,.3,.43,-.3,.49,0,.62,-.1,.8,-.2,.9,0],sz:[.26,.9,.34,1.5,.36,1.5,.43,1.2,.5,1.2,.7,1.3,.9,1.2],el:[.26,-1.2,.34,-1.3,.36,-1.3,.43,-1.2,.5,-1.6,.9,-1.7]},
    armO:{w:[0,0,.18,0,.26,1,.88,1,.96,0],sx:[.26,0,.34,-.6,.36,-.6,.43,.2,.49,-.1,.62,.1,.8,0,.9,0],sz:[.26,1.1,.34,1.3,.36,1.3,.43,1.1,.5,1.2,.66,1.6,.8,1.55,.9,1.2],el:[.26,-1.2,.34,-.6,.36,-.6,.43,-1.0,.5,-1.6,.9,-1.7]},
    armRun:{sx:-.25,sz:1.2,el:-1.75,amp:.35,elS:.2,rest:[-.15,1.0,-1.55],settle:.12},
    // the turn (.49-.76) is written by the pivot helper (pivotKeys): these keys are the run-in and the run-out only
    flow:true,entryV:[0,1.8],exitV:[-0.55,-2.23],heading:[0,0,.49,0,.78,-2.9,1,-2.9],travelX:[0,0,.38,0,.49,0,.76,0,1,-0.508],travelZ:[0,0,.12,.32,.26,.48,.38,.6,.49,.7,.76,0,1,0.364],
    ball:[[0,.08,R,.66,'r',.3],[.49,.08,R,.8308,'r',.8],[1,-.7111,R,-.3644,'h']],tail:{leg:'s',surface:'instep',gap:.5,min:.5,push:.55},squash:[[.26,-.6],[.49,.8]],
  },
  // Drag-back (pull-back): sole on top of the ball, roll it back under the body while stepping back, then turn.
  dragBack:{
    // (batch3a, Dec 5) RE-KEYED. The sole lands on top of the rolling ball and rolls it BACK with continuous contact (the boot moves
    // back with the ball: carryBall, the ball's velocity changes only under the sole), the weight shifts over the standing foot, the
    // body turns 180 deg on that foot while the ball rolls back on its own (physics), the dragging foot lands, and the STANDING foot,
    // now free, plays it on the other way with its outside; then the solved run-out's second touch in the new direction.
    spec:{label:'Drag-back',group:'dribble',seconds:1.5,phases:[.16,.38,.82],contacts:[{p:.2,leg:'s',surface:'sole'},{p:.38,leg:'s',surface:'sole'},{p:.78,leg:'o',surface:'outside'}],priority:1,ball:true,
      teach:'Sole on top, pull it back: the defender\'s tackle hits nothing.',
      history:'Ferenc Puskás\'s drag-back beat England captain Billy Wright at Wembley in 1953 (England 3–6 Hungary).',
      trigger:'A defender lunges in, or the carrier needs to change direction.',
      steps:[
        {p:0,name:'Dribble in close',say:'Dribble toward the defender with small touches, the ball close to your foot, so you can stop it at any moment.',show:.06},
        {p:.13,name:'Sole on top',say:'Plant your standing foot beside the ball and put the sole of your other boot on top of it, toes up a little. Do not stamp: just rest it there.',show:.2},
        {p:.31,name:'Roll it back',say:'Pull the ball back toward you with the sole, keeping your foot on it, your weight moving back over your standing leg. The tackle hits nothing.',show:.34},
        {p:.4,name:'Turn',say:'Let the ball roll back past you and spin on your standing foot, hips and head first, until you face the other way.',show:.56},
        {p:.72,name:'Play it the other way',say:'Put your dragging foot down and push the ball on with the outside of your other foot, away from the defender.',show:.78},
        {p:.84,name:'Run with it',say:'Run after it and touch it on again in your next strides, your body between the defender and the ball.',show:.95},
      ]},
    hold:[0,0,.17,0,.19,1,.69,1,.71,-1,.84,-1,.88,0],
    o:{w:[.06,0,.14,1,.88,1,.92,0],x:[.06,-.12,.18,-.12,.69,-.12,.73,-.1,.78,PIN,.84,-.12],z:[.06,0,.18,0,.69,0,.73,.08,.78,PIN,.84,.18],lift:[.06,0,.12,.08,.18,0,.69,0,.73,.1,.78,PIN,.82,.05,.84,0],roll:[.71,0,.78,-.3,.84,0]},
    s:{w:[0,0,.02,1,.7,1,.76,0],x:[.03,.12,.15,.24,.2,PIN,.38,PIN,.46,.34,.56,.32,.66,.28],z:[.03,0,.15,.25,.2,PIN,.38,PIN,.46,.3,.56,.12,.66,0],lift:[.03,0,.15,.38,.2,PIN,.38,PIN,.43,.5,.5,.45,.58,.22,.64,.03,.66,0],toe:[.03,0,.16,-.3,.38,-.3,.5,0],
      yaw:[.08,0,.2,.15,.38,.2,.5,0]},
    body:{pelvisDrop:[0,0,.2,.04,.38,.08,.6,.09,.74,.07,1,.03],torsoPitch:[0,.08,.2,0,.38,-.04,.52,.12,.74,.16,1,.1],torsoYaw:[0,0,.3,.06,.42,-.25,.58,-.35,.72,-.1,.85,0],pelvisYaw:[0,0,.38,.02,.5,-.2,.66,-.1,.8,0],
      headPitch:[0,.3,.2,.45,.38,.4,.5,.2,.7,.3,.85,.05,1,0],headYaw:[0,0,.38,0,.46,-.45,.6,-.3,.72,0]},
    // (batch3d) arms out and bent for balance through the sole roll; in the turn the arm on the turn side (o) opens back and out,
    // leading it, the other comes across in front; then the outside cut's bent run swing (armRun) in the run-out (al gated)
    armS:{w:[0,1,.8,1,.92,0],sx:[0,-.1,.2,-.2,.38,-.3,.5,-.5,.62,-.3,.74,-.2,.85,.2],sz:[0,1.0,.2,1.1,.38,1.2,.55,1.2,.74,1.1,.85,1.0],el:[0,-1.6,.38,-1.7,.5,-1.9,.74,-1.8]},
    armO:{w:[0,1,.8,1,.92,0],sx:[0,.1,.2,-.1,.38,0,.5,.45,.62,.35,.74,.3,.85,-.2],sz:[0,1.0,.2,1.15,.38,1.3,.5,1.45,.62,1.35,.74,1.2,.85,1.0],el:[0,-1.6,.38,-1.7,.5,-1.5,.74,-1.8]},
    armRun:{sx:-.25,sz:1.2,el:-1.75,amp:.35,elS:.2,rest:[-.15,1.0,-1.55],settle:.12},
    flow:true,entryV:[0,1.4],exitV:[.25,-2.3],tail:{leg:'o',surface:'instep',gap:.55,min:.45,push:.4},
    heading:[0,0,.38,0,.46,-.7,.54,-1.6,.62,-2.5,.7,-Math.PI,1,-Math.PI],travelX:[0,0,.2,0,.38,-.1,.78,-.1,1,-.02],travelZ:[0,0,.2,.26,.38,.2,.66,.22,.78,.2,1,-.18],
    ball:[[0,.23,R,.42,'r',1.2],...carryBall(1.5,.2,.23,.636,0,-.35,.38,.23,.47,0,-1.2),[.38,.23,R,.47,'r',.8],[.78,.23,R,-.106,'r',.8],[1,.38,R,-.66,'h']],squash:[[.2,-.9],[.78,.8]],
  },
  // La Croqueta: the inside of one boot pushes the ball across to the inside of the other, past the tackle.
  croqueta:{
    spec:{label:'La Croqueta',group:'dribble',seconds:1.05,phases:[.2,.56,.7],contacts:[{p:.3016,leg:'s',surface:'inside'},{p:.5556,leg:'o',surface:'inside'}],priority:2,ball:true,
      teach:'Fast feet: the ball goes from one foot to the other, right past the tackle.',
      history:'Michael Laudrup used it first; Andrés Iniesta made La Croqueta his signature.',
      trigger:'Tight space, a defender stepping in to tackle.',
      steps:[
        {p:0,name:'Dribble in close',say:'Dribble toward the defender with small touches, the ball close, and wait for them to step in and reach for it.',show:.06},
        {p:.12,name:'Get low',say:'Bend your knees and get low, the ball just in front of your kicking foot. Keep your eyes on the ball and the defender\'s feet.',show:.2},
        {p:.23,name:'Touch it across',say:'Use the inside of your kicking foot to push the ball sideways, across the front of your body, toward your other foot.',show:.31},
        {p:.36,name:'Shuffle with it',say:'Step sideways the same way as the ball, so your body stays over it. The defender\'s foot lands where the ball just was.',show:.46},
        {p:.5,name:'Second touch',say:'Before the ball runs away, the inside of your other foot meets it and pushes it forward, past the defender.',show:.57},
        {p:.64,name:'Burst away',say:'Run after the ball into the space the defender left, touch it on with your kicking foot, and lift your head to look for the next pass.',show:.86},
      ]},
    // (dec4h) jogs in at 2.5 m/s (entryV); the ball rolls in from the first frame at 1.1 m/s (rollBall); the other foot is keyed to plant
    // wide of the ball as the bean brakes into the first touch; defender 0.42 m further (touch times, speeds and shuffle unchanged).
    hold:[0,0,.12,0,.13,1,.36,1,.38,-1,.62,-1,.66,1,.78,1,.82,0],
    s:{w:[0,0,.02,0,.12,1,.38,1,.46,0],x:[.14,.12,.24,.3,.3016,PIN,.36,.18],z:[.14,.04,.24,.26,.3016,PIN,.36,.3],lift:[.14,0,.22,.07,.3016,PIN,.33,.04,.36,0],toe:[.2,0,.3,-.05,.36,0],yaw:[.2,0,.3,.4,.36,.2],roll:[.2,0,.3,.2,.36,0]},
    o:{w:[.02,0,.08,1,.7,1,.78,0],x:[.05,-.13,.11,-.18,.36,-.2,.42,-.12,.5,-.3,.5556,PIN,.66,-.2],z:[.05,.1,.11,.2,.36,-.06,.42,-.1,.5,.2,.5556,PIN,.66,.34],lift:[.05,.03,.08,.04,.11,0,.36,0,.42,0,.49,.07,.5556,PIN,.6,.04,.66,0],yaw:[.42,0,.56,.4,.63,.4,.72,.1],roll:[.42,0,.56,.2,.63,.2,.72,0]},
    body:{pelvisDrop:[0,0,.2,.08,.6,.08,.74,.02,1,0],torsoRoll:[0,0,.2,-.05,.4,.12,.6,.1,1,0],torsoYaw:[0,0,.3,-.12,.56,.1,1,0],torsoPitch:[0,.08,.3,.14,.6,.14,1,.08],headPitch:[0,.35,.6,.35,.8,.1,1,0]},
    armS:{w:[0,0,.15,1,.8,1,.95,0],sx:[0,0,.3,-.2,.56,.2,.8,-.25],sz:[0,.2,.3,.5,.56,.55,.74,.25],el:[0,-1.2,.3,-.95,.56,-1.0,.8,-1.5]},
    armO:{w:[0,0,.15,1,.8,1,.95,0],sx:[0,0,.3,.2,.56,-.2,.8,.2],sz:[0,.2,.3,.55,.56,.4],el:[0,-1.2,.3,-.95,.56,-1.0,.8,-1.5]},
    flow:true,entryV:[0,2.5],heading:[0,0,.6,0,1,-.3],tail:{leg:'s',surface:'instep',push:.4,gap:.4},travelX:[0,0,.3,0,.56,-.3,.66,-.33,1.3,-.56],travelZ:[0,0,.1,.24,.2,.41,.3,.52,.56,.6,.66,.7,1.3,1.95],
    // (dec4g, after the Dec 4 audit) the ball from PHYSICS: it rolls in, the first inside touch sends it across at ~2 m/s and it keeps
    // rolling (slowing only on the grass) into the second touch, which pushes it on past the tackle at ~2.1 m/s
    ball:rollBall(1.05,0,.1,.75,0,1.14,[[.3016,-2.06,.36],[.5556,-.74,2.68]]),squash:[[.3,.6],[.56,.6]],
  },
  // Elastico (flip-flap): the outside of the boot pushes the ball out and the hips go with it; the boot stays behind the ball,
  // the ankle turns from toe-in to toe-out and the inside of the same boot snaps it back across (polish 5: knees bent, no lunge).
  elastico:{
    spec:{label:'Elastico',group:'dribble',seconds:1,phases:[.14,.5,.64],contacts:[{p:.2833,leg:'s',surface:'outside'},{p:.4833,leg:'s',surface:'inside'}],priority:3,ball:true,
      teach:'Two touches with the same foot: out with the outside, then straight back across with the inside. It needs soft ankles and a lot of practice.',
      history:'Rivelino made the elastico famous (he credited Sérgio Echigo); Ronaldinho brought it back.',
      trigger:'Flair move; a defender close and square on.',
      steps:[
        {p:0,name:'Dribble in',say:'Jog at the defender with the ball rolling just in front of your kicking foot. Bend your knees and stay over the ball.',show:.08},
        {p:.21,name:'Outside push',say:'Touch one: push the ball out to the side with the outside of your kicking foot, toes turned in, as if you are going that way.',show:.2833},
        {p:.33,name:'Go with it',say:'Lean your hips and shoulders the same way and keep your foot close behind the ball, so it really looks as if you are going that way.',show:.37},
        {p:.42,name:'Snap it back',say:'Touch two, the same foot: before the ball gets away, turn your toes out round it and snap it back across with the inside. Out, in: one quick move.',show:.4833},
        {p:.56,name:'Change direction',say:'Push off and go the other way after the ball, into the open space on that side.',show:.7},
        {p:.8,name:'Touch it on',say:'Touch three: take the ball on in your stride with your other foot, keep it close and run past the defender.',show:.97},
      ]},
    // (b5, Dec 5 2026: the old clip failed A2 + A22, a KEYED ball that sped up with no touch) ON THE MOVE: jogs in at 1.2 m/s on a
    // ball rolling from the first frame (rollBall: it changes speed ONLY at the two touches of the same boot, 0.2 s apart: the
    // OUTSIDE pushes it out at p 17/60, the INSIDE snaps it back across at p 29/60), then away on the new line and the run-out touch.
    hold:[0,0,.12,0,.13,1,.6,1,.62,-1,.74,-1,.78,0],
    o:{w:[.02,0,.08,1,.7,1,.78,0],x:[.05,-.13,.12,-.17,.4833,-.17,.6,-.2,.7,-.24],z:[.05,.08,.12,.16,.4833,.0,.6,-.12,.7,.1],lift:[.05,.03,.09,.04,.12,0,.6,0,.64,.08,.7,0]},
    s:{w:[0,0,.06,0,.14,1,.72,1,.8,0],x:[.14,.1,.21,-.06,.2833,PIN,.385,.24,.4833,PIN,.56,.12,.66,-.06],z:[.14,.12,.21,.2,.2833,PIN,.385,.27,.4833,PIN,.56,.42,.66,.36],lift:[.14,.04,.21,.05,.2833,PIN,.385,.05,.4833,PIN,.55,.05,.64,0],
      // (Feet) the snake: OUTSIDE of the boot first (toe in, inside edge up), then the same boot whips round behind the ball and the
      // INSIDE (toe out, outside edge up) snaps it back across
    yaw:[.16,0,.2833,-.55,.385,0,.4833,.55,.58,.1,.66,0],roll:[.18,0,.2833,-.25,.385,0,.4833,.2,.6,0],toe:[.2,0,.2833,.1,.4833,-.1,.58,0]},
    body:{pelvisDrop:[0,0,.2,.12,.2833,.15,.4833,.17,.7,.07,1,0],torsoRoll:[0,0,.2,-.08,.38,-.16,.4833,-.06,.6,.2,.8,.08,1,0],torsoYaw:[0,0,.38,.3,.56,-.26,1,0],pelvisYaw:[0,0,.38,.14,.56,-.14,1,0],pelvisRoll:[0,0,.38,-.07,.6,.06,1,0],
      torsoPitch:[0,.06,.38,.12,.6,.18,1,.08],headPitch:[0,.3,.5,.35,.7,.1,1,0]},
    // (b5) arms OUT and bent up for balance the whole clip (al from the near-side camera: an arm hanging by the body lies on the
    // near thigh): the ball-side arm swings up and out with the outside push, the other one with the snap back
    // (night2, audit dec5g / builder note: both arms held straight FORWARD at shoulder height, a "zombie" read) a counter-swing: the
    // arms stay out and up for balance (the near forearm must stay off the thighs from this side camera: al) but swing in opposite
    // phase: the ball-side arm goes back as the foot pushes out (touch 1) and forward as it snaps back (touch 2); the other arm the reverse
    armS:{w:[0,1,1,1],sx:[0,-.5,.2833,.2,.4833,-.7,.7,.1,1,-.4],sz:[0,1.75,.2833,1.9,.4833,1.7,.7,1.8,1,1.8],el:[0,-1.9,.2833,-1.6,.4833,-2.0,1,-2.0]},
    armO:{w:[0,1,1,1],sx:[0,.1,.2833,-.7,.4833,.2,.7,-.5,1,-.2],sz:[0,1.75,.2833,1.7,.4833,1.9,.7,1.8,1,1.8],el:[0,-1.9,.2833,-2.0,.4833,-1.6,1,-2.0]},
    armRun:{sx:-.45,sz:1.8,el:-2.0,amp:.25,elS:.2,rest:[-.35,1.6,-1.9],settle:.12},
    flow:true,entryV:[0,1.2],exitV:[-1.35,1.75],tail:{leg:'o',surface:'instep',reach:.545,ph:3.0,gap:.42,push:.1},heading:[0,0,.4833,0,.6,-.35,1,-.7],travelX:[0,0,.2833,.03,.4833,.12,.6,.1,1,.07],travelZ:[0,0,.1,.11,.2833,.24,.4833,.36,.6,.5,1,1.4],
    ball:rollBall(1,0,.1,.55,0,1.066,[[.2833,1.3,.8],[.4833,-1.62,2.05]]),squash:[[.2833,.5],[.4833,.8]],
  },
  // Roulette (Marseille turn; re-authored in polish 5): the sole of the foot nearest the defender (the OTHER rig leg) stops the
  // ball and drags it back while the body starts to spin away over the planted active foot; that sole comes off and plants
  // beyond the ball (back to the defender, the ball under the body); the spin goes on over it and the sole of the ACTIVE foot
  // takes the ball and rolls it on the way he was going. Two half-turns with the weight swap between them (A6), 1.1 s of spin.
  roulette:{
    spec:{label:'Roulette',group:'dribble',seconds:2,phases:[.2,.66,.82],contacts:[{p:.25,leg:'o',surface:'sole',to:.32},{p:67/120,leg:'s',surface:'sole',to:.64,sink:.004}],priority:3,ball:true,
      teach:'Keep your body between the ball and the defender while you spin round.',
      history:'Also called the Marseille turn or the 360; often called the Zidane turn or the Maradona turn.',
      trigger:'A defender coming in from the side.',
      steps:[
        {p:0,name:'Dribble in close',say:'Dribble toward the defender who is closing you down, the ball close in front of you. Plant your kicking foot beside the ball.',show:.1},
        {p:.18,name:'Sole on top',say:'Put the sole of your other foot flat on top of the ball and stop it. This is the foot nearest the defender.',show:.25},
        {p:.26,name:'Drag back and turn',say:'Drag the ball back toward you with that sole and start to spin away from the defender. Your shoulder turns to them first, then your back.',show:.31},
        {p:.34,name:'Step over the ball',say:'Lift the foot off the ball and step it down on the far side. Now you stand over the ball with your back to the defender, who cannot reach it.',show:.45},
        {p:.5,name:'Other sole rolls it on',say:'Keep spinning. The sole of your kicking foot comes down on top of the ball and rolls it on, the way you were going.',show:.6},
        {p:.66,name:'Finish and go',say:'Finish the turn until you face forward again, with the defender behind your shoulder. Push off, run after the ball and touch it on again in your stride.',show:.8},
      ]},
    // weight: the other foot (start) -> the active foot steps down beside the ball (.15) and carries the first half-turn -> the
    // other foot lands beyond the ball (.46, the turn rate is zero there) and carries the second -> the active foot's first stride (.79)
    hold:[0,1,.1,1,.12,-1,.45,-1,.47,1,.78,1,.8,-1,.87,-1,.89,0],
    s:{w:[0,0,.01,0,.04,1,.84,1,.9,0],x:[.01,.12,.1,.12,.47,.11,.52,.2,67/120,PIN,.65,.06,.7,.12,.76,.14],z:[.01,0,.1,.32,.47,.17,.52,.2,67/120,PIN,.65,.2,.7,.08,.76,.05],
      lift:[.01,0,.055,.09,.1,0,.47,0,.52,.3,67/120,PIN,.65,.36,.7,.18,.76,0],toe:[.01,0,.055,.15,.1,0,.47,0,.52,.1,.66,.1,.76,0]},
    o:{w:[.1,0,.14,1,.8,1,.84,1,.94,1,1,0],x:[.12,-.12,.2,-.17,.25,PIN,.33,-.25,.39,-.24,.44,-.21,.8,-.06,.9,-.12],z:[.12,-.13,.2,.12,.25,PIN,.33,-.03,.39,-.02,.44,0,.8,-.26,.9,.1,1,.3],
      lift:[.12,0,.2,.42,.25,PIN,.33,.4,.39,.2,.44,0,.8,0,.88,.1,.96,.02],toe:[.12,0,.22,.1,.34,.1,.44,0]},
    body:{pelvisDrop:[0,0,.2,.07,.5,.12,.6,.13,.8,.07,1,0],torsoPitch:[0,.06,.25,.12,.4,.06,.52,.08,.64,.16,.81,.14,1,.22],headPitch:[0,.3,.25,.4,.64,.35,.8,.1,1,0],
      // shoulders and head lead each half-turn (+ = the way he spins)
      torsoYaw:[0,0,.22,.1,.34,.3,.46,.1,.56,.3,.7,.1,.81,0],headYaw:[0,0,.3,.4,.46,.15,.6,.45,.78,0],torsoRoll:[0,0,.26,0,.4,.16,.5,.06,.64,.08,.81,0]},
    // (roulette dec5) arms OUT for balance through the whole spin (bent ~100 deg, held wide: sz 1.2-1.4), never hanging beside a leg or
    // over the ball; armRun owns the run-out (as the scissors: the ball-side arm out and rolled up)
    armS:{w:[0,1],sx:[0,-.8,1,-.8],sz:[0,2,1,2],el:[0,-2.1,1,-2.1]},
    armO:{w:[0,1],sx:[0,-.8,1,-.8],sz:[0,2,1,2],el:[0,-2.1,1,-2.1]},
    armRun:{sx:-.6,sz:1.85,el:-2.05,amp:.12,elS:.2,rest:[-.15,1.0,-1.55],settle:.12,out:{sx:-.45,sz:1.4,el:-2.1,amp:.4}},standIn:true,
    flow:true,exitV:[-.3,2.2],stops:[.46],tail:{leg:'o',surface:'instep',min:.4,gap:.42,push:.1,after:.25,reach:.57},heading:[0,0,.24,0,.46,2.3562,.81,6.2832,1,6.2832],travelX:[0,0,.24,.03,.46,.1,.64,.17,.81,.3,1,.22],travelZ:[0,0,.24,.27,.46,.62,.64,.85,.81,1.04,1,1.66],
    ball:rollBall(2,0,-.19,.42,0,.8,[[.25,.15,-.9],[.31,.03,-.25],[67/120,-.2,.9],[.58,-.15,1.2],[.6,-.05,1.7],[.63,.6,2.9]]),squash:[[.25,-.4],[67/120,-.4]],
  },
  // Rainbow flick (lambreta): the ball is trapped behind the active heel, the other boot rolls it up the back of the
  // active calf, then the active heel flicks it up and over the head; land, look up and run on to it.
  rainbowFlick:{
    spec:{label:'Rainbow flick',group:'dribble',seconds:2.4,phases:[.1,.42,.56],contacts:[{p:.14,leg:'o',surface:'toe'},{p:.36,leg:'o',surface:'toeLift'},{p:.43,leg:'s',surface:'flick'}],priority:3,ball:true,
      teach:'Roll it up the back of your leg, flick your heel, and look up to find it. A trick for practice: in a match it only works on a flat-footed defender.',
      history:'Known in Brazil as the lambreta; Jay-Jay Okocha and Neymar have done it in top matches.',
      trigger:'Flair: the ball at the feet, running straight at a defender who is standing still.'},
    hold:[0,1,.08,1,.1,-1,.39,-1,.41,1,.6,1,.62,-1,.74,-1,.78,0],
    s:{w:[0,0,.02,1,.1,1,.16,0,.37,0,.39,1,.64,1,.72,0],x:[0,.12,.08,.1,.4,.1,.43,PIN,.5,.1,.6,.12],z:[0,0,.08,.26,.4,.26,.43,PIN,.5,-.2,.6,.08],
      lift:[0,0,.05,.08,.08,0,.4,0,.43,PIN,.5,.46,.6,0],toe:[.39,0,.43,.3,.5,.4,.6,0]},
    o:{w:[.08,0,.11,1,.39,1,.46,0],x:[.11,-.12,.14,PIN,.36,PIN,.39,-.1],z:[.11,0,.14,PIN,.36,PIN,.39,-.1],lift:[.11,0,.125,.06,.14,PIN,.36,PIN,.39,0],toe:[.11,0,.14,-.2,.36,-.5,.39,0]},
    body:{torsoPitch:[0,.05,.1,.15,.36,.3,.44,.35,.56,.05,.66,-.16,.82,-.12,1,.12],headPitch:[0,.3,.36,.35,.46,-.2,.6,-.45,.85,-.15,1,.1],pelvisDrop:[0,0,.1,.06,.36,.08,.44,.04,.6,0],
      torsoYaw:[0,0,.2,.12,.4,.1,.5,0]},
    armS:{w:[0,0,.08,1,.8,1,.95,0],sx:[0,0,.3,-.2,.44,-.5,.6,-.2,.8,-.3],sz:[0,.2,.3,.55,.44,.8,.6,.4],el:[0,-.5,.44,-.3,.6,-.9]},
    armO:{w:[0,0,.08,1,.8,1,.95,0],sx:[0,0,.3,-.2,.44,-.5,.6,-.2,.8,.3],sz:[0,.2,.3,.55,.44,.8,.6,.4],el:[0,-.5,.44,-.3,.6,-.9]},
    travelZ:[0,0,.6,0,.8,.06,1,.25],
    ball:[[0,.06,R,-.01,'h'],[.14,.06,R,-.01,'s'],[.36,.08,.4,-.02,'s'],[.43,.08,.42,-.01,'l'],[.47,.07,1.16,-.48,'b'],[.96,.04,R,.74,'o'],[1,.03,R,.9,'h']],squash:[[.4,-.8],[.43,1.2]],
  },
  // Shield (hold-up): low, wide, back and side to the defender on the active side, that arm out for feel (not a
  // push), the ball on the far boot. Freeze progress inside holdWindow to keep holding.
  shield:{
    spec:{label:'Shield',group:'dribble',seconds:1.6,phases:[.2,.8,.9],contacts:[],priority:1,ball:true,holdWindow:[.2,.8],
      teach:'Get low, make yourself big, arm out to feel the defender (no pushing), ball on your far foot.',
      trigger:'The carrier pressured from behind; a striker holding the ball up.'},
    hold:[0,-1,.08,-1,.1,1,.92,1,.96,0],
    o:{w:[0,0,.01,1,.1,1,.16,0],x:[0,-.12,.08,-.26],z:[0,0,.08,.1],lift:[0,0,.05,.06,.08,0]},
    s:{w:[.08,0,.11,1,.84,1,.98,0],x:[.11,.12,.2,.34],z:[.11,0,.2,-.1],lift:[.11,0,.16,.07,.2,0]},
    body:{pelvisDrop:[0,0,.2,.14,.8,.14,1,0],torsoYaw:[0,0,.2,-.3,.8,-.3,1,0],pelvisYaw:[0,0,.2,-.12,.8,-.12,1,0],torsoRoll:[0,0,.2,-.12,.8,-.12,1,0],torsoPitch:[0,.04,.2,.22,.8,.22,1,.04],
      headPitch:[0,.1,.2,.3,.8,.3,1,0],headYaw:[.2,0,.34,.5,.46,.1,.6,.1,.7,.45,.8,0]},
    armS:{w:[0,0,.18,1,.82,1,.95,0],sx:[0,0,.2,.75,.8,.75],sz:[0,.2,.2,.95,.8,.95],el:[0,-.5,.2,-.45,.8,-.45]},
    armO:{w:[0,0,.18,1,.82,1,.95,0],sx:[0,0,.2,-.1,.8,-.1],sz:[0,.2,.2,.45,.8,.45],el:[0,-.5,.2,-1,.8,-1]},
    heading:[0,0,.2,-.7,.8,-.7,1,-.6],
    ball:[[0,-.12,R,.42,'s'],[.2,-.32,R,.26,'h'],[1,-.32,R,.26,'h']],
  },
  // Fair charge (Law 12): shoulder to shoulder, arms in, ball within playing distance, both feet on the ground.
  shoulderCharge:{
    spec:{label:'Shoulder challenge',group:'defend',seconds:.9,phases:[.25,.45,.7],contacts:[],priority:2,ball:false,
      teach:'Shoulder to shoulder, arms in, ball close: that is a fair challenge (Law 12). No pushing with hands or elbows.',
      trigger:'Two players racing side by side for a loose ball.'},
    hold:[0,1,.2,1,.23,-1,.72,-1,.76,0],
    s:{w:[0,0,.06,1,.24,1,.3,0],x:[.06,.12,.21,.3],z:[.06,0,.21,.08],lift:[.06,0,.14,.07,.21,0]},
    o:{w:[.22,0,.26,1,.7,1,.8,0],x:[.26,-.12,.45,-.2,.6,-.18],z:[.26,0,.45,-.06,.6,.1],lift:[.26,0,.5,.03,.6,0]},
    body:{pelvisDrop:[0,0,.25,.1,.5,.1,.8,0],torsoRoll:[0,0,.25,-.42,.4,-.48,.6,-.2,.85,0],torsoYaw:[0,0,.25,.26,.45,.3,.8,0],pelvisRoll:[0,0,.3,-.06,.6,0],torsoPitch:[0,.05,.3,.14,.6,.1,1,.04],headRoll:[0,0,.3,.18,.7,0]},
    armS:{w:[0,0,.12,1,.75,1,.9,0],sx:[0,0,.25,.05,.6,.05],sz:[0,.18,.25,.08,.6,.1],el:[0,-.5,.25,-1.45,.6,-1.3]},
    armO:{w:[0,0,.12,1,.75,1,.9,0],sx:[0,0,.25,-.2,.6,.1],sz:[0,.2,.25,.6,.6,.45],el:[0,-.5,.25,-.8,.6,-.9]},
    travelX:[0,0,.25,.06,.4,.14,.6,.12,1,.12],travelZ:[0,0,1,.5],squash:[[.35,-1.2]],
  },
  // Scan (shoulder check): look over one shoulder, back to the ball, over the other. Legs free: overlays any gait.
  scan:{
    spec:{label:'Scan',group:'vision',seconds:1.4,phases:[.12,.5,.92],contacts:[],priority:1,ball:false,
      teach:'Look before you get it: check your shoulder so you know where your teammates and the space are.',
      history:'Research by Geir Jordet found top midfielders scan about every two seconds before receiving, and complete more forward passes when they do.',
      trigger:'About a second before a pass arrives, or a midfielder when the ball is far away.'},
    body:{headYaw:[0,0,.12,0,.26,.6,.38,.56,.46,0,.58,0,.7,-.6,.82,-.56,.92,0],torsoYaw:[0,0,.26,.62,.38,.58,.46,0,.58,0,.7,-.62,.82,-.58,.92,0],
      headPitch:[0,0,.26,-.08,.4,-.06,.46,0,.7,-.08,.84,-.06,.92,0],pelvisYaw:[0,0,.26,.16,.4,.14,.46,0,.7,-.16,.84,-.14,.92,0]},
  },
  // ======================================================================================== batch 2 (MOVES.md § F)
  // ---------------------------------------------------------------------------------- turns and ball mastery
  // Inside cut (inside hook): plant the other boot beside the ball, hook the inside of the active boot round it and
  // cut it sharply across the body; the body follows it the other way.
  insideCut:{
    spec:{label:'Inside cut',group:'dribble',seconds:1.2,phases:[.2,.46,.62],contacts:[{p:.4167,leg:'s',surface:'inside'}],priority:1,ball:true,
      teach:'Hook the inside of your foot round the ball and cut it across your body: a sharp change of direction leaves the defender running the wrong way.',
      trigger:'A dribbler with a defender running alongside or closing from the front.',
      steps:[
        {p:0,name:'Dribble',say:'Run with the ball just in front of your cutting foot, head up, so you can see where the defender is.',show:.06},
        {p:.08,name:'Plant',say:'Step your other foot down beside the ball and a little behind it, knee bent. It will hold you up for the cut.',show:.2},
        {p:.25,name:'Reach round the ball',say:'Swing your cutting foot past the ball to its outside, with your toe turned in a little.',show:.34},
        {p:.38,name:'Cut it across',say:'Hook the inside of your foot round the ball and cut it sharply across your body, in front of your standing foot.',show:.44},
        {p:.5,name:'Turn with it',say:'Your hips, shoulders and head follow the ball the new way. Bend low and push off your standing foot.',show:.58},
        {p:.66,name:'Accelerate away',say:'Sprint after the ball into the open space and touch it on with your other foot. The defender is still running the old way.',show:.86},
      ]},
    hold:[0,0,.28,0,.3,1,.6,1,.62,-1,.73,-1,.75,1,.8,1,.84,0],
    o:{w:[0,0,.1,1,.72,1,.8,0],x:[0,-.12,.14,-.12,.25,-.31,.28,-.31,.6,-.22,.72,-.12],z:[0,0,.14,-.27,.2,-.06,.25,.13,.28,.13,.6,.22,.72,.3],lift:[0,0,.14,0,.16,.1,.2,.14,.24,.06,.255,0,.6,0,.615,.05,.66,.1,.72,0]},
    s:{w:[0,0,.05,1,.66,1,.74,0],x:[0,.12,.1,.2,.28,.2,.33,.38,.37,.35,.4167,PIN,.54,.2],z:[0,0,.07,.02,.14,.05,.28,-.22,.33,.04,.37,.13,.4167,PIN,.54,.3],lift:[0,0,.07,.12,.14,0,.28,0,.34,.1,.38,.1,.4167,PIN,.47,.06,.54,0],toe:[.25,0,.34,.1,.42,0,.5,0],
      // (Feet) the chop: the boot reaches past the ball and the inside cuts across it, toe turned a little in
    yaw:[.3,0,.4,-.5,.42,-.5,.54,-.1,.62,0]},
    body:{pelvisDrop:[0,0,.24,.08,.46,.1,.7,.03,1,0],torsoRoll:[0,0,.2,-.08,.42,.22,.6,.3,.8,.1,1,0],torsoYaw:[0,0,.3,.1,.44,-.3,.62,-.35,1,0],pelvisYaw:[0,0,.44,-.15,.62,-.2,1,0],
      torsoPitch:[0,.06,.3,.16,.5,.2,.8,.16,1,.08],headPitch:[0,.25,.4,.4,.6,.1,1,0]},
    armS:{w:[0,0,.15,1,.8,1,.95,0],sx:[0,0,.4,-.3,.62,.3],sz:[0,.25,.42,.45,.62,.35],el:[0,-1.2,.42,-1.1,.62,-1.5]},
    armO:{w:[0,.7,.15,1,.8,1,.95,0],sx:[0,-.7,.3,-.6,.48,-.6,.62,-.3],sz:[0,.15,.3,.5,.48,.5,.62,.5],el:[0,-1.2,.3,-1.5,.48,-1.5,.62,-1.5]}, // (dec4l) bent and forward at the cut: the wide straight arm hid 36 % of the ball (whole forearm, visible.cjs)
    // (dec4g, after the Dec 4 audit) jogs in at 2.5 m/s (lead-in) on a ball that rolls from the first frame and slows only on the grass
    // (no untouched brake); the inside chops it ~70 deg across at 3 m/s and the body explodes after it faster than it came in.
    flow:true,stops:[.28],entryV:[0,2.5],exitV:[-2.45,.9],tail:{leg:TL.insideCut[0],surface:'instep'},heading:[0,0,.4,0,.62,-1.15,1,-1.2],travelX:[0,0,.32,0,.44,.06,.6,-.17,1,-1],travelZ:[0,0,.16,.42,.28,.66,.4167,.84,.54,.93,1,1.62], // (dec4h) ends .04 further: the run-out hand-over meets the gait in a softer phase (knee 40 -> 33)
    ball:rollBall(1.2,0,.03,.5,0,1.6,[[.4167,-2.82,1.03]]),squash:[[.28,-.8],[.42,.8]],
  },
  // Outside cut (outside hook): the active boot crosses in front of the ball and pushes it away with the outside,
  // the body leans after it and bursts that way; the body stays between the defender and the ball.
  outsideCut:{
    spec:{label:'Outside cut',group:'dribble',seconds:1,phases:[.18,.44,.6],contacts:[{p:.4,leg:'s',surface:'outside'}],priority:1,ball:true,
      teach:'Push it away with the outside of your foot and go with it: your body stays between the defender and the ball.',
      trigger:'A dribbler with space on the side of the ball away from the defender.',
      steps:[
        {p:0,name:'Dribble and look',say:'Run with the ball in front of you, head up, and give it a small touch on with your kicking foot. The defender is coming from your inside; the open space is on your outside.',show:.06},
        {p:.1,name:'Foot inside the ball',say:'Lift your kicking foot and bring it to the inside of the ball, toe pointed down and turned in a little.',show:.26},
        {p:.34,name:'Push it out',say:'Push the ball away from the defender with the outside of your foot, the little-toe side of your boot.',show:.41},
        {p:.48,name:'Lean and push off',say:'Lean the way the ball went and push off your standing foot. Your body is now between the defender and the ball.',show:.58},
        {p:.66,name:'Accelerate away',say:'Sprint after the ball into the open space and touch it on with your other foot, before the defender can turn round.',show:.86},
      ]},
    // (dec4h) jogs in at 2.5 m/s (entryV) onto a ball rolling from the first frame (rollBall); the cut sends it ~51 deg at 2.3 m/s;
    // root ends (.6, 1.48) at the old 2.4 m/s exit (the run-out hand-over meets the gait without a knee snap); a less hunched run.
    hold:[0,0,.12,0,.14,1,.56,1,.58,-1,.64,-1,.68,0],
    // (dec4d) the standing foot steps in beside the ball first (it stood under the hips and was left 24 cm behind by .47: a support re-step hop)
    o:{w:[0,0,.03,1,.13,1,.15,0],x:[0,-.12,.13,-.15],z:[0,0,.13,.2],lift:[0,0,.05,.07,.11,.015,.13,0]},
    s:{w:[.08,0,.14,1,.58,1,.66,0],x:[.14,.12,.26,.02,.34,.04,.4,PIN,.5,.12],z:[.14,0,.26,.16,.34,.24,.4,PIN,.5,.36],lift:[.14,0,.26,.08,.4,PIN,.46,.05,.52,0],toe:[.14,0,.26,.1,.4,.1,.52,0],
      // (Feet) toe in and down, inside edge up: the outside of the boot carries the ball away
    yaw:[.14,0,.3,-.3,.4,-.3,.52,0],roll:[.14,0,.4,-.2,.52,0]},
    body:{pelvisDrop:[0,0,.2,.07,.45,.09,1,0],torsoRoll:[0,0,.2,.1,.4,-.25,.6,-.2,.8,-.06,1,0],torsoYaw:[0,0,.26,-.2,.42,.25,.62,.3,1,0],pelvisYaw:[0,0,.3,-.1,.5,.18,1,0],
      torsoPitch:[0,.06,.3,.14,.6,.13,1,.06],headPitch:[0,.25,.4,.4,.6,.1,1,0]},
    // (dec4i, audit item 4) the ball-side arm stays up and out to the side in the push-off: from Behind its hand was drawn over the ball (a 'handball')
    // (dec4r item 2, audit dec4e: the arm out to the side lay across the top of the ball at the cut, from the rear quarter) the
    // ball-side arm COUNTER-SWINGS BACK as that leg reaches across and pushes out (shoulder back .5-.75, close to the body), out
    // again for balance in the push-off: framecheck o (arm / hand / body over the ball at the touches) 14-17 % -> 0 %
    // (dec4s, audit dec4f: that arm hung straight down beside the kicking leg to knee height, pink like the tights: a THIRD LEG at
    // phone size, and its hand on the ball's edge at p .35-.37) from foot-lift to push-off the ball-side arm is BENT ~85 deg and held
    // OUT to the side (sz 1.2-1.3), hand 14-23 cm above the hip (waist to chest), >= 0.5 m from the ball, clear of the ball's and
    // the kicking leg's silhouettes on screen (framecheck ow / hh). Not BACK: the elbow is a forward hinge, so with the upper arm swung
    // back the forearm points down and the hand drops to the hip and over the leg from the rear-quarter camera; the torso's counter-yaw
    // carries the shoulders instead. Run-out (.62-1): both arms swing bent and opposite to the legs (free arm back as its leg strides),
    // fading into the gait's swing by p 1 (it held the free arm stiff forward .45-.95)
    // (dec4t, audit dec4g: from the cut to push-off, p .50-.80, that forearm lay flat across the lifted thigh, pink on pink: at phone
    // size a raised second knee) the arm is RAISED as the knee lifts: elbow above the shoulder (sz 2.3) from .5 to .75, forearm bent
    // forward at shoulder height, clear sky between it and either thigh on screen (the lean drops the near shoulder to hip height on
    // screen, so 'out to the side' alone stays over the thigh); then down and back into the run (.89-.97). Elbow bent more at .22-.36
    // (from Behind it read as a straight wing). Free arm in the run-out: up and forward (sz .45, el -1.6), not across its thigh.
    // Both arms keep full weight to p 1 (bent, hand above the hip) and hand over to the gait in the pose's own 0.15 s fade: with
    // the old .8-1 weight fade the near arm hung straight down beside the leg at p .95-1.1 (acceptance dec4t, first build)
    armS:{w:[0,0,.15,1],sx:[0,0,.22,.1,.36,-.05,.5,-.3,.6,-.2,.75,-.2,.9,0,1,-.1],sz:[0,.25,.22,1.25,.36,1.3,.5,2.3,.75,2.3,.9,1.45,1,1.4],el:[0,-1.2,.22,-1.75,.36,-1.75,.5,-1.6,.6,-1.5,.75,-1.6,.9,-2.0,1,-2.1]},
    armO:{w:[0,0,.15,1],sx:[0,0,.4,-.25,.5,.2,.62,.4,.75,.3,.88,-.1,1,-.3],sz:[0,.25,.42,.45,.62,.5,.75,.6,.88,.45,1,.3],el:[0,-1.2,.42,-1.0,.6,-1.35,.85,-1.6,1,-1.5]},
    armRun:{sx:-.25,sz:1.2,el:-1.75,amp:.35,elS:.2,rest:[-.15,1.0,-1.55],settle:.12},
    flow:true,runOut:.3,entryV:[0,2.5],exitV:[1.87,1.49],tail:{leg:TL.outsideCut[0],surface:'instep',min:.45,push:.5,gap:.5},heading:[0,0,.4,0,.44,.2,.56,.8,1,.9],travelX:[0,0,.4,.04,.52,.1,1,.6],travelZ:[0,0,.1,.24,.2,.42,.3,.53,.4,.6,.52,.68,1,1.48],
    // (dec4l item 6) take-away 2.86 -> 2.3 m/s at the same ~51 deg: the bean ends ~0.73 m behind it at the clip's end (was 0.87-0.9);
    // runOut .3: the gate's run-out stops before the bean, now closer, would run onto the ball (the viewer ends at p .72, no run-out)
    ball:rollFrom(1,.3,.45,.2,.7,.06,1.26,[[.4,1.8,1.43]]),lead:{leg:'s',surface:'instep',gap:.55,ph:3.0,pre:.35},squash:[[.18,-.6],[.4,.8]],
  },
  // Fake shot (shot fake, then an inside cut): plant as if to shoot, full back-swing, the downswing checks just short of the
  // ball and the same boot goes straight round its outside: the inside cuts the ball across the body and he goes the other way.
  fakeShot:{
    // (Polish, Nov 26 2026: owner "doesn't look like a fake shot, looks like it's just cutting back"; audit § 3.3) A committed
    // shot that never comes: two running strides behind a rolling ball, the standing foot planted BESIDE the ball, a full wind-up
    // (heel up behind, shoulders counter-rotated, arms out), a fast downswing that STOPS short of the ball, and only then the
    // hook round the outside and the inside-foot cut, the boot trailing the ball.
    spec:{label:'Fake shot',group:'dribble',seconds:1.6,phases:[.12,.5,.62],contacts:[{p:.5,leg:'s',surface:'inside'}],priority:1,ball:true,
      teach:'Shape to shoot and swing, but stop your foot before the ball. When the defender blocks or dives in, cut it inside and go.',
      trigger:'In shooting range with a defender stretching or sliding to block the shot.',
      steps:[
        {p:0,name:'Run at goal',say:'Run at goal behind the ball, rolling a little in front of your kicking foot. Look up at the goal, as if you have picked your corner.',show:.08},
        {p:.14,name:'Plant to shoot',say:'Take a long last stride and step your standing foot down beside the ball, toes pointing at goal, just like a real shot. Eyes on the ball.',show:.265},
        {p:.28,name:'Big backswing',say:'Swing your kicking leg right back, heel up high behind you, your other arm out and your chest over the ball. The defender has to believe the shot is coming.',show:.36},
        {p:.38,name:'Swing and stop',say:'Drive your foot down fast at the ball, but stop it just short, a little to the outside. The defender throws a leg in to block a shot that never comes.',show:.45},
        {p:.47,name:'Cut it inside',say:'Do not wait. The same foot goes straight round the outside of the ball and its inside pulls the ball across your body, past the blocking leg.',show:.51},
        {p:.6,name:'Go the new way',say:'Stay low, turn with the ball and push off hard. Touch it on with your other foot in your next stride, then shoot from the new angle, or pass, before the defender gets back up.',show:.78},
      ]},
    hold:[0,0,.26,0,.28,1,.66,1,.68,-1,.76,-1,.8,0],
    // two keyed running strides (no support lock: each standing boot is keyed against the root's travel, so it stays on its spot), then the plant
    o:{w:[0,1,.76,1,.84,0],x:[0,-.12,.13,-.12,.24,-.32,.27,-.32,.66,-.22,.76,-.12],z:[0,0,.13,-.27,.19,-.06,.24,.13,.27,.13,.66,.21,.76,.3],lift:[0,0,.13,0,.15,.1,.19,.14,.23,.06,.245,0,.66,0,.675,.05,.71,.1,.76,0]},
    // (polish 5) ONE swing: the wind-up reaches the top at .35 and floats there to .375 (still moving a little: not a statue), the leg
    // drives down and forward in 0.10 s and checks at .44 with the toe just short of the back of the ball, a little to its outside;
    // from there the same boot goes straight round the outside and its inside takes the ball at .5 (0.10 s after the check: no wait).
    s:{w:[0,1,.72,1,.8,0],x:[0,.12,.27,.12,.365,.2,.415,.32,.44,.34,.47,.3,.5,PIN,.6,.2],
    z:[0,0,.07,.02,.13,.05,.27,-.22,.35,-.6,.375,-.62,.4,-.5,.425,-.24,.44,-.15,.46,-.1,.5,PIN,.6,.3],
    lift:[0,0,.07,.12,.13,0,.27,0,.35,.6,.375,.63,.4,.5,.425,.2,.44,.11,.46,.1,.5,PIN,.55,.06,.6,0],toe:[.27,0,.35,.7,.375,.7,.44,.4,.5,0],
    yaw:[.445,0,.49,-.95,.5,-.95,.6,-.1,.68,0]},
    // (batch3d) margin at the cut: the boot turned further (yaw -.95, was -.62) and the hips a little higher (pelvisDrop .1 at .5, was
    // .15): the kicking shin clears the ball by 14 mm (was 5); the run-out touch a touch further out (tail gap .53, was .5): >= 10 mm
    body:{pelvisDrop:[0,.05,.07,.03,.13,.07,.19,.04,.245,.09,.27,.08,.375,.06,.445,.13,.5,.1,.7,.05,1,0],torsoPitch:[0,.24,.13,.26,.2,.24,.27,.16,.35,.16,.375,.16,.445,.36,.5,.34,.58,.26,.75,.18,1,.08],headPitch:[0,-.05,.14,-.05,.27,.3,.35,.25,.375,.25,.445,.45,.5,.4,.62,.1,.75,0],
      // the chest opens and the trunk leans over the plant foot at the top; then everything drives down at the ball, checks, and turns away with the cut
      pelvisYaw:[0,0,.27,0,.35,.4,.375,.4,.445,0,.5,-.1,.6,-.25,1,0],torsoYaw:[0,0,.27,0,.35,-.38,.375,-.38,.445,.18,.5,-.1,.6,-.35,.8,0],torsoRoll:[0,0,.35,.18,.375,.18,.445,.05,.5,.15,.6,.25,.75,.08,1,0],chestArch:[.27,0,.35,.16,.375,.16,.445,0]},
    // wind-up: the standing-side arm forward and out with a soft elbow, the kicking-side arm back and lower; they swap on the downswing
    armS:{w:[0,1,.7,1,.84,0],sx:[0,-.15,.09,.05,.2,-.6,.27,-.25,.35,.7,.375,.7,.445,-.4,.5,.1,.6,.25,.7,-.35],sz:[0,1.3,.13,1.15,.2,.65,.3,.7,.375,.7,.445,.6,.52,1.0,.62,.95,.75,1.05],el:[0,-2.1,.09,-2.15,.2,-1.7,.27,-1.2,.35,-.6,.375,-.6,.445,-.9,.52,-1.5,.62,-1.4,.75,-1.7]},
    armO:{w:[0,1,.7,1,.84,0],sx:[0,-.15,.09,-.6,.2,.2,.27,.05,.35,-.6,.375,-.6,.445,.35,.5,-.1,.6,-.1,.7,.45],sz:[0,.45,.2,.55,.3,.95,.35,1.2,.375,1.3,.41,1.3,.445,1.0,.52,1.1,.62,1.5,.75,1.4],el:[0,-1.6,.09,-1.6,.2,-1.95,.27,-1.1,.35,-.35,.375,-.35,.445,-.9,.52,-1.6,.62,-2.15,.75,-2.1]},
    armRun:{sx:-.1,sz:1.1,el:-1.7,amp:.5,elS:.3,rest:[-.1,1.0,-1.55],settle:.12},
    stops:[0,.13,.27], // the strides land; THE CHECK: the swing stops short of the ball for one beat, then the cut
    flow:true,entryV:[0,1.8],heading:[0,0,.5,0,.54,-.2,.64,-.75,1,-.8],travelX:[0,0,.4,0,.5,.09,1.3,-.75],travelZ:[0,0,.13,.27,.27,.54,.5,.6,1.3,1.67],
    ball:[[0,.03,R,.52,'r',1.4],[.5,.03,R,.8727,'r',.8],[1,-.8544,R,2.0292,'h']],tail:{leg:'o',surface:'instep',gap:.53},squash:[[.445,.9],[.5,.6]],
  },
  // Nutmeg: sell a little dip, side-foot the ball through the defender's legs a little across (toward the passing side), ONE keyed
  // side-step past his shoulder, then a STRAIGHT run onto it and a touch in stride with the other foot (nutmeg2, Dec 5 2026: the
  // shared gait only runs on the straight; the curved run round him popped the knees and head wherever the curvature changed).
  // (nutmeg2-dec6) RESTAGED for the camera: the defender stands a bit further off (1.35 m), the ball goes through STRAIGHT-ish (14 deg
  // away from the camera side), the attacker goes round WIDE on his kicking-foot side (the camera side, never behind the ghost) in
  // three keyed steps, then runs a straight diagonal back onto the ball; the defender turns the other way (away from him) and drifts off.
  nutmeg:{
    spec:{label:'Nutmeg',group:'dribble',seconds:1.7,phases:[.1506,.32,.5412],contacts:[{p:.32,leg:'s',surface:'inside'}],priority:2,ball:true,
      teach:'Watch the defender\'s feet: when they open, slide the ball through the legs, step past their shoulder and run straight onto it.',
      trigger:'A tight 1v1 with the defender square on and the feet wide apart.',
      steps:[
        {p:0,name:'Get close',say:'Dribble up close to the defender, about one big step away, and look at their feet. You want both feet side by side and wide apart: that gap is your way through.',show:.04},
        {p:.09,name:'Plant and dip',say:'Step your standing foot down beside the ball and dip a shoulder a little, as if you might go round. The defender sets their weight and keeps the legs open.',show:.14},
        {p:.17,name:'Line it up',say:'Bring your kicking foot out to the side of the ball and turn it out, so the inside of your foot faces the gap.',show:.26},
        {p:.3,name:'Slide it through',say:'Push the ball with the inside of your foot, low and firm, straight through the gap between the defender\'s feet. It rolls on behind them.',show:.37},
        {p:.4,name:'Go round wide',say:'Do not stop to watch it. Step out wide on your kicking-foot side, well away from the defender, and take two quick steps round them. Go round them, never into them.',show:.5},
        {p:.66,name:'Run onto it',say:'The defender turns the wrong way. Run a straight line back onto the ball behind them and touch it on with your other foot. A nutmeg only counts if you keep the ball.',show:.95},
      ]},
    hold:[0,-1,.1129,-1,.1318,1,.3882,1,.4,-1,.5294,-1,.5412,1,.6706,1,.6824,-1,.7294,-1,.7412,0],
    o:{w:[.0188,0,.0565,1,.7412,1,.9176,0],x:[.0565,-.12,.1318,-.24,.4,-.4277,.5412,-.244,.6824,-.4812,.9176,-.4812],z:[.0565,0,.1318,.3,.4,-.0004,.5412,.1699,.6824,.0578,.9176,-.8217],lift:[.0565,0,.0941,.07,.1318,0,.4118,0,.4706,.14,.5412,0,.6824,0,.9176,.08]},
    s:{w:[.1129,0,.1506,1,.7412,1,.9176,0],x:[.1506,.12,.2447,.32,.32,PIN,.3529,.22,.4,.1697,.5412,-.2225,.6824,.1892,.7412,.1892],z:[.1506,0,.2447,.12,.32,PIN,.3529,.45,.4,.1755,.5412,-.15,.6824,.0334,.7412,-.2016],lift:[.1506,0,.2447,.12,.32,PIN,.3529,.08,.4,0,.5529,0,.6118,.18,.6824,0],toe:[.1506,0,.2447,-.1,.32,-.08,.4353,0]},
    body:{pelvisDrop:[0,0,.1506,.08,.32,.08,.4,.1,.5412,.05,1,0],torsoRoll:[0,0,.0941,-.2,.1882,-.1,.32,.05,.4588,.15,.6,0],torsoPitch:[0,.08,.1882,.15,.32,.2,.5412,.22,1,.12],headPitch:[0,.3,.32,.4,.5412,.15,1,0],torsoYaw:[0,0,.1882,.15,.32,.05,.4,0]},
    armS:{w:[0,1,.8,1,.9176,0],sx:[0,-.4,.2612,-.4,.32,-.4,.5412,-.5,.7412,-.5],sz:[0,2.1,.2612,2.1,.32,2.1,.5412,1.9,.7412,1.9],el:[0,-1.8,.2612,-1.75,.32,-1.7,.5412,-2,.7412,-2]},
    armO:{w:[0,1,.8,1,.9176,0],sx:[0,-.4,.2612,-.55,.32,-.7,.5412,-.2,.7412,-.2],sz:[0,1.5,.2612,1.55,.32,1.6,.5412,1.8,.7412,1.8],el:[0,-1.9,.2612,-1.9,.32,-1.9,.5412,-1.8,.7412,-1.8]},
    armRun:{sx:-.5,sz:1.75,el:-2.0,amp:.25,elS:.2,rest:[-.3,1.5,-1.9],settle:.12},
    flow:true,entryV:[0,0],exitV:[-1.2944,2.3695],tail:{leg:'o',surface:'instep',pace:2.6,push:.2,reach:.58},heading:[0,0,.32,0,.4706,.35,.6824,-.5,1,-.5],travelX:[0,0,.1882,0,.32,-.04,.4,.18,.5412,.62,.6824,.85,.7618,.6979,.8412,.5393,.9206,.3743,1,.2028],travelZ:[0,0,.1882,.03,.32,.07,.4,.24,.5412,.5,.6824,.88,.7618,1.1584,.8412,1.4487,.9206,1.7508,1,2.0647],
    ball:rollBall(1.7,0,.08,.38,0,.62,[[.32,-.629,2.5228]]),squash:[[.1318,-.6],[.32,.7]],
  },
  // ------------------------------------------------------------------------------------- finishing and passing
  // Chip: plant beside the ball, a short back-swing, stab the toe under the ball and lean back: it floats up and
  // drops (a real gravity arc, apex ~2.6 m, ~8 m out).
  chipShot:{
    spec:{label:'Chip shot',group:'shoot',seconds:2,phases:[.15,.32,.44],contacts:[{p:.3,leg:'s',surface:'toe'}],priority:2,ball:true,
      teach:'When the keeper rushes off the line, stab your foot under the ball and lean back: it floats over them and drops into the goal.',
      trigger:'Through on goal with the keeper off the line.'},
    hold:[0,-1,.15,-1,.16,1,.5,1,.54,0],
    o:{w:[.02,0,.06,1,.5,1,.58,0],x:[.06,-.12,.15,-.27],z:[.06,0,.15,.3],lift:[.06,0,.1,.08,.15,0]},
    s:{w:[.16,0,.2,1,.5,1,.58,0],x:[.16,.12,.23,.14,.3,PIN,.36,.12,.46,.12],z:[.16,-.1,.23,-.3,.3,PIN,.36,.55,.46,.3],lift:[.16,0,.23,.26,.3,PIN,.36,.22,.46,.05,.52,0],toe:[.16,0,.23,.35,.28,-.1,.36,.1,.5,0]},
    body:{pelvisDrop:[0,0,.2,.06,.35,.04,1,0],torsoPitch:[0,.06,.22,.2,.3,-.12,.42,-.18,.6,-.1,1,.05],headPitch:[0,.3,.3,.4,.4,-.1,.6,-.35,.8,-.2,1,0],torsoYaw:[0,0,.22,.1,.36,-.05,.6,0]},
    armS:{w:[0,0,.1,1,.8,1,.95,0],sx:[0,0,.22,.4,.36,-.3,.7,-.1],sz:[0,.2,.22,.5,.4,.6,.7,.3],el:[0,-.5,.4,-.6,.8,-.5]},
    armO:{w:[0,0,.1,1,.8,1,.95,0],sx:[0,0,.22,-.4,.36,-.2,.7,0],sz:[0,.2,.22,1.1,.4,.8,.7,.3],el:[0,-.5,.4,-.4,.8,-.5]},
    travelZ:[0,0,.15,.1,.3,.14,.5,.2,1,.25],
    ball:[[0,.12,R,.6,'h'],[.3,.12,R,.6,'b'],[.94,.05,R,8.2,'o'],[1,.05,R,8.6,'h']],squash:[[.17,-.6],[.3,.9]],
  },
  // Trivela: plant wide, the boot swings across from inside to outside, toes turned in, and the OUTSIDE of the boot
  // strikes: the ball swerves away (its flight bows toward the other side, then bends back).
  trivela:{
    spec:{label:'Trivela',group:'shoot',seconds:1.9,phases:[.16,.34,.46],contacts:[{p:.32,leg:'s',surface:'outside'}],priority:3,ball:true,
      teach:'Point your toes in and strike with the outside of your foot: the ball swerves away from the defender or the keeper.',
      history:'Called the trivela in Portugal and Brazil; Ricardo Quaresma and Luka Modrić are famous for it.',
      trigger:'A shot or pass where the angle is closed for the inside of the foot.'},
    hold:[0,-1,.16,-1,.18,1,.52,1,.56,0],
    o:{w:[.02,0,.06,1,.52,1,.6,0],x:[.06,-.12,.16,-.34],z:[.06,0,.16,.22],lift:[.06,0,.1,.08,.16,0]},
    s:{w:[.18,0,.21,1,.52,1,.6,0],x:[.18,.12,.26,.02,.32,PIN,.4,.4,.5,.3],z:[.18,-.08,.26,-.26,.32,PIN,.4,.55,.5,.35],lift:[.18,0,.26,.3,.32,PIN,.4,.3,.5,.05,.56,0],toe:[.18,0,.26,.5,.32,.6,.42,.3,.56,0]},
    body:{pelvisDrop:[0,0,.2,.06,.4,.05,1,0],torsoRoll:[0,0,.2,.1,.32,.28,.45,.2,.7,.05,1,0],torsoYaw:[0,0,.24,-.25,.34,.15,.5,.25,1,0],torsoPitch:[0,.06,.26,.18,.34,.2,.5,.1,1,.05],headPitch:[0,.3,.32,.45,.45,.1,1,0]},
    armS:{w:[0,0,.1,1,.8,1,.95,0],sx:[0,0,.26,.3,.36,-.2],sz:[0,.2,.26,.4,.4,.6,.7,.3],el:[0,-.5,.4,-.7]},
    armO:{w:[0,0,.1,1,.8,1,.95,0],sx:[0,0,.26,-.3,.36,.2],sz:[0,.2,.26,1.2,.4,.9,.7,.3],el:[0,-.5,.4,-.3]},
    travelZ:[0,0,.16,.08,.32,.12,.55,.22,1,.28],
    ball:[[0,.12,R,.58,'h'],[.32,.12,R,.58,'b',-1.1],[.9,1.6,R,11,'o'],[1,1.7,R,11.6,'h']],squash:[[.18,-.6],[.32,1]],
  },
  // Toe poke (futsal finish): no back-lift, a quick knee lift and a jab with the toe; the ball flies low and hard.
  toePoke:{
    spec:{label:'Toe poke',group:'shoot',seconds:.9,phases:[.12,.34,.5],contacts:[{p:.3,leg:'s',surface:'toe'}],priority:2,ball:true,
      teach:'No back-lift: poke it with your toe before the defender can block. Quick beats pretty.',
      history:'Ronaldinho\'s famous goal against Chelsea in the 2005 Champions League was a toe poke with almost no back-lift.',
      trigger:'A shot in a crowded box or a futsal finish with a defender about to block.'},
    hold:[0,1,.52,1,.56,0],
    s:{w:[.06,0,.12,1,.52,1,.6,0],x:[.12,.12,.22,.12,.3,PIN,.4,.1,.5,.12],z:[.12,0,.22,.02,.3,PIN,.4,.45,.5,.25],lift:[.12,0,.2,.1,.3,PIN,.4,.06,.5,0],toe:[.12,0,.22,.1,.3,-.05,.5,0]},
    body:{pelvisDrop:[0,0,.2,.06,.4,.05,1,0],torsoPitch:[0,.06,.22,.18,.32,.22,.6,.1,1,.05],headPitch:[0,.3,.3,.45,.6,.15,1,0]},
    armS:{w:[0,0,.1,1,.7,1,.9,0],sx:[0,0,.3,-.3],sz:[0,.2,.3,.45],el:[0,-.5,.3,-.8]},
    armO:{w:[0,0,.1,1,.7,1,.9,0],sx:[0,0,.3,.3],sz:[0,.2,.3,.7],el:[0,-.5,.3,-.6]},
    travelZ:[0,0,.3,.06,.6,.12,1,.14],
    ball:[[0,.1,R,.62,'h'],[.3,.1,R,.62,'b'],[.8,.18,R,5.5,'o'],[1,.2,R,6.2,'h']],squash:[[.3,1]],
  },
  // Finesse (curled) shot: plant wide and a little behind (hips open), the boot swings in from outside and wraps its
  // inside round the ball; the arm opposite the kicking foot goes up; the flight bows out and curls back in.
  finesseShot:{
    spec:{label:'Curled shot',group:'shoot',seconds:1.9,phases:[.16,.34,.46],contacts:[{p:.32,leg:'s',surface:'inside'}],priority:2,ball:true,
      teach:'Open your hips, wrap the inside of your foot round the ball and curl it: aim outside the post and let it bend back in.',
      trigger:'A shot from the edge of the box toward the far corner.'},
    hold:[0,-1,.16,-1,.18,1,.52,1,.56,0],
    o:{w:[.02,0,.06,1,.52,1,.6,0],x:[.06,-.12,.16,-.3],z:[.06,0,.16,.2],lift:[.06,0,.1,.08,.16,0]},
    s:{w:[.18,0,.21,1,.52,1,.6,0],x:[.18,.12,.26,.3,.32,PIN,.42,-.2,.52,-.05],z:[.18,-.08,.26,-.25,.32,PIN,.42,.58,.52,.35],lift:[.18,0,.26,.3,.32,PIN,.42,.35,.52,.05,.58,0],toe:[.18,0,.26,.3,.32,0,.42,.2,.56,0]},
    body:{pelvisDrop:[0,0,.2,.06,.4,.05,1,0],torsoRoll:[0,0,.26,.08,.34,.15,.5,.1,1,0],torsoYaw:[0,0,.26,.25,.34,-.1,.5,-.3,1,0],torsoPitch:[0,.06,.26,.12,.34,.04,.5,-.02,1,.05],headPitch:[0,.3,.32,.45,.45,.05,1,0],pelvisYaw:[0,0,.26,.15,.4,-.2,1,0]},
    armS:{w:[0,0,.1,1,.8,1,.95,0],sx:[0,0,.26,.35,.4,-.35],sz:[0,.2,.26,.45,.4,.5,.7,.3],el:[0,-.5,.4,-.8]},
    armO:{w:[0,0,.1,1,.8,1,.95,0],sx:[0,0,.26,-.3,.36,-.4,.6,-.2],sz:[0,.2,.26,1.35,.4,1.2,.7,.4],el:[0,-.5,.4,-.25]},
    travelZ:[0,0,.16,.08,.32,.12,.55,.22,1,.28],
    ball:[[0,.1,R,.58,'h'],[.32,.1,R,.58,'b',1.3],[.9,-1.4,R,11,'o'],[1,-1.5,R,11.5,'h']],squash:[[.18,-.6],[.32,1]],
  },
  // Knuckleball: plant close, laces through the middle of the ball with the ankle locked and toes down, and stop the
  // leg short (a stab, almost no follow-through). Little spin: the flight wobbles and darts (its segments all lie on
  // one gravity arc, so the height stays smooth while the line zig-zags).
  knuckleball:{
    spec:{label:'Knuckleball',group:'shoot',seconds:1.9,phases:[.16,.34,.46],contacts:[{p:.32,leg:'s',surface:'laces'}],priority:3,ball:true,
      teach:'Hit the middle of the ball with your laces, ankle locked, and stop your leg short: with almost no spin it wobbles and dips, which is hard for a keeper.',
      history:'Juninho Pernambucano was famous for his knuckleball free kicks.',
      trigger:'A long-range shot or free kick straight at goal.'},
    hold:[0,-1,.16,-1,.18,1,.5,1,.54,0],
    o:{w:[.02,0,.06,1,.5,1,.58,0],x:[.06,-.12,.16,-.24],z:[.06,0,.16,.34],lift:[.06,0,.1,.08,.16,0]},
    s:{w:[.18,0,.21,1,.5,1,.58,0],x:[.18,.12,.26,.13,.32,PIN,.4,.1,.5,.12],z:[.18,-.08,.26,-.36,.32,PIN,.38,.52,.46,.36,.54,.2],lift:[.18,0,.26,.36,.32,PIN,.38,.14,.46,.06,.54,0],toe:[.18,0,.26,.6,.32,.7,.4,.5,.54,0]},
    body:{pelvisDrop:[0,0,.2,.06,.36,.07,1,0],torsoPitch:[0,.06,.26,.24,.34,.3,.5,.18,1,.05],headPitch:[0,.3,.32,.5,.46,.2,1,0],torsoYaw:[0,0,.26,.15,.34,-.05,.6,0]},
    armS:{w:[0,0,.1,1,.8,1,.95,0],sx:[0,0,.26,.35,.36,-.25],sz:[0,.2,.26,.7,.4,.8,.7,.3],el:[0,-.5,.4,-.5]},
    armO:{w:[0,0,.1,1,.8,1,.95,0],sx:[0,0,.26,-.35,.36,.25],sz:[0,.2,.26,1.1,.4,1,.7,.3],el:[0,-.5,.4,-.4]},
    travelZ:[0,0,.16,.1,.32,.14,.55,.18,1,.2],
    ball:[[0,.1,R,.6,'h'],[.32,.1,R,.6,'b',.1],[.465,.22,1.307,4.45,'b',-.12],[.61,.02,1.679,8.3,'b',.12],[.755,.24,1.306,12.15,'b',-.08],[.9,.1,R,16,'o'],[1,.1,R,17.2,'h']],squash:[[.18,-.6],[.32,1.2]],
  },
  // ----------------------------------------------------------------------------------------------- defending
  // Block tackle: step in, get low, and block the rolling ball with the inside of the boot, weight through it; the
  // ball stops dead and stays with the defender.
  blockTackle:{
    spec:{label:'Block tackle',group:'defend',seconds:1.3,phases:[.18,.4,.6],contacts:[{p:.36,leg:'s',surface:'inside'}],priority:1,ball:true,
      teach:'Get close, bend your knees and block the ball with the inside of your foot. Put your weight through it and stay on your feet.',
      trigger:'The dribbler takes a touch toward a close, balanced defender.'},
    hold:[0,-1,.2,-1,.22,1,.6,1,.64,0],
    o:{w:[.04,0,.08,1,.6,1,.7,0],x:[.08,-.12,.2,-.2],z:[.08,0,.2,.35],lift:[.08,0,.14,.08,.2,0]},
    s:{w:[.22,0,.25,1,.6,1,.7,0],x:[.24,.12,.3,.32,.36,PIN,.5,.28,.6,.14],z:[.24,-.11,.3,.36,.36,PIN,.5,.52,.6,.25],lift:[.24,0,.3,.08,.36,PIN,.5,.05,.6,0],toe:[.24,0,.3,-.25,.4,-.3,.6,0]},
    body:{pelvisDrop:[0,0,.25,.13,.5,.13,.8,.05,1,0],torsoPitch:[0,.05,.3,.3,.5,.3,.8,.15,1,.05],headPitch:[0,.3,.36,.45,.7,.2,1,0],torsoYaw:[0,0,.3,.12,.5,.1,1,0]},
    armS:{w:[0,0,.12,1,.8,1,.95,0],sx:[0,0,.3,-.25,.6,-.1],sz:[0,.2,.3,.6,.6,.4],el:[0,-.5,.3,-.8]},
    armO:{w:[0,0,.12,1,.8,1,.95,0],sx:[0,0,.3,-.2,.6,-.1],sz:[0,.2,.3,.7,.6,.4],el:[0,-.5,.3,-.8]},
    travelZ:[0,0,.2,.1,.36,.16,1,.18],
    ball:[[0,.05,R,2.6,'l'],[.36,.05,R,.72,'o'],[.5,.04,R,.62,'s'],[1,.04,R,.62,'h']],squash:[[.22,-.8],[.36,-1.4]],
  },
  // Poke tackle: from a low, patient stance the front boot lunges and pokes the ball away with the toe, then the
  // defender recovers his balance.
  pokeTackle:{
    spec:{label:'Poke tackle',group:'defend',seconds:1.2,phases:[.2,.4,.6],contacts:[{p:.34,leg:'s',surface:'toe'}],priority:1,ball:true,
      teach:'Stay patient on your feet. When the ball leaves the dribbler\'s foot, poke it away with your toe and keep your balance.',
      trigger:'A defender jockeying a dribbler who takes a heavy touch.'},
    hold:[0,1,.62,1,.66,0],
    s:{w:[.06,0,.14,1,.6,1,.7,0],x:[.14,.12,.24,.14,.34,PIN,.44,.2,.6,.14],z:[.14,0,.24,.2,.34,PIN,.44,.46,.6,.1],lift:[.14,0,.24,.1,.34,PIN,.4,.06,.46,0],toe:[.14,0,.28,.2,.34,.35,.5,0]},
    body:{pelvisDrop:[0,0,.2,.12,.34,.15,.6,.1,1,0],torsoPitch:[0,.08,.2,.18,.34,.28,.6,.15,1,.05],headPitch:[0,.3,.34,.45,.7,.2,1,0],torsoYaw:[0,0,.34,.12,.6,0]},
    armS:{w:[0,0,.12,1,.8,1,.95,0],sx:[0,0,.24,-.4,.34,.2,.6,0],sz:[0,.2,.24,.5,.6,.45],el:[0,-.5,.34,-.7]},
    armO:{w:[0,0,.12,1,.8,1,.95,0],sx:[0,0,.24,.3,.34,-.35,.6,0],sz:[0,.2,.24,.7,.6,.5],el:[0,-.5,.34,-.7]},
    travelZ:[0,0,.2,.04,.34,.18,.7,.1,1,.06],
    ball:[[0,.25,R,1.35,'l'],[.34,.15,R,1,'o'],[.8,.95,R,1.9,'o'],[1,1.05,R,2,'h']],squash:[[.34,1]],
  },
  // -------------------------------------------------------------------------------------------- goalkeeping
  // Keeper distribution. The ball is in the hands, so its path is authored on the hands (measured on the solved rig,
  // tests/skill-moves.cjs checks the fit); the release hands it to a real flight.
  // Overarm throw: side-on, the far arm points at the target, the ball goes back behind the head, the arm whips over
  // the top and releases high; the back leg follows through.
  keeperThrow:{
    spec:{label:'Keeper overarm throw',group:'keeper',seconds:1.6,phases:[.2,.5,.64],contacts:[],priority:1,ball:true,
      teach:'Stand side-on, point at your team-mate, then bring the ball over your head like a bowler and let go high. It goes further than a roll.',
      trigger:'The keeper has caught the ball and a team-mate is free 15 to 30 metres away.'},
    hold:[0,-1,.18,-1,.2,1,.62,1,.66,0],
    o:{w:[.04,0,.08,1,.62,1,.7,0],x:[.08,-.12,.2,-.16],z:[.08,0,.2,.45],lift:[.08,0,.14,.1,.2,0]},
    s:{w:[.5,0,.54,1,.72,1,.8,0],x:[.54,.12,.66,.1],z:[.54,-.02,.66,.3],lift:[.54,0,.6,.1,.66,0],toe:[.5,.3,.66,0]},
    body:{torsoYaw:[0,0,.2,.45,.42,.55,.52,-.25,.7,-.35,1,0],pelvisYaw:[0,0,.2,.25,.42,.3,.55,-.12,1,0],torsoRoll:[0,0,.42,-.1,.52,.1,1,0],
      torsoPitch:[0,.02,.42,-.12,.55,.25,.75,.18,1,.04],headPitch:[0,.1,.42,-.05,.6,.1,1,0],pelvisDrop:[0,0,.2,.05,.55,.07,1,0]},
    armS:{w:[0,0,.06,1,.82,1,.96,0],sx:[0,-.6,.12,-.6,.34,-2.7,.44,-2.75,.5,-2.3,.6,-1,.8,-.4],sz:[0,-.2,.12,-.2,.34,.7,.44,.65,.5,.3,.6,-.1,.8,.15],el:[0,-1.5,.12,-1.5,.34,-1.8,.44,-1.75,.5,-.35,.6,-.3,.8,-.5]},
    armO:{w:[0,0,.06,1,.82,1,.96,0],sx:[0,-.6,.12,-.6,.3,-1.1,.46,-1.05,.56,-.3,.8,-.2],sz:[0,-.2,.12,-.2,.3,.8,.46,.8,.56,.5,.8,.25],el:[0,-1.5,.12,-1.5,.3,-.1,.46,-.15,.56,-.6,.8,-.5]},
    stops:HOLD_ALL, // (maths phase 1) the ball is keyed to the hands between these keys: every key holds
    travelZ:[0,0,.2,.12,.55,.2,.7,.32,1,.36],
    ball:[[0,0,1.08,.5,'s'],[.07,.08,1.2,.55,'s'],[.14,.22,1.18,.53,'s'],[.2,.45,1.45,.3,'s'],[.26,.3,1.64,-.1,'s'],[.32,.08,1.5,-.4,'s'],[.44,.04,1.45,-.41,'l'],[.46,.27,1.65,-.27,'l'],[.48,.46,1.83,.31,'l'],[.5,.3,1.74,.76,'b'],[.95,.1,R,10,'o'],[1,.1,R,10.6,'h']],squash:[[.2,-.6],[.5,1]],
  },
  // Rolled throw: step long toward the target and bend low, the arm swings back then forward like a bowler and lets
  // the ball go by the front foot so it rolls without bouncing.
  keeperRoll:{
    spec:{label:'Keeper roll-out',group:'keeper',seconds:1.5,phases:[.2,.46,.6],contacts:[],priority:1,ball:true,
      teach:'Bend low and roll it like a bowling ball so it does not bounce. Step toward your team-mate: it is the safest pass to a close defender.',
      trigger:'The keeper has the ball and a defender is free nearby.'},
    hold:[0,-1,.22,-1,.24,1,.66,1,.7,0],
    o:{w:[.04,0,.1,1,.66,1,.74,0],x:[.1,-.12,.22,-.16],z:[.1,0,.22,.6],lift:[.1,0,.16,.1,.22,0]},
    s:{w:[.22,0,.28,1,.64,1,.72,0],x:[.28,.12,.4,.14],z:[.28,0,.4,-.12],lift:[.28,0,.4,.02,.62,.02,.7,0],toe:[.28,0,.4,.35,.62,.3,.7,0]},
    body:{pelvisDrop:[0,0,.22,.1,.4,.3,.56,.3,.8,.08,1,0],torsoPitch:[0,.04,.22,.2,.4,.62,.56,.62,.8,.2,1,.04],headPitch:[0,.1,.4,-.25,.56,-.3,.8,-.05,1,0],
      torsoYaw:[0,0,.3,-.25,.46,.1,.6,.15,1,0],pelvisYaw:[0,0,.3,-.15,.46,.08,1,0]},
    armS:{w:[0,0,.06,1,.82,1,.96,0],sx:[0,-.6,.12,-.6,.32,.9,.46,-.85,.6,-1.4,.8,-.6],sz:[0,-.2,.12,-.2,.32,.25,.46,.1,.6,.1,.8,.2],el:[0,-1.5,.12,-1.5,.32,-.25,.46,-.15,.6,-.2,.8,-.5]},
    armO:{w:[0,0,.06,1,.82,1,.96,0],sx:[0,-.6,.12,-.6,.32,-.9,.46,-.8,.6,-.5,.8,-.2],sz:[0,-.2,.12,-.2,.32,.5,.46,.6,.6,.45,.8,.25],el:[0,-1.5,.12,-1.5,.32,-.4,.6,-.5,.8,-.5]},
    stops:HOLD_ALL, // (maths phase 1) the ball is keyed to the hands between these keys: every key holds
    travelZ:[0,0,.22,.2,.46,.3,.7,.36,1,.4],
    ball:[[0,0,1.08,.5,'s'],[.07,-.02,1.14,.59,'s'],[.13,-.07,1,.7,'s'],[.2,.08,.6,.62,'s'],[.24,.3,.5,.23,'s'],[.28,.48,.62,.01,'s'],[.32,.57,.74,-.05,'s'],[.36,.48,.58,-.03,'l'],[.4,.35,.27,.27,'l'],[.43,.37,.22,.59,'l'],[.46,.39,.2,.72,'o'],[1,.2,R,5.5,'h']],squash:[[.24,-.8],[.46,.6]],
  },
  // Punt: ball held out in front, step, drop it onto the laces and kick it before it bounces; big follow-through.
  keeperPunt:{
    spec:{label:'Keeper punt',group:'keeper',seconds:1.6,phases:[.2,.42,.56],contacts:[{p:.42,leg:'s',surface:'laces'}],priority:2,ball:true,
      teach:'Drop the ball onto your laces and kick it before it bounces: long and high. The other team can win it, so a throw or a roll is often better.',
      history:'In US Youth Soccer 7v7 (under-10s) goalkeepers are not allowed to punt or drop-kick; they roll, throw or pass instead.',
      trigger:'The keeper has the ball in the hands and the team wants to clear it long (9v9 and 11v11).'},
    hold:[0,-1,.2,-1,.22,1,.62,1,.66,0],
    o:{w:[.04,0,.08,1,.62,1,.7,0],x:[.08,-.12,.2,-.16],z:[.08,0,.2,.38],lift:[.08,0,.14,.1,.2,0]},
    s:{w:[.22,0,.26,1,.62,1,.72,0],x:[.26,.12,.33,.12,.42,PIN,.5,.1,.62,.12],z:[.26,0,.33,-.3,.42,PIN,.5,.62,.62,.35],lift:[.26,0,.33,.35,.42,PIN,.5,.92,.62,.05,.68,0],toe:[.26,0,.33,.5,.42,.8,.52,.6,.66,0]},
    body:{pelvisDrop:[0,0,.2,.05,.4,.04,1,0],torsoPitch:[0,.04,.3,.12,.42,-.1,.52,-.22,.7,-.05,1,.04],headPitch:[0,.1,.3,.4,.42,.45,.55,-.1,.8,-.1,1,0],torsoYaw:[0,0,.3,.1,.5,-.1,1,0]},
    armS:{w:[0,0,.06,1,.82,1,.96,0],sx:[0,-.6,.12,-.6,.26,-1.05,.32,-.9,.42,-.3,.6,-.1],sz:[0,-.2,.12,-.2,.26,-.12,.32,.3,.42,.9,.6,.6],el:[0,-1.5,.12,-1.5,.26,-.45,.32,-.4,.42,-.3,.6,-.4]},
    armO:{w:[0,0,.06,1,.82,1,.96,0],sx:[0,-.6,.12,-.6,.26,-1.05,.32,-.9,.42,-.5,.6,-.3],sz:[0,-.2,.12,-.2,.26,-.12,.32,.3,.42,1.1,.6,.7],el:[0,-1.5,.12,-1.5,.26,-.45,.32,-.4,.42,-.3,.6,-.4]},
    stops:HOLD_ALL, // (maths phase 1) the ball is keyed to the hands between these keys: every key holds
    travelZ:[0,0,.2,.12,.42,.2,.62,.3,1,.34],
    ball:[[0,0,1.08,.5,'s'],[.07,.01,1.17,.57,'s'],[.14,.02,1.12,.64,'s'],[.2,.03,1.08,.72,'s'],[.26,.05,1.04,.79,'s'],[.3,.05,1,.78,'b'],[.42,.07,.5,.76,'b'],[1,.1,2.8,9,'h']],squash:[[.22,-.5],[.42,1.2]],
  },
  // ---------------------------------------------------------------------------------------------- celebrations
  // Airplane: arms out like wings, banking round a small circle (the legs are the rig's own gait).
  airplane:{
    spec:{label:'Airplane',group:'celebrate',seconds:2.6,phases:[.08,.82,.94],contacts:[],priority:3,ball:false,
      teach:'Arms out like wings: enjoy the goal with your team, then jog back for the kick-off. Celebrate, never tease the other team.',
      trigger:'After a goal.'},
    body:{torsoRoll:[0,0,.1,-.28,.3,-.34,.45,-.18,.6,-.36,.8,-.28,.95,0],torsoPitch:[0,0,.1,.08,.85,.08,1,0],headPitch:[0,0,.1,-.12,.85,-.12,1,0],headRoll:[0,0,.1,.12,.85,.12,1,0]},
    armS:{w:[0,0,.08,1,.86,1,.97,0],sx:[0,0,.1,.05,.86,.05],sz:[0,.2,.1,1.5,.86,1.5],el:[0,-.3,.1,-.06,.86,-.06]},
    armO:{w:[0,0,.08,1,.86,1,.97,0],sx:[0,0,.1,.05,.86,.05],sz:[0,.2,.1,1.5,.86,1.5],el:[0,-.3,.1,-.06,.86,-.06]},
    heading:[0,0,.05,0,.2,.785,.35,1.571,.5,2.356,.65,3.142,.8,3.927,.9,4.4,1,4.5],
    travelX:[0,0,.05,0,.2,.2,.35,.7,.5,1.2,.65,1.4,.8,1.2,.9,1.02,1,.98],travelZ:[0,0,.05,0,.2,.5,.35,.7,.5,.5,.65,0,.8,-.5,.9,-.66,1,-.68],
    squash:[[.08,.8]],
  },
  // Knee slide: a few quick steps, drop onto both knees and slide on the grass with the arms up, then get up.
  kneeSlide:{
    spec:{label:'Knee slide',group:'celebrate',seconds:2.6,phases:[.24,.64,.82],contacts:[],priority:3,ball:false,
      teach:'A knee slide is fun on soft grass. On a hard pitch, jump and hug your team-mates instead.',
      trigger:'After a goal, on soft grass.'},
    s:{w:[.24,0,.3,1,.76,1,.84,0],x:[.24,.12,.3,.14],z:[.24,0,.3,-.42],lift:[.24,.05,.3,.03,.76,.03,.84,0],toe:[.24,0,.3,.9,.76,.9,.84,0]},
    o:{w:[.24,0,.3,1,.76,1,.84,0],x:[.24,-.12,.3,-.14],z:[.24,0,.3,-.42],lift:[.24,.05,.3,.03,.76,.03,.84,0],toe:[.24,0,.3,.9,.76,.9,.84,0]},
    body:{pelvisDrop:[0,0,.22,.06,.32,.46,.76,.46,.86,.05,1,0],torsoPitch:[0,.04,.22,.04,.34,-.3,.7,-.34,.84,.1,1,0],headPitch:[0,0,.3,-.3,.72,-.35,.86,0],chestArch:[.3,0,.4,.15,.72,.15,.84,0]},
    armS:{w:[0,0,.26,0,.36,1,.78,1,.9,0],sx:[.26,0,.36,-2.8,.78,-2.8],sz:[.26,.2,.36,.45,.78,.45],el:[.26,-.4,.36,-.2,.78,-.2]},
    armO:{w:[0,0,.26,0,.36,1,.78,1,.9,0],sx:[.26,0,.36,-2.8,.78,-2.8],sz:[.26,.2,.36,.45,.78,.45],el:[.26,-.4,.36,-.2,.78,-.2]},
    travelZ:[0,0,.24,.9,.32,1.15,.5,1.5,.62,1.58,1,1.62],
    squash:[[.3,-1.6],[.84,.6]],
  },
  // Thank the passer: turn to the team-mate who set up the goal, point at them with both arms, then clap twice.
  thankPasser:{
    spec:{label:'Thank the passer',group:'celebrate',seconds:2.2,phases:[.12,.72,.88],contacts:[],priority:1,ball:false,
      teach:'Point to the team-mate who set up the goal and thank them: every goal is a team goal.',
      trigger:'After a goal from a team-mate\'s pass.'},
    body:{torsoPitch:[0,0,.2,-.06,.5,-.06,.62,.1,.8,.1,1,0],headPitch:[0,0,.2,-.1,.55,-.1,.8,0],torsoYaw:[0,0,.2,.12,.5,.12,.6,0]},
    armS:{w:[0,0,.18,0,.26,1,.84,1,.95,0],sx:[.26,-1.5,.5,-1.55,.56,-1.3,.62,-1.3,.68,-1.3,.74,-1.3],sz:[.26,.1,.5,.1,.56,.75,.6,-.2,.66,.75,.7,-.2,.76,.5],el:[.26,-.05,.5,-.05,.56,-.55,.76,-.55]},
    armO:{w:[0,0,.18,0,.26,1,.84,1,.95,0],sx:[.26,-1.5,.5,-1.55,.56,-1.3,.62,-1.3,.68,-1.3,.74,-1.3],sz:[.26,.1,.5,.1,.56,.75,.6,-.2,.66,.75,.7,-.2,.76,.5],el:[.26,-.05,.5,-.05,.56,-.55,.76,-.55]},
    heading:[0,0,.25,.9,1,.9],travelX:[0,0,.1,.02,.25,.18,.45,.45,.55,.5,1,.5],travelZ:[0,0,.1,.08,.25,.25,.45,.4,.55,.42,1,.42],
    squash:[[.6,-.6],[.7,-.6]],
  },
};
export const SKILL_TYPES=Object.keys(MOVES) as SkillMove[];
export const SKILL_MOVES:Record<SkillMove,SkillSpec>=Object.fromEntries(SKILL_TYPES.map(k=>[k,MOVES[k].spec])) as Record<SkillMove,SkillSpec>;

// ------------------------------------------------------------------------------------------------ frame + ball
const G=9.81;
/** Travel (x, z in the start frame, metres) and heading offset (radians, + toward +x) for side +1. */
function frame1(d:MoveDef,p:number,out:{x:number;z:number;heading:number}){
  if(p>1){const t=TAILS.get(d);if(t){tailAt(t,(p-1)*d.spec.seconds,0,out);return out;}}
  if(p<0&&d.lead&&d.entryV){out.x=d.entryV[0]*p*d.spec.seconds;out.z=d.entryV[1]*p*d.spec.seconds;out.heading=0;return out;}
  if(!d.flow){out.x=d.travelX?kf(p,d.travelX):0;out.z=d.travelZ?kf(p,d.travelZ):0;out.heading=d.heading?kf(p,d.heading):0;return out;}
  out.x=d.travelX?splineKeys(p,exitKeys(d,d.travelX,0),d.stops):0;out.z=d.travelZ?splineKeys(p,exitKeys(d,d.travelZ,1),d.stops):0;
  out.heading=d.heading?splineKeys(p,d.heading,d.stops):0;return out;
}
const EXIT=new WeakMap<readonly number[],number[]>();
/** A flow move's travel keys with one key past p 1 on the exit speed (so the spline leaves its last key at that speed, not 0). */
function exitKeys(d:MoveDef,k:readonly number[],axis:0|1):readonly number[]{
  const v=d.exitV?.[axis]??0,v0=d.entryV?.[axis]??0;if(!v&&!v0)return k;let e=EXIT.get(k);
  if(!e){const n=k.length,h=.1;e=[...k];if(v)e.push(k[n-2]+h,k[n-1]+v*h*d.spec.seconds);if(v0)e.unshift(k[0]-h,k[1]-v0*h*d.spec.seconds);EXIT.set(k,e);}return e;
}
/** Ball centre in the start frame (side +1). */
function ball1(d:MoveDef,p:number,out:{x:number;y:number;z:number}){
  if(p>1){const t=TAILS.get(d);if(t){tailAt(t,(p-1)*d.spec.seconds,3,out);out.y=R;return out;}}
  if(p<0){const t=LEADS.get(d);if(t){tailAt(t,t.end+p*d.spec.seconds,3,out);out.y=R;return out;}}
  const b=d.ball!;
  if(p<=b[0][0]){out.x=b[0][1];out.y=b[0][2];out.z=b[0][3];return out;}
  for(let i=0;i<b.length-1;i++){
    const a=b[i],c=b[i+1];if(p>c[0])continue;
    const u=(p-a[0])/(c[0]-a[0]||1),e=a[4];
    if(e==='h'){out.x=a[1];out.y=a[2];out.z=a[3];return out;}
    if(e==='b'){
      // Ballistic: linear over the ground, gravity on y (real seconds from the move length).
      const T=(c[0]-a[0])*d.spec.seconds,t=u*T,vy=(c[2]-a[2]+.5*G*T*T)/T;
      out.x=a[1]+(c[1]-a[1])*u+(a[5]??0)*4*u*(1-u);out.z=a[3]+(c[3]-a[3])*u;out.y=a[2]+vy*t-.5*G*t*t;return out;
    }
    if(e==='r'){
      // rolling: constant deceleration A over the segment's straight line (a ball that would stop early stops and stays)
      const A=a[5]??SKILL_ROLL_DECEL,T=(c[0]-a[0])*d.spec.seconds,D=Math.hypot(c[1]-a[1],c[3]-a[3]),t=u*T;let q=1;
      if(D>1e-9&&T>0){const v0=D/T+.5*A*T;if(v0-A*T>=0)q=(v0*t-.5*A*t*t)/D;else{const w=Math.sqrt(2*A*D),ts=w/A;q=t>=ts?1:(w*t-.5*A*t*t)/D;}}
      out.x=a[1]+(c[1]-a[1])*q;out.y=a[2]+(c[2]-a[2])*q;out.z=a[3]+(c[3]-a[3])*q;return out;
    }
    const q=e==='s'?smooth(u):e==='o'?1-(1-u)*(1-u):u;
    out.x=a[1]+(c[1]-a[1])*q;out.y=a[2]+(c[2]-a[2])*q;out.z=a[3]+(c[3]-a[3])*q;return out;
  }
  const l=b[b.length-1];out.x=l[1];out.y=l[2];out.z=l[3];return out;
}
const tmpF={x:0,z:0,heading:0},tmpB={x:0,y:0,z:0};
/** Player-relative ball keys (BallKey[6]) → the start frame. */
function rootKeys(d:MoveDef){
  if(d.ball)for(const k of d.ball)if(k[6]){frame1(d,k[0],tmpF);const c=Math.cos(tmpF.heading),s=Math.sin(tmpF.heading),lx=k[1],lz=k[3];k[1]=tmpF.x+lx*c+lz*s;k[3]=tmpF.z-lx*s+lz*c;k[6]=undefined;}
}
/** The drawn boot's rotation in the rig (three.js 'YXZ': yaw toward +x, pitch + = toe down, roll) → BM, row-major. */
const BM=[1,0,0,0,1,0,0,0,1];
function bootM(a:number,pt:number,rl:number){
  const ca=Math.cos(a),sa=Math.sin(a),ct=Math.cos(pt),st=Math.sin(pt),cr=Math.cos(rl),sr=Math.sin(rl);
  BM[0]=ca*cr+sa*st*sr;BM[1]=-ca*sr+sa*st*cr;BM[2]=sa*ct;BM[3]=ct*sr;BM[4]=ct*cr;BM[5]=-st;BM[6]=-sa*cr+ca*st*sr;BM[7]=sa*sr+ca*st*cr;BM[8]=ca*ct;
}
/** Pins every contact: the touching boot's x/z/lift keyframe at the contact time is solved from the ball path. */
function pin(d:MoveDef){
  for(const c of d.spec.contacts){
    const leg=d[c.leg]!,σ=c.leg==='s'?1:-1;frame1(d,c.p,tmpF);ball1(d,c.p,tmpB);
    const dx=tmpB.x-tmpF.x,dz=tmpB.z-tmpF.z,h=tmpF.heading,cs=Math.cos(h),sn=Math.sin(h);
    const lx=dx*cs-dz*sn,lz=dx*sn+dz*cs,off=SURFACE[c.surface](σ);
    // The surface turns with the boot: a toe-in inside hook has the ball BEHIND the boot, not beside it.
    // (Polish 3) and pitches / rolls with it: a sole on the ball with the toe up has the ball AHEAD of the ankle (was 9 cm off).
    if(FEET){const lib=!!d.spec.steps;bootM(leg.yaw?kf(c.p,leg.yaw)*σ:0,lib&&leg.toe?kf(c.p,leg.toe):0,lib&&leg.roll?kf(c.p,leg.roll)*σ:0); /* library moves only: the other moves keep their yaw-only pins */ const ox=off[0],oy=off[1],oz=off[2];off[0]=BM[0]*ox+BM[1]*oy+BM[2]*oz;off[1]=BM[3]*ox+BM[4]*oy+BM[5]*oz;off[2]=BM[6]*ox+BM[7]*oy+BM[8]*oz;}
    const set=(k:K|undefined,v:number)=>{if(!k)return;for(let i=0;i<k.length;i+=2)if(Math.abs(k[i]-c.p)<1e-9&&Number.isNaN(k[i+1]))k[i+1]=v;};
    set(leg.x,lx-off[0]);set(leg.z,lz-off[2]);set(leg.lift,tmpB.y-off[1]-.075);
  }
}
// ------------------------------------------------------------------------------------------------ the pivot (b3c, Dec 5 2026)
// A turn over a planted foot (MoveDef.pivot). The support lock holds the boot where it stood; if the root only turns, a foot that was
// beside the hips ends up under or across them (the Cruyff turn's standing foot crossed the other leg by 100 mm at the hand-over). Here
// the root's travel keys inside [p0, p1] are REPLACED by n+1 keys on the orbit: root = at - R(heading) * path(u), so the planted
// foot stays at its keyed place in the body's frame for any heading. Keys outside the window are the move's own. Runs at load,
// before pin (pins read the root).
function pivotKeys(d:MoveDef){
  const v=d.pivot;if(!v||!d.travelX||!d.travelZ)return;const n=v.n??8,X=d.travelX,Z=d.travelZ,P=v.path;
  const keep=(k:K)=>{const o:number[][]=[];for(let i=0;i<k.length;i+=2)if(k[i]<v.p0-1e-9||k[i]>v.p1+1e-9)o.push([k[i],k[i+1]]);return o;};
  const x=keep(X),z=keep(Z);
  for(let i=0;i<=n;i++){const u=i/n,p=v.p0+(v.p1-v.p0)*u,h=d.heading?(d.flow?splineKeys(p,d.heading,d.stops):kf(p,d.heading)):0;
    let lx=P[P.length-1][1],lz=P[P.length-1][2];
    for(let j=1;j<P.length;j++)if(u<=P[j][0]){const a=P[j-1],b=P[j],t=smooth((u-a[0])/(b[0]-a[0]||1));lx=a[1]+(b[1]-a[1])*t;lz=a[2]+(b[2]-a[2])*t;break;}
    const c=Math.cos(h),sn=Math.sin(h);x.push([p,v.at[0]-(lx*c+lz*sn)]);z.push([p,v.at[1]-(-lx*sn+lz*c)]);}
  const put=(k:K,r:number[][])=>{r.sort((a,b)=>a[0]-b[0]);k.length=0;for(const e of r)k.push(e[0],e[1]);};put(X,x);put(Z,z);
}
/** (b3c) The pivot's travel keys of a move (tests / tools): [travelX, travelZ] after pivotKeys. */
export const skillPivotTravel=(type:SkillMove)=>[MOVES[type].travelX,MOVES[type].travelZ] as const;
for(const k of SKILL_TYPES){pivotKeys(MOVES[k]);rootKeys(MOVES[k]);pin(MOVES[k]);}

// ------------------------------------------------------------------------------------------------ touches in the gait (dec4m)
// After p 1 the move's root and ball used to be the host's live run-out (skillRunOut): nothing could touch the ball again, so every
// clip ended chasing a loose ball. A move with `tail` now owns its run-out: solved here once, in the start frame (side +1) at 1/240 s,
// from the move's own exit (root velocity and ball velocity at p 1) with the same burst rule, closing to `gap` (TAIL_GAP); the gait's
// boot plays the ball when it is TOUCH_GAP ahead (on a 1/60 s frame), the ball leaves along the bean's run `push` m/s faster than the
// bean (the only velocity change: A22) and rolls at SKILL_ROLL_DECEL. frame1 / ball1 read the table past p 1, so the move's contact
// machinery (carry: the contact track; legMode; clearLeg) runs on it unchanged, and the rig steers its stride so that boot arrives
// in late swing (libraryPlayer GAIT_STEER). The touch is a SkillContact with `gait` in skillTouches (NOT spec.contacts: the page's
// steps and the move's phases stay p 0-1).
const TAIL_DT=1/240,TAIL_GAP=.42,TOUCH_GAP=.55,TOUCH_MIN=.3,TOUCH_MAX=1.1;
type Tail={tab:Float64Array;n:number;end:number};
const TAILS=new WeakMap<MoveDef,Tail>(),GAITC=new WeakMap<MoveDef,SkillContact[]>();
/** Table row at t seconds after p 1 (linear between 1/240 s rows), from column c: 0 → root x z heading, 3 → ball x z. */
function tailAt(t:Tail,s:number,c:number,out:{x:number;z:number;heading?:number}){
  const f=Math.max(0,Math.min(t.n-1,s/TAIL_DT)),i=Math.min(t.n-2,Math.floor(f)),u=f-i,a=i*5,b=a+5,T=t.tab;
  out.x=T[a+c]+(T[b+c]-T[a+c])*u;out.z=T[a+c+1]+(T[b+c+1]-T[a+c+1])*u;if(c===0)out.heading=T[a+2]+(T[b+2]-T[a+2])*u;
}
function solveTail(d:MoveDef){
  const tl=d.tail!,sec=d.spec.seconds,e=1/(240*sec),push=tl.push??.3,after=tl.after??.2,G=tl.gap??TAIL_GAP;
  frame1(d,1,tmpF);const x1=tmpF.x,z1=tmpF.z,h1=tmpF.heading;frame1(d,1-e,tmpF);const vx1=(x1-tmpF.x)*240,vz1=(z1-tmpF.z)*240;
  ball1(d,1,tmpB);const bx1=tmpB.x,bz1=tmpB.z;ball1(d,1-e,tmpB);const bvx1=(bx1-tmpB.x)*240,bvz1=(bz1-tmpB.z)*240;
  const run=(tcs:number[],tEnd:number,rows?:number[])=>{
    let x=x1,z=z1,vx=vx1,vz=vz1,bx=bx1,bz=bz1,bvx=bvx1,bvz=bvz1,face=h1,t=0,hit=-1;const n=Math.round(tEnd/TAIL_DT);
    for(let i=0;i<=n;i++){
      rows?.push(x,z,face,bx,bz);if(i===n)break;
      // the push is ALONG the bean's run (the boot's motion, A22): v_new = v_old + k u, |v_new| = the bean's speed + push
      if(tcs.some(x=>Math.abs(t-x)<1e-7)){const s=Math.hypot(vx,vz)||1,ux=vx/s,uz=vz/s,want=s+push,b=bvx*ux+bvz*uz,c=bvx*bvx+bvz*bvz-want*want,k=Math.max(.3,-b+Math.sqrt(Math.max(0,b*b-c)));bvx+=ux*k;bvz+=uz*k;}
      const s=Math.hypot(vx,vz),ax=bx+bvx*.3-x,az=bz+bvz*.3-z,want=Math.atan2(ax,az);
      let dir=s>1e-6?Math.atan2(vx,vz):want;const dd=Math.atan2(Math.sin(want-dir),Math.cos(want-dir));dir+=Math.max(-RUN_TURN*TAIL_DT,Math.min(RUN_TURN*TAIL_DT,dd));
      const gap=Math.hypot(bx-x,bz-z),vt=tl.pace??Math.min(RUN_VMAX,Math.hypot(bvx,bvz)+RUN_K*(gap-G)),s1=vt>s?Math.min(vt,s+RUN_A*TAIL_DT):Math.max(vt,s-RUN_D*TAIL_DT);
      vx=Math.sin(dir)*s1;vz=Math.cos(dir)*s1;x+=vx*TAIL_DT;z+=vz*TAIL_DT;
      const fd=Math.atan2(Math.sin(dir-face),Math.cos(dir-face));face+=Math.max(-RUN_FACE*TAIL_DT,Math.min(RUN_FACE*TAIL_DT,fd));
      const v={bx:bvx,bz:bvz};skillRollTail(v,TAIL_DT);bvx=v.bx;bvz=v.bz;bx+=bvx*TAIL_DT;bz+=bvz*TAIL_DT;t+=TAIL_DT;
      // the touch: the ball TOUCH_GAP ahead of the hips (in the bean's own run direction), on a 1/60 s frame
      if(hit<0&&t>=(tcs.length?tcs[tcs.length-1]+(tl.every??.6):tl.min??TOUCH_MIN)-1e-9&&Math.abs(t*60-Math.round(t*60))<1e-6&&((bx-x)*Math.sin(face)+(bz-z)*Math.cos(face))<=(tl.reach??TOUCH_GAP))hit=t;
    }
    return hit;};
  const tcs:number[]=[];
  for(let k=0;k<(tl.n??1);k++){if(k&&tl.cycle){tcs.push(Math.round((tcs[k-1]+tl.cycle)*60)/60);continue;}const lim=(tcs.length?tcs[tcs.length-1]+(tl.every??.6):0)+TOUCH_MAX;let tc=run(tcs,lim);if(tc<0)tc=lim;tcs.push(Math.round(tc*60)/60);}
  const tc=tcs[tcs.length-1],rows:number[]=[];run(tcs,tc+after+.05,rows);
  TAILS.set(d,{tab:Float64Array.from(rows),n:rows.length/5,end:tc+after});
  GAITC.set(d,tcs.map(x=>({p:1+x/sec,leg:tl.leg,surface:tl.surface,gait:1 as const,...(tl.ph!==undefined?{ph:tl.ph}:{})})));
}
for(const k of SKILL_TYPES)if(MOVES[k].tail&&MOVES[k].ball)solveTail(MOVES[k]);
// (dec4n) THE LEAD-IN DRIBBLE: the run-out's machinery in reverse. From the move's own p 0 (root at 0 jogging at entryV, the ball
// ~0.42 m ahead at the speed its first touch needs: rollFrom) the ball is rolled BACK in time (SKILL_ROLL_DECEL: faster the earlier)
// to the 1/60 s frame where it is TOUCH_GAP ahead of the hips: the touch in stride (a SkillContact with `gait`, p < 0); before it the
// ball rolled `push` m/s slower along the bean's run (the touch's only velocity change: A22). Table rows from LEAD_W s before the
// shown start (the hosts' warm-up plays them, so the stride steering brings that boot round in late swing) to p 0. `t.end` = the
// table's length (s): row time = t.end + p * seconds.
/** (dec4n) the lead-in jogs in the plain gait (like the run-out) and the move's p 0 pose fades in over its last LEAD_FADE s */
const LEAD_FADE=.15,LEAD_W=1.4,LEADS=new WeakMap<MoveDef,Tail>(),LEADC=new WeakMap<MoveDef,SkillContact[]>(),LSTART=new WeakMap<MoveDef,number>();
function solveLead(d:MoveDef){
  const ld=d.lead!,sec=d.spec.seconds,vz=d.entryV![1],vx0=d.entryV![0],a=SKILL_ROLL_DECEL,G=ld.gap??TOUCH_GAP,push=ld.push??.5,e=1/(240*sec);
  ball1(d,0,tmpB);let bx=tmpB.x,bz=tmpB.z;ball1(d,e,tmpB);let bvx=(tmpB.x-bx)*240,bvz=(tmpB.z-bz)*240;
  const rows:number[]=[];let t=0,t1=-1;const stepBack=()=>{const sp=Math.hypot(bvx,bvz);if(sp>1e-9){const k=(sp+a*TAIL_DT)/sp;bvx*=k;bvz*=k;}bx-=bvx*TAIL_DT;bz-=bvz*TAIL_DT;t-=TAIL_DT;};
  rows.push(bx,bz);
  for(let i=0;i<240*3;i++){stepBack();rows.push(bx,bz);
    if(t1<0&&Math.abs(t*60-Math.round(t*60))<1e-6&&bz-vz*t>=G){t1=-t;bvz-=push;if(bvz<.3)bvz=.3;}
    if(t1>=0&&-t>=t1+(ld.pre??.25)+LEAD_W-1e-9)break;}
  const n=rows.length/2,tab=new Float64Array(n*5);for(let i=0;i<n;i++){const r=n-1-i,tt=-(r*TAIL_DT);tab[i*5]=vx0*tt;tab[i*5+1]=vz*tt;tab[i*5+2]=0;tab[i*5+3]=rows[r*2];tab[i*5+4]=rows[r*2+1];}
  const end=(n-1)*TAIL_DT;LEADS.set(d,{tab,n,end});
  LEADC.set(d,[{p:-t1/sec,leg:ld.leg,surface:ld.surface,gait:1 as const,...(ld.ph!==undefined?{ph:ld.ph}:{})}]);LSTART.set(d,-(t1+(ld.pre??.25))/sec);
}
for(const k of SKILL_TYPES)if(MOVES[k].lead&&MOVES[k].ball&&MOVES[k].entryV)solveLead(MOVES[k]);
/** (dec4m) LAB, tests only: a plain straight dribble, the touches in the gait on their own. A jog onto a ball rolling 0.45 m ahead
 *  (1 s of 'move': no keys, the stride steering's lead), then the solved run-out: the bean keeps the ball 0.42-0.55 m ahead and plays it in stride with the
 *  same boot once a stride (3 touches, ~6 m). Not in SKILL_TYPES / SKILL_MOVES: no page, no viewer. */
const LAB:Record<string,MoveDef>={dribbleLab:{spec:{label:'Dribble (lab)',seconds:1,group:'dribble',phases:[.1,.5,.9],contacts:[],priority:3,teach:'',trigger:'',ball:true,steps:[{p:0,name:'Dribble',say:''}]},
  body:{},flow:true,entryV:[0,2.5],exitV:[0,2.5],travelZ:[0,0,1,2.5],ball:rollBall(1,0,-.11,.4,0,3.2,[]),tail:{leg:'o',surface:'instep',n:3,cycle:1.25,push:.5,pace:2.5,min:.45,after:.1}}};
for(const k in LAB){(MOVES as Record<string,MoveDef>)[k]=LAB[k];solveTail(LAB[k]);}
/** (dec4m) the lab moves' specs (tests): played like a move by the gate, never listed. */
export const SKILL_LAB:Record<string,SkillSpec>=Object.fromEntries(Object.keys(LAB).map(k=>[k,LAB[k].spec]));
const NOC:SkillContact[]=[],ALLC=new WeakMap<MoveDef,SkillContact[]>();
/** Every touch the rig plays for a move: its keyed contacts (p 0-1) and its touches in the gait (dec4m, p > 1). */
function allC(d:MoveDef){let a=ALLC.get(d);if(!a){a=[...(LEADC.get(d)??NOC),...d.spec.contacts,...(GAITC.get(d)??NOC)];ALLC.set(d,a);}return a;}
/** (dec4m) The touches in the gait of a move (p > 1, after the keyed move: the run-out's second touch). Empty for most moves. */
export const skillTouches=(type:SkillMove):readonly SkillContact[]=>[...(LEADC.get(MOVES[type])??NOC),...(GAITC.get(MOVES[type])??NOC)];
/** (dec4n) The progress a host's clip starts at: 0, or before it (< 0) through the solved lead-in dribble. The host warms up from
 *  skillWarm (the table's first row: the stride steering's lead) to here without showing it. */
export const skillStart=(type:SkillMove)=>LSTART.get(MOVES[type])??0;
export const skillWarm=(type:SkillMove)=>{const d=MOVES[type],t=LEADS.get(d);return t?-t.end/d.spec.seconds:0;};
/** (dec4m) Every touch: spec.contacts then skillTouches. Gate, viewer and tools measure / mark these. */
export const skillAllContacts=(type:SkillMove):readonly SkillContact[]=>allC(MOVES[type]);
/** (dec4t, framecheck al) the weight of the move's own arm keys on one arm ('s' = the active leg's side, 'o' = the other) at
 *  progress p: 0 = the rig's run gait drives that arm (lead-in, run-out), 1 = the move's pose */
export const skillArmWeight=(type:SkillMove,arm:'s'|'o',p:number):number=>{const A=arm==='s'?MOVES[type].armS:MOVES[type].armO;if(!A||p<0)return 0;const k=kf(p,A.w);return p<=1?k:k*smooth(Math.max(0,1-(p-1)*MOVES[type].spec.seconds/.15));};
/** (dec4m) The progress a host plays to: 1, or past it through the solved run-out (tail) to just after the second touch. */
export const skillEnd=(type:SkillMove)=>{const d=MOVES[type],t=TAILS.get(d);return t?1+t.end/d.spec.seconds:1;};
/** (dec4m) Next touch in the gait from progress p for the rig's stride steering: seconds until it (GAIT_NEXT.t, -1 = none within
 *  1.5 s) and the rig side of the boot that plays it (GAIT_NEXT.side). */
export const GAIT_NEXT={t:-1,side:0 as -1|0|1,ph:NaN};

// ------------------------------------------------------------------------------------------------ ghost defenders
// The move library's ghost defender (Nov 26 2026, viewer pass 2): one scripted track per built move, authored for side +1
// from what a real defender does in the situation the move's page names ("when to use it"), mirrored with the foot side.
// Not keyframes of the bean: the viewer reads it, nothing in the game does. Keys blend smoothly (smoothstep), so a reaction
// never pops. tests/skill-moves.cjs keeps the defender clear of the ball and the attacker over the whole move and run-out.
const PI=Math.PI;
const DEFENDERS:Partial<Record<SkillMove,SkillDefender>>={
  // blocks the pass: closes on the side the pass would go (across the body, away from the kicking foot) and lunges to block it; the attacker drags the ball behind and turns away;
  // the defender recovers and chases late, facing the way the attacker went.
  cruyffTurn:{keys:[[0,.18,1.2,PI,'set'],[.2,.3,1.45,PI,'set'],[.34,.45,1.62,PI-.3,'lunge'],[.46,.45,1.62,PI-.3,'lunge'],[.58,.38,1.6,PI,'set'],[.8,.2,1.5,PI+.6,'chase'],[1,-.05,1.4,PI+1.2,'chase']]}, // (b3c) backs off as he comes, blocks the pass toward the kicking side (the fake), turns late and chases
  // square on, waiting: bites on the step-over (weight to the fake side), then turns late and chases the other way.
  stepover:{keys:[[0,0,2.05,PI,'set'],[.28,0,1.85,PI,'set'],[.42,.2,1.85,PI-.05,'lean+'],[.6,.24,1.84,PI,'lean+'],[.78,.2,2.02,PI+.4,'set'],[.88,.14,2.24,PI+1.1,'chase'],[1,.1,2.27,PI+1.3,'chase']]},
  // rushes in to tackle: closes fast and stabs a foot where the ball was; the sole has already pulled it back, so the tackle
  // hits nothing; the defender recovers and chases late.
  // (batch3a) the defender rushes in square on, stabs at where the ball WAS as the sole pulls it back (the tackle hits nothing), then turns late and chases
  dragBack:{keys:[[0,.1,1.9,PI,'set'],[.16,.18,1.25,PI,'set'],[.24,.2,1.2,PI,'set'],[.36,.2,1.38,PI,'lunge'],[.46,.2,1.36,PI,'lunge'],[.6,0,1.2,PI+.4,'set'],[.8,-.35,1.05,PI+1.2,'chase'],[1,-.5,.8,PI+1.8,'chase']]},
  // closes in from the front, on the outside of the cutting foot, and reaches for the ball; the cut takes it inside, away
  // from the reach; the defender overruns, turns late and chases across.
  insideCut:{keys:[[0,.5,2.44,PI+.3,'set'],[.25,.48,1.84,PI+.3,'set'],[.42,.47,1.6,PI,'lunge'],[.5,.47,1.59,PI,'lunge'],[.6,.45,1.62,PI+.6,'set'],[.78,.48,1.86,PI+1,'chase'],[1,.4,2.1,PI+1.2,'chase']]},
  // square on: leans with the shoulder dip (weight to the fake side), then turns late and chases the other way.
  bodyFeint:{keys:[[0,0,2.25,PI,'set'],[.2,0,2.08,PI,'set'],[.38,.16,1.86,PI-.05,'lean+'],[.56,.2,1.9,PI,'lean+'],[.74,.16,2.18,PI+.4,'set'],[.86,-.02,2.44,PI+1.2,'chase'],[1,-.12,2.58,PI+1.3,'chase']]},
  // backing off: retreats, leans with the fake (the foot lands on the far side, −x), then turns late and chases to +x.
  // (scissors-dec5) the fake goes ACROSS (-x: the foot lands across, the shoulders drop that way): the defender bites that way (lean-),
  // is wrong-footed as the ball goes back out to +x, turns late and chases (it stays drawn ~0.35 s after the take-away: GHOST_OUT)
  scissors:{keys:[[0,0,2.05,PI,'set'],[.28,0,1.75,PI,'set'],[.46,-.16,1.58,PI+.05,'lean-'],[.6,-.24,1.6,PI,'lean-'],[.76,-.22,1.8,PI-.3,'set'],[.88,-.12,2.08,PI-1.0,'chase'],[1,-.05,2.2,PI-1.3,'chase']]},
  // steps in to tackle: closes from the front on the ball's side and stabs a foot at it; the first touch has already taken the ball
  // across and the second one past it, so the defender is left stuck on the wrong side, turns late and chases across.
  croqueta:{keys:[[0,.32,2.07,PI,'set'],[.27,.32,1.78,PI,'set'],[.38,.3,1.57,PI+.1,'lunge'],[.5,.3,1.56,PI+.1,'lunge'],[.64,.32,1.74,PI+.4,'set'],[.8,.3,1.82,PI+1.1,'chase'],[1,.4,1.92,PI+1.4,'chase']]},
  // presses you close from the front, on the side away from the spin, and stabs a foot at the ball as the sole takes it; the
  // spin puts the attacker's back between them and the ball, then the attacker comes out on the other side and goes past; the
  // defender turns late and chases.
  roulette:{keys:[[0,-.4,1.38,PI-.15,'set'],[.22,-.55,1.14,PI-.1,'set'],[.36,-.6,1.14,PI-.05,'lunge'],[.5,-.62,1.15,PI-.05,'lunge'],[.64,-.75,1.05,PI-.5,'set'],[.82,-.55,.85,PI-1.6,'chase'],[1,0,.6,PI-2.8,'chase']]},
  // square on and close: leans with the outside touch (weight to +x, the way the ball goes first), the inside touch snaps
  // the ball back the other way; the defender turns late and chases across.
  // (b5) square on in front, the weight goes with the outside push (lean+ toward the ball's first way), then the ball and the
  // attacker go the other way past his open side: he turns late and chases
  // (night2, audit dec5g note 1: on phone 390 the ghost started 2/3 off the LEFT stage edge) starts .3 m nearer (z 1.8 / 1.7): 75 % on
  // stage at p 0 (was 33 %), drawn solid until p .25; it still thins as it passes behind the bean (ghostFade), so step 3 no longer
  // promises a visible shift
  elastico:{keys:[[0,-.05,1.8,PI,'set'],[.2833,0,1.7,PI,'set'],[.45,.35,1.6,PI-.1,'lean+'],[.56,.45,1.6,PI-.05,'lean+'],[.72,.6,1.8,PI+.5,'set'],[.88,.75,2.05,PI+1.1,'chase'],[1,.8,2.3,PI+1.3,'chase']]},
  // between you and goal: closes down, and on the backswing lunges a foot in front of the ball to block the shot; the ball
  // is cut back across, the blocker is stuck on that leg, gets up late and chases the other way.
  // (batch3d) re-placed ~2.2-3.4 m out so it is ON STAGE beside the bean (not behind him, not off the edge) and drawn solid
  // (>= 45 %) from frame 0 to 0.3 s after the cut, both feet, both phones: it closes down on the standing side, steps across and
  // LUNGES out at the shot on the downswing (.42), is stuck there through the cut and turns to chase the other way as it fades.
  fakeShot:{keys:[[0,-.75,2.3,PI,'set'],[.28,-.72,2.2,PI,'set'],[.32,-.62,2.3,PI-.1,'set'],[.35,-.38,2.75,PI-.2,'set'],[.39,.1,2.7,PI-.4,'set'],[.425,.4,1.7,PI-.5,'lunge'],[.45,.32,1.36,PI-.5,'lunge'],[.5,.36,1.38,PI-.5,'lunge'],[.55,.62,1.9,PI-.3,'set'],[.61,1.1,2.35,PI-.1,'set'],[.67,1.38,2.5,PI,'set'],[.72,1.3,2.15,PI+.3,'set'],[.84,1.4,2.3,PI+.9,'chase'],[1,1.3,2.5,PI+1.1,'chase']]},
  // square on with the feet wide apart, as in the island's skill lab (0, 1.55): the ball goes between the feet; the defender
  // stays planted while it passes, turns late (away from the attacker's run) and chases the ball. tests/skill-moves.cjs
  // treats this as the one through-the-legs track: the ball may pass the centre only on the grass, between the feet.
  nutmeg:{keys:[[0,-.1073,1.68,PI-.244,'set'],[.1706,-.1073,1.35,PI-.244,'wide'],[.5294,-.1073,1.33,PI-.244,'wide'],[.6176,-.3573,1.35,PI+.656,'wide'],[.7059,-.5573,1.3,PI+1.556,'chase'],[.8529,-.7073,1.45,PI+2.056,'chase'],[1,-.8073,1.55,PI+2.256,'chase']]},
  // comes from the inside (the other foot's side) to close the middle and reaches for the ball; the outside of the foot pushes
  // it away from the reach, to the open side; stuck on the reaching leg, the defender turns late and chases behind.
  outsideCut:{keys:[[0,-.55,2.34,PI-.3,'set'],[.22,-.42,1.86,PI-.2,'set'],[.3,-.24,1.76,PI-.1,'lean+'],[.37,-.2,1.51,PI,'set'],[.44,-.28,1.7,PI-.3,'lunge'],[.51,-.24,1.63,PI-.42,'lunge'],[.58,-.24,1.66,PI-.5,'set'],[.64,-.12,1.62,PI-.6,'set'],[.8,-.06,1.8,PI-1.2,'chase'],[1,-.04,2,PI-1.4,'chase']]},
};
for(const k of Object.keys(DEFENDERS) as SkillMove[])MOVES[k].spec.defender=DEFENDERS[k];
// (dec4d) `wide`: square-on, ankles .92 m apart, hips up: the stance a nutmeg needs; the `set` stance is staggered and
// .46 m wide, and the .38 m ball went THROUGH its left shin (131 mm at p .51, measured against the drawn capsules)
const POSE_W:Record<DefenderPose,readonly [number,number,number,number]>={set:[0,0,0,0],lunge:[1,0,0,0],'lean+':[0,1,0,0],'lean-':[0,-1,0,0],chase:[0,0,1,0],wide:[0,0,0,1]};
/** The ghost defender at progress p (side applied): centre x, z, `face` (rotation about y), and pose weights: lunge 0-1,
 *  lean −1..1 (toward start-frame +x, side applied), chase 0-1. False when the move has no defender track. */
export function skillDefender(type:SkillMove,progress:number,side:-1|1,out={x:0,z:0,face:0,lunge:0,lean:0,chase:0,wide:0}):typeof out|false{
  const d=MOVES[type].spec.defender;if(!d)return false;const K=d.keys,p=Math.min(1,Math.max(0,progress));
  let a=K[0],b=K[0],u=0;
  if(p>=K[K.length-1][0])a=b=K[K.length-1];else for(let i=1;i<K.length;i++)if(p<=K[i][0]){a=K[i-1];b=K[i];u=smooth((p-a[0])/(b[0]-a[0]||1));break;}
  const wa=POSE_W[a[4]],wb=POSE_W[b[4]],m=(i:number)=>a[i] as number+((b[i] as number)-(a[i] as number))*u;
  out.x=m(1)*side;out.z=m(2);out.face=m(3)*side;out.lunge=wa[0]+(wb[0]-wa[0])*u;out.lean=(wa[1]+(wb[1]-wa[1])*u)*side;out.chase=wa[2]+(wb[2]-wa[2])*u;out.wide=wa[3]+(wb[3]-wa[3])*u;return out;
}

/** The weight-bearing rig side at progress p (−1 / +1, 0 = none: gait), as the driver hands it to the rig's support lock
 *  (read-only: tests/skill-move-clearance.cjs checks a planted boot does not drift). */
export function skillSupport(type:SkillMove,progress:number,side:-1|1):-1|0|1{
  const d=MOVES[type],hv=d.hold?kf(Math.min(1,Math.max(0,progress)),d.hold):0;return hv>.5?(-side as -1|1):hv<-.5?side:0;
}
/** Where the host puts the root and which way it faces, relative to where the move started (side applied). */
export function skillFrame(type:SkillMove,progress:number,side:-1|1,out:{x:number;z:number;heading:number}={x:0,z:0,heading:0}){
  frame1(MOVES[type],Math.min(skillEnd(type),Math.max(skillWarm(type),progress)),out);out.x*=side;out.heading*=side;return out;
}
/** Ball centre relative to where the move started (start frame: +z forward, +x the side +1 leg). False for body-only moves. */
export function skillBall(type:SkillMove,progress:number,side:-1|1,out:{x:number;y:number;z:number}={x:0,y:0,z:0}):{x:number;y:number;z:number}|false{
  const d=MOVES[type];if(!d.ball)return false;ball1(d,Math.min(skillEnd(type),Math.max(skillWarm(type),progress)),out);out.x*=side;return out;
}
/** (dec4g) The lead-in before p 0 of a move that starts mid-jog (MoveDef.entryV): warm-up frame i of n (each `dt` seconds) puts the
 *  root on the entry line, (n - i) dt before the start, and faces it along the start heading. False = the move starts from rest
 *  (the host warms the rig standing still). Gate, viewer and tools all call this, so they play the same lead-in. */
export function skillLeadIn(type:SkillMove,side:-1|1,start:{x:number;z:number;yaw:number},i:number,n:number,dt:number,out:{x:number;z:number;facing:number},scale=1):boolean{
  const d=MOVES[type],v=d.entryV??(d.standIn?[0,0]:undefined);if(!v)return false;const t=(n-i)*dt,lx=-v[0]*side*t*scale,lz=-v[1]*t*scale,c=Math.cos(start.yaw),s=Math.sin(start.yaw);
  out.x=start.x+lx*c+lz*s;out.z=start.z-lx*s+lz*c;out.facing=start.yaw+(d.heading?d.heading[1]:0)*side;return true;
}
/** Start-frame point → world, for a move that started at (x, z) facing `yaw` (the rig's heading convention). */
export function skillToWorld(start:{x:number;z:number;yaw:number},local:{x:number;z:number},scale:number,out:{x:number;z:number}){
  const c=Math.cos(start.yaw),s=Math.sin(start.yaw),lx=local.x*scale,lz=local.z*scale;
  out.x=start.x+lx*c+lz*s;out.z=start.z-lx*s+lz*c;return out;
}
const tmpW={x:0,z:0};
/** One call for a host: sets `motion.skill` (the object is reused), `motion.facing` and a tight turn smoothing,
 *  writes the root position to `root` and the world ball to `ball` (ball.y is the centre height). Returns false when
 *  the move is over (progress ≥ 1): clear `motion.skill` then. */
export function applySkill(motion:{skill?:SkillMotion;facing?:number;turnSmoothing?:number},type:SkillMove,progress:number,side:-1|1,
  start:{x:number;z:number;yaw:number},root:{x:number;z:number},ball?:{x:number;y:number;z:number},scale=1){
  const p=Math.min(skillEnd(type),Math.max(skillWarm(type),progress));
  if(motion.skill){motion.skill.type=type;motion.skill.progress=p;motion.skill.side=side;}else motion.skill={type,progress:p,side};
  skillFrame(type,p,side,tmpF);motion.facing=start.yaw+tmpF.heading;motion.turnSmoothing=30;skillToWorld(start,tmpF,scale,root);
  if(ball){const b=skillBall(type,p,side,tmpB);if(b){skillToWorld(start,b,scale,tmpW);ball.x=tmpW.x;ball.z=tmpW.z;ball.y=R+(b.y-R)*scale;}}
  return progress<1;
}

// ------------------------------------------------------------------------------------------------ ball clearance of leg targets
// (Polish, Nov 26 2026; audit R1 / G2 / G4) A keyed leg target is rig-local and turns with the heading, so a boot could be keyed
// straight through the ball. Before a target reaches the rig it is pushed out of the ball: the drawn boot (an ellipsoid turned by
// the authored foot yaw) and an upright shin keep CLEAR_AIR of air; inside its own contact window the touching boot may press
// CLEAR_PRESS; after its touch it TRAILS the ball (the ankle stays TRAIL from the ball centre until the next touch or the ball is
// half a metre away), so a follow-through can never overtake the ball it has just played. Pure maths on the move's own ball path.
const CLEAR_AIR=.014,CLEAR_IDLE=.03,CLEAR_PRESS=.004,TRAIL=R+.08,SHIN_R=.064,BOOT=[.072,.058,.132,-.03,.052] as const;
const CL={x:0,z:0,l:0},EQ={x:0,y:0,z:0};
/** How far a touching boot may press into the ball: CLEAR_PRESS for a target, 0 for the boot as it is drawn. */
let press=CLEAR_PRESS;
/** Result of the driver's `clearBoot` (the rig's frame). */
export const SKILL_FIX={x:0,y:0,z:0,/** the contact track's weight for the boot of the last `clearBoot(..., drive=true)` call (0 = no touch near) */w:0};
/** Distance from a point to the boot ellipsoid at the origin (closest point → EQ); negative inside. */
function bootDistance(x:number,y:number,z:number){
  const ex=BOOT[0],ey=BOOT[1],ez=BOOT[2],k=Math.sqrt((x/ex)**2+(y/ey)**2+(z/ez)**2);
  if(k<=1){const m=Math.max(k,1e-6);EQ.x=x/m;EQ.y=y/m;EQ.z=z/m;return -Math.hypot(EQ.x-x,EQ.y-y,EQ.z-z);}
  let lo=0,hi=Math.sqrt((ex*x)**2+(ey*y)**2+(ez*z)**2);
  for(let i=0;i<26;i++){const t=(lo+hi)/2,f=(ex*x/(t+ex*ex))**2+(ey*y/(t+ey*ey))**2+(ez*z/(t+ez*ez))**2;if(f>1)lo=t;else hi=t;}
  const t=(lo+hi)/2;EQ.x=ex*ex*x/(t+ex*ex);EQ.y=ey*ey*y/(t+ey*ey);EQ.z=ez*ez*z/(t+ez*ez);return Math.hypot(EQ.x-x,EQ.y-y,EQ.z-z);
}
/** Pushes one leg target (side +1 authoring space: ankle x, z, lift; `a` = the boot's yaw toward +x) clear of the ball at
 *  (bx, by, bz) in the same frame. `mode` 0 free, 1 touching (inside its contact window), 2 trailing (after its touch), 3 not playing (wider berth). → CL */
function clearLeg(x:number,z:number,l:number,a:number,bx:number,by:number,bz:number,mode:number,pt=0,rl=0){
  const air=mode===1?-press:mode===3?CLEAR_IDLE:CLEAR_AIR;bootM(a,pt,rl);const M=BM;
  for(let it=0;it<2;it++){
    const cx=x+M[1]*BOOT[3]+M[2]*BOOT[4],cz=z+M[7]*BOOT[3]+M[8]*BOOT[4],cy=l+.075+M[4]*BOOT[3]+M[5]*BOOT[4],rx=bx-cx,ry0=by-cy,rz=bz-cz,lx=M[0]*rx+M[3]*ry0+M[6]*rz,ry=M[1]*rx+M[4]*ry0+M[7]*rz,lz=M[2]*rx+M[5]*ry0+M[8]*rz;
    const dist=bootDistance(lx,ry,lz),need=air-(dist-R);
    if(need>0){
      // away from the ball: from the ball centre toward the boot's closest point (boot frame → rig frame)
      const m=Math.max(Math.abs(dist),1e-5)*(dist<0?-1:1),nx=(EQ.x-lx)/m,n1=(EQ.y-ry)/m,nz=(EQ.z-lz)/m,ny=M[3]*nx+M[4]*n1+M[5]*nz;
      let wx=M[0]*nx+M[1]*n1+M[2]*nz,wz=M[6]*nx+M[7]*n1+M[8]*nz;const up=ny>0?ny:0,h=Math.hypot(wx,wz);
      if(ny<0&&h>1e-4){wx/=h;wz/=h;} // a boot under the ball leaves sideways, never into the grass
      x+=wx*need;z+=wz*need;l+=up*need;
    }
    // the shin above the ankle (upright estimate) and the trailing distance: horizontal pushes
    for(let k=0;k<3;k++){
      const hy=k<2?l+.075+.13*(k+1):l+.075,min=k<2?R+SHIN_R+(mode===3?CLEAR_IDLE:CLEAR_AIR):mode===2?TRAIL:0;if(min===0)continue;
      const dx=x-bx,dz=z-bz,dy=hy-by,d=Math.hypot(dx,dy,dz);
      if(d<min){const h=Math.hypot(dx,dz),want=Math.sqrt(Math.max(min*min-dy*dy,0));if(h>1e-4&&want>h){x+=dx/h*(want-h);z+=dz/h*(want-h);}}
    }
  }
  CL.x=x;CL.z=z;CL.l=l;
}
/** 0 free, 1 = this leg is inside one of its contact windows at p, 2 = it has touched and the ball is still close (trail). */
function legMode(d:MoveDef,leg:'s'|'o',p:number){
  const cs=allC(d),sec=d.spec.seconds;let mode=0;
  for(let i=0;i<cs.length;i++){
    const c=cs[i];if(c.leg!==leg)continue;let b=c.p+.08/sec;const nx=i+1<cs.length?cs[i+1]:undefined;
    if(c.to!==undefined)b=Math.max(b,c.to+.08/sec);if(nx&&nx.leg===leg&&(nx.p-c.p)*sec<.3)b=Math.max(b,nx.p);
    if(p>=c.p-.06/sec&&p<=b)return 1;
    if(p>b&&(!nx||p<nx.p-.06/sec)){ball1(d,c.p,tmpB2);const cx=tmpB2.x,cz=tmpB2.z;ball1(d,p,tmpB2);if(Math.hypot(tmpB2.x-cx,tmpB2.z-cz)<.5)mode=2;}
  }
  return mode;
}
const tmpB2={x:0,y:0,z:0},tmpF2={x:0,z:0,heading:0};
// ------------------------------------------------------------------------------------------------ the boot drives the ball
// (Move polish 3, Nov 26 2026; audit A8 / G2) A touch used to be two independent keyed things, a boot path and a ball path, that
// happened to meet at one instant: the boot arrived at any speed, from any direction (drag-back: moving AGAINST the ball it then
// pulled). Now the touching boot is SOLVED from the ball around every listed contact. Before the touch it rides the "contact
// track": the line through the contact point along the ball's own exit velocity, at that velocity, so it meets the ball already
// moving the way and at the speed the ball leaves (ratio 1, cosine 1 by construction). From the touch it stays ON the ball
// (ankle = ball - the surface offset) for a short follow-through, or for the whole roll when the contact has `to` or the same
// leg and surface touch again within 0.3 s (a sole drag: the ball moves with the sole). The weight eases in over CARRY_PRE and
// out over CARRY_POST (C2), so the keyed approach and follow-through blend into it without a step. Runs on the ankle the rig
// is about to draw (clearBoot), in the rig's real frame, so the turn ease, the hips' sway and the reach cannot pull it off.
/** CARRY_LEAD: the boot arrives a little faster than the ball leaves (a push, not a ball that outruns the boot). */
const CARRY_PRE=.12,CARRY_POST=.07,CARRY_POST_G=.03,CARRY_PRE_G=.3,CARRY_LEAD=1.08,CT={x:0,y:0,z:0,surface:'inside' as SkillSurface,yaw:0,on:false,gait:false,sink:0};
const smoother=(v:number)=>{const t=v<0?0:v>1?1:v;return t*t*t*(t*(6*t-15)+10);};
/** The contact track for `leg` at p: weight 0-1; CT = the ball centre the boot must be on (authored rig frame, side +1), the
 *  surface, and whether the boot is ON the real ball (`on`) or still on the approach line. */
function carry(d:MoveDef,leg:'s'|'o',p:number){
  const cs=allC(d),sec=d.spec.seconds;let from=-1;
  for(let i=0;i<cs.length;i++){
    const c=cs[i];if(c.leg!==leg)continue;let end=c.to??c.p,j=i;
    for(let k=i+1;k<cs.length;k++){const n=cs[k];if(n.leg!==leg)continue;if(n.surface===c.surface&&(n.p-end)*sec<.3){end=n.to??n.p;j=k;continue;}break;}
    // (dec4m) a touch in the gait lets go almost at once (CARRY_POST_G): the boot is on its way to the grass, the rig's hand-back follow smooths it
    const a=Math.max(c.p-(c.gait?CARRY_PRE_G:CARRY_PRE)/sec,from),b=end+(c.gait?CARRY_POST_G:CARRY_POST)/sec;from=b;i=j;
    if(p<a||p>b)continue;
    const w=p<c.p?smoother((p-a)/(c.p-a||1)):p<=end?1:smoother((b-p)/(b-end));
    if(p<c.p&&c.gait){
      // (dec4m) a touch in the gait: the boot comes in along the PUSH (the ball's change of velocity: the boot's own motion, A22)
      // at the ball's exit speed x CARRY_LEAD, not along the exit (the ball was already rolling: exit and push differ)
      const e=1/240/sec;ball1(d,c.p-e,tmpB2);const x0=tmpB2.x,z0=tmpB2.z;ball1(d,c.p,tmpB2);const x=tmpB2.x,z=tmpB2.z;ball1(d,c.p+e,tmpB2);
      const ax=tmpB2.x-x,az=tmpB2.z-z,dx=ax-(x-x0),dz=az-(z-z0),dl=Math.hypot(dx,dz)||1,sp=Math.hypot(ax,az)/(e*sec)*CARRY_LEAD,q=(p-c.p)*sec*sp;
      CT.x=x+dx/dl*q;CT.y=R;CT.z=z+dz/dl*q;}
    else if(p<c.p){const e=2/60/sec,t=(p-c.p)/e;ball1(d,c.p,tmpB2);const x=tmpB2.x,y=tmpB2.y,z=tmpB2.z;ball1(d,c.p+e,tmpB2);CT.x=x+(tmpB2.x-x)*t*CARRY_LEAD;CT.y=y+(c.surface==='sole'?(c.down??.8)*(c.p-p)*sec:0); // a sole comes DOWN onto the ball (0.8 m/s), never through its side
      CT.z=z+(tmpB2.z-z)*t*CARRY_LEAD;}
    else{ball1(d,p,tmpB2);CT.x=tmpB2.x;CT.y=tmpB2.y;CT.z=tmpB2.z;}
    frame1(d,p,tmpF2);const dx=CT.x-tmpF2.x,dz=CT.z-tmpF2.z,co=Math.cos(tmpF2.heading),sn=Math.sin(tmpF2.heading);CT.x=dx*co-dz*sn;CT.z=dx*sn+dz*co;
    CT.surface=c.surface;CT.on=p>=c.p;CT.gait=!!c.gait;CT.sink=c.sink??0;
    // the approach keeps the boot's yaw AT the touch (a turning boot swings its ankle round the ball: speed the ball never gets)
    const L=d[leg];CT.yaw=FEET&&L?.yaw?ks(c.p,L.yaw)*(leg==='s'?1:-1):0;
    return w;
  }
  return 0;
}
// ------------------------------------------------------------------------------------------------ rig driver
/** Per-rig state: progress, fade-out (~.15 s after the host clears the field), and the contact squash. A move that
 *  starts part-way through (a live tackle joined at its lunge) fades in over ~.08 s instead of popping. */
export function createSkillDriver(){
  let type:SkillMove='bodyFeint',p=0,side:-1|1=1,fade=0,last=-1;
  const C=SKILL_CHANNELS;
  // the move's ball in the rig's frame this frame (rig side applied) and each rig leg's clearance mode, for `clearBoot`
  let cbOn=false,cbx=0,cby=0,cbz=0,cm0=0,cm1=0;
  return {
    /** (Move polish 2) The LAST word on a free boot: the rig hands in the ankle it is about to draw (its own frame: x, height,
     *  z; `a` = the boot's yaw as drawn (authored + `own`, the rig's own toe-out / held heading); `lag` = the rig's yaw minus the move's authored facing, because the body turns with a
     *  short ease and the ball does not), and gets back the ankle pushed clear of the move's ball in SKILL_FIX (true = moved).
     *  The keyed targets are cleared in `write` already, but only as targets: the hips' sway, a blend with the gait or a
     *  released lock, the reach clamp and the turn ease all move the drawn boot afterwards. Call after `write`, same frame. */
    clearBoot(index:number,x:number,y:number,z:number,a:number,lag:number,drive=false,pitch=0,roll=0,own=0):boolean{
      if(!cbOn){if(drive)SKILL_FIX.w=0;return false;}
      const c=Math.cos(lag),sn=Math.sin(lag),bx=(cbx*c-cbz*sn)*side,bz=cbx*sn+cbz*c;let x1=x*side,l=y-.075;const x0=x1,z0=z,l0=l;
      if(drive){SKILL_FIX.w=0;
        // the boot drives the ball: the target the follower tracks is pulled onto the contact track (see `carry`)
        const leg=(index?1:-1)===side?'s':'o',d=MOVES[type];STOPS=d.stops;const w=carry(d,leg,p);
        if(w>0){SKILL_FIX.w=w;const off=SURFACE[CT.surface](leg==='s'?1:-1),ls=lag*side,cl=Math.cos(ls),sl=Math.sin(ls),M=BM;bootM(CT.on||CT.gait?a*side:CT.yaw+own*side,pitch,roll*side); // (dec4m) a gait boot keeps its drawn yaw through the touch (no sideways jump at the touch frame)
          // leaving the ball, the boot eases off its surface (up to 7 % of the offset, ~2 cm) instead of pressing into a ball that slows
          const e=CT.on?1+.07*(1-w):1,tx=CT.x*cl-CT.z*sl-(M[0]*off[0]+M[1]*off[1]+M[2]*off[2])*e,tz=CT.x*sl+CT.z*cl-(M[6]*off[0]+M[7]*off[1]+M[8]*off[2])*e,tl=CT.y-(M[3]*off[0]+M[4]*off[1]+M[5]*off[2])*e-.075-CT.sink;
          x1+=(tx-x1)*w;z+=(tz-z)*w;l+=(tl-l)*w;}
      }
      press=drive?CLEAR_PRESS+(SKILL_FIX.w>0?CT.sink:0):0;clearLeg(x1,z,l,a*side,bx,cby,bz,index?cm1:cm0,pitch,roll*side);press=CLEAR_PRESS;x1=x0;z=z0;l=l0;
      if(Math.abs(CL.x-x1)+Math.abs(CL.z-z)+Math.abs(CL.l-l)<1e-7)return false;
      SKILL_FIX.x=CL.x*side;SKILL_FIX.y=CL.l+.075;SKILL_FIX.z=CL.z;return true;
    },
    /** Reads the host's field; `snap` (teleport/resume/rides) drops a cleared move at once. Returns true on the frame a move
     *  STARTS (the rig then mirrors its resting gait phase with the move's foot side, see player.ts). */
    input(m:SkillMotion|undefined,dt:number,snap:boolean):boolean{
      if(m&&MOVES[m.type]){const hi=skillEnd(m.type),lo=skillWarm(m.type),np=m.progress<lo?lo:m.progress>hi?hi:m.progress,fresh=fade===0||m.type!==type||np<p-.3;if(fresh)last=-1;
        fade=fresh&&np>.05&&!snap?Math.min(1,dt/.08):fade>0&&fade<1&&!fresh?Math.min(1,fade+dt/.08):1;type=m.type;p=np;side=m.side<0?-1:1;return fresh;}
      else if(fade>0){fade=snap?0:Math.max(0,fade-dt/.15);if(fade===0)last=-1;}
      return false;
    },
    /** Past p 1 (a solved run-out, dec4m) the move's pose fades out over .15 s exactly as when the host clears the field; the rig
     *  is then NOT skilling (its gait, lean and heel-toe roll run as in any run-out) but the ball, the contact track and the
     *  clearance stay live (`tail`) for the touches in the gait. */
    get active(){return fade>0&&!(p>1&&(p-1)*MOVES[type].spec.seconds>=.15)&&!(p<0&&p*MOVES[type].spec.seconds<=-LEAD_FADE&&LEADS.has(MOVES[type]));},
    get tail(){return fade>0&&(p>1||p<0&&LEADS.has(MOVES[type]))&&!!MOVES[type].ball&&!!MOVES[type].spec.steps;},
    /** (dec4m) Fills GAIT_NEXT: the next touch in the gait (seconds ahead, rig side of its boot). */
    gaitNext(){GAIT_NEXT.t=-1;GAIT_NEXT.side=0;GAIT_NEXT.ph=NaN;if(fade<=0)return GAIT_NEXT;const d=MOVES[type],sec=d.spec.seconds;
      for(const c of allC(d))if(c.gait&&c.p>p-1e-9){const t=(c.p-p)*sec;if(t<1.5){GAIT_NEXT.t=t;GAIT_NEXT.side=c.leg==='s'?side:-side as -1|1;GAIT_NEXT.ph=c.ph??NaN;}break;}
      return GAIT_NEXT;},
    /** True while the move playing has a solved ball (a library move): the rig's boot follow and clearance run against it. */
    get solved(){return cbOn;},
    get type(){return type;},get progress(){return p;},get side(){return side;},
    /** Adds the pose to the reaction channels. Returns the weight-bearing rig side (−1/+1) or 0 (gait/none).
     *  Reduced motion calms the body and arms (×.6); the legs keep full reach so boot and ball still meet. */
    write(out:Float64Array,reduced:boolean):-1|0|1{
      const d=MOVES[type],pp=p<0?0:p,w=smooth(fade)*(p>1?smooth(1-(p-1)*d.spec.seconds/.15):p<0?smooth(1+p*d.spec.seconds/LEAD_FADE):1),wb=w*(reduced?.6:1),s=side,o=-s as -1|1;
      STOPS=d.stops;for(const key in d.body){const k=d.body[key as keyof Body]!,ch=C[key as keyof typeof C];out[ch]+=ks(pp,k)*(LATERAL.has(key)?s:1)*wb;}
      const hv=d.hold?kf(pp,d.hold):0,support:-1|0|1=hv>.5?o:hv<-.5?s:0;
      if(support!==0)out[C.hold]+=w;
      // the move's ball in the rig's frame (side +1 space), for the clearance pass on the leg targets. Library moves only (a move
      // with teaching steps): their surfaces are solved against the drawn boot; the other moves keep their authored pins untouched.
      let hasBall=false,blx=0,bly=0,blz=0;
      if(d.ball&&d.spec.steps){frame1(d,p,tmpF2);ball1(d,p,tmpB2);const dx=tmpB2.x-tmpF2.x,dz=tmpB2.z-tmpF2.z,cs=Math.cos(tmpF2.heading),sn=Math.sin(tmpF2.heading);blx=dx*cs-dz*sn;blz=dx*sn+dz*cs;bly=tmpB2.y;hasBall=true;}
      cbOn=hasBall;if(hasBall){cbx=blx*s;cby=bly;cbz=blz;let ms=legMode(d,'s',p),mo=legMode(d,'o',p);
        // a leg that is not playing the ball (it never touches it in this move, or the other boot is on it now) keeps a wider berth (mode 3)
        if(ms===0&&(mo===1||!d.spec.contacts.some(c=>c.leg==='s')))ms=3;if(mo===0&&(ms===1||!d.spec.contacts.some(c=>c.leg==='o')))mo=3;
        if(s>0){cm1=ms;cm0=mo;}else{cm0=ms;cm1=mo;}}
      const leg=(L:LegDef|undefined,σ:-1|1)=>{
        // A weight-bearing leg belongs to the rig's support lock (planted where the boot stood when it took the
        // weight, i.e. on this target): no target of ours may drag it while the body travels or turns over it.
        if(!L||support===σ)return;let k=kf(pp,L.w)*w;if(k<=0)return;
        const σ1=σ*s;
        const b=C.leg+(σ<0?0:1)*6;let x1=L.x?ks(pp,L.x):σ1*.12,z1=L.z?ks(pp,L.z):0,l1=L.lift?ks(pp,L.lift):0;
        if(hasBall){clearLeg(x1,z1,l1,FEET&&L.yaw?ks(pp,L.yaw)*σ1:0,blx,bly,blz,legMode(d,σ1>0?'s':'o',p),FEET&&L.toe?ks(pp,L.toe):0,FEET&&L.roll?ks(pp,L.roll)*σ1:0);x1=CL.x;z1=CL.z;l1=CL.l;}
        const ax=x1*s;
        // While a free leg blends between its target and wherever the gait or a lock left it, the boot lifts (a step,
        // never a skid): the rig blends height first, so the hand-over happens in the air.
        const clear=.07*4*k*(1-k);
        out[b]+=k;out[b+1]+=k*(ax-σ*.108);out[b+2]+=k*z1;out[b+3]+=k*(l1+clear);out[b+4]+=k*(L.toe?ks(pp,L.toe):0);
        out[b+5]=Math.max(out[b+5],k);
        if(FEET){const f=C.foot+(σ<0?0:1)*2;if(L.yaw)out[f]+=k*σ*ks(pp,L.yaw);if(L.roll)out[f+1]+=k*σ*ks(pp,L.roll);}
      };
      leg(d.s,s);leg(d.o,o);
      const wa=d.armRun?smooth(fade)*(p>1?smooth(1-(p-1)*d.spec.seconds/.12):1)*(reduced?.6:1):wb;
      const arm=(A:ArmDef|undefined,σ:-1|1)=>{if(!A)return;const k=kf(pp,A.w)*wa;if(k<=0)return;const b=C.arm+(σ<0?0:1)*4;out[b]+=k;out[b+1]+=k*ks(pp,A.sx);out[b+2]+=k*σ*ks(pp,A.sz);out[b+3]+=k*ks(pp,A.el);};
      arm(d.armS,s);arm(d.armO,o);
      return support;
    },
    /** (dec4u) A move with `armRun`: the swing target for rig arm `index` (0 = left) at the rig's gait `phase`, in `o` (shoulder x / z,
     *  elbow x); returns its weight (0 = none). The rig applies it under the keyed arms (see armRun). */
    runArm(index:0|1,phase:number,reduced:boolean,o:{x:number;z:number;e:number}):number{
      const d=MOVES[type],R=d.armRun;if(fade<=0||!R)return 0;
      const sec=d.spec.seconds,c=p>1?smooth((skillEnd(type)-p)*sec/R.settle):1,ph=phase+(1-index)*Math.PI;
      // (polish2) after p 1 every armRun move hands over to ONE shared sprint swing (RUN_OUT) instead of its own carriage
      const RO=R.out?runOutOf(R.out):RUN_OUT,u=p>1?smooth((p-1)*sec/RO.blend):0,m=(k:number,s:number)=>k+(s-k)*u;
      const hump=4*u*(1-u),sx=m(R.sx,RO.sx)+RO.fx*hump,sz=m(R.sz,RO.sz),el=m(R.el,RO.el)+RO.fe*hump,elS=m(R.elS,RO.elS),a=m(R.amp,RO.amp)*(reduced?.5:1)*c;
      const r0=m(R.rest[0],RO.rest[0]),r1=m(R.rest[1],RO.rest[1]),r2=m(R.rest[2],RO.rest[2]);
      o.x=r0+(sx-r0)*c+a*Math.sin(ph-.32);o.z=(index?1:-1)*(r1+(sz-r1)*c);
      o.e=r2+(el-r2)*c+elS*c*(reduced?.5:1)*Math.sin(ph-.55);
      return smooth(fade);
    },
    /** (b3c) THE PIVOT (MoveDef.pivot): for rig leg `index` (0 = left), the planted boot's heading relative to the body (o.y, + toward
     *  the rig's +x) and its weight (0 = none: the rig's planted boot keeps its world heading). */
    pivot(index:number,o:{y:number}):number{
      const d=MOVES[type],v=d.pivot;if(fade<=0||!v||p<0||p>1)return 0;const σ=v.leg==='s'?side:-side;if((σ<0?0:1)!==index)return 0;
      o.y=σ*kf(p,v.yaw);return kf(p,v.w)*smooth(fade);
    },
    /** Squash-spring impulse for contacts crossed since the last call (one each); 0 on a cut or a held frame. */
    squash(cut:boolean,dt:number){
      let v=0;const q=MOVES[type].squash;
      if(q&&!cut&&dt>0&&last>=0)for(const [at,imp] of q)if(last<at&&p>=at)v+=imp;
      last=fade>0?p:-1;return v;
    },
  };
}
export type SkillDriver=ReturnType<typeof createSkillDriver>;

// Join a live game: the camera angle button (owner, Nov 4 2026: "a camera button on the top left ... able to change between
// different camera angles"). Pure maths, no three.js, no allocation per frame: lib/town/liveJoinRuntime.ts owns one
// controller and writes its result onto Town's follow camera (apply after Town's lookAt, restore before Town's lerp).
//
// The angles (cycled by the HUD button or C):
// - broadcast: Town's own follow camera, untouched (the default; weight 0 means the controller writes nothing).
// - side:      the TV view (owner, Nov 4 2026, "like the FIFA broadcast view"): from the touchline at a moderate height,
//              looking ACROSS the pitch, the goal you attack on the right of the screen; it tracks you along the length
//              (eased lag) and keeps the pitch's width in frame (a portrait phone zooms out to show enough length).
// - behind:    a low chase view behind you, looking down the pitch at the goal you attack (the attack axis, never your
//              facing, so it never swings while you turn or dribble back).
// - wide:      a high tactical view of the whole pitch from behind your own goal, the attack direction up the screen:
//              you see your teammates' spacing and the gaps (the football lesson of this angle).
// - close:     the broadcast direction dollied in to 55% of the current follow distance (same screen directions).
// Transitions ease (smoothstep weight, exponential follow); reduced motion takes every goal at once.
// Controls stay screen-relative: `ctrlDelta` is the yaw the stick is turned by (0 on broadcast and close). When the
// angle changes while the stick is pushed, the old mapping is held until the stick is released (or 3 s pass, then it
// eases over), so the player never reverses mid-run because the camera turned.

export type JoinCamAngle='broadcast'|'side'|'behind'|'wide'|'close';
export const JOIN_CAM_ANGLES:readonly JoinCamAngle[]=['broadcast','side','behind','wide','close'];
export const JOIN_CAM_LABEL:Record<JoinCamAngle,string>={broadcast:'Broadcast',side:'Side',behind:'Behind you',wide:'Wide',close:'Close'};
/** Town's fixed follow view (eye − look): the island camera looks along −(16, 23, 33). */
export const JOIN_CAM_VIEW={x:16,y:23,z:33} as const;
const VIEW_LEN=Math.hypot(JOIN_CAM_VIEW.x,JOIN_CAM_VIEW.y,JOIN_CAM_VIEW.z);
/** Yaw (atan2(x, z)) of the broadcast camera's forward on the ground. */
export const JOIN_CAM_BASE_YAW=Math.atan2(-JOIN_CAM_VIEW.x,-JOIN_CAM_VIEW.z);
/** Seconds for a weight transition (broadcast ↔ another angle). */
export const JOIN_CAM_BLEND_S=.6;
/** Follow rate (1/s) of the custom eye and look point: the island follow camera's walk rate. */
export const JOIN_CAM_FOLLOW=4;
/** Longest hold of the old stick mapping after an angle change while the stick is pushed. */
export const JOIN_CAM_HOLD_S=3;
const TAN_HALF_FOV=Math.tan(20*Math.PI/180);// Town's camera: 40° vertical fov
const WIDE_PITCH=58*Math.PI/180,SIDE_PITCH=30*Math.PI/180;

export const nextJoinCamAngle=(a:JoinCamAngle):JoinCamAngle=>JOIN_CAM_ANGLES[(JOIN_CAM_ANGLES.indexOf(a)+1)%JOIN_CAM_ANGLES.length];
export const isJoinCamAngle=(s:unknown):s is JoinCamAngle=>typeof s==='string'&&(JOIN_CAM_ANGLES as readonly string[]).includes(s);

export type JoinCamPitch={x:number;z:number;width:number;length:number;yaw?:number;ground:number};
export type JoinCamFrame={ex:number;ey:number;ez:number;lx:number;ly:number;lz:number};
export const createJoinCamFrame=():JoinCamFrame=>({ex:0,ey:0,ez:0,lx:0,ly:0,lz:0});

/** How far the side view stands off: the whole width of the pitch in the picture, and enough of its length. */
function sideDist(pitch:JoinCamPitch,aspect:number){
  const tb=Math.tan(SIDE_PITCH+17*Math.PI/180),dv=tb*(pitch.width/2+1)/(tb*Math.cos(SIDE_PITCH)-Math.sin(SIDE_PITCH)),dh=(aspect<.8?pitch.length>60?13.3/* from where Shoot comes up, the goal is in the picture */:12:18)/(TAN_HALF_FOV*Math.max(.3,aspect));
  return Math.min(90,Math.max(26,Math.max(dv,dh)));
}
/** The view a live match starts with (owner, Dec 29 2026: "by default have it start with this view"). The button goes on from here. */
export const JOIN_CAM_START:JoinCamAngle='side';
/** The side view looks this far ahead of me (metres along the attack; `me`, `ball` = places on that axis, 0 = the middle of the pitch): as far as it
 *  takes to have the ball in the picture, and the goal I attack while I can shoot and it is near enough (`onBall`). I always stay in the picture. Pure. */
export function sideLead(me:number,ball:number,onBall:boolean,pitch:JoinCamPitch,aspect:number){
  const half=TAN_HALF_FOV*aspect*sideDist(pitch,aspect),edge=half*.92-1,end=pitch.length/2,cap=half*.7,far=half*.85;let c=me;
  if(Number.isFinite(ball)){if(ball-c>edge)c=ball-edge;else if(c-ball>edge)c=ball+edge;}
  c=Math.max(me-cap,Math.min(me+cap,c));
  if(onBall&&end-me<far+edge)c=Math.max(c,Math.min(me+far,end-edge));
  return Number.isFinite(c)?c-me:0;
}
/** Is the ground at (x, y, z) in the picture of lens `o` (a little inside its edges)? */
export function lensSees(o:JoinCamFrame,aspect:number,x:number,y:number,z:number){
  let fx=o.lx-o.ex,fy=o.ly-o.ey,fz=o.lz-o.ez;const l=Math.hypot(fx,fy,fz),r=Math.hypot(fx,fz);if(!(l>1e-3&&r>1e-3))return false;fx/=l;fy/=l;fz/=l;
  const rx=-fz*l/r,rz=fx*l/r,dx=x-o.ex,dy=y-o.ey,dz=z-o.ez,d=dx*fx+dy*fy+dz*fz;
  return d>1&&Math.abs(dx*rx+dz*rz)<=TAN_HALF_FOV*aspect*.94*d&&Math.abs(dy*(rz*fx-rx*fz)+dx*-rz*fy+dz*rx*fy)<=TAN_HALF_FOV*.9*d;
}

/** The goal (eye + look point) of a non-broadcast angle. (px, pz): you; (ax, az): unit attack direction on the ground;
 *  baseDist: the follow camera's current eye-to-you distance (close dollies relative to it, so a landscape phone's
 *  dolly is kept); aspect: width / height. Returns false for broadcast (Town's camera is used as it is). */
export function joinCamFrame(angle:JoinCamAngle,px:number,pz:number,ax:number,az:number,pitch:JoinCamPitch,aspect:number,baseDist:number,out:JoinCamFrame):boolean{
  const g=pitch.ground,portrait=aspect<.8;
  switch(angle){
    case 'close':{const d=Math.max(12,Math.min(VIEW_LEN,baseDist))*.55/VIEW_LEN;
      out.lx=px;out.ly=g+.6;out.lz=pz;out.ex=px+JOIN_CAM_VIEW.x*d;out.ey=out.ly+JOIN_CAM_VIEW.y*d;out.ez=pz+JOIN_CAM_VIEW.z*d;return true;}
    case 'behind':{const back=portrait?13:10.5,up=portrait?8.5:6.5,ahead=portrait?10:8;
      out.ex=px-ax*back;out.ey=g+up;out.ez=pz-az*back;out.lx=px+ax*ahead;out.ly=g+.5;out.lz=pz+az*ahead;return true;}
    case 'side':{
      // Looking along f = (az, −ax): three.js screen-right is (−fz, fx) = the attack direction, so you attack left → right.
      const yaw=pitch.yaw??0,lx=Math.sin(yaw),lz=Math.cos(yaw),dx=px-pitch.x,dz=pz-pitch.z;
      // Fit: the NEAR touchline (the tight one) inside the lower edge of the 40° fov, 1 m spare; the far one then fits too.
      const span=portrait?24:36,d=sideDist(pitch,aspect),lim=Math.max(0,pitch.length/2-span*.3);
      const along=Math.max(-lim,Math.min(lim,dx*lx+dz*lz)),fx=pitch.x+lx*along,fz=pitch.z+lz*along;// across: the pitch's middle (the whole width is in frame)
      const h=Math.cos(SIDE_PITCH)*d;out.lx=fx;out.ly=g;out.lz=fz;out.ex=fx-az*h;out.ey=g+Math.sin(SIDE_PITCH)*d;out.ez=fz+ax*h;return true;}
    case 'wide':{
      // The pitch's long axis (the attack axis) and its width axis; the focus leans a little toward you so you stay in frame.
      const yaw=pitch.yaw??0,lx=Math.sin(yaw),lz=Math.cos(yaw),wx=lz,wz=-lx,dx=px-pitch.x,dz=pz-pitch.z;
      const along=dx*lx+dz*lz,across=dx*wx+dz*wz,fx=pitch.x+lx*along*.25+wx*across*.35,fz=pitch.z+lz*along*.25+wz*across*.35;
      // Fit: the length (foreshortened by the pitch angle) in the vertical fov, the width in the horizontal; a portrait
      // phone may crop the touchlines (the focus follows you across) rather than shrink everyone to dots.
      // (+ a little more spare past 55 m: the focus leans toward you, and on the 70 m 9v9 that pushed a goal line just out of frame)
      const dv=(pitch.length/2*Math.sin(WIDE_PITCH)+3+Math.max(0,pitch.length-55)*.15)/TAN_HALF_FOV,dh=(pitch.width/2+2)/(TAN_HALF_FOV*Math.max(.3,aspect));
      const d=Math.min(pitch.length>80?150:95,Math.max(30,Math.max(dv,dh*(aspect<1?.7:1)))),h=Math.cos(WIDE_PITCH)*d;// ≤ 95 m up to the 9v9; the 100 m 11v11 needs ~145 m (Nov 5 2026)
      out.lx=fx;out.ly=g;out.lz=fz;out.ex=fx-ax*h;out.ey=g+Math.sin(WIDE_PITCH)*d;out.ez=fz-az*h;return true;}
    default:return false;
  }
}

// replayCamFrame's fit state (module scratch: no closure or object per frame)
const FIT={lx:0,ly:0,lz:0,fx:0,fy:0,fz:0,rx:0,rz:0,ux:0,uy:0,uz:0,tanH:1,tanV:1,d:0};
/** The eye distance (along −forward from the look point) that puts (x, y, z) inside the fov margins; keeps the largest. */
function fitPoint(x:number,y:number,z:number){const F=FIT,dx=x-F.lx,dy=y-F.ly,dz=z-F.lz,df=dx*F.fx+dy*F.fy+dz*F.fz;
  F.d=Math.max(F.d,Math.abs(dx*F.rx+dz*F.rz)/F.tanH-df,Math.abs(dx*F.ux+dy*F.uy+dz*F.uz)/F.tanV-df);}
/** The goal replay camera's inputs (one reused object; liveJoinRuntime fills it). World units; NaN shooter = none. */
export type ReplayCamShot={bx:number;by:number;bz:number;sx:number;sz:number;gx:number;gz:number;ax:number;az:number;goalWidth:number;goalHeight:number;ground:number};
export const createReplayCamShot=():ReplayCamShot=>({bx:0,by:0,bz:0,sx:NaN,sz:NaN,gx:0,gz:0,ax:0,az:1,goalWidth:5,goalHeight:2,ground:0});
/** Goal replay framing (Nov 5 2026 review: "the goal cut off, the ball a dot, a crowd not a shot"). A broadcast replay angle from
 *  behind the attacker on the TV side (the goal top-right on a portrait phone, on the right in landscape, the side view's convention),
 *  fixed per replay so it never swings; the eye backs off just far enough that the goal mouth (both posts, the bar), the ball and,
 *  before the shot, the shooter all sit inside the frame (a closed-form fit per point in the camera's own axes, the HUD bands kept
 *  clear). `tight` 0 → 1: the build-up's wider framing → the finish (goal + ball only, nearer). No allocation. */
export function replayCamFrame(s:ReplayCamShot,aspect:number,tight:number,out:JoinCamFrame){
  // Nov 8 2026 (portrait phones: the replay sat low, the ball and scorer near the bottom edge): below a square aspect the eye rises
  // (up to +10° of pitch at 0.55 and narrower) and backs off up to 10% more; aspect ≥ 1 (landscape) is unchanged.
  const pt=aspect<1?Math.min(1,(1-aspect)/.45):0;
  const t=Math.max(0,Math.min(1,(aspect-.6)/.9)),yaw=(22+36*t)*Math.PI/180,pitch=(36-8*t+10*pt)*Math.PI/180;
  // ground forward: the attack direction turned toward the TV side (az, −ax); then down by `pitch`
  const cy=Math.cos(yaw),sy=Math.sin(yaw),gfx=s.ax*cy+s.az*sy,gfz=s.az*cy-s.ax*sy,cp=Math.cos(pitch),fx=gfx*cp,fy=-Math.sin(pitch),fz=gfz*cp;
  const rl=Math.hypot(fz,fx)||1,rx=-fz/rl,rz=fx/rl,ux=-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy;// right = f × up, up = right × f
  const g=s.ground,gh=s.goalHeight,hw=s.goalWidth/2,px=-s.az,pz=s.ax;// along the goal line
  // the look point: between the ball and the goal mouth, leaning to the goal at the finish
  const wl=.42+.18*tight,lx=s.bx+(s.gx-s.bx)*wl,ly=s.by+(g+gh*.5-s.by)*wl,lz=s.bz+(s.gz-s.bz)*wl;
  const tanV=TAN_HALF_FOV*(.68+.06*tight),tanH=TAN_HALF_FOV*Math.max(.3,aspect)*(.8+.07*tight);
  const F=FIT;F.lx=lx;F.ly=ly;F.lz=lz;F.fx=fx;F.fy=fy;F.fz=fz;F.rx=rx;F.rz=rz;F.ux=ux;F.uy=uy;F.uz=uz;F.tanH=tanH;F.tanV=tanV;F.d=0;
  fitPoint(s.gx+px*hw,g,s.gz+pz*hw);fitPoint(s.gx-px*hw,g,s.gz-pz*hw);fitPoint(s.gx+px*hw,g+gh,s.gz+pz*hw);fitPoint(s.gx-px*hw,g+gh,s.gz-pz*hw);
  fitPoint(s.gx+s.ax*1.2,g,s.gz+s.az*1.2);// the back of the net
  fitPoint(s.bx,s.by,s.bz);
  if(tight<.5&&Number.isFinite(s.sx))fitPoint(s.sx,g+1.6,s.sz);// the shooter (head height)
  const d=Math.min(75,Math.max(11+7*(1-tight),F.d*(1.12-.12*tight)*(1+.1*pt)));
  out.lx=lx;out.ly=ly;out.lz=lz;out.ex=lx-fx*d;out.ey=ly-fy*d;out.ez=lz-fz*d;
}

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const smooth=(u:number)=>u*u*(3-2*u);

/** The eased state between Town's follow camera and the chosen angle. One per runtime; never allocates per frame. */
export function createJoinCamera(){
  const s={
    angle:'broadcast' as JoinCamAngle,
    /** The last non-broadcast angle (still shown while the weight eases back to 0). */
    shown:'behind' as JoinCamAngle,
    /** 0 = Town's camera, 1 = the custom eye / look. */
    w:0,u:0,primed:false,
    eye:{x:0,y:0,z:0},look:{x:0,y:0,z:0},
    /** Yaw the stick is turned by (screen-relative controls), and the hold after an angle change. */
    ctrlDelta:0,hold:false,holdT:0,
    set(a:JoinCamAngle,stickLen:number){if(a===s.angle)return;s.angle=a;if(a!=='broadcast')s.shown=a;if(stickLen>.2){s.hold=true;s.holdT=0;}},
    /** dt step. `goal`: the frame of `shown` (null when it cannot be computed, e.g. just left: the eye and look freeze). */
    step(dt:number,reduced:boolean,goal:JoinCamFrame|null){
      const want=s.angle!=='broadcast'&&goal?1:0;
      if(goal){
        if(!s.primed||s.w<=0&&want===1){s.eye.x=goal.ex;s.eye.y=goal.ey;s.eye.z=goal.ez;s.look.x=goal.lx;s.look.y=goal.ly;s.look.z=goal.lz;s.primed=true;}
        const k=reduced?1:1-Math.exp(-dt*JOIN_CAM_FOLLOW);
        s.eye.x+=(goal.ex-s.eye.x)*k;s.eye.y+=(goal.ey-s.eye.y)*k;s.eye.z+=(goal.ez-s.eye.z)*k;
        s.look.x+=(goal.lx-s.look.x)*k;s.look.y+=(goal.ly-s.look.y)*k;s.look.z+=(goal.lz-s.look.z)*k;
      }
      if(reduced)s.u=want;else s.u=want?Math.min(1,s.u+dt/JOIN_CAM_BLEND_S):Math.max(0,s.u-dt/JOIN_CAM_BLEND_S);
      s.w=smooth(s.u);
    },
    /** The view is about to turn: a thumb that is pushing keeps its direction until it lets go (as with `set`). */
    grip(stickLen:number){if(stickLen>.2){s.hold=true;s.holdT=0;}},
    /** Blend onto the eye underneath (bx, by, bz; its look point: Town's eye − JOIN_CAM_VIEW, or the upright view's own). Writes the final eye and look into out;
     *  returns the final camera's ground yaw delta from broadcast (0 when the weight is 0). */
    blend(bx:number,by:number,bz:number,out:JoinCamFrame,lx=bx-JOIN_CAM_VIEW.x,ly=by-JOIN_CAM_VIEW.y,lz=bz-JOIN_CAM_VIEW.z){
      const w=s.w;
      out.ex=bx+(s.eye.x-bx)*w;out.ey=by+(s.eye.y-by)*w;out.ez=bz+(s.eye.z-bz)*w;
      out.lx=lx+(s.look.x-lx)*w;out.ly=ly+(s.look.y-ly)*w;out.lz=lz+(s.look.z-lz)*w;
      if(w<=0)return 0;
      const fx=out.lx-out.ex,fz=out.lz-out.ez;return Math.hypot(fx,fz)<1e-4?0:wrap(Math.atan2(fx,fz)-JOIN_CAM_BASE_YAW);
    },
    /** Per steer: the stick's yaw (screen-relative to camDelta, except while an angle change is held). */
    control(dt:number,camDelta:number,stickLen:number){
      if(s.hold){s.holdT+=dt;if(stickLen<.15)s.hold=false;else if(s.holdT<JOIN_CAM_HOLD_S)return s.ctrlDelta;
        else{s.ctrlDelta=wrap(s.ctrlDelta+wrap(camDelta-s.ctrlDelta)*Math.min(1,dt*3));if(Math.abs(wrap(camDelta-s.ctrlDelta))<.01)s.hold=false;return s.ctrlDelta;}}
      s.ctrlDelta=camDelta;return s.ctrlDelta;
    },
  };
  return s;
}

/** Turn a world stick vector (Town's fixed screen → world mapping) by `delta` (yaw, atan2(x, z) convention) into out. */
export function turnStick(ix:number,iz:number,delta:number,out:{x:number;z:number}){
  if(delta===0){out.x=ix;out.z=iz;return out;}
  const c=Math.cos(delta),n=Math.sin(delta);out.x=ix*c+iz*n;out.z=-ix*n+iz*c;return out;
}

/** Broadcast ball lookahead (Nov 7 2026 audit: on 11v11 the ball is > 25 m from you ~11% of the time, and Town's follow view
 *  ±16, 23, 33 from you shows only ~15 m across on a portrait phone). On the big pitches the broadcast camera slides a share
 *  of the you → ball gap toward the ball, capped (metres, at a 1.6 aspect; narrower screens less), eased at `rate` (1/s). Translation only: the view direction and the
 *  screen-relative stick never change. The small pitches fit already (none). Reduced motion: off. */
export const BALL_LOOK={'11v11':{share:.32,max:7},'9v9':{share:.22,max:4},rate:2.2} as const;
/** The lookahead offset target for a you → ball gap (dx, dz, metres) on `format` (written into out; 0, 0 when none). Pure. */
export function ballLookTarget(format:string,dx:number,dz:number,out:{x:number;z:number},aspect=1.6){
  out.x=out.z=0;const L=format==='11v11'||format==='stadium'/* the same size of pitch (Dec 29 2026) */?BALL_LOOK['11v11']:format==='9v9'?BALL_LOOK['9v9']:null;if(!L)return out;
  // A portrait phone sees ~15 m across: the cap shrinks with the aspect (to 40% at 0.64 and below) so you stay well inside the frame.
  const d=Math.hypot(dx,dz);if(!(d>1e-3))return out;const cap=L.max*Math.max(.4,Math.min(1,aspect/1.6)),m=Math.min(cap,d*L.share)/d;out.x=dx*m;out.z=dz*m;return out;
}

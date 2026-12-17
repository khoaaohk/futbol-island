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
export type ViewId='classic'|'close'|'behind'|'eye'|'side';
export const VIEWS:readonly ViewId[]=['classic','close','behind','eye'];
export const VIEW_LABEL:Record<ViewId,string>={classic:'Original',close:'Close',behind:'Behind you',eye:'Eye level',side:'Side'};
/** Today's stick mapping (Town.tsx: ix = sx*.857 + sy*.515, iz = -sx*.515 + sy*.857). Classic returns THIS object. */
export const AX0={c:.857,s:.515};
export const STEP=1/30;
/** Blend times (s): a view change, the return after a claim, a soft hand-over to Classic (take-off, into the water). */
export const SWITCH_S=.9,RETURN_S=.6,SOFT_S=.45,RELEASE_HOLD_S=.25;
/** Low views see less far: far plane (the haze follows it: lib/graphics/horizonHaze.ts) for Behind / Side. CAM-SPIKE-DEC16 §A (Mac,
 *  iPhone WebKit profile, worst of 8 headings): 220 m peaks at +20 % draws vs today's worst spot, 160 m at -3 %, 0 extra pack fetches;
 *  500 m is ~2x: never. 220 m on desktop + iPhone 12 class and newer, 160 m on the XS / 4 GB class (lib/graphics/pxClass xsClassPage). */
export const LOW_FAR={desktop:190,phone:130,xs:130};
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
export const NEAR_HIDE=1.2;
/** Controls (owner Dec 16: "the controls need to be better"; "when moving up key and moving forward, it turns to the side"): the stick's
 *  meaning is taken from the camera on screen at the PRESS and locked until every movement key / the thumb is let go: never because the
 *  walker or the camera turned. W held = a straight line away from the camera; a reverse mid-press walks straight back, no flip. */
export const STICK={dead:.2,resample:Infinity,/** CAM-P0c: a thumb within this of straight up (rad, 8 deg) counts as straight (no slow steer from a thumb a hair off) */straight:.14,/** follow cone (rad): Behind / Eye turn toward the walker only while it travels within this of the view's forward */cone:.61};/* CAM-P0b control test 8: re-taking on a direction change (0.6 rad) SPIRALS when the thumb sweeps a circle (the camera follows the walker, each re-take adds its turn: 460 deg of camera for 240 of thumb). So: locked from the press until every movement input is let go. */
/** Desktop right-drag orbit (Behind / Side): rad per px, the limit, the ease back (/s) after the button is let go. */
export const ORBIT={perPx:.006,max:Math.PI*.75,back:2.2};
export const CLOSE_K=.5;
export const BEHIND={back:6.5,up:3,look:1.5,ahead:2.5,fov:55,fovPortrait:66};
/** CAM-P0c (owner: "while in any view and trying to fly. it zooms out. it should be the same perspective when flying"): flying keeps
 *  the chosen view. Original = today's flight camera; Close = Close on the flight camera, easing out with speed by up to `close`
 *  (+30 %); Behind you = the same chase, its offsets scaled by up to `back` / `up` with speed; Eye level = a pilot's view tilted down by
 *  `down` m at 10 m ahead (~17 deg), no roll. `spd` = the speed (m/s) of the full scale. Eased in / out over `ease` s (fixed clock).
 *  Behind / Eye steer toward the stick within `cone` (rad: D / A held = a gentle turn, `turn`), S never swings the view round. */
export const FLY={/** (CAM-P0c cost table: at 40 m up on the iPhone profile Behind / Eye drew up to 2x Original's flight view at +1.5 m per m) the far grows only above farFrom m */farFrom:60,/** Behind / Eye far plane while flying: + this many m per m above the ground (capped at the flight camera's own far): from the
 *  sky launch (207 m up) the island was beyond 220 m and only sky showed */farPerM:1.5,close:.3,back:.5,up:.5,down:1.9,spd:25,ease:.8,cone:1.75,turn:{rate:.7,max:1.2}};
/** Eye level (CAM-SPIKE cam=eye): the eyes at 1.6 m, looking 10 m ahead and a little down; fov 62 (68 phone portrait) for kids' comfort, no bob. */
export const EYE={up:1.6,ahead:10,down:1.1,fov:62,fovPortrait:65,/** CAM-P0c: the eye sits this far in front of the head's middle (the head alone is hidden; the body + its shadow stay) */fwd:.18,/** CAM-P0c: standing with the ball at the feet, the eyes look down at it (m more drop at 10 m ahead: ~39 deg), eased */peek:7};
export const SIDE={out:8,up:2.4,look:1.1,fov:50,fovPortrait:64};
/** Heading: travel low-pass (s), ease rate (/s), the turn-round cap (a reverse swings round in ~0.8 s), the speed below which it holds. */
export const TURN={lp:.35,rate:3.2,max:Math.PI/.8,min:.8},SIDE_TURN={lp:1,rate:1.2,max:Math.PI/1.6,min:.8};
/** Spring arm: margin kept off a box (m), shortest arm (m), let-out speed (m/s), ground clearance (m), pivot height (m). */
export const ARM={margin:.4,min:1.3,out:4,ground:.6,pivot:1.6};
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
export const SWING={rate:2.2,max:Math.PI/1.2},BACK=.2,RIDE={from:6,to:28,slow:.2,lead:.1,leadMax:.12,leadRate:3};
/** The classic view line (Town.tsx: lookAt = camera - (16, 23, 33)). */
const CD=(()=>{const l=Math.hypot(16,23,33);return {x:-16/l,y:-23/l,z:-33/l};})();
export type Pose={x:number;y:number;z:number;lx:number;ly:number;lz:number;fov:number;far:number};
export type Env={px:number;py:number;pz:number;/** Town's follow camera */fx:number;fy:number;fz:number;aspect:number;phone:boolean;fov0:number;far0:number;/** LOW_FAR for this device */lowFar:number;/** sky ball / shot pull-back 0..1 */lift:number;/** CAM-P0d: hard far cap (the XS class: XS_CAP everywhere, flying too) */cap?:number;/** CAM-P0g: the low views' camera far plane (content.ts camFar) */camFar?:number;/** orbit yaw (rad): Original / Close turn round the walker */orbit?:number;/** 0..1 flying (CAM-P0c) */fly?:number;/** low-passed speed m/s */spd?:number;/** height above the ground (m) */alt?:number;/** 0..1 Eye level looks down at the ball at the feet */peek?:number};
export const newPose=():Pose=>({x:0,y:0,z:0,lx:0,ly:0,lz:0,fov:40,far:500});
const clamp01=(v:number)=>v<0?0:v>1?1:v;
export const portraitK=(aspect:number)=>clamp01((1.3-aspect)/.5);
export const angWrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const smoother=(u:number)=>{u=clamp01(u);return u*u*u*(u*(u*6-15)+10);};
/** The classic look point: on Town's view line, nearest the walker's chest. */
function classicLook(e:Env,o:Pose){const t=(e.px-e.fx)*CD.x+(e.py+1.2-e.fy)*CD.y+(e.pz-e.fz)*CD.z;o.lx=e.fx+CD.x*t;o.ly=e.fy+CD.y*t;o.lz=e.fz+CD.z*t;}
/** A view's pose: pure (player, heading, env) -> camera pose + lens. `h` = the camera's horizontal heading (forward = (sin h, cos h)). */
export function viewPose(id:ViewId,e:Env,h:number,o:Pose):Pose{
 o.fov=e.fov0;o.far=e.far0;
 const fs=(e.fly||0)*Math.min(1,(e.spd||0)/FLY.spd);
 if(id==='classic'||id==='close'){classicLook(e,o);const k=id==='close'?CLOSE_K*(1+FLY.close*fs):1;o.x=o.lx+(e.fx-o.lx)*k;o.y=o.ly+(e.fy-o.ly)*k;o.z=o.lz+(e.fz-o.lz)*k;
  const a=e.orbit||0;if(a){const c=Math.cos(a),sn=Math.sin(a),turn=(x:number,z:number)=>{const dx=x-e.px,dz=z-e.pz;return [e.px+dx*c+dz*sn,e.pz-dx*sn+dz*c];};[o.x,o.z]=turn(o.x,o.z);[o.lx,o.lz]=turn(o.lx,o.lz);}
  return o;}
 const sx=Math.sin(h),sz=Math.cos(h),k=portraitK(e.aspect),L=e.lift||0;o.far=Math.max(e.far0,e.camFar||0);/* CAM-P0g: the low views keep the island's far plane (sea, land, sky to the horizon); LOW_FAR is now the CONTENT distance (content.ts) */
 if(id==='behind'){const b=(BEHIND.back+LIFT.back*L)*(1+FLY.back*fs);o.x=e.px-sx*b;o.y=e.py+(BEHIND.up+LIFT.up*L)*(1+FLY.up*fs);o.z=e.pz-sz*b;o.lx=e.px+sx*BEHIND.ahead;o.ly=e.py+BEHIND.look-PORTRAIT_DROP.behind*k+LIFT.look*L;o.lz=e.pz+sz*BEHIND.ahead;o.fov=BEHIND.fov+(BEHIND.fovPortrait-BEHIND.fov)*k;return o;}
 if(id==='eye'){o.x=e.px+sx*EYE.fwd;o.y=e.py+EYE.up;o.z=e.pz+sz*EYE.fwd;o.lx=e.px+sx*EYE.ahead;o.ly=e.py+EYE.up-EYE.down-FLY.down*(e.fly||0)-EYE.peek*(e.peek||0);o.lz=e.pz+sz*EYE.ahead;o.fov=EYE.fov+(EYE.fovPortrait-EYE.fov)*k;return o;}
 const so=SIDE.out+LIFT.back*L;o.x=e.px-sx*so;o.y=e.py+SIDE.up+LIFT.up*L;o.z=e.pz-sz*so;o.lx=e.px;o.ly=e.py+SIDE.look-PORTRAIT_DROP.side*k+LIFT.look*L;o.lz=e.pz;o.fov=SIDE.fov+(SIDE.fovPortrait-SIDE.fov)*k;return o;
}
/** One heading step toward `target` (the turn-round cap: never faster than max rad/s). */
export function turnStep(h:number,target:number,dt:number,t:{rate:number;max:number}){const d=angWrap(target-h);let s=d*(1-Math.exp(-t.rate*dt));const cap=t.max*dt;if(s>cap)s=cap;else if(s< -cap)s=-cap;return angWrap(h+s);}

// ---- the spring arm (trainCamClear.ts / walkControl segmentHitsBox ideas): boxes from Town's wall / roof / obstacle grids ----
export type Box={x:number;z:number;w:number;d:number;floor?:number;top?:number};
export type Grid={query(x:number,z:number,r:number):Box[]};
export type ArmCtx={walls?:Grid;roofs?:Grid;obs?:Grid;ground?:(x:number,z:number)=>number;/** CAM-P0c: the ground under the walker (boxes with no top stand on it: a flyer at 28 m was boxed in by walls 'py + 12' tall) */floor?:()=>number};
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
 return sl(ax,bx-ax,o.x-hw,o.x+hw)&&sl(az,bz-az,o.z-hd,o.z+hd)&&sl(ay,by-ay,fl-m,tp+m)?t0:1;
}
/** The arm's free fraction from the pivot (walker's head) to camera c: the first box it would enter, less the margin. */
export function armFree(px:number,py:number,pz:number,c:{x:number;y:number;z:number},ctx:ArmCtx){
 const ax=px,ay=py+ARM.pivot,az=pz,dx=c.x-ax,dy=c.y-ay,dz=c.z-az,len=Math.hypot(dx,dy,dz);if(len<1e-6)return 1;
 const mx=(ax+c.x)/2,mz=(az+c.z)/2,r=Math.hypot(dx,dz)/2+2;let t=1;
 const scan=(g:Grid|undefined,defTop:number)=>{if(!g)return;for(const o of g.query(mx,mz,r)){const fl=o.floor??-50,tp=o.top??defTop;if(tp<Math.min(ay,c.y)-ARM.margin)continue;const e=segEntry(ax,ay,az,c.x,c.y,c.z,o,ARM.margin,fl,tp);if(e<t)t=e;}};
 const fy=ctx.floor?Math.min(py,ctx.floor()):py;scan(ctx.walls,fy+12);scan(ctx.roofs,fy+12);scan(ctx.obs,fy+2.4);
 // the ground under the arm (Summit / the west hills / a pitch): 4 samples
 /* CAM-P0f: a pivot already under it (swimming, wading) skips it: the swimmer's arm was 0 m (the lens at the walker, Behind + Eye) */
 if(ctx.ground&&ay>=ctx.ground(ax,az)+ARM.ground)for(let i=1;i<=4;i++){const f=i/4,x=ax+dx*f,y=ay+dy*f,z=az+dz*f,g=ctx.ground(x,z)+ARM.ground;if(y<g&&f<t){t=Math.max(0,f-.25);break;}}
 return t>=1?1:Math.max(Math.min(t,.3/len),t);
}

// ---- the director ----
export type Cam={position:{x:number;y:number;z:number;set(x:number,y:number,z:number):unknown};quaternion:{x:number;y:number;z:number;w:number};fov:number;far:number;aspect:number;lookAt(x:number,y:number,z:number):unknown;updateProjectionMatrix():unknown};
/** Town's claim bits (components/Town.tsx post()). */
export const CLAIM_BITS=['flying','water','lesson','tunnel','train','match','roof','emote'] as const;
const SOFT=new Set(['flying','water']);
export type Frame={/** height above the ground (m) */alt?:number;peek?:number;dt:number;px:number;py:number;pz:number;face:number;vx:number;vz:number;bits:number;reduced:boolean;phone?:boolean;lowFar?:number;cap?:number;lift?:number;/** CAM-P0g */camFar?:number};
/** CAM-P0c: the camera turned up round the walker's head toward overhead by r (0..1 of RAISE.max); the look point stays. */
export function raisePose(p:Pose,px:number,py:number,pz:number,r:number,o:Pose){
 const ay=py+ARM.pivot,dx=p.x-px,dy=p.y-ay,dz=p.z-pz,hd=Math.hypot(dx,dz),L=Math.hypot(hd,dy);o.lx=p.lx;o.ly=p.ly;o.lz=p.lz;o.fov=p.fov;o.far=p.far;
 if(r<=0||hd<1e-4){o.x=p.x;o.y=p.y;o.z=p.z;return o;}
 const e=Math.atan2(dy,hd),e2=e+(Math.PI/2-e)*RAISE.max*Math.min(1,r),k=L*Math.cos(e2)/hd;o.x=px+dx*k;o.z=pz+dz*k;o.y=ay+L*Math.sin(e2);return o;
}
export function createDirector(ctxOf:()=>ArmCtx|undefined=()=>undefined,opt:{b?:boolean}={}){
 const designB=!!opt.b,RT={rate:FLY.turn.rate,max:FLY.turn.max};let backT=0,lockReq=false,lead=0,turnW=0;
 let chosen:ViewId='classic';
 const claims=new Set<string>(),frameClaims=new Set<string>();
 // blend: from a frozen snapshot (relative to the walker) to the live target view
 const snap={dx:0,dy:0,dz:0,lx:0,ly:0,lz:0,fov:40,far:500};let target:ViewId='classic',u=1,uPrev=1,dur=SWITCH_S,fromSnap=false;
 let h=0,hPrev=0,sideH=0,sideHPrev=0,side=1,tvx=0,tvz=0,arm=1,armPrev=1,acc=0,inited=false,sideT=0;
 let flyOn=false,flyK=0,look=0,inAng=0,inOn=false,lockAx:{c:number;s:number}|null=null,resetH=false,raise=0,raisePrev=0,raiseTo=0,blockT=0,clearT=0,yaw=Math.atan2(-16,-33);const outAx={c:AX0.c,s:AX0.s},E=newPose();
 let orbit=0,orbitHeld=false,orbitReset=false,resamples=0,lastFace=0,writing=false,held=false,heldHard=false,releaseT=0,detected=false,lastAx:{c:number;s:number}=AX0;
 const lens={fov0:40,far0:500,mine:false,fov:NaN,far:NaN};
 const F={x:0,y:0,z:0},W={x:0,y:0,z:0,qx:0,qy:0,qz:0,qw:1};
 const A=newPose(),B=newPose(),D=newPose(),env:Env={px:0,py:0,pz:0,fx:0,fy:0,fz:0,aspect:1,phone:false,fov0:40,far0:500,lowFar:LOW_FAR.desktop,lift:0};let near=99;
 const desired={c:AX0.c,s:AX0.s};
 const listeners=new Set<()=>void>();const emit=()=>{for(const f of listeners)f();};
 function claimed(){return claims.size>0||frameClaims.size>0||detected;}
 function startBlend(to:ViewId,d:number,from?:Pose){
  const p=from??D;snap.dx=p.x-env.px;snap.dy=p.y-env.py;snap.dz=p.z-env.pz;snap.lx=p.lx-env.px;snap.ly=p.ly-env.py;snap.lz=p.lz-env.pz;snap.fov=p.fov;snap.far=p.far;
  fromSnap=true;target=to;u=uPrev=0;dur=d;
 }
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
  if(!designB&&low){/* CAM-P0f: walk + ride = flight (see FLY / RIDE) */const rk=flyOn?0:clamp01((spd-RIDE.from)/(RIDE.to-RIDE.from));
   if(mv&&lockAx){const ta=Math.hypot(vx,vz)>TURN.min?Math.atan2(vx,vz):Math.atan2(tvx,tvz);/* CAM-P0g: the travel itself, not its 0.35 s low-pass (the turn-round starts as soon as the walker / flyer reverses) */h=f.reduced?ta:turnStep(h,ta,STEP,BACK_TURN);resetH=false;}
   else if(mv&&inOn&&inAng!==0&&Math.abs(inAng)<FLY.cone){RT.rate=FLY.turn.rate*(1-RIDE.slow*rk);RT.max=FLY.turn.max*(1-RIDE.slow*rk);h=turnStep(h,angWrap(h-inAng),STEP,RT);resetH=false;}
   if(mv&&inOn&&Math.abs(inAng)>=FLY.cone&&!lockAx)/* CAM-P0g: flying too */{backT+=STEP;if(backT>=BACK)lockReq=true;}else if(!lockAx)backT=0;
   turnW=angWrap(h-h0)/STEP;const lt=Math.max(-RIDE.leadMax,Math.min(RIDE.leadMax,turnW*RIDE.lead))*rk;lead=f.reduced?0:lead+(lt-lead)*(1-Math.exp(-RIDE.leadRate*STEP));}
  else if(mv&&inOn&&inAng!==0&&Math.abs(inAng)<(flyOn?FLY.cone:STICK.cone)){h=turnStep(h,angWrap(h-inAng),STEP,flyOn?FLY.turn:TURN);resetH=false;}
  if(!low){lead=0;turnW=0;}
  if(look!==0&&!orbitHeld){look*=f.reduced?0:Math.exp(-ORBIT.back*STEP);if(Math.abs(look)<1e-3)look=0;}/* a look-around while flying eases back */
  if(resetH){h=turnStep(h,lastFace,STEP,TURN);if(Math.abs(angWrap(lastFace-h))<2e-3){h=lastFace;resetH=false;}}
  flyK=flyOn?Math.min(1,flyK+STEP/FLY.ease):Math.max(0,flyK-STEP/FLY.ease);
  raisePrev=raise;raise+=(raiseTo-raise)*(f.reduced?1:1-Math.exp(-RAISE.rate*STEP));if(Math.abs(raiseTo-raise)<1e-4)raise=raiseTo;
  if(Math.hypot(tvx,tvz)>SIDE_TURN.min){const want=angWrap(Math.atan2(tvx,tvz)+side*Math.PI/2);sideH=f.reduced?want:turnStep(sideH,want,STEP,SIDE_TURN);}
  arm=Math.min(1,arm+ARM.out*STEP/8);
  if(!orbitHeld&&orbit!==0&&orbitReset){orbit=angWrap(orbit);orbit*=f.reduced?0:Math.exp(-ORBIT.back*STEP);if(Math.abs(orbit)<1e-3){orbit=0;orbitReset=false;}}
 }
 function lerpHeading(a:number,b:number,t:number){return angWrap(a+angWrap(b-a)*t);}
 function live(id:ViewId,al:number,o:Pose){env.fly=smoother(flyK);env.spd=Math.hypot(tvx,tvz);return viewPose(id,env,(id==='side'?lerpHeading(sideHPrev,sideH,al):lerpHeading(hPrev,h,al))+(id==='behind'||id==='eye'?look+lead:0),o);}
 function setLens(cam:Cam,fov:number,far:number){
  lens.mine=true;
  if(cam.fov!==fov||cam.far!==far){cam.fov=fov;cam.far=far;cam.updateProjectionMatrix();}lens.fov=fov;lens.far=far;
 }
 function handBackLens(cam:Cam){lens.mine=false;/* also after another owner put back the lens it saw from the view (a seat that sat down mid-view): SIT-RESTORE *//* CAM-P0e: per property: the train saves the view's fov at boarding (its claim arrives up to 0.2 s after its first frame) and puts it back
  at Get off while the far is already the island's: the joint test never matched -> 'override' held for good (fov 66 at Original's pose) */
  const f=cam.fov===lens.fov&&cam.fov!==lens.fov0,r=cam.far===lens.far&&cam.far!==lens.far0;if(f||r){if(f)cam.fov=lens.fov0;if(r)cam.far=lens.far0;cam.updateProjectionMatrix();}}
 const api={
  get view(){return chosen;},
  get target(){return target;},
  get writing(){return writing;},
  get forced(){return chosen!=='classic'&&(held||claimed());},
  owners(){return [...claims,...frameClaims,...(detected?['override']:[])];},
  subscribe(f:()=>void){listeners.add(f);return()=>{listeners.delete(f);};},
  setView(id:ViewId,instant=false){if(id===chosen)return;chosen=id;resetH=false;raiseTo=0;if(inited&&Math.hypot(tvx,tvz)<TURN.min){h=hPrev=lastFace;}if(!held&&!claimed()){if(!writing&&id!=='classic'){/* from settled Classic */viewPose('classic',env,h,D);}
    startBlend(id,instant?1e-6:SWITCH_S);if(id==='side'&&inited)pickSide(Math.atan2(tvx,tvz));}emit();},
  claim(owner:string){if(!claims.has(owner)){claims.add(owner);emit();}},
  release(owner:string){if(claims.delete(owner))emit();},
  /** The stick axes with the hold rule: a held stick keeps the meaning it had until it is let go. Classic = AX0 itself. */

  get ax(){return lastAx;},
  /** The pushed direction this frame (screen axes: x right, y down; keys or the thumb stick). Re-takes the camera's axes only on an
   *  input change (STICK). Returns the axes Town's heading sites use. */
  stickInput(sx:number,sy:number){const m=Math.hypot(sx,sy);inOn=m>=STICK.dead;inAng=inOn?Math.atan2(sx,-sy):0;if(Math.abs(inAng)<STICK.straight)inAng=0;
   if(!writing){lockAx=null;lastAx=AX0;return lastAx;}
   if(!inOn||!(target==='behind'||target==='eye')){lockAx=null;lockReq=false;backT=0;}else if(lockReq&&!lockAx)lockAx={c:desired.c,s:desired.s};if(lockAx)return lastAx=lockAx;
   outAx.c=desired.c;outAx.s=desired.s;return lastAx=outAx;},
  /** Desktop right-drag: dx px this move (0 + held=false on release). */
  /** A drag on the view: rad this move (0 + held=false on release). Original / Close turn round the walker (held); Behind you / Eye
   *  level turn the view's own heading (CAM-P0c: no ease back: the stick then walks where you look). */
  orbitBy(rad:number,held:boolean){orbitHeld=held;if(!rad)return;if((target==='behind'||target==='eye')&&flyOn){look=angWrap(look-rad);return;}if(target==='behind'||target==='eye'){h=angWrap(h-rad);hPrev=angWrap(hPrev-rad);resetH=false;return;}
   if(target==='side'){sideH=angWrap(sideH-rad);sideHPrev=angWrap(sideHPrev-rad);return;}orbitReset=false;orbit=angWrap(orbit-rad);},
  /** Back to the view's own angle (double-click / double-tap, or 'Reset angle' in the list): eased. */
  resetOrbit(){if(target==='behind'||target==='eye')resetH=true;else if(orbit!==0)orbitReset=true;},
  get orbit(){return orbit;},
  /** turned away from the view's own angle (the list's "Reset angle") */
  get turned(){return orbit!==0||(target==='behind'||target==='eye')&&Math.abs(angWrap(h-lastFace))>.15;},
  /** the drawn camera's horizontal heading (forward = (sin, cos)): the mini-map's view cone */
  get yaw(){return yaw;},
  get raise(){return raise;},
  get resamples(){return resamples;},
  /** Town, before its follow ease: put Town's own follow pose back if the view moved the camera last frame. */
  pre(cam:Cam){if(writing)cam.position.set(F.x,F.y,F.z);},
  /** Town, right after the follow camera's lookAt. */
  post(cam:Cam,f:Frame){
   F.x=cam.position.x;F.y=cam.position.y;F.z=cam.position.z;
   env.px=f.px;env.py=f.py;env.pz=f.pz;env.fx=F.x;env.fy=F.y;env.fz=F.z;env.aspect=cam.aspect;env.phone=!!f.phone;env.lowFar=f.lowFar??LOW_FAR.desktop;env.cap=f.cap;env.camFar=f.camFar;env.lift=f.lift??0;env.alt=f.alt??0;env.peek=f.peek??0;env.orbit=orbit;near=99;
   if(!lens.mine&&!detected&&!claimed()){lens.fov0=cam.fov;lens.far0=cam.far;}env.fov0=lens.fov0;env.far0=lens.far0;
   lastFace=f.face;if(!inited){inited=true;headingInit(f.face);}
   const was=frameClaims.size;frameClaims.clear();for(let i=1;i<CLAIM_BITS.length;i++)if(f.bits&1<<i)frameClaims.add(CLAIM_BITS[i]);/* bit 0 (flying) is no claim since CAM-P0c: every view flies (step: flyK) */
   flyOn=!!(f.bits&1);
   const c=claimed(),hard=detected||claims.size>0||[...frameClaims].some(k=>!SOFT.has(k));
   if(c){releaseT=0;
    if(!held){held=true;heldHard=hard;if(writing&&!hard){startBlend('classic',SOFT_S);}else{target='classic';u=uPrev=1;}if(was===0||hard)emit();}
    else if(hard&&!heldHard){heldHard=true;target='classic';u=uPrev=1;}
   }else if(held){releaseT+=f.dt;if(releaseT>=RELEASE_HOLD_S){held=false;heldHard=false;if(chosen!=='classic'){viewPose('classic',env,h,D);headingInit(f.face);if(chosen==='side')pickSide(f.face);startBlend(chosen,RETURN_S);}emit();}}
   if(f.dt>0){const fd=Math.min(f.dt,.25),a0=acc;acc+=fd;let n=0;while(acc>=STEP){acc-=STEP;n++;step(f,Math.min(1,(n*STEP-a0)/fd));}pvx=f.vx;pvz=f.vz;}
   const al=acc/STEP;
   const settledClassic=target==='classic'&&u>=1&&orbit===0;
   if(settledClassic||heldHard){if(writing){writing=false;}yaw=Math.atan2(-16,-33);raise=raisePrev=raiseTo=0;handBackLens(cam);return;}
   // the pose: frozen snapshot -> live target, smootherstep on the fixed clock
   live(target,al,B);
   const ue=smoother(uPrev+(u-uPrev)*al);
   if(fromSnap&&ue<1){D.x=env.px+snap.dx+(B.x-env.px-snap.dx)*ue;D.y=env.py+snap.dy+(B.y-env.py-snap.dy)*ue;D.z=env.pz+snap.dz+(B.z-env.pz-snap.dz)*ue;
    D.lx=env.px+snap.lx+(B.lx-env.px-snap.lx)*ue;D.ly=env.py+snap.ly+(B.ly-env.py-snap.ly)*ue;D.lz=env.pz+snap.lz+(B.lz-env.pz-snap.lz)*ue;D.fov=snap.fov+(B.fov-snap.fov)*ue;D.far=snap.far+(B.far-snap.far)*ue;}
   else{D.x=B.x;D.y=B.y;D.z=B.z;D.lx=B.lx;D.ly=B.ly;D.lz=B.lz;D.fov=B.fov;D.far=B.far;}
   // the spring arm: pull in at once, let out slowly (fixed clock)
   const ctx=ctxOf(),low=target==='behind'||target==='eye'||target==='side',high=!low&&(target==='close'||orbit!==0);
   if(ctx&&low){const free=armFree(env.px,env.py,env.pz,D,ctx);if(free<arm)arm=armPrev=free;const k=Math.min(armPrev+(arm-armPrev)*al,free);
    if(k<1){const ax=env.px,ay=env.py+ARM.pivot,az=env.pz;D.x=ax+(D.x-ax)*k;D.y=ay+(D.y-ay)*k;D.z=az+(D.z-az)*k;}
    if(ctx.ground){const g=ctx.ground(D.x,D.z)+ARM.ground;if(D.y<g)D.y=g;}}
   else arm=armPrev=1;
   /* CAM-P0c: Close / a turned Original: a building between the lens and the walker for RAISE.hold s raises the camera (steps), back down
      after RAISE.down s clear. Only the walls grid (buildings, station houses, the lighthouse): trees and awnings are seen through, as today. */
   if(ctx&&high&&ctx.walls){const tall={walls:ctx.walls},free=(r:number)=>armFree(env.px,env.py,env.pz,raisePose(D,env.px,env.py,env.pz,r,E),tall)>=1,n=RAISE.steps,at=Math.round(raiseTo*n);
    if(!free(raiseTo)){clearT=0;blockT+=f.dt;if(blockT>=RAISE.hold){blockT=0;let k=at+1;while(k<n&&!free(k/n))k++;raiseTo=Math.min(n,k)/n;}}
    else{blockT=0;if(at>0&&free((at-1)/n)){clearT+=f.dt;if(clearT>=RAISE.down){clearT=0;let k=0;while(k<at-1&&!free(k/n))k++;raiseTo=k/n;}}else clearT=0;}}
   else{raiseTo=0;blockT=clearT=0;}
   {const rr=raisePrev+(raise-raisePrev)*al;if(rr>1e-4)raisePose(D,env.px,env.py,env.pz,rr,D);}
   cam.position.set(D.x,D.y,D.z);cam.lookAt(D.lx,D.ly,D.lz);setLens(cam,D.fov,D.far);writing=true;near=Math.hypot(D.x-env.px,D.y-env.py-ARM.pivot,D.z-env.pz);
   W.x=D.x;W.y=D.y;W.z=D.z;W.qx=cam.quaternion.x;W.qy=cam.quaternion.y;W.qz=cam.quaternion.z;W.qw=cam.quaternion.w;
   {const fx=D.lx-D.x,fz=D.lz-D.z,l=Math.hypot(fx,fz);if(l>1e-6){yaw=Math.atan2(fx,fz);
    if(target==='classic'){const a=Math.atan2(AX0.s,AX0.c)+orbit;desired.s=Math.sin(a);desired.c=Math.cos(a);}/* Original: today's Up (5.1 deg off screen-up), turned with the view */
    else{const a=Math.atan2(fx,fz)-(target==='behind'||target==='eye'?lead:0);desired.s=-Math.sin(a);desired.c=-Math.cos(a);}}}/* CAM-P0f: the ride's look into the turn is not a steer *//* CAM-P0c: Close too = Up is exactly straight up the screen (was today's 5.1 deg offset) */
  },
  /** Town, after the override chain: anyone else moved the camera or its lens -> they own it (claim 'override') until they stop. */
  end(cam:Cam){
   let moved:boolean;
   if(writing){const q=cam.quaternion;moved=Math.abs(cam.position.x-W.x)+Math.abs(cam.position.y-W.y)+Math.abs(cam.position.z-W.z)>1e-3||Math.abs(q.x*W.qx+q.y*W.qy+q.z*W.qz+q.w*W.qw)<1-1e-7||cam.fov!==lens.fov||cam.far!==lens.far;}
   else moved=chosen!=='classic'&&(Math.abs(cam.position.x-F.x)+Math.abs(cam.position.y-F.y)+Math.abs(cam.position.z-F.z)>1e-3||cam.fov!==lens.fov0||cam.far!==lens.far0);
   if(moved!==detected){detected=moved;if(moved){held=true;heldHard=true;}emit();}
  },
  /** Distance (m) from the walker's head to the camera this frame (99 = the view is not writing). */
  get near(){return near;},
  /** For scripts and tests. */
  debug(){return {view:chosen,target,u,writing,held,owners:api.owners(),arm,h,side,fov:lens.fov,far:lens.far,lead,turnW,locked:!!lockAx};},
 };
 return api;
}
export type Director=ReturnType<typeof createDirector>;

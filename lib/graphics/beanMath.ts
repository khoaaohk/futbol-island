/** Bean motion maths, phase 1 (Nov 26 2026). Closed-form physical models for the bean's body: every function is a formula, every
 *  constant is a measured rig dimension or ONE style gain (the bean exaggerates: tune the gain, not the model). Presentation only:
 *  these read the root's motion and write pose terms; the root, the ball, contact timing and the network never change.
 *  `?math=0` (or setBeanMath(false)) restores the previous heuristics exactly. No allocation: state lives in one Float64Array per rig.
 *  Spec: .claude/worktrees/_recovery-nov20/bean-motion-audit-2/AUDIT2.md section 6. */

let mathOn=!(typeof location!=='undefined'&&typeof URLSearchParams!=='undefined'&&new URLSearchParams(location.search).get('math')==='0');
/** Dev switch (also `?math=0`): false restores the motion before phase 1, to compare. */
export function setBeanMath(on:boolean){mathOn=on;}
export const beanMathOn=()=>mathOn;

/** The rig at rest, scale 1 (measured with bean-motion-audit-2/tmp/dims.cjs). Lengths in metres. */
export const BEAN_BODY={
 g:9.81,
 leg:.884,        // L: hip height = thigh .43 + shin .40 + ankle .075 (rounded as measured)
 hipHalf:.108,    // half the distance between the hip joints
 com:1.14,        // h: centre of mass height (egg 82 % at 1.25 m, legs 12 % at .45 m, arms 6 % at 1.0 m, by volume)
} as const;
const B=BEAN_BODY;
/** sqrt(h / g) = .341 s: the time constant of the bean as an inverted pendulum (how fast it can fall or catch itself). */
export const PENDULUM_TIME=Math.sqrt(B.com/B.g);
/** sqrt(g L) = 2.94 m/s: the speed at which the Froude number is 1. */
export const FROUDE_SPEED=Math.sqrt(B.g*B.leg);
/** Froude number at the walk-run transition (Alexander): the leg can no longer vault as a pendulum. 2.08 m/s adult, 1.79 m/s kid. */
export const FROUDE_RUN=.5;
/** Relative stride (stride / leg length) of dynamically similar walkers and runners: lambda = 2.3 Fr^0.3 (Alexander & Jayes 1983). */
export const relativeStride=(fr:number)=>2.3*Math.pow(fr,.3);
/** One step at the walk-run transition, .826 m: the furthest a boot is placed without running. Half of it is the furthest the
 *  support point sits from under the hips in a walk, which is what the legs can give before the body has to lean. */
export const TRANSITION_STEP=.5*relativeStride(FROUDE_RUN)*B.leg;

/** Style gains and limits. Everything else in this file is physics or a rig measurement. */
export const BEAN_MATH={
 // --- 6.1 lean and bank from the filtered acceleration
 accelTau:.05,       // s, each of the two exact first-order lags (velocity, then acceleration): ~.1 s in all, the same at any frame rate
 traction:1,         // boot-on-grass friction: the body never shows more than traction x g of acceleration
 kDrive:2.15,        // style gain on the forward lean of an acceleration (physics x this)
 kBrake:.65,         // style gain on the backward lean of a deceleration (the bean sits back, it does not fall back)
 kBank:.42,          // style gain on the bank into a curve
 maxDrive:.62,       // rad, soft limit forward (~35 degrees; tanh, never a hard clamp)
 maxBrake:.31,       // rad, soft limit back (~18 degrees)
 maxBank:.38,        // rad, soft limit of the bank (~22 degrees; the 90 degree cut keeps its signed-off shape)
 leanRate:30,        // 1/s, critically damped hand-over of the lean to and from a kick or a touch (the rate the drive lean had)
 leanFrom:.85,       // m/s of speed change under way (against the last pendulum time) before the body leans at all: about what
 leanFull:1.15,      //   one push of the legs delivers (3.55 m/s2 x .25 s); the full lean by this much. Scales with sqrt(size)
 supportSoft:.25,    // softness of the support dead zone (share of the support acceleration)
 comShift:0,         // OFF (was .6): share of a lean's centre-of-mass travel the pelvis takes back. At .6 a planted boot jumped 7.6 cm on a
                     //   standing start (tests/player-seams.cjs): the leg solve must re-target first. Left for phase 2
 // --- 6.2 gait from the Froude number
 strideSprint:.85,   // style gain on the stride at a full sprint (short legs: 1.45 m steps instead of 1.70)
 strideMin:.9,       // stride floor, in leg lengths (the law goes to zero stride at zero speed; a shuffle still takes real steps)
 stanceDrop:.025,    // m, the most the hips sit lower so the stance leg can reach the stride the law asks for
 dutyWalk:.62,       // duty factor at rest
 dutySlope:.22,      // duty factor lost per unit of v / sqrt(g L)
 dutyMin:.26,
 bobGain:2.5,        // style gain: shown rise = this x the ballistic rise of the flight phase
 bobStance:.012,     // m of stance compression at a jog, + bobStanceRun at a sprint
 bobStanceRun:.02,
 bobVault:.5,        // share of the stiff-leg vault a walk shows (the knee gives)
 // --- sprint silhouette at the island camera (audit P1-2): a lower, more driven shape than the jog
 sprintLean:.06,     // rad of extra steady lean at a full sprint (the sprint's own lean: .12 -> .18)
 sprintArms:.25,     // share of extra arm swing at a full sprint
 // --- 6.2 capture point
 stopFloor:.25,      // steps: a stop that needs less than this is free (no brace at all)
 stopFull:1.5,       // steps: a stop that needs this many is a full brace
 settleSquash:1.2,   // squash-spring impulse as the closing step of a stop lands (~3 % of height, one soft rebound)
 closeGap:.2,        // m, the feet count as closed when they are this near fore-aft
 closeTime:.18,      // s, the closing step
 // --- 6.5 followers
 headOmega:14,       // rad/s, look-at follower
 headZeta:.85,
 // --- 6.7 inertialized switches
 blendTime:.22,      // s, a pose-source switch fades its offset over this
 headSlew:8,         // rad/s: authored poses turn the head slower than this (460 degrees a second); from here to headSlewFull a
 headSlewFull:14,    //   change counts more and more as a switch of pose source (a step), and above it entirely
 headRate:21.5,      // 1/s, critically damped decay of an absorbed head step (5 % left after blendTime)
} as const;
const M=BEAN_MATH;

/** State layout of the per-rig buffer. */
export const MS={vx:0,vz:1,ax:2,az:3,pitch:4,roll:5,peak:6,stop:7,headYaw:8,headYawV:9,headPitch:10,headPitchV:11,
 closeT:12,closeLeg:13,closeFrom:14,restT:15,head:16,sx:25,sz:26,px:27,pz:28,lean:30,skill:32,drop:34,
 // call slots: doubles cross a function boundary through the buffer (a double argument or return is a heap allocation in V8)
 dt:35,inx:36,inz:37,yaw:38,scale:39,a0:40,a1:41,a2:42,a3:43,a4:44,a5:45,a6:46,air:47,size:48} as const;

const smooth=(v:number)=>{const t=v<0?0:v>1?1:v;return t*t*(3-2*t);};
/** Soft limit: theta_max tanh(theta / theta_max). Slope 1 at zero, never passes the limit, no kink. */
export const softLimit=(v:number,max:number)=>max*Math.tanh(v/max);
/** Smooth dead zone on a normalised magnitude m (1 = the support limit): 0 at rest, m - 1 far above it. */
export const supportDeadZone=(m:number)=>{const e=M.supportSoft,d=m-1;return .5*(d+Math.sqrt(d*d+e*e))-.5*(Math.sqrt(1+e*e)-1);};
/** Acceleration the legs alone can supply with the support point `reach` from under the centre of mass: a = g reach / h. */
export const supportAccel=(reach:number)=>B.g*reach/B.com;
const SUPPORT_FWD=supportAccel(.5*TRANSITION_STEP),SUPPORT_SIDE=supportAccel(B.hipHalf);

/** 6.1 Dynamics-consistent lean and bank. One filtered acceleration vector from the root's own velocity:
 *    a_raw = (v - v_prev) / dt                                           (2D: contains the centripetal term v x yawRate)
 *    a_raw <- a_raw / (1 + (|a_raw| / (mu g))^4)^(1/4)                   (traction: a boot cannot push harder than friction,
 *                                                                          so a cut in the input, a one-frame speed step, carries no lean)
 *    a_1 += (a_raw - a_1)(1 - e^(-dt/tau));  a_f += (a_1 - a_f)(1 - e^(-dt/tau))
 *  Two exact first-order lags: a steady acceleration reads the same at 20, 30 and 60 fps, and the pose never steps.
 *  In the body frame, the legs supply up to g reach / h without a lean (reach = half a transition step fore-aft, the hip
 *  half-width sideways); the rest tilts the body along apparent gravity:
 *    pitch = k_p atan2(a_fwd', g),  roll = k_r atan2(a_side', g),  then theta_max tanh(theta / theta_max).
 *  The fore-aft lean is also sized by the speed change under way, dv = (v - v_avg) . forward, v_avg = v through a lag of one
 *  pendulum time: a tap to walking pace (dv ~ 1 m/s) is a push of the legs, a start to a run is a fall into the lean.
 *  Also holds the peak speed of the last pendulum time (state `peak`), which sizes a stop (stopDemand below).
 *  `live` false feeds zero acceleration, so the lean eases out instead of freezing. */
export function stepLeanBank(S:Float64Array,live:boolean,reset:boolean){
 const vx=S[MS.inx],vz=S[MS.inz],dt=S[MS.dt],yaw=S[MS.yaw],scale=S[MS.scale]; // inputs: root velocity (world m/s), frame time, rig yaw, world scale
 if(reset){S[MS.sx]=S[MS.px]=vx;S[MS.sz]=S[MS.pz]=vz;S[MS.vx]=S[MS.vz]=S[MS.ax]=S[MS.az]=S[MS.pitch]=S[MS.roll]=0;S[MS.peak]=Math.hypot(vx,vz);return;}
 if(dt<=0)return;
 const k=1-Math.exp(-dt/M.accelTau),top=M.traction*B.g;
 let ax=live?(vx-S[MS.px])/dt:0,az=live?(vz-S[MS.pz])/dt:0;S[MS.px]=vx;S[MS.pz]=vz;
 const a0=Math.hypot(ax,az);
 if(a0>1e-6){const q=a0/top,f=1/Math.sqrt(Math.sqrt(1+q*q*q*q));ax*=f;az*=f;}
 S[MS.vx]+=(ax-S[MS.vx])*k;S[MS.vz]+=(az-S[MS.vz])*k; // a_1 (slots vx, vz)
 S[MS.ax]+=(S[MS.vx]-S[MS.ax])*k;S[MS.az]+=(S[MS.vz]-S[MS.az])*k;
 const ks=1-Math.exp(-dt/PENDULUM_TIME);S[MS.sx]+=(vx-S[MS.sx])*ks;S[MS.sz]+=(vz-S[MS.sz])*ks;
 const s=Math.sin(yaw),c=Math.cos(yaw),fwd=S[MS.ax]*s+S[MS.az]*c,side=S[MS.ax]*c-S[MS.az]*s;
 const m=Math.hypot(fwd/SUPPORT_FWD,side/SUPPORT_SIDE),f=m>1e-6?supportDeadZone(m)/m:0;
 const dv=Math.abs((vx-S[MS.sx])*s+(vz-S[MS.sz])*c)/Math.sqrt(scale),gate=smooth((dv-M.leanFrom)/(M.leanFull-M.leanFrom));
 const p=Math.atan2(fwd*f,B.g)*gate,r=Math.atan2(side*f,B.g);
 S[MS.pitch]=p>=0?softLimit(M.kDrive*p,M.maxDrive):softLimit(M.kBrake*p,M.maxBrake);
 S[MS.roll]=softLimit(M.kBank*r,M.maxBank);
 const v=Math.hypot(vx,vz);
 S[MS.peak]=Math.max(v,S[MS.peak]*Math.exp(-dt/PENDULUM_TIME));
}

/** 6.2 Capture point: xi = x + v sqrt(h / g) is where a foot must land for the body to come to rest.
 *  `scale` is world metres per rig metre (a kid's pendulum is shorter, so the same speed is a bigger stop). */
export const captureOffset=(v:number,scale:number)=>v*Math.sqrt(B.com*scale/B.g);
/** How big a stop is, 0 to 1: the capture offset of the speed being lost, counted in steps. Under `stopFloor` steps the next
 *  normal step catches the body (a walk); `stopFull` steps and more is a full brace. Replaces "any brake is a full brake". */
export function stopDemand(S:Float64Array,scale:number,legs:number){
 const steps=captureOffset(S[MS.peak],scale)/(TRANSITION_STEP*scale*legs);
 return smooth((steps-M.stopFloor)/(M.stopFull-M.stopFloor));
}
/** Pelvis shift (m, backwards for a forward lean) that keeps the centre of mass over the feet: a lean of theta about the hips
 *  carries the centre of mass (h - L) sin(theta) forward; the pelvis takes `comShift` of it back. */
export const comShift=(lean:number)=>M.comShift*(B.com-B.leg)*Math.sin(lean);

/** 6.2 Froude-scaled gait. `v` world m/s, `leg` world leg length (rig leg x profile legs x world scale). */
export const froude=(v:number,leg:number)=>v*v/(B.g*leg);
/** Stride (two steps), world metres: lambda L k_s, lambda = 2.3 Fr^0.3; k_s falls from 1 at the transition to `strideSprint`
 *  at v / sqrt(g L) = 2.35 (the adult's 6.9 m/s); floor of `strideMin` leg lengths. */
export function froudeStride(v:number,leg:number){
 const u=v/Math.sqrt(B.g*leg),ks=1-(1-M.strideSprint)*smooth((u-Math.SQRT1_2)/(2.35-Math.SQRT1_2));
 return Math.max(M.strideMin,relativeStride(u*u)*ks)*leg;
}
/** Duty factor (share of the stride a boot is down): beta = clamp(.62 - .22 v / sqrt(g L), .26, .62). Under .5 there is flight. */
export const froudeDuty=(v:number,leg:number)=>Math.min(M.dutyWalk,Math.max(M.dutyMin,M.dutyWalk-M.dutySlope*v/Math.sqrt(B.g*leg)));
/** Flight time per step, s: t_f = (1 - 2 beta) T_step, T_step = stride / (2 v). */
export const flightTime=(v:number,stride:number,duty:number)=>v>.01?Math.max(0,1-2*duty)*stride/(2*v):0;
/** Bob AMPLITUDE (half the peak-to-peak travel of the hips), rig metres. Run: the ballistic rise of the flight, g t_f^2 / 8,
 *  times the style gain, plus the stance compression. Walk: the stiff-leg vault L (1 - cos(asin(step / 2L))) times `bobVault`.
 *  `run` 0 to 1 blends them (the caller's walk-run blend); `scale` is world metres per rig metre. */
export function froudeBob(v:number,stride:number,duty:number,leg:number,run:number,sprint:number,scale:number){
 const tf=flightTime(v,stride,duty),rise=B.g*tf*tf/8/scale,half=Math.min(.95,stride/(4*leg));
 const vault=M.bobVault*B.leg*(1-Math.sqrt(1-half*half));
 return .5*(vault*(1-run)+(M.bobGain*rise+M.bobStance+M.bobStanceRun*sprint)*run);
}

/** 6.5 Second-order follower, one exact step of x'' + 2 zeta omega x' + omega^2 x = omega^2 target (zeta < 1):
 *    y = x - target, wd = omega sqrt(1 - zeta^2), e = e^(-zeta omega dt)
 *    y' = e (y cos(wd dt) + (v + zeta omega y) / wd sin(wd dt))
 *    v' = e (v cos(wd dt) - (zeta omega v + omega^2 y) / wd sin(wd dt))
 *  Exact for a target held over the step, so 20, 30 and 60 fps trace the same curve. State: S[i] value, S[i+1] velocity. */
export function follow2(S:Float64Array,i:number,target:number,dt:number,omega:number,zeta:number,reset:boolean){
 if(reset){S[i]=target;S[i+1]=0;return target;}
 if(dt<=0)return S[i];
 const wd=omega*Math.sqrt(1-zeta*zeta),e=Math.exp(-zeta*omega*dt),c=Math.cos(wd*dt),s=Math.sin(wd*dt),y=S[i]-target,v=S[i+1];
 S[i]=target+e*(y*c+(v+zeta*omega*y)/wd*s);
 S[i+1]=e*(v*c-(zeta*omega*v+omega*omega*y)/wd*s);
 return S[i];
}

/** 6.7 Inertialization weight: the quintic that takes an offset from 1 to 0 with zero velocity and acceleration at both ends,
 *  w(u) = 1 - 10 u^3 + 15 u^4 - 6 u^5, u = t / blendTime. */
export const inertialWeight=(u:number)=>u<=0?1:u>=1?0:1-u*u*u*(10-15*u+6*u*u);
/** Minimum-jerk reach, s(u) = 10 u^3 - 15 u^4 + 6 u^5, and its swing arc 64 u^3 (1 - u)^3 (peak 1 at the middle). */
export const minJerk=(u:number)=>u<=0?0:u>=1?1:u*u*u*(10-15*u+6*u*u);
export const swingArc=(u:number)=>u<=0||u>=1?0:64*u*u*u*(1-u)*(1-u)*(1-u);

/** 6.5 Keyframes [t0,v0,t1,v1,...] as a monotone cubic Hermite spline (Catmull-Rom tangents with the Fritsch-Carlson limit):
 *    m_i = (p_(i+1) - p_(i-1)) / (t_(i+1) - t_(i-1));  m_i = 0 at a local extremum or a flat side (a held pose stays held);
 *    |m_i| <= 3 min(|slope_left|, |slope_right|)       (no overshoot past a key: contact poses stay exact)
 *  Values AT the keys are unchanged, velocity is continuous through them. Ends hold. `stops` lists key times that must be
 *  reached at rest whatever their neighbours (an explicit HOLD: a sole on the ball, a plant). */
export function splineKeys(p:number,k:readonly number[],stops?:readonly number[]){
 const n=k.length;
 if(p<=k[0])return k[1];
 if(p>=k[n-2])return k[n-1];
 let i=2;while(p>k[i])i+=2;
 const t0=k[i-2],v0=k[i-1],t1=k[i],v1=k[i+1],h=t1-t0;
 if(!(h>0))return v1;
 const d=(v1-v0)/h;
 let m0=0,m1=0;
 if(i>=4){const dl=(v0-k[i-3])/((t0-k[i-4])||1);if(dl*d>0){m0=(v1-k[i-3])/(t1-k[i-4]);const lim=3*Math.min(Math.abs(dl),Math.abs(d));if(Math.abs(m0)>lim)m0=m0<0?-lim:lim;}}
 if(i+2<n){const dr=(k[i+3]-v1)/((k[i+2]-t1)||1);if(dr*d>0){m1=(k[i+3]-v0)/(k[i+2]-t0);const lim=3*Math.min(Math.abs(dr),Math.abs(d));if(Math.abs(m1)>lim)m1=m1<0?-lim:lim;}}
 if(stops)for(let j=0;j<stops.length;j++){if(Math.abs(stops[j]-t0)<1e-6)m0=0;if(Math.abs(stops[j]-t1)<1e-6)m1=0;}
 const u=(p-t0)/h,u2=u*u,u3=u2*u;
 return (2*u3-3*u2+1)*v0+(u3-2*u2+u)*h*m0+(-2*u3+3*u2)*v1+(u3-u2)*h*m1;
}

/** 6.7 for the head, whose pose sources start on their own frames (skill, reaction and look layers): a change faster than
 *  `headSlew` rad/s is (by `headSlewFull`, wholly) a step, not motion, and so is any change on a frame the caller flags (`event`:
 *  a layer began or ended). The step goes into an offset that decays as an exact critically damped response,
 *  x(t) = (x0 + (v0 + r x0) t) e^(-r t); the new pose leads from the first frame, only the jump is spread.
 *  State per axis at S[MS.head + 3 axis]: last raw value, offset, offset velocity. Reads and writes the Euler in place. */
export function absorbHeadSteps(S:Float64Array,e:{x:number;y:number;z:number;set(x:number,y:number,z:number):unknown},reset:boolean,event:boolean){
 const dt=S[MS.dt],lo=M.headSlew,hi=M.headSlewFull,rate=M.headRate,decay=Math.exp(-rate*dt);
 for(let c=0;c<3;c++){
  const i=MS.head+c*3,value=c===0?e.x:c===1?e.y:e.z;
  if(reset||dt<=0){if(reset)S[i+1]=S[i+2]=0;S[i]=value;S[MS.a0+c]=value+S[i+1];continue;}
  const d=value-S[i];S[i]=value;
  const f=event?1:smooth((Math.abs(d)/dt-lo)/(hi-lo));
  if(f>0)S[i+1]-=d*f;
  const x=S[i+1],v=S[i+2];
  if(x!==0||v!==0){const imp=v+rate*x;S[i+1]=(x+imp*dt)*decay;S[i+2]=(v-rate*imp*dt)*decay;if(Math.abs(S[i+1])<1e-5&&Math.abs(S[i+2])<1e-4)S[i+1]=S[i+2]=0;}
  S[MS.a0+c]=value+S[i+1];
 }
 if(S[MS.a0]!==e.x||S[MS.a1]!==e.y||S[MS.a2]!==e.z)e.set(S[MS.a0],S[MS.a1],S[MS.a2]);
}

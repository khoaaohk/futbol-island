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
 accelTau:.05,       // s, each of the two equal first-order lags on the acceleration (the bank): ~.1 s in all, the same at any frame rate
 leanTau:.04,        // s, the same two lags for the fore-aft lean (its input is already weighed by intent, so it can be quicker)
 traction:1,         // boot-on-grass friction: the body never shows more than traction x g of acceleration
 kDrive:2.15,        // style gain on the forward lean of an acceleration (physics x this)
 kBrake:.65,         // style gain on the backward lean of a deceleration (the bean sits back, it does not fall back)
 kBank:.42,          // style gain on the bank into a curve
 maxDrive:.62,       // rad, soft limit forward (~35 degrees; tanh, never a hard clamp)
 maxBrake:.31,       // rad, soft limit back (~18 degrees)
 maxBank:.38,        // rad, soft limit of the bank (~22 degrees; the 90 degree cut keeps its signed-off shape)
 leanRate:30,        // 1/s, critically damped hand-over of the lean to and from a kick or a touch (the rate the drive lean had)
 intentRate:9,       // 1/s, k of the first-order law the controllers follow to a set speed (lib/town/simulation.ts: 9 to start)
 leanFrom:1.45,      // m/s of INTENDED speed change before a snap of the stick leans the body at all: just over walking pace (1.4),
 leanFull:2.05,      //   which the legs push; the full lean by the walk-run transition speed (2.08 m/s). Scales with sqrt(size)
 supportSoft:.1,     // softness of the support dead zone (share of the support acceleration)
 // --- 6.2 gait from the Froude number
 strideSprint:.85,   // style gain on the stride at a full sprint (short legs: 1.45 m steps instead of 1.70)
 strideMin:.9,       // stride floor, in leg lengths (the law goes to zero stride at zero speed; a shuffle still takes real steps)
 stanceDrop:.045,    // m, the most the hips sit lower so the stance leg can reach the stride the law asks for
 dutyWalk:.62,       // duty factor at rest
 dutySlope:.22,      // duty factor lost per unit of v / sqrt(g L)
 dutyMin:.26,
 bobGain:2.5,        // style gain: shown rise = this x the ballistic rise of the flight phase
 bobStance:.012,     // m of stance compression at a jog, + bobStanceRun at a sprint
 bobStanceRun:.02,
 bobVault:.5,        // share of the stiff-leg vault a walk shows (the knee gives)
 // --- sprint silhouette at the island camera (audit P1-2): a lower, more driven shape than the jog
 sprintLean:.065,   // rad of extra steady lean at a full sprint. No more than this: "top speed runs tall" is a signed-off rule
                     //   (tests/bean-motion.cjs, under .27 rad in all). It gives way to the drive lean of a start (x (1 - pitch / maxDrive))
 sprintArms:.65,     // share of extra arm swing at a full sprint
 sprintWide:.16,     // rad the upper arms open sideways at a full sprint (a wider shape from the island camera, which looks down 33 degrees)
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
 closeT:12,closeLeg:13,closeFrom:14,restT:15,head:16,sx:25,sz:26,px:27,pz:28,pdt:29,lean:30,skill:32,drop:34,
 // call slots: doubles cross a function boundary through the buffer (a double argument or return is a heap allocation in V8)
 dt:35,inx:36,inz:37,yaw:38,scale:39,a0:40,a1:41,a2:42,a3:43,a4:44,a5:45,a6:46,air:47,
 // 6.1 lean: the intent-weighted acceleration through its two lags (lx, lz then l2x, l2z), last frame's intended velocity u (rx, rz); pdt = last frame's dt x lead
 lx:48,lz:49,l2x:50,l2z:51,rx:52,rz:53 /* last frame's u */,plant:54 /* the plant blend shown */,
 // 6.7: last frame's root (x, z, yaw, world scale), to know where a boot was in the world when a pose source switches
 wx:55,wz:56,wyaw:57,wscale:58,sprint:59 /* 0 at a jog to 1 at a full sprint, by speed */,size:60} as const;

const smooth=(v:number)=>{const t=v<0?0:v>1?1:v;return t*t*(3-2*t);};
/** Soft limit: theta_max tanh(theta / theta_max). Slope 1 at zero, never passes the limit, no kink. */
export const softLimit=(v:number,max:number)=>max*Math.tanh(v/max);
/** Smooth dead zone on a normalised magnitude m (1 = the support limit): 0 at rest, m - 1 far above it. */
export const supportDeadZone=(m:number)=>{const e=M.supportSoft,d=m-1;return .5*(d+Math.sqrt(d*d+e*e))-.5*(Math.sqrt(1+e*e)-1);};
/** Acceleration the legs alone can supply with the support point `reach` from under the centre of mass: a = g reach / h. */
export const supportAccel=(reach:number)=>B.g*reach/B.com;
const SUPPORT_FWD=supportAccel(.5*TRANSITION_STEP),SUPPORT_SIDE=supportAccel(B.hipHalf);

/** 6.1 Dynamics-consistent lean and bank. One acceleration vector from the root's own velocity, no measured lag on the onset:
 *    a_raw = (v - v_prev) / dt                                           (2D: contains the centripetal term v x yawRate)
 *    a = a_raw / (1 + (|a_raw| / (mu g))^4)^(1/4)                        (traction: a boot cannot push harder than friction)
 *  BANK: a through two equal first-order lags tau, stepped with the exact solution for an input held over the frame
 *    y1' = a + (y1 - a) e,   y2' = a + (y2 - a) e + (y1 - a) (dt / tau) e,   e = e^(-dt / tau)
 *  (the double pole's own closed form, not two chained single steps: 20, 30, 60 fps and a ragged dt trace one curve).
 *  LEAN: the fore-aft lean must not wait to see how long a push lasts (that was a quarter-second of lag on a sprint start),
 *  and must not answer a tap either. Two closed-form readings of the intent, both available on the first frame
 *  (v is distance / dt, the velocity the controller applied over the frame, so dv / dt is that frame's acceleration):
 *    u = v + (v - v_prev) / (e^(k dt) - 1)
 *      the speed a first-order approach to a set speed is heading for (rate k: the controllers' own law,
 *      v += (target - v)(1 - e^(-k dt)); exact for it at any dt: the commanded speed, read from two frames);
 *      w = |u - v_avg| is the speed change INTENDED, v_avg = v through a lag of one pendulum time (exact for a ramp).
 *      Under `leanFrom` (a change that stays inside a walk) the legs push it and the body stays up; by `leanFull` it is a fall
 *      into the lean: gate = smooth((w - leanFrom) / (leanFull - leanFrom)).
 *    keep = clamp((u - u_prev) . dv / (|dv|^2 (g(dt) - g(dt_prev) + dt_prev) / dt), 0, 1),  g(dt) = dt / (1 - e^(-k dt))
 *      the share of the acceleration that is SUSTAINED: while that law runs, u stands still (keep = 0: the push is dying away
 *      as fast as an approach to a set speed does); under a held acceleration u runs ahead by exactly the denominator
 *      (keep = 1: a ramp to a sprint), at any frame time, ragged or not.
 *    a_lean = a (keep + (1 - keep) gate), through the same exact double lag (tau = leanTau, a little quicker).
 *  A ramp to a sprint leans from its first frame; a tap to walking pace never does; a snap to a run does, at once.
 *  In the body frame the legs supply up to g reach / h without a lean (reach = half a transition step fore-aft, the hip
 *  half-width sideways); the rest tilts the body along apparent gravity:
 *    pitch = k_p atan2(a_fwd', g),  roll = k_r atan2(a_side', g),  then theta_max tanh(theta / theta_max).
 *  Also holds the peak speed of the last pendulum time (state `peak`), which sizes a stop (stopDemand below).
 *  `live` false feeds zero acceleration, so the lean eases out instead of freezing. */
export function stepLeanBank(S:Float64Array,live:boolean,reset:boolean){
 const vx=S[MS.inx],vz=S[MS.inz],dt=S[MS.dt],yaw=S[MS.yaw],scale=S[MS.scale]; // inputs: root velocity (world m/s), frame time, rig yaw, world scale
 if(reset){S[MS.sx]=S[MS.px]=vx;S[MS.sz]=S[MS.pz]=vz;S[MS.vx]=S[MS.vz]=S[MS.ax]=S[MS.az]=S[MS.lx]=S[MS.lz]=S[MS.l2x]=S[MS.l2z]=S[MS.pdt]=S[MS.pitch]=S[MS.roll]=0;S[MS.rx]=vx;S[MS.rz]=vz;S[MS.peak]=Math.sqrt(vx*vx+vz*vz);return;}
 if(dt<=0)return;
 const pvx=S[MS.px],pvz=S[MS.pz],dvx=live?vx-pvx:0,dvz=live?vz-pvz:0;S[MS.px]=vx;S[MS.pz]=vz;
 let ax=dvx/dt,az=dvz/dt;
 const a0=Math.sqrt(ax*ax+az*az);
 if(a0>1e-6){const q=a0/(M.traction*B.g),f=1/Math.sqrt(Math.sqrt(1+q*q*q*q));ax*=f;az*=f;}
 // intent: the speed the controller's law is heading for (u), and the share of this acceleration that is sustained (keep)
 const ek=Math.exp(-M.intentRate*dt),lead=ek/(1-ek),span=dt*(1+lead)-S[MS.pdt],d2=dvx*dvx+dvz*dvz;S[MS.pdt]=dt*lead;
 let ux=vx+dvx*lead,uz=vz+dvz*lead,keep=1;
 if(d2>1e-8){const drift=((ux-S[MS.rx])*dvx+(uz-S[MS.rz])*dvz)*dt/(d2*span);keep=drift<0?0:drift>1?1:drift;}
 S[MS.rx]=ux;S[MS.rz]=uz;
 if(ux*pvx+uz*pvz<0)ux=uz=0; // a stop heads for rest, not for a reversal
 // v_avg: one pendulum time behind, exact for a velocity that ramps across the frame
 const ep=Math.exp(-dt/PENDULUM_TIME),tx=(vx-pvx)/dt*PENDULUM_TIME,tz=(vz-pvz)/dt*PENDULUM_TIME;
 S[MS.sx]=vx-tx+(S[MS.sx]-pvx+tx)*ep;S[MS.sz]=vz-tz+(S[MS.sz]-pvz+tz)*ep;
 const wx=ux-S[MS.sx],wz=uz-S[MS.sz],gt=(Math.sqrt((wx*wx+wz*wz)/scale)-M.leanFrom)/(M.leanFull-M.leanFrom),gc=gt<0?0:gt>1?1:gt,share=keep+(1-keep)*gc*gc*(3-2*gc);
 // the exact double lag, for the bank (a) and for the lean (a x share)
 const x=dt/M.accelTau,e=Math.exp(-x),xe=x*e,gx=ax*share,gz=az*share;
 S[MS.ax]=ax+(S[MS.ax]-ax)*e+(S[MS.vx]-ax)*xe;S[MS.vx]=ax+(S[MS.vx]-ax)*e;
 S[MS.az]=az+(S[MS.az]-az)*e+(S[MS.vz]-az)*xe;S[MS.vz]=az+(S[MS.vz]-az)*e;
 const xl=dt/M.leanTau,el=Math.exp(-xl),xel=xl*el;
 S[MS.l2x]=gx+(S[MS.l2x]-gx)*el+(S[MS.lx]-gx)*xel;S[MS.lx]=gx+(S[MS.lx]-gx)*el;
 S[MS.l2z]=gz+(S[MS.l2z]-gz)*el+(S[MS.lz]-gz)*xel;S[MS.lz]=gz+(S[MS.lz]-gz)*el;
 const s=Math.sin(yaw),c=Math.cos(yaw),fwd=S[MS.l2x]*s+S[MS.l2z]*c,side=S[MS.ax]*c-S[MS.az]*s;
 // (written out, no helper calls and no Math.hypot: a double that crosses a call that V8 did not inline is a heap allocation)
 const mf=fwd/SUPPORT_FWD,ms=side/SUPPORT_SIDE,m=Math.sqrt(mf*mf+ms*ms),e2=M.supportSoft*M.supportSoft,d=m-1;
 const f=m>1e-6?(.5*(d+Math.sqrt(d*d+e2))-.5*(Math.sqrt(1+e2)-1))/m:0; // supportDeadZone(m) / m
 const p=Math.atan2(fwd*f,B.g),r=Math.atan2(side*f,B.g);
 S[MS.pitch]=p>=0?M.maxDrive*Math.tanh(M.kDrive*p/M.maxDrive):M.maxBrake*Math.tanh(M.kBrake*p/M.maxBrake); // softLimit
 S[MS.roll]=M.maxBank*Math.tanh(M.kBank*r/M.maxBank);
 const v=Math.sqrt(vx*vx+vz*vz);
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
export function follow2(S:Float64Array,i:number,reset:boolean){
 // target in S[MS.a0], dt in S[MS.dt], result in S[i]: no double crosses the call (each one would be a heap allocation)
 const target=S[MS.a0],dt=S[MS.dt],omega=M.headOmega,zeta=M.headZeta;
 if(reset){S[i]=target;S[i+1]=0;return;}
 if(dt<=0)return;
 const wd=omega*Math.sqrt(1-zeta*zeta),e=Math.exp(-zeta*omega*dt),c=Math.cos(wd*dt),s=Math.sin(wd*dt),y=S[i]-target,v=S[i+1];
 S[i]=target+e*(y*c+(v+zeta*omega*y)/wd*s);
 S[i+1]=e*(v*c-(zeta*omega*v+omega*omega*y)/wd*s);
}
/** poseResponse (critically damped, exact for a held target) without a return value: target in S[MS.a0], dt in S[MS.dt]. */
export function stepResponse(S:Float64Array,i:number,rate:number,reset:boolean){
 const target=S[MS.a0],dt=S[MS.dt];
 if(reset){S[i]=target;S[i+1]=0;return;}
 if(dt<=0)return;
 const error=S[i]-target,velocity=S[i+1],impulse=velocity+rate*error,decay=Math.exp(-rate*dt);
 S[i]=target+(error+impulse*dt)*decay;S[i+1]=(velocity-rate*impulse*dt)*decay;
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

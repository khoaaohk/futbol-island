import {Vector3} from 'three';
/**
 * (dec4p, audit dec4d "the head is out of frame for the whole lead-in / sell") The phone viewer's camera path: per recorded frame of
 * the clip (the rig run once off-screen, the same stepping the playing viewer uses) the camera aims at a centre and stands at a
 * radius that keeps the WHOLE bean (head top, both boots, both hands) and the ball inside the stage's safe area (the stage minus
 * the control bar and a margin). Smoothed so the camera glides: the centres are averaged over ±W frames, then each frame's radius
 * is re-solved for its smoothed centre and widened by a running max + average (never under the radius that frame needs).
 * Shared by SkillMoveViewer and the off-screen framecheck tool (_recovery-nov20/skill-moves/resume-dec4p/tools/framecheck.cjs), so the
 * tool measures the path the child sees. Pure maths, no allocation per played frame (pathAt).
 */
/** One recorded frame: spheres (x, y, z, radius) for the head, the boots, the hands and the ball. */
export type FrameSample=Float32Array;
export type CamPath={n:number;cx:Float32Array;cy:Float32Array;cz:Float32Array;r:Float32Array};
/** The stage's safe band in NDC: lo (bottom, above the control bar), hi (top), mx (half width). */
export type Safe={lo:number;hi:number;mx:number};
/** Margins (dec4p): 5 % of the stage height above the bar and under the top edge, 5 % of the width at the sides (the check is 4 %). */
export const FRAME_MARGIN=.05;
export const safeBand=(w:number,h:number,bar:number):Safe=>{const m=FRAME_MARGIN;return {lo:-1+2*(bar+6+m*h)/h,hi:1-2*m,mx:1-2*m};};
const _b=new Vector3(),_r=new Vector3(),_u=new Vector3(),_q=new Vector3(),_c=new Vector3();
const basis=(th:number,ph:number)=>{const sp=Math.sin(ph);_b.set(sp*Math.sin(th),Math.cos(ph),sp*Math.cos(th));_r.set(Math.cos(th),0,-Math.sin(th));_u.crossVectors(_b,_r).normalize();};
/** The radius that keeps every sphere of `S` (frames i0..i1) inside the safe band when the camera aims at c. */
function needR(S:readonly FrameSample[],i0:number,i1:number,c:Vector3,tv:number,th:number,sf:Safe){let r=.5;
 for(let i=i0;i<=i1;i++){const s=S[i];for(let k=0;k<s.length;k+=4){_q.set(s[k]-c.x,s[k+1]-c.y,s[k+2]-c.z);const rad=s[k+3],a=_q.dot(_b),x=Math.abs(_q.dot(_r))+rad,y=_q.dot(_u);
  r=Math.max(r,a+rad+x/(sf.mx*th),a+rad+(y+rad)/(sf.hi*tv),a+rad+(y-rad)/(sf.lo*tv));}}return r;}
/** Centre the frames' projected extents in the safe band (the fit's own iteration, a few rounds). */
function centre(S:readonly FrameSample[],i0:number,i1:number,tv:number,th:number,sf:Safe,out:Vector3){
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
 for(let i=i0;i<=i1;i++){const s=S[i];for(let k=0;k<s.length;k+=4){x0=Math.min(x0,s[k]);x1=Math.max(x1,s[k]);y0=Math.min(y0,s[k+1]);y1=Math.max(y1,s[k+1]);z0=Math.min(z0,s[k+2]);z1=Math.max(z1,s[k+2]);}}
 out.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);
 for(let it=0;it<5;it++){const r=needR(S,i0,i1,out,tv,th,sf);let ny0=Infinity,ny1=-Infinity,nx0=Infinity,nx1=-Infinity;
  for(let i=i0;i<=i1;i++){const s=S[i];for(let k=0;k<s.length;k+=4){_q.set(s[k]-out.x,s[k+1]-out.y,s[k+2]-out.z);const rad=s[k+3],d=r-_q.dot(_b),y=_q.dot(_u),x=_q.dot(_r);
   ny0=Math.min(ny0,(y-rad)/(tv*d));ny1=Math.max(ny1,(y+rad)/(tv*d));nx0=Math.min(nx0,(x-rad)/(th*d));nx1=Math.max(nx1,(x+rad)/(th*d));}}
  out.addScaledVector(_u,((ny0+ny1)/2-(sf.lo+sf.hi)/2)*tv*r).addScaledVector(_r,((nx0+nx1)/2)*th*r);}
}
/** The camera path for view angles (theta, phi), vertical fov tan `tv`, aspect, safe band. W = smoothing half-window (frames). */
/** (dec4r item 3) `arc`: a per-frame offset of the view angles (frame i -> [dtheta, dphi]; moveCams.camArc), for a camera that moves
 *  gently during the clip; each frame's centre and radius are solved in that frame's own camera. */
export function beanPath(S:readonly FrameSample[],theta:number,phi:number,tv:number,aspect:number,sf:Safe,W=12,arc?:(i:number)=>readonly [number,number]):CamPath{
 const n=S.length,th=tv*aspect,cx=new Float32Array(n),cy=new Float32Array(n),cz=new Float32Array(n),r=new Float32Array(n);if(!n)return {n,cx,cy,cz,r};basis(theta,phi);
 const at=(i:number)=>{if(arc){const a=arc(i);basis(theta+a[0],phi+a[1]);}};
 const w=4;for(let i=0;i<n;i++){at(i);centre(S,Math.max(0,i-w),Math.min(n-1,i+w),tv,th,sf,_c);cx[i]=_c.x;cy[i]=_c.y;cz[i]=_c.z;}
 const box=(a:Float32Array)=>{const o=new Float32Array(n);for(let i=0;i<n;i++){let s=0,c=0;for(let j=Math.max(0,i-W);j<=Math.min(n-1,i+W);j++){s+=a[j];c++;}o[i]=s/c;}return o;};
 const sx=box(cx),sy=box(cy),sz=box(cz);
 const need=new Float32Array(n);for(let i=0;i<n;i++){at(i);_c.set(sx[i],sy[i],sz[i]);need[i]=needR(S,i,i,_c,tv,th,sf);}
 const mx=new Float32Array(n);for(let i=0;i<n;i++){let m=0;for(let j=Math.max(0,i-W);j<=Math.min(n-1,i+W);j++)m=Math.max(m,need[j]);mx[i]=m;}
 // the first frames after a reset blend the rig out of its previous state (each loop starts a little differently): 15 % more room
 // at the clip first frame, easing to none by frame 12 (a gentle push-in)
 const rr=box(mx);for(let i=0;i<Math.min(n,12);i++)rr[i]*=1+.15*(1-i/12);
 return {n,cx:sx,cy:sy,cz:sz,r:rr};
}
/** The path at fractional frame f (0..n-1): writes the aim point, returns the radius. */
export function pathAt(P:CamPath,f:number,out:Vector3):number{if(!P.n){out.set(0,.8,0);return 4;}
 const g=Math.max(0,Math.min(P.n-1,f)),i=Math.min(P.n-1,Math.floor(g)),j=Math.min(P.n-1,i+1),u=g-i;
 out.set(P.cx[i]+(P.cx[j]-P.cx[i])*u,P.cy[i]+(P.cy[j]-P.cy[i])*u,P.cz[i]+(P.cz[j]-P.cz[i])*u);return P.r[i]+(P.r[j]-P.r[i])*u;}
/** The spheres recorded per frame (order matters to the tool): head, boot R, boot L, hand R, hand L, ball. */
export const SAMPLE_SPHERES=6;
/** Write one frame's spheres from the rig's joints (world) and the ball centre. The head sphere sits 0.12 m above the head joint
 *  (r 0.19: its top is the bean's head top); a boot is the ankle + 6 cm along the facing, 3 cm down (r 0.13: toe + sole). */
export function writeSample(o:FrameSample,head:Vector3,ankR:Vector3,ankL:Vector3,handR:Vector3,handL:Vector3,ball:{x:number;y:number;z:number},facing:number,ballR:number){
 const fx=Math.sin(facing)*.06,fz=Math.cos(facing)*.06;let k=0;const put=(x:number,y:number,z:number,r:number)=>{o[k++]=x;o[k++]=y;o[k++]=z;o[k++]=r;};
 put(head.x,head.y+.12,head.z,.19);put(ankR.x+fx,ankR.y-.03,ankR.z+fz,.13);put(ankL.x+fx,ankL.y-.03,ankL.z+fz,.13);put(handR.x,handR.y,handR.z,.08);put(handL.x,handL.y,handL.z,.08);put(ball.x,ball.y,ball.z,ballR);}
/**
 * (dec4r item 1, audit dec4e "LEFT FOOT, every loop: for the first ~0.1 of the clip the camera is not on the bean") The viewer's
 * camera controller, shared with tests/skill-move-framing.cjs (its session check plays loops + foot switches through it).
 * Cause of the blocker: a foot switch (and Replay, a view change) set `gliding`, and the glide lerped the aim point and radius toward
 * the path's while the path kept moving with the bean, so the glide never converged while the clip played: from the first foot switch
 * on the camera trailed the bean, and at every loop restart (the path jumps back to the clip's first frame, metres away) it took
 * ~0.3 s to catch up: grass, ball and ghost first, then the bean sliding in. On a phone (follow mode) the aim point and the radius
 * now ARE the path's on every frame, gliding or not; only the view angles glide (a foot switch snaps them: a new clip).
 */
export type CamRig={theta:number;phi:number;radius:number;target:Vector3;gliding:boolean};
export type CamGoal={theta:number;phi:number;radius:number};
/** one tick of the view glide (dt s). Follow mode: the angles ease, the aim point + radius are the path's (camFollow). */
export function camGlide(c:CamRig,g:CamGoal,goalT:Vector3,dt:number,follow:boolean){if(!c.gliding)return;const k=1-Math.exp(-dt*7);
 c.theta+=(g.theta-c.theta)*k;c.phi+=(g.phi-c.phi)*k;
 if(follow){c.radius=g.radius;c.target.copy(goalT);if(Math.abs(g.theta-c.theta)+Math.abs(g.phi-c.phi)<.002){c.theta=g.theta;c.phi=g.phi;c.gliding=false;}return;}
 c.radius+=(g.radius-c.radius)*k;c.target.lerp(goalT,k);
 if(Math.abs(g.theta-c.theta)+Math.abs(g.phi-c.phi)+Math.abs(g.radius-c.radius)+c.target.distanceTo(goalT)<.002){c.theta=g.theta;c.phi=g.phi;c.radius=g.radius;c.target.copy(goalT);c.gliding=false;}}
/** the render's follow step (phone): the aim point and the radius are the path's at this frame, every frame */
export function camFollow(c:CamRig,g:CamGoal,goalT:Vector3){c.target.copy(goalT);c.radius=g.radius;}
/** the camera position for the rig's angles (+ the clip's arc offset, camArc), radius and aim point */
export function camPlace(c:CamRig,out:Vector3,dth=0,dph=0){const t=c.theta+dth,f=c.phi+dph,sp=Math.sin(f);return out.set(c.target.x+c.radius*sp*Math.sin(t),c.target.y+c.radius*Math.cos(f),c.target.z+c.radius*sp*Math.cos(t));}

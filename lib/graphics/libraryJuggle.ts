// THE JUGGLING FOUNDATION (Dec 5 2026, skill moves batch 4): library-only clips for the air moves (keep-ups, thigh, alternating,
// ladder, around the world ...). Pure maths, no three.js, no allocation per sample. The output is the same TrickFrame the solo
// adapter (soloSkills.ts) hands the rig (`PlayerMotion.trick`), so the viewer and the gates play it unchanged; the game's
// freestyle tricks (freestyleTricks.ts) are NOT used for these clips and are not changed.
//
// 1. BALLISTIC BALL TRUTH. Between two contacts the ball flies under ONE g (JUGGLE_G), exactly: x, z linear in time, y a parabola.
//    Its velocity changes ONLY at a contact, at the touch time. Each contact's ball centre is solved from the touching surface of
//    the leg target at that instant (laces: the drawn boot's forefoot top, BOOT_ELLIPSOID in skillClearance.ts; thigh: the top of
//    the thigh), and the rig puts the ankle exactly on the target (trickPose.ts solveTrickLeg), so the ball meets the surface.
//    Flight time from the apex you ask for: rise H above the contact -> vy = sqrt(2 g H), d = vy / g + sqrt(2 (H + y0 - y1) / g).
// 2. THE BODY. Support foot planted at its rest spot (no skating: the target does not move while it carries the weight); the
//    playing leg leaves the contact moving up and forward with the ball, drops to a hover (same-foot) or to the grass (it becomes
//    the support: alternating), and rises into the next contact from below. Pelvis tips over the support foot, knees soft, a
//    small dip at each touch. Arms out to the sides for balance (never in front of the ball). The head follows the ball.
// 3. THE LOOP. A clip is a whole number of touch cycles and starts at the APEX of its last flight, so frame 0 = the last frame
//    (pose, ball and velocity): it loops with no reset, and every touch lies strictly inside the clip (the counter goes 0 .. N).
// Frame: rig root, +z forward, +x = the +1 leg's side. `side` = the rig side of the first touch's foot (viewer "Right foot" = -1).
import {stancePose,TRICK_R,type TrickBeat,type TrickCtx,type TrickDef,type TrickFrame} from './freestyleTricks';
import {TRICK_RIG,type TrickLeg} from './trickPose';

export const JUGGLE_G=9.81;
export type JugglePart='laces'|'thigh';
/** One touch of the cycle. `s` 1 = the trick foot, -1 = the other foot. `rise` = how far the ball's centre rises above where this
 *  touch meets it (the apex). `fx` 'atw': the same foot circles the ball (out, over the top, back under) in this touch's flight. */
export type JuggleTouch={part:JugglePart;s:-1|1;rise:number;fx?:'atw'|'cross';/** (batch 4b) a LOW laces touch (toe bounce): the foot just off the grass */low?:boolean;
 /** (batch 4c) laces touch with the thigh this far forward of vertical (rad) instead of JUGGLE_LACES.hip: the ball met further out */hip?:number;
 /** (night2, toe stall) a STALL: the ball lands on the laces of the raised foot (ankle locked) and rests there this many seconds
  *  (a small cushion dip as it lands), then the same foot pops it up with `rise` */hold?:number};
/** Where a clip's apexes may sit (A25, tests/skill-move-clearance.cjs): bean landmarks, default knee .. chest. */
export type JuggleLandmark='ankle'|'knee'|'chest'|'head';
export type JuggleSpec={id:string;label:string;touches:readonly JuggleTouch[];/** forward lean of the torso (+ = forward) */lean?:number;
 /** (fix-air) the pelvis pitch (+ = forward; default .02): a thigh move tips the hips back so the belly clears the ball on the thigh */hipPitch?:number;
 /** (batch 4b) the A25 apex band for this move (toe bounce: ankle .. knee) */apexRange?:readonly [JuggleLandmark,JuggleLandmark]};
type V3={x:number;y:number;z:number};
/** A built clip: the cycle unrolled, contact ball centres for the reference bean, flight times, the clip's start shift. */
export type JuggleClip={spec:JuggleSpec;touches:readonly JuggleTouch[];/** cycle time of each touch */t:readonly number[];d:readonly number[];T:number;shift:number;
 /** clip time (0..T) of each touch, sorted */at:readonly number[]};

const R=TRICK_R,G=JUGGLE_G;
// The drawn boot (skillClearance.ts BOOT_ELLIPSOID, ankle frame): the ball rests on the top of the forefoot 7 cm in front of the
// boot's centre; its centre sits R along that point's normal. Level foot: (0, .203, .168) from the ankle. Toe pitch rotates it.
const LACES_OFF=[.203,.168] as const;
/** Laces touch: thigh 50 deg forward of vertical, knee bent 12 deg (the shin leans back 38 deg, so the ball in front of the laces
 *  clears the shin), toe a touch UP (locked ankle, toe slightly up: backspin, the ball comes back to you). */
export const JUGGLE_LACES={hip:52*Math.PI/180,knee:11*Math.PI/180,toe:-.06,x:.12} as const;
/** Thigh touch: thigh flat (90 deg), shin hanging straight down; the ball meets the top of the thigh `at` of the way to the knee. */
/** (batch 4b) Low touch (toe bounce): thigh 40 deg forward, knee 10 deg, toes pointed down 17 deg so the ball sits on the front of
 *  the foot, low and forward of the shin (it clears the shin), ~9 cm off the grass. */
export const JUGGLE_LOW={hip:40*Math.PI/180,knee:10*Math.PI/180,toe:.3,x:.12} as const;
/** (fix-air, audit dec5d C: "the ring sits on the knee") `yaw`: at a thigh touch the pelvis turns so the touching hip comes FORWARD
 *  (pelvisYaw, the hips open toward the touching leg): the thigh starts further in front of the belly, so the ball can sit nearer
 *  the middle of the thigh and still clear the belly. The contact is solved from that turned hip. */
export const JUGGLE_THIGH={hip:Math.PI/2,knee:Math.PI/2,toe:.35,x:.108,at:.7,top:.074,out:.14,yaw:.55,/** share of the hip turn the chest turns back (arms stay out to the sides) */chest:1} as const;
const HOVER={y:.15,z:.3,toe:.3,x:.13},REST={y:.075,z:.02,x:.12};
/** Leg speed through a contact (m/s): up with the ball, a little forward. */
const VUP=.9,VFWD=.15;

type Ctx={legs:number;pelvisY:number;/** the clip's pelvis pitch (JuggleSpec.hipPitch) */pitch:number};
const pelvisOf=(ctx:TrickCtx)=>ctx.pelvisRest-.03-.035;
/** Ankle target + toe for a touch of `part` on leg side σ, and the ball centre it meets. */
export function juggleContact(part:JugglePart,σ:number,c:Ctx,leg:TrickLeg,ball:V3,low=false,hip?:number){
 const L1=TRICK_RIG.thigh*c.legs,L2=TRICK_RIG.shin*c.legs;
 if(part==='laces'){const q=low?JUGGLE_LOW:JUGGLE_LACES,qh=hip??q.hip,φ=qh-q.knee;
  leg.x=σ*q.x;leg.y=c.pelvisY-L1*Math.cos(qh)-L2*Math.cos(φ);leg.z=L1*Math.sin(qh)+L2*Math.sin(φ);leg.toe=q.toe;leg.w=1;
  const a=q.toe,cy=Math.cos(a),sy=Math.sin(a);ball.x=leg.x;ball.y=leg.y+LACES_OFF[0]*cy-LACES_OFF[1]*sy;ball.z=leg.z+LACES_OFF[0]*sy+LACES_OFF[1]*cy;return;}
 // (batch 4c) the knee turned OUT by `out` (hip opened): the thigh points forward and a little outward, so the ball on its top sits
 // beside the belly instead of against it (A1 with the viewer's bean); cy = the thigh's forward share
 const q=JUGGLE_THIGH,cyw=Math.sqrt(Math.max(0,1-(q.out/L1)**2)),hx=q.x*Math.cos(q.yaw),hy=-q.x*Math.sin(q.yaw)*Math.sin(c.pitch),hz=q.x*Math.sin(q.yaw)*Math.cos(c.pitch);
 leg.x=σ*(hx+q.out*c.legs);leg.y=c.pelvisY+hy-L1*Math.cos(q.hip)-L2*Math.cos(q.hip-q.knee);leg.z=hz+(L1*Math.sin(q.hip)+L2*Math.sin(q.hip-q.knee))*cyw;leg.toe=q.toe;leg.w=1;
 ball.x=σ*(hx+q.out*c.legs*q.at);ball.y=c.pelvisY+hy+q.top*c.legs+R;ball.z=hz+L1*q.at*cyw;
}
const REF:Ctx={legs:1,pelvisY:.88-.065,pitch:.02};
const tl:TrickLeg={x:0,y:0,z:0,toe:0,w:1},b0:V3={x:0,y:0,z:0},b1:V3={x:0,y:0,z:0};
/** Flight time of a ball leaving y0 with apex y0 + rise and landing at y1. */
export const juggleFlight=(y0:number,rise:number,y1:number)=>{const vy=Math.sqrt(2*G*rise);return vy/G+Math.sqrt(2*Math.max(0,rise+y0-y1)/G);};

/** Build a clip: the spec's cycle `reps` times. Flight times are solved once on the reference bean (legs 1), so the clip's length
 *  is fixed; on any other bean the contacts move with its legs and the ball is re-solved to stay ballistic over the same times. */
export function buildJuggle(spec:JuggleSpec,reps:number):JuggleClip{
 REF.pitch=spec.hipPitch??.02;const touches:JuggleTouch[]=[];for(let r=0;r<reps;r++)touches.push(...spec.touches);
 const n=touches.length,t:number[]=[],d:number[]=[];let T=0;
 for(let i=0;i<n;i++){const a=touches[i],b=touches[(i+1)%n];juggleContact(a.part,a.s,REF,tl,b0,a.low,a.hip);juggleContact(b.part,b.s,REF,tl,b1,b.low,b.hip);
  t.push(T);const di=(a.hold??0)+juggleFlight(b0.y,a.rise,b1.y);d.push(di);T+=di;}
 const shift=t[n-1]+Math.sqrt(2*G*touches[n-1].rise)/G,at=t.map(x=>((x-shift)%T+T)%T).sort((x,y)=>x-y);
 return {spec,touches,t,d,T,shift,at};
}

// ------------------------------------------------------------------------------------------------ sampling
const sm=(v:number)=>{const t=v<0?0:v>1?1:v;return t*t*(3-2*t);};
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
/** Cubic Hermite, tangents in units per second over a segment of `dur` seconds. */
const herm=(p0:number,v0:number,p1:number,v1:number,u:number,dur:number)=>{const u2=u*u,u3=u2*u;return (2*u3-3*u2+1)*p0+(u3-2*u2+u)*v0*dur+(-2*u3+3*u2)*p1+(u3-u2)*v1*dur;};
const cA:V3={x:0,y:0,z:0},cB:V3={x:0,y:0,z:0},kA:TrickLeg={x:0,y:0,z:0,toe:0,w:1},kB:TrickLeg={x:0,y:0,z:0,toe:0,w:1};
let ctxKey=-1;const cc:Ctx={legs:1,pelvisY:REF.pelvisY,pitch:.02};
const ctxFor=(ctx:TrickCtx)=>{const k=ctx.legs*1e4+ctx.pelvisRest;if(k!==ctxKey){ctxKey=k;cc.legs=ctx.legs;cc.pelvisY=pelvisOf(ctx);}return cc;};
const wrap=(x:number,T:number)=>((x%T)+T)%T;
/** Index of the touch whose flight holds cycle time c. */
const flightAt=(J:JuggleClip,c:number)=>{let i=J.t.length-1;while(i>0&&J.t[i]>c)i--;return i;};
/** Ball centre at cycle time c (exact ballistic flight between the two contacts that bound it). */
function ballAt(J:JuggleClip,c:number,side:number,o:V3){
 const n=J.t.length,i=flightAt(J,c),a=J.touches[i],b=J.touches[(i+1)%n],s=c-J.t[i],d=J.d[i];
 juggleContact(a.part,a.s*side,cc,kA,cA,a.low,a.hip);juggleContact(b.part,b.s*side,cc,kB,cB,b.low,b.hip);
 // (night2) a stall: the ball rests on the laces (riding the foot's cushion dip), then flies from the same point
 const H=a.hold??0;if(s<H){o.x=cA.x;o.z=cA.z;o.y=cA.y+stallDip(s);return i;}
 const u=s-H,e=d-H;
 o.x=cA.x+(cB.x-cA.x)*u/e;o.z=cA.z+(cB.z-cA.z)*u/e;o.y=cA.y+((cB.y-cA.y)/e+G*e/2)*u-G*u*u/2;return i;
}
/** (night2) the stall's cushion: the foot (and the ball on it) gives STALL.dip m as the ball lands, back up over STALL.w s (smooth: the
 *  ball arrives falling, the foot is moving down with it at the catch: -dip*pi/w m/s) */
// (moves-truth, Dec 6) the ankle TARGET gives STALL.foot x the dip: the solved rig lags the target in the dip, so with 1x the drawn laces
//  sank only ~9.6 mm while the ball sank 15 mm (the boot pressed 6.4 mm into the ball at the deepest point, p .09 / .59; ratchet 1.4 mm).
//  1.5x keeps the laces under the ball the whole hold (drawn gap -1.8 .. +1.8 mm) and the ball keeps its 15 mm cushion.
export const STALL={dip:.015,w:.55,foot:1.5,/** balance wobble of the arms while the ball rests (rad, Hz) */wob:.13,hz:1.1};
const stallDip=(s:number)=>s>=STALL.w?0:-STALL.dip*Math.sin(Math.PI*s/STALL.w);
const tmpB:V3={x:0,y:0,z:0};
/** One leg's ankle target at cycle time c: through its contacts, hovering (same-foot) or planted (another touch in between). */
function legAt(J:JuggleClip,c:number,side:number,σL:number,o:TrickLeg):number{
 const n=J.t.length,T=J.T;let prev=-1,next=-1;
 for(let k=0;k<n;k++)if(J.touches[k].s*side===σL){if(J.t[k]<=c)prev=k;if(next<0&&J.t[k]>c)next=k;}
 o.w=1;
 if(prev<0&&next<0){o.x=σL*REST.x;o.y=REST.y;o.z=REST.z;o.toe=0;crossLeg(J,c,side,σL,o);return o.y;}
 // cyclic neighbours
 let ta:number,tb:number,ka:number,kb:number;
 {let first=-1,last=-1;for(let k=0;k<n;k++)if(J.touches[k].s*side===σL){if(first<0)first=k;last=k;}
  ka=prev>=0?prev:last;ta=prev>=0?J.t[prev]:J.t[last]-T;kb=next>=0?next:first;tb=next>=0?J.t[next]:J.t[first]+T;}
 const A=J.touches[ka],B=J.touches[kb];juggleContact(A.part,σL,cc,kA,cA,A.low,A.hip);juggleContact(B.part,σL,cc,kB,cB,B.low,B.hip);
 const D=tb-ta,s=c-ta;let other=A.fx==='cross';for(let k=0;k<n;k++){if(J.touches[k].s*side===σL)continue;const tk=J.t[k],tk2=tk-T,tk3=tk+T;if([tk,tk2,tk3].some(x=>x>ta+1e-9&&x<tb-1e-9))other=true;}
 const vA=A.low?VUP*.55:A.part==='laces'?VUP:VUP*.8,vB=B.low?VUP*.55:B.part==='laces'?VUP:VUP*.8;
 if(other){// down to the grass, stand on it, back up into the next touch
  const dn=A.fx==='cross'?CROSS_DN:Math.min(.3,D*.42),up=A.fx==='cross'?CROSS_UP:Math.min(.32,D*.45);
  if(s<=dn){const u=s/dn;o.x=herm(kA.x,0,σL*REST.x,0,u,dn);o.y=herm(kA.y,vA,REST.y,0,u,dn);o.z=herm(kA.z,VFWD,REST.z,0,u,dn);o.toe=herm(kA.toe,0,0,0,u,dn);}
  else if(s>=D-up){const u=(s-(D-up))/up;o.x=herm(σL*REST.x,0,kB.x,0,u,up);o.y=herm(REST.y,0,kB.y,vB,u,up);o.z=herm(REST.z,0,kB.z,VFWD,u,up);o.toe=herm(0,0,kB.toe,0,u,up);}
  else{o.x=σL*REST.x;o.y=REST.y;o.z=REST.z;o.toe=0;}
  crossLeg(J,c,side,σL,o);return o.y;}
 // (night2) after a stall touch the foot holds the contact pose (with the cushion dip) for the hold, then leaves as after a touch
 const HA=A.hold??0;if(HA>0&&s<HA){o.x=kA.x;o.y=kA.y+stallDip(s)*STALL.foot;o.z=kA.z;o.toe=kA.toe;return o.y;}
 // into a stall the foot arrives moving DOWN with the ball (the catch: -dip*pi/w m/s), not up through it
 const vB2=B.hold?-STALL.dip*STALL.foot*Math.PI/STALL.w:vB;
 // same foot again: hover low and a little back while the ball is up
 const h=(D-HA)/2,hy=HOVER.y,hz=HOVER.z,hx=σL*HOVER.x;
 const sh=s-HA;
 if(sh<=h){const u=sh/h;o.x=herm(kA.x,0,hx,0,u,h);o.y=herm(kA.y,vA,hy,0,u,h);o.z=herm(kA.z,VFWD,hz,0,u,h);o.toe=herm(kA.toe,0,HOVER.toe,0,u,h);}
 else{const u=(sh-h)/h;o.x=herm(hx,0,kB.x,0,u,h);o.y=herm(hy,0,kB.y,vB2,u,h);o.z=herm(hz,0,kB.z,B.hold?0:VFWD,u,h);o.toe=herm(HOVER.toe,0,kB.toe,0,u,h);}
 // around the world: in this flight the same foot circles the ball (out, over the top, back under), clear of it
 if(A.fx==='atw'){const K=JUGGLE_ATW,w=atwW(s,D),q=sm((s-K.q0)/(D-K.q1)),ang=2*Math.PI*q,r=K.r;ballAt(J,c,side,tmpB);
  const x=tmpB.x+σL*(K.out+r*Math.sin(ang)),y=Math.max(.075,tmpB.y-r*Math.cos(ang)-K.lift),z=tmpB.z+K.z;
  o.x+=(x-o.x)*w;o.y+=(y-o.y)*w;o.z+=(z-o.z)*w;o.toe+=(K.toe-o.toe)*w;}
 return o.y;
}
/** Around the world (the OUTSIDE ATW, the standard one: the foot's first movement is away from the standing leg, up the outside,
 *  over the top, down the inside and back under). Circle window in seconds after the pop (w0 / w1 blend, q0 .. D - q1 the circle),
 *  radius r about the ball centre, `out` the circle's centre moved to the foot's own side (hip opened), z its offset forward of the
 *  ball's centre, lift lowers the path. */
export const JUGGLE_ATW={w0:.03,w1:.12,q0:.08,q1:.14,r:.34,out:0,z:0,lift:.03,toe:.1,lean:-.2,roll:0,wr:.14};
const atwW=(s:number,D:number)=>{const K=JUGGLE_ATW;return sm((s-K.w0)/K.wr)*(1-sm((s-(D-K.w1))/.1));};
/** (batch 4b) Crossover: in a 'cross' flight the trick foot pops the ball and goes straight back down to the grass (CROSS_DN); once it
 *  carries the weight, the OTHER leg goes round the ball.
 *  (air2, Dec 5) the crossing leg now ENDS the flight with the touch (the next touch of the cycle is that leg's): up on the INSIDE
 *  (between the feet), OVER THE TOP from the inside out, down the outside and back under the ball, where it meets it on its laces.
 *  JUGGLE_CROSS: it eases in from the grass along the circle (win s; the circle starts low on the inside, `th0`), so it no longer
 *  jumps up to the ball's height (A5 was 67-84 mm); the circle ends under the ball `q1` s before the touch and hands over to the
 *  leg's own rise into the contact (w1 / wr1, as around the world); the circle sits out in front in the ball's plane (`z`), a little
 *  toward the crossing leg's side (`out`), an ellipse (`rx` across, `r` up), and the body leans back (`lean`) while the leg is up,
 *  so the knee passes in front of the belly (A26). */
export const JUGGLE_CROSS={a0:.038,win:.179,q1:.051,w1:.174,wr1:.131,th0:.34,r:.4,rx:.33,out:.004,z:.024,lift:.038,toe:.1,lean:-.288,/** pelvis pitch added (+ forward) */pitch:-.101,/** pelvis moved back (m) */pz:0,/** pelvis roll toward the crossing leg's hip (up) */roll:.027,/** share of constant angular speed in the circle's timing (0 = smoothstep) */ql:.15};
const CROSS_DN=.14,CROSS_UP=.16;
const crossW=(s:number,D:number)=>{const K=JUGGLE_CROSS;return sm((s-K.a0)/K.win)*(1-sm((s-(D-K.w1))/K.wr1));};
function crossLeg(J:JuggleClip,c:number,side:number,σL:number,o:TrickLeg){
 const i=flightAt(J,c),A=J.touches[i];if(A.fx!=='cross'||A.s*side===σL)return;
 const K=JUGGLE_CROSS,s=c-J.t[i],D=J.d[i],w=crossW(s,D);if(w<=0)return;
 const u=clamp((s-K.a0)/(D-K.q1-K.a0),0,1),q=(1-K.ql)*sm(u)+K.ql*u,ang=K.th0+(2*Math.PI-K.th0)*q;ballAt(J,c,side,tmpB);
 // th0 low on the crossing leg's own side of the ball (the inside), pi/2 level with the centre, pi over the top, 3 pi/2 the far
 // (outside) side, 2 pi under the ball; over the top the toes come up (the forefoot arches over the ball)
 const x=tmpB.x+σL*(K.out+K.rx*Math.sin(ang)),y=Math.max(.075,tmpB.y-K.r*Math.cos(ang)-K.lift),z=tmpB.z+K.z,toe=K.toe-.55*Math.max(0,-Math.cos(ang));
 o.x+=(x-o.x)*w;o.y+=(y-o.y)*w;o.z+=(z-o.z)*w;o.toe+=(toe-o.toe)*w;
}
/** Pose + ball at clip time τ (0..T). Writes into `out`. */
export function sampleJuggle(J:JuggleClip,τ:number,side:-1|1,ctx:TrickCtx,out:TrickFrame):TrickFrame{
 const c=ctxFor(ctx),T=J.T,cy=wrap(τ+J.shift,T),pose=out.pose,ball=out.ball;c.pitch=J.spec.hipPitch??.02;
 stancePose('stand',ctx,pose);pose.pelvisY=c.pelvisY;
 const i=ballAt(J,cy,side,ball);
 const y0=legAt(J,cy,side,-1,pose.legs[0]),y1=legAt(J,cy,side,1,pose.legs[1]);
 const l0=clamp((y0-REST.y)/.3,0,1),l1=clamp((y1-REST.y)/.3,0,1);
 // a small knee dip at each touch (smooth, cyclic)
 let dip=0;for(let k=0;k<J.t.length;k++){const e=wrap(cy-J.t[k]+T/2,T)-T/2;dip+=Math.exp(-(e/.09)*(e/.09));}
 pose.pelvisY-=.012*dip;
 pose.pelvisRoll=.06*(l1-l0);pose.torsoRoll=-.03*(l1-l0);pose.torsoPitch=J.spec.lean??.05;pose.pelvisPitch=J.spec.hipPitch??.02;
 // (fix-air) a thigh move: the hips turn toward the leg that is up at thigh height (exactly JUGGLE_THIGH.yaw at its thigh touch, the
 // contact is solved from that turned hip); 0 on a laces / low touch
 if(JUGGLE_THIGH.yaw&&J.spec.touches.some(t=>t.part==='thigh')){const top=c.pelvisY-TRICK_RIG.shin*c.legs,t0=clamp((y0-(top-.12))/.12,0,1),t1=clamp((y1-(top-.12))/.12,0,1);pose.pelvisYaw=-JUGGLE_THIGH.yaw*(sm(t1)-sm(t0));pose.torsoYaw=-pose.pelvisYaw*JUGGLE_THIGH.chest;}
 // (batch 4c) around the world: lean the body back and tip the hips away from the circling leg while the foot goes over the top, so
 // the raised knee / shin pass in front of the belly, not through it (A26)
 if(J.touches[i].fx==='atw'){const aw=atwW(cy-J.t[i],J.d[i]),σ=J.touches[i].s*side;pose.torsoPitch+=JUGGLE_ATW.lean*aw;pose.pelvisRoll+=σ*JUGGLE_ATW.roll*aw;}
 // (air2) crossover: lean back while the other leg is up and round the ball (the knee passes in front of the belly, A26)
 if(J.touches[i].fx==='cross'){const K=JUGGLE_CROSS,cw=crossW(cy-J.t[i],J.d[i]),σ=-J.touches[i].s*side;pose.torsoPitch+=K.lean*cw;pose.pelvisPitch+=K.pitch*cw;pose.pelvisZ-=K.pz*cw;pose.pelvisRoll+=σ*K.roll*cw;}
 // arms out for balance, the arm on the lifted leg's other side a little forward
 // (batch 4c, audit dec5b: "the near arm hangs bent with a fist forward") wider and straighter: out to the sides like a tightrope walker
 for(let a=0;a<2;a++){const A=pose.arms[a],other=a===0?l1:l0;A.sx=-.08-.2*other;A.sz=1.15+.1*(a===0?l0:l1);A.el=-.28;A.w=1;}
 // (night2) a stall: while the ball rests on the foot the arms keep balancing (small out-of-phase wobble; a held pose is never dead)
 {const hs=J.touches[i].hold??0,s=cy-J.t[i];if(hs>0&&s<hs){const k=sm(s/.25)*(1-sm((s-(hs-.2))/.2));for(let a=0;a<2;a++){const ph=2*Math.PI*STALL.hz*s+a*Math.PI/2;pose.arms[a].sx+=k*STALL.wob*Math.sin(ph);pose.arms[a].sz+=k*STALL.wob*.6*Math.cos(ph);}pose.torsoRoll+=k*.025*Math.sin(2*Math.PI*STALL.hz*.5*s);}}
 // head follows the ball (the trick look, same law)
 const f=pose.pelvisPitch+pose.torsoPitch,dz=Math.max(.25,ball.z-pose.pelvisZ),eye=pose.pelvisY+.95*Math.cos(f);
 // (batch 4c, audit dec5b: the head barely turned) the full angle, a wider range
 pose.headPitch=clamp(Math.atan2(eye-ball.y,dz)-f,-.9,1);pose.headYaw=clamp(Math.atan2(ball.x,dz),-.7,.7);
 out.look.x=ball.x;out.look.y=ball.y;out.look.z=ball.z;out.air=true;out.contact=null;
 const s=cy-J.t[i],hs=J.touches[i].hold??0;if(s<.02||(hs>0&&s<hs+.02))out.contact=J.touches[i].part;
 return out;
}

/** The beats twin of a clip (for the contact masks, the counter and the tests): a 'ground' lead beat to the first touch, then one
 *  flight beat per touch, in clip time. Never sampled through freestyleTricks.ts. */
export function juggleDef(J:JuggleClip,id:string,label:string):TrickDef{
 const n=J.t.length,order=J.t.map((x,k)=>({k,at:wrap(x-J.shift,J.T)})).sort((a,b)=>a.at-b.at),beats:TrickBeat[]=[],starts:number[]=[];
 beats.push({c:'ground',s:0,d:order[0].at,h:0,st:'stand'});starts.push(0);
 order.forEach((o,j)=>{const tch=J.touches[o.k],end=j+1<n?order[j+1].at:J.T,H=tch.hold??0;
  // (night2) a stall: the catch is a HOLD beat (not a counted touch), the pop off the foot H s later is the counted touch
  if(H>0){starts.push(o.at);beats.push({c:tch.part,s:tch.s,d:H,st:'stand',hold:true});}
  starts.push(o.at+H);beats.push({c:tch.part,s:tch.s,d:end-o.at-H,h:tch.rise,st:'stand',...(tch.fx?{fx:tch.fx}:{})});});
 return {id,label,purpose:label,category:'lower',beats,seconds:J.T,starts,pair:false,followSt:'stand'};
}

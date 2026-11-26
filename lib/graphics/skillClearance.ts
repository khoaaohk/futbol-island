import * as T from 'three';
import {BD,BEAN_SEAT,LIMB_LEG,beanLimbAt,beanLimbCurve,type BeanLimbCurve} from './beanSkin';
// Ball clearance for the bean (move library polish, Nov 26 2026): how far the ball's surface is from each boot, shin, thigh and
// the body egg of a SOLVED bean, measured on the same data row the limb shader draws from (`beanSkinOf(rig).data` after
// `sync()`, root space). Pure maths, no allocation per call. Two users:
//   • tests/skill-move-clearance.cjs samples every library move and fails on any interpenetration;
//   • the move viewer's last-resort safety net nudges the DRAWN ball out of a limb by the overlap (never the game).
// Limb radii come from the rig's own numbers (LIMB_LEG, the row's per-limb radii and build thickness, the seating flare), times
// CLEARANCE_MARGIN: limb shapes are being thickened in parallel (bean-seat), so the moves are keyed to clear a 10 % thicker leg.

/** Legs are measured this much thicker than they are drawn today. */
export const CLEARANCE_MARGIN=1.1;
/** The boot: beanSkin's rigid ellipsoid in the ankle joint's frame (`ellipsoidPart(0,-.03,.052,.072,.058,.132)`; the clearance
 *  test pins this against the beanSkin source). Centre (0, cy, cz), semi-axes (rx, ry, rz). */
export const BOOT_ELLIPSOID={cy:-.03,cz:.052,rx:.072,ry:.058,rz:.132} as const;
/** Parts, in the order of `Clearance.d`: left / right are the RIG's `left-*` (−x) / `right-*` (+x) legs. */
export const CLEAR_PARTS=['bootL','bootR','shinL','shinR','thighL','thighR','body'] as const;
export type ClearPart=typeof CLEAR_PARTS[number];
/** `d[i]`: metres between the ball's surface and part i's surface (negative = they overlap by that much);
 *  `n[3i..]`: the unit direction (root space) that moves the ball away from part i. */
export type Clearance={d:Float64Array;n:Float64Array};
export const createClearance=():Clearance=>({d:new Float64Array(7),n:new Float64Array(21)});

const _a=new T.Vector3(),_b=new T.Vector3(),_c=new T.Vector3(),_h=new T.Vector3(),_p=new T.Vector3(),_q=new T.Vector3(),_t=new T.Vector3(),_e1=new T.Vector3(),_e2=new T.Vector3(),_ax=new T.Vector3(),_prev=new T.Vector3();
let _curve:BeanLimbCurve|undefined;
const tx=(d:Float32Array,k:number,o:T.Vector3)=>o.set(d[k*4],d[k*4+1],d[k*4+2]);
const SEC:readonly [number,number][]=[[1,0],[1,.34],[1,.67],[2,0],[2,.17],[2,.33],[2,.5],[2,.67],[2,.83],[3,0],[3,.25],[3,.5],[3,.75],[3,1]];
const KNEE=6; // SEC index of the middle of the knee arc: thigh above it, shin below

/** Distance from point (x, y, z) to the axis-aligned ellipsoid (semi-axes ex, ey, ez) at the origin; the closest surface point
 *  goes to `out`. Outside: exact (bisection on the Lagrange multiplier). Inside: a negative estimate along the scaled radius. */
export function ellipsoidDistance(x:number,y:number,z:number,ex:number,ey:number,ez:number,out:T.Vector3){
 const k=Math.sqrt((x/ex)**2+(y/ey)**2+(z/ez)**2);
 if(k<=1){const m=Math.max(k,1e-6);out.set(x/m,y/m,z/m);return -Math.hypot(out.x-x,out.y-y,out.z-z);}
 let lo=0,hi=Math.sqrt((ex*x)**2+(ey*y)**2+(ez*z)**2);
 for(let i=0;i<34;i++){const t=(lo+hi)/2,f=(ex*x/(t+ex*ex))**2+(ey*y/(t+ey*ey))**2+(ez*z/(t+ez*ez))**2;if(f>1)lo=t;else hi=t;}
 const t=(lo+hi)/2;out.set(ex*ex*x/(t+ex*ex),ey*ey*y/(t+ey*ey),ez*ez*z/(t+ez*ez));return Math.hypot(out.x-x,out.y-y,out.z-z);
}

/**
 * Clearance between a ball (centre in ROOT space, radius R) and the bean drawn from `data` (the skin's row after `sync()`).
 * `margin` scales the leg radii (default CLEARANCE_MARGIN; pass 1 for the limbs exactly as drawn).
 */
export function beanClearance(data:Float32Array,bx:number,by:number,bz:number,R:number,out:Clearance,margin=CLEARANCE_MARGIN):Clearance{
 const w=(k:number)=>data[k*4+3],d=out.d,n=out.n,L=BD.limbs;
 const set=(i:number,dist:number,v:T.Vector3)=>{if(dist<d[i]){d[i]=dist;const l=v.length()||1;n[i*3]=v.x/l;n[i*3+1]=v.y/l;n[i*3+2]=v.z/l;}};
 d.fill(Infinity);_p.set(bx,by,bz);
 // the egg capsule (the limb shader's own: hip mid → shoulder mid, seated by BEAN_SEAT)
 tx(data,L+8,_e1).add(tx(data,L+12,_q)).multiplyScalar(.5);tx(data,L,_e2).add(tx(data,L+4,_q)).multiplyScalar(.5);
 _ax.subVectors(_e2,_e1);_ax.divideScalar(Math.max(_ax.length(),1e-4));_e1.addScaledVector(_ax,BEAN_SEAT.lo);_e2.addScaledVector(_ax,BEAN_SEAT.hi);_ax.subVectors(_e2,_e1);
 const eggR=data[BD.shape0*4+1]*BEAN_SEAT.r,al=Math.max(_ax.lengthSq(),1e-6);
 const egg=(p:T.Vector3)=>{const u=Math.min(1,Math.max(0,_q.subVectors(p,_e1).dot(_ax)/al));return _q.copy(_e1).addScaledVector(_ax,u).distanceTo(p)-eggR;};
 {const dist=egg(_p);_t.subVectors(_p,_q);set(6,dist-R,_t);}
 for(let side=0;side<2;side++){
  // the leg tube: the limb shader's curve (straight, knee fillet, straight) as a chain of tapered capsules
  const base=L+4*(2+side);
  _curve=beanLimbCurve(tx(data,base,_a),tx(data,base+1,_b),tx(data,base+2,_c),tx(data,base+3,_h),w(base+3),LIMB_LEG.K,LIMB_LEG.RHO,_curve);
  const r0=w(base)||LIMB_LEG.r0,r1=w(base+1)||LIMB_LEG.r1,bulge=w(base+2),thick=(w(BD.shape1)||1)*margin;
  let pr=0;
  for(let i=0;i<SEC.length;i++){
   const s=beanLimbAt(_curve,SEC[i][0],SEC[i][1],_c,_t),f=s/_curve.S;
   const r=Math.max((r0+(r1-r0)*f)*(1+bulge*Math.sin(Math.PI*f)),.015)*thick*(1+BEAN_SEAT.legA*Math.exp(-Math.max(egg(_c),0)/BEAN_SEAT.legW));
   if(i>0){
    _a.subVectors(_c,_prev);const u=Math.min(1,Math.max(0,_b.subVectors(_p,_prev).dot(_a)/Math.max(_a.lengthSq(),1e-9)));
    _b.copy(_prev).addScaledVector(_a,u);_t.subVectors(_p,_b);set((i<=KNEE?4:2)+side,_t.length()-(pr+(r-pr)*u)-R,_t);
   }
   _prev.copy(_c);pr=r;
  }
  // the boot: an ellipsoid in the ankle frame (rows = the frame's 3 × 4 matrix, root space)
  const f=BD.frames+3*(2+side),m=(row:number,col:number)=>data[(f+row)*4+col];
  const px=bx-m(0,3),py=by-m(1,3),pz=bz-m(2,3),E=BOOT_ELLIPSOID;
  const lx=m(0,0)*px+m(1,0)*py+m(2,0)*pz,ly=m(0,1)*px+m(1,1)*py+m(2,1)*pz-E.cy,lz=m(0,2)*px+m(1,2)*py+m(2,2)*pz-E.cz;
  const dist=ellipsoidDistance(lx,ly,lz,E.rx,E.ry,E.rz,_q),sgn=dist<0?-1:1,ox=(lx-_q.x)*sgn,oy=(ly-_q.y)*sgn,oz=(lz-_q.z)*sgn;
  _t.set(m(0,0)*ox+m(0,1)*oy+m(0,2)*oz,m(1,0)*ox+m(1,1)*oy+m(1,2)*oz,m(2,0)*ox+m(2,1)*oy+m(2,2)*oz);set(side,dist-R,_t);
 }
 return out;
}

// ------------------------------------------------------------------------------------------------ intended contacts
// A contact is the one time a part may meet the ball: the touching part for a short window round the contact time (and for the
// whole of a carried touch: two contacts of the same boot close together, or a held beat of a solo skill).
/** Seconds before / after a contact time in which the touching part may meet the ball. */
export const CONTACT_WINDOW=[.06,.08] as const;
/** Two contacts of the same boot closer than this (seconds) are one carried touch: the boot stays on the ball between them. */
export const CONTACT_CARRY=.3;
/** The touching part may overlap the ball by this much inside its window (a pressed ball); everything else: not at all. */
export const CONTACT_OVERLAP=.008;
type ContactLike={p:number;leg:'s'|'o'};
/** Bit i set = CLEAR_PARTS[i] may touch the ball at progress p of a keyframed move (`side` = the move's rig side). */
export function moveContactMask(contacts:readonly ContactLike[],seconds:number,p:number,side:-1|1){
 let mask=0;
 for(let i=0;i<contacts.length;i++){
  const c=contacts[i];let a=c.p-CONTACT_WINDOW[0]/seconds,b=c.p+CONTACT_WINDOW[1]/seconds;
  for(let k=i+1;k<contacts.length;k++)if(contacts[k].leg===c.leg&&(contacts[k].p-c.p)*seconds<CONTACT_CARRY){b=Math.max(b,contacts[k].p);break;}
  if(p>=a&&p<=b)mask|=1<<((c.leg==='s'?side:-side)<0?0:1);
 }
 return mask;
}
type BeatLike={c:string;s:-1|0|1;d:number;hold?:boolean};
const SOLO_BITS=(c:string,right:boolean)=>c==='thigh'?(right?0b101010:0b010101)&0b111100:c==='head'||c==='chest'||c==='neck'?64:c==='ground'?0:right?2:1;
/** The same for a solo ball skill (freestyle-trick beats): a touch at the start of its beat, a hold for the whole beat. */
export function soloContactMask(beats:readonly BeatLike[],starts:readonly number[],t:number,side:-1|1){
 let mask=0;
 for(let i=0;i<beats.length;i++){
  const b=beats[i],t0=starts[i],t1=b.hold?t0+b.d:t0;
  if(t>=t0-CONTACT_WINDOW[0]&&t<=t1+CONTACT_WINDOW[1])mask|=SOLO_BITS(b.c,b.s*side>0);
 }
 return mask;
}
/**
 * The viewer's last resort: how far to move the DRAWN ball (root space, added to `out`) so no part that is not in contact
 * overlaps it. Returns the overlap it removed (0 = nothing to do, the normal case: the moves are keyed to clear).
 */
export function clearanceNudge(c:Clearance,mask:number,out:{x:number;y:number;z:number}){
 let worst=0;out.x=out.y=out.z=0;
 for(let i=0;i<7;i++){const allow=mask>>i&1?CONTACT_OVERLAP:0,over=-c.d[i]-allow;if(over>1e-5){out.x+=c.n[i*3]*over;out.y+=c.n[i*3+1]*over;out.z+=c.n[i*3+2]*over;if(over>worst)worst=over;}}
 if(out.y<0)out.y=0; // never into the grass
 return worst;
}

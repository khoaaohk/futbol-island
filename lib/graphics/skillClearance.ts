import * as T from 'three';
import {BD,BEAN_FORM,BEAN_LIMB_LOOK,LIMB_LEG,beanEggDistance,beanLimbAt,beanLimbCurve,beanRingFrame,type BeanLimbCurve} from './libraryBeanSkin';
// Ball clearance for the bean (move library polish, Nov 26 2026): how far the ball's surface is from each boot, shin, thigh and
// the body egg of a SOLVED bean, measured on the same data row the limb shader draws from (`beanSkinOf(rig).data` after
// `sync()`, root space). Pure maths, no allocation per call. Two users:
//   • tests/skill-move-clearance.cjs samples every library move and fails on any interpenetration;
//   • the move viewer's last-resort safety net nudges the DRAWN ball out of a limb by the overlap (never the game).
// Limb radii come from the rig's own numbers (LIMB_LEG, the row's per-limb radii and build thickness), times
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

const _rn=new T.Vector3(),_rb=new T.Vector3(),_a=new T.Vector3(),_b=new T.Vector3(),_c=new T.Vector3(),_h=new T.Vector3(),_p=new T.Vector3(),_q=new T.Vector3(),_t=new T.Vector3(),_prev=new T.Vector3();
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
 // the body: the limbs' analytic egg of the row (beanSkin's beanEggDistance: the tapered spheroid the limb shader seats against;
 // bean-seat, Nov 26: no flare any more. The old capsule read BEAN_SEAT.lo / hi / legA, which that work removed: every shin,
 // thigh and body distance was NaN on the merged base, so only the boots were being measured.)
 {const dist=beanEggDistance(data,_p,_t);set(6,dist-R,_t);}
 for(let side=0;side<2;side++){
  // the leg tube: the limb shader's curve (straight, knee fillet, straight) as a chain of tapered capsules
  const base=L+4*(2+side);
  _curve=beanLimbCurve(tx(data,base,_a),tx(data,base+1,_b),tx(data,base+2,_c),tx(data,base+3,_h),w(base+3),LIMB_LEG.K,LIMB_LEG.RHO,_curve);
  const r0=w(base)||LIMB_LEG.r0,r1=w(base+1)||LIMB_LEG.r1,bulge=w(base+2),thick=(w(BD.shape1)||1)*margin;
  let pr=0;const LL=BEAN_LIMB_LOOK,lv=BEAN_FORM.uBeanLimb.value,lt=lv.x,lk=data[(BD.armsT+1)*4+3]>.5?0:lv.y;
  for(let i=0;i<SEC.length;i++){
   const s=beanLimbAt(_curve,SEC[i][0],SEC[i][1],_c,_t),f=s/_curve.S;
   let r=Math.max((r0+(r1-r0)*f)*(1+bulge*Math.sin(Math.PI*f)),.015)*thick;
   // the limb look AS DRAWN (beanSkin LIMB_VERTEX / evalLimbVertex, same uniform and constants: thigh taper, calf, kneecap bump on
   // the outside of the bend; the owner's default look is thigh +22 % and the kneecap). The cap is measured toward the ball.
   if(lt+lk>0){
    const u1=s/Math.max(_curve.l1,1e-3),u2=Math.min(1,Math.max(0,(s-_curve.l1)/Math.max(_curve.l2,1e-3))),sm=Math.min(1,Math.max(0,(u1-LL.blend[0])/(LL.blend[1]-LL.blend[0])));
    r*=1+lt*((1+(LL.upper-1)*Math.min(u1,1))*(1-sm*sm*(3-2*sm))+LL.calf*6.75*u2*(1-u2)*(1-u2));
    if(lk>0){const ks=(s-_curve.L1a-.5*_curve.Larc)/LL.kneeS;beanRingFrame(_curve.h,_t,_rn,_rb);_rb.subVectors(_p,_c);_rb.addScaledVector(_t,-_rb.dot(_t)).normalize();const kf=Math.max(-_rb.dot(_rn)*_curve.fs,0);r*=1+lk*LL.kneeBump*Math.exp(-ks*ks)*kf*kf;}
   }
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

// ------------------------------------------------------------------------------------------------ the boot AS DRAWN (polish 5)
// Why this exists (owner, Nov 26 2026: the drag-back's gate said "sole 1 to 3 mm from the ball" while the picture showed the sole
// in the air): `beanClearance` gives the NEAREST distance from the whole boot ellipsoid to the ball. That is the right measure for
// "nothing passes through the ball", and the wrong one for "the sole is on the ball": a boot pitched toe-up 20 to 35 degrees meets
// the ball with the rim of its heel only (nearest distance 1 mm) while the middle of the sole, the surface the move names, is 20 to
// 50 mm off the ball and faces away from it. From the front that is a boot floating over the ball. A touch is measured here on the
// surface the move NAMES: the patch of the boot the authored surface offset puts on the ball.
const _s=new T.Vector3(),_sn=new T.Vector3();
let _tri:Float32Array|undefined;
/** The boot mesh exactly as beanSkin builds it (`ellipsoidPart(0, cy, cz, rx, ry, rz, 16, 10)`: a 16 x 10 lat / long ellipsoid), ankle frame, 9 numbers per triangle. */
function bootTriangles(){
 if(_tri)return _tri;
 const E=BOOT_ELLIPSOID,g=new T.SphereGeometry(1,16,10),p=g.getAttribute('position'),ix=g.index!,out=new Float32Array(ix.count*3);
 for(let i=0;i<ix.count;i++){const k=ix.getX(i);out[i*3]=p.getX(k)*E.rx;out[i*3+1]=p.getY(k)*E.ry+E.cy;out[i*3+2]=p.getZ(k)*E.rz+E.cz;}
 g.dispose();return _tri=out;
}
// closest point on triangle abc to p, squared distance (Ericson, Real-Time Collision Detection 5.1.5)
function triDist2(px:number,py:number,pz:number,t:Float32Array,o:number){
 const ax=t[o],ay=t[o+1],az=t[o+2],abx=t[o+3]-ax,aby=t[o+4]-ay,abz=t[o+5]-az,acx=t[o+6]-ax,acy=t[o+7]-ay,acz=t[o+8]-az,apx=px-ax,apy=py-ay,apz=pz-az;
 const d1=abx*apx+aby*apy+abz*apz,d2=acx*apx+acy*apy+acz*apz;let v=0,w=0;
 if(d1<=0&&d2<=0){v=0;w=0;}
 else{const bpx=apx-abx,bpy=apy-aby,bpz=apz-abz,d3=abx*bpx+aby*bpy+abz*bpz,d4=acx*bpx+acy*bpy+acz*bpz;
  if(d3>=0&&d4<=d3){v=1;w=0;}
  else{const vc=d1*d4-d3*d2;
   if(vc<=0&&d1>=0&&d3<=0){v=d1/(d1-d3);w=0;}
   else{const cpx=apx-acx,cpy=apy-acy,cpz=apz-acz,d5=abx*cpx+aby*cpy+abz*cpz,d6=acx*cpx+acy*cpy+acz*cpz;
    if(d6>=0&&d5<=d6){v=0;w=1;}
    else{const vb=d5*d2-d1*d6;
     if(vb<=0&&d2>=0&&d6<=0){v=0;w=d2/(d2-d6);}
     else{const va=d3*d6-d5*d4;
      if(va<=0&&d4-d3>=0&&d5-d6>=0){w=(d4-d3)/((d4-d3)+(d5-d6));v=1-w;}
      else{const den=1/(va+vb+vc);v=vb*den;w=vc*den;}}}}}}
 const qx=apx-abx*v-acx*w,qy=apy-aby*v-acy*w,qz=apz-abz*v-acz*w;return qx*qx+qy*qy+qz*qz;
}
/** What a touch looks like on the drawn boot. All metres / radians. */
export type BootContact={
 /** air between the ball and the PATCH of the boot the surface names (0 = the ball sits on that patch; > 0 = that patch is off the ball, however close another part of the boot is) */
 patch:number;
 /** angle between the patch's outward normal and the direction to the ball centre (0 = the surface faces the ball squarely) */
 tilt:number;
 /** nearest distance from the ball to the boot's drawn triangles (negative = the drawn boot is inside the ball by that much) */
 mesh:number;
 /** the patch (root space), for a marker or a camera */
 x:number;y:number;z:number;
};
export const createBootContact=():BootContact=>({patch:0,tilt:0,mesh:0,x:0,y:0,z:0});
/**
 * The touch of boot `side` (0 = the rig's left / −x leg, 1 = right) with a ball at (bx, by, bz) (ROOT space, radius R), measured on
 * the boot AS DRAWN: `data` is the skin's row after `sync()` (the same ankle frame the limb shader draws the boot from, with its
 * yaw, pitch and roll), `off` the authored surface offset (`skillSurfaceOffset`: ankle frame, ankle to ball centre).
 */
export function bootSurfaceContact(data:Float32Array,side:number,off:readonly number[],bx:number,by:number,bz:number,R:number,out:BootContact):BootContact{
 const E=BOOT_ELLIPSOID,f=BD.frames+3*(2+side),m=(row:number,col:number)=>data[(f+row)*4+col];
 // the designed patch: the boot's point nearest the authored ball centre, and the boot's outward normal there
 ellipsoidDistance(off[0],off[1]-E.cy,off[2]-E.cz,E.rx,E.ry,E.rz,_s);
 _sn.set(_s.x/(E.rx*E.rx),_s.y/(E.ry*E.ry),_s.z/(E.rz*E.rz)).normalize();_s.y+=E.cy;_s.z+=E.cz;
 const px=bx-m(0,3),py=by-m(1,3),pz=bz-m(2,3),lx=m(0,0)*px+m(1,0)*py+m(2,0)*pz,ly=m(0,1)*px+m(1,1)*py+m(2,1)*pz,lz=m(0,2)*px+m(1,2)*py+m(2,2)*pz;
 const dx=lx-_s.x,dy=ly-_s.y,dz=lz-_s.z,dist=Math.hypot(dx,dy,dz)||1e-9;
 out.patch=dist-R;out.tilt=Math.acos(Math.min(1,Math.max(-1,(dx*_sn.x+dy*_sn.y+dz*_sn.z)/dist)));
 const t=bootTriangles();let best=Infinity;for(let o=0;o<t.length;o+=9){const d=triDist2(lx,ly,lz,t,o);if(d<best)best=d;}
 const inside=((lx/E.rx)**2+((ly-E.cy)/E.ry)**2+((lz-E.cz)/E.rz)**2)<.9;out.mesh=inside?-Math.sqrt(best)-R:Math.sqrt(best)-R;
 out.x=m(0,0)*_s.x+m(0,1)*_s.y+m(0,2)*_s.z+m(0,3);out.y=m(1,0)*_s.x+m(1,1)*_s.y+m(1,2)*_s.z+m(1,3);out.z=m(2,0)*_s.x+m(2,1)*_s.y+m(2,2)*_s.z+m(2,3);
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
type ContactLike={p:number;leg:'s'|'o';to?:number};
/** Bit i set = CLEAR_PARTS[i] may touch the ball at progress p of a keyframed move (`side` = the move's rig side). */
export function moveContactMask(contacts:readonly ContactLike[],seconds:number,p:number,side:-1|1){
 let mask=0;
 for(let i=0;i<contacts.length;i++){
  const c=contacts[i];let a=c.p-CONTACT_WINDOW[0]/seconds,b=(c.to??c.p)+CONTACT_WINDOW[1]/seconds;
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

// ------------------------------------------------------------------------------------------------ the LEG vs the BODY (batch 4c)
// Why (audit dec5b, around the world: over the top of the circle the playing leg went INTO the belly, a red patch on the shirt and
// the boot coming out of the chest): beanClearance measures limbs against the BALL only. This measures each leg against the body
// egg (beanEggDistance: the egg is the whole bean, face included) on the same data row, as drawn (margin 1, the owner's limb look).
// The bean's thighs live INSIDE the egg by construction (standing, the thigh is 30-100 mm inside it up to 85 % of its straight part,
// rig id `you`), so the measured leg is what shows below / in front of the body: the knee arc, the shin and the drawn boot (its
// 16 x 10 mesh vertices). Dec 5 baseline: every juggling clip clears by >= 41 mm except around the world (knee 135-190 mm IN).
export type LegBody={d:number;side:number;part:'thigh'|'knee'|'shin'|'boot'};
const LB_SEC:readonly [number,number][]=[[2,.25],[2,.5],[2,.75],[3,0],[3,.25],[3,.5],[3,.75],[3,1]];
let _bootV:Float32Array|undefined;
const _lbp=new T.Vector3();
/** Worst (most negative) gap between either leg and the body egg: metres, < 0 = the leg is inside the body by that much. */
export function legBodyClearance(data:Float32Array,out:LegBody):LegBody{
 const w=(k:number)=>data[k*4+3],L=BD.limbs;out.d=Infinity;
 if(!_bootV){const E=BOOT_ELLIPSOID,g=new T.SphereGeometry(1,16,10),p=g.getAttribute('position');_bootV=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){_bootV[i*3]=p.getX(i)*E.rx;_bootV[i*3+1]=p.getY(i)*E.ry+E.cy;_bootV[i*3+2]=p.getZ(i)*E.rz+E.cz;}g.dispose();}
 const LL=BEAN_LIMB_LOOK,lt=BEAN_FORM.uBeanLimb.value.x;
 for(let side=0;side<2;side++){
  const base=L+4*(2+side);
  _curve=beanLimbCurve(tx(data,base,_a),tx(data,base+1,_b),tx(data,base+2,_c),tx(data,base+3,_h),w(base+3),LIMB_LEG.K,LIMB_LEG.RHO,_curve);
  const r0=w(base)||LIMB_LEG.r0,r1=w(base+1)||LIMB_LEG.r1,bulge=w(base+2),thick=w(BD.shape1)||1;
  for(const [sec,t] of LB_SEC){
   const s=beanLimbAt(_curve,sec,t,_c,_t),f=s/_curve.S;let r=Math.max((r0+(r1-r0)*f)*(1+bulge*Math.sin(Math.PI*f)),.015)*thick;
   if(lt>0){const u1=s/Math.max(_curve.l1,1e-3),u2=Math.min(1,Math.max(0,(s-_curve.l1)/Math.max(_curve.l2,1e-3))),sm=Math.min(1,Math.max(0,(u1-LL.blend[0])/(LL.blend[1]-LL.blend[0])));
    r*=1+lt*((1+(LL.upper-1)*Math.min(u1,1))*(1-sm*sm*(3-2*sm))+LL.calf*6.75*u2*(1-u2)*(1-u2));}
   const d=beanEggDistance(data,_c)-r;if(d<out.d){out.d=d;out.side=side;out.part=sec<1.5?'thigh':sec<2.5?'knee':'shin';}
  }
  const f=BD.frames+3*(2+side),m=(row:number,col:number)=>data[(f+row)*4+col],V=_bootV;
  for(let i=0;i<V.length;i+=3){const x=V[i],y=V[i+1],z=V[i+2];_lbp.set(m(0,0)*x+m(0,1)*y+m(0,2)*z+m(0,3),m(1,0)*x+m(1,1)*y+m(1,2)*z+m(1,3),m(2,0)*x+m(2,1)*y+m(2,2)*z+m(2,3));
   const d=beanEggDistance(data,_lbp);if(d<out.d){out.d=d;out.side=side;out.part='boot';}}
 }
 return out;
}

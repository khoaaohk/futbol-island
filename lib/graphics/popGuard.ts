// Pop guard (skill-moves phase B1, Nov 27 2026; audit check A5 "no pops", skill-moves/audit/MOVES-AUDIT.md).
// Every library move failed A5: the head, hands and knees jumped for a frame where two pose sources meet (a weight ramp, a lock
// release, the hand-back to the gait, a torso key that changes direction). Each source is smooth on its own; their sum is not.
// This is the shared, last-stage fix: a per-channel ACCELERATION LIMIT on what is drawn. A channel that changes within the limit
// is drawn exactly as posed (frame for frame, at any step); a velocity jump beyond it goes into an offset that is drawn on top
// and then decays as a critically damped response (its own decay also obeys the limit). So a pop becomes a short ease of a few
// frames and no pose is ever left behind for long (|offset| is capped).
// The legs are guarded by their SWIVEL only: the knee turns about the hip-to-ankle line, so the ankle (and the boot, which is
// counter-rotated) stays exactly where the leg solve put it: planted feet, touches and the ball are untouched.
// Pure maths, no allocation per call; the state lives in a caller-owned Float64Array.
import * as T from 'three';

/** Per channel: shown value, shown velocity, offset, offset velocity, seeded flag. */
export const POP_STRIDE=5;
export const createPopState=(channels:number)=>new Float64Array(channels*POP_STRIDE);
/** Spring rate of the offset's return (1/s). */
export const POP_RATE=16;

/**
 * One step of channel `c`: `raw` is the posed value this frame, `limit` the largest acceleration drawn (units / s^2), `cap` the
 * largest offset. Returns the value to draw. `reset` (teleports, seeks, a guard that is off) draws `raw` and forgets the history.
 */
export function popStep(S:Float64Array,c:number,raw:number,dt:number,limit:number,cap:number,reset:boolean):number{
 const i=c*POP_STRIDE;
 if(reset||dt<=0||S[i+4]===0){S[i]=raw;S[i+1]=0;S[i+2]=0;S[i+3]=0;S[i+4]=reset||dt<=0?0:1;return raw;}
 let x=S[i+2],v=S[i+3];
 if(x!==0||v!==0){const e=Math.exp(-POP_RATE*dt),imp=v+POP_RATE*x;x=(x+imp*dt)*e;v=(v-POP_RATE*imp*dt)*e;}
 let s=raw+x;
 const vs=(s-S[i])/dt,as=(vs-S[i+1])/dt;
 if(as>limit||as<-limit){const lim=as>0?limit:-limit,s1=S[i]+(S[i+1]+lim*dt)*dt,d=s1-s;x+=d;v+=d/dt;s=s1;}
 if(x>cap){s-=x-cap;x=cap;if(v>0)v=0;}else if(x<-cap){s-=x+cap;x=-cap;if(v<0)v=0;}
 if(Math.abs(x)<1e-6&&Math.abs(v)<1e-5){x=0;v=0;}
 S[i+1]=(s-S[i])/dt;S[i]=s;S[i+2]=x;S[i+3]=v;
 return s;
}

/** Guards an Euler's three angles (channels c, c+1, c+2); writes back only when something changed. */
export function popEuler(S:Float64Array,c:number,e:T.Euler,dt:number,limit:number,cap:number,reset:boolean){
 const x=popStep(S,c,e.x,dt,limit,cap,reset),y=popStep(S,c+1,e.y,dt,limit,cap,reset),z=popStep(S,c+2,e.z,dt,limit,cap,reset);
 if(x!==e.x||y!==e.y||z!==e.z)e.set(x,y,z);
}

// ------------------------------------------------------------------ leg swivel
const vA=new T.Vector3(),vK=new T.Vector3(),vU=new T.Vector3(),vP=new T.Vector3(),vC=new T.Vector3(),qR=new T.Quaternion(),qT=new T.Quaternion(),qHK=new T.Quaternion(),qHK2=new T.Quaternion();
/** Swivel state per leg: [θ raw (accumulated), previous axis x y z, previous knee direction x y z, seeded]; the guarded angle is
 *  popStep channel `pc` of the caller's pop state P. */
export const SWIVEL_STRIDE=8;
export const createSwivelState=()=>new Float64Array(2*SWIVEL_STRIDE);
/**
 * The knee's swivel about the hip-to-ankle line, guarded (see popStep), for one leg (index 0 / 1). The hip turns about that line
 * by the guard's offset and the ankle turns back by the same rotation, so the ankle position AND the boot's orientation are the
 * ones the leg solve drew. `thigh` / `shin` = the knee's and the ankle's local offsets (hip space, unscaled).
 */
export function popSwivel(S:Float64Array,P:Float64Array,pc:number,index:number,hip:T.Object3D,knee:T.Object3D,ankle:T.Object3D,dt:number,limit:number,cap:number,reset:boolean){
 const o=index*SWIVEL_STRIDE;
 // knee and ankle in hip space (the hip's scale is uniform: directions only)
 vK.copy(knee.position).applyQuaternion(hip.quaternion);
 qHK.multiplyQuaternions(hip.quaternion,knee.quaternion);vA.copy(ankle.position).applyQuaternion(qHK).add(vK);
 const len=vA.length();if(len<1e-6){S[o+7]=0;return;}
 vU.copy(vA).multiplyScalar(1/len);
 vP.copy(vK).addScaledVector(vU,-vK.dot(vU));const kl=vP.length();
 if(kl<1e-4){S[o+7]=0;return;} // a straight leg has no swivel
 vP.multiplyScalar(1/kl);
 if(reset||dt<=0||S[o+7]===0){S[o]=0;S[o+1]=vU.x;S[o+2]=vU.y;S[o+3]=vU.z;S[o+4]=vP.x;S[o+5]=vP.y;S[o+6]=vP.z;S[o+7]=reset||dt<=0?0:1;popStep(P,pc,0,dt,limit,cap,true);if(!reset&&dt>0)popStep(P,pc,0,dt,limit,cap,false);return;}
 // the last knee direction carried onto this frame's axis (the smallest turn between the two axes), then the signed turn about it
 vC.set(S[o+1],S[o+2],S[o+3]);qT.setFromUnitVectors(vC,vU);vC.set(S[o+4],S[o+5],S[o+6]).applyQuaternion(qT);
 const sn=vU.x*(vC.y*vP.z-vC.z*vP.y)+vU.y*(vC.z*vP.x-vC.x*vP.z)+vU.z*(vC.x*vP.y-vC.y*vP.x),cs=vC.dot(vP);
 const raw=S[o]+Math.atan2(sn,cs);S[o]=raw;S[o+1]=vU.x;S[o+2]=vU.y;S[o+3]=vU.z;S[o+4]=vP.x;S[o+5]=vP.y;S[o+6]=vP.z;
 const off=popStep(P,pc,raw,dt,limit,cap,false)-raw;
 if(off>-1e-5&&off<1e-5)return;
 // hip' = R(u, off) hip (u in the hip's parent frame); ankle' = (hip' knee)^-1 (hip knee) ankle keeps the boot's world turn
 qR.setFromAxisAngle(vU,off);
 hip.quaternion.premultiply(qR);
 qHK2.multiplyQuaternions(hip.quaternion,knee.quaternion).invert();
 ankle.quaternion.premultiply(qHK).premultiply(qHK2);
}

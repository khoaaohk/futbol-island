// FEET-1 (Dec 22 2026; owner: "fix the issue with landing and walking on slanted roofs"): the player's feet on slanted ground. The gait
// (lib/graphics/player.ts) walks on a level floor, so on a slope one boot stood in the roof and the other in the air: 6 cm each on 30 degrees
// when standing across it, up to 20 cm in a stride. After the frame's pose is final this
//  - moves each ankle by the height of the floor under it (over the floor under the body), so the gait's own steps follow the ground;
//  - tilts the sole with the ground (at most 35 degrees) and
//  - lowers the hips by most of what the lower foot needs (at most 12 cm), so that leg reaches it without going stiff.
// Lazy (in the camera views' chunk with roofSlope.ts, which installs it as rooftop.hooks.feet), type imports only. It runs while the walk says
// that the ground is slanted (rooftop.state.tilt: its rise per metre toward +x and +z; roofPlanes.ts sets it on roofs and hillsides) and Town.tsx says that nothing else owns the legs;
// otherwise a comparison a frame. On a slope: two floor lookups and two leg solves a frame, no allocation. Only the local player.
import type {Object3D,Quaternion,Vector3} from 'three';
/** Hips down (m, at most; share of what the lower foot needs; how fast they come up again, per second: slowly, or they bob at each step),
 *  the steepest sole (rise per metre: 35 degrees), seconds to ease in or out, how fast a boot's floor may change (m/s: over an edge),
 *  the ankle over the sole, and the furthest a foot is moved (m). */
export const FEET={drop:.12,share:.85,up:2,tilt:.7,ease:.16,rate:6,ankle:.075,reach:.45} as const;
/** The rig's legs (player.ts): hip beside the middle, thigh, shin. */
const HIP=.108,THIGH=.43,SHIN=.40;
type Leg={hip:Object3D;knee:Object3D;ankle:Object3D;dy:number;thigh:Quaternion;arm:Vector3};
export type Feet=(dt:number,rig:Object3D,floor:number,on:boolean)=>void;
export function createFeet(st:{tilt?:{x:number;z:number}},height:(x:number,z:number)=>number):Feet{
 let root:Object3D|null=null,pelvis!:Object3D,legs:Leg[]=[],w=0,drop=0,kx=0,kz=0,qp!:Quaternion,qi!:Quaternion,q!:Quaternion,sole!:Quaternion,tilt!:Quaternion,v!:Vector3,u!:Vector3,up!:Vector3;
 const clamp=(a:number,b:number)=>a<-b?-b:a>b?b:a,bend=(o:Quaternion,a:number)=>o.set(Math.sin(a/2),0,0,Math.cos(a/2));
 const find=(rig:Object3D)=>{const n=(s:string)=>rig.getObjectByName(s);legs=[];for(const s of ['left','right']){const hip=n(s+'-hip'),knee=n(s+'-knee'),ankle=n(s+'-ankle');if(!hip?.parent||!knee||!ankle)return false;pelvis=hip.parent;legs.push({hip,knee,ankle,dy:0,thigh:rig.quaternion.clone(),arm:rig.position.clone()});}
  root=rig;[qp,qi,q,sole,tilt]=[0,0,0,0,0].map(()=>rig.quaternion.clone());[v,u,up]=[0,0,0].map(()=>rig.position.clone());up.set(0,1,0);return true;};
 return (dt,rig,floor,on)=>{const t=on?st.tilt:undefined;if(!t&&w===0)return;
  if((rig!==root||!legs[0]?.hip.parent)&&!find(rig)){w=0;return;}
  const fresh=w===0,s=Math.abs(rig.scale.x)||1,sn=Math.sin(rig.rotation.y),cs=Math.cos(rig.rotation.y);w=Math.max(0,Math.min(1,w+(t?dt:-dt)/FEET.ease));if(w===0)return;const k=w*w*(3-2*w);
  // the ground's rise per metre in the body's own frame (toward its left-right and front), no steeper than a sole goes
  let gx=0,gz=0;if(t){gx=t.x*cs-t.z*sn;gz=t.x*sn+t.z*cs;const g=Math.hypot(gx,gz);if(g>FEET.tilt){gx*=FEET.tilt/g;gz*=FEET.tilt/g;}}
  const e=fresh?1:1-Math.exp(-14*dt);kx+=(gx-kx)*e;kz+=(gz-kz)*e;
  // each leg as the gait left it: the thigh's turn, hip joint to ankle, and the floor under that ankle
  let low=0;qp.copy(pelvis.quaternion);const p=rig.position,o=pelvis.position;
  for(let i=0;i<2;i++){const l=legs[i],L=l.hip.scale.y,a=l.knee.rotation.x;l.thigh.copy(qp).multiply(l.hip.quaternion);l.arm.set(0,-(THIGH+SHIN*Math.cos(a))*L,-SHIN*Math.sin(a)*L).applyQuaternion(l.thigh);
   v.set(i?HIP:-HIP,0,0).applyQuaternion(qp).add(o).add(l.arm);const d=t?clamp((height(p.x+(v.x*cs+v.z*sn)*s,p.z+(v.z*cs-v.x*sn)*s)-floor)/s,FEET.reach):0;
   l.dy+=fresh?d-l.dy:clamp(d-l.dy,FEET.rate*dt/s);low=Math.min(low,l.dy);}
  const want=Math.min(FEET.drop/s,-low*FEET.share);drop+=fresh?want-drop:(want-drop)*(1-Math.exp(-(want>drop?12:FEET.up)*dt));
  // the sole lies in the ground's plane; tilted, the ankle stands a little higher over the point below it
  v.set(-kx*k,1,-kz*k).normalize();tilt.setFromUnitVectors(up,v);const lift=FEET.ankle*(1/v.y-1);qi.copy(qp).invert();
  for(let i=0;i<2;i++){const l=legs[i],L=l.hip.scale.y,T=THIGH*L,S=SHIN*L,a=l.knee.rotation.x;sole.copy(l.thigh).multiply(bend(q,a)).multiply(l.ankle.quaternion);
   v.copy(l.arm);v.y+=(l.dy+drop)*k+lift;const r=Math.max(Math.abs(T-S)+.02,Math.min(T+S-.002,v.length())),b=Math.PI-Math.acos(Math.max(-1,Math.min(1,(T*T+S*S-r*r)/(2*T*S))));
   // the same knee side: the bent leg turned the shortest way onto the new ankle, then the sole's own turn, tilted
   u.set(0,-(T+S*Math.cos(b)),-S*Math.sin(b)).applyQuaternion(l.thigh).normalize();q.setFromUnitVectors(u,v.normalize());l.thigh.premultiply(q);
   l.hip.quaternion.copy(qi).multiply(l.thigh);l.knee.rotation.x=b;l.thigh.multiply(bend(q,b)).invert();l.ankle.quaternion.copy(l.thigh).multiply(tilt).multiply(sole);}
  o.y-=drop*k;};
}

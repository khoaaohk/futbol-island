// What the pointer may answer to in the world (owner, Dec 31 2026: "from far away make it so we can't click on things like this").
// Every button, glow, pointer cursor, hover sound and tap on a thing of the island asks here, hover and click alike:
//  1. the PLAYER (not the camera) is within REACH[kind] metres of the thing's nearest edge, and
//  2. the thing is not hidden: the line from the camera to the point aimed at is clear of the ground (the walked height at SAMPLES
//     points: hills, cliffs, the raised town) and of the building blocks and the stadium (tagOcclusion.ts's boxes). No mesh raycast.
// Prompts that come up by themselves at a door or a machine, the jetpack's own (flightNear) and the maps do not ask.
// Heat: out of reach = one box distance, before any ray test. The sight line runs only for a thing in reach under the pointer, and
// its answer is kept while neither the camera nor the point aimed at moves.
// Town binds it once (bindReach); unbound (Node tests of one piece) everything is in reach and in sight.
import * as T from 'three';
import type {segmentHitsSolid,TagSolid} from './tagOcclusion';

/** Metres from the player to the nearest edge of the thing. */
export const REACH={
 /** gashapon machines */machine:14,
 /** drinks machines */vending:14,
 /** fishing posts, Rosa's market stall */fishing:14,
 /** the stadium's stands and globe kiosks */kiosk:14,
 /** station house and its stamp stand */stamp:15,
 /** townspeople, coaches, volleyball players */npc:15,
 /** a train that can be boarded */train:20,
 ferry:20,
 /** a building with a door: Arcade, Coaches, Museum, Kit Shop, both Konbinis, the stadium's shops */building:25,
 cafe:25,
 /** "What's this position?" on a live match: seen from the touchline */livePlayer:30,
 /** another person's player card (remotePick.ts MAX_M) */player:30,
} as const;
export type ReachKind=keyof typeof REACH;
export type ReachPorts={/** the player's feet */at():{x:number;y:number;z:number};ground(x:number,z:number):number;solids:readonly TagSolid[];/** tagOcclusion.ts segmentHitsSolid (handed in: the warm-up's machines do not load the stadium's boxes) */crosses:typeof segmentHitsSolid};

const SAMPLES=12,/** a ray this far under the ground is behind it */SINK=.25,/** ground this near the target does not hide it */LAST=1,/** a target may stand this deep in a block (a canopy, a shop front) */INSET=1.2;
let ports:ReachPorts|null=null;
type Seen={ox:number;oy:number;oz:number;hx:number;hy:number;hz:number;ok:boolean};
const memo=new Map<unknown,Seen>(),me=new T.Vector3(),local=new T.Ray(),hitAt=new T.Vector3();
/** Sight lines worked out (not remembered) so far: tests / probes. */
export const reachStats={lines:0};
/** Returns the undo, which leaves a newer island's binding alone. */
export function bindReach(p:ReachPorts){ports=p;memo.clear();return ()=>{if(ports===p){ports=null;memo.clear();}};}

/** Is the straight line from o to h clear of the ground and of the blocks? */
function clear(p:ReachPorts,o:T.Vector3,h:T.Vector3,body:boolean){
 const a=p.at();
 const dx=h.x-o.x,dy=h.y-o.y,dz=h.z-o.z,len=Math.hypot(dx,dy,dz);if(len<LAST)return true;
 if(o.y>=p.ground(o.x,o.z)-SINK)for(let i=1;i<=SAMPLES;i++){const t=(i/SAMPLES)*(1-LAST/len);if(o.y+dy*t<p.ground(o.x+dx*t,o.z+dz*t)-SINK)return false;}
 const x0=Math.min(o.x,h.x),x1=Math.max(o.x,h.x),z0=Math.min(o.z,h.z),z1=Math.max(o.z,h.z),y0=Math.min(o.y,h.y),y1=Math.max(o.y,h.y),k=Math.max(0,1-INSET/len);
 for(const q of p.solids){
  if(q.x+q.reach<x0||q.x-q.reach>x1||q.z+q.reach<z0||q.z-q.reach>z1||q.y1<y0||q.y0>y1)continue;
  if(p.crosses(o.x,o.y,o.z,o.x,o.y,o.z,q)||p.crosses(a.x,a.y+1,a.z,a.x,a.y+1,a.z,q))continue;// the camera is tucked into this one, or the player is on its stairs / terrace
  // Someone on a terrace inside a block: as their name tag, it does not hide them. A thing in a block: the block only counts when the line runs INSET metres through it (a machine seen through its shop).
  const inside=p.crosses(h.x,h.y,h.z,h.x,h.y,h.z,q),e=inside?k:1;if(inside&&body)continue;
  if(p.crosses(o.x,o.y,o.z,o.x+dx*e,o.y+dy*e,o.z+dz*e,q))return false;}
 return true;
}
function seen(key:unknown,o:T.Vector3,h:T.Vector3,body=false){
 if(!ports)return true;const m=memo.get(key);
 if(m&&m.ox===o.x&&m.oy===o.y&&m.oz===o.z&&m.hx===h.x&&m.hy===h.y&&m.hz===h.z)return m.ok;
 reachStats.lines++;const ok=clear(ports,o,h,body),n=m??{} as Seen;n.ox=o.x;n.oy=o.y;n.oz=o.z;n.hx=h.x;n.hy=h.y;n.hz=h.z;n.ok=ok;if(!m)memo.set(key,n);return ok;
}
/** Is the player within reach of this box? `inv`: world → the box's own frame (a turned house, a train car). */
export function boxNear(kind:ReachKind,box:T.Box3,inv?:T.Matrix4){
 if(!ports)return true;const a=ports.at();me.set(a.x,a.y,a.z);if(inv)me.applyMatrix4(inv);return box.distanceToPoint(me)<=REACH[kind];
}
/** Metres along the ray to a box in reach and in sight, else Infinity. */
export function boxReach(kind:ReachKind,ray:T.Ray,box:T.Box3,inv?:T.Matrix4):number{
 if(!boxNear(kind,box,inv))return Infinity;
 const r=inv?local.copy(ray).applyMatrix4(inv):ray;if(!r.intersectBox(box,hitAt))return Infinity;
 const d=hitAt.distanceTo(r.origin);// turned, never scaled: the same metres in both frames
 hitAt.copy(ray.direction).multiplyScalar(d).add(ray.origin);return seen(box,ray.origin,hitAt)?d:Infinity;
}
/** Is the player within reach of someone standing at p? */
export function bodyNear(kind:ReachKind,p:{x:number;y:number;z:number}){
 if(!ports)return true;const a=ports.at();return Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z)<=REACH[kind];
}
/** Someone standing at p, seen from `from` at the point aimed at (`hit`; without it their chest). `key`: who they are. */
export function bodyReach(kind:ReachKind,p:{x:number;y:number;z:number},from:T.Vector3,key:string,hit?:T.Vector3){
 return bodyNear(kind,p)&&(hit?seen(key,from,hit,true):seen(key,from,hitAt.set(p.x,p.y+1.2,p.z),true));
}

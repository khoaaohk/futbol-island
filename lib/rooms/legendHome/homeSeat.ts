import {benchSeatFit,BENCH_SEAT_Y} from '@/lib/graphics/npcSeatPose';
import {beanShapeOf} from '@/lib/graphics/beanGearFit';
import {createTrickPose,type TrickArm} from '@/lib/graphics/trickPose';
import type {PlayerRig} from '@/lib/graphics/player';
/**
 * Nando's home: sitting on the edge of the floor, feet over the water. The rig stands `drop` under the boards (its own ground guard keeps every part above its root, so that is how far the boots may hang), the body rests on
 * the boards a hand's breadth in from the edge, the thighs lie over it, the shins hang, both hands lie on the boards beside the hips. Worked out once for the player's own build.
 */
const DROP=.62;
/** The arm that brings a hand to (side * x, y, z) in the rig's frame: the rig's own arm (npcSeatPose.ts restHand has the lap; this one reaches out and back). */
function reach(o:{pelvisY:number;pelvisZ:number;pelvisPitch:number;torsoPitch:number},x:number,y:number,z:number,arm:TrickArm){
 const f=o.pelvisPitch+o.torsoPitch,cf=Math.cos(f),sf=Math.sin(f);let best=Infinity;
 for(let sz=0;sz<=.9;sz+=.04)for(let sx=-.7;sx<=1;sx+=.04)for(let el=-1;el<=0;el+=.05){const wy=-.28-.265*Math.cos(el),wz=-.265*Math.sin(el),ax=-wy*Math.sin(sz),ay=wy*Math.cos(sz),by=ay*Math.cos(sx)-wz*Math.sin(sx),bz=ay*Math.sin(sx)+wz*Math.cos(sx),py=.385+by;
  const d=Math.hypot(.235+ax-x,(o.pelvisY+py*cf-bz*sf-y)*1.6,o.pelvisZ+py*sf+bz*cf-z)-el*-.004;if(d<best){best=d;arm.sx=sx;arm.sz=sz;arm.el=el;}}
 arm.w=1;}
export function edgeSeat(rig:PlayerRig){
 const k=rig.profileScale||1,fit=benchSeatFit(k,beanShapeOf(rig.root)),o=createTrickPose(),top=DROP/k;
 o.pelvisY=fit.pelvisY+(DROP-BENCH_SEAT_Y)/k;o.pelvisZ=-.17/k;o.pelvisPitch=-.05;o.torsoPitch=-.05;o.headPitch=-.02;
 const kz=o.pelvisZ+.42,ky=Math.max(top+.1,o.pelvisY-.06);
 o.legs.forEach((l,i)=>{l.x=(i?1:-1)*.13;l.y=ky-.39;l.z=kz+.02;l.toe=.22;l.w=1;});o.arms.forEach(a=>reach(o,.43,top+.045,o.pelvisZ-.10,a));
 const z0=o.legs[0].z,y0=o.legs[0].y;
 return Object.assign(o,{/** how far the rig's root goes below the boards */drop:DROP,/** The legs swing a little, each in its own time (0 = still). */swing(t:number){o.legs.forEach((l,i)=>{const s=t?Math.sin(t*(i?1.23:1.05)+i*2.2):0;l.z=z0+.07*s;l.y=y0+.02*s*s;l.toe=.22+.12*s;});}});}

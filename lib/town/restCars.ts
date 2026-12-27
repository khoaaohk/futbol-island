import * as T from 'three';
import {lagOn} from '../lagSwitches';

/** PLAY (Dec 27 2026, a CHANGED rule, docs/performance-guide.md "Round 27"): which car keeps the picture of a standing player at 30 a second.
 *  Until then every shown car within 45 m did, a parked one and one behind the camera too, so in town nobody ever rested. Now it is a car that
 *  DRIVES and is in the picture or within `edge` metres of its border: at 6 m/s the island is awake a second before the car drives in. A car that
 *  stood wakes it with its first step. Everything else about the rest stays as it was (field players, a carried truck, input, travel). */
export const REST_CAR={far:45,slow:.05,edge:6,body:2.6} as const;
type RestCar={group:T.Object3D;/** m/s along its route */v:number;/** off its route (a player had the wheel) `driveSpeed` counts */freeDriven:boolean;driveSpeed:number};
/** &lag_restcars=0: the rule of before (any shown car within `far`), to compare inside one build. */
const NEW=lagOn('restcars');
const M=new T.Matrix4(),F=new T.Frustum(),S=new T.Sphere();
export function carKeepsAwake(cars:readonly RestCar[],x:number,z:number,camera:T.Camera):boolean{
 if(!NEW)return cars.some(c=>c.group.visible&&Math.hypot(c.group.position.x-x,c.group.position.z-z)<REST_CAR.far);
 let ready=false;
 for(const c of cars){
  if(!c.group.visible)continue;const p=c.group.position,dx=p.x-x,dz=p.z-z;
  if(dx*dx+dz*dz>=REST_CAR.far*REST_CAR.far||Math.abs(c.freeDriven?c.driveSpeed:c.v)<REST_CAR.slow)continue;
  if(!ready){F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));ready=true;}
  S.center.copy(p);S.radius=REST_CAR.body+REST_CAR.edge;if(F.intersectsSphere(S))return true;
 }
 return false;
}

// THE SEA CAVE, BELOW: what lib/under/underWorld.ts fetches when the cave is on (?shore=1&cave=1): the sums (caveSea.ts) at once, the rock and the trail when one comes near, and lane C's animals into the same group. Jan 2 2027.
import * as T from 'three';
import {ORIGIN} from '../under/stretch';
import type {WaterUniforms} from '../under/water';
import {caveShape,cutWall,rockMaterial,rockMesh,skin,type CaveShape} from './caveRock';
import type {CaveSea,Rock} from './caveSea';
import {dress,type Dress} from './caveDress';
import {dayTint} from './caveLight';
import {createTrail} from './caveTrail';
import type {CaveLife} from './caveLife';
import type {CaveHub,CavePlan,CaveWet,NodeId} from './types';
export {createCaveSea,carver,type CaveSea} from './caveSea';
export {mouthMark} from './caveRock';
type P3={x:number;y:number;z:number};
/** What one can see of the rock from each of its pieces (told by rays in tests/cave-rock.cjs): 0 pool and short way, 1 Glass Hall, 2 Dressing Room, 3 Night Pitch, 4 Garden, 5 Silver Gate, 6 the mouth. */
export const SHOWS:readonly (readonly number[])[]=[[0,1,6,2,3,4,5],[1,0,2,3,4],[2,1,0,3,4],[3,1,4,0,2,5],[4,3,5,6,1,0],[5,4,6,0,3],[6,5,0,4]];
/** ... and through which ways in (points of the plan) it is seen there: if one of them is not in the picture, that piece is not drawn. What is not named here reaches into the same room. */
const VIA:readonly Partial<Record<number,readonly NodeId[]>>[]=[{1:['T1'],2:['T1'],3:['T1','T2'],4:['T1','T2','T3']},{0:['T1'],3:['T2'],4:['T2']},{0:['T1'],3:['T2'],4:['T2']},{1:['T2'],0:['T2','T1'],2:['T2'],4:['T3'],5:['T3','T4']},{3:['T3'],1:['T3','T2'],5:['T4'],6:['T4','T5'],0:['T4','T5']},{4:['T4'],3:['T4','T3'],6:['T5'],0:['T5']},{5:['T5'],4:['T5','T4']}];
/** From so far outside the mouth is drawn; the water hides it beyond. */
const SEEN=70;
/** So far before its place what grows there is drawn. */
const GROWS=1;
/** The plan as the animals see it: they stand on the floor that is drawn. */
export const drawnPlan=(hub:CaveHub,rock:Rock):CavePlan=>({...hub.plan,floorAt:caveShape(hub.plan,rock).bed});
export const wallCut=(hub:CaveHub,rock:Rock)=>{const shape=caveShape(hub.plan,rock);return(w:{p:Float32Array;m:Float32Array;i:Uint16Array})=>cutWall(w,shape);};
export function* caveSteps(U:WaterUniforms,hub:CaveHub,sea:CaveSea,rock:Rock,rays:number):Generator<void,CaveBelow>{const shape=caveShape(hub.plan,rock),s=yield* skin(shape),material=rockMaterial(U,rays);yield;const meshes:T.Mesh[]=[];for(let k=0;k<s.parts.length;k++){meshes.push(rockMesh(s,material,k));yield;}const D=yield* dress(U,shape,s),trail=createTrail(U,hub.plan,D.motes);yield;return below(hub,sea,shape,meshes,material,trail,D);}
export type CaveBelow=CaveWet&{/** The animals (caveLife.ts) join. */join(l:CaveLife):void;size(h:number,fov:number):void;/** The animals, for the sea book. */readonly animals:CaveLife['all']|null;/** Somebody called up in the hall. */call():void;meshes:T.Mesh[];trail:ReturnType<typeof createTrail>;dress:Dress};
function below(hub:CaveHub,sea:CaveSea,shape:CaveShape,meshes:T.Mesh[],material:T.Material,trail:ReturnType<typeof createTrail>,D:Dress):CaveBelow{const group=new T.Group(),E=sea.local('E'),answer={alone:false};let life:CaveLife|null=null,part=0;group.name='under-cave';
 const frustum=new T.Frustum(),lens=new T.Matrix4(),gate=new T.Sphere(new T.Vector3(),8);/** Is every way in between in the picture (or close by)? */const open=(k:number,eye:P3,view?:T.Camera)=>{const v=view&&VIA[part][k];if(v)for(let i=0;i<v.length;i++){const n=hub.plan.nodes[v[i]],x=n.x-ORIGIN.x,y=(n.floor+n.roof)/2,z=n.z-ORIGIN.z,X=x-eye.x,Y=y-eye.y,Z=z-eye.z;const d=X*X+Y*Y+Z*Z;/* from the Glass Hall into the Garden, and back, one sees only from close to the night's door */if(i===0&&d>900&&(part===1&&k===4||part===4&&k===1))return false;if(d<121)continue;gate.center.set(x,y,z);gate.radius=v.length>1?6:8;if(!frustum.intersectsSphere(gate))return false;}return true;};group.add(...meshes,trail.points,trail.weed,...D.meshes.filter(m=>!!m),D.rays,...D.tops);let dusk=-1,night=-1;
 return{group,meshes,trail,dress:D,size:trail.size,join(l){life=l;group.add(l.group);},get animals(){return life?.all??null;},call(){life?.call();},
  frame(t,dt,me,eye,view){const inside=sea.takes(eye.x,eye.y,eye.z)||sea.me.inside,near=inside||Math.hypot(eye.x-E.x,eye.z-E.z)<SEEN;group.visible=near;answer.alone=sea.alone(eye);if(!near)return answer;part=inside?shape.column(eye.x+sea.at.x,eye.z+sea.at.z,0).part:6;if(view&&inside)frustum.setFromProjectionMatrix(lens.copy(view.matrixWorld).invert().premultiply(view.projectionMatrix));const on=SHOWS[part];for(let k=0;k<meshes.length;k++){meshes[k].visible=on.includes(k)&&(!inside||open(k,eye,view));/* what grows: here, and in the next place as soon as one can make it out */const d=D.meshes[k];if(d){const b=d.geometry.boundingSphere!;d.visible=k===part||meshes[k].visible&&b.center.distanceTo(eye as T.Vector3)<b.radius+GROWS;}}
   if(sea.me.dusk!==dusk||sea.me.night!==night){dusk=sea.me.dusk;night=sea.me.night;dayTint(dusk,night);D.hour(dusk,night);}D.rays.visible=inside;D.tops[0].visible=eye.y<0&&(part===0||part===1||part===6);D.tops[1].visible=eye.y<0&&(part===1||part===2);
   const s=me as P3&{breath?:number};if(dt>0)trail.frame(dt,sea.along(me),s.breath??1,sea.me.still);trail.points.visible=trail.weed.visible=inside||Math.hypot(eye.x-E.x,eye.z-E.z)<34;life?.frame(t,dt,me,eye);return answer;},
  dispose(){for(const m of meshes)m.geometry.dispose();material.dispose();trail.dispose();D.dispose();life?.dispose();life=null;if(hub.wet)hub.wet=null;}};}

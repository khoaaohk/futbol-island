// The street vehicles: who drives, and the one material (Nov 18 2026, owner: "improve the looks and feel of each car and truck while keeping down the
// heat"). Every vehicle is ONE merged mesh with ONE material: paint, glass, tyres, trim and lamps are vertex colours. Wheels spin and the front pair
// steers in the vertex shader (a per-vertex pivot in `aPart`, one vec4 uniform per vehicle), and the lamps (head, brake, left and right indicators)
// glow through one more vec4, so none of that costs a draw call, a texture or a buffer upload. The bodies: vehicleShapes.ts. The trains use the same material.
import * as T from 'three';
import type {VehicleStyle} from '../town/vehicleSizes';
export {PART,VEHICLE_TRIANGLES,buildVehicleGeometry} from './vehicleShapes';
export type {VehicleStyle};
/** The street's vehicles by traffic index: style and paint (7 and 8 are the pickups the ball hunt names by colour, coinQuest.ts; the last two live on Coral Cay). */
export const CAR_STYLES:readonly VehicleStyle[]=['sedan','hatch','taxi','wagon','van','hatch','jeep','pickup','pickup','van','wagon'];
export const CAR_PAINTS:readonly string[]=['#d8452f','#3a72d6','#ffd30c','#7fc6a4','#a58bd6','#f0a5a0','#93ad57','#0f92b2','#d4aa00','#5fb0d9','#d97b93'];
/** Of two of a kind, which one: 1 = the second (stripes, the minibus, kit bags on the roof, the gold pickup). */
export const CAR_VARIANTS:readonly number[]=[0,0,0,0,0,1,0,0,1,1,1];
/** From how far away a vehicle draws its light body (m), and how near it must come to get the full one back (apart, so none flickers at the edge). */
export const DETAIL={out:50,back:44} as const;
/** Chooses the body whenever the vehicle is drawn, by its distance from the camera that draws it (nothing runs for one out of view). The shadow is always
 *  the light body's: the same outline for a fifth of the triangles. */
export function detailByDistance(mesh:T.Mesh){
 const g=mesh.geometry,near=g.userData.near as readonly [number,number],far=g.userData.far as readonly [number,number];let close=true;
 mesh.onBeforeRender=(_r,_s,camera)=>{const a=camera.matrixWorld.elements,b=mesh.matrixWorld.elements,x=a[12]-b[12],y=a[13]-b[13],z=a[14]-b[14],reach=close?DETAIL.out:DETAIL.back;close=x*x+y*y+z*z<reach*reach;const body=close?near:far;g.setDrawRange(body[0],body[1]);};
 mesh.onBeforeShadow=()=>g.setDrawRange(far[0],far[1]);
}
/** PART.panto (AAA 4, Island Line pantograph): the arm folds down a little toward its base (aPart.xyz) by uSway.y m at the head, plus
 *  the car's curve lean (the head stays on the wire while the body leans). Height-weighted, so the base frame never moves. */
/** PART.strap (Island Line hand straps, Nov 24 2026): swings about its pivot (aPart.xyz, the strap rail) and glows like the interior
 *  (the left / night channel). Lateral: the car's curve lean, read from the instance matrix (4x the roll, outward). Fore-aft: one
 *  pendulum per train (uSway, from car 0's motion in onBeforeRender: O(1) per draw, no per-strap CPU work). Off with reduced motion. */
const STRAP_ROLL=4,STRAP_W=4.4,STRAP_DAMP=1.6,STRAP_GAIN=.75,STRAP_MAX=.12;
let reducedMotion:MediaQueryList|null|undefined;
const motionOk=()=>{if(reducedMotion===undefined)reducedMotion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;return !reducedMotion?.matches;};
/** One material per vehicle (its own wheel and lamp uniforms), one shader program for all of them.
 *  `wheel` = (cos spin, sin spin, body pitch, steer); `lamp` = (head, brake/tail, indicator: + left / - right, body roll).
 *  The body pitches and rolls on its suspension (the group's rotation); the wheel vertices take those two small angles back out
 *  (y += z*pitch - x*roll about the wheel centre), so the tyres stay on the road. Pass 0, 0 when the tilt is the ground's (a ramp). */
export function createVehicleMaterial(){
 const wheel=new T.Vector4(1,0,0,0),lamp=new T.Vector4(0,0,0,0),sway=new T.Vector4(0,0,0,0);
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.7});
 // the strap pendulum (only for a geometry that has straps: trainCarModel sets userData.straps): car 0's speed from its instance
 // position, a smoothed acceleration, a damped spring toward the swing that acceleration gives (braking: straps swing forward)
 let pt=-1,px=0,pz=0,ps=0,acc=0,th=0,om=0,dx=0,dz=1;
 material.onBeforeRender=(_r,_s,_c,geo,obj)=>{
  if(!geo.userData.straps||!(obj as T.InstancedMesh).isInstancedMesh)return;
  if(!motionOk()){sway.x=sway.z=sway.w=0;pt=-1;return;}
  const now=performance.now()/1000,dt=now-pt;if(dt<.004&&pt>=0)return;// a second pass in the same frame
  const e=(obj as T.InstancedMesh).instanceMatrix.array,x=e[12],z=e[14];
  if(pt<0||dt>.3||Math.hypot(x-px,z-pz)>8){pt=now;px=x;pz=z;ps=acc=th=om=0;sway.x=sway.z=0;sway.w=1;return;}
  const mx=x-px,mz=z-pz,d=Math.hypot(mx,mz),sp=d/dt;if(d>1e-4){dx=mx/d;dz=mz/d;}
  acc+=((sp-ps)/dt-acc)*(1-Math.exp(-5*dt));ps=sp;pt=now;px=x;pz=z;
  const want=Math.max(-STRAP_MAX,Math.min(STRAP_MAX,-acc*STRAP_GAIN/9.8));
  om+=(-STRAP_W*STRAP_W*(th-want)-STRAP_DAMP*om)*dt;th=Math.max(-.18,Math.min(.18,th+om*dt));sway.x=dx*th;sway.z=dz*th;sway.w=1;};
 material.onBeforeCompile=shader=>{
  shader.uniforms.uWheel={value:wheel};shader.uniforms.uLamp={value:lamp};shader.uniforms.uSway={value:sway};
  shader.vertexShader='attribute vec4 aPart;\nuniform vec4 uWheel;\nuniform vec4 uLamp;\nuniform vec4 uSway;\nvarying float vGlow;\n'+shader.vertexShader
   .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
float fiW=aPart.w;
bool fiWheel=fiW>.5&&fiW<2.5;bool fiSteer=fiW>1.5&&fiW<2.5;
if(fiWheel){objectNormal.yz=vec2(objectNormal.y*uWheel.x-objectNormal.z*uWheel.y,objectNormal.y*uWheel.y+objectNormal.z*uWheel.x);
 if(fiSteer)objectNormal.xz=vec2(objectNormal.x+objectNormal.z*uWheel.w,objectNormal.z-objectNormal.x*uWheel.w);}`)
   .replace('#include <begin_vertex>',`#include <begin_vertex>
if(fiWheel){vec3 fiQ=transformed-aPart.xyz;fiQ.yz=vec2(fiQ.y*uWheel.x-fiQ.z*uWheel.y,fiQ.y*uWheel.y+fiQ.z*uWheel.x);
 if(fiSteer){float fiC=1.-.5*uWheel.w*uWheel.w;fiQ.xz=vec2(fiQ.x*fiC+fiQ.z*uWheel.w,fiQ.z*fiC-fiQ.x*uWheel.w);}
 transformed=aPart.xyz+fiQ;transformed.y+=aPart.z*uWheel.z-aPart.x*uLamp.w;}
#ifdef USE_INSTANCING
if(fiW>6.5&&fiW<7.5&&uSway.w>.5){vec3 fiQ=transformed-aPart.xyz;float fiR=${STRAP_ROLL.toFixed(2)}*instanceMatrix[0].y,fiF=dot(instanceMatrix[2].xyz,uSway.xyz),fiCr=cos(fiR),fiSr=sin(fiR),fiCf=cos(fiF),fiSf=sin(fiF);
 fiQ.xy=vec2(fiQ.x*fiCr-fiQ.y*fiSr,fiQ.x*fiSr+fiQ.y*fiCr);fiQ.zy=vec2(fiQ.z*fiCf-fiQ.y*fiSf,fiQ.z*fiSf+fiQ.y*fiCf);transformed=aPart.xyz+fiQ;}
#endif
#ifdef USE_INSTANCING
if(fiW>7.5){float fiH=clamp((transformed.y-aPart.y)/.6,0.,1.);transformed.y-=fiH*(uSway.y+abs(instanceMatrix[0].y)*.7);transformed.z+=fiH*(uSway.y+abs(instanceMatrix[0].y)*.7)*.35;}
#endif
vGlow=fiW<2.5||fiW>7.5?0.:fiW<3.5?uLamp.x:fiW<4.5?uLamp.y:fiW<5.5||fiW>6.5?max(uLamp.z,0.):max(-uLamp.z,0.);`);
  shader.fragmentShader='varying float vGlow;\n'+shader.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;','vec3 totalEmissiveRadiance = vColor.rgb * vGlow;');
 };
 material.customProgramCacheKey=()=>'street-vehicle-v7';
 return {material,wheel,lamp,sway};
}
/** Triangles in the buffers (a street vehicle holds two bodies: see its userData.near and .far). */
export const triangleCount=(g:T.BufferGeometry)=>(g.index?g.index.count:g.getAttribute('position').count)/3;

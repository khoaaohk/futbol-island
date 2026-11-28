import * as T from 'three';
import {SUN_OFFSET} from '../graphics/islandShadows';
/** Comic look, train interior (Nov 28): the low sun through the windows at Sunset: warm window-shaped patches on the floor and the
 *  benches of the side away from the sun, for the ridden / close-up cars only: one small additive instanced mesh (a car of patches:
 *  trainCarModel.ts buildSunPatchGeometry), mirrored to the sun's side by the instance matrix, faded by how squarely the sun meets
 *  the car's side, by the tunnel shade and out toward Night; not drawn outside Sunset. At Night (and in the tunnel) a second one
 *  draws the ceiling lamps' warm pools on the floor and the benches (trainCarModel.ts buildLampPoolGeometry). No light, texture or shadow. */
export function createLightPatches(geo:T.BufferGeometry,max:number,name:string,opacity:number){const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false,opacity});
 const mesh=new T.InstancedMesh(geo,mat,max);mesh.name=name;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;mesh.renderOrder=1;
 const cl=new T.Color();let n=0;
 return {mesh,begin(){n=0;},put(m:T.Matrix4,f:number){if(f<=.02||n>=max)return;mesh.setMatrixAt(n,m);mesh.setColorAt(n++,cl.setScalar(f));},
  end(){if(mesh.count!==n)mesh.count=n;const v=n>0;if(mesh.visible!==v)mesh.visible=v;if(v){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}},
  dispose(){geo.dispose();mat.dispose();mesh.dispose();}};}
/** The sun's horizontal bearing (unit), and the mirror that puts a car's patches on its other side. */
export const SUN_H=(()=>{const l=Math.hypot(SUN_OFFSET[0],SUN_OFFSET[2])||1;return [SUN_OFFSET[0]/l,SUN_OFFSET[2]/l] as const;})(),MIRROR_X=new T.Matrix4().makeScale(-1,1,1);

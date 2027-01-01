import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
/**
 * The 16 island gashapon machines (12, plus the DRIP FC Stadium four since Nov 13 2026) (round 2, Nov 8 2026; docs/gashapon-design.md; placement lib/gashapon/machines.ts). Built
 * inside buildTown from the one shared machine (lib/graphics/gashaponMesh.ts):
 *  - every solid piece goes through the town's `put` (palette colour, casting shadows), so the batching pass folds it into the
 *    SAME 50 m vertex-colour paint batch as the rest of that cell: no new draw call, no new material;
 *  - the glass globes share ONE transparent material (no shadow), merged per 50 m cell by the same pass: one extra draw for a
 *    cell with machines (a Konbini pair is one), frustum- and distance-culled with the rest of the town;
 *  - each cabinet's footprint becomes an obstacle (players and the ball stop at it).
 * Night (Nov 13 2026, lib/graphics/machineNightGlow.ts): the cream front panels glow in their paint batch and the globes' shared glass
 * glows softly, both with the shared night factor. No lights, no textures, no animation, no per-frame work. Each piece carries `userData.gashaponId`, so after batching world.ts
 * knows each machine's vertex runs (`gashaponStatic.hide/show`): the machine you open is swapped for its animated live copy
 * (lib/graphics/gashaponLive.ts) and folded back when you leave.
 */
import * as T from 'three';
import {groundLift,heldBack} from './elevation';
import {footToGround} from './elevationDrape';
import type {Obstacle} from './simulation';
import {islandGashaponMachines} from '../gashapon/machines';
import {gashaponPieces,gashaponBases,disposeBases,gashaponGlassMaterial,gashaponFootprint} from '../graphics/gashaponMesh';
import {comicOn} from '../graphics/comicLook';
import {glowSpot} from './comicProps';

export type GashaponWorldTools={
 put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;
 town:T.Group;obstacles:Obstacle[];materials:T.Material[];
};
export function* buildGashaponProps__steps(t:GashaponWorldTools){
 const glass=gashaponGlassMaterial();if(paceDue())yield;t.materials.push(glass);if(paceDue())yield;
 const b=gashaponBases(),machines=islandGashaponMachines().map(m=>{const back=heldBack(m.x,m.z);return back?{...m,y:m.y-back}:m;})/* ?shore=1 */;if(paceDue())yield;
 machines.forEach((m,i)=>{
  for(const piece of gashaponPieces(m,i,b)){
   if(piece.glass){const mesh=new T.Mesh(piece.geometry,glass);mesh.position.set(m.x,m.y,m.z);mesh.rotation.y=m.yaw;mesh.castShadow=false;mesh.receiveShadow=false;mesh.name='gashapon-glass';mesh.userData.gashaponId=m.id;t.town.add(mesh);continue;}
   const mesh=t.put(piece.geometry,piece.color,m.x,m.y,m.z);mesh.rotation.y=m.yaw;mesh.castShadow=true;mesh.userData.gashaponId=m.id;if(m.onSlope){mesh.updateMatrixWorld(true);if(new T.Box3().setFromObject(mesh).min.y-m.y<.03){mesh.geometry=mesh.geometry.clone();footToGround(mesh,groundLift);}}/* on a grade the base meets the ground all round */if(piece.glow)mesh.userData.machineGlow=[piece.glow,false];// the front panel glows at night (machineNightGlow.ts)// world.ts keeps its vertex runs (gashaponStatic: the open machine swaps to its live copy)
  }
  t.obstacles.push(gashaponFootprint(m));
  // Comic look: a small warm pool in front of each machine at Sunset / Night (the island's one instanced pool draw, comicProps.glowSpot).
  if(comicOn())glowSpot(m.x+Math.sin(m.yaw)*.75,m.y+1.1,m.z+Math.cos(m.yaw)*.75,m.y+.035,1.1);
 });if(paceDue())yield;
 disposeBases(b);if(paceDue())yield;
 return {machines:machines.length};
}
/** title-smooth: the same build in one call (other callers, tests); the warm uses buildGashaponProps__steps. */
export function buildGashaponProps(...a:Parameters<typeof buildGashaponProps__steps>){return drainSteps(buildGashaponProps__steps(...a));}

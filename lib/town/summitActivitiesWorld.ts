/**
 * The Summit Isle activities' static props (Oct 12 2026): the Summit Kick start post by the pitch's gate. Built inside buildTown
 * like the island itself, so the pieces join the same 50 m static batches (no animation, no per-frame work) and their footprints
 * become obstacles. Placement is computed from summitIsle.ts at build time (lib/town/summitKick.ts kickLayout), the same function
 * the runtime (lib/graphics/summitActivities.ts) uses for its prompt. The lookout telescope's stand was removed (Oct 14 2026, user:
 * "let's remove the telescope entirely"); the zipline's tower stands on its spot (lib/town/ziplineWorld.ts).
 */
import * as T from 'three';
import type {Obstacle} from './simulation';
import {kickLayout} from './summitKick';
import {summitGround} from './summitIsle';
import {buildBallCannonProps} from './ballCannonWorld';
import {flatBoard} from '../graphics/softBox';import {bothFaces} from './signPosts';

type Mesh=T.Mesh;
export type SummitActivityTools={
 box:(w:number,h:number,d:number,c:string,x:number,y:number,z:number)=>Mesh;
 cylinder:(r:number,h:number,c:string,x:number,y:number,z:number)=>Mesh;
 put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>Mesh;
 sign:(text:string,w:number,h:number,x:number,y:number,z:number,bg?:string,ink?:string,rotation?:number)=>Mesh;
 obstacles:Obstacle[];
};
const POST='#8b6a4a',GREEN='#294f43',SUNSET='#ef7d3c';

export function buildSummitActivityProps(t:SummitActivityTools){
 const {box,cylinder,put,sign,obstacles}=t;
 // ---- Summit Kick start post: a timber post, a sunset-orange hoop on top and a sign facing the trail (south).
 const k=kickLayout().post,kg=summitGround(k.x,k.z);
 cylinder(.08,2.3,POST,k.x,kg+1.15,k.z);
 for(const s of [1,-1])put(flatBoard(1.84,.64,.07),'#9d805b',k.x,kg+1.72,k.z+s*.055);bothFaces(sign('SUMMIT KICK',1.7,.5,k.x,kg+1.72,k.z+.1,GREEN,'#ffd27a'),.2);/* one plank on each side of the post */
 {const ring=put(new T.TorusGeometry(.32,.06,6,18),SUNSET,k.x,kg+2.62,k.z);ring.castShadow=false;}
 // A flower pot by the post (Dec 22 2026; it was a ball crate, puffed so far that it stood on a point with its two balls like eyes on it):
 // a tapered clay pot with a rim, its foot in the ground, one low cushion of leaves and four blooms.
 {const px=k.x+.55,pz=k.z+.2;put(new T.CylinderGeometry(.23,.165,.52,10,1,true),'#bd7657',px,kg+.1,pz);put(new T.CylinderGeometry(.265,.255,.08,10),'#cf8a68',px,kg+.36,pz);
  put(new T.IcosahedronGeometry(.23,0).scale(1,.62,1),'#5b895e',px,kg+.46,pz);
  for(const [dx,dy,dz,c] of [[-.13,.6,.06,'#e9a3a0'],[.12,.61,.09,'#f4d35e'],[.02,.66,-.1,'#f6f1e7'],[.01,.54,.2,'#e9a3a0']] as const)put(new T.IcosahedronGeometry(.075,0),c,px+dx,kg+dy,pz+dz).castShadow=false;}
 obstacles.push({x:k.x,z:k.z,w:.3,d:.3},{x:k.x+.55,z:k.z+.2,w:.55,d:.45});
 // ---- The Ball Cannon above the north beach (Oct 14 2026, ballCannonWorld.ts): its deck, seat, barrel post and clay trap.
 const cannon=buildBallCannonProps({box,cylinder,put,obstacles});
 return {kickPost:k,cannon};
}

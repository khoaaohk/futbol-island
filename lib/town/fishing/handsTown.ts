/**
 * THE ROD IN THE TOWN (Jan 1 2027, ?hands=1): the one place where the island tells the new button (components/HandToolButton.tsx) what works where the player
 * stands, and where Cast becomes a cast. Town fetches this file only with the switch, calls `update` on its HUD tick (about seven times a second, never per frame)
 * and nothing else. The water is looked at four times a second at most (twice with empty hands), and only after a step or a turn.
 *  reach    rod = anywhere.ts has a cast for here; shovel = on sand. Both no and no reason = the button hides
 *  away     a ride, the water, a flight, a train, a kick, a room: the tool goes back, and a cast that is out ends
 *  platform the four by the bridges (railPlatforms.ts) go up here: mesh, floor, rails, the gap in the kerb
 */
import * as T from 'three';
import {handTool} from '../handTool';
import {countFishStart} from '@/lib/analytics/fishingEvents';
import {insideObstacle,type Obstacle} from '../simulation';
import {registerLandableDeck,swimWall} from '../landableDecks';
import {nearWater,offerCast,onRails,type Ports} from './anywhere';
import {platformDeck,platformGap,platformGeometry,platformSolids,onPlatform,railPlatforms,type RailBox} from './railPlatforms';
import {loadFishingVisuals} from './fishingWorld';
import type {FishingSessionApi} from './fishingSession';

/** What Town knows of the player at this moment. */
export type Here={x:number;z:number;/** height of the feet */y:number;yaw:number;
 /** not on foot: a ride, the water, the air, a train, a zip line, a seat, a room */away:boolean;
 /** in the middle of a jump or a fall, or under a menu: nothing is asked and nothing changes */wait:boolean;/** a tall screen */phone:boolean};
export type TownPorts={scene:T.Scene;session:FishingSessionApi;obstacles:readonly Obstacle[];/** the walk's own list: the platforms' rails go in and out */roofObstacles:RailBox[];
 buildings:readonly {x:number;z:number;w:number;d:number;height:number}[];ground:(x:number,z:number)=>number;
 /** is there a mark to dig here (lib/town/digging reach)? nothing until that code is there */dig?:()=>{shovel:boolean}|null};
const ASK_MS=250,NEAR=45,FAR=150;

export function createHands(o:TownPorts){
 const hand=handTool(),undo:(()=>void)[]=[];let here:Here|null=null,loaded=false,asked=-1e9,last={x:1e9,z:0,y:0,yaw:0},ports:Ports={},filled={x:1e9,z:0};
 // --- the platforms
 const geometry=platformGeometry(),material=new T.MeshStandardMaterial({vertexColors:true,roughness:.85}),mesh=new T.Mesh(geometry,material);mesh.name='rod-platforms';mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.visible=false;mesh.raycast=()=>{};o.scene.add(mesh);
 undo.push(()=>{mesh.removeFromParent();geometry.dispose();material.dispose();});
 const rails=railPlatforms().flatMap(platformSolids);o.roofObstacles.push(...rails);undo.push(()=>{for(const r of rails){const i=o.roofObstacles.indexOf(r);if(i>=0)o.roofObstacles.splice(i,1);}});
 for(const p of railPlatforms())undo.push(registerLandableDeck(platformDeck(p)));
 swimWall.h=onPlatform;swimWall.k=platformGap;undo.push(()=>{swimWall.h=swimWall.k=undefined;});

 /** Only what stands within a cast of here. */
 const near=(h:Here):Ports=>{if(Math.hypot(h.x-filled.x,h.z-filled.z)>12){filled={x:h.x,z:h.z};const by=(b:{x:number;z:number;w:number;d:number})=>Math.abs(b.x-h.x)<NEAR+b.w/2&&Math.abs(b.z-h.z)<NEAR+b.d/2,solids=o.obstacles.filter(by);
   ports={ground:o.ground,walls:o.buildings.filter(by),solid:(x,z)=>solids.some(b=>insideObstacle(x,z,b,.6))};}ports.phone=h.phone;return ports;};
 const put=()=>hand.setBusy(false);
 const ask=(h:Here,now:number)=>{
  if(now-asked<ASK_MS)return;const turn=Math.abs(Math.atan2(Math.sin(h.yaw-last.yaw),Math.cos(h.yaw-last.yaw)));if(Math.hypot(h.x-last.x,h.z-last.z)<.35&&Math.abs(h.y-last.y)<.3&&turn<.25)return;
  asked=now;last={x:h.x,z:h.z,y:h.y,yaw:h.yaw};
  const stand={x:h.x,z:h.z,y:h.y,yaw:h.yaw},shovel=!!o.dig?.()?.shovel;
  // the cheap question first: inland there is nothing to ask. Not on the rails: the platforms beside them are for fishing
  const rod=!onRails(stand)&&nearWater(h.x,h.z)&&!!offerCast(stand,{...near(h),quick:true}).cast;
  if(rod)void loadFishingVisuals().then(()=>{loaded=true;});/* the fishing code comes as the button does, so the first cast does not wait for it */
  hand.setReach({rod,shovel});
 };
 const cast=()=>{const a=here&&!here.away?offerCast(here,near(here)):null;if(!here||!a?.cast){last.x=1e9;hand.setBusy(false);if(here&&!here.away)hand.setReach({...hand.view().reach,rod:false});return;}
  const at={...here};countFishStart();hand.setBusy(true);o.session.startCast({...a.cast,stands:()=>!!here&&!here.away&&Math.abs(here.y-at.y)<1.5});};
 undo.push(hand.onUse(t=>{if(t!=='rod')return;if(loaded){cast();return;}hand.setBusy(true);void loadFishingVisuals().then(()=>{loaded=true;if(hand.view().tool==='rod')cast();});}));
 undo.push(hand.subscribe(()=>{if(!hand.view().tool)return;last.x=1e9;/* ask afresh when it is over */}));
 undo.push(o.session.subscribe(()=>{if(hand.view().tool==='rod')hand.setBusy(o.session.getView().active);}));
 return {
  /** On Town's HUD tick. */
  update(h:Here,now:number){here=h;
   const show=railPlatforms().some(p=>Math.abs(p.x-h.x)<FAR&&Math.abs(p.z-h.z)<FAR);if(mesh.visible!==show)mesh.visible=show;
   if(h.away){if(hand.view().tool)put();hand.setReach({rod:false,shovel:false});last.x=1e9;return;}
   if(h.wait||hand.view().busy)return;ask(h,now);},
  /** A kick: both hands, or rather both feet, are needed. */
  kick(){/* nothing is carried about any more */},
  dispose(){put();hand.setReach({rod:false,shovel:false});for(const f of undo.reverse())f();},
 };
}
export type Hands=ReturnType<typeof createHands>;

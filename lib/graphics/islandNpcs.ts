import {createCourtFreestyle,linkFreestylePair} from './courtFreestyle';
import {FREESTYLE_PAIRS} from './freestyleRoutine';
import {elevationOn,groundLift} from '../town/elevation';
import {drawnY} from '../town/drawnFloor';
import {CAFE_NPC_ROUTES,onCafeRoute} from '../town/cafeRoutes';
import {applyTruckProtest} from './truckReactions';
import * as T from 'three';
import {LOWEST_TIER,effectiveTier,heatOptions} from './heatTier';
import {AR_TRACKS,STADIUM_BALL,STADIUM_NPC_ROUTES,stadiumNpcBudget,stadiumNpcShown,viewingCrowd} from '../town/stadiumNpcs';
import {dressDripMascot} from './dripMascot';
import type {BallReactions} from './ballReactions';
import {createNpcRide} from './npcRide';
import {createPlayer,releaseRigPart} from './player';
import {createNpcActivity} from './npcActivity';
import {advanceNpcRoutines,createNpcRoutine,safeNpcPath} from '../town/npcBehavior';
import {DEFAULT_CUSTOMIZATION} from '../town/customization';
import {npcDress} from '../town/beanLooks';
import {NPC_DIALOGUES,type NpcDefinition} from '../town/npcDialogues';
import {comicPlates,drawTag,npcKind,solidPlate} from './comicPlates';
import {pickTagFocus,tagFit} from './npcTagFocus';
import {npcSeatPose,loungeIdle} from './npcSeatPose';
import {copyTrickPose,createTrickPose} from './trickPose';
import type {SwimRigPose} from './swimPose';
import {createNpcSwim,stepNpcSwim,NPC_SWIM_ROOT_Y,type NpcSwimState} from '../town/npcSwim';
import {beanShapeOf} from './beanGearFit';
import {AGE_PROFILES} from '../town/townsfolkCast';
import {applyHighFive} from './highFivePose';
import {HIGH_FIVES,highFiveSkill} from '../town/highFive';
import type {SkillMotion} from './skillMoves';
import {EMOTE,NPC_STEP_SPEED,emoteSeconds,npcStepDistance} from '../town/emoteReact';import {applyEmoteArms,applyEmoteMove,emoteBody} from './emotePose';
import {lagOn} from '../lagSwitches';
import {applyApplause,applyCelebrationArms,applyRideEmote} from './celebrations';import {bodyNear,bodyReach} from '../town/reach';import {npcIxAt,type NpcIx,type NpcScript} from '../town/npcEmoteSets';import {actorMotion,type ActorPose,type BallRigMotion} from '../town/emotePass';import {SEAT_TIMES,createSeatSM,openFront,seatFacing,standUp as seatStandUp,stepSeat} from '../town/npcStandUp';import {moveAnswerAt,moveAnswerFor,type MoveAnswer,type MoveAnswerOut} from '../town/moveEmotes';
type Position={x:number;y:number;z:number};
type Placement={isWalkable:(x:number,z:number)=>boolean;heightAt:(x:number,z:number)=>number};
/** Heat pass 5: a townsperson's appearance is set once and never takes a costume, so the classic body meshes the bean skin hides
 * (userData.beanHidden) can never show again. Their geometry data (≈ 0.37 MB per townsperson, ≈ 25 MB for the 66) is released
 * for one shared empty geometry. Picking already ignores hidden meshes; joints (Groups) and the bean meshes are untouched.
 * Heat audit Sep 30 2026: their matrices are frozen too, so the renderer's per-frame matrix refresh no longer recomposes and multiplies
 * ~3,100 of them (it still visits them; they have no children). */
const RELEASED=new T.BufferGeometry();
function releaseHiddenClassic(root:T.Object3D){root.traverse(o=>{if(o instanceof T.Mesh&&o.userData.beanHidden&&o.geometry!==RELEASED){releaseRigPart(root,o.geometry);o.geometry=RELEASED;o.matrixAutoUpdate=false;o.matrixWorldAutoUpdate=false;}});detachClassic(root);}
/** NPC heat fix 2 (Oct 12 2026, user-approved): the classic parts above are also taken OFF the scene graph, so the renderer's
 * matrix refresh, render-list build and shadow traversal no longer visit them (≈ 37 of a townsperson's ≈ 60 objects: the 35
 * released meshes, the hidden classic jersey with its shirt-number decal, and the classic long-hair group). A part counts as
 * classic-only when the bean skin flagged it (userData.beanHidden), or it is a hidden non-bean mesh whose children are all
 * classic-only, or it is the classic long-hair group. Joints (Groups the bean skin reads), bean meshes (userData.beanPart, even a
 * hidden bean hat) and everything added later (name tag, glow shells, activity props) stay. The detached parts keep their
 * materials in the rig's lists (rig.dispose frees them); their geometry is the shared empty RELEASED one or the rig's own spine
 * surface / number decal (also freed by rig.dispose). Nothing re-shows them: a townsperson's appearance is set once (no costume,
 * no setAppearance/setShirtNumber later), so the skin's restore never runs; picking, the name tag, npcShadowBatch (skips
 * beanHidden and hidden meshes) and the onboarding glow (shells only on what is in the graph) see only the drawn parts. */
const classicOnly=(o:T.Object3D):boolean=>o.userData.beanHidden===true||(o instanceof T.Mesh&&!o.visible&&!o.userData.beanPart&&o.children.every(classicOnly))||(o.name==='female-long-hair'&&o.children.every(classicOnly));
function detachClassic(root:T.Object3D){const off:T.Object3D[]=[];const visit=(o:T.Object3D)=>{for(const child of o.children){if(classicOnly(child))off.push(child);else visit(child);}};visit(root);for(const o of off)o.removeFromParent();return off.length;}
/** NPC heat fix 1 (Oct 12 2026, user-approved): beyond FAR_POSE metres (from the player, like the older 32 m rule) a walking or
 * idle townsperson solves its pose at 10 Hz. The ticks are phase-locked to one shared clock with a per-townsperson offset
 * (poseSlot, golden-ratio spread over the 0.1 s step), so about a third of them pose on any 30 fps frame and the spread never
 * collapses (a per-entry timer reset on pose drifts into lock-step after frame-time hiccups). The root still follows the route
 * position every frame, so it glides smoothly; only the skeletal solve is spaced out (poseDt carries the time since the last
 * solve, so gait phase is unchanged). Riders and runners (travel), stunned townsfolk, truck witnesses and anyone within FAR_POSE
 * pose every frame; court freestylers keep the older 32 m rule (their ball follows the solved feet). */
const FAR_POSE=20,POSE_HZ=10,MOVING_RANGE=35;const FAR_POSE_M=FAR_POSE;
/** lag_npc: on-screen townsfolk farther than this from the player step their routines every 2nd frame. */
export const LAG_NPC_FAR_M=60;
/** lag_rigoff (LAG-RIGS-DEC2): the townsfolk's shadow volume reaches this far below a townsperson's own feet (viewGate); the old sweep went to y = -8. */
export const LAG_RIG_SHADOW_DROP=3;
/** lag_rigfar (LAG-RIGS-DEC2, owner Dec 2: "only animate when the user is near"): beyond the first distance from the player a townsperson's
 * pose is solved at RIGFAR_HZ (every 4th frame at 30 fps, instead of POSE_HZ = every 3rd), beyond the second the pose is held (the body
 * still glides along its path; the held pose is the last solved frame, so nothing pops); within FAR_POSE (20 m) every frame as before.
 * Defaults from the on-screen size measurement (iPhone 15 Plus): about 48 px tall at 88 m, 24 px at 170 m; `&lag_rigfar_m=a,b` tries
 * other distances. Never: anyone near / talking / stunned / riding or running (travel) / truck witnesses / court freestylers (as POSE_HZ). */
export const RIGFAR_HZ=7.5;
export function rigFarMetres(q?:string):[number,number]{const d:[number,number]=[88,170];try{const v=new URLSearchParams(q??(typeof window!=='undefined'?window.location.search:'')).get('lag_rigfar_m');if(!v)return d;const [a,b]=v.split(',').map(Number);return a>=FAR_POSE_M&&b>=a?[a,b]:d;}catch{return d;}}
/** The pose rate for a townsperson that may be thinned (beyond FAR_POSE): 0 = hold the last pose. */
export function rigFarHz(distance:number,on:boolean,far:[number,number],baseHz:number):number{return !on||distance<=far[0]?baseHz:distance<=far[1]?RIGFAR_HZ:0;}
/** Emote answer (user, Oct 22 2026): a raised arm for Wave / High five, a hop for Cheer / Well played; nothing while idle or with reduced motion (the bubble stays). */
const HF_SKILL={type:'highFive' as const,progress:0,side:-1 as -1|1},HF_MOTION={skill:HF_SKILL as SkillMotion};
/** The townsperson's half of Pass it / Juggle with me (lib/town/emotePass.ts): the rig's own strike (wind-up, planted foot, swing through, ball released on the contact frame), the trap and the keep-up touches. Reused object: no allocation per frame. */
const PASS_MOTION:BallRigMotion&{lookX:number;lookY:number;lookZ:number;strikeX:number;strikeZ:number}={lookX:0,lookY:.3,lookZ:0,strikeX:0,strikeZ:.5};
function npcPassMotion(a:ActorPose|null,ball:{x:number;y:number;z:number},scale:number,reduced:boolean){
 if(!a||reduced)return null;const m=PASS_MOTION;
 actorMotion(a,0,m);m.lookX=ball.x;m.lookY=ball.y;m.lookZ=ball.z;m.strikeZ=.5/Math.max(.1,scale);return m;
}
function npcEmoteMotion(fx:{kind:number;age:number;v:number},reduced:boolean):{called?:number;jump?:{progress:number;height:number};skill?:SkillMotion}|null{
 // a high five sequence poses the arms itself (lib/graphics/highFivePose.ts); its arcade windows (highFive / fistBump) go through the rig's skill layer
 if(fx.kind>=0&&!reduced&&fx.v>=0)return highFiveSkill(HF_SKILL,fx.v,1,fx.age)?HF_MOTION:null;
 if(fx.kind<0||reduced||fx.v>=0)return null;
 const b=emoteBody(fx.kind,fx.age,emoteSeconds(fx.kind));
 return b.jump?{jump:b.jump}:{called:b.called};
}
/** A swimmer's rig pose from its loop state (npcSwim.ts); a wave hello while someone is close. No allocation. */
function npcSwimPose(p:SwimRigPose,s:NpcSwimState,hello:boolean){p.kind=s.kind;p.phase=s.phase;p.effort=s.effort;p.wave=hello?1:s.wave;p.bob=s.bob;return p;}
/** fastload-1 (fl_npcs): townsfolk whose home is farther than `nearM` from `from` are placed / rigged after frame 0 (fillFar). Only
 *  plain walkers are deferred: boat decks (floor), swimmers, freestylers and the assistant referees are always made at once, so the
 *  lists derived from them below stay whole. Without `defer` the townsfolk are made exactly as before (same order, same indices). */
export type NpcDefer={from:{x:number;z:number};nearM:number};
/** town-bake (P3, lib/town/townBake.ts): `plan` = the bake's placement decisions (3 ints per NPC_DIALOGUES index: spot step, wander
 *  mask, travel line); the floats are rebuilt with the same expressions, so the entries equal the computed ones and isWalkable /
 *  safeNpcPath never run at load. Without `plan` everything is computed as before; the decisions are recorded either way (plan()). */
export function createIslandNpcs(scene:T.Scene,placement:Placement,reactions?:BallReactions,defer?:NpcDefer,plan?:Int32Array|null){
 const codes=new Int32Array(NPC_DIALOGUES.length*3);for(let i=0;i<NPC_DIALOGUES.length;i++){codes[i*3]=-1;codes[i*3+2]=-1;}
 const root=new T.Group();root.name='island-townsfolk';scene.add(root);root.userData.shadowFloorDrop=LAG_RIG_SHADOW_DROP;/* lag_rigoff, read by viewGate */
 const textures:T.Texture[]=[],materials:T.Material[]=[],geometriesOwned:T.BufferGeometry[]=[];
 // Name tags (QA Nov 14 2026, overnight multiplayer round 3 memory pass): only ONE tag is ever visible (shownTag below), yet every
 // townsperson (~200) made its own 512 x 160 canvas, CanvasTexture and SpriteMaterial up front: ~63 MB of canvas pixels per tab, plus a
 // GPU texture left behind for each one ever shown (the tally was 194 canvases = ~80 MB of the island's ~142 MB of textures). Every
 // townsperson keeps its own Sprite (position, scale, raycast id), all sharing this one canvas; the tag is redrawn when it moves to
 // another townsperson (labelOwner).
 const tagCanvas=document.createElement('canvas');tagCanvas.width=512;tagCanvas.height=160;
 const tagTexture=new T.CanvasTexture(tagCanvas);tagTexture.colorSpace=T.SRGBColorSpace;textures.push(tagTexture);
 // owner shot 82 (Nov 25 2026: Malia's tag ran through the café awning): the one shown tag draws over scenery (no depth test, late
 // render order), like the train's talk tag; it only ever shows over the NPC you're beside, so it never floats through a wall far off.
 const tagMaterial=new T.SpriteMaterial({map:tagTexture,depthTest:false,depthWrite:false,toneMapped:!comicPlates()});materials.push(tagMaterial);
 const canTravel=(a:{x:number;y:number;z:number},b:{x:number;y:number;z:number})=>safeNpcPath(a,b,placement.isWalkable,placement.heightAt);
 const makeEntry=(definition:NpcDefinition,index:number)=>{
  const authoredRoute=CAFE_NPC_ROUTES[definition.id];
  // DRIP FC Stadium walkers (lib/town/stadiumNpcs.ts): authored waypoints on the paving, height from the ground; no snap, no jitter loop.
  const stadiumRoute=STADIUM_NPC_ROUTES[definition.id];
  let x=authoredRoute?.[0].x??stadiumRoute?.[0].x??definition.x,z=authoredRoute?.[0].z??stadiumRoute?.[0].z??definition.z;
  const bp=plan?plan.subarray(index*3,index*3+3):null;
  if(bp){if(bp[0]>=0){const radius=bp[0]>>4,angle=bp[0]&15,px=definition.x+Math.cos(angle*Math.PI/8)*radius,pz=definition.z+Math.sin(angle*Math.PI/8)*radius;x=px;z=pz;codes[index*3]=bp[0];}}
  else search:for(let radius=stadiumRoute?13:0;radius<=12&&!authoredRoute&&!definition.pose&&!definition.swim;radius+=1){for(let angle=0;angle<16;angle++){const px=definition.x+Math.cos(angle*Math.PI/8)*radius,pz=definition.z+Math.sin(angle*Math.PI/8)*radius;if(placement.isWalkable(px,pz)){x=px;z=pz;codes[index*3]=radius*16+angle;break search;}}}
  if(definition.floor){x=definition.x;z=definition.z;} // a boat deck (Oct 15 2026): keep the exact spot, never snap ashore
  const rig=createPlayer(`town-npc-${definition.id}`,'home');rig.setAppearance({...DEFAULT_CUSTOMIZATION,character:definition.character,face:definition.face,clothing:definition.clothing,body:definition.body??'balanced'});const dress=npcDress(definition);rig.setBeanLook(dress.look,dress.outfit);releaseHiddenClassic(rig.root);root.add(rig.root);
  if(definition.age&&definition.age!=='adult')rig.setProfile(AGE_PROFILES[definition.age]); // townsfolk cast: children, teens and grandparents (townsfolkCast.ts)
  if(definition.costume==='drip'){const costume=dressDripMascot(rig);if(costume){geometriesOwned.push(...costume.geometries);materials.push(...costume.materials);}}
  rig.root.traverse(object=>{object.userData.npcId=definition.id;});
  const canvas=tagCanvas,texture=tagTexture,material=tagMaterial;// the one shared tag (drawn when shown: labelStatus '' never matches a status)
  const label=solidPlate(new T.Sprite(material));label.visible=false;label.renderOrder=10/* above every train layer (cars use up to 3; owner shot 87) */;label.position.y=2.5;label.scale.set(3.5/rig.profileScale,1.094/rig.profileScale,1);label.updateMatrix();label.matrixAutoUpdate=false;label.userData.npcId=definition.id;rig.root.add(label);
  const position={x,y:authoredRoute?.[0].y??definition.floor?.()??(definition.swim?NPC_SWIM_ROOT_Y:placement.heightAt(x,z)),z};rig.update(x,z,0,0,true);rig.root.position.y=position.y;
  const freestyle=definition.freestyle===undefined?null:createCourtFreestyle(rig,definition.freestyle,definition.id);
  const activity=definition.activity?createNpcActivity(definition.activity,rig):null;
  if(freestyle)freestyle.ball.userData.npcId=definition.id;
  activity?.root.traverse(object=>{object.userData.npcId=definition.id;});
  const ride=definition.travel&&definition.travel!=='run'?createNpcRide(definition.travel,definition.id):null;if(ride)root.add(ride.root);
  const seat=definition.pose?npcSeatPose(definition.pose,rig.profileScale,beanShapeOf(rig.root),definition.lounger):undefined;
  // Swimmers (lib/town/npcSwim.ts): their own loop in the sea, the player's swim poses; never a wander route or a chat walk.
  const swim=definition.swim?createNpcSwim(x,z,definition.swim,index*2.399):null;
  const routine=createNpcRoutine(index,Boolean(activity||freestyle||seat||swim),position);if(seat||swim)routine.socialCooldown=Infinity;if(definition.travel){routine.speed=definition.travel==='run'?2.8:definition.travel==='skateboard'?3.8:4.5;routine.restDuration=.6;routine.socialCooldown=Infinity;}
  if(freestyle)routine.socialCooldown=Infinity;
  if(definition.floor)routine.socialCooldown=Infinity; // a fixed spot (a deck, a stand, the stadium touchline): never walks off to chat
  const route=[{...position}];if(!activity&&!freestyle&&!seat&&!swim&&!definition.floor)for(let step=0;step<4;step++){const angle=index*.7+step*Math.PI/2,point={x:x+Math.sin(angle)*(definition.travel?6:2.5+index%3),z:z+Math.cos(angle)*(definition.travel?6:2.5+index%3),y:position.y};point.y=placement.heightAt(point.x,point.z);if(bp?(bp[1]>>step)&1:canTravel(position,point)){route.push(point);codes[index*3+1]|=1<<step;}}
  if(definition.travel){
   let best:{x:number;y:number;z:number}[]=[];let length=0;
   let bestCode=-1;
   if(bp){if(bp[2]>=0){const dir=bp[2]>>8,angle=dir*Math.PI/4;best=[(bp[2]>>4)&15,bp[2]&15].map((k,j)=>{const sign=j?1:-1,d=k*.5;return k?{x:x+Math.sin(angle)*d*sign,y:position.y,z:z+Math.cos(angle)*d*sign}:{...position};});length=Math.hypot(best[0].x-best[1].x,best[0].z-best[1].z);bestCode=bp[2];}}
   else for(let direction=0;direction<8;direction++){const angle=direction*Math.PI/4;const steps=[0,0];const ends=[-1,1].map((sign,j)=>{let end={...position};for(let d=.5;d<=7;d+=.5){const next={x:x+Math.sin(angle)*d*sign,y:position.y,z:z+Math.cos(angle)*d*sign};if(!canTravel(position,next))break;end=next;steps[j]++;}return end;});const span=Math.hypot(ends[0].x-ends[1].x,ends[0].z-ends[1].z);if(span>length){best=ends;length=span;bestCode=direction*256+steps[0]*16+steps[1];}}
   if(length>1){route.splice(0,route.length,{...position},...best);routine.restDuration=1.2;codes[index*3+2]=bestCode;}
  }
  if(stadiumRoute)route.splice(0,route.length,...stadiumRoute.map(p=>({x:p.x,y:placement.heightAt(p.x,p.z),z:p.z,pause:p.pause})));
  if(authoredRoute){route.splice(0,route.length,...authoredRoute.map(p=>({...p})));routine.speed=.9;routine.socialCooldown=Infinity;
   if(definition.id==='cafe-oren'){routine.waypoint=authoredRoute.findIndex(p=>p.pause===7);Object.assign(position,route[routine.waypoint]);routine.target={...position};rig.root.position.set(position.x,position.y,position.z);}
  }
  return {nIndex:index,routeTravel:authoredRoute?(a:Position,b:Position)=>onCafeRoute(a,b,authoredRoute,routine.waypoint):undefined,id:definition.id,definition,rig,position,home:{x,z},label,activity,freestyle,ride,lastPosition:{x,z},workTime:index*1.7,worker:Boolean(activity||freestyle||seat||swim),seat,seatHeld:0,swim,swimPose:(swim?{w:1,kind:'tread',phase:0,effort:0,fast:0,entry:'feet',shake:0,wave:0,bob:0}:null) as SwimRigPose|null,loungeBase:seat&&definition.pose==='lie'?copyTrickPose(createTrickPose(),seat):null,loungeOn:false,loungeSeed:index*3.7,route,routine,near:false,stunned:false,drop:0,ix:null as {s:NpcScript;age:number}|null,ixOut:{slow:1,arm:-1,armW:0,spin:0,bow:0,nod:0,hop:0,lean:0,yaw:0} as NpcIx,mx:null as {a:MoveAnswer;age:number}|null,mxOut:{slow:1,arm:-1,armW:0,nod:0,look:0} as MoveAnswerOut,head:rig.root.getObjectByName('player-head')??null,baseSpeed:routine.speed,sm:seat&&!definition.floor&&(definition.pose==='bench'||definition.pose==='sit')?createSeatSM(x,z,definition.workYaw??0):null,seatTorso:seat?seat.torsoPitch:0,fx:{kind:-1,age:0,v:-1},fxDur:0,pass:null as ActorPose|null,passBall:{x:0,y:0,z:0},duetBall:null as null|{x:number;y:number;z:number},emoteStep:null as null|{x:number;y:number;z:number},labelStatus:'',labelCanvas:canvas,labelTexture:texture,rigElapsed:0,poseSlot:(index*.618034)%1/POSE_HZ,poseBucket:-1,distance:Infinity,leftShoulder:rig.root.getObjectByName('left-shoulder'),rightShoulder:rig.root.getObjectByName('right-shoulder'),rightElbow:rig.root.getObjectByName('right-elbow')};
 };
 const plainFar=(d:NpcDefinition)=>!!defer&&!d.floor&&!d.swim&&d.freestyle===undefined&&!AR_TRACKS[d.id]&&Math.hypot(d.x-defer.from.x,d.z-defer.from.z)>defer.nearM;
 const farQueue:number[]=[];NPC_DIALOGUES.forEach((d,i)=>{if(plainFar(d))farQueue.push(i);});
 if(defer)farQueue.sort((a,b)=>Math.hypot(NPC_DIALOGUES[a].x-defer.from.x,NPC_DIALOGUES[a].z-defer.from.z)-Math.hypot(NPC_DIALOGUES[b].x-defer.from.x,NPC_DIALOGUES[b].z-defer.from.z));
 const deferred=new Set(farQueue);
 const entries=NPC_DIALOGUES.flatMap((definition,index)=>deferred.has(index)?[]:[makeEntry(definition,index)]);
 const neighborhood:typeof entries=[],frozen=new Set<string>(),entryById=new Map(entries.map(entry=>[entry.id,entry]));
 // Freestyle pairs on the court (freestyleRoutine.ts): one shared timeline, so the ball they pass meets both. `freestyleClock` is
 // the routines' shared clock; it stops while the island is paused (a conversation), like their tricks.
 for(const [a,b] of FREESTYLE_PAIRS){const A=entryById.get(a),B=entryById.get(b);if(A?.freestyle&&B?.freestyle)linkFreestylePair(A.freestyle,B.freestyle,A.position,B.position);}
 let freestyleClock=0,poseClock=0;
 const viewFrustum=new T.Frustum(),viewMatrix=new T.Matrix4(),viewSphere=new T.Sphere();
 /* QA Nov 14 2026: standing next to a townsperson, their name tag could sit right over the player. The shown tag fades (TAG_FADE)
    while its screen box overlaps the player's (feet to head); a few projections a frame for the one shown tag, no allocation. */
 const TAG_FADE=.22,tagC=new T.Vector3(),tagE=new T.Vector3(),meA=new T.Vector3(),meB=new T.Vector3(),camRight=new T.Vector3(),camUp=new T.Vector3();
 const tagOverPlayer=(entry:{position:Position;rig:{profileScale:number}},player:Position,camera:T.Camera)=>{
  camRight.setFromMatrixColumn(camera.matrixWorld,0);camUp.setFromMatrixColumn(camera.matrixWorld,1);const ps=entry.rig.profileScale;
  tagC.set(entry.position.x,entry.position.y+2.5*ps,entry.position.z);tagE.copy(tagC).addScaledVector(camRight,1.75).addScaledVector(camUp,.55);
  tagC.project(camera);tagE.project(camera);if(tagC.z>1||tagC.z<-1)return false;const hw=Math.abs(tagE.x-tagC.x),hh=Math.abs(tagE.y-tagC.y);
  meA.set(player.x,player.y+.05,player.z).addScaledVector(camRight,-.35);meB.set(player.x,player.y+1.75,player.z).addScaledVector(camRight,.35);meA.project(camera);meB.project(camera);
  return Math.min(meA.x,meB.x)<tagC.x+hw&&Math.max(meA.x,meB.x)>tagC.x-hw&&Math.min(meA.y,meB.y)<tagC.y+hh&&Math.max(meA.y,meB.y)>tagC.y-hh;};
 const stats={posed:0,offscreenSkipped:0,slowRoutine:0,moving:0};/* Heat audit Oct 17 2026: townsfolk near, drawn and on screen that are visibly animating (see MOVING_RANGE) */const seenXZ=new Float32Array(NPC_DIALOGUES.length*2).fill(1e9);
 const truckWitnesses=new Map<string,{remaining:number;x:number;z:number}>();
 const reactToTruck=(id:string,x:number,z:number)=>{truckWitnesses.set(id,{remaining:4.8,x,z});};
 // One name tag at a time (user, Oct 1 2026; lib/graphics/npcTagFocus.ts): the closest townsperson, held with the HUD arbiter's
 // 1.5 m hysteresis. `tagFocus` is that choice; `shownTag` is the one label currently visible (null while hidden by the flight /
 // vending close-up rule, a truck protest, or the tagged townsperson being off screen). Labels change visibility only on change.
 type Entry=typeof entries[number];
 let tagFocus:Entry|null=null,shownTag:Entry|null=null,labelOwner:Entry|null=null;
 let tagOcclusion:{update(dt:number,who:unknown,ax:number,ay:number,az:number,cx:number,cy:number,cz:number):boolean;covered?:boolean}|null=null;const tagCam=new T.Vector3();
 const tagEligible=(entry:Entry)=>!entry.stunned&&!isThinned(entry)&&entry.distance<(drawLimit??Infinity);
 // Talk targets the tagged townsperson while it is in Talk range, so the tag always names the one "Talk to …" opens.
 const nearest=(player:Position,maxDistance=6)=>{if(tagFocus&&!reactions?.get('npc:'+tagFocus.id)&&!isThinned(tagFocus)&&Math.hypot(tagFocus.position.x-player.x,tagFocus.position.z-player.z,tagFocus.position.y-player.y)<maxDistance)return tagOcclusion?.covered?null:tagFocus.definition;let best:NpcDefinition|null=null,distance=maxDistance;for(const entry of entries){if(reactions?.get('npc:'+entry.id)||isThinned(entry))continue;const d=Math.hypot(entry.position.x-player.x,entry.position.z-player.z,entry.position.y-player.y);if(d<distance){distance=d;best=entry.definition;}}return best;};
 /** Heat pass 4 (lib/graphics/islandHeat): tier 3 / Battery saver draws and poses ambient townsfolk only within this range. */
 let drawLimit:number|null=null;
 /** Fishing focus mode (lib/graphics/focusMode.ts): townsfolk farther than r from (x, z) hold still (no routine, no posing; still drawn). */
 let focusAt:{x:number;z:number;r:number;still?:boolean}|null=null,stillPasses=0;const heldByFocus=(e:{position:{x:number;z:number}})=>focusAt!==null&&Math.hypot(e.position.x-focusAt.x,e.position.z-focusAt.z)>focusAt.r;
 const fastRoutine:typeof entries=[],slowRoutine:typeof entries=[];let slowRoutineDt=0;
 // lag_npc (lib/lagSwitches.ts, HITCHES-DEC1 item 8): on-screen townsfolk beyond LAG_NPC_FAR_M of the player (not near, stunned, talking,
 // frozen or riding) step their routines every 2nd frame with the two frames' dt: at 60 m+ a phone shows a 1.4 m/s walker's 2-frame
 // step (about 9 cm) as about one CSS pixel; their poses already run at 10 Hz beyond FAR_POSE.
 const lagRigFar=lagOn('rigfar'),rigFar=rigFarMetres();const lagNpc=lagOn('npc'),lagNpcFar=lagOn('npcfar'),farRoutine:typeof entries=[];let farRoutineDt=0,farParity=false;
 // fewerAmbient (visible heat option, OFF by default; lib/graphics/heatTier HEAT_OPTIONS): 40% of townsfolk are not drawn, routined or talkable on phones.
 const thinAmbient=heatOptions().fewerAmbient&&typeof window!=='undefined'&&window.matchMedia('(pointer: coarse)').matches;let thinnedSet:Set<object>|null=null;const thinnedAmbient=(entry:object)=>thinAmbient&&(thinnedSet??=new Set(entries.filter(e=>(e.nIndex%5===1||e.nIndex%5===3)&&!e.definition.floor))).has(entry);
 // DRIP FC Stadium islanders (lib/town/stadiumNpcs.ts): only the first stadiumNpcBudget(phone, tier) by heatRank show, plus the first
 // viewingCrowd(phone, tier) of the public-viewing crowd; the rest are thinned (not drawn, routined or talkable). Read once per update.
 let stadiumCap=Infinity,viewCap=Infinity,saverLow=false;const away=new Set<string>();// Island Line Phase 4: a station islander riding a train (Town setAway) is not drawn, routined or talkable
 const isThinned=(entry:{definition:NpcDefinition})=>(entry.definition.heatRank!==undefined&&!stadiumNpcShown(entry.definition.heatRank,stadiumCap,viewCap))||thinnedAmbient(entry)||(away.size>0&&away.has(entry.definition.id))||(saverLow&&!!entry.definition.saverHidden);
 // Townsfolk on a moving floor (the boat captains, Oct 15 2026): their feet follow the deck's live height (two calls a frame).
 const floored=entries.filter(e=>!!e.definition.floor);
 /** The surf deck's teachers (lib/surf/deckPeople.ts): made when somebody comes near, their words come in a chunk of their own. */
 const add=(d:NpcDefinition)=>{const e=makeEntry(d,entries.length+farQueue.length);entries.push(e);entryById.set(e.id,e);floored.push(e);return e;};
 // DRIP FC Stadium assistant referees (stadiumNpcs AR_TRACKS): side-step along their touchline with the stadium ball's z (clamped to
 // their half), back to their mark with no match; never while talking, stunned or thinned. Two entries, a few multiplies a frame.
 const linesmen=entries.filter(e=>!!AR_TRACKS[e.id]).map(e=>({e,t:AR_TRACKS[e.id],mark:e.position.z}));
 const update=(dt:number,time:number,reduced:boolean,player:Position,paused:boolean,desktop=false,hoveredId:string|null=null,camera?:T.Camera,hideTags=false)=>{
  // Match focus (lib/town/matchFocus.ts): everyone held (r −1) and `still`: after ONE held pass (the name tag hides, every pose stays
  // as drawn) the update returns at once; nothing advances, so nothing jumps when it resumes.
  if(focusAt&&focusAt.still&&focusAt.r<0){if(stillPasses>0){stats.moving=0;return;}stillPasses++;}
  {const tier=effectiveTier();stadiumCap=stadiumNpcBudget(!desktop,tier);viewCap=viewingCrowd(!desktop,tier);saverLow=tier>=LOWEST_TIER;}
  for(const l of linesmen){const e=l.e;if(paused||e.near||e.stunned||isThinned(e)||e.distance>90)continue;const want=STADIUM_BALL.live?Math.min(l.t.max,Math.max(l.t.min,STADIUM_BALL.z)):l.mark,d=want-e.position.z,step=Math.min(Math.abs(d),(STADIUM_BALL.live?3.2:1.2)*Math.min(dt,.1));if(Math.abs(d)>.05)e.position.z+=Math.sign(d)*step;}
  stats.posed=stats.offscreenSkipped=0;for(const e of floored)e.position.y=e.definition.floor!();if(camera){camera.updateMatrixWorld();viewMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);viewFrustum.setFromProjectionMatrix(viewMatrix);}
  for(const entry of entries){entry.distance=Math.hypot(entry.position.x-player.x,entry.position.z-player.z,entry.position.y-player.y);entry.near=entry.distance<7||entry.fx.kind>=0;
   if(entry.swim&&entry.distance<150){/* a swimmer's loop (npcSwim.ts): holds (treads water) while someone is close or it is stunned */const sw=stepNpcSwim(entry.swim,paused?0:dt,reduced,entry.near||entry.stunned);entry.position.x=entry.home.x=sw.x;entry.position.z=entry.home.z=sw.z;entry.position.y=NPC_SWIM_ROOT_Y;}
   if(entry.loungeBase&&entry.seat&&entry.distance<70){/* a sunbather's idles (npcSeatPose.ts loungeIdle): wave, sit up, stretch */const on=loungeIdle(entry.loungeBase,entry.seat,time,entry.loungeSeed,entry.near?entry.routine.waveTime:-1,reduced);if(on||entry.loungeOn)entry.seatHeld=0;entry.loungeOn=on;}
   if(entry.ix){/* a skater / scooter / juggler answers (lib/town/npcEmoteSets.ts): it keeps its route, only its speed dips and then returns */entry.ix.age+=paused?0:dt;if(entry.ix.age>=entry.ix.s.seconds){entry.ix=null;entry.routine.speed=entry.baseSpeed;entry.rig.root.rotation.x=0;}else{npcIxAt(entry.ix.s,entry.ix.age,entry.ixOut);entry.routine.speed=entry.baseSpeed*entry.ixOut.slow;}}
   if(entry.mx){entry.seatHeld=0;/* keeps a seated one posing while it answers */ /* you walked / ran past with a moving emote (lib/town/moveEmotes.ts): it keeps its route, only the run-by five dips its speed for a moment */entry.mx.age+=paused?0:dt;if(entry.mx.age>=entry.mx.a.seconds){entry.mx=null;if(!entry.ix)entry.routine.speed=entry.baseSpeed;}else{moveAnswerAt(entry.mx.a,entry.mx.age,entry.mxOut);if(!entry.ix)entry.routine.speed=entry.baseSpeed*entry.mxOut.slow;}}
   if(entry.sm&&entry.seat){/* a seated townsperson stands up for an emote and sits back down (lib/town/npcStandUp.ts) */const sm=entry.sm;if(sm.state==='reacting'||sm.state==='waiting'){sm.x=entry.position.x;sm.z=entry.position.z;}
   if(sm.state!=='seated'||sm.cool>0){stepSeat(sm,paused?0:dt,entry.fx.kind>=0,entry.distance<SEAT_TIMES.awayRange);if(sm.state!=='seated'){if(sm.state!=='reacting'&&sm.state!=='waiting'){entry.position.x=sm.x;entry.position.z=sm.z;entry.position.y=placement.heightAt(sm.x,sm.z);}entry.near=true;}}
   entry.seat.w=sm.w;entry.seat.torsoPitch=entry.seatTorso+sm.lean;}/* an answering townsperson holds still and faces you, like a near one */if(entry.emoteStep){const st=entry.emoteStep,dx=st.x-entry.position.x,dz=st.z-entry.position.z,len=Math.hypot(dx,dz),stepLen=Math.min(len,NPC_STEP_SPEED*(paused?0:dt));if(len<.05||entry.fx.kind<0)entry.emoteStep=null;else{entry.position.x+=dx/len*stepLen;entry.position.z+=dz/len*stepLen;if(!entry.definition.floor)entry.position.y=placement.heightAt(entry.position.x,entry.position.z);}}entry.stunned=Boolean(reactions?.get('npc:'+entry.id));if(entry.fx.kind>=0){entry.fx.age+=paused?0:dt;if(entry.fx.age>=(entry.fxDur>0?entry.fxDur:entry.fx.v>=0?HIGH_FIVES[entry.fx.v].duration:emoteSeconds(entry.fx.kind))||entry.stunned)entry.fx.kind=-1;}if(entry.fx.kind<0){entry.pass=null;entry.duetBall=null;entry.fxDur=0;}}
  neighborhood.length=0;frozen.clear();
  for(const entry of entries){if(isThinned(entry)||heldByFocus(entry))continue;if(entry.distance<(desktop?112:88)||entry.routine.partner!==null||entry.stunned)neighborhood.push(entry);if(hoveredId!==null&&(entry.id===hoveredId||entry.routine.partner===hoveredId))frozen.add(entry.id);}
  for(const [id,witness] of truckWitnesses){witness.remaining-=paused?0:dt;if(witness.remaining<=0)truckWitnesses.delete(id);else frozen.add(id);}
  // Heat pass 5: townsfolk off screen (frustum + margin) step their routines at 10 Hz (the stepper's own 0.1 s clamp); anyone near,
  // stunned, frozen or in a conversation, and everyone on screen, steps every frame. Posing is already skipped off screen.
  fastRoutine.length=0;slowRoutine.length=0;farRoutine.length=0;
  for(const entry of neighborhood){if(!camera||entry.near||entry.stunned||entry.routine.partner!==null||frozen.has(entry.id)){fastRoutine.push(entry);continue;}
   viewSphere.center.set(entry.position.x,entry.position.y+1.5,entry.position.z);viewSphere.radius=8+Math.max(0,entry.position.y)*1.4;
   (viewFrustum.intersectsSphere(viewSphere)?(lagNpcFar&&entry.distance>LAG_NPC_FAR_M&&!entry.definition.travel?farRoutine:fastRoutine):slowRoutine).push(entry);}
  advanceNpcRoutines(fastRoutine,paused?0:dt,canTravel,frozen,lagNpc);
  farRoutineDt+=paused?0:dt;farParity=!farParity;if(!farParity||!farRoutine.length){if(farRoutine.length)advanceNpcRoutines(farRoutine,farRoutineDt,canTravel,frozen,lagNpc);farRoutineDt=0;}// lag_npc
  freestyleClock+=paused?0:dt;poseClock+=paused?0:dt;slowRoutineDt+=paused?0:dt;if(slowRoutineDt>=.1||!slowRoutine.length){if(slowRoutine.length)advanceNpcRoutines(slowRoutine,slowRoutineDt,canTravel,frozen,lagNpc);stats.slowRoutine=slowRoutine.length;slowRoutineDt=0;}
  for(const id of truckWitnesses.keys())if(id!==hoveredId)frozen.delete(id);
  // Raised ground (?elev=1, lib/town/elevation.ts): a routine walks a straight line between two heights, and a meeting point or a
  // worker's way home keeps the height it set out from, so on a bank a walker ended up to 0.15 m in or over the grass (Reef by the
  // Surf Shop read 0.11 low). Grounded townsfolk on raised ground take the ground's own height. Nothing to do on flat ground.
  if(elevationOn())for(const entry of neighborhood){if(entry.definition.floor||entry.swim||entry.routeTravel||groundLift(entry.position.x,entry.position.z)<=0)continue;const h=placement.heightAt(entry.position.x,entry.position.z);if(Math.abs(h-entry.position.y)<.25)entry.position.y=h;}
  for(const entry of entries){if(frozen.has(entry.id)||heldByFocus(entry))continue;const distance=entry.distance;entry.rig.root.visible=!isThinned(entry)&&distance<(drawLimit??(desktop?96:72));if(entry.ride)entry.ride.root.visible=entry.rig.root.visible&&!entry.stunned;entry.rigElapsed+=paused?0:dt;if(!entry.rig.root.visible&&!entry.stunned)continue;if(camera&&!entry.near&&!entry.stunned){viewSphere.center.set(entry.position.x,entry.position.y+1.5,entry.position.z);viewSphere.radius=5+Math.max(0,entry.position.y)*1.4;if(!viewFrustum.intersectsSphere(viewSphere)){entry.rig.root.position.set(entry.position.x,entry.position.y-entry.drop,entry.position.z);if(entry.ride)entry.ride.root.position.copy(entry.rig.root.position);stats.offscreenSkipped++;continue;}}if(entry.seat&&!entry.near&&!entry.stunned&&entry.seatHeld>=2&&(!entry.sm||entry.sm.state==='seated')&&!truckWitnesses.has(entry.id)){entry.rig.root.position.set(entry.position.x,entry.position.y,entry.position.z);continue;} // a still townsperson holds its solved sit / lie pose (two solves after any wave or bump)
   const hz=entry.freestyle?POSE_HZ:rigFarHz(distance,lagRigFar,rigFar,POSE_HZ),bucket=hz?Math.floor((poseClock+entry.poseSlot)*hz):entry.poseBucket;if(bucket===entry.poseBucket&&!entry.definition.travel&&!entry.stunned&&!truckWitnesses.has(entry.id)&&(entry.freestyle?distance>32&&entry.routine.mode!=='walk'&&entry.routine.mode!=='approach':distance>FAR_POSE)){entry.rig.root.position.set(entry.position.x,entry.position.y-entry.drop,entry.position.z);continue;}entry.poseBucket=bucket;const poseDt=Math.min(entry.rigElapsed,.1);entry.rigElapsed=0;if(entry.seat)entry.seatHeld=entry.near||entry.stunned||truckWitnesses.has(entry.id)?0:entry.seatHeld+1;const r=entry.routine,stunned=reactions?.get('npc:'+entry.id),partner=r.partner===null?undefined:entryById.get(r.partner);
   let facing=entry.near?Math.atan2(player.x-entry.position.x,player.z-entry.position.z):r.mode==='social'&&partner?Math.atan2(partner.position.x-entry.position.x,partner.position.z-entry.position.z):r.mode==='work'?entry.definition.workYaw:undefined;
   if(r.mode==='rest')facing=(entry.definition.workYaw??0)+(reduced?0:Math.sin(r.clock*.35)*.4);
   if(entry.definition.watch&&entry.fx.kind>=0&&entry.distance>=7)facing=entry.definition.workYaw; // a public-viewing fan cheers at the screen, not at you
   if(entry.freestyle?.facing!==undefined)facing=entry.freestyle.facing; // a pair trick: face the partner until the rally ends
   if(entry.definition.travel&&!entry.near){const dx=entry.position.x-entry.lastPosition.x,dz=entry.position.z-entry.lastPosition.z;facing=Math.hypot(dx,dz)>.0001?Math.atan2(dx,dz):entry.rig.root.rotation.y;}
   if(entry.seat){const sf=entry.sm?seatFacing(entry.sm):'seat';if(sf==='seat')facing=entry.definition.workYaw??0;else if(sf==='walk')facing=entry.sm!.walkYaw;} // a still pose keeps its bench / towel heading, even while waving hello
   if(entry.swim)facing=entry.near&&entry.swim.kind==='tread'?Math.atan2(player.x-entry.position.x,player.z-entry.position.z):entry.swim.yaw;
   const witness=truckWitnesses.get(entry.id);if(witness)facing=Math.atan2(witness.x-entry.position.x,witness.z-entry.position.z);
   const speed=poseDt>0?Math.hypot(entry.position.x-entry.lastPosition.x,entry.position.z-entry.lastPosition.z)/poseDt:0;
   entry.freestyle?.prepare(paused||stunned?0:poseDt,!paused&&!stunned&&distance>2.2&&!entry.duetBall,reduced,freestyleClock);/* a two-ball duet with the player: the routine rests, the duet places its ball (below) */
   stats.posed++;entry.rig.update(entry.position.x,entry.position.z,paused||stunned?0:poseDt,witness?time:r.clock,reduced,{...entry.freestyle?.motion,...(entry.seat?{trick:entry.seat}:null),...(entry.swimPose&&entry.swim?{swim:npcSwimPose(entry.swimPose,entry.swim,entry.near&&entry.routine.waveTime<2.1)}:null),travelMode:entry.ride?'scooter':'walk',...(entry.pass?npcPassMotion(entry.pass,entry.passBall,entry.rig.profileScale,reduced):npcEmoteMotion(entry.fx,reduced)),stunAge:stunned?.age,rooftopPose:stunned&&stunned.age>1.85?'dizzy':undefined,facing:entry.pass&&!reduced&&facing!==undefined?facing+entry.pass.turn:facing});
   /* CONTACT-1 (lib/town/drawnFloor.ts): on the ground as it is drawn; on a bench or a lounger (its height is fixed) as before; position stays the walk height */
   entry.drop=entry.definition.floor||entry.swim?0:(entry.position.y-drawnY(entry.position.x,entry.position.z,entry.position.y))*(entry.seat&&(entry.definition.pose!=='sit'||entry.definition.lounger)?1-entry.seat.w:1);entry.rig.root.position.y=entry.position.y-entry.drop;
   if(entry.definition.watch&&entry.head&&!entry.near&&!stunned)entry.head.rotation.x-=.2; // public viewing: eyes up at the big screen
   const working=!witness&&!paused&&!entry.near&&!stunned&&r.mode==='work';if(working)entry.workTime+=poseDt;entry.activity?.update(poseDt,entry.workTime,reduced,working);
   if(!paused&&!stunned&&!reduced&&entry.rightShoulder&&entry.rightElbow){
    if(entry.near&&r.waveTime<2.1&&(!entry.freestyle||distance<=2.2)&&entry.definition.pose!=='lie'&&!entry.swim){entry.rightShoulder.rotation.set(-.25,0,2.15+Math.sin(r.waveTime*10)*.15);entry.rightElbow.rotation.x=-.8;}
    else if(r.mode==='social'&&partner&&((Math.floor(r.age/1.5)%2===0)===(entry.id<partner.id))){entry.rightShoulder.rotation.set(-.55-Math.sin(r.age*5)*.12,0,.3);entry.rightElbow.rotation.x=-.85;}
   }
   if(entry.fx.kind>=0&&entry.fx.v>=0&&!reduced&&!stunned)applyHighFive(entry.rig.root,entry.fx.v,1,entry.fx.age,-1,Math.atan2(player.x-entry.position.x,player.z-entry.position.z),entry.rig.profileScale,Math.hypot(player.x-entry.position.x,player.z-entry.position.z));// the townsperson's half of the player's variation, on the same clock
   if(entry.fx.kind>=0&&entry.fx.v<0&&!reduced&&!stunned&&!entry.pass)applyEmoteArms(entry.rig.root,entry.fx.kind,entry.fx.age,emoteSeconds(entry.fx.kind));
   entry.ride?.update(entry.position.x,entry.position.y-entry.drop,entry.position.z,entry.rig.root.rotation.y,paused?0:poseDt,speed,entry.rig.root.visible&&!stunned);entry.lastPosition.x=entry.position.x;entry.lastPosition.z=entry.position.z;
   if(entry.definition.travel==='skateboard'&&!stunned){entry.leftShoulder?.rotation.set(.15,0,-.25);entry.rightShoulder?.rotation.set(.15,0,.25);}
   if(entry.ix&&!reduced&&!stunned){const o=entry.ixOut,a=entry.ix.age;if(o.arm>=0&&o.armW>0){if(o.arm===5)applyApplause(entry.rig.root,a,o.armW);else if(o.arm===9)applyEmoteArms(entry.rig.root,EMOTE.Thanks,a,entry.ix.s.seconds);else if(o.arm===7)applyEmoteMove(entry.rig.root,EMOTE.Laugh,a,entry.ix.s.seconds);else applyRideEmote(entry.rig.root,o.arm,a,o.armW);}if(o.spin>0)entry.rig.root.rotation.y+=o.spin*Math.PI*2;entry.rig.root.rotation.y+=o.yaw;entry.rig.root.rotation.x=o.bow*.45+o.nod*.12;entry.rig.root.position.y+=o.hop;}
   if(entry.mx&&!reduced&&!stunned){const o=entry.mxOut,a=entry.mx.age;if(o.arm>=0&&o.armW>0){if(o.arm===5)applyApplause(entry.rig.root,a,o.armW);else applyRideEmote(entry.rig.root,o.arm,a,o.armW);}if(entry.head){const want=Math.atan2(player.x-entry.position.x,player.z-entry.position.z),y=entry.rig.root.rotation.y,rel=Math.atan2(Math.sin(want-y),Math.cos(want-y));entry.head.rotation.y+=Math.max(-1.05,Math.min(1.05,rel))*o.look;entry.head.rotation.x-=o.nod*.28;}}/* the head turns to you as you pass, a light answer on the arms */
   if(witness&&!stunned)applyTruckProtest(entry.rig.root,time,reduced);else if(!stunned)entry.rig.root.rotation.z=entry.ix&&!reduced?entry.ixOut.lean:0;/* a sway / wobble answer leans the rider */
   if(entry.duetBall&&entry.freestyle&&!stunned){/* the duet ball in the rig root frame (world -> local, no allocation) */const R=entry.rig.root,b=entry.duetBall,k=1/(Math.abs(R.scale.x)||1),dx=b.x-R.position.x,dy=b.y-entry.position.y,dz=b.z-R.position.z,c=Math.cos(R.rotation.y),si=Math.sin(R.rotation.y);entry.freestyle.ball.position.set((c*dx-si*dz)*k,dy*k,(si*dx+c*dz)*k);}
   reactions?.apply('npc:'+entry.id,entry.rig.root,reduced);
  }
  // Heat audit Oct 17 2026: how many townsfolk within MOVING_RANGE metres are drawn, on screen and animating (route position changed, or
  // not resting: walking, talking, working, riding, freestyling, stunned). Town reads it to let a still player on foot rest at 20 fps.
  stats.moving=0;
  for(let i=0;i<entries.length;i++){const e=entries[i],k=i*2,dx=e.position.x-seenXZ[k],dz=e.position.z-seenXZ[k+1];seenXZ[k]=e.position.x;seenXZ[k+1]=e.position.z;
   if(!e.rig.root.visible||e.distance>MOVING_RANGE)continue;
   if(!(dx*dx+dz*dz>1e-6||e.stunned||e.freestyle||e.ride||e.routine.mode!=='rest'||truckWitnesses.has(e.id)))continue;
   if(camera){viewSphere.center.set(e.position.x,e.position.y+1.5,e.position.z);viewSphere.radius=3;if(!viewFrustum.intersectsSphere(viewSphere))continue;}
   stats.moving++;}
  // Name tag: only the closest townsperson's, within the tag range (desktop 14 m, phone 12 m), held with hysteresis. None while
  // flying over the island or while the camera is on a vending machine (`hideTags`: a nearby tag sat huge and clipped in the
  // machine view, the "…LK" panel of the Sep 30 E2E audit), during a truck protest, or when that townsperson is off screen.
  tagFocus=pickTagFocus(tagFocus,entries,tagEligible,desktop?14:12);
  let show=tagFocus;
  if(show&&(hideTags||truckWitnesses.has(show.id)||!show.rig.root.visible))show=null;
  if(show&&camera){viewSphere.center.set(show.position.x,show.position.y+2.5,show.position.z);viewSphere.radius=2;if(!viewFrustum.intersectsSphere(viewSphere))show=null;}
  // Nov 26 2026 (owner shot 139): hidden while a big solid (a building, the stadium's big screen, stands, roofs) sits between its
  // anchor and the camera (lib/town/tagOcclusion.ts: throttled, the shown tag only).
  if(show&&camera&&tagOcclusion){tagCam.setFromMatrixPosition(camera.matrixWorld);if(tagOcclusion.update(dt,show,show.position.x,show.position.y+2.5*show.rig.profileScale,show.position.z,tagCam.x,tagCam.y,tagCam.z))show=null;}
  if(show!==shownTag){if(shownTag){shownTag.label.visible=false;shownTag.label.material.opacity=1;}shownTag=show;if(show)show.label.visible=true;}
  if(shownTag&&shownTag!==labelOwner){labelOwner=shownTag;shownTag.labelStatus='';}// the shared tag canvas now names this townsperson
  if(shownTag){const L=shownTag.label,m=L.material,ps=shownTag.rig.profileScale;let a=1;/* X5: on-screen clamp + near fade (npcTagFocus.ts tagFit) */if(camera){const d=camera.position.distanceTo(shownTag.position as T.Vector3)/* from the feet: within 2.5 m of the tag's */,k=tagFit(d,camera as T.PerspectiveCamera,3.5)/ps;a=Math.max(0,Math.min(1,d/1.5-1));L.scale.set(3.5*k,1.094*k,1);L.updateMatrix();}const want=(camera&&tagOverPlayer(shownTag,player,camera)?TAG_FADE:1)*a;if(m.opacity!==want)m.opacity=reduced?want:Math.abs(want-m.opacity)<.02?want:m.opacity+(want-m.opacity)*Math.min(1,dt*10);}
  if(shownTag){const entry=shownTag,r=entry.routine;
   const status=entry.near?'LET’S TALK':r.mode==='social'?'CATCHING UP':r.mode==='approach'?'SAYING HELLO':entry.freestyle?.tag??entry.definition.pursuit??'TAKING A BREAK';
   if(status!==entry.labelStatus){entry.labelStatus=status;const ctx=entry.labelCanvas.getContext('2d')!;ctx.clearRect(0,0,512,160);if(comicPlates()){drawTag(ctx,{name:entry.definition.name,status,kind:npcKind(entry.definition.role),namePx:44,statusPx:26,fit:true,box:{x:10,y:10,w:492,h:132}});entry.labelTexture.needsUpdate=true;}else{ctx.fillStyle='#294f43';ctx.beginPath();ctx.roundRect(3,3,506,154,44);ctx.fill();ctx.textAlign='center';ctx.fillStyle='#fff0cc';ctx.font='700 43px sans-serif';ctx.fillText(entry.definition.name,256,66);ctx.fillStyle='#e6cb8b';ctx.font='700 25px sans-serif';ctx.fillText(status,256,115,470);entry.labelTexture.needsUpdate=true;}}}
 };
 const visibleInScene=(object:T.Object3D)=>{for(let current:T.Object3D|null=object;current;current=current.parent){if(!current.visible)return false;}return true;};
 const inReach=(id:string,ray:T.Raycaster,hit:T.Vector3)=>{const e=entryById.get(id);return !!e&&bodyReach('npc',e.position,ray.ray.origin,'npc:'+id,hit);};
 const pick=(raycaster:T.Raycaster)=>{if(!root.visible||!entries.some(e=>bodyNear('npc',e.position))/* nobody in reach: no ray at all (lib/town/reach.ts) */)return null;const hit=raycaster.intersectObject(root,true).find(hit=>hit.distance<90&&visibleInScene(hit.object)&&hit.object.userData.npcId&&!reactions?.get('npc:'+hit.object.userData.npcId)&&inReach(hit.object.userData.npcId,raycaster,hit.point));return hit?entryById.get(hit.object.userData.npcId)?.definition??null:null;};
 /** Answer a player's emote (user, Oct 22 2026): the townsperson turns to you (near ones already face the player), then waves back,
  * raises a hand for a high five (with a small spark ring), or hops and claps for a cheer. Reduced motion keeps only the bubble.
  * Returns the entry (Town anchors the pooled bubble to it) or null when it is busy. */
 const react=(id:string,emote:number,reduced:boolean,variation=-1,player?:Position,spacing?:{min:number;max:number})=>{
  const entry=entryById.get(id);if(!entry||entry.stunned||!entry.rig.root.visible)return null;
  entry.fx.kind=emote;entry.fx.age=0;entry.fx.v=variation>=0&&!reduced?variation:-1;entry.fxDur=0;entry.duetBall=null;
  if(!reduced&&emote===EMOTE.Wave&&entry.near)entry.routine.waveTime=0;// the greeting wave plays again
  if(!reduced&&emote===EMOTE.HighFive&&variation<0)sparkHook?.(entry.position.x,entry.position.y+1.6*entry.rig.profileScale,entry.position.z);
  entry.emoteStep=null;
  // A townsperson farther than ~3 m takes up to 2.5 m of steps toward you (a clear path only) so the two fit one close frame.
  if(player&&!reduced&&(!entry.seat||entry.sm?.state==='reacting')&&!entry.definition.travel&&!entry.definition.floor&&!entry.freestyle){
   const dx=player.x-entry.position.x,dz=player.z-entry.position.z,d=Math.hypot(dx,dz);
   if(spacing&&d>.05){// a ball emote wants a set gap (Pass it 3-4 m, Juggle with me 6-8 m): step toward OR away along the line, on a clear path only
    const goal=Math.min(spacing.max,Math.max(spacing.min,d));
    if(Math.abs(goal-d)>.3)for(let f=1;f>=.4;f-=.3){const g=d+(goal-d)*f,to={x:player.x-dx/d*g,y:placement.heightAt(player.x-dx/d*g,player.z-dz/d*g),z:player.z-dz/d*g};if(Math.abs(to.y-entry.position.y)<.4&&canTravel(entry.position,to)){entry.emoteStep=to;break;}}
   }
   else{const want=npcStepDistance(d);
   for(let f=1;f>=.4&&want>0;f-=.3){const s=want*f,to={x:entry.position.x+dx/d*s,y:placement.heightAt(entry.position.x+dx/d*s,entry.position.z+dz/d*s),z:entry.position.z+dz/d*s};if(Math.abs(to.y-entry.position.y)<.4&&canTravel(entry.position,to)){entry.emoteStep=to;break;}}}
  }
  return entry;
 };
 let sparkHook:((x:number,y:number,z:number)=>void)|null=null;
 /** A skater / scooter rider / juggler answers with its own short overlay (lib/town/npcEmoteSets.ts); it keeps its route. Returns the entry or null. */
 const interact=(id:string,sc:NpcScript,reduced:boolean)=>{const e=entryById.get(id);if(!e||e.stunned||!e.rig.root.visible)return null;e.ix=reduced?null:{s:sc,age:0};return e;};
 /** A ball townsperson (juggler) plays a two-ball duet with the player (lib/town/emoteDuet.ts): it holds still facing you for `seconds`; Town writes its body (`pass`) and its own ball (`duetBall`, world) every frame. Returns the entry or null. */
 const duet=(id:string,emote:number,seconds:number)=>{const e=entryById.get(id);if(!e||e.stunned||!e.rig.root.visible||!e.freestyle)return null;e.ix=null;e.emoteStep=null;e.fx.kind=emote;e.fx.age=0;e.fx.v=-1;e.fxDur=seconds;e.pass=null;e.duetBall=null;return e;};
 /** You walk / run past with a moving emote (lib/town/moveEmotes.ts): a light answer that never leaves the route (a seated one only turns its head and waves a little, no stand-up). Returns the entry (Town anchors the bubble) or null. */
 const passBy=(id:string,emote:number,reduced:boolean,seated:boolean)=>{const e=entryById.get(id),a=moveAnswerFor(emote,seated);if(!e||!a||e.stunned||!e.rig.root.visible)return null;e.mx=reduced?null:{a,age:0};return e;};
 /** A seated townsperson (bench / towel) stands up and steps off along the open front side to a clear spot; false = she stays seated (no clear spot, cooldown, stunned, reduced motion). */
 const standUp=(id:string,reduced:boolean)=>{const e=entryById.get(id);if(!e||!e.sm||reduced||e.stunned||!e.rig.root.visible)return false;const others:{x:number;z:number}[]=[];for(const o of entries)if(o!==e)others.push(o.position);const spot={x:0,z:0};return openFront(e.sm.hx,e.sm.hz,e.sm.yaw,placement.isWalkable,others,spot)&&seatStandUp(e.sm,spot.x,spot.z);};

 /** The swimmers (npcSwim.ts) for Town's swim ripples: their loop state, distance to the player and visibility. */
 const swimmers=entries.filter(e=>e.swim);
 /** fastload-1: make deferred townsfolk, nearest first, for up to `budgetMs`; true when none are left. `canAdd(x, z)` false (the spot is
  *  on screen) moves one to the back of the queue: a townsperson never appears in view (no pop); `force` adds them anyway. */
 const fillFar=(budgetMs:number,canAdd?:(x:number,z:number)=>boolean,force=false):boolean=>{const t0=performance.now();let skipped=0;
  while(farQueue.length&&skipped<farQueue.length&&performance.now()-t0<budgetMs){const i=farQueue.shift()!,d=NPC_DIALOGUES[i];
   if(!force&&canAdd&&!canAdd(d.x,d.z)){farQueue.push(i);skipped++;continue;}
   skipped=0;const e=makeEntry(d,i);entries.push(e);entryById.set(e.id,e);thinnedSet=null;}
  return farQueue.length===0;};
 return {add,fillFar,farLeft:()=>farQueue.length,/** town-bake: the placement decisions so far (scripts/bake-town.cjs reads them after a computed build). */plan:()=>codes,swimmers,react,interact,duet,passBy,standUp,setSparkHook(fn:((x:number,y:number,z:number)=>void)|null){sparkHook=fn;},reactToTruck,setAway(id:string,on:boolean){if(on)away.add(id);else away.delete(id);},isAway:(id:string)=>away.has(id),stats,root,entries,update,nearest,pick,get taggedId(){return shownTag?.id??null;},setDrawDistance(metres:number|null){drawLimit=metres;},/** Name tags hide behind these solids (lib/town/tagOcclusion.ts createTagOcclusion); null: never. */setTagOcclusion(o:typeof tagOcclusion){tagOcclusion=o;},setFocus(f:{x:number;z:number;r:number;still?:boolean}|null){focusAt=f;stillPasses=0;},dispose:()=>{entries.forEach(entry=>{entry.activity?.dispose();entry.freestyle?.dispose();entry.ride?.dispose();entry.rig.dispose();});textures.forEach(texture=>texture.dispose());geometriesOwned.forEach(g=>g.dispose());materials.forEach(material=>material.dispose());root.removeFromParent();}};
}

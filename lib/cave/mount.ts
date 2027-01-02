// The cave on the island's side (?cave=1; its own chunk, fetched once the island is built): the walk, the hall's mesh made in small bites as one comes near, and what need not be drawn while one is in the hall.
import * as T from 'three';
import type {SandPorts,SandSlot} from '../town/sandLazy';
import {fuelStore} from '../town/fuelStore';
import {fieldSurfaceHeight} from '../town/venues';
import {createCaveWalk} from './caveWalk';
import {cave,markCaveSeen} from './gate';
import {cliffTop} from './land';
import {archU,archV} from './cavePlan';
import type {MakeHall} from './types';
import {createEcho} from './echo';
import {FINDS} from './caveBook';
import {BEFORE} from './drawings';
const HALL:()=>Promise<MakeHall>=()=>import('./hall').then(m=>m.makeHall);
/** A find is told once on this device. */
const FOUND='fi2-cave-find-',told=(id:string)=>{try{return localStorage.getItem(FOUND+id)==='1';}catch{return false;}},tell=(id:string)=>{try{localStorage.setItem(FOUND+id,'1');}catch{/* private window: told again next time */}};
/** From so near the mouth in the north shore the dark place in the water over it is drawn (m). */
const MOUTH=140;
/** m from the arch: the mesh is made, the hall is drawn behind it (the plate shuts it from further off), anything is drawn at all; ms a picture for making. */
export const SEE={make:70,near:45,far:260,bite:2.5} as const;
/** Large, still pieces of the island that stand outside the rock. In the hall, looking away from the arch, none can be in the picture; looking at it only what lies before it. Anything without one of these names is left alone: a player, a ball, a friend, a light. The clear patch of sea that goes with the player and its seabed are of them too (Jan 1 2027; its square of sand lay in the pool as a pale slab with a straight edge): in the hall only the pool's own water is water. */
export const OUTSIDE=/^(island-chunk|sky-dome|surrounding-ocean|island-shore-water|west-|continuous-sandy-shore|interior-island|clouds?\b|summit-|stilt-|stadium|train-tunnel|island-line|clear-water-window|clear-window-corals|swim-seabed|swim-sea-core|fishing-seabed|fishing-shore-water|island-sea-crest|sea-crest|sea-swell|under-cove-shore)/;
/** ... and of them what one sees through the arch: the sea, the sky, the cliffs, and what stands within NEAR m of it. */
export const THROUGH=/^(sky-dome|surrounding-ocean|island-shore-water|island-chunk-west|west-|clouds?\b)/;const NEAR=60;
/** What goes with the swimmer is always near, so the distance says nothing about it: never drawn in the hall, also not with the arch in the picture. */
const FOLLOWS=/^(clear-w|swim-sea)/;
export function mountCave(p:SandPorts,slot:SandSlot){
 const hub_=cave();if(!hub_)return()=>{};const hub=hub_;const C=hub.plan.arch,scene=p.scene;let gone=false;
 const walk=createCaveWalk(hub,{top:cliffTop,sand:fieldSurfaceHeight,say:()=>fuelStore.say('Walk in here','It is slippery. Leave your ride on the sand.')});hub.dry=walk;
 type Hall=ReturnType<MakeHall> extends Generator<void,infer R>?R:never;let asked=false,work:ReturnType<MakeHall>|null=null,hall:Hall|null=null;
 const eye=new T.Vector3(),hid:T.Object3D[]=[],phone=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
 /** sorted once, and again when the island gets or loses a piece */let sorted=-1;const behind:T.Object3D[]=[],before_:T.Object3D[]=[];
 const sort=()=>{if(sorted===scene.children.length)return;sorted=scene.children.length;behind.length=before_.length=0;for(const o of scene.children){if(!OUTSIDE.test(o.name))continue;const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined;let close=THROUGH.test(o.name);if(!close&&!FOLLOWS.test(o.name)&&g?.attributes?.position){if(!g.boundingSphere)g.computeBoundingSphere();const b=g.boundingSphere!;ball2.copy(b.center).applyMatrix4(o.matrixWorld);close=Math.hypot(ball2.x-C.x,ball2.z-C.z)<b.radius+NEAR;}(close?before_:behind).push(o);}},ball2=new T.Vector3();
 const hide=(l:T.Object3D[])=>{for(const o of l)if(o.visible){o.visible=false;hid.push(o);}};
 const show=()=>{if(!hid.length)return;for(const o of hid)o.visible=true;hid.length=0;};
 /** What is hidden is hidden from the eye alone: by the time the shadows are drawn the list of the picture is made, and everything stands there again (as lib/graphics/staticTransforms.ts does), so the headland's shade on the player never changes with the view. */let unwrap:(()=>void)|null=null;
 const wrap=(gl:T.WebGLRenderer)=>{if(unwrap)return;const M=gl.shadowMap,inner=M.render,own=function(this:T.WebGLShadowMap,...a:Parameters<typeof inner>){show();return inner.apply(this,a);};M.render=own;unwrap=()=>{if(M.render===own)M.render=inner;};};
 /** Is any of the arch in the picture? (its middle and its rim, a little wider than it is) */const V=new T.Matrix4(),fr=new T.Frustum(),ball=new T.Sphere(new T.Vector3(C.x+C.ix*2,3.2,C.z+C.iz*2),7.5);let deep=false,seen=false;
 const echo=createEcho({light:()=>(hall?.group.userData.call as (()=>void)|undefined)?.(),below:()=>hub.wet?.call?.(),met:()=>told('echo'),say(line){tell('echo');fuelStore.say('Echo Cave',line);}});hub.call=()=>{if(walk.state.active&&!nearL(me.x,me.z))echo.call(performance.now()/1000);};
 const me={x:0,z:0},L=hub.plan.nodes.L,E=hub.plan.nodes.E,nearL=(x:number,z:number)=>Math.hypot(x-L.x,z-L.z)<L.half+2;let drawn=told('drawings');
 /** The mouth in the north shore, seen from over the water. */let mark:T.Mesh|null=null,marking=false;
 const mouth=()=>{const on=Math.hypot(eye.x-E.x,eye.z-E.z)<MOUTH;if(mark)mark.visible=on;else if(on&&!marking){marking=true;void import('./caveWet').then(m=>{if(gone)return;mark=m.mouthMark(hub.plan);scene.add(mark);},()=>{setTimeout(()=>{marking=false;},8000);});}};
 function tick(cam:T.Camera,gl:T.WebGLRenderer){show();if(gone)return;wrap(gl);eye.setFromMatrixPosition(cam.matrixWorld);mouth();if(echo.on)echo.frame(performance.now()/1000);
  const who=p.people?.()[0];if(who){me.x=who.position.x;me.z=who.position.z;if(!drawn&&walk.state.active&&Math.hypot(me.x-BEFORE.x,me.z-BEFORE.z)<BEFORE.r&&zoneOf()==='ledge'){drawn=true;tell('drawings');fuelStore.say('Old drawings',FINDS.drawings.line);}}
  const d=Math.hypot(eye.x-C.x,eye.z-C.z,eye.y-4),inside=walk.state.active;if(inside&&!seen&&eye.z<-210){seen=true;markCaveSeen();}if(!asked&&(d<SEE.make||hub.here)){asked=true;HALL().then(m=>{if(!gone)work=m(T,hub.plan,phone);},()=>{setTimeout(()=>{asked=false;},8000);});}
  if(work){const t0=performance.now();do{const r=work.next();if(r.done){hall=r.value;work=null;scene.add(hall.group);hall.group.updateMatrixWorld(true);break;}}while(performance.now()-t0<SEE.bite);}
  if(!hall)return;const v=archV(eye.x,eye.z),zone=inside?hub.plan.zone(eye.x,eye.z):null,ledge=zone==='ledge'||zone==='water';hall.group.visible=inside||d<SEE.far&&v<1;if(!hall.group.visible){deep=false;return;}
  hall.group.userData.ledge=ledge;hall.update(performance.now()/1000,!inside&&d>SEE.near);
  /* only with the lens itself under the rock */deep=!!zone&&(zone!=='throat'||v>1);if(deep){V.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(V);const through=!ledge&&fr.intersectsSphere(ball);sort();hide(behind);if(mark?.visible){mark.visible=false;hid.push(mark);}if(!through)hide(before_);}}
 const zoneOf=()=>hub.plan.zone(me.x,me.z);
 const before=scene.onBeforeRender,after=scene.onAfterRender,mine:typeof before=function(this:T.Scene,...a){before.apply(this,a);if(a[2]===p.camera)tick(a[2],a[0]);},mineToo:typeof after=function(this:T.Scene,...a){if(a[2]===p.camera)show();after.apply(this,a);};scene.onBeforeRender=mine;scene.onAfterRender=mineToo;
 (window as unknown as {__cave?:unknown}).__cave={hub,walk,get hall(){return hall?.group;},get hidden(){return hid.length;},u:archU,v:archV};
 void slot;
 return()=>{gone=true;show();unwrap?.();walk.dispose();hub.dry=null;hub.here=false;hub.call=undefined;echo.dispose();if(mark){mark.removeFromParent();mark.geometry.dispose();(mark.material as T.Material).dispose();}if(scene.onBeforeRender===mine)scene.onBeforeRender=before;if(scene.onAfterRender===mineToo)scene.onAfterRender=after;hall?.group.removeFromParent();hall?.dispose();};}

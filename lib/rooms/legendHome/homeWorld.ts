import * as T from 'three';
import {HOME_AT,type HomePort} from './homePort';
import {toRoom} from './homeSun';
import {portals} from './homePortal';
/**
 * Nando's home: the REAL island outside (Khoa, Dec 31 2026: "the ocean water should match with the real main island"). No picture of it and no look-alike: the room is drawn on the page's own renderer, where the island's
 * sea, sky, beach and far land already lie ready, so the sleeping island is drawn first, by the eye of whoever stands in the room, and the room over it into the same picture (one depth, one ink line). What is seen from a
 * window is what is seen from the same place outside, at any hour, to the last shade: the sun at its own bearing, the shallows, the reef, the clear water with the house's own fish (lib/town/stilt/mount.ts, which wakes with the
 * island's own camera: that one is borrowed here for the drawing and put back as it was).
 * Nothing of the island's life runs: no players, no games, no physics. Only its water, wind and clouds go on (HomePort.isle.step). Not drawn: the house as it looks from outside, the player who came in, what flies round them.
 */
const SKIP=/^(stilt-(near|far|stripes)|main-character|player-|flight-trails|jetpack-|landing-|ball-|hidden-player-pin|ride-(?!boost-ramps)|comic-fx|you-here|goal-|quest-)/;
export interface HomeWorld{/** Called from the room scene's onBeforeRender: the picture the room is being drawn into gets the island first. */under(room:T.PerspectiveCamera,target:T.WebGLRenderTarget|null,island:()=>void,back:()=>void):void;step(dt:number,still:boolean):void;/** Lab: draw all of it again, to compare. */all(on:boolean):void;readonly stats:{calls:number;triangles:number;asleep:number};readonly camera:T.PerspectiveCamera}
export function createHomeWorld(renderer:T.WebGLRenderer,isle:NonNullable<HomePort['isle']>):HomeWorld{
 const {scene,camera:eye}=isle,stats={calls:0,triangles:0,asleep:0},zero=toRoom(1,0),east=toRoom(0,1);
 /** Room -> world: the columns are where the room's x, y and z axes point on the map. */
 const turn=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(zero.x,0,east.x),new T.Vector3(0,1,0),new T.Vector3(zero.z,0,east.z))),at=new T.Vector3(HOME_AT.x,HOME_AT.y,HOME_AT.z);
 const was={p:new T.Vector3(),q:new T.Quaternion(),s:new T.Vector3(),m:new T.Matrix4(),w:new T.Matrix4(),wi:new T.Matrix4(),j:new T.Matrix4(),ji:new T.Matrix4(),fov:0,aspect:0,near:0,far:0},off:T.Object3D[]=[],p=new T.Vector3(),q=new T.Quaternion();
 const hide=()=>{for(const c of scene.children){if(c.visible&&SKIP.test(c.name)){c.visible=false;off.push(c);}if(c.name==='stilt-house')for(const o of c.children)if(o.visible&&SKIP.test(o.name)){o.visible=false;off.push(o);}}for(const o of isle.own())if(o.visible){o.visible=false;off.push(o);}};
 /* what no window, door or open side shows is left out of the picture (homePortal.ts): looked up anew when the eye has moved a hand's width, and twice a second */
 const things:T.Object3D[]=[],asleep:T.Object3D[]=[],masks:number[]=[],ball=new T.Sphere(),box=new T.Box3(),half=new T.Vector3(),c=new T.Vector3(),back3=turn.clone().invert(),from=new T.Vector3(1e9,0,0);let age=0,whole=false;
 const gather=(o:T.Object3D)=>{if(!o.visible)return;const m=o as T.Mesh;if(m.geometry&&o.frustumCulled&&o.layers.mask)things.push(o);for(const k of o.children)gather(k);};
 const choose=(e:T.Vector3)=>{if(age-->0&&e.distanceToSquared(from)<.0144)return;age=15;from.copy(e);things.length=asleep.length=0;if(whole)return;gather(scene);const sees=portals(e.x,e.y,e.z);let fresh=24;for(const o of things){const m=o as T.InstancedMesh;let b:T.Sphere|null;if(m.isInstancedMesh){if(!m.boundingSphere)m.computeBoundingSphere();b=m.boundingSphere;}else{if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();b=m.geometry.boundingSphere;}if(!b||!(b.radius>=0))continue;ball.copy(b).applyMatrix4(o.matrixWorld);c.copy(ball.center).sub(at).applyQuaternion(back3);if(!sees(c.x,c.y,c.z,ball.radius))asleep.push(o);/* the box is asked only where the ball says yes; a few new boxes are measured at a time */else if(ball.radius>4){const has=m.isInstancedMesh?m.boundingBox:m.geometry.boundingBox;if(!has&&fresh--<=0)continue;if(!has){if(m.isInstancedMesh)m.computeBoundingBox();else m.geometry.computeBoundingBox();}const q=m.isInstancedMesh?m.boundingBox:m.geometry.boundingBox;if(!q||q.isEmpty())continue;box.copy(q).applyMatrix4(o.matrixWorld);box.getCenter(c).sub(at).applyQuaternion(back3);box.getSize(half).multiplyScalar(.5).addScalar(.6);half.applyQuaternion(back3);if(!sees(c.x,c.y,c.z,1e9,Math.abs(half.x),Math.abs(half.y),Math.abs(half.z)))asleep.push(o);}}};
 return {stats,all(on){whole=on;age=0;},camera:eye,step(dt,still){isle.step(dt,still);},
  under(room,target,island,back){
   const auto=renderer.autoClear,sh=renderer.shadowMap.autoUpdate,need=renderer.shadowMap.needsUpdate,samples=target?.samples??0;
   was.p.copy(eye.position);was.q.copy(eye.quaternion);was.m.copy(eye.matrix);was.w.copy(eye.matrixWorld);was.wi.copy(eye.matrixWorldInverse);was.j.copy(eye.projectionMatrix);was.ji.copy(eye.projectionMatrixInverse);was.fov=eye.fov;was.aspect=eye.aspect;was.near=eye.near;was.far=eye.far;
   eye.position.copy(p.copy(room.position).applyQuaternion(turn).add(at));eye.quaternion.copy(q.copy(turn).multiply(room.quaternion));eye.fov=room.fov;eye.aspect=room.aspect;eye.near=room.near;eye.far=room.far;eye.projectionMatrix.copy(room.projectionMatrix);eye.projectionMatrixInverse.copy(room.projectionMatrixInverse);
   /* the house's own step (mount.ts) runs at the start of the drawing and shows its parts again: hidden there, after it */const first=scene.onBeforeRender;const sky=scene.getObjectByName('sky-dome');void sky;
   scene.onBeforeRender=function(this:T.Scene,...a){first.apply(this,a);hide();};
   /* three resolves a smoothed target at the end of every drawing and lets its samples go: here the room is still to come */if(target&&samples)target.samples=0;
   choose(room.position);masks.length=0;for(const o of asleep){masks.push(o.layers.mask);o.layers.mask=0;}stats.asleep=asleep.length;
   island();renderer.autoClear=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
   try{renderer.render(scene,eye);stats.calls=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;}
   finally{scene.onBeforeRender=first;for(let i=0;i<asleep.length;i++)asleep[i].layers.mask=masks[i];for(const o of off)o.visible=true;off.length=0;if(target&&samples)target.samples=samples;renderer.shadowMap.autoUpdate=sh;renderer.shadowMap.needsUpdate=need;renderer.autoClear=auto;back();
    eye.position.copy(was.p);eye.quaternion.copy(was.q);eye.matrix.copy(was.m);eye.matrixWorld.copy(was.w);eye.matrixWorldInverse.copy(was.wi);eye.projectionMatrix.copy(was.j);eye.projectionMatrixInverse.copy(was.ji);eye.fov=was.fov;eye.aspect=was.aspect;eye.near=was.near;eye.far=was.far;}}};
}

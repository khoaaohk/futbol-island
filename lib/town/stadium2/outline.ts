/**
 * round4-Q8 (Dec 13 2026, owner at the Matchday Store front: "this store is missing the white building outline on hover"): the island's
 * "you can go in here" outline (lib/graphics/comicHighlight.ts, the same one the Kit Shop / Arcade / Museum / café / gashapon machines
 * wear) for the stadium world's walk-up places: the two facade shops, the ground ring's shop windows and the World Globe's kiosks.
 *
 * The same rule as Town's buildings (components/Town.tsx buildingTargets): shown while the place is IN REACH (its prompt is up: state
 * 'enter', the game's gold) or POINTED AT on a fine pointer within HOVER_RANGE (state 'hover', the warm white). Phones: in reach only.
 *
 * Cost (the owner's budget): nothing exists until a place is first shown: then its silhouette (a few hundred triangles) is built ONCE,
 * cached and reused (comicHighlight.ts createComicHighlight: built on the first update(true)); 2 draws while shown, 0 otherwise; the
 * SAME two programs the island's highlights use (warmed by highlightWarmObjects): +0 programs, +0 textures. Not baked: it is not dress
 * and not bowl geometry (no cap counts it), like every island highlight. Per frame: nothing for an idle place; the one shown (or
 * fading) place gets one update. Pointer: one listener on the canvas; the ray test runs only while the pointer is on the canvas and a place is
 * within HOVER_RANGE.
 * Pure part (outlineTargetBounds, the parts): Node tests (tests/stadium2-outline.cjs).
 */
import * as T from 'three';
import {createComicHighlight,type ComicHighlight,type HiPart} from '../../graphics/comicHighlight';
import {comicOn} from '../../graphics/comicLook';
import {boxReach,type ReachKind} from '../reach';

/** One place's outline: its frame (world origin + turn about y) and its silhouette as convex parts in that frame. */
export type OutlineTarget={id:string;x:number;y:number;z:number;rotY:number;parts:HiPart[]};
/** A first, cheap cut, m from the player; how near one must be is lib/town/reach.ts (building / kiosk). */
export const HOVER_RANGE=48;
const GRACE=600;/* ms a hover is held after the ray leaves (the island prompts' HOVER_GRACE) */

/** A local box (x0..x1, y0..y1, z0..z1) as a flat-topped part. */
export const boxSpan=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number):HiPart=>({poly:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],y0,eave:y1,top:y1,roof:'flat'});
/** The target's parts as world points (tests: bounds / widths). */
export function outlineTargetBounds(t:OutlineTarget){const c=Math.cos(t.rotY),s=Math.sin(t.rotY);let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;
 for(const p of t.parts){y0=Math.min(y0,t.y+p.y0);y1=Math.max(y1,t.y+p.top);for(const [lx,lz] of p.poly){/* rotation about y by rotY: x = lx cos + lz sin, z = -lx sin + lz cos */
  const wx=t.x+lx*c+lz*s,wz=t.z-lx*s+lz*c;x0=Math.min(x0,wx);x1=Math.max(x1,wx);z0=Math.min(z0,wz);z1=Math.max(z1,wz);}}
 return {x0,x1,y0,y1,z0,z1};}

/** The outlines of a list of places (one shown at a time). update() takes the place in reach (or null) and the player's position. */
export function createPlaceOutlines(scene:T.Object3D,canvas:HTMLElement|null,targets:readonly OutlineTarget[]){
 const on=comicOn(),made=new Map<string,{root:T.Group;hi:ComicHighlight}>(),fading=new Set<string>();
 const fine=on&&typeof window!=='undefined'&&!!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
 const ndc=new T.Vector2(),ray=new T.Raycaster();let has=false,hover:string|null=null,hoverUntil=0,last=performance.now();
 const reduced=on&&typeof window!=='undefined'&&!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const move=(e:PointerEvent)=>{if(e.pointerType&&e.pointerType!=='mouse')return;const r=(e.currentTarget as HTMLElement).getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);has=true;};
 const leave=()=>{has=false;};
 if(fine&&canvas){canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerleave',leave);}
 /* the pick boxes (local frame) and the inverse frames: plain numbers, no scene object until a place is first shown */
 const picks=targets.map(t=>{let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;for(const p of t.parts){y0=Math.min(y0,p.y0);y1=Math.max(y1,p.top);for(const [x,z] of p.poly){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}}
  return {t,box:new T.Box3(new T.Vector3(x0,y0,z0),new T.Vector3(x1,y1,z1)),inv:new T.Matrix4().makeRotationY(t.rotY).setPosition(t.x,t.y,t.z).invert()};});
 const get=(t:OutlineTarget)=>{let e=made.get(t.id);if(e)return e;
  const root=new T.Group();root.name='s2-outline-'+t.id;root.position.set(t.x,t.y,t.z);root.rotation.y=t.rotY;root.updateMatrixWorld(true);scene.add(root);
  e={root,hi:createComicHighlight(root,()=>t.parts)};made.set(t.id,e);return e;};
 const byId=new Map(targets.map(t=>[t.id,t]));
 return {
  /** the place pointed at (desktop), for the hand-back probes */get hover(){return hover;},
  /** built silhouettes (tests / probes) */get built(){return [...made.keys()];},
  update(o:{near:string|null;x:number;z:number;camera:T.Camera;canHover:boolean;/** a place that can be pointed at now (e.g. drawn) */allow?:(t:OutlineTarget)=>boolean;/** its row in lib/town/reach.ts (a shop front by default) */kind?:(t:OutlineTarget)=>ReachKind}){
   if(!on)return;const now=performance.now(),dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
   /* desktop hover: the island re-tests its pointer every frame (the camera follows the player); here only while a place is in HOVER_RANGE */
   let pick:string|null=null;
   if(fine&&has&&o.canHover){let best=Infinity,cast=false;
    for(const p of picks){if(Math.hypot(p.t.x-o.x,p.t.z-o.z)>HOVER_RANGE||o.allow&&!o.allow(p.t))continue;if(!cast){ray.setFromCamera(ndc,o.camera);cast=true;}
     const d=boxReach(o.kind?.(p.t)??'building',ray.ray,p.box,p.inv);if(d<best){best=d;pick=p.t.id;}}}
   if(pick){hover=pick;hoverUntil=now+GRACE;}else if(!o.canHover||!has||now>=hoverUntil)hover=null;
   const show=hover??o.near,state=hover?'hover' as const:'enter' as const;
   if(show){const t=byId.get(show);if(t){get(t).hi.update(true,dt,reduced,state);fading.add(show);}}
   for(const id of fading){if(id===show)continue;const e=made.get(id);if(!e){fading.delete(id);continue;}e.hi.update(false,dt,reduced);
    if(!e.root.children.some(c=>c.visible))fading.delete(id);}/* faded out: no more updates (no per-frame cost when not near) */
  },
  dispose(){if(canvas){canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerleave',leave);}
   for(const e of made.values()){e.hi.dispose();e.root.removeFromParent();}made.clear();fading.clear();}};
}
export type PlaceOutlines=ReturnType<typeof createPlaceOutlines>;

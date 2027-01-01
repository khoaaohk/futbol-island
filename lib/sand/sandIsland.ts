/**
 * SANDCASTLE (Dec 21 2026, `lag_sand`, DARK): the island side. Loaded by lib/town/sandLazy.ts ONLY when the switch is on; with the
 * switch off none of this (nor the sim, the view, the HUD) is requested.
 *  - each spot's castle on the real beach (SAND-19: sandPreview.ts, its own chunk): one static mesh with towers, walls, moat, flags, goal
 *    and ball; made the first time the player comes within PREVIEW_NEAR metres, made again when a castle changes, frustum-culled like any
 *    prop; it throws the island's shadow only within SHADOW_NEAR;
 *  - the "Build" pill at a spot (the island's own store-enter-prompt, arbitrated by Town's HUD focus like every other prompt);
 *  - Build: the view's chunks (lib/sand/sandRoom.ts + components/sand/SandHud.tsx) load, the island pauses, the camera zooms in.
 * Idle cost: update() = 8 squared distances at 4 Hz inside Town's frame; nothing else runs.
 * SAND-2: a built preview is SOLID: its towers (round) and its walls (0.5 m boxes where the castle stands > 25 cm) join the island's
 * ground obstacles while the preview exists (at most 90 a castle; the obstacle grid re-buckets on the length change).
 */
import * as T from 'three';
import {SAND_SPOTS,SAND_REACH,PREVIEW,type PreviewField,previewSteps,forgetCastles,spotToWorld,type SandSpot} from './sandSpots';
import type {BeachGreen} from '../town/shoreAll/beachGreen';
import type {SandSlot,SandPorts,SandPromptArgs} from '../town/sandLazy';
import {retryImport} from '../retryImport';
import {conductor} from '../conductor';
import {towerSize} from './sandSim';
import {islandSunOffset} from '../graphics/comicLook';
import {watchSand} from '../analytics/sandEvents';
import {shore} from '../town/shoreAll/gate';

/** The same a little at a time, so that a castle that comes near never holds up a frame (coral-cay's moat was 50 ms in one piece). null = not wanted any more. */
const frame=()=>new Promise<void>(f=>{if(document.hidden)setTimeout(f,16);else requestAnimationFrame(()=>f());});
/** The next piece may run now, for so many milliseconds (calm-start: a turn of the island's conductor, never beside another job's piece; 0 = the island is gone). */
const turn=async(ms:number)=>{if(conductor.on)return Math.max(0,await conductor.turn('sand',{rank:3}));await frame();return ms;};
async function soon<R>(g:Iterator<unknown,R,undefined>,wanted:()=>boolean,ms=3):Promise<R|null>{if(conductor.on)ms=await turn(ms);for(;;){if(!wanted())return null;const t=performance.now();do{const r=g.next();if(r.done)return r.value;}while(performance.now()-t<ms);ms=await turn(ms);}}
const PREVIEW_NEAR=170,CHECK_MS=250,/** the castle throws the island's own shadow only while the player is this near (one more draw in the shadow pass) */SHADOW_NEAR=42;
/** SAND-9: the GPU sand + water engine, its own chunk, is the main one (owner, Dec 21); `&sand_engine=1` = the classic one, which also steps in where the new one cannot run. */
export const WIDE=(()=>{try{return new URLSearchParams(window.location.search).get('sand_engine')!=='1';}catch{return false;}})();
/** SAND-13: the sandbar (sea on both sides) needs the new engine: on a device or link without it, its castle is not there. */
export function spotsFor(r:T.WebGLRenderer):readonly SandSpot[]{let ok=WIDE;try{const gl=r.getContext();ok=ok&&typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext&&!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));}catch{ok=false;}return ok?SAND_SPOTS:SAND_SPOTS.filter(s=>!s.bar);}

/** CAM-STATION: what of all this the camera is told (lib/town/camViews/index.ts armCtx reads it): how many of the island's obstacles are the sand's (they
 * stop feet, not the camera: under a metre wide or knee high) and the boulders, which it does see, at their real height. */
export const SAND_CAM:{n:number;rocks:{x:number;z:number;w:number;d:number;floor:number;top:number}[]}={n:0,rocks:[]};
type Ob={sand?:boolean;x:number;z:number;w:number;d:number;cornerRadius?:number};
/** The castle's footprint as island obstacles. */
function previewObstacles(spot:SandSpot,f:PreviewField,bucket:boolean):Ob[]{const out:Ob[]=[];
 for(const t of f.towers){const w=spotToWorld(spot,t.x,t.z);const r=.47*towerSize(t);out.push({x:w.x,z:w.z,w:r*2,d:r*2,cornerRadius:r});}
 const k=2/* 2 preview cells = 0.5 m */;for(let j=0;j<f.nz;j+=k)for(let i=0;i<f.nx;i+=k){let m=0;for(let b=0;b<k&&j+b<f.nz;b++)for(let a=0;a<k&&i+a<f.nx;a++)m=Math.max(m,f.bump[(j+b)*f.nx+i+a]);
  if(m<.25||out.length>=90)continue;const x=f.x0+(i+.5)*PREVIEW.step,z=f.z0+(j+.5)*PREVIEW.step;if(f.towers.some(t=>Math.hypot(t.x-x,t.z-z)<.5))continue;
  const w=spotToWorld(spot,x,z);out.push({x:w.x,z:w.z,w:.5,d:.5});}
 /* the bar is the only way on foot between two islands: a lane beside its castle stays open */if(spot.bar){const all=out.splice(0);for(const o of all)if((o.x-spot.x)*-spot.sx+(o.z-spot.z)*-spot.sz<0)out.push(o);return out;}
 if(!bucket)return out;const bk=spotToWorld(spot,12.4,10.6);out.push({x:bk.x,z:bk.z,w:.5,d:.5,cornerRadius:.25});return out;}
export function mountSand(ports:SandPorts,slot:SandSlot):()=>void{
 let mat:T.MeshLambertMaterial|null=null;const SPOTS=spotsFor(ports.renderer);
 const previews=new Map<string,T.Mesh>();let next=0,near:SandSpot|null=null,nearD=Infinity,button:HTMLButtonElement|null=null,opening=false,inside=false,gone=false;
 const anchor=new T.Vector3(),making=new Map<string,object>()/* SAND-19: a castle being made; its token tells a newer one from an old one */;let ready:Promise<void>|null=null,openId='',/** the island lets a player go into a place now */can=true;let dressMat:T.MeshLambertMaterial|null=null,groundMat:T.MeshLambertMaterial|null=null,dressed:Promise<void>|null=null;
 const unblock=(m:T.Mesh)=>{const obs=ports.obs,mine=m.userData.obs as Ob[]|undefined;if(!obs||!mine)return;for(const o of mine){const k=obs.indexOf(o);if(k>=0){obs.splice(k,1);SAND_CAM.n--;}}const rocks=m.userData.rocks as typeof SAND_CAM.rocks|undefined;if(rocks)SAND_CAM.rocks=SAND_CAM.rocks.filter(r=>!rocks.includes(r));};
 const block=(l:Ob[])=>{if(!ports.obs)return;for(const o of l)o.sand=true;SAND_CAM.n+=l.length;ports.obs.push(...l);};
 const drop=(id:string)=>{making.delete(id);const m=previews.get(id);if(m){unblock(m);m.removeFromParent();for(const c of m.children)(c as T.Mesh).geometry.dispose();m.geometry.dispose();previews.delete(id);}};
 /* SAND-13: what grows and lies round this beach (sandDress.ts, loaded when the first beach comes near). SAND-22: two meshes, the pieces and under them one sheet with their
  * green ground and soft shadows, both as the building view paints them; their programs are made in the background first */const dressUp=(s:SandSpot,m:T.Mesh)=>{void retryImport(()=>import('./sandDress')).then(async D=>{if(gone||previews.get(s.id)!==m)return;const here=()=>!gone&&previews.get(s.id)===m,items=D.dressItems(s,ports.camera.aspect<1,true),g=await soon(D.dressSteps(items,()=>0,true),here);if(!g)return;await frame();
  const d=new T.Mesh(g,dressMat??=D.dressMaterial()),o=islandSunOffset(),ix=-s.sx,iz=-s.sz,sheet=D.dressGround(items,new T.Vector3(o[0]*iz-o[2]*ix,o[1],o[0]*ix+o[2]*iz).normalize()),both=new T.Group(),all=[d];d.name='sand-castle-dress-'+s.id;
  if(sheet){const e=new T.Mesh(sheet,groundMat??=D.dressMaterial(true));e.name='sand-castle-ground-'+s.id;all.push(e);}for(const e of all){e.matrixAutoUpdate=false;/* in the castle's own axes */e.receiveShadow=true;both.add(e);}
  dressed??=compiled(both);await dressed;if(gone||previews.get(s.id)!==m){for(const e of all)e.geometry.dispose();return;}m.add(...all);m.updateMatrixWorld(true);const mine=D.dressObstacles(s,items) as Ob[];(m.userData.obs as Ob[]).push(...mine);block(mine);const rocks=D.dressRocksCam(s,items);m.userData.rocks=rocks;SAND_CAM.rocks=[...SAND_CAM.rocks,...rocks];}).catch(()=>{/* no dressing: the beach works without */});};
 /** SAND-19: the material's program is made in the background, in the island's own render state (its lights, its target), before the first castle is
  * drawn: no hitch on arrival. Never waits longer than 2.5 s. */
 const warm=(m:T.Mesh)=>ready??=compiled(m),compiled=(m:T.Object3D)=>new Promise<void>(done=>{let off=false;const sc=ports.scene,was=sc.onBeforeRender,/* GROUND-4: only off the scene while it is the last one put on: a hook that came after it (the camera's plane behind the player) must not go with it */drop=()=>{off=true;if(sc.onBeforeRender===once)sc.onBeforeRender=was;},end=()=>{clearTimeout(late);drop();done();},late=setTimeout(()=>end(),2500);
  const once:typeof sc.onBeforeRender=function(this:unknown,...a){was.apply(sc,a);if(off||a[2]!==ports.camera)return;drop();try{ports.renderer.compileAsync(m,ports.camera,sc).then(end,end);}catch{end();}};sc.onBeforeRender=once;});
 const ensure=(s:SandSpot)=>{if(previews.has(s.id)||making.has(s.id))return;const token={};making.set(s.id,token);const mine=()=>!gone&&making.get(s.id)===token;
  void retryImport(()=>import('./sandPreview')).then(async V=>{if(!mine())return;const f=await soon(previewSteps(s),mine);if(!f||!mine())return;const phone=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches,g=await V.previewSoon(s,f,islandSunOffset(),phone?V.PREVIEW_PHONE:V.PREVIEW_WIDE,mine,conductor.on?()=>turn(4):undefined);if(!g)return;const m=new T.Mesh(g,mat??=V.previewMaterial());m.name='sand-castle-'+s.id;m.matrixAutoUpdate=false;V.previewMatrix(s,m.matrix);m.receiveShadow=true;V.shadowWithoutNet(m);const obs=previewObstacles(s,f,V.hasBucket(f));if(!s.bar)obs.push(...V.goalObstacles(s));m.userData.obs=obs;
    await warm(m);if(!mine()){m.geometry.dispose();return;}making.delete(s.id);m.visible=openId!==s.id;ports.scene.add(m);m.updateMatrixWorld(true);previews.set(s.id,m);block(m.userData.obs as Ob[]);dressUp(s,m);})
   .catch(e=>{/* its token stays: not tried again and again */console.error('sand castle preview failed',e);});};
 /* ?shore=1: the green goes on along the whole beach below the Lily Pond (town/shoreAll/beachGreen.ts): made once, when its castle first comes near, and kept */let green:BeachGreen|null=null,greenAsked=false;
 const growGreen=()=>{greenAsked=true;void retryImport(()=>import('../town/shoreAll/beachGreen')).then(async G=>{const phone=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches,b=await G.beachGreen(phone,g=>soon(g,()=>!gone));if(!b)return;b.tick(ports.camera.position);await compiled(b.group);if(gone){b.dispose();return;}green=b;ports.scene.add(b.group);b.group.updateMatrixWorld(true);}).catch(()=>{/* the bare sand */});};
 /* the code of the building view: fetched once, when someone first stands at a castle (nothing is made or drawn yet) */
 const parts=()=>Promise.all([retryImport(()=>import('./sandRoom')),retryImport(()=>import('../../components/sand/SandHud')),import('react'),import('react-dom/client'),WIDE?retryImport(()=>import('./sandEnginePhysics')):null]);let asked=false;
 async function enter(spot:SandSpot){if(opening||inside||gone)return;opening=true;if(button)button.textContent='Opening…';
  try{const [R,H,React,Dom,P]=await parts();
   if(gone)return;ports.onOpen();
   /* made while the island plays on: what else the player began meanwhile (a train, a shop) comes first */const could=can,wanted=()=>!could||can;
   const pv=previews.get(spot.id),host=document.createElement('div'),root=Dom.createRoot(host);
   const room=await R.sandRoomSoon({people:ports.people,scene:ports.scene,renderer:ports.renderer,camera:ports.camera,spot,engine:P?.physicsEngineSteps,obstacles:WIDE&&ports.obs?ports.obs.filter(o=>!(pv?.userData.obs as Ob[]|undefined)?.includes(o)):undefined,onClosed:()=>{endCount();/* the beach's starting castle stands there again: nothing is made anew */inside=false;openId='';root.unmount();host.remove();const m=previews.get(spot.id);if(m)m.visible=true;next=0;}},()=>!gone,compiled);if(!room)return;if(!wanted()){room.close();return;}
   host.setAttribute('data-sand-host','');document.body.appendChild(host);ports.onOpen();openId=spot.id;const now=previews.get(spot.id);if(now)now.visible=false;inside=true;room.open();endCount=watchSand(room);root.render(React.createElement(H.default,{room}));
  }catch(e){console.error('sand castle failed to open',e);inside=false;openId='';const m=previews.get(spot.id);if(m)m.visible=true;}
  finally{opening=false;if(button)button.textContent='Build';}}
 /** the visit's time (lib/analytics/sandEvents.ts); ends by itself at Done */let endCount=()=>{};
 forgetCastles();(globalThis as {__fiSandCam?:typeof SAND_CAM}).__fiSandCam=SAND_CAM;
 slot.u=(c:SandPromptArgs)=>{can=c.canEnter;
  if(inside||slot.i/* inside the surf or the big sea, and coming up: the crossing has no beat to spare for a castle */)return null;const t=performance.now();
  if(t>=next){next=t+CHECK_MS;near=null;nearD=Infinity;green?.tick(c.camera.position);
   for(const s of SPOTS){const d=Math.hypot(s.x-c.x,s.z-c.z);if(d<PREVIEW_NEAR){ensure(s);if(!greenAsked&&s.id==='pond-beach'&&shore())growGreen();}const m=previews.get(s.id);if(m)m.castShadow=d<SHADOW_NEAR;if(d<nearD){nearD=d;near=d<SAND_REACH?s:null;}}
   if(near&&!asked){asked=true;void parts().catch(()=>{/* asked for again at the tap */});}}
  /* SAND-14: on the slim bar the sea starts 2 m from the castle: who stands in it there may build too */const spot=near&&(c.onFoot||near.bar&&c.wading)&&c.canEnter?near:null,key=spot?'sand:'+spot.id:null;
  if(!button&&spot){const host=c.ui<HTMLElement>('[data-cafe-go]')?.parentElement;if(host){button=document.createElement('button');button.type='button';button.className='store-enter-prompt';button.setAttribute('data-sand-go','');button.textContent='Build';button.hidden=true;
    button.addEventListener('click',()=>{if(near)void enter(near);});host.appendChild(button);}}
  if(button){let hidden=!(spot&&c.focusKey===key);
   if(!hidden&&spot){anchor.set(spot.x,spot.y+1.5,spot.z).project(c.camera);hidden=anchor.z<-1||anchor.z>1;
    if(!hidden){button.setAttribute('aria-label',`Build at the ${spot.title} sand castle`);c.place(button,Math.max(75,Math.min(c.width-75,(anchor.x+1)*c.width/2)),Math.max(90,Math.min(c.height-160,(1-anchor.y)*c.height/2)));}}
   c.hide(button,hidden&&!opening);}
  return spot&&key?{key,distance:nearD}:null;};
 // probes / tests: open a spot without walking (the pill does the same)
 (window as unknown as {__sandIsland?:unknown}).__sandIsland={spots:SPOTS,open:(id:string)=>{const s=SPOTS.find(x=>x.id===id);return s?enter(s):Promise.resolve();},get inside(){return inside;},previews};
 return()=>{gone=true;endCount();slot.u=null;button?.remove();green?.dispose();for(const id of [...previews.keys()])drop(id);mat?.dispose();dressMat?.dispose();groundMat?.dispose();delete (window as unknown as {__sandIsland?:unknown}).__sandIsland;};
}

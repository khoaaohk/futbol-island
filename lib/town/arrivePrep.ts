/**
 * arrive (Dec 5 2026, `.claude/worktrees/_recovery-nov20/ARRIVE-DEC5.md`): map travel prepares the destination BEHIND the "Loading area" pill
 * before the camera cut. All DARK (LAG_DEFAULT_OFF) until a real iPhone runs them:
 *  - `&lag_travelsplit=1`: every map trip holds the pill (after the pack hold, lib/town/areaResidency.ts) while the destination's jobs run
 *    a slice per frame (each <= PREP_SLICE_MS): its programs + textures issued through the non-blocking warm (createDestWarm), the Arcade
 *    room's prepare (rooms host), the stadium's stepped crowd (stadpre). Then the teleport; the pill stays for TV_AFTER_FRAMES frames so
 *    the first frames at the destination are drawn behind it. Beacon `tv:<dest> h<hold ms> p<prep ms> k<slices> m<max slice ms>
 *    w<items warmed> f<frame ms after the cut, 3>` (+ `x` = capped).
 *  - `&lag_beachpre=1`: the same destination warm for the beach destinations only (beach stations, the beach fields, Coral Cay), with or
 *    without travelsplit (the pill only while preparing). Beacon `bp:<dest> ...` (same fields).
 *  - `&lag_stadpre=1` lives in stadiumSit / stadiumCrowd / stadiumFeed (beacon `sp:`); requestStadiumPre() starts it at the map choice.
 * Default (all off): wrapTravel returns the commit unchanged; tick / teleported return at once.
 */
import * as T from 'three';
import {lagOn} from '../lagSwitches';
import {beacon} from '../loadBeacon';
import {areaPillHold} from './areaResidency';

export const PREP_SLICE_MS=6,PREP_CAP_MS=1500,TV_AFTER_FRAMES=3,DEST_WARM_R=110,DEST_WARM_CHUNK=4,DEST_WALK_NODES=400;
const BEACH_DEST=/beach|cay|coral|coast|futsal/i;
export const travelSplitOn=()=>lagOn('travelsplit'),stadPreOn=()=>lagOn('stadpre'),beachPreOn=()=>lagOn('beachpre');
/** Is this map destination a beach (beachpre)? Exported for tests. */
export function beachDest(to:string){return BEACH_DEST.test(to);}

type R=T.WebGLRenderer;
/** The destination warm: objects within DEST_WARM_R of (x, z) whose material has no program yet: their programs issued (renderer.compile:
 *  with KHR_parallel_shader_compile they link in the background; noBlockPrograms' gate waits for them without blocking) and their textures
 *  uploaded (initTexture), a few per step. The list is found by a sliced walk of the scene (DEST_WALK_NODES nodes per check). */
export function createDestWarm(renderer:R,scene:T.Scene,camera:T.Camera,x:number,z:number){
 const walk:T.Object3D[]=[scene],list:T.Object3D[]=[],texQ:T.Texture[]=[],texSeen=new Set<T.Texture>(),matSeen=new Set<T.Material>(),sp=new T.Sphere();let at=0,items=0;
 const hasProgram=(m:T.Material)=>{try{return !!(renderer.properties.get(m) as {currentProgram?:unknown}).currentProgram;}catch{return true;}};
 return {
  get items(){return items;},
  /** One step within `ms` (at least a little work); true when done. */
  step(ms:number):boolean{
   const t0=performance.now();
   while(walk.length){for(let n=0;n<DEST_WALK_NODES&&walk.length;n++){const o=walk.pop()!;const ch=o.children;for(let i=0;i<ch.length;i++)walk.push(ch[i]);
     const r=o as T.Mesh;if(!(r.isMesh||(o as T.Points).isPoints||(o as T.Line).isLine)||!r.geometry)continue;
     const ms0=Array.isArray(r.material)?r.material:[r.material];let need=false;for(const m of ms0)if(m&&!matSeen.has(m)&&!hasProgram(m)){matSeen.add(m);need=true;}
     for(const m of ms0)if(m)for(const v of Object.values(m))if(v&&(v as T.Texture).isTexture&&!texSeen.has(v as T.Texture)){texSeen.add(v as T.Texture);texQ.push(v as T.Texture);}
     if(!need)continue;
     if(r.geometry.boundingSphere===null)try{r.geometry.computeBoundingSphere();}catch{continue;}
     o.updateWorldMatrix(true,false);sp.copy(r.geometry.boundingSphere!).applyMatrix4(o.matrixWorld);
     if(!Number.isFinite(sp.radius)||Math.hypot(sp.center.x-x,sp.center.z-z)-sp.radius<DEST_WARM_R)list.push(o);}
    if(performance.now()-t0>=ms)return false;}
   while(at<list.length&&performance.now()-t0<ms){const chunk=list.slice(at,at+DEST_WARM_CHUNK);at+=chunk.length;for(const o of chunk){try{renderer.compile(o,camera,scene);items++;}catch{/* a bad object: skip */}}}
   while(texQ.length&&performance.now()-t0<ms){const t=texQ.shift()!;try{renderer.initTexture(t);}catch{/* not uploadable */}}
   return at>=list.length&&!texQ.length;
  },
 };
}

type Job={step:(ms:number)=>boolean};
type Trip={to:string;tag:'tv'|'bp';t0:number;tHold:number;tPrep:number;jobs:Job[];k:number;max:number;commit:()=>void;capped:boolean;after:number;frames:number[];warm:ReturnType<typeof createDestWarm>|null;split:boolean};
let trip:Trip|null=null,ports:{renderer:R;scene:T.Scene;camera:T.Camera}|null=null,stadReady:(()=>boolean)|null=null;
/** Town: the renderer / scene / camera the destination warm uses (null = none: the prep then only holds for its other jobs). */
export function arrivePorts(p:typeof ports){ports=p;}
/** stadiumSit (stadpre): true once the crowd is built + opened (the travel prep waits for it, capped). */
export function arriveStadiumReady(fn:(()=>boolean)|null){stadReady=fn;}

/**
 * go() wraps the map trip's commit with this (before the pack hold). Default: returns `commit` unchanged. With travelsplit (any destination)
 * or beachpre (beach destinations) it returns a commit that starts the prep instead: pill held, jobs a slice per frame (tick), then the
 * real commit (the teleport) when done or after PREP_CAP_MS.
 */
export function wrapTravel(to:string,dest:{x:number;z:number}|null,commit:()=>void,extra?:Job[]):()=>void{
 const split=travelSplitOn(),beach=beachPreOn()&&beachDest(to);if(!split&&!beach)return commit;
 const t0=performance.now();areaPillHold(true);
 return ()=>{const now=performance.now();const warm=dest&&ports?createDestWarm(ports.renderer,ports.scene,ports.camera,dest.x,dest.z):null;
  const jobs:Job[]=[...(warm?[warm]:[]),...(split?extra??[]:[]),...(split&&to==='stadium'&&stadReady?[{step:()=>stadReady!()}]:[])];
  areaPillHold(true);trip={to,tag:split?'tv':'bp',t0,tHold:now,tPrep:now,jobs,k:0,max:0,commit,capped:false,after:-1,frames:[],warm,split};};
}
/** Town, once per frame before the travel step (`now` = the frame's rAF time): one slice of the trip's jobs; the commit when they are done
 *  (or capped); then the next frames' lengths (the cut frame first) for the beacon. */
let lastNow=0;
export function arriveTick(now:number){
 const dtMs=lastNow?now-lastNow:0;lastNow=now;const t=trip;if(!t)return;
 if(t.after>=0){t.frames.push(Math.round(dtMs));if(++t.after>=TV_AFTER_FRAMES)finish(t);return;}
 const s0=performance.now();let done=true;
 for(const j of t.jobs){const left=PREP_SLICE_MS-(performance.now()-s0);if(left<=0){done=false;break;}let ok=false;try{ok=j.step(left);}catch{ok=true;}if(!ok)done=false;}
 const ms=performance.now()-s0;t.k++;if(ms>t.max)t.max=ms;
 if(!done&&performance.now()-t.tHold<PREP_CAP_MS)return;
 t.capped=!done;t.tPrep=performance.now();t.after=0;try{t.commit();}catch{/* Town's own */}
 if(!t.split)areaPillHold(false);/* beachpre alone: the pill only while preparing */
}
function finish(t:Trip){
 trip=null;if(t.split)areaPillHold(false);
 beacon(`${t.tag}:${t.to} h${Math.round(t.tHold-t.t0)} p${Math.round(t.tPrep-t.tHold)} k${t.k} m${Math.round(t.max)} w${t.warm?.items??0} f${t.frames.join(',')}${t.capped?' x':''}`.slice(0,72));
}
/** A trip is being prepared (the frame loop keeps control of the player off meanwhile, like the pack hold). */
export function arriveBusy(){return !!trip&&trip.after<0;}
/** Tests. */
export function arriveResetForTest(){trip=null;ports=null;stadReady=null;}
/** travelsplit, map trip to the Arcade: the room's prepare (the rooms host, components/rooms/RoomLayer.tsx: the same call the door
 *  makes on approach; its build runs in the host's idle slices) started behind the pill instead of in the arrival frame. */
export function arcadeRoomJob():Job{
 let asked=false,done=false;
 return {step(){if(!asked){asked=true;try{const r=(window as unknown as {__rooms?:{prepareKey?:(k:string)=>Promise<unknown>}}).__rooms;if(!r?.prepareKey)return done=true;r.prepareKey('arcade:main').then(()=>{done=true;},()=>{done=true;});}catch{done=true;}}return done;}};
}

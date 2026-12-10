import type * as T from 'three';
import {welcomeHold6} from '@/lib/town/welcomeHold';
/**
 * welcome6 (Dec 10 2026, DARK `&lag_welcomeprep=6`; _recovery-nov20/WELCOME6-DEC10.md). The Arcade room's prepare ends with ONE warm draw
 * of the whole room (arcadeRoomScene.prepareGpu) after its compileAsync: on the real XS that frame (`room:ready`) held the first uses of the
 * room's programs (`nb:first bean-body / bean-limbs / bean-hat|hair ... out` = the room's own player bean under the room's render state,
 * 35-105 ms each), 7 texture uploads, and in 3 of 7 light-welcome runs a synchronous wait on a room program still compiling (pp 1.3-2.3 s).
 * Here, before that draw: the room's textures are uploaded ONE per calm frame, then its programs are first-used ONE program per calm frame
 * (camera layer 31 on that program's meshes + every light, so each program is the one the full draw makes), each only once its link
 * reports complete (COMPLETION_STATUS via three's isReady; never a synchronous status read; forced after FORCE_WAITS frames). The whole-room
 * draw that follows finds everything uploaded and first-used. While the welcome card is open (lib/town/welcomeHold.ts) nothing runs; the
 * door tap (urgent) skips the rest. Beacon `rf6:<programs>p <uploads>t <frames>f w<waits> s<skips> h<held ms> m<worst unit ms>`.
 */
const LAYER=31,LONG_MS=100,FORCE_WAITS=90,MAX_FRAMES=900;
type Prog={isReady?:()=>boolean};
type Props={get:(o:object)=>{currentProgram?:Prog;__webglTexture?:unknown}};
export type FirstUse6={programs:number;uploads:number;frames:number;waits:number;skips:number;heldMs:number;worstMs:number;urgent:boolean};
export function firstUse6Line(r:FirstUse6):string{return `rf6:${r.programs}p ${r.uploads}t ${r.frames}f w${r.waits} s${r.skips} h${Math.round(r.heldMs)} m${Math.round(r.worstMs)}${r.urgent?' u':''}`;}
/** Groups the scene's meshes by the program their material uses now (after compile). Pure enough to unit-test with plain objects. */
export function groupByProgram(meshes:readonly {material?:unknown}[],programOf:(m:object)=>Prog|undefined):Map<Prog,Set<object>>{
 const g=new Map<Prog,Set<object>>();
 for(const o of meshes){const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms){if(!m||typeof m!=='object')continue;const p=programOf(m as object);if(!p)continue;let s=g.get(p);if(!s){s=new Set();g.set(p,s);}s.add(o);}}
 return g;
}
export async function roomFirstUse6(o:{renderer:T.WebGLRenderer;scene:T.Object3D;camera:T.Camera;draw:()=>void;urgent:()=>boolean;cancelled:()=>boolean}):Promise<FirstUse6>{
 const r:FirstUse6={programs:0,uploads:0,frames:0,waits:0,skips:0,heldMs:0,worstMs:0,urgent:false};
 const props=(o.renderer as unknown as {properties:Props}).properties;
 const meshes:T.Mesh[]=[],lights:T.Object3D[]=[],tex=new Set<T.Texture>();
 o.scene.traverse(x=>{if((x as T.Light).isLight){lights.push(x);return;}const m=x as T.Mesh;if(!m.material)return;meshes.push(m);
  for(const mat of Array.isArray(m.material)?m.material:[m.material])for(const v of Object.values(mat as unknown as Record<string,unknown>))if(v&&(v as T.Texture).isTexture&&!(v as T.Texture&{isRenderTargetTexture?:boolean}).isRenderTargetTexture)tex.add(v as T.Texture);});
 const uploads=[...tex].filter(t=>{try{return !props.get(t).__webglTexture&&!!(t.image||(t as T.DataTexture).isDataTexture);}catch{return false;}});
 const groups=[...groupByProgram(meshes,m=>{try{return props.get(m).currentProgram;}catch{return undefined;}}).entries()];
 const frame=()=>new Promise<number>(res=>requestAnimationFrame(res));
 let last=0,waited=0;
 while(uploads.length||groups.length){
  if(o.cancelled())return r;
  if(o.urgent()){r.urgent=true;break;}
  const now=await frame();const dt=last?now-last:0;last=now;r.frames++;
  if(r.frames>MAX_FRAMES)break;
  if(welcomeHold6()){r.heldMs+=dt;continue;}
  if(dt>=LONG_MS||document.hidden){r.skips++;continue;}// calm frames only
  const a=performance.now();
  if(uploads.length){const t=uploads.shift()!;try{o.renderer.initTexture(t);r.uploads++;}catch{/* uploads at the draw */}}
  else{
   const [p,set]=groups[0];let ready=true;try{ready=typeof p.isReady!=='function'||p.isReady();}catch{ready=true;}
   if(!ready&&waited<FORCE_WAITS){waited++;r.waits++;continue;}
   groups.shift();waited=0;r.programs++;
   const cam=o.camera.layers.mask;o.camera.layers.set(LAYER);
   for(const x of set)(x as T.Object3D).layers.enable(LAYER);for(const l of lights)l.layers.enable(LAYER);
   try{o.draw();}finally{for(const x of set)(x as T.Object3D).layers.disable(LAYER);for(const l of lights)l.layers.disable(LAYER);o.camera.layers.mask=cam;}
  }
  r.worstMs=Math.max(r.worstMs,performance.now()-a);
 }
 // the hold also covers the whole-room draw that follows (the caller's): wait here while the card is open
 while(!o.cancelled()&&!o.urgent()&&welcomeHold6()){const a=performance.now();await frame();r.heldMs+=performance.now()-a;}
 if(o.urgent())r.urgent=true;
 return r;
}

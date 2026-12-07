import type * as T from 'three';
import type {RsPorts,RsStrip} from './roomSlice';
/** roomslice (DARK, lib/rooms/roomSlice.ts): a prepared room scene's textures and drawable objects (grouped by the program the
 *  compile gave their material) for runRoomSlices. Only what the whole-room warm draw would draw: visible objects (traverseVisible). */
/** `compileOne` (optional, step 0): make one object's programs the way the whole-room compile would (same scene lights, target, state). */
/** roomslice3 (Dec 7): `prog` / `ready` / `born` let a draw slice wait for its programs to complete (lib/rooms/roomSlice.ts). */
/** `split` (optional, roomtex Dec 6: lib/rooms/roomTexStrips.ts): a big canvas texture as strips; `swap(dst)` puts `dst` in its place in
 *  every material slot / uniform that held it. */
export function roomSlicePorts(scene:T.Scene,renderer:T.WebGLRenderer,draw:()=>void,compileOne?:(o:T.Object3D)=>void,progsPerSlice?:number,
 split?:(t:T.Texture,swap:(dst:T.Texture)=>void)=>readonly RsStrip[]|null):RsPorts<T.Object3D,T.Texture>{
 const tex:T.Texture[]=[],seenT=new Set<T.Texture>(),objs:T.Object3D[]=[],refs=new Map<T.Texture,{o:Record<string,unknown>;k:string}[]>();
 const ref=(t:T.Texture,o:Record<string,unknown>,k:string)=>{if(!split)return;let a=refs.get(t);if(!a)refs.set(t,a=[]);a.push({o,k});};
 const addTex=(v:unknown)=>{const t=v as T.Texture;if(t&&t.isTexture&&!seenT.has(t)&&!(t as {isRenderTargetTexture?:boolean}).isRenderTargetTexture){seenT.add(t);tex.push(t);}};
 if(scene.background)addTex(scene.background);
 scene.traverseVisible(o=>{const r=o as T.Mesh;if(!(r.isMesh||(o as T.Points).isPoints||(o as T.Line).isLine||(o as T.Sprite).isSprite)||!r.material)return;
  const ms=Array.isArray(r.material)?r.material:[r.material];let any=false;
  for(const m of ms){if(!m)continue;any=true;for(const [k,v] of Object.entries(m)){addTex(v);if(v&&(v as T.Texture).isTexture)ref(v as T.Texture,m as unknown as Record<string,unknown>,k);}const u=(m as T.ShaderMaterial).uniforms;if(u)for(const k in u){addTex(u[k]?.value);if(u[k]?.value?.isTexture)ref(u[k].value as T.Texture,u[k] as unknown as Record<string,unknown>,'value');}}
  if(any)objs.push(o);});
 /** grouped by the program their (first) material has NOW (after step 0 made them; a material with none yet = its own group) */
 const group=()=>{const g=new Map<unknown,T.Object3D[]>();for(const o of objs){const mm=(o as T.Mesh).material,m=(Array.isArray(mm)?mm.find(Boolean):mm) as T.Material;let key:unknown=m;try{key=(renderer.properties.get(m) as {currentProgram?:unknown}).currentProgram??m;}catch{key=m;}
  let a=g.get(key);if(!a)g.set(key,a=[]);a.push(o);}return [...g.values()];};
 const progs=()=>{try{return renderer.info.programs?.length??0;}catch{return 0;}};
 /** roomslice3: when step 0 issued each program's link (programs made before the slices: undefined) */
 const born=new Map<unknown,number>();
 const progOf=(o:T.Object3D):unknown=>{const mm=(o as T.Mesh).material,m=(Array.isArray(mm)?mm.find(Boolean):mm) as T.Material|undefined;if(!m)return null;try{return (renderer.properties.get(m) as {currentProgram?:unknown}).currentProgram??null;}catch{return null;}};
 const bytes=(t:T.Texture)=>{const im=t.image as {width?:number;height?:number;data?:{byteLength?:number}}|null;if(!im)return 0;if(im.data?.byteLength)return im.data.byteLength;return (im.width??0)*(im.height??0)*4;};
 const px=(t:T.Texture)=>{const im=t.image as {width?:number;height?:number}|null;return (im?.width??0)*(im?.height??0);};
 const ports:RsPorts<T.Object3D,T.Texture>={textures:tex,upload:t=>renderer.initTexture(t),bytes,px,get groups(){return group();},draw,now:()=>performance.now(),progsPerSlice,
  /* roomslice3: COMPLETION_STATUS_KHR through three's cached isReady (no extension: three says ready); LINK_STATUS / uniforms never read here */
  prog:progOf,/* rc-25: the room's glass (gashapon) in a draw slice of its own, first (FIRSTVISIT2 item C) */alone:o=>{const mm=(o as T.Mesh).material,m=(Array.isArray(mm)?mm.find(Boolean):mm) as T.Material|undefined;return /glass/i.test(String(m?.name||''))||/glass/i.test(o.name||'');},label:o=>{const mm=(o as T.Mesh).material,m=(Array.isArray(mm)?mm.find(Boolean):mm) as T.Material|undefined;return String(m?.name||o.name||m?.type||'?').slice(0,24);},ready:pr=>{const f=(pr as {isReady?:()=>boolean}|null)?.isReady;return typeof f!=='function'||!!f.call(pr);},born:pr=>born.get(pr)};
 if(split)ports.split=t=>split(t,dst=>{for(const r of refs.get(t)??[])r.o[r.k]=dst;});
 if(compileOne)ports.compile={items:objs,one:o=>{const n=progs();compileOne(o);const m=progs();if(m>n){const t=performance.now();try{for(const pr of renderer.info.programs!.slice(n))born.set(pr,t);}catch{/* no list */}}return Math.max(0,m-n);}};
 return ports;
}

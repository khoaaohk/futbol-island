import type * as T from 'three';
import type {RsPorts} from './roomSlice';
/** roomslice (DARK, lib/rooms/roomSlice.ts): a prepared room scene's textures and drawable objects (grouped by the program the
 *  compile gave their material) for runRoomSlices. Only what the whole-room warm draw would draw: visible objects (traverseVisible). */
/** `compileOne` (optional, step 0): make one object's programs the way the whole-room compile would (same scene lights, target, state). */
export function roomSlicePorts(scene:T.Scene,renderer:T.WebGLRenderer,draw:()=>void,compileOne?:(o:T.Object3D)=>void,progsPerSlice?:number):RsPorts<T.Object3D,T.Texture>{
 const tex:T.Texture[]=[],seenT=new Set<T.Texture>(),objs:T.Object3D[]=[];
 const addTex=(v:unknown)=>{const t=v as T.Texture;if(t&&t.isTexture&&!seenT.has(t)&&!(t as {isRenderTargetTexture?:boolean}).isRenderTargetTexture){seenT.add(t);tex.push(t);}};
 if(scene.background)addTex(scene.background);
 scene.traverseVisible(o=>{const r=o as T.Mesh;if(!(r.isMesh||(o as T.Points).isPoints||(o as T.Line).isLine||(o as T.Sprite).isSprite)||!r.material)return;
  const ms=Array.isArray(r.material)?r.material:[r.material];let any=false;
  for(const m of ms){if(!m)continue;any=true;for(const v of Object.values(m))addTex(v);const u=(m as T.ShaderMaterial).uniforms;if(u)for(const k in u)addTex(u[k]?.value);}
  if(any)objs.push(o);});
 /** grouped by the program their (first) material has NOW (after step 0 made them; a material with none yet = its own group) */
 const group=()=>{const g=new Map<unknown,T.Object3D[]>();for(const o of objs){const mm=(o as T.Mesh).material,m=(Array.isArray(mm)?mm.find(Boolean):mm) as T.Material;let key:unknown=m;try{key=(renderer.properties.get(m) as {currentProgram?:unknown}).currentProgram??m;}catch{key=m;}
  let a=g.get(key);if(!a)g.set(key,a=[]);a.push(o);}return [...g.values()];};
 const progs=()=>{try{return renderer.info.programs?.length??0;}catch{return 0;}};
 const bytes=(t:T.Texture)=>{const im=t.image as {width?:number;height?:number;data?:{byteLength?:number}}|null;if(!im)return 0;if(im.data?.byteLength)return im.data.byteLength;return (im.width??0)*(im.height??0)*4;};
 const ports:RsPorts<T.Object3D,T.Texture>={textures:tex,upload:t=>renderer.initTexture(t),bytes,get groups(){return group();},draw,now:()=>performance.now(),progsPerSlice};
 if(compileOne)ports.compile={items:objs,one:o=>{const n=progs();compileOne(o);return Math.max(0,progs()-n);}};
 return ports;
}

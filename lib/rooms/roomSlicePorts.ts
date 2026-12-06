import type * as T from 'three';
import type {RsPorts} from './roomSlice';
/** roomslice (DARK, lib/rooms/roomSlice.ts): a prepared room scene's textures and drawable objects (grouped by the program the
 *  compile gave their material) for runRoomSlices. Only what the whole-room warm draw would draw: visible objects (traverseVisible). */
export function roomSlicePorts(scene:T.Scene,renderer:T.WebGLRenderer,draw:()=>void):RsPorts<T.Object3D,T.Texture>{
 const tex:T.Texture[]=[],seenT=new Set<T.Texture>(),groups=new Map<unknown,T.Object3D[]>();
 const addTex=(v:unknown)=>{const t=v as T.Texture;if(t&&t.isTexture&&!seenT.has(t)&&!(t as {isRenderTargetTexture?:boolean}).isRenderTargetTexture){seenT.add(t);tex.push(t);}};
 if(scene.background)addTex(scene.background);
 scene.traverseVisible(o=>{const r=o as T.Mesh;if(!(r.isMesh||(o as T.Points).isPoints||(o as T.Line).isLine||(o as T.Sprite).isSprite)||!r.material)return;
  const ms=Array.isArray(r.material)?r.material:[r.material];let key:unknown=null;
  for(const m of ms){if(!m)continue;for(const v of Object.values(m))addTex(v);const u=(m as T.ShaderMaterial).uniforms;if(u)for(const k in u)addTex(u[k]?.value);
   if(key===null){try{key=(renderer.properties.get(m) as {currentProgram?:unknown}).currentProgram??m;}catch{key=m;}}}
  if(key===null)return;let g=groups.get(key);if(!g)groups.set(key,g=[]);g.push(o);});
 return {textures:tex,upload:t=>renderer.initTexture(t),groups:[...groups.values()],draw,now:()=>performance.now()};
}

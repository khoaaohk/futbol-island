/** SAND-4: the sun's shadow of everything built, worked out once per change of the sand into a small texture (R = the height over the beach
 * below which this place lies in the shade, G = how far off that is thrown from, B = the shade of the goal's bars on the ground). The sand, the
 * water and the drums then read ONE texel a pixel where they took six samples each: one soft shadow joined to the foot, without steps or loose
 * blobs, and less work for a phone. Only where the engine draws half-float targets (its SURFACE switch); else sandShaders.ts keeps its loop. */
import * as T from 'three';
import {SHADE_VERT,SHADE_FRAG} from './sandShaders';

export function createSandShade(o:{renderer:T.WebGLRenderer;render:(s:T.Scene,c:T.Camera)=>void;uniforms:Record<string,T.IUniform>;defines:Record<string,string>;w:number;d:number;coarse:boolean}){
 const cell=o.coarse?.08:.055,rt=new T.WebGLRenderTarget(Math.round(o.w/cell),Math.round(o.d/cell),{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
 const mat=new T.ShaderMaterial({uniforms:o.uniforms,vertexShader:SHADE_VERT,fragmentShader:SHADE_FRAG,defines:o.defines,toneMapped:false,depthTest:false,depthWrite:false}),geo=new T.PlaneGeometry(2,2),quad=new T.Mesh(geo,mat),scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 quad.frustumCulled=false;scene.add(quad);let made=0;
 return {texture:rt.texture,get made(){return made;},/** what is drawn, and where (its program is made before the first use) */scene,cam,target:rt,
  update(){const r=o.renderer,was=r.getRenderTarget(),ac=r.autoClear,tone=r.toneMapping;r.autoClear=false;r.toneMapping=T.NoToneMapping;try{r.setRenderTarget(rt);o.render(scene,cam);made++;}finally{r.setRenderTarget(was);r.autoClear=ac;r.toneMapping=tone;}},
  dispose(){rt.dispose();mat.dispose();geo.dispose();}};}

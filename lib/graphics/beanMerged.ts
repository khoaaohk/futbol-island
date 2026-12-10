import * as T from 'three';
import {BEAN_GLSL as G,BD,BeanMaterial,type BeanKind} from './beanSkin';
import {COMIC_LIGHT_PRESETS} from './islandLighting';
/**
 * phone-prep (Dec 10 2026, DARK `&lag_welcomeprep=5`; _recovery-nov20/PHONE-PREP-DEC10.md). The welcome's light preview (=4) linked 11
 * programs: body / limbs / hair / hat are four bean shaders (beanSkin.ts BeanMaterial: one onBeforeCompile per kind), the stand top and the
 * contact blob two unlit ones, and three.js compiles hidden parts too. Here, on the light stage only (loaded by dynamic import):
 *  - mergeBeanMaterials: every beanSkin BeanMaterial of the rig gets ONE shader: all four kinds' vertex shapes and fragment paints in one
 *    source, picked by a per-material uniform (`beanKindU` 0 body / 1 limbs / 2 head, `beanStyleU` the hair or hat texel); same defines,
 *    one customProgramCacheKey, so a look change (hair, hat, kit, face) is a uniform / row change, never a new program. The source is the
 *    shipped parts verbatim (BEAN_GLSL), only the per-kind attribute / varying declarations are merged and `beanShape` renamed per kind.
 *  - visibleCompile: renderer.compile of the visible objects only (a hidden part's program links when it is first shown).
 *  - unlitShare: the stand's cream top (MeshBasic, opaque) drawn with the blob's program (MeshBasic + map, transparent): a 1x1 white map,
 *    transparent at opacity 1 (NormalBlending: the same colour), drawn before the blob (renderOrder) as it was when opaque.
 * The bean's shadow depth materials are untouched (the light stage casts no shadow).
 */
const DECL_V=`uniform int beanKindU;uniform int beanStyleU;
attribute vec2 beanUA;attribute vec4 beanLimb;attribute vec3 beanLocal;attribute vec3 beanLocalN;attribute float beanPaint;attribute float beanDetail;attribute vec4 beanAnchor;
flat varying float vBeanRow;varying float vBeanU;varying vec4 vBeanSC;varying float vBeanPx;flat varying float vBeanPaint;varying vec3 vBeanS;
`;
const strip=(s:string)=>s.split('\n').filter(l=>!/^\s*(attribute |flat varying |varying )/.test(l)).join('\n');
const named=(s:string,n:string)=>{const o=strip(s);if(!o.includes('void beanShape(){'))throw new Error('beanMerged: beanShape not found');return o.replace('void beanShape(){','void beanShape'+n+'(){');};
const LOD=`
if(beanKindU==0){vBeanPx=beanPxPerMetre(gl_Position);}
else if(beanKindU==1){if(beanDetail>.5&&beanPxPerMetre(gl_Position)*1.7<34.)gl_Position=vec4(0.,0.,2.,1.);}
else if(beanCollapse)gl_Position=vec4(0.,0.,2.,1.);`;
let shapes:string|null=null;
function vertexShapes():string{
 if(!shapes)shapes=DECL_V+named(G.BODY_VERTEX,'Body')+'\n'+named(G.LIMB_VERTEX,'Limb')+'\n'+named(G.HEAD_VERTEX.replace('BEAN_STYLE_TEXEL','beanStyleU'),'Head')+
  '\nvoid beanShape(){if(beanKindU==0)beanShapeBody();else if(beanKindU==1)beanShapeLimb();else beanShapeHead();}\n';
 return shapes;
}
/** The merged vertex shader (the non-depth patch of beanSkin.ts patchVertex, every kind at once). */
export function mergedVertex(src:string):string{
 src=src.replace('#include <common>','#include <common>\n'+G.COMMON+vertexShapes());
 src=src.replace('#include <beginnormal_vertex>','beanShape();vec3 objectNormal=beanN;').replace('#include <begin_vertex>','vec3 transformed=beanP;');
 src=src.replace('#include <common>','#include <common>\nvarying vec3 vBeanW;uniform float beanUnder,uWaterTime,uBeanWaterY,uBeanWaterStill;').replace('#include <project_vertex>',G.BEAN_WOBBLE_VERTEX+'\n#include <project_vertex>\n'+G.BEAN_WORLD_VERTEX);
 return src.replace('#include <project_vertex>','#include <project_vertex>\n'+LOD);
}
/** The merged fragment shader: body pars (the superset: club, face, digits, name) + the limb / head varyings; paint by kind. */
export function mergedFragment(src:string):string{
 return src.replace('#include <common>','#include <common>\n'+G.FRAG_COMMON+G.BODY_FRAG_PARS+'\nuniform int beanKindU;flat varying float vBeanPaint;varying vec3 vBeanS;\n'+G.BEAN_UNDER_PARS)
  .replace('#include <color_fragment>',`if(beanKindU==0)${G.BODY_FRAG}\nelse if(beanKindU==1)${G.LIMB_FRAG}\nelse ${G.HEAD_FRAG}`)
  .replace('#include <opaque_fragment>',G.CLAY+G.BEAN_UNDER+'\n#include <opaque_fragment>');
}
export const BEAN_MERGED_KEY='bean-merged-v1';
const kindU=(k:BeanKind)=>k==='body'?0:k==='limbs'?1:2;
/** Puts every beanSkin BeanMaterial under `root` on the merged shader (idempotent). Returns how many it changed. A rig whose body
 *  carries BEAN_NAME (the own player's back name; not on the preview) gets the define on every part so they still share one program. */
export function mergeBeanMaterials(root:T.Object3D):number{
 const mats:BeanMaterial[]=[];root.traverse(o=>{const mm=(o as T.Mesh).material;if(!mm)return;for(const m of Array.isArray(mm)?mm:[mm])if(m instanceof BeanMaterial&&!mats.includes(m))mats.push(m);});
 const named=mats.some(m=>m.defines?.BEAN_NAME!==undefined);let n=0;
 for(const m of mats){
  if(named&&m.defines?.BEAN_NAME===undefined){m.defines={...(m.defines??{}),BEAN_NAME:''};m.needsUpdate=true;}
  if(m.userData.beanMerged)continue;
  const k={beanKindU:{value:kindU(m.beanKind)},beanStyleU:{value:m.beanKind==='hat'?BD.hat1:BD.hair}};
  m.onBeforeCompile=shader=>{Object.assign(shader.uniforms,m.beanUniforms,k);shader.vertexShader=mergedVertex(shader.vertexShader);shader.fragmentShader=mergedFragment(shader.fragmentShader);};
  m.customProgramCacheKey=()=>BEAN_MERGED_KEY;m.userData.beanMerged=true;m.needsUpdate=true;n++;
 }
 return n;
}
/** renderer.compile of the VISIBLE objects only (three's compile walks hidden ones too): hidden objects' materials are lifted for the
 *  call and put back. Returns the materials compiled (as three does). */
export function visibleCompile(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera):Set<T.Material>{
 const vis=new Set<T.Object3D>();scene.traverseVisible(o=>vis.add(o));const lifted:[T.Object3D,unknown][]=[];
 scene.traverse(o=>{const x=o as T.Mesh;if(x.material&&!vis.has(o)){lifted.push([o,x.material]);(x as unknown as {material:unknown}).material=undefined;}});
 try{return renderer.compile(scene,camera) as Set<T.Material>;}finally{for(const [o,m] of lifted)(o as unknown as {material:unknown}).material=m;}
}
/** three r169 AgXToneMapping (tonemapping_pars_fragment) on one linear colour, in place. */
export function agx(c:[number,number,number],exposure:number):[number,number,number]{
 const mul=(m:number[],v:number[])=>[m[0]*v[0]+m[3]*v[1]+m[6]*v[2],m[1]*v[0]+m[4]*v[1]+m[7]*v[2],m[2]*v[0]+m[5]*v[1]+m[8]*v[2]];/* GLSL mat3 = columns */
 const S2R=[.6274,.0691,.0164,.3293,.9195,.088,.0433,.0113,.8956],R2S=[1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187];
 const IN=[.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859];
 const OUT=[1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405];
 const mn=-12.47393,mx=4.026069;let v=mul(IN,mul(S2R,c.map(x=>x*exposure)));
 v=v.map(x=>Math.min(1,Math.max(0,(Math.log2(Math.max(x,1e-10))-mn)/(mx-mn)))).map(x=>{const x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;});
 v=mul(OUT,v).map(x=>Math.pow(Math.max(0,x),2.2));v=mul(R2S,v).map(x=>Math.min(1,Math.max(0,x)));return [v[0],v[1],v[2]];
}
/** The unlit pair on ONE program (MeshBasic + map, transparent, not tone-mapped): the stand's cream top (opaque, untonemapped) gets a
 *  1x1 white map and transparent at opacity 1 (NormalBlending: the same colour), drawn before the blob as when it was opaque; the blob
 *  (tone-mapped) stops tone mapping and takes its single tint colour already through AgX (`rgb` = its canvas colour 0..255, linear-decoded):
 *  the same pixels within rounding. Returns the materials changed. */
export function unlitShare(stand:T.Object3D|null|undefined,white:T.Texture,blob:T.Mesh,rgb:[number,number,number],exposure=COMIC_LIGHT_PRESETS.day.exposure):number{
 let n=0;stand?.traverse(o=>{const x=o as T.Mesh,m=x.material as T.MeshBasicMaterial|undefined;if(!x.isMesh||!m||Array.isArray(m)||!m.isMeshBasicMaterial||m.map||m.transparent||m.toneMapped)return;
  m.map=white;m.transparent=true;m.opacity=1;m.depthWrite=true;m.needsUpdate=true;x.renderOrder=Math.min(x.renderOrder,blob.renderOrder-1);n++;});
 const bm=blob.material as T.MeshBasicMaterial;
 if(bm&&bm.toneMapped){const c=new T.Color().setRGB(rgb[0]/255,rgb[1]/255,rgb[2]/255,T.SRGBColorSpace)/* sRGB -> linear working space */,lin:[number,number,number]=[c.r,c.g,c.b],t=agx(lin,exposure);
  /* map rgb (constant) x colour, tone-mapped -> the same rgb x colour' untonemapped: colour' = AgX(map rgb) / map rgb (linear) */
  bm.color.setRGB(t[0]/Math.max(lin[0],1e-6),t[1]/Math.max(lin[1],1e-6),t[2]/Math.max(lin[2],1e-6),T.LinearSRGBColorSpace);bm.toneMapped=false;bm.needsUpdate=true;n++;}
 return n;
}

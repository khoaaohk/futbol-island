import * as T from 'three';
/**
 * Far fade for small dressing (Nov 28 2026 budget pass; owner: every place at least 15 to 20 % cheaper per frame than the current
 * look, detail spent inside that). The comic beaches' small pieces (shore scatter, sand marks, the grass edge, towels, balls, kites)
 * are merged into their own paint batch per chunk (world.ts, `userData.farFade`), and each piece SHRINKS to nothing between
 * FAR_FADE.from and FAR_FADE.to metres from the camera (ground distance; the play camera stands ~20 m behind and above the player, so
 * this is ~40 to 65 m beyond the player), toward its own foot: full detail near the camera, no pop
 * (a 5 cm shell 40 m away is under a pixel when it goes). A shrunk piece is a zero-area triangle set: the GPU drops it before
 * tiling and shading, in the view and in the shadow map (the depth material shrinks it the same way, so no shadow of an absent prop).
 *
 * Where the pivot comes from: the batch's `uv` slot (unused by these pieces: no wind, no night glow) holds each piece's foot x, z.
 * The program is the plain paint program (no wind / glow patch) plus 5 lines in the vertex shader; nothing per pixel.
 */
export const FAR_FADE={from:62,to:86} as const;
const uniforms={uFarFade:{value:new T.Vector2(FAR_FADE.from,FAR_FADE.to)},uFadeEye:{value:new T.Vector3()}};
const VERTEX=`#include <begin_vertex>
{float fd=distance(uFadeEye.xz,uv),fs=1.-smoothstep(uFarFade.x,uFarFade.y,fd);transformed.xz=uv+(transformed.xz-uv)*fs;transformed.y*=fs;}`;
const patch=(sh:{uniforms:Record<string,T.IUniform>;vertexShader:string})=>{sh.uniforms.uFarFade=uniforms.uFarFade;sh.uniforms.uFadeEye=uniforms.uFadeEye;
 sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec2 uFarFade;uniform vec3 uFadeEye;').replace('#include <begin_vertex>',VERTEX);
 // three declares the uv attribute in every program's prefix (WebGLProgram), the depth program included
};
const shared=new Map<T.Material,T.MeshStandardMaterial>();
/** The far-fade twin of a palette paint (one per paint, shared island-wide): vertex colours, same settings, + the shrink. */
export function farFadeMaterial(source:T.MeshStandardMaterial):T.MeshStandardMaterial{let m=shared.get(source);if(m)return m;
 m=source.clone();m.color.set(0xffffff);m.vertexColors=true;m.name='far-fade';m.onBeforeCompile=patch;m.customProgramCacheKey=()=>'far-fade';shared.set(source,m);return m;}
let depth:T.MeshDepthMaterial|null=null;
/** Hook a merged far-fade batch: the shadow pass draws it with the same shrink, and the eye is the VIEW camera in both passes. */
export function bindFarFade(mesh:T.Mesh){
 if(!depth){depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});depth.onBeforeCompile=patch;depth.customProgramCacheKey=()=>'far-fade-depth';}
 mesh.customDepthMaterial=depth;
 const eye=(camera:T.Camera)=>{const e=camera.matrixWorld.elements;uniforms.uFadeEye.value.set(e[12],e[13],e[14]);
  if(typeof process!=='undefined'&&process.env.NODE_ENV!=='production'&&typeof window!=='undefined'){const b=(window as unknown as {__fiBudget?:{fade?:number}}).__fiBudget;const v=b&&b.fade!==undefined?(b.fade===0?1e5:b.fade):null;uniforms.uFarFade.value.set(v??FAR_FADE.from,v===null?FAR_FADE.to:v+1);/* dev: 0 = no fade, d = cut at d m */}};
 mesh.onBeforeRender=(_r,_s,camera)=>{if((camera as T.PerspectiveCamera).isPerspectiveCamera)eye(camera);};
 mesh.onBeforeShadow=(_r,_o,camera)=>{eye(camera);};
}

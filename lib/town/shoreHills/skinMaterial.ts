// The look of the cove's new ground (ground.ts): one program, one draw. Rock keeps its painted corners; everything else is the island's own
// beach and the island's own lawn, worked out in world metres, so the new ground meets the old one without a seam. Which of the two a pixel
// shows is a distance in metres (`aMix.x` into the grass, `aMix.y` from the middle of a trail, `aMix.z` its half width), torn by the lawn's tile
// like every other lawn edge. The words come from lib/graphics, handed in by world.ts: this lazy chunk imports no island module.
import type * as THREE from 'three';
type Mat=THREE.MeshStandardMaterial;type Shader=Parameters<Mat['onBeforeCompile']>[0];
export type SkinWords={applyGroundTint:(m:Mat,kind:'mixed')=>Mat;comicSandGlsl:()=>string;comicGrassToneGlsl:()=>string;comicTileUv:(kind:string)=>string|null;comicTileBias:()=>number;comicGroundTile:(kind:string)=>{value:THREE.Texture}|null;
 SAND_TILE:{value:THREE.Texture|null};COMIC_GROUND:Partial<Record<string,readonly number[]>>;BEACH_WET:{from:number;to:number;noise:number;dark:readonly number[]}};
/** How a lawn's edge is torn (m; less on a steep side, where the same tear would be drawn out into needles), how much of that a trail's edge
 *  gets (more, and a path of 1.2 m falls into patches), how crisp the edge is, the darker lip on its side. */
const TORN=1.15,TUFT=.55,PATH=.42,CRISP=4.2,LIP=.2;
export function skinMaterial(T:Pick<typeof THREE,'MeshStandardMaterial'|'Color'>,W:SkinWords):Mat{
 const m=W.applyGroundTint(new T.MeshStandardMaterial({color:'#ffffff',vertexColors:true,roughness:.95}),'mixed'),first=m.onBeforeCompile,key=m.customProgramCacheKey,tile=W.comicGroundTile('grass'),uv=W.comicTileUv('grass');m.name='summit-isle-hill';/* the camera finds hills by it (camViews hillScan) */
 const v3=(a:readonly number[])=>`vec3(${a.map(v=>v.toFixed(4)).join(',')})`,hex=(h:string)=>{const c=new T.Color(h);return v3([c.r,c.g,c.b]);},grade=(k:string)=>`\n#ifdef COMIC_GRADE2\n*${v3(W.COMIC_GROUND[k]??[1,1,1])}\n#endif\n`,B=W.BEACH_WET;
 m.customProgramCacheKey=()=>key.call(m)+'-cove';
 m.onBeforeCompile=(sh:Shader,r)=>{first.call(m,sh,r);const cut=(s:string,a:string|RegExp,b:string)=>{const o=s.replace(a,()=>b);if(o===s)throw new Error('cove ground: '+String(a).slice(0,50));return o;};
  /* no ink where one fold stands in front of another, as on the Summit's slopes */
  sh.fragmentShader=cut(sh.fragmentShader,'gl_FragColor.a=uComicMark;','gl_FragColor.a=uComicMark+.25*(1.-uComicMark);');if(!tile||!uv)return;
  sh.uniforms.uGroundTile=tile;sh.uniforms.uCoveSand=W.SAND_TILE;const hour=sh.fragmentShader.includes('uGrassTone')?'*uGrassTone':'';
  sh.vertexShader=cut(cut(sh.vertexShader,'#include <common>','#include <common>\nattribute vec4 aMix;attribute float aShore;varying vec4 vMix;varying vec2 vIn;'),'#include <project_vertex>','#include <project_vertex>\nvMix=aMix;vIn=vec2(aShore,normal.y);');
  sh.fragmentShader=cut(sh.fragmentShader,'#include <common>','#include <common>\nvarying vec4 vMix;varying vec2 vIn;uniform sampler2D uCoveSand;');
  sh.fragmentShader=cut(sh.fragmentShader,/texture2D\(uGroundTile,mat2\(\.83,\.56,-\.56,\.83\)\*vGT\.xz\*[\d.]+\+n\*\.11\)/,`texture2D(uGroundTile,${uv},${W.comicTileBias().toFixed(2)})`);
  sh.fragmentShader=cut(sh.fragmentShader,'if(uGroundGrain>0.){',`
#ifdef COMIC_LOOK
{vec2 sq=mat2(.83,.56,-.56,.83)*vGT.xz*.1+n*.11,sx=dFdx(sq),sy=dFdy(sq);
if(vMix.w>.3){${W.comicGrassToneGlsl()}
 float worn=vMix.z-vMix.y,torn=((gt.a-.5)*${TORN.toFixed(2)}+gs*${TUFT.toFixed(2)})*clamp(vIn.y*vIn.y*1.5-.35,.22,1.)*clamp(abs(normalize(cameraPosition-vGT).y)*4.5,.3,1.)/* seen flat, a torn edge was drawn out into streaks */,ce=min(vMix.x+torn,torn*${PATH.toFixed(2)}-worn)*${CRISP.toFixed(2)},ck=clamp(ce,0.,1.);
 vec3 lawn=${hex('#608870')}*cg${hour}${grade('grass')}*vMix.w*(1.-${LIP.toFixed(2)}*clamp(2.-ce,0.,1.));
 if(ck<1.){float tread=clamp(worn*2.5+.6,0.,1.)*clamp(vMix.x,0.,1.)*(1.-.5*gs);vec4 gt=textureGrad(uCoveSand,sq,sx,sy);diffuseColor.rgb=${hex('#f1d6a1')};${W.comicSandGlsl()}
  float sh=vIn.x+(gt.a-.5)*${B.noise.toFixed(2)};diffuseColor.rgb=diffuseColor.rgb${grade('beach')}*(1.-${v3(B.dark)}*(1.-smoothstep(${B.from.toFixed(2)},${B.to.toFixed(2)},sh)))*(1.-vec3(.085,.08,.05)*clamp((${(B.to+2.6).toFixed(2)}-sh)*.38462,0.,1.))*(1.+clamp((gt.b-.5)*clamp(5.-abs(sh-3.9)*7.,0.,4.),-.4,.16))*(1.-vec3(.10,.12,.15)*tread);}
 diffuseColor.rgb=mix(diffuseColor.rgb,lawn,ck);}}
#endif
if(uGroundGrain>0.){`);};
 return m;}

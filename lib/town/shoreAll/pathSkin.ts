// How a path ends on a beach (?shore=1; Khoa, Dec 31 2026: "Fix the path going into the sand"). The paving belongs to the lawn; on the beach it is trodden sand and then
// nothing. All of it is colour, in the trails' own program: the pixel works out the island's beach (its picture, its tone of the hour) beside the paving, tears one into the
// other with the trail's tile, and is the bare beach before the mesh stops, so no outline is left to see. Pieces with aVerge.y < 0 (pathEnds.ts softPath) take this way:
// x = metres in from the side that are missing to the middle, -y = half the width, z = metres past the lawn's edge (less than 0: still on the lawn).
// The words come from lib/graphics (groundTint.ts hands them in): this lazy chunk imports no island module.
import type * as THREE from 'three';
import {bare} from './lawnRim';
import {gravelGlsl,gravelTile} from './pathGravel';
type Mat=THREE.MeshStandardMaterial;
export type PathWords={sand:()=>string;tile:()=>{value:THREE.Texture|null};lawn:string;lip:number;/** the beach's own colour grade (groundTint.ts COMIC_GROUND.land) */grade:readonly number[];toned:boolean;color:(hex:string)=>string};
/** Metres past the lawn's edge: the paving is gone by `paved`, the trodden sand fades from `tread[0]` to `tread[1]` (pathEnds.ts GONE is a little more). */
export const FADE={paved:3.3,tread:[3.8,7.6],/** a tenth darker to the eye: the bright day flattens what the evening shows */dark:.24,day:.16} as const;
const f=(v:number)=>v.toFixed(3);
export function pathSkin(m:Mat,W:PathWords):Mat{const first=m.onBeforeCompile,key=m.customProgramCacheKey;m.customProgramCacheKey=()=>key.call(m)+'-beach-gravel';
 m.onBeforeCompile=(sh,r)=>{first.call(m,sh,r);const cut=(s:string,a:string,b:string)=>{const o=s.replace(a,()=>b);if(o===s)throw new Error('path skin: '+a);return o;};
  if(!sh.fragmentShader.includes('vec3 cg='))return;/* the plain look has no painted tile */sh.uniforms.uPathSand=W.tile();sh.uniforms.uPathGravel=gravelTile((sh.uniforms.uGroundTile?.value as THREE.Texture|null)?.anisotropy);
  sh.fragmentShader=cut(sh.fragmentShader,'#include <common>','#include <common>\nuniform sampler2D uPathSand,uPathGravel;');
  /* what the path is made of, and the lawn's line along it, in place of the trail's one flat colour (the comic half only) */{const F=sh.fragmentShader,a=F.indexOf('{float ed=vVerge.y>.01?'),z=F.indexOf('\n#else',a);if(a<0||z<0)throw new Error('path skin: verge');sh.fragmentShader=F.slice(0,a)+gravelGlsl(`${W.lawn}*cg${W.toned?'*uGrassTone':''}`,W.lip,F.includes('uPaveTone')?'uPaveTone':'')+F.slice(z);}
  sh.fragmentShader=cut(sh.fragmentShader,'if(uGroundGrain>0.){',`
#ifdef COMIC_LOOK
{vec2 sq=mat2(.83,.56,-.56,.83)*vGT.xz*.1+n*.11,sx=dFdx(sq),sy=dFdy(sq),gx=dFdx(vGT.xz)*.3672,gy=dFdy(vGT.xz)*.3672;
if(vVerge.y<-.01){float ed=-vVerge.y-vVerge.x,run=vVerge.z,pa=gt.a-.5,torn=pa*1.15+gs*.55;
 float tread=smoothstep(-.15,1.25,ed+torn*1.1)*(1.-smoothstep(${f(FADE.tread[0])},${f(FADE.tread[1])},run+torn*1.6));
 float paved=clamp((${f(FADE.paved/2)}-run+torn*2.6+min(ed-.75,0.)*1.3)*.8+.5,0.,1.)*clamp((ed+torn*.9)*1.8,0.,1.)*(1.-smoothstep(2.,3.3,run));
 vec3 pave=diffuseColor.rgb;vec4 gg=vec4(.5);if(uGroundDetail>0.)gg=textureGrad(uPathSand,sq,sx,sy);
 {vec4 gt=mix(gg,vec4(.5),.55*tread);diffuseColor.rgb=${W.color('#f1d6a1')};
#ifdef COMIC_GRADE2
 diffuseColor.rgb=max(mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,1.14),0.);/* comicLook.ts COLOR_POST2: every other ground has it by now */
#endif
 ${W.sand()}
#ifdef COMIC_GRADE2
 diffuseColor.rgb*=vec3(${W.grade.map(f).join(',')});
#endif
 }
 diffuseColor.rgb*=1.-(${f(FADE.dark)}${W.toned?`+${f(FADE.day)}*clamp(uSandTone.z*3.-6.,0.,1.)`:''})*vec3(1.03,1.,.9)*tread;
 diffuseColor.rgb=mix(diffuseColor.rgb,pave,paved);
 float ex=clamp((run+.5)*.49,0.,1.);vec4 gb=vec4(.5);if(uGroundDetail>0.)gb=textureGrad(uGroundTile,vGT.xz*.3672,gx,gy);float bare=${bare('ex','gt','gg','gb')};/* the lawn beside the path ends as the lawn itself does (lawnRim.ts) */
 float er=(ed+pa*.7-.3)*6.,over=(1.-clamp(er,0.,1.))*(1.-bare);
 diffuseColor.rgb=mix(diffuseColor.rgb,${W.lawn}*cg*${W.toned?'uGrassTone*':''}(1.-${f(W.lip)}*clamp(er+1.5,0.,1.)*(1.-ex)),over);}}
#endif
if(uGroundGrain>0.){`);};
 return m;}

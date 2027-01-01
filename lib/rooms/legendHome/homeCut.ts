import * as T from 'three';
import {GROUPS} from './homeKit';
import type {Space} from './homeSpace';
/**
 * Nando's home: what stands between the lens and the player is cut away. A post, a lamp, a curtain or a plant in that line opens in a round hole with a soft, dotted rim; the floor under the feet never does.
 * A part of the house wears the cutting material only in the pictures in which it really is in the way: a `discard` costs a phone the early depth test, so the plain material is the rule.
 */
export const BIT=Object.fromEntries([...GROUPS,'glow','leaves','cloth'].map((g,i)=>[g,1<<i])) as Record<string,number>;
export function createCut(space:Space){
 const eye={value:new T.Vector3()},who={value:new T.Vector4()},made:T.Material[]=[];
 /** Adds the hole to a material (kept: what it did to its program before). */
 const patch=<M extends T.Material>(m:M,tag:string):M=>{const first=m.onBeforeCompile,key=m.customProgramCacheKey;m.onBeforeCompile=function(this:T.Material,s,r){first.call(this,s,r);s.uniforms.uCutEye=eye;s.uniforms.uCutWho=who;
   s.vertexShader='varying vec3 vCutAt;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n {vec4 cutAt=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n cutAt=instanceMatrix*cutAt;\n#endif\n vCutAt=(modelMatrix*cutAt).xyz;}');
   s.fragmentShader='varying vec3 vCutAt;uniform vec3 uCutEye;uniform vec4 uCutWho;\n'+s.fragmentShader.replace('void main() {','void main() {\n if(vCutAt.y>uCutWho.w+.06){vec3 l=uCutWho.xyz-uCutEye,q=vCutAt-uCutEye;float n=length(l),t=dot(q,l)/n;if(t<n-.42){vec3 o=q-l*(t/n);o.y*=.62;float r=mix(.30,.60,clamp(t/n,0.,1.)),e=length(o)/r,g=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(length(q)<.34||e<.82+.3*g)discard;}}');};
  m.customProgramCacheKey=function(this:T.Material){return key.call(this)+'|home-cut-1'+tag;};made.push(m);return m;};
 return {
  /** The same material, with the hole. */
  of<M extends T.Material>(m:M,tag:string):M{const c=m.clone() as M;c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;return patch(c,tag);},
  /** The lens, the player's middle and feet; answers with the parts that are in the way. */
  aim(x:number,y:number,z:number,px:number,feet:number,pz:number,/** the floor: it stays whole */floor=feet):number{eye.value.set(x,y,z);who.value.set(px,feet+.95,pz,floor);let mask=space.by(x,y,z);
   for(const h of [.3,.95,1.6])for(const s of [-.32,0,.32]){const tx=px,ty=feet+h,tz=pz,l=Math.hypot(tx-x,ty-y,tz-z)||1,ox=-(tz-z)/l*s,oz=(tx-x)/l*s;for(let t=.12;t<l-.3;t+=.12){const q=t/l;mask|=space.on(x+(tx+ox-x)*q,y+(ty-y)*q,z+(tz+oz-z)*q);}}return mask;},
  dispose(){for(const m of made)m.dispose();}};}
export type Cut=ReturnType<typeof createCut>;

/**
 * The bug swarm's materials (Oct 20 2026, bugSwarm.ts): one MeshStandardMaterial for every bug model (vertex colours, no
 * textures) whose vertex shader flaps wings / lifts wing cases / walks legs per instance (iFlap, iPose; model attributes aWing,
 * aMisc from bugModels.ts), and an additive glow sprite for the fireflies. Every bug mesh shares one compiled program.
 */
import * as T from 'three';
import {comicOn} from './comicLook';
import {instanceColorAlways,progsOn,whiteInstanceColor} from './progMerge';
/** lag_progs: a bug pool always carries an instanceColor (white = x 1.0 on the vertex colour), so pools with and without per-bug
 *  colours share ONE bug program (progMerge.ts). */
export const bugInst=<M extends T.InstancedMesh>(m:M):M=>{if(progsOn())whiteInstanceColor(m);return m;};

const SHADER_KEY='bug-swarm-shader-v1-rim';
export type BugUniforms={uTime:{value:number};uFade:{value:number}};
/** The shared bug material: flapping / walking vertex shader, sheen and lantern glow in the fragment. */
export function bugMaterial(u:BugUniforms){
 const m=new T.MeshStandardMaterial({color:'#ffffff',roughness:.62,metalness:0,vertexColors:true,side:T.DoubleSide});
 m.onBeforeCompile=s=>{s.uniforms.uTime=u.uTime;s.uniforms.uFade=u.uFade;
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec4 aWing;attribute vec4 aMisc;attribute vec4 iFlap;attribute vec4 iPose;uniform float uTime;uniform float uFade;varying float vSheen;varying float vGlow;`)
   .replace('#include <beginnormal_vertex>',`vec3 objectNormal=vec3(normal);
#ifdef USE_TANGENT
vec3 objectTangent=vec3(tangent.xyz);
#endif
vec3 bugP=position;
{float kind=aWing.y;
 if(kind>.5){float side=aWing.x;float ph=uTime*iFlap.x*6.2831853+iFlap.w;float ang;float span=1.;
  if(kind<1.5)ang=iFlap.z+iFlap.y*sin(ph);
  else if(kind<2.5)ang=iFlap.z+iFlap.y*sin(ph-.55);
  else if(kind<3.5)ang=iPose.x*.95;
  else{ang=mix(-.2,iFlap.z+iFlap.y*sin(ph-.3),iPose.x);span=iPose.x;}
  vec2 h=aWing.zw;vec2 q=vec2(h.x+(bugP.x-h.x)*span,bugP.y)-h;float a=side*ang;float c=cos(a);float s=sin(a);
  bugP.xy=vec2(c*q.x-s*q.y,s*q.x+c*q.y)+h;objectNormal.xy=vec2(c*objectNormal.x-s*objectNormal.y,s*objectNormal.x+c*objectNormal.y);}
 if(aMisc.y>0.){float lt=uTime*iPose.w+iPose.y;bugP.z+=sin(lt)*iPose.z*aMisc.y*6.;bugP.y+=max(0.,cos(lt))*iPose.z*aMisc.y*4.;}
 bugP*=uFade;vSheen=aMisc.z;
 vGlow=aMisc.w*(.12+pow(max(0.,sin(uTime*(1.3+fract(iPose.y*.173)*.8)+iPose.y)),4.));}`)
   .replace('#include <begin_vertex>','vec3 transformed=bugP;\n#ifdef USE_ALPHAHASH\nvPosition=vec3(position);\n#endif');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vSheen;varying float vGlow;')
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{float fr=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
 totalEmissiveRadiance+=vSheen*vec3(.10,.34,.95)*(.12+1.3*fr*fr);
 /* readable from the follow camera (Oct 20 2026, user: "can't see bugs"): a warm rim light on every bug plus a little self-light of its own colour */
 totalEmissiveRadiance+=vec3(1.,.93,.7)*.75*fr*fr*fr+diffuseColor.rgb*.22;totalEmissiveRadiance+=vGlow*vec3(.85,1.,.35)*2.6;}`);};
 m.customProgramCacheKey=()=>SHADER_KEY;if(progsOn())instanceColorAlways(m);
 return m;
}
/** Firefly glow: an additive camera-facing sprite per firefly, pulsing with the lantern.
 *  Comic look (lighting 2, Nov 28 2026; owner 293: "the lights are harsh here along with the fireflies": bright hard discs with halos,
 *  read as lamps): a small warm-green point (the core is ~0.4 m across and never saturates; it was 0.6 to 1.1 m and near white) in
 *  a faint soft glow that ends inside the sprite, a slow gentle pulse (6 to 9 s, eased; was a sharp 3 to 5 s flash that also grew
 *  the sprite by 85 %). Motion audit 2: rate (6 to 9 s) and phase come from a stable per-firefly seed (iSeed, bugSwarm.ts), never the
 *  time-varying leg clock in iPose.y (0 for fireflies: every glow pulsed in step). Same sprite, same draw, about the same sprite area (steady, where the old one swelled on each flash). */
export function glowMaterial(u:BugUniforms){
 if(comicOn())return new T.ShaderMaterial({uniforms:{uTime:u.uTime,uFade:u.uFade},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute float iSeed;uniform float uTime;uniform float uFade;varying vec2 vUv;varying float vA;
void main(){vUv=uv-.5;float pulse=max(0.,sin(uTime*(.7+fract(iSeed*7.31)*.35)+iSeed*6.2831853));pulse*=pulse;
 vec4 mv=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float sc=length(instanceMatrix[0].xyz)*(.8+pulse*.14)*uFade;
 mv.xy+=position.xy*sc;vA=(.5+pulse*.5)*uFade;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec2 vUv;varying float vA;void main(){float d=length(vUv)*2.,e=max(0.,1.-d*d);float a=(exp(-d*d*26.)*.9+e*e*.34)*vA;gl_FragColor=vec4(vec3(.88,1.,.44)*a,a);}`});
 return new T.ShaderMaterial({uniforms:{uTime:u.uTime,uFade:u.uFade},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute vec4 iPose;uniform float uTime;uniform float uFade;varying vec2 vUv;varying float vA;
void main(){vUv=uv-.5;float pulse=pow(max(0.,sin(uTime*(1.3+fract(iPose.y*.173)*.8)+iPose.y)),4.);
 vec4 mv=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float sc=length(instanceMatrix[0].xyz)*(.7+pulse*.6)*uFade;
 mv.xy+=position.xy*sc;vA=(.42+pulse*.85)*uFade;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec2 vUv;varying float vA;void main(){float d=length(vUv)*2.;float a=(exp(-d*d*9.)*.8+exp(-d*d*2.5)*.35)*vA;gl_FragColor=vec4(vec3(.82,1.,.38)*a,a);}`});
}

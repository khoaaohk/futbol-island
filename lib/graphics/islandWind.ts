/**
 * Island wind (Nov 8 2026, owner: "make the island feel more alive without adding more heat ... trees moving"): a gentle shared
 * vertex-shader sway for the main island's trees, palms and bushes (inside the merged static chunks, lib/town/world.ts) and the
 * grass tufts of the ground decals (groundDecals.ts, every island). No new mesh, material, draw call, light or texture: the hook
 * patches materials that already exist, and per-vertex sway weights ride in the plain-paint chunks' UV slot (those materials have
 * no map, so the UVs were unused), flagged with SWAY_FLAG so nothing else moves.
 *
 * Motion (PALMS-1, Dec 29 2026; world space): a trunk leans slowly and stays rooted (weight 0 at its base, 1 at its top, ≤ ~0.2 m on a
 * 6 m palm); gust fronts 63 m apart travel over the island along the wind at 11 m/s, so neighbours move one after the other; a corner
 * on a BOUGH (a palm's frond, a tree's leaf mass) also turns about its bough's hub, each bough in its own time, the end after the
 * foot, more in a gust; the leaflets' tips flutter. How a builder marks a bough: wallArt.ts windBoughs (`userData.boughs`).
 *
 * Heat: one sin-heavy branch per patched vertex (a few hundred thousand vertices at most, only of chunks the view gate draws); the
 * clock advances from world.updateWater (the frames that already render), and the amplitude eases to 0 and the clock stops under
 * reduced motion, heat tiers 2-3 static ambience, and a slow governor (the same `still` flag as the water). CPU: two uniforms.
 */
import * as T from 'three';
import {shoreOn} from '../town/shoreHills/shoreGate';

/** UV.y value marking a swaying vertex (UV.x = its weight 0..1). Far outside any real UV (primitive 0..1, extrude shape coords). */
export const SWAY_FLAG=-1000;
/** Sway amplitude (m at weight 1) by prop kind; kinds not listed stay still. */
export const WIND_SWAY_KINDS:Readonly<Record<string,number>>={palm:1,tree:.6,bush:.35};
/** Shared uniforms: clock (s, wrapped) and the eased amplitude (m). */
export const ISLAND_WIND={uWindT:{value:0},uWindAmp:{value:0}};
export const WIND_AMP=.16,WIND_WRAP=628.3185307;
const KEY='island-wind-v2';

/** Advance the wind (world.updateWater, every rendered frame). `still`: reduced motion / static ambience / slow governor. */
export function stepIslandWind(dt:number,still:boolean){
 if(!(dt>0))return;const d=Math.min(dt,.1),target=still?0:WIND_AMP,a=ISLAND_WIND.uWindAmp;
 a.value+=(target-a.value)*(1-Math.exp(-d*1.5));if(still&&a.value<.002)a.value=0;
 if(a.value>0)ISLAND_WIND.uWindT.value=(ISLAND_WIND.uWindT.value+d)%WIND_WRAP;
}

/** Mark one prop piece (a world-space geometry with a uv attribute) as swaying: weight ((y - base) / height)² × amp per vertex.
 *  A corner on a bough (its uv.y has a fraction: wallArt.ts windBoughs) leans with its bough's hub instead, so a crown and its trunk never part: that weight goes in as 255ths under the bough's number. */
export function markSway(g:T.BufferGeometry,baseY:number,height:number,amp:number){
 const p=g.getAttribute('position'),uv=g.getAttribute('uv');if(!p||!uv)return;const h=Math.max(.5,height);
 for(let i=0;i<p.count;i++){const u=uv.getY(i),b=u<SWAY_FLAG/2&&u%1!==0;let y=p.getY(i);if(b)y-=((y-Math.floor(uv.getX(i)/4096)/4+4)%8+8)%8-4;const k=Math.max(0,Math.min(1,(y-baseY)/h));
  if(b)uv.setY(i,u+Math.round(k*k*amp*255)/8192);else uv.setXY(i,k*k*amp,Math.min(u,SWAY_FLAG));}/* a leaf keeps its own mark below the flag (lib/town/wallArt.ts LEAF_UV) */
 uv.needsUpdate=true;
}

// m = the uv slot. No fraction in m.y: m.x = the weight (a trunk, a bush, a tuft). With one: a corner on a bough (n = 1 to 31: which way it points, and its own time), the rest of the fraction = how far its hub leans,
// m.x = where its hub is, in steps of a quarter metre in a box of 16 m (8 m high): r = from the hub to this corner. Four sines a corner on a bough, three on any other.
const GLSL=`uniform float uWindT;uniform float uWindAmp;
vec3 islandWind(vec3 p,vec2 m){float t=uWindT,f=fract(m.y)*32.,n=floor(f),w=m.x,l=.18*w;vec3 d=vec3(0.);
 float s=sin(t*.8+p.x*.05-p.z*.07),g=.5+.5*sin(t*1.1-p.x*.083-p.z*.056+s*.6);g*=g;
 if(n>0.){w=f-n;float c=floor(m.x),a=(n-1.)*.129032;vec3 h=vec3(8.,4.,8.),r=mod(p-vec3(mod(c,64.),floor(c/4096.),mod(floor(c/64.),64.))*.25+h,h+h)-h;
 vec2 u=normalize(vec2(abs(a-2.)-1.,1.-abs(a-1.)+2.*max(a-3.,0.)));float R=dot(r.xz,u),b=sin(t*(1.6+.02*n)+n*2.4+(p.x-r.x)*1.7+(p.z-r.z)*1.3-R*.5);
 d=vec3(-r.y*u.x,R,-r.y*u.y)*b*(.15+.4*g)*(.4+w)+vec3(.83,0.,.56)*(abs(R)+abs(r.y))*g*.28;l=max(0.,1.-abs(floor(m.y)+1300.)*.01)*.2*(.35+g);}
 return uWindAmp*(d+vec3(.83,0.,.56)*w*(s*.35+g*1.1)+vec3(.5,-.6,.4)*l*sin(t*7.3+p.x*2.1+p.y*3.3+p.z*1.7));}`;
function project(mark:string){return `vec4 mvPosition=vec4(transformed,1.0);
#ifdef USE_BATCHING
mvPosition=batchingMatrix*mvPosition;
#endif
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;
#endif
{vec2 iwM=${mark};if(iwM.x>0.&&uWindAmp>0.)mvPosition.xyz+=islandWind((modelMatrix*mvPosition).xyz,iwM);}
mvPosition=modelViewMatrix*mvPosition;
gl_Position=projectionMatrix*mvPosition;`;}
/** STONE THAT DOES NOT SHADE ITSELF (?shore=1; owner, Dec 31 2026, over the boulders of Coral Cay's hill: "fix the shading on these rocks"). A round stone of a few large faces has its light from smooth normals, but its shadow from the flat
 *  faces: where the light only grazes them the shadow map drew saw teeth, combs of stripes and hard plates. A corner marked uv = (-metres, 0) asks for its shadow that many metres nearer to the sun: its own stone no longer lies between, whatever
 *  stands further off still throws its shadow on it, and its own shade side comes from the normal alone, with a soft turn (comicLook.ts COMIC_SOFT). What it throws on the ground is unchanged. The way to the sun is read out of the shadow
 *  matrix: no uniform, no picture, one test a corner. */
export const STONE_UV={is:'(uv.x<-.5&&uv.x>-40.&&uv.y==0.)',soft:.1} as const;
const STONE_SHADOW=`#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
if(${STONE_UV.is})worldPosition.xyz+=uv.x*normalize(vec3(directionalShadowMatrix[0][0].z,directionalShadowMatrix[0][1].z,directionalShadowMatrix[0][2].z));
#endif
#include <shadowmap_vertex>`;
function patch(m:T.Material,mark:string,key:string,stone=false){
 if(m.userData.islandWind)return m;m.userData.islandWind=true;
 m.onBeforeCompile=s=>{s.uniforms.uWindT=ISLAND_WIND.uWindT;s.uniforms.uWindAmp=ISLAND_WIND.uWindAmp;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+GLSL).replace('#include <project_vertex>',project(mark));if(stone)s.vertexShader=s.vertexShader.replace('#include <shadowmap_vertex>',STONE_SHADOW);};
 m.customProgramCacheKey=()=>key;return m;
}
/** The merged chunks' plain-paint material (world.ts): only SWAY_FLAG-marked vertices move. Chunks sit at the origin unrotated. */
export const patchIslandWind=(m:T.Material)=>patch(m,`uv.y<${SWAY_FLAG/2}.?uv:vec2(0.)`,KEY+'-paint'+(shoreOn()?'-stone1':''),shoreOn());
/** Grass tufts (groundDecals.ts): blade tips (model y = 1) move, roots stay; a little less than the trees. */
export const patchTuftWind=(m:T.Material)=>patch(m,'vec2(position.y*.45,0.)',KEY+'-tuft');

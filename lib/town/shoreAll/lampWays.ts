/**
 * LAMPSEA (Dec 31 2026), ?shore=1: the lamps by the water (harbour, piers, boardwalk, beaches, Coral Cay) lay their light on the sea in the moon's own strokes (graphics/lampPath.ts), as the surf raft's do. No draw of its own:
 * each is one more quad of the island's glow spots (world.ts 'comic-glow-spot-instances'), told from a pool by its mark (MARK in the middle of its matrix, its strength beside it); the land hides what does not lie on water.
 * Night only. Without the new sea (SEA_SURF.m) there is none.
 */
import * as T from 'three';
import {SEA_SURF} from '../../graphics/seaSurf';
export type Lamp={x:number;y:number;z:number};
/** Over any pool's own scale up (1). */
export const MARK=9;
const NIGHT='clamp((1.-uWaterNight.y)/.225-1.,0.,1.)';
/** The lamps with water within their light's reach: how strong each lies on it (1 over the water, less from further up the beach). Two lights closer than 1.5 m are one. */
export function lampWays(lamps:readonly Lamp[],land:(x:number,z:number)=>boolean):(Lamp&{k:number})[]{const out:(Lamp&{k:number})[]=[];const sea=SEA_SURF.m?.LAMP_PATH.sea;if(sea===undefined)return out;
 for(const l of lamps){const h=l.y-sea;if(h<.3||h>16)continue;const reach=Math.min(12,2.5+1.8*h);let near=Infinity;for(let r=0;r<=reach&&near===Infinity;r+=1.5)for(let i=0;i<(r?12:1);i++)if(!land(l.x+Math.cos(i*.5236)*r,l.z+Math.sin(i*.5236)*r)){near=r;break;}
  if(near===Infinity||out.some(q=>Math.hypot(q.x-l.x,q.z-l.z)<1.5))continue;out.push({x:l.x,y:l.y,z:l.z,k:1-.6*near/reach});}return out;}
/** The instance of one of them. */
export const wayMatrix=(m:T.Matrix4,l:Lamp&{k:number})=>m.set(l.k,0,0,l.x, 0,MARK,0,l.y, 0,0,1,l.z, 0,0,0,1);
/** Places kept free in the island's draw for lamps that come later (Nando's home), and where they go. */
export const SPARE=50;
let draw:{mesh:T.InstancedMesh;from:number}|null=null;const later=new Set<readonly T.Matrix4[]>();
function fill(){if(!draw)return;const {mesh,from}=draw;let i=from;for(const l of later)for(const w of l)if(i<from+SPARE){mesh.setMatrixAt(i++,w);mesh.boundingSphere?.expandByPoint(new T.Vector3().setFromMatrixPosition(w));}mesh.count=i;mesh.instanceMatrix.needsUpdate=true;}
/** world.ts: its glow mesh, whose last SPARE places (from `from` on) are for them. */
export function spareWays(mesh:T.InstancedMesh,from:number){draw={mesh,from};const far=new T.Matrix4();for(let i=from;i<from+SPARE;i++)mesh.setMatrixAt(i,wayMatrix(far,{x:0,y:-999,z:0,k:0}));/* the light runs on past its lamp */if(mesh.boundingSphere)mesh.boundingSphere.radius+=30;fill();}
/** Lamps nearer to each other than this (m) lay one light on the water. */
export const MELT=2.6;
/** Many lamps of one house: those close together become one light in their middle, and where several lights lie side by side each is fainter, so that they add up to one calm glow. `k` of a lamp: 1 if not said. */
export function meltLamps(lamps:readonly (Lamp&{k?:number})[]):(Lamp&{k:number})[]{const g:{x:number;y:number;z:number;w:number}[]=[];for(const l of lamps){const k=l.k??1,q=g.find(o=>Math.hypot(o.x/o.w-l.x,o.z/o.w-l.z)<MELT);if(q){q.x+=l.x*k;q.y+=l.y*k;q.z+=l.z*k;q.w+=k;}else if(k>0)g.push({x:l.x*k,y:l.y*k,z:l.z*k,w:k});}
 const o=g.map(q=>({x:q.x/q.w,y:q.y/q.w,z:q.z/q.w,w:q.w}));return o.map(q=>({x:q.x,y:q.y,z:q.z,k:Math.min(1,Math.sqrt(q.w))/Math.sqrt(1+o.reduce((s,p)=>s+(p===q?0:.4*Math.max(0,1-Math.hypot(p.x-q.x,p.z-q.z)/9)),0))}));}
/** THE call for whoever builds lamps over the sea after the island (world metres; at most SPARE lights in all). Night only, by the water's own night. Returns the way back. */
export function addLampWays(lamps:readonly (Lamp&{k?:number})[]):()=>void{return put(meltLamps(lamps).map(w=>wayMatrix(new T.Matrix4(),w)));}
const put=(l:readonly T.Matrix4[])=>{later.add(l);fill();return ()=>{later.delete(l);fill();};};
/** The third kind of quad (the stadium's night, stadium2/faceNight.ts): a soft light in the air that faces the lens. w, h: half its width and height (seen from above it is as deep as it is wide); k: how strong; core 1 = a lamp's point, 0 = a haze;
 *  from: nearer than this (m) it is gone, whole at 1.6 times that. Same draw, same program, night only. */
export type Glow={x:number;y:number;z:number;w:number;h:number;k:number;core:number;from:number};
export const GLOW_MARK=19;
export const glowMatrix=(m:T.Matrix4,g:Glow)=>m.set(g.k,0,g.h,g.x, g.core,GLOW_MARK,0,g.y, g.from,0,g.w,g.z, 0,0,0,1);
export const addNightGlows=(l:readonly Glow[]):()=>void=>put(l.map(g=>glowMatrix(new T.Matrix4(),g)));
/** The pools' material learns the second kind of quad (after what it does already). */
export function dressWays(m:T.MeshBasicMaterial){const W=SEA_SURF.m?.LAMP_PATH,U=SEA_SURF.m?.WATER_UNIFORMS/* not imported: waterSurface.ts brings the park's layout, which asks shore() as it loads, before the town is handed over */;if(!W||!U)return;const was=m.onBeforeCompile,key=m.customProgramCacheKey();
 const put=(s:string,a:string,b:string)=>{if(!s.includes(a))throw new Error('lampWays: '+a);return s.replace(a,()=>b);};
 m.onBeforeCompile=(s,r)=>{was.call(m,s,r);Object.assign(s.uniforms,W.uniforms(),{uWaterTime:U.uWaterTime,uWaterNight:U.uWaterNight});
  s.vertexShader=put(put(s.vertexShader,'#include <common>','#include <common>\nuniform vec3 uSf[26];uniform float uWaterTime;uniform vec3 uWaterNight;varying vec4 vLw,vLa;varying vec3 vLs;varying vec2 vLx;varying float vLk;\n'+W.vert+W.leanAt),'#include <logdepthbuf_vertex>',`vLw=vLa=vec4(0.);vLs=vec3(0.);vLx=vec2(0.);vLk=0.;
#ifdef USE_INSTANCING
if(instanceMatrix[1][1]>14.){vec4 a=instanceMatrix[0],mv=viewMatrix*vec4(instanceMatrix[3].xyz,1.);vec2 q=position.xz*vec2(-2.,2.);float l=length(mv.xyz),k=a.x*${NIGHT}*(a.z>0.?smoothstep(a.z,a.z*1.6,l):1.);
mv.xy+=q*vec2(instanceMatrix[2].z,mix(instanceMatrix[2].z,instanceMatrix[2].x,abs(viewMatrix[1].y)));gl_Position=k<.004?vec4(2.,2.,2.,1.):projectionMatrix*mv;vLx=q;vLs.x=a.y;vLk=-k;}
else if(instanceMatrix[1][1]>4.){float nk=${NIGHT};vec3 g=lampSpot(instanceMatrix[3].xyz,position.xz*vec2(-2.,2.)/* seen from above, as the pools */,vLw,vLa,vLs.z);vLs.xy=lampLeanAt(g.xz);vLx=g.xz;vec4 mv=viewMatrix*vec4(g.x,g.y+.06,g.z,1.);mv.xyz*=1.-min(.05,.45/max(length(mv.xyz),1.));gl_Position=nk<.02?vec4(2.,2.,2.,1.):projectionMatrix*mv;vLk=instanceMatrix[0][0]*nk;}
#endif
#include <logdepthbuf_vertex>`);
  s.fragmentShader=put(put(s.fragmentShader,'#include <common>','#include <common>\nuniform vec3 uSf[26];uniform float uWaterTime;uniform sampler2D uSfSea;varying vec4 vLw,vLa;varying vec3 vLs;varying vec2 vLx;varying float vLk;\n'+W.frag+W.lean),'void main() {',`void main() {
if(vLk<0.){float r=dot(vLx,vLx),u=1.-r;if(u<=0.)discard;float a=mix(u*u*(.35+.65*u),.3*u*u*u+1.6*exp(-r*42.),vLs.x);gl_FragColor=vec4(mix(vec3(1.,.5,.2),vec3(1.,.8,.52),vLs.x),1.);
#include <colorspace_fragment>
gl_FragColor.a=min(1.,-vLk*a)+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.006;return;}
if(vLk>0.){vec2 b=lampWay(vLw,vLa,vLs.z,vLx,length(dFdx(normalize(cameraPosition-vec3(vLx.x,${W.sea},vLx.y)))),lampLean(vLs.xy));b.x*=vLk;if(b.x<.004)discard;gl_FragColor=vec4(vec3(1.,mix(.27,.36,b.y),.003)/* added to the blue, as the pools are: no blue of its own, or it is white */,1.);
#include <colorspace_fragment>
gl_FragColor.a=min(b.x*1.3,1.);return;}`);};
 m.customProgramCacheKey=()=>key+'-lampway1';}

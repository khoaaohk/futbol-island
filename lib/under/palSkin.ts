/** A friend below as ONE drawing: body, limbs, hair, hat, mask and fins in one mesh and one shader. It is the island's own bean, not another one: the same corners (beanSkin.ts beanGeometries), the
 *  same shader texts (BEAN_GLSL), the same row of numbers its rig writes each picture; and our own diver's mask and fins (diver.ts). Put together because the sea counts its drawings
 *  (underWorld.ts: 42 at most, and a full reef takes 38): as separate parts a friend would be seven of them, this way one. The glass of the mask is a film over the face under it. */
import * as T from 'three';
import {BD,BEAN_GLSL as G,BeanMaterial,beanBodyDims,beanFarGeometry,beanGeometries} from '../graphics/beanSkin';
import {styleIndexRange} from '../graphics/playerBatch';
import {GLASS,finShape,maskShape} from './diver';
type Build=Parameters<typeof maskShape>[0];
/** What a corner belongs to (palC.z). */
const BODY=0,LIMBS=1,HAIR=2,HAT=3,MASK=4,FIN=5;
/** The chest joint's height in the body, the body's foot and how high the glass is, as beanSkin.ts has them. */
const D=beanBodyDims(),n=(v:number)=>v.toFixed(5),CHEST=n(D.attach.headTop.y-D.attach.chest.headTop.y),Y0=n(D.y0),TALL=n(Math.max(.085,D.faceRY*.62)),UP=n(D.faceRY*.10);
const rgb=(hex:string,k=1)=>{const c=new T.Color(hex);return`vec3(${n(c.r*k)},${n(c.g*k)},${n(c.b*k)})`;};
const strip=(s:string)=>s.split('\n').filter(l=>!/^\s*(attribute |flat varying |varying )/.test(l)).join('\n'),
 named=(s:string,n:string)=>{const o=strip(s);if(!o.includes('void beanShape(){'))throw new Error('palSkin: beanShape');return o.replace('void beanShape(){','void beanShape'+n+'(){');};
const VERTEX=()=>G.COMMON+`
attribute vec4 palA;attribute vec3 palC;uniform mat4 palTorso;uniform float palGear;
#define beanUA palA.xy
#define beanLimb palA
#define beanAnchor palA
#define beanLocal position
#define beanLocalN normal
#define beanPaint palC.x
#define beanDetail palC.y
flat varying float vBeanRow;varying float vBeanU;varying vec4 vBeanSC;varying float vBeanPx;flat varying float vBeanPaint;varying vec3 vBeanS;flat varying float vPal;
`+named(G.BODY_VERTEX,'Body')+'\n'+named(G.LIMB_VERTEX,'Limb')+'\n'+named(G.HEAD_VERTEX.replace('BEAN_STYLE_TEXEL',`(palC.z<2.5?${BD.hair}:${BD.hat1})`),'Head')+`
/* mask and fins: on the head as it bends, on the ankles; palA = their colour */
void beanShapeGear(int k){beanRow();vBeanRow=0.;vBeanPaint=0.;beanCollapse=false;vBeanS=palA.xyz;
 if(k==${MASK}){beanSpineSetup();beanP=beanSpine(position*palGear+vec3(0.,${CHEST},0.),1.);beanN=beanSpineN(normal,1.);return;}
 int b=${BD.frames}+3*(k-${FIN-2});vec4 r0=bt(b),r1=bt(b+1),r2=bt(b+2),p=vec4(position*palGear,1.);beanP=vec3(dot(r0,p),dot(r1,p),dot(r2,p));beanN=normalize(vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal)));}
void beanShape(){int k=int(palC.z+.5);vPal=palC.z;vBeanU=0.;vBeanSC=vec4(0.);vBeanPx=0.;vBeanPaint=0.;vBeanS=vec3(0.);
 if(k==${BODY})beanShapeBody();else if(k==${LIMBS})beanShapeLimb();else if(k<${MASK})beanShapeHead();else beanShapeGear(k);
 if(k!=${LIMBS}&&k<${FIN}){beanP=(palTorso*vec4(beanP,1.)).xyz;beanN=mat3(palTorso)*beanN;}}
`;
const FRAGMENT=`float palPane=0.;{int palK=int(vPal+.5);
 if(palK==${BODY}){${G.BODY_FRAG}
  /* the glass: the oval of maskShape */
  vec4 pm=bt(${BD.misc}),ps=bt(${BD.shape0});float pa=atan(vBeanSC.x,vBeanSC.y)/.92,py=(vBeanSC.w-(${Y0}+pm.x*(ps.x-(${Y0})))-${UP})/${TALL};
  palPane=${n(GLASS.opacity)}*palGear*(1.-smoothstep(.86,1.04,pow(abs(pa),3.4)+pow(abs(py),3.4)));}
 else if(palK==${LIMBS})${G.LIMB_FRAG}
 else if(palK<${MASK})${G.HEAD_FRAG}
 else diffuseColor.rgb=vBeanS;}`,
 /** The glass of the mask lies over the finished face, in the lights of the scene, as our own diver's pane does. Mixed into the skin it was lit with it: a white face with pale eyes. */
 PANE=`if(palPane>0.){vec3 pl=ambientLightColor;
#if NUM_HEMI_LIGHTS>0
 pl+=getHemisphereLightIrradiance(hemisphereLights[0],normal);
#endif
#if NUM_DIR_LIGHTS>0
 pl+=directionalLights[0].color*max(0.,dot(normal,directionalLights[0].direction));
#endif
 pl=inWater(${rgb(GLASS.color)}*RECIPROCAL_PI*pl+${rgb(GLASS.emissive,GLASS.emissiveIntensity)},cameraPosition-vViewPosition*mat3(viewMatrix));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(pl,1.)).rgb,palPane*(1.-smoothstep(0.,.7,palVeil)));}`,
 /** A grain of the screen, 0 .. 1, as evenly spread as can be. */GRAIN='float palGrain(){return fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));}',
 /** Coming and going: into the colour of the water that lies behind them, and at the end grain by grain (they may be in front of a reef, not of open water). deepLight.ts brings waterTint.
  *  `palThin`: that share of the grains is left out of a stranger who is in your way (pals.ts), so you see through them. */
 VEIL=`if(palVeil>0.){vec3 pt=waterTint(normalize(-vViewPosition*mat3(viewMatrix)));gl_FragColor.rgb=mix(gl_FragColor.rgb,pt*(1.+pt*.12)/(1.+pt*.30),smoothstep(0.,.7,palVeil));
 if(palGrain()<1.01*smoothstep(.35,1.,palVeil))discard;}if(palThin>0.&&palGrain()<palThin)discard;`;
/** The mask of each build and a fin: worked out once (as large a step as any here), used by every shape. */
const masks=new Map<Build,T.BufferGeometry>();let blade:T.BufferGeometry|null=null;
/** Everything of one figure in one geometry, the smallest that holds it: only the hair and the hat this friend wears. A part a step: put together in one go it would be a missed picture on a phone. */
export function* palSteps(build:Build,hair:number,hat:number,far:boolean):Generator<void,T.BufferGeometry>{
 type Part=[Float32Array,Float32Array,Float32Array,Float32Array,Uint16Array];const parts:Part[]=[];let all=0;
 /* `both` = a second time, turned round */const add=(g:T.BufferGeometry,kind:number,first:string|null,range?:{start:number;count:number}|null,both=false)=>{const a=(n:string)=>g.getAttribute(n) as T.BufferAttribute|undefined,I=g.index!,P=a('beanLocal')??a('position')!,N=a('beanLocalN')??a('normal')!,F=a(first??'color')!,paint=a('beanPaint'),fine=a('beanDetail'),from=range?.start??0,m=range?.count??I.count,at=new Int32Array(P.count).fill(-1),order=new Int32Array(P.count),ix=new Uint16Array(both?m*2:m);let n=0;
  for(let i=0;i<m;i++){const v=I.getX(from+i);let k=at[v];if(k<0){k=at[v]=n;order[n++]=v;}ix[i]=all+k;}if(both)for(let i=0;i<m;i+=3){ix[m+i]=ix[i]+n;ix[m+i+1]=ix[i+2]+n;ix[m+i+2]=ix[i+1]+n;}
  const c=both?n*2:n,p=new Float32Array(c*3),o=new Float32Array(c*3),A=new Float32Array(c*4),C=new Float32Array(c*3),z=F.itemSize>2,w=F.itemSize>3;for(let k=0;k<c;k++){const v=order[k%n],q=k<n?1:-1,t=k*3,f=k*4;p[t]=P.getX(v);p[t+1]=P.getY(v);p[t+2]=P.getZ(v);o[t]=q*N.getX(v);o[t+1]=q*N.getY(v);o[t+2]=q*N.getZ(v);A[f]=F.getX(v);A[f+1]=F.getY(v);if(z)A[f+2]=F.getZ(v);if(w)A[f+3]=F.getW(v);if(paint)C[t]=paint.getX(v);if(fine)C[t+1]=fine.getX(v);C[t+2]=kind;}
  parts.push([p,o,A,C,ix]);all+=c;};
 const base=beanGeometries();const lod=(g:T.BufferGeometry)=>far?beanFarGeometry(g)??g:g,body=lod(base.body);yield;add(body,BODY,'beanUA');yield;add(lod(base.limbs),LIMBS,'beanLimb');yield;
 if(hair){const r=styleIndexRange(base.hair,hair);yield;add(base.hair,HAIR,'beanAnchor',r);yield;}if(hat){const r=styleIndexRange(base.hat,hat);yield;add(base.hat,HAT,'beanAnchor',r);yield;}
 let mask=masks.get(build);if(!mask){const m=maskShape(build);m.pane.dispose();masks.set(build,mask=m.frame);yield;}add(mask,MASK,null);blade??=finShape();/* the blades are open at the rim: both sides (our own are drawn from both sides) */add(blade,FIN,null,null,!far);add(blade,FIN+1,null,null,!far);yield;
 const g=new T.BufferGeometry(),join=(k:0|1|2|3,size:number)=>{const o=new Float32Array(all*size);let at=0;for(const q of parts){o.set(q[k],at);at+=q[k].length;}return new T.BufferAttribute(o,size);};g.setAttribute('position',join(0,3));g.setAttribute('normal',join(1,3));g.setAttribute('palA',join(2,4));g.setAttribute('palC',join(3,3));
 const ix=new Uint16Array(parts.reduce((a,q)=>a+q[4].length,0));let at=0;for(const q of parts){ix.set(q[4],at);at+=q[4].length;}g.setIndex(new T.BufferAttribute(ix,1));g.name=far?'pal-far':'pal';
 /* standing, stretched out, arms up, fins on: all within this, from the middle of the body */g.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.55);return g;}
export type PalUniforms={palTorso:{value:T.Matrix4};palGear:{value:number};palVeil:{value:number};palThin:{value:number}};
/** Their own numbers, one shader for all of them. It is only ever drawn as its twin in the water's light (deepLight.ts createDeepSkin). `row` = beanSkinOf(rig).data. */
export function palMaterial(row:Float32Array){const base=new BeanMaterial('body',row),own:PalUniforms={palTorso:{value:new T.Matrix4()},palGear:{value:1},palVeil:{value:1},palThin:{value:0}},m=new T.MeshStandardMaterial({roughness:.58,metalness:0});m.name='pal';
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,base.beanUniforms,own);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+VERTEX()).replace('#include <beginnormal_vertex>','beanShape();vec3 objectNormal=beanN;').replace('#include <begin_vertex>','vec3 transformed=beanP;')
   .replace('#include <project_vertex>',`#include <project_vertex>
if(palC.z<.5)vBeanPx=beanPxPerMetre(gl_Position);else if(beanCollapse||palC.z<1.5&&beanDetail>.5&&beanPxPerMetre(gl_Position)*1.7<34.)gl_Position=vec4(0.,0.,2.,1.);`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+G.FRAG_COMMON+G.BODY_FRAG_PARS+'\nflat varying float vBeanPaint;varying vec3 vBeanS;flat varying float vPal;uniform float palGear,palVeil,palThin;'+GRAIN).replace('#include <color_fragment>',FRAGMENT).replace('#include <opaque_fragment>','#include <opaque_fragment>\n'+VEIL).replace('#include <colorspace_fragment>','#include <colorspace_fragment>\n'+PANE);};
 m.customProgramCacheKey=()=>'pal-v3';
 return{material:m,uniforms:own,dispose(){base.dispose();m.dispose();}};}

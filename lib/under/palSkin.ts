/** A friend below as ONE drawing: body, limbs, hair, hat, mask and fins in one mesh and one shader. It is the island's own bean, not another one: the same corners (beanSkin.ts beanGeometries), the
 *  same shader texts (BEAN_GLSL), the same row of numbers its rig writes each picture; and our own diver's mask and fins (diver.ts). Put together because the sea counts its drawings
 *  (underWorld.ts: 42 at most, and a full reef takes 38): as separate parts a friend would be seven of them, this way one. The glass of the mask is a tint on the face under it. */
import * as T from 'three';
import {BD,BEAN_GLSL as G,BeanMaterial,beanBodyDims,beanFarGeometry,beanGeometries} from '../graphics/beanSkin';
import {styleIndexRange} from '../graphics/playerBatch';
import {finShape,maskShape} from './diver';
type Build=Parameters<typeof maskShape>[0];
/** What a corner belongs to (palC.z). */
const BODY=0,LIMBS=1,HAIR=2,HAT=3,MASK=4,FIN=5;
/** The chest joint's height in the body, the body's foot and how high the glass is, as beanSkin.ts has them. */
const D=beanBodyDims(),n=(v:number)=>v.toFixed(5),CHEST=n(D.attach.headTop.y-D.attach.chest.headTop.y),Y0=n(D.y0),TALL=n(Math.max(.085,D.faceRY*.62)),UP=n(D.faceRY*.10);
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
const FRAGMENT=`{int palK=int(vPal+.5);
 if(palK==${BODY}){${G.BODY_FRAG}
  /* the glass: the oval of maskShape, seen through */
  vec4 pm=bt(${BD.misc}),ps=bt(${BD.shape0});float pa=atan(vBeanSC.x,vBeanSC.y)/.92,py=(vBeanSC.w-(${Y0}+pm.x*(ps.x-(${Y0})))-${UP})/${TALL};
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.392,.871,1.),.30*palGear*(1.-smoothstep(.86,1.04,pow(abs(pa),3.4)+pow(abs(py),3.4))));}
 else if(palK==${LIMBS})${G.LIMB_FRAG}
 else if(palK<${MASK})${G.HEAD_FRAG}
 else diffuseColor.rgb=vBeanS;}`,
 /** Coming and going: into the colour of the water that lies behind them, and at the end grain by grain (they may be in front of a reef, not of open water). deepLight.ts brings waterTint. */
 VEIL=`if(palVeil>0.){vec3 pt=waterTint(normalize(-vViewPosition*mat3(viewMatrix)));gl_FragColor.rgb=mix(gl_FragColor.rgb,pt*(1.+pt*.12)/(1.+pt*.30),smoothstep(0.,.7,palVeil));
 if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<1.01*smoothstep(.35,1.,palVeil))discard;}`;
/** Everything of one figure in one geometry, the smallest that holds it: only the hair and the hat this friend wears. */
export function palShape(build:Build,hair:number,hat:number,far:boolean):T.BufferGeometry{
 const pos:number[]=[],nor:number[]=[],A:number[]=[],C:number[]=[],ix:number[]=[];
 const add=(g:T.BufferGeometry,kind:number,first:string|null,range?:{start:number;count:number}|null,both=false)=>{const a=(n:string)=>g.getAttribute(n) as T.BufferAttribute|undefined,I=g.index!,P=a('beanLocal')??a('position')!,N=a('beanLocalN')??a('normal')!,F=a(first??'color')!,paint=a('beanPaint'),fine=a('beanDetail'),at=new Map<number,number>(),from=range?.start??0,to=from+(range?.count??I.count);
  for(let turn=0;turn<(both?2:1);turn++){at.clear();const q=turn?-1:1;for(let i=from;i<to;i+=3)for(let k=0;k<3;k++){const v=I.getX(i+(turn&&k?3-k:k));let n=at.get(v);if(n===undefined){at.set(v,n=pos.length/3);pos.push(P.getX(v),P.getY(v),P.getZ(v));nor.push(q*N.getX(v),q*N.getY(v),q*N.getZ(v));A.push(F.getX(v),F.getY(v),F.itemSize>2?F.getZ(v):0,F.itemSize>3?F.getW(v):0);C.push(paint?paint.getX(v):0,fine?fine.getX(v):0,kind);}ix.push(n);}}};
 const base=beanGeometries(),lod=(g:T.BufferGeometry)=>far?beanFarGeometry(g)??g:g;
 add(lod(base.body),BODY,'beanUA');add(lod(base.limbs),LIMBS,'beanLimb');if(hair)add(base.hair,HAIR,'beanAnchor',styleIndexRange(base.hair,hair));if(hat)add(base.hat,HAT,'beanAnchor',styleIndexRange(base.hat,hat));
 /* the blades are open at the rim: both sides, turned round (our own are drawn from both sides) */{const m=maskShape(build),f=finShape();add(m.frame,MASK,null);add(f,FIN,null,null,!far);add(f,FIN+1,null,null,!far);m.frame.dispose();m.pane.dispose();f.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('palA',new T.Float32BufferAttribute(A,4));g.setAttribute('palC',new T.Float32BufferAttribute(C,3));g.setIndex(ix);g.name=far?'pal-far':'pal';
 /* standing, stretched out, arms up, fins on: all within this, from the middle of the body */g.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.55);return g;}
export type PalUniforms={palTorso:{value:T.Matrix4};palGear:{value:number};palVeil:{value:number}};
/** Their own numbers, one shader for all of them. It is only ever drawn as its twin in the water's light (deepLight.ts createDeepSkin). `row` = beanSkinOf(rig).data. */
export function palMaterial(row:Float32Array){const base=new BeanMaterial('body',row),own:PalUniforms={palTorso:{value:new T.Matrix4()},palGear:{value:1},palVeil:{value:1}},m=new T.MeshStandardMaterial({roughness:.58,metalness:0});m.name='pal';
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,base.beanUniforms,own);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+VERTEX()).replace('#include <beginnormal_vertex>','beanShape();vec3 objectNormal=beanN;').replace('#include <begin_vertex>','vec3 transformed=beanP;')
   .replace('#include <project_vertex>',`#include <project_vertex>
if(palC.z<.5)vBeanPx=beanPxPerMetre(gl_Position);else if(beanCollapse||palC.z<1.5&&beanDetail>.5&&beanPxPerMetre(gl_Position)*1.7<34.)gl_Position=vec4(0.,0.,2.,1.);`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+G.FRAG_COMMON+G.BODY_FRAG_PARS+'\nflat varying float vBeanPaint;varying vec3 vBeanS;flat varying float vPal;uniform float palGear,palVeil;').replace('#include <color_fragment>',FRAGMENT).replace('#include <opaque_fragment>','#include <opaque_fragment>\n'+VEIL);};
 m.customProgramCacheKey=()=>'pal-v1';
 return{material:m,uniforms:own,dispose(){base.dispose();m.dispose();}};}

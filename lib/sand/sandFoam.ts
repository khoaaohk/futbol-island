/**
 * SAND-6 (Dec 21 2026, `lag_sand`): the froth of the sandcastle's sea, painted ONCE on the graphics chip when the view opens (512 x 512, about
 * 1.4 MB with its smaller copies) and only read after that, so the foam costs two or three texture reads a pixel instead of working bubbles out.
 * It tiles. SAND-20 (owner's picture 35: round holes of one size read as cheese): R = torn froth, a web of threads with openings from a hand's breadth to a metre, spread evenly: at a threshold
 * of .7 about 70 % of the water is open; low = solid with a few tears, high = only thin threads. G = soft lumps (thick and thin places). B = fine bubbles inside thick foam. A = the light on the sea bed.
 */
import * as T from 'three';import {atOnce,type SandSteps} from './sandSteps';
const VS=/* glsl */`in vec3 position;in vec2 uv;out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const FS=/* glsl */`precision highp float;in vec2 vUv;out vec4 o;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// how far a point is from the threads of a web with n cells across (0 = on one)
float web(vec2 at,float n,float seed){vec2 p=at*n,i=floor(p),f=p-i;float a=9.,b=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n)+seed;float d=length(g+.08+.84*vec2(hash(c),hash(c+41.))-f);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
float soft(float n,float seed){vec2 p=vUv*n,i=floor(p),f=p-i;f=f*f*(3.-2.*f);
#define H(a,b) hash(mod(i+vec2(a,b),n)+seed)
 return mix(mix(H(0,0),H(1,0),f.x),mix(H(0,1),H(1,1),f.x),f.y);}
// light bent by the waves on the sea bed: long lines that merge and thin out (a warp fed back into itself a few times)
float light(){vec2 p=vUv*6.2831853-250.,i=p;float c=1.;for(int n=0;n<5;n++){float t=23.*(1.-3.5/float(n+1));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));
  c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}return pow(abs(1.17-pow(c/5.,1.4)),8.);}
void main(){vec2 k=vec2(.6*soft(5.,5.)+.3*soft(13.,9.)+.15*soft(37.,4.),.6*soft(5.,55.)+.3*soft(13.,59.)+.15*soft(37.,54.))-.5,u=vUv+k*.16;
 float g=.45*soft(6.,11.)+.3*soft(14.,23.)+.15*soft(31.,37.)+.1*soft(67.,39.),w=smoothstep(.38,.62,.6*soft(4.,91.)+.4*soft(9.,93.)),
  hole=mix(min(web(u,3.,3.)/.3,1.),min(web(u+k*.04,8.,23.)/.45,1.),w),f=1.-(hole*.55+min(web(u+k*.05,17.,71.)/.5,1.)*.3*(.3+.7*hole)+min(web(vUv+k*.11,41.,157.)/.6,1.)*.15)+.6*(g-.5);
 o=vec4(smoothstep(0.,.97,f),g,min(web(vUv+k*.05,83.,211.)*1.6,1.),min(light(),1.));}`;
/** metres one tile covers (whiteAt in sandShaders.ts divides by it) */
export const FOAM_TILE=4.6;
export const createFoamTexture=(renderer:T.WebGLRenderer,render:(s:T.Scene,c:T.Camera)=>void,size=512)=>atOnce(foamSteps(renderer,render,size));
export function* foamSteps(renderer:T.WebGLRenderer,render:(s:T.Scene,c:T.Camera)=>void,size=512):SandSteps<{texture:T.Texture;dispose():void}>{
 const to=new T.WebGLRenderTarget(size,size,{depthBuffer:false,stencilBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
 const make=()=>new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:VS,fragmentShader:FS,depthTest:false,depthWrite:false});
 const paint=(mat=make())=>{const geo=new T.PlaneGeometry(2,2),quad=new T.Mesh(geo,mat),s=new T.Scene(),was=renderer.getRenderTarget();
  quad.frustumCulled=false;s.add(quad);renderer.setRenderTarget(to);render(s,new T.OrthographicCamera(-1,1,1,-1,0,1));renderer.setRenderTarget(was);mat.dispose();geo.dispose();};
 const again=()=>setTimeout(()=>paint(),60);/* the graphics chip lost its memory: paint it again */
 const first=make();yield {mats:[first]};paint(first);renderer.domElement.addEventListener('webglcontextrestored',again);
 return {texture:to.texture,dispose(){renderer.domElement.removeEventListener('webglcontextrestored',again);to.dispose();}};}

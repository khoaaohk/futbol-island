/**
 * SAND-6 (Dec 21 2026, `lag_sand`): the froth of the sandcastle's sea, painted ONCE on the graphics chip when the view opens (512 x 512, about
 * 1.4 MB with its smaller copies) and only read after that, so the foam costs two or three texture reads a pixel instead of working bubbles out.
 * It tiles. R = how far a point is from the nearest bubble's middle, in that bubble's own radius (/1.5), over three sizes of bubbles: with
 * a rising threshold the holes open and grow until only islands and specks are left. G = soft lumps (thick and thin places). B = the
 * fine bubbles inside thick foam. A = the net of light on the sea bed.
 */
import * as T from 'three';
const VS=/* glsl */`in vec3 position;in vec2 uv;out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const FS=/* glsl */`precision highp float;in vec2 vUv;out vec4 o;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float bubbles(float n,float seed,float lo,float hi,float some){vec2 p=vUv*n,i=floor(p),f=p-i;float t=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n)+seed;float a=hash(c),b=hash(c+41.),r=hash(c+87.);if(hash(c+133.)>some)continue;
  t=min(t,length(g+.12+.76*vec2(a,b)-f)/mix(lo,hi,r*r));}return t;}
float soft(float n,float seed){vec2 p=vUv*n,i=floor(p),f=p-i;f=f*f*(3.-2.*f);
#define H(a,b) hash(mod(i+vec2(a,b),n)+seed)
 return mix(mix(H(0,0),H(1,0),f.x),mix(H(0,1),H(1,1),f.x),f.y);}
// light bent by the waves: a net of soft, uneven lines (the borders of drifting cells)
float light(float n,float seed){vec2 p=vUv*n+.5*vec2(soft(5.,51.)+.5*soft(11.,61.),soft(5.,77.)+.5*soft(11.,83.)),i=floor(p),f=p-i;float a=9.,b=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n)+seed;float d=length(g+.1+.8*vec2(hash(c),hash(c+41.))-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}
 float e=1.-smoothstep(0.,.5,b-a);return e*e;}
void main(){float t=min(min(bubbles(8.,3.,.3,.82,.8),bubbles(19.,71.,.28,.8,.75)),bubbles(43.,157.,.3,.78,.7)),l=.5*soft(6.,11.)+.3*soft(14.,23.)+.2*soft(31.,37.),
 s=min(bubbles(70.,211.,.35,.7,.9),bubbles(118.,307.,.35,.7,.9));o=vec4(min(t,1.5)/1.5,l,min(s,1.),light(9.,401.));}`;
/** metres one tile covers (whiteAt in sandShaders.ts divides by it) */
export const FOAM_TILE=4.6;
export function createFoamTexture(renderer:T.WebGLRenderer,render:(s:T.Scene,c:T.Camera)=>void){
 const to=new T.WebGLRenderTarget(512,512,{depthBuffer:false,stencilBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
 const paint=()=>{const mat=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:VS,fragmentShader:FS,depthTest:false,depthWrite:false}),geo=new T.PlaneGeometry(2,2),quad=new T.Mesh(geo,mat),s=new T.Scene(),was=renderer.getRenderTarget();
  quad.frustumCulled=false;s.add(quad);renderer.setRenderTarget(to);render(s,new T.OrthographicCamera(-1,1,1,-1,0,1));renderer.setRenderTarget(was);mat.dispose();geo.dispose();};
 const again=()=>setTimeout(paint,60);/* the graphics chip lost its memory: paint it again */
 paint();renderer.domElement.addEventListener('webglcontextrestored',again);
 return {texture:to.texture,dispose(){renderer.domElement.removeEventListener('webglcontextrestored',again);to.dispose();}};}

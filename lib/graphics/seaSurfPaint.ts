/**
 * The two pictures of the island's surf water (sea_surf, seaSurfText.ts), painted once on the graphics chip, own formulas, nothing downloaded. Lazy, with the switch only.
 *  swell 512  one tile of open sea, v = the way the waves run: RG = its slope along the crest / along v, B = its height (separate waves with round backs and steeper fronts, three sizes), A = where a crest
 *         could break (thin, torn). Read at two sizes that share no common tile, so no repeat shows and the shapes keep changing.
 *  foam   512  R = how long the foam lives at this place: high = the knots of the net, last to go; low = the middles of round holes, first to open. One threshold that rises with the foam's age gives the whole life:
 *         closed froth, round holes, a net of threads, loose flecks. G = soft lumps, B = the light on its little heaps (the sun's own bearing, so there is no second read), A = light on the bed (long bent lines).
 */
import * as T from 'three';
const HEAD=/* glsl */`precision highp float;in vec2 vUv;out vec4 o;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float wavy(vec2 u,vec2 n,float s){vec2 p=u*n,i=floor(p),f=p-i,q=f*f*f*(f*(f*6.-15.)+10.);vec4 a=vec4(hash(mod(i,n)+s),hash(mod(i+vec2(1.,0.),n)+s),hash(mod(i+vec2(0.,1.),n)+s),hash(mod(i+1.,n)+s))*6.2831853;
 vec4 d=vec4(dot(vec2(cos(a.x),sin(a.x)),f),dot(vec2(cos(a.y),sin(a.y)),f-vec2(1.,0.)),dot(vec2(cos(a.z),sin(a.z)),f-vec2(0.,1.)),dot(vec2(cos(a.w),sin(a.w)),f-1.));return .5+.72*mix(mix(d.x,d.y,q.x),mix(d.z,d.w,q.x),q.y);}
`;
const SWELL=`${HEAD}
float peak(float n){n=clamp(n,0.,1.);return n*n*(1.8-.8*n);}
float h0(vec2 u){vec2 w=vec2(wavy(u,vec2(3.),1.),wavy(u,vec2(3.),31.))-.5,w2=vec2(wavy(u,vec2(9.),41.),wavy(u,vec2(9.),43.))-.5;vec2 a=u+w*vec2(.03,.06)+w2*vec2(.012,.010);
 return peak(wavy(a,vec2(3.,9.),5.))*.60+peak(wavy(a+w*.02,vec2(7.,20.),9.))*.29+peak(wavy(a+w2*.02,vec2(19.,43.),19.))*.11+.02*wavy(u,vec2(61.,97.),29.);}
float h(vec2 u){return h0(u-vec2(0.,.022*h0(u)));}/* the front stands steeper than the back */
void main(){float e=1.5/512.;vec2 u=vUv;float m=h(u),x=h(u+vec2(e,0.))-h(u-vec2(e,0.)),y=h(u+vec2(0.,e))-h(u-vec2(0.,e));
 float tear=wavy(u,vec2(47.,29.),71.)*.5+wavy(u,vec2(97.,61.),73.)*.5;
 o=vec4(.5+x*4.5,.5+y*4.5,clamp((m-.12)*1.75,0.,1.),clamp((m-.42)*2.6+(tear-.5)*2.3,0.,1.));}`;
const FOAM=`${HEAD}
float soft(vec2 u,float n,float s){vec2 p=u*n,i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(hash(mod(i,n)+s),hash(mod(i+vec2(1.,0.),n)+s),f.x),mix(hash(mod(i+vec2(0.,1.),n)+s),hash(mod(i+1.,n)+s),f.x),f.y);}
// a net: high along the lines where two round holes of many sizes meet, highest at its knots; the lines themselves are made of small bubbles (the finest net), else a camera low over the water sees smooth white veins (n holes a tile; w = how thin a line, k = how much lower it is between two knots: there it tears first)
float web(vec2 u,float n,float s,float w,float k){vec2 p=u*n,i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n)+s;float d=length(g+.12+.76*vec2(hash(c),hash(c+41.))-f)/(.62+.55*hash(c+17.));b=min(b,max(a,d));a=min(a,d);}return (1.-min((b-a)*w,1.))*(k+(1.-k)*min(a,1.));}
float light(vec2 u){vec2 p=u*6.2831853-250.,i=p;float c=1.;for(int n=0;n<5;n++){float t=23.*(1.-3.5/float(n+1));i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x));c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005)));}return pow(abs(1.17-pow(c/5.,1.4)),8.);}
vec2 bend;
float lives(vec2 u){vec2 q=u+bend;float k=soft(u,5.,81.)*.6+soft(u,13.,83.)*.4,net=max(web(q,7.,3.,1.2,.15),web(q+bend*.4,16.,23.,1.15,.18)*mix(.72,1.,k)),
 x=net*(.22+.78*min(1.35*web(q+bend*.7,33.,61.,.9,.35),1.))+.36*(soft(u,6.,11.)*.55+soft(u,14.,13.)*.45-.5);return clamp(-0.009+x*(1.186-0.378*x),0.,1.);}
void main(){vec2 u=vUv;bend=(vec2(wavy(u,vec2(5.),5.)*.6+wavy(u,vec2(13.),9.)*.4,wavy(u,vec2(5.),55.)*.6+wavy(u,vec2(13.),59.)*.4)-.5)*.085;
 float a=lives(u),g=.5*soft(u,7.,11.)+.3*soft(u,15.,23.)+.2*soft(u,33.,37.);
 vec2 s=vec2(-.824,.567)*.008;float b0=a*.55+.45*g,b=lives(u+s)*.55+.45*(.5*soft(u+s,7.,11.)+.3*soft(u+s,15.,23.)+.2*soft(u+s,33.,37.));
 o=vec4(a,g,clamp(.5+(b0-b)*1.6,0.,1.),min(light(u),1.));}`;
const VS=/* glsl */`in vec3 position;out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export function paintSeaPictures(renderer:T.WebGLRenderer){
 const cam=new T.Camera(),geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));let gone=false;
 const target=()=>{const t=new T.WebGLRenderTarget(512,512,{depthBuffer:false,stencilBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});t.texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t;};
 const swell=target(),foam=target();
 /** `wait`: asked before each picture (the island's conductor: one per drawn picture). */const softly=async(wait?:()=>Promise<unknown>)=>{const jobs=([[swell,SWELL],[foam,FOAM]] as const).map(([to,fs])=>{const mat=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:VS,fragmentShader:fs,depthTest:false,depthWrite:false}),scene=new T.Scene(),tri=new T.Mesh(geo,mat);tri.frustumCulled=false;scene.add(tri);return {to,mat,scene};});
  const was=renderer.getRenderTarget();renderer.setRenderTarget(swell);const built=jobs.map(j=>renderer.compileAsync(j.scene,cam));renderer.setRenderTarget(was);await Promise.all(built);
  for(const j of jobs){await wait?.();if(gone)break;const now=renderer.getRenderTarget();renderer.setRenderTarget(j.to);renderer.render(j.scene,cam);renderer.setRenderTarget(now);await new Promise(go=>setTimeout(go,0));}
  for(const j of jobs)j.mat.dispose();};
 const again=()=>setTimeout(()=>{if(!gone)void softly();},60);/* the graphics chip lost its memory */
 renderer.domElement.addEventListener('webglcontextrestored',again);
 return {swell:swell.texture,foam:foam.texture,softly,/** the open sea's bytes, read without a stall (seaSwell.ts) */read:async()=>{const px=new Uint8Array(512*512*4);await renderer.readRenderTargetPixelsAsync(swell,0,0,512,512,px);return px;},dispose(){gone=true;renderer.domElement.removeEventListener('webglcontextrestored',again);geo.dispose();swell.dispose();foam.dispose();}};
}

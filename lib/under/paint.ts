/** One small picture, painted once on the graphics chip (nothing to download), that repeats without a seam:
 *  R the light net, G soft clouds (sun rays, big waves), B sand ripples, A fine grain. */
import * as T from 'three';
export function paintSea(renderer:T.WebGLRenderer,size=512):T.WebGLRenderTarget{
 const t=new T.WebGLRenderTarget(size,size,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
 const m=new T.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:/* glsl */`
varying vec2 u;
vec2 h2(vec2 p,float n){p=mod(p,n);vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+n*.013);q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i,n).x,h2(i+vec2(1,0),n).x,f.x),mix(h2(i+vec2(0,1),n).x,h2(i+1.,n).x,f.x),f.y);}
float cells(vec2 p,float n){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g,n)*.86+.07;float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
void main(){
 vec2 w=vec2(vn(u*6.,6.),vn(u*6.+3.,6.))-.5;
 float c=cells(u*7.+w*1.5,7.),c2=cells(u*13.+w.yx*1.7,13.);
 float net=pow(1.-min(1.,c*1.25),6.)*.9+pow(1.-min(1.,c2*1.3),9.)*.35;
 float cl=vn(u*5.,5.)*.55+vn(u*10.+2.7,10.)*.3+vn(u*20.+5.1,20.)*.15;
 float rp=.5+.5*sin(6.28318*(u.y*11.+.55*sin(6.28318*(u.x*2.+.2*sin(6.28318*u.y)))+(vn(u*8.,8.)-.5)*1.1));rp=pow(rp,1.5);
 float g=vn(u*32.,32.)*.45+vn(u*64.,64.)*.33+vn(u*128.,128.)*.22;
 gl_FragColor=vec4(min(1.,net),cl,rp,g);}`});
 const s=new T.Scene(),c=new T.Camera(),q=new T.Mesh(new T.PlaneGeometry(2,2),m);q.frustumCulled=false;s.add(q);
 const was=renderer.getRenderTarget();renderer.setRenderTarget(t);renderer.render(s,c);renderer.setRenderTarget(was);q.geometry.dispose();m.dispose();return t;
}

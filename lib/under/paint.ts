/** Two small pictures, painted once on the graphics chip (nothing to download), that repeat without a seam:
 *  sea     R the light net, G soft clouds (sun rays), B sand ripples, A fine grain. `wide` = the big sea's net: waves bend the light, so it gathers in soft lines with a glow round them that swell, thin out and
 *          end (the duck dive keeps its fine net: cells with sharp sides; over open sand they looked like cracks; owner, Dec 25 2026). `crests` = the big sea's ripples: long, nearly parallel, flat before and steep behind,
 *          now and then one more between two others (bent by clouds of noise they closed into rings: marbled paper)
 *  carpet  R G which way a carpet of small round corals leans, B the colour of each, A how high (dark gaps between)
 *  swell   R G which way a wave leans */
import * as T from 'three';
export type SeaPaint={sea:T.Texture;carpet:T.Texture;swell:T.Texture;dispose():void};
/** The waves of the wide net: whole numbers of crests across the picture (so it repeats), and where each begins. */
const WAVES=[[6,-6,.869],[-5,-1,.011],[-5,2,.523],[-6,1,.543],[0,-7,.62],[5,-1,.219],[7,3,.128],[-2,4,.225],[-6,5,.345],[4,0,.352],[-5,5,.939],[-2,5,.27],[2,-6,.069],[-6,-4,.032]].map(([i,j,f])=>`vec4(${i}.,${j}.,${f},${(.0066*Math.hypot(i,j)**-1.2).toFixed(6)})`);
/** Light through those waves: which point of the skin sends its light here (five steps nearer), and how much smaller a square of the skin is when it lands = how bright. */
const GATHER=/* glsl */`const vec4 W[${WAVES.length}]=vec4[${WAVES.length}](${WAVES.join()});
float gather(vec2 u,float f){vec2 x=u;for(int n=0;n<5;n++){vec2 g=vec2(0.);for(int k=0;k<${WAVES.length};k++)g+=W[k].xy*(f*W[k].w*cos(6.28318*(dot(W[k].xy,x)+W[k].z)));x=u+g;}
 vec3 h=vec3(0.);for(int k=0;k<${WAVES.length};k++)h-=vec3(W[k].xy*W[k].xy,W[k].x*W[k].y)*(6.28318*f*W[k].w*sin(6.28318*(dot(W[k].xy,x)+W[k].z)));return .25/max(abs((1.-h.x)*(1.-h.y)-h.z*h.z),.1667);}
`;
export function paintSea(renderer:T.WebGLRenderer,size=512):SeaPaint{const p=seaPainter(renderer,size);while(p.next());return p.paint;}
/** The same in pieces: `ready` = its shaders are built beside the page, then each `next()` paints one picture (false = that was the last one). */
export function seaPainter(renderer:T.WebGLRenderer,size=512,wide=false,crests=false):{paint:SeaPaint;ready():Promise<void>;next():boolean}{
 const target=(size:number)=>new T.WebGLRenderTarget(size,size,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});
 const material=(main:string)=>new T.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:/* glsl */`
varying vec2 u;
vec2 h2(vec2 p,float n){p=mod(p,n);vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+n*.013);q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i,n).x,h2(i+vec2(1,0),n).x,f.x),mix(h2(i+vec2(0,1),n).x,h2(i+1.,n).x,f.x),f.y);}
float cells(vec2 p,float n){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h2(i+g,n)*.86+.07;float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
${main}`});
 const SEA=/* glsl */`${wide?GATHER:''}${crests?'float saw(float x){float f=fract(x);return f<.68?smoothstep(0.,.68,f):1.-smoothstep(.68,1.,f);}':''}void main(){
 ${wide?'float net=gather(u,1.)*.75+gather(u.yx*2.+vec2(.18,.07),.74)*.36;/* wide soft lines, finer ones between them */':`vec2 w=vec2(vn(u*6.,6.),vn(u*6.+3.,6.))-.5;
 float c=cells(u*7.+w*1.5,7.),c2=cells(u*13.+w.yx*1.7,13.);
 float net=pow(1.-min(1.,c*1.25),6.)*.9+pow(1.-min(1.,c2*1.3),9.)*.35;`}
 float cl=vn(u*5.,5.)*.55+vn(u*10.+2.7,10.)*.3+vn(u*20.+5.1,20.)*.15;
 ${crests?`float w=.30*sin(6.28318*(u.x+.13*sin(6.28318*u.y)))+.16*sin(6.28318*(u.x*3.+u.y+.31))+.07*sin(6.28318*(u.x*5.-u.y*2.+.7)),rp=pow(mix(saw(u.y*11.+w),saw(u.y*12.+u.x+w*.8+.35),smoothstep(.40,.60,vn(u*4.+vec2(.5,0.),4.))),1.3);`:`float rp=.5+.5*sin(6.28318*(u.y*11.+.55*sin(6.28318*(u.x*2.+.2*sin(6.28318*u.y)))+(vn(u*8.,8.)-.5)*1.1));rp=pow(rp,1.5);`}
 float g=vn(u*32.,32.)*.45+vn(u*64.,64.)*.33+vn(u*128.,128.)*.22;
 gl_FragColor=vec4(min(1.,net),cl,rp,g);}`,CARPET=/* glsl */`
vec4 dome(vec2 p,float n){vec2 i=floor(p),f=fract(p);vec4 o=vec4(0.,0.,0.,0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),h=h2(i+g,n),c=g+h*.7+.15-f;float r=.42+.30*h2(i+g+7.,n).y,d=length(c)/r,k=max(0.,1.-d*d);k=sqrt(k);if(k>o.w){o=vec4(-c/r*(1.-.0*k),h2(i+g+3.,n).x,k);}}return o;}
void main(){vec4 a=dome(u*11.,11.),b=dome(u*23.+.3,23.);b.w*=.62;vec4 c=a.w>b.w?a:b;gl_FragColor=vec4(c.xy*.5+.5,c.z,c.w);}`,SWELL=/* glsl */`
float hh(vec2 p){return vn(p*4.,4.)+vn(p*8.+1.3,8.)*.55+vn(p*16.+3.1,16.)*.22;}
void main(){float e=1./128.;float h=hh(u);gl_FragColor=vec4((hh(u+vec2(e,0.))-h)*3.2+.5,(hh(u+vec2(0.,e))-h)*3.2+.5,h*.55,1.);}`;

 const s=new T.Scene(),c=new T.Camera(),q=new T.Mesh(new T.PlaneGeometry(2,2));q.frustumCulled=false;s.add(q);const was=renderer.getRenderTarget();
 const todo=([[SEA,size],[CARPET,size],[SWELL,256]] as const).map(([main,z])=>({to:target(z),m:material(main)})),[a,b,d]=todo.map(j=>j.to);let at=0;
 return{paint:{sea:a.texture,carpet:b.texture,swell:d.texture,dispose(){a.dispose();b.dispose();d.dispose();for(const j of todo)j.m.dispose();q.geometry.dispose();}},
  async ready(){renderer.setRenderTarget(a);const all=todo.map(j=>{q.material=j.m;return renderer.compileAsync(s,c);});renderer.setRenderTarget(was);await Promise.all(all);},
  next(){const j=todo[at];if(!j)return false;const now=renderer.getRenderTarget();q.material=j.m;renderer.setRenderTarget(j.to);renderer.render(s,c);renderer.setRenderTarget(now);j.m.dispose();if(++at<todo.length)return true;q.geometry.dispose();return false;}};
}

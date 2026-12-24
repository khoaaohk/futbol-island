/** The painted reef: the surf page reads it (surfPaint.ts) and so does the floor of the big sea (lib/under/underWorld.ts). */
import * as T from 'three';
export const VS = `in vec3 position;out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
export const HEAD = `precision highp float;in vec2 vUv;out vec4 o;
float hash(vec2 p){p=fract(p*vec2(.1031,.1130)+.071);p+=dot(p,p.yx+31.7);return fract((p.x+p.y)*p.x*17.3);}
float noise(vec2 at,vec2 n,float s){vec2 p=at*n,i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,n)+s,b=mod(i+1.,n)+s;
 return mix(mix(hash(a),hash(vec2(b.x,a.y)),f.x),mix(hash(vec2(a.x,b.y)),hash(b),f.x),f.y);}
vec2 cells(vec2 at,vec2 n,float s){vec2 p=at*n,i=floor(p),f=p-i;vec2 d=vec2(9.);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n)+s,r=g+.1+.8*vec2(hash(c),hash(c+57.3))-f;float e=dot(r,r);if(e<d.x)d=vec2(e,d.x);else d.y=min(d.y,e);}return sqrt(d);}
`;
/** The reef. Colours of the island's own shallows (lib/graphics/waterSurface.ts COMIC_SEA2): pale sand, slate rock, pink / orange / violet heads. Stored as square roots of light. */
export const REEF = `${HEAD}uniform float uTop;
const vec2 SUN=vec2(-.52,.85);
vec3 pal(float h){return h<.30?vec3(.96,.44,.56):h<.52?vec3(.99,.62,.30):h<.72?vec3(.62,.47,.86):h<.94?vec3(.98,.84,.48):vec3(.42,.70,.56);}
// the nearest head of one size: x = distance over its own radius (1 = its edge), y = its number, zw = place on it
// where corals grow; the place is bent first, else a patch has straight sides along the coarse lattice (10 m on the reef)
float meadow(vec2 u){u+=.10*(vec2(noise(u,vec2(5.),61.),noise(u,vec2(5.),67.))-.5)+.05*(vec2(noise(u,vec2(11.),71.),noise(u,vec2(11.),73.))-.5);return noise(u,vec2(3.,2.),53.)*.66+noise(u,vec2(7.),59.)*.34;}
vec4 heads(vec2 u,float n,float s,float size,float keep){vec2 p=u*n,i=floor(p),f=p-i;vec4 best=vec4(9.);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,vec2(n))+s;float h=hash(c),h2=hash(c+31.7),h3=hash(c+77.1);
  vec2 at=(mod(i+g,vec2(n))+.2+.6*vec2(h2,h3))/n;float grow=meadow(at);if(grow<keep+.10*(h-.5))continue;
  vec2 r=f-g-.2-.6*vec2(h2,h3);float a=atan(r.y,r.x),k=size*(.55+.45*h)*(1.+.13*sin(a*3.+h*40.)+.10*sin(a*5.+h2*40.)+.07*sin(a*9.+h3*40.));float d=length(r)/k;if(d<best.x)best=vec4(d,h,r/k);}
 return best;}
float fish(vec2 u,out float kind){vec2 n=vec2(7.),p=u*n,i=floor(p),f=p-i;float d=9.;kind=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n)+9.;float h=hash(c),h2=hash(c+13.);if(h<.72)continue;float an=h2*6.283;vec2 e=vec2(cos(an),sin(an));
  for(int k=0;k<9;k++){float q=float(k);vec2 o=(vec2(hash(c+q*3.1),hash(c+q*5.3+2.))-.5)*vec2(.62,.40);o=e*o.x+vec2(-e.y,e.x)*o.y;vec2 r=f-g-.5-o;r=vec2(dot(r,e),dot(r,vec2(-e.y,e.x)))/.042;float body=length(r*vec2(1.,2.5+.8*r.x)),tail=max(abs(r.y)-.16+.62*(r.x+.80),max(-r.x-1.45,r.x+.7));tail=1.+tail*2.;float v=min(body,tail);if(v<d){d=v;kind=h;}}}
 return d;}
void main(){vec2 u=vUv,w=vec2(noise(u,vec2(14.),3.),noise(u,vec2(14.),37.))-.5,w2=vec2(noise(u,vec2(46.),13.),noise(u,vec2(46.),47.))-.5,q=u+w*.011+w2*.004;
 vec4 A=heads(q,7.,5.,.32,.635),B=heads(q,14.,15.,.54,.62),C=heads(q,32.,25.,.50,.61);
 float kf,fi=fish(u,kf);
 if(uTop>.5){
  vec4 H=A.x<1.?A:B.x<1.?B:C;float edge=min(A.x,min(B.x,C.x)),e1=1.-smoothstep(.72,1.18,edge);
  vec3 c=pal(H.y);float kind=fract(H.y*7.3)*(A.x<1.?.39:1.),lit=dot(H.zw,SUN)*.55+(1.-H.x*H.x)*.55;
  // the biggest heads are clumps of buds, each with its own light and tone: right under the lens they must not look like one flat stone
  vec4 S=heads(q,31.,45.,.74,-9.);float bud=A.x<1.?1.:B.x<1.?.45:0.;lit=mix(lit,dot(S.zw,SUN)*.62+(1.-S.x*S.x)*.50+.10*(1.-H.x),bud*.66)-.30*bud*smoothstep(.72,1.05,S.x);
  // three ways to grow: brain (winding lines), table (rays), bush (buds)
  vec2 cb=cells(u+w2*.003,vec2(80.),71.);float wind=abs(noise(u+w2*.007,vec2(70.),61.)-.5)*2.,ray=abs(fract(atan(H.w,H.z)*2.55+.6*length(H.zw)+w.x)-.5)*2.;
  float pat=kind<.40?smoothstep(.10,.32,wind):kind<.62?smoothstep(.18,.5,ray)*.75+.25*smoothstep(.2,.35,H.x):smoothstep(.62,.30,cb.x);
  lit+=.34*(pat-.55);vec3 dark=c*vec3(.60,.60,.76),mid=c*vec3(.88,.86,.93),hi=mix(c,vec3(1.,.97,.88),.32);
  c=mix(dark,mid,smoothstep(-.05,.36,lit));c=mix(c,hi,smoothstep(.36,.80,lit));c*=1.+bud*(.26*S.y-.13);
  float fa=1.-smoothstep(.82,1.12,fi);c=mix(c,kf>.93?vec3(.95,.66,.36):vec3(.20,.44,.56),fa*.85);o=vec4(c,max(e1,fa*.8));
 }else{
  // sand in soft ridges, broad pale and darker places
  float wide=meadow(u),rid=sin((u.x*39.+u.y*14.+w.x*5.+w.y*3.)*6.2831853)*.5+.5,gr=noise(u,vec2(130.),7.);
  vec3 c=mix(vec3(.93,.87,.70),vec3(1.,.97,.84),smoothstep(.2,.8,rid*.55+.45*noise(u,vec2(12.),5.)));c*=.97+.06*gr;
  c=mix(c,vec3(.44,.62,.62),smoothstep(.54,.66,wide)*.38);// turf between the corals
  float ch=smoothstep(.34,.20,noise(u+w*.05,vec2(3.,2.),83.));c=mix(c,vec3(.34,.56,.68),ch*.40);// the darker channels
  vec4 R=heads(q,19.,35.,.36,.60);float rk=1.-smoothstep(.82,1.05,R.x);c=mix(c,mix(vec3(.30,.36,.50),vec3(.52,.56,.66),smoothstep(.1,.5,dot(R.zw,SUN)*.6+.4*(1.-R.x))),rk);
  // shadows fall away from the sun; the feet of the heads stand in them
  vec2 s=SUN*.018;float sh=min(min(heads(q+s*1.2,7.,5.,.32,.635).x,heads(q+s*.8,14.,15.,.54,.62).x),heads(q+s*.45,32.,25.,.50,.61).x),k2;
  c*=mix(vec3(1.),vec3(.55,.66,.80),1.-smoothstep(.62,1.42,sh));c*=mix(vec3(1.),vec3(.52,.62,.76),1.-smoothstep(.8,1.3,fi));
  vec4 H=A.x<1.?A:B.x<1.?B:C;float foot=1.-smoothstep(.74,1.10,min(A.x,min(B.x,C.x)));c=mix(c,mix(c*vec3(.50,.60,.72),pal(H.y)*vec3(.56,.58,.74),.35),foot);o=vec4(c,foot);
 }}`;
/** Only the coral heads (A = how much is grown over), painted once: `ready` = its shader is built beside the page, `draw` paints it. */
export function reefTop(renderer: T.WebGLRenderer, size = 512) {
  const to = new T.WebGLRenderTarget(size, size, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping });
  const mat = new T.RawShaderMaterial({ uniforms: { uTop: { value: 1 } }, glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: REEF, depthTest: false, depthWrite: false }), geo = new T.BufferGeometry(), scene = new T.Scene(), cam = new T.Camera(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const tri = new T.Mesh(geo, mat); tri.frustumCulled = false; scene.add(tri);
  const into = (f: () => void) => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(to); try { f(); } finally { renderer.setRenderTarget(was); } };
  return { texture: to.texture, async ready() { let p: Promise<unknown> | null = null; into(() => { p = renderer.compileAsync(scene, cam); }); await p; }, draw() { into(() => renderer.render(scene, cam)); mat.dispose(); geo.dispose(); }, dispose() { to.dispose(); mat.dispose(); geo.dispose(); } };
}

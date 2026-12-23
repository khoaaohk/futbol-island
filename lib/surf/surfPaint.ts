/**
 * The two small pictures the surf water is made of, painted once on the graphics chip when the page opens (own formulas, nothing downloaded).
 *  flow   512 x 512  R = filaments that run along v (the water's way up the face), G = torn foam web, B = foam billows (round bumps), A = light net
 *  ripple 256 x 256  RG = slope of small ripples, B = soft lumps, A = very soft, big patches
 * Both tile and have smaller copies, so nothing shimmers far away. About 1.7 MB together.
 */
import * as T from 'three';
const VS = `in vec3 position;out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const HEAD = `precision highp float;in vec2 vUv;out vec4 o;
float hash(vec2 p){p=fract(p*vec2(.1031,.1130)+.071);p+=dot(p,p.yx+31.7);return fract((p.x+p.y)*p.x*17.3);}
float noise(vec2 at,vec2 n,float s){vec2 p=at*n,i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,n)+s,b=mod(i+1.,n)+s;
 return mix(mix(hash(a),hash(vec2(b.x,a.y)),f.x),mix(hash(vec2(a.x,b.y)),hash(b),f.x),f.y);}
vec2 cells(vec2 at,vec2 n,float s){vec2 p=at*n,i=floor(p),f=p-i;vec2 d=vec2(9.);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,n)+s,r=g+.1+.8*vec2(hash(c),hash(c+57.3))-f;float e=dot(r,r);if(e<d.x)d=vec2(e,d.x);else d.y=min(d.y,e);}return sqrt(d);}
`;
const FLOW = `${HEAD}
float net(vec2 u,float n,float s){vec2 d=cells(u,vec2(n),s);return d.y-d.x;}
void main(){vec2 u=vUv,w=vec2(noise(u,vec2(4.),3.),noise(u,vec2(4.),37.))-.5,w2=vec2(noise(u,vec2(11.),13.),noise(u,vec2(11.),47.))-.5;
 // filaments: noise stretched along v, gently bent, thick and thin ones, broken here and there
 vec2 a=u+vec2(w.x*.10+w2.x*.022,0.);
 float f1=noise(a,vec2(17.,2.),5.),f2=noise(a,vec2(43.,3.),15.),f3=noise(a,vec2(101.,5.),25.);
 float line=pow(1.-abs(2.*f1-1.),5.)*.75+pow(1.-abs(2.*f2-1.),4.)*.55+pow(1.-abs(2.*f3-1.),3.)*.22;
 float gap=smoothstep(.28,.72,noise(u+w*.1,vec2(5.,3.),71.)*.65+noise(u,vec2(13.,5.),75.)*.35);
 float streak=clamp(line*(.25+.95*gap),0.,1.);
 // foam web: holes of many sizes, stretched a little along v, threads that thicken into patches
 vec2 q=u+w*.13+w2*.04;float big=min(net(q,5.,3.)/.42,1.),mid=min(net(q+w2*.03,13.,23.)/.5,1.),fine=min(net(q,37.,61.)/.6,1.);
 float patchy=noise(u+w*.08,vec2(3.),83.)*.6+noise(u,vec2(8.),87.)*.4;
 float web=1.-(big*.52+mid*.34*(.35+.65*big)+fine*.16);web=clamp(web*.92+(patchy-.5)*.75,0.,1.);
 // billows: round bumps on round bumps
 float b1=1.-min(cells(u+w*.05,vec2(6.),7.).x,1.),b2=1.-min(cells(u+w2*.03,vec2(14.),17.).x,1.),b3=1.-min(cells(u,vec2(33.),27.).x,1.);
 float bill=clamp(.12+.62*b1*b1+.34*b2*b2*(.5+b1)+.15*b3*b3,0.,1.);
 // light net: bright thin lines between bent cells
 vec2 c=u+w*.16+w2*.05;float l1=net(c,7.,91.),l2=net(c+w.yx*.1,12.,95.);float light=pow(1.-min(l1/.55,1.),3.)*.8+pow(1.-min(l2/.6,1.),3.)*.45;
 o=vec4(streak,web,bill,min(light*(.35+.9*patchy),1.));}`;
const RIPPLE = `${HEAD}
float h(vec2 u){vec2 w=vec2(noise(u,vec2(3.),1.),noise(u,vec2(3.),31.))-.5;vec2 a=u+w*.14;
 return noise(a,vec2(6.,4.),5.)*.5+noise(a,vec2(13.,8.),9.)*.27+noise(a+w*.1,vec2(27.,16.),19.)*.12+noise(a,vec2(50.,34.),29.)*.05;}
void main(){float e=1./256.;vec2 u=vUv;float x=h(u+vec2(e,0.))-h(u-vec2(e,0.)),y=h(u+vec2(0.,e))-h(u-vec2(0.,e));
 float soft=noise(u,vec2(5.),41.)*.5+noise(u,vec2(11.),43.)*.3+noise(u,vec2(23.),47.)*.2;
 float wide=noise(u+vec2(soft*.1),vec2(3.),53.)*.65+noise(u,vec2(7.),59.)*.35;
 o=vec4(.5+x*9.,.5+y*9.,soft,wide);}`;

export interface SurfPaint { flow: T.Texture; ripple: T.Texture; dispose(): void }

export function paintSurf(renderer: T.WebGLRenderer): SurfPaint {
  const target = (size: number) => {
    const t = new T.WebGLRenderTarget(size, size, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping });
    t.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const flow = target(512), ripple = target(256);
  const paint = () => {
    const was = renderer.getRenderTarget(), geo = new T.BufferGeometry(), scene = new T.Scene(), cam = new T.Camera();
    geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    for (const [to, fs] of [[flow, FLOW], [ripple, RIPPLE]] as const) {
      const mat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false });
      const tri = new T.Mesh(geo, mat); tri.frustumCulled = false; scene.add(tri);
      renderer.setRenderTarget(to); renderer.render(scene, cam); scene.remove(tri); mat.dispose();
    }
    renderer.setRenderTarget(was); geo.dispose();
  };
  const again = () => setTimeout(paint, 60); // the graphics chip lost its memory
  paint(); renderer.domElement.addEventListener('webglcontextrestored', again);
  return { flow: flow.texture, ripple: ripple.texture, dispose() { renderer.domElement.removeEventListener('webglcontextrestored', again); flow.dispose(); ripple.dispose(); } };
}

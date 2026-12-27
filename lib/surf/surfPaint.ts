/**
 * The two small pictures the surf water is made of, painted once on the graphics chip when the page opens (own formulas, nothing downloaded).
 *  flow   512 x 512  R = filaments that run along v (the water's way up the face), G = torn foam web, B = foam billows (round bumps), A = light net
 *  ripple 256 x 256  RG = slope of small ripples, B = soft lumps, A = very soft, big patches
 *  skin   512 x 512  the moving relief of the wall: RG = its slope across and along the water's way, B = its height, A = where it is busy. Ropes that join, split, bend and die out;
 *         surfWave.ts reads it at three sizes that share no common tile and bends each by slow large noise: there is no pattern to find.
 *  reef   the sea floor in two heights, REEF_TILE metres a side: `reefTop` 1024 (tier 2: none) = coral heads and fish with a soft edge in A,
 *         `reefBed` 512 = sand, rocks, the feet of the corals and every shadow. The wave shader reads each where the bent view ray meets its height.
 * All tile and have smaller copies, so nothing shimmers far away. About 1.7 MB + 7 MB together.
 */
import * as T from 'three';
import { HEAD, REEF, VS } from './reefPaint';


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
 float f1b=cells(u+w*.05,vec2(6.),7.).x,f2b=cells(u+w2*.03,vec2(14.),17.).x,f3b=cells(u,vec2(31.),27.).x;
 float bill=clamp(.60*(1.-1.5*f1b*f1b)+.27*(1.-1.5*f2b*f2b)+.13*(1.-1.5*f3b*f3b),0.,1.);
 // light net: bright thin lines between bent cells
 vec2 c=u+w*.16+w2*.05;float l1=net(c,7.,91.),l2=net(c+w.yx*.1,12.,95.);float light=pow(1.-min(l1/.55,1.),3.)*.8+pow(1.-min(l2/.6,1.),3.)*.45;
 o=vec4(streak,web,bill,min(light*(.35+.9*patchy),1.));}`;
const RIPPLE_SOFT = `// round waves, never along the grid: these slopes bend the view to the floor, and a slope that follows squares turns every coral into a square
float soft_(vec2 u,vec2 n,float s){vec2 p=u*n,i=floor(p),f=p-i,q=f*f*f*(f*(f*6.-15.)+10.);vec4 a=vec4(hash(mod(i,n)+s),hash(mod(i+vec2(1.,0.),n)+s),hash(mod(i+vec2(0.,1.),n)+s),hash(mod(i+1.,n)+s))*6.2831853;
 vec4 d=vec4(dot(vec2(cos(a.x),sin(a.x)),f),dot(vec2(cos(a.y),sin(a.y)),f-vec2(1.,0.)),dot(vec2(cos(a.z),sin(a.z)),f-vec2(0.,1.)),dot(vec2(cos(a.w),sin(a.w)),f-1.));return .5+.72*mix(mix(d.x,d.y,q.x),mix(d.z,d.w,q.x),q.y);}
`;
const RIPPLE = `${HEAD}
${RIPPLE_SOFT}float h(vec2 u){vec2 w=vec2(soft_(u,vec2(3.),1.),soft_(u,vec2(3.),31.))-.5;vec2 a=u+w*.16;
 return soft_(a,vec2(6.,4.),5.)*.5+soft_(a+w.yx*.06,vec2(11.,8.),9.)*.27+soft_(a+w*.1,vec2(23.,17.),19.)*.12+soft_(a,vec2(41.,34.),29.)*.045;}
void main(){float e=1./256.;vec2 u=vUv;float x=h(u+vec2(e,0.))-h(u-vec2(e,0.)),y=h(u+vec2(0.,e))-h(u-vec2(0.,e));
 float soft=noise(u,vec2(5.),41.)*.5+noise(u,vec2(11.),43.)*.3+noise(u,vec2(23.),47.)*.2;
 float wide=noise(u+vec2(soft*.1),vec2(3.),53.)*.65+noise(u,vec2(7.),59.)*.35;
 o=vec4(.5+x*7.,.5+y*7.,soft,wide);}`;

/** The island's sea: short round ripples. The surf's own picture (above) is drawn with long bent strokes for a tall wave face; round a swimmer those read as hair, streaks or smudges (owner, Dec 24 2026). */
const RIPPLE_SEA = `${HEAD}
${RIPPLE_SOFT}float h(vec2 u){vec2 w=vec2(soft_(u,vec2(3.),1.),soft_(u,vec2(3.),31.))-.5;vec2 b=u+w*.02;return (soft_(b,vec2(6.,6.),5.)*.5+soft_(b,vec2(13.,13.),9.)*.26+soft_(b,vec2(27.,27.),19.)*.12)*1.00;}
void main(){float e=1./256.;vec2 u=vUv;float x=h(u+vec2(e,0.))-h(u-vec2(e,0.)),y=h(u+vec2(0.,e))-h(u-vec2(0.,e));
 float soft=noise(u,vec2(5.),41.)*.5+noise(u,vec2(11.),43.)*.3+noise(u,vec2(23.),47.)*.2;
 float wide=noise(u+vec2(soft*.1),vec2(3.),53.)*.65+noise(u,vec2(7.),59.)*.35;
 o=vec4(.5+x*7.,.5+y*7.,soft,wide);}`;

const SKIN = `${HEAD}${RIPPLE_SOFT}
float rope(float n,float w){return 1.-smoothstep(0.,w,abs(n-.5));}
float h(vec2 u){vec2 w=vec2(soft_(u,vec2(2.),61.),soft_(u,vec2(3.,2.),67.))-.5,w2=vec2(soft_(u+w*.2,vec2(5.),71.),soft_(u,vec2(5.),73.))-.5;vec2 a=u+w*vec2(.30,.22)+w2*vec2(.09,.05);
 float n1=soft_(a,vec2(3.,3.),1.),n2=soft_(a+w2*.05,vec2(7.,5.),11.),n3=soft_(a+w*.1,vec2(13.,9.),21.),n4=soft_(a+w2*.1,vec2(29.,17.),31.);
 // round swellings with folds between them; the fine ones only ride on some of the large
 float big=n1*.9+.42*(1.-abs(2.*n2-1.)*1.6),some=smoothstep(.40,.68,soft_(a,vec2(4.,3.),41.));
 return big+some*(.26*(1.-abs(2.*n3-1.)*1.5)+.10*(n4-.5))+.05*(n3-.5);}
void main(){float e=1./512.;vec2 u=vUv;float m=h(u),x=h(u+vec2(e,0.))-h(u-vec2(e,0.)),y=h(u+vec2(0.,e))-h(u-vec2(0.,e));
 o=vec4(.5+x*6.,.5+y*6.,clamp(.5+(m-.60)*.85,0.,1.),soft_(u+(soft_(u,vec2(3.),83.)-.5)*.2,vec2(3.,2.),87.));}`;


/** Metres one reef picture covers (4/3 of it on giant waves: uBig.z 2). */
export const REEF_TILE = 24;

export interface SurfPaint {
  readonly flow: T.Texture; readonly skin: T.Texture; readonly ripple: T.Texture; readonly reefTop: T.Texture | null; readonly reefBed: T.Texture;
  /** Paint what is missing in one go (tests, pictures by hand). */ now(): void;
  /** The same one picture at a time, the shaders built beside the page: no long stop. */ softly(): Promise<void>;
  /** The coral heads are only painted for tiers 0 and 1. */ need(tier: 0 | 1 | 2): void;
  dispose(): void;
}

export function paintSurf(renderer: T.WebGLRenderer, tier: 0 | 1 | 2 = 0): SurfPaint {
  const target = (size: number, sharp = 4) => {
    const t = new T.WebGLRenderTarget(size, size, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping });
    t.texture.anisotropy = Math.min(sharp, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const flow = target(512), skin = target(512, 4), ripple = target(256), reefBed = target(512, 2); let reefTop: T.WebGLRenderTarget | null = null, gone = false;
  const done = new Set<T.WebGLRenderTarget>(), cam = new T.Camera(), geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const jobs = () => ([[flow, FLOW], [skin, SKIN], [ripple, RIPPLE], [reefBed, REEF], [reefTop, REEF]] as const).filter(([to]) => to && !done.has(to)) as [T.WebGLRenderTarget, string][];
  const easel = (fs: string) => {
    const mat = new T.RawShaderMaterial({ uniforms: { uTop: { value: 0 } }, glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false }), scene = new T.Scene(), tri = new T.Mesh(geo, mat); tri.frustumCulled = false; scene.add(tri);
    return { mat, scene, draw(to: T.WebGLRenderTarget) { const was = renderer.getRenderTarget(); mat.uniforms.uTop.value = to === reefTop ? 1 : 0; renderer.setRenderTarget(to); renderer.render(scene, cam); renderer.setRenderTarget(was); done.add(to); } };
  };
  const now = () => { let e: ReturnType<typeof easel> | null = null, of = ''; for (const [to, fs] of jobs()) { if (fs !== of) { e?.mat.dispose(); e = easel(fs); of = fs; } e!.draw(to); } e?.mat.dispose(); };
  const softly = async () => {
    const used = new Map<string, ReturnType<typeof easel>>(), todo = jobs(); for (const [, fs] of todo) if (!used.has(fs)) used.set(fs, easel(fs));
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(flow); const built = [...used.values()].map(e => renderer.compileAsync(e.scene, cam)); renderer.setRenderTarget(was);
    await Promise.all(built);
    for (const [to, fs] of todo) { if (gone) break; if (!done.has(to)) used.get(fs)!.draw(to); await new Promise(go => setTimeout(go, 0)); }
    used.forEach(e => e.mat.dispose());
  };
  const need = (t: 0 | 1 | 2) => { if (t < 2) reefTop ??= target(1024, 2); };
  need(tier);
  const again = () => setTimeout(() => { done.clear(); if (!gone) now(); }, 60); // the graphics chip lost its memory
  renderer.domElement.addEventListener('webglcontextrestored', again);
  return { flow: flow.texture, skin: skin.texture, ripple: ripple.texture, get reefTop() { return reefTop?.texture ?? null; }, reefBed: reefBed.texture, now, softly, need,
    dispose() { gone = true; renderer.domElement.removeEventListener('webglcontextrestored', again); geo.dispose(); flow.dispose(); skin.dispose(); ripple.dispose(); reefTop?.dispose(); reefBed.dispose(); } };
}
/** For the island's own sea (lib/graphics/seaSurfText.ts): the ripples and one small picture of the reef from above (coral heads over the floor), 0.35 MB + 1.4 MB. */
export function paintSea(renderer: T.WebGLRenderer) {
  const target = (size: number) => { const t = new T.WebGLRenderTarget(size, size, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }); t.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); return t; };
  const ripple = target(256), bed = target(512), cam = new T.Camera(), geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); let gone = false;
  const softly = async (/** asked before each picture (the island's conductor: one per drawn picture) */ wait?: () => Promise<unknown>) => {
    const step = (fs: string, top: number) => { const mat = new T.RawShaderMaterial({ uniforms: { uTop: { value: top } }, glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, transparent: top > 0 }), scene = new T.Scene(), tri = new T.Mesh(geo, mat); tri.frustumCulled = false; scene.add(tri); return { mat, scene }; };
    const jobs = [[ripple, step(RIPPLE_SEA, 0)], [bed, step(REEF, 0)], [bed, step(REEF, 1)]] as const, was = renderer.getRenderTarget(), auto = renderer.autoClear;
    renderer.setRenderTarget(bed); const built = jobs.map(([, j]) => renderer.compileAsync(j.scene, cam)); renderer.setRenderTarget(was); await Promise.all(built);
    for (const [to, j] of jobs) { await wait?.(); if (gone) break; const now = renderer.getRenderTarget(); renderer.autoClear = false; renderer.setRenderTarget(to); renderer.render(j.scene, cam); renderer.setRenderTarget(now); renderer.autoClear = auto; await new Promise(go => setTimeout(go, 0)); }
    for (const [, j] of jobs) j.mat.dispose();
  };
  const again = () => setTimeout(() => { if (!gone) void softly(); }, 60);
  renderer.domElement.addEventListener('webglcontextrestored', again);
  return { ripple: ripple.texture, bed: bed.texture, softly, dispose() { gone = true; renderer.domElement.removeEventListener('webglcontextrestored', again); geo.dispose(); ripple.dispose(); bed.dispose(); } };
}

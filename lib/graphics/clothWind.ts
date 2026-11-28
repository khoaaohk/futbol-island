/**
 * Cloth in the wind (comic look, Nov 28 2026; owner: "these flags also need to move", "not all the same. it has to be random and
 * realistic"): ONE vertex patch for every piece of cloth in the merged paint chunks (club flags, banners, bunting, pennants, washing,
 * awning valances, parasol rims, kites). No mesh, material, draw call, texture or light is added: the patch chains onto the chunks'
 * shared paint material (world.ts) and each cloth vertex carries its data in the plain paint's uv slot (unused there; the island
 * wind and the night glow use the same slot with other flags).
 *
 * Baked per vertex at build (KitBuilder.cloth / PaintSoup.cloth in comicProps.ts -> Kit.cloth -> userData.cloth -> markCloth here):
 *   w     pin weight, 0 at the attachment (pole edge, string, rail) to 1 at the free edge: a pinned vertex never moves
 *   a     kind 0: the distance along the cloth from the pin (0..1, the ripple travels along it);
 *         kind 1: how much the vertex rides on its STRING's sway (0 at the anchors, up to 1 mid-span); kind 2: turn round the rim (0..1)
 *   seed  one per flag (phase, speed and strength multipliers), never the same as its neighbour's
 *   yaw   the flag's own sideways direction (the cloth's horizontal normal, one per flag, so a rippling cloth never comes apart)
 *   amp   metres at w = 1 (16 steps up to 0.6 m)
 *   kind  0 pole flag (ripple from the hoist, lifts in a gust, droops in a lull), 1 hung cloth (washing, banner, valance:
 *         swings from its top edge and is pushed to the lee side), 2 rim (a canopy edge bobbing), 3 pennant on a string (bunting)
 *
 * Readability pass (Nov 28 2026, after the motion audit: all of it was correct but too small to see from the play camera, 40 to
 * 70 m away): the motion is now made of parts the camera can read.
 *   pole flag  the whole cloth TURNS about its hoist (droop angle in a lull, a slow yaw swing) with the travelling ripple on top.
 *              A turn keeps the cloth's length (the old droop moved vertices straight down and stretched edges 1.37x); the
 *              ripple's mean shortening is pulled back toward the pole. The flag's own direction (hoist to fly) is baked in `yaw`
 *              over the full turn for kind 0 (markCloth works it out from the flag's vertices).
 *   pennant    its own kind (3): swings ACROSS the string as before and now also ROCKS ALONG it (a pendulum about its knot, in
 *              the string's own plane: the part a camera looking down a street can see), the two at different rates so the tip
 *              draws a loop; square and swallow-tail flags curl (their two lower corners out of step: `a` carries a side bit);
 *              a pendulum rise keeps its length. A short gust wave (16 m long, 4.3 m/s) runs along the wind, so one pennant
 *              answers after the next along a line, and the cord sways and its sag breathes with the same wave.
 *              `a` = pennantA(ride on the string, side): ride in 6 bits, side (-1, 0, +1 along the string) in 2.
 *   hung       still AFFINE in w (decals), more swing plus the same rock along its top edge.
 *   gusts      a clear slow cycle (12.6 s, smooth-stepped): calm in a lull, lively in a gust.
 *
 * Motion (clothOffset below is the same maths in JS, for tests/comic-cloth-wind.cjs): a travelling ripple growing from the pinned
 * edge, each flag with its own phase / speed / strength; slow gusts travelling across the island along the wind (the trees' gust
 * wave, islandWind.ts), so neighbours answer one after another; lift and lee push in a gust, droop in a lull; a small quick flutter
 * at the tip; strings sway and their sag breathes. Nothing faster than ~1.7 Hz.
 * Motion audit (Nov 28 2026): hung cloth moves AFFINELY in its pin weight
 * (offset = w x one vector per flag): a shirt's number patch or a banner's crest sits a few mm over a coarse cloth face whose
 * inside is interpolated linearly, so any curve in w (the old phase lag and flutter down the cloth) slid the decals up to 7 cm
 * through the face and they popped in and out (keepers' washing line, kit stall, banner masts).
 *
 * Heat: two uniforms stepped where the island wind is stepped (frames that already render); the vertex cost is one branch for
 * every paint vertex and ~14 sines for cloth vertices only (a few thousand on screen). Reduced motion / static ambience: a very
 * slow, small sway (CLOTH_STILL), never a stop.
 *
 * Shadows: the shadow pass draws the cloth at REST (the depth material is not patched: the desktop static shadow cache and the
 * phones' merged shadow proxies reuse depth between frames, so a moving caster would freeze and jump). The rest shapes are
 * therefore plain (a flat flag, a straight pennant), so the ground shadow is a simple still shape, not a frozen wave.
 */
import * as T from 'three';
import {WIND_WRAP} from './islandWind';

export const CLOTH_STRIDE=5;// per vertex in Kit.cloth: w, a, id (0 = not cloth), amp (m), kind
export const CLOTH_FLAG=0,CLOTH_HUNG=1,CLOTH_RIM=2,CLOTH_PENNANT=3;
/** A pennant's `a`: how much it rides on its string's sway (0..1, 6 bits) and which side of its own middle the vertex is on, along
 *  the string (-1, 0, +1: the lower corners of a square flag curl out of step). The cord itself: pennantA(ride). */
export const pennantA=(ride:number,side=0)=>(Math.min(63,Math.max(0,Math.round(ride*63)))*4+(side>.5?1:side<-.5?2:0))/255;
const rideOf=(a:number)=>Math.floor(Math.round(a*255)/4)/63;
export const CLOTH_UV_X=1048576,CLOTH_UV_Y=256,CLOTH_AMP_MAX=.6;
/** Normal motion / reduced motion and static ambience: amplitude scale and clock rate. */
export const CLOTH_FULL={amp:1,rate:1},CLOTH_STILL={amp:.3,rate:.35};
export const CLOTH_WIND={uClothT:{value:0},uClothAmp:{value:1}};
/** The wind's heading (x, z), the same as the trees' lean (islandWind.ts). */
export const CLOTH_WIND_DIR=[.829,.559] as const;
let rate=1;
export function stepClothWind(dt:number,still:boolean){
 if(!(dt>0))return;const d=Math.min(dt,.1),to=still?CLOTH_STILL:CLOTH_FULL,k=1-Math.exp(-d*1.5);
 CLOTH_WIND.uClothAmp.value+=(to.amp-CLOTH_WIND.uClothAmp.value)*k;rate+=(to.rate-rate)*k;
 CLOTH_WIND.uClothT.value=(CLOTH_WIND.uClothT.value+d*rate)%WIND_WRAP;
}

let nextId=1;
/** A fresh flag id (one per cloth piece that should move on its own). */
export const newClothId=()=>nextId++;
/** Per-vertex cloth records for a geometry being assembled (KitBuilder, PaintSoup). Sparse: nothing is stored until a mark. */
export class ClothTrack{
 d:number[]=[];
 private pad(nv:number){const n=nv*CLOTH_STRIDE;while(this.d.length<n)this.d.push(0);}
 /** Mark vertices v0 .. v0+count-1: `wa` gives [w, a] from the vertex position. One flag id for the call. */
 mark(v0:number,count:number,pos:(i:number)=>readonly [number,number,number],kind:number,amp:number,wa:(x:number,y:number,z:number)=>readonly [number,number],id=newClothId()){
  this.pad(v0+count);
  for(let i=0;i<count;i++){const p=pos(i),[w,a]=wa(p[0],p[1],p[2]),o=(v0+i)*CLOTH_STRIDE;
   this.d[o]=Math.max(0,Math.min(1,w));this.d[o+1]=Math.max(0,Math.min(1,a));this.d[o+2]=id;this.d[o+3]=amp;this.d[o+4]=kind;}}
 /** Append another kit's records (count vertices starting at v0), with fresh ids; amp scales with the placement. */
 append(src:Float32Array|undefined,v0:number,count:number,scale=1){if(!src)return;this.pad(v0);const ids=new Map<number,number>();
  for(let i=0;i<count*CLOTH_STRIDE;i+=CLOTH_STRIDE){let id=src[i+2];if(id){let n=ids.get(id);if(!n){n=newClothId();ids.set(id,n);}id=n;}this.d.push(src[i],src[i+1],id,src[i+3]*scale,src[i+4]);}}
 done(nv:number):Float32Array|undefined{if(!this.d.length)return undefined;this.pad(nv);return new Float32Array(this.d);}
}

/** Cloth records for a piece already in WORLD space (world.ts, `userData.clothAt=[kind, amp, wa]`): one flag, `wa` from world x, y, z. */
export function clothFromWorld(g:T.BufferGeometry,kind:number,amp:number,wa:(x:number,y:number,z:number)=>readonly [number,number]):Float32Array{
 const P=g.getAttribute('position'),t=new ClothTrack();t.mark(0,P.count,i=>[P.getX(i),P.getY(i),P.getZ(i)],kind,amp,wa);return t.done(P.count)!;}
// A fixed shuffle of 0..127: consecutive flag ids (neighbours on a line) always get different, unordered seeds.
const PERM=(()=>{const p=Array.from({length:128},(_,i)=>i);let s=20261128;for(let i=127;i>0;i--){s=(s*1103515245+12345)&0x7fffffff;const j=s%(i+1),t=p[i];p[i]=p[j];p[j]=t;}return p;})();
export const ampStep=(amp:number)=>Math.max(0,Math.min(15,Math.round(Math.sqrt(Math.max(0,amp)/CLOTH_AMP_MAX)*15)));
export const packCloth=(w:number,a:number,seed:number,yawq:number,ampq:number,kind:number):[number,number]=>
 [CLOTH_UV_X+Math.round(w*255)+256*Math.round(a*255)+65536*seed,CLOTH_UV_Y+(yawq+64*ampq+1024*kind)/32];
export type ClothVertex={w:number;a:number;s:number;th:number;amp:number;kind:number};
/** The uv slot decoded exactly as the shader does; null when the vertex is not cloth. */
export function unpackCloth(ux:number,uy:number):ClothVertex|null{
 if(!(ux>=CLOTH_UV_X&&uy>=CLOTH_UV_Y&&uy<CLOTH_UV_Y+128))return null;
 let m=ux-CLOTH_UV_X;const sq=Math.floor(m/65536);m-=sq*65536;const aq=Math.floor(m/256),w=(m-aq*256)/255;
 let n=Math.floor((uy-CLOTH_UV_Y)*32+.5);const kind=Math.floor(n/1024);n-=kind*1024;const ampq=Math.floor(n/64);
 return {w,a:aq/255,s:sq/127,th:(n-ampq*64)*Math.PI/(kind===CLOTH_FLAG?32:64),amp:ampq*ampq*CLOTH_AMP_MAX/225,kind};
}
/** Write a world-space piece's cloth records into its uv slot (world.ts batchObject; the geometry is non-indexed, in world space).
 *  Per flag: a seed (never its neighbour's) and the cloth's own horizontal normal as the sideways direction. Returns the flag count. */
export function markCloth(g:T.BufferGeometry,cloth:Float32Array):number{
 const P=g.getAttribute('position'),N=g.getAttribute('normal'),uv=g.getAttribute('uv');if(!P||!uv||cloth.length!==P.count*CLOTH_STRIDE)return 0;
 g.computeBoundingBox();const c=g.boundingBox!.getCenter(new T.Vector3()),h=Math.sin(c.x*12.9898+c.z*78.233+c.y*3.7)*43758.5453,off=Math.floor((h-Math.floor(h))*128);
 const flags=new Map<number,{nx:number;nz:number;n:number;sa:number;sx:number;sz:number;ax:number;az:number}>();
 for(let i=0;i<P.count;i++){const o=i*CLOTH_STRIDE,id=cloth[o+2];if(!id)continue;let f=flags.get(id);if(!f)flags.set(id,f={nx:0,nz:0,n:0,sa:0,sx:0,sz:0,ax:0,az:0});
  if(N){const x=N.getX(i),z=N.getZ(i),sgn=x*.5299+z*.848>=0?1:-1;f.nx+=x*sgn;f.nz+=z*sgn;}
  const a=cloth[o+1],x=P.getX(i),z=P.getZ(i);f.n++;f.sa+=a;f.sx+=x;f.sz+=z;f.ax+=a*x;f.az+=a*z;}
 for(let i=0;i<P.count;i++){const o=i*CLOTH_STRIDE,id=cloth[o+2];if(!id)continue;const f=flags.get(id)!,kind=cloth[o+4];
  // no horizontal normal (a cloth lying flat): sideways = across the wind
  let th=Math.hypot(f.nx,f.nz)>1e-3?Math.atan2(f.nx,f.nz):Math.atan2(-CLOTH_WIND_DIR[1],CLOTH_WIND_DIR[0]),yawq:number;th=((th%Math.PI)+Math.PI)%Math.PI;
  if(kind===CLOTH_FLAG){// a pole flag's own direction, hoist to fly (the way `a` grows), over the full turn: T = (cos th, -sin th)
   const fx=f.ax-f.sa*f.sx/f.n,fz=f.az-f.sa*f.sz/f.n;if(Math.hypot(fx,fz)>1e-6)th=Math.atan2(-fz,fx);th=((th%(Math.PI*2))+Math.PI*2)%(Math.PI*2);yawq=Math.round(th/Math.PI*32)%64;}
  else yawq=Math.round(th/Math.PI*64)%64;
  const q=packCloth(cloth[o],cloth[o+1],(PERM[id%128]+off)%128,yawq,ampStep(cloth[o+3]),kind);uv.setXY(i,q[0],q[1]);}
 uv.needsUpdate=true;return flags.size;
}

const fract=(x:number)=>x-Math.floor(x);
/** The patch's maths in JS (keep in step with GLSL below): world position, decoded vertex, clock (s), amplitude scale -> offset (m). */
export function clothOffset(px:number,py:number,pz:number,v:ClothVertex,t:number,A=1):[number,number,number]{
 const {w,a,s,th,amp,kind}=v,sp=.8+.05*Math.floor(fract(s*7.31+.13)*10),sl=.5+.05*Math.floor(fract(s*3.17+.37)*8),k=.7+.6*fract(s*13.7+.71),ph=s*18.85;
 const gg=.5+.5*Math.sin(px*.045+pz*.03-t*.5),g2=.5+.5*Math.sin(-px*.021+pz*.052+t*.21),G=gg*gg*(3-2*gg)*(.72+.28*g2),E=.3+.7*G;
 const nx=Math.sin(th),nz=Math.cos(th),wx=CLOTH_WIND_DIR[0],wz=CLOTH_WIND_DIR[1];let lat=0,dy=0,dw=0,dt=0;
 if(kind<.5){const r=7*amp*a,de=.5*(1-G)*(1-G)-.08*G+.07*Math.sin(t*1.3*sp+ph),be=(.25+.75*E)*(.12*Math.sin(t*1.7*sp+ph*2.3)+.07*Math.sin(t*sl+ph)),cd=Math.cos(de);
  const rp=Math.sin(a*6.5-t*4.6*sp+ph+py*.6),fl=w*Math.sin(a*11-t*8.2*sp+ph*1.7);
  lat=r*cd*Math.sin(be)+amp*k*w*E*(.55*rp+.16*fl);dy=-r*Math.sin(de)+amp*w*E*.25*Math.sin(a*4.2-t*3.4*sp+ph+1.3);dt=r*(cd*Math.cos(be)-1)-amp*k*k*E*E*a*a*a*.15;}
 else if(kind<1.5){const sw=Math.sin(t*4.4*sp+ph-1.6),fl=Math.sin(t*8.6*sp+ph*1.9-5);
  lat=amp*k*w*(E*(1.2*sw+.4*fl)+1.1*G*(nx*wx+nz*wz));dt=amp*k*w*E*.8*Math.sin(t*3.1*sp+ph*1.3);dy=(Math.abs(lat)+Math.abs(dt))*.3;
  dw=a*(.2*(G-.4)+.09*Math.sin(t*.9+px*.31+pz*.17));dy+=a*(.08*Math.sin(t*.6+px*.13-pz*.21)+.05*(G-.5));}
 else if(kind<2.5)dy=amp*k*w*E*Math.sin(t*3.4*sp+ph+a*12.5664);
 else{const aq=Math.round(a*255),sd=aq%4,ride=Math.floor(aq/4)/63,side=sd===1?1:sd===2?-1:0;
  const P=.5+.5*Math.sin(px*.33+pz*.22-t*1.7),Ep=(.22+.78*G)*(.5+.5*P),L=G*(.35+.65*P);
  const ps=Ep*(.9*Math.sin(t*4.4*sp+ph-1.6)+.3*Math.sin(t*8.6*sp+ph*1.9-5)+.45*side*Math.sin(t*5.3*sp+ph*3.1))+.6*L*(nx*wx+nz*wz);
  const pr=Ep*(.9*Math.sin(t*3.1*sp+ph*1.3)+.3*Math.sin(t*6.3*sp+ph*2.7))+.35*L*(nz*wx-nx*wz);
  const m2=ps*ps+pr*pr,q=1/Math.sqrt(1+.12*m2),u=amp*k*w*q;lat=u*ps;dt=u*pr;dy=u*q*.3*m2;
  dw=ride*(.18*(G-.4)+.1*Math.sin(t*1.5+px*.31+pz*.17)+.06*(P-.5));dy+=ride*(.09*Math.sin(t*1.1+px*.13-pz*.21)+.06*(G-.5)+.08*(P-.5));}
 return [(nx*lat+nz*dt+wx*dw)*A,dy*A,(nz*lat-nx*dt+wz*dw)*A];
}
/** No vertex ever moves further than this (m): the test's bound and the reviewer's. A pole flag's is the chord of its turn about
 *  the hoist (the cloth's own length x ~1.1) plus the ripple. */
export const clothBound=(v:ClothVertex)=>v.kind<.5?v.amp*(6*v.a+1.6*v.w):v.kind<1.5?v.amp*v.w*4+v.a*.3:v.kind<2.5?v.amp*v.w*1.3:v.amp*v.w*3+rideOf(v.a)*.3;

const GLSL=`uniform float uClothT;uniform float uClothAmp;
vec3 clothWind(vec3 p,vec2 c){
 float m=c.x-1048576.;float sq=floor(m/65536.);m-=sq*65536.;float aq=floor(m/256.);float w=(m-aq*256.)/255.;float a=aq/255.;
 float n=floor((c.y-256.)*32.+.5);float kind=floor(n/1024.);n-=kind*1024.;float ampq=floor(n/64.);float th=(n-ampq*64.)*(kind<.5?.09817477:.04908739);
 float amp=ampq*ampq*${(CLOTH_AMP_MAX/225).toFixed(8)};float s=sq/127.;float t=uClothT;
 float sp=.8+.05*floor(fract(s*7.31+.13)*10.);float sl=.5+.05*floor(fract(s*3.17+.37)*8.);float k=.7+.6*fract(s*13.7+.71);float ph=s*18.85;
 float gg=.5+.5*sin(p.x*.045+p.z*.03-t*.5);float g2=.5+.5*sin(-p.x*.021+p.z*.052+t*.21);float G=gg*gg*(3.-2.*gg)*(.72+.28*g2);float E=.3+.7*G;
 vec2 N=vec2(sin(th),cos(th));vec2 W=vec2(${CLOTH_WIND_DIR[0]},${CLOTH_WIND_DIR[1]});float lat=0.;float dy=0.;float dw=0.;float dt=0.;
 if(kind<.5){float r=7.*amp*a;float de=.5*(1.-G)*(1.-G)-.08*G+.07*sin(t*1.3*sp+ph);float be=(.25+.75*E)*(.12*sin(t*1.7*sp+ph*2.3)+.07*sin(t*sl+ph));float cd=cos(de);
  float rp=sin(a*6.5-t*4.6*sp+ph+p.y*.6);float fl=w*sin(a*11.-t*8.2*sp+ph*1.7);
  lat=r*cd*sin(be)+amp*k*w*E*(.55*rp+.16*fl);dy=-r*sin(de)+amp*w*E*.25*sin(a*4.2-t*3.4*sp+ph+1.3);dt=r*(cd*cos(be)-1.)-amp*k*k*E*E*a*a*a*.15;}
 else if(kind<1.5){float sw=sin(t*4.4*sp+ph-1.6);float fl=sin(t*8.6*sp+ph*1.9-5.);
  lat=amp*k*w*(E*(1.2*sw+.4*fl)+1.1*G*dot(N,W));dt=amp*k*w*E*.8*sin(t*3.1*sp+ph*1.3);dy=(abs(lat)+abs(dt))*.3;
  dw=a*(.2*(G-.4)+.09*sin(t*.9+p.x*.31+p.z*.17));dy+=a*(.08*sin(t*.6+p.x*.13-p.z*.21)+.05*(G-.5));}
 else if(kind<2.5)dy=amp*k*w*E*sin(t*3.4*sp+ph+a*12.5664);
 else{float sd=aq-4.*floor(aq/4.);float ride=floor(aq/4.)/63.;float side=sd>1.5?-1.:sd;
  float P=.5+.5*sin(p.x*.33+p.z*.22-t*1.7);float Ep=(.22+.78*G)*(.5+.5*P);float L=G*(.35+.65*P);
  float ps=Ep*(.9*sin(t*4.4*sp+ph-1.6)+.3*sin(t*8.6*sp+ph*1.9-5.)+.45*side*sin(t*5.3*sp+ph*3.1))+.6*L*dot(N,W);
  float pr=Ep*(.9*sin(t*3.1*sp+ph*1.3)+.3*sin(t*6.3*sp+ph*2.7))+.35*L*(N.y*W.x-N.x*W.y);
  float m2=ps*ps+pr*pr;float q=inversesqrt(1.+.12*m2);float u=amp*k*w*q;lat=u*ps;dt=u*pr;dy=u*q*.3*m2;
  dw=ride*(.18*(G-.4)+.1*sin(t*1.5+p.x*.31+p.z*.17)+.06*(P-.5));dy+=ride*(.09*sin(t*1.1+p.x*.13-p.z*.21)+.06*(G-.5)+.08*(P-.5));}
 vec2 h=N*lat+vec2(N.y,-N.x)*dt+W*dw;return vec3(h.x,dy,h.y)*uClothAmp;}`;
const HOOK='mvPosition=modelViewMatrix*mvPosition;';
/** Chain the cloth patch onto the chunks' paint material (after patchIslandWind, which expands project_vertex). Comic look only. */
export function patchClothWind<M extends T.Material>(m:M):M{
 if(m.userData.clothWind)return m;m.userData.clothWind=true;
 const previous=m.onBeforeCompile,previousKey=m.customProgramCacheKey.bind(m);
 m.onBeforeCompile=(s,r)=>{previous.call(m,s,r);if(!s.vertexShader.includes(HOOK))return;s.uniforms.uClothT=CLOTH_WIND.uClothT;s.uniforms.uClothAmp=CLOTH_WIND.uClothAmp;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+GLSL)
   .replace(HOOK,`if(uv.x>=1048576.&&uv.y>=256.&&uv.y<384.)mvPosition.xyz+=clothWind((modelMatrix*mvPosition).xyz,uv);\n${HOOK}`);};
 m.customProgramCacheKey=()=>previousKey()+'|cloth-wind-v4';return m;
}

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
 *   kind  0 pole flag (ripple from the hoist, lifts in a gust, droops in a lull), 1 hung cloth (pennant, washing, banner, valance:
 *         swings from its top edge and is pushed to the lee side), 2 rim (a canopy edge bobbing)
 *
 * Motion (clothOffset below is the same maths in JS, for tests/comic-cloth-wind.cjs): a travelling ripple growing from the pinned
 * edge, each flag with its own phase / speed / strength; slow gusts travelling across the island along the wind (the trees' gust
 * wave, islandWind.ts), so neighbours answer one after another; lift and lee push in a gust, droop in a lull; a small quick flutter
 * at the tip; strings sway and their sag breathes. Nothing faster than ~1.5 Hz.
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
export const CLOTH_FLAG=0,CLOTH_HUNG=1,CLOTH_RIM=2;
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
 return {w,a:aq/255,s:sq/127,th:(n-ampq*64)*Math.PI/64,amp:ampq*ampq*CLOTH_AMP_MAX/225,kind};
}
/** Write a world-space piece's cloth records into its uv slot (world.ts batchObject; the geometry is non-indexed, in world space).
 *  Per flag: a seed (never its neighbour's) and the cloth's own horizontal normal as the sideways direction. Returns the flag count. */
export function markCloth(g:T.BufferGeometry,cloth:Float32Array):number{
 const P=g.getAttribute('position'),N=g.getAttribute('normal'),uv=g.getAttribute('uv');if(!P||!uv||cloth.length!==P.count*CLOTH_STRIDE)return 0;
 g.computeBoundingBox();const c=g.boundingBox!.getCenter(new T.Vector3()),h=Math.sin(c.x*12.9898+c.z*78.233+c.y*3.7)*43758.5453,off=Math.floor((h-Math.floor(h))*128);
 const flags=new Map<number,{nx:number;nz:number}>();
 if(N)for(let i=0;i<P.count;i++){const id=cloth[i*CLOTH_STRIDE+2];if(!id)continue;let f=flags.get(id);if(!f)flags.set(id,f={nx:0,nz:0});
  const x=N.getX(i),z=N.getZ(i),sgn=x*.5299+z*.848>=0?1:-1;f.nx+=x*sgn;f.nz+=z*sgn;}
 for(let i=0;i<P.count;i++){const o=i*CLOTH_STRIDE,id=cloth[o+2];if(!id)continue;const f=flags.get(id);
  // no horizontal normal (a cloth lying flat): sideways = across the wind
  let th=f&&Math.hypot(f.nx,f.nz)>1e-3?Math.atan2(f.nx,f.nz):Math.atan2(-CLOTH_WIND_DIR[1],CLOTH_WIND_DIR[0]);th=((th%Math.PI)+Math.PI)%Math.PI;
  const q=packCloth(cloth[o],cloth[o+1],(PERM[id%128]+off)%128,Math.round(th/Math.PI*64)%64,ampStep(cloth[o+3]),cloth[o+4]);uv.setXY(i,q[0],q[1]);}
 uv.needsUpdate=true;return flags.size;
}

const fract=(x:number)=>x-Math.floor(x);
/** The patch's maths in JS (keep in step with GLSL below): world position, decoded vertex, clock (s), amplitude scale -> offset (m). */
export function clothOffset(px:number,py:number,pz:number,v:ClothVertex,t:number,A=1):[number,number,number]{
 const {w,a,s,th,amp,kind}=v,sp=.8+.05*Math.floor(fract(s*7.31+.13)*10),sl=.5+.05*Math.floor(fract(s*3.17+.37)*8),k=.7+.6*fract(s*13.7+.71),ph=s*18.85;
 const g1=.55+.45*Math.sin(px*.045+pz*.03-t*.55),g2=.5+.5*Math.sin(-px*.021+pz*.052+t*.23),G=g1*g1*(.75+.25*g2);
 const nx=Math.sin(th),nz=Math.cos(th),wx=CLOTH_WIND_DIR[0],wz=CLOTH_WIND_DIR[1];let lat=0,dy=0,dw=0;
 if(kind<.5){const rp=Math.sin(a*5.5-t*4.2*sp+ph+py*.6),fl=.22*w*Math.sin(a*13-t*9.6*sp+ph*1.7);
  lat=amp*k*w*((.35+.65*G)*(.8*rp+fl)+.45*Math.sin(t*sl+ph*2.3));
  dy=amp*w*(.3*G-1.5*(1-G)*w+.22*Math.sin(a*3.8-t*3.4*sp+ph+1.3));dw=amp*w*.5*(G-.5);}
 else if(kind<1.5){const sw=Math.sin(t*4.4*sp+ph-1.6),fl=.25*Math.sin(t*8.6*sp+ph*1.9-5);
  lat=amp*k*w*((.3+.7*G)*(.8*sw+fl)+.9*G*(nx*wx+nz*wz));dy=Math.abs(lat)*.35;
  dw=a*(.2*(G-.35)+.07*Math.sin(t*.9+px*.31+pz*.17));dy+=a*(.07*Math.sin(t*.6+px*.13-pz*.21)+.05*(G-.5));}
 else dy=amp*k*w*(.3+.7*G)*Math.sin(t*5*sp+ph+a*6.2832);
 return [(nx*lat+wx*dw)*A,dy*A,(nz*lat+wz*dw)*A];
}
/** No vertex ever moves further than this (m): the test's bound and the reviewer's. */
export const clothBound=(v:ClothVertex)=>v.kind<.5?v.amp*v.w*3.6:v.kind<1.5?v.amp*v.w*2.6+v.a*.3:v.amp*v.w*1.3;

const GLSL=`uniform float uClothT;uniform float uClothAmp;
vec3 clothWind(vec3 p,vec2 c){
 float m=c.x-1048576.;float sq=floor(m/65536.);m-=sq*65536.;float aq=floor(m/256.);float w=(m-aq*256.)/255.;float a=aq/255.;
 float n=floor((c.y-256.)*32.+.5);float kind=floor(n/1024.);n-=kind*1024.;float ampq=floor(n/64.);float th=(n-ampq*64.)*.04908739;
 float amp=ampq*ampq*${(CLOTH_AMP_MAX/225).toFixed(8)};float s=sq/127.;float t=uClothT;
 float sp=.8+.05*floor(fract(s*7.31+.13)*10.);float sl=.5+.05*floor(fract(s*3.17+.37)*8.);float k=.7+.6*fract(s*13.7+.71);float ph=s*18.85;
 float g1=.55+.45*sin(p.x*.045+p.z*.03-t*.55);float g2=.5+.5*sin(-p.x*.021+p.z*.052+t*.23);float G=g1*g1*(.75+.25*g2);
 vec2 N=vec2(sin(th),cos(th));vec2 W=vec2(${CLOTH_WIND_DIR[0]},${CLOTH_WIND_DIR[1]});float lat=0.;float dy=0.;float dw=0.;
 if(kind<.5){float rp=sin(a*5.5-t*4.2*sp+ph+p.y*.6);float fl=.22*w*sin(a*13.-t*9.6*sp+ph*1.7);
  lat=amp*k*w*((.35+.65*G)*(.8*rp+fl)+.45*sin(t*sl+ph*2.3));
  dy=amp*w*(.3*G-1.5*(1.-G)*w+.22*sin(a*3.8-t*3.4*sp+ph+1.3));dw=amp*w*.5*(G-.5);}
 else if(kind<1.5){float sw=sin(t*4.4*sp+ph-1.6);float fl=.25*sin(t*8.6*sp+ph*1.9-5.);
  lat=amp*k*w*((.3+.7*G)*(.8*sw+fl)+.9*G*dot(N,W));dy=abs(lat)*.35;
  dw=a*(.2*(G-.35)+.07*sin(t*.9+p.x*.31+p.z*.17));dy+=a*(.07*sin(t*.6+p.x*.13-p.z*.21)+.05*(G-.5));}
 else dy=amp*k*w*(.3+.7*G)*sin(t*5.*sp+ph+a*6.2832);
 vec2 h=N*lat+W*dw;return vec3(h.x,dy,h.y)*uClothAmp;}`;
const HOOK='mvPosition=modelViewMatrix*mvPosition;';
/** Chain the cloth patch onto the chunks' paint material (after patchIslandWind, which expands project_vertex). Comic look only. */
export function patchClothWind<M extends T.Material>(m:M):M{
 if(m.userData.clothWind)return m;m.userData.clothWind=true;
 const previous=m.onBeforeCompile,previousKey=m.customProgramCacheKey.bind(m);
 m.onBeforeCompile=(s,r)=>{previous.call(m,s,r);if(!s.vertexShader.includes(HOOK))return;s.uniforms.uClothT=CLOTH_WIND.uClothT;s.uniforms.uClothAmp=CLOTH_WIND.uClothAmp;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+GLSL)
   .replace(HOOK,`if(uv.x>=1048576.&&uv.y>=256.&&uv.y<384.)mvPosition.xyz+=clothWind((modelMatrix*mvPosition).xyz,uv);\n${HOOK}`);};
 m.customProgramCacheKey=()=>previousKey()+'|cloth-wind-v2';return m;
}

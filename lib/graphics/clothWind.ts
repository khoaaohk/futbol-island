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
 *              `a` = pennantA(ride on the string, side): ride in 4 bits, side (-1 .. +1 along the string, in half-drops from the knot, sevenths) in 4.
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
export const pennantA=(ride:number,side=0)=>{const q=Math.max(-7,Math.min(7,Math.round(side*7)));return (Math.min(15,Math.max(0,Math.round(ride*15)))*16+(q<0?8-q:q))/255;};
/** Motion audit 2: ride in 4 bits and the side in sevenths (-1 .. +1 in 15 steps, in half-drops from the knot; was -1 / 0 / +1), so the rock about the knot knows
 *  where along the flag a vertex sits (a signal flag's inner grid vertices were treated as on the knot line and stretched 22 %). */
const rideOf=(a:number)=>Math.floor(Math.round(a*255)/16)/15;
export const pennantSide=(a:number)=>{const q=Math.round(a*255)%16;return q<8?q/7:q>8?-(q-8)/7:0;};// code 0 = the middle (a = 0 is a plain pennant)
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
 /** The rest of the kit is no cloth = zeros, which a new list already holds (no 170,000 pushes for a shop with one hanging shirt). */
 done(nv:number):Float32Array|undefined{if(!this.d.length)return undefined;const out=new Float32Array(Math.max(nv*CLOTH_STRIDE,this.d.length));out.set(this.d);return out;}
}

/** Cloth records for a piece already in WORLD space (world.ts, `userData.clothAt=[kind, amp, wa]`): one flag, `wa` from world x, y, z. */
export function clothFromWorld(g:T.BufferGeometry,kind:number,amp:number,wa:(x:number,y:number,z:number)=>readonly [number,number]):Float32Array{
 const P=g.getAttribute('position'),t=new ClothTrack();t.mark(0,P.count,i=>[P.getX(i),P.getY(i),P.getZ(i)],kind,amp,wa);return t.done(P.count)!;}
// A fixed shuffle of 0..127: consecutive flag ids (neighbours on a line) always get different, unordered seeds.
const PERM=(()=>{const p=Array.from({length:128},(_,i)=>i);let s=20261128;for(let i=127;i>0;i--){s=(s*1103515245+12345)&0x7fffffff;const j=s%(i+1),t=p[i];p[i]=p[j];p[j]=t;}return p;})();
/** Motion audit 2 (Nov 28 2026): 41 pairs of cloth pieces within 10 m shared a seed (the id shuffle plus a per-batch offset only
 *  keeps a batch's consecutive flags apart; flags of neighbouring batches / lines collided), so they fluttered in step. Every flag
 *  now takes its seed from a registry of the seeds already given out near it, island-wide: no equal seed within SEED_NEAR m and
 *  no seed within +-2 (a close phase) within SEED_CLOSE m. Starts from the old shuffled seed and probes in a fixed stride, so it is
 *  deterministic for a build order; a flag rebuilt at the same place (a look toggle, a re-batch) gets its seed back. */
export const SEED_NEAR=10,SEED_CLOSE=4;
const seedCells=new Map<string,{x:number;z:number;s:number}[]>(),cellOf=(x:number,z:number)=>Math.floor(x/SEED_NEAR)+':'+Math.floor(z/SEED_NEAR);
export function pickSeed(start:number,x:number,z:number):number{
 const near:{x:number;z:number;s:number}[]=[],cx=Math.floor(x/SEED_NEAR),cz=Math.floor(z/SEED_NEAR);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=seedCells.get((cx+i)+':'+(cz+j));if(l)for(const e of l){const d=Math.hypot(e.x-x,e.z-z);if(d<.01)return e.s;if(d<SEED_NEAR)near.push({...e,x:d});}}
 let best=start,bestBad=Infinity;
 for(let j=0;j<128;j++){const c=(start+41*j)%128;let bad=0;for(const e of near){const ds=Math.min(Math.abs(e.s-c),128-Math.abs(e.s-c));if(ds===0)bad+=10;else if(ds<=2&&e.x<SEED_CLOSE)bad++;}
  if(bad<bestBad){bestBad=bad;best=c;if(!bad)break;}}
 const k=cellOf(x,z);let l=seedCells.get(k);if(!l)seedCells.set(k,l=[]);l.push({x,z,s:best});return best;}
export const ampStep=(amp:number)=>Math.max(0,Math.min(15,Math.round(Math.sqrt(Math.max(0,amp)/CLOTH_AMP_MAX)*15)));
export const packCloth=(w:number,a:number,seed:number,yawq:number,ampq:number,kind:number):[number,number]=>
 [CLOTH_UV_X+Math.round(w*255)+256*Math.round(a*255)+65536*seed,CLOTH_UV_Y+(yawq+64*ampq+1024*kind)/32];
export type ClothVertex={w:number;a:number;s:number;th:number;amp:number;kind:number};
/** The uv slot decoded exactly as the shader does; null when the vertex is not cloth. */
export function unpackCloth(ux:number,uy:number):ClothVertex|null{
 if(!(ux>=CLOTH_UV_X&&uy>=CLOTH_UV_Y&&uy<CLOTH_UV_Y+128))return null;
 let m=ux-CLOTH_UV_X;const sq=Math.floor(m/65536);m-=sq*65536;const aq=Math.floor(m/256),w=(m-aq*256)/255;
 let n=Math.floor((uy-CLOTH_UV_Y)*32+.5);const kind=Math.floor(n/1024);n-=kind*1024;const ampq=Math.floor(n/64);
 return {w,a:aq/255,s:sq/127,th:(n-ampq*64)*Math.PI/(kind===CLOTH_FLAG||kind===CLOTH_RIM?32:64),amp:ampq*ampq*CLOTH_AMP_MAX/225,kind};
}
/** Write a world-space piece's cloth records into its uv slot (world.ts batchObject; the geometry is non-indexed, in world space).
 *  Per flag: a seed (never its neighbour's) and the cloth's own horizontal normal as the sideways direction. Returns the flag count. */
export function markCloth(g:T.BufferGeometry,cloth:Float32Array):number{
 const P=g.getAttribute('position'),N=g.getAttribute('normal'),uv=g.getAttribute('uv');if(!P||!uv||cloth.length!==P.count*CLOTH_STRIDE)return 0;
 g.computeBoundingBox();const c=g.boundingBox!.getCenter(new T.Vector3()),h=Math.sin(c.x*12.9898+c.z*78.233+c.y*3.7)*43758.5453,off=Math.floor((h-Math.floor(h))*128);
 const flags=new Map<number,{nx:number;nz:number;n:number;sa:number;sx:number;sz:number;ax:number;az:number;qs:number;qx:number;qz:number}>();
 for(let i=0;i<P.count;i++){const o=i*CLOTH_STRIDE,id=cloth[o+2];if(!id)continue;let f=flags.get(id);if(!f)flags.set(id,f={nx:0,nz:0,n:0,sa:0,sx:0,sz:0,ax:0,az:0,qs:0,qx:0,qz:0});
  if(N){const x=N.getX(i),z=N.getZ(i),sgn=x*.5299+z*.848>=0?1:-1;f.nx+=x*sgn;f.nz+=z*sgn;}
  const a=cloth[o+1],x=P.getX(i),z=P.getZ(i);f.n++;f.sa+=a;f.sx+=x;f.sz+=z;f.ax+=a*x;f.az+=a*z;if(cloth[o+4]===CLOTH_PENNANT){const sd=pennantSide(a);f.qs+=sd;f.qx+=sd*x;f.qz+=sd*z;}}
 const seeds=new Map<number,number>(),rimOff=new Map<number,[number,number]>();
 // a rim's world turn (motion audit 2): the angle between its own `a` (turn round the rim in the kit) and the world angle from its
 // centre, so the valance can swing OUT and IN radially (seen from any side; a swing along the wind was edge-on from some views)
 for(let i=0;i<P.count;i++){const o=i*CLOTH_STRIDE,id=cloth[o+2];if(!id||cloth[o+4]!==CLOTH_RIM)continue;const f=flags.get(id)!,x=P.getX(i)-f.sx/f.n,z=P.getZ(i)-f.sz/f.n;if(Math.hypot(x,z)<1e-3)continue;
  const d=Math.atan2(z,x)-(cloth[o+1]*Math.PI*2-Math.PI);let r=rimOff.get(id);if(!r)rimOff.set(id,r=[0,0]);r[0]+=Math.cos(d);r[1]+=Math.sin(d);}
 for(let i=0;i<P.count;i++){const o=i*CLOTH_STRIDE,id=cloth[o+2];if(!id)continue;const f=flags.get(id)!,kind=cloth[o+4];
  // no horizontal normal (a cloth lying flat): sideways = across the wind
  let th=Math.hypot(f.nx,f.nz)>1e-3?Math.atan2(f.nx,f.nz):Math.atan2(-CLOTH_WIND_DIR[1],CLOTH_WIND_DIR[0]),yawq:number;th=((th%Math.PI)+Math.PI)%Math.PI;
  if(kind===CLOTH_FLAG){// a pole flag's own direction, hoist to fly (the way `a` grows), over the full turn: T = (cos th, -sin th)
   const fx=f.ax-f.sa*f.sx/f.n,fz=f.az-f.sa*f.sz/f.n;if(Math.hypot(fx,fz)>1e-6)th=Math.atan2(-fz,fx);th=((th%(Math.PI*2))+Math.PI*2)%(Math.PI*2);yawq=Math.round(th/Math.PI*32)%64;}
  else if(kind===CLOTH_RIM){const r=rimOff.get(id);th=r?Math.atan2(r[1],r[0]):0;th=((th%(Math.PI*2))+Math.PI*2)%(Math.PI*2);yawq=Math.round(th/Math.PI*32)%64;}
  else yawq=Math.round(th/Math.PI*64)%64;
  let seed=seeds.get(id);if(seed===undefined){seed=pickSeed((PERM[id%128]+off)%128,f.sx/f.n,f.sz/f.n);seeds.set(id,seed);}
  // a pennant's side (+ along the cord from its knot) must point the way the patch's tangent (cos th, -sin th) does, or the turn
  // about the knot comes out mirrored (not a turn: edges +-25 %); flip it per flag when the kit's cord runs the other way
  let a=cloth[o+1];if(kind===CLOTH_PENNANT){const tq=yawq*Math.PI/64,d=(f.qx-f.qs*f.sx/f.n)*Math.cos(tq)-(f.qz-f.qs*f.sz/f.n)*Math.sin(tq);if(d<0)a=pennantA(rideOf(a),-pennantSide(a));}
  const q=packCloth(cloth[o],a,seed,yawq,ampStep(cloth[o+3]),kind);uv.setXY(i,q[0],q[1]);}
 uv.needsUpdate=true;return flags.size;
}

const fract=(x:number)=>x-Math.floor(x);
/** Motion audit 2 (Nov 28 2026): the gust field, 0 calm .. 1 gust, at world x, z and clock t (s). It was ONE sine (12.6 s, ~120 m
 *  long): every flag in a view lulled and gusted together. Now three slow waves at incommensurate rates (12.6, 20.3 and 37 s),
 *  each travelling DOWN the wind (~2 to 3 m/s) with its own cross-wind tilt and a ~40 m main scale, so a gust front visibly passes
 *  along a street and streets 40 to 60 m apart are in different phases. Smooth-stepped (calm and gusty spells, not a hum). Two points 60 m apart correlate |r| <= ~.4 in every direction (was
 *  -.96 to +.91: locked in step or in anti-step); a pole flag's lift out of a lull takes ~2.7 s (10 to 90 %, p50). */
export function clothGust(px:number,pz:number,t:number){const xw=px*.829+pz*.559,xc=pz*.829-px*.559;
 const g=.5+.18*Math.sin(xw*.157+xc*.05-t*.5)+.18*Math.sin(xw*.1-xc*.12-t*.31+1.7)+.14*Math.sin(xw*.06+xc*.11-t*.17+4.1),x=Math.max(0,Math.min(1,.5+(g-.5)*1.5));
 return x*x*(3-2*x);}
/** [hoist, growth] of a pole flag's tangent angle per unit droop, and the lull droop (rad). */
export const FLAG_BEND=[.2,1.0] as const,FLAG_DROOP=.42;
/** A pole flag's bend (motion audit 2): the cloth's tangent angle grows from FLAG_BEND[0] x de at the hoist to (FLAG_BEND[0] + FLAG_BEND[1]) x de at the fly, so a
 *  drooping flag hangs in a curve (the free end lower than a straight line), and the curve keeps the cloth's length exactly. Returns
 *  [along, down] of the point c x a along the cloth from the hoist. */
const flagBend=(c:number,a:number,de:number):[number,number]=>{const t0=FLAG_BEND[0]*de,kk=FLAG_BEND[1]*de;
 if(Math.abs(kk)<1e-3){const m=t0+kk*a/2;return [c*a*Math.cos(m),c*a*Math.sin(m)];}
 return [c*(Math.sin(t0+kk*a)-Math.sin(t0))/kk,c*(Math.cos(t0)-Math.cos(t0+kk*a))/kk];};
/** The rim's valance drop (m) for its amp (the parasols' 13 cm valance at amp .067). */
const RIM_DROP=1.95;
/** The patch's maths in JS (keep in step with GLSL below): world position, decoded vertex, clock (s), amplitude scale -> offset (m). */
export function clothOffset(px:number,py:number,pz:number,v:ClothVertex,t:number,A=1):[number,number,number]{
 const {w,a,s,th,amp,kind}=v,sp=.8+.05*Math.floor(fract(s*7.31+.13)*10),sl=.5+.05*Math.floor(fract(s*3.17+.37)*8),k=.7+.6*fract(s*13.7+.71),ph=s*18.85;
 const G=clothGust(px,pz,t),E=.3+.7*G;
 const nx=Math.sin(th),nz=Math.cos(th),wx=CLOTH_WIND_DIR[0],wz=CLOTH_WIND_DIR[1];let lat=0,dy=0,dw=0,dt=0;
 if(kind<.5){const c=7*amp,D=1-G,E0=.55+.45*G,de=FLAG_DROOP*D*D*(3-2*D)-.08*G+.07*Math.sin(t*1.3*sp+ph),be=(.25+.75*E)*(.12*Math.sin(t*1.7*sp+ph*2.3)+.07*Math.sin(t*sl+ph)),[X,Y]=flagBend(c,a,de);
  const rp=Math.sin(a*6.5-t*4.6*sp+ph+py*.6),fl=w*Math.sin(a*11-t*8.2*sp+ph*1.7);
  lat=X*Math.sin(be)+amp*k*w*E0*(.55*rp+.16*fl);dy=-Y+amp*w*E0*.25*Math.sin(a*4.2-t*3.4*sp+ph+1.3);dt=X*Math.cos(be)-c*a-amp*k*k*E0*E0*a*a*a*.15;}
 else if(kind<1.5){const E1=.4+.6*G,sw=.75*Math.sin(t*4.4*sp+ph-1.6)+.45*Math.sin(t*2.7*sp+ph*2.9+.4),fl=Math.sin(t*8.6*sp+ph*1.9-5);
  lat=amp*k*w*(E1*(1.2*sw+.4*fl)+1.1*G*(nx*wx+nz*wz));dt=amp*k*w*E1*.3*Math.sin(t*3.1*sp+ph*1.3);/* motion audit 2: the in-plane sway (a shear) .8 -> .3 */{const H=amp*w*3.2,r2=Math.min(lat*lat+dt*dt,.8*H*H);dy=H-Math.sqrt(H*H-r2);}/* motion audit 2: the lift of a swing about the top edge (a cloth ~3 amp deep keeps its length; was .3 x the swing) */
  dw=a*(.2*(G-.4)+.09*Math.sin(t*.9+px*.31+pz*.17));dy+=a*(.08*Math.sin(t*.6+px*.13-pz*.21)+.05*(G-.5));}
 else if(kind<2.5){// rim: the valance's free edge SWINGS about its top edge (out from the canopy and back in, radially, the downwind side out in a gust, two lobes round the rim travelling
  // opposite ways at non-harmonic rates) and rises as it swings, so its 13 cm drop keeps its length (it moved straight up and down
  // and squashed the valance 0.63 to 1.37)
  const h=amp*RIM_DROP,E2=.65+.35*G,ra=a*6.2832-Math.PI+th,rx=Math.cos(ra),rz=Math.sin(ra),sw=E2*(.7*Math.sin(t*3.4*sp+ph+a*6.2832)+.4*Math.sin(t*2.17*sp+ph*1.6-a*6.2832+2.1))+.3*G*(rx*wx+rz*wz),d=Math.max(-.8*h,Math.min(.8*h,amp*k*w*sw));
  lat=d*(rx*nx+rz*nz);dt=d*(rx*nz-rz*nx);dy=w*(h-Math.sqrt(h*h-d*d))+amp*k*w*E2*.1*Math.sin(t*2.9*sp+ph*2.3+a*6.2832);}
 else{const ride=rideOf(a),side=pennantSide(a);
  const P=.5+.5*Math.sin(px*.33+pz*.22-t*1.7),Ep=(.4+.6*G)*(.6+.4*P),L=G*(.35+.65*P);
  const ps=Ep*(.9*Math.sin(t*4.4*sp+ph-1.6)+.3*Math.sin(t*8.6*sp+ph*1.9-5)+.45*side*Math.sin(t*5.3*sp+ph*3.1))+.6*L*(nx*wx+nz*wz);
  const pr=Ep*(.9*Math.sin(t*3.1*sp+ph*1.3)+.3*Math.sin(t*6.3*sp+ph*2.7))+.35*L*(nz*wx-nx*wz);
  // across the cord: a swing about the cord (a turn, so a pennant keeps its drop); along the cord: a ROTATION about the knot (motion audit 2: it was a shear, square flags read as rhombi); D is the vertex's depth
  // under the cord (amp is .36 of the flag's drop), sx its place along the cord from the knot (a corner sits about half the drop
  // off it); the turn grows over the top 60 % of the drop and is rigid below (a swallow tail's notch and points turn together), the
  // knot-offset part grows with depth, so the sewn top edge stays on the cord
  const q=1/Math.sqrt(1+.12*ps*ps),D=w*amp*2.78,sx=side*amp*1.39,be=.36*k*q*ps,a0=PENNANT_ROCK*k*q*pr,al=a0*Math.min(1,w/.6),ag=a0*w;
  lat=D*Math.sin(be);dt=sx*(Math.cos(ag)-1)+D*Math.sin(al);dy=D*(1-Math.cos(be))+sx*Math.sin(ag)+D*(1-Math.cos(al));
  dw=ride*(.18*(G-.4)+.1*Math.sin(t*1.5+px*.31+pz*.17)+.06*(P-.5));dy+=ride*(.09*Math.sin(t*1.1+px*.13-pz*.21)+.06*(G-.5)+.08*(P-.5));}
 return [(nx*lat+nz*dt+wx*dw)*A,dy*A,(nz*lat-nx*dt+wz*dw)*A];
}
/** A pennant's rock along its cord, rad per unit of the rock wave (edges stay within about +-12 %). */
export const PENNANT_ROCK=.13;
/** No vertex ever moves further than this (m): the test's bound and the reviewer's. A pole flag's is the chord of its turn about
 *  the hoist (the cloth's own length x ~1.1) plus the ripple. */
export const clothBound=(v:ClothVertex)=>v.kind<.5?v.amp*(6*v.a+1.6*v.w):v.kind<1.5?v.amp*v.w*4+v.a*.3:v.kind<2.5?v.amp*v.w*2.2:v.amp*(3.4*v.w+.4)+rideOf(v.a)*.3;

/** (exported: the strings' lights move by the very same words, shoreAll/stringLights.ts) */
export const CLOTH_GLSL=`uniform float uClothT;uniform float uClothAmp;
float clothGust(vec3 p,float t){float xw=p.x*.829+p.z*.559;float xc=p.z*.829-p.x*.559;
 float g=.5+.18*sin(xw*.157+xc*.05-t*.5)+.18*sin(xw*.1-xc*.12-t*.31+1.7)+.14*sin(xw*.06+xc*.11-t*.17+4.1);float x=clamp(.5+(g-.5)*1.5,0.,1.);return x*x*(3.-2.*x);}
vec3 clothWind(vec3 p,vec2 c){
 float m=c.x-1048576.;float sq=floor(m/65536.);m-=sq*65536.;float aq=floor(m/256.);float w=(m-aq*256.)/255.;float a=aq/255.;
 float n=floor((c.y-256.)*32.+.5);float kind=floor(n/1024.);n-=kind*1024.;float ampq=floor(n/64.);float th=(n-ampq*64.)*(kind<.5||(kind>1.5&&kind<2.5)?.09817477:.04908739);
 float amp=ampq*ampq*${(CLOTH_AMP_MAX/225).toFixed(8)};float s=sq/127.;float t=uClothT;
 float sp=.8+.05*floor(fract(s*7.31+.13)*10.);float sl=.5+.05*floor(fract(s*3.17+.37)*8.);float k=.7+.6*fract(s*13.7+.71);float ph=s*18.85;
 float G=clothGust(p,t);float E=.3+.7*G;
 vec2 N=vec2(sin(th),cos(th));vec2 W=vec2(${CLOTH_WIND_DIR[0]},${CLOTH_WIND_DIR[1]});float lat=0.;float dy=0.;float dw=0.;float dt=0.;
 if(kind<.5){float cl=7.*amp;float D=1.-G;float E0=.55+.45*G;float de=${FLAG_DROOP.toFixed(3)}*D*D*(3.-2.*D)-.08*G+.07*sin(t*1.3*sp+ph);float be=(.25+.75*E)*(.12*sin(t*1.7*sp+ph*2.3)+.07*sin(t*sl+ph));
  float t0=${FLAG_BEND[0].toFixed(3)}*de;float kk=${FLAG_BEND[1].toFixed(3)}*de;float X;float Y;if(abs(kk)<1e-3){float mm=t0+kk*a*.5;X=cl*a*cos(mm);Y=cl*a*sin(mm);}else{X=cl*(sin(t0+kk*a)-sin(t0))/kk;Y=cl*(cos(t0)-cos(t0+kk*a))/kk;}
  float rp=sin(a*6.5-t*4.6*sp+ph+p.y*.6);float fl=w*sin(a*11.-t*8.2*sp+ph*1.7);
  lat=X*sin(be)+amp*k*w*E0*(.55*rp+.16*fl);dy=-Y+amp*w*E0*.25*sin(a*4.2-t*3.4*sp+ph+1.3);dt=X*cos(be)-cl*a-amp*k*k*E0*E0*a*a*a*.15;}
 else if(kind<1.5){float E1=.4+.6*G;float sw=.75*sin(t*4.4*sp+ph-1.6)+.45*sin(t*2.7*sp+ph*2.9+.4);float fl=sin(t*8.6*sp+ph*1.9-5.);
  lat=amp*k*w*(E1*(1.2*sw+.4*fl)+1.1*G*dot(N,W));dt=amp*k*w*E1*.3*sin(t*3.1*sp+ph*1.3);{float H=amp*w*3.2;float r2=min(lat*lat+dt*dt,.8*H*H);dy=H-sqrt(H*H-r2);}
  dw=a*(.2*(G-.4)+.09*sin(t*.9+p.x*.31+p.z*.17));dy+=a*(.08*sin(t*.6+p.x*.13-p.z*.21)+.05*(G-.5));}
 else if(kind<2.5){float h=amp*${RIM_DROP.toFixed(3)};float E2=.65+.35*G;float ra=a*6.2832-3.14159265+th;vec2 Rr=vec2(cos(ra),sin(ra));float sw=E2*(.7*sin(t*3.4*sp+ph+a*6.2832)+.4*sin(t*2.17*sp+ph*1.6-a*6.2832+2.1))+.3*G*dot(Rr,W);float d=clamp(amp*k*w*sw,-.8*h,.8*h);
  lat=d*dot(Rr,N);dt=d*(Rr.x*N.y-Rr.y*N.x);dy=w*(h-sqrt(h*h-d*d))+amp*k*w*E2*.1*sin(t*2.9*sp+ph*2.3+a*6.2832);}
 else{float sd=aq-16.*floor(aq/16.);float ride=floor(aq/16.)/15.;float side=sd<7.5?sd/7.:(sd>8.5?-(sd-8.)/7.:0.);
  float P=.5+.5*sin(p.x*.33+p.z*.22-t*1.7);float Ep=(.4+.6*G)*(.6+.4*P);float L=G*(.35+.65*P);
  float ps=Ep*(.9*sin(t*4.4*sp+ph-1.6)+.3*sin(t*8.6*sp+ph*1.9-5.)+.45*side*sin(t*5.3*sp+ph*3.1))+.6*L*dot(N,W);
  float pr=Ep*(.9*sin(t*3.1*sp+ph*1.3)+.3*sin(t*6.3*sp+ph*2.7))+.35*L*(N.y*W.x-N.x*W.y);
  float q=inversesqrt(1.+.12*ps*ps);float D=w*amp*2.78;float sx=side*amp*1.39;float be=.36*k*q*ps;float a0=${PENNANT_ROCK.toFixed(3)}*k*q*pr;float al=a0*min(1.,w/.6);float ag=a0*w;
  lat=D*sin(be);dt=sx*(cos(ag)-1.)+D*sin(al);dy=D*(1.-cos(be))+sx*sin(ag)+D*(1.-cos(al));
  dw=ride*(.18*(G-.4)+.1*sin(t*1.5+p.x*.31+p.z*.17)+.06*(P-.5));dy+=ride*(.09*sin(t*1.1+p.x*.13-p.z*.21)+.06*(G-.5)+.08*(P-.5));}
 vec2 h=N*lat+vec2(N.y,-N.x)*dt+W*dw;return vec3(h.x,dy,h.y)*uClothAmp;}`;
const HOOK='mvPosition=modelViewMatrix*mvPosition;';
/** Chain the cloth patch onto the chunks' paint material (after patchIslandWind, which expands project_vertex). Comic look only. */
export function patchClothWind<M extends T.Material>(m:M):M{
 if(m.userData.clothWind)return m;m.userData.clothWind=true;
 const previous=m.onBeforeCompile,previousKey=m.customProgramCacheKey.bind(m);
 m.onBeforeCompile=(s,r)=>{previous.call(m,s,r);if(!s.vertexShader.includes(HOOK))return;s.uniforms.uClothT=CLOTH_WIND.uClothT;s.uniforms.uClothAmp=CLOTH_WIND.uClothAmp;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+CLOTH_GLSL)
   .replace(HOOK,`if(uv.x>=1048576.&&uv.y>=256.&&uv.y<384.)mvPosition.xyz+=clothWind((modelMatrix*mvPosition).xyz,uv);\n${HOOK}`);};
 m.customProgramCacheKey=()=>previousKey()+'|cloth-wind-v6';return m;
}
/** Prebuilt island (lib/town/prebuiltData.ts, Nov 30 2026): the flag-id counter and the seed registry as data, so a device that takes
 *  the baked chunks (and skips the batch pass that hands out ids / seeds in call order) ends in the same state as the full build. */
export function clothWindState():{nextId:number;seeds:[string,number[]][]}{return {nextId,seeds:[...seedCells].map(([k,l])=>[k,l.flatMap(e=>[e.x,e.z,e.s])])};}
export function setClothWindState(s:{nextId:number;seeds:[string,number[]][]}){nextId=s.nextId;seedCells.clear();for(const [k,f] of s.seeds){const l:{x:number;z:number;s:number}[]=[];for(let i=0;i<f.length;i+=3)l.push({x:f[i],z:f[i+1],s:f[i+2]});seedCells.set(k,l);}}

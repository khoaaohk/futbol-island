import * as T from 'three';
/**
 * Mowing stripes ("grass lines", Oct 9 2026): the light and dark bands a groundskeeper's roller leaves on a real pitch.
 *
 * Heat: no new mesh, draw call, texture or shader. The bands are baked into the vertex colours of the geometry a pitch
 * already draws (its one ground slab), and the slab's material switches to `vertexColors`, which is the same shader
 * program the island's batched palette paint already uses. The light/dark factor multiplies the material colour, so the
 * night floodlight blend (fieldLighting.ts) and the time-of-day grade still drive one shared colour per pitch.
 *
 * Football: bands run across the pitch from touchline to touchline, an even number of them between the goal lines, so the
 * halfway line always falls on a band edge (kids can count bands: each one is about 5 m). On Eleven Park the band length is
 * chosen so the 6-yard (5.5 m) and 18-yard (16.5 m) box edges land on band edges, as a groundskeeper would mark it out.
 */

/** Linear multipliers for the light and dark bands. Dec 28 2026 (owner: the pitches must clearly stand out from the lawns, with mowing stripes): ±15 % from ±6 %, which nobody saw under the low sun. */
export const STRIPE_LIGHT=1.15,STRIPE_DARK=.86;
/** Cross-mowing (Eleven Park): a fainter second pass along the length makes the stadium chequerboard. */
export const CROSS_LIGHT=1.03,CROSS_DARK=.97;

export type StripePlan={
 /** Whole bands between the two goal lines (always even, so halfway sits on a band edge). */
 bands:number;
 /** Band length along the pitch, metres. */
 bandLength:number;
 /** Lanes of the fainter lengthwise pass across the width (0 = plain stripes). */
 lanes:number;
 /** Shade of the run-off outside the lines (the light band's unless it says: the stadium's is the dark one). */
 runoff?:number;
};

/**
 * Picks an even band count near `target` metres per band. When `boxDepth` is given (a penalty-area depth), the count that
 * best lands the box edge on a band edge wins among the candidates 4.5–6.5 m wide.
 */
export function stripePlan(length:number,{target=5,boxDepth,lanesWidth,laneTarget=5.5}:{target?:number;boxDepth?:number;lanesWidth?:number;laneTarget?:number}={}):StripePlan{
 let best=0,bestScore=Infinity;
 for(let n=2;n<=64;n+=2){const band=length/n;if(band<4.5||band>6.5)continue;
  const offBox=boxDepth?Math.abs(boxDepth/band-Math.round(boxDepth/band))*band:0;
  const score=offBox*4+Math.abs(band-target);
  if(score<bestScore){bestScore=score;best=n;}}
 if(!best)best=Math.max(2,2*Math.round(length/target/2));
 const lanes=lanesWidth?Math.max(2,2*Math.round(lanesWidth/laneTarget/2)):0;
 return {bands:best,bandLength:length/best,lanes};
}

/** Light (1) or dark (0) band at a pitch-local position along the length (0 = halfway). Bands alternate from halfway. */
export const bandAt=(along:number,bandLength:number)=>((Math.floor(along/bandLength)%2)+2)%2;

/**
 * A pitch slab (same footprint as `BoxGeometry(width,height,length)`, centred on the origin) whose top face is cut into mown
 * bands carried in a `color` attribute. `pitchWidth` × `pitchLength` is the marked pitch inside the run-off (lanes start at its
 * touchline). The bands stop at the white lines: the run-off outside them is one plain light shade (user, Oct 9 2026). The
 * underside is left out (it rests on the island and is never seen).
 */
/** Comic look (`?look=comic`, Nov 28 2026): worn goalmouths, in the same vertex colours (nothing per pixel, no new draw): the top face
 *  gets a few more cuts in front of each goal and the cells there take a dry, trodden tint in two flat steps (painted patches, not a
 *  gradient), with a ragged outline from a per-cell hash. `depth` m out from the goal line, `tint` = full wear multiplier (linear). */
export const GOAL_WEAR={depth:5.2,side:.8,tint:[2.3,1.12,.8],steps:[.38,1]} as const;
/** Mown turf (Dec 30 2026, the `pitch` ground kind): metres of pitch for one picture of the lawn's tile (half the lawn's: short, fine blades), how far the blades lean off the pitch's length and how far they do in the picture itself. */
export const TURF={metres:6.4,lean:.56,drawn:.32} as const;
/** Where a corner reads the tile: every second band is mirrored, so its blades lean the other way, and every band starts at another place of the picture, so nothing repeats down the pitch. */
export function turfUv(x:number,z:number,band:number):[number,number]{const d=TURF.lean-TURF.drawn,c=Math.cos(d)/TURF.metres,s=Math.sin(d)/TURF.metres,X=band&1?x:-x;return [X*c+z*s+band*.618,z*c-X*s+band*.371];}
/** The gap between two strokes of the lawn's tile: white lines drawn in the same piece as their turf (Summit 5s) read this one spot and stay white (tests/pitch-turf.cjs). */
export const TURF_PLAIN=[34.5/256,.5/256] as const;
const wearHash=(i:number,j:number)=>{const v=Math.sin(i*12.9898+j*78.233)*43758.5453;return v-Math.floor(v);};
export function stripedSlabGeometry(width:number,height:number,length:number,plan:StripePlan,pitchWidth=width,pitchLength=length,wear?:{goalWidth:number},turf=false){
 const pos:number[]=[],nor:number[]=[],col:number[]=[],idx:number[]=[],uv:number[]=[],tread:number[]=[];
 // turf: a corner also says where it reads the tile (uv) and how trodden it is (aWear): smooth from corner to corner, the paint breaks the edge, instead of a tint for whole cells
 const worn=(x:number,z:number)=>{const ex=x/gw,ez=(pz-Math.abs(z))/W.depth;return Math.max(0,1-ex*ex-ez*ez);};
 const quad=(a:number[],b:number[],c:number[],d:number[],n:number[],k:number,t?:readonly number[],band=1,trodden=false)=>{const i=pos.length/3;for(const p of [a,b,c,d]){pos.push(...p);nor.push(...n);if(turf){uv.push(...turfUv(p[0]+p[1],p[2]+p[1],band));tread.push(trodden?worn(p[0],p[2]):0);}if(t)col.push(k*t[0],k*t[1],k*t[2]);else col.push(k,k,k);}idx.push(i,i+1,i+2,i,i+2,i+3);};
 const hx=width/2,hy=height/2,hz=length/2,b=plan.bandLength;
 // Band edges along z: every multiple of the band length from halfway, clipped to the slab.
 const px=pitchWidth/2,pz=pitchLength/2,uniq=(a:number[])=>[...new Set(a.map(v=>+v.toFixed(5)))].sort((m,n)=>m-n);
 const zs:number[]=[-hz,-pz,pz,hz];for(let k=Math.ceil(-pz/b+1e-6);k*b<pz-1e-6;k++)zs.push(k*b);
 const lane=plan.lanes?pitchWidth/plan.lanes:0,xs:number[]=[-hx,-px,px,hx];
 if(lane){for(let k=1;k<plan.lanes;k++)xs.push(-px+k*lane);}
 const W=GOAL_WEAR,gw=wear?wear.goalWidth*W.side:0;
 if(wear){for(const d of [.7,1.5,2.4,3.3,4.2,W.depth])if(d<pz-.5)zs.push(pz-d,d-pz);for(const u of [.22,.45,.68,.86,1])if(gw*u<px-.5)xs.push(gw*u,-gw*u);xs.push(0);}
 const Z=uniq(zs.filter(z=>z>=-hz-1e-6&&z<=hz+1e-6)),X=uniq(xs.filter(x=>x>=-hx-1e-6&&x<=hx+1e-6));
 for(let i=0;i<Z.length-1;i++){const z0=Z[i],z1=Z[i+1],zm=(z0+z1)/2;if(z1-z0<1e-6)continue;
  for(let j=0;j<X.length-1;j++){const x0=X[j],x1=X[j+1],xm=(x0+x1)/2;if(x1-x0<1e-6)continue;
   // Outside the white lines: the plain light shade. Inside: bands across, plus the fainter lengthwise pass where planned.
   const inside=Math.abs(zm)<pz&&Math.abs(xm)<px;
   const k=inside?(bandAt(zm,b)?STRIPE_LIGHT:STRIPE_DARK)*(lane?(bandAt(xm+px,lane)?CROSS_LIGHT:CROSS_DARK):1):plan.runoff??STRIPE_LIGHT;
   let tint:number[]|undefined;
   if(wear&&inside&&!turf){const ex=xm/gw,ez=(pz-Math.abs(zm))/W.depth,e=ex*ex+ez*ez+(wearHash(i,j)-.5)*.5;if(e<W.steps[1]){const a=e<W.steps[0]?1:.45;tint=W.tint.map(v=>1+(v-1)*a);}}
   quad([x0,hy,z1],[x1,hy,z1],[x1,hy,z0],[x0,hy,z0],[0,1,0],k,tint,inside?Math.floor(zm/b):1,Boolean(wear)&&inside);}}
 // Four plain sides (factor 1: the slab edge keeps the pitch's own colour).
 quad([-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz],[0,0,1],1);
 quad([hx,-hy,-hz],[-hx,-hy,-hz],[-hx,hy,-hz],[hx,hy,-hz],[0,0,-1],1);
 quad([hx,-hy,hz],[hx,-hy,-hz],[hx,hy,-hz],[hx,hy,hz],[1,0,0],1);
 quad([-hx,-hy,-hz],[-hx,-hy,hz],[-hx,hy,hz],[-hx,hy,-hz],[-1,0,0],1);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
 g.setAttribute('color',new T.Float32BufferAttribute(col,3));if(turf){g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(wear)g.setAttribute('aWear',new T.Float32BufferAttribute(tread,1));/* no worn goalmouths: the shader reads 0 */}g.setIndex(idx);g.computeBoundingSphere();g.computeBoundingBox();
 g.userData.stripes={bands:plan.bands,bandLength:plan.bandLength,lanes:plan.lanes};
 return g;
}

/**
 * Flat mown grass for the arcade pitches: the alternating bands that used to be one mesh per band, merged into one plane with
 * two geometry groups (light bands, dark bands) for a two-material mesh: 2 draws instead of one per band, and the same plain
 * standard-material program as before (no vertex-colour variant to compile in the arcade). Lies in XZ at y = 0, bands across
 * the `along` axis; band 0 (at -length/2) uses material 0.
 */
export function stripedPlaneGeometry(width:number,length:number,bands:number,along:'x'|'z'='z'){
 const pos:number[]=[],nor:number[]=[],idx:number[][]=[[],[]];
 for(let i=0;i<bands;i++){const a0=-length/2+i*length/bands,a1=a0+length/bands,v=pos.length/3,w=width/2;
  const pts=along==='z'?[[-w,a1],[w,a1],[w,a0],[-w,a0]]:[[a0,-w],[a0,w],[a1,w],[a1,-w]];
  for(const [x,z] of pts){pos.push(x,0,z);nor.push(0,1,0);}
  idx[i%2].push(v,v+1,v+2,v,v+2,v+3);}
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
 g.setIndex([...idx[0],...idx[1]]);g.addGroup(0,idx[0].length,0);g.addGroup(idx[0].length,idx[1].length,1);g.computeBoundingSphere();
 return g;
}

/** White lines as flat strips `width` m wide (Dec 28 2026; they were one-pixel lines, broken up from the air and thin on a phone). `segs`: [ax, az, bx, bz] by four; corners are filled, the short pieces of a
 *  circle overlap a little. One mesh in place of the line mesh, lit and shaded with the grass it lies on. */
export function lineStripGeometry(segs:readonly number[],y:number,width:number){
 const n=segs.length/4,pos=new Float32Array(n*12),nor=new Float32Array(n*12),idx:number[]=[];
 for(let i=0;i<n;i++){const [ax,az,bx,bz]=[0,1,2,3].map(k=>segs[i*4+k]),l=Math.hypot(bx-ax,bz-az)||1,ux=(bx-ax)/l,uz=(bz-az)/l,h=width/2,e=l>2?h:h*.35,sx=-uz*h,sz=ux*h;
  [[ax-ux*e+sx,az-uz*e+sz],[bx+ux*e+sx,bz+uz*e+sz],[bx+ux*e-sx,bz+uz*e-sz],[ax-ux*e-sx,az-uz*e-sz]].forEach(([x,z],k)=>{pos.set([x,y,z],(i*4+k)*3);nor[(i*4+k)*3+1]=1;});
  const v=i*4;idx.push(v,v+1,v+2,v,v+2,v+3);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setIndex(idx);g.computeBoundingSphere();return g;
}

/** A hex colour shaded by a linear factor (for palette boxes that batch into vertex colours, e.g. the rooftop turf). */
export function shadeHex(hex:string,factor:number){return '#'+new T.Color(hex).multiplyScalar(factor).getHexString();}

/** Mown ground inside the town's one shared paint (the school's rooftop; Dec 30 2026): no picture is read there and a paint of their own would be a draw more, so the
 *  bands and the soft fields of the big pitches sit in the corners (`tint`, linear, over the paint's colour: world.ts vertexTint). Only the top face: `bands` x `cols` x 2 triangles. Bands run across the length (z). */
export function mownPatch(width:number,length:number,bands:number,cols:number,tone:(x:number,z:number)=>readonly [number,number,number]){
 const pos:number[]=[],nor:number[]=[],tint:number[]=[],idx:number[]=[],b=length/bands;
 for(let i=0;i<bands;i++)for(let j=0;j<=cols;j++)for(const e of [0,1]){const x=-width/2+j/cols*width,z=-length/2+(i+e)*b,k=i%2?STRIPE_LIGHT:STRIPE_DARK,t=tone(x,z),v=pos.length/3;
  pos.push(x,0,z);nor.push(0,1,0);tint.push(k*t[0],k*t[1],k*t[2]);if(e&&j<cols)idx.push(v-1,v,v+2,v-1,v+2,v+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setIndex(idx);g.computeBoundingSphere();g.computeBoundingBox();
 return {geometry:g,tint:new Float32Array(tint)};}

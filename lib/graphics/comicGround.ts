import * as T from 'three';
import {comicOn,comicPhone} from './comicLook';

/**
 * Comic look (`?look=comic`): painted GRASS, ROADS and PAVEMENTS, island-wide, in the ground programs (owner Nov 28 2026: "what about
 * the grass, roads, buildings?"; his shots OURS-262 / 264 / 265 / 268: grass one flat heavy green with a torn blob edge, roads flat
 * grey ribbons, pavements blank; the bar is the BFCM world's ground).
 *
 * Heat rule: the ground fills most of every frame, so NOTHING here is worked out per pixel. Each surface gets one small painted tile
 * (256 x 256 RGBA8, built once on the CPU on first use) that is bound IN PLACE of the shared detail tile for that kind's program:
 * the same single texture read, and less arithmetic than the shipped detail (no rotation matrix, one scalar sum). The pattern is in
 * the picture, not in the maths. Every channel that the shader reads signed has a mean of exactly .5, so the mip chain fades the
 * paint to nothing with distance by itself (no shimmer, no visible repeat from the flying camera); the broad tone fields come from
 * the ground's existing mottle (8 to 20 m, never repeats). Tiers 3-4 and Battery saver read no tile (uGroundDetail 0): tone fields only.
 *
 * Tiles (metres per repeat in COMIC_TILE):
 *  grass   R stroke clumps (leaning dabs, light and dark, in groups)   G flat mid patches (three levels, drawn edges)
 *          B flower dots (0 / 1, read as max(b-.5,0))                    A tuft noise (breaks the lawn's edge into a ragged silhouette)
 *  road    R tone (three flat levels of a 4 m field + fine aggregate)   G hairline cracks, the seal round repair patches
 *          B repair patches (rectangles, darker new asphalt / lighter old)   A blotches (unused: kept for the low tiers' .5)
 *  paving  R per-slab tone (most near the base, a few clearly off-tone)  G slab joints (1.2 m slabs, half-bond; every 4th course an
 *          expansion joint), a few hairline cracks    B stains    A blotches
 */
export type ComicTileKind='grass'|'road'|'paving';
export const COMIC_TILE={size:256,metres:{grass:12.8,road:16,paving:9.6},slab:1.2} as const;
/** Anisotropy of the painted tiles: 1 on phones (heat: extra taps on every grazing ground pixel; could not be shown free), 4 elsewhere
 *  (the low camera sees the ground at a grazing angle, where plain trilinear filtering blurs joints and strokes). `&ganiso=N` to try. */
export function comicTileAniso(){try{const m=/[?&]ganiso=(\d+)/.exec(window.location.search);return m?+m[1]:comicPhone()?1:4;}catch{return 1;}}
/** Mip bias of the painted tile's read (free: an argument of the same read), only where there is no anisotropic filtering (phones):
 *  the play camera looks down at ~32 degrees, so plain trilinear filtering picks a mip about one level too soft for joints and strokes. */
export const comicTileBias=()=>comicTileAniso()>1?0:-.5;
/** Which painted tile a ground kind reads under the comic look (the sand kinds keep the shared detail tile: its ripples). */
export const COMIC_TILE_OF:Partial<Record<string,ComicTileKind>>={grass:'grass',trail:'grass',pitch:'grass',asphalt:'road',path:'paving'};
/** Multipliers on the surface's own colour (linear). Grass: sunlit field, cool shade field, strokes, mid patches, flowers; `lip` =
 *  the thin darker line on the grass side of an edge, `sharp` = how much crisper the comic edge is than the shipped soft band. */
export const COMIC_GRASS={hi:[.2,.17,.02],lo:[.2,.15,.06],stroke:[.22,.25,.13],patch:.42,flower:[2.6,1.9,1.5],cut:8,noise:1.4,lip:.2,sharp:3} as const;
/** The grass pitches (`pitch` kind, Dec 30 2026, owner: "the fields need some type of light texture. it feels flat"): short mown grass, finer and calmer than the lawn.
 *  tone: soft light and dark fields a few metres wide; stroke: the blades (the lawn's own tile at half its size, without its flat patches); wear: the trodden goal mouths in two
 *  tones (aWear, a corner's own number), their edge broken by the tile's tufts. Multipliers on the pitch's own green (linear). */
export const COMIC_PITCH={field:1.7,tone:[.14,.115,.045],stroke:[.25,.26,.18],wear:[1.3,.12,-.2],wearNoise:1.6,wearCut:[.1,.45],wearSharp:6} as const;
/** Road and paving: one scalar sum, weights for (R tone, G lines, B patches / stains). `roadField`: the road's broad light / dark
 *  fields (one warped sine, a third of the mottle's cost, cut into flat patches with drawn edges; they do not mip away, so the road is not one grey from the low camera). */
export const COMIC_FLAT={road:[.24,.4,.22],paving:[.12,.4,.16],roadField:.075} as const;
/** Park trails: lighter worn centre (from ~0.3 m inside the edge), faint dirt strokes. */
export const COMIC_TRAIL={worn:.06,stroke:.05,sharp:6,from:.3,noise:.7} as const;

/** `&gpaint=0`: the comic ground as it was before the painted tiles (same page otherwise), for before / after shots and paired timings. */
const PAINT=(()=>{try{return !/[?&]gpaint=0(&|$)/.test(window.location.search);}catch{return true;}})();
export const comicTileOf=(kind:string)=>PAINT?COMIC_TILE_OF[kind]:undefined;
const f=(v:number)=>{const s=v.toFixed(4).replace(/0+$/,'');return s.endsWith('.')?s+'0':s;},v3=(a:readonly number[])=>`vec3(${a.map(f).join(',')})`;
/** `?pitch=0`: the pitches as they were (two plain greens, square steps in the goal mouths), for before / after from one build. */
const TURF_ON=(()=>{try{return !/[?&]pitch=0(&|$)/.test(window.location.search);}catch{return true;}})();
export const pitchTurf=()=>TURF_ON&&comicOn();
/** UV of the painted tile for a kind (replaces the shared tile's rotated, mottle-warped UV: fewer operations). */
export function comicTileUv(kind:string){const t=comicTileOf(kind);if(!t)return null;const s=(1/COMIC_TILE.metres[t]).toFixed(5);return `vGT.xz*${s}`;}
/** Grass tone (needs `n`, `gt`): defines `vec3 cg`, the lawn's painted multiplier. Shared by the lawn and the trail's verge (same tile, same UV: the verge continues the lawn exactly). */
export function comicGrassToneGlsl(){const G=COMIC_GRASS;return `float ca=gt.a*${f(G.noise)},hi=clamp(n*${f(G.cut)}+ca-2.,0.,1.),lo=clamp(ca-n*${f(G.cut)}-1.9,0.,1.),gs=gt.r-.5;
vec3 cg=1.+${v3(G.hi)}*hi-${v3(G.lo)}*lo+${v3(G.stroke)}*gs+${v3(G.flower)}*(max(gt.b-.5,0.)*hi);`;}
/** The soft fields of the turf at a place (world x, z), for ground that carries them in its corners (pitchStripes.ts mownPatch); `gain`: a little more, as there are no blades to help. */
export const turfTone=(x:number,z:number,mottle:(x:number,z:number)=>number,gain=1.5):[number,number,number]=>{const n=mottle(x*COMIC_PITCH.field,z*COMIC_PITCH.field)*gain,[r,g,b]=COMIC_PITCH.tone;return [1+r*n,1+g*n,1+b*n];};
/** The mown turf (vTurf: where it reads the tile, then world x/z): after the vertex colours, which carry the mowing stripes. Tiers 3-4: no tile, the soft fields and a plain soft wear only. `read`: the ground programs' one tile read (groundTint.ts tileRead). */
export function comicPitchGlsl(read:(uv:string)=>string){const P=COMIC_PITCH;return `{vec4 gt=vec4(.5);${read('vTurf.xy,'+f(comicTileBias()))}}
float n=groundMottle(vTurf.zw*${f(P.field)}),gs=gt.r-${f(COMIC_GRASS.patch)}*gt.g-${f(.5-COMIC_GRASS.patch/2)};
if(vWear>0.){vec2 wt=clamp((vWear*(gt.a*${f(P.wearNoise)}+${f(1-P.wearNoise/2)})-vec2(${P.wearCut.map(f).join(',')}))*${f(P.wearSharp)},0.,1.);diffuseColor.rgb*=1.+${v3(P.wear)}*(wt.x*.45+wt.y*.55);}
diffuseColor.rgb*=1.+${v3(P.tone)}*n+${v3(P.stroke)}*gs;}`;}
/** Road / paving: the whole comic treatment is this one line. */
export function comicFlatGlsl(kind:'road'|'paving',amp:number){const [a,b,c]=COMIC_FLAT[kind];return `diffuseColor.rgb*=(1.+${kind==='road'?`${f(COMIC_FLAT.roadField)}*clamp(sin(vGT.x*.19+vGT.z*.07+sin(vGT.z*.13)*2.2)*6.,-1.,1.)`:`${f(amp)}*n`})*(1.+dot(gt.rgb-.5,${v3([a,b,c])}));`;}

// ---- The tiles ----------------------------------------------------------------------------------------------------------------------
function rng(seed:number){let s=seed|0;return ()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
/** Tileable value noise, period `n` texels, `cell` texels per lattice step. */
function tileNoise(n:number,cell:number,seed:number){const g=n/cell,r=rng(seed),lat=new Float32Array(g*g),out=new Float32Array(n*n);for(let i=0;i<lat.length;i++)lat[i]=r();
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const fx=x/cell,fy=y/cell,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty),jx=(ix+1)%g,jy=(iy+1)%g;
  out[y*n+x]=(lat[iy*g+ix]*(1-sx)+lat[iy*g+jx]*sx)*(1-sy)+(lat[jy*g+ix]*(1-sx)+lat[jy*g+jx]*sx)*sy;}
 return out;}
/** Paint a capsule (a to b, half width hw texels) toward `value` with `strength`, wrapping at the tile's edges. */
function dab(ch:Float32Array,n:number,ax:number,ay:number,bx:number,by:number,hw:number,value:number,strength:number){
 const x0=Math.floor(Math.min(ax,bx)-hw-1),x1=Math.ceil(Math.max(ax,bx)+hw+1),y0=Math.floor(Math.min(ay,by)-hw-1),y1=Math.ceil(Math.max(ay,by)+hw+1),dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy||1;
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const t=Math.min(1,Math.max(0,((x-ax)*dx+(y-ay)*dy)/l2)),d=Math.hypot(x-ax-dx*t,y-ay-dy*t),c=Math.min(1,Math.max(0,hw+.5-d))*strength;if(c<=0)continue;
  const i=((y%n+n)%n)*n+(x%n+n)%n;ch[i]+=(value-ch[i])*c;}}
/** Shift a channel to a mean of exactly .5 (after clamping), so (value - .5) averages to zero down the mip chain. */
function centre(ch:Float32Array){let shift=0;for(let pass=0;pass<4;pass++){let m=0;for(let i=0;i<ch.length;i++)m+=Math.min(1,Math.max(0,ch[i]+shift));shift+=.5-m/ch.length;}for(let i=0;i<ch.length;i++)ch[i]=Math.min(1,Math.max(0,ch[i]+shift));}
const cut3=(v:number,lo:number,hi:number,soft:number)=>.5*Math.min(1,Math.max(0,(v-lo)/soft+.5))+.5*Math.min(1,Math.max(0,(v-hi)/soft+.5));

function grassTile(n:number){const R=new Float32Array(n*n).fill(.5),G=new Float32Array(n*n),B=new Float32Array(n*n),A=new Float32Array(n*n),r=rng(4107);
 // stroke clumps: groups of leaning dabs (blades painted with one brush), each group light or dark
 for(let k=0;k<120;k++){const cx=r()*n,cy=r()*n,light=r()<.45,count=4+Math.floor(r()*6),lean=1.25+(r()-.5)*.5,spread=7+r()*12;
  for(let j=0;j<count;j++){const x=cx+(r()-.5)*2*spread,y=cy+(r()-.5)*spread,a=lean+(r()-.5)*.5,len=12+r()*16,hw=1.1+r()*1.1;dab(R,n,x,y,x+Math.cos(a)*len,y-Math.sin(a)*len,hw,light?1:0,.85);}}
 const p1=tileNoise(n,32,91),p2=tileNoise(n,16,57),t1=tileNoise(n,4,13),t2=tileNoise(n,16,29),t3=tileNoise(n,2,71);
 for(let i=0;i<n*n;i++){G[i]=cut3(p1[i]*.65+p2[i]*.35,.42,.58,.02);A[i]=Math.min(1,Math.max(0,.5+((t1[i]*.45+t2[i]*.4+t3[i]*.15)-.5)*2.2));}
 // flowers: small groups of dots (10 cm), only ever shown on the sunlit fields
 for(let k=0;k<22;k++){const cx=r()*n,cy=r()*n,count=3+Math.floor(r()*5);for(let j=0;j<count;j++){const x=cx+(r()-.5)*26,y=cy+(r()-.5)*26;dab(B,n,x,y,x,y,1.,1,1);}}
 for(let i=0;i<n*n;i++)R[i]+=(G[i]-.5)*COMIC_GRASS.patch;
 centre(R);centre(G);centre(A);return [R,G,B,A];}

function roadTile(n:number){const R=new Float32Array(n*n),G=new Float32Array(n*n).fill(1),B=new Float32Array(n*n).fill(.5),r=rng(8821);
 const q1=tileNoise(n,64,5),q2=tileNoise(n,32,17),ag=tileNoise(n,2,41),bl=tileNoise(n,16,63);
 for(let i=0;i<n*n;i++)R[i]=.5+(cut3(q1[i]*.6+q2[i]*.4,.44,.56,.015)-.5)*.6+(ag[i]-.5)*.5;
 // repair patches: rectangles with a tar seal round them
 for(const [dark,w,h] of [[1,34,20],[0,18,26],[1,14,40]] as const){const x=Math.floor(r()*n),y=Math.floor(r()*n);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)B[((y+j)%n)*n+(x+i)%n]=dark?.12:.86;
  for(const [ax,ay,bx,by] of [[x,y,x+w,y],[x+w,y,x+w,y+h],[x+w,y+h,x,y+h],[x,y+h,x,y]])dab(G,n,ax,ay,bx,by,.25,.25,1);}
 // hairline cracks: wandering walks, some with a branch
 for(let k=0;k<7;k++){let x=r()*n,y=r()*n,a=r()*6.283;const len=28+r()*60;for(let s=0;s<len;s++){const nx=x+Math.cos(a),ny=y+Math.sin(a);dab(G,n,x,y,nx,ny,.4,0,.95);x=nx;y=ny;a+=(r()-.5)*.9;
   if(r()<.03){let bx=x,by=y,ba=a+(r()<.5?1:-1)*(.6+r()*.6);for(let t=0;t<14;t++){const cx=bx+Math.cos(ba),cy=by+Math.sin(ba);dab(G,n,bx,by,cx,cy,.25,.1,.9);bx=cx;by=cy;ba+=(r()-.5)*.8;}}}}
 centre(R);centre(G);centre(B);return [R,G,B,bl];}

function pavingTile(n:number){const R=new Float32Array(n*n),G=new Float32Array(n*n).fill(1),B=new Float32Array(n*n).fill(1),r=rng(3319),s=Math.round(n*COMIC_TILE.slab/COMIC_TILE.metres.paving),per=n/s;
 const tone=new Float32Array(per*per);for(let i=0;i<tone.length;i++){const u=r();tone[i]=u<.08?-.9:u<.15?.85:(r()-.5)*.5;}
 const gr=tileNoise(n,8,7),bl=tileNoise(n,16,33);
 for(let y=0;y<n;y++){const row=Math.floor(y/s),fy=y-row*s,off=(row%2)*(s/2),jw=row%4===0?2.1:1.15;
  for(let x=0;x<n;x++){const xx=(x+off)%n,col=Math.floor(xx/s),fx=xx-col*s,i=y*n+x;
   R[i]=.5+tone[row*per+col]*.5+(gr[i]-.5)*.2;G[i]=1-Math.max(Math.min(1,Math.max(0,1.15-fx)),Math.min(1,Math.max(0,jw-fy)));}}
 for(let k=0;k<4;k++){let x=r()*n,y=r()*n,a=r()*6.283;for(let t=0;t<22;t++){const nx=x+Math.cos(a),ny=y+Math.sin(a);dab(G,n,x,y,nx,ny,.1,.2,.8);x=nx;y=ny;a+=(r()-.5)*.8;}}
 for(let k=0;k<10;k++){const x=r()*n,y=r()*n,rad=1.5+r()*4;dab(B,n,x,y,x+(r()-.5)*4,y+(r()-.5)*4,rad,.1,.7);}
 centre(R);centre(G);centre(B);return [R,G,B,bl];}

/** RGBA8 data of a painted tile (deterministic). */
export function comicTileData(kind:ComicTileKind){const n=COMIC_TILE.size,ch=kind==='grass'?grassTile(n):kind==='road'?roadTile(n):pavingTile(n),data=new Uint8Array(n*n*4);
 for(let k=0;k<4;k++){const c=ch[k];for(let i=0;i<n*n;i++)data[i*4+k]=Math.round(Math.min(1,Math.max(0,c[i]))*255);}return data;}
const tiles=new Map<ComicTileKind,{value:T.Texture}>();
/** The uniform holding a kind's painted tile under the comic look, else null (the caller binds the shared detail tile). One texture
 *  per tile kind for the whole island, created on first use, mipmapped; lives as long as the page. */
export function comicGroundTile(kind:string):{value:T.Texture}|null{const k=comicTileOf(kind);if(!k||!comicOn())return null;let u=tiles.get(k);
 if(!u){const t=new T.DataTexture(comicTileData(k),COMIC_TILE.size,COMIC_TILE.size,T.RGBAFormat);t.name='comic-ground-'+k;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=comicTileAniso();t.needsUpdate=true;u={value:t};tiles.set(k,u);}
 return u;}

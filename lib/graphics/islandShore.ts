import * as T from 'three';import {isUploaded} from './geometryCopies';
import {releaseAfterUpload} from './releaseAfterUpload';
import {SHORE_FOAM_GLSL,SHORE_FOAM_UNIFORMS} from './shoreFoamFx';
import {WATER_UNIFORMS,CLEAR_WIN_GLSL,CLEAR_WIN_UNIFORMS,SEA_STATE,SHORE_GLSL,SEA_GLSL,SHORE_PULL_GLSL,SHORE_LAND_LIFT,SHORE_VIS_LIFT,SHORE_VIS_SLOPE,SHORE_HIGH,setIsleField,shoreDrape,shoreRoughRows} from './waterSurface';
import {onFixedLand} from '../town/landmass';
import {deckContains} from '../town/landableDecks';
import {comicOn,comicKeepTargetAlpha} from './comicLook';
import {TRACK,TrackKind} from '../town/trainTrack';
import {trainLayout,trestleDecks} from '../town/trainLayout';
import {townShore,townBakeCheck,townCheck,townShoreReady,shoreFieldFile} from '../town/townBake';
import {lagOn} from '../lagSwitches';
import {beacon} from '../loadBeacon';
import {ISLAND_SEA_UNIFORMS,ISLAND_SEA_VERT,islandSeaFoam,islandSeaOn,islandSeaStrip,seaBlue,seaClear} from './islandSea';
import {decodeShoreSteps,shoreFieldSum,type ShoreFileParts} from './shoreFieldCodec';

// Self-contained (the fishing shoreline in lib/town/fishing/shoreWater.ts has its own copies and its own owner).
const WATER_Y=-.42,STRIP_Y=-.403;
/** Only the static ground: opaque island chunks and the island base meshes. */
const GROUND=new Set(['curved-island-foundation','interior-island-grass','continuous-sandy-shore']);
// 'interior-island-grass-tiles' = the lawn as a Group of tile meshes under the comic look (lib/town/fields.ts, comicTrim2('tiles')).
const isGround=(o:T.Object3D)=>o.name==='interior-island-grass-tiles'||(o instanceof T.Mesh)&&(GROUND.has(o.name)||o.name.startsWith('island-chunk-')&&!(Array.isArray(o.material)?o.material.some(m=>m.transparent):o.material.transparent));
/** Ground this far over the water (m) or higher is "overhead" for the bake (see OVERHEAD in sampleIslandHeights). */
const OVERHEAD=3;
/** R/G: height over the water (−0.5 … 1.5 m, 16 bits); B: 1 where the surface is OVERHEAD or higher; A: 1 = something drawn. */
function heightMaterial(){
 return new T.ShaderMaterial({uniforms:{uWater:{value:WATER_Y}},
  vertexShader:'varying float vY;void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\nvec4 w=modelMatrix*p;vY=w.y;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:`uniform float uWater;varying float vY;void main(){float v=clamp((vY-uWater+.5)/2.,0.,1.)*255.;gl_FragColor=vec4(floor(v)/255.,fract(v),vY-uWater>${OVERHEAD.toFixed(1)}?1.:0.,1.);}`,side:T.DoubleSide});
}
/** Smooth value noise on an n×n grid (lattice every `cell` texels). */
function valueNoise(n:number,cell:number,seed:number){
 const g=Math.ceil(n/cell)+2,lattice=new Float32Array(g*g);let s=seed;for(let i=0;i<lattice.length;i++){s=(s*16807)%2147483647;lattice[i]=s/2147483647;}
 const out=new Float32Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const fx=x/cell,fy=y/cell,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty);
  const a=lattice[iy*g+ix],b=lattice[iy*g+ix+1],c=lattice[(iy+1)*g+ix],d=lattice[(iy+1)*g+ix+1];out[y*n+x]=(a*(1-sx)+b*sx)*(1-sy)+(c*(1-sx)+d*sx)*sy;}
 return out;
}
/**
 * Tileable 64² foam noise, four different noises in one RGBA8 texture (16 KB, RepeatWrapping, mipmapped), all read in ONE fetch:
 * R big lace patches (8-texel cells: where the foam edge breaks up), G the original lace (8 + 3 texel mix, unchanged look),
 * B bubbles (2-texel blobs, sharpened: pops in the high-water mark, holes in the trailing foam), A medium cells (sparkle mask).
 * Oct 26 2026: was the G mix copied into all four channels (three wasted).
 */
export function laceNoise(){
 const n=64,a=valueNoise(n,8,3),b=valueNoise(n,3,5),c=valueNoise(n,2,9),m=valueNoise(n,4,13),data=new Uint8Array(n*n*4);
 const tile=(f:Float32Array,x:number,y:number)=>{const wx=Math.sin(Math.PI*x/n)**2,wy=Math.sin(Math.PI*y/n)**2,h=n/2;
  return (f[y*n+x]*wx+f[y*n+(x+h)%n]*(1-wx))*wy+(f[((y+h)%n)*n+x]*wx+f[((y+h)%n)*n+(x+h)%n]*(1-wx))*(1-wy);};
 const byte=(v:number)=>Math.round(Math.min(1,Math.max(0,v))*255),sharp=(v:number,lo:number,hi:number)=>{const t=Math.min(1,Math.max(0,(v-lo)/(hi-lo)));return t*t*(3-2*t);};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,ta=tile(a,x,y);
  data[i]=byte((ta-.5)*1.8+.5);data[i+1]=byte((ta*.65+tile(b,x,y)*.35-.2)*1.6);data[i+2]=byte(sharp(tile(c,x,y),.35,.75));data[i+3]=byte((tile(m,x,y)-.5)*1.8+.5);}
 const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;t.name='island-shore-lace';
 return t;
}
/** View depth (m) over which the strip stops reading the lace noise (it mips to flat grey that far out anyway): full detail nearer
 *  than `near`, a blend to the flat value, no texture fetch at all past `far` (map view, flight, the far side of a bay). */
/** The strip's cover over the sand skirt: from `from` m (true shore distance, up the skirt) to `alpha` at the true waterline. */
export const STRIP_JOIN={from:-1.7,alpha:.96} as const;
/** Radius (m) the drawn waterline's inside corners are rounded to (buildIslandField). */
export const SHORE_ROUND=3;
export const STRIP_FAR={near:45,far:65} as const;

/**
 * Island-wide moving shoreline ("tier B", Oct 12 2026; docs/performance-guide.md "Island-wide moving water").
 *
 * Baked ONCE when Town first mounts the world (no per-frame CPU, no render targets after the bake):
 * 1. One top-down render (1 m texels, 1036×626, opaque island ground only, no shadows) reads the real waterline everywhere: the main
 *    island's beaches and seawall, Coral Cay's sloping skirt, the causeway and sandbars, the East Pier's rock armour and boulders,
 *    the ferry dock. (There are no ponds or rivers.) Exact Euclidean distance transforms give a signed distance-to-shore (m).
 * 2. A 2 m half-float RGBA texture (518×313, ~1.3 MB): R signed distance (+ sea, − land), G/B static noise, A "beach" (1) or hard edge
 *    (0: seawalls, pier kerbs, the dock), shared with the ocean shader (waterSurface.ts: depth gradient, drifting ripple lines,
 *    whitecaps, desktop sparkles).
 * 3. One strip mesh along every shore (−3.5 … +3 m, 1 m grid, split into 128 m tiles so each is frustum-culled), drawing the swash:
 *    a foam edge lapping up the sand and sliding back on the swell's 5.6 s cycle (each wave a different height), the wet sand it
 *    leaves, white water where the swell breaks and clear shallows with the sand showing through. Scaled for the island camera
 *    (~40 m away): a wider foam line and a longer run-up than the fishing strip, no caustics. Inside a fishing box it fades out and
 *    the fishing strip (lib/town/fishing/shoreWater.ts) takes over.
 * Detail 0 (reduced motion, governor "slow", heat tiers 3–4): no lace read, a soft static foam line and a damp band.
 */
// Oct 12 2026: the whole playable rectangle (x −152…864, z −318…300) plus a rim, so Summit Isle, its sandbar and every corner of
// the map's sea are covered (was x −132…752, z −296…256: +31% texels).
// Nov 12 2026 (West Stadium): the west coast moved to x ≈ -332, so the rectangle starts at x -422 (FLIGHT_BOUNDS -416 plus the rim).
/* stadium-ground (Dec 12 2026, owner over the new west shore: "the ocean near the shore doesn't look right, no waves and foam"): with
 * lag_stadium2 the coast moves out to x ~ -421..-440 (stadium2Land.ts S2_COAST_WEST), ON or past this frame's west edge (-422), so the
 * field had no sea texels there: no swash strip, no foam, no shallows gradient (the ocean shader clamps to the edge texel). Switch on, the
 * frame starts 60 m further west (x -482, the same east edge: +60 texel columns, +4.6 %; the texture's size is a uniform: same program).
 * Switch off: today's frame (the default bake's shore planes are unchanged). */
const S2_SHORE=!!(globalThis as {__fiStadium2Land?:unknown}).__fiStadium2Land,S2_WEST=S2_SHORE?60:0;
/* polish2-P3 (VERIFY #6: the new west coast's foam faint at play distance): switch on only, the foam band twice as wide and bolder WEST of
 * x -395 (the new coast; the same program: two lines spliced into its source with the switch on, NOTHING with it off, so the switch-off
 * source and the default bake stay byte-identical) */
const S2_FOAM=S2_SHORE?{wide:'float s2W=1.-smoothstep(-395.,-380.,vWaterXZ.x);fw*=1.+s2W;',bold:' foam=min(1.,foam*(1.+.7*s2W)+.12*s2W*edge*bandA);\n'}:{wide:'',bold:''};
const MIN_X=-422-S2_WEST,MIN_Z=-322,SIZE_X=1302+S2_WEST,SIZE_Z=626,STEP=2,TILE=128,BAND_IN=-2.4,BAND_OUT=2.6;
const NX=SIZE_X,NZ=SIZE_Z,TX=SIZE_X/STEP,TZ=SIZE_Z/STEP;
/** town-bake (scripts/bake-town.cjs): the raster's frame and what counts as ground, for the build-time CPU raster. */
export const SHORE_RASTER={MIN_X,MIN_Z,NX,NZ,WATER_Y,OVERHEAD,isGround:(o:T.Object3D)=>isGround(o)};

/**
 * Height above the water (m, −0.5 … 1.5) on the 1 m grid, row k at z = MIN_Z + k + .5, from a top-down render of the ground.
 *
 * Thin things high overhead are not ground (Oct 14 2026, user: "not sure what this is to the left of the sand bar, remove this").
 * The zipline cable is baked into the static island chunks, so the top-down render read it, 16–24 m over the sandbar channel, as
 * a dotted line of tall land in the sea: each dot got its own foam ring (octagons: a 1 m cell's distance field), a pale shallow
 * patch round it from the ocean's depth gradient, and where it crosses Summit Isle's north beach the wet skirt under it turned to
 * dry sand, a hard-edged wedge poking into the water. So where the top-down height is OVERHEAD or more but only as a thin line
 * (gone after a 3×3 opening: a cable, a pole, a frond, never a building or the mountain), the cell takes the mean of the lower
 * ground round it (open sea counting as −0.5): open water under the cable, the beach under it where it crosses the sand, and
 * the slope unchanged at a ragged cell of the mountain's 3 m contour (its lower neighbours read 1.5 like it did).
 */
/** town-bake (pb_town): the readback bytes from the bake's 4 planes (R, G, B, A; scripts/bake-town.cjs shoreRaster). */
function bakedPixels(planes:Uint8Array){const n=NX*NZ,px=new Uint8Array(n*4);for(let i=0;i<n;i++){px[i*4]=planes[i];px[i*4+1]=planes[n+i];px[i*4+2]=planes[2*n+i];px[i*4+3]=planes[3*n+i];}return px;}
function sampleIslandHeights(renderer:T.WebGLRenderer,scene:T.Scene){
 const planes=townShore(NX,NZ),check=townBakeCheck();
 if(planes&&!check)return liftFrom(bakedPixels(planes));
 return liftFrom(islandPixels(renderer,scene,planes,check));
}
/** The top-down render's readback (RGBA8, GL row order); with `check` (pb_town=check) also compared with the baked planes. */
function islandPixels(renderer:T.WebGLRenderer,scene:T.Scene,planes:Uint8Array|null=null,check=false):Uint8Array{
 const target=new T.WebGLRenderTarget(NX,NZ,{depthBuffer:true}),camera=new T.OrthographicCamera(-SIZE_X/2,SIZE_X/2,SIZE_Z/2,-SIZE_Z/2,1,300);
 const cx=MIN_X+SIZE_X/2,cz=MIN_Z+SIZE_Z/2;camera.position.set(cx,200,cz);camera.up.set(0,0,-1);camera.lookAt(cx,0,cz);camera.updateMatrixWorld();
 const material=heightMaterial(),hidden:T.Object3D[]=[],shown:T.Object3D[]=[];
 // Every ground chunk counts (the cay gate or focus mode may have hidden some); everything else is hidden for the one render.
 for(const o of scene.children){const ground=isGround(o);if(ground&&!o.visible){o.visible=true;shown.push(o);}else if(!ground&&o.visible){o.visible=false;hidden.push(o);}}
 const prev={target:renderer.getRenderTarget(),override:scene.overrideMaterial,auto:renderer.shadowMap.autoUpdate,needs:renderer.shadowMap.needsUpdate,clear:renderer.getClearColor(new T.Color()),alpha:renderer.getClearAlpha(),bg:scene.background};
 const pixels=new Uint8Array(NX*NZ*4);
 try{
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;scene.overrideMaterial=material;scene.background=null;
  renderer.setRenderTarget(target);renderer.setClearColor(0x000000,0);renderer.clear();renderer.render(scene,camera);
  renderer.readRenderTargetPixels(target,0,0,NX,NZ,pixels);
  if(planes&&check){const b=bakedPixels(planes);let diff=0,maxLift=0,sumLift=0,flags=0;for(let i=0;i<NX*NZ;i++){const p=i*4,la=(pixels[p]+pixels[p+1]/255)/255*2,lb=(b[p]+b[p+1]/255)/255*2,e=Math.abs(la-lb);if(e>0)diff++;if(e>maxLift)maxLift=e;sumLift+=e;if((pixels[p+2]>127)!==(b[p+2]>127)||(pixels[p+3]>127)!==(b[p+3]>127))flags++;}
   townCheck('shore',0,0,`px ${diff} max ${maxLift.toFixed(3)} mean ${(sumLift/(NX*NZ)).toFixed(5)} flags ${flags}`);try{(window as unknown as {__townShorePx?:Uint8Array}).__townShorePx=pixels;}catch{/* verifier read-out */}}
 }finally{
  renderer.setRenderTarget(prev.target);scene.overrideMaterial=prev.override;scene.background=prev.bg;renderer.setClearColor(prev.clear,prev.alpha);
  renderer.shadowMap.autoUpdate=prev.auto;renderer.shadowMap.needsUpdate=prev.needs;for(const o of hidden)o.visible=true;for(const o of shown)o.visible=false;target.dispose();material.dispose();
 }
 return pixels;
}
/** The readback bytes (RGBA8, GL row order) -> height above the water on the 1 m grid (+ the overhead / train-line clean-ups). */
function liftFrom(pixels:Uint8Array){
 // Pixel row j (from the bottom) looks at z = maxZ − (j + .5) (camera up is −Z): flip into z-ascending rows.
 const lift=new Float32Array(NX*NZ),high=new Uint8Array(NX*NZ),drawn=new Uint8Array(NX*NZ);
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const p=(j*NX+i)*4,k=(NZ-1-j)*NX+i;lift[k]=(pixels[p]+pixels[p+1]/255)/255*2-.5;high[k]=pixels[p+2]>127?1:0;drawn[k]=pixels[p+3]>127?1:0;}
 dropOverheadLines(lift,high,drawn,NX,NZ);
 clearTrainLine(lift);
 return lift;
}
/**
 * The Island Line over the sea is not shore (Nov 24 2026, owner shot 36: square foam / shallow patches round a bridge head). The
 * trestle deck, its pier caps and the abutments are merged into the island chunks, so the top-down bake read the deck (~1.5 m over
 * the water) as a 3–4 m wide strip of land: a ribbon of 1 m foam squares along every trestle and blocky ones round each abutment.
 * Every water cell (landmass onLand false) under the line's sea rows and bridge heads goes back to open sea, then each pier
 * column's cell is a small island again: a soft foam ring at every pier foot instead of a stripe. Land cells are untouched.
 */
/** The land the train-line clean-up keeps (lag_shore, Dec 3 2026): fixed ground and fixed decks, plus the trestle decks Town registers at
 *  mount (taken from the layout itself, so the answer is the same whether the field is made at the bake, ahead of it or by the island
 *  bake). It was onLand: a moored deep-sea boat built near the camera at that moment counted as land, so the field differed run to run. */
function shoreLandTest(){let T0:ReturnType<typeof trestleDecks>=[];try{T0=trestleDecks();}catch{T0=[];}return (x:number,z:number)=>onFixedLand(x,z)||T0.some(d=>deckContains(d,x,z));}
function clearTrainLine(lift:Float32Array){
 let L:ReturnType<typeof trainLayout>;try{L=trainLayout();}catch{return;}const onLand=shoreLandTest();
 const K=L.profile.kind,n=TRACK.n,cell=(x:number,z:number)=>{const i=Math.floor(x-MIN_X),k=Math.floor(z-MIN_Z);return i>=0&&k>=0&&i<NX&&k<NZ?k*NX+i:-1;};
 for(let i=0;i<n;i++){const j=(i+1)%n,sea=K[i]===TrackKind.Sea||K[j]===TrackKind.Sea;if(!sea)continue;
  for(let f=0;f<1;f+=.25){const x=TRACK.x[i]+(TRACK.x[j]-TRACK.x[i])*f,z=TRACK.z[i]+(TRACK.z[j]-TRACK.z[i])*f,tx=TRACK.tx[i],tz=TRACK.tz[i];
   for(let v=-3.2;v<=3.2;v+=.5){const px=x+tz*v,pz=z-tx*v;if(onLand(px,pz))continue;const c=cell(px,pz);if(c>=0)lift[c]=-.5;}}}
 for(let k=0;k<L.columns.length;k+=2){const c=cell(L.columns[k],L.columns[k+1]);if(c>=0&&!onLand(L.columns[k],L.columns[k+1]))lift[c]=Math.max(lift[c],.05);}
}
/**
 * Thin overhead lines out of a w×h height grid (in place): `high` cells (OVERHEAD or more over the water) not covered by any 3×3
 * block of high cells take the mean of their lower 8-neighbours (undrawn ones, open sea, count as −0.5). Exported for the tests.
 */
export function dropOverheadLines(lift:Float32Array,high:Uint8Array,drawn:Uint8Array,w:number,h:number){
 const core=new Uint8Array(w*h),top=lift.slice();
 overheadCore(high,core,w,h,0,h);overheadApply(lift,high,drawn,core,top,w,h,0,h);
 return lift;
}
/** dropOverheadLines in row ranges (lag_shore: the sliced bake): the 3×3 cores of rows [z0,z1), then the clean-up of rows [z0,z1). */
function overheadCore(high:Uint8Array,core:Uint8Array,w:number,h:number,z0:number,z1:number){
 for(let z=Math.max(1,z0);z<Math.min(h-1,z1);z++)for(let x=1;x<w-1;x++){let all=1;for(let dz=-1;dz<=1&&all;dz++)for(let dx=-1;dx<=1;dx++)if(!high[(z+dz)*w+x+dx]){all=0;break;}core[z*w+x]=all;}
}
function overheadApply(lift:Float32Array,high:Uint8Array,drawn:Uint8Array,core:Uint8Array,top:Float32Array,w:number,h:number,z0:number,z1:number){
 for(let z=z0;z<z1;z++)for(let x=0;x<w;x++){const k=z*w+x;if(!high[k])continue;
  let kept=false;for(let dz=-1;dz<=1&&!kept;dz++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,zz=z+dz;if(xx>=0&&zz>=0&&xx<w&&zz<h&&core[zz*w+xx]){kept=true;break;}}
  if(kept)continue;
  let sum=0,n=0;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,zz=z+dz;if(xx<0||zz<0||xx>=w||zz>=h)continue;const i=zz*w+xx;if(high[i])continue;sum+=drawn[i]?top[i]:-.5;n++;}
  lift[k]=n?sum/n:-.5;}
}
/**
 * lag_shore (Dec 3 2026, _recovery-nov20/SHORE-PREBAKE-DEC3.md): the CPU field is a list of steps. A step runs once and may return a
 * ranged job (`n` units; `run(a,b)` does units [a,b): rows, columns, tiles), so the same arithmetic runs either in one go
 * (runShoreSync: `&lag_shore=0`, today's single task) or sliced into short tasks (runShoreSliced). Same values either way.
 */
export type ShoreJob={n:number;run:(a:number,b:number)=>void};
export type ShoreStep=()=>ShoreJob|void;
const job=(n:number,run:(a:number,b:number)=>void):ShoreJob=>({n,run});
export function runShoreSync(steps:readonly ShoreStep[]){for(const s of steps){const j=s();if(j&&j.n>0)j.run(0,j.n);}}
/** Runs `steps` in tasks of about `budget` ms (`next` schedules the following task). Returns a cancel function. */
export function runShoreSliced(steps:readonly ShoreStep[],o:{budget:number;next:(fn:()=>void)=>void;done:(s:{tasks:number;maxMs:number;workMs:number})=>void;fail?:(e:unknown)=>void}){
 let si=0,cur:ShoreJob|null=null,at=0,tasks=0,maxMs=0,workMs=0,stop=false;
 const tick=()=>{if(stop)return;const t0=performance.now();tasks++;
  try{
   for(;;){
    if(!cur){if(si>=steps.length){const ms=performance.now()-t0;maxMs=Math.max(maxMs,ms);workMs+=ms;o.done({tasks,maxMs:Math.round(maxMs*10)/10,workMs:Math.round(workMs)});return;}
     const j=steps[si++]();if(j&&j.n>0){cur=j;at=0;}}
    // one unit (a row, a column, a tile) at a time with the clock read after each: the rows' cost is very uneven (open sea vs coast)
    else{cur.run(at,at+1);at++;if(at>=cur.n)cur=null;}
    if(performance.now()-t0>=o.budget)break;
   }
  }catch(e){stop=true;o.fail?.(e);return;}
  const ms=performance.now()-t0;maxMs=Math.max(maxMs,ms);workMs+=ms;o.next(tick);};
 o.next(tick);
 return ()=>{stop=true;};
}
/** Felzenszwalb–Huttenlocher 1D squared distance transform over `n` samples. */
function edt1(f:Float64Array,n:number,d:Float64Array,v:Int32Array,z:Float64Array){
 let k=0;v[0]=0;z[0]=-Infinity;z[1]=Infinity;
 for(let q=1;q<n;q++){let s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k]);while(s<=z[k]){k--;s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*q-2*v[k]);}k++;v[k]=q;z[k]=s;z[k+1]=Infinity;}
 k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;d[q]=(q-v[k])*(q-v[k])+f[v[k]];}
}
/** Euclidean distance (texels) to the nearest feature texel on a w×h grid (steps: init rows, columns, rows). */
function distanceSteps(feature:()=>Uint8Array,w:number,h:number,set:(out:Float32Array)=>void):ShoreStep[]{
 const INF=1e12,m=Math.max(w,h);let out:Float32Array,fe:Uint8Array|null=null,f:Float64Array,d:Float64Array,v:Int32Array,z:Float64Array;
 return [
  ()=>{const F=fe=feature();out=new Float32Array(w*h);f=new Float64Array(m);d=new Float64Array(m);v=new Int32Array(m);z=new Float64Array(m+1);return job(h,(a,b)=>{for(let i=a*w;i<b*w;i++)out[i]=F[i]?0:INF;});},
  ()=>job(w,(a,b)=>{for(let x=a;x<b;x++){for(let y=0;y<h;y++)f[y]=out[y*w+x];edt1(f,h,d,v,z);for(let y=0;y<h;y++)out[y*w+x]=d[y];}}),
  ()=>job(h,(a,b)=>{for(let y=a;y<b;y++){for(let x=0;x<w;x++)f[x]=out[y*w+x];edt1(f,w,d,v,z);for(let x=0;x<w;x++)out[y*w+x]=Math.sqrt(d[x]);}}),
  ()=>{fe=null;set(out);}];
}
/** Signed distance (m, + sea) to the land cells of `land` (1 m grid); `set(sdf, toWater)`. */
function signedSteps(land:()=>Uint8Array,set:(sdf:Float32Array,toWater:Float32Array)=>void):ShoreStep[]{
 const n=NX*NZ;let L:Uint8Array,water:Uint8Array|null,toLand:Float32Array|null,toWater:Float32Array,sdf:Float32Array;
 return [
  ()=>{L=land();const W=water=new Uint8Array(n);return job(NZ,(a,b)=>{for(let i=a*NX;i<b*NX;i++)W[i]=1-L[i];});},
  ...distanceSteps(()=>L,NX,NZ,o=>{toLand=o;}),
  ...distanceSteps(()=>water!,NX,NZ,o=>{toWater=o;}),
  ()=>{const S=sdf=new Float32Array(n),A=toLand!,B=toWater;return job(NZ,(a,b)=>{for(let i=a*NX;i<b*NX;i++)S[i]=L[i]?-(B[i]-.5):A[i]-.5;});},
  ()=>{water=null;toLand=null;set(sdf,toWater);}];
}
/** Land for the drawn waterline: above the water, except the low sand skirts sloping into the sea (SHORE_VIS_LIFT) within 4 m of
 *  it (so a low ramp inland never becomes a pond). `toWater`: distance (m) to the true water.
 *  A boulder (or any rough ground over SHORE_HIGH) next to a gentle sand skirt isn't let spike that skirt's slope reading (it
 *  wasn't the skirt that got steep, the neighbour is just tall): such a neighbour reads as the cell's own height instead, so the
 *  skirt right round a rock still measures as the same gentle slope and counts as sea (Oct 13 2026, "sand sticking out in the
 *  water" round every boulder: without this, flat sand wedges stood past the foam, hard-edged, next to each rock). Rows [z0,z1). */
function visibleLandRows(lift:Float32Array,toWater:Float32Array,land:Uint8Array,z0:number,z1:number){
 const near=(i:number,h:number)=>lift[i]>SHORE_HIGH?h:lift[i];
 for(let z=z0;z<z1;z++)for(let x=0;x<NX;x++){const i=z*NX+x,h=lift[i];if(h<=SHORE_LAND_LIFT)continue;if(h>=SHORE_VIS_LIFT||toWater[i]>4){land[i]=1;continue;}
  const gx=Math.abs(near(z*NX+Math.min(NX-1,x+1),h)-near(z*NX+Math.max(0,x-1),h))/2,gz=Math.abs(near(Math.min(NZ-1,z+1)*NX+x,h)-near(Math.max(0,z-1)*NX+x,h))/2,g=Math.max(gx,gz);
  land[i]=g>SHORE_VIS_SLOPE[0]&&g<SHORE_VIS_SLOPE[1]?0:1;}
}
/** Two separable 1-2-1 passes (σ ≈ 1 m): the 1 m distance field's stair steps become one smooth curve. */
function smooth121Steps(field:()=>Float32Array,w:number,h:number,passes:number):ShoreStep[]{
 let f:Float32Array,tmp:Float32Array|null=null;const out:ShoreStep[]=[()=>{f=field();tmp=new Float32Array(w*h);}];
 for(let p=0;p<passes;p++)out.push(
  ()=>{const t=tmp!;return job(h,(a,b)=>{for(let y=a;y<b;y++){const r=y*w;for(let x=0;x<w;x++)t[r+x]=(f[r+Math.max(0,x-1)]+2*f[r+x]+f[r+Math.min(w-1,x+1)])/4;}});},
  ()=>{const t=tmp!;return job(h,(a0,b0)=>{for(let y=a0;y<b0;y++){const a=Math.max(0,y-1)*w,b=y*w,c=Math.min(h-1,y+1)*w;for(let x=0;x<w;x++)f[b+x]=(t[a+x]+2*t[b+x]+t[c+x])/4;}});});
 out.push(()=>{tmp=null;});
 return out;
}
/**
 * Exposure to the open sea (Nov 11 2026 sea state, docs/performance-guide.md "Sea state"), baked ONCE with the field: 0 = a
 * sheltered cove or lee shore, 1 = an exposed coast or the open sea. On an 8 m lattice of sea points (the 1 m signed distance
 * `sdf`, w×h, + sea) 16 rays are sphere-traced over the distance field out to 200 m; each ray's open run counts, the rays
 * looking toward where the swell comes from (SEA_STATE.swell) a little more. Land points borrow their sea neighbours' value and
 * past ~40 m from land it eases to 1 by ~90 m. Returns the value per 2 m texel (tw×tz, texel centres at 2i+1 m), bilinear from the
 * lattice. About 6k lattice points × 16 rays × ~8 steps on the island: a few ms, once.
 */
export function seaExposure(sdf:Float32Array,w:number,h:number,tw:number,tz:number,cell=8){let r=new Float32Array(0);runShoreSync(seaExposureSteps(()=>sdf,w,h,tw,tz,cell,o=>{r=o;}));return r;}
function seaExposureSteps(field:()=>Float32Array,w:number,h:number,tw:number,tz:number,cell:number,set:(out:Float32Array)=>void):ShoreStep[]{
 const gw=Math.ceil(w/cell)+1,gh=Math.ceil(h/cell)+1,R=16,MAX=200;let lat:Float32Array,sdf:Float32Array,out:Float32Array;
 const at=(x:number,z:number)=>{const ix=Math.round(x),iz=Math.round(z);return ix<0||iz<0||ix>=w||iz>=h?1e3:sdf[iz*w+ix];};
 const sx=SEA_STATE.swell[0],sz=SEA_STATE.swell[1];
 const pass=()=>{const next=lat.slice();
  for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const k=j*gw+i;if(!Number.isNaN(lat[k]))continue;let s=0,n=0;
   for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>=gw||jj>=gh)continue;const v=lat[jj*gw+ii];if(!Number.isNaN(v)){s+=v;n++;}}
   if(n)next[k]=s/n;}
  lat.set(next);};
 const v=(i:number,j:number)=>{const q=lat[j*gw+i];return Number.isNaN(q)?.6:q;};
 return [
  ()=>{sdf=field();lat=new Float32Array(gw*gh).fill(NaN);return job(gh,(a,b)=>{for(let j=a;j<b;j++)for(let i=0;i<gw;i++){const x=i*cell,z=j*cell,sd=at(x,z);if(sd<1)continue;if(sd>90){lat[j*gw+i]=1;continue;}
   let sum=0,wsum=0;
   for(let k=0;k<R;k++){const a=(k+.5)/R*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a);let t=0;
    for(let n=0;n<40&&t<MAX;n++){const v=at(x+dx*t,z+dz*t);if(v<.5)break;t+=Math.max(v,2);}
    const wt=1-.45*(dx*sx+dz*sz);sum+=wt*Math.min(t,MAX)/MAX;wsum+=wt;}
   const e=Math.min(1,Math.max(0,(sum/wsum-.18)/.55));lat[j*gw+i]=e+(1-e)*Math.min(1,Math.max(0,(sd-40)/50));}});},
  // Land and near-land lattice points: the mean of their sea neighbours (a few passes), else a middling .6.
  pass,pass,pass,pass,
  ()=>{const o=out=new Float32Array(tw*tz);return job(tz,(a,b)=>{for(let y=a;y<b;y++)for(let x=0;x<tw;x++){const fx=(2*x+1)/cell,fz=(2*y+1)/cell,ix=Math.min(gw-2,Math.floor(fx)),iz=Math.min(gh-2,Math.floor(fz)),tx=fx-ix,ty=fz-iz;
   o[y*tw+x]=(v(ix,iz)*(1-tx)+v(ix+1,iz)*tx)*(1-ty)+(v(ix,iz+1)*(1-tx)+v(ix+1,iz+1)*tx)*ty;}});},
  ()=>{set(out);}];
}
/** valueNoise as steps; only the first `rows` rows of the n×n grid are filled (each row depends on the lattice alone). */
function valueNoiseSteps(n:number,cell:number,seed:number,rows:number,set:(out:Float32Array)=>void):ShoreStep[]{
 const g=Math.ceil(n/cell)+2;let lattice:Float32Array,out:Float32Array;
 return [()=>{lattice=new Float32Array(g*g);let s=seed;for(let i=0;i<lattice.length;i++){s=(s*16807)%2147483647;lattice[i]=s/2147483647;}
  const o=out=new Float32Array(n*n),L=lattice;return job(Math.min(n,rows),(a,b)=>{for(let y=a;y<b;y++)for(let x=0;x<n;x++){const fx=x/cell,fy=y/cell,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty);
   const a2=L[iy*g+ix],b2=L[iy*g+ix+1],c=L[(iy+1)*g+ix],d=L[(iy+1)*g+ix+1];o[y*n+x]=(a2*(1-sx)+b2*sx)*(1-sy)+(c*(1-sx)+d*sx)*sy;}});},
  ()=>{set(out);}];
}
/** What the GPU objects are made from (the sync bake, the sliced bake and the pre-baked file all give exactly these arrays). */
export type ShoreTile={positions:Float32Array;lifts:Float32Array;shores:Float32Array;viss:Float32Array;opens:Float32Array;beaches:Float32Array;indices:Uint16Array|Uint32Array};
export type ShoreField={tex:Uint16Array;coarse:Float32Array;high2:Float32Array;tiles:ShoreTile[]};
export const SHORE_GRID={MIN_X,MIN_Z,NX,NZ,TX,TZ,STEP,TILE} as const;
type FieldParts={lift:Float32Array;sdf:Float32Array;sdfSmooth:Float32Array;vis:Float32Array;beach:Float32Array;tex:Uint16Array;coarse:Float32Array;high2:Float32Array};
/**
 * The field: 1 m signed distances + lift (CPU, for the strip) and the 2 m texture data (GPU, for the shaders).
 * Two waterlines (beach waves, Oct 12 2026: "the waves don't look good here"): `sdf` is the true one (where the ocean plane meets
 * the ground: the strip's drape and its fade into the ocean), `vis` the one drawn. Every beach ends in a sand skirt sloping 1–3 m
 * into the sea (fields.ts, coralCayWorld.ts); measured from the true waterline the foam lapped up that skirt and the skirt read as
 * a tan, faceted step between the foam and the sea. `vis` is the edge of the flat sand (the skirt counts as sea), so the water, the foam
 * and the ocean's depth gradient start there and the strip paints the skirt as shallow water.
 */
function fieldSteps(getLift:()=>Float32Array,set:(p:FieldParts)=>void):ShoreStep[]{
 const n=NX*NZ;let lift:Float32Array,land:Uint8Array|null,sdf:Float32Array,toWater:Float32Array|null,visLand:Uint8Array|null,vis:Float32Array,tight:Uint8Array|null,open:Float32Array|null,hard:Uint8Array|null,toHard:Float32Array|null;
 const none=new Float32Array(0);let coarse:Float32Array,beach:Float32Array,expo=none,blur:Float32Array,big=none,small=none,data:Uint16Array,sdfSmooth:Float32Array,high2:Float32Array;
 return [
  ()=>{lift=getLift();const L=land=new Uint8Array(n);return job(NZ,(a,b)=>{for(let i=a*NX;i<b*NX;i++)L[i]=lift[i]>SHORE_LAND_LIFT?1:0;});},
  ...signedSteps(()=>land!,(s,t)=>{sdf=s;toWater=t;land=null;}),
  ()=>{const V=visLand=new Uint8Array(n),tw=toWater!;return job(NZ,(a,b)=>visibleLandRows(lift,tw,V,a,b));},
  ...signedSteps(()=>visLand!,s=>{vis=s;visLand=null;}),
  // Rounded waterline (Nov 25 2026, owner: "the water is a sharp corner here when it should be more round"): where two beaches meet
  // (the sandbars and the causeway banks running onto a coast, a cove's inside corner) the flat sand's edge turns a hard angle, and the
  // foam, the swash and the strip's water followed it into a point. The drawn waterline is now the sea OPENED by SHORE_ROUND m (eroded,
  // then grown back: a wedge of water narrower than that radius is rounded off, straight and convex shores are unchanged), on the sand
  // skirt only: past the true waterline (sdf > 0, the ocean plane) the field eases back to the unrounded distance, so open water and
  // narrow channels read exactly as before. The rounded-off tip is still the skirt's wet sand under a few cm of clear water.
  // One more distance transform at the bake (once per page); nothing per frame.
  ()=>{const t=tight=new Uint8Array(n);return job(NZ,(a,b)=>{for(let i=a*NX;i<b*NX;i++)t[i]=vis[i]<SHORE_ROUND?1:0;});},
  ...signedSteps(()=>tight!,s=>{open=s;tight=null;}),
  ()=>{const o=open!;return job(NZ,(a,b)=>{for(let i=a*NX;i<b*NX;i++){const t=Math.min(1,Math.max(0,(sdf[i]+.5)/2)),w=t*t*(3-2*t);vis[i]=Math.min(vis[i],o[i]+SHORE_ROUND+(vis[i]-o[i]-SHORE_ROUND)*w);}});},
  ()=>{open=null;},
  ...smooth121Steps(()=>vis,NX,NZ,2),
  // A wall, kerb or deck within 3 m of the water: waves slap, they don't run up.
  ()=>{const H=hard=new Uint8Array(n),tw=toWater!;return job(NZ,(a,b)=>{for(let i=a*NX;i<b*NX;i++)H[i]=sdf[i]<=0&&lift[i]>.4&&tw[i]<=3?1:0;});},
  ...distanceSteps(()=>hard!,NX,NZ,o=>{toHard=o;hard=null;toWater=null;}),
  // 2 m texture: 2×2 averages of the drawn waterline, then one light 3×3 pass.
  ()=>{coarse=new Float32Array(TX*TZ);beach=new Float32Array(TX*TZ);const th=toHard!;return job(TZ,(a0,b0)=>{for(let y=a0;y<b0;y++)for(let x=0;x<TX;x++){const a=(2*y)*NX+2*x,b=a+NX;coarse[y*TX+x]=(vis[a]+vis[a+1]+vis[b]+vis[b+1])/4;
   const h=Math.min(th[a],th[a+1],th[b],th[b+1]);beach[y*TX+x]=Math.min(1,Math.max(0,(h-1.5)/2.5));}});},
  ()=>{toHard=null;},
  // Nov 11 2026 sea state: the texture's A is the exposure to the open sea (seaExposure); the beach flag went to the strip's own
  // vertex attribute (`beach`, the same 2 m values sampled per vertex), the only place it was read.
  ...seaExposureSteps(()=>sdf,NX,NZ,TX,TZ,8,o=>{expo=o;}),
  ()=>{const next=blur=new Float32Array(TX*TZ),c=coarse;return job(TZ,(a,b)=>{for(let y=a;y<b;y++)for(let x=0;x<TX;x++){let sum=0,w=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=TX||yy>=TZ)continue;const k=dx||dy?1:2;sum+=c[yy*TX+xx]*k;w+=k;}next[y*TX+x]=sum/w;}});},
  ()=>{coarse=blur;},
  // Noise: ~14 m sets of waves along the shore (G) and ~5 m detail (B); A: exposure (0 sheltered .. 1 open sea).
  ...valueNoiseSteps(TX,7,7,TZ,o=>{big=o;}),...valueNoiseSteps(TX,2.5,11,TZ,o=>{small=o;}),
  ()=>{data=new Uint16Array(TX*TZ*4);const h16=T.DataUtils.toHalfFloat;return job(TZ,(a,b)=>{for(let i=a*TX;i<b*TX;i++){data[i*4]=h16(coarse[i]);data[i*4+1]=h16(big[i]);data[i*4+2]=h16(small[i]);data[i*4+3]=h16(expo[i]);}});},
  ()=>{big=small=expo=none;},
  // The shader's copy of the true distance (the strip's fade into the ocean and its depth pull) is smoothed the same way.
  ()=>{sdfSmooth=sdf.slice();},...smooth121Steps(()=>sdfSmooth,NX,NZ,2),
  // The CPU copy of what the shaders read (Oct 19 2026, clear water window, lib/town/water/clearWindow.ts): the 2 m drawn-waterline
  // distance (the texture's R) and the highest ground in each 2 m cell (decks, rocks, sandbars). Two small arrays (~0.6 MB each).
  ()=>{const H=high2=new Float32Array(TX*TZ);return job(TZ,(a0,b0)=>{for(let y=a0;y<b0;y++)for(let x=0;x<TX;x++){const a=(2*y)*NX+2*x,b=a+NX;H[y*TX+x]=Math.max(lift[a],lift[a+1],lift[b],lift[b+1]);}});},
  ()=>{set({lift,sdf,sdfSmooth,vis,beach,tex:data,coarse,high2});}];
}
/** The CPU lift from the 4 baked byte planes (pb_town) or the GPU readback, in row steps: bakedPixels + liftFrom, the same arithmetic. */
function planeLiftSteps(planes:Uint8Array,set:(lift:Float32Array)=>void,interleaved=false):ShoreStep[]{
 const n=NX*NZ;let lift:Float32Array,high:Uint8Array|null,drawn:Uint8Array|null,core:Uint8Array|null,top:Float32Array|null;
 return [
  ()=>{lift=new Float32Array(n);const H=high=new Uint8Array(n),D=drawn=new Uint8Array(n);
   // bakedPixels' RGBA bytes are planes[c*n+i]; liftFrom's pixel row j is grid row NZ-1-j
   // (interleaved: the GPU readback's RGBA bytes as they come)
   if(interleaved)return job(NZ,(a,b)=>{for(let j=a;j<b;j++)for(let i=0;i<NX;i++){const p=(j*NX+i)*4,k=(NZ-1-j)*NX+i;lift[k]=(planes[p]+planes[p+1]/255)/255*2-.5;H[k]=planes[p+2]>127?1:0;D[k]=planes[p+3]>127?1:0;}});
   return job(NZ,(a,b)=>{for(let j=a;j<b;j++)for(let i=0;i<NX;i++){const p=j*NX+i,k=(NZ-1-j)*NX+i;lift[k]=(planes[p]+planes[n+p]/255)/255*2-.5;H[k]=planes[2*n+p]>127?1:0;D[k]=planes[3*n+p]>127?1:0;}});},
  ()=>{core=new Uint8Array(n);top=null;const H=high!,C=core;return job(NZ,(a,b)=>overheadCore(H,C,NX,NZ,a,b));},
  ()=>{top=lift.slice();const H=high!,D=drawn!,C=core!,P=top;return job(NZ,(a,b)=>overheadApply(lift,H,D,C,P,NX,NZ,a,b));},
  ()=>{high=drawn=core=top=null;},
  ...clearTrainLineSteps(()=>lift),
  ()=>{set(lift);}];
}
/** The lift from the planes in one go (the bake's checks). */
export function shoreLiftSync(planes:Uint8Array){let l=new Float32Array(0);runShoreSync(planeLiftSteps(planes,x=>{l=x;}));return l;}
/** clearTrainLine in steps (the track's segments in ranges): the same cells, the same order. */
function clearTrainLineSteps(getLift:()=>Float32Array):ShoreStep[]{
 let L:ReturnType<typeof trainLayout>|null=null,lift:Float32Array;
 const cell=(x:number,z:number)=>{const i=Math.floor(x-MIN_X),k=Math.floor(z-MIN_Z);return i>=0&&k>=0&&i<NX&&k<NZ?k*NX+i:-1;};
 let onLand=(_x:number,_z:number)=>false;
 return [()=>{lift=getLift();try{L=trainLayout();}catch{L=null;}onLand=shoreLandTest();},
  ()=>{if(!L)return;const K=L.profile.kind,n=TRACK.n;return job(n,(a,b)=>{for(let i=a;i<b;i++){const j=(i+1)%n,sea=K[i]===TrackKind.Sea||K[j]===TrackKind.Sea;if(!sea)continue;
   for(let f=0;f<1;f+=.25){const x=TRACK.x[i]+(TRACK.x[j]-TRACK.x[i])*f,z=TRACK.z[i]+(TRACK.z[j]-TRACK.z[i])*f,tx=TRACK.tx[i],tz=TRACK.tz[i];
    for(let v=-3.2;v<=3.2;v+=.5){const px=x+tz*v,pz=z-tx*v;if(onLand(px,pz))continue;const c=cell(px,pz);if(c>=0)lift[c]=-.5;}}}});},
  ()=>{if(!L)return;for(let k=0;k<L.columns.length;k+=2){const c=cell(L.columns[k],L.columns[k+1]);if(c>=0&&!onLand(L.columns[k],L.columns[k+1]))lift[c]=Math.max(lift[c],.05);}}];
}
/** CPU lookups on the 2 m field, bilinear like the GPU's LinearFilter (texel centres), open sea (40 m) outside its rect. */
export type IsleCpuField={distance(x:number,z:number):number;lift(x:number,z:number):number};
function isleCpuField(dist:Float32Array,high:Float32Array):IsleCpuField{
 const at=(f:Float32Array,x:number,z:number,out:number)=>{const fx=(x-MIN_X)/STEP-.5,fz=(z-MIN_Z)/STEP-.5;if(fx<0||fz<0||fx>TX-1||fz>TZ-1)return out;
  const ix=Math.min(TX-2,Math.floor(fx)),iz=Math.min(TZ-2,Math.floor(fz)),tx=fx-ix,tz=fz-iz,i=iz*TX+ix;
  return (f[i]*(1-tx)+f[i+1]*tx)*(1-tz)+(f[i+TX]*(1-tx)+f[i+TX+1]*tx)*tz;};
 return {distance:(x,z)=>at(dist,x,z,40),lift:(x,z)=>{const fx=Math.floor((x-MIN_X)/STEP),fz=Math.floor((z-MIN_Z)/STEP);return fx<0||fz<0||fx>=TX||fz>=TZ?-.5:high[fz*TX+fx];}};
}

// Oct 26 2026 shore foam pass (docs/SHORE_FOAM_OCT26.md): wave sets on an irregular clock (uSwashClock, waveSet), a high-water mark
// (darker damp line + bubbles that pop) after each wave, the foam edge breaking into lacy patches as it slows and slides back, thin
// foam tinted see-through aqua, desktop glints, the player/ball interaction block (shoreFoamFx.ts), and no lace fetch far away.
// Same two texture reads as before (field + one lace fetch, now four noises in it), one fewer far from the camera.
/**
 * The swash per strip VERTEX (Nov 11 2026 sea state; docs/performance-guide.md "Sea state"). Everything about a wave that depends
 * only on the clock and the vertex (its cycle, size, set, run-up curve, the edge it reaches, the rush, the high-water mark's
 * timing) is worked out at the 1 m grid's vertices and interpolated; the fragment keeps what needs the pixel (the wet sand, the
 * lace, the foam shapes). The edge is continuous through a wave's wrap (it starts and ends at the waterline), and the cycle is
 * passed unwrapped (vSw2.x) so the fragment's fract() never smears across a wrap.
 * Per coast: the cycle is skewed by swellSkew (crests peel along the beach at the coast's own angle, so the shoreline never pulses
 * all at once); the run-up is longer on exposed coasts (field A, in vBand.z); in sheltered water (A < ~.5) the laps come twice per
 * wave and shorter (quick small laps), blended per vertex.
 * vSw = (edge, rush, run-up top, wave size); vSw2 = (unwrapped cycle, high-water mark, mean run-up, hard edge 1 - beach).
 */
const STRIP_VERT_GLSL=/* glsl */`
float swashRun(float ph){const float UP=.32;return ph<UP?sin(1.5708*ph/UP):pow(1.-(ph-UP)/(1.-UP),1.4);}
float swashRush(float ph,float r){return ph<.32?mix(.5,1.,smoothstep(0.,.1,ph)):.25+.75*r;}
void swashVertex(vec4 sh,float reachB,float beach){const float UP=.32;
 float cyc=uSwashClock+sh.g*.35+swellSkew(vWaterXZ),ci=floor(cyc),ph=cyc-ci,ph2=fract(cyc*2.);
 float nb=sh.b*3.,fb=floor(nb),amp=(.6+.4*mix(waterHash(ci+fb),waterHash(ci+fb+1.),smoothstep(0.,1.,nb-fb)))*waveSet(ci);
 float q=smoothstep(.5,.2,sh.a),top=min(reachB*amp,1.95)*(1.-.45*q),r=swashRun(ph),r2=swashRun(ph2);
 vSw=vec4(.1-top*mix(r,r2,q),mix(swashRush(ph,r),swashRush(ph2,r2),q),top,amp);
 vSw2=vec4(cyc,step(UP,ph)*exp(-max(ph-UP,0.)*SWASH_P/2.2)*(1.-smoothstep(.84,.98,ph))*(1.-q),reachB*.8*(1.-.45*q),1.-beach);}
`;
const STRIP_GLSL=/* glsl */`
 // Tropical water (Oct 26 2026): the field's noises / beach flag and the fishing-box fade come from the vertex shader (vSh: the
 // 1 m strip grid over a 2 m bilinear field reads the same), so the fragment no longer fetches the field: one texture read and
 // ~30 ALU ops fewer per strip fragment, which pay for the shallow caustics, glints and wet sheen below.
 float n1=vSh.x;// (vSh.yz: the 5 m noise and the exposure, used per vertex)
 // Inside a fishing box the fishing strip draws the shore instead (same fade, opposite sense).
 float own=vSh.w;
 // d: the drawn waterline (the flat sand's edge, + sea); dt: the true one. The strip never climbs a deck, a kerb or a rock (high),
 // and past the true waterline it fades into the ocean, whose depth gradient starts from the same drawn line.
 float t=uWaterTime,d=vVis,dt=vTrue,high=1.-smoothstep(.38,.42,vLift),outA=vBand.x,bandA=vBand.y;// outA / bandA: per vertex (vBand, smooth over 0.6-1.5 m)
 vec3 wetSand=vec3(.5,.36,.17),foamC=vec3(.97,.98,.96);
 vec4 lz=vec4(.5);float lace=.5,e,rush,wet,breaker=0.,mark=0.,markBub=0.,sparkle=0.,cau=0.;
 if(uWaterDetail<.5){
  // Still: the water a little way up the sand, a soft foam band and a damp band behind it.
  e=-.25;rush=.5;wet=smoothstep(-1.4,-.2,d-e)*.5*high;
 }else{
  // One fetch of the four baked noises; none past STRIP_FAR (gradients taken outside the branch, so the mip choice stays right).
  vec2 luv=vWaterXZ*.19+vec2(t*.004,t*.002),gx=dFdx(luv),gy=dFdy(luv);
  if(vFar<.999){lz=mix(textureGrad(uWaterNoise,luv,gx,gy),vec4(.5),vFar);
   // Near the camera, not hot (uSunGlitter): sunlight caustics on the sand under the thin water (the big-lace noise's contour line
   // at a level that breathes with the bubble noise: a slowly shifting web, no extra read) and soft glints on the sheet and foam
   // (the cell noise, one slow sine, ~0.4 Hz).
   if(uSunGlitter>0.){float k=uSunGlitter*(1.-vFar),lv=.5+.17*sin(t*.55+lz.b*4.);cau=k*max(1.-abs(lz.r-lv)*13.,0.);
    sparkle=k*smoothstep(.76,.95,lz.a)*max(sin(t*2.6+lz.r*31.+lz.b*17.)*4.-3.,0.);}}
  lace=lz.g;
  // The swash cycle (in step with the ocean's swell, each wave its own height, sets, quick laps in the lee): per vertex since
  // Nov 11 2026 (STRIP_VERT_GLSL, vSw / vSw2), so here only the edge, the rush, the run-up's top and the wave's size are read.
  e=vSw.x;rush=vSw.y;float reachM=vSw.z,amp=vSw.w,ph=fract(vSw2.x);const float UP=.32;
  // Wet sand: when did the backwash last uncover this point? Dries over ~2.5 s; a damp band always stays by the water.
  // Uses the mean wave height (not this wave's), so nothing jumps where one wave hands over to the next along the beach.
  float reachW=vSw2.z*high,x=.1-d,rr=clamp(x/max(reachW,.01),0.,1.),phU=UP+(1.-UP)*(1.-pow(rr,1./1.4)),since=(ph>=phU?ph-phU:ph+1.-phU)*SWASH_P;
  wet=max(smoothstep(reachW+.15,reachW-.15,x)*exp(-since/2.4),smoothstep(reachW+.6,0.,x)*.45)*high;
  // High-water mark: where this wave topped out stays a darker damp line, edged with bubbles that pop over ~2.5 s; it has faded
  // before the next wave (no seam at the cycle's wrap).
  float markA=vSw2.y*high,ml=abs(x-reachM+.04+(lz.r-.5)*.14);
  mark=markA*(1.-smoothstep(.02,.13,ml));
  markBub=markA*(1.-smoothstep(.04,.3,ml))*smoothstep(.45+.4*(1.-markA),.6+.4*(1.-markA),lz.b);
  // The swell breaking over the slope just before it surges up the sand: a soft white line rolling in, a few small gaps in it
  // (fades out at the cycle's wrap: no seam along the beach).
  float dc=SWELL_L*(1.-ph)-.3,bl=1.-smoothstep(0.,.26+.06*dc,abs(d-dc));breaker=bl*bl*amp*smoothstep(3.2,1.,dc)*smoothstep(-.2,.6,dc)*smoothstep(.22,.5,lace+.08*n1)*.6;
  // Rocks, walls and pier piles (Nov 11 2026): no run-up, a sharp bright slap line as each wave hits, lacing off as it drains.
  breaker=max(breaker,vSw2.w*rush*rush*(1.-smoothstep(.02,.16,abs(vBand.w-e-.04)))*smoothstep(.25,.6,lace));
 }
 // Soft, slightly irregular edge (5 m noise + the lace), never a jittery line.
 float u=vBand.w+(lace-.5)*.16,cover=smoothstep(e-.05,e+.07,u),wd=max(u-e,0.);
 // Water: a clear sheet over the sand at its edge, turquoise over the sand slope and out to where the ocean takes over.
 // Nov 25 2026 clear shallows (waterSurface.ts SEA_SHALLOWS): the strip is the ocean's own shallows colour at this distance (so it
 // is invisible where it lies over the ocean) and thin over the sand skirt: the real sand and its ripples show through the water.
 vec3 waterC=mix(${SEA_GLSL.shallow}*uWaterNight,${SEA_GLSL.shoreSand},seaSandW(max(d,0.)+wd*.4));
 // The join (Nov 25 2026, owner's close-up: "the line is still harsh, needs to fade out"): the sand skirt dips under the ocean plane at
 // the TRUE waterline (dt = 0), a straight mesh edge where the lit sand met the sea's colour in one step. The strip is what crosses
 // that edge, so it carries the fade: thin at the top of the skirt (the real sand shows), rising to ~opaque AT the true waterline
 // (STRIP_JOIN), where it is the sea's own ramp colour, then fading out over the ocean (outA, 0.2-1.7 m past it), which draws that
 // same ramp underneath. The transition is inside the strip's width; nothing changes at a mesh edge. Inside the clear water window
 // only the thin sheet thins further (was the whole alpha), the join stays covered.
 float waterA=max(mix(.16,.5,min(wd*.7,1.))*(1.-.35*clearWinMask(vWaterXZ,1.)),vJoin)*outA*mix(high,1.,smoothstep(-.2,.3,dt));
 wet=max(wet,mark*.8);
 // (night water: uWaterNight is folded into waterC above, Nov 25 2026)
 vec3 col=mix(wetSand*(1.-.16*mark),waterC,cover);float alpha=max(cover*waterA,(1.-cover)*wet*.7);
 // Foam: a bright soft edge with some body that breaks into lacy patches as the wave slows and slides back (big lace R and the
 // bubbles B), lacy patches with bubble holes trailing behind it, and the bubbles left along the high-water mark.
 float fw=mix(.3,.75,rush);${S2_FOAM.wide}
 float edge=smoothstep(e-.1,e+.03,u)*(1.-smoothstep(e+.02,e+.02+fw*.5,u));
 float breakup=smoothstep(mix(.42,-.3,rush),mix(.64,-.08,rush),lz.r*.6+lz.b*.4);
 float trail=smoothstep(e,e+.12,u)*(1.-smoothstep(e+fw*.35,e+fw*1.4,u))*smoothstep(.42,.68,lace)*smoothstep(.3,.55,lz.b+.2*rush);
 float foam=max(edge*(.62+.33*rush)*breakup,trail*.7)*mix(smoothstep(.22,.55,lace+.15),1.,rush);
 foam=clamp(max(max(foam,markBub*.75*(1.-cover))*high,breaker*cover),0.,1.)*bandA;
${S2_FOAM.bold} // The player and the ball (shoreFoamFx.ts): foam parts round the ankles, rings from steps and the ball. Uniform branch: off = free.
 if(uFoamFxOn>.5){vec2 fx=foamFx(vWaterXZ,max(cover,foam));foam=max(foam*(1.-fx.x),fx.y*high*bandA);}
 // Thin foam is see-through and picks up the water's aqua; thick foam is white.
 col=mix(col,mix(vec3(.74,.95,.93),foamC,smoothstep(.15,.75,foam)),foam);alpha=max(alpha,foam*(.6+.35*foam));
 diffuseColor=vec4(col,alpha*own);
 // Light: foam glow, glints, the caustic web on the sheet (clear water over sand: strongest at the edge, gone under foam), and a
 // faint sky sheen on freshly wet sand above the waterline.
 float waterLight=(foam*.2+sparkle*.275*max(cover*waterA,foam)+cau*.32*cover*(1.-foam)*clamp(1.2-.7*d,0.,1.))*own;
 vec3 waterGlow=(waterC*cover*.06+wet*(1.-cover)*vec3(.05,.065,.075))*own;`;

/** The strip mesh data (quads in the band, bucketed into 128 m tiles) from the field, in row steps. `quads` (the bake's file writer):
 *  1 at every quad's first cell, the replay key of lib/graphics/shoreFieldCodec.ts. */
function stripSteps(getParts:()=>FieldParts,set:(tiles:ShoreTile[],quads:Uint8Array|null)=>void,wantQuads=false):ShoreStep[]{
 type Acc={index:Map<number,number>;positions:number[];lifts:number[];shores:number[];viss:number[];opens:number[];beaches:number[];indices:number[]};
 let P:FieldParts,rough:Uint8Array,wetRough:Uint8Array,tiles:Map<number,Acc>,quads:Uint8Array|null=null,out:ShoreTile[]=[];
 return [
  ()=>{P=getParts();rough=new Uint8Array(NX*NZ);return job(NZ,(a,b)=>shoreRoughRows(P.lift,NX,NZ,1,rough,a,b));},
  // shoreDrape's `open` (the depth pull) is 0 within 2 m of any rough ground, so rocks and piles in the water keep their crisp
  // edge. A boulder up on the dry beach isn't in the water: there the pull stays on, or the beach's slope creases poke little sand
  // teeth through the unpulled strip beside it. Only rough ground within 1.5 m of the true waterline turns it off.
  ()=>{const W=wetRough=new Uint8Array(NX*NZ),sdf=P.sdf;return job(NZ,(a,b)=>{for(let i=a*NX;i<b*NX;i++)W[i]=rough[i]&&sdf[i]>-1.5?1:0;});},
  ()=>{
   const {sdf,sdfSmooth,vis,lift,beach}=P,
   // The 2 m beach flag (1 beach, 0 a wall / kerb / deck edge) at a 1 m vertex, bilinear like the texture it used to be read from.
   beachAt=(kx:number,kz:number)=>{const fx=Math.min(TX-1.001,Math.max(0,(kx+.5)/STEP-.5)),fz=Math.min(TZ-1.001,Math.max(0,(kz+.5)/STEP-.5)),ix=Math.floor(fx),iz=Math.floor(fz),tx=fx-ix,tz=fz-iz,i=iz*TX+ix;
    return (beach[i]*(1-tx)+beach[i+1]*tx)*(1-tz)+(beach[i+TX]*(1-tx)+beach[i+TX+1]*tx)*tz;},keepTall=(k:number)=>sdf[k]<=0&&lift[k]>.75;
   // Sand skirts drawn as shallow water (vis > 0, above the true water): shoreDrape keeps the strip off a boulder or a kerb and off
   // the ground next to it, which cut a tan hole round every rock on the causeway banks. Here the strip stays draped on the skirt,
   // on a rock at its foot (the lowest beach ground in 3×3), and the rock stands up through the water.
   // The same on the flat sand above the skirt (Oct 13 2026, "sand sticking out in the water" / "the ground is sticking out under
   // the rocks" on Summit Isle's headlands): a boulder a metre or two up the beach is within shoreDrape's reach of the water, so the
   // sand round it (0.3 m over the sea) had its strip vertices sunk to the water, under the sand. The strip's triangles dived into
   // the beach there, and each rock had flat, dry, hard-edged sand wedges cut out of the wet band and foam on its seaward side.
   // Ground standing clear of the water (over DRY m) keeps the strip draped on it, right up to the rock.
   const DRY=.06;
   const skirtDrape=(x:number,z:number,drape:[number,number,number]):[number,number,number]=>{const k=z*NX+x;if(sdf[k]>0)return drape;
    const h=Math.max(0,lift[k]),skirt=vis[k]>0;
    // Sand (even when it's rough only for the rock beside it) that the drape left under the ground: back on the sand.
    if(h<=SHORE_HIGH&&(skirt||h>DRY)&&drape[0]<WATER_Y+h-.01)return [WATER_Y+h+.02,h,0];
    if(drape[1]<SHORE_HIGH)return drape;
    // The rock's own cells: on the lowest sand round them (under the rock).
    let low=Infinity;
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,zz=z+dz;if(xx<0||zz<0||xx>=NX||zz>=NZ)continue;const i=zz*NX+xx;if(!rough[i])low=Math.min(low,Math.max(0,lift[i]));}
    return (skirt?low<SHORE_VIS_LIFT:low>DRY&&low<=SHORE_HIGH)?[WATER_Y+low+.02,low,0]:drape;};
   const nearWetRough=(x:number,z:number)=>{for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){const xx=x+dx,zz=z+dz;if(xx>=0&&zz>=0&&xx<NX&&zz<NZ&&wetRough[zz*NX+xx])return true;}return false;};
   tiles=new Map();
   const tileOf=(x:number,z:number)=>{const key=Math.floor(x/TILE)*1000+Math.floor(z/TILE);let t=tiles.get(key);if(!t){t={index:new Map(),positions:[],lifts:[],shores:[],viss:[],opens:[],beaches:[],indices:[]};tiles.set(key,t);}return t;};
   // A boulder's rim on the dry beach (sand over DRY m beside it) isn't skipped like a deck: its quads are drawn on that sand (under
   // the rock), so the wet band and the foam run right up to the rock instead of stopping a texel short in a dry notch.
   const rockOnSand=(k:number)=>{if(vis[k]>0)return false;const x=k%NX,z=(k-x)/NX;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,zz=z+dz;if(xx<0||zz<0||xx>=NX||zz>=NZ)continue;const i=zz*NX+xx;if(!rough[i]&&lift[i]>DRY&&lift[i]<=SHORE_HIGH)return true;}return false;};
   const skip=(k:number)=>keepTall(k)&&!rockOnSand(k);
   const Q=quads=wantQuads?new Uint8Array(NX*NZ):null;
   return job(NZ-1,(z0,z1)=>{for(let z=z0;z<z1;z++)for(let x=0;x<NX-1;x++){
    const c0=z*NX+x,c1=c0+1,c2=c0+NX,c3=c2+1;
    // The band: from up the beach of the drawn waterline (the swash's reach) out past the true one (the fade into the ocean).
    const lo=Math.min(sdf[c0],sdf[c1],sdf[c2],sdf[c3]),hi=Math.max(vis[c0],vis[c1],vis[c2],vis[c3]);
    if(!(lo<BAND_OUT&&hi>BAND_IN)||skip(c0)||skip(c1)||skip(c2)||skip(c3))continue;
    if(Q)Q[c0]=1;
    const tile=tileOf(x,z);
    const vertex=(k:number)=>{let i=tile.index.get(k);if(i===undefined){i=tile.positions.length/3;tile.index.set(k,i);const kx=k%NX,kz=(k-kx)/NX,[y,h,open]=skirtDrape(kx,kz,shoreDrape(lift,sdf,rough,NX,NZ,kx,kz,WATER_Y,STRIP_Y,2));
     tile.positions.push(MIN_X+kx+.5,y,MIN_Z+kz+.5);tile.lifts.push(h);tile.shores.push(sdfSmooth[k]);tile.viss.push(vis[k]);tile.opens.push(open||!nearWetRough(kx,kz)?1:0);tile.beaches.push(beachAt(kx,kz));}return i;};
    const a=vertex(c0),b=vertex(c1),c=vertex(c2),d=vertex(c3);tile.indices.push(a,c,b,b,c,d);
   }});},
  ()=>{const list=[...tiles.values()];out=new Array(list.length);return job(list.length,(a,b)=>{for(let t=a;t<b;t++){const s=list[t];list[t]=null as unknown as Acc;
   out[t]={positions:new Float32Array(s.positions),lifts:new Float32Array(s.lifts),shores:new Float32Array(s.shores),viss:new Float32Array(s.viss),opens:new Float32Array(s.opens),beaches:new Float32Array(s.beaches),indices:indexArray(s.indices)};}});},
  ()=>{tiles.clear();set(out,quads);}];
}
/** Index array as three's setIndex(number[]) makes it (Uint32 when any index >= 65535: arrayNeedsUint32). */
export function indexArray(a:ArrayLike<number>):Uint16Array|Uint32Array{for(let i=a.length-1;i>=0;--i)if(a[i]>=65535)return Uint32Array.from(a);return Uint16Array.from(a);}
/** The whole CPU bake from a lift source: field + strip -> `set(field)`. `quads`: also hands the file writer its replay key. */
export function shoreSteps(lift:()=>Float32Array,set:(f:ShoreField,quads:Uint8Array|null)=>void,wantQuads=false):ShoreStep[]{
 let L:Float32Array;return shoreStepsLift([()=>{L=lift();}],()=>L,set,wantQuads);
}
/** The CPU bake from the 4 baked byte planes (or a GPU readback with `interleaved`), all in steps. The bake script uses this too. */
export function shoreStepsFromPlanes(planes:Uint8Array,set:(f:ShoreField,quads:Uint8Array|null)=>void,o:{interleaved?:boolean;quads?:boolean}={}):ShoreStep[]{
 let L:Float32Array;return shoreStepsLift(planeLiftSteps(planes,l=>{L=l;},!!o.interleaved),()=>L,set,!!o.quads);
}
function shoreStepsLift(head:ShoreStep[],lift:()=>Float32Array,set:(f:ShoreField,quads:Uint8Array|null)=>void,wantQuads:boolean):ShoreStep[]{
 let parts:FieldParts;
 return [...head,...fieldSteps(lift,p=>{parts=p;}),...stripSteps(()=>parts,(tiles,quads)=>set({tex:parts.tex,coarse:parts.coarse,high2:parts.high2,tiles},quads),wantQuads)];
}

/** The strip's two levels, for the file codec (y is stored as which one, when it is one of them). */
export const SHORE_LEVELS={water:WATER_Y,strip:STRIP_Y} as const;
/** The pre-baked file (lib/graphics/shoreFieldCodec.ts) -> the field, in steps: decode, then the texture rebuilt as the bake builds it
 *  (R = h16(coarse), G / B the two value noises, A from the file). */
export function shoreFileSteps(bytes:Uint8Array,set:(f:ShoreField)=>void):ShoreStep[]{
 let parts:ShoreFileParts,big:Float32Array,small:Float32Array,data:Uint16Array;
 return [...decodeShoreSteps(bytes,SHORE_GRID,SHORE_LEVELS,p=>{parts=p;}),
  ...valueNoiseSteps(TX,7,7,TZ,o=>{big=o;}),...valueNoiseSteps(TX,2.5,11,TZ,o=>{small=o;}),
  ()=>{const D=data=new Uint16Array(TX*TZ*4),h16=T.DataUtils.toHalfFloat,c=parts.coarse,e=parts.expo,g=big,sm=small;return job(TZ,(a,b)=>{for(let i=a*TX;i<b*TX;i++){D[i*4]=h16(c[i]);D[i*4+1]=h16(g[i]);D[i*4+2]=h16(sm[i]);D[i*4+3]=e[i];}});},
  ()=>{set({tex:data,coarse:parts.coarse,high2:parts.high2,tiles:parts.tiles});}];
}
/** lag_shore: the bake's beacons (one line each; Town adds shore:bake / shore:baked round it). */
const say=(s:string)=>{try{beacon(s.slice(0,72));}catch{/* beacons never throw */}};
/** Next slice: a macrotask (setTimeout 0; postTask when the browser has it), so frames and input run between slices. */
function nextSlice(fn:()=>void){const S=(globalThis as unknown as {scheduler?:{postTask?:(f:()=>void,o:{priority:string})=>Promise<unknown>}}).scheduler;
 if(S&&typeof S.postTask==='function'){S.postTask(fn,{priority:'user-visible'}).catch(()=>{});return;}setTimeout(fn,0);}
/** Slice budget (ms): no task from the shore over ~8 ms with the runner's overshoot. */
export const SHORE_SLICE_MS=5;

/** lag_islandsea: the strip's program with the castle's sea in place of the even swash (islandSea.ts). Every splice must hit, or the build of the program throws. */
function iseaStrip(shader:{vertexShader:string;fragmentShader:string}){
 const swap=(s:string,a:string,b:string)=>{if(!s.includes(a))throw new Error('iseaStrip: '+a.slice(0,30));return s.replace(a,()=>b);};
 shader.vertexShader=swap(swap(shader.vertexShader,STRIP_VERT_GLSL,ISLAND_SEA_VERT),'swashVertex(sh,vBand.z*(1.-smoothstep(.38,.42,lift)),beach);','vBand.w=vis+((sh.b-.5)*2.8+(sh.g-.5)*2.2)*beach;seaVertex(vWaterXZ,sh,vBand.z*(1.-smoothstep(.38,.42,lift)),beach);');
 shader.fragmentShader=seaClear(swap(swap(shader.fragmentShader,STRIP_GLSL,islandSeaStrip(seaBlue(SEA_GLSL.shallow))),'uniform sampler2D uWaterNoise;','varying vec3 vRide;uniform vec3 uSeaSky;uniform sampler2D uWaterNoise;'));
}
/** The island shoreline: call `bake` once with the renderer (Town, at mount). `group` is a scenery root (world.setVisible). */
/** The shore water sheet's material (one per bake; lag_warmmiss builds a stand-in with it so the warm links the same program). */
export function shoreWaterMaterial(noise:T.Texture|null):T.MeshLambertMaterial{
  const material=new T.MeshLambertMaterial({color:'#ffffff',transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  if(comicOn())comicKeepTargetAlpha(material);// keeps the sand's ground marker under the sheet (comicLook.ts)
  const isea=islandSeaOn();const waterNoise=noise;// any texture (or null: a warm stand-in): only a uniform value
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,WATER_UNIFORMS,CLEAR_WIN_UNIFORMS,SHORE_FOAM_UNIFORMS,isea?{uWaterNoise:ISLAND_SEA_UNIFORMS.uSeaFoam,uSeaA:ISLAND_SEA_UNIFORMS.uSeaA,uSeaB:ISLAND_SEA_UNIFORMS.uSeaB,uSeaSky:ISLAND_SEA_UNIFORMS.uSeaSky}:{uWaterNoise:{value:waterNoise}});
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float lift,shore,vis,open,beach;varying float vLift,vOpen,vVis,vTrue,vFar,vJoin;varying vec2 vWaterXZ;varying vec4 vSh,vBand,vSw,vSw2;'+SHORE_GLSL+SHORE_PULL_GLSL+STRIP_VERT_GLSL)
    .replace('#include <project_vertex>','#include <project_vertex>\nvLift=lift;vWaterXZ=(modelMatrix*vec4(transformed,1.)).xz;vOpen=open;vVis=vis;vTrue=shore;vJoin='+STRIP_JOIN.alpha.toFixed(2)+'*smoothstep('+STRIP_JOIN.from.toFixed(1)+',0.,shore);/* per vertex (1 m grid): the cover over the skirt, see STRIP_GLSL */vFar=smoothstep('+STRIP_FAR.near.toFixed(1)+','+STRIP_FAR.far.toFixed(1)+',-mvPosition.z);shorePull(mvPosition,shore,open);{vec4 sh=isleSample(vWaterXZ);vSh=vec4(sh.gba,1.-uShore*shoreEdge(vWaterXZ));vBand=vec4(1.-smoothstep(.2,1.7,shore),1.-smoothstep(1.9,2.5,shore),mix(.3,1.5*(.75+.5*sh.b)*(.55+.6*sh.a),beach),vis+(sh.b-.5)*.32);swashVertex(sh,vBand.z*(1.-smoothstep(.38,.42,lift)),beach);}');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vLift,vOpen,vVis,vTrue,vFar,vJoin;varying vec2 vWaterXZ;varying vec4 vSh,vBand,vSw,vSw2;uniform sampler2D uWaterNoise;uniform float uSunGlitter;\n'+SHORE_GLSL+CLEAR_WIN_GLSL+SHORE_FOAM_GLSL)
    .replace('#include <map_fragment>',STRIP_GLSL)
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=waterLight*vec3(1.,.97,.9)+waterGlow;');
   if(isea)iseaStrip(shader);// lag_islandsea
  };
  material.customProgramCacheKey=()=>isea?'island-shore-strip-isea1':'island-shore-strip-v7';
  return material;
}
export function createIslandShore(group:T.Group){
 let noise:T.Texture|null=null,texture:T.Texture|null=null,cpu:IsleCpuField|null=null;const geometries:T.BufferGeometry[]=[];let material:T.MeshLambertMaterial|null=null;
 const stats={bakeMs:0,tiles:0,triangles:0,baked:false,path:''};
 let disposed=false,painter:T.WebGLRenderer|null=null,foam:(()=>void)|null=null;
 /** The GPU objects from the finished arrays (one code path for the sync bake, the sliced bake and the pre-baked file). */
 const apply=(f:ShoreField)=>{
  texture=new T.DataTexture(f.tex,TX,TZ,T.RGBAFormat,T.HalfFloatType);texture.magFilter=texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;texture.needsUpdate=true;releaseAfterUpload(texture);texture.name='island-shore-field';
  cpu=isleCpuField(f.coarse,f.high2);noise=islandSeaOn()?null:laceNoise();if(islandSeaOn()&&painter)foam=islandSeaFoam(painter);
  setIsleField(texture,new T.Vector4(MIN_X,MIN_Z,SIZE_X,SIZE_Z));
  material=shoreWaterMaterial(noise);
  for(const tile of f.tiles){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(tile.positions,3));g.setAttribute('lift',new T.BufferAttribute(tile.lifts,1));g.setAttribute('shore',new T.BufferAttribute(tile.shores,1));g.setAttribute('vis',new T.BufferAttribute(tile.viss,1));g.setAttribute('open',new T.BufferAttribute(tile.opens,1));g.setAttribute('beach',new T.BufferAttribute(tile.beaches,1));
   g.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(tile.positions.length).map((_,i)=>i%3===1?1:0),3));g.setIndex(new T.BufferAttribute(tile.indices,1));g.computeBoundingSphere();geometries.push(g);
   const mesh=new T.Mesh(g,material);mesh.name='island-shore-water';mesh.renderOrder=.5;mesh.matrixAutoUpdate=false;mesh.castShadow=mesh.receiveShadow=false;mesh.raycast=()=>{};mesh.updateMatrix();group.add(mesh);
   stats.triangles+=tile.indices.length/3;
  }
  stats.tiles=f.tiles.length;
 };
 // lag_shore: the field is made AHEAD of the bake when the world is built (behind the title / the cover): from the pre-built file
 // (lib/graphics/shoreFieldCodec.ts, decoded in slices) or, without it, computed in slices from the baked shore planes. The bake then
 // only makes the GPU objects. No file and no planes (the device build, desktops without the pre-built island): the bake's top-down
 // render, then the same steps in slices. `&lag_shore=0`: today's single task.
 let prepState:'idle'|'run'|'ready'|'off'='idle',prepField:ShoreField|null=null,prepWait:((f:ShoreField|null)=>void)|null=null,prepCancel:(()=>void)|null=null;
 const slicedOn=()=>{try{return lagOn('shore')&&typeof setTimeout==='function'&&typeof document!=='undefined';}catch{return false;}};
 const sliced=(steps:ShoreStep[],what:string,done:(f:ShoreField|null)=>void,getField:()=>ShoreField|null)=>{const t0=performance.now();
  prepCancel=runShoreSliced(steps,{budget:SHORE_SLICE_MS,next:nextSlice,done:s=>{prepCancel=null;if(disposed)return;say(`shore:${what} ${s.tasks}t ${s.maxMs}/${s.workMs}/${Math.round(performance.now()-t0)}`);done(getField());},
   fail:e=>{prepCancel=null;if(disposed)return;say(`shore:${what} fail ${String((e as Error)?.message??e).slice(0,16)}`);done(null);}});};
 const prepDone=(f:ShoreField|null)=>{prepField=f;prepState=f?'ready':'off';const w=prepWait;prepWait=null;w?.(f);};
 const prepare=()=>{
  if(prepState!=='idle')return;if(!slicedOn()||townBakeCheck()){prepState='off';return;}
  const file=shoreFieldFile(),planesIn=townShoreReady();
  if(!file&&!planesIn){prepState='off';return;}
  prepState='run';
  const fromPlanes=()=>{if(disposed)return;const p=townShoreReady()?townShore(NX,NZ):null;if(!p){prepDone(null);return;}
   let out:ShoreField|null=null;sliced(shoreStepsFromPlanes(p,f=>{out=f;}),'pre',prepDone,()=>out);};
  if(!file){fromPlanes();return;}
  const t0=performance.now();
  file.then(bytes=>{if(disposed)return;if(!bytes){say('shore:file none');fromPlanes();return;}
   try{
   let out:ShoreField|null=null;
   sliced(shoreFileSteps(bytes,f=>{out=f;}),'file',f=>{if(f){say(`shore:file ok ${Math.round(performance.now()-t0)}ms`);prepDone(f);}else fromPlanes();},()=>out);}
   catch(e){say(`shore:file fail ${String((e as Error)?.message??e).slice(0,16)}`);fromPlanes();}},
   e=>{if(disposed)return;say(`shore:file fail ${String((e as Error)?.message??e).slice(0,16)}`);fromPlanes();});
 };
 try{prepare();}catch{prepState='off';}
 return {
  stats,
  /** The baked field on the CPU (null before the bake). */
  get field(){return cpu;},
  /** `done` runs when the strip and the field are in (at once for `&lag_shore=0` / a field made ahead; later while it is still being made). */
  bake(renderer:T.WebGLRenderer,scene:T.Scene,done?:(how:string)=>void){
   if(stats.baked)return;stats.baked=true;painter=renderer;const t0=performance.now();
   const finish=(f:ShoreField,how:string)=>{if(disposed)return;
    // `&shore_sum=1` (verification only): the field's checksum as made, before anything is uploaded / freed (scripts/dev/shore-browser-sum.cjs)
    try{if(typeof window!=='undefined'&&/[?&]shore_sum=1/.test(window.location.search)){const sum=shoreFieldSum(f);(window as unknown as {__fiShoreSum?:unknown}).__fiShoreSum={sum,how};say('shore:sum '+sum);}}catch{/* verification only */}
    const a=performance.now();apply(f);stats.path=how;stats.bakeMs=Math.round(performance.now()-t0);say(`shore:apply ${how} ${Math.round(performance.now()-a)}ms`);done?.(how);};
   const sync=()=>{let out:ShoreField|null=null;runShoreSync(shoreSteps(()=>sampleIslandHeights(renderer,scene),f=>{out=f;}));finish(out!,'sync');};
   if(!slicedOn()||townBakeCheck()){sync();return;}
   const gpu=()=>{if(disposed)return;const planes=townShore(NX,NZ);let out:ShoreField|null=null;
    // the top-down render must happen now (the scene as it is); the CPU work after it is sliced
    const src=planes?{b:planes,i:false}:{b:islandPixels(renderer,scene),i:true};
    sliced(shoreStepsFromPlanes(src.b,f=>{out=f;},{interleaved:src.i}),planes?'planes':'gpu',f=>{if(f)finish(f,planes?'planes':'gpu');else sync();},()=>out);};
   prepare();
   if(prepState==='ready'){const f=prepField!;prepField=null;finish(f,'ahead');return;}
   if(prepState==='run'){say('shore:wait');prepWait=f=>{if(f){prepField=null;finish(f,'ahead');}else gpu();};return;}
   gpu();
  },
  /** Debug A/B only (`__fi2.islandWater.enabled=false`): hides the strip and the field. */
  set enabled(on:boolean){group.visible=on;setIsleField(on?texture:null,null);},
  dispose(){disposed=true;prepCancel?.();prepCancel=null;prepField=null;prepWait=null;setIsleField(null,null);for(const g of geometries)g.dispose();geometries.length=0;material?.dispose();texture?.dispose();noise?.dispose();foam?.();foam=null;painter=null;group.clear();},
 };
}
/** What the bake draws (mem_slices, Town): the top-level ground objects (sampleIslandHeights shows exactly these). */
export function shoreGround(scene:T.Scene):T.Object3D[]{return scene.children.filter(isGround);}
/** Bytes of ground geometry the bake would upload now (not yet on the GPU: no upload mark on its position). */
export function shorePendingBytes(scene:T.Scene):number{
 let bytes=0;const seen=new Set<T.BufferGeometry>();
 for(const o of shoreGround(scene))o.traverse(c=>{const g=(c as T.Mesh).geometry as T.BufferGeometry|undefined;if(!(c as T.Mesh).isMesh||!g?.isBufferGeometry||seen.has(g)||!g.attributes.position||isUploaded(g.attributes.position))return;seen.add(g);
  bytes+=g.index?.array.byteLength??0;for(const k in g.attributes)bytes+=(g.attributes[k] as T.BufferAttribute).array?.byteLength??0;});
 return bytes;
}

/**
 * FAR-1 (Dec 17 2026, owner 209 / 210: flying off the coast and looking back, the town between the waterfront and the stadium was bare
 * ground): the island's FAR LAYER. One baked low-detail mesh per 100 m area tile (scripts/bake-island-far.cjs: the bake's own building /
 * structure pieces simplified by vertex clustering + one green lump per tree; no lamps / signs / props / ground overlays), ONE add-on
 * file per bake (/island/far/<sha16>.bin, pointer /island/far/current2.json; current.json = file v1, for pages from before Dec 30 2026), loaded once after the camera views are in use, in idle
 * time, and kept resident (whole island ~0.3-0.45 MB gzip, ~1.1-1.6 MB GPU).
 *
 * Runtime rule (lag_far, only inside the camera views' low views; Original / Close never draw it):
 *  - every tile whose nearest point is past NEAR (max(nearMin, nearK x the content distance), +hyst to come back) draws its far mesh, for
 *    the length of the content gate's render only (content.ts before / after): nothing else (shadow pass, mini-map, previews) sees it;
 *  - the far mesh is an UNDERLAY: drawn with a depth offset (polygonOffset: a GL state, no program change) and built from the real
 *    surfaces' cluster means (inside a convex building's hull), so where the detailed batches are drawn they cover it; past the content
 *    distance (where the gate hides the batches) it is what is seen. So a batch hidden or shown never uncovers empty ground: no pop from
 *    empty, no "loads it back" (the island is always there), and the detail / far swap happens over the same colours under the same lights;
 *  - while the far layer is ready the draw BUDGET (content.ts BUDGET) adds nothing past the content distance (it bought far detail
 *    batches for the look-back: now the far layer carries that view at 1 draw per tile): the saving goes to a cooler phone.
 * Material: ONE MeshStandardMaterial({vertexColors}) made from the scene's own class (the island's static-region materials have the
 * same defines: +0 shader programs, +1 material), no shadows cast / received, fog on (the low views' haze), no textures.
 * Like the rest of this chunk it imports nothing the first-load code uses: constructors come from the scene's own objects.
 */
export const FAR={/** m: tiles nearer than this never draw their far mesh (close up the clusters / lumps would show through gaps) */nearMin:45,
 /** x the content distance */nearK:.3,/** m of hysteresis to come back */hyst:10,/** s after the first low-view frame before the file is fetched (idle) */delay:2.5,
 /** a tile wholly inside this x the content distance is covered by the drawn detail: its far mesh is not drawn (saves its draw in town;
 FAR-2: .9 -> .6: a tile kept to well inside the detail, so a batch at the content edge always lands on a drawn stand-in) */cover:.6,
 /** polygon offset (depth units) that keeps the underlay behind the real surfaces */offF:2,offU:4,
 /** FAR-2 night: a lit-window face's albedo = its day albedo + its lit fraction x the town windows' glow colour x nightGain (the far
  *  layer has no emissive per vertex: at night its colours go to a 16-bit attribute read x 1/NIGHT_ONE, so an albedo can pass 1);
  *  the town's windows glow from the window material's own emissive (world.ts updateTrafficSignals: night only, 1.3); FAR-2 calibrated on
  *  far1/pictures/FAR2-night-calib2.jpg: 6 = the far rows as bright as the detailed lit windows (10 too hot) */nightGain:6,
 /** window material emissiveIntensity at / over which the far layer shows its lit rows (Sunset = Day for lights: 0 / dusk .26) */nightOn:.9,
 /** POP-1 (AUDIT-R2 F3: "at night the far town is dark blocks with no window glow"; FAR-2's own night sheet shows pale bands, not warm
  *  rows): the lit fraction x glow was added to the ALBEDO, which the night's dim blue light then multiplies (x ~0.1-0.3, tinted blue):
  *  the warm rows came out pale grey. Now the boost is divided by the light that face receives (the scene's own ambient / hemisphere /
  *  directional lights at the switch to night, per vertex normal, MeshStandardMaterial's Lambert: irradiance / pi), so a row's radiance
  *  is ~ its lit fraction x the windows' glow x nightK, whatever the night light: warm rows like the detailed windows' glow. Attribute
  *  values only (+0 programs, +0 uniforms). */nightK:1.2,/** floor of the light estimate (no divide by ~0 on an unlit face) */nightFloor:.03,
 /** s between scene re-walks while no glowing window material has been found (the window chunks may stream in after the far load) */rewalk:2,
 /** FAR-4 (owner Dec 18 + AUDIT-R3 E "pale cream / lilac rows"): the night colours are re-made when the scene's light moved by more than
  *  this (max relative change of the summed light) AND has settled (< nightSettle change over the last scan): POP-1 made them ONCE at
  *  the switch, i.e. against the SUNSET / day lights still fading out (islandLighting.ts lerps for ~2.9 s while the windows jump to
  *  1.3 at once): the boost was divided by a light ~3-4x brighter and warmer than the night's, so the rows came out at ~1/3 of the glow,
  *  tinted by night / sunset = blue: pale lilac-cream. */nightRe:.04,nightSettle:.01,
 /** FAR-4: the window MASK = lit fraction ^ nightPow (a far face averages lit panes with wall: half the far rows are 13-37 % lit, and
  *  at that fraction the moonlit wall's lavender out-weighed the glow (B > G); the eye reads lit panes as warm points, not as their
  *  average): .5 lifts a 25 % row to 50 %, a fully lit face stays 1 */nightPow:.5,
 /** FAR-4 (C, cost): far members drawn as contiguous RUNS of their super tile's vertex list (one draw per run): a member that is off
  *  only because it is wholly inside the drawn detail (FAR.cover) is bridged (an underlay behind drawn detail: triangles, no draw);
  *  a member off because it is NEAR the camera (lumps would show through gaps close up) splits the run. */bridge:true} as const;
/** FAR-4 (B): three's comic light chunk, grade 1 (lib/graphics/comicLook.ts comicLightsChunk + COLOR_POST, the live look): the far
 *  material is a MeshStandardMaterial in the island renderer, so it is lit by the SAME patched chunk. Mirrored here (this chunk may not
 *  import comicLook: first-load module); tests/camviews-core.cjs 26b pins these to comicLook's own exports / source. */
export const COMIC_FAR={shade:[.74,.77,1.32] as [number,number,number],fill:1.18,flat:.45,band:[.06,.26],bandW:[.45,.55],bounce:[1,.72,.45] as [number,number,number],bounceK:.075,sat:1.12,minNL:.25};
/** FAR-LAND (Dec 24 2026, the black blocks): how strongly a material really glows. three's default is emissiveIntensity 1 with a BLACK
 *  emissive (every plain island material): read by intensity alone it was "night" at noon. */
export const glowOf=(m:{emissiveIntensity:number;emissive:{r:number;g:number;b:number}})=>m.emissiveIntensity*Math.max(m.emissive.r,m.emissive.g,m.emissive.b);
/** Is the comic look on (comicLook.ts comicOn, read the same way: the build's default + ?look=)? */
export function farComic(q=typeof location==='undefined'?'':location.search){let d=false;try{d=process.env.NEXT_PUBLIC_LOOK_DEFAULT==='comic';}catch{/* no process */}try{const l=new URLSearchParams(q).get('look');return l==='comic'||(d&&l!=='classic');}catch{return false;}}
const NIGHT_ONE=2048;
export const FAR_MAGIC=0x31464946;// 'FIF1'
/** The far distance (m) for a content distance D. */
export function farNear(D:number){return Math.max(FAR.nearMin,D*FAR.nearK);}
/** Pure (tests/camviews-core.cjs 24a): is a tile drawn this rebuild? `edge` / `out` = horizontal distance (m) from the camera to the
 *  nearest / farthest point of the tile's box; `cover` = the distance the detailed batches reach (FAR.cover x D): a tile wholly inside it is
 *  drawn by its detail (nothing to stand in for). Hysteresis on both edges. */
export function farTileOn(was:boolean,edge:number,near:number,out=Infinity,cover=0,hyst:number=FAR.hyst){return was?edge>near&&out>cover:edge>near+hyst&&out>cover+hyst;}
export type FarMember={k:string;s:number;n:number;b:[number,number,number,number];t:number};
/** One draw unit: a SUPER tile (3 x 3 area tiles) with its member 100 m tiles as contiguous vertex runs. */
export type FarTile={k:string;n:number;c:[number,number,number];h:[number,number,number];r:number;pos:Int16Array;nrm:Int8Array;col:Uint8Array;/** FAR-2: lit-window fraction per vertex (0-255), null in a file without it */gw:Uint8Array|null;m:FarMember[]};
type FarHead={z:number[];tiles:{k:string;n:number;c:[number,number,number];h:[number,number,number];r:number;f?:1;g?:1;m:FarMember[]}[]};
/** A v2 file (scripts/bake-island-far.cjs farLanes), a super tile at a time (2 ms each on a Mac, 20 for all): the lists of v1, bit for bit, on their own memory. */
export function* farSteps(buf:ArrayBuffer,head:FarHead,o0:number):Generator<FarTile>{
 const B=new Uint8Array(buf),at:number[]=[],end:number[]=[];let o=o0;for(const n of head.z){at.push(o);o+=n;end.push(o);}if(head.z.length!==15||o!==B.length)throw new Error('far: lanes');
 const list=new Int32Array(251);/** 0 the next new one, 1..250 one of the last 250 used, 255 further back; `fresh(id)` reads a new one */
 const ids=(n:number,lane:number,fresh:()=>void)=>{const out=new Int32Array(n);let a=at[lane],len=0,nx=0;for(let i=0;i<n;i++){const c=B[a++];let v:number,k:number;
   if(c&&c<255){if(c>len)throw new Error('far: id');v=list[c-1];k=c-1;}else{if(c){v=nx-(B[at[1]++]|B[at[2]++]<<8|B[at[3]++]<<16);if(!(v>=0&&v<nx))throw new Error('far: id');}else{v=nx++;fresh();}k=Math.min(len,249);if(len<250)len++;}
   for(;k>0;k--)list[k]=list[k-1];list[0]=v;out[i]=v;}at[lane]=a;return out;};
 for(const t of head.tiles){const n=t.n,p:number[]=[],q:number[]=[],w:number[]=[],l=[0,0,0];let s=0;for(const m of t.m){if(m.s!==s)throw new Error('far: members '+t.k);s+=m.n;}if(s!==n)throw new Error('far: members '+t.k);
  const P=ids(n,0,()=>{for(let d=0;d<3;d++){const z=B[at[4+d*2]++]|B[at[5+d*2]++]<<8;l[d]=(l[d]+((z>>>1)^-(z&1)))<<16>>16;p.push(l[d]);}}),N=ids(t.f?n/3:n,10,()=>{for(let d=0;d<3;d++)q.push(B[at[11]++]);}),C=ids(n,12,()=>{for(let d=0;d<3;d++)w.push(B[at[13]++]);});
  const pos=new Int16Array(n*3),nrm=new Int8Array(n*3),col=new Uint8Array(n*3);for(let i=0,j=0;i<n;i++)for(let d=0;d<3;d++,j++){pos[j]=p[P[i]*3+d];nrm[j]=q[N[t.f?Math.floor(i/3):i]*3+d];col[j]=w[C[i]*3+d];}
  yield {k:t.k,n,c:t.c,h:t.h,r:t.r,m:t.m,pos,nrm,col,gw:t.g?B.slice(at[14],at[14]+=n):null};}
 for(let i=0;i<15;i++)if(at[i]!==end[i])throw new Error('far: lane '+i);
}
/** Pure (tests 24b): the far file (after gunzip) -> super tiles with typed-array VIEWS on `buf` (no copies). Throws on a bad file. */
/** ?cove=1: the south cove's trees and houses stand on the raised bank (some 300 corners, up to 2.3 m). */
export function liftFar(t:FarTile,up:(x:number,z:number)=>number){for(let i=0;i<t.n*3;i+=3){const x=t.c[0]+t.pos[i]/32767*t.h[0],z=t.c[2]+t.pos[i+2]/32767*t.h[2];if((x<-130||x>60||z<85||z>245)&&!(x<-400&&x>-424&&z>-182&&z<118/* ?shore=1: the palms of the west beach that went up */))continue;const l=up(x,z);if(l>.05)t.pos[i+1]=Math.min(32767,Math.round(t.pos[i+1]+l/t.h[1]*32767));}}
export function parseFar(buf:ArrayBuffer):FarTile[]{
 const dv=new DataView(buf);if(buf.byteLength<8||dv.getUint32(0,true)!==FAR_MAGIC)throw new Error('far: magic');const hl=dv.getUint32(4,true),o0=8+hl;
 const head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,hl))) as {v:number;tiles:{k:string;n:number;c:[number,number,number];h:[number,number,number];r:number;p:number;nr:number;cl:number;gw?:number;m:FarMember[]}[]};
 if(head.v===2){const out:FarTile[]=[];for(const t of farSteps(buf,head as unknown as FarHead,o0))out.push(t);return out;}
 if(head.v!==1)throw new Error('far: version '+head.v);
 return head.tiles.map(t=>{const end=Math.max(o0+t.cl+t.n*3,t.gw!==undefined?o0+t.gw+t.n:0);if(end>buf.byteLength||(o0+t.p)%2)throw new Error('far: bounds '+t.k);let s=0;for(const m of t.m){if(m.s!==s)throw new Error('far: members '+t.k);s+=m.n;}if(s!==t.n)throw new Error('far: members '+t.k);
  return {k:t.k,n:t.n,c:t.c,h:t.h,r:t.r,m:t.m,pos:new Int16Array(buf,o0+t.p,t.n*3),nrm:new Int8Array(buf,o0+t.nr,t.n*3),col:new Uint8Array(buf,o0+t.cl,t.n*3),gw:t.gw!==undefined?new Uint8Array(buf,o0+t.gw,t.n):null};});}
/** Pure (tests 24e): the night colours of one super tile: day albedo (u8) + lit fraction x glow (linear rgb) x gain, in 1/NIGHT_ONE units. */
export function nightColours(col:Uint8Array,gw:Uint8Array|null,glow:[number,number,number],gain:number,out=new Uint16Array(col.length),nrm?:Int8Array|null,light?:((nx:number,ny:number,nz:number)=>[number,number,number])|null,sat=1){
 /* FAR-4: the comic COLOR_POST raises the albedo's saturation (x sat round its luminance, linear in the albedo): the boost is pre-divided
    so the row's glow comes out at the windows' own hue (else the boost's saturation grows and the base's does not) */
 const a=[0,0,0];
 for(let v=0,i=0;i<col.length;v++,i+=3){const f=gw?(light?Math.pow(gw[v]/255,FAR.nightPow):gw[v]/255)*gain:0;
  /* POP-1: with the light estimate, the boost is per unit of light received (see FAR.nightK) */const L=f>0&&light&&nrm?light(nrm[i]/127,nrm[i+1]/127,nrm[i+2]/127):null;
  for(let k=0;k<3;k++)a[k]=L?f*glow[k]/Math.max(FAR.nightFloor,L[k]):f*glow[k];const l=a[0]*.2126+a[1]*.7152+a[2]*.0722;
  for(let k=0;k<3;k++)out[i+k]=Math.min(65535,Math.max(0,Math.round((col[i+k]/255+l+(a[k]-l)/sat)*NIGHT_ONE)));}return out;}
/** Pure (tests/camviews-core.cjs 24g): the Lambert irradiance / pi a MeshStandardMaterial face with normal n receives from `lights`
 *  (three's own sums: ambient + hemisphere mix + directional dot(n, l); colours already x intensity). */
export type LightSum={amb:[number,number,number];hemi:{sky:[number,number,number];ground:[number,number,number];d:[number,number,number]}[];dir:{c:[number,number,number];d:[number,number,number]}[]};
export function lightAt(S:LightSum,nx:number,ny:number,nz:number):[number,number,number]{const o:[number,number,number]=[S.amb[0],S.amb[1],S.amb[2]];
 for(const h of S.hemi){const w=.5*(nx*h.d[0]+ny*h.d[1]+nz*h.d[2])+.5;for(let k=0;k<3;k++)o[k]+=h.ground[k]+(h.sky[k]-h.ground[k])*w;}
 for(const l of S.dir){const d=Math.max(0,nx*l.d[0]+ny*l.d[1]+nz*l.d[2]);for(let k=0;k<3;k++)o[k]+=l.c[k]*d;}
 for(let k=0;k<3;k++)o[k]/=Math.PI;return o;}
/** Pure (tests 26a): the same irradiance / pi under the COMIC light chunk (grade 1, the live look; comicLook.ts comicLightsChunk): the
 *  hemisphere fill flattened toward its mean (.45) and tinted COMIC_SHADE x 1.18 (lavender: Lambert under-counted blue by ~1.5x and
 *  over-counted red, which is what tinted the rows lilac); the sun cut into bands (0 / .45 / 1 at N.L .06 / .26, then x N.L / max(N.L,
 *  .25)); the warm bounce on shaded upright faces. A far face receives no shadows (its band only). */
export function lightAtComic(S:LightSum,nx:number,ny:number,nz:number):[number,number,number]{const C=COMIC_FAR,o:[number,number,number]=[S.amb[0],S.amb[1],S.amb[2]];let bo:[number,number,number]=[0,0,0];
 for(const l of S.dir){const nl=Math.max(0,nx*l.d[0]+ny*l.d[1]+nz*l.d[2]),cB=(nl>=C.band[0]?C.bandW[0]:0)+(nl>=C.band[1]?C.bandW[1]:0),up=Math.max(0,Math.min(1,1-Math.abs(ny)*1.4));
  for(let k=0;k<3;k++){o[k]+=l.c[k]*cB*nl/Math.max(nl,C.minNL);bo[k]+=l.c[k]*C.bounce[k]*C.bounceK*(1-cB)*up;}}
 for(const h of S.hemi){const w=.5*(nx*h.d[0]+ny*h.d[1]+nz*h.d[2])+.5;for(let k=0;k<3;k++){const cH=h.ground[k]+(h.sky[k]-h.ground[k])*w,cM=(h.sky[k]+h.ground[k])*.5;o[k]+=(cH+(cM-cH)*C.flat)*C.shade[k]*C.fill+bo[k];}bo=[0,0,0];}
 for(let k=0;k<3;k++)o[k]/=Math.PI;return o;}
/** Pure (tests 26a): the row's on-screen radiance (before tone mapping / haze) for a far vertex: what the shader makes of the night colour
 *  (albedo = night colour, the comic saturation lift, x the light received). */
export function farRadiance(night:readonly number[],L:readonly number[],sat=1):[number,number,number]{const a=night.map(v=>v/NIGHT_ONE),l=a[0]*.2126+a[1]*.7152+a[2]*.0722;return [0,1,2].map(k=>Math.max(0,l+(a[k]-l)*sat)*L[k]) as [number,number,number];}
/** Pure (tests 26c): one super tile's far members as draw RUNS [first, last] (member indices, inclusive): a run starts at an ON member and
 *  goes on through ON members and `bridge` members (off, wholly inside the drawn detail: an underlay, harmless); it ends before any other
 *  member (off because near the camera); trailing bridges are dropped. */
export function superRuns(on:readonly boolean[],bridge:readonly boolean[]):[number,number][]{const r:[number,number][]=[];let a=-1,last=-1;
 for(let i=0;i<on.length;i++){if(on[i]){if(a<0)a=i;last=i;}else if(!(bridge[i]&&a>=0)){if(a>=0)r.push([a,last]);a=-1;}}if(a>=0)r.push([a,last]);return r;}
/** Pure (tests 24d): which meshes of one super tile draw: 'all' (every member far: ONE draw) or the far members' own ranges. */
/** FAR-4: the largest relative change between two light sums (summed over the lights: a light-level measure) */
export function lightDiff(a:LightSum,b:LightSum){const t=(s:LightSum)=>{const o=[...s.amb];for(const h of s.hemi)for(let k=0;k<3;k++)o[k]+=(h.sky[k]+h.ground[k])/2;for(const l of s.dir)for(let k=0;k<3;k++)o[k]+=l.c[k];return o;};const x=t(a),y=t(b);let m=0;for(let k=0;k<3;k++)m=Math.max(m,Math.abs(x[k]-y[k])/Math.max(.02,y[k]));return m;}
export function superDraw(on:readonly boolean[]):'all'|'some'|'none'{let k=0;for(const v of on)if(v)k++;return k===on.length&&k>0?'all':k?'some':'none';}

type V3={x:number;y:number;z:number};
type Obj={name:string;visible:boolean;isMesh?:boolean;geometry?:{constructor:unknown;attributes:Record<string,{constructor:unknown}>};material?:unknown;children:Obj[];parent:Obj|null;
 castShadow?:boolean;receiveShadow?:boolean;frustumCulled?:boolean;matrixAutoUpdate?:boolean;renderOrder?:number;position:V3&{set(x:number,y:number,z:number):unknown};scale:V3&{set(x:number,y:number,z:number):unknown};
 updateMatrix?():void;updateMatrixWorld?(f?:boolean):void;add?(o:Obj):void;remove?(o:Obj):void;userData:Record<string,unknown>};
type Ptr={format?:string;v?:number}&Record<string,{bakeId:string;file:string;bytes:number;raw:number;tiles:number;tris:number;gpu:number}|unknown>;

export function createFarLayer(o:{phone:boolean;fetchImpl?:typeof fetch;/** FAR-4: the comic light chunk lights the far material (farComic()) */comic?:boolean}){
 const S={state:'idle' as 'idle'|'wait'|'loading'|'ready'|'failed',why:'',world:'',bytes:0,raw:0,gpu:0,tris:0,tiles:0,drawn:0,drawnTris:0,supers:0,loadMs:0,on:false,wait:0,/** FAR-2: the lit-window colours are on (night) + their GPU bytes */night:false,nightGpu:0,/** POP-1: the night colours were made against the scene's lights */nightLit:false,/** FAR-4: night colour re-makes (light settled after the switch) */nightMade:0,/** tiles whose far mesh is drawn (by key) */shown:new Set<string>()};
 type M={k:string;m:Obj;x0:number;x1:number;z0:number;z1:number;t:number};type Geo0={setAttribute(n:string,a:unknown):unknown};
 type T={k:string;runs:Obj[];mk:(i:number)=>Obj;mem:M[];geos:Geo0[];ca:unknown;cn:(Record<string,unknown>&{array:Uint16Array})|null;col:Uint8Array;gw:Uint8Array|null;nrm:Int8Array};let tiles:T[]=[],group:Obj|null=null,mat:{dispose?():void;color?:{setScalar(v:number):unknown}}|null=null;
 const tdata=new Map<string,FarTile>();type EM={emissiveIntensity:number;emissive:{r:number;g:number;b:number}};let emis:EM[]=[],AttrK:(new(a:ArrayLike<number>,s:number,n?:boolean)=>unknown)|null=null,gain:number=FAR.nightGain,sc0:Obj|null=null,rewalkT=0;
 /** POP-1 (F3): the island's emissive vertex-colour materials (the window paint glows 1.3 at night); re-walked (each FAR.rewalk s) while none
  *  glows, so window chunks that stream in after the far file are still found */
 function findEmis(sc:Obj){const seen=new Set<unknown>(emis);const w2=(n:Obj)=>{if(n.isMesh&&n.name.startsWith('island-chunk')){const q=n.material as (EM&{vertexColors?:boolean})|undefined;if(q&&!Array.isArray(q)&&q.vertexColors&&q.emissive&&!seen.has(q)){seen.add(q);emis.push(q);}}for(const c of n.children)w2(c);};w2(sc);}
 /** POP-1 (F3): the scene's lights now (colour x intensity, world directions) for lightAt */
 let lights:Obj[]|null=null,usedL:LightSum|null=null,prevL:LightSum|null=null,glowNow:[number,number,number]=[0,0,0];
 /** FAR-4: the lights are found once (one scene walk), then only read (a few numbers per scan) */
 function lightSum(sc:Obj):LightSum|null{if(!lights){lights=[];const f=(q:Obj)=>{if((q as unknown as {isLight?:boolean}).isLight)lights!.push(q);for(const c of q.children)f(c);};f(sc);}
  const root={visible:true,children:lights} as unknown as Obj;return sumLights(root);}
 /** the lights in `sc.children` (a flat list; one hidden by itself or a parent does not count) */
 function sumLights(sc:Obj):LightSum|null{const S:LightSum={amb:[0,0,0],hemi:[],dir:[]};let n=0;type L={isLight?:boolean;visible:boolean;intensity:number;color:{r:number;g:number;b:number};groundColor?:{r:number;g:number;b:number};type?:string;matrixWorld:{elements:ArrayLike<number>};target?:{matrixWorld:{elements:ArrayLike<number>}};children:Obj[]};
  const w=(o:Obj)=>{const l=o as unknown as L;for(let q:Obj|null=o;q;q=q.parent)if(!q.visible)return;if(l.isLight){const c:[number,number,number]=[l.color.r*l.intensity,l.color.g*l.intensity,l.color.b*l.intensity];const e=l.matrixWorld.elements;
    if(l.type==='AmbientLight'){for(let k=0;k<3;k++)S.amb[k]+=c[k];n++;}
    else if(l.type==='HemisphereLight'&&l.groundColor){const q=Math.hypot(e[12],e[13],e[14])||1;S.hemi.push({sky:c,ground:[l.groundColor.r*l.intensity,l.groundColor.g*l.intensity,l.groundColor.b*l.intensity],d:[e[12]/q,e[13]/q,e[14]/q]});n++;}
    else if(l.type==='DirectionalLight'&&l.target){const t=l.target.matrixWorld.elements,dx=e[12]-t[12],dy=e[13]-t[13],dz=e[14]-t[14],q=Math.hypot(dx,dy,dz)||1;S.dir.push({c,d:[dx/q,dy/q,dz/q]});n++;}}
   };for(const c of sc.children)w(c);return n?S:null;}
 /** FAR-2: night on / off (the window material's own glow), each scan; the 16-bit night colours are made on the first night only */
 function night(dt=0){let e:EM|null=null;for(const m of emis)if(!e||glowOf(m)>glowOf(e))e=m;let on=!!e&&glowOf(e)>=FAR.nightOn;
  if(!on&&sc0&&(rewalkT-=dt)<=0){rewalkT=FAR.rewalk;findEmis(sc0);for(const m of emis)if(!e||glowOf(m)>glowOf(e))e=m;on=!!e&&glowOf(e)>=FAR.nightOn;}
  if(on&&e)glowNow=[e.emissive.r*e.emissiveIntensity,e.emissive.g*e.emissiveIntensity,e.emissive.b*e.emissiveIntensity];
  if(on===S.night){/* FAR-4: re-made once the night light has settled away from the light they were made against */
   if(on&&usedL&&sc0){const ls=lightSum(sc0);if(ls){const settled=!!prevL&&lightDiff(ls,prevL)<FAR.nightSettle;prevL=ls;if(settled&&lightDiff(ls,usedL)>FAR.nightRe)make(ls);}}return;}
  S.night=on;const ls=on&&sc0?lightSum(sc0):null;S.nightLit=!!ls;prevL=ls;if(on)make(ls);else{jobs=[];show(false);}}
 /** FAR-LAND: the colours drawn: the night's only once every tile has its own (they share one material: day bytes x 1/2048 = black) */
 let lit=false;function show(on:boolean){lit=on;for(const t of tiles)for(const g of t.geos)g.setAttribute('color',on?t.cn:t.ca);mat?.color?.setScalar(on?1/NIGHT_ONE:1);}
 /** FAR-LAND: ONE super tile's night colours a scan (all 150,000 vertices in one frame were a freeze at nightfall on a slow phone) */
 let jobs:T[]=[],paint:(t:T)=>void=()=>{};function step(){const t=jobs.shift();if(!t)return;paint(t);if(!jobs.length&&S.night&&!lit)show(true);}
 /** the night colours of every tile against `ls` (in place after the first: one GPU re-upload, no new buffers) */
 function make(ls:LightSum|null){usedL=ls;S.nightMade++;const sat=o.comic?COMIC_FAR.sat:1,lf=ls?(x:number,y:number,z:number)=>(o.comic?lightAtComic:lightAt)(ls,x,y,z):null;
  const K=AttrK;if(!K)return;jobs=[...tiles];paint=t=>{const arr=nightColours(t.col,t.gw,glowNow,ls?FAR.nightK:gain,t.cn&&t.cn.array.length===t.col.length?t.cn.array:undefined/* freed after its upload (geometryCopies.ts): a new one */,t.nrm,lf,sat);if(t.cn)t.cn.array=arr;
   if(!t.cn){t.cn=new K(arr,3,false) as T['cn'];S.nightGpu+=t.col.length*2;}else (t.cn as unknown as {needsUpdate:boolean}).needsUpdate=true;};}
 async function load(sc:Obj,world:string){S.state='loading';S.world=world;const t0=performance.now();
  try{const f=o.fetchImpl??fetch;const ask=(n:string)=>f('/island/far/'+n,{cache:'no-cache'});let pr=await ask('current2.json');if(!pr.ok)pr=await ask('current.json')/* the site went back to the release before: file v1 */;if(!pr.ok)throw new Error('no pointer');const ptr=await pr.json() as Ptr;
   const e=(ptr[world]??ptr.comic) as {file:string;bytes:number;raw:number;gpu:number;tris:number}|undefined;if(!e||typeof e.file!=='string')throw new Error('no far for '+world);
   const r=await f(e.file);if(!r.ok||!r.body)throw new Error('fetch '+r.status);const ds=new (globalThis as unknown as {DecompressionStream:new(f:string)=>TransformStream})['DecompressionStream']('gzip');
   const buf=await new Response(r.body.pipeThrough(ds)).arrayBuffer();/* a v2 file: a super tile a turn, so that a slow phone draws in between */const hl=new DataView(buf).getUint32(4,true),h2=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,hl))) as FarHead&{v:number};let list:FarTile[]=[];
   if(h2.v===2)for(const t of farSteps(buf,h2,8+hl)){list.push(t);await new Promise<void>(go=>setTimeout(go,0));}else{list=parseFar(buf);/* FAR-LAND: own copies: the file's buffer goes, and the positions' CPU copy with the first upload (geometryCopies.ts) */for(const t of list){t.pos=t.pos.slice();t.nrm=t.nrm.slice();t.col=t.col.slice();t.gw=t.gw&&t.gw.slice();}}
   {const up=(globalThis as {__fiCove?:{bank?:(x:number,z:number)=>number}}).__fiCove?.bank;if(up)for(const t of list)liftFar(t,up);const U=(globalThis as {__fiShore?:{raiseFar(t:FarTile,at:(x:number,z:number)=>number):void;townLift(x:number,z:number):number}|null}).__fiShore;if(U)for(const t of list)U.raiseFar(t,U.townLift);}/* ?cove=1, ?shore=1 */
   // constructors from the scene's own objects (this chunk imports no three)
   let proto:Obj|null=null,pmat:{constructor:new(p?:Record<string,unknown>)=>unknown;type?:string}|null=null,grpC:(new()=>Obj)|null=null;
   const walk=(n:Obj)=>{if((n as unknown as {type?:string}).type==='Group'&&!grpC)grpC=(n as unknown as {constructor:new()=>Obj}).constructor;if(proto&&pmat&&grpC)return;if(n.isMesh&&n.name.startsWith('island-chunk')&&n.geometry?.attributes?.position){if(!proto)proto=n;const m=n.material as {type?:string}|undefined;if(!pmat&&m&&!Array.isArray(m)&&m.type==='MeshStandardMaterial')pmat=m as never;}for(const c of n.children)walk(c);};walk(sc);
   if(!proto||!pmat||!grpC)throw new Error('no island chunk yet');const P=proto as Obj;
   /* FAR-2: the island's emissive vertex-colour materials (the window paint is the one that glows 1.3 at night) */
   sc0=sc;findEmis(sc);
   const MeshC=(P as unknown as {constructor:new(g:unknown,m:unknown)=>Obj}).constructor,GeoC=P.geometry!.constructor as new()=>{setAttribute(n:string,a:unknown):unknown;boundingSphere:unknown;boundingBox:unknown;computeBoundingSphere():void},
    AttrC=P.geometry!.attributes.position.constructor as new(a:ArrayLike<number>,s:number,n?:boolean)=>unknown;AttrK=AttrC;const
    m=new (pmat as {constructor:new(p?:Record<string,unknown>)=>Record<string,unknown>}).constructor({vertexColors:true,roughness:.85,metalness:0,polygonOffset:true,polygonOffsetFactor:FAR.offF,polygonOffsetUnits:FAR.offU});
   m.name='island-far';mat=m as {dispose?():void};
   const root=new (grpC as new()=>Obj)();root.name='island-far';root.visible=false;root.userData.far=1;
   type Geo={setAttribute(n:string,a:unknown):unknown;setDrawRange(s:number,n:number):void;boundingSphere:{center:V3&{set(x:number,y:number,z:number):unknown};radius:number}|null;computeBoundingSphere():void};
   for(const t of list){const pa=new AttrC(t.pos,3,true),na=new AttrC(t.nrm,3,true),ca=new AttrC(t.col,3,true),geos:Geo0[]=[];let self:T|null=null;const mk=(name:string,s:number,n:number,b:[number,number,number,number]|null)=>{
     /* every mesh of a super tile shares its three attributes (one GPU buffer each); a member draws its own vertex range */
     const g=new GeoC() as unknown as Geo;g.setAttribute('position',pa);g.setAttribute('normal',na);g.setAttribute('color',lit&&self?.cn||ca/* FAR-LAND: a run made at night takes the night colours (day bytes x 1/2048 = black) */);g.setDrawRange(s,n);const g0=geos[0] as unknown as {boundingSphere:{clone():Geo['boundingSphere']}}|undefined;if(g0?.boundingSphere)g.boundingSphere=g0.boundingSphere.clone();/* the positions may be freed by now */else g.computeBoundingSphere();geos.push(g);
     if(b&&g.boundingSphere){/* the member's own sphere, in the super tile's unit space (the mesh scale maps it; three scales the radius by the largest axis) */const hm=Math.max(t.h[0],t.h[1],t.h[2]);
      g.boundingSphere.center.set(((b[0]+b[2])/2-t.c[0])/t.h[0],0,((b[1]+b[3])/2-t.c[2])/t.h[2]);g.boundingSphere.radius=Math.hypot((b[2]-b[0])/2,t.h[1],(b[3]-b[1])/2)/hm;}
     const ms=new MeshC(g,m);ms.name=name;/* never hit by the game's ray casts (three's Raycaster ignores `visible`) */(ms as unknown as {raycast:()=>void}).raycast=()=>{};ms.castShadow=false;ms.receiveShadow=false;ms.position.set(t.c[0],t.c[1],t.c[2]);ms.scale.set(t.h[0],t.h[1],t.h[2]);ms.matrixAutoUpdate=false;ms.updateMatrix?.();ms.visible=false;root.add!(ms);return ms;};
    /* FAR-4 (C): run meshes made on demand (usually ONE per super tile: its far members as one contiguous vertex range) */
    const mem:M[]=t.m.map(q=>({k:q.k,m:null as unknown as Obj,x0:q.b[0],z0:q.b[1],x1:q.b[2],z1:q.b[3],t:q.n/3})),runs:Obj[]=[],tk=t.k,tm=t.m;
    const mkRun=(i:number)=>{while(runs.length<=i){const r=mk('island-far-'+tk+'-r'+runs.length,0,t.n,null);r.userData.run=1;runs.push(r);}return runs[i];};void tm;
    tdata.set(t.k,t);self={k:t.k,runs,mk:mkRun,mem,geos,ca,cn:null,col:t.col,gw:t.gw,nrm:t.nrm};tiles.push(self);S.tris+=t.n/3;S.gpu+=t.n*12;S.tiles+=mem.length;}
   sc.add!(root);root.updateMatrixWorld?.(true);group=root;S.supers=tiles.length;S.bytes=e.bytes;S.raw=buf.byteLength;S.state='ready';S.loadMs=Math.round(performance.now()-t0);
  }catch(err){S.state='failed';S.why=String((err as Error)?.message??err).slice(0,120);}}
 return {S,
  /** Per low-view frame: starts the load once (after FAR.delay s of low views). `world` = 's2' on the new-stadium island. */
  tick(sc:Obj,world:string,dt:number){if(S.state==='idle'){S.state='wait';S.wait=FAR.delay;}if(S.state==='wait'){S.wait-=dt;if(S.wait<=0){S.state='loading';const go=()=>{void load(sc,world);};const ric=(globalThis as {requestIdleCallback?:(f:()=>void,o?:{timeout:number})=>void}).requestIdleCallback;if(ric)ric(go,{timeout:1500});else setTimeout(go,0);}}},
  /** Each content rebuild (0.25 s): which tiles draw. */
  scan(cx:number,cz:number,D:number,dt=.25){if(S.state!=='ready')return;night(dt);step();const near=farNear(D);let n=0,tr=0;const on:boolean[]=[],br:boolean[]=[];
   for(const t of tiles){on.length=0;br.length=0;for(const q of t.mem){const dx=Math.max(q.x0-cx,0,cx-q.x1),dz=Math.max(q.z0-cz,0,cz-q.z1),ox=Math.max(cx-q.x0,q.x1-cx),oz=Math.max(cz-q.z0,q.z1-cz),ed=Math.hypot(dx,dz),v=farTileOn(S.shown.has(q.k),ed,near,Math.hypot(ox,oz),D*FAR.cover);on.push(v);br.push(FAR.bridge&&!v&&ed>near+FAR.hyst);if(v){S.shown.add(q.k);tr+=q.t;}else S.shown.delete(q.k);}
    const rs=superRuns(on,br),td=tdata.get(t.k)!;rs.forEach(([a,b],i)=>{const m=t.mk(i),g=(m as unknown as {geometry:{setDrawRange(s:number,n:number):void;boundingSphere:{center:{set(x:number,y:number,z:number):unknown};radius:number}|null}}).geometry,A=td.m[a],B=td.m[b];
      g.setDrawRange(A.s,B.s+B.n-A.s);let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(let j=a;j<=b;j++){const q=td.m[j].b;x0=Math.min(x0,q[0]);z0=Math.min(z0,q[1]);x1=Math.max(x1,q[2]);z1=Math.max(z1,q[3]);}
      if(g.boundingSphere){const hm=Math.max(td.h[0],td.h[1],td.h[2]);g.boundingSphere.center.set(((x0+x1)/2-td.c[0])/td.h[0],0,((z0+z1)/2-td.c[2])/td.h[2]);g.boundingSphere.radius=Math.hypot((x1-x0)/2,td.h[1],(z1-z0)/2)/hm;}
      for(let j=a;j<=b;j++)if(!on[j])tr+=t.mem[j].t;m.visible=true;n++;});for(let i=rs.length;i<t.runs.length;i++)t.runs[i].visible=false;}
   S.drawn=n;S.drawnTris=tr;},
  /** Is the far layer drawing at (x, z)? (pop counter: a batch shown over a drawn tile is a refinement, not a pop from empty) */
  covers(x:number,z:number){if(S.state!=='ready'||!S.on)return false;/* FAR-2: the 100 m tile under (x, z) drawn = the batch replaces its tile's stand-in (a mixed batch's centre can sit outside its tile's far box) */if(S.shown.has('t'+Math.floor(x/100)+'_'+Math.floor(z/100)))return true;for(const t of tiles)for(const q of t.mem)if(x>=q.x0-1&&x<=q.x1+1&&z>=q.z0-1&&z<=q.z1+1&&S.shown.has(q.k))return true;return false;},
  ready:()=>S.state==='ready',
  /** test seam (picture runs): the night gain; drops the made night colours */tune(q:{gain?:number}){if(q.gain!==undefined){gain=q.gain;for(const t of tiles)t.cn=null;S.nightGpu=0;if(S.night){show(false);S.night=false;night();}}},
  /** Around the gated render only. */
  before(){if(group&&S.state==='ready'){group.visible=true;S.on=true;}},after(){if(group)group.visible=false;},
  /** the low views stopped drawing */off(){S.on=false;},
  dispose(){if(group?.parent)group.parent.remove!(group);mat?.dispose?.();tiles=[];tdata.clear();lights=null;usedL=prevL=null;group=null;sc0=null;emis=[];S.state='idle';}};
}
export type FarLayer=ReturnType<typeof createFarLayer>;

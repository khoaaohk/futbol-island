/**
 * SAND-5 (Dec 21 2026, `lag_sand`): ONE simulation of sand and water, on the GPU (WebGL2, ping-pong 32-bit targets), at 4-8 cm cells
 * over any rectangle of beach. It is made to replace the 12.5 cm CPU grid (sandSim.ts) AND the GPU detail layer over it
 * (sandDetail.ts): there is no second sand field that can disagree. Rules: sandPhysicsGlsl.ts. GPU-free parts: sandPhysicsCore.ts.
 *
 * TOOLS DO NOT WAIT FOR A STEP: advance() first stamps the strokes that came in since the last frame on the current field, on both show
 * textures (so the blend cannot hide them) and on the CPU copy. A stroke is in the very next picture, also while the sim rests.
 * A step is 1/30 s: a few water sub-steps (2 passes each; more only while a giant wave stands deep), 1 long-slide pass, 1 sand
 * pass, then the "show" textures. The view draws at any rate: it samples the last two shows and blends by `mix`.
 * COST is bounded by tiles of 32 x 32 cells: only tiles where water moves, sand slides or a tool worked are drawn (instanced quads,
 * one draw a pass). A calm sea and an untouched castle cost nothing: advance() then does no GPU work at all.
 * The CPU knows the field from a small copy (1 texel per 4 x 4 cells) fetched without waiting (PIXEL_PACK buffer + fence), about five
 * times a second while something moves: it drives the tiles, picking, colliders, floating things and "is the goal wet".
 */
import * as T from 'three';
import {PHYS_SEA,FLOOR,TILE,MAX_WAVES,sandGround as openGround,barGround,createTiles,resample,waveOf,lumpAt,rillAt,hollowAt,waveOver,waveSpan,encodeSaveSlow,decodeSave,bilinear,rayHit,type SandArea,type SandWave,type SandPt,type SandSave1,type SandSave2,type SandField} from './sandPhysicsCore';
import {atOnce} from './sandSteps';
import {TILE_VS,FLOW_FS,DEPTH_FS,SAND_FS,STAMP_FS,REFIT_FS,SHOW_FS,COPY_FS,FILL_FS,SNAP_FS,PLAN_FS,ADOPT_FS,RESHOT_FS,MAX_SEGS} from './sandPhysicsGlsl';

export const PHYS_STEP=1/30;
export type PhysFormat='float'|'uint';
/** float where 32-bit float targets exist; else the same bits in an integer target (every WebGL2 device). null = no target for the picture. */
export function pickPhysFormat(gl:WebGL2RenderingContext,force?:string|null):PhysFormat|null{
 if(typeof WebGL2RenderingContext==='undefined'||!(gl instanceof WebGL2RenderingContext))return null;const f=!!gl.getExtension('EXT_color_buffer_float'),h=!!gl.getExtension('EXT_color_buffer_half_float');
 if(!f&&!h)return null;return force==='uint'||!f?'uint':'float';}
export type SandTowerP={id:number;x:number;z:number;/** ground height it was built on */g:number;h:number;r:number;flag:number;alive:boolean;/** sim time it finished rising */up:number};
export type SandShot={/** GPU copy slot, checked by `serial` */slot:number;serial:number;towers:SandTowerP[];/** the CPU copy with it: picking is right at once after an undo */copy:Float32Array};
export type SandPhysicsOpts={renderer:T.WebGLRenderer;/** draws a scene with a camera (the plain renderer, not the comic wrapper) */render?:(s:T.Scene,c:T.Camera)=>void;area:SandArea;cell:number;format?:PhysFormat;/** undo copies kept (half float, 8 bytes a cell each, made on demand) */shots?:number;/** strength of the sea's bite, 1 = normal */erode?:number;
 /** SAND-9: keep a second field that only the tools change (the castle as built: saves and Reset read it) */plan?:boolean;/** x, z, r: no loose sand is put or dug here (the goal) */keep?:[number,number,number];/** SAND-13: a sandbar, sea on both sides (sandPhysicsCore.ts barGround) */bar?:boolean;/** SAND-13: stones the water runs round: x, z, radius */rocks?:readonly {x:number;z:number;r:number}[];/** packed sand just broke off at x, y, z */onCrumb?:(x:number,y:number,z:number)=>void;/** take over another simulation's field, water, clock and undo copies (then it can be disposed) */from?:SandPhysics};
type Pair={a:T.WebGLRenderTarget;b:T.WebGLRenderTarget;/** tiles where a and b differ */dirty:Uint8Array};
type Job={mode:number;segs:number[][];arcs:number[];P:number[];Q:number[];/** water keeps its level */raise:boolean;box?:Box;/** x, z, radius, spin, push x, z */stir?:number[];/** SAND-9: metres (or battlement phase) at each piece's end */ends?:number[]};
type Box=[number,number,number,number];/* cells: x0, z0, x1, z1 */
type Geo={g:T.InstancedBufferGeometry;at:T.InstancedBufferAttribute};

export const createSandPhysics=(o:SandPhysicsOpts)=>atOnce(physicsSteps(o));
/** The same in steps (sandSteps.ts): the castle's opening never holds up a frame. */
export function* physicsSteps(o:SandPhysicsOpts){
 const sandGround=o.bar?barGround:openGround;/* SAND-13 */
 const {renderer,area,cell}=o,gl=renderer.getContext() as WebGL2RenderingContext,render=o.render??((s:T.Scene,c:T.Camera)=>renderer.render(s,c));
 const fmt=o.format??pickPhysFormat(gl);if(!fmt)throw new Error('sand: no WebGL2 render targets');
 const cols=Math.max(16,Math.round(area.w/cell)),rows=Math.max(16,Math.round(area.d/cell)),cc=Math.ceil(cols/4),cr=Math.ceil(rows/4);
 const W=createTiles(cols,rows),S=createTiles(cols,rows),nT=W.n,int=fmt==='uint';
 // ---- targets
 const state=(w:number,h:number)=>new T.WebGLRenderTarget(w,h,{type:int?T.UnsignedIntType:T.FloatType,format:int?T.RGBAIntegerFormat:T.RGBAFormat,internalFormat:int?'RGBA32UI':'RGBA32F',minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
 const half=(w:number,h:number,count=1)=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,format:T.RGBAFormat,internalFormat:'RGBA16F',minFilter:T.LinearFilter,magFilter:T.LinearFilter,wrapS:T.ClampToEdgeWrapping,wrapT:T.ClampToEdgeWrapping,depthBuffer:false,stencilBuffer:false,generateMipmaps:false,count});
 const pair=(f:()=>T.WebGLRenderTarget):Pair=>({a:f(),b:f(),dirty:new Uint8Array(nT).fill(1)});
 const sand=pair(()=>state(cols,rows)),water=pair(()=>state(cols,rows)),show=pair(()=>half(cols,rows,2)),small=state(cc*3,cr),plan=o.plan?pair(()=>state(cols,rows)):null;
 /** SAND-13: how high a stone stands over the sand (m) */const stoneAt=(x:number,z:number)=>{let h=0;for(const q of o.rocks!){const a=x-q.x,b=z-q.z,r=q.r*(1+.09*Math.sin(3*Math.atan2(b,a)+q.x)),t=Math.max(0,Math.min(1,(Math.hypot(a,b)-r*.86)/(r*.14)));h=Math.max(h,3*(1-t*t*(3-2*t)));}return h;};
 /* SAND-18: where the beach comes out of the sea, on the average (a sandbar has a second shore) */const shore=[0,0];for(let k=0;k<8;k++){const X=area.x0+area.w*(k+.5)/8;let a=area.z0,b=a+area.d;while(a<b&&sandGround(X,a)<PHYS_SEA)a+=.1;if(sandGround(X,b)>PHYS_SEA)b+=99;else while(b>a&&sandGround(X,b)<PHYS_SEA)b-=.1;shore[0]+=a/8;shore[1]+=b/8;}
 const baseData=new Float32Array(cols*rows),rk=4,baseLump=new Float32Array(cols*rows*rk);for(let z=0,i=0;z<rows;z++){yield;for(let x=0;x<cols;x++,i++){const X=area.x0+(x+.5)*cell,Z=area.z0+(z+.5)*cell;baseLump[i*rk]=baseData[i]=sandGround(X,Z);baseLump[i*rk+1]=lumpAt(X,Z);if(o.rocks?.length)baseLump[i*4+2]=stoneAt(X,Z);{/* rills over 0, hollows under */const h=!o.bar/* SAND-21: a sandbar is one low crest: it runs dry */&&baseData[i]>PHYS_SEA+.12?hollowAt(X,Z):0;baseLump[i*4+3]=h>.02?-h:rillAt(X,Math.min(Z-shore[0],shore[1]-Z));}}}
 const base=new T.DataTexture(baseLump,cols,rows,T.RGBAFormat,T.FloatType);base.internalFormat='RGBA32F';base.minFilter=base.magFilter=T.NearestFilter;base.needsUpdate=true;
 /* SAND-21: where bucket towers were built (1 = tower, 0 = anything else), 10 cm a texel, smooth at its edge */
 const tw=Math.max(8,Math.ceil(area.w/.1)),th=Math.max(8,Math.ceil(area.d/.1)),firmAt=new Uint8Array(tw*th),firmTex=new T.DataTexture(firmAt,tw,th,T.RedFormat,T.UnsignedByteType);firmTex.internalFormat='R8';firmTex.minFilter=firmTex.magFilter=T.LinearFilter;firmTex.needsUpdate=true;
 function hold(list:readonly (readonly [number,number])[]){firmAt.fill(0);const a=area.w/tw,b=area.d/th;for(const [x,z] of list){const i=(x-area.x0)/a,j=(z-area.z0)/b;for(let q=Math.max(0,Math.floor(j-.8/b));q<=Math.min(th-1,j+.8/b);q++)for(let p=Math.max(0,Math.floor(i-.8/a));p<=Math.min(tw-1,i+.8/a);p++){const r=Math.hypot((p+.5)*a+area.x0-x,(q+.5)*b+area.z0-z),v=Math.round(255*Math.max(0,Math.min(1,(.78-r)/.26)));if(v>firmAt[q*tw+p])firmAt[q*tw+p]=v;}}firmTex.needsUpdate=true;}
 // ---- one instanced quad per tile
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1),mesh=new T.Mesh();mesh.frustumCulled=false;scene.add(mesh);
 const corners=new T.BufferAttribute(new Float32Array([0,0,0,1,0,0,1,1,0,0,1,0]),3),quadIdx=new T.BufferAttribute(new Uint16Array([0,1,2,0,2,3]),1),geos:Geo[]=[];
 const mkGeo=():Geo=>{const g=new T.InstancedBufferGeometry(),at=new T.InstancedBufferAttribute(new Float32Array(nT*4),4);at.setUsage(T.DynamicDrawUsage);g.setAttribute('position',corners);g.setIndex(quadIdx);g.setAttribute('aT',at);g.instanceCount=0;const r={g,at};geos.push(r);return r;};
 const gSync=mkGeo(),gSand=mkGeo(),gWater=mkGeo(),gShow=mkGeo(),gAll=mkGeo(),gOne=mkGeo(),gTool=mkGeo(),gPlan=mkGeo();gOne.g.instanceCount=1;
 const full=new Uint8Array(nT).fill(1);
 /** instances for `mask`; `sync` = other tiles that only need copying across */
 function fill(G:Geo,mask:Uint8Array,sync:Uint8Array|null,dry?:Float32Array){const a=G.at.array as Float32Array;let k=0;
  for(let i=0;i<nT;i++){const m=mask[i];if(!m&&!(sync&&sync[i]))continue;const x=i%W.nx,z=(i-x)/W.nx;a[k++]=x;a[k++]=z;a[k++]=dry?dry[i]:PHYS_STEP;/* sand: which neighbours do not run (their faces are shut) */a[k++]=!m?1:dry?-((x>0&&!mask[i-1]?1:0)+(x<W.nx-1&&!mask[i+1]?2:0)+(z>0&&!mask[i-W.nx]?4:0)+(z<W.nz-1&&!mask[i+W.nx]?8:0)):0;}
  G.g.instanceCount=k/4;G.at.clearUpdateRanges();G.at.addUpdateRange(0,k);G.at.needsUpdate=true;return G.g;}
 fill(gAll,full,null);
 const com={uN:{value:[cols,rows]},uC:{value:cell},uSea:{value:PHYS_SEA},uO:{value:new T.Vector2(area.x0,area.z0)},uTiles:{value:new T.Vector2(TILE/cols,TILE/rows)}};
 const mat=(fragmentShader:string,u:Record<string,T.IUniform>={},whole=false)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:TILE_VS,fragmentShader,defines:{...(int?{UINT:''}:{}),...(o.bar?{BAR:''}:{}),...(o.rocks?.length?{ROCKS:''}:{})},uniforms:{...com,...(whole?{uTiles:{value:new T.Vector2(1,1)}}:{}),...u},depthTest:false,depthWrite:false,blending:T.NoBlending});
 const v4=(n:number)=>Array.from({length:n},()=>new T.Vector4()),nul=():T.IUniform=>({value:null});
 const M={flow:mat(FLOW_FS,{uW:nul(),uS:nul(),uB:{value:base},uDt:{value:.01},uMax:{value:2}}),
  depth:mat(DEPTH_FS,{uW:nul(),uS:nul(),uB:{value:base},uDt:{value:.01},uTime:{value:0},uZone:{value:Math.min(1.8,area.d*.2)},uWidth:{value:area.w},uWA:{value:v4(MAX_WAVES)},uWB:{value:Array.from({length:MAX_WAVES},()=>new T.Vector2())},uWaves:{value:0},uDraw:{value:0}}),
  sand:mat(SAND_FS,{uW:nul(),uS:nul(),uB:{value:base},uT:{value:firmTex},uDt:{value:PHYS_STEP},uStride:{value:1},uSlim:{value:0},uErode:{value:o.erode??1}}),
  stamp:mat(STAMP_FS,{uS:nul(),uB:{value:base},uMode:{value:0},uSegs:{value:0},uSeg:{value:v4(MAX_SEGS)},uArc:{value:Array.from({length:MAX_SEGS},()=>new T.Vector2())},uP:{value:new T.Vector4()},uQ:{value:new T.Vector4()},uKeep:{value:new T.Vector3(...(o.keep??[0,0,0]))}}),
  slide:mat(PLAN_FS,{uS:nul(),uB:{value:base},uT:{value:firmTex},uDt:{value:PHYS_STEP},uStride:{value:1},uSlim:{value:0},uErode:{value:0}}),
  refit:mat(REFIT_FS,{uW:nul(),uS:nul(),uOld:nul(),uAll:{value:0},uStir:{value:new T.Vector4()},uPush:{value:new T.Vector4()}}),show:mat(SHOW_FS,{uW:nul(),uS:nul(),uB:{value:base}}),
  copy:mat(COPY_FS,{uW:nul(),uS:nul(),uOld:nul(),uPlan:nul(),uB:{value:base},uHalf:{value:cc}},true),fill:mat(FILL_FS,{uB:{value:base},uFrom:nul(),uS:nul(),uMode:{value:0}}),snap:mat(SNAP_FS,{uS:nul(),uPlan:nul(),uB:{value:base}})};
 const stats={steps:0,/** frames that applied strokes */strokes:0,passes:0,/** cells drawn, all passes */cells:0,copies:0,tilesW:0,tilesS:0,tiles:nT,bad:0,sub:0,cols,rows,cell,format:fmt};

 // ---- running a pass
 function draw(m:T.RawShaderMaterial,to:T.WebGLRenderTarget,g:T.InstancedBufferGeometry){mesh.material=m;mesh.geometry=g;renderer.setRenderTarget(to);render(scene,cam);stats.passes++;stats.cells+=g.instanceCount*TILE*TILE;}
 function guarded<R>(f:()=>R):R{const rt=renderer.getRenderTarget(),ac=renderer.autoClear,sh=renderer.shadowMap.autoUpdate;renderer.autoClear=false;renderer.shadowMap.autoUpdate=false;try{return f();}finally{renderer.autoClear=ac;renderer.shadowMap.autoUpdate=sh;renderer.setRenderTarget(rt);}}
 const flip=(P:Pair)=>{const t=P.a;P.a=P.b;P.b=t;};
 /** draw into P.b over `mask` (copying the tiles where b is still behind), then make it P.a */
 function pass(m:T.RawShaderMaterial,P:Pair,mask:Uint8Array,main:T.InstancedBufferGeometry,dry?:Float32Array){let behind=false;for(let i=0;i<nT;i++)if(P.dirty[i]&&!mask[i]){behind=true;break;}
  draw(m,P.b,behind?fill(gSync,mask,P.dirty,dry):main);P.dirty.set(mask);flip(P);}
 const bind=(m:T.RawShaderMaterial,old?:T.WebGLRenderTarget)=>{const u=m.uniforms;if(u.uW)u.uW.value=water.a.texture;if(u.uS)u.uS.value=sand.a.texture;if(u.uOld)u.uOld.value=(old??sand.b).texture;if(u.uPlan)u.uPlan.value=(plan??sand).a.texture;return m;};

 // ---- the CPU's small copy
 const raw=new Float32Array(cc*3*cr*4),rawInt=new Uint32Array(raw.buffer),/** built, deepest water, activity, packed + 2 when wet */seen=new Float32Array(cc*cr*4),/** surface, flow x, z, foam */flow=new Float32Array(cc*cr*4),/** SAND-9: the castle as built: height over the beach, packed, -, - */asBuilt=new Float32Array(cc*cr*4);
 let pbo:WebGLBuffer|null=null,fence:WebGLSync|null=null,sinceCopy=99,wantCopy=true,serialC=0,deepest=PHYS_SEA-FLOOR,lost=false,opN=0,askedAt=0;
 /** strokes the copy on its way cannot know yet: done again on it when it lands */const ops:{n:number;j:Job}[]=[];
 function askCopy(){if(fence||lost)return;draw(bind(M.copy),small,gOne.g);renderer.setRenderTarget(small);
  pbo??=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);gl.bufferData(gl.PIXEL_PACK_BUFFER,raw.byteLength,gl.STREAM_READ);/* a new store each time: no stall on the old one */
  gl.readPixels(0,0,cc*3,cr,int?gl.RGBA_INTEGER:gl.RGBA,int?gl.UNSIGNED_INT:gl.FLOAT,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();sinceCopy=0;wantCopy=false;askedAt=opN;stats.copies++;}
 let stale=false;
 function takeCopy(wait=false):boolean{if(!fence)return false;if(!wait){const s=gl.clientWaitSync(fence,0,0);if(s!==gl.ALREADY_SIGNALED&&s!==gl.CONDITION_SATISFIED)return false;}
  gl.deleteSync(fence);fence=null;gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,int?rawInt:raw);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
  if(stale&&!wait){/* asked before the field was replaced */stale=false;wantCopy=true;return false;}stale=false;
  if(o.onCrumb)broke();for(let z=0;z<cr;z++){const r=z*cc*12;seen.set(raw.subarray(r,r+cc*4),z*cc*4);flow.set(raw.subarray(r+cc*4,r+cc*8),z*cc*4);if(plan)asBuilt.set(raw.subarray(r+cc*8,r+cc*12),z*cc*4);}learn();while(ops.length&&ops[0].n<=askedAt)ops.shift();for(const q of ops)onCopy(q.j);serialC++;return true;}
 /** SAND-9: packed sand that stood in the last copy and is gone from this one: grains fly there (a few a copy). The player's own strokes are in the last copy already. */
 function broke(){let n=0;const at0=Math.floor(Math.random()*cc*cr);for(let k=0;k<cc*cr&&n<6;k++){const i=(at0+k*37)%(cc*cr),x=i%cc,z=(i-x)/cc,was=seen[i*4],pk=seen[i*4+3]%2;if(was<.12||pk<.35)continue;const now=raw[(z*cc*3+x)*4];if(!(was-now>.018))continue;n++;const X=area.x0+(x*4+2)*cell,Z=area.z0+(z*4+2)*cell;o.onCrumb!(X,sandGround(X,Z)+was,Z);}}
 const wetTile=new Uint8Array(nT),built=new Uint8Array(nT),per=TILE/4,moveW=new Uint8Array(nT),moveS=new Uint8Array(nT);
 /** what the copy says about each tile: water moving, sand moving, wet */
 function learn(){let bad=0;deepest=PHYS_SEA-FLOOR;wetTile.fill(0);moveW.fill(0);moveS.fill(0);
  for(let z=0,i=0;z<cr;z++)for(let x=0;x<cc;x++,i+=4){const t=Math.floor(z/per)*W.nx+Math.floor(x/per),b=seen[i+2],d=seen[i+1];if(!(b<1e6)){bad++;continue;}const mv=Math.floor(b/10),v=b-mv*10;
   if(d>.003&&v>.035)moveW[t]=1;/* SAND-18: a pool goes on soaking away (a dug hole holds its water asleep) */if(d>.0016&&seen[i]>-.12&&flow[i]>PHYS_SEA+.03)W.ttl[t]=Math.max(W.ttl[t],14);if(mv>=14)moveS[t]=1;/* 0.14 mm a step: slower than that nobody sees it, it may stop */if(seen[i+3]>=2)wetTile[t]=1;if(v>.2&&d>deepest)deepest=d;}
  stats.bad=bad;for(let i=0;i<nT;i++){if(moveW[i])W.spread(i,14);if(moveS[i])S.spread(i,20);}
  for(const t of towers)if(t.alive&&time>t.up+.8&&towerHealth(t)<.5)t.alive=false;}

 // ---- tools: strokes become jobs, run at the next step
 let time=0;const jobs:Job[]=[],towers:SandTowerP[]=[];let nextId=1;
 type Rise={t:number;over:number;make:(p:number)=>Job;box:Box};const rising:Rise[]=[];
 const boxOf=(pts:readonly SandPt[],pad:number):Box=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const [x,z] of pts){a=Math.min(a,x);b=Math.min(b,z);c=Math.max(c,x);d=Math.max(d,z);}return [(a-pad-area.x0)/cell,(b-pad-area.z0)/cell,(c+pad-area.x0)/cell,(d+pad-area.z0)/cell];};
 function wake(b:Readonly<Box>){S.touch(b[0]-12,b[1]-12,b[2]+12,b[3]+12,40);W.touch(b[0]-4,b[1]-4,b[2]+4,b[3]+4,20);wantCopy=true;}
 function mark(b:Readonly<Box>){for(let j=Math.max(0,Math.floor(b[1]/TILE));j<=Math.min(W.nz-1,Math.floor(b[3]/TILE));j++)for(let i=Math.max(0,Math.floor(b[0]/TILE));i<=Math.min(W.nx-1,Math.floor(b[2]/TILE));i++)built[j*W.nx+i]=1;}
 /** a polyline as jobs of at most MAX_SEGS segments */
 function lines(pts:readonly SandPt[],mode:number,P:number[],Q:number[],raise:boolean):Job[]{const out:Job[]=[];let arc=0;const p=pts.length>1?pts:[pts[0],pts[0]];
  for(let i=0;i<p.length-1;){const segs:number[][]=[],arcs:number[]=[];for(;i<p.length-1&&segs.length<MAX_SEGS;i++){segs.push([p[i][0],p[i][1],p[i+1][0],p[i+1][1]]);arcs.push(arc);arc+=Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]);}out.push({mode,segs,arcs,P,Q,raise});}return out;}
 function stamp(j:Job,mask:Uint8Array,main:T.InstancedBufferGeometry){const u=bind(M.stamp).uniforms;u.uMode.value=j.mode;u.uSegs.value=j.segs.length;j.segs.forEach((s,i)=>{(u.uSeg.value as T.Vector4[])[i].fromArray(s);(u.uArc.value as T.Vector2[])[i].set(j.arcs[i],j.ends?j.ends[i]:j.arcs[i]+Math.hypot(s[2]-s[0],s[3]-s[1]));});
  (u.uP.value as T.Vector4).fromArray(j.P);(u.uQ.value as T.Vector4).fromArray(j.Q);pass(M.stamp,sand,mask,main);if(plan){u.uS.value=plan.a.texture;pass(M.stamp,plan,mask,main);if(j.mode===13||j.mode===12||j.mode===14)for(let i=0;i<nT;i++)if(mask[i])loose[i]=24;}
  if(j.raise||j.stir)refit(mask,main,j.raise,j.mode===3||j.mode===12,j.stir);}
 function refit(mask:Uint8Array,main:T.InstancedBufferGeometry,raise:boolean,dug:boolean,s?:number[]){const m=bind(M.refit,raise||dug?sand.b:sand.a),u=m.uniforms;u.uAll.value=dug?1:0;(u.uStir.value as T.Vector4).set(s?s[0]:0,s?s[1]:0,s?s[2]:0,s?s[3]:0);(u.uPush.value as T.Vector4).set(s?s[4]:0,s?s[5]:0,0,0);pass(m,water,mask,main);}
 /** tiles of the built castle where loose sand may still slide (steps) */const loose=new Uint8Array(nT),pMask=new Uint8Array(nT),step1=new Float32Array(nT).fill(PHYS_STEP);
 function slidePlan(){if(!plan)return;let k=0;for(let i=0;i<nT;i++){pMask[i]=loose[i]?1:0;if(loose[i]){k++;loose[i]--;}}if(!k)return;const g=fill(gPlan,pMask,null,step1),u=M.slide.uniforms;for(const n of [far[0],far[far.length-1],1]){u.uStride.value=n;u.uS.value=plan.a.texture;pass(M.slide,plan,pMask,g,step1);}}
 const ease=(x:number)=>1-(1-x)*(1-x);

 /** a stroke on the CPU's copy, in the same shapes as STAMP_FS: picking follows the player's own hand at once */
 function onCopy(j:Job){const b=j.box;if(!b)return;const [P0,P1,P2,P3]=j.P,x0=Math.max(0,Math.floor(b[0]/4)),x1=Math.min(cc-1,Math.floor(b[2]/4)),z0=Math.max(0,Math.floor(b[1]/4)),z1=Math.min(cr-1,Math.floor(b[3]/4));
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const i=(z*cc+x)*4,mx=area.x0+(x*4+2)*cell,mz=area.z0+(z*4+2)*cell;let d=1e9;
   for(const s of j.segs){const ax=s[2]-s[0],az=s[3]-s[1],L=ax*ax+az*az,t=L>1e-9?Math.max(0,Math.min(1,((mx-s[0])*ax+(mz-s[1])*az)/L)):0;d=Math.min(d,Math.hypot(mx-s[0]-ax*t,mz-s[1]-az*t));}
   const q=d/P0,k=q<1?(1-q*q)*(1-q*q):0,was=seen[i];let v=was;
   if(j.mode===1){if(q<1)v=Math.max(v,j.Q[0]+P1*P3*(q<P2?1:(1-q)/(1-P2))-sandGround(mx,mz));}
   else if(j.mode===2){if(q<1)v=Math.max(v,P1*P2);}
   else if(j.mode===3){if(k)v=Math.max(Math.min(v,-P2),v-P1*k);else if(q<1.5)v+=P1*P3*(1-Math.min(1,Math.abs(q-1.22)/.28))*.9;}
   else if(j.mode===4)v+=Math.min(P1*k,Math.max(0,P2-v));
   else if(j.mode===5&&k&&x>0&&z>0&&x<cc-1&&z<cr-1)v+=((seen[i-4]+seen[i+4]+seen[i-cc*4]+seen[i+cc*4])/4-v)*Math.min(1,P1*k*.12);
   else if(j.mode===10){const r=Math.hypot(mx-j.segs[0][0],mz-j.segs[0][1]),b=sandGround(mx,mz),f=Math.max(0,Math.min(1,(j.Q[0]-r)/(j.Q[0]-j.Q[2])));v=Math.max(v,Math.max(Math.max(0,Math.min(P2-b,P1*(P0-r))),j.Q[1]*f*f)*P3);}
   else if(j.mode===11){if(d<P0+.1)v=Math.max(v,P1*Math.min(1,Math.max(0,(P0+.1-d)/.25)));}
   else if(j.mode===12||j.mode===13){let e=0,m=0;j.segs.forEach((s,k)=>{const l=Math.hypot(mx-s[0],mz-s[1]),w=l/P0;if(w<1)e+=s[2]*(1-w*w)*(1-w*w);if(j.mode===12){const t=Math.max(0,1-Math.abs(l/j.Q[0]-j.Q[1])/j.Q[2]);m+=j.arcs[k]*t*t*(3-2*t)*(s[3]<8?.5:1);}});
    if(j.mode===12)v+=m-Math.min(e,Math.max(0,v+P1));else v+=e*Math.max(0,Math.min(1,(P1-v)/.3));}
   else if(j.mode===14){if(d<P0&&x>0&&z>0&&x<cc-1&&z<cr-1)v+=((seen[i-4]+seen[i+4]+seen[i-cc*4]+seen[i+cc*4])/4-v)*.15*P1;}
   if(v!==was){seen[i]=v;if(seen[i+1]>.003){if(v<was)seen[i+1]+=was-v;else seen[i+1]=Math.max(0,seen[i+1]-(v-was));}else flow[i]+=v-was;}}}
 const jm=new Uint8Array(nT);
 /** the strokes that came in since the last frame: on the field, in both shows, on the copy. Nothing waits for a step. */
 function applyNow():boolean{if(!jobs.length)return false;jm.fill(0);let a=1e9,b=1e9,c=-1e9,d=-1e9;
  for(const j of jobs){const q=j.box!;a=Math.min(a,q[0]);b=Math.min(b,q[1]);c=Math.max(c,q[2]);d=Math.max(d,q[3]);}
  for(let z=Math.max(0,Math.floor(b/TILE));z<=Math.min(W.nz-1,Math.floor(d/TILE));z++)for(let x=Math.max(0,Math.floor(a/TILE));x<=Math.min(W.nx-1,Math.floor(c/TILE));x++)jm[z*W.nx+x]=1;
  const g=fill(gTool,jm,null);for(const j of jobs.splice(0)){stamp(j,jm,g);onCopy(j);ops.push({n:++opN,j});}if(ops.length>400)ops.splice(0,ops.length-400);
  // both shows, only inside the strokes' own box: elsewhere the water keeps its smooth blend
  const x=Math.max(0,Math.floor(a)-3),z=Math.max(0,Math.floor(b)-3),w=Math.min(cols,Math.ceil(c)+3)-x,h=Math.min(rows,Math.ceil(d)+3)-z;
  if(w>0&&h>0)for(const t of [show.a,show.b]){t.scissor.set(x,z,w,h);t.scissorTest=true;draw(bind(M.show),t,g);t.scissorTest=false;t.scissor.set(0,0,cols,rows);}
  stats.strokes++;return true;}

 // ---- waves
 const waves:SandWave[]=[];let surge=0;
 const addWave=(w:SandWave)=>{waves.push(w);waves.sort((a,b)=>a.t0-b.t0);};
 /** SAND-21: how high it stands at the sea edge. The false push that rang in the water also carried it up the beach: without that a medium or giant wave needs a little more height to come as far */const tall=(w:SandWave)=>{const s=Math.max(0,Math.min(1,(w.height-.1)/.2));return w.height*(1+.15*s*s*(3-2*s));};
 /** the waves at the sea edge now -> uniforms; returns the tallest */
 function feed():number{for(let i=waves.length-1;i>=0;i--)if(waveOver(waves[i],area.w)<time)waves.splice(i,1);
  const u=M.depth.uniforms;let k=0,top=0;surge=0;for(const w of waves){const hgt=tall(w);/* SAND-18: the room a crest needs (a tall one carries a narrow top), only until it has come in: then the measured depth counts, so a giant that drains costs less */if(time<w.t0+waveSpan(w)*1.2+1)surge=Math.max(surge,hgt*(1.35+1.05*Math.max(0,Math.min(1,(hgt-.35)/.3))));if(w.t0-waveSpan(w)*.9-.6-Math.abs(Math.sin(w.angle))*area.w/3>time)continue;if(k>=MAX_WAVES){/* a big one takes the smallest one's place */let s=0;for(let i=1;i<k;i++)if((u.uWA.value as T.Vector4[])[i].y<(u.uWA.value as T.Vector4[])[s].y)s=i;if((u.uWA.value as T.Vector4[])[s].y>=hgt)continue;(u.uWA.value as T.Vector4[])[s].set(w.t0,hgt,waveSpan(w),w.angle);(u.uWB.value as T.Vector2[])[s].set(w.phase,w.side??0);}
    else{(u.uWA.value as T.Vector4[])[k].set(w.t0,hgt,waveSpan(w),w.angle);(u.uWB.value as T.Vector2[])[k].set(w.phase,w.side??0);k++;}top=Math.max(top,hgt);}
  u.uWaves.value=k;if(k)W.touch(0,0,cols-1,Math.ceil(3/cell),14);if(k&&o.bar)W.touch(0,rows-Math.ceil(3/cell),cols-1,rows-1,14);return top;}

 // ---- a step
 const far=[...new Set([.2,.12,.08].map(m=>Math.max(2,Math.round(m/cell))))];
 const sMask=new Uint8Array(nT),shown=new Uint8Array(nT),dry=new Float32Array(nT),lastSand=new Float64Array(nT),deep=new Uint8Array(nT);let driedAt=0;
 for(let i=0;i<nT;i++){const x=i%W.nx,z=Math.floor(i/W.nx),zz=Math.min(rows-1,(z+1)*TILE);let m=-9;for(let a=x*TILE;a<Math.min(cols,(x+1)*TILE);a+=4){m=Math.max(m,baseData[zz*cols+a]);if(o.bar)m=Math.max(m,baseData[z*TILE*cols+a]);}deep[i]=m<PHYS_SEA-.42?1:0;}
 const lastBusy=new Float64Array(nT).fill(-99);let swell=-1;
 function step():boolean{
  time+=PHYS_STEP;const top=feed();slidePlan();
  for(let i=rising.length-1;i>=0;i--){const r=rising[i];r.t+=PHYS_STEP;const p=Math.min(1,r.t/Math.max(.001,r.over));jobs.push({...r.make(ease(p)),box:r.box});wake(r.box);if(p>=1)rising.splice(i,1);}
  const nW=W.tick();S.tick();
  // sand runs where water moves too (not under the deep sea, unless something was built or dug there)
  // (a big wave drags sand all the way out: then the deep tiles run too, or what drifts into them would be lost)
  if(top>.22||deepest>.95)swell=time+15;const all=time<swell;
  for(let i=0;i<nT;i++){sMask[i]=S.mask[i]||(W.mask[i]&&(all||!deep[i]||built[i]))?1:0;if(sMask[i])lastBusy[i]=time;}
  // wet tiles that sleep still dry, all of them together every .4 s: one after another, each came out a shade off its neighbour (SAND-12: dark rectangles on the beach)
  if(time-driedAt>=.4){for(let i=0;i<nT;i++)if(!sMask[i]&&wetTile[i]&&!deep[i]&&time-lastBusy[i]<=80/* 80 s: dry by then, or damp for good beside the sea */)sMask[i]=1;driedAt=time;}
  let nS=0;for(let i=0;i<nT;i++)if(sMask[i]){nS++;dry[i]=Math.min(30,Math.max(PHYS_STEP,time-lastSand[i]));lastSand[i]=time;}
  applyNow();stats.tilesW=nW;stats.tilesS=nS;if(!nW&&!nS)return false;/* nothing to draw until the wet sand's next turn */stats.steps++;
  const mainS=nS?fill(gSand,sMask,null,dry):null;
  if(nW){const main=fill(gWater,W.mask,null),depth=Math.max(PHYS_SEA-FLOOR+surge,deepest+.12),c=Math.sqrt(5*depth);
   // a wave may not cross more than half a cell a sub-step (0.7 is the bare limit without damping): a giant wave gets more sub-steps, a small one fewer
   const sub=Math.max(1,Math.min(10,Math.ceil(c*PHYS_STEP/(.5*cell)))),dt=PHYS_STEP/sub;stats.sub=sub;M.flow.uniforms.uDt.value=M.depth.uniforms.uDt.value=dt;M.flow.uniforms.uMax.value=Math.min(4,.6*cell/dt);
   for(let k=0;k<sub;k++){M.depth.uniforms.uTime.value=time-PHYS_STEP+dt*(k+1);pass(bind(M.flow),water,W.mask,main);pass(bind(M.depth),water,W.mask,main);}}
  if(mainS){const u=M.sand.uniforms;// long slides first (cells about 20, 12 and 8 cm apart): a tall pile reaches its angle in about a second, not half a minute
   // (all three while sand slides somewhere, one in turn while only water works; always the same tiles as below, or sand would be made at a tile's edge)
   let sl=false;for(let i=0;i<nT&&!sl;i++)sl=S.mask[i]>0;
   for(const n of sl?far:[far[stats.steps%far.length]]){u.uStride.value=n;u.uSlim.value=n===far[0]?(sl?1:far.length):0;pass(bind(M.sand),sand,sMask,mainS,dry);}u.uStride.value=1;pass(bind(M.sand),sand,sMask,mainS,dry);}
  for(let i=0;i<nT;i++)shown[i]=sMask[i]||W.mask[i]?1:0;publish(shown);
  if(++sinceCopy>=(time<swell?10:6)||(wantCopy&&sinceCopy>=3))askCopy();
  return true;}
 const pub=new Uint8Array(nT);
 /** the next show; tiles where the older show is behind are simply drawn again (their state has not changed since) */
 function publish(mask:Uint8Array){let k=0;for(let i=0;i<nT;i++){pub[i]=mask[i]||show.dirty[i]?1:0;k+=pub[i];}if(!k)return;draw(bind(M.show),show.b,fill(gShow,pub,null));show.dirty.set(mask);flip(show);}

 // ---- whole-field writes
 function fillAll(P:Pair,mode:number,from:T.Texture|null=null,other?:Pair){const u=M.fill.uniforms;u.uFrom.value=from;u.uS.value=(other??(P===sand?water:sand)).a.texture;/* never empty: an integer sampler with no texture is an error */u.uMode.value=mode;draw(M.fill,P.b,gAll.g);P.dirty.fill(1);flip(P);}
 function redraw(){publish(full);publish(full);W.all(20);S.all(30);wantCopy=true;sinceCopy=99;}
 function clear(){loose.fill(0);jobs.length=0;rising.length=0;ops.length=0;askedAt=opN;stale=fence!==null;}
 /** three sets a target up when it is first drawn to; until then sampling it gives a texture of the wrong kind (an error with integer targets) */
 const setUp=()=>{for(const t of [sand.a,sand.b,water.a,water.b,show.a,show.b,small,...(plan?[plan.a,plan.b]:[])])renderer.initRenderTarget(t);};
 function reset(){guarded(()=>{fillAll(sand,0);if(plan)fillAll(plan,0);fillAll(water,2);redraw();});clear();towers.length=0;built.fill(0);seen.fill(0);asBuilt.fill(0);
  for(let z=0,i=0;z<cr;z++)for(let x=0;x<cc;x++,i+=4){const b=baseData[Math.min(rows-1,z*4+2)*cols+Math.min(cols-1,x*4+2)];seen[i+3]=.45;seen[i+1]=Math.max(0,PHYS_SEA-b);flow[i]=Math.max(PHYS_SEA,b);flow[i+1]=flow[i+2]=flow[i+3]=0;}}
 /** put a loaded field down (any size, any place: sampled in metres; outside it the beach is untouched) */
 function setField(f:SandField){const d=new Float32Array(cols*rows*4);
  for(let z=0,i=0;z<rows;z++)for(let x=0;x<cols;x++,i+=4){const u=(area.x0+(x+.5)*cell-f.area.x0)/f.area.w,v=(area.z0+(z+.5)*cell-f.area.z0)/f.area.d;d[i+1]=.45;if(u<0||v<0||u>1||v>1)continue;
   const b=bilinear(f.built,f.cols,f.rows,u*f.cols-.5,v*f.rows-.5);d[i]=b;d[i+1]=f.pack?bilinear(f.pack,f.cols,f.rows,u*f.cols-.5,v*f.rows-.5):b>.12?1:.45;if(Math.abs(b)>.02)built[Math.floor(z/TILE)*W.nx+Math.floor(x/TILE)]=1;
   const k=(Math.floor(z/4)*cc+Math.floor(x/4))*4;seen[k]=asBuilt[k]=b;}
  const t=new T.DataTexture(d,cols,rows,T.RGBAFormat,T.FloatType);t.internalFormat='RGBA32F';t.minFilter=t.magFilter=T.NearestFilter;t.needsUpdate=true;
  guarded(()=>{fillAll(sand,1,t);if(plan)fillAll(plan,1,t);fillAll(water,2);redraw();});t.dispose();clear();}

 // ---- undo copies
 const SHOTS=o.shots??6,pool:T.WebGLRenderTarget[]=[],serials:number[]=[];let serial=0;
 /** jobs still waiting (a stroke's last points) are part of what is copied */
 const settle=()=>{applyNow();};
 function snapshot():SandShot{let slot=0;for(let i=0,b=Infinity;i<SHOTS;i++){const a=serials[i]??0;if(a<b){b=a;slot=i;}}/* a free place, else the oldest */serial++;if(!pool[slot])pool[slot]=half(cols,rows);serials[slot]=serial;guarded(()=>{settle();draw(bind(M.snap),pool[slot],gAll.g);});return {slot,serial,towers:towers.map(t=>({...t})),copy:seen.slice()};}
 /** false = that copy is gone (more than `shots` snapshots ago, or the context was lost). The sea goes on as it is. */
 function restore(s:SandShot):boolean{if(lost||serials[s.slot]!==s.serial)return false;clear();guarded(()=>{fillAll(sand,3,pool[s.slot].texture);if(plan)fillAll(plan,4,pool[s.slot].texture);refit(full,gAll.g,true,false);redraw();});
  towers.length=0;for(const t of s.towers)towers.push({...t});built.fill(1);if(s.copy.length===seen.length)for(let i=0;i<seen.length;i+=4)seen[i]=s.copy[i];else guarded(()=>{takeCopy(true);askCopy();takeCopy(true);});return true;}

 /** a copy that is no longer needed (its stroke did nothing, or it was undone) */
 const release=(s:SandShot)=>{if(serials[s.slot]===s.serial)serials[s.slot]=0;};
 /** SAND-9: the castle as built comes back; the sea and its water stay */
 function mend(){if(!plan)return;clear();guarded(()=>{fillAll(sand,5,null,plan);refit(full,gAll.g,true,false);redraw();});built.fill(1);for(let i=0;i<seen.length;i+=4)seen[i]=asBuilt[i];}
 /** what the sea has taken from the castle as built (m^3), by blocks of 6 x 6 of the copy's texels: sand that only slid down its own side is not missing */
 function missing(){let a=0;for(let Z=0;Z<cr;Z+=6)for(let X=0;X<cc;X+=6){let d=0;for(let z=Z;z<Math.min(cr,Z+6);z++)for(let x=X;x<Math.min(cc,X+6);x++){const i=(z*cc+x)*4;d+=asBuilt[i]-seen[i];}if(d>0)a+=d;}return a*16*cell*cell;}

 // ---- the full field (saving): never waits; resolves when the GPU is done
 let lastSave:SandSave2|null=null;
 function readField(what:'sand'|'plan'='sand'):Promise<SandField|null>{const src=what==='plan'&&plan?plan:sand;return new Promise(done=>{if(lost)return done(null);const buf=gl.createBuffer(),n=cols*rows*4,out=new Float32Array(n);
  guarded(()=>{settle();renderer.setRenderTarget(src.a);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buf);gl.bufferData(gl.PIXEL_PACK_BUFFER,n*4,gl.STREAM_READ);gl.readPixels(0,0,cols,rows,int?gl.RGBA_INTEGER:gl.RGBA,int?gl.UNSIGNED_INT:gl.FLOAT,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);});
  const f=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
  const poll=()=>{if(lost||!f)return done(null);const s=gl.clientWaitSync(f,0,0);if(s===gl.TIMEOUT_EXPIRED){setTimeout(poll,8);return;}gl.deleteSync(f);if(s===gl.WAIT_FAILED){gl.deleteBuffer(buf);return done(null);}
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buf);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,int?new Uint32Array(out.buffer):out);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.deleteBuffer(buf);
   const b=new Float32Array(cols*rows),p=new Float32Array(cols*rows);for(let i=0;i<b.length;i++){b[i]=out[i*4]+out[i*4+3]-baseData[i];p[i]=out[i*4+1];}done({area,cols,rows,built:b,pack:p});};setTimeout(poll,0);});}
 let rush=false;/** the room is closing: a save under way (or the next one) no longer waits between its pieces */const hurry=()=>{rush=true;};
 async function save(what:'sand'|'plan'='sand',at=.05):Promise<SandSave2|null>{const f=await readField(what);if(!f)return null;const pause=()=>rush||typeof document==='undefined'||document.hidden?Promise.resolve():new Promise<void>(r=>setTimeout(r,16));await pause();const s=await encodeSaveSlow(f,at,pause);await pause();return lastSave=s;}
 /** a v2 save, or one of today's (16 x 12 m, 12.5 cm; its towers are stamped again, crisp) */
 function load(s:SandSave2|SandSave1):boolean{const f=decodeSave(s);if(!f)return false;reset();setField(f);if('v' in s)lastSave=s;
  else for(const t of s.t??[])if(t[5])tower(t[0],t[1],{flag:t[4],h:t[3],ground:t[2],over:0});return true;}

 // ---- a lost context: the last save (or, failing that, the small copy) comes back
 const cv=renderer.domElement,onLost=()=>{lost=true;pbo=null;fence=null;},onBack=()=>{setTimeout(()=>{lost=false;setUp();serials.length=0;base.needsUpdate=true;const keep=towers.map(t=>({...t})),b=new Float32Array(cc*cr),p=new Float32Array(cc*cr);
   for(let i=0;i<b.length;i++){b[i]=seen[i*4];const v=seen[i*4+3];p[i]=v>=2?v-2:v;}
   const f=(lastSave&&decodeSave(lastSave))||{area:{x0:area.x0,z0:area.z0,w:cc*4*cell,d:cr*4*cell},cols:cc,rows:cr,built:b,pack:p};reset();setField(f);towers.push(...keep);},0);};
 cv.addEventListener('webglcontextlost',onLost);cv.addEventListener('webglcontextrestored',onBack);

 // ---- queries on the small copy (at most ~0.2 s old; metres)
 const look=(a:Float32Array,x:number,z:number,off:number)=>bilinear(a,cc,cr,(x-area.x0)/cell/4-.5,(z-area.z0)/cell/4-.5,4,off);
 const builtAt=(x:number,z:number)=>look(seen,x,z,0),waterAt=(x:number,z:number)=>look(seen,x,z,1),heightAt=(x:number,z:number)=>sandGround(x,z)+builtAt(x,z);
 function around(x:number,z:number,r:number,f:(x:number,z:number)=>number){let a=0,n=0;const s=Math.max(cell*2,r/3);for(let j=-r;j<=r+1e-6;j+=s)for(let i=-r;i<=r+1e-6;i+=s)if(i*i+j*j<=r*r){a+=f(x+i,z+j);n++;}return n?a/n:0;}
 const towerHealth=(t:SandTowerP)=>Math.max(0,Math.min(1,(around(t.x,t.z,t.r*.5,heightAt)-t.g)/t.h));

 // ---- the tools (metres; anywhere in the area, under water too)
 function tower(x:number,z:number,p:{r?:number;h?:number;/** top radius / foot radius */taper?:number;/** merlons round the top, 0 = a flat top */notches?:number;notch?:number;over?:number;flag?:number;ground?:number}={}){
  const r=p.r??.42,h=p.h??.85,g=p.ground??Math.min(heightAt(x,z),sandGround(x,z)+.35),over=p.over??.45,t:SandTowerP={id:nextId++,x,z,g,h,r,flag:p.flag??0,alive:true,up:time+over},box=boxOf([[x,z]],r+.2);
  towers.push(t);mark(box);wake(box);rising.push({t:0,over,box,make:k=>({mode:1,segs:[[x,z,x,z]],arcs:[0],P:[r,h,p.taper??.74,k],Q:[g,p.notches??8,p.notch??.09,0],raise:true})});jobs.push({...rising[rising.length-1].make(.1),box});return t;}
 /** a wall along a drawn line; it rises over `over` seconds */
 function wall(pts:readonly SandPt[],p:{half?:number;h?:number;/** how far the sides lean out */batter?:number;/** merlon spacing, 0 = a smooth top */merlon?:number;notch?:number;over?:number}={}){if(!pts.length)return;const line=resample(pts,Math.max(.18,cell*3)),half=p.half??.17,h=p.h??.56,js=lines(line,2,[],[p.merlon??.28,p.notch??.08,0,0],true);
  for(const j of js){const box=boxOf(j.segs.flatMap(s=>[[s[0],s[1]],[s[2],s[3]]] as SandPt[]),half+.2);mark(box);wake(box);rising.push({t:0,over:p.over??.7,box,make:e=>({...j,P:[half,h,e,p.batter??.07]})});jobs.push({...j,P:[half,h,.08,p.batter??.07],box});}}
 /** Continuous strokes: call every frame with the points the finger passed since the last call (its place again while it rests) and the time that took. */
 function stroke(mode:number,pts:readonly SandPt[],r:number,P:number[],raise:boolean,dt:number){if(!pts.length)return;const line=resample(pts,Math.max(cell*2,r*.35)),box=boxOf(line,r*1.5);mark(box);wake(box);const js=lines(line,mode,P,[0,0,0,0],raise);
  if(mode!==5){const a=line[0],b=line[line.length-1];if(waterAt(b[0],b[1])>.03){const s=1/Math.max(dt,.016),px=(b[0]-a[0])*s,pz=(b[1]-a[1])*s,L=Math.hypot(px,pz),k=Math.min(.05,L*.03)/(L||1);js[js.length-1].stir=[b[0],b[1],r*1.3,.03,px*k,pz*k];}}for(const j of js)j.box=box;jobs.push(...js);}
 const dig=(pts:readonly SandPt[],dt:number,p:{r?:number;rate?:number;depth?:number;spill?:number}={})=>stroke(3,pts,p.r??.34,[p.r??.34,(p.rate??1.1)*dt,p.depth??.75,p.spill??.22],false,dt);
 const pile=(pts:readonly SandPt[],dt:number,p:{r?:number;rate?:number;max?:number}={})=>stroke(4,pts,p.r??.3,[p.r??.3,(p.rate??1.3)*dt,p.max??1.25,0],true,dt);
 const smooth=(pts:readonly SandPt[],dt:number,p:{r?:number;strength?:number}={})=>stroke(5,pts,p.r??.45,[p.r??.45,Math.min(1,(p.strength??1)*dt*30),0,0],false,dt);

 // ---- SAND-9: today's tools. Each is on the field, in the picture and in the copy before the next frame.
 const put=(j:Omit<Job,'raise'|'box'>,pts:readonly SandPt[],pad:number,raise:boolean)=>{const box=boxOf(pts,pad);mark(box);wake(box);jobs.push({...j,raise,box});};
 /** a bucket tower `k` (0..1) of the way up; top = its sand's height (y) */
 function stampTower(x:number,z:number,p:{edge:number;side:number;top:number;foot:number;footH:number;footIn:number},k:number){put({mode:10,segs:[[x,z,x,z]],arcs:[0],P:[p.edge,p.side,p.top,k],Q:[p.foot,p.footH,p.footIn,0]},[[x,z]],p.foot+.14,true);}
 /** a wall along `segs`, `phase` = battlement metres at each piece's ends, risen as far as `front` */
 function stampWall(segs:readonly (readonly [number,number,number,number])[],phase:readonly (readonly [number,number])[],p:{edge:number;h:number;run:number;side:number;footH:number;cren:number;gap:number},front:number){
  for(let i=0;i<segs.length;i+=MAX_SEGS){const s=segs.slice(i,i+MAX_SEGS),a=phase.slice(i,i+MAX_SEGS);put({mode:11,segs:s.map(q=>[q[0],q[1],q[2],q[3]]),arcs:a.map(q=>q[0]),ends:a.map(q=>q[1]),P:[p.edge,p.h,front,p.run],Q:[p.side,p.footH,p.cren,p.gap]},s.flatMap(q=>[[q[0],q[1]],[q[2],q[3]]] as SandPt[]),p.edge+.24,true);}}
 /** dabs of a spade (or, `up`, of poured sand): x, z, metres, direction (9 = none), rim thrown */
 function dabs(l:readonly (readonly [number,number,number,number,number])[],p:{r:number;limit:number;rim:number;mid:number;half:number;/** walls and towers are left alone */keep?:boolean},up:boolean){
  for(let i=0;i<l.length;i+=MAX_SEGS){const s=l.slice(i,i+MAX_SEGS),pts=s.map(q=>[q[0],q[1]] as SandPt),e=s[s.length-1],a=s[0],wet=waterAt(e[0],e[1])>.03,dx=e[0]-a[0],dz=e[1]-a[1],L=Math.hypot(dx,dz);
   put({mode:up?13:12,segs:s.map(q=>[q[0],q[1],q[2],q[3]]),arcs:s.map(q=>q[4]),P:[p.r,p.limit,0,0],Q:[p.rim,p.mid,p.half,p.keep?1:0],stir:wet?[e[0],e[1],p.r*1.3,.02,L?dx/L*Math.min(.04,L*.3):0,L?dz/L*Math.min(.04,L*.3):0]:undefined},pts,up?p.r:p.rim,up);}}
 /** SAND-24: a rake drawn along `line` (its last half metre again each time: bends stay whole) */
 function rake(line:readonly SandPt[],p:{half:number;gap:number;deep:number}){for(let i=0;i<line.length-1;i+=MAX_SEGS-6){const l=line.slice(i,i+MAX_SEGS+1);put({mode:15,segs:l.slice(1).map((e,k)=>[l[k][0],l[k][1],e[0],e[1]]),arcs:l.slice(1).map(()=>0),P:[p.half,p.gap,p.deep,0],Q:[0,0,0,0]},l,p.half+p.gap,false);if(i+MAX_SEGS>=line.length-1)break;}}
 /** a brush that evens out, `passes` times along the line */
 function even(pts:readonly SandPt[],r:number,strength:number,passes:number,keep=false){const line=resample(pts,Math.max(cell*2,r*.35)),segs:number[][]=[];for(let i=0;i<Math.max(1,line.length-1)&&segs.length<MAX_SEGS;i++){const b=line[Math.min(line.length-1,i+1)];segs.push([line[i][0],line[i][1],b[0],b[1]]);}
  for(let k=0;k<passes;k++)put({mode:14,segs,arcs:segs.map(()=>0),P:[r,strength,keep?1:0,0],Q:[0,0,0,0]},line,r+cell*6,false);}

 /** take over `q`'s field, water, clock and undo copies (same area, another cell size) */
 function adopt(q:SandPhysics){const t=q.handover(),m=mat(ADOPT_FS,{uS:nul(),uM:{value:[t.cols,t.rows]}});time=t.time;for(const w of t.waves)waves.push(w);
  guarded(()=>{for(const [P,src] of [[sand,t.sand],[water,t.water],...(plan&&t.plan?[[plan,t.plan]]:[])] as [Pair,T.WebGLRenderTarget][]){m.uniforms.uS.value=src.texture;draw(m,P.b,gAll.g);P.dirty.fill(1);flip(P);}
   const r=mat(RESHOT_FS,{uF:nul(),uM:{value:[t.cols,t.rows]}});serial=t.serial;t.pool.forEach((p,i)=>{serials[i]=t.serials[i];if(!p||!t.serials[i])return;pool[i]=half(cols,rows);r.uniforms.uF.value=p.texture;draw(r,pool[i],gAll.g);});r.dispose();
   redraw();takeCopy(true);askCopy();takeCopy(true);});clear();built.fill(1);swell=time+15;m.dispose();}

 let acc=0,mixV=1,awake=false;yield {mats:Object.values(M)};setUp();yield;reset();yield;if(o.from)adopt(o.from);
 return {area,cell,cols,rows,towers,waves,stats,format:fmt,
  /** Move on by a frame. At most 3 steps (a slow frame slows the sea, it never piles up work). false = nothing moves: the view may stop drawing. */
  advance(dt:number):boolean{if(lost)return false;takeCopy();acc+=Math.min(dt,PHYS_STEP*2);if(acc>PHYS_STEP*2.2)acc=PHYS_STEP*2.2/* late frames make the sea a little slower, never more work a frame */;
   const hand=jobs.length>0;if(hand||acc>=PHYS_STEP)guarded(()=>{applyNow();while(acc>=PHYS_STEP){acc-=PHYS_STEP;awake=step();}});
   mixV=awake?acc/PHYS_STEP:1;if(!awake&&wantCopy)guarded(askCopy);return hand||awake||fence!==null||waves.length>0;},
  /** the wave button: strength 0..1, on top of the running surf */strike(strength:number){addWave(waveOf(strength,time,nextId+time));},
  addWave,/** SAND-10: the goal was moved */setKeep(x:number,z:number,r:number){M.stamp.uniforms.uKeep.value.set(x,z,r);},/** SAND-9 */baseTexture:base,/** SAND-21: where towers were built */hold,stampTower,stampWall,dabs,even,rake,mend,missing,release,setField,/** the sea edge drawn back (m) while a wave is held */set draw(v:number){M.depth.uniforms.uDraw.value=v;},/** the last copy: built, depth, activity, packed | surface, flow x, z, foam (16 cm or so a texel) */get small(){return {seen,flow,asBuilt,cols:cc,rows:cr,step:cell*4};},handover:()=>({cols,rows,time,waves:waves.slice(),sand:sand.a,water:water.a,plan:plan?plan.a:null,pool,serials,serial}),setWaves(l:readonly SandWave[]){waves.length=0;for(const w of l)addWave(w);},set erode(v:number){M.sand.uniforms.uErode.value=v;},
  /** fill the uniforms SAND_SAMPLE_GLSL declares */bind(u:Record<string,T.IUniform>){u.uPA.value=show.b.textures[0];u.uPB.value=show.b.textures[1];u.uNA.value=show.a.textures[0];u.uNB.value=show.a.textures[1];u.uMix.value=mixV;},
  uniforms():Record<string,T.IUniform>{return {uPA:nul(),uPB:nul(),uNA:nul(),uNB:nul(),uMix:{value:1},uArea:{value:new T.Vector4(area.x0,area.z0,area.w,area.d)}};},
  get time(){return time;},/** goes up with every copy: rebuild colliders when it changes */get copySerial(){return serialC;},
  tower,wall,dig,pile,smooth,towerHealth,snapshot,restore,save,hurry,load,readField,reset,
  heightAt,builtAt,waterAt,
  /** for floating things: water surface height, depth, flow (m/s) at a point; plain numbers from the small copy */
  surfaceAt(x:number,z:number,out:{y:number;depth:number;vx:number;vz:number}={y:0,depth:0,vx:0,vz:0}){out.y=look(flow,x,z,0);out.depth=waterAt(x,z);out.vx=look(flow,x,z,1);out.vz=look(flow,x,z,2);return out;},
  /** share of a disc standing under more than `d` of water (the goal: > .5 for a quarter second = conceded) */wetShare:(x:number,z:number,r:number,d=.03)=>around(x,z,r,(a,b)=>waterAt(a,b)>d?1:0),
  pick:(org:readonly [number,number,number],dir:readonly [number,number,number])=>rayHit(heightAt,area,org,dir),
  /** GPU memory held (bytes) */get gpuBytes(){return cols*rows*(16*4+16*2+4+8*pool.filter(Boolean).length)+cc*3*cr*16+(plan?cols*rows*32:0);},
  /** tests only: exact steps, and waiting for the copy */debug:{steps(n:number){guarded(()=>{for(let i=0;i<n;i++){awake=step();takeCopy(true);}});mixV=1;},sync(){guarded(()=>{takeCopy(true);askCopy();takeCopy(true);});},get sand(){return sand.a;},get water(){return water.a;},baseData,S,W,
   /** what keeps tiles awake: [x, z, speed or sand moved (m a step), depth] */moving(){const w:number[][]=[],m:number[][]=[];for(let i=0;i<cc*cr;i++){const b=seen[i*4+2],k=Math.floor(b/10),v=b-k*10,at=[area.x0+(i%cc*4+2)*cell,area.z0+(Math.floor(i/cc)*4+2)*cell];if(v>.035&&seen[i*4+1]>.003)w.push([...at,v,seen[i*4+1]]);if(k>=14)m.push([...at,k*1e-5,seen[i*4+1]]);}return {w,s:m};}},
  dispose(){lost=true;cv.removeEventListener('webglcontextlost',onLost);cv.removeEventListener('webglcontextrestored',onBack);for(const r of [sand.a,sand.b,water.a,water.b,show.a,show.b,small,...(plan?[plan.a,plan.b]:[]),...pool.filter(Boolean)])r.dispose();for(const m of Object.values(M))m.dispose();
   for(const g of geos)g.g.dispose();base.dispose();firmTex.dispose();if(fence)gl.deleteSync(fence);if(pbo)gl.deleteBuffer(pbo);}};
}
export type SandPhysics=ReturnType<typeof createSandPhysics>;

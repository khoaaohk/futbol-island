import * as T from 'three';
import {noBlockFor} from './noBlockPrograms';import {lagOn} from '../lagSwitches';import {gameQuery} from '../rootViewState';
/**
 * first-draw (Dec 26 2026; `&lag_firstdraw=0` = as before; _recovery-nov20/calm/FIRST-DRAW-HANDOFF.md): THE FIRST DRAW OF A PROGRAM, WHERE NOBODY SEES IT.
 * A finished program is not all the driver needs: at the first DRAW it makes a pipeline (the program for this vertex layout, blending, colour mask, picture format), 20 to 130 ms in one go, and the picture stands
 * still for it. Behind the card about forty of them stood in one row (two seconds of card), and those of the people in the street came in the first two seconds of play: 443 of the 556 ms that WebKit froze there.
 * So as soon as a program is ready its pipeline is made with three empty corners: before the island is built the driver has nothing to draw anyway.
 *  - The same state as the real draw, or it is another pipeline and buys nothing: the vertex layout exactly as three binds it (WebGLBindingStates.setupVertexAttributes: size, type, stride, offset, divisor; a missing
 *    attribute stays off), blending and masks through three's own `state.setMaterial`, the canvas itself for the scene (no other target has its format), a small twin of the shadow map for shadows.
 *  - Nothing is uploaded and nothing shows: one buffer of zeros for every attribute, uniforms still zero (every corner falls on one point), no texture. Samplers of different kinds must not share a unit (the draw
 *    would be refused): one unit for each kind; three sets its own at the first real draw.
 *  - Only before control: a draw to the canvas outside a picture clears it for the next one. The island is drawn again before the card goes.
 *  - The driver is asked nothing while it works on them: any answer waits behind them, and the page with it (`busy`; `renderer.__busy` for three's own questions, safeCompileAsync.ts).
 */
type Prog={id?:number;program?:unknown;getUniforms:()=>unknown;getAttributes:()=>Record<string,{location:number;locationSize:number}>};
type Uni={seq?:Uni[];addr?:WebGLUniformLocation;type?:number;size?:number;cache?:unknown[]};
type Attr=T.BufferAttribute&{isInterleavedBufferAttribute?:boolean;isInstancedBufferAttribute?:boolean;isFloat16BufferAttribute?:boolean;gpuType?:number;meshPerAttribute?:number;offset:number;data:T.InterleavedBuffer&{isInstancedInterleavedBuffer?:boolean;meshPerAttribute?:number}};
type Gl=WebGL2RenderingContext;
export type FirstDraw={
 /** The object `o` will be drawn with the program `p` (finished) and the material `m`; `shadow`: in the shadow pass; `sure`: in the first picture, or right after it. false = this pipeline is made or waits already. */
 offer(p:object,o:T.Object3D,m:T.Material,shadow:boolean,sure:boolean):boolean;
 /** Make the next ones, about `ms` of the driver's time and one at least; the sure ones first, the others only with `all` (the driver has nothing else to do). Returns how many. */
 step(ms?:number,all?:boolean):number;
 /** The driver still works on them, as far as we can tell: ask it nothing. */
 busy(t?:number):boolean;
 /** An answer of the driver that was asked for at `at` took `ms`: how fast this device makes them is learned from it. true = it stood behind them (no sign of a slow driver). */
 answered(at:number,ms:number):boolean;
 readonly left:number;readonly made:number;/** this device's time for one, compared to an M4 */readonly factor:number;
 /** Also on the title: Safari makes its own picture in another process than ours; Chrome makes both in one, and the title would stutter for 20 to 130 ms at each. */
 readonly title:boolean;
 dispose():void};
/** What one of them costs the driver on an M4 (WebKit, medians of Dec 27 2026: people 87, the swell 133, standard 36, lambert 39, shadows 19, the small ones 14; the sea creatures 95 to 130 in Chrome); other devices take `factor` times that: FD_FACTOR
 *  until an answer tells. An answer over FD_WAITED_MS stood behind them. */
export const FD_FACTOR=1.5,FD_FACTOR_MAX=3,FD_WAITED_MS=3;
export const pipeCost=(m:T.Material)=>/^bean-(?!depth)/.test(m.name)?90:m.name==='sea-swell'?130:/^(?:sea-creature|zone-life)/.test(m.customProgramCacheKey())?100:/Standard|Physical|Lambert/.test(m.type)?40:17;
/** Straight back into the game (`/play?from=resume`, a room's leave): there is no title to make them on, so all of them stood behind the card. Dec 28 2026, M4, WebKit, programs new to the driver: 8.0 s to control
 *  against 7.0 s without, and no stop in the first 6 s of play either way. With a title: 2.15 s both ways, stops over 50 ms in 1 start of 5 against 4 of 5 without. */
export const straightIn=(search?:string):boolean=>{try{return gameQuery(new URLSearchParams(search??window.location.search));}catch{return false;}};
/** For the load warm (LoadWarm.first): the title's renderer, or Town's own when the title made none; null when the page opens straight in the game. */
export const firstDraws=(renderer:T.WebGLRenderer)=>()=>lagOn('calm')&&lagOn('firstdraw')&&!straightIn()?createFirstDraw(renderer):null;
const safari=()=>{try{const u=navigator.userAgent;return /AppleWebKit/.test(u)&&!/Chrom(e|ium)\//.test(u);}catch{return false;}};
/** WebGLAttributes.createBuffer: the type of the numbers. */
const typeOf=(a:unknown,half?:boolean):[number,number]=>a instanceof Float32Array?[5126,4]:a instanceof Uint16Array?[half?5131:5123,2]:a instanceof Int16Array?[5122,2]:a instanceof Uint32Array?[5125,4]:a instanceof Int32Array?[5124,4]:a instanceof Int8Array?[5120,1]:a instanceof Uint8Array||a instanceof Uint8ClampedArray?[5121,1]:[0,0];
/** One texture unit for each kind of sampler that is not a plain 2D one (those keep 0): 2D array, cube, 3D, whole numbers (three's batches). */
const UNIT:Record<number,number>={0x8DC1:1,0x8B60:2,0x8B5F:3,0x8DD2:4,0x8DCA:5};
type Slot={at:number;n:number;type:number;norm:boolean;stride:number;off:number;div:number;int:boolean};
/** The vertex layout three would bind for this object and program; null = it cannot be told (an attribute with no known numbers). */
export function layoutOf(o:T.Object3D,atts:Record<string,{location:number;locationSize:number}>):Slot[]|null{
 const g=(o as T.Mesh).geometry,inst=o as T.InstancedMesh,out:Slot[]=[];if(!g)return null;
 for(const name in atts){const a=atts[name];if(!(a.location>=0))continue;
  const b=(g.attributes[name]??(name==='instanceMatrix'?inst.instanceMatrix:name==='instanceColor'?inst.instanceColor:undefined)) as Attr|undefined|null;if(!b)continue;
  const il=!!b.isInterleavedBufferAttribute,[type,bytes]=typeOf(il?b.data.array:b.array,b.isFloat16BufferAttribute);if(!type)return null;
  const n=b.itemSize/a.locationSize,stride=(il?b.data.stride:b.itemSize)*bytes,div=il?b.data.isInstancedInterleavedBuffer?b.data.meshPerAttribute??1:0:b.isInstancedBufferAttribute?b.meshPerAttribute??1:0;
  for(let i=0;i<a.locationSize;i++)out.push({at:a.location+i,n,type,norm:b.normalized,stride,off:((il?b.offset:0)+n*i)*bytes,div,int:type===5124||type===5125||b.gpuType===T.IntType});}
 return out.sort((x,y)=>x.at-y.at);
}
/** The primitives, as the driver sorts them: points, lines, triangles (WebGLRenderer.renderBufferDirect). */
const modeOf=(o:T.Object3D,m:T.Material)=>{const x=o as T.Mesh&{isPoints?:boolean;isLine?:boolean};return x.isPoints?0:x.isLine||(m as T.MeshBasicMaterial).wireframe?1:4;};
export function createFirstDraw(renderer:T.WebGLRenderer,o_:{now?:()=>number;title?:boolean}={}):FirstDraw|null{
 const now=o_.now??(()=>performance.now()),title=o_.title??safari(),gl=renderer.getContext?.() as Gl|undefined,state=renderer.state as unknown as {setMaterial(m:T.Material,cw:boolean):void;useProgram(p:unknown):boolean};if(!gl||typeof gl.createVertexArray!=='function')return null;
 type Job={p:Prog;m:T.Material;v:WebGLVertexArrayObject|null;mode:number;shadow:boolean;k:string;ms:number};
 const jobs:Job[]=[],rest:Job[]=[],seen=new Set<string>(),asked=new WeakSet<object>();let zeros:WebGLBuffer|null=null,shade:T.WebGLRenderTarget|null=null,made=0,gone=false,/** handed over since the driver was last free, in M4 milliseconds */work=0,from=0,factor=FD_FACTOR;const busy=(t=now())=>work>0&&t<from+work*factor;
 /** three remembers the unit it gave a sampler: one that it has set already stays. */
 const samplers=(u:Uni)=>{if(u.seq){u.seq.forEach(samplers);return;}const n=UNIT[u.type??0];if(n&&u.addr&&!u.cache?.length)gl.uniform1iv(u.addr,new Int32Array(u.size??1).fill(n));};
 /** The corners of one pipeline: `s` over the buffer of zeros. Made when it is offered: a new name may ask the driver, and an answer waits behind the draws. */
 const corners=(s:Slot[])=>{const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING),buf=gl.getParameter(gl.ARRAY_BUFFER_BINDING)/* the page's own answers: nothing waits for them */,v=gl.createVertexArray();gl.bindVertexArray(v);
  if(!zeros){zeros=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,zeros);gl.bufferData(gl.ARRAY_BUFFER,4096,gl.STATIC_DRAW);new T.BufferAttribute(new Uint8Array(1),1).onUploadCallback();/* as three after each of its own: lib/graphics/geometryCopies.ts would take this buffer for the next attribute's */}else gl.bindBuffer(gl.ARRAY_BUFFER,zeros);
  for(const x of s){gl.enableVertexAttribArray(x.at);if(x.div)gl.vertexAttribDivisor(x.at,x.div);if(x.int)gl.vertexAttribIPointer(x.at,x.n,x.type,x.stride,x.off);else gl.vertexAttribPointer(x.at,x.n,x.type,x.norm,x.stride,x.off);}
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);return v;};
 const draw=(j:Job)=>{const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING),was=renderer.getRenderTarget();
  try{renderer.setRenderTarget(j.shadow?shade:null);state.setMaterial(j.m,false);state.useProgram(j.p.program);if(!asked.has(j.p)){asked.add(j.p);samplers(j.p.getUniforms() as Uni);}gl.bindVertexArray(j.v);gl.drawArraysInstanced(j.mode,0,3,1);}
  finally{gl.bindVertexArray(vao);gl.deleteVertexArray(j.v);renderer.setRenderTarget(was);}};
 (renderer as {__busy?:()=>boolean}).__busy=busy;
 return {title,busy,
  offer(p0,o,m,shadow,sure){const p=p0 as Prog;if(gone||!p.program)return false;
   const s=layoutOf(o,p.getAttributes());if(!s)return false;const mode=modeOf(o,m);
   const k=[p.id,shadow?'s':m.transparent||m.blending!==T.NormalBlending?[m.blending,m.premultipliedAlpha,m.blendSrc,m.blendDst,m.blendEquation,m.blendSrcAlpha,m.blendDstAlpha,m.blendEquationAlpha].join('.'):'-',m.colorWrite,m.alphaToCoverage,mode,...s.map(x=>[x.at,x.n,x.type,+x.norm,x.stride,x.off,x.div].join('.'))].join('|');
   if(seen.has(k)){const i=sure?rest.findIndex(j=>j.k===k):-1;if(i>=0)jobs.push(...rest.splice(i,1));return false;}seen.add(k);p.getUniforms();
   if(shadow&&!shade){shade=new T.WebGLRenderTarget(4,4,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});renderer.initRenderTarget(shade);}
   (sure?jobs:rest).push({p,m,v:corners(s),mode,shadow,k,ms:pipeCost(m)});return true;},
  step(ms=0,all=false){let n=0,w=0,j:Job|undefined;while((!n||w*factor<ms)&&!gone&&!gl.isContextLost()&&(j=jobs.shift()??(all?rest.shift():undefined))){try{draw(j);n++;made++;w+=j.ms;noBlockFor(renderer)?.drawn(j.p);}catch{/* its first real draw makes it, as before */}}
   if(n){gl.flush();const t=now();if(!busy(t)){from=t;work=0;}work+=w;}return n;},
  answered(at,ms){if(!work)return false;const waited=ms>FD_WAITED_MS;/* it waited for what was left of them: now we know; no wait: it may be faster still */factor=Math.max(1,Math.min(FD_FACTOR_MAX,waited?(at+ms-from)/work:factor*.85));work=0;return waited;},
  get left(){return jobs.length+rest.length;},get made(){return made;},get factor(){return factor;},
  dispose(){if(gone)return;gone=true;work=0;delete (renderer as {__busy?:unknown}).__busy;seen.clear();try{for(const j of [...jobs,...rest])gl.deleteVertexArray(j.v);jobs.length=rest.length=0;gl.deleteBuffer(zeros);shade?.dispose();}catch{/* the context is gone */}},
 };
}

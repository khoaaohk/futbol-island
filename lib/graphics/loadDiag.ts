import type * as T from 'three';import {beacon} from '../loadBeacon';
/**
 * Fine-grained load beacons around the island's first draws (Nov 30 2026, diagnostic). The iPhone XS dies between Town's
 * `town:upload-start` and its first upload slice, twice, to the step: memory or a deterministic crash in the first draw (a comic
 * program link, a texture upload). While armed this leaves a beacon BEFORE each risky operation, so the next readout names it:
 *   g:<mesh name | material type>  before an object's draw (only while `armObjects(n)` has budget left: Town's first slice, frame 0)
 *   link:<n>                       before each gl.linkProgram (n = programs linked since install)
 *   tex:<w>x<h> <internal format>  before each texture allocation / image upload (texStorage2D / texImage2D / compressed)
 * Caps keep the record small (BEACON_CAP in lib/loadBeacon.ts). `uninstall()` restores every wrapped function. Never throws.
 */
export const DIAG_OBJECT_CAP=40,DIAG_TEX_CAP=30,DIAG_LINK_CAP=60;
type Gl=WebGL2RenderingContext&Record<string,unknown>;
export type LoadDiag={armObjects(n:number):void;uninstall():void;counts:{objects:number;links:number;tex:number}};
let active:LoadDiag|null=null;
/** The installed diag (null when none): Town's gate and frame 0 arm it. */
export function loadDiag():LoadDiag|null{return active;}
/** Pure: a short label for an object's draw. */
export function drawLabel(object:{name?:string;type?:string}|null,material:{name?:string;type?:string}|null):string{
 const n=object?.name||material?.name||material?.type||object?.type||'?';return 'g:'+n;
}
/** Pure: `tex:` label from texImage2D / texStorage2D / compressedTexImage2D arguments. */
export function texLabel(fn:string,args:unknown[]):string{
 const num=(v:unknown)=>typeof v==='number'?v:NaN;let w=NaN,h=NaN,f=NaN;
 if(fn==='texStorage2D'){f=num(args[2]);w=num(args[3]);h=num(args[4]);}
 else if(fn==='compressedTexImage2D'){f=num(args[2]);w=num(args[3]);h=num(args[4]);}
 else if(fn==='texImage2D'){f=num(args[2]);if(args.length>=9){w=num(args[3]);h=num(args[4]);}else{const s=args[5] as {width?:number;height?:number;videoWidth?:number}|undefined;w=s?.width??NaN;h=s?.height??NaN;}}
 return `tex:${w}x${h} ${Number.isFinite(f)?f.toString(16):'?'}`;
}
export function installLoadDiag(renderer:T.WebGLRenderer):LoadDiag|null{
 try{
  if(active)return active;
  const gl=renderer.getContext() as Gl,counts={objects:0,links:0,tex:0};let objBudget=0;
  const restore:(()=>void)[]=[];
  const wrapGl=(fn:string,before:(args:unknown[])=>void)=>{const orig=gl[fn] as ((...a:unknown[])=>unknown)|undefined;if(typeof orig!=='function')return;
   gl[fn]=function(this:unknown,...a:unknown[]){try{before(a);}catch{}return orig.apply(gl,a);};restore.push(()=>{gl[fn]=orig;});};
  wrapGl('linkProgram',()=>{counts.links++;if(counts.links<=DIAG_LINK_CAP)beacon(`link:${counts.links}`);});
  for(const fn of ['texStorage2D','texImage2D','compressedTexImage2D'])wrapGl(fn,a=>{if(fn==='texImage2D'&&a[1]!==0)return;counts.tex++;if(counts.tex<=DIAG_TEX_CAP)beacon(texLabel(fn,a));});
  const r=renderer as T.WebGLRenderer&{renderBufferDirect:(...a:unknown[])=>void};const origDraw=r.renderBufferDirect;
  r.renderBufferDirect=function(...a:unknown[]){if(objBudget>0){objBudget--;counts.objects++;try{beacon(drawLabel(a[4] as {name?:string;type?:string},a[3] as {name?:string;type?:string}));}catch{}}return origDraw.apply(r,a);};
  restore.push(()=>{r.renderBufferDirect=origDraw;});
  active={counts,armObjects(n){objBudget=Math.max(0,n);},uninstall(){objBudget=0;for(const f of restore.reverse())try{f();}catch{}restore.length=0;active=null;}};
  return active;
 }catch{return null;}
}
/** Pure: the periodic play beacon. */
export function playLabel(frame:number,upBytes:number,links:number,textures:number,cpuBytes:number):string{
 const mb=(b:number)=>(b/1048576).toFixed(0);return `f${frame} up${mb(upBytes)} l${links} t${textures} cpu${mb(cpuBytes)}`;
}
/**
 * After the first frame (the iPhone XS died in the first seconds of play, Nov 30 2026): one beacon every 10 frames for 180 frames,
 * then every 0.5 s until the 30 s alive mark: `f<frame> up<MB uploaded since frame 0> l<programs> t<textures> cpu<MB of geometry CPU
 * copies alive in the scene>`. Counts buffer uploads by wrapping gl.bufferData / bufferSubData / texStorage2D / texImage2D (bytes only,
 * no beacon per call). `isFreed` skips freed copies (reading them would trip geometryCopies' trap). Stops itself; never throws.
 */
/**
 * Render-target watch (Nov 30 2026, the iPhone XS dies 1-3 s after frame 0): from the renderer's creation for RT_WATCH_MS, every
 * texture / renderbuffer attached to a framebuffer writes `rt:<w>x<h> <format hex> <c|d|s>` to the load beacon (a new
 * WebGLRenderTarget or a setSize re-allocation), and the alive count / bytes are kept for the per-frame lines (deletes subtract).
 */
export const RT_WATCH_MS=45_000,RT_BEACON_CAP=40;
const rtStats={n:0,bytes:0,beacons:0};
export function renderTargetStats(){return {n:rtStats.n,bytes:rtStats.bytes};}
/** Pure: bytes per texel for a sized internal format (unknown: 4). */
export function texelBytes(f:number):number{return ({0x8058:4,0x8C43:4,0x881A:8,0x8814:16,0x822E:4,0x8D48:1,0x81A5:2,0x81A6:4,0x8CAC:4,0x88F0:4,0x8CAD:8,0x8229:1,0x822B:2,0x822D:2,0x8230:8,0x8051:3,0x8D62:2,0x8C3A:4} as Record<number,number>)[f]??4;}
export function installRtWatch(renderer:T.WebGLRenderer):()=>void{
 const restore:(()=>void)[]=[];
 try{
  const gl=renderer.getContext() as Gl,size=new WeakMap<object,{w:number;h:number;f:number;b:number}>(),attached=new WeakSet<object>();
  const wrap=(fn:string,after:(a:unknown[],r:unknown)=>void)=>{const orig=gl[fn] as ((...a:unknown[])=>unknown)|undefined;if(typeof orig!=='function')return;
   gl[fn]=function(...a:unknown[]){const r=orig.apply(gl,a);try{after(a,r);}catch{}return r;};restore.push(()=>{gl[fn]=orig;});};
  const bound=(t:number)=>gl.getParameter(t===0x8D41?0x8CA7:t===0x8513?0x8514:0x8069) as object|null;// RENDERBUFFER_BINDING / cube / 2D
  wrap('texStorage2D',a=>{const t=bound(Number(a[0]));if(t){const w=Number(a[3]),h=Number(a[4]),f=Number(a[2]);size.set(t,{w,h,f,b:w*h*texelBytes(f)*(Number(a[1])>1?1.33:1)});}});
  wrap('texImage2D',a=>{if(a.length<9||a[1]!==0)return;const t=bound(Number(a[0]));if(t){const w=Number(a[3]),h=Number(a[4]),f=Number(a[2]);size.set(t,{w,h,f,b:w*h*texelBytes(f)});}});
  const rb=(a:unknown[],ms:boolean)=>{const t=bound(0x8D41);if(!t)return;const o=ms?1:0,samples=ms?Math.max(1,Number(a[1])):1,f=Number(a[1+o]),w=Number(a[2+o]),h=Number(a[3+o]);size.set(t,{w,h,f,b:w*h*texelBytes(f)*samples});};
  wrap('renderbufferStorage',a=>rb(a,false));wrap('renderbufferStorageMultisample',a=>rb(a,true));
  const attach=(obj:unknown,att:number)=>{if(!obj||attached.has(obj as object))return;attached.add(obj as object);const s=size.get(obj as object);rtStats.n++;rtStats.bytes+=s?.b??0;
   if(rtStats.beacons++<RT_BEACON_CAP)beacon(`rt:${s?s.w+'x'+s.h:'?'} ${s?s.f.toString(16):'?'} ${att===0x8D00?'d':att===0x8D20?'s':att===0x821A?'ds':'c'}`);};
  wrap('framebufferTexture2D',a=>attach(a[3],Number(a[1])));wrap('framebufferRenderbuffer',a=>attach(a[3],Number(a[1])));
  const del=(a:unknown[])=>{const o=a[0] as object|null;if(o&&attached.has(o)){attached.delete(o);rtStats.n--;rtStats.bytes-=size.get(o)?.b??0;}};
  wrap('deleteTexture',del);wrap('deleteRenderbuffer',del);
 }catch{/* best effort */}
 const end=()=>{for(const f of restore.reverse())try{f();}catch{}restore.length=0;};
 if(typeof setTimeout!=='undefined')setTimeout(end,RT_WATCH_MS);
 return end;
}
/** Every frame for this many frames after frame 0 gets its own line; renderer.render calls are named in the first PASS_FRAMES. */
export const PLAY_EVERY_FRAMES=90,PASS_FRAMES=2;
export function startPlayBeacons(renderer:T.WebGLRenderer,scene:T.Object3D,isFreed:(a:unknown)=>boolean,/** how many of the first pictures count the memory in one walk; calm-start: none (5 to 7 ms each on a slow phone, in the ten pictures after control): their lines say cpu0 */whole=10):()=>void{
 let stop=false,frame=0,up=0,lastBeacon=0,raf=0,lastSent=0,lastKey='';const restore:(()=>void)[]=[];
 try{
  const gl=renderer.getContext() as Gl;
  const wrap=(fn:string,bytes:(a:unknown[])=>number)=>{const orig=gl[fn] as ((...a:unknown[])=>unknown)|undefined;if(typeof orig!=='function')return;
   gl[fn]=function(...a:unknown[]){try{up+=bytes(a)||0;}catch{}return orig.apply(gl,a);};restore.push(()=>{gl[fn]=orig;});};
  const size=(v:unknown)=>typeof v==='number'?v:(v as ArrayBufferView|null)?.byteLength??0;
  wrap('bufferData',a=>size(a[1]));wrap('bufferSubData',a=>size(a[2]));
  wrap('texStorage2D',a=>Number(a[3])*Number(a[4])*4*1.33);
  wrap('texImage2D',a=>{if(a.length>=9)return Number(a[3])*Number(a[4])*4;const s=a[5] as {width?:number;height?:number}|undefined;return (s?.width??0)*(s?.height??0)*4;});
 }catch{/* counts stay 0 */}
 const weigh=(g:T.BufferGeometry,seen:Set<object>)=>{if(seen.has(g))return 0;seen.add(g);let b=0;
   const take=(a:unknown)=>{if(!a||seen.has(a as object)||isFreed(a))return;seen.add(a as object);const x=a as {array?:ArrayBufferView;data?:{array?:ArrayBufferView}};
    const arr=x.data?x.data.array:x.array;if(arr&&!seen.has(arr)){seen.add(arr);b+=arr.byteLength;}};
   for(const k in g.attributes)take(g.attributes[k]);take(g.index);return b;};
 const cpu=()=>{let b=0;const seen=new Set<object>();scene.traverse(o=>{const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined;if(g?.isBufferGeometry)b+=weigh(g,seen);});return b;};
 /** The same count, a few things a picture: the whole walk is 10 ms on a Mac and 50 or more on a phone, and it came twice a second for the first half minute (a hitch you feel, on the island and under water). */
 let walk:{todo:T.Object3D[];seen:Set<object>;b:number}|null=null,rest=0;
 const stroll=(n:number)=>{if(!walk&&rest-->0)return;/* asked for twice a second at most: no second round at once */const w=walk??={todo:[scene],seen:new Set(),b:0};while(n-->0){const o=w.todo.pop();if(!o){cpuLast=w.b;walk=null;rest=20;return;}for(const c of o.children)w.todo.push(c);const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined;if(g?.isBufferGeometry)w.b+=weigh(g,w.seen);}};
 let prevT=performance.now(),cpuLast=0;// cpu: whole for the first `whole` frames, then as the stroll finds it
 const tick=()=>{if(stop)return;frame++;const now=performance.now(),ms=now-prevT;prevT=now;if(frame>whole)try{stroll(140);}catch{walk=null;}
  if(frame<=PLAY_EVERY_FRAMES){try{const rt=renderTargetStats();beacon(`f${frame} ${Math.round(ms)} up${(up/1048576).toFixed(1)} l${renderer.info.programs?.length??0} t${renderer.info.memory.textures} rt${rt.n}/${Math.round(rt.bytes/1048576)} cpu${Math.round((cpuLast=frame<=whole?cpu():cpuLast)/1048576)}`);}catch{}lastBeacon=now;}
  else if(frame<=180?frame%10===0:now-lastBeacon>=500){lastBeacon=now;try{const c=cpuLast,key=`${Math.round(up/1048576)} ${renderer.info.programs?.length??0} ${renderer.info.memory.textures} ${Math.round(c/1048576)}`;
   if(key!==lastKey||now-lastSent>=3000){lastKey=key;lastSent=now;beacon(playLabel(frame,up,renderer.info.programs?.length??0,renderer.info.memory.textures,c));}}catch{}}// unchanged readings: one per 3 s (keeps the record's cap for named steps)
  if(now-t0>31_000){end();return;}raf=requestAnimationFrame(tick);};
 // Pass markers in the frames after frame 0: each renderer.render call writes `p:<target WxH|screen> <scene name|type>`.
 try{const r=renderer as T.WebGLRenderer&{render:(s:T.Object3D,c:T.Camera)=>void};const orig=r.render;
  r.render=function(this:unknown,sc:T.Object3D,cam:T.Camera){if(frame>=1&&frame<=PASS_FRAMES){try{const t=renderer.getRenderTarget();beacon(`p:${frame} ${t?t.width+'x'+t.height:'screen'} ${(sc.name||sc.type).slice(0,14)}`);}catch{}}return orig.call(this,sc,cam);};
  restore.push(()=>{if(r.render!==orig)r.render=orig;});}catch{}
 const t0=performance.now();
 const end=()=>{stop=true;walk=null;/* its `seen` held every list the page had let go since: 10 MB for the whole session (heap picture, Dec 29 2026) */cancelAnimationFrame(raf);for(const f of restore.reverse())try{f();}catch{}restore.length=0;};
 try{raf=requestAnimationFrame(tick);}catch{}
 return end;
}

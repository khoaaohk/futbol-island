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
export function startPlayBeacons(renderer:T.WebGLRenderer,scene:T.Object3D,isFreed:(a:unknown)=>boolean):()=>void{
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
 const cpu=()=>{let b=0;const seen=new Set<object>();
  scene.traverse(o=>{const g=(o as T.Mesh).geometry as T.BufferGeometry|undefined;if(!g?.isBufferGeometry||seen.has(g))return;seen.add(g);
   const take=(a:unknown)=>{if(!a||seen.has(a as object)||isFreed(a))return;seen.add(a as object);const x=a as {array?:ArrayBufferView;data?:{array?:ArrayBufferView}};
    const arr=x.data?x.data.array:x.array;if(arr&&!seen.has(arr)){seen.add(arr);b+=arr.byteLength;}};
   for(const k in g.attributes)take(g.attributes[k]);take(g.index);});
  return b;};
 const tick=()=>{if(stop)return;frame++;const now=performance.now();
  if(frame<=180?frame%10===0:now-lastBeacon>=500){lastBeacon=now;try{const c=cpu(),key=`${Math.round(up/1048576)} ${renderer.info.programs?.length??0} ${renderer.info.memory.textures} ${Math.round(c/1048576)}`;
   if(key!==lastKey||now-lastSent>=3000){lastKey=key;lastSent=now;beacon(playLabel(frame,up,renderer.info.programs?.length??0,renderer.info.memory.textures,c));}}catch{}}// unchanged readings: one per 3 s (keeps the record's cap for named steps)
  if(now-t0>31_000){end();return;}raf=requestAnimationFrame(tick);};
 const t0=performance.now();
 const end=()=>{stop=true;cancelAnimationFrame(raf);for(const f of restore.reverse())try{f();}catch{}restore.length=0;};
 try{raf=requestAnimationFrame(tick);}catch{}
 return end;
}

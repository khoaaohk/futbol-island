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

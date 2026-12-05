import type * as T from 'three';
/**
 * lag_calmsplit (Dec 4 2026 night, _recovery-nov20/COLD-FREEZE-DEC4.md; DARK: LAG_DEFAULT_OFF). Real iPhone XS, cold, load2=1: a
 * 0.66-0.90 s main-thread gap at about +11 s in EVERY run, no JS hook logs it, right on `calm:admit` (lib/calmQueue.ts, game:interactive
 * + QUIET_MS) followed by `s:train-warm` / `splash-warm` / `public-world` / `guide`. train-warm and splash-warm call
 * `renderer.compileAsync(root)`, whose first step is a SYNCHRONOUS three compile of every material under the root: program source,
 * then compileShader + linkProgram for each new program in one task (WebKit translates each shader in the web process before the
 * parallel link), i.e. one burst of the train's ~20 programs in a single frame.
 *  `&lag_calmsplit=log`: every calm job beacons its synchronous run time and its total (`cj:<name> <sync ms> <total ms>`); nothing else changes.
 *  `&lag_calmsplit=1`:   the same lines, and train-warm / splash-warm compile ONE object per step (a step = at most CS_STEP_MS of compile
 *                        work, then the next animation frame), then wait for the new programs' completion with at most CS_POLLS status
 *                        reads per frame; the job ends when all are complete (the queue waits for it, as for compileAsync).
 *                        Beacon `cj:<name> split <objects> <programs> <steps> <max step ms>`.
 */
export type CalmSplitMode='log'|'on';
let cached:CalmSplitMode|null|undefined;
export function calmSplitMode(q?:string):CalmSplitMode|null{
 const parse=(s:string):CalmSplitMode|null=>{try{const p=new URLSearchParams(s);if(p.get('lag')==='0')return null;const v=p.get('lag_calmsplit');return v==='1'?'on':v==='log'?'log':null;}catch{return null;}};
 if(q!==undefined)return parse(q);if(cached!==undefined)return cached;
 let v:CalmSplitMode|null=null;try{if(typeof window!=='undefined'&&window.location)v=parse(window.location.search);}catch{v=null;}
 if(typeof window!=='undefined')cached=v;return v;
}
export const CS_STEP_MS=6,CS_POLLS=2,CS_MAX_MS=8000;
type R={compile:(s:any,c:any,t?:any)=>unknown;info:{programs?:{isReady?:()=>boolean}[]|null}};
export type SplitOpts={name:string;beacon:(s:string)=>void;now?:()=>number;frame?:(fn:()=>void)=>void;
 /** around each step's compile (the train's warm(true) / warm(false): its hidden parts shown for the compile only) */enter?:()=>void;exit?:()=>void};
/** Compile the drawables under `root` a few per frame, then wait (cheap polls) until their programs are complete. Never throws. */
export function splitCompile(rendererIn:object,root:T.Object3D,camera:T.Camera,scene:T.Object3D,o:SplitOpts):Promise<void>{
 const renderer=rendererIn as unknown as R,now=o.now??(()=>performance.now());
 const frame=o.frame??((fn:()=>void)=>{if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>fn());else setTimeout(fn,16);});
 const objs:T.Object3D[]=[];
 try{root.traverse(x=>{const m=x as T.Mesh&{isPoints?:boolean;isLine?:boolean;isSprite?:boolean};if((m.isMesh||m.isPoints||m.isLine||m.isSprite)&&m.material)objs.push(x);});}catch{}
 const one=(x:T.Object3D)=>({traverse:(cb:(y:T.Object3D)=>void)=>cb(x),traverseVisible:()=>{}}) as unknown as T.Object3D;// only this object (compile walks the target's subtree)
 const made:{isReady?:()=>boolean}[]=[];let i=0,steps=0,maxStep=0,total=0;const t0=now();
 return new Promise<void>(res=>{
  const finish=()=>{o.beacon(`cj:${o.name} split ${objs.length} ${total} ${steps} ${Math.round(maxStep)}`);res();};
  const wait=()=>{let polls=0;for(let k=made.length-1;k>=0;k--){if(polls>=CS_POLLS)break;polls++;let ok=true;try{ok=!made[k].isReady||!!made[k].isReady!();}catch{ok=true;}if(ok)made.splice(k,1);}
   if(!made.length||now()-t0>CS_MAX_MS){finish();return;}frame(wait);};
  const step=()=>{const s=now();steps++;
   try{o.enter?.();while(i<objs.length){const list=renderer.info.programs??[],b=list.length;try{renderer.compile(one(objs[i]),camera,scene);}catch{}i++;for(let k=b;k<list.length;k++){made.push(list[k]);total++;}if(now()-s>=CS_STEP_MS)break;}}finally{try{o.exit?.();}catch{}}
   const d=now()-s;if(d>maxStep)maxStep=d;
   if(i<objs.length)frame(step);else frame(wait);};
  frame(step);
 });
}

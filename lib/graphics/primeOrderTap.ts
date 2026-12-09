import * as T from 'three';
/** prime-order log part (lib/graphics/primeOrder.ts): loaded on demand (`poLoadTap`) so the default bundle carries none of it. */
let beaconFn:(s:string)=>void=()=>{};
export function poTapBeacon(fn:(s:string)=>void):void{beaconFn=fn;}
// ---- log: the GL tap (instance-level wrap of the renderer's context; installed only with the switch) ----
type Tap={tex:number;texCalls:number;texMB:number;store:number;storeMB:number;mip:number;link:number;sync:number;syncBy:Record<string,number>;
 f0Tex:Set<WebGLTexture>;f0Prog:Set<WebGLProgram>;texBytes:Map<WebGLTexture,number>;linked:Set<WebGLProgram>;inF0:boolean;done:boolean};
const taps=new WeakMap<object,Tap>();
const SYNC=['getProgramParameter','getShaderParameter','getUniformLocation','getAttribLocation','getActiveUniform','getActiveAttrib','getError','readPixels','finish','getParameter','getSyncParameter','clientWaitSync','getProgramInfoLog','getShaderInfoLog','checkFramebufferStatus','getUniformBlockIndex','getBufferSubData'];
/** Wraps the context's own methods (not the prototype: only this renderer). Counts until `poFrame0End`. */
export function poInstallTap(renderer:T.WebGLRenderer):void{
 let gl:WebGL2RenderingContext;try{gl=renderer.getContext() as WebGL2RenderingContext;}catch{return;}if(!gl||taps.has(gl))return;
 const tap:Tap={tex:0,texCalls:0,texMB:0,store:0,storeMB:0,mip:0,link:0,sync:0,syncBy:{},f0Tex:new Set(),f0Prog:new Set(),texBytes:new Map(),linked:new Set(),inF0:false,done:false};taps.set(gl,tap);
 const g=gl as unknown as Record<string,(...a:unknown[])=>unknown>;const units:(WebGLTexture|null)[]=[];let unit=0;
 const wrap=(n:string,f:(a:unknown[])=>void)=>{const o=g[n];if(typeof o!=='function')return;g[n]=function(this:unknown,...a:unknown[]){if(!tap.done)try{f(a);}catch{/* count only */}return o.apply(gl,a);};};
 const bound=()=>units[unit]??null;
 const addBytes=(bytes:number)=>{const t=bound();tap.texMB+=bytes/1048576;if(t)tap.texBytes.set(t,(tap.texBytes.get(t)??0)+bytes);};
 wrap('activeTexture',a=>{unit=(a[0] as number)-gl.TEXTURE0;});
 wrap('bindTexture',a=>{units[unit]=(a[1] as WebGLTexture)??null;});
 wrap('texStorage2D',a=>{tap.store++;tap.storeMB+=(a[3] as number)*(a[4] as number)*4/1048576;const t=bound();if(t&&!tap.texBytes.has(t)){tap.texBytes.set(t,0);tap.tex++;}});
 const raw=(a:unknown[],sub:boolean)=>{tap.texCalls++;let w=0,h=0;if(a.length>=8){w=a[sub?4:3] as number;h=a[sub?5:4] as number;const d=a[a.length-1] as ArrayBufferView|null;if(!sub&&a.length>=9&&d==null){const t=bound();if(t&&!tap.texBytes.has(t)){tap.texBytes.set(t,0);tap.tex++;}return;}if(d&&typeof (d as ArrayBufferView).byteLength==='number'){addBytes((d as ArrayBufferView).byteLength);return;}}
  else{const s=a[a.length-1] as {width?:number;height?:number;videoWidth?:number;videoHeight?:number}|null;w=s?.width??s?.videoWidth??0;h=s?.height??s?.videoHeight??0;}
  const t=bound();if(t&&!tap.texBytes.has(t))tap.tex++;addBytes(w*h*4);};
 wrap('texImage2D',a=>raw(a,false));wrap('texSubImage2D',a=>raw(a,true));
 const cmp=(a:unknown[])=>{tap.texCalls++;const d=a[a.length-1] as ArrayBufferView|null;const t=bound();if(t&&!tap.texBytes.has(t))tap.tex++;addBytes(d&&typeof d.byteLength==='number'?d.byteLength:0);};
 wrap('compressedTexImage2D',cmp);wrap('compressedTexSubImage2D',cmp);
 wrap('generateMipmap',()=>{tap.mip++;});
 wrap('linkProgram',a=>{tap.link++;tap.linked.add(a[0] as WebGLProgram);});
 wrap('useProgram',a=>{if(tap.inF0&&a[0])tap.f0Prog.add(a[0] as WebGLProgram);});
 const draw=()=>{if(!tap.inF0)return;for(const t of units)if(t)tap.f0Tex.add(t);};
 for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements'])wrap(n,draw);
 for(const n of SYNC)wrap(n,()=>{tap.sync++;tap.syncBy[n]=(tap.syncBy[n]??0)+1;});
}
/** Town: frame 0's draw starts (textures / programs used from here to the end count as frame 0's). */
export function poFrame0Start(renderer:T.WebGLRenderer):void{try{const t=taps.get(renderer.getContext());if(t)t.inF0=true;}catch{/* no tap */}}
/** Town: frame 0 drawn: the `po:` lines; the tap stops counting (its wrappers stay, one flag read per call). */
export function poFrame0End(renderer:T.WebGLRenderer):void{let t:Tap|undefined;try{t=taps.get(renderer.getContext());}catch{t=undefined;}if(!t||t.done)return;t.inF0=false;t.done=true;
 let usedN=0,usedB=0,allB=0;for(const [x,b] of t.texBytes){allB+=b;if(t.f0Tex.has(x)){usedN++;usedB+=b;}}
 let pUsed=0;for(const p of t.f0Prog)if(t.linked.has(p))pUsed++;
 const mb=(b:number)=>(b/1048576).toFixed(1);
 /* beacon names are cut at 32 characters (lib/loadBeacon.ts BEACON_NAME_MAX): short lines */
 const by=(n:string)=>t!.syncBy[n]??0;
 beaconFn(`po:t ${t.texBytes.size} ${mb(allB)}M u${usedN} ${mb(usedB)}M m${t.mip}`);
 beaconFn(`po:p ${t.link} u${pUsed} f${t.f0Prog.size} s${t.sync}`);
 beaconFn(`po:s P${by('getProgramParameter')} U${by('getActiveUniform')} A${by('getActiveAttrib')} g${by('getParameter')}`);
 t.texBytes.clear();t.f0Tex.clear();t.f0Prog.clear();t.linked.clear();
}

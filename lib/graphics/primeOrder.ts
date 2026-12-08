import * as T from 'three';import {lagOn} from '../lagSwitches';
/**
 * prime-order (Dec 8 2026, PRIME-ORDER-DEC8.md): the GPU work queued before the island's frame 0 on older iPhones.
 * Real XS (FIRSTVISIT3 section 0, REAL-XS shifts 9 / 10 / 13): `l2:prime1` (2.1-2.7 s) is mostly ONE first draw of an island chunk that waits
 * at the first synchronous point for the GPU process to drain what was queued just before it (the Town upload gate's textures, the shadow
 * map, the load-warm compiles); any extra GPU work issued during the load made that wait longer (fv2 sh, fv3 room, welcomeprep).
 * DARK behind `&lag_primeorder=1`; parts turned off with `&po_off=<part,...>`:
 *  - log : `po:` beacon lines (the inventory, on the phone): textures / MB uploaded, programs linked and synchronous GL calls before frame 0,
 *          and how many of them frame 0's own draws used (`po:f0 ..`), the deferred textures (`po:defer ..`) and their drip (`po:drip ..`).
 *  - tex : Town's upload gate uploads only the textures of what the REAL spawn view can draw (the spawn camera's own frustum, widened a
 *          little, + PO_NEAR_M around the camera + alpha-tested casters in the sun's box); the rest (the gate's old widened 75 deg / 2.2-aspect
 *          view + 120 m ring) is uploaded after frame 0, PO_DRIP_BYTES per calm frame. three uploads any texture at its first draw, so a
 *          texture frame 0 needs is never missing (frame 0's pixels cannot change), at worst it is uploaded in that draw as before the gate.
 *  - mix : Town's upload gate slices of PO_SLICE_BYTES (4 MB) instead of 12 MB: smaller batches between card frames.
 *  - lwq : from the warm's upload gate (after the packs: CPU / GPU time, no longer network time) to frame 0 the load warm issues tier A
 *          only (tier B / class-a title leftovers wait until play): no compile frame 0 does not draw is queued in front of the prime's first
 *          draws (Mac inventory, live build: 22-32 programs linked between the warm gate and frame 0 that frame 0 never draws).
 *  - ord : prime 1's frame (the first sync point after the gates) issues no new load-warm link (polls still run): no compile is issued
 *          right in front of its first draws; the next card frame issues as before.
 * Off: nothing here is called (every caller checks poOn first). */
export type PoPart='log'|'tex'|'mix'|'lwq'|'ord';
export const PO_PARTS:readonly PoPart[]=['log','tex','mix','lwq','ord'];
export const PO_SLICE_BYTES=4*1048576,PO_DRIP_BYTES=1.5*1048576,PO_DRIP_AFTER_MS=2500,PO_DRIP_CALM_MS=40,PO_NEAR_M=30,PO_SUN_BOX_M=70,PO_FOV_PAD=12,PO_ASPECT_PAD=1.3;
function search(q?:string):string{if(q!==undefined)return q;try{return typeof window!=='undefined'&&window.location&&typeof window.location.search==='string'?window.location.search:'';}catch{return '';}}
function param(name:string,q?:string):string|null{try{return new URLSearchParams(search(q)).get(name);}catch{return null;}}
const cache=new Map<string,boolean>();
/** True when lag_primeorder is on and `part` is not listed in `&po_off=`. `q`: test a given query string instead of the page's. */
export function poOn(part:PoPart,q?:string):boolean{
 if(q===undefined){const c=cache.get(part);if(c!==undefined)return c;}
 let v=false;if(lagOn('primeorder',q)){const off=(param('po_off',q)??'').split(',').map(s=>s.trim());v=!off.includes(part);}
 if(q===undefined&&typeof window!=='undefined')cache.set(part,v);return v;
}
let beaconFn:(s:string)=>void=()=>{};
/** Town hands its beacon in (no import of the beacon module here: tests load this file alone). */
export function poBeacon(fn:(s:string)=>void):void{beaconFn=fn;}

// ---- lwq / ord: the load warm's issue rules (read by lib/graphics/loadWarm.ts issueRound; both false when off) ----
let townPhase=false,noIssue=false;
/** lwq: the warm's upload gate / Town's renderer (true) / frame 0 drawn (false). */
export function poTownPhase(on:boolean):void{townPhase=on&&poOn('lwq');}
/** True while the load warm may issue tier A only (lwq, Town's build -> frame 0). */
export function poTierAOnly():boolean{return townPhase;}
/** ord: around the hold tick that runs before a prime slice's draws. */
export function poNoIssue(on:boolean):void{noIssue=on&&poOn('ord');}
export function poIssueBlocked():boolean{return noIssue;}
/** ord: prime 1's frame (the first frame whose draws first-use the island's programs) issues no new load-warm link; polls still run.
 *  Cleared after the current task (a microtask): the next card frame issues as before. */
export function poQuietFrame():void{if(!poOn('ord'))return;noIssue=true;queueMicrotask(()=>{noIssue=false;});}

// ---- tex: the real first view's texture scope ----
/** The spawn camera's own frustum, widened by PO_FOV_PAD degrees and PO_ASPECT_PAD (the first frame's follow adjustment). */
export function poViewFrustum(view:T.Camera):T.Frustum|null{
 const src=view as T.PerspectiveCamera;if(!src.isPerspectiveCamera)return null;
 const cam=src.clone();cam.fov=Math.min(150,src.fov+PO_FOV_PAD);cam.aspect=src.aspect*PO_ASPECT_PAD;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
}
const sph=new T.Sphere();
/** Pure-ish: does the first view need this mesh's textures? Inside the widened real frustum, within PO_NEAR_M of the camera, or an
 *  alpha-tested shadow caster within PO_SUN_BOX_M (its map is sampled by the shadow pass). */
export function poNeedsTextures(fr:T.Frustum|null,camPos:{x:number;z:number},centre:T.Vector3,radius:number,alphaCaster:boolean):boolean{
 if(!fr)return true;const d=Math.hypot(centre.x-camPos.x,centre.z-camPos.z)-radius;
 if(d<=PO_NEAR_M)return true;if(alphaCaster&&d<=PO_SUN_BOX_M)return true;
 sph.center.copy(centre);sph.radius=radius;return fr.intersectsSphere(sph);
}
type Deferred={t:T.Texture;bytes:number};
const deferred:Deferred[]=[];let deferBytes=0,dripStarted=false;
/** The gate hands over the textures it left out (bytes as the gate counts them). */
export function poDeferTextures(list:readonly Deferred[]):void{for(const d of list){deferred.push(d);deferBytes+=d.bytes;}
 beaconFn(`po:defer ${list.length} ${(deferBytes/1048576).toFixed(1)}MB`);}
export function poDeferredCount():number{return deferred.length;}
/** After frame 0: PO_DRIP_AFTER_MS later, PO_DRIP_BYTES per calm frame (previous frame < PO_DRIP_CALM_MS), until none is left. A texture
 *  three already uploaded (drawn meanwhile) costs a bind only. */
export function poStartDrip(renderer:T.WebGLRenderer,gone:()=>boolean):void{
 if(dripStarted||!deferred.length)return;dripStarted=true;const t0=performance.now();let last=0,n=0,b=0;
 const step=(t:number)=>{if(gone()){deferred.length=0;return;}const dt=last?t-last:1e9;last=t;
  if(t-t0>=PO_DRIP_AFTER_MS&&dt<PO_DRIP_CALM_MS&&typeof document!=='undefined'&&!document.hidden){let sent=0;
   while(deferred.length&&sent<PO_DRIP_BYTES){const d=deferred.shift()!;sent+=d.bytes;try{renderer.initTexture(d.t);n++;b+=d.bytes;}catch{/* uploads at its first draw */}}}
  if(deferred.length)requestAnimationFrame(step);else beaconFn(`po:drip ${n} ${(b/1048576).toFixed(1)}MB ${Math.round(performance.now()-t0)}`);};
 requestAnimationFrame(step);
}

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
 /* beacon names are cut at 72 characters (lib/loadBeacon.ts `po:`): three short lines */
 beaconFn(`po:f0 tex ${t.texBytes.size} ${mb(allB)}MB used ${usedN} ${mb(usedB)}MB mip ${t.mip}`);
 beaconFn(`po:f0p prog ${t.link} used ${pUsed} f0 ${t.f0Prog.size} sync ${t.sync}`);
 beaconFn(('po:sync '+Object.entries(t.syncBy).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k,v])=>k.replace(/^get/,'').replace(/Program/,'P').replace(/Uniform/,'U').replace(/Attrib/,'A').replace(/Location/,'Loc')+' '+v).join(' ')).slice(0,72));
 t.texBytes.clear();t.f0Tex.clear();t.f0Prog.clear();t.linked.clear();
}

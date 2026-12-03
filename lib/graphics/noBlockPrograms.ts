/**
 * lag_noblock (Dec 2 2026, _recovery-nov20/NOBLOCK-DEC2.md): the island frame can no longer freeze on a new shader program.
 *
 * Real iPhones (REAL-13PM-DEC2 / REAL-XS-DEC2): WebKit's linkProgram returns at once and the 200-500 ms wait (A15 / iOS 27) lands in the
 * first status read / uniform query of three's WebGLProgram first use. In three r169 that first use is `program.getUniforms()` (setProgram,
 * WebGLRenderer.js:1960, right after getProgram creates the program at :1689) and `program.getAttributes()` (WebGLBindingStates.setup);
 * both run `onFirstUse` (WebGLProgram.js:920: LINK_STATUS + info logs when debug.checkShaderErrors, then the uniform / attribute queries).
 * Every draw - main pass, ink / comic passes, the shadow map's depth materials (WebGLShadowMap.js:361/375) - goes through the PUBLIC
 * `renderer.renderBufferDirect` (renderObject calls `_this.renderBufferDirect`, WebGLRenderer.js:1617-1627).
 *
 * What this does (no fork of three; the instance is patched at renderer creation, guarded by REVISION '169'):
 *  1. every new WebGLProgram (caught at `renderer.info.programs.push`, the program cache's own array) gets a gate in front of its
 *     getUniforms / getAttributes. Compile + link were already issued by the constructor (with KHR_parallel_shader_compile they return
 *     at once).
 *  2. inside the island frame (`noBlockBegin` / `noBlockEnd` around Town's renderer.render) a draw whose program is not complete
 *     (three's own `isReady()` = COMPLETION_STATUS_KHR, cached by three, the ONE poller the warm queue also reads; each program polled at
 *     most once per POLL_GAP_MS, at most POLLS_PER_RENDER polls per renderer.render) throws a private sentinel out of setProgram before
 *     any GL state is touched; the renderBufferDirect wrapper catches it and the object is simply not drawn this frame (the material
 *     keeps the pending program as currentProgram, so the next frame tries again). When complete, first use runs (cheap) and draws.
 *  3. stand-in: if the same material already has a READY program for the same kind of object (instanced / skinned / batched / morph /
 *     vertex colours / tangents / screen-or-target), that program draws in the meantime (night lights switching on keep the DAY variant
 *     until the night one is ready). Essential objects (below) without a stand-in take today's blocking path.
 *  4. a program still pending after MAX_WAIT_MS takes the blocking path once (never invisible forever): `nb:block <name> timeout`.
 *  5. no KHR_parallel_shader_compile (COMPLETION_STATUS cannot be polled): at most ONE blocking first use per renderer.render and per
 *     SPREAD_MS; other new programs' objects wait (so one freeze never becomes five in a row).
 *  6. production: renderer.debug.checkShaderErrors = false (its LINK_STATUS read + three info logs are a synchronous wait); dev keeps it.
 *  Outside the island frame (bakes, previews, rooms, warm prepare draws, one-shot render-to-texture) nothing changes: today's path.
 *
 * Essential (never skipped; stand-in or block): full-screen / orthographic-camera draws (ink, final blit, HUD); anything under the
 * player's own character (`main-character`) or an object with `userData.nbEssential`; anything the camera is inside of or that spans
 * more than ESSENTIAL_SPAN of the view height (sky dome, sea surface, the ground chunk under / around the player, a building filling the
 * screen). Shadow-map draws (scene === null) are never essential: a late shadow for a few frames.
 *
 * Beacons: `nb:ext 0|1` (once per renderer, also with the switch off), `nb:skip <programs waited> <max ms an object waited>` (first three
 * finishes, then at most every 5 s), `nb:block <name> <essential|timeout|spread>` (capped). `noBlockStats()` feeds the ?fps=1 readout.
 */
import * as T from 'three';
import {beacon as loadBeacon} from '../loadBeacon';
import {lagOn} from '../lagSwitches';

export const NB_THREE_REVISION='169';
export const MAX_WAIT_MS=2000,POLL_GAP_MS=33,EPISODE_GAP_MS=500,POLLS_PER_RENDER=12,SPREAD_MS=250,ESSENTIAL_SPAN=.6,BLOCK_BEACONS=24,SKIP_BEACON_GAP_MS=5000;

type Prog={name?:string;id?:number;cacheKey?:string;isReady?:()=>boolean;getUniforms:()=>unknown;getAttributes:()=>unknown};
type PState={born:number;done:boolean;lastPoll:number;firstSkip:number;lastSkip:number;kind:number;p:Prog};
type R={info:{programs:Prog[];render?:{frame:number}};renderBufferDirect:(...a:any[])=>void;properties:{get:(m:object)=>any};
 extensions:{has?:(n:string)=>boolean;get?:(n:string)=>unknown};getRenderTarget:()=>unknown;debug?:{checkShaderErrors:boolean};render?:unknown};
export type NbOpts={now?:()=>number;beacon?:(s:string)=>void;parallel?:boolean;production?:boolean;revision?:string;on?:boolean};
export type NbStats={ext:number;waited:number;maxWaitMs:number;skippedDraws:number;standIns:number;blocks:number;timeouts:number;pending:number;pollMs:number;pollMaxMs:number;firstUseMs:number;firstUseMaxMs:number};
export type NbHandle={begin:()=>void;end:()=>void;stats:NbStats;dispose:()=>void;isEssential:(o:T.Object3D,cam:T.Camera,scene:unknown,geo?:T.BufferGeometry)=>boolean};

const PENDING={nbPending:true};
let lastStats:NbStats|null=null;
const handles=new WeakMap<object,NbHandle>();
/** Live counters of the most recently installed island renderer (the ?fps=1 readout line); null when not installed. */
export function noBlockStats():NbStats|null{return lastStats;}

/** Kind of object a program is compiled for (three's program key parts that depend on the object, not the material). */
export function kindOf(o:any,g:any,rt:unknown):number{
 const ma=g&&g.morphAttributes||{},ca=g&&g.attributes&&g.attributes.color,mc=(ma.position||ma.normal||ma.color||[]).length|0;
 return (o.isInstancedMesh?1:0)|(o.isSkinnedMesh?2:0)|(o.isBatchedMesh?4:0)|(o.instanceColor?8:0)|(o.morphTexture?16:0)|(ma.position?32:0)|(ma.normal?64:0)|
  (ma.color?128:0)|(ca&&ca.itemSize===4?256:0)|(g&&g.attributes&&g.attributes.tangent?512:0)|(rt?1024:0)|(Math.min(mc,255)<<11);
}

const _s=new T.Sphere(),_c=new T.Vector3();
/** The essential rule (see the header). Cheap enough: it only runs for a draw whose program is pending. */
export function essentialDraw(o:any,cam:any,scene:unknown,geo?:any,mat?:any):boolean{
 if(scene===null||scene===undefined)return false;// shadow map / depth passes
 if(cam&&cam.isOrthographicCamera)return true;// full-screen passes, HUD
 for(let a=o,i=0;a&&i<24;a=a.parent,i++){if(a.name==='main-character'||(a.userData&&a.userData.nbEssential))return true;}
 // by size only an opaque Mesh (sky, sea, ground, a wall): never transparent decals / sparkles / glints, points or lines spread over an area
 const m=mat||o.material;if(!o.isMesh||!m||(Array.isArray(m)?m.some((x:any)=>x&&x.transparent):m.transparent))return false;
 const g=geo||o.geometry;if(!g||!cam)return false;
 try{
  if(!g.boundingSphere)g.computeBoundingSphere();const bs=g.boundingSphere;if(!bs||!(bs.radius>=0))return false;
  _s.copy(bs).applyMatrix4(o.matrixWorld);_c.setFromMatrixPosition(cam.matrixWorld);
  const d=_c.distanceTo(_s.center),r=_s.radius;if(d<=r*1.05)return true;// the camera is inside (sky, sea, ground under the player)
  if(cam.isPerspectiveCamera){const tanHalf=Math.tan(cam.fov*Math.PI/360)/(cam.zoom||1);return r/Math.sqrt(Math.max(1e-6,d*d-r*r))>ESSENTIAL_SPAN*tanHalf;}
 }catch{}
 return false;
}

/** Patch one renderer (idempotent). Returns null when the switch is off or three is not r169 (then: today's path, loudly). */
export function installNoBlock(rendererIn:object,opts:NbOpts={}):NbHandle|null{
 const renderer=rendererIn as unknown as R;// a T.WebGLRenderer (typed loosely: the program internals are not in three's typings)
 const prev=handles.get(renderer);if(prev)return prev;
 const now=opts.now??(()=>performance.now()),beacon=opts.beacon??((s:string)=>{try{loadBeacon(s);}catch{}});
 let parallel=opts.parallel;
 if(parallel===undefined){try{parallel=renderer.extensions.has?!!renderer.extensions.has('KHR_parallel_shader_compile'):renderer.extensions.get?.('KHR_parallel_shader_compile')!=null;}catch{parallel=false;}}
 beacon(`nb:ext ${parallel?1:0}`);
 const on=opts.on??lagOn('noblock');if(!on)return null;
 const rev=opts.revision??T.REVISION;
 if(rev!==NB_THREE_REVISION){console.error(`lag_noblock: built for three r${NB_THREE_REVISION}, found r${rev}: NOT installed (re-check WebGLRenderer setProgram / WebGLProgram onFirstUse)`);beacon(`nb:rev ${rev}`);return null;}
 const programs=renderer.info&&renderer.info.programs;
 if(!Array.isArray(programs)||typeof renderer.renderBufferDirect!=='function'){console.error('lag_noblock: renderer shape changed: NOT installed');beacon('nb:shape');return null;}
 const production=opts.production??(typeof process!=='undefined'&&process.env&&process.env.NODE_ENV==='production');
 if(production&&renderer.debug)renderer.debug.checkShaderErrors=false;
 const stats:NbStats={ext:parallel?1:0,waited:0,maxWaitMs:0,skippedDraws:0,standIns:0,blocks:0,timeouts:0,pending:0,pollMs:0,pollMaxMs:0,firstUseMs:0,firstUseMaxMs:0};lastStats=stats;
 let log:unknown[][]|null=null;try{if(typeof window!=='undefined'){(window as any).__fiNb=stats;if(/[?&]nb_log=1/.test(window.location.search))log=(window as any).__fiNbLog=[];}}catch{}// the measurement harness reads the counters (tiny, read-only use)
 const states=new WeakMap<Prog,PState>();
 let active=0,inDraw=false,cCam:any=null,cScene:unknown=null,cObj:any=null,cMat:any=null,cGeo:any=null,pendingHit:PState|null=null;
 let renderNo=0,pollsLeft=POLLS_PER_RENDER,pollRender=-1,spreadAt=-1e9,spreadRender=-1,blockBeacons=0,finishes=0,skipBeaconAt=-1e9;
 const renderStamp=()=>{const f=renderer.info.render?renderer.info.render.frame:renderNo;if(f!==pollRender){pollRender=f;pollsLeft=POLLS_PER_RENDER;}return f;};
 const noteBlock=(S:PState,why:string)=>{stats.blocks++;if(log&&log.length<400)log.push([Math.round(now()),'BLOCK',S.p.name||'',why,Math.round(now()-S.born),cObj&&cObj.name||'']);if(why==='timeout')stats.timeouts++;if(blockBeacons<BLOCK_BEACONS){blockBeacons++;beacon(`nb:block ${S.p.name||'?'} ${why}`);}};
 const finish=(S:PState,t:number)=>{
  S.done=true;stats.pending=Math.max(0,stats.pending-1);S.kind=cObj?kindOf(cObj,cGeo,renderer.getRenderTarget()):-1;
  if(S.firstSkip>=0){const w=(t-S.lastSkip<=EPISODE_GAP_MS?t:S.lastSkip)-S.firstSkip;if(w>stats.maxWaitMs)stats.maxWaitMs=w;finishes++;
   if(finishes<=3||t-skipBeaconAt>=SKIP_BEACON_GAP_MS){skipBeaconAt=t;beacon(`nb:skip ${stats.waited} ${Math.round(stats.maxWaitMs)}`);beacon(`nb:wait poll ${Math.round(stats.pollMaxMs)}/${Math.round(stats.pollMs)} first ${Math.round(stats.firstUseMaxMs)}/${Math.round(stats.firstUseMs)}`);}}
 };
 /** A ready program of the same material for the same kind of object (the most recent one), or null. */
 const standIn=(pending:PState):PState|null=>{
  if(!cMat)return null;let mp:any;try{mp=renderer.properties.get(cMat);}catch{return null;}
  const map:Map<string,Prog>|undefined=mp&&mp.programs;if(!map||map.size<2)return null;
  const k=kindOf(cObj,cGeo,renderer.getRenderTarget());let best:PState|null=null;
  map.forEach(p=>{const S=states.get(p);if(S&&S!==pending&&S.done&&S.kind===k&&(!best||(S.p.id??0)>(best.p.id??0)))best=S;});
  return best;
 };
 /** COMPLETION_STATUS_KHR through three's cached isReady (the one poller), timed: on WebKit a status read can wait behind the GPU process' queue. */
 const poll=(S:PState,t:number):boolean=>{S.lastPoll=t;const t0=now();let ready=true;try{ready=!S.p.isReady||!!S.p.isReady();}catch{ready=true;}const dt=now()-t0;stats.pollMs+=dt;if(dt>stats.pollMaxMs)stats.pollMaxMs=dt;return ready;};
 /** The gate in front of a pending program's first use. Returns normally = go ahead (first use runs); throws PENDING = skip. */
 const gate=(S:PState)=>{
  if(!active||!inDraw){S.done=true;stats.pending=Math.max(0,stats.pending-1);return;}// outside the island frame: today's path
  const t=now(),f=renderStamp();
  if(parallel){
   if(t-S.lastPoll>=POLL_GAP_MS&&pollsLeft>0){pollsLeft--;if(poll(S,t)){finish(S,t);return;}}
  }else if(f!==spreadRender&&t-spreadAt>=SPREAD_MS){spreadAt=t;spreadRender=f;finish(S,t);return;}// no KHR: one per render and per SPREAD_MS
  if(S.firstSkip>=0&&t-S.lastSkip<=EPISODE_GAP_MS&&t-S.firstSkip>=MAX_WAIT_MS){finish(S,t);noteBlock(S,'timeout');return;}
  if(standIn(S)){pendingHit=S;throw PENDING;}
  if(essentialDraw(cObj,cCam,cScene,cGeo,cMat)){if(parallel&&S.lastPoll!==t&&poll(S,t)){finish(S,t);return;}// essential: one poll past the budget before blocking
  if(!parallel){spreadAt=t;spreadRender=f;}finish(S,t);noteBlock(S,parallel?'essential':'spread');return;}
  pendingHit=S;throw PENDING;
 };
 const wrap=(p:Prog)=>{
  if(!p||states.has(p))return;const S:PState={born:now(),done:false,lastPoll:-1e9,firstSkip:-1,lastSkip:-1e9,kind:-1,p};states.set(p,S);stats.pending++;
  const gu=p.getUniforms,ga=p.getAttributes;
  p.getUniforms=function(this:Prog){if(!S.done){gate(S);const t0=now(),u=gu.call(this),dt=now()-t0;stats.firstUseMs+=dt;if(dt>stats.firstUseMaxMs)stats.firstUseMaxMs=dt;if(S.kind<0&&cObj)S.kind=kindOf(cObj,cGeo,renderer.getRenderTarget());return u;}if(S.kind<0&&cObj)S.kind=kindOf(cObj,cGeo,renderer.getRenderTarget());return gu.call(this);};
  p.getAttributes=function(this:Prog){if(!S.done)gate(S);return ga.call(this);};
 };
 const push0=programs.push;
 for(const p of programs)wrap(p);// created before install (normally none): gate them too
 (programs as any).push=function(this:Prog[],...ps:Prog[]){for(const p of ps)wrap(p);return push0.apply(this,ps);};
 const rbd0=renderer.renderBufferDirect;
 const rbd=function(this:unknown,camera:any,scene:any,geometry:any,material:any,object:any,group:any){
  if(!active)return rbd0.call(this,camera,scene,geometry,material,object,group);
  const pc=cCam,ps=cScene,po=cObj,pm=cMat,pg=cGeo,pi=inDraw;cCam=camera;cScene=scene;cObj=object;cMat=material;cGeo=geometry;inDraw=true;
  try{rbd0.call(this,camera,scene,geometry,material,object,group);}
  catch(e){
   if(e!==PENDING)throw e;
   const S=pendingHit;pendingHit=null;const t=now();stats.skippedDraws++;
   if(S&&S.firstSkip>=0&&t-S.lastSkip>EPISODE_GAP_MS)S.firstSkip=t;// a new episode (the object was out of view meanwhile)
   if(S)S.lastSkip=t;
   if(S&&S.firstSkip<0){S.firstSkip=t;stats.waited++;if(log&&log.length<400)log.push([Math.round(t),object&&object.name||'',material&&material.name||'',S.p.name||'',scene===null?'shadow':'']);}
   const alt=S?standIn(S):null;
   if(alt){let mp:any=null;try{mp=renderer.properties.get(material);}catch{}
    if(mp&&mp.currentProgram===S!.p){mp.currentProgram=alt.p;mp.uniformsList=null;stats.standIns++;
     try{rbd0.call(this,camera,scene,geometry,material,object,group);}catch(e2){if(e2!==PENDING)throw e2;pendingHit=null;}
     finally{if(mp.currentProgram===alt.p)mp.currentProgram=S!.p;mp.uniformsList=null;}}}
  }
  finally{cCam=pc;cScene=ps;cObj=po;cMat=pm;cGeo=pg;inDraw=pi;}
 };
 renderer.renderBufferDirect=rbd;
 const h:NbHandle={
  begin(){active++;renderNo++;},
  end(){if(active>0)active--;},
  stats,
  isEssential:(o,cam,scene,geo)=>essentialDraw(o,cam,scene,geo),
  dispose(){if(renderer.renderBufferDirect===rbd)renderer.renderBufferDirect=rbd0;try{delete (programs as any).push;}catch{}handles.delete(renderer);if(lastStats===stats)lastStats=null;},
 };
 handles.set(renderer,h);return h;
}
export function noBlockFor(renderer:object):NbHandle|null{return handles.get(renderer)??null;}
/** Town's island frame: `noBlockBegin(r); r.render(scene, camera); noBlockEnd(r)`. No-ops when not installed. */
export function noBlockBegin(renderer:object){handles.get(renderer)?.begin();}
export function noBlockEnd(renderer:object){handles.get(renderer)?.end();}

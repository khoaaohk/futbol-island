import * as T from 'three';
/** The shadow pass's depth-material side for a material side (WebGLShadowMap, non-VSM; same table as progWarm.ts). */
const DEPTH_SIDE:Record<number,number>={[T.FrontSide]:T.BackSide,[T.BackSide]:T.FrontSide,[T.DoubleSide]:T.DoubleSide};

/**
 * lag_warm (Dec 2 2026, smooth-15 / SMOOTH-WARM-DEC2.md; lib/lagSwitches.ts, DEFAULT ON, `&lag_warm=0` = before): shader programs
 * linked BEFORE they are first seen, in idle time after the first frame, never in a visible burst.
 *
 * Measured (Chrome 4x CPU, iPhone 15 Plus profile, _recovery-nov20/smooth-warm/tour.cjs): every frame over 250 ms in play was a frame
 * that linked new programs at first sight (a draw that has to wait for its program's link: 300-1000 ms for 1-3 big comic programs at
 * 4x), and 462 of the 666 programs made after frame 0 on a tour were the SAME programs made again: a room prepared near its door
 * (compileAsync of the whole room: 17-39 programs in one task) is released when the next room is prepared, its materials are disposed,
 * three deletes their programs, and the next pass by that door builds them all again.
 *
 * One queue per renderer, stepped once per island frame AFTER the frame's render (Town):
 *  - Island scan: the island scene is walked in time slices (all objects, hidden ones too, as three's compile does); each material x
 *    object kind (skinned / instanced / colour / morph / batched) not yet compiled under the current light set is compiled on its own
 *    with the island's lights, fog and environment (a light-only proxy scene: no full-scene walk per compile), plus the shadow-depth
 *    program of every shadow caster (the depth material WebGLShadowMap picks, with the caster's side / map / alphaTest, compiled with
 *    a plain target bound and no fog, as the shadow pass does). A changed light set (night pools, time of day) starts a new pass, so
 *    the things not yet in view get the new variants in idle time.
 *  - Jobs (room preparation: warmCompileAsync below): a scene compiled one object at a time with its own render state (enter / exit
 *    callbacks: the room's tone mapping / shadow switch) and target; the programs it made are PINNED (an extra use count), so a room
 *    released and prepared again finds them in three's cache instead of linking them again. The promise resolves when every program
 *    is ready; a job not finished by its deadline, or not stepped for STALL_MS (the island loop is paused), compiles the rest at once
 *    (today's behaviour) and resolves: a door never waits on the queue.
 *  - Budget per step: at most MAX_NEW new programs and SLICE_MS of work; with KHR_parallel_shader_compile at most MAX_IN_FLIGHT not yet
 *    linked (the driver links off the main thread; completion is polled with COMPLETION_STATUS_KHR through three's isReady, never a
 *    synchronous status getter); without it (Firefox, maybe iOS) one compile per step and its link is forced (getUniforms) in a LATER
 *    step, at most one per TOUCH_GAP_MS, so the wait lands in an idle frame and not at first sight. No step while paused (a match, a
 *    lesson, a hidden tab, flying / riding: Town), after a frame over OVER_MS, when this frame's work before the step (Town passes the
 *    frame's start) is over max(ELAPSED_MS, ELAPSED_RATIO x its running average): only ordinary or light frames compile, never a frame
 *    that is already heavier than usual (smooth-warm2), or before START_MS after the first frame.
 *    Completion polling is O(pending): the <= MAX_IN_FLIGHT in-flight programs, each job's outstanding count.
 *  - Nothing is drawn, nothing uploaded, nothing allocated but the twins' depth materials (tiny) and one 1x1 target.
 *  - Late report: Town calls frameStart / frameEnd around its main render; programs made in between were linked at first sight anyway:
 *    `warm:late <name>` (first LATE_MAX names) in the load beacon.
 */
/** Town: the warm pauses while a ride / the jetpack moves faster than this (m/s; walking ~5-7, flying ~34); hovering or parked warms. */
export const WARM_RIDE_SPEED=9;
export const DRAIN_MS=32,SLICE_MS=2,ELAPSED_MS=10,ELAPSED_RATIO=1.25,MAX_NEW=1,MAX_IN_FLIGHT=4,OVER_MS=45,START_MS=2000,PASS_GAP_MS=15000,TOUCH_GAP_MS=250,STALL_MS=600,JOB_DEADLINE_MS=8000,LATE_MAX=16;

type Prog={name?:string;cacheKey?:string;usedTimes?:number;isReady?:()=>boolean;getUniforms?:()=>unknown};
type Proxy={isScene:true;fog:unknown;environment:unknown;background:unknown;traverseVisible:(cb:(o:T.Object3D)=>void)=>void};
type Item={o:T.Object3D;proxy:Proxy|T.Scene;camera:T.Camera;target:T.WebGLRenderTarget|null;depth?:DepthState;job?:Job;at?:T.Object3D;hid?:boolean};
type DepthState={side:T.Side;map:T.Texture|null;alphaMap:T.Texture|null;alphaTest:number;displacementMap:T.Texture|null;displacementScale:number};
type Job={tag:string;items:Item[];out:number;enter?:()=>void;exit?:()=>void;pin:boolean;made:Prog[];start:number;lastStep:number;resolve:()=>void;done:boolean;urgent?:boolean;
 scene:T.Object3D;camera:T.Camera;target:T.WebGLRenderTarget|null};
export type WarmClock=()=>number;
export type WarmStats={queued:number;compiled:number;programs:number;pinned:number;late:number;passes:number;msWork:number;maxStepMs:number;firstDoneMs:number;parallel:boolean};
export type WarmQueue={
 /** Once per island frame, after its render. `dt`: the frame's interval (ms); `busy`: a match / lesson / anything that must not be disturbed. */
 step(dt?:number,busy?:boolean,frameT0?:number):void;
 /** The island scene to keep warm (Town's scene + camera). */
 watch(scene:T.Scene,camera:T.Camera):void;
 /** Compile `scene` one object at a time through the queue (rooms). */
 compileAsync(scene:T.Object3D,camera:T.Camera,opts?:{target?:T.WebGLRenderTarget|null;enter?:()=>void;exit?:()=>void;pin?:boolean;tag?:string}):Promise<void>;
 frameStart():void;frameEnd():void;
 /** lag_warmlist: objects the island will draw later but that are not in the scene yet (made on demand: highlights, effects);
  *  compiled with the island's lights / fog ahead of the scan's own items. */
 add(objects:readonly T.Object3D[]):void;
 pending():number;
 readonly stats:WarmStats;
 dispose():void;
};
type R=Pick<T.WebGLRenderer,'compile'|'getRenderTarget'|'setRenderTarget'>&{info:{programs?:Prog[]|null};extensions:{get(n:string):unknown};shadowMap:{enabled:boolean};properties?:unknown};

const progs=(r:R):Prog[]=>(r.info.programs as Prog[]|null|undefined)??[];
const kindOf=(o:T.Object3D)=>{const m=o as T.Mesh&{isSkinnedMesh?:boolean;isInstancedMesh?:boolean;instanceColor?:unknown;isBatchedMesh?:boolean;isPoints?:boolean;isLine?:boolean;isSprite?:boolean};
 return (m.isSkinnedMesh?'S':'')+(m.isInstancedMesh?'I'+(m.instanceColor?'c':''):'')+(m.isBatchedMesh?'B':'')+(m.morphTargetInfluences?'M'+m.morphTargetInfluences.length:'')+(m.isPoints?'P':m.isLine?'L':m.isSprite?'s':'')+(m.geometry&&(m.geometry as T.BufferGeometry).attributes?.color?'v':'')+(m.geometry&&(m.geometry as T.BufferGeometry).attributes?.tangent?'t':'');};
const drawable=(o:T.Object3D)=>{const m=o as T.Mesh&{isPoints?:boolean;isLine?:boolean;isSprite?:boolean};return !!(m.isMesh||m.isPoints||m.isLine||m.isSprite)&&!!m.material;};
const mats=(o:T.Object3D):T.Material[]=>{const m=(o as T.Mesh).material;return !m?[]:Array.isArray(m)?m:[m];};
/** Pure: the island scan's key for one object (its materials + the program-relevant object kind). */
export function itemKey(o:T.Object3D):string{let k='';for(const m of mats(o))k+=m.uuid+':'+m.version+'|';return k+kindOf(o);}

/** Pure: the shadow pass's depth state for a caster's material (WebGLShadowMap.getDepthMaterial, non-VSM). */
export function depthStateOf(m:T.Material&{map?:T.Texture|null;alphaMap?:T.Texture|null;displacementMap?:T.Texture|null;displacementScale?:number}):DepthState{
 const side=(m.shadowSide!==null&&m.shadowSide!==undefined?m.shadowSide:DEPTH_SIDE[m.side]) as T.Side;
 return {side,map:m.map??null,alphaMap:m.alphaMap??null,alphaTest:m.alphaTest,displacementMap:m.displacementMap??null,displacementScale:m.displacementScale??1};
}

/** lag_warmlist (lag3, Dec 2 2026; _recovery-nov20/LAG3-DEC2.md), `order: true`:
 *  - the island's items are taken nearest-to-the-camera first (the player's surroundings and own effects before far districts),
 *  - a room job past its deadline while the island loop is still stepping no longer compiles all its remaining objects in one task
 *    (the iPhone XS's `warm:job arcade 38 646ms` / `konbini 2 606ms` stalls): it turns URGENT and takes one object per island frame
 *    whatever the headroom / pause rules say, until done (a hard cap at 2 x the deadline keeps today's compile-the-rest),
 *  - a rescan every PASS_GAP_ORDER_MS instead of PASS_GAP_MS,
 *  - `add()` puts on-demand objects (comic highlight twins) at the front of the island queue.
 *  Off = today's order, deadline and stall behaviour exactly. */
export const URGENT_CAP_X=2;
/** lag_warmlist: a new island scan pass 4 s after the last one (15 s off): things built on approach (the stadium's crowd / flags /
 *  sponsor boards, area meshes) are queued before they come into view more often. A pass skips what it has seen: a cheap walk. */
export const PASS_GAP_ORDER_MS=4000;
/** calm-start (lib/graphics/driverQueue.ts): how many of its programs may be on their way (default MAX_IN_FLIGHT). */
let flight:()=>number=()=>MAX_IN_FLIGHT;export function warmFlight(fn:()=>number){flight=fn;}
export function createWarmQueue(renderer:R,opts:{now?:WarmClock;beacon?:(s:string)=>void;parallel?:boolean;order?:boolean;blockAware?:boolean}={}):WarmQueue{
 const order=opts.order===true;
 const now=opts.now??(()=>performance.now());const beacon=opts.beacon??(()=>{});
 const parallel=opts.parallel??renderer.extensions.get('KHR_parallel_shader_compile')!==null;
 const stats:WarmStats={queued:0,compiled:0,programs:0,pinned:0,late:0,passes:0,msWork:0,maxStepMs:0,firstDoneMs:-1,parallel};
 const t0=now();let disposed=false,lastStepAt=-1,avgElapsed=-1;
 const jobs:Job[]=[];let island:{scene:T.Scene;camera:T.Camera;proxy:Proxy;depthProxy:Proxy;lights:T.Object3D[];sig:string;seen:Set<string>;
  stack:T.Object3D[];items:Item[];passEnd:number;scanning:boolean;announced:boolean}|null=null;
 const owner=new Map<Prog,Job>();const inFlight:Prog[]=[],toTouch:Prog[]=[],pinned:Prog[]=[];let lastTouch=-1e9,frameLen=-1;const lateNames=new Set<string>();
 let rt:T.WebGLRenderTarget|null=null;const plainTarget=()=>rt??(rt=new T.WebGLRenderTarget(1,1,{depthBuffer:false}));
 const one=(o:T.Object3D)=>({traverse:(cb:(x:T.Object3D)=>void)=>cb(o),traverseVisible:()=>{}}) as unknown as T.Object3D;
 /** Compile one item; returns the programs it made. Never throws. */
 const compileItem=(it:Item):Prog[]=>{
  const list=progs(renderer),b=list.length,prev=renderer.getRenderTarget();const job=it.job;
  try{
   job?.enter?.();
   const target=it.depth?plainTarget():it.target;if(target!==prev)renderer.setRenderTarget(target);
   if(it.depth){const m=(it.o as T.Mesh).material as T.MeshDepthMaterial&{map:T.Texture|null;alphaMap:T.Texture|null;displacementMap:T.Texture|null};const s=it.depth;
    m.side=s.side;m.map=s.map;m.alphaMap=s.alphaMap;m.alphaTest=s.alphaTest;m.displacementMap=s.displacementMap;m.displacementScale=s.displacementScale;}
   renderer.compile(one(it.o),it.camera,it.proxy as T.Scene);
  }catch{/* this one links at its first draw, as before */}
  finally{try{if(renderer.getRenderTarget()!==prev)renderer.setRenderTarget(prev);}catch{}try{job?.exit?.();}catch{}}
  const after=progs(renderer);return after.length>b?after.slice(b):[];
 };
 const lightProxy=(scene:T.Scene,lights:T.Object3D[],depth:boolean):Proxy=>({isScene:true,get fog(){return depth?null:scene.fog;},get environment(){return depth?null:scene.environment;},get background(){return depth?null:scene.background;},
  traverseVisible:cb=>{for(const l of lights)cb(l);}} as Proxy);
 /** The shadow-depth twin of a caster (shared per depth key): the material the shadow pass would bind. */
 const twinFor=(o:T.Mesh&{customDepthMaterial?:T.Material;isSkinnedMesh?:boolean;isInstancedMesh?:boolean;isBatchedMesh?:boolean;instanceColor?:unknown;skeleton?:T.Skeleton;bindMatrix?:T.Matrix4},m:T.Material):{o:T.Object3D;depth:DepthState;key:string}|null=>{
  if(!island||o.isBatchedMesh)return null;const depth=depthStateOf(m as never);
  const custom=o.customDepthMaterial;
  const key=[kindOf(o),custom?custom.uuid:'d',depth.side,depth.map?1:0,depth.alphaMap?1:0,depth.alphaTest>0?1:0,depth.displacementMap&&depth.displacementScale!==0?1:0].join('|');
  if(island.seen.has('D'+key))return null;island.seen.add('D'+key);
  const dm=(custom??new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})) as T.MeshDepthMaterial;
  let twin:T.Mesh;
  if(o.isSkinnedMesh&&o.skeleton){const s=new T.SkinnedMesh(o.geometry,dm);s.bind(o.skeleton,o.bindMatrix);twin=s;}
  else if(o.isInstancedMesh){const im=new T.InstancedMesh(o.geometry,dm,1);if(o.instanceColor)im.setColorAt(0,new T.Color(1,1,1));twin=im;}
  else{twin=new T.Mesh(o.geometry,dm);if(o.morphTargetInfluences){twin.morphTargetInfluences=o.morphTargetInfluences;twin.morphTargetDictionary=o.morphTargetDictionary;}}
  twin.name='warm-depth';return {o:twin,depth,key};
 };
 // ---- island scan: a time-sliced walk; one pass per PASS_GAP_MS; a changed light set clears what was seen
 const scan=(until:number)=>{
  const I=island!;
  if(!I.scanning){if(now()<I.passEnd+(order?PASS_GAP_ORDER_MS:PASS_GAP_MS))return;
   const lights:T.Object3D[]=[];let sig='';I.scene.traverseVisible(o=>{if((o as T.Light).isLight){lights.push(o);sig+=(o as T.Light).type[0]+((o as T.Light).castShadow?'s':'');}});
   sig+=renderer.shadowMap.enabled?'|S':'|-';
   if(sig!==I.sig){I.sig=sig;I.seen.clear();if(stats.passes>0)beacon(`warm:lights ${lights.length}`);}
   I.lights.length=0;I.lights.push(...lights);I.stack.length=0;I.stack.push(I.scene);I.scanning=true;stats.passes++;}
  while(I.stack.length&&now()<until){
   const o=I.stack.pop()!;for(let i=o.children.length-1;i>=0;i--)I.stack.push(o.children[i]);
   if(!drawable(o))continue;const k=itemKey(o);if(I.seen.has(k))continue;I.seen.add(k);
   const hid=order&&hiddenChain(o);I.items.push({o,proxy:I.proxy,camera:I.camera,target:null,hid});stats.queued++;
   const c=o as T.Mesh;if(c.castShadow&&renderer.shadowMap.enabled)for(const m of mats(o)){if(!m.visible)continue;const t=twinFor(c as never,m);if(t){I.items.push({o:t.o,proxy:I.depthProxy,camera:I.camera,target:null,depth:t.depth,at:o,hid});stats.queued++;}}
  }
  if(!I.stack.length){I.scanning=false;I.passEnd=now();}
 };
 // hidden objects (pooled effects, markers, highlights: shown where the player is, at a moment nobody can predict) count as nearest:
 // their pools sit at the origin, so by distance they would come last (the XS's comic-fx-stroke / match-ring late lines)
 const hiddenChain=(o:T.Object3D):boolean=>{for(let x:T.Object3D|null=o;x;x=x.parent)if(!x.visible)return true;return false;};
 const cam=new T.Vector3();
 const nearest=(items:Item[]):Item|undefined=>{// lag_warmlist: nearest object to the camera first (O(n), n = a few hundred, once per compile)
  if(items.length<2)return items.shift();const c=island?.camera;if(!c)return items.shift();try{c.getWorldPosition(cam);}catch{return items.shift();}
  let best=0,bd=Infinity;for(let i=0;i<items.length;i++){if(items[i].hid){best=i;break;}const e=(items[i].at??items[i].o).matrixWorld.elements,dx=e[12]-cam.x,dy=e[13]-cam.y,dz=e[14]-cam.z,d=dx*dx+dy*dy+dz*dz;if(d<bd){bd=d;best=i;}}
  return items.splice(best,1)[0];};
 const next=():Item|undefined=>{for(const j of jobs)if(!j.done&&j.items.length){j.lastStep=now();return j.items.shift();}if(!island)return undefined;return order?nearest(island.items):island.items.shift();};
 const finishJob=(j:Job,why:string)=>{if(j.done)return;j.done=true;
  if(j.items.length){// the rest at once (today's behaviour)
   const rest=j.items.splice(0);for(const it of rest){const made=compileItem(it);noteMade(j,made);}}
  const i=jobs.indexOf(j);if(i>=0)jobs.splice(i,1);
  // resolve only once the job's programs are linked (as three's compileAsync): the room's first draw then never waits on a link
  // (smooth-warm2: a stalled job used to resolve at once and its prepare draw froze on up to 38 pending links, 1.9 s cold at 4x)
  const t1=now();const settle=()=>{if(disposed||j.made.every(ready)||now()-t1>JOB_DEADLINE_MS||typeof setTimeout!=='function'){beacon(`warm:job ${j.tag} ${j.made.length} ${Math.round(now()-j.start)}ms${why}`);j.resolve();return;}setTimeout(settle,DRAIN_MS);};settle();};
 const noteMade=(j:Job|undefined,made:Prog[])=>{
  stats.programs+=made.length;
  for(const p of made){if(parallel)inFlight.push(p);else toTouch.push(p);if(j){j.made.push(p);j.out++;owner.set(p,j);if(j.pin&&typeof p.usedTimes==='number'){p.usedTimes++;pinned.push(p);stats.pinned++;}}}
 };
 const ready=(p:Prog)=>{try{return !p.isReady||p.isReady();}catch{return true;}};
 const settled=(p:Prog)=>{const j=owner.get(p);if(j){owner.delete(p);j.out--;}};
 const poll=()=>{for(let i=inFlight.length-1;i>=0;i--)if(ready(inFlight[i])){settled(inFlight[i]);inFlight.splice(i,1);}};
 const jobsReady=()=>{for(const j of jobs.slice()){if(j.done)continue;
   if(!j.items.length&&j.out<=0)finishJob(j,'');
   else if(order&&j.urgent){if(now()-j.start>JOB_DEADLINE_MS*URGENT_CAP_X)finishJob(j,' deadline');}
   else if(now()-j.start>JOB_DEADLINE_MS){if(order&&now()-lastStepAt<STALL_MS){j.urgent=true;beacon(`warm:urgent ${j.tag} ${j.items.length}`);}else finishJob(j,' deadline');}}};
 // stall = the island loop stopped stepping (paused / hidden), not frames skipped for budget: those wait for the deadline
 // lag_warmmiss: a timer tick that comes late (> STALL_MS after the previous one) means the main thread was BLOCKED (a freeze), not that
 // the island loop paused: the loop had no chance to step either, so that is no stall (it was the `warm:job arcade 38 694ms stall` second freeze)
 let lastTimerAt=-1;const stallCheck=()=>{const t=now(),late=opts.blockAware===true&&lastTimerAt>=0&&t-lastTimerAt>STALL_MS;lastTimerAt=t;if(late)return;
  for(const j of jobs.slice())if(!j.done&&t-Math.max(j.lastStep,lastStepAt)>STALL_MS)finishJob(j,' stall');};
 let stallTimer:ReturnType<typeof setInterval>|null=null;
 const ensureStallTimer=()=>{if(stallTimer||typeof setInterval!=='function')return;stallTimer=setInterval(()=>{if(disposed||!jobs.length){if(stallTimer)clearInterval(stallTimer);stallTimer=null;return;}stallCheck();},STALL_MS/2);};
 const q:WarmQueue={stats,
  watch(scene,camera){if(disposed)return;const lights:T.Object3D[]=[];
   island={scene,camera,lights,proxy:lightProxy(scene,lights,false),depthProxy:lightProxy(scene,lights,true),sig:'',seen:new Set(),stack:[],items:[],passEnd:-1e9,scanning:false,announced:false};},
  compileAsync(scene,camera,o={}){
   if(disposed)return Promise.resolve();
   return new Promise<void>(resolve=>{
    const j:Job={tag:o.tag??'job',items:[],out:0,enter:o.enter,exit:o.exit,pin:o.pin!==false,made:[],start:now(),lastStep:now(),resolve,done:false,scene,camera,target:o.target??null};
    // the scene's own state: its lights / fog (three's compile gathers them from the target scene), one object at a time
    scene.traverse(x=>{if(drawable(x))j.items.push({o:x,proxy:scene as T.Scene,camera,target:j.target,job:j});});
    stats.queued+=j.items.length;jobs.push(j);ensureStallTimer();
   });
  },
  step(dt,busy=false,frameT0){
   if(disposed)return;const t=now();if(dt===undefined||!(dt>=0))dt=lastStepAt<0?0:t-lastStepAt;lastStepAt=t;
   if(t-t0<START_MS&&!jobs.length)return;
   poll();jobsReady();
   // lag_warmlist: an urgent room job (past its deadline) takes one object per island frame whatever the headroom (instead of all at once)
   if(order){const u=jobs.find(j=>!j.done&&j.urgent&&j.items.length);if(u&&(!parallel||inFlight.length<MAX_IN_FLIGHT)){u.lastStep=t;const uend=t+SLICE_MS;let um=0;
    // objects whose programs are already cached cost ~nothing: keep taking them within the slice until ONE new program is made
    while(u.items.length&&um<MAX_NEW&&now()<uend){const m=compileItem(u.items.shift()!);stats.compiled++;um+=m.length;noteMade(u,m);}
    if(!parallel){const p=toTouch.pop();if(p){try{p.getUniforms?.();}catch{}settled(p);}}const w=now()-t;stats.msWork+=w;if(w>stats.maxStepMs)stats.maxStepMs=w;jobsReady();return;}}
   if(busy||dt>OVER_MS)return;
   if(frameT0!==undefined&&frameT0>=0){const e=t-frameT0,lim=Math.max(ELAPSED_MS,avgElapsed*ELAPSED_RATIO);avgElapsed=avgElapsed<0?e:avgElapsed*.9+e*.1;if(e>lim)return;}// a frame heavier than usual: compile in a lighter one
   // no KHR: force one earlier compile's link now (an idle frame), never more than one per TOUCH_GAP_MS
   if(!parallel&&toTouch.length&&t-lastTouch>=TOUCH_GAP_MS){const p=toTouch.shift()!;try{p.getUniforms?.();}catch{}settled(p);lastTouch=now();stats.msWork+=lastTouch-t;stats.maxStepMs=Math.max(stats.maxStepMs,lastTouch-t);jobsReady();return;}
   const end=t+SLICE_MS;let made=0;
   if(island&&!jobs.length)scan(t+.7);
   while(now()<end&&made<MAX_NEW&&(parallel?inFlight.length<flight():toTouch.length===0)){
    const it=next();if(!it)break;const m=compileItem(it);stats.compiled++;made+=m.length;noteMade(it.job,m);
   }
   const w=now()-t;stats.msWork+=w;if(w>stats.maxStepMs)stats.maxStepMs=w;
   jobsReady();
   if(island&&!island.announced&&island.items.length){island.announced=true;beacon(`warm:queue ${island.items.length}`);}
   if(island&&island.announced&&stats.firstDoneMs<0&&!island.items.length&&!island.scanning&&!inFlight.length&&!toTouch.length){stats.firstDoneMs=Math.round(now()-t0);beacon(`warm:done ${stats.programs} ${stats.firstDoneMs}ms`);}
  },
  add(objects){if(disposed||!island)return;const I=island;for(let i=objects.length-1;i>=0;i--){const o=objects[i];if(!drawable(o))continue;const k=itemKey(o);if(I.seen.has(k))continue;I.seen.add(k);I.items.unshift({o,proxy:I.proxy,camera:I.camera,target:null,at:I.camera,hid:true});stats.queued++;}},
  frameStart(){frameLen=progs(renderer).length;},
  frameEnd(){if(frameLen<0)return;const list=progs(renderer);if(list.length>frameLen){for(const p of list.slice(frameLen)){stats.late++;const n=(p.name||String(p.cacheKey??'').slice(0,24)).slice(0,40);if(lateNames.size<LATE_MAX&&!lateNames.has(n)){lateNames.add(n);beacon(`warm:late ${n}`);}}}frameLen=-1;},
  pending(){return (island?.items.length??0)+jobs.reduce((s,j)=>s+j.items.length,0)+inFlight.length+toTouch.length;},
  dispose(){if(disposed)return;disposed=true;for(const j of jobs.splice(0)){j.done=true;j.resolve();}owner.clear();if(stallTimer)clearInterval(stallTimer);
   for(const p of pinned.splice(0))if(typeof p.usedTimes==='number'&&p.usedTimes>1)p.usedTimes--;island=null;inFlight.length=0;toTouch.length=0;try{rt?.dispose();}catch{}},
 };
 return q;
}

// ---- one queue per renderer (Town registers it; the rooms' preparation finds it)
const registry=new WeakMap<object,WarmQueue>();
export function registerWarmQueue(renderer:object,q:WarmQueue|null){if(q)registry.set(renderer,q);else registry.delete(renderer);}
export function warmQueueFor(renderer:object):WarmQueue|null{return registry.get(renderer)??null;}
/** Rooms: compile `scene` through the island's warm queue when there is one (lag_warm), else three's compileAsync as before. `enter` /
 *  `exit` apply and restore the room's render state around each compile; `target` is bound for each (the room's offscreen target). */
export function warmCompileAsync(renderer:T.WebGLRenderer,scene:T.Object3D,camera:T.Camera,o:{target?:T.WebGLRenderTarget|null;enter?:()=>void;exit?:()=>void;tag?:string}={}):Promise<unknown>|null{
 const q=warmQueueFor(renderer);
 if(q)return q.compileAsync(scene,camera,{...o,pin:true});
 const prev=renderer.getRenderTarget();o.enter?.();
 try{if(o.target!==undefined)renderer.setRenderTarget(o.target);return typeof renderer.compileAsync==='function'?renderer.compileAsync(scene,camera):(renderer.compile(scene,camera),null);}
 finally{renderer.setRenderTarget(prev);o.exit?.();}
}

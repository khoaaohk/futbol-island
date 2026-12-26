/**
 * Rooms R2 (Dec 1 2026): the in-page room host. A room runs INSIDE the island page on the island's renderer (one WebGL context);
 * while it is the view the island is paused (not disposed: lib/videoPlayback holdIslandCover stops its loop and world sound), and
 * Back is a swap, not a page load. Pure (no three.js, no DOM): Node tests drive it with fake rooms (tests/rooms-inpage.cjs).
 *
 * A room module:  load()  -> its code chunk (dynamic import; never at island load)
 *                 create(ctx) -> an instance:
 *                   prepare(slice)  build the scene, upload, compile (yielding through `slice`, <= 30 ms per slice, never while
 *                                   blocked: between a Play tap and the island's first frame, a match / lesson / train ride)
 *                   enter()         becomes the view (its loop + listeners); the island is paused by the host's owner first
 *                   update(dt) / render()  optional: rooms that sleep on their own drive their loop themselves (the Konbini)
 *                   leave()         stops being the view; stays prepared for the next visit
 *                   dispose()       frees its GPU objects (never the renderer)
 * Phases: idle -> loading -> preparing -> prepared -> inside -> prepared (leave) ... ; failed -> fallback (the old page navigation).
 * ONE prepared room at a time: preparing another releases the held one. A tap while loading / preparing waits for it (the in-world
 * ring), switching the slices to urgent (no idle wait); a Back / release during prepare cancels it (the instance is disposed when
 * its prepare settles).
 */
export type RoomPhase='idle'|'loading'|'preparing'|'prepared'|'inside'|'failed';
export interface RoomSlice{
 /** Await between pieces of work: returns at once while the current slice is under budget; else yields (idle callback / timeout),
  *  waiting while blocked. Rejects with RoomCancelled when the prepare was cancelled. */
 step(force?:boolean):Promise<void>;
 /** 0..1 progress for the door ring. */
 progress(p:number):void;
 readonly cancelled:boolean;
 /** roomslice (Dec 6 2026): true once the door was tapped (the slices stop waiting for calm frames). Optional: fakes may omit it. */
 readonly urgent?:boolean;
}
export interface RoomInstance{prepare(slice:RoomSlice):Promise<void>;enter():void;update?(dt:number):void;render?():void;leave():void;dispose():void;
 /** Approximate GPU bytes held (readout for the beacon). */bytes?():number;
 /** R4 (optional): true when what the prepared room was dressed with (the player's look, the time of day, ...) no longer matches;
  *  RoomLayer then releases it and prepares it again (lib/rooms/roomStale.ts). */stale?():boolean}
export interface RoomModule<C>{create(ctx:C):RoomInstance}
export interface RoomDef<C>{readonly key:string;load():Promise<RoomModule<C>>;readonly ctx:C}
export class RoomCancelled extends Error{constructor(){super('room prepare cancelled');}}
export interface RoomHostEnv{
 now():number;
 /** Yield to the browser: an idle callback / timeout (urgent = the shortest yield). */
 yieldTask(urgent:boolean):Promise<void>;
 /** True while background preparation must not run (Play tap -> island frame 0, match, lesson, train). */
 blocked():boolean;
 beacon?(line:string):void;
 onPhase?(phase:RoomPhase,key:string|null):void;
 onProgress?(p:number):void;
 /** Slice budget in ms (default 30); calm-start: what the island's conductor gave for this turn. */
 sliceMs?:number|(()=>number);
 /** calm-start (lib/rooms/roomEnd.ts): a broken-off build that is still being freed: the next room waits for it (`atOnce`: somebody stands at the door). With it a build that is let go notices at once, not at its next turn. */
 ending?(atOnce:boolean):Promise<void>|null;
}
type Token={cancelled:boolean;urgent:boolean;/** resolved when the room is let go */gone?:Promise<void>;let?:()=>void};
export type EnterResult='entered'|'fallback'|'ignored';
export function createRoomHost(env:RoomHostEnv){
 const budget=()=>typeof env.sliceMs==='function'?env.sliceMs():env.sliceMs??30;
 let phase:RoomPhase='idle',key:string|null=null,inst:RoomInstance|null=null,token:Token|null=null,last:Promise<unknown>|null=null,
  preparing:Promise<boolean>|null=null,entering=false,lastError='',readyMs=0,enterAt=0;
 const set=(p:RoomPhase)=>{phase=p;env.onPhase?.(p,key);};
 const mb=(b:number)=>(b/1048576).toFixed(1);
 function makeSlice(t:Token):RoomSlice{
  let start=env.now();
  return {get cancelled(){return t.cancelled;},get urgent(){return t.urgent;},progress(p){env.onProgress?.(Math.max(0,Math.min(1,p)));},
   async step(force?:boolean){if(t.cancelled)throw new RoomCancelled();if(!force&&env.now()-start<(t.urgent?Math.max(30,budget()):budget()))return;// R4: force = yield now (a sliced builder whose next piece may not fit the budget)
    do{await (t.gone?Promise.race([env.yieldTask(t.urgent),t.gone]):env.yieldTask(t.urgent));if(t.cancelled)throw new RoomCancelled();}while(!t.urgent&&env.blocked());start=env.now();}};
 }
 /** Release the held / preparing room (dispose; a preparing one is disposed when its prepare settles). */
 function release(why='release'){
  if(phase==='inside')return false;// leave first
  if(token){token.cancelled=true;token.let?.();}token=null;preparing=null;
  const old=inst;inst=null;const was=key;key=null;
  if(old&&(phase==='prepared'||phase==='failed'))try{old.dispose();}catch{/* best effort */}
  if(was)env.beacon?.(`room:release ${was} ${why}`.slice(0,72));
  set('idle');return true;
 }
 /** Load + prepare `def` in the background (no-op when it is already held / preparing). Resolves true when prepared. */
 function prepare<C>(def:RoomDef<C>,urgent=false):Promise<boolean>{
  if(key===def.key){if(phase==='prepared'||phase==='inside')return Promise.resolve(true);if(preparing){if(urgent&&token){token.urgent=true;env.ending?.(true);}return preparing;}}
  if(phase==='inside')return Promise.resolve(false);
  release('switch');
  const t:Token={cancelled:false,urgent},before=last;if(env.ending)t.gone=new Promise<void>(go=>{t.let=go;});token=t;key=def.key;const t0=env.now();set('loading');env.beacon?.(`room:load ${def.key}`.slice(0,72));
  let made:RoomInstance|null=null;
  const run=(async()=>{
   try{
    const mod=await def.load();if(t.cancelled)throw new RoomCancelled();
    if(env.ending){if(before){await Promise.race([before,env.yieldTask(true)]);if(t.cancelled)throw new RoomCancelled();}const end=env.ending(t.urgent);if(end){await end;if(t.cancelled)throw new RoomCancelled();}}
    const slice=makeSlice(t);await slice.step();
    set('preparing');made=mod.create(def.ctx);inst=made;
    await made.prepare(slice);if(t.cancelled)throw new RoomCancelled();
    readyMs=env.now()-t0;set('prepared');token=null;preparing=null;
    env.beacon?.(`room:ready ${Math.round(readyMs)} ${mb(made.bytes?.()??0)}`);return true;
   }catch(e){
    if(made&&(t.cancelled||e instanceof RoomCancelled)){try{made.dispose();}catch{}if(inst===made)inst=null;return false;}
    if(t.cancelled)return false;
    lastError=String((e as Error)?.message??e).slice(0,40);if(made)try{made.dispose();}catch{}inst=null;token=null;preparing=null;set('failed');
    env.beacon?.(`room:fallback prepare ${lastError}`.slice(0,72));return false;
   }
  })();
  preparing=run;last=run;return run;
 }
 /** The door tap. Prepared: swap now. Loading / preparing / idle: prepare urgently, the caller shows the ring meanwhile. Not
  *  prepared in the end (failure / cancelled): 'fallback' = navigate to the page as before. A second tap while entering: 'ignored'. */
 async function enter<C>(def:RoomDef<C>,pauseIsland:()=>void):Promise<EnterResult>{
  if(entering||phase==='inside')return 'ignored';
  entering=true;enterAt=env.now();
  try{
   const ok=await prepare(def,true);
   if(!ok||key!==def.key||phase!=='prepared'||!inst)return phase==='failed'?'fallback':'ignored';// cancelled (Back / released) = no navigation
   pauseIsland();
   try{inst.enter();}catch(e){lastError=String((e as Error)?.message??e).slice(0,40);env.beacon?.(`room:fallback enter ${lastError}`.slice(0,72));try{inst.dispose();}catch{}inst=null;key=null;set('failed');return 'fallback';}
   set('inside');env.beacon?.(`room:enter ${Math.round(env.now()-enterAt)}`);return 'entered';
  }finally{entering=false;}
 }
 /** Back: the room stops being the view and stays prepared; resumeIsland runs after (the island's loop + sound come back). */
 function leave(resumeIsland:()=>void){
  if(phase!=='inside'||!inst)return false;const t0=env.now();
  try{inst.leave();}catch{/* the island must come back whatever the room did */}
  set('prepared');resumeIsland();env.beacon?.(`room:leave ${Math.round(env.now()-t0)}`);return true;
 }
 return {prepare,enter,leave,release,
  get phase(){return phase;},get key(){return key;},get entering(){return entering;},get lastError(){return lastError;},get readyMs(){return readyMs;},
  get instance(){return inst;}};
}
export type RoomHost=ReturnType<typeof createRoomHost>;

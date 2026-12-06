/**
 * roomslice (Dec 6 2026, `.claude/worktrees/_recovery-nov20/ROOMSLICE-DEC6.md`; DARK: `&lag_roomslice=1`, LAG_DEFAULT_OFF).
 * Why: on the real iPhone XS (8 of 8 cold runs) the worst frame of a first visit is ONE 1.3-2.3 s frame on the home-street walk at the
 * first `room:ready`: the Arcade room's prepare ends with ONE warm draw of the whole room into an off-screen target (arcadeRoomScene
 * prepareGpu), which in a single GPU submit uploads every room texture and vertex buffer, allocates the look's target and first-uses
 * every room program (the rAF callback of that frame is 11-16 ms: the time is GPU / driver side).
 * What this does (only with the switch): BEFORE that warm draw, the same work in slices, each in its own frame:
 *  0. where the room's programs would all be made in ONE call (renderer.compileAsync: no island warm queue, e.g. 2024+ class iPhones;
 *     headless WebKit: 38 links in one frame), they are made object by object, <= RS_PROGS_PER_SLICE new programs a slice (with the
 *     warm queue, as on the XS, the queue already makes them one per island frame: unchanged);
 *  1. the room's textures uploaded (renderer.initTexture) a few per slice: <= RS_TEX_BYTES (one bigger texture goes alone) and
 *     RS_BUDGET_MS of JS each (headless WebKit: 7 textures / 8.4 MB went up in the one warm draw);
 *  2. the room's objects drawn through the SAME warm path (same target, same render state = the same program keys), at most
 *     RS_PROGS_PER_SLICE programs and RS_OBJS_PER_SLICE objects per slice (the rest hidden for that one draw, put back at once);
 *  3. then today's whole-room warm draw, which now finds everything uploaded and first-used; then `room:ready` as before.
 * Between slices `step()` waits for the next animation frame (so no two slices share a GPU submit) and, unless the door was tapped
 * (urgent), for a calm frame (frame interval <= RS_CALM_MS, at most RS_CALM_WAIT_MS per slice), then the room host's own slice step
 * (idle callback; never while blocked: Play tap -> first frame, a match, a lesson, a train ride). The room is never visible here: the
 * hosted room only draws into its warm target until activate().
 * Pure (no three.js import): tests/roomslice.cjs drives it with fakes.
 */
export const RS_TEX_BYTES=2*1048576,RS_BUDGET_MS=4,RS_PROGS_PER_SLICE=2,RS_OBJS_PER_SLICE=24,RS_CALM_MS=50,RS_CALM_WAIT_MS=1000;
export type RsObj={visible:boolean};
export type RsPorts<O extends RsObj,X>={
 /** the room's textures (deduplicated) */textures:readonly X[];upload(t:X):void;/** a texture's upload size (bytes, estimate) */bytes?(t:X):number;
 /** roomtex (Dec 6): a texture's level-0 pixels (the beacon's largest single upload) */px?(t:X):number;
 /** roomtex (Dec 6, lib/rooms/roomTex.ts): a big canvas texture as strips, each in a slice of its own (null = upload(t) as before) */split?(t:X):readonly RsStrip[]|null;
 /** step 0 (optional): make the programs of these objects one by one; `one` returns how many NEW programs it made */compile?:{items:readonly O[];one(o:O):number};
 /** the drawable objects (all visible now), grouped by their program, in draw order */groups:readonly (readonly O[])[];
 /** programs per slice (default RS_PROGS_PER_SLICE; `&rs_progs=1..4` on the phone) */progsPerSlice?:number;
 /** one warm draw of the scene with the objects' current visibility (the caller applies / restores the room render state) */draw():void;
 now():number;
};
/** roomtex: one strip of a split texture (`px` = pixels uploaded by it) */
export type RsStrip={px:number;run():void};
export type RsResult={steps:number;ms:number;max:number;textures:number;programs:number;/** programs made in step 0 (-1 = step 0 not run: the warm queue made them) */compiled:number;
 /** roomtex: the largest single texture upload (pixels: a whole texture's level 0, or one strip) and the strips run */upx?:number;strips?:number};
/** The beacon line: `rs:<steps> <ms total> <max slice ms> <textures> <programs>` (+ ` c<n>` = n programs made in step 0; roomtex:
 *  ` u<px>` = the largest single texture upload in pixels, ` j<n>` = strips of split textures). */
export function roomSliceBeacon(r:RsResult){return `rs:${r.steps} ${Math.round(r.ms)} ${r.max.toFixed(1)} ${r.textures} ${r.programs}${r.compiled>=0?` c${r.compiled}`:''}${r.upx!==undefined?` u${r.upx}`:''}${r.strips?` j${r.strips}`:''}`;}
/** Split the groups into draw slices: <= RS_PROGS_PER_SLICE programs and <= RS_OBJS_PER_SLICE objects each (a big group spans slices). */
export function planDrawSlices<O>(groups:readonly (readonly O[])[],pp=RS_PROGS_PER_SLICE):O[][]{
 const out:O[][]=[];let cur:O[]=[],progs=0;
 for(const g of groups){if(!g.length)continue;
  if(progs>=pp||cur.length&&cur.length+g.length>RS_OBJS_PER_SLICE){out.push(cur);cur=[];progs=0;}
  progs++;for(const o of g){if(cur.length>=RS_OBJS_PER_SLICE){out.push(cur);cur=[];progs=1;}cur.push(o);}}
 if(cur.length)out.push(cur);return out;
}
/** Run the slices; `step` = wait for the next slice (rejects when the prepare is cancelled: visibility is always put back first). */
export async function runRoomSlices<O extends RsObj,X>(p:RsPorts<O,X>,step:()=>Promise<void>):Promise<RsResult>{
 const t0=p.now(),PP=p.progsPerSlice??RS_PROGS_PER_SLICE;let steps=0,max=0,s0=p.now();
 const end=()=>{const d=p.now()-s0;if(d>max)max=d;};
 const next=async()=>{end();steps++;await step();s0=p.now();};
 let n=0;
 // 0. programs, a few per slice
 let compiled=-1;if(p.compile){let made=0;compiled=0;for(const o of p.compile.items){if(made>=PP||n>0&&p.now()-s0>=RS_BUDGET_MS){await next();made=0;}let k=0;try{k=p.compile.one(o);}catch{/* compiled at its draw */}made+=k;compiled+=k;n++;}
  if(n>0){await next();n=0;}}
 // 1. textures, a budget of bytes + JS per slice
 let bytes=0,upx=0,strips=0,alone=false;for(const t of p.textures){let split:readonly RsStrip[]|null=null;try{split=p.split?.(t)??null;}catch{split=null;}
  if(split&&split.length){/* roomtex: each strip in a slice of its own */for(const s of split){if(n>0)await next();try{s.run();}catch{/* the strip's own fallback */}upx=Math.max(upx,s.px);strips++;n++;}alone=true;bytes=0;continue;}
  const b=p.bytes?.(t)??0;if(n>0&&(alone||p.now()-s0>=RS_BUDGET_MS||bytes+b>RS_TEX_BYTES)){await next();bytes=0;}alone=false;try{p.upload(t);}catch{/* not uploadable: the warm draw tries */}upx=Math.max(upx,p.px?.(t)??0);bytes+=b;n++;}
 // 2. the objects by program, one draw per slice
 const groups=p.groups,slices=planDrawSlices(groups,PP),all=groups.flat();/* read after step 0: grouped by the programs it made */
 for(const s of slices){if(n>0)await next();n++;
  const on=new Set<O>(s);try{for(const o of all)o.visible=on.has(o);p.draw();}finally{for(const o of all)o.visible=true;}}
 if(n>0)await next();// 3. the caller's whole-room warm draw gets a frame of its own too
 end();
 return {steps,ms:p.now()-t0,max,textures:p.textures.length,programs:groups.filter(g=>g.length).length,compiled,upx,strips};
}
/** `&rs_progs=<1..4>` (phone tuning: new programs first-used per slice), else the default. */
export function roomSliceProgs(search:string):number{try{const v=Number(new URLSearchParams(search).get('rs_progs'));return Number.isInteger(v)&&v>=1&&v<=4?v:RS_PROGS_PER_SLICE;}catch{return RS_PROGS_PER_SLICE;}}
/** roomtex (Dec 6 2026): while the player flies (jetpack; Town sets it, only with the switch: lib/rooms/roomSliceBusy.ts) a slice waits,
 *  at most RS_BUSY_WAIT_MS, checked every RS_BUSY_POLL_MS; then the calm frame as before. A door tap (urgent) never waits. */
export const RS_BUSY_WAIT_MS=8000,RS_BUSY_POLL_MS=120;
/** The wait between slices (browser): the next frame, then (not urgent) while `busy()` (flying, capped), then frames until one is calm
 *  (<= RS_CALM_MS, capped), then `after`. */
export function roomSliceStep(urgent:()=>boolean,after:()=>Promise<void>,busy:()=>boolean=()=>false):()=>Promise<void>{
 const frame=()=>new Promise<number>(r=>{let done=false;const f=(t:number)=>{if(!done){done=true;r(t);}};try{requestAnimationFrame(f);}catch{/* none */}setTimeout(()=>f(performance.now()),250);/* hidden tab: no rAF */});
 return async()=>{let a=await frame();
  if(!urgent()){const b0=performance.now();let flying=false;try{flying=busy();}catch{flying=false;}const waited=flying;
   while(flying&&!urgent()&&performance.now()-b0<RS_BUSY_WAIT_MS){await new Promise<void>(r=>setTimeout(r,RS_BUSY_POLL_MS));try{flying=busy();}catch{flying=false;}}
   if(waited)a=await frame();}
  const w0=performance.now();
  if(!urgent())while(performance.now()-w0<RS_CALM_WAIT_MS){const b=await frame();if(b-a<=RS_CALM_MS)break;a=b;}
  await after();};
}

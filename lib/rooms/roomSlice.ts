/**
 * roomslice (Dec 6 2026, `.claude/worktrees/_recovery-nov20/ROOMSLICE-DEC6.md`; DARK: `&lag_roomslice=1`, LAG_DEFAULT_OFF).
 * Why: on the real iPhone XS (8 of 8 cold runs) the worst frame of a first visit is ONE 1.3-2.3 s frame on the home-street walk at the
 * first `room:ready`: the Arcade room's prepare ends with ONE warm draw of the whole room into an off-screen target (arcadeRoomScene
 * prepareGpu), which in a single GPU submit uploads every room texture and vertex buffer, allocates the look's target and first-uses
 * every room program (the rAF callback of that frame is 11-16 ms: the time is GPU / driver side).
 * What this does (only with the switch): BEFORE that warm draw, the same work in slices, each in its own frame:
 *  1. the room's textures uploaded (renderer.initTexture) a few per slice, RS_BUDGET_MS of JS each;
 *  2. the room's objects drawn through the SAME warm path (same target, same render state = the same program keys), at most
 *     RS_PROGS_PER_SLICE programs and RS_OBJS_PER_SLICE objects per slice (the rest hidden for that one draw, put back at once);
 *  3. then today's whole-room warm draw, which now finds everything uploaded and first-used; then `room:ready` as before.
 * Between slices `step()` waits for the next animation frame (so no two slices share a GPU submit) and, unless the door was tapped
 * (urgent), for a calm frame (frame interval <= RS_CALM_MS, at most RS_CALM_WAIT_MS per slice), then the room host's own slice step
 * (idle callback; never while blocked: Play tap -> first frame, a match, a lesson, a train ride). The room is never visible here: the
 * hosted room only draws into its warm target until activate().
 * Pure (no three.js import): tests/roomslice.cjs drives it with fakes.
 */
export const RS_BUDGET_MS=4,RS_PROGS_PER_SLICE=2,RS_OBJS_PER_SLICE=24,RS_CALM_MS=50,RS_CALM_WAIT_MS=1000;
export type RsObj={visible:boolean};
export type RsPorts<O extends RsObj,X>={
 /** the room's textures (deduplicated) */textures:readonly X[];upload(t:X):void;
 /** the drawable objects (all visible now), grouped by their program, in draw order */groups:readonly (readonly O[])[];
 /** one warm draw of the scene with the objects' current visibility (the caller applies / restores the room render state) */draw():void;
 now():number;
};
export type RsResult={steps:number;ms:number;max:number;textures:number;programs:number};
/** The beacon line: `rs:<steps> <ms total> <max slice ms> <textures> <programs>`. */
export function roomSliceBeacon(r:RsResult){return `rs:${r.steps} ${Math.round(r.ms)} ${r.max.toFixed(1)} ${r.textures} ${r.programs}`;}
/** Split the groups into draw slices: <= RS_PROGS_PER_SLICE programs and <= RS_OBJS_PER_SLICE objects each (a big group spans slices). */
export function planDrawSlices<O>(groups:readonly (readonly O[])[]):O[][]{
 const out:O[][]=[];let cur:O[]=[],progs=0;
 for(const g of groups){if(!g.length)continue;
  if(progs>=RS_PROGS_PER_SLICE||cur.length&&cur.length+g.length>RS_OBJS_PER_SLICE){out.push(cur);cur=[];progs=0;}
  progs++;for(const o of g){if(cur.length>=RS_OBJS_PER_SLICE){out.push(cur);cur=[];progs=1;}cur.push(o);}}
 if(cur.length)out.push(cur);return out;
}
/** Run the slices; `step` = wait for the next slice (rejects when the prepare is cancelled: visibility is always put back first). */
export async function runRoomSlices<O extends RsObj,X>(p:RsPorts<O,X>,step:()=>Promise<void>):Promise<RsResult>{
 const t0=p.now();let steps=0,max=0,s0=p.now();
 const end=()=>{const d=p.now()-s0;if(d>max)max=d;};
 const next=async()=>{end();steps++;await step();s0=p.now();};
 // 1. textures, a budget of JS per slice
 let n=0;for(const t of p.textures){if(n>0&&p.now()-s0>=RS_BUDGET_MS)await next();try{p.upload(t);}catch{/* not uploadable: the warm draw tries */}n++;}
 // 2. the objects by program, one draw per slice
 const slices=planDrawSlices(p.groups),all=p.groups.flat();
 for(const s of slices){if(n>0||steps>0)await next();n++;
  const on=new Set<O>(s);try{for(const o of all)o.visible=on.has(o);p.draw();}finally{for(const o of all)o.visible=true;}}
 if(n>0)await next();// 3. the caller's whole-room warm draw gets a frame of its own too
 end();
 return {steps,ms:p.now()-t0,max,textures:p.textures.length,programs:p.groups.filter(g=>g.length).length};
}
/** The wait between slices (browser): the next frame, then (not urgent) frames until one is calm (<= RS_CALM_MS, capped), then `after`. */
export function roomSliceStep(urgent:()=>boolean,after:()=>Promise<void>):()=>Promise<void>{
 const frame=()=>new Promise<number>(r=>{let done=false;const f=(t:number)=>{if(!done){done=true;r(t);}};try{requestAnimationFrame(f);}catch{/* none */}setTimeout(()=>f(performance.now()),250);/* hidden tab: no rAF */});
 return async()=>{let a=await frame();const w0=performance.now();
  if(!urgent())while(performance.now()-w0<RS_CALM_WAIT_MS){const b=await frame();if(b-a<=RS_CALM_MS)break;a=b;}
  await after();};
}

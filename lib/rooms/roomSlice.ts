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
 * roomslice3 (Dec 7 2026, `.claude/worktrees/_recovery-nov20/ROOMSLICE3-DEC7.md`): the real XS had ONE 1.1-1.3 s frame ~1-1.5 s before
 * ready in 4/4 runs (`lw:poll max 1176-1192`, a sync GL read waiting behind the GPU process). Suspect: a draw slice first-used programs
 * that step 0 had linked seconds before, through the comic look's warm (blocking first use: one status read, then getUniforms), or that
 * draw's pipeline build in the GPU process (not splittable from JS: the beacon below tells which). So now:
 *  - a draw slice first waits until every program it first-uses reports COMPLETE (ONE status read per frame at most, never sooner than
 *    RS_FRESH_MS after that program's link, every RS_POLL_GAP_MS per program, a read slower than RS_SLOW_POLL_MS backs off RS_BACKOFF_MS),
 *    capped at RS_READY_WAIT_MS (door tapped: RS_READY_URGENT_MS), the island running smoothly meanwhile;
 *  - the calm-frame wait per slice is capped at RS_CALM_WAIT_MS (was 1 s);
 *  - the beacon attributes: max JS ms per slice kind (p programs, t textures, m mip strips, d draws), the worst frame after a slice (f<ms><kind>),
 *    ready waits (w, + x<n> waits that hit the cap), the slowest status read (s);
 *  - progress (0..1) for the door ring.
 * Pure (no three.js import): tests/roomslice.cjs drives it with fakes.
 */
export const RS_TEX_BYTES=2*1048576,RS_BUDGET_MS=4,RS_PROGS_PER_SLICE=2,RS_OBJS_PER_SLICE=24,RS_CALM_MS=50,RS_CALM_WAIT_MS=300;
/** roomslice3: program readiness before a draw slice first-uses it */
export const RS_FRESH_MS=400,RS_POLL_GAP_MS=120,RS_SLOW_POLL_MS=50,RS_BACKOFF_MS=600,RS_READY_WAIT_MS=8000,RS_READY_URGENT_MS=1200,/** another read in the same frame only after a read this fast (the GPU process is idle) */RS_READ_FAST_MS=2;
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
 /** rc-25: objects whose program group gets the first draw slice to itself (the room's glass) */alone?(o:O):boolean;
 /** roomslice3: the program an object's draw first-uses (null = none yet / unknown: no wait) */prog?(o:O):unknown;
 /** roomslice3: ONE status read of a program (COMPLETION_STATUS_KHR through three's cached isReady); true = complete */ready?(p:unknown):boolean;
 /** roomslice3: when that program's link was issued (now() clock; undefined = before the slices) */born?(p:unknown):number|undefined;
 /** roomslice3: the door was tapped (shorter ready cap) */urgent?():boolean;
 /** roomslice3: 0..1 for the door ring */progress?(f:number):void;
 /** calm-start: said before each wait: the piece that comes next draws something for the first time (it waits for the driver, lib/graphics/driverQueue.ts) */draws?(next:boolean):void;
 /** roomslice3: an object's short name (material name) for the worst-frame line */label?(o:O):string;
};
/** roomtex: one strip of a split texture (`px` = pixels uploaded by it) */
export type RsStrip={px:number;run():void;/** roomslice3: m = a mip band (level > 0), else a level-0 strip (t) */kind?:'t'|'m'};
export type RsResult={steps:number;ms:number;max:number;textures:number;programs:number;/** programs made in step 0 (-1 = step 0 not run: the warm queue made them) */compiled:number;
 /** roomtex: the largest single texture upload (pixels: a whole texture's level 0, or one strip) and the strips run */upx?:number;strips?:number;
 /** roomslice3: max JS ms per slice kind (p programs, t textures / level-0 strips, m mip strips, d draws, w ready waits) */kind?:Partial<Record<RsKind,number>>;
 /** roomslice3: the worst frame after a slice (ms, from step()) and that slice's kind */after?:number;afterKind?:RsKind;
 /** roomslice3: the objects' labels of the slice before the worst frame (program / draw slices) */afterLabel?:string;
 /** roomslice3: frames spent waiting for programs to complete, the slowest status read (ms), waits that hit the cap */waits?:number;readMax?:number;capped?:number};
export type RsKind='p'|'t'|'m'|'d'|'w';
/** The beacon line: `rs:<steps> <ms total> <max slice ms> <textures> <programs>` (+ ` c<n>` = n programs made in step 0; roomtex:
 *  ` u<px>` = the largest single texture upload in pixels, ` j<n>` = strips of split textures; roomslice3: rsKinds below). */
export function roomSliceBeacon(r:RsResult){return `rs:${r.steps} ${Math.round(r.ms)} ${r.max.toFixed(1)} ${r.textures} ${r.programs}${r.compiled>=0?` c${r.compiled}`:''}${r.upx!==undefined?` u${r.upx}`:''}${r.strips?` j${r.strips}`:''}${rsKinds(r)}`;}
/** roomslice3: the second line `rs:f <ms><kind> <labels>` (the worst frame after a slice and what that slice first-used), or null. */
export function roomSliceWorst(r:RsResult):string|null{if(r.after===undefined||!r.afterKind)return null;return `rs:f ${Math.round(r.after)}${r.afterKind}${r.afterLabel?' '+r.afterLabel:''}`.slice(0,72);}
/** roomslice3 tail: ` p<ms> t<ms> m<ms> d<ms>` (kinds that ran), ` f<ms><kind>`, ` w<n>[x<capped>]`, ` s<ms>` (only when > 0); `rs:` lines keep 72 chars. */
function rsKinds(r:RsResult){const k=r.kind??{};let o='';for(const c of ['p','t','m','d'] as const)if(k[c]!==undefined)o+=` ${c}${Math.round(k[c]!)}`;
 if(r.after!==undefined&&r.afterKind)o+=` f${Math.round(r.after)}${r.afterKind}`;if(r.waits)o+=` w${r.waits}${r.capped?`x${r.capped}`:''}`;if(r.readMax!==undefined&&Math.round(r.readMax)>0)o+=` s${Math.round(r.readMax)}`;return o;}
/** Split the groups into draw slices: <= RS_PROGS_PER_SLICE programs and <= RS_OBJS_PER_SLICE objects each (a big group spans slices). */
/** rc-25 (FIRSTVISIT2-DEC6.md item C: the XS's 1.2-1.6 s `FIRST gashapon-glass` in the Arcade prepare): a group with an `alone` object
 *  (the room's glass) is drawn FIRST, in a slice of its own (its pipeline build then has a frame to itself, after its ready wait). */
export function planDrawSlices<O>(groups:readonly (readonly O[])[],pp=RS_PROGS_PER_SLICE,alone?:(o:O)=>boolean):O[][]{
 const out:O[][]=[];let cur:O[]=[],progs=0;
 if(alone){const solo:(readonly O[])[]=[],rest:(readonly O[])[]=[];for(const g of groups){let a=false;try{a=g.some(alone);}catch{a=false;}(a?solo:rest).push(g);}
  if(solo.length){for(const g of solo)for(let i=0;i<g.length;i+=RS_OBJS_PER_SLICE)out.push(g.slice(i,i+RS_OBJS_PER_SLICE));groups=rest;}}
 for(const g of groups){if(!g.length)continue;
  if(progs>=pp||cur.length&&cur.length+g.length>RS_OBJS_PER_SLICE){out.push(cur);cur=[];progs=0;}
  progs++;for(const o of g){if(cur.length>=RS_OBJS_PER_SLICE){out.push(cur);cur=[];progs=1;}cur.push(o);}}
 if(cur.length)out.push(cur);return out;
}
/** Run the slices; `step` = wait for the next slice (rejects when the prepare is cancelled: visibility is always put back first); it may
 *  resolve with the length (ms) of the frame after the slice (roomslice3: the beacon's ` f`). */
export async function runRoomSlices<O extends RsObj,X>(p:RsPorts<O,X>,step:()=>Promise<void|number>):Promise<RsResult>{
 const t0=p.now(),PP=p.progsPerSlice??RS_PROGS_PER_SLICE;let steps=0,max=0,s0=p.now(),kind:RsKind='p',after=-1,afterKind:RsKind|undefined,waits=0,readMax=0,capped=0,label='',afterLabel='';
 const km:Partial<Record<RsKind,number>>={};
 const end=()=>{const d=p.now()-s0;if(d>max)max=d;if(d>(km[kind]??-1))km[kind]=d;};
 const next=async(draw=false)=>{end();steps++;const k=kind,l=label;label='';p.draws?.(draw);const f=await step();p.draws?.(false);if(typeof f==='number'&&f>after){after=f;afterKind=k;afterLabel=l;}s0=p.now();};
 const lab=(o:O)=>{if(!p.label)return;let x='';try{x=p.label(o);}catch{x='';}if(x&&!label.split(',').includes(x))label=label?label+','+x:x;};
 // progress (door ring): programs 0-.3, textures .3-.6, draws .6-1 (never backwards)
 let shown=0;const prog=(f:number)=>{if(f<=shown)return;shown=f;try{p.progress?.(Math.min(1,f));}catch{/* the ring is cosmetic */}};
 let n=0;
 // 0. programs, a few per slice
 const items=p.compile?.items??[];let ii=0;
 let compiled=-1;if(p.compile){let made=0;compiled=0;kind='p';for(const o of items){if(made>=PP||n>0&&p.now()-s0>=RS_BUDGET_MS){await next();made=0;}let k=0;try{k=p.compile.one(o);}catch{/* compiled at its draw */}if(k>0)lab(o);made+=k;compiled+=k;n++;prog(.3*++ii/items.length);}
  if(n>0){await next();n=0;}}
 // 1. textures, a budget of bytes + JS per slice
 let bytes=0,upx=0,strips=0,alone=false,ti=0;const tick=()=>prog(.3+.3*++ti/p.textures.length);for(const t of p.textures){let split:readonly RsStrip[]|null=null;try{split=p.split?.(t)??null;}catch{split=null;}
  if(split&&split.length){/* roomtex: each strip in a slice of its own */for(const s of split){if(n>0)await next();kind=s.kind??'t';try{s.run();}catch{/* the strip's own fallback */}upx=Math.max(upx,s.px);strips++;n++;}alone=true;bytes=0;tick();continue;}
  const b=p.bytes?.(t)??0;if(n>0&&(alone||p.now()-s0>=RS_BUDGET_MS||bytes+b>RS_TEX_BYTES)){await next();bytes=0;}kind='t';alone=false;try{p.upload(t);}catch{/* not uploadable: the warm draw tries */}upx=Math.max(upx,p.px?.(t)??0);bytes+=b;n++;tick();}
 // 2. the objects by program, one draw per slice; roomslice3: never before the slice's programs report complete (capped)
 const groups=p.groups,slices=planDrawSlices(groups,PP,p.alone),all=groups.flat();/* read after step 0: grouped by the programs it made */
 let di=0;const known=new Set<unknown>(),lastRead=new Map<unknown,number>();let backoffUntil=-1e9;
 for(const s of slices){if(n>0)await next(true);n++;kind='d';
  if(p.prog&&p.ready){const need:unknown[]=[];for(const o of s){let k:unknown=null;try{k=p.prog(o);}catch{k=null;}if(k!=null&&!known.has(k)&&!need.includes(k)){need.push(k);lab(o);}}
   const w0=p.now();
   let fr=p.now(),slow=false;/* this frame's reads: more than one only while each was fast */
   while(need.length){const t=p.now();
    // status reads: the first due program (link >= RS_FRESH_MS ago, gap, back-off); a second read this frame only after fast ones
    let pick=-1;for(let i=0;i<need.length;i++){const k=need[i];let b:number|undefined;try{b=p.born?.(k);}catch{b=undefined;}
     if(b!==undefined&&t-b<RS_FRESH_MS)continue;if(t<backoffUntil||t-(lastRead.get(k)??-1e9)<RS_POLL_GAP_MS)continue;pick=i;break;}
    if(pick>=0&&(slow||p.now()-fr>=RS_BUDGET_MS))pick=-1;
    if(pick>=0){const k=need[pick],a=p.now();let ok=true;try{ok=!!p.ready(k);}catch{ok=true;}const d=p.now()-a;if(d>readMax)readMax=d;lastRead.set(k,a);if(d>RS_SLOW_POLL_MS)backoffUntil=p.now()+RS_BACKOFF_MS;if(d>=RS_READ_FAST_MS)slow=true;
     if(ok){known.add(k);need.splice(pick,1);}
     if(!slow&&need.length)continue;}
    if(!need.length)break;
    let urgent=false;try{urgent=!!p.urgent?.();}catch{urgent=false;}
    if(p.now()-w0>=(urgent?RS_READY_URGENT_MS:RS_READY_WAIT_MS)){capped++;break;/* never invisible forever: drawn (the warm draw's own soft gate may still skip it) */}
    kind='w';const l0=label;waits++;await next(true);label=l0;kind='d';fr=p.now();slow=false;}
   for(const k of need)known.add(k);}
  if(!label&&s.length)lab(s[0]);
  const on=new Set<O>(s);try{for(const o of all)o.visible=on.has(o);p.draw();}finally{for(const o of all)o.visible=true;}prog(.6+.4*++di/slices.length);}
 if(n>0)await next(true);// 3. the caller's whole-room warm draw gets a frame of its own too
 end();
 return {steps,ms:p.now()-t0,max,textures:p.textures.length,programs:groups.filter(g=>g.length).length,compiled,upx,strips,kind:km,...(afterKind?{after,afterKind,afterLabel}:{}),waits,readMax,capped};
}
/** `&rs_progs=<1..4>` (phone tuning: new programs first-used per slice), else the default. */
export function roomSliceProgs(search:string):number{try{const v=Number(new URLSearchParams(search).get('rs_progs'));return Number.isInteger(v)&&v>=1&&v<=4?v:RS_PROGS_PER_SLICE;}catch{return RS_PROGS_PER_SLICE;}}
/** roomtex (Dec 6 2026): while the player flies (jetpack; Town sets it, only with the switch: lib/rooms/roomSliceBusy.ts) a slice waits,
 *  at most RS_BUSY_WAIT_MS, checked every RS_BUSY_POLL_MS; then the calm frame as before. A door tap (urgent) never waits. */
export const RS_BUSY_WAIT_MS=8000,RS_BUSY_POLL_MS=120;
/** The wait between slices (browser): the next frame, then (not urgent) while `busy()` (flying, capped), then frames until one is calm
 *  (<= RS_CALM_MS, capped at RS_CALM_WAIT_MS), then `after`. Resolves with the frame after the slice (ms; roomslice3 beacon ` f`): urgent =
 *  slice end -> next frame start, else also the first frame interval measured. */
export function roomSliceStep(urgent:()=>boolean,after:()=>Promise<void>,busy:()=>boolean=()=>false):()=>Promise<number>{
 const frame=()=>new Promise<number>(r=>{let done=false;const f=(t:number)=>{if(!done){done=true;r(t);}};try{requestAnimationFrame(f);}catch{/* none */}setTimeout(()=>f(performance.now()),250);/* hidden tab: no rAF */});
 return async()=>{const c=performance.now();let a=await frame();let gap=Math.max(0,a-c);
  if(!urgent()){const b0=performance.now();let flying=false;try{flying=busy();}catch{flying=false;}const waited=flying;
   while(flying&&!urgent()&&performance.now()-b0<RS_BUSY_WAIT_MS){await new Promise<void>(r=>setTimeout(r,RS_BUSY_POLL_MS));try{flying=busy();}catch{flying=false;}}
   if(waited)a=await frame();}
  const w0=performance.now();let first=true;
  if(!urgent())while(performance.now()-w0<RS_CALM_WAIT_MS){const b=await frame();if(first){first=false;gap=Math.max(gap,b-a);}if(b-a<=RS_CALM_MS)break;a=b;}
  await after();return gap;};
}

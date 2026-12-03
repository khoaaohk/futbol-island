/**
 * fastload-1 fl_fill (Dec 1 2026; owner: "fix the loading bar water rising up to match with the actual load so it's more accurate instead
 * of filling up to wait even more"). ONE progress value 0..1 for the whole wait from the Play tap to the island's first frame, fed by
 * the load's real milestones (the load beacon's step names: lib/loadBeacon.ts calls noteMilestone for every step) and weighted by the
 * TIME each stage took on this device's last good load on the same path (device build / pre-built packs), built-in defaults on a first
 * visit. The Play pill's water (components/landing/waterLaunch.ts) shows it, and Town now mounts behind the water, so the water alone
 * carries the whole wait and is full only at frame 0.
 *
 * Model (pure: progressAt): from an anchor (the tap, or a re-plan after the packs fall back to the device build) at level A, the level
 * is A + (1-A)·E/(E+R): E = time since the anchor, R = the expected time still to go (the current stage's expected rest, never below
 * a floor, plus every later stage's expected duration). So the level moves at the expected rate, a stage that ends early jumps it a
 * little, one that overruns keeps it creeping (R stays at the floor while E grows) and it can never pass the point the current stage's
 * end would put it at. The displayed level (step) is monotonic, moves at least MIN_RATE per second while below that stage cap, and
 * stays below CAP until frame 0; frame 0 sends it to 1. Light module: no three, no React. Never throws.
 */
export type LoadPath='pb'|'dev';
export type StageId='chunk'|'warm'|'compile'|'upload'|'town'|'tupload'|'links'|'frame0';
/** Stages in order, each ended by the first beacon step that starts with its milestone. */
export const STAGES:readonly {id:StageId;end:string}[]=[
 {id:'chunk',end:'game-chunk:done'},{id:'warm',end:'warm:built'},{id:'compile',end:'warm:compile-end'},{id:'upload',end:'warm:ready'},
 {id:'town',end:'town:built'},{id:'tupload',end:'town:upload-done'},{id:'links',end:'links:end'},{id:'frame0',end:'town:frame0-end'}];
export type Plan=Record<StageId,number>;
/** First-visit stage durations (ms), from the fastload-1 measurements (WebKit iPhone 13 profile; Chrome 4x is ~1.6x these). */
export const DEFAULT_PLAN:Record<LoadPath,Plan>={
 pb:{chunk:500,warm:6000,compile:400,upload:900,town:1400,tupload:400,links:1200,frame0:600},
 dev:{chunk:500,warm:12000,compile:900,upload:900,town:2500,tupload:300,links:0,frame0:1500}};/* device path: no link gate (mem_links is pre-built only) */
export const PLAN_KEY='fi2-load-plan-v1';
export const SLOW_FROM=.95,CAP=.99,MIN_RATE=.005,FLOOR_MS=200,FLOOR_FRAC=.2,FINISH_MS=220;
export type State={path:LoadPath;plan:Plan;anchorT:number;anchorL:number;stage:number;stageT:number;level:number;lastT:number;done:boolean;doneT:number;doneFrom:number;sub:number;rate?:boolean};

/** Expected time still to go at `t` (ms). */
export function remainingMs(s:State,t:number):number{
 if(s.stage>=STAGES.length)return 0;
 const d=s.plan[STAGES[s.stage].id],e=t-s.stageT,floor=Math.max(FLOOR_MS,d*FLOOR_FRAC);
 let cur=Math.max(d-e,floor);
 // fastload-2: a measured fraction (the packs' bytes) extrapolates its own rate: rest = elapsed · (1-f)/f, so a slow download keeps the level
 // where the bytes are (holding, creeping) instead of running to the stage cap; a fast one shortens it as before
 if(s.rate&&s.sub>=.05&&e>0)cur=Math.max(40,Math.min(e*(1-s.sub)/s.sub,120_000));
 else if(s.sub>0)cur=Math.max(Math.min(cur,d*(1-s.sub)),Math.min(floor,d*(1-s.sub)),40);
 let rest=0;for(let i=s.stage+1;i<STAGES.length;i++)rest+=s.plan[STAGES[i].id];
 return cur+rest;
}
/** The model's level at `t` (not yet clamped / smoothed). */
export function progressAt(s:State,t:number):number{
 const E=Math.max(0,t-s.anchorT),R=remainingMs(s,t);return s.anchorL+(1-s.anchorL)*(E+R>0?E/(E+R):1);
}
/** The level the current stage's end would give right now (the level never passes it before that stage ends). */
export function stageCap(s:State,t:number):number{
 const E=Math.max(0,t-s.anchorT);let rest=0;for(let i=s.stage+1;i<STAGES.length;i++)rest+=s.plan[STAGES[i].id];
 return s.anchorL+(1-s.anchorL)*(E+rest>0?E/(E+rest):1);
}
/** Share of the plan already done by stages that finished before the tap (the title pre-start). */
export function doneShare(plan:Plan,stage:number):number{
 let a=0,b=0;STAGES.forEach((x,i)=>{b+=plan[x.id];if(i<stage)a+=plan[x.id];});return b>0?a/b:0;
}
export function newState(path:LoadPath,plan:Plan,t:number,stage=0):State{
 const l=doneShare(plan,stage);
 return {path,plan,anchorT:t,anchorL:l,stage,stageT:t,level:0,lastT:t,done:false,doneT:0,doneFrom:0,sub:0};
}
/** A milestone: every stage up to the one it ends is complete. Returns true when it moved a stage. */
export function milestone(s:State,name:string,t:number):boolean{
 if(s.done)return false;
 for(let i=s.stage;i<STAGES.length;i++)if(name.startsWith(STAGES[i].end)){s.stage=i+1;s.stageT=t;s.sub=0;s.rate=false;if(s.stage>=STAGES.length)finish(s,t);return true;}
 return false;
}
/** Sub-progress inside the current stage (0..1, e.g. upload slices done / total). Only ever shortens the expected rest. */
export function subProgress(s:State,f:number,rate=false){if(rate)s.rate=true;if(f>s.sub)s.sub=Math.min(.98,f);}
/** The packs fell back to the device build: the rest is re-planned with the device durations; the level carries on from where it is. */
export function replan(s:State,path:LoadPath,plan:Plan,t:number){
 if(s.done||s.path===path)return;s.path=path;s.plan=plan;s.anchorT=t;s.anchorL=s.level;s.stageT=t;s.sub=0;s.rate=false;/* fastload-2: the device build's stage starts now (its elapsed time is not the packs') */
}
export function finish(s:State,t:number){if(s.done)return;s.done=true;s.doneT=t;s.doneFrom=s.level;}
/** Advance the displayed level to `t`: monotonic, at least MIN_RATE per second below the stage cap, below CAP until done. */
export function step(s:State,t:number):number{
 const dt=Math.max(0,(t-s.lastT)/1000);s.lastT=t;
 if(s.done){const k=Math.min(1,(t-s.doneT)/FINISH_MS);s.level=Math.max(s.level,s.doneFrom+(1-s.doneFrom)*k);return s.level;}
 const cap=Math.min(CAP,stageCap(s,t)-1e-4),target=Math.min(cap,progressAt(s,t));
 // never frozen: at least MIN_RATE a second, also past the stage cap (an overrunning stage), slowing only in the last points below CAP
 const rate=s.level<SLOW_FROM?MIN_RATE:MIN_RATE*Math.max(0,(CAP-s.level)/(CAP-SLOW_FROM));
 s.level=Math.max(s.level,Math.min(CAP,Math.max(target,s.level+rate*dt)));
 return s.level;
}
/** The durations a finished load took per stage (ms; stages done before `fromStage` (the title) are left as planned). */
export function learned(marks:readonly {stage:number;t:number}[],start:{stage:number;t:number},base:Plan):Plan{
 const out={...base};let prevT=start.t;
 let prevStage=start.stage;
 for(const m of marks){if(m.stage<=prevStage)continue;
  for(let i=prevStage;i<m.stage-1;i++)out[STAGES[i].id]=0;/* stages this path skipped (no link gate, no Town upload gate): none next time */
  out[STAGES[m.stage-1].id]=Math.max(30,Math.min(60_000,Math.round(m.t-prevT)));prevT=m.t;prevStage=m.stage;}
 return out;
}
/** Stage time ratio check for stored plans (rejects junk). */
export function validPlan(p:unknown):p is Plan{
 if(!p||typeof p!=='object')return false;return STAGES.every(x=>{const v=(p as Record<string,unknown>)[x.id];return typeof v==='number'&&v>=0&&v<=60_000;});
}

// ---- runtime glue (one load per page) ----
type Store={getItem(k:string):string|null;setItem(k:string,v:string):void};
const local=():Store|null=>{try{return typeof localStorage!=='undefined'?localStorage:null;}catch{return null;}};
export function readPlan(path:LoadPath,s:Store|null=local()):Plan{
 try{const v=JSON.parse(s?.getItem(PLAN_KEY)||'null') as Record<string,unknown>|null;const p=v?.[path];if(validPlan(p))return p;}catch{/* none */}
 return {...DEFAULT_PLAN[path]};
}
export function writePlan(path:LoadPath,plan:Plan,s:Store|null=local()){
 try{const v=(JSON.parse(s?.getItem(PLAN_KEY)||'null') as Record<string,unknown>|null)??{};v[path]=plan;s?.setItem(PLAN_KEY,JSON.stringify(v));}catch{/* best effort */}
}
let pre=0;/* stages finished before the tap (the title pre-start) */
let st:State|null=null,marks:{stage:number;t:number}[]=[],startMark={stage:0,t:0},pathNow:()=>LoadPath=()=>'dev';
const now=()=>typeof performance!=='undefined'?performance.now():Date.now();
let gateN=0;
/** Every load-beacon step (lib/loadBeacon.ts). Before the tap: remembers how far the title pre-start got. */
export function noteMilestone(name:string){
 try{
  if(!st){for(let i=pre;i<STAGES.length;i++)if(name.startsWith(STAGES[i].end)){pre=i+1;break;}if(name==='warm:disposed'||name==='warm:pb-fallback')pre=0;return;}
  const t=now();
  // the packs gave up (stall, wait-cap, a failure) or the loader chose the device build after the tap: the rest is re-planned, the level holds
  if((name.startsWith('warm:pb-fallback')||name.startsWith('pb:fallback')||name.startsWith('pb:choose device'))&&st.path==='pb'){replan(st,'dev',readPlan('dev'),t);return;}
  if(milestone(st,name,t)){marks.push({stage:st.stage,t});gateN=0;if(st.done)save();return;}
  // sub-progress: upload gates (gate:begin <items> <MB> <n>sl / gate:<i> end), links (links:start <items> v<view> / link:<k> done)
  let m=/^gate:begin .* (\d+)sl/.exec(name);if(m){gateN=+m[1];return;}
  m=/^gate:(\d+) end/.exec(name);if(m&&gateN>0){subProgress(st,+m[1]/gateN);return;}
  m=/^links:start (\d+)(?: v(\d+))?/.exec(name);if(m){gateN=-(+(m[2]??m[1])||1);return;}
  m=/^link:(\d+) done/.exec(name);if(m&&gateN<0)subProgress(st,Math.min(1,+m[1]/Math.max(4,-gateN*.35)));
 }catch{/* never throws */}
}
function save(){try{if(st)writePlan(st.path,learned(marks,startMark,st.plan));}catch{}}
/** The Play tap: the wait starts now, from what the title pre-start already finished. */
export function startLoadProgress(path:LoadPath,t=now()):State{
 try{(globalThis as {__fiLwTap?:()=>void}).__fiLwTap?.();}catch{/* lag_loadwarm: lw:tap (lib/graphics/loadWarm.ts) */}
 pathNow=()=>path;st=newState(path,readPlan(path),t,pre);startMark={stage:pre,t};marks=[];return st;
}
export function loadProgressState():State|null{return st;}
/** fastload-2: the pre-built packs' bytes in (0..1, lib/town/prebuiltSignals.ts packProgress), polled by the Play water each frame: while
 *  the packs path is in its 'warm' stage (download + decode + builders) BYTE_SHARE of that stage follows the bytes at their own rate. */
export const BYTE_SHARE=.85;
export function noteBytes(f:number|null|undefined){
 try{if(!st||st.done||st.path!=='pb'||typeof f!=='number'||!(f>0))return;if(STAGES[st.stage]?.id!=='warm')return;subProgress(st,Math.min(1,f)*BYTE_SHARE,true);}catch{/* never throws */}
}
/** lag_loadwarm (lib/graphics/loadWarm.ts): the share of tier-A programs complete while Town holds the card before frame 0 (0..1): the
 *  current stage's sub-progress follows it (only ever shortens the expected rest). */
export function noteProgsHold(f:number){try{if(!st||st.done||!(f>=0))return;subProgress(st,Math.min(1,f)*.9);}catch{/* never throws */}}
/** The displayed level now (0 before the tap). */
export function loadLevel(t=now()):number{return st?step(st,t):0;}
/** Tests only. */
export function _resetLoadProgress(){st=null;pre=0;marks=[];gateN=0;void pathNow;}

import {planDrawSlices,RS_BUDGET_MS,RS_SLOW_POLL_MS,type RsObj,type RsPorts,type RsStrip} from './roomSlice';
/**
 * phone-prep (Dec 10 2026, DARK: `&rs_fine=1` on top of the roomslice path, i.e. `&lag_fv3=1` room part or `&lag_roomslice=1`;
 * _recovery-nov20/PHONE-PREP-DEC10.md). The real iPhone XS (Dec 8 shift 13) still had ONE 1.5-1.7 s frame at f0+9 right after the
 * `gashapon-glass` draw slice of the room prep. The lesson of the week: on the XS any GPU work is paid at the next synchronous point, so a
 * slice must be sized by COUNT (programs / textures), not by Mac milliseconds, and completion is only ever polled. This is runRoomSlices
 * (lib/rooms/roomSlice.ts, untouched: today's `room` arm) with:
 *  - every slice measured: programs it made (renderer.info.programs) and textures it uploaded / created, per slice in the beacon;
 *  - <= RF_PROGS program compiles a slice (step 0 compiles ONE object at a time, its children lifted out: three's compile walks them);
 *  - <= RF_TEX texture uploads a slice (a strip of a split texture = one upload);
 *  - a TARGET slice of its own before the draws (the look's off-screen target + its composite program: the first draw slice made them);
 *  - first use: ONE program group per draw slice;
 *  - after a slice that made programs, the next slice waits while those report incomplete (COMPLETION_STATUS_KHR through three's cached
 *    isReady: one read per pending program per frame, a read slower than RS_SLOW_POLL_MS ends that frame's reads), skipping a frame each
 *    time, at most RF_SKIP skipped frames (then the next slice goes anyway: counted `x`); a draw slice waits the same way for its own programs.
 * Each slice runs in its own frame (`step`: the next frame, then the calm-frame wait of roomSliceStep). Pure (no three.js import).
 */
export const RF_PROGS=3,RF_TEX=2,RF_SKIP=6;
export type RfKind='p'|'g'|'t'|'m'|'d';
export type RfSlice={k:RfKind;p:number;t:number;ms:number};
export type RfPorts<O extends RsObj,X>=RsPorts<O,X>&{
 /** live counts: programs (renderer.info.programs.length) and texture objects (renderer.info.memory.textures) */counts():{p:number;t:number};
 /** the programs made since index `from` (renderer.info.programs.slice(from)) */progsSince(from:number):readonly unknown[];
 /** the look's off-screen target + composite program, nothing drawn (optional) */target?():void;
 /** step 0, fine: one object's OWN material(s) only (children lifted out); returns new programs */compileOwn?(o:O):number;
};
export type RfResult={slices:RfSlice[];ms:number;skips:number;forced:number;readMax:number;after?:number;afterKind?:RfKind;afterLabel?:string;compiled:number};
export async function runRoomSlicesFine<O extends RsObj,X>(p:RfPorts<O,X>,step:()=>Promise<void|number>):Promise<RfResult>{
 const t0=p.now(),out:RfSlice[]=[];let skips=0,forced=0,readMax=0,after=-1,afterKind:RfKind|undefined,afterLabel='',label='',compiled=0;
 let pending:unknown[]=[];
 const lab=(o:O)=>{if(!p.label)return;let x='';try{x=p.label(o);}catch{x='';}if(x&&!label.split(',').includes(x))label=label?label+','+x:x;};
 let shown=0;const prog=(f:number)=>{if(f<=shown)return;shown=f;try{p.progress?.(Math.min(1,f));}catch{/* cosmetic */}};
 /** wait until `need` report complete: one read each per frame, a slow read ends the frame's reads; <= RF_SKIP skipped frames */
 const settle=async(need:unknown[])=>{need=need.filter(x=>x!=null);let n=0;
  while(need.length){let slow=false;for(let i=0;i<need.length&&!slow;){const a=p.now();let ok=true;try{ok=p.ready?!!p.ready(need[i]):true;}catch{ok=true;}const d=p.now()-a;if(d>readMax)readMax=d;if(d>RS_SLOW_POLL_MS)slow=true;if(ok)need.splice(i,1);else i++;}
   if(!need.length)break;if(n>=RF_SKIP){forced++;break;}n++;skips++;await step();}
 };
 /** one slice: its own frame (after the previous slice's programs settled), measured */
 let first=true;
 const run=async(k:RfKind,fn:()=>number|void)=>{
  if(!first){const f=await step();if(typeof f==='number'&&f>after&&out.length){after=f;afterKind=out[out.length-1].k;afterLabel=label;}}first=false;
  if(pending.length){const n=pending;pending=[];await settle(n);}
  label='';const c0=p.counts(),s0=p.now();let calls=0;try{calls=Number(fn()??0)||0;}catch{/* its own fallback at the draw */}
  const c1=p.counts();const s:RfSlice={k,p:Math.max(0,c1.p-c0.p),t:Math.max(calls,c1.t-c0.t),ms:p.now()-s0};out.push(s);
  if(s.p>0){try{pending=[...p.progsSince(c0.p)];}catch{pending=[];}}
 };
 // 0. programs: one object at a time, <= RF_PROGS new programs (and RS_BUDGET_MS of JS) a slice
 const items=p.compile?.items??[];const one=p.compileOwn??p.compile?.one;let ii=0;
 if(one&&items.length){while(ii<items.length){await run('p',()=>{let made=0;const s0=p.now();
   while(ii<items.length&&made<RF_PROGS&&(made===0||p.now()-s0<RS_BUDGET_MS)){const o=items[ii++];let k=0;try{k=one(o);}catch{/* compiled at its draw */}if(k>0)lab(o);made+=k;compiled+=k;prog(.3*ii/items.length);
    /* never a 4th compile in the slice: the next object may make one */if(made>=RF_PROGS)break;}
   return 0;});}}
 // 2. textures: <= RF_TEX uploads a slice; a split texture's strips one per slice
 const tex=p.textures;let ti=0;const queue:(()=>void)[]=[];const kinds:RfKind[]=[];const strip:boolean[]=[];
 for(const t of tex){let split:readonly RsStrip[]|null=null;try{split=p.split?.(t)??null;}catch{split=null;}
  if(split&&split.length){for(const s of split){queue.push(()=>s.run());kinds.push(s.kind==='m'?'m':'t');strip.push(true);}continue;}queue.push(()=>p.upload(t));kinds.push('t');strip.push(false);}
 /* split strips are built lazily by the port above: built now (in order), run later; a strip slice holds only that strip */
 for(let i=0;i<queue.length;){const k=kinds[i];const n=!strip[i]&&i+1<queue.length&&!strip[i+1]?RF_TEX:1;/* whole textures in pairs; a strip alone */const from=i;i+=Math.min(n,queue.length-i);
  await run(k,()=>{let c=0;for(let j=from;j<i;j++){try{queue[j]();}catch{/* uploads at the draw */}c++;}ti+=c;prog(.3+.3*ti/Math.max(1,queue.length));return c;});}
 // 3. the look's target (+ composite program) in a slice of its own, before any draw
 if(p.target)await run('g',()=>{p.target!();});
 // 4. draws: one program group a slice, each after its own programs report complete
 const groups=p.groups,slices=planDrawSlices(groups,1,p.alone),all=groups.flat();let di=0;
 for(const s of slices){
  const need:unknown[]=[];if(p.prog)for(const o of s){let k:unknown=null;try{k=p.prog(o);}catch{k=null;}if(k!=null&&!need.includes(k))need.push(k);}
  pending.push(...need.filter(x=>!pending.includes(x)));
  await run('d',()=>{for(const o of s)lab(o);const on=new Set<O>(s);try{for(const o of all)o.visible=on.has(o);p.draw();}finally{for(const o of all)o.visible=true;}prog(.6+.4*++di/slices.length);});
 }
 {const f=await step();if(typeof f==='number'&&f>after&&out.length){after=f;afterKind=out[out.length-1].k;afterLabel=label;}}// the caller's whole-room warm draw: a frame of its own
 if(pending.length){const n=pending;pending=[];await settle(n);}
 return {slices:out,ms:p.now()-t0,skips,forced,readMax,compiled,...(afterKind?{after,afterKind,afterLabel}:{})};
}
const digits=(a:number[])=>a.map(v=>v>9?'+':String(v)).join('');
/** Beacon lines, each <= 32 chars (BEACON_NAME_MAX): `rs:F <slices> <ms> p<max progs/slice> t<max tex/slice> w<skipped>x<forced> s<slowest read>`,
 *  then per slice (one char each, in order; 26 a line): `rs:K<i> <kinds>` (p programs, g target, t textures, m mip strips, d draws),
 *  `rs:P<i> <programs made>`, `rs:T<i> <textures>`; then `rs:f <worst frame after a slice ms><kind> <labels>`. */
export function roomSliceFineLines(r:RfResult):string[]{
 const S=r.slices,mp=Math.max(0,...S.map(s=>s.p)),mt=Math.max(0,...S.map(s=>s.t));
 const L=[`rs:F ${S.length} ${Math.round(r.ms)} p${mp} t${mt} w${r.skips}x${r.forced} s${Math.round(r.readMax)}`.slice(0,32)];
 const rows=(tag:string,str:string)=>{for(let i=0,n=1;i<str.length;i+=26,n++)L.push(`rs:${tag}${n} ${str.slice(i,i+26)}`);};
 rows('K',S.map(s=>s.k).join(''));rows('P',digits(S.map(s=>s.p)));rows('T',digits(S.map(s=>s.t)));
 if(r.after!==undefined&&r.afterKind)L.push(`rs:f ${Math.round(r.after)}${r.afterKind} ${r.afterLabel??''}`.trim().slice(0,32));
 return L;
}
/** `&rs_fine=1`: the fine slices (only where the roomslice path already runs). */
export function roomSliceFineOn(search:string):boolean{try{return new URLSearchParams(search).get('rs_fine')==='1';}catch{return false;}}

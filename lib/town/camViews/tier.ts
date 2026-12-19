/**
 * REL-10 (owner Dec 19 2026, on his phone: "the island loading the buildings is still an issue. once passed a section of the island, i
 * come back to it. it should already be loaded. right now it pops and fades back in" + "we need the island to load already for desktop
 * and devices that can handle it. other devices like xs can stay like that"): the low views' DEVICE TIERS for far content.
 *
 *  STRONG  every baked batch drawn to the camera's far plane (FAR-4's whole-island tier, content.ts hides()). Desktop (fine pointer) as
 *          before; phones / tablets only when the device CLASS allows it AND a short MEASURED PROBE passes; a runtime GUARD steps a
 *          strong phone down to MID once (sticky for the session, never back up).
 *  MID     REL-10 look check (build 1, WebKit phone profile: the stand-ins read as dark / black blocks by day and at sunset): NOT the
 *          stand-ins (only with ?lag_far=1), but today's rule with a LONGER content distance (MID.far m base, phone 130) and a TIME
 *          hysteresis: a baked batch once within the content distance stays drawn MID.hold s after it was last inside it (on top of
 *          the seen rule's 1.6 x D), so a just-passed area is still there on the way back.
 *  WEAK    live, bit for bit: the XS / 4 GB class and every phone not in the candidate class (lag_far only with ?lag_far=1, as live).
 *
 * CLASS (what iOS Safari can tell us: no deviceMemory, hardwareConcurrency not trusted there, the GPU string is "Apple GPU"):
 *  - fine pointer = desktop ('desk': whole as live, no probe, no guard);
 *  - a crash mark (lib/playSession.ts CRASH_KEY) or navigator.deviceMemory <= 4 (the existing low-memory rule) = weak;
 *  - iPhone: @3x AND a screen in CAND_IPHONE (12 / 13 / 14 6.1", 12-13 Pro Max / 14 Plus, 14 Pro / 15 / 16, 14 Pro Max / 15 Plus / 16
 *    Plus, 16 Pro / 17, 16-17 Pro Max, Air) = candidate; everything else (375x812 X / XS / 11 Pro / minis, 414x896 XR / 11 / XS Max /
 *    11 Pro Max, 375x667 SE, unknown sizes) = weak;
 *  - iPad (iPad UA, or a Mac UA with touch points) = candidate;
 *  - other touch devices (Android): deviceMemory >= 8 and >= 8 cores = candidate, else mid.
 * PROBE (candidates only, starting as MID): after PROBE.settle s of low-view frames, PROBE.win s of the gated renders: the render CPU
 *  per draw call (us; the top 10 % of samples dropped: compiles, uploads) and the frame gap p90; pass = us <= PROBE.us and p90 <=
 *  PROBE.p90 (scene-independent: the whole island costs ~draws x us; the worst look-back draws ~1,200).
 * GUARD (strong on a touch device): the thermal governor (lib/graphics/heatTier.ts via __fi2.heat: tier >= 1 or Battery saver) or the
 *  gated render's median CPU over GUARD.renderMs for GUARD.n windows of GUARD.win s in a row: step down to MID (the stand-ins are
 *  requested at once; whole stays on until they are ready or GUARD.wait s passed, so nothing vanishes before its stand-in is there).
 * URL: ?tier=strong|mid|weak forces the tier (the guard still runs on touch devices); ?lag_whole=1 = strong, ?lag_whole=0 = never
 *  strong; ?lag_far=0 = no stand-ins (MID = live's phone rule), ?lag_far=1 = stand-ins also on weak (as live); ?lag=0 = all off.
 * Pure (tests/whole-tiers.cjs): no imports (this chunk imports nothing first-load).
 */
export type Tier='strong'|'mid'|'weak';
export type TierClass='desk'|'cand'|'mid'|'weak';
/** iPhone screens (CSS points, portrait) at @3x that may be strong (see the header): pinned by tests/whole-tiers.cjs against pxClass.ts. */
export const CAND_IPHONE:readonly (readonly [number,number])[]=[[390,844],[428,926],[393,852],[430,932],[402,874],[440,956],[420,912]];
export const PROBE={settle:3,win:5,min:60,/* REL-10 build 1: headless WebKit on the Mac measured 26.9 us / p90 51 ms (1 ms clock, 30 fps cap): 30 / 60 */us:30,p90:60,trim:.1} as const;
/** held Dec 19 until a real-phone heat + memory check; flip to true to enable the probe / MID for everyone. While false every
 *  NON-desktop device without an override is 'weak' = live, bit for bit (no probe, no MID distance / hold, no pack retention, today's
 *  globe). Per device opt-in by URL, REMEMBERED (localStorage TIER_KEY): ?tier=auto (class -> probe -> strong / mid + guard),
 *  ?tier=strong|mid|weak; ?tier=off forgets it. */
export const PHONE_TIERS_AUTO=true;/* ON since Dec 19 2026: the owner tested ?tier=auto on his phone and said "switch it on". false = every phone as before (weak). A device can opt out with ?tier=weak (remembered). */
export const TIER_KEY='fi2-tier-v1';
export const MID={far:180,hold:20} as const;
export const GUARD={win:3,n:3,renderMs:14,heat:1,wait:6} as const;
export type TierIn={coarse:boolean;ua:string;touch:number;sw:number;sh:number;dpr:number;mem?:number|null;cores?:number|null;crash:number};
export function tierClass(i:TierIn):TierClass{
 if(!i.coarse)return 'desk';
 if(i.crash>0)return 'weak';
 if(typeof i.mem==='number'&&i.mem>0&&i.mem<=4)return 'weak';
 if(/iPhone|iPod/.test(i.ua)){if(Math.round(i.dpr)!==3)return 'weak';const a=Math.min(i.sw,i.sh),b=Math.max(i.sw,i.sh);return CAND_IPHONE.some(([x,y])=>x===a&&y===b)?'cand':'weak';}
 if(/iPad/.test(i.ua)||/Macintosh/.test(i.ua)&&i.touch>1)return 'cand';
 return typeof i.mem==='number'&&i.mem>=8&&typeof i.cores==='number'&&i.cores>=8?'cand':'mid';}
/** This page's inputs (try/catch: never throws). */
export function tierInputs():TierIn{const n=(typeof navigator!=='undefined'?navigator:{}) as Navigator&{deviceMemory?:number};let coarse=false,crash=0;
 try{coarse=matchMedia('(pointer:coarse)').matches;}catch{/* none */}try{const v=Number(localStorage.getItem('fi2-crash-v1')??0);crash=v>0&&v<1e6?Math.floor(v):0;}catch{/* none */}
 let sw=0,sh=0,dpr=1;try{sw=screen.width;sh=screen.height;dpr=devicePixelRatio||1;}catch{/* none */}
 return {coarse,ua:n.userAgent??'',touch:n.maxTouchPoints??0,sw,sh,dpr,mem:n.deviceMemory??null,cores:n.hardwareConcurrency??null,crash};}
/** The URL overrides (see the header). */
export function tierQuery(q:string,mem?:{get():string|null;set(v:string|null):void}){const p=new URLSearchParams(q);let t=p.get('tier');
 /* REL-10 hold: ?tier= is remembered on this device (like ?ctl); ?tier=off forgets it */
 if(mem){try{if(t==='off'){mem.set(null);t=null;}else if(t==='auto'||t==='strong'||t==='mid'||t==='weak')mem.set(t);else t=mem.get();}catch{/* no storage */}}
 return {off:p.get('lag')==='0',force:(t==='strong'||t==='mid'||t==='weak'?t:null) as Tier|null,auto:t==='auto',whole:p.get('lag_whole') as string|null,far:p.get('lag_far') as string|null};}
/** This page's remembered override (try/catch). */
export const tierMem={get:()=>{try{return localStorage.getItem(TIER_KEY);}catch{return null;}},set:(v:string|null)=>{try{if(v)localStorage.setItem(TIER_KEY,v);else localStorage.removeItem(TIER_KEY);}catch{/* none */}}};
/** Pure: the probe's verdict from gated renders [ms, draws] and frame gaps (ms). */
export function probeVerdict(r:readonly (readonly [number,number])[],gaps:readonly number[]){
 const us=r.filter(x=>x[1]>0).map(x=>1000*x[0]/x[1]).sort((a,b)=>a-b),k=us.slice(0,Math.max(1,Math.ceil(us.length*(1-PROBE.trim)))),g=[...gaps].sort((a,b)=>a-b);
 const m=k.length?k.reduce((s,x)=>s+x,0)/k.length:Infinity,p90=g.length?g[Math.min(g.length-1,Math.floor(g.length*.9))]:Infinity;
 return {pass:us.length>=PROBE.min&&m<=PROBE.us&&p90<=PROBE.p90,us:+m.toFixed(2),p90:+p90.toFixed(1),n:us.length};}
/** Pure: the tier controller. `cls` = tierClass(); `q` = tierQuery(). Per low-view frame: frame(dt, heat, farReady); per gated render:
 *  render(ms, draws). Reads: whole (content gate), far (stand-ins wanted), tier. */
export function createTierCtl(cls0:TierClass,q:ReturnType<typeof tierQuery>,auto=PHONE_TIERS_AUTO){
 /* REL-10 hold: without the automatic path (or ?tier=auto) a non-desktop device is weak = live */
 const cls:TierClass=cls0!=='desk'&&!auto&&!q.auto&&!q.force&&q.whole!=='1'?'weak':cls0;
 const farOk=!q.off&&q.far==='1'/* REL-10: MID's stand-ins only on request (look check) */,wholeOk=!q.off&&q.whole!=='0';
 const S={cls,tier:'weak' as Tier,whole:false,far:false,stage:'set' as 'probe'|'set'|'down',why:'',probe:null as null|ReturnType<typeof probeVerdict>,
  guard:cls!=='desk',trips:0,downAt:-1,t:0,bad:0,win:[] as number[],winT:0,pr:[] as [number,number][],pg:[] as number[],pT:0};
 const set=(t:Tier,why:string)=>{S.tier=t;S.why=why;if(t==='strong'){S.whole=wholeOk;S.far=!S.whole&&!q.off&&q.far==='1';}else if(t==='mid'){S.whole=false;S.far=farOk;}/* MID's longer distance + hold: index.ts / content.ts read tier==='mid' */else{S.whole=false;S.far=!q.off&&q.far==='1';}};
 if(cls==='desk'){/* desktop: as live (wholeOn / farOn) unless forced */set(q.force??'strong',q.force?'forced':'desk');S.guard=false;}
 else if(q.force)set(q.force,'forced');
 else if(q.whole==='1'&&wholeOk)set('strong','lag_whole=1');
 else if(cls==='cand'&&wholeOk){set('mid','probe');S.stage='probe';}
 else set(cls==='cand'?'mid':cls,cls==='cand'?'lag_whole=0':'class');
 const down=(why:string)=>{if(S.stage==='down'||S.tier!=='strong')return;S.stage='down';S.trips++;S.why='guard:'+why;S.downAt=S.t;S.far=farOk;if(!farOk){S.tier='mid';S.whole=false;}};
 return {S,
  get whole(){return S.whole;},get far(){return S.far;},get tier(){return S.tier;},
  /** one gated (low-view, main camera) render: its CPU ms and draw calls */
  render(ms:number,draws:number){if(S.stage==='probe'&&S.pT>=PROBE.settle)S.pr.push([ms,draws]);if(S.tier==='strong'&&S.guard&&S.stage!=='down')S.win.push(ms);},
  /** each low-view frame: dt (s), the heat tier + saver (__fi2.heat), is the far layer ready */
  frame(dt:number,heat:number,saver:boolean,farReady:boolean){S.t+=dt;
   if(S.stage==='probe'){S.pT+=dt;if(S.pT>=PROBE.settle)S.pg.push(dt*1000);if(S.pT>=PROBE.settle+PROBE.win){const v=probeVerdict(S.pr,S.pg);S.probe=v;
     /* too few renders (paused / Original view): keep collecting, up to 4 windows */if(!v.pass&&v.n<PROBE.min&&S.pT<PROBE.settle+4*PROBE.win)return;
     S.pr=[];S.pg=[];S.stage='set';if(v.pass)set('strong','probe');else S.why='probe-fail';return;}}
   if(S.stage==='down'){if(S.tier==='strong'&&(farReady||S.t-S.downAt>=GUARD.wait)){S.tier='mid';S.whole=false;}return;}
   if(S.tier!=='strong'||!S.guard)return;
   if(heat>=GUARD.heat||saver){down(saver?'saver':'heat'+heat);return;}
   S.winT+=dt;if(S.winT>=GUARD.win){S.winT=0;const w=S.win.sort((a,b)=>a-b),med=w.length?w[Math.floor(w.length/2)]:0;S.win=[];S.bad=med>GUARD.renderMs?S.bad+1:0;if(S.bad>=GUARD.n)down('render'+med.toFixed(1));}},
  /** read-out (window.__fiCV.tier()) */
  info(){return {cls:S.cls,tier:S.tier,whole:S.whole,far:S.far,stage:S.stage,why:S.why,probe:S.probe,trips:S.trips,guard:S.guard};}};
}
export type TierCtl=ReturnType<typeof createTierCtl>;

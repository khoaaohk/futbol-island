/** lag_fps60 (Dec 4 2026, _recovery-nov20/FPS60-DEC4.md): 60 fps on the phones that can hold it, a clean fall back to the 30 fps cap.
 *  DARK (lib/lagSwitches.ts LAG_DEFAULT_OFF): `&lag_fps60=1` per device until a real iPhone has run it on live.
 *
 *  What runs at 60 (components/Town.tsx): the whole island loop renders every 16.7 ms slot (the pacer's interval), so the player, the
 *  camera, the ball, input and everything the camera moves are drawn at 60. The player already steps on a fixed 1/60 s tick with
 *  interpolation and every other system takes the frame's dt, so game speed does not depend on the frame rate (FPS60-DEC4.md audit).
 *  SPLIT RATE (default on; `&fps60_split=0` = every system every frame): the townsfolk (islandNpcs.update, their own 10 Hz / far-pose
 *  clocks stay) step on alternate frames with the summed dt, and the shadow map refreshes on the OTHER frames (islandHeat setFps60Half)
 *  while nothing the eye follows moves fast (the shadowSkip limits); HUD (150 ms), lag field (1 s) and area planning (its own loop)
 *  are time-gated already.
 *
 *  This file is pure (no DOM at import): the eligibility table, the Low Power Mode meter and the governor state machine (tests/fps60.cjs). */

export const FPS60_MS=1000/60;

/** ELIGIBILITY: iPhone screen classes (CSS points, portrait short x long). One line per class; a phone verdict flips `on`.
 *  Screen size cannot tell chips apart inside a class (390x844 is the A14 iPhone 12 and the A15 13 / 14). */
export type Fps60Class={id:string;sizes:readonly (readonly [number,number])[];on:boolean;note:string};
export const FPS60_CLASSES:readonly Fps60Class[]=[
 {id:'fast',sizes:[[402,874],[440,956],[420,912]],on:true,note:'2024+ (A18 / A19: 16 Pro, 16 Pro Max, 17, 17 Pro, 17 Pro Max, Air): 17 Pro Max holds ratio 3.0 at 30 with large headroom (REAL-17-DEC2.md)'},
 {id:'a16',sizes:[[393,852],[430,932]],on:false,note:'14 Pro / 15 / 15 Pro / 16 and 14 Pro Max / 15 Plus / 15 Pro Max / 16 Plus (A16-A18): not measured'},
 {id:'a15',sizes:[[390,844],[428,926]],on:false,note:'12 / 13 / 14 and 12-13 Pro Max / 14 Plus (A14 or A15): A15 work 8-13 ms at 30 (REAL-13PM-DEC2.md)'},
 /* TABPX-DEC6.md (Dec 6 2026): not a screen size. A tablet (lib/graphics/tabPx.ts isTablet) is in this class ONLY while lag_tabpx
    holds it to the pixel budget (Town passes `tablet`), so 60 is never tried at the unbudgeted 2.0 / 1.75 (the A16 iPad
    is GPU-bound there at 30 already). Real A16 iPad at a fixed 1.0: v2 76-79 % of active frames on the 16.7 ms beat, tier 0. */
 {id:'tablet',sizes:[],on:true,note:'tablets under lag_tabpx only (iPad A16 at res 1.0: fps60 v2 on, tier 0; REAL-IPAD-NIGHT-DEC5.md shift 2)'},
];
/** NEVER, whatever the URL asks: the XS class (A12 and older; GPU / pixel-bound at 30, REAL-XS-DEC2.md) and the small old screens. */
export const FPS60_NEVER:readonly (readonly [number,number])[]=[[375,812],[414,896],[375,667],[414,736],[320,568]];
const sizeIs=(list:readonly (readonly [number,number])[],w:number,h:number)=>{const a=Math.min(w,h),b=Math.max(w,h);return list.some(([x,y])=>x===a&&y===b);};
export type Fps60Verdict={ok:boolean;cls:string;why:string};
/** `extra`: `&fps60_class=` (a class id, or `any` = any device not on the NEVER list; measurement and phone tests only). */
export function fps60Eligible(o:{ua:string;w:number;h:number;reducedMotion:boolean;extra?:string|null;
 /** TABPX-DEC6: true only on a tablet held to the lag_tabpx budget (never an iPhone). */tablet?:boolean}):Fps60Verdict{
 const iphone=/iPhone|iPod/.test(o.ua);
 if(sizeIs(FPS60_NEVER,o.w,o.h)&&(iphone||o.extra!=='any'))return {ok:false,cls:'never',why:'class'};
 if(o.reducedMotion)return {ok:false,cls:'',why:'reduced-motion'};
 const c=iphone?FPS60_CLASSES.find(k=>sizeIs(k.sizes,o.w,o.h)):undefined;
 if(c&&(c.on||o.extra===c.id||o.extra==='any'))return {ok:true,cls:c.id,why:''};
 if(!iphone&&o.tablet){const t=FPS60_CLASSES.find(k=>k.id==='tablet');if(t&&(t.on||o.extra==='tablet'))return {ok:true,cls:'tablet',why:''};}
 if(o.extra==='any')return {ok:true,cls:'any',why:''};
 return {ok:false,cls:c?.id??'',why:c?'class-off':iphone?'class':'device'};
}

/** LOW POWER MODE (iOS throttles rAF itself to 30 Hz) and any other throttled display: the median of the last RAF_N rAF-to-rAF
 *  deltas of the island loop (every callback, rendered or skipped). Throttled = median >= 25 ms (a 60 Hz display gives 16.7; a busy
 *  frame now and then does not move the median). Re-measured from scratch whenever the tab comes back (reset()). */
export const RAF_N=60,RAF_MIN_MS=1000,RAF_SLOW_MS=25,RAF_LOW_Q=.2;
export class RafMeter{
 private d=new Float64Array(RAF_N);private n=0;private head=0;private prev=-1;private start=-1;private s=new Float64Array(RAF_N);
 /** true / false once >= 1 s and RAF_N deltas are in; null while measuring. */
 throttled:boolean|null=null;median=0;
 /** TABPX-DEC6 (`fps60_lp`, on with lag_fps60; `&fps60_lp=0` = the old meter): the real iPad (A16) read `lowpower` falsely 2-6 times
  *  a run in fly / boost / stadium: at 60 a GPU-bound frame holds the next rAF back (deltas 33 ms), and the MEDIAN of those crossed
  *  25 ms. Low Power Mode is different: iOS throttles the DISPLAY LINK to 30 Hz, so EVERY callback is ~33 ms apart, rendered or not.
  *  So in `low` mode (1) the deltas are only taken while the loop runs at its 30 fps cap (not at 60): there half the callbacks render
  *  nothing and come back on the 16.7 ms display beat unless the display itself is throttled; a GPU-bound 60 fps frame is the miss
  *  rule's job; the window restarts each time 60 ends (old 60 deltas never judge); (2) the verdict is the LOW quantile (p20, RAF_LOW_Q):
  *  throttled only when even the fastest fifth of callbacks are >= 25 ms. Low Power Mode (all ~33 ms) is still caught within ~1 s of
  *  30 fps play; a 60 fps session that enters it misses its beat (miss rule) and is then held by this meter at 30. While unknown
  *  (the first second) `blocked` holds 60 off. */
 low=false;private at60=false;
 get blocked(){return this.low?this.throttled!==false:this.throttled===true;}
 observe(now:number,at60=false){
  if(this.low){if(at60){this.at60=true;this.prev=now;return;}if(this.at60){this.at60=false;this.reset();}}
  if(this.start<0)this.start=now;const dt=this.prev>=0?now-this.prev:-1;this.prev=now;if(dt<4||dt>250)return;
  this.d[this.head]=dt;this.head=(this.head+1)%RAF_N;if(this.n<RAF_N)this.n++;
  if(this.n<RAF_N||now-this.start<RAF_MIN_MS)return;
  this.s.set(this.d);this.s.sort();this.median=this.s[RAF_N>>1];this.throttled=(this.low?this.s[Math.floor(RAF_N*RAF_LOW_Q)]:this.median)>=RAF_SLOW_MS;
 }
 reset(){this.n=0;this.head=0;this.prev=-1;this.start=-1;this.throttled=null;this.median=0;}
}

/** THE GOVERNOR. States: wait (30 fps; collecting stable 30) -> on (60) -> cool (30 for a cool-down after a drop) -> wait; off = never
 *  this session (not eligible, or it flapped). */
export const FPS60_GOV={
 /** wait -> on: this long of continuous, unblocked 30 fps play ... */enterMs:6000,
 /** ... with at least this many frames and the frame WORK p95 (ms) at or under this (30 fps work; split rate saves ~2-3 ms at 60). */enterMinN:120,enterWorkP95:11,
 /** on: the judging window (frames at 60) and the least frames before a verdict. */windowN:120,minN:60,
 /** A frame MISSES the 16.7 ms beat when its interval is more than half a tick late (> 25 ms). Drop when the window's miss share is above this. */missLate:.5,missShare:.2,
 /** ... or when the window's work p95 is above this (ms): no headroom left for the GPU. */exitWorkP95:15,
 /** cool-downs after the 1st, 2nd, 3rd, 4th+ drop inside flapMs; maxDrops drops inside flapMs = off for the session. */coolMs:[20000,60000,180000,600000] as readonly number[],flapMs:600000,maxDrops:4,
 /** TABPX-DEC6 (`fps60_retry`, on with lag_fps60; `&fps60_retry=0` = the old cool-downs): the real iPad's 10-min v2 run stayed at 30 for
  *  2+ min after a `miss 21%` drop in boost: two FALSE lowpower drops earlier had used the first two cool-downs, so the miss was drop 3
  *  inside 10 min = 180 s (and a 4th = off for the session). Retry: 20 s, 40 s, 80 s, then every 160 s, and never `off` by flapping. */
 retryMs:[20000,40000,80000,160000] as readonly number[],
 /** Frames further apart than this are a stall (hidden tab, a menu, a blocked main thread): not judged, and the wait clock restarts. */stallMs:250,
 /** ROUND 2 `fps60_sw` (quick mode) only: after a heavy-scene drop (no penalty) back to 60 once the block has been clear this long with
  *  at least quickMinN frames (instead of enterMs); a heavy block drops only after heavyFrames frames in a row and never sooner than
  *  minOnMs after entering 60, so a short burst cannot flip the rate twice in a second. */quickResumeMs:1000,quickMinN:30,heavyFrames:3,minOnMs:1000,
 /** ROUND 2 `fps60_sw`: an area counts as heavy only when its fills ran at least this many main-thread ms since the last frame. */areaCostMs:3,
 /** ROUND 2 `fps60_sw`: frames up to this long after an area stream or a new shader program link are not judged (Town: soft). */softTailMs:1500,
};
export type Fps60State='wait'|'on'|'cool'|'off';
/** One rendered frame. `rest`: an idle cap (20 / 15 fps rest) paced it: neither counts nor drops. `block`: a reason this frame may not
 *  be at 60 ('' = none): hard blocks ('tier', 'lowpower', 'saver', 'sharp') drop with a cool-down; a heavy scene ('swim', 'match',
 *  'dive', ...) drops with no penalty and holds the wait clock at zero. */
export type Fps60Frame={now:number;interval:number;work:number;rest:boolean;block:string;
 /** ROUND 2 quick mode: an area is streaming (queued / fetching) this frame: its interval and work are not judged (a miss or a slow frame
  *  then is the stream's, which round 1 avoided by dropping for the whole stream); a fill that really costs is the 'area' block. */soft?:boolean};
export const FPS60_HARD=new Set(['tier','lowpower','saver','sharp']);
const p95=(a:Float64Array,n:number,tmp:Float64Array)=>{if(!n)return 0;const s=tmp.subarray(0,n);s.set(a.subarray(0,n));s.sort();return s[Math.min(n-1,Math.floor(n*.95))];};
export class Fps60Governor{
 state:Fps60State='wait';why='';until=0;drops:number[]=[];changes=0;
 /** ROUND 2: quick mode (`fps60_sw`), the last drop's reason (readout badge), switches between 60 and 30 (on <-> not on). */
 quick=false;lastDrop='';switches=0;/** TABPX-DEC6 `fps60_retry`: back-off 20/40/80/160 s, no session off. */retry=false;private onAt=0;private heavyN=0;private heavyWait=false;
 private waitFrom=-1;private w=new Float64Array(512);private wn=0;private tmp=new Float64Array(512);
 private mi=new Uint8Array(FPS60_GOV.windowN);private wk=new Float64Array(FPS60_GOV.windowN);private h=0;private n=0;private miss=0;
 /** Last window figures (readout / beacons). */beat=NaN;workP95=0;enterP95=0;
 constructor(private log:(line:string)=>void=()=>{},private force=false,ineligible=''){if(ineligible){this.state='off';this.why=ineligible;}}
 /** `force` (`&fps60_force=1` on an eligible device; the budget measurement): on at once, ignores blocks and misses. */
 /** At 60 now? (The pacer's interval for the next frame.) */
 get on(){return this.state==='on';}
 private clearWin(){this.h=this.n=this.miss=0;this.mi.fill(0);this.beat=NaN;this.workP95=0;}
 private to(s:Fps60State,now:number,why:string){const prev=this.state;this.state=s;this.why=why;this.changes++;this.clearWin();this.wn=0;this.waitFrom=-1;
  if((s==='on')!==(prev==='on'))this.switches++;if(s==='on')this.onAt=now;this.heavyN=0;
  if(s==='on')this.log(`fps60:on${this.force?' force':''} p95 ${this.enterP95.toFixed(1)}`);else if(s==='off')this.log(`fps60:off ${why}`);else if(s==='cool')this.log(`fps60:off ${why} · cool ${Math.round((this.until-now)/1000)}s`);}
 /** Drop to 30. Hard reasons and misses get a growing cool-down; a heavy scene does not. */
 drop(now:number,why:string,penalty:boolean){
  if(this.state!=='on')return;this.lastDrop=why;
  if(penalty)this.heavyWait=false;
  if(!penalty){this.heavyWait=this.quick;this.to('wait',now,why);this.log(`fps60:off ${why}`);return;}
  while(this.drops.length&&now-this.drops[0]>FPS60_GOV.flapMs)this.drops.shift();this.drops.push(now);
  if(this.drops.length>=FPS60_GOV.maxDrops&&!this.force&&!this.retry){this.to('off',now,'flap');return;}
  const cool=this.retry?FPS60_GOV.retryMs:FPS60_GOV.coolMs;this.until=now+cool[Math.min(this.drops.length-1,cool.length-1)];this.to('cool',now,why);
 }
 /** ROUND 2 demo (`&fps60_demo=1`, the owner's triple-tap on the `?fps=1` badge): back to 60 at once, no wait. */
 kick(now:number){if(this.state==='wait'||this.state==='cool'){this.heavyWait=false;this.to('on',now,'');}}
 sample(f:Fps60Frame){
  const G=FPS60_GOV;if(this.state==='off')return;
  if(f.rest)return;
  if(f.interval>G.stallMs||!(f.interval>0)){if(this.state==='wait'){this.waitFrom=-1;this.wn=0;}return;}
  if(this.state==='cool'){if(f.now<this.until)return;this.state='wait';this.waitFrom=-1;this.wn=0;}
  if(this.state==='on'){
   if(f.block&&!this.force){const hard=FPS60_HARD.has(f.block);
    if(hard||!this.quick||f.block==='demo'){this.drop(f.now,f.block,hard);return;}
    /* quick mode: a heavy scene must last heavyFrames frames and the rate must have been 60 for minOnMs */
    if((this.heavyN+=1)>=G.heavyFrames&&f.now-this.onAt>=G.minOnMs){this.drop(f.now,f.block,false);return;}}
   else this.heavyN=Math.max(0,this.heavyN-.34);/* heavy frames add up while they are over ~1 in 4 frames */
   const sf=this.quick&&!!f.soft,m=!sf&&f.interval>FPS60_MS*(1+G.missLate)?1:0;this.miss+=m-this.mi[this.h];this.mi[this.h]=m;this.wk[this.h]=sf?0:f.work;this.h=(this.h+1)%G.windowN;if(this.n<G.windowN)this.n++;
   this.beat=1-this.miss/this.n;
   if(this.n>=G.minN){this.workP95=p95(this.wk,this.n,this.tmp);
    if(this.force)return;
    if(this.miss/this.n>G.missShare)this.drop(f.now,`miss ${Math.round(this.miss/this.n*100)}%`,true);
    else if(this.workP95>G.exitWorkP95)this.drop(f.now,`work ${this.workP95.toFixed(1)}`,true);}
   return;
  }
  // wait: stable 30 with headroom
  if(f.block&&!this.force){this.waitFrom=-1;this.wn=0;this.why=f.block;return;}
  if(this.waitFrom<0){this.waitFrom=f.now;this.wn=0;this.why='';}
  if(this.wn<this.w.length)this.w[this.wn++]=f.work;else{this.w.copyWithin(0,1);this.w[this.w.length-1]=f.work;}
  const quick=this.quick&&this.heavyWait;
  if(this.force||f.now-this.waitFrom>=(quick?G.quickResumeMs:G.enterMs)&&this.wn>=(quick?G.quickMinN:G.enterMinN)){
   this.enterP95=p95(this.w,this.wn,this.tmp);
   if(this.force||this.enterP95<=G.enterWorkP95){this.heavyWait=false;this.to('on',f.now,'');}
   else{this.why=`p95 ${this.enterP95.toFixed(1)}`;this.waitFrom=f.now;this.wn=0;}
  }
 }
 status(now:number){
  if(this.state==='off')return `fps60:off ${this.why}`;
  if(this.state==='on')return `fps60:on · beat ${Number.isNaN(this.beat)?'-':Math.round(this.beat*100)+'%'} (${this.n}) · work p95 ${this.n>=FPS60_GOV.minN?this.workP95.toFixed(1):'-'}`;
  if(this.state==='cool')return `fps60:off ${this.why} · cool ${Math.max(0,Math.round((this.until-now)/1000))}s`;
  return `fps60:wait ${this.waitFrom<0?'-':((now-this.waitFrom)/1000).toFixed(0)+'s'}${this.why?' · '+this.why:''}`;
 }
}

/** Heavy scenes kept at 30 in this version (one line each; a phone / budget verdict flips them). */
/** swim: the real iPhone 13's water frames show GPU back-pressure at 30 already (REAL-13PM-DEC2.md block B); dive: the room's own cap;
 *  area: an area fill uploads in the beat right after Town's frame (areaResidency.ts beatPlan): at 60 there is no spare beat, so the
 *  upload lands inside a 16.7 ms frame; match: a joined live match (budget table in FPS60-DEC4.md). */
export const FPS60_HEAVY:Record<string,boolean>={swim:true,match:false,dive:true,area:true};

/** Delta-time fixes that only apply under lag_fps60 (the default keeps today's per-frame constants byte for byte):
 *  a per-frame decay `k` tuned at the phone's 30 fps, applied over `dt` seconds. */
export const decay30=(k:number,dt:number)=>Math.pow(k,dt*30);

/* rc-28: the app uses the copy in fps60Lazy.ts (Town / frameStats, first-frame code); this one stays for the Node tests. */
let active:Fps60Governor|null=null;
export function setActiveFps60(g:Fps60Governor|null){active=g;}
/** `?fps=1` readout line ('' while lag_fps60 is off). */
export const fps60Status=()=>active?active.status(typeof performance!=='undefined'?performance.now():0):'';

/** ROUND 2 (FPS60-DEC4.md "ROUND 2"): sub-switches under lag_fps60, all OFF by default (= round 1 byte for byte). `&fps60_v=2` turns
 *  every part on; `&fps60_<part>=1|0` sets one part and wins over v. ip = townsfolk drawn interpolated at 60; shd = the shadow map at
 *  60 whenever a fast caster near moves (cars, train, the player at any walking speed, the ball); sw = clean switching (quick resume
 *  after a heavy scene, area heavy only when a fill really ran, debounce, `fps60:sw` beacons); cov = the pitch / stadium splits;
 *  badge = the `?fps=1` live 60 / 30 badge; demo (`&fps60_demo=1` only, never by v) = its triple-tap toggle. */
export type Fps60Parts={ip:boolean;shd:boolean;sw:boolean;cov:boolean;badge:boolean;demo:boolean;
 /** TABPX-DEC6 fixes, ON whenever lag_fps60 is (v1 and v2); `&fps60_lp=0` / `&fps60_retry=0` restore round 1-2 behaviour. */lp:boolean;retry:boolean};
export function fps60Parts(q:{get(k:string):string|null}):Fps60Parts{
 const v2=q.get('fps60_v')==='2',p=(k:string)=>{const s=q.get('fps60_'+k);return s===null?v2:s==='1';};
 return {ip:p('ip'),shd:p('shd'),sw:p('sw'),cov:p('cov'),badge:p('badge'),demo:q.get('fps60_demo')==='1',lp:q.get('fps60_lp')!=='0',retry:q.get('fps60_retry')!=='0'};
}

/** ROUND 2 `fps60_ip`: townsfolk drawn interpolated between their last two 30 Hz simulation states on the 60 fps frames in between.
 *  The simulation state is the rig root AFTER islandNpcs.update (rig.update writes it from entry.position); on the step frame the
 *  root is drawn half way back towards the previous state, on the next (skipped) frame it is put back exactly where the simulation
 *  left it, so islandNpcs.update always starts from its own value. Drawn positions then advance evenly every 16.7 ms (one frame of
 *  latency on half the frames: 8 ms average, a townsperson at walking pace). Position + yaw of the rig root only; the pose stays at
 *  30. A jump over SNAP_M (teleport, sit / stand snaps) is not interpolated. No allocation per frame. */
export type InterpRoot={visible:boolean;position:{x:number;y:number;z:number};rotation:{y:number}};
export const INTERP_SNAP_M=1.5;
export class NpcInterp{
 private cur=new Float64Array(0);private ok=new Uint8Array(0);private mod=new Uint8Array(0);n=0;
 private grow(n:number){if(n<=this.ok.length)return;const c=new Float64Array(n*4),o=new Uint8Array(n),m=new Uint8Array(n);c.set(this.cur);o.set(this.ok);m.set(this.mod);this.cur=c;this.ok=o;this.mod=m;}
 /** Every island frame, right BEFORE islandNpcs.update (stepped or not): roots drawn half way are put back on their simulation state. */
 restore(roots:readonly InterpRoot[]){const n=Math.min(roots.length,this.mod.length);for(let i=0;i<n;i++)if(this.mod[i]){const r=roots[i],k=i*4;r.position.x=this.cur[k];r.position.y=this.cur[k+1];r.position.z=this.cur[k+2];r.rotation.y=this.cur[k+3];this.mod[i]=0;}}
 /** Right after: `active` = at 60 with the split on; `stepped` = islandNpcs.update ran this frame. Returns the roots drawn half way. */
 after(roots:readonly InterpRoot[],active:boolean,stepped:boolean):number{
  const n=roots.length;this.grow(n);
  if(!active){this.ok.fill(0);this.n=0;return 0;}
  if(!stepped)return 0;let moved=0;
  for(let i=0;i<n;i++){const r=roots[i],k=i*4;if(!r.visible){this.ok[i]=0;continue;}
   const x=r.position.x,y=r.position.y,z=r.position.z,a=r.rotation.y;
   if(this.ok[i]){const px=this.cur[k],py=this.cur[k+1],pz=this.cur[k+2],pa=this.cur[k+3];
    if(Math.abs(x-px)+Math.abs(y-py)+Math.abs(z-pz)<INTERP_SNAP_M&&(x!==px||z!==pz||y!==py||a!==pa)){
     let d=a-pa;d-=Math.round(d/(2*Math.PI))*2*Math.PI;r.position.x=(x+px)/2;r.position.y=(y+py)/2;r.position.z=(z+pz)/2;r.rotation.y=pa+d/2;this.mod[i]=1;moved++;}}
   this.cur[k]=x;this.cur[k+1]=y;this.cur[k+2]=z;this.cur[k+3]=a;this.ok[i]=1;}
  this.n=moved;return moved;
 }
}
/** ROUND 2 `fps60_shd`: below these speeds (m/s) the player / a loose ball do not need the shadow map at 60 (round 1's limits are the
 *  shadowSkip ones: 2.2 / 3; a 1 m/s walker moves 1.7 cm per 60 fps frame, under one shadow texel). */
export const FPS60_SHD={player:.3,ball:.5};

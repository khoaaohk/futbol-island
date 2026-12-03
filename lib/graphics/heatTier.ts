/**
 * Heat passes 4–5 + quality pass: quality tiers, an automatic thermal fallback and the Battery saver setting (docs/performance-guide.md).
 *
 * A throttling iPhone GPU slows down gradually at the same scene load (the Sep 26 recordings: frame medians 51 → 99 ms over ~70 s).
 * The governor therefore reacts to a RISING frame-time trend, not to absolute slowness: the iPhone's normal frame time while flying
 * was ~50 ms even when cool, and stepping down for that only cost quality (the user saw it). It learns a baseline median per tier and
 * scene load and steps down ONE tier when frames stay ≥ 1.3 × that baseline (or become severely slow, p90 ≥ 100 ms), and back up after
 * 75 s of calm (doubling after each relapse, up to 20 min). Battery saver forces the lowest tier.
 *
 * Only phones and tablets are governed; desktop reaches a lower tier only through Battery saver (or a test's forced tier).
 *   tier 0  cool     phones: resolution 1.75 (quality.ts; user decision Sep 26 2026: adaptive 1.75 while cool), 1024² shadows, MSAA,
 *                    30 fps; desktop: uncapped, DPR ≤ 2, 2048². Card film DPR 2.
 *   tier 1  warm     resolution ≤ 1.5 (the previous phone default), shadow map ≤ 1024² (phones start at 1536²), 30 fps on every device
 *   tier 2  hot      resolution ≤ 1.25, card film DPR 1.25 (was 1.5; Oct 1 2026 heat pass, item E)
 *   tier 3  hotter   + static water, waves and ferry
 *   tier 4  hottest / Battery saver  + a uniform 24 fps cap
 * No tier may change what is drawn per frame (deploy-4 flashing hotfix): shadows every frame, no distance hiding, resolution ≥ 1.25.
 */
export type HeatTier=0|1|2|3|4;
export type TierSettings={cap30Everywhere:boolean;maxPixelRatio:number;shadowEvery:number;shadowSize:number;npcDrawDistance:number|null;trafficDrawDistance:number|null;staticAmbience:boolean;filmDpr:number;frameMs:number};
const tier=(o:Partial<TierSettings>):TierSettings=>({cap30Everywhere:true,maxPixelRatio:Infinity,shadowEvery:1,shadowSize:2048,npcDrawDistance:null,trafficDrawDistance:null,staticAmbience:false,filmDpr:2,frameMs:1000/30,...o});
export const TIERS:Record<HeatTier,TierSettings>={
 0:tier({cap30Everywhere:false}),
 1:tier({maxPixelRatio:1.5,shadowSize:1024}),
 2:tier({maxPixelRatio:1.25,filmDpr:1.25,shadowSize:1024}),
 3:tier({maxPixelRatio:1.25,filmDpr:1.25,staticAmbience:true,shadowSize:1024}),
 4:tier({maxPixelRatio:1.25,filmDpr:1.25,staticAmbience:true,frameMs:1000/24,shadowSize:1024}),
};
export const LOWEST_TIER:HeatTier=4;
/** lag_stadheat (lib/town/stadiumLag.ts keeps the same numbers for its tests): the stadium re-check never goes below tier 3 and steps
 *  at most once per 30 s. */
export const ZONE_MAX_TIER:HeatTier=3,ZONE_GAP_MS=30000;

export type GovernorOptions={
 /** Frame budget at 30 fps (ms); samples arrive normalised to it (islandHeat). */budgetMs:number;
 /** Sustained slow windows needed before stepping down (ms). */slowMs:number;
 /** Calm needed before stepping back up (ms); doubles after each flap (a step-down soon after a step-up), up to maxCalmMs. */calmMs:number;maxCalmMs:number;
 /** A step-down within this long after a step-up counts as a flap. */flapMs:number;
 /** Evaluation window (ms). */windowMs:number;
 /** After any change, wait this long before judging again. */dwellMs:number;
 /** Time at a tier + load before its baseline is trusted (ms). */learnMs:number;
 /** Slow when the window median reaches creep × baseline; calm at or below calmRatio × baseline. */creep:number;calmRatio:number;
 /** Severe: p90 interval at or above this is slow regardless of the trend (ms). */severeMs:number;
 /** A baseline older than this is re-learned (ms). */baselineMemoryMs:number;
 /** Start-up calibration (beginCalibration): clean play (no gap over 250 ms, no hold, no lesson view) before the first measurement,
  *  and after each step (the resolution switch reallocates targets) (ms). */calSettleMs:number;calResettleMs:number;
 /** Each measurement: this long of frames; slow when their MEDIAN is over calSlowMs (a 30 fps phone shows 33.3 ms; over 40 ms means
  *  more than half the frames miss the slot, not a hitch). */calMeasureMs:number;calSlowMs:number;
 /** Lowest tier the calibration may pick (2 = ratio 2.0); below it only the running rules (severe p90) act. */calFloor:HeatTier;
 /** Give up (no step, nothing recorded) if the calibration cannot finish this long after its first sample (ms). */calDeadlineMs:number;
 /** Calm needed at the calibrated tier before trying the tier above it (ms); doubles after each failed try (no seesaw). */floorCalmMs:number;
 /** lag_gov (smooth-15, Dec 2 2026; lib/lagSwitches.ts, default OFF: the owner's decision): the SUSTAINED-slowness rule. Every govWindowMs
  *  the rolling p75 of the (30 fps-normalised) frame intervals is judged against an ABSOLUTE budget, not the learned per-scene baseline:
  *  over govSlowMs for govDownMs in a row -> one tier down (never below govMaxTier); at or under govCalmMs for govUpMs in a row -> one tier
  *  up (never above the tier it stepped down from); a step-down within flapMs of its own step-up doubles govUpMs (up to maxCalmMs). */
 sustain:boolean;/** desktop (lag_gov, Dec 2 owner: all devices): only the sustained rule runs (no start-up calibration, no learned-baseline / severe rules) */sustainOnly?:boolean;govWindowMs:number;govSlowMs:number;govDownMs:number;govCalmMs:number;govUpMs:number;govMaxTier:HeatTier;
 /** lag_gov2 (pace-real, Dec 2 2026; PACE-REAL-DEC2.md): the sustained rule judges REAL slowness, not vsync quantisation. A real iPhone 17
  *  Pro Max at 60 Hz rAF showed a 33 / 50 ms mix (p75 42-43 ms) with frame work p50 9-15 ms and was stepped down for nothing. On: over the
  *  last govDownMs, step down only when (the share of frames that missed their slot by a display tick > gov2MissShare AND the p75 of the
  *  (30 fps-normalised) frame WORK > gov2WorkMs) OR the share of frames >= 100 ms > gov2BigShare; calm (the 25 s step-up clock) = a window
  *  whose work p75 <= gov2CalmWorkMs with no frame >= 100 ms. Phones only (Town's governed path); desktop keeps the p75 rule. */
 gov2?:boolean;gov2MissShare:number;gov2WorkMs:number;gov2BigShare:number;gov2CalmWorkMs:number;
};
export const DEFAULT_GOVERNOR:GovernorOptions={budgetMs:1000/30,slowMs:12000,calmMs:75000,maxCalmMs:1200000,flapMs:120000,windowMs:2000,dwellMs:10000,learnMs:14000,creep:1.3,calmRatio:1.12,severeMs:100,baselineMemoryMs:300000,
 calSettleMs:6000,calResettleMs:3000,calMeasureMs:3000,calSlowMs:40,calFloor:2,calDeadlineMs:180000,floorCalmMs:600000,
 sustain:false,govWindowMs:1000,govSlowMs:40,govDownMs:7000,govCalmMs:36,govUpMs:25000,govMaxTier:2,
 gov2:false,gov2MissShare:.4,gov2WorkMs:24,gov2BigShare:.03,gov2CalmWorkMs:20};
type CalPhase='off'|'settle'|'measure'|'probe-settle'|'probe'|'done';

/**
 * Feed one sample per rendered island frame: `interval` = ms since the previous rendered frame, `load` = a scene-load figure (draw
 * calls), `view` = the isolated field id or ''. Gaps over 250 ms (sleep, background, menus) are ignored and restart the window. The
 * scene load is bucketed (~26 % steps); a bucket or view change restarts the slow/calm clocks, and each tier + bucket keeps its own
 * baseline (the lowest window median seen there in the last 5 minutes), so a heavier scene is never mistaken for a hot phone.
 */
export class ThermalGovernor{
 tier:HeatTier=0;changes=0;readonly log:{at:number;tier:HeatTier;reason:string}[]=[];
 private o:GovernorOptions;private intervals:number[]=[];private windowStart=-1;private bucket='';
 private slowFor=0;private calmFor=0;private lastChange=-Infinity;private lastUp=-Infinity;private calmNeeded:number;
 private base=new Map<string,{median:number;at:number;learned:number}>();
 /** Last evaluated window (debug readout). */last={median:0,p90:0,baseline:0,state:'learning' as 'learning'|'calm'|'slow'|'steady'};
 constructor(options:Partial<GovernorOptions>={}){this.o={...DEFAULT_GOVERNOR,...options};this.calmNeeded=this.o.calmMs;this.floorCalmNeeded=this.o.floorCalmMs;}
 get calmRequiredMs(){return this.calmNeeded;}
 /* Start-up guard (Nov 30 2026, HEAT-TRIM-2-NOV30.md). The running rules react to a RISING trend, so a phone that is simply too slow for
    the comic look's 3.0 from the first frame learns a slow baseline and can sit at 12-20 fps (only p90 >= 100 ms catches it). The
    calibration measures the first seconds of real play against the 30 fps target and steps down one tier at a time (to calFloor at most)
    until the median fits; the result is the session's FLOOR: the governor may still step down below it (heat) and back up to it after
    the usual calm, but goes above it only after floorCalmMs of calm, and then as a PROBE: the tier above is measured the same way and
    left again at once if it does not fit (the next try waits twice as long). A fast phone (median 33 ms) never steps. */
 floor:HeatTier=0;
 /** The calibrated start tier for the session (null until a calibration or a passing probe finished; islandHeat stores it). */calibrated:HeatTier|null=null;
 private cal={phase:'off' as CalPhase,clean:0,need:0,samples:[] as number[],span:0,first:-1,probeFrom:0 as HeatTier,median:0};
 private floorCalm=0;private floorCalmNeeded:number;
 /** lag_stadheat (Dec 2 2026, lib/town/stadiumLag.ts; default ON since Dec 2 verify: islandHeat calls zoneChange only with the switch on): the start-up
  *  check again on entering and on leaving the stadium area. Entering: if the median is over calSlowMs, ONE tier down while there
  *  (remembered in `from`; the calm rule will not step back above from + 1 while inside), never below ZONE_MAX_TIER, at most once per
  *  ZONE_GAP_MS. Leaving: back to `from` if the tier is still from + 1, then the same check outside. Never touches floor / calibrated. */
 private zone={inside:false,phase:'off' as 'off'|'settle'|'measure'|'done',clean:0,samples:[] as number[],span:0,from:-1,lastStep:-Infinity,median:0};
 get zoneState(){const z=this.zone;return {inside:z.inside,phase:z.phase,from:z.from,median:z.median};}
 /** The player entered (true) or left (false) the stadium area. Returns the new tier when it changed, else -1. */
 zoneChange(inside:boolean,now:number):HeatTier|-1{
  const z=this.zone;if(inside===z.inside)return -1;z.inside=inside;
  z.phase='settle';z.clean=0;z.samples.length=0;z.span=0;
  if(!inside&&z.from>=0){const back=z.from as HeatTier;z.from=-1;if(this.gov.downs>0&&this.gov.top>back)this.gov.top=back;/* rc-lag2: lag_gov may climb back to the pre-stadium tier */if(this.tier===back+1){this.restart();return this.set(now,back,`left the stadium: back to tier ${back}`);}}
  return -1;
 }
 private zonePause(){const z=this.zone;if(z.phase==='measure')z.phase='settle';if(z.phase==='settle'){z.clean=0;z.samples.length=0;z.span=0;}}
 private zoneSample(now:number,interval:number,view:string):HeatTier|-1{
  const z=this.zone;if(z.phase!=='settle'&&z.phase!=='measure')return -1;
  if(view!==''){this.zonePause();return -1;}
  if(z.phase==='settle'){z.clean+=interval;if(z.clean>=this.o.calResettleMs){z.phase='measure';z.samples.length=0;z.span=0;}return -1;}
  z.samples.push(interval);z.span+=interval;if(z.span<this.o.calMeasureMs)return -1;
  const sorted=[...z.samples].sort((x,y)=>x-y),mid=sorted[sorted.length>>1];z.samples.length=0;z.span=0;z.median=mid;z.phase='done';
  if(mid>this.o.calSlowMs&&this.tier<ZONE_MAX_TIER&&now-z.lastStep>=ZONE_GAP_MS){z.lastStep=now;if(z.inside&&z.from<0)z.from=this.tier;this.restart();
   return this.set(now,(this.tier+1) as HeatTier,`${z.inside?'stadium':'left the stadium'} check: median ${mid.toFixed(0)} ms at tier ${this.tier}`);}
  return -1;
 }
 /** While inside with a stadium step taken, the calm rule never goes above from + 1 (no flapping at the stadium). */
 private zoneHolds(){const z=this.zone;return z.inside&&z.from>=0&&this.tier<=z.from+1;}
 get calPhase(){return this.cal.phase;}
 get calMedian(){return this.cal.median;}
 get calibrating(){const p=this.cal.phase;return p!=='off'&&p!=='done';}
 /** Measure this session's start tier (islandHeat: comic-look phones without a stored result). */
 beginCalibration(){const c=this.cal;c.phase='settle';c.clean=0;c.need=this.o.calSettleMs;c.samples.length=0;c.span=0;c.first=-1;}
 /** A stored result (same session, sessionStorage): start there, no re-learning. */
 startCalibrated(tier:HeatTier){this.tier=tier;this.floor=tier;this.calibrated=tier;this.cal.phase='done';}
 /** Not real play (loading, title, a dialog, a hold, a lesson, a gap): the clean-play clock and any measurement start over. */
 calPause(){const c=this.cal;if(c.phase==='measure')c.phase='settle';else if(c.phase==='probe')c.phase='probe-settle';c.clean=0;c.samples.length=0;c.span=0;}
 private calSample(now:number,interval:number,view:string):HeatTier|-1|null{
  const c=this.cal;if(c.phase==='off'||c.phase==='done')return null;
  if(c.first<0)c.first=now;
  const probing=c.phase==='probe'||c.phase==='probe-settle';
  if(!probing&&now-c.first>this.o.calDeadlineMs){this.calFinish(false);return -1;}
  if(view!==''){this.calPause();return -1;}
  if(c.phase==='settle'||c.phase==='probe-settle'){c.clean+=interval;if(c.clean>=c.need){c.phase=probing?'probe':'measure';c.samples.length=0;c.span=0;}return -1;}
  c.samples.push(interval);c.span+=interval;if(c.span<this.o.calMeasureMs)return -1;
  const sorted=[...c.samples].sort((x,y)=>x-y),mid=sorted[sorted.length>>1];c.samples.length=0;c.span=0;c.median=mid;
  const slow=mid>this.o.calSlowMs,from=this.tier;
  if(probing){
   if(slow){this.floorCalmNeeded=Math.min(this.o.maxCalmMs*4,this.floorCalmNeeded*2);c.phase='done';this.restart();return this.set(now,c.probeFrom,`probe failed: median ${mid.toFixed(0)} ms at tier ${from}`);}
   this.floor=this.tier;this.calibrated=this.tier;c.phase='done';this.restart();return -1;
  }
  if(slow&&this.tier<this.o.calFloor){c.phase='settle';c.clean=0;c.need=this.o.calResettleMs;return this.set(now,(this.tier+1) as HeatTier,`start-up: median ${mid.toFixed(0)} ms at tier ${from}`);}
  this.calFinish(true);return -1;
 }
 private calFinish(record:boolean){this.cal.phase='done';this.floor=this.tier;if(record)this.calibrated=this.tier;this.restart();this.slowFor=this.calmFor=0;}
 /** Returns the new tier when it changed, else -1. `work` is accepted for API compatibility and not judged (the GPU wait is not in it). */
 sample(now:number,interval:number,work:number,load:number,view='',missed=false):HeatTier|-1{
  void work;
  if(!(interval>0)||interval>250){this.restart();this.gov.list.length=0;this.gov.start=-1;if(this.calibrating)this.calPause();this.zonePause();return -1;}
  if(this.o.sustainOnly&&this.o.sustain)return this.o.gov2?this.gov2Sample(now,interval,work,missed):this.govSample(now,interval);
  const cal=this.calSample(now,interval,view);if(cal!==null)return cal;
  {const zs=this.zoneSample(now,interval,view);if(zs!==-1)return zs;}// rc-lag2: stadium check (one-shot on entering / leaving) before lag_gov / gov2; one tier change per frame, one owner
  if(this.o.sustain){const g=this.o.gov2?this.gov2Sample(now,interval,work,missed):this.govSample(now,interval);if(g!==-1)return g;}
  if(this.o.sustainOnly)return -1;
  const bucket=view+'|'+Math.round(Math.log2(Math.max(0,load)+1)*3);
  if(bucket!==this.bucket){this.bucket=bucket;this.slowFor=this.calmFor=0;this.restart();}
  if(this.windowStart<0)this.windowStart=now;
  this.intervals.push(interval);
  if(now-this.windowStart<this.o.windowMs)return -1;
  const span=now-this.windowStart,sorted=[...this.intervals].sort((x,y)=>x-y),mid=sorted[sorted.length>>1],p90=sorted[Math.floor(sorted.length*.9)];
  this.restart();this.windowStart=now;
  const key=this.tier+'|'+bucket;let entry=this.base.get(key);
  if(!entry||now-entry.at>this.o.baselineMemoryMs){entry={median:mid,at:now,learned:0};this.base.set(key,entry);}
  else if(mid<entry.median){entry.median=mid;entry.at=now;}
  entry.learned+=span;
  const established=entry.learned>=this.o.learnMs,severe=p90>=this.o.severeMs;
  const slow=severe||established&&mid>=entry.median*this.o.creep,calm=established&&!severe&&mid<=entry.median*this.o.calmRatio;
  this.last={median:mid,p90,baseline:entry.median,state:slow?'slow':!established?'learning':calm?'calm':'steady'};
  if(now-this.lastChange<this.o.dwellMs)return -1;
  this.slowFor=slow?this.slowFor+span:0;this.calmFor=calm?this.calmFor+span:0;
  if(this.floor>0&&this.tier===this.floor)this.floorCalm=slow?0:this.floorCalm+(calm?span:0);
  if(this.slowFor>=this.o.slowMs&&this.tier<LOWEST_TIER){
   if(now-this.lastUp<this.o.flapMs)this.calmNeeded=Math.min(this.o.maxCalmMs,this.calmNeeded*2);
   return this.set(now,(this.tier+1) as HeatTier,severe?`severe: p90 ${p90.toFixed(0)} ms`:`throttling: median ${mid.toFixed(0)} ms vs baseline ${entry.median.toFixed(0)} ms`);
  }
  const govOwnsUp=this.o.sustain&&this.gov.downs>0;// lag_gov: after its own step-down only its rule steps back up (no 75 s seesaw)
  if(this.calmFor>=this.calmNeeded&&this.tier>0&&this.zoneHolds())return -1;
  if(!govOwnsUp&&this.calmFor>=this.calmNeeded&&this.tier>0&&this.tier<=this.floor){// above the calibrated tier: only after a long calm, as a probe
   if(this.floorCalm<this.floorCalmNeeded)return -1;
   const c=this.cal;this.floorCalm=0;c.phase='probe-settle';c.clean=0;c.need=this.o.calResettleMs;c.samples.length=0;c.span=0;c.probeFrom=this.tier;this.lastUp=now;
   return this.set(now,(this.tier-1) as HeatTier,`calm for ${Math.round(this.calmFor/1000)} s at the calibrated tier: probing the tier above`);
  }
  if(!govOwnsUp&&this.calmFor>=this.calmNeeded&&this.tier>0){this.lastUp=now;return this.set(now,(this.tier-1) as HeatTier,`calm for ${Math.round(this.calmFor/1000)} s`);}
  return -1;
 }
 private restart(){this.intervals.length=0;this.windowStart=-1;}
 /** lag_gov state (debug readout / tests): the last window's p75, the slow / calm clocks, the tier the rule stepped down from. */
 readonly gov={list:[] as number[],start:-1,p75:0,slow:0,calm:0,upNeeded:0,lastUp:-Infinity,top:0 as HeatTier,downs:0,ups:0};
 private govSample(now:number,interval:number):HeatTier|-1{
  const g=this.gov,o=this.o;if(!g.upNeeded)g.upNeeded=o.govUpMs;
  if(g.start<0)g.start=now;g.list.push(interval);if(now-g.start<o.govWindowMs)return -1;
  const span=now-g.start,sorted=[...g.list].sort((x,y)=>x-y);g.p75=sorted[Math.floor(sorted.length*.75)];g.list.length=0;g.start=now;
  if(now-this.lastChange<o.dwellMs*.3){g.slow=g.calm=0;return -1;}// right after any change (a resolution switch reallocates targets)
  g.slow=g.p75>o.govSlowMs?g.slow+span:0;g.calm=g.p75<=o.govCalmMs?g.calm+span:0;
  if(g.slow>=o.govDownMs&&this.tier<o.govMaxTier){
   if(now-g.lastUp<o.flapMs)g.upNeeded=Math.min(o.maxCalmMs,g.upNeeded*2);
   g.top=(g.downs===0?this.tier:Math.min(g.top,this.tier)) as HeatTier;
   g.downs++;g.slow=g.calm=0;const t=this.set(now,(this.tier+1) as HeatTier,`gov:down ${this.tier+1} p75 ${Math.round(g.p75)} ms`);this.slowFor=this.calmFor=0;return t;
  }
  if(g.downs>0&&g.calm>=g.upNeeded&&this.tier>g.top&&this.tier>this.floor&&!this.zoneHolds()){/* rc-lag2: never above a stadium step while inside */g.ups++;g.slow=g.calm=0;g.lastUp=now;this.lastUp=now;return this.set(now,(this.tier-1) as HeatTier,`gov:up ${this.tier-1} p75 ${Math.round(g.p75)} ms`);}
  return -1;
 }
 /** lag_gov2 state (readout / tests): the last judged miss share and work p75 over the rolling window. */
 readonly gov2={ring:[] as {span:number;n:number;miss:number;big:number;works:number[]}[],n:0,miss:0,big:0,works:[] as number[],missShare:0,bigShare:0,work75:0};
 private gov2Sample(now:number,interval:number,work:number,missed:boolean):HeatTier|-1{
  const g=this.gov,o=this.o,v=this.gov2;if(!g.upNeeded)g.upNeeded=o.govUpMs;
  if(g.start<0)g.start=now;g.list.push(interval);v.n++;if(missed)v.miss++;if(interval>=100)v.big++;v.works.push(work>=0?work:0);if(now-g.start<o.govWindowMs)return -1;
  const span=now-g.start,sorted=[...g.list].sort((x,y)=>x-y);g.p75=sorted[Math.floor(sorted.length*.75)];g.list.length=0;g.start=now;
  const win={span,n:v.n,miss:v.miss,big:v.big,works:v.works.slice()};v.n=v.miss=v.big=0;v.works.length=0;
  if(now-this.lastChange<o.dwellMs*.3){v.ring.length=0;g.slow=g.calm=0;return -1;}// right after any change (a resolution switch reallocates targets)
  v.ring.push(win);let total=0;for(const w of v.ring)total+=w.span;while(v.ring.length>1&&total-v.ring[0].span>=o.govDownMs){total-=v.ring[0].span;v.ring.shift();}
  let n=0,miss=0,big=0;const all:number[]=[];for(const w of v.ring){n+=w.n;miss+=w.miss;big+=w.big;for(const x of w.works)all.push(x);}all.sort((x,y)=>x-y);
  v.missShare=n?miss/n:0;v.bigShare=n?big/n:0;v.work75=all.length?all[Math.floor(all.length*.75)]:0;
  const slow=total>=o.govDownMs&&(v.missShare>o.gov2MissShare&&v.work75>o.gov2WorkMs||v.bigShare>o.gov2BigShare);
  const ww=win.works.sort((x,y)=>x-y),w75=ww.length?ww[Math.floor(ww.length*.75)]:0,calm=w75<=o.gov2CalmWorkMs&&win.big===0;
  g.slow=slow?total:0;g.calm=calm?g.calm+span:0;
  const line=()=>`p75 ${Math.round(g.p75)} ms work ${Math.round(v.work75)} miss ${Math.round(v.missShare*100)}%`;
  if(slow&&this.tier<o.govMaxTier){
   if(now-g.lastUp<o.flapMs)g.upNeeded=Math.min(o.maxCalmMs,g.upNeeded*2);
   g.top=(g.downs===0?this.tier:Math.min(g.top,this.tier)) as HeatTier;
   g.downs++;g.slow=g.calm=0;const why=`gov:down ${this.tier+1} ${line()}`;v.ring.length=0;const t=this.set(now,(this.tier+1) as HeatTier,why);this.slowFor=this.calmFor=0;return t;
  }
  if(g.downs>0&&g.calm>=g.upNeeded&&this.tier>g.top&&this.tier>this.floor&&!this.zoneHolds()){/* rc-lag2: never above a stadium step while inside */g.ups++;g.slow=g.calm=0;g.lastUp=now;this.lastUp=now;const why=`gov:up ${this.tier-1} ${line()}`;v.ring.length=0;return this.set(now,(this.tier-1) as HeatTier,why);}
  return -1;
 }
 private set(now:number,tier:HeatTier,reason:string){this.tier=tier;this.changes++;this.lastChange=now;this.slowFor=this.calmFor=0;this.log.push({at:now,tier,reason});if(this.log.length>20)this.log.shift();return tier;}
}

/** Shared state: the governor's tier, the Battery saver setting (localStorage, per viewer) and a forced tier for tests. */
const SAVER_KEY='fi2-battery-saver';
type Listener=(tier:HeatTier)=>void;
let governorTier:HeatTier=0,forced:HeatTier|null=null,saver:boolean|null=null;const listeners=new Set<Listener>();
function readSaver(){if(saver===null){try{saver=typeof localStorage!=='undefined'&&localStorage.getItem(SAVER_KEY)==='on';}catch{saver=false;}}return saver;}
export function effectiveTier():HeatTier{return forced??(readSaver()?LOWEST_TIER:governorTier);}
export function tierSettings(){return TIERS[effectiveTier()];}
function emit(){const t=effectiveTier();for(const l of listeners)l(t);}
export function subscribeHeatTier(listener:Listener){listeners.add(listener);return ()=>{listeners.delete(listener);};}
export function setGovernorTier(tier:HeatTier){if(tier===governorTier)return;governorTier=tier;emit();}
export function batterySaverOn(){return readSaver();}
export function setBatterySaver(on:boolean){saver=on;try{if(on)localStorage.setItem(SAVER_KEY,'on');else localStorage.removeItem(SAVER_KEY);}catch{}emit();}
/** Testing hook (window.__fi2.heat.force): null returns control to the governor / saver. */
export function forceHeatTier(tier:HeatTier|null){forced=tier;emit();}
/** Card film canvas DPR cap for the current tier. */
export function filmDprCap(){return tierSettings().filmDpr;}

/** Heat pass 5: VISIBLE levers, prepared but OFF (awaiting the user's decision; before/after sheets in the performance guide).
 *  spectate24     — 24 fps while spectating on phones (watch view, or standing still with live players on screen)
 *  spectateDpr125 — pixel ratio 1.25 while spectating on phones (the camera is static)
 *  fewerAmbient   — 40% fewer ambient townsfolk and ordinary cars drawn on phones (NB: hidden townsfolk also lose their conversations)
 *  lambertScenery — MeshLambert instead of MeshStandard for static buildings/terrain on phones
 * Production reads HEAT_OPTIONS only; development builds may override per page with window.__fiHeatOptions (A/B captures). */
export type HeatOptions={spectate24:boolean;spectateDpr125:boolean;fewerAmbient:boolean;lambertScenery:boolean};
export const HEAT_OPTIONS:HeatOptions={spectate24:false,spectateDpr125:false,fewerAmbient:false,lambertScenery:false};
export function heatOptions():HeatOptions{
 if(typeof process!=='undefined'&&process.env.NODE_ENV!=='production'&&typeof window!=='undefined'){const o=(window as Window&{__fiHeatOptions?:Partial<HeatOptions>}).__fiHeatOptions;if(o)return {...HEAT_OPTIONS,...o};}
 return HEAT_OPTIONS;
}

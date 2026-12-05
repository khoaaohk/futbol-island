/**
 * Applies the heat tier (lib/graphics/heatTier) to the island and feeds the thermal governor from Town's rendered frames.
 * Tier 0 changes nothing: no resolution limit, shadows every frame, full NPC/traffic draw distance, animated water.
 */
import {phoneRatioState,blockStepUp} from './quality';
import {ThermalGovernor,setGovernorTier,effectiveTier,subscribeHeatTier,forceHeatTier,batterySaverOn,heatOptions,TIERS,type HeatTier,type TierSettings} from './heatTier';
import {resumedThisSession} from '../playSession';
import {isProductionHost} from '../dev/debugHooks';
import {lagOn} from '../lagSwitches';
import {beacon} from '../loadBeacon';
import {pxSample} from './lagPixels';
import {displayTickMs} from '../town/frameCap';
import {fieldFrame} from '../perf/frameStats';
import {stadiumResLimit} from '../town/stadiumLag';
/** Start-up guard (heatTier.ts beginCalibration, Nov 30 2026): the session's calibrated start tier, so a reload starts there. */
export const CALIBRATED_TIER_KEY='fi2-heat-start-tier';
const readCalibrated=():HeatTier|null=>{try{const v=sessionStorage.getItem(CALIBRATED_TIER_KEY);const n=v===null?NaN:Number(v);return n>=0&&n<=4&&Number.isInteger(n)?n as HeatTier:null;}catch{return null;}};
const writeCalibrated=(t:HeatTier)=>{try{sessionStorage.setItem(CALIBRATED_TIER_KEY,String(t));}catch{}};
/** Not real play yet: the loading card, the title screen or a modal dialog covers the island (the calibration waits). */
const CAL_BLOCKERS='[data-island-return-loading],[data-title-start],[role="dialog"][aria-modal="true"]';
/** Only a SHOWN blocker counts (the party / live-join dialog stays in the page, hidden, the whole session). */
/** lag_fps60 heat fix: the 60 fps slot (= fps60.ts FPS60_MS) and the hold after a rate change. */
export const FPS60_SLOT_MS=1000/60,F60_HOLD_MS=2000;
const calBlocked=()=>{for(const el of Array.from(document.querySelectorAll(CAL_BLOCKERS))){const e=el as HTMLElement&{checkVisibility?:()=>boolean};if(e.checkVisibility?e.checkVisibility():e.getClientRects().length>0)return true;}return false;};
type ShadowRenderer={shadowMap:{autoUpdate:boolean;needsUpdate:boolean};getPixelRatio?:()=>number};
type Sun={shadow:{mapSize:{x:number;set:(x:number,y:number)=>unknown};map:{dispose():void}|null;normalBias?:number}};
type Car={pickup?:boolean;index:number;group:{visible:boolean;position:{x:number;z:number}}};
export type IslandHeatTargets={renderer:ShadowRenderer;sun:Sun;resolution:{setLimit(max:number):void;setTier?:(tier:HeatTier)=>void;readonly laddered?:boolean};npcs:{setDrawDistance(metres:number|null):void};traffic:{cars:readonly Car[];rider:{index:number}};
 /** Sample frames for the governor (phones/tablets; desktop keeps only Battery saver and forced tiers). */governed:boolean;
 /** `&shadow=` (quality.ts forcedShadowSize): the owner's shadow-map size holds at every tier. */shadowFixed?:boolean};

export function createIslandHeat({renderer,sun,resolution,npcs,traffic,governed,shadowFixed=false}:IslandHeatTargets){
 const govOn=typeof lagOn==='function'&&lagOn('gov'),govDesk=govOn&&!governed;/* lag_gov (default ON since Dec 2): the sustained-slowness rule; desktop (not governed): that rule alone, on raw frame times (never the 30 fps normalisation: a 60 fps desktop judged at its own pace would step down at 50 fps), floor tier 1 (1.5) */
 const governor=new ThermalGovernor(govDesk?{sustain:true,sustainOnly:true,govMaxTier:1}:{sustain:govOn,gov2:govOn&&lagOn('gov2')/* lag_gov2 (pace-real): step down only on real slowness (misses + work over budget, or >= 100 ms frames) */});const hidden=new Set<Car>();
 // Start-up guard: comic-look phones on the tier ladder only (resolution.laddered: not the owner's &res=), never under Battery saver or
 // the lost-page cap (playSession.ts: that tab already holds 2.0 / 1024, the calibration's floor); both keep precedence.
 const calibrate=governed&&!!resolution.laddered&&!batterySaverOn()&&!(typeof resumedThisSession==='function'&&resumedThisSession());
 let calStored:HeatTier|null=null;
 if(calibrate){const stored=readCalibrated();if(stored!==null){calStored=stored;governor.startCalibrated(stored);setGovernorTier(stored);}else governor.beginCalibration();}
 let calCheckAt=0;
 // Dev / local only (never on the live host): window.__fiHeatSlow = [ms per tier 0..4] busy-waits each rendered frame to that long, to
 // test the start-up guard on a fast machine (scripts: HEAT-TRIM-2-NOV30.md).
 const slowHook=typeof window!=='undefined'&&!isProductionHost(window.location?.hostname??''); let tier:HeatTier=effectiveTier(),settings:TierSettings=TIERS[tier],frame=0,spectating=false,limitApplied=-1,focused=false,held=false;const options=heatOptions();
 // Fishing focus mode (lib/graphics/focusMode.ts): the background is frozen, so only the angler's shadow moves: refresh at half rate.
 // Heat offsets Oct 19 2026: a quiet 20 fps rest (Town: idle cap on and nothing moving near: no townsfolk, players or cars) refreshes the
 // shadow map every 2nd rendered frame too (10 Hz): only the player's idle sway moves in it.
 let resting=false,idleCap=0;
 // Comic look, water-heavy places (lib/graphics/shadowSkip.ts, Nov 28 2026): every 2nd frame too, while nothing the eye follows moves fast.
 let skipping=false;
 // lag_fps60 (lib/town/fps60.ts): at 60 the map refreshes on Town's odd frames (f60Due) while nothing fast moves (f60Half). lag_px keeps its
 // samples at 60 (per-frame work at 60 is within ~1 ms of 30's, FPS60-DEC4.md): starving it left a 60 fps phone at the capped ratio
 // (views-diff: lower sharpness at 60), the one trade this version must not make.
 let f60On=false,f60Half=false,f60Due=false;
 // lag_fps60 heat fix (Dec 5 2026, a real iPhone 13 Pro Max on push 13): at 60 the frame slot is 16.7 ms but frameMsNow() stays 33.3, so 17 ms
 // frames entered the heat governor unscaled and became its baseline; the first 30 fps stretch after (the 20 fps rest, a heavy scene) read
 // "median 33 vs base 18 = slow" -> tier 1, which never came back and hard-blocked 60 for the session. Now (only once Town has called
 // setFps60, i.e. only with the switch on): the slot at 60 is FPS60_SLOT_MS (k = 2: a 17 ms frame counts as a healthy 33 ms one), and
 // every slot change (60 <-> 30, into / out of a rest) holds the governor's window for F60_HOLD_MS so no window spans two rates.
 let f60Seen=false,f60Slot=0,f60HoldUntil=-1;
 const shadowEvery=()=>Math.max(settings.shadowEvery,focused||resting||skipping||f60Half?2:1);
 // fewerAmbient (visible option, off): every 5th-and-3rd ordinary car (40%) is not drawn. Enabling it for real also needs them out of the traffic sim.
 const thinned=(car:Car)=>options.fewerAmbient&&governed&&!car.pickup&&(car.index%5===1||car.index%5===3);
 // comic look on phones (quality.ts comicPhoneLadder): the tier sets the ladder's step (setTier in apply), not a cap
 // lag_stadres / lag_stadheat (Dec 2 2026; stadheat default ON, stadres OFF): Town reports the stadium area + a live match each frame (stadium()).
 const stadRes=lagOn('stadres'),stadHeat=lagOn('stadheat');
 // stadheat on every governed device (phones / tablets, comic ladder or not; owner Dec 2 "all devices"); desktop has no governor.
 const zoneCheck=governed&&!batterySaverOn()&&!(typeof resumedThisSession==='function'&&resumedThisSession());let stadInside=false,stadLive=false;
 const applyLimit=()=>{const l=Math.min(resolution.laddered?Infinity:settings.maxPixelRatio,spectating&&options.spectateDpr125&&governed?1.25:Infinity,governed?stadiumResLimit(stadRes,stadInside,stadLive):Infinity);if(l!==limitApplied){limitApplied=l;resolution.setLimit(l);}};
 // A tier's shadow size is a cap: phones start at 1024² (quality.ts), and tier 0 must never raise them back to 2048².
 const baseShadow=sun.shadow.mapSize.x;
 const restoreTraffic=()=>{for(const car of hidden)car.group.visible=true;hidden.clear();};
 const apply=(next:HeatTier)=>{
  tier=next;settings=TIERS[next];resolution.setTier?.(next);applyLimit();npcs.setDrawDistance(settings.npcDrawDistance);
  const size=shadowFixed?baseShadow:Math.min(baseShadow,settings.shadowSize);if(sun.shadow.mapSize.x!==size){const prev=sun.shadow.mapSize.x;sun.shadow.mapSize.set(size,size);if(sun.shadow.normalBias!==undefined)sun.shadow.normalBias*=prev/size;/* the fit sets 2 texels; keep 2 texels at the new size */sun.shadow.map?.dispose();sun.shadow.map=null;}
  renderer.shadowMap.autoUpdate=shadowEvery()<=1;renderer.shadowMap.needsUpdate=true;frame=0;
  if(settings.trafficDrawDistance===null)restoreTraffic();
 };
 // Hidden debug readout (quality pass): open the island with ?heat=1 to see the tier, resolution, frame rate and the governor's view.
 let readout:HTMLElement|null=null,readoutAt=0,frames=0;
 if(typeof window!=='undefined'&&typeof document!=='undefined'&&new URLSearchParams(window.location.search).get('heat')==='1'){readout=document.createElement('div');readout.dataset.heatReadout='';readout.setAttribute('aria-hidden','true');Object.assign(readout.style,{position:'fixed',left:'8px',top:'calc(env(safe-area-inset-top,0px) + 76px)',zIndex:'60',font:'600 11px/1.35 ui-monospace,Menlo,monospace',color:'#fff8e1',background:'rgba(20,32,28,.78)',padding:'5px 7px',borderRadius:'6px',pointerEvents:'none',whiteSpace:'pre'});document.body.appendChild(readout);}
 const frameMsNow=()=>spectating&&options.spectate24&&governed?Math.max(settings.frameMs,1000/24):settings.frameMs;
 /** The slot this frame was paced to (the governor judges each frame against it). lag_fps60: 16.7 ms while at 60 and not resting. */
 const govSlot=()=>f60On&&!idleCap?FPS60_SLOT_MS:Math.max(frameMsNow(),idleCap);
 /** lag_fps60 only (after setFps60): true for F60_HOLD_MS after every slot change (60 <-> 30, a rest starting or ending). */
 const f60Hold=(now:number)=>{const s=govSlot();if(s!==f60Slot){f60Slot=s;f60HoldUntil=now+F60_HOLD_MS;}return now<f60HoldUntil;};
 apply(tier);const unsubscribe=subscribeHeatTier(apply);
 return {
  governor,
  get tier(){return tier;},get settings(){return settings;},get saver(){return batterySaverOn();},
  /** Phones are always capped at 30 fps; from tier 1 every device is. */get cap30(){return settings.cap30Everywhere;},
  /** Tiers 2–3: water ripples, waves and the ferry hold still (passed as `reduced` to those updates only). */get staticAmbience(){return settings.staticAmbience;},
  /** Frame slot for the capped loop: 30 fps, 24 fps at tier 3 (a uniform rate; never per-object); 24 fps while spectating with the spectate24 option. */get frameMs(){return frameMsNow();},
  get spectating(){return spectating;},
  force:forceHeatTier,
  /** Fishing focus on/off: shadow refresh every 2nd frame while on (the tier's own cadence if slower). */
  setFocus(on:boolean){if(on===focused)return;focused=on;renderer.shadowMap.autoUpdate=shadowEvery()<=1;renderer.shadowMap.needsUpdate=true;frame=0;},
  get focused(){return focused;},
  /** A quiet rest on/off (Town, every frame; cheap when unchanged): shadow refresh every 2nd frame while on, like focus mode.
   *  `capMs`: the idle frame cap in effect (idleRide: 50 ms rest, 66.7 ms deep rest, 0 none). The governor judges each frame against
   *  the slot it was paced to, so a rest's 50 ms frames are not read as a throttling phone (before Oct 19 2026 they were: 12 s of an
   *  idle ride or treading water after 30 fps play stepped a phone to tier 1, 'median 50 ms vs baseline 33 ms'). */
  setRest(on:boolean,capMs=0){idleCap=capMs>0?capMs:0;if(on===resting)return;resting=on;renderer.shadowMap.autoUpdate=shadowEvery()<=1;renderer.shadowMap.needsUpdate=true;frame=0;},
  get resting(){return resting;},
  /** Comic shadow skip on/off (Town, every frame; cheap when unchanged; shadowSkip.ts decides): every 2nd frame while on. A switch
   *  draws the map on that frame (needsUpdate), so turning it off (the player starts running) never shows a stale shadow. */
  setSkip(on:boolean){if(on===skipping)return;skipping=on;renderer.shadowMap.autoUpdate=shadowEvery()<=1;renderer.shadowMap.needsUpdate=true;frame=0;},
  get skipping(){return skipping;},
  /** Will this frame's render draw the shadow map (asked before beforeRender, e.g. by the stadium feed, which then waits a frame
   *  so its extra render never lands on a shadow frame when the map is refreshed every 2nd frame)? */
  shadowDue(){return renderer.shadowMap.autoUpdate||renderer.shadowMap.needsUpdate||(f60Half&&shadowEvery()===2&&!focused&&!resting&&!skipping?f60Due:shadowEvery()>1&&frame%shadowEvery()===0);},
  /** lag_fps60 (Town, every frame while the switch is on): at 60 now; shadow map at half rate; this frame is a shadow frame. */
  /** lag_fps60: at 60 now (as last told by Town). */get fps60(){return f60On;},
  setFps60(on:boolean,half:boolean,due:boolean){f60Seen=true;f60On=on;f60Due=due;if(half===f60Half)return;f60Half=half;renderer.shadowMap.autoUpdate=shadowEvery()<=1;renderer.shadowMap.needsUpdate=true;frame=0;},
  /** Right before renderer.render: shadow refresh cadence and far-traffic thinning (render only; every car keeps driving). */
  beforeRender(player:{x:number;z:number},isSpectating=false){
   if(isSpectating!==spectating){spectating=isSpectating;applyLimit();}
   if(options.fewerAmbient&&governed)for(const car of traffic.cars)if(thinned(car)&&car.group.visible){car.group.visible=false;hidden.add(car);}
   const every=shadowEvery();if(f60Half&&every===2&&!focused&&!resting&&!skipping){if(f60Due)renderer.shadowMap.needsUpdate=true;}else if(every>1){if(frame%every===0)renderer.shadowMap.needsUpdate=true;frame++;}
   const limit=settings.trafficDrawDistance;if(limit===null)return;
   for(const car of traffic.cars){const far=!car.pickup&&car.index!==traffic.rider.index&&Math.hypot(car.group.position.x-player.x,car.group.position.z-player.z)>limit;
    if(far&&!hidden.has(car)&&car.group.visible){car.group.visible=false;hidden.add(car);}else if(!far&&hidden.has(car)){car.group.visible=true;hidden.delete(car);}}
  },
  /** A short, fast-moving ride (the zipline, ~15 s) holds the governor's judgement: no tier change (a resolution or frame-rate
   *  switch) mid-ride, and its frames (the whole island streaming past) are not judged; the window restarts after. */
  hold(on:boolean){held=on;},
  /** Each frame (Town, lag_stadheat / lag_stadres only): in the stadium area (stadiumArea, with hysteresis) and a match live there.
   *  stadheat: the governor's start-up check runs again on entering and on leaving (comic-ladder phones, as the start-up guard);
   *  stadres: phones above 2.0 draw at 2.0 there while the match is live (the resolution limit; no effect at 2.0 or below). */
  stadium(inside:boolean,live:boolean,now:number){
   if(stadHeat&&zoneCheck&&!held){const next=governor.zoneChange(inside,now);if(next!==-1)setGovernorTier(next);}
   if(inside!==stadInside||live!==stadLive){stadInside=inside;stadLive=live;if(stadRes)applyLimit();}
  },
  get held(){return held;},
  /** Right after renderer.render: interval since the previous rendered frame, the frame's work, draw calls and the view (isolated field id or ''). */
  afterRender(now:number,interval:number,work:number,drawCalls:number,view:string){
   if(slowHook){const slow=(window as unknown as {__fiHeatSlow?:number[]}).__fiHeatSlow;const want=slow?.[tier]??0;if(want>0){const t0=performance.now()-work;while(performance.now()-t0<want){/* spin */}}}
   if(governed&&governor.calibrating&&now-calCheckAt>=500){calCheckAt=now;if(typeof document!=='undefined'&&calBlocked())governor.calPause();}
   // Normalise to the 30 fps budget the governor judges against: at a 24 fps slot (tier 4, spectate24) every healthy frame is 41.7 ms,
   // which would otherwise read as "slow" (stepping down) and never as "calm" (never stepping back up).
   if(governed&&(held||f60Seen&&f60Hold(now))){governor.sample(now,0,0,drawCalls,view);governor.calPause();}// held (or lag_fps60 just changed rate): the window restarts, nothing is judged
   else if(govDesk&&!held){if(batterySaverOn())governor.sample(now,0,0,drawCalls,view);else{const kd=Math.min(1,(1000/30)/Math.max(frameMsNow(),idleCap,1));/* rc-lag1: a deliberate rest slot (idle ride / foot rest 20 / 15 / 12 fps) is judged against 30 fps like phones, so a 60 fps desktop standing still never reads as slow; no slot = raw */const next=governor.sample(now,interval*kd,work*kd,drawCalls,view);if(next!==-1){setGovernorTier(next);const why=governor.log[governor.log.length-1]?.reason??'';if(typeof beacon==='function')beacon(why);}}}
   else if(governed){if(view===''&&!governor.calibrating&&tier===0&&typeof pxSample==='function')pxSample(work);/* lag_px: frame work before the step-up (lagPixels.ts exempt rule) */const slotMs=govSlot(),k=(1000/30)/slotMs;/* lag_fps60: the 60 fps slot (k = 2) */const next=governor.sample(now,interval*k,work*k,drawCalls,view,interval>=slotMs+(typeof displayTickMs==='function'?displayTickMs():1000/60)*.5/* lag_gov2: missed its slot by a display tick (frameCap.ts displayTickMs) */);if(next!==-1){setGovernorTier(next);const why=governor.log[governor.log.length-1]?.reason??'';if(why.startsWith('gov:')&&typeof beacon==='function')beacon(why);}
    if(calibrate&&governor.calibrated!==null&&governor.calibrated!==calStored){calStored=governor.calibrated;writeCalibrated(calStored);if(calStored>0)blockStepUp();/* the start-up guard stepped this phone down: no step-up to the screen ratio this session */}}
   try{fieldFrame(now,interval,govSlot()/* = the old slot unless lag_fps60 is at 60 */,tier,renderer as never,governor);}catch{/* lag field (lib/perf/frameStats.ts): never into the loop */}
   if(readout){frames++;if(now-readoutAt>=500){const g=governor.last,fps=frames*1000/Math.max(1,now-readoutAt);readout.textContent=`heat tier ${tier}${batterySaverOn()?' (saver)':''} · res ${renderer.getPixelRatio?.().toFixed(2)??'?'}\n${fps.toFixed(0)} fps · median ${g.median.toFixed(0)} ms · base ${g.baseline.toFixed(0)} · ${g.state}${calibrate?`\nstart tier ${governor.calibrated??'?'} · cal ${governor.calPhase}${governor.calMedian?` ${governor.calMedian.toFixed(0)} ms`:''} · floor ${governor.floor}`:''}\nphone ${phoneRatioState()}`;readoutAt=now;frames=0;}}},
  dispose(){readout?.remove();unsubscribe();restoreTraffic();resolution.setLimit(Infinity);npcs.setDrawDistance(null);renderer.shadowMap.autoUpdate=true;}
 };
}

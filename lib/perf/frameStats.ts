/**
 * Lag field (Dec 2 2026; owner: measure lag on REAL players' phones, counts only). Every lag number before this came from a Mac
 * imitating a phone; the first real sign of lag was iPhone 15 / 15 Plus players telling the owner.
 *
 * What it does: the island's existing per-frame timing (lib/graphics/islandHeat.ts afterRender: the interval since the previous
 * rendered frame) is folded into cheap histograms per session segment: the whole session (sent under the device, graphics, build,
 * build rows), the current coarse place and the current state (components/Town.tsx calls fieldWhere()
 * beside islandFrame()). No rAF loop of its own, no timer, no allocation per frame: a few float additions on preallocated arrays.
 * Ids and units: lib/perf/frameStatIds.ts. The totals ride the existing analytics beat (tracker.ts onBeforeBeat -> count()): no new
 * request; a beat goes every ~3 min of play and on hide (sendBeacon), so there is at most one report per minute and one on hide.
 *
 * Off switches: `&lag_field=0` (lib/lagSwitches.ts) sends nothing; SAMPLE_RATE lowers the share of sessions measured; the
 * tracker's own rules apply on top (Do Not Track / GPC, automation, admin, localhost, preview: nothing is sent).
 * Owner's readout: `?fps=1` (lib/perf/fpsReadout.ts), never shown to players. Never throws into the game loop.
 */
import {DEVICES,FRAME_BUCKETS,MINUTES,MINUTE_EDGES,UNIT_MS,minuteIndex,bucketOf,buildLabel,deviceClassOf,fsId,ratioLabel,roomZone,screenClass,worstBand,zoneOfPlace,type DeviceClass,type MoveState,type Zone} from './frameStatIds';
import {count,onBeforeBeat} from '../analytics/tracker';
import {lagOn} from '../lagSwitches';
import {subscribeHeatTier,type HeatTier} from '../graphics/heatTier';
import {currentDeviceFamily} from '../analytics/deviceFamily';
import {BUILD_ID} from '../buildUpdate';
import {prebuiltPath} from '../prebuiltPath';
import {comicOn} from '../graphics/comicLook';
import {createFpsReadout,type FpsReadout} from './fpsReadout';
import {vsyncStatus} from '../town/frameCap';
import {fps60Status} from '../town/fps60Lazy';

/** Share of sessions measured (1 = every session). Lower it if the counters ever cost too much storage. */
export const SAMPLE_RATE=1;
/** A frame interval longer than this is a gap (tab hidden, page frozen, debugger), not a frame. */
export const GAP_MS=5000;
/** fieldWhere does its real work every this many frames (~1 s at 30 fps). */
export const WHERE_EVERY=30;
/** Largest value one counter may carry per beat (countIds.ts MAX_COUNT_VALUE; the SQL clamps to it too). The rest waits for the next beat. */
export const MAX_EMIT=50;

// Accumulator layout (one Float64Array per row): time, the six bands, s36, s52, freezes > 100 / > 250, worst freeze, worst band sent.
const T=0,B=1,S36=7,S52=8,Z1=9,Z2=10,W=11,R=12,LEN=13;
export type FieldDims={device:DeviceClass;screen:string;build:string;path:'pb'|'dev'|'und';look:'comic'|'classic'};

export function createFrameStats(){
 const sess=new Float64Array(LEN);
 const places=new Map<string,Float64Array>(),states=new Map<string,Float64Array>(),shares=new Map<string,number>();
 let pAcc:Float64Array|null=null,sAcc:Float64Array|null=null,zone:string='',state:string='';
 let govUp=0,govDown=0;
 /** Minutes played (first-step): this session's frame time and its bucket row (m_<b>); the row changes at most 4 times a session. */
 const minutes=new Map<string,Float64Array>();let played=0,mNext=0,mLabel:string=MINUTES[0],mAcc:Float64Array|null=null;
 const row=(m:Map<string,Float64Array>,k:string)=>{let a=m.get(k);if(!a){a=new Float64Array(LEN);m.set(k,a);}return a;};
 function add(a:Float64Array,bk:number,iv:number,freeze:number){
  a[T]+=iv;a[B+bk]+=iv;if(bk>=2)a[S36]+=iv;if(bk>=3)a[S52]+=iv;
  if(freeze>100){a[Z1]++;if(freeze>250)a[Z2]++;if(freeze>a[W])a[W]=freeze;}
 }
 /** Whole units of a time slot (remainder kept). On `final` the remainder is rounded with ONE random offset `j` shared by every slot
  *  of the report (unbiased, and the rows of one session round alike, so a single session's rows agree). */
 function units(a:Float64Array,i:number,final:boolean,j:number):number{
  let u=Math.floor(a[i]/UNIT_MS+(final?j:0));
  if(final)a[i]=0;else a[i]-=u*UNIT_MS;
  if(u>MAX_EMIT){a[i]+=(u-MAX_EMIT)*UNIT_MS;u=MAX_EMIT;}
  return u;
 }
 function counts(a:Float64Array,i:number):number{const n=Math.min(MAX_EMIT,a[i]);a[i]-=n;return n;}
 /** The row's values for this report (and reset). */
 function take(a:Float64Array,final:boolean,j:number){
  const v:Record<string,number>={t:units(a,T,final,j)};
  for(let k=0;k<6;k++)v['b'+k]=units(a,B+k,final,j);
  v.s36=units(a,S36,final,j);v.s52=units(a,S52,final,j);v.z1=counts(a,Z1);v.z2=counts(a,Z2);
  const band=worstBand(a[W]);for(let w=a[R]+1;w<=band;w++)v['w'+w]=1;if(band>a[R])a[R]=band;
  return v;
 }
 const put=(out:Record<string,number>,rowId:string,v:Record<string,number>,metrics:readonly string[])=>{for(const m of metrics){const n=v[m];if(n>0)out[fsId(rowId,m)]=n;}};
 const D_M=['t','b0','b1','b2','b3','b4','b5','z1','z2','w1','w2','w3','w4'],PS_M=['t','s36','s52','z1','z2','w1','w2','w3','w4'],G_M=['t','s36','s52','z1','z2'];
 return {
  /** One rendered frame: its band, its time (ms) and the raw interval when it counts as a freeze (else 0). O(1), no allocation. */
  frame(bk:number,iv:number,freeze:number){add(sess,bk,iv,freeze);if(pAcc)add(pAcc,bk,iv,freeze);if(sAcc)add(sAcc,bk,iv,freeze);
   played+=iv;if(played>=mNext||!mAcc){const i=minuteIndex(played);mLabel=MINUTES[i];mAcc=row(minutes,mLabel);mNext=i<MINUTE_EDGES.length?MINUTE_EDGES[i]*60000:Infinity;}add(mAcc,bk,iv,freeze);},
  /** The player's coarse place and state (allocates a row the first time a pair is seen, never per frame). */
  setWhere(z:string,s:string){if(z!==zone){zone=z;pAcc=row(places,z);}if(s!==state){state=s;sAcc=row(states,s);}},
  /** Time share (ms) for a sharpness or heat-tier row (`q_<ratio>`, `h_<tier>`), once per second. */
  share(rowId:string,ms:number){shares.set(rowId,(shares.get(rowId)||0)+ms);},
  governor(up:boolean){if(up)govUp++;else govDown++;},
  get zone(){return zone;},get state(){return state;},get minute(){return mLabel;},
  /** The report: counter ids -> whole values (each <= MAX_EMIT). Rows with nothing are left out. */
  fold(d:FieldDims,final:boolean,rand:()=>number=Math.random):Record<string,number>{
   const out:Record<string,number>={},j=final?rand():0;
   if(sess[T]>0||sess[Z1]>0){const v=take(sess,final,j);
    put(out,`d_${d.device}_${d.screen}`,v,D_M);put(out,`g_${d.path}_${d.look}`,v,G_M);put(out,`b_${d.build}`,v,G_M);}
   for(const [z,a] of places)if(a[T]>0||a[Z1]>0)put(out,'p_'+z,take(a,final,j),PS_M);
   for(const [s,a] of states)if(a[T]>0||a[Z1]>0)put(out,'s_'+s,take(a,final,j),PS_M);
   for(const [b,a] of minutes)if(a[T]>0||a[Z1]>0)put(out,'m_'+b,take(a,final,j),PS_M);
   for(const [k,ms] of shares){let u=Math.floor(ms/UNIT_MS),left=ms-u*UNIT_MS;if(final){u=Math.floor(ms/UNIT_MS+j);left=0;}if(u>MAX_EMIT){left+=(u-MAX_EMIT)*UNIT_MS;u=MAX_EMIT;}
    if(left>0)shares.set(k,left);else shares.delete(k);if(u>0)out[fsId(k,'t')]=u;}
   const up=Math.min(MAX_EMIT,govUp),down=Math.min(MAX_EMIT,govDown);govUp-=up;govDown-=down;if(up)out[fsId('gv','up')]=up;if(down)out[fsId('gv','down')]=down;
   return out;
  },
 };
}
export type FrameStats=ReturnType<typeof createFrameStats>;

/** Is this session measured? (`lag_field=0` never; else SAMPLE_RATE of sessions, decided once per page.) */
export function fieldWanted(q:string,rand:()=>number=Math.random,rate=SAMPLE_RATE):boolean{
 if(!lagOn('field',q))return false;
 return rate>=1||rand()<rate;
}
/** The coarse dimensions of this device (worked out here; only the short labels leave the device). */
export function readDims():FieldDims{
 const fam=currentDeviceFamily().family;
 const p=prebuiltPath();
 return {device:deviceClassOf(fam),screen:screenClass(screen.width,screen.height),
  build:buildLabel(BUILD_ID),path:p==='packs'?'pb':p==='device'?'dev':'und',look:comicOn()?'comic':'classic'};
}

// ---- the page's one instance ----------------------------------------------------------------------------------------------
type Rend={getPixelRatio?:()=>number;domElement?:{width:number;height:number}};
type Gov={log:{at:number;tier:number;reason:string}[]};
let stats:FrameStats|null=null,on:boolean|null=null,readout:FpsReadout|null=null,baseDims:Omit<FieldDims,'path'|'look'>|null=null;
let lastTick=-1,ratio=0,curTier:HeatTier=0,costSum=0,costN=0;
let whereAt=-1,lx=NaN,lz=NaN;
function init(){
 const q=typeof location!=='undefined'?location.search:'';
 on=false;
 try{if(new URLSearchParams(q).get('fps')==='1')readout=createFpsReadout();}catch{}
 const want=fieldWanted(q);
 if(!want&&!readout)return;
 stats=createFrameStats();on=want;// the readout alone (lag_field=0) still keeps the place / state, and sends nothing
 let prev:number|null=null;
 subscribeHeatTier(t=>{try{if(prev!==null&&t!==prev)stats?.governor(t<prev);prev=t;}catch{}});
 if(on)onBeforeBeat(()=>{
  if(!stats)return;
  baseDims??=(({path:_p,look:_l,...rest})=>rest)(readDims());
  const p=prebuiltPath(),d:FieldDims={...baseDims,path:p==='packs'?'pb':p==='device'?'dev':'und',look:comicOn()?'comic':'classic'};
  const final=typeof document!=='undefined'&&document.visibilityState==='hidden';
  for(const [id,n] of Object.entries(stats.fold(d,final)))count(id,n);
 });
}
/**
 * The hook in islandHeat.afterRender (every rendered frame). `slotMs`: the frame slot the loop paced this frame to (30 fps cap,
 * a 50 / 66.7 ms rest); a deliberate slow slot is judged against 30 fps like the governor does, so a quiet rest is not "lag".
 */
export function fieldFrame(now:number,interval:number,slotMs:number,tier:HeatTier,renderer:Rend|null,governor:Gov|null){
 try{
  if(on===null)init();
  if(!stats)return;
  const t0=readout?performance.now():0;
  if(!(interval>0)||interval>GAP_MS||(typeof document!=='undefined'&&document.hidden)){lastTick=now;return;}
  const norm=slotMs>34?interval*(1000/30)/slotMs:interval;
  const bk=bucketOf(norm),freeze=interval>100&&interval>slotMs*1.5?interval:0;
  stats.frame(bk,interval,freeze);
  if(readout)readout.frame(now,interval,freeze);
  if(lastTick<0)lastTick=now;
  if(now-lastTick>=1000){
   const span=now-lastTick;lastTick=now;curTier=tier;
   ratio=renderer?.getPixelRatio?.()??0;
   if(span<GAP_MS){if(ratio>0)stats.share('q_'+ratioLabel(ratio),span);stats.share('h_'+tier,span);stats.share('mh_'+stats.minute+'_'+tier,span);}
   if(readout){const el=renderer?.domElement,mp=el?el.width*el.height/1e6:0;const g=governor?.log[governor.log.length-1];
    readout.render({now,ratio,mp,tier,zone:stats.zone,state:stats.state,gov:g?`${g.tier} ${g.reason}`:'',cost:costN?costSum/costN:0,sending:!!on,vs:typeof vsyncStatus==='function'?vsyncStatus():'',f60:typeof fps60Status==='function'?fps60Status():''});costSum=0;costN=0;}
  }
  if(readout){costSum+=performance.now()-t0;costN++;}
 }catch{/* never into the game loop */}
}
/**
 * Where the player is (components/Town.tsx, every frame beside islandFrame(); a counter per frame, real work every WHERE_EVERY frames).
 * `act`: Town's base activity (walk / ride / fly / swim / lesson / quiz / watch); `match`: in a live match.
 */
export function fieldWhere(x:number,z:number,act:string,match:boolean,lookup:(x:number,z:number)=>string){
 try{
  if(!stats)return;
  if(whereAt>=0&&++whereAt<WHERE_EVERY)return;whereAt=0;
  const moved=Number.isFinite(lx)&&Math.hypot(x-lx,z-lz)>.5;lx=x;lz=z;
  const s:MoveState=match?'match':act==='fly'?'flying':act==='ride'?'riding':act==='swim'?'swimming':act==='lesson'||act==='quiz'||act==='watch'?'watching':moved?'walking':'standing';
  const room=typeof location!=='undefined'?roomZone(location.pathname):null;
  const zn:Zone=room??(s==='flying'?'flying':zoneOfPlace(lookup(x,z)));
  stats.setWhere(zn,s);
 }catch{/* never into the game loop */}
}
/** Tests: forget the page instance. */
export function _resetFieldForTest(){stats=null;on=null;readout=null;baseDims=null;lastTick=-1;whereAt=-1;lx=lz=NaN;}
export const _fieldState=()=>({on,stats,ratio,curTier});
export {DEVICES,FRAME_BUCKETS};

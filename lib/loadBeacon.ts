/**
 * Load-progress beacon (Nov 30 2026, diagnostic). iOS kills the page on a 4 GB iPhone while the island loads and we have no device
 * logs, so every stage of the load writes ONE small JSON to localStorage (synchronous: it survives the kill). The last entry names
 * the stage that was running when the page died; the title shows it (components/landing/LoadBeaconPanel.tsx).
 *
 * Record: {b: build id, t0: ms timestamp of the load start, steps: [[name, ms since t0], ...]} in call order. A record starts at the
 * first START step of a page (the Play tap, the warm build, Town's mount, the return warm); steps before that in a page are ignored,
 * so the title can still read the previous page's record. Recording stops after the 30 s alive mark. Never throws.
 */
import {noteMilestone} from './loadProgress';
export const BEACON_KEY='fi2-load-beacon-v1',BEACON_CAP=1200,BEACON_HEAD=300,BEACON_NAME_MAX=32,BEACON_SHOW=24;
/** Lines kept in the title's readout whatever the tail shows. */
export const PINNED:readonly string[]=['pb:','settle:','gcnudge:','lean:','sharp:','fl:','tex:choose','tex:ready','tex:fallback','tex:fail','warm:','gov:','px:'];/* tex-load (lib/town/islandTextures.ts) *//* fastload-2: fl:fast / fl:all / fl:title-arm always shown */
export const BEACON_STARTS:readonly string[]=['play','warm:start','town:effect','return-warm:start'];
export type BeaconRecord={b:string;t0:number;n:number;steps:[string,number][]};
type Store={getItem(k:string):string|null;setItem(k:string,v:string):void};
const BUILD=(typeof process!=='undefined'&&process.env.NEXT_PUBLIC_BUILD_ID)||'';
let rec:BeaconRecord|null=null,done=false,aliveSet=false,aliveThirty=false,plusStarted=false,plusDone=false;
function local():Store|null{try{return typeof localStorage!=='undefined'?localStorage:null;}catch{return null;}}
/** Test hook: forget this page's record. */
export function beaconResetForTest(){rec=null;done=false;aliveSet=false;aliveThirty=false;plusStarted=false;plusDone=false;}
/** `alive+<s>` every 2 s for 30 s after `game:interactive` (pb-settle phone test: one cheap line, nothing per frame). Once per page. */
export function startAlivePlus(){
 if(plusStarted||typeof setTimeout==='undefined')return;plusStarted=true;
 for(let s=2;s<=60;s+=2)setTimeout(()=>beacon(`alive+${s}`),s*1000);
}
/** Records `step` (≤ 32 chars) at the start of a load stage. */
export function beacon(step:string,now=Date.now(),s:Store|null=local(),build=BUILD){
 try{
  noteMilestone(String(step));// fl_fill: the Play water's progress follows these steps (lib/loadProgress.ts)
  const late=/^(warm|gov|px|nb|vs|lw|ess|wp|cj|wt|fps60|cw|sp|bp|dl|tabpx|rs):|^tp:|^rt:resize |^game:(cap|fallback) |^area:travel /.test(String(step));/* PLAY-SNAGS3 Dec 7 2026: a map trip comes minutes in (the station trip's area:travel / tp: lines were dropped after the 30 s marks, and cut at 32 chars: `miss<n>` lost its n past 999 ms) *//* Dec 5 2026 (a real iPhone 13 Pro Max): fps60:on / off / sw / demo come minutes in; cw: wave lines at a late game-chunk:done (chunkwave ON by default since Dec 5 2026: cw: lines appear in default runs; fps60 only with its switch) *//* rc-lag3: lag_noblock's nb:skip / nb:wait / nb:block lines (each capped by noBlockPrograms.ts: skip pairs every >= 5 s, blocks capped) come minutes in (night fall, rides): keep them after the 30 s marks *//* rc-lag2 FINAL: game:cap (the 7th in-page open) / game:fallback come minutes in, after the 30 s marks: once per page each *//* rc-lag1: px:cap / px:fast come at the step-up (20 s+ of calm play), after the 30 s marks */// smooth-15: the warm queue's and the governor's lines come after the 30 s marks (each capped by its writer)
  if(done&&!late)return;const name=String(step).slice(0,/^tp:|^area:travel |^(pb|sharp|fl|warm|wt|ess|sp|bp|dl|tabpx|rs|po):|^nb:block /.test(String(step))?72:BEACON_NAME_MAX);/* rc-23: rs: too (`rs:31 1027 2.5 17 17 c17 u262144` is exactly 32 chars: the roomtex ` j10` was cut off, so the strips looked inactive) *//* arrive (Dec 5): sp: / bp: lines (DARK switches) also come late, 72 chars *//* roomslice (Dec 6, DARK): rs: (the room's sliced GPU warm) comes whenever the Arcade room is prepared *//* round 2: nb:block carries the material + object names, ess:left the pending names */// pb: lines carry a reason + a trimmed error
  if(!rec){if(!BEACON_STARTS.includes(name))return;rec={b:build,t0:now,n:0,steps:[]};}rec.n++;
  rec.steps.push([name,Math.max(0,Math.round(now-rec.t0))]);
  if(rec.steps.length>BEACON_CAP)rec.steps.splice(BEACON_HEAD,rec.steps.length-BEACON_CAP);// keep the start and the latest tail
  if(name==='alive:30s')aliveThirty=true;if(name==='alive+30')plusDone=true;if(aliveThirty&&(plusDone||!plusStarted))done=true;// both 30 s marks (alive+<s>: after game:interactive)
  s?.setItem(BEACON_KEY,JSON.stringify(rec));
  if(name==='town:frame0-end'&&!aliveSet&&typeof setTimeout!=='undefined'){aliveSet=true;for(const n of [5,15,30])setTimeout(()=>beacon(`alive:${n}s`),n*1000);}
 }catch{/* storage full / blocked: the beacon is best effort */}
}
/** The stored record (the previous page's when nothing has started in this one), or null. */
export function readBeacon(s:Store|null=local()):BeaconRecord|null{
 try{const v=s?.getItem(BEACON_KEY);if(!v)return null;const r=JSON.parse(v) as BeaconRecord;return r&&Array.isArray(r.steps)?r:null;}catch{return null;}
}
/** Plain text for the title panel / console: build, count, then the last BEACON_SHOW steps with seconds in two columns (older left,
 *  newer right; the last line of the right column is the last step). */
export function beaconText(r:BeaconRecord|null):string{
 if(!r)return 'load beacon: none';
 const fmt=([n,ms]:[string,number])=>`${(ms/1000).toFixed(2).padStart(6)}s ${n}`;
 // pinned (Nov 30, prebuilt phone tests): the record's first 6 lines and EVERY pb: line, so one photo shows why a phone fell back
 const tail=r.steps.slice(-BEACON_SHOW),inTail=new Set(tail),pinned=r.steps.filter((s,i)=>!inTail.has(s)&&(i<6||PINNED.some(p=>s[0].startsWith(p))));
 const last=tail.map(fmt);
 const half=Math.ceil(last.length/2),left=last.slice(0,last.length-half),right=last.slice(last.length-half),wl=Math.max(0,...left.map(l=>l.length));
 const rows=right.map((rt,i)=>left[i-(right.length-left.length)]!==undefined?`${left[i-(right.length-left.length)].padEnd(wl)} | ${rt}`:`${''.padEnd(wl)} | ${rt}`);
 return [`load beacon ${r.b||'(no build id)'} · ${new Date(r.t0).toISOString().slice(5,19)} · ${r.n??r.steps.length} steps`,...pinned.map(fmt),...(pinned.length?['  ⋯']:[]),...rows].join('\n');
}

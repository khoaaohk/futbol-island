/**
 * The sand castle game's counters (Dec 22 2026): per place, how often the building view opens, the active foreground time in it, a
 * length band, waves sent and pieces built. Ids: countIds.ts SAND_COUNT_IDS; shown in /admin by app/admin/SandSection.tsx (built by
 * sandReport.ts). Loaded with the game's island side only, never with the first page.
 *
 * Every call is a tracker count() that rides the next beat: no request, timer, storage or per-frame work. The time is the tracker's
 * own active time (tracker.ts timeActive): a hidden tab, or more than ACTIVITY_IDLE_MS without a touch, is not counted, and the
 * same time stays in total play time and the island place minutes as before. It is counted at every beat, so a phone that kills
 * the hidden tab loses only the visit's length band. A visit ends at Done (the view starts to leave) or when the page closes.
 *
 * Privacy (a children's site): fixed ids and totals only. Never what was built, where in the sand, an order or a time of day.
 */
import {count,onPageHide,timeActive} from './tracker';
import {SAND_LEN_BANDS,SAND_PLACES,sandId,type SandPlace} from './countIds';

type View={phase:string;charging:boolean;rest:number};
/** What this needs of lib/sand/sandRoom.ts. */
export type SandCounted={spotId:string;readonly view:View;subscribe(f:()=>void):()=>void;onBuilt(f:(what:string)=>void):()=>void};
/** onBuilt also reports these; they build nothing. */
const NOT_BUILT=['smooth','move','undo','reset'];
export const sandLenBand=(s:number)=>(SAND_LEN_BANDS.find(b=>s<b[2])??SAND_LEN_BANDS[SAND_LEN_BANDS.length-1])[0];
const noop=()=>{};

/** Count one visit to the building view, from now until Done, the returned function (safe to call twice) or the page closing. */
export function watchSand(room:SandCounted):()=>void{
 const place=room.spotId.replace(/-/g,'_') as SandPlace;if(!SAND_PLACES.includes(place))return noop;
 const add=(e:string,n=1)=>count(sandId(place,e),n);
 let ms=0,booked=0,banded=false,open=true,charging=room.view.charging;
 count('sc:open');add('open');
 const clock=timeActive(d=>{ms+=d;const s=Math.floor(ms/1000),n=s-booked;if(n<=0)return;booked=s;add('min',Math.floor(n/60));add('sec10',Math.floor(n%60/10));add('sec1',n%10);});
 const band=()=>{if(!banded){banded=true;add(sandLenBand(booked));}};
 // a page kept by the browser (back / forward) may go on: its time still counts, its length only once
 const offHide=onPageHide(()=>{clock.settle();band();});
 const offBuilt=room.onBuilt(w=>{if(!NOT_BUILT.includes(w))add('build');});
 const offView=room.subscribe(()=>{const v=room.view;if(charging&&!v.charging&&v.rest>0)add('wave');charging=v.charging;if(v.phase==='out')end();});
 function end(){if(!open)return;open=false;clock.stop();band();offHide();offBuilt();offView();}
 return end;
}

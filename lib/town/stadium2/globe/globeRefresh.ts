// GLOBE-1 (Dec 18 2026, owner: "make sure the numbers for the globe are updated with every visit"): WHEN the globe asks /api/globe.
// Pure + timer-injected so Node can pin it (tests/stadium2-globe-live.cjs). Lives in the lazy globe chunk (globe.ts): +0 first-load bytes.
// The rule: ONE ask when the globe becomes relevant (it mounts near the stadium; a remount within minGapMs reuses the last answer), then,
// ONLY while a kiosk's numbers panel is open, at most one ask every openEveryMs. Panel closed / globe gone = no timer, no ask (AGENTS.md:
// no background polling). The endpoint is CDN-cached ~30 s, so a refresh costs one edge hit, not a database read.
import type {GlobeSnapshot} from './globeData';

export const GLOBE_REFRESH={minGapMs:60_000,openEveryMs:60_000} as const;
/** May an ask go out now? `last` = when the last ask went out (performance.now() clock; -Infinity / a big negative = never). */
export const globeFetchDue=(now:number,last:number)=>now-last>=GLOBE_REFRESH.minGapMs;
/** Same numbers (totals + places): a refresh that changes nothing must not repaint the atlas or rebuild the points. */
export const sameGlobeNumbers=(a:GlobeSnapshot|null,b:GlobeSnapshot|null)=>!!a&&!!b&&JSON.stringify(a.totals)===JSON.stringify(b.totals)&&JSON.stringify(a.places)===JSON.stringify(b.places);

/** The open-panel refresher: open() asks at once if due and arms ONE timer; each tick asks if due (else waits the rest) and re-arms;
 *  close() clears it. open() while armed does nothing (the panel store emits on data too). */
export function globeRefresher(o:{ask:()=>void;now:()=>number;last:()=>number;set:(f:()=>void,ms:number)=>unknown;clear:(h:unknown)=>void}){
 let h:unknown=null;
 const arm=(ms:number)=>{h=o.set(tick,Math.max(1_000,ms));};
 function tick(){h=null;const gap=o.now()-o.last();if(gap>=GLOBE_REFRESH.minGapMs){o.ask();arm(GLOBE_REFRESH.openEveryMs);}else arm(GLOBE_REFRESH.minGapMs-gap);}
 return {
  open(){if(h!=null)return;const gap=o.now()-o.last();if(gap>=GLOBE_REFRESH.minGapMs){o.ask();arm(GLOBE_REFRESH.openEveryMs);}else arm(GLOBE_REFRESH.minGapMs-gap);},
  close(){if(h!=null){o.clear(h);h=null;}},
  get armed(){return h!=null;},
 };
}

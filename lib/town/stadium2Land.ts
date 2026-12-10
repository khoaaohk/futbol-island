/**
 * Stadium 2's LAND: the west extension (Dec 10 2026, owner: "make the island bigger westward to accommodate this"). The shared
 * layout contract for stadium-land / stadium-S1 / stadium-S2: _recovery-nov20/stadium/LAYOUT-CONTRACT.md; every number below is
 * pinned by tests/stadium2-contract.cjs (import from here, never retype).
 *
 * DARK behind `lag_stadium2` (LAG_DEFAULT_OFF in lib/lagSwitches.ts). This module has NO imports (trainTrack.ts and shoreline.ts read
 * it at module load and must stay standalone): stadium2On(q) gives the same answer as lagOn('stadium2', q) (ON only with
 * `lag_stadium2=1` and no `lag=0`; tests/stadium2-contract.cjs checks they agree). Read once per page: the island's coast, the rail
 * and the terrace are module-level tables, so the switch cannot change after the first read.
 *
 * Convention (the island's): metres, +x east, -x WEST, +z SOUTH, y up; sea y -0.43, natural ground 0, the west terrace y 4.2.
 */
let first:boolean|undefined;
let forced:boolean|undefined;
function readOn(q:string):boolean{try{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&p.get('lag_stadium2')==='1';}catch{return false;}}
/** True when the west extension (and stadium 2) is on. `q`: test a given query string instead of the page's. */
export function stadium2On(q?:string):boolean{
 if(q!==undefined)return readOn(q);
 if(forced!==undefined)return forced;
 if(first!==undefined)return first;
 let s='';try{s=typeof window!=='undefined'&&window.location&&typeof window.location.search==='string'?window.location.search:'';}catch{s='';}
 const v=readOn(s);if(typeof window!=='undefined')first=v;return v;
}
/** Node tools only (the bake / headless gates): force the answer before any island module loads. */
export function forceStadium2(on:boolean|undefined){forced=on;}

/** The stadium's ALLOWED AREA: bowl + ring walk + growth (rounded rectangle; y 4.2 terrace). */
export const S2_ALLOWED={x:-287.5,z:-53.5,w:195,d:233,r:40} as const;
/** The stadium centre and today's planned bowl (165 x 205). Growth margin: (S2_ALLOWED.w - w) / 2 = 15 m a side in x, 14 m in z. */
export const S2_STADIUM={x:-287.5,z:-53.5,bowlW:165,bowlL:205} as const;
/** The forecourt / fan plaza on the bowl's east side (y 4.2). Stores: north band z -103.5..-73.5, south band z -33.5..-3.5. */
export const S2_FORECOURT={minX:-190,maxX:-130,minZ:-103.5,maxZ:-3.5} as const;
/** The map / travel arrival: on the forecourt, facing the main gate (west). */
export const S2_ARRIVAL={x:-160,z:-53.5,yaw:-Math.PI/2} as const;
/** The west terrace with the switch on (y 4.2; east and south edges = today's WEST_TERRACE). */
export const S2_TERRACE={x:-257.5,z:-56,w:259,d:238.5,r:45} as const;
/** The coast: these anchors REPLACE today's [-262,126] [-322,50] [-330,-80] [-300,-190] (shoreline.ts, between [-155,150] and [-190,-222]). */
export const S2_COAST_WEST:readonly (readonly [number,number])[]=[[-265,158],[-345,160],[-402,135],[-420,60],[-420,-110],[-412,-188],[-370,-225],[-290,-228]];
/** The Island Line's west side: these waypoints REPLACE today's [-258,-193] .. [-255,108] (trainTrack.ts, between [-200,-203] and [-205,126]). */
export const S2_RAIL_WEST:readonly (readonly [number,number])[]=[[-270,-206],[-335,-205],[-378,-192],[-400,-160],[-404,-110],[-403,-50],[-402,20],[-396,75],[-372,115],[-325,138],[-265,140]];
/** West station on the new straight (platform east, toward the stadium); `toward` is the side its platform faces. */
export const S2_WEST_STATION={x:-401.5,z:-53.5,towardX:-370,towardZ:-53.5} as const;
/** West station's building + platform + stair landing, pinned to natural ground (cf. westElevation WEST_STATION_PIN). */
export const S2_STATION_PIN={x:-396.5,z:-53.5,w:13,d:36} as const;
/** The station stair's z (off the terrace's west edge, today's +11.5 m offset from the station). */
export const S2_STAIR_Z=-42;
/** Footpath crossings that move with the line (id -> the path point the crossing centres on). */
export const S2_CROSSINGS:Readonly<Record<string,readonly [number,number]>>={'west-beach':[-403,-95],'park-west-trail':[-402,5],'park-south-west-trail':[-300,140]};
/** The chunk region 'west' (world.ts region hiding) reaches this far west with the switch on. */
export const S2_WEST_REGION_MIN_X=-500;
/** Sea-side moves (old -> new). */
export const S2_SEA={
 westCove:{x:-418,z:24,buoy:{x:-445,z:24}},northPoint:{x:-398,z:-196,buoy:{x:-420,z:-208}},
 seaArea:{x:-470,z:-30,radius:150},whale:[-466,-62] as const,raySting:[-446,-150] as const,
 beachScatter:[-428,-78,-414,10] as const,
} as const;
/** Inside the stadium's allowed area (+ margin m)? */
export function inS2Allowed(x:number,z:number,margin=0){const A=S2_ALLOWED,qx=Math.abs(x-A.x)-(A.w/2-A.r),qz=Math.abs(z-A.z)-(A.d/2-A.r);return Math.hypot(Math.max(qx,0),Math.max(qz,0))+Math.min(Math.max(qx,qz),0)-A.r<=margin;}

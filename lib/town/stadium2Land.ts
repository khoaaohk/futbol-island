/**
 * Stadium 2's LAND: the west extension (Dec 10 2026, owner: "make the island bigger westward to accommodate this"). The shared
 * layout contract for stadium-land / stadium-S1 / stadium-S2: _recovery-nov20/stadium/LAYOUT-CONTRACT.md; every number below is
 * pinned by tests/stadium2-contract.cjs (import from here, never retype).
 *
 * DARK behind `lag_stadium2` (LAG_DEFAULT_OFF in lib/lagSwitches.ts). NO imports, and NOT first-frame code: this module is a lazy
 * chunk (components/root/gameLoader.ts loads it before the game chunk only with the switch on; ./stadium2Gate.ts s2Land() hands it to
 * shoreline.ts / trainTrack.ts / westElevation.ts ...). Stadium code (S1 / S2) imports it from its own lazy chunks only.
 *
 * Convention (the island's): metres, +x east, -x WEST, +z SOUTH, y up; sea y -0.43, natural ground 0, the west terrace y 4.2.
 */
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
/** The WEST GATE (owner, Dec 10 2026: "yes add the west gate"): the sixth way in (Gates A-D at the corners, the Main Entrance east, this
 *  one), free to walk through, centred on the bowl's west face, y 4.2 (terrace). stadium-S1 builds the gate; stadium-land owns the ground. */
export const S2_WEST_GATE={x:-370,z:-53.5,y:4.2,halfWidth:5} as const;
/** The walk from West station to the West Gate (world x, z; half width m): platform (east of the line, y 0.55) -> the stair's foot
 *  (-392,-42, y ~0) -> its top (-383,-42, y 4.2) -> along the terrace -> the gate. It never crosses the line (the platform is on the
 *  line's east side). The strip (half each side of the line) stays free of props, colliders and trees. */
export const S2_GATE_WALK={path:[[-396,-42],[-392,-42],[-383,-42],[-376,-42],[-370,-53.5]] as readonly (readonly [number,number])[],half:2.25/* a park trail's 4.5 m (TRAIL_WIDTH): the stair-top bollards flank it 5.4 m apart, as at today's station */} as const;
/** Footpath crossings that move with the line (id -> the path point the crossing centres on). */
export const S2_CROSSINGS:Readonly<Record<string,readonly [number,number]>>={'west-beach':[-403,-95],'park-west-trail':[-402,5],'park-south-west-trail':[-300,140]};
/** The chunk region 'west' (world.ts region hiding) reaches this far west with the switch on. */
export const S2_WEST_REGION_MIN_X=-500;
/** Sea-side moves (old -> new). */
export const S2_SEA={
 westCove:{x:-418,z:24,buoy:{x:-445,z:24}},northPoint:{x:-402.7,z:-199.4,buoy:{x:-423.1,z:-213.9}},
 sunsetShoals:{x:-375.6,z:147.7,buoy:{x:-384.5,z:171.1}}/* was inland: the south-west coast moved ~60 m out */,stadiumRocks:{x:-217,z:-217.9,buoy:{x:-215.6,z:-242.6}}/* the north coast's curve shifted: the cast stood 8.8 m inland */,
 seaArea:{x:-470,z:-30,radius:150},whale:[-466,-62] as const,raySting:[-446,-150] as const,rayEagle:[-230,185] as const/* the south coast moved ~31 m south at x -230 */,
 beachScatter:[-424.5,-78,-410.5,10] as const,
} as const;
/** Inside the stadium's allowed area (+ margin m)? */
export function inS2Allowed(x:number,z:number,margin=0){const A=S2_ALLOWED,qx=Math.abs(x-A.x)-(A.w/2-A.r),qz=Math.abs(z-A.z)-(A.d/2-A.r);return Math.hypot(Math.max(qx,0),Math.max(qz,0))+Math.min(Math.max(qx,qz),0)-A.r<=margin;}

/** stadium-land-b (bake safety): lives in this LAZY chunk (first-frame JS): gameLoader imports it with the switch on, asks this gate and
 *  hands the numbers over only when it says on. Same answer as stadium2Gate stadium2On(q) (import-free copy). */
const stadium2OnQ=(s:string)=>{try{const p=new URLSearchParams(s);return p.get('lag')!=='0'&&p.get('lag_stadium2')==='1';}catch{return false;}};
/** Decides once per page, BEFORE the island's modules evaluate: true = hand the west numbers over; false = ignore the switch (sets
 *  S2_OFF_KEY and returns the reason for one beacon line). `prebuilt=0` (explicit device build: dev / headless tests) skips the check. */
export async function stadium2BakeGate(fetchFn:(u:string)=>Promise<{ok:boolean;json:()=>Promise<unknown>}>,look='comic',q?:string):Promise<{on:boolean;why:string}>{
 let s=q;if(s===undefined){try{s=typeof window!=='undefined'&&window.location?window.location.search:'';}catch{s='';}}
 if(!stadium2OnQ(s))return {on:false,why:'switch off'};
 let p:URLSearchParams;try{p=new URLSearchParams(s);}catch{p=new URLSearchParams('');}
 if(p.get('prebuilt')==='0')return {on:true,why:'prebuilt=0'};
 let why='no bake';
 try{const r=await fetchFn('/island/current-s2.json');if(r.ok){const j=await r.json() as Record<string,unknown>|null;if(j&&typeof j[look]==='string')return {on:true,why:'bake '+String(j[look]).slice(0,16)};why='no '+look+' bake';}else why='no pointer';}catch{why='fetch failed';}
 (globalThis as {__fiStadium2Off?:boolean}).__fiStadium2Off=true;return {on:false,why};
}

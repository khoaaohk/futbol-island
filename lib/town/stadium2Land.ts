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
/** stadium-shuttle (Dec 11 2026, stage 1): the Stadium Shuttle's line (pure data, no imports) rides in this chunk: island modules read it
 *  through the handed-over global like every other switch-on number (westParkLayout's footpath trails, the map, travel). */
export {S2_NORTH_STATION_ARGS,S2_NORTH_SUB,S2_HALTS,S2_LAP,S2_TRAINS,S2_NORTH_NPC,S2_RAIL_LINKS,s2RailStations,s2NorthNpc,s2Halt,s2Links,s2HaltSign,S2_LINE_TEXT,S2_STATION_XZ,s2RiderOurs} from './stadium2/railStops';/* rail-stops (Dec 12 2026) */
export {SHUTTLE_NAME,SHUTTLE_FOOT_N,SHUTTLE_FOOT_S,SHUTTLE_FOOT_BEACH,SHUTTLE_POND_SPUR,SHUTTLE_ARRIVAL,SHUTTLE_MAP} from './stadium2/shuttleFirst';/* stadium-fix7: only the numbers the island reads before the lazy chunk (was export * of the whole line: first-load JS) */
export {GROUND_PLACES} from './groundPlaces.s2.data';/* CONTACT-1: how far the ground is drawn under the walk height at the 60 biggest places (groundDrop.ts) */
export {s2SegDist} from './segDistanceTree';/* X3-load N3: the switch-on segDistance (westParkLayout hands over to it; lazy land chunk, not first-load) */
export {s2Balls} from './stadium2/huntBalls';/* release-ballhunt: the 13 stadium hunt balls' new spots (stadiumBalls.ts maps through it) */
export {s2RoadExt} from './stadium2/roadLinkTraffic';/* round5-traffic: the AI cars' lanes over the stadium road (lib/graphics/streetTraffic.ts reads it through __fiStadium2Land) */
/** stadium-merge2 (Dec 11 2026, first-load JS): the RUNTIME slots of the switch-on world, on this module's (handed-over) object so every
 *  reader reaches them through the one global `__fiStadium2Land` (also across the Node tools' per-module contexts, which share this
 *  object): mod = the bowl's lazy chunk (stadium2/mount.ts), hub = the mounted bowl's bridges (view, warm steps), flight = its solids +
 *  roof ceiling. Written by s2Enter / lib/town/stadium2Lazy.ts setters; read inline by world.ts, Town.tsx, stadiumFlight.ts, stadiumSit.ts,
 *  prebuiltIsland.ts. Empty with the switch off (the object is never handed over). */
export type S2Runtime={mod?:typeof import('./stadium2/mount')|null;/** the bowl chunk's download (world.ts starts it) */wait?:Promise<unknown>|null;hub?:{view:()=>'away'|'outside'|'inside'|'air';prepAsk:(why:string)=>void;
 prepTick:(r:unknown,c:unknown,s:unknown,px:number,pz:number,beacon?:(s:string)=>void)=>void}|null;
 flight?:{solids:()=>unknown[];ceiling:(x:number,z:number,was:number)=>number;/** stadium-shape3: on foot inside the bowl (no flying) */noFly?:(x:number,z:number,y:number)=>boolean;/** stadium-fix9: the ceiling test (true = built structure over (x, feet y, z)) */ceilingAt?:(x:number,y:number,z:number)=>boolean;/** stadium-shape3: a landing asked over the bowl goes to this rim point */landAt?:(x:number,z:number,ok?:(x:number,z:number)=>boolean)=>{x:number;z:number}|null;/** stadium-fix7: a landing from the sky allowed here? null = not over the bowl */skyOk?:(x:number,z:number)=>boolean|null}|null;
 /** stadium-interior: the bowl's own camera inside (stadium2/interiorView.ts): Town's walk input + camera hooks. */
 cam?:Pick<ReturnType<typeof import('./stadium2/interiorView').installInteriorView>,'apply'|'steer'>|null;
 /** stadium-fix2: Town's store hook. The shops (mount.ts s2Stores) are made on the first HUD update after the bowl's chunk is in, so a
  *  Town that starts before the chunk lands still gets them (Town used to ask `mod?.s2Stores` once at start: null = no shops for the page). */
 /** stadium-stands: the walkable stands (stadium2/standsWalk.ts: floor, move check, sky landing) for rooftopTravel.ts, and the seat table
  *  (stadium2/standsSeats.ts: every seat of both decks, the corners and the rooftop benches) for stadiumSeats.ts nearestSeat / seatView */
 /** stadium-ball: the player's ball at the bowl (stadium2/ballSurface.ts s2BallEnv): Town hands its ball environment over once a frame. */
 ball?:typeof import('./stadium2/ballSurface').s2BallEnv|null;
 /** the roof over the inner stairs has its floor (roofPlanes.ts STAIR_CAPS): flight.ts takes landings there */caps?:boolean;
 walk?:{f:(x:number,z:number,from?:number)=>number;c:(fx:number,fz:number,p:{x:number;z:number},v:{x:number;z:number},h:number,mode:string,surface:(x:number,z:number,from?:number)=>number)=>void;land:(x:number,z:number,from?:number)=>boolean|null;cost:()=>number}|null;
 seats?:{near:(x:number,z:number,height:number,occupied?:ReadonlySet<string>,reach?:number)=>import('./stadiumSeats').Seat|null;view:(seat:import('./stadiumSeats').Seat,raised:boolean)=>{x:number;y:number;z:number;lx:number;ly:number;lz:number}|null}|null;
 /** stadium-fix13: the switch-on map art (stadium2/mapArt.tsx), fetched by s2Enter; read by IslandMapComic / TrainMapMarks. */
 map?:typeof import('./stadium2/mapArt')|null;
 st?:(o:Parameters<typeof import('./stadium2/mount').s2Stores>[0])=>{update:(a:import('./stadium2/storeFronts').StoreFrontsUpdate)=>{key:string;distance:number}|null;dispose:()=>void}};
export const S2RT:S2Runtime={st(o){let h:ReturnType<typeof import('./stadium2/mount').s2Stores>|null=null,gone=false;
 return {update:a=>{if(!h&&!gone&&S2RT.mod&&(a.x<-60||(globalThis as {__fiWhole?:boolean}).__fiWhole===true))h=S2RT.mod.s2Stores(o);/* REL-10: the strong tier mounts the globe from load (globeView.ts globeFull) *//* the fronts + HUD chunks (~45 KB JS + css) load on the way west, not at the square (x ~100) */return h?h.update(a):null;},dispose(){gone=true;h?.dispose();h=null;}};}};
export const S2_ALLOWED={x:-287.5,z:-53.5,w:195,d:233,r:40} as const;
/** The stadium centre and today's planned bowl (165 x 205). Growth margin: (S2_ALLOWED.w - w) / 2 = 15 m a side in x, 14 m in z. */
export const S2_STADIUM={x:-287.5,z:-53.5,bowlW:165,bowlL:205} as const;
/** The forecourt / fan plaza on the bowl's east side (y 4.2). stadium-shape (Dec 11 2026): the shops moved into the east facade's store
 *  bays (stadium2/layout.ts s2Stores: z -100.5..-74.5 Club Shop, z -32.5..-6.5 Matchday Store); the old store bands are free forecourt. */
export const S2_FORECOURT={minX:-190,maxX:-130,minZ:-103.5,maxZ:-3.5} as const;
/** The map / travel arrival (every route: Town go('stadium') via westParkLayout STADIUM_ARRIVAL, the resume spot, the bowl eject). */
export const S2_ARRIVAL={x:-197.6,z:-38.2,yaw:Math.atan2(-7.4,-15.3)} as const;/* y2-arrival (owner Dec 15 2026: "move the arrival to the main
   entrance"; was round4-Q8's (-184, -95) between the Club Shop and the globe: a phone saw paving + wall). The follow camera never turns
   (walkControl: it looks along -16,-23,-33; +-9.5 deg across on a portrait phone; the walker always sits at the frame's centre), so a spot on
   the facade's own axis (z -53.5) 12-18 m out puts the entrance ~30 deg off the frame's side: the spot stands 17 m back from the Main
   Entrance ON the camera's line through it, facing it (the passage + its chevrons + the canopy up-frame, measured on the build: 19.5 m put
   the canopy under the top HUD, 13 m and nearer fire the gate-keeper's "Talk to" prompt). 2.4 m from S2_ARRIVAL_KEEP (the s2 bake's own
   'map-stadium' arrival point, inside the landscape's 6 m keep-clear ring: same arrival pack set, no baked prop moves); 15.3 m off the
   entrance's axis (passage lead-in |along| < 5.7 m), 19 m from the Matchday Store's walk-up, 2.7 m west of where the STORE floor word was (S2_GROUND_WORDS off). */
/** The old arrival (stadium-fix2 / stadium-merge2): the landscape's 6 m keep-clear ring stays here (landscape.ts s2KeepClear), so moving
 *  the arrival changes no baked tree / lamp / bench (the plaza packs stay byte-identical). */
export const S2_ARRIVAL_KEEP={x:-196.5,z:-36,yaw:Math.atan2(-8.5,-17.5)} as const;/* stadium-fix2: the follow camera never turns (it looks along -16,-23,-33: walkControl.ts), so the
   arrival stands 19.5 m back from the Main Entrance ON that view line (clear of the entrance planters) (facing it): the gate is the first frame's centre-top on a portrait phone
   and desktop. (-134,-53.5) looked north over the plaza and flags (VERIFY-DEC11 #1). The 17-22 m high Drip FC sign cannot be in a portrait
   frame from any walkable spot (frame top 12 deg under the horizon from 23 m up = the sign must be < 26 m from the camera). *//* stadium-merge2 (Dec 11): -160 -> -134 (back along the entrance axis, still on the forecourt paving, x <= -130): the shop fronts sit ~23 deg off the axis instead of ~49 */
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
/** stadium-ground2 (Dec 12 2026; owner at Gate B: "the entrance is not connected. it just goes from grass"): the park trails that serve the
 *  bowl's south-east / north-east corners leave from Gate B's / Gate A's apron (stadium2/perimeterWalk.ts), square to it: the first two
 *  control points are on the gate's outward axis (the trail's start 1.5 m inside the apron's outer edge, so its gravel lies under the walk's
 *  paving and the visible join is the walk's kerb line). Pinned to layout.ts s2Gates() + the apron by tests/stadium2-paths.cjs (the map
 *  module cannot load the bowl's lazy layout). */
export const S2_GATE_TRAILS={
 north:[[-211.2,-148.9],[-200.4,-159.3],[-170,-170],[-152,-200]] as [[number,number],[number,number],[number,number],[number,number]],
 southWest:[[-211.2,41.9],[-201.1,51.6],[-222,92],[-261,119]] as [[number,number],[number,number],[number,number],[number,number]],
} as const;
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
const stadium2OnQ=(s:string)=>{try{const p=new URLSearchParams(s);return p.get('lag')!=='0'&&p.get('lag_stadium2')!=='0';}catch{return false;}};
/** Decides once per page, BEFORE the island's modules evaluate: true = hand the west numbers over; false = ignore the switch (sets
 *  S2_OFF_KEY and returns the reason for one beacon line). `prebuilt=0` (explicit device build: dev / headless tests) skips the check. */
export async function stadium2BakeGate(fetchFn:(u:string)=>Promise<{ok:boolean;json:()=>Promise<unknown>}>,look='comic',q?:string,pbWanted?:()=>boolean):Promise<{on:boolean;why:string}>{
 let s=q;if(s===undefined){try{s=typeof window!=='undefined'&&window.location?window.location.search:'';}catch{s='';}}
 if(!stadium2OnQ(s))return {on:false,why:'switch off'};
 let p:URLSearchParams;try{p=new URLSearchParams(s);}catch{p=new URLSearchParams('');}
 if(p.get('prebuilt')==='0')return {on:true,why:'prebuilt=0'};
 // The loader already chose the device path on these phones. No stadium will be built,
 // so resolve before asking the network. The explicit developer override above still forces it.
 if(pbWanted)try{
  if(!pbWanted()&&typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches){
   (globalThis as {__fiStadium2Off?:boolean}).__fiStadium2Off=true;
   return {on:false,why:'device phone'};
  }
 }catch{/* unknown device or selection, keep the normal bake check */}
 let why='no bake';
 try{const r=await fetchFn('/island/current-s2.json');if(r.ok){const j=await r.json() as Record<string,unknown>|null;if(j&&typeof j[look]==='string')return {on:true,why:'bake '+String(j[look]).slice(0,16)};why='no '+look+' bake';}else why='no pointer';}catch{why='fetch failed';}
 (globalThis as {__fiStadium2Off?:boolean}).__fiStadium2Off=true;return {on:false,why};
}
/** week-W2 O2 (WEEK-AUDIT-DEC14 O7: `/island/current-s2.json` was fetched 3 times a load, no-cache): the switch-on pointer is fetched
 *  ONCE a page and shared: `globalThis.__fiS2Ptr` holds the promise of {ok, j} (j = the parsed JSON, null when unreadable); the bake gate
 *  reads it through `s2PointerFetch` (a fetch-shaped reader: the gate's failure answers are unchanged: !ok = 'no pointer', a throw =
 *  'fetch failed', no look = 'no <look> bake' -> s2:off + the old world), and any other reader (islandPacks resolveIslandBase, the land's
 *  cache tidy) may take it instead of its own fetch. A failed fetch is shared too (the page has decided: s2:off). `false` = own fetches. */
export const S2_PTR_SHARE=true;
type S2Ptr={ok:boolean;j:unknown;bad?:boolean};
/** The shared pointer read (fetches on the first call only; `fetchFn` for tests). */
export function s2Pointer(fetchFn:(u:string,i?:RequestInit)=>Promise<{ok:boolean;json:()=>Promise<unknown>}>=(u,i)=>fetch(u,i)):Promise<S2Ptr>{
 const G=globalThis as {__fiS2Ptr?:Promise<S2Ptr>};
 return G.__fiS2Ptr??=fetchFn('/island/current-s2.json',{cache:'no-cache'}).then(async r=>{if(!r.ok)return {ok:false,j:null};try{return {ok:true,j:await r.json()};}catch{return {ok:true,j:null,bad:true};}});}
/** `fetch`-shaped view of the shared read for stadium2BakeGate (a rejected fetch stays a rejection: 'fetch failed'). */
export const s2PointerFetch=(u:string)=>u==='/island/current-s2.json'?s2Pointer().then(p=>({ok:p.ok,json:async()=>{if(p.bad)throw new Error('pointer');return p.j;}})):fetch(u,{cache:'no-cache'});
/** stadium-merge2 (Dec 11 2026, first-load JS): the page's ONE stadium entry (components/root/gameLoader.ts, before the game chunk).
 *  The title prefetch already found no switch-on bake (S2_OFF_KEY) = ignored; else the bake gate decides; on = the numbers are handed
 *  over (`m` = this module). The bowl's chunk is fetched by world.ts when the game's modules evaluate (from INSIDE the game's chunk graph:
 *  fetched from here, webpack split the island modules it shares into extra first-load files, +1 KB gzip: MERGE2-DEC11.md). One beacon line. */
/** CAM-P0g (owner Dec 16, 200 / 201 / 204 / 206 all on /play?from=resume): s2Enter's answer for this tab ('1' on / '0' off), for the return page. */
export const S2_RETURN_KEY='fi2-s2-on';
export async function s2Enter(m:unknown,beacon:(s:string)=>void,pbWanted?:()=>boolean):Promise<void>{
 const G=globalThis as {__fiStadium2Off?:boolean;__fiStadium2Land?:unknown};
 let line='s2:off no bake';
 if(!G.__fiStadium2Off){const g=await stadium2BakeGate(S2_PTR_SHARE?s2PointerFetch:u=>fetch(u,{cache:'no-cache'}),'comic',undefined,pbWanted);line='s2:'+(g.on?'on ':'off ')+g.why;
  if(g.on)G.__fiStadium2Land=m;if(g.on)import('./stadium2/mapArt').then(a=>{S2RT.map=a;},()=>{/* no map art: the map draws no new bowl */});}
 /* CAM-P0g: the room / resume return page (/island-return: components/root/s2Return.ts) reads this page's decision synchronously */try{sessionStorage.setItem(S2_RETURN_KEY,G.__fiStadium2Land?'1':'0');}catch{/* private mode: the return takes the default world */}
 try{beacon(line.slice(0,32));}catch{/* a note only */}
}
/** stadium-fix13 (first-load JS, were inline ternaries in westParkLayout.ts). stadium-plaza (owner Dec 11: "shift up the plaza so it lines
 *  up with the entrance"): the plaza on the Main Entrance axis, x -140..-74; returns the Stadium Road band (plaza east end -> the street's
 *  west sidewalk x -50.7, 22 m wide, on the axis). */
/** ROUND4-Q5 (owner Dec 13): the square's brick starts on the stadium plaza's large panels' straight east edge, the kerb line x -205 + 145/2
 *  (stadium2/landscape.ts kerbLine / S2_INLAY): was -140, 7.5 m inside the panels' edge (the stepped notch). */
export const S2_SQUARE_WEST=-132.5;
export function s2Plaza(p:{minX:number;maxX:number;minZ:number;maxZ:number}){const z=S2_STADIUM.z;Object.assign(p,{minX:S2_SQUARE_WEST,maxX:-74,minZ:z-22,maxZ:z+22});return {minX:-74,maxX:-50.7,minZ:z-11,maxZ:z+11};}
/** The Stadium Shuttle's corridor (track on x -106, RAIL-STUDY-DEC11.md): no props, trees, lamps or paving features. */
export const S2_SHUTTLE_CORRIDOR={minX:-114,maxX:-92,minZ:-195,maxZ:85} as const;
/** round5 (Q7's open item: the south-west crossing at night was +5 draws, cap +4): the trail tail's level-crossing mouth (S2_TRAIL_TAILS
 *  'south-west' deck, 4.2 m round its centre) is kept clear like the corridor, so stadiumLights.ts (first-load, unchanged) drops the trail
 *  lamp that stood beside the barrier posts; the tail's other new lamp (-282.7, 118.7, by the curve) stays. */
const S2_XING_CLEAR=4;
export const inShuttleCorridor=(x:number,z:number,m=0)=>{const C=S2_SHUTTLE_CORRIDOR;return x>C.minX-m&&x<C.maxX+m&&z>C.minZ-m&&z<C.maxZ+m||Math.hypot(x-S2_TRAIL_TAILS[0].deck[0],z-S2_TRAIL_TAILS[0].deck[1])<S2_XING_CLEAR+m;};
/** stadium-plaza: the flag poles' x, out of the shuttle corridor, inside the shorter plaza. */
export const S2_FLAG_X:readonly number[]=[-128,-120,-88,-80];
type ParkTrail={id:string;curve:readonly (readonly [number,number])[];from:string;to:string};
/** The park trails with the switch on (applied in place, same order as the inline version): the south-west trail from the moved apron's
 *  south edge, the west trail to the new station stair (S2_WEST_TRAIL), the shuttle's footpaths (north-east, south-east, the pond spur;
 *  stadium2/shuttleLine.ts), the apron -> pond-stair walk and the footpath back to the beach (after the pond stair). */
export function s2ParkTrails(t:ParkTrail[],A:{z:number;d:number},L:Omit<typeof import('./stadium2/shuttleFirst'),'S2_SHUTTLE_ON'|'SHUTTLE_LINK_MAP'>/* ROUND4-Q10: the switch rides in SHUTTLE_MAP.on */){const {SHUTTLE_FOOT_N,SHUTTLE_FOOT_S,SHUTTLE_FOOT_BEACH,SHUTTLE_POND_SPUR}=L;const by=(id:string)=>t.find(q=>q.id===id)!,e=A.z+A.d/2-.8/* ROUND4-Q3: under the south landing (landscape.ts S2_SOUTH_LANDING), clear of the plaza joint at z 36.5 (was -2: its ribbon ran under that joint, 14 mm) */;
 /* merge-a (stadium-ground2): 'north' + 'south-west' leave from Gate A's / Gate B's apron (S2_GATE_TRAILS); the west trail is dropped (the
  * West Gate apron, stadium2/perimeterWalk.ts, is that link now; S2_WEST_TRAIL ran under the pitch); the 'pond-stair' walk is not laid
  * (stadium-ground, owner: "remove this path, it looks broken"): its slot takes the apron -> stair walk + the footpath to the beach. */
 by('north').curve=S2_GATE_TRAILS.north;by('south-west').curve=S2_GATE_TRAILS.southWest;by('north-east').curve=SHUTTLE_FOOT_N;by('south-east').curve=SHUTTLE_FOOT_S;
 const p=by('pond'),c=[...p.curve];c[0]=SHUTTLE_POND_SPUR;c[1]=[SHUTTLE_POND_SPUR[0]-5,SHUTTLE_POND_SPUR[1]];p.curve=c;
 t.splice(t.indexOf(by('pond-stair')),1,{id:'pond-stair-top',curve:[[-182,e],[-182,52],[-182,58],[-182,63.5]],from:'ring',to:'stair'},{id:'south-east-beach',curve:S2_SE_BEACH/* ROUND4-Q7 (was SHUTTLE_FOOT_BEACH, kept in the first-load shuttleFirst.ts unchanged: first-load JS at its ceiling) */,from:'trail',to:'beach'});t.splice(t.indexOf(by('west')),1);}
/** stadium-fix13 (first-load JS, were inline ternaries in stadiumSeats.ts): the new LOWER DECK's seat-row numbers (14 rows, 1 m deep;
 *  seat centre .8 from the row front, sitter root .6: stadium-S1b), set by stadiumSeats.ts at load. */
export const S2_SEAT_ROWS:[number,number,number,number]=[14,1,.8,.6];
/** S1b: the new lower deck's runs (stadium2/layout.ts spans 56 / 38) and the West Gate's gap (passage half 5). */
export const s2Stands=<S extends {axis:'x'|'z';id:string}>(old:readonly S[]):S[]=>old.map(s=>{const h=s.axis==='x'?56:38;return {...s,from:-h,to:h,...(s.id==='west'?{gap:[-5,5] as const}:{})};});
/** stadium-S1b / shape: the screen on the south rim (x1.35 for the same size on screen from the pitch; stadium2/parts.ts S2_SCREEN).
 *  night-n4: y 34 (was 30: its foot sat under the rim since stadium-open); the north rim carries its mirror twin (z = -z: stadiumFeed.ts /
 *  stadiumScreen.ts / stadiumWorld.ts build it when STADIUM2). */
export const s2Screen=(B:number)=>({z:83,y:B+35.53,w:27,h:15.19});/* night-merge (+25 %: the screens read small from the far stand): 27 x 15.19 (16:9), frame 28 x 16.19, its foot kept at B+27.43 */
/** stadium-shape4: the end boards next to the corners stop short of the 8 m corner passages (x 15.5 .. 26.8): boards 4..7 (z 54) and 12..15 (z -54). */
export function s2EndBoards(b:{x:number;w:number}[]){for(const [k,x] of [[4,-21.15],[7,21.15],[12,21.15],[15,-21.15]] as const){b[k].x=x;b[k].w=11.3;}}
/** night-n4 (owner Dec 12: bigger lamp banks tilted at the pitch, evenly placed): the EIGHT rim banks (stadium2/layout.ts s2RoofMasts,
 *  pinned by tests/stadium2-pitch.cjs): 4 on the east rim, 4 on the west at z = +-11 / +-33 (night.ts S2N.bank.a), each an 8 x 3 lens grid
 *  = TWO entries here (fieldLighting.ts draws a 4 x 3 grid + one halo point per entry: the bank's lamps double and its halo spreads, no new
 *  material), 2.84 m either side of the bank's centre (x +-69.2), facing straight across the pitch; y = height over the stadium ground
 *  (the rim 26.1 + 5.2), t = tilt down (38 deg). MASTS[0] (fieldLighting's pool reach) = the east bank at z -33. */
export const s2Masts=(C:{x:number;z:number})=>[1,-1].flatMap(sx=>[-33,-11,11,33]/* night-merge: = S2N.bank.a */.flatMap(a=>[-1,1].map(k=>({x:C.x+sx*69.2,z:C.z+a+k*2.84,sx,sz:0,y:31.3,t:.6632}))));
/** stadium-fix13 (first-load JS, was inline in mapLayout.ts specs()): the switch-on travel-map label changes, applied to the default list
 *  in place (same entries, same order as the inline version): West Beach follows the coast ~90.5 m west (on the old bowl's z), the West
 *  station's chip says WEST on the beach side (stadium-fix8), the Stadium Shuttle's stops + the line's name right after the stations
 *  (stadium-shuttle / fix8), the plaza's label east of the shuttle corridor (fix7), Stadium Road named on its band (stadium-plaza). */
type MapSpec={id:string;text:string;style:string;tier:number;fs:number;at:{x:number;z:number};anchor?:{x:number;z:number};first?:readonly [number,number];alts?:readonly (readonly [number,number])[];glyph?:boolean};
export function s2MapSpecs(L:Omit<typeof import('./stadium2/shuttleFirst'),'S2_SHUTTLE_ON'|'SHUTTLE_LINK_MAP'>/* ROUND4-Q10: the switch rides in SHUTTLE_MAP.on */,list:MapSpec[],pins:readonly {id:string;name:string;x:number;z:number;nx:number;nz:number}[],plaza:{maxX:number},road:{minX:number;maxX:number}){
 const by=(id:string)=>list.find(l=>l.id===id),wb=by('west-beach'),pl=by('plaza'),st0=list.findIndex(l=>l.id.startsWith('station-')),pi=list.indexOf(pl!);
 if(wb)wb.at={x:wb.at.x-90.5,z:-30};
 /* round3-finish (RIDES-QA T2e: tapping KICK-ABOUT SANDS on the map travelled nowhere): the North Beach's sand label says the same name as
    the Island Line's Kick-about Sands halt, so the halt got no chip (mapLayout: one label a place) and the name was plain text. With the
    switch on that ONE label is the halt's station chip (a tap target, like LILY POND / NORTH): the beach keeps its name, now as a pill. */
 {const sp=pins.find(s=>s.id==='sands'),k=sp?list.findIndex(l=>l.style==='sand'&&l.text.toUpperCase()===sp.name.toUpperCase()):-1;
  if(sp&&k>=0&&!list.some(l=>l.id==='station-sands'))list[k]={id:'station-sands',text:sp.name.toUpperCase(),style:'station',tier:0,fs:10,at:sp,anchor:sp,first:[sp.nx*15,sp.nz*15],glyph:!!list.find(l=>l.id.startsWith('station-'))?.glyph};}
 const taken=new Set(list.slice(0,st0<0?pi:st0).map(l=>l.text.toUpperCase()));
 const w=pins.find(s=>s.id==='west');let end=pi;
 if(w&&!taken.has('WEST')){const e:MapSpec={id:'station-west',text:'WEST',style:'station',tier:0,fs:10,at:w,anchor:w,first:[-w.nx*20,-w.nz*20],glyph:!!list.find(l=>l.id.startsWith('station-'))?.glyph};
  const k=list.findIndex(l=>l.id==='station-west');if(k>=0)list[k]={...e,glyph:list[k].glyph};else{const after=new Set(pins.slice(pins.indexOf(w)+1).map(s=>'station-'+s.id));let at=st0<0?pi:st0;while(at<pi&&!after.has(list[at].id))at++;list.splice(at,0,e);end++;}}
 const sh:MapSpec[]=[];/* ROUND4-Q10: the bus service off (S2_SHUTTLE_ON): no stop chips, no line name */if(L.SHUTTLE_MAP.on)for(const p of [...L.SHUTTLE_MAP.pins,{id:'line',name:L.SHUTTLE_NAME,x:-82,z:-128}])if(!taken.has(p.name.toUpperCase())&&!list.some(l=>l.text===p.name.toUpperCase())/* rail-stops: an Island Line halt of the same name already has the place's ONE chip (train + shuttle) */)sh.push({id:'shuttle-'+p.id,text:p.id==='stadium'?'STADIUM STATION':p.name.toUpperCase(),style:p.id==='line'?'ink':'station',tier:2,fs:p.id==='line'?9:10,at:p.id==='line'?p:{x:p.x-16,z:p.z},anchor:p.id==='line'?undefined:p,alts:[[0,-10],[0,10],[-10,0],[-20,-8],[-20,8]]});
 list.splice(end,0,...sh);
 if(pl)pl.at={x:plaza.maxX-12,z:pl.at.z};
 const r=by('street-stadium-road');if(r)r.at={x:(road.minX+road.maxX)/2,z:S2_STADIUM.z};
}
/** stadium-merge2 (Dec 11 2026, first-load JS): the switch-on table changes the island's first-frame modules used to carry; each
 *  calls one of these (through the handed-over global) only with the switch on. Pure; they get the default rows handed in. */
type BeachDef=import('./comicBeachDress').BeachDef;type MatchdayDef=import('./comicMatchdayDress').MatchdayDef;
const shiftRow=<R extends readonly unknown[]>(r:R,dx:number,dz=0):R=>{const c=[...r];c[1]=(c[1] as number)+dx;c[2]=(c[2] as number)+dz;return c as unknown as R;};
/** Golden Goal Beach moves with the West Beach coast (~90.5 m west), whole: rows, lamps, scatter, edge, clear band. */
export function s2Beach(b:BeachDef):BeachDef{const dx=S2_SEA.beachScatter[0]-b.scatter!.box[0];
 return {...b,clear:b.clear&&((x:number,z:number)=>b.clear!(x-dx,z)),rows:b.rows.map(r=>shiftRow(r,dx)),lamps:b.lamps?.map(l=>shiftRow(l,dx)),
  scatter:b.scatter&&{...b.scatter,box:[b.scatter.box[0]+dx,b.scatter.box[1],b.scatter.box[2]+dx,b.scatter.box[3]]},
  edge:b.edge&&{...b.edge,line:b.edge.line.map(([x,z])=>[x+dx,z] as [number,number]),skip:b.edge.skip&&((x:number,z:number)=>b.edge!.skip!(x-dx,z))}};}
/** stadium-S1b (owner ruling Dec 10): the old gate's dress and the west steps / wall rows are RETIRED: every row west of x -124 (the
 *  plaza's east arrival end, x >= -124, stays); the stair-top set moves with the stair (it then lies west of -124 too: retired). */
export const MATCHDAY_S2_WEST_X=-124;
/** stadium-plaza (Dec 11 2026, owner: "shift up the plaza so it lines up with the entrance"): the plaza (westParkLayout STADIUM_PLAZA) moved
 *  from the old bowl's axis z -30 to the Main Entrance's z -53.5 (S2_PLAZA_DZ). Its ramp dress moves with it, minus every piece in the
 *  Stadium Shuttle corridor x -114..-92 (RAIL-STUDY-DEC11: track on x -106); the street end is re-laid in the 22 m Stadium Road band
 *  (x -74..-50.7, z -64.5..-42.5: Old Town's Makers House stands at z -79.5..-66.5 beside it). */
export const S2_PLAZA_DZ=S2_STADIUM.z+30;
const inCorridor=(x:number)=>x>-114.5&&x<-91.5;
type MRow=MatchdayDef['rows'][number];
const S2_ARRIVAL_ROWS=((z:number,P:number):readonly MRow[]=>[
 ['arch',-71,z,P/2,16,6.4],['way',-62,z,-P/2,0,3.4],['way',-62,z-3.5,-P/2,2,3.4],['way',-62,z+3.5,-P/2,1,3.4],
 ['flag',-75,z-9.6,0,7.6,0],['flag',-75,z+9.6,0,7.6,1],['flag',-67,z-9.6,0,7,2],['flag',-67,z+9.6,0,7,0],
 ['booth',-60.2,z-8.5,P/2],['welcome',-59.5,z+8.7,P/2],['mast',-56,z-7.7,P/2,0],['mast',-56,z+7.7,P/2,1],['bin',-61.9,z-9.8,0,2,0],
 ['bollard',-53.6,z-9.6],['bollard',-53.6,z-6.6],['bollard',-53.6,z+6.6],['bollard',-53.6,z+9.6],
])(S2_STADIUM.z,Math.PI);
/* ROUND4-Q5: the matchday rows left on the square without a mirror partner (trees (-88,-64.5) / (-120.6,-42.9), flag (-88,-45.1)) are
   KEPT: dropping them changed the global pack (chunks -2:-2 / -2:-1) and shifted 23 other packs (build 1, comics2-8b3b02accc); the
   one-line drop (filter kinds 'tree' / 'flag' here) waits for a release that may change the global pack. */
/* Y4 (owner Dec 15, phone, from a front-row seat: "there is the string of flags on the field"): `keep` dropped the West Steps' ROWS
   (shifted west past MATCHDAY_S2_WEST_X: the old stair head is gone) but passed its `lines` through UNSHIFTED, so its one bunting line
   (-283.7, -15.2 -> -21.8, 3.4 m up) hung on the new pitch by the south penalty arc with no masts. Lines now move with the rows and
   are kept by the same rule (min x >= MATCHDAY_S2_WEST_X); tests/stadium2-no-leftovers.cjs checks nothing old stands in the bowl. */
export function s2Matchday(approach:MatchdayDef,steps:MatchdayDef):readonly MatchdayDef[]{const keep=(d:MatchdayDef):MatchdayDef=>({...d,rows:d.rows.filter(r=>r[1]>=MATCHDAY_S2_WEST_X),lines:(d.lines??[]).filter(l=>Math.min(l[1],l[3])>=MATCHDAY_S2_WEST_X)});
 const shiftLine=<L extends readonly unknown[]>(l:L,dx:number,dz:number):L=>{const c=[...l] as number[];c[1]+=dx;c[3]+=dx;c[2]+=dz;c[4]+=dz;return c as unknown as L;};
 const pz=S2_PLAZA_DZ,a=approach,plaza:MatchdayDef={...a,box:[a.box[0],a.box[1],a.box[2]+pz,a.box[3]+pz],
  rows:[...a.rows.filter(r=>r[1]>=MATCHDAY_S2_WEST_X&&r[1]<-76&&!inCorridor(r[1])).map(r=>shiftRow(r,0,pz)),...S2_ARRIVAL_ROWS],
  lines:(a.lines??[]).filter(l=>Math.min(l[1],l[3])>=MATCHDAY_S2_WEST_X&&!inCorridor(l[1])&&!inCorridor(l[3])).map(l=>{const c=[...l] as number[];c[2]+=pz;c[4]+=pz;return c as unknown as typeof l;})};
 const dx=-98,dz=S2_STAIR_Z+18.5;return [plaza,keep({...steps,box:[steps.box[0]+dx,steps.box[1]+dx,steps.box[2]+dz,steps.box[3]+dz],rows:steps.rows.map(r=>shiftRow(r,dx,dz)),lines:(steps.lines??[]).map(l=>shiftLine(l,dx,dz))})];}
/** Fishing spots on the new coast (by id). */
const S2_IDS:Record<string,object>={'west-cove':S2_SEA.westCove,'north-point':S2_SEA.northPoint,'stadium-rocks':S2_SEA.stadiumRocks,'sunset-shoals':S2_SEA.sunsetShoals};
export function s2Ids<T extends {id:string}>(l:T[]):T[]{return l.map(e=>{const o=S2_IDS[e.id] as {buoy?:object}|undefined;return o?{...e,...o,...(o.buoy?{buoy:{...o.buoy}}:{})}:e;});}
/** West station's two islanders (stationNpcs.ts): stationSpot(west, -6.2, 3.3) and (-9, 3.6) on the new line, written out like North's. Dec 31 2026 (owner: "npc is not sitting on bench
 *  correctly"): they were the old spots moved by S2_WEST_STATION - (-305, -30), but a station stands on the nearest point of its LINE, not on the numbers it was asked for: Kojo sat 1.1 m along
 *  and 1.5 m across from the bench. tests/seats-built.cjs holds them to the bench that is built. */
export const S2_WEST_NPC={stand:{x:-400,z:-59.02,yaw:1.584},bench:{x:-399.74,z:-61.82,yaw:-1.557}} as const;
export function s2Station(stand:Record<string,{x:number;z:number}>,bench:Record<string,{x:number;z:number}>){stand.west={...stand.west,...S2_WEST_NPC.stand};bench.west={...bench.west,...S2_WEST_NPC.bench};}
/** trainTrack.ts station('west', ...) arguments with the switch on: x, z, towardX, towardZ. */
export const S2_WEST_STATION_ARGS=[S2_WEST_STATION.x,S2_WEST_STATION.z,S2_WEST_STATION.towardX,S2_WEST_STATION.towardZ] as const;
/** westParkLayout.ts: the west trail runs from the old ring to the West station stair (not the old beach). */
export const S2_WEST_TRAIL={curve:[[-275,-30],[-310,-30],[-350,S2_STAIR_Z],[-383,S2_STAIR_Z]] as [[number,number],[number,number],[number,number],[number,number]],to:'stair' as const};
/** westParkLayout.ts trailPoints: no trail runs through the new bowl (the old ring walk is gone): each ends at the stadium's wall. */
/** polish2-P3: a gate trail is drawn from this far along its curve (its start lies 1.5 m inside the apron's outer edge; trail half width 2.25:
 *  1.5 + 2.25 - 0.3). */
export const GATE_TRAIL_DRAW=3.45;
/** ROUND4-Q7 (owner Dec 13: "fix this path so it goes to the train brown part and to the beach. make it feel seamless"): the Gate B trail
 *  (S2_GATE_TRAILS.southWest) ended in the lawn at (-261,119), 43 m short of the Island Line's 'park-south-west-trail' crossing deck
 *  (S2_CROSSINGS; track s 919.3 at -299.87,138.33), and the deck's beach side was grass. Its route now CONTINUES (the same ribbon: one
 *  trail, one wear / verge / beach fade, no join): `curve` leaves the old end on its own tangent (C1) and turns gently (max 4.7 deg per
 *  1.2 m) onto the crossing's own path line (`dir`: the line's left normal + skew x its tangent: the line the deck's posts are set for,
 *  so they stand beside the trail and the deck spans its footprint), then runs STRAIGHT over the deck to `beach` m past the track's
 *  centre (sand from 5-6 m), where the trail's beach end fades into the sand (westPark.ts TRAIL_BEACH).
 *  The shuttle's beach leg (shuttleFirst.ts SHUTTLE_FOOT_BEACH, the 'south-east-beach' trail) crossed 'park-south-east-trail' 0.63 m
 *  off its centre at 0.35 m along per m (posts set for 0.24): its footprint hung 0.5 m past the deck's end. Its curve now ends on that
 *  crossing's line (no curve here: `curve` null) and the same straight run carries it over the deck. Pinned by tests/stadium2-path-ends.cjs
 *  4-6 (T4). `from`: the trail's drawn end the tail continues. */
/** ROUND4-Q7: the shuttle's beach leg as drawn: SHUTTLE_FOOT_BEACH's start + tangent, ending ON park-south-east-trail's line 6 m inland of its
 *  deck (S2_TRAIL_TAILS carries it over); the old curve crossed 0.63 m off centre at the wrong angle. */
export const S2_SE_BEACH:[[number,number],[number,number],[number,number],[number,number]]=[[-94.174,89.674],[-93.66,97.66],[-99.89,100.81],[-99.6,108.81]];
export const S2_TRAIL_TAILS=[
 {id:'south-west',from:[-261,119],curve:[[-261,119],[-272.51,126.97],[-288.42,114.98],[-297.23,132.94]],deck:[-299.86991,138.32537],dir:[.44043,-.89779],beach:16},
 {id:'south-east-beach',from:[-99.6,108.81],curve:null,deck:[-99.37892,114.80191],dir:[-.03622,-.99934],beach:16},
] as const;
function s2Tail<P extends readonly number[]>(pts:P[]):P[]{const e=pts[pts.length-1],T=e&&S2_TRAIL_TAILS.find(t=>Math.hypot(e[0]-t.from[0],e[1]-t.from[1])<.01);if(!T)return pts;
 const mk=(x:number,z:number)=>{const p=[...e] as unknown as number[];p[0]=x;p[1]=z;return p as unknown as P;},out=[...pts];let q:readonly number[]=T.from;
 if(T.curve){const [A,B,C,D]=T.curve,n=35;for(let i=1;i<=n;i++){const t=i/n,u=1-t;out.push(mk(u*u*u*A[0]+3*u*u*t*B[0]+3*u*t*t*C[0]+t*t*t*D[0],u*u*u*A[1]+3*u*u*t*B[1]+3*u*t*t*C[1]+t*t*t*D[1]));}q=D;}
 const L0=Math.hypot(q[0]-T.deck[0],q[1]-T.deck[1]),m=Math.ceil((L0+T.beach)/1.2);for(let i=1;i<=m;i++){const v=L0-(L0+T.beach)*i/m;out.push(mk(T.deck[0]+T.dir[0]*v,T.deck[1]+T.dir[1]*v));}
 return out;}
export function s2TrailCut<P extends readonly number[]>(pts:P[]):P[]{const S=S2_STADIUM;/* polish2-P3 (audit A6: Gate B's trail ended in a blob ~4 m short of the walk): the two gate trails start
 inside their apron, outside the wall (S2_GATE_TRAILS, pinned by tests/stadium2-paths.cjs): never cut (the box below is the bowl's
 bounding box, which takes the faceted corners' aprons with it) */if(pts.length&&Object.values(S2_GATE_TRAILS).some(c=>Math.hypot(pts[0][0]-c[0][0],pts[0][1]-c[0][1])<.01)){
  /* ...drawn from GATE_TRAIL_DRAW m along (its round cap's edge 0.3 m inside the apron's kerb line: the gravel meets the paving's edge, it
     does not lie on top of the paving: the trail ribbon is drawn over the walk's level) */
  pts=s2Tail(pts);let acc=0;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(acc+l>=GATE_TRAIL_DRAW){const f=(GATE_TRAIL_DRAW-acc)/(l||1),p=[...a] as unknown as P;(p as unknown as number[])[0]=a[0]+(b[0]-a[0])*f;(p as unknown as number[])[1]=a[1]+(b[1]-a[1])*f;return [p,...pts.slice(i)];}acc+=l;}
  return pts;}return s2Tail(pts.filter(p=>!(Math.abs(p[0]-S.x)<S.bowlW/2+2&&Math.abs(p[1]-S.z)<S.bowlL/2+2)));}
/** shoreline.ts: the west extension's headland replaces the four old west anchors (the first 19 stay). */
export function s2Coast(a:number[][]):number[][]{return [...a.slice(0,19),...S2_COAST_WEST.map(p=>[p[0],p[1]])];}
/** stadium-shuttle (stage 1): comicParkDress LILY_POND rows with the Stadium Shuttle: the pond walk now leaves the footpath at z 89.7 (it
 *  left the old trail at 84.3; west of x -107 it runs where it did), so the entrance hedge that now stood on its mouth moves 5.9 m south; the
 *  kick-about lawn pieces that stood 0.3-1.5 m behind the Lily Pond platform (rebound board, shrub, small-sided goal) step 3 m west. */
export function s2LilyRows<R extends readonly unknown[]>(rows:readonly R[]):R[]{return rows.map(r=>{const x=r[1] as number,z=r[2] as number;
 const at=(l:readonly (readonly [number,number])[])=>l.some(([a,b])=>a===x&&b===z);
 return at(LILY_ENTRANCE)?shiftRow(r,0,5.9):at(LILY_NEAR)?shiftRow(r,-3,0):r;});}
const LILY_ENTRANCE=[[-105.1,87.6]] as const,LILY_NEAR=[[-108.4,68.8],[-107.8,61.4],[-109.2,75.6]] as const;

/**
 * CAM-P0g (owner Dec 16, 202 / 206: "a thick flat orange band between sea and sky", "two-thirds of the screen is flat orange",
 * "Coral Cay half dissolved"): the low views (Behind you / Eye level) used to pull the CAMERA's far plane in to 130 m (phone) / 190 m
 * (desktop) for heat (CAM-P0d). The far plane also cut the sea, the terrain and the sky's foot, and the haze (horizonHaze.ts: 0.68 of
 * the far plane -> the far plane) went fully opaque at 190 m: the sea ended in a straight line, the dome's flat below-horizon colour
 * filled the gap, a hill or a flight saw a wall of haze.
 *
 * Now the low views' camera reaches PAST the island's far plane (CAM_FAR: 1400 m desktop / 1000 m phone, more with height, at most
 * 2000 m: the sea plane is 2 km round) so the sea, the land and the sky dome reach (almost) the true horizon, and the short distance is
 * a CONTENT distance:
 *  - `contentDist`: 130 / 190 m at sea-level eye height, growing with the camera's height over the sea (+CONTENT.k m per m above
 *    CONTENT.from): from a hill or in flight the island beyond is there (40 m up: ~260 / 320 m), never past the far plane (XS: XS_CAP);
 *  - island content (the baked buildings / trees / props batches, small scene groups and moving units: cars, rides, boats, birds, signs,
 *    lamp heads, flags, wires) is not drawn past it (judged by the nearest point of its bounding sphere);
 *  - the ground overlays (paths, sand, asphalt, trails) to CONTENT.ground x it; the base land (the island's foundation, grass, shore,
 *    Summit Isle's hill), the sea and the sky (a handful of big draws) to the camera's far plane;
 *  - the haze: linear from CONTENT.fogNear x the content distance to the camera's far plane, in the scene's background colour, which IS
 *    the sky dome's horizon stop (comicSky.ts uHorizon = the background): a gentle tint near (7-12 % at the content distance), the sea
 *    melting into the sky's own horizon colour only at the far plane (a strip of ~1-2 deg from a flight, none on foot: was a flat band
 *    from 130-190 m out, ~8-12 deg from 40 m up);
 * Only for the length of one render of the island scene with the game camera (like lib/graphics/viewGate.ts): what is hidden is
 * restored after it, the fog's range too. The candidate lists are rebuilt every CONTENT.scan s (no per-object work per frame beyond one
 * flag per far object). Pure helpers first (tests/camviews-core.cjs).
 */
export const CONTENT={/** m of content distance per m of camera height above `from` */k:4,from:8,/** haze starts at this x the content distance */fogNear:.55,
 /** ground overlays drawn to this x the content distance (CAM-P0h: 1.6, was 2.2: paths / sand / asphalt end at ~15 % haze; desktop
  *  flying over the west park drew 70 ground batches 400-700 m out) */ground:1.6,groundPhone:1.6,
 /** CAM-P0h: the base grass tiles and the shore water's strips (the land itself: never cut, LAND below) drawn to this many m (never under the
  *  ground distance): past it the haze is ~60 % and the sea frame + haze carry the horizon */landPhone:600,landDesk:900,
 /** CAM-P0h: the stadium's BAKED dress over its footprint drawn to this x the content distance (was: never hidden); the bowl's own shell
  *  (stadium2-*) stays to the far plane */stadium:1.5,/** bounding radius (m) above which a group is not "content" (land, sea, the bowl) */big:60,
 /** s between list rebuilds */scan:.25,/** s between scene walks (new objects) */walk:4,/** ms of a frame a walk may take */walkMs:1} as const;
export const STADIUM_PAD=24;
/** The content distance (m) for a camera `h` m over the ground. `base` = LOW_FAR for the device, `cap` = XS_CAP on the XS class. */
export function contentDist(base:number,h:number,far:number,cap=Infinity,k:number=CONTENT.k){return Math.max(1,Math.min(far,cap,base+k*Math.max(0,h-CONTENT.from)));}
/** CAM-P0h: the growth with height per device (flying 40 m: phone 130 -> ~210 m, desktop 190 -> ~270 m; was 4 m per m: 258 / 318) */
export const CONTENT_K={phone:2.5,desktop:2.5} as const;
/** CAM-P0h: the sun's shadow box in the low views. A level camera sees ground to the horizon, so the box that follows the view
 *  (islandShadows.ts createIslandShadowFit) was 2.3x Original's on foot, 1.6x flying (more casters drawn twice, coarser texels):
 *  capped at Original's size (m^2 of light space: 9,000 on foot, +600 per m of camera height over 8 m; x1.2 on wide desktop screens),
 *  in 2,000 m^2 steps (a cap change refits the box: not every frame of a bobbing flight). The box shrinks toward the near ground. */
export const SHADOW_LOW={base:9000,k:600,desk:1.2,step:2000} as const;
export function shadowCap(phone:boolean,h:number){const a=(SHADOW_LOW.base+SHADOW_LOW.k*Math.max(0,h-CONTENT.from))*(phone?1:SHADOW_LOW.desk);return Math.ceil(a/SHADOW_LOW.step)*SHADOW_LOW.step;}
/** CAM-SH (owner 217 "the shadows are not looking great"; data: the capped box sat 76-85 m ahead of the walker on foot, 110-240 m
 *  flying: Town's fit shrinks toward a point a quarter up the screen, which a level / high low-view camera puts far ahead, so the walker
 *  and the near ground sat at the box's soft edge): in the low views the capped box is centred on the ground the view looks at, no
 *  further than half the box minus SHADOW_AIM.back m ahead of the walker (the walker + the ground just behind always inside), moved
 *  only when that point drifts more than SHADOW_AIM.hyst m (a turn does not slide the box every frame: the shadow cache keeps its map).
 *  Same box size (the cap): +0 area, +0 passes. `look` = horizontal distance from the walker to where the view's centre ray meets the
 *  ground (Infinity = above the horizon). Returns the ground point (x, z) the box is centred on. */
export const SHADOW_AIM={back:12,hyst:12,min:6} as const;
export function shadowAim(px:number,pz:number,fx:number,fz:number,look:number,side:number,keep:{x:number;z:number}|null){
 const fl=Math.hypot(fx,fz)||1,a=Math.max(SHADOW_AIM.min,Math.min(look,side/2-SHADOW_AIM.back)),x=px+fx/fl*a,z=pz+fz/fl*a;
 if(keep&&keep.x===keep.x&&Math.hypot(keep.x-x,keep.z-z)<=SHADOW_AIM.hyst&&Math.hypot(keep.x-px,keep.z-pz)<=side/2-SHADOW_AIM.back)return keep;return {x,z};}
/** CAM-SH (i): the haze never starts nearer than this (m) from the CAMERA (three's fog = view depth), more with height (m per m above
 *  CONTENT.from): the player and characters near the lens are never tinted. (It was already 71 m+ at 0.55 x 130: this is the floor.) */
export const FOG_MIN={near:25,perM:.5} as const;
/** The haze range for a content distance `D` under a far plane `far`. */
export function contentFog(D:number,far:number,phone=false,h=0){return {near:Math.min(far-1,Math.max(FOG_MIN.near+FOG_MIN.perM*Math.max(0,h-CONTENT.from),D*CONTENT.fogNear)),far,ground:Math.min(far,D*(phone?CONTENT.groundPhone:CONTENT.ground))};}
/** The low views' camera far plane (m): `base` (CAM_FAR for the device) + 10 m per m of height above 20 m, at most CAM_FAR_MAX, never under
 *  the island's own far plane `far0`. */
export const CAM_FAR={desktop:1400,phone:1000},CAM_FAR_MAX=2000;
export function camFar(base:number,h:number,far0:number){return Math.max(far0,Math.min(CAM_FAR_MAX,base+10*Math.max(0,h-20)));}
/** The far sea (owner 202: "the sea cut off"): the island's ocean is ONE 2100 x 1700 m quad round (350, -90) (world.ts: past the old
 *  500 m far plane from any playable edge): from the west beach it ended ~300 m out and the dome's flat horizon colour filled the rest.
 *  The low views add a frame round it out to OCEAN_RING m each side (same material + the same uv mapping: +0 programs / materials, +1
 *  draw, only while a low view draws; never overlapping the quad: no z-fight). Local plane space (x along the quad's width, y along its
 *  height); every triangle faces +z (the quad's own front). */
export const OCEAN_RING=6000;
export function oceanRing(iw:number,ih:number,ow:number,oh:number,tile:number){
 const P=[[-ow,oh],[ow,oh],[ow,-oh],[-ow,-oh],[-iw,ih],[iw,ih],[iw,-ih],[-iw,-ih]],pos:number[]=[],uv:number[]=[],nr:number[]=[];
 for(const [x,y] of P){pos.push(x,y,0);uv.push((x+iw)/tile,(y+ih)/tile);nr.push(0,0,1);}
 return {pos,uv,nr,idx:[0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0]};}
/** CAM-P0k (owner Dec 17, 209 / 210: flying off the coast and looking back, the island between the waterfront and the stadium was a bare
 *  plain: the content distance cut every building and tree batch past 150 m): past the content distance the baked building / tree batches
 *  in view are drawn by a DRAW BUDGET instead of a flat cut: biggest on screen (radius / distance) first, while the view's measured draws
 *  stay under `budget` (Original's typical draws x 1.25 phone / x 1.5 desktop, camp0j/cost-table.txt: 85 / 147 -> 106 / 220); in a dense
 *  street the near content already fills it (nothing added: the same cost as before), over open water it goes to the far island. At most
 *  `step` batches join / leave per list rebuild; one joins only with `hyst` draws of room and stays while within the wider `keepPad`
 *  cone (no flicker while turning). Small things (props, characters, dressing) stay distance-hidden. */
export const BUDGET={phone:106,desktop:220,hyst:6,step:4,enterPad:.3,keepPad:.6,/** CAM-P0l: batches that join while ON screen per rebuild (each one is a visible pop) */inView:1,/** s of look-ahead along the camera's travel */ahead:3,/** CAM-P0l: a batch once drawn stays drawn to this x the content distance (no re-pop passing again) */seenK:1.6,/** ... and leaves only off screen (or past seenOut x D) */seenOut:2.2} as const;
/** CAM-P0l (owner 209 / 210 "when i pass it again it loads it back"; no fade: the island materials have no dither uniform and +0 programs):
 *  the set changes where it cannot be seen. A batch joins while it is still OFF screen (the enter cone is 0.3 rad wider than the view:
 *  turning, it is already drawn when it comes in) or because the camera's travel will bring it within the content distance in `ahead` s
 *  (`soon`, first); at most `inView` joins per rebuild ON screen. It leaves when it is outside the keep cone (off screen), or ON screen
 *  only while the measured draws stay over the budget by more than `hyst` (a band: no in / out flicker at the limit). */
export type Cand<T>={it:T;score:number;enter:boolean;keep:boolean;vis?:boolean;soon?:boolean};
/** Pure (tests/camviews-core.cjs 23b / 23g): the far set after one rebuild. `room` = budget - the last measured draws (the set's own draws in). */
export function budgetStep<T>(set:Set<T>,cands:readonly Cand<T>[],room:number,b:{hyst:number;step:number;inView?:number}=BUDGET){
 const by=new Map<T,Cand<T>>();for(const c of cands)by.set(c.it,c);
 for(const it of [...set]){const c=by.get(it);if(!c||!c.keep)set.delete(it);}
 if(room<-b.hyst||room<0&&b.inView===undefined){const out=[...set].filter(i=>b.inView===undefined||by.get(i)!.vis!==false).sort((a,b2)=>by.get(a)!.score-by.get(b2)!.score);for(let i=0;i<Math.min(out.length,Math.ceil(-room),b.step);i++)set.delete(out[i]);}
 else if(room>b.hyst){const add=cands.filter(c=>c.enter&&!set.has(c.it)).sort((a,b2)=>(b2.soon?1:0)-(a.soon?1:0)||(a.vis?1:0)-(b2.vis?1:0)||b2.score-a.score);let n=Math.min(Math.floor(room-b.hyst),b.step),v=b.inView??Infinity;
  for(const c of add){if(n<=0)break;if(c.vis){if(v<=0)continue;v--;}set.add(c.it);n--;}}
 return set;}
export type Kind=0/* keep: land, sea, sky, the bowl, the player */|1/* content */|2/* ground overlay */|3/* far land (CAM-P0h) */|4/* the stadium's baked dress (CAM-P0h) */|5/* POP-1: own fade (the catenary) */;
/** POP-1 (owner Dec 18: "some of the buildings are still loading again when they should be loaded already, they are popping in", "boats is
 *  another example"; AUDIT-R2: 178 things switch on inside the view in 20 s of flight, the rail's wires the biggest at 24-33 deg each):
 *  - SIZE: a scene group / moving unit (not a baked batch: those have the far layer under them) is hidden past a distance that grows with
 *    its size: max(D, k x its bounding radius) (k 38 = ~3 deg of the screen: a boat, the 9v9 / futsal venue, a roof ramp stays drawn
 *    while it would read as bigger than that), at most the haze's end; with HYSTERESIS: shown at d, hidden only past hyst x d (nothing
 *    flickers at the edge, nothing that was drawn disappears while it is still well inside that band);
 *  - FADE: every such unit (townsfolk, street cars, coins, boats, props) comes in / goes out over `fade` s by its own scale (an
 *    Object3D's scale for the length of the gated render, restored after it: +0 programs, +0 materials; units whose matrices their owner
 *    freezes (matrixAutoUpdate off) switch at once): never a hard pop. Their counts / caps are their owners' (unchanged).
 *  - WIRE_OUT: the rail's overhead wires (train-catenary, ~150 m tiles) are no longer content: their comic shader already thins them to
 *    nothing between 300 and 420 m (trainWorld.ts buildCatenary: smoothstep(420, 300, distance)): drawn to WIRE_OUT m, where they are
 *    already gone (no pop at the content distance: the most visible pop in the audit). */
/** REL-4 cost trim (AUDIT-R3: the plaza (-103,-53) looking east drew +10-12 % on the phone profile: the 9v9 venue, three boost ramps, the
 *  arrival marker (15 meshes), coin spots and townsfolk kept to 1.25 x D by the band; each one twice with its shadow):
 *  - kPhone: the size multiplier on phones (26 x r = ~4.4 deg: measured, 29 left two boost ramps at the plaza; desktop keeps 38 = ~3 deg);
 *  - margin: a unit whose size distance is the content distance itself (townsfolk, coins, cars) gets a `margin` m band, not 1.25 x D;
 *  - minDeg: beyond D nothing under ~2 deg on screen is drawn (it reads as nothing; it still costs a draw + a shadow draw);
 *  - EXEMPT: at most phone 4 / desktop 8 units drawn beyond D near the view (inside its half width + BUDGET.keepPad), the biggest on
 *    screen first (a drawn one counts SIZE.hyst x: no swapping at equal size); the rest fade out (off screen first: the pad). */
export const SIZE={k:38,kPhone:26,hyst:1.25,fade:.4,margin:6,minDeg:2} as const,WIRE_OUT=430,EXEMPT={phone:4,desktop:8} as const;
/** FAR-4 (owner Dec 18, 234 / 235: "island is still not loading and only does so when you get near it", "when i pass by it and go back,
 *  it still has to load again"): the WHOLE-ISLAND tier (desktop / strong devices: index.ts wholeTier): every BAKED batch (buildings,
 *  trees, props, ground, far land, the stadium's dress) is drawn to the camera's far plane in the low views: they are all in memory
 *  already (a visibility rule, not loading), so from anywhere the island is whole and nothing that was drawn is hidden again on a
 *  fly-past (no hide -> show cycle). The haze is unchanged; moving units (townsfolk, cars, coins, boats) keep the size rule + fades.
 *  WIRE_HAZE (A, owner 234: "the overhead wire is a hard black line across the bay"): the catenary tiles take the haze by distance as
 *  uniforms of their OWN material copy (same program: +0 programs; colour x (1 - k) + the haze colour x k as emissive, where k = the
 *  scene's linear haze at the tile, lifted by `lift` from `liftFrom` m, then to 1 by the wires' end: phone / far tier from `from` x D to
 *  `to` x D (where the real bridge gives way to its far stand-in), whole tier 300 -> WIRE_OUT (the comic shader's own thinning)); a
 *  tile with k over `inkK` is drawn last among the opaque (renderOrder) WITHOUT depth write, so the comic ink pass (depth edges) no
 *  longer outlines a 1.5 px wire in black at 400 m. */
export const WIRE_HAZE={from:1,to:1.6,wholeFrom:300,lift:.35,liftFrom:80,liftTo:250,inkK:.15,order:1e6} as const;
const sstep=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** Pure (tests/camviews-core.cjs 26d): the wire's haze k (0 = its own colour, 1 = the haze colour) at `d` m. */
export function wireHaze(d:number,D:number,fogNear:number,fogFar:number,whole:boolean){const lin=Math.max(0,Math.min(1,(d-fogNear)/Math.max(1,fogFar-fogNear)));
 const end=whole?sstep(WIRE_HAZE.wholeFrom,WIRE_OUT,d):sstep(WIRE_HAZE.from*D,Math.min(WIRE_OUT,WIRE_HAZE.to*D),d);return Math.max(lin,WIRE_HAZE.lift*sstep(WIRE_HAZE.liftFrom,WIRE_HAZE.liftTo,d),end);}
/** The wires' end (m): past it a wire tile is not drawn. */
export const wireEnd=(D:number,whole:boolean)=>whole?WIRE_OUT:Math.min(WIRE_OUT,WIRE_HAZE.to*D);
/** HOT-3: a camera move over `dist` m in one frame is a jump: no fades for `snap` s after it */
export const JUMP={dist:30,snap:1.5} as const;
/** Pure (tests/camviews-core.cjs 25a / 25d): is a scene group / moving unit of bounding radius `r` drawn at `edge` m? `was` = drawn last
 *  rebuild; `cap` = the haze's end; `k` = the size multiplier (SIZE.kPhone on phones). */
export function sizeShow(was:boolean,edge:number,D:number,r:number,cap=Infinity,k:number=SIZE.k){const kd=Math.min(cap,k*r);
 if(kd<=D)return edge<=(was?D+SIZE.margin:D);if(edge>(was?kd*SIZE.hyst:kd))return false;return edge<=D||2*Math.atan2(r,edge+r)>=SIZE.minDeg*Math.PI/180;}
/** Pure (25d): which of the exempted units (drawn beyond D, near the view) stay: at most `n`, the biggest on screen (`deg`) first; a unit
 *  drawn last rebuild counts SIZE.hyst x (it keeps its place against an equal newcomer). */
export function capExempt<T>(c:readonly {it:T;deg:number;was:boolean}[],n:number):Set<T>{
 return new Set(c.slice().sort((a,b)=>(b.was?b.deg*SIZE.hyst:b.deg)-(a.was?a.deg*SIZE.hyst:a.deg)).slice(0,Math.max(0,n)).map(x=>x.it));}
/** Pure (25b): one fade step: alpha toward `on` over SIZE.fade s; the scale factor drawn (smoothstep). */
export function fadeStep(a:number,on:boolean,dt:number){return Math.max(0,Math.min(1,a+(on?1:-1)*dt/SIZE.fade));}
export const fadeScale=(a:number)=>a*a*(3-2*a);
/** Hidden for this render? `edge` = distance (m) from the camera to the nearest point of the thing's bounding sphere. `stadium` = its
 *  centre is over the bowl's footprint (+ pad): it follows the bowl (never hidden here). */
export function hides(kind:Kind,edge:number,D:number,ground:number,stadium:boolean,bowl=true,land=Infinity,whole=false,far=Infinity){if(kind===5)return edge>wireEnd(D,whole);
 /* FAR-4: the whole-island tier: a baked batch only past the camera's far plane (the bowl's rule kept) */if(whole&&kind!==0)return kind===4||stadium?!bowl:edge>far;
 if(kind===4)return !bowl||edge>CONTENT.stadium*D;if(stadium)return !bowl;if(kind===0)return false;
 return kind===1?edge>D:kind===2?edge>ground:edge>Math.max(land,ground);}

type V3={x:number;y:number;z:number};
type Geo={boundingSphere:{center:V3;radius:number}|null;computeBoundingSphere?():void};
export type Node={scale?:{x:number;y:number;z:number};matrixAutoUpdate?:boolean;name:string;visible:boolean;isMesh?:boolean;isInstancedMesh?:boolean;isLight?:boolean;isCamera?:boolean;isSprite?:boolean;geometry?:Geo;material?:unknown;
 children:Node[];parent:Node|null;matrixWorld:{elements:ArrayLike<number>};userData:Record<string,unknown>};
/** Never content: the land / sea / sky / player / FX roots and the stadium bowl's own meshes (big anyway). */
const KEEP=/^(sky-dome|surrounding-ocean|surrounding-ocean-far|curved-island-foundation|continuous-sandy-shore|main-character|player-|night-atmosphere|flight-trails|jetpack-|ride-(?!boost-ramps)|landing-dust|ball-|dig-marks$|island-boundary-feedback|hidden-player-pin|stadium2-|clear-water-window|swim-seabed|match-|island-far)/;
/** CAM-FIX-6 (D; owner Dec 18: "the globe needs to be seen from far away"): LANDMARKS a player navigates by: never content (never hidden by
 *  the content distance, never in the far budget), like the bowl itself. A short allow-list of the exact roots their OWNERS make (not a
 *  name pattern), each a few draws: the World Globe's far hologram (stadium2/globe/globeFar.ts 's2-globe-far': 1 draw, 266 triangles;
 *  its own distance fade), the lighthouse's night beam (lib/graphics/lighthouseBeam.ts: the sweep + the flash, shown only at night), the
 *  island stadium's floodlight masts + glow (lib/town/fieldLighting.ts) and the Rooftop Knockout's floodlights (same owner). An owner
 *  may also mark a root `userData.landmark = true`. Pinned by tests/camviews-fix6.cjs. */
export const LANDMARKS:ReadonlySet<string>=new Set(['s2-globe-far','east-pier-lighthouse-beam','stadium-floodlights','rooftop-floodlights']);
/** REL-10: the real World Globe's scene roots (stadium2/globe/globe.ts: s2-globe, -rim, -screens, -water): never content on the whole tier */
export const GLOBE_ROOT=/^s2-globe(-rim|-screens|-water)?$/;
export const isLandmark=(n:{name:string;userData?:Record<string,unknown>})=>LANDMARKS.has(n.name)||n.userData?.landmark===true;
const keyOf=(m:unknown)=>{const k=m as {customProgramCacheKey?:()=>string;name?:string}|undefined;if(!k||Array.isArray(m))return '';try{return (k.name||'')+'|'+(k.customProgramCacheKey?k.customProgramCacheKey():'');}catch{return '';}};
/** FAR-LAND (owner Dec 24 2026, his iPhone on the live site, flying in from the surf deck: "island is not loading fully", "when you get
 *  close it does"): the shape of the land (LAND: Summit Isle's hill / sand, Coral Cay's land and shore: ~12 draws, always in memory) was
 *  cut at landPhone (600 m) tile by tile, so 600-780 m out one hill tile of eight stood alone with a straight cut, or none, while the
 *  small things on it floated. It is KEEP now: drawn to the camera's far plane, where the haze has taken it, on every tier. */
const GROUND=/ground-tint|park-pond/,LAND=/summit-isle-(hill|sand|ground)|ground-tint-(land|grass-edge)\b/;
/** CAM-P0h (the draw lists at the west park, the street, the field, Coral Cay; camp0h/logs): drawn to the horizon before, not content:
 *  the shore water's ~30 strips and the base grass tiles (far land: kind 3); the catenary spans (~13 long thin meshes: content by name,
 *  any size); the buildings' ground contact strips (island-grounding: ground overlay); the boost ramps (24 draws: 'ride-' kept them). */
const FAR_LAND=/^(island-shore-water|interior-island-grass-tiles)$/,BY_NAME:Record<string,Kind>={/* POP-1: own fade (WIRE_OUT) */'train-catenary':5,'island-grounding':2,/* the small islands' instanced stones / tufts / flowers / strips (4 draws each, to the horizon) */'decals-coral-cay':2,'decals-summit-isle':2};
/** FAR-1: the far layer (far.ts) as the gate sees it */
export type FarHook={ready():boolean;scan(cx:number,cz:number,D:number,dt?:number):void;covers(x:number,z:number):boolean;before():void;after():void;off():void};
type Item={o:Node;kind:Kind;r:number;ox:number;oy:number;oz:number;fixed:boolean;stadium:boolean|null;/** POP-1: drawn by the size rule last rebuild; fade alpha (0 hidden .. 1 whole); can it fade (its matrix follows its scale) */on:boolean;a:number;fades:boolean};
/** Sphere of an object in world space: a mesh's own (static batches: fixed), a group's from its meshes (offset from its origin). */
function sphereOf(o:Node):{x:number;y:number;z:number;r:number}|null{
 const pts:{x:number;y:number;z:number;r:number}[]=[];
 const add=(n:Node,depth:number)=>{if(n.isMesh&&n.geometry){const g=n.geometry,im=n as unknown as {boundingSphere?:Geo['boundingSphere'];computeBoundingSphere?():void};
   /* CAM-P0h: an instanced mesh's own sphere (all its instances); its geometry's is one instance at the origin */
   if(n.isInstancedMesh&&!im.boundingSphere)im.computeBoundingSphere?.();else if(!g.boundingSphere)g.computeBoundingSphere?.();const b=n.isInstancedMesh?im.boundingSphere??null:g.boundingSphere;if(b&&isFinite(b.radius)){const e=n.matrixWorld.elements,s=Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10]));
   pts.push({x:e[0]*b.center.x+e[4]*b.center.y+e[8]*b.center.z+e[12],y:e[1]*b.center.x+e[5]*b.center.y+e[9]*b.center.z+e[13],z:e[2]*b.center.x+e[6]*b.center.y+e[10]*b.center.z+e[14],r:b.radius*s});}}
  if(depth<4)for(const c of n.children)add(c,depth+1);};
 add(o,0);if(!pts.length)return null;let x=0,y=0,z=0;for(const p of pts){x+=p.x;y+=p.y;z+=p.z;}x/=pts.length;y/=pts.length;z/=pts.length;let r=0;for(const p of pts)r=Math.max(r,Math.hypot(p.x-x,p.y-y,p.z-z)+p.r);return {x,y,z,r};}
/** `bowl()`: the new bowl is drawn (true) / not (false: not mounted yet, hidden); null = no new stadium in this world (nothing to follow). */
/** FAR-2 (owner 215 / 216: riding the bike / scooter in a low view, the ride was not drawn): a moving unit's sphere is taken once per walk,
 *  in world space, as an offset from its origin; a group whose meshes are hidden (the vehicle's other rides) has stale matrices, so its
 *  offset could point ~100 m away and the unit was cut as "past the content distance" while it was under the player. A moving unit whose
 *  sphere centre sits more than MOVER_OFF m from its own origin is never content (always drawn: its sphere is not to be trusted). */
export const MOVER_OFF=12;
/** LIVE-1: trainRunning.ts's root (the cars, doors, glass, boards, passengers): never content, in any view */
export const TRAIN_ROOT='island-line-trains';
export function createContentGate(o:{/** FAR-4: the whole-island tier (baked batches never hidden by distance) */whole?:boolean;/** REL-10 (MID tier): s a baked batch stays drawn after it was last within the content distance (0 / absent = today) */hold?:number;inStadium:(x:number,z:number)=>boolean;bowl?:()=>boolean|null;phone?:boolean;/** FAR-2: objects the local player owns (the rig's ride, ...): never content, nor anything under them */own?:()=>readonly unknown[]}){
 let sky:{value:number}|null=null,items:Item[]=[],kids=-1,walkT=0,scanT=0,scene:Node|null=null,ocean:Node|null=null,ring:Node|null=null;const far:Node[]=[],hidden:Node[]=[];let farL:FarHook|null=null;
 const S={on:false,cam:null as unknown,D:0,/** CAM-P0k: the far budget (BUDGET), the last measured draws (index.ts), the view's forward + half width (rad) */budget:Infinity,draws:0,fx:0,fy:0,fz:1,half:.6,extra:0,fogNear:0,fogFar:0,ground:0,land:o.phone?CONTENT.landPhone:CONTENT.landDesk,/** CAM-P0h: before() calls (index.ts re-hooks the renderer when they stop) and the nesting guard */calls:0,depth:0,stats:{items:0,far:0,hid:0,popIn:0,popOut:0,seen:0,/** FAR-1: pops ON screen where the far layer was not drawn (from empty) */popEmpty:0,/** POP-1: units that faded in on screen (not pops) / fading now */fadeIn:0,fading:0,/** REL-4: exempted units kept / cut by EXEMPT at the last rebuild */exempt:0,capped:0}};
 function makeRing(sc:Node){ocean=sc.children.find(c=>c.name==='surrounding-ocean'&&!!c.isMesh)??null;if(!ocean||ring)return;
  type G={constructor:new()=>G;attributes:Record<string,{constructor:new(a:Float32Array,n:number)=>unknown;itemSize:number}>;parameters?:{width?:number;height?:number};boundingBox?:{min:V3;max:V3}|null;computeBoundingBox?():void;setAttribute(n:string,a:unknown):unknown;setIndex(i:number[]):unknown;computeBoundingSphere():void};
  const g0=ocean.geometry as unknown as G;if(!g0.parameters?.width&&!g0.boundingBox)g0.computeBoundingBox?.();/* the pre-built path's sea is a plain BufferGeometry (no PlaneGeometry parameters): its box */
  const bb=g0.boundingBox,w=g0.parameters?.width??(bb?bb.max.x-bb.min.x:0),h=g0.parameters?.height??(bb?bb.max.y-bb.min.y:0);if(!(w>0)||!(h>0))return;const A=g0.attributes.position.constructor,r=oceanRing(w/2,h/2,OCEAN_RING,OCEAN_RING,1400);
  const g=new g0.constructor();g.setAttribute('position',new A(new Float32Array(r.pos),3));g.setAttribute('normal',new A(new Float32Array(r.nr),3));g.setAttribute('uv',new A(new Float32Array(r.uv),2));for(const [k,a] of Object.entries(g0.attributes))if(!(k in g.attributes))g.setAttribute(k,new A(new Float32Array(8*a.itemSize),a.itemSize));/* any extra attribute the sea's program reads: zeros */g.setIndex(r.idx);g.computeBoundingSphere();
  const m=(ocean as unknown as {clone(rec:boolean):Node}).clone(false);(m as unknown as {geometry:unknown}).geometry=g;m.name='surrounding-ocean-far';m.visible=false;(sc as unknown as {add(o:Node):void}).add(m);ring=m;}
 /* perf-dec23: the walk over the whole scene (every CONTENT.walk s and whenever a streamed piece is added) runs at most CONTENT.walkMs a
    frame: it was one frame's work (15 to 90 ms on a slow phone). Until it ends the list before stays in use; the very first is whole. */
 let job:Generator<void,void,void>|null=null;
 function runWalk(whole:boolean):boolean{const clock=whole||typeof performance==='undefined'?null:performance,t0=clock?clock.now():0;for(;;){if(job!.next().done){job=null;return true;}if(clock&&clock.now()-t0>CONTENT.walkMs)return false;}}
 function* walk(sc:Node):Generator<void,void,void>{const list:Item[]=[];if(!ring)makeRing(sc);const n0=sc.children.length;
  /* fixed: a static batch (its stadium test once); a baked content / ground chunk over the bowl's footprint is the stadium's dress (kind 4) */
  const put=(n:Node,kind:Kind,fixed:boolean)=>{const s=sphereOf(n);if(!s)return;const e=n.matrixWorld.elements;if(!fixed&&Math.hypot(s.x-e[12],s.z-e[14])>MOVER_OFF)return;const st=fixed&&kind!==3&&o.inStadium(s.x,s.z);list.push({o:n,kind:st?4:kind,r:s.r,ox:s.x-e[12],oy:s.y-e[13],oz:s.z-e[14],fixed,stadium:fixed?false:null,on:false,a:-1,fades:!fixed&&!!n.scale&&n.matrixAutoUpdate!==false});};
  const own=new Set(o.own?.()??[]);
  /* LIVE-1 (owner Dec 18, "the train is missing": in Behind you the carriages were not drawn, only their boards + passengers): the train
     cars are InstancedMeshes (frustumCulled off) under the wide root 'island-line-trains' (trainRunning.ts); their cars live in the
     instance matrices, so the sphere taken at the walk was where the train WAS, and the car was cut as "past the content distance".
     Never content: the train system's own root, and any unit that is or holds a dynamic instanced mesh (its owner places it each frame). */
  const dyn=(n:Node,d=0):boolean=>n.isInstancedMesh&&(n as unknown as {frustumCulled?:boolean}).frustumCulled===false||d<4&&n.children.some(c=>dyn(c,d+1));
  let steps=0;for(const c of sc.children.slice()){if(++steps%16===0)yield;if(c.isLight||c.isCamera||own.has(c)||c.name===TRAIN_ROOT)continue;/* CAM-P0k (owner 207: the exhibition's pitch was empty from the rim): the players' batches (playerBatch: frustumCulled off, refilled each frame wherever the players are; their sphere is stale) are never content */if(c.isInstancedMesh&&(c as unknown as {frustumCulled?:boolean}).frustumCulled===false)continue;if(c.name==='sky-dome'){const u=(c.material as {uniforms?:{uSoft?:{value:number}}}|undefined)?.uniforms?.uSoft;sky=u??null;continue;}
   if(FAR_LAND.test(c.name)){for(const u of c.children)put(u,3,true);continue;}if(KEEP.test(c.name)||isLandmark(c))continue;/* REL-10: the whole tier draws the full globe from anywhere */if(o.whole&&GLOBE_ROOT.test(c.name))continue;
   if(c.name==='island-chunk-west')continue;/* ?shore=1: the cliffs are a hill too, seen from the whole west: one draw, with a few faces a plant from afar (shoreWest/look.ts) */if(c.name.startsWith('island-chunk')){if(c.isMesh){const k=keyOf(c.material);/* FAR-LAND (owner Dec 24): a hill is never content */if(LAND.test(k))continue;put(c,GROUND.test(k)?2:1,true);}continue;}
   const s=sphereOf(c);if(!s)continue;
   if(s.r<=CONTENT.big){if(!dyn(c))put(c,1,false);continue;}
   /* a wide root (the cars, the townsfolk, the boats): its direct children are the units */
   for(const u of c.children.slice()){if(++steps%16===0)yield;if(u.isLight||KEEP.test(u.name)||isLandmark(u))continue;const by=BY_NAME[u.name];if(by){put(u,by,true);continue;}if(dyn(u))continue;const su=sphereOf(u);if(su&&su.r<=CONTENT.big)put(u,1,false);}}
  /* HOT-3 (live Dec 18: the rooftop ramp's scale 3.1e-10, umbrella canopies gone after a jump): `fading` held the PREVIOUS walk's
     Item objects; the new walk's Item for the same node was added too, so one node was scaled twice in a render and the second
     restore put back the first's faded scale: it compounded every frame and stuck. A walk now carries each fade over to the new
     Item of its node (one Item per node) and drops the fades of nodes that left the tracked set. */
  /* the units' state now (scans ran while this walk was under way) */const prev=new Map<Node,Item>();for(const it of items)prev.set(it.o,it);items=list;for(const it of items){const was=prev.get(it.o);if(was){it.on=was.on;it.a=was.a;}}
  {const by=new Map<Node,Item>();for(const it of items)if(!by.has(it.o))by.set(it.o,it);const was=[...fading];fading.clear();for(const it of was){const n=by.get(it.o);if(n)fading.add(n);}}
  S.stats.items=items.length;kids=n0;}
 const seen=new Set<Node>();
 /* REL-10: MID's time hold: the gate's clock (s) and when each baked batch was last within the content distance */
 let clk=0;const lastIn=new Map<Node,number>();
 /* REL-10 (D): after a strong -> MID step-down, the batches drawn at that moment are let go only once OFF screen (no pop storm) */
 const sticky=new Set<Node>();
 /* FAR-4 (A): the wire tiles drawn this rebuild + their haze; each tile's own material copy (same program: the copy keeps the original's
    onBeforeCompile + customProgramCacheKey); what before() changed, restored by its undo */
 type WM={color:{r:number;g:number;b:number;setScalar(v:number):unknown};emissive:{r:number;g:number;b:number;setRGB(r:number,g:number,b:number):unknown};depthWrite:boolean;userData:Record<string,unknown>;clone():WM;onBeforeCompile?:unknown;customProgramCacheKey?:unknown};
 const wires:{o:Node;k:number}[]=[],wired:{o:Node;m:WM;ro:number}[]=[];
 const ownWire=(n:Node):WM|null=>{const m=n.material as WM|undefined;if(!m||Array.isArray(m)||!m.color||!m.emissive)return null;if(m.userData?.wireOwn===n)return m;
  const c=m.clone();c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;c.userData={...m.userData,wireOwn:n};(n as unknown as {material:unknown}).material=c;return c;};
 const extra=new Set<Item>(),cands:Cand<Item>[]=[],fading=new Set<Item>(),scaled:{o:Node;x:number;y:number;z:number}[]=[],scaledSet=new Set<Node>();let shown=new Set<Node>(),primed=false,lx=NaN,ly=0,lz=0;
 /* HOT-3: a camera jump (teleport, map travel, room exit, resume): fades snap to their end state, and for JUMP.snap s every unit is
    simply there / gone (no fade) on arrival */
 let px=NaN,py=0,pz=0,snapT=0;
 /* CAM-P0l: the pop count (&camtrace / tests): batches whose drawn state changed ON screen within 400 m between two rebuilds */
 const onScreen=(x:number,y:number,z:number,r:number,cx:number,cy:number,cz:number)=>{const dd=Math.hypot(x-cx,y-cy,z-cz);if(dd-r>400)return false;
  return Math.acos(Math.max(-1,Math.min(1,((x-cx)*S.fx+(y-cy)*S.fy+(z-cz)*S.fz)/Math.max(1e-3,dd))))-Math.asin(Math.min(1,r/Math.max(dd,r)))<S.half;};
 /* POP-1: a unit's fade / hidden state once its `on` is decided (`a` < 0: new: as it stands on the first rebuild of a view, else fading in) */
 const settle=(it:Item)=>{if(it.a<0)it.a=it.on&&!(primed&&it.fades)?1:0;if(!it.fades)it.a=it.on?1:0;if(it.on||it.a>0){if(it.a<1||!it.on)fading.add(it);return;}far.push(it.o);};
 const ex:{it:Item;deg:number;was:boolean}[]=[],k=o.phone?SIZE.kPhone:SIZE.k;
 /* HOT-3 + REL-4: within JUMP.snap s of a jump a unit is simply there / gone (no fade), after the size rule + the EXEMPT cap */
 const place=(it:Item)=>{if(snapT<=0){settle(it);return;}it.a=it.on?1:0;fading.delete(it);if(!it.on)far.push(it.o);};
 function scan(cx:number,cy:number,cz:number,dt:number){far.length=0;cands.length=0;wires.length=0;const W=!!o.whole,bw=o.bowl?.()!==false,fl=!!farL&&farL.ready(),bud=S.budget<Infinity&&!fl&&!W;/* FAR-1: with the far layer drawn the budget buys no far batches */if(fl)farL!.scan(cx,cz,S.D,dt);
  /* CAM-P0l: the camera's travel over the last rebuild (m/s), for the look-ahead */const vx=Number.isNaN(lx)||dt<=0?0:(cx-lx)/dt,vy=Number.isNaN(lx)||dt<=0?0:(cy-ly)/dt,vz=Number.isNaN(lx)||dt<=0?0:(cz-lz)/dt;lx=cx;ly=cy;lz=cz;
  const ax=cx+vx*BUDGET.ahead,ay=cy+vy*BUDGET.ahead,az=cz+vz*BUDGET.ahead,mv=Math.hypot(vx,vz)>4;
  for(const it of items){const e=it.o.matrixWorld.elements,x=e[12]+it.ox,y=e[13]+it.oy,z=e[14]+it.oz;const st=it.stadium??o.inStadium(x,z),dd=Math.hypot(x-cx,y-cy,z-cz);
   /* CAM-P0l ("when i pass it again it loads it back"): a content batch that was drawn stays drawn while within seenK x D; it is let go
      only while OFF screen (or past seenOut x D, where the haze is thick): passing again never re-shows it; it costs draws only on screen */
   const hold=o.hold||0;if(hold>0&&!W&&it.kind===1&&it.fixed&&!st&&dd-it.r<=S.D)lastIn.set(it.o,clk);
   if(!W&&it.kind===1&&it.fixed&&!st&&seen.has(it.o)){const ed=dd-it.r;let keep=ed<=BUDGET.seenK*S.D;if(!keep&&hold>0){const t=lastIn.get(it.o);if(t!==undefined&&clk-t<hold)keep=true;}
    if(!keep&&sticky.has(it.o)){const a=Math.acos(Math.max(-1,Math.min(1,((x-cx)*S.fx+(y-cy)*S.fy+(z-cz)*S.fz)/Math.max(1e-3,dd))))-Math.asin(Math.min(1,it.r/Math.max(dd,it.r)));keep=a<S.half+.05;if(!keep)sticky.delete(it.o);}
    if(!keep&&ed<=BUDGET.seenOut*S.D){const a=Math.acos(Math.max(-1,Math.min(1,((x-cx)*S.fx+(y-cy)*S.fy+(z-cz)*S.fz)/Math.max(1e-3,dd))))-Math.asin(Math.min(1,it.r/Math.max(dd,it.r)));keep=a<S.half+.05;}
    /* FAR-4 (C; AUDIT-R3 E: far ON drew +58 at night from the north): with the far layer standing in, a kept batch past D is let go while
       the view is over its budget (the night's glows / lamps fill it): the budget never evicted them with the layer ready (`bud` off) */
    if(keep&&ed>S.D&&fl&&S.budget<Infinity&&S.draws>S.budget+BUDGET.hyst)keep=false;
    if(keep&&ed>S.D)continue;if(!keep){seen.delete(it.o);}}
   /* POP-1: a scene group / moving unit: the size rule with hysteresis, then its fade (a unit fading out stays drawn until its alpha is 0) */
   if(it.kind===1&&!it.fixed&&!st){const was=it.a>=0&&it.on;it.on=sizeShow(was,dd-it.r,S.D,it.r,S.fogFar,k);
    /* REL-4: an exempted unit near the view waits for the cap (EXEMPT) */if(it.on&&dd-it.r>S.D){const a=Math.acos(Math.max(-1,Math.min(1,((x-cx)*S.fx+(y-cy)*S.fy+(z-cz)*S.fz)/Math.max(1e-3,dd))))-Math.asin(Math.min(1,it.r/Math.max(dd,it.r)));
     if(a<S.half+BUDGET.keepPad){ex.push({it,deg:2*Math.atan2(it.r,dd)*57.3,was});continue;}}place(it);continue;}
   /* FAR-4 (A): a wire tile: to the wires' end, hazed by its distance (applied in before()) */
   if(it.kind===5){if(hides(5,dd-it.r,S.D,S.ground,st,bw,S.land,W,S.fogFar))far.push(it.o);else wires.push({o:it.o,k:wireHaze(dd-it.r*.5,S.D,S.fogNear,S.fogFar,W)});continue;}
   if(hides(it.kind,dd-it.r,S.D,S.ground,st,bw,S.land,W&&it.fixed,S.fogFar)){far.push(it.o);
    if(bud&&it.kind===1&&it.fixed&&!st&&dd-it.r<S.fogFar){const a=Math.acos(Math.max(-1,Math.min(1,((x-cx)*S.fx+(y-cy)*S.fy+(z-cz)*S.fz)/Math.max(1e-3,dd))))-Math.asin(Math.min(1,it.r/Math.max(dd,it.r)));
     const soon=mv&&Math.hypot(x-ax,y-ay,z-az)-it.r<=S.D;
     if(a<S.half+BUDGET.keepPad||soon)cands.push({it,score:it.r/Math.max(1,dd),enter:a<S.half+BUDGET.enterPad||soon,keep:true,vis:a<S.half,soon});}}}
  {const keep=capExempt(ex,o.phone?EXEMPT.phone:EXEMPT.desktop);S.stats.exempt=keep.size;S.stats.capped=ex.length-keep.size;for(const c of ex){if(!keep.has(c.it))c.it.on=false;place(c.it);}ex.length=0;}
  if(bud){budgetStep(extra,cands,S.budget-S.draws);if(extra.size){const keep=new Set<Node>();for(const it of extra)keep.add(it.o);let j=0;for(const n of far)if(!keep.has(n))far[j++]=n;far.length=j;}}else extra.clear();
  S.extra=extra.size;S.stats.far=far.length;S.stats.seen=seen.size;
  {const fs0=new Set<Node>(far);for(const it of items)if(it.kind===1&&it.fixed&&!fs0.has(it.o))seen.add(it.o);}
  const fs=new Set<Node>(far),now=new Set<Node>();for(const it of items){if(it.kind!==1||fs.has(it.o))continue;now.add(it.o);if(primed&&!shown.has(it.o)){const e=it.o.matrixWorld.elements;if(onScreen(e[12]+it.ox,e[13]+it.oy,e[14]+it.oz,it.r,cx,cy,cz)){if(!it.fixed&&it.fades&&it.a<1){S.stats.fadeIn++;continue;}S.stats.popIn++;if(!(fl&&farL!.covers(e[12]+it.ox,e[14]+it.oz)))S.stats.popEmpty++;}}}
  if(primed)for(const it of items){if(it.kind!==1||!shown.has(it.o)||now.has(it.o))continue;const e=it.o.matrixWorld.elements;if(onScreen(e[12]+it.ox,e[13]+it.oy,e[14]+it.oz,it.r,cx,cy,cz))S.stats.popOut++;}
  shown=now;primed=true;}
 return {S,
  /** Per frame (camViews post): `on` = a low view is drawn; `D` its content distance; `far0` the camera's far plane. */
  frame(sc:Node,cam:{position:V3},on:boolean,D:number,far0:number,dt:number){if(!on&&S.on){job=null;primed=false;lx=NaN;px=NaN;snapT=0;seen.clear();farL?.off();/* HOT-3: a view that starts again takes every unit as it stands (no fades) */for(const it of items)it.a=-1;fading.clear();}S.on=on;S.cam=cam;if(!on)return;scene=sc;S.D=D;const f=contentFog(D,far0,o.phone);S.fogNear=f.near;S.fogFar=f.far;S.ground=f.ground;
   walkT-=dt;/* CAM-P0h: new top-level objects (a streamed area's chunks after a take-off / a teleport: 70+ batches drawn to the horizon until the next walk) start a walk at once (at most one each 0.5 s) */
   if(!job&&(walkT<=0||!items.length||sc.children.length!==kids&&walkT<CONTENT.walk-.5)){walkT=CONTENT.walk;job=walk(sc);}
   if(job&&runWalk(!items.length)){scanT=0;lx=NaN;{const live=new Set(items.map(i=>i.o));for(const n of [...seen])if(!live.has(n))seen.delete(n);}}
   {const c=cam.position,j=!Number.isNaN(px)&&Math.hypot(c.x-px,c.y-py,c.z-pz)>JUMP.dist;px=c.x;py=c.y;pz=c.z;if(j){snapT=JUMP.snap;for(const it of fading)it.a=it.on?1:0;fading.clear();scanT=0;}else if(snapT>0)snapT-=dt;}
   clk+=dt;scanT-=dt;if(scanT<=0){const el=CONTENT.scan-scanT;scanT=CONTENT.scan;scan(cam.position.x,cam.position.y,cam.position.z,el);}
   /* POP-1: the fading units' alphas (only those: a handful at a time) */for(const it of fading){it.a=fadeStep(it.a,it.on,dt);if(it.a>=1&&it.on||it.a<=0&&!it.on)fading.delete(it);}S.stats.fading=fading.size;},
  /** Around one render of `target` with `camera`: hide the far list + set the haze; `after` restores both. */
  before(target:unknown,camera:unknown){S.calls++;if(S.depth||!S.on||camera!==S.cam||target!==scene)return null;S.depth=1;
   const fog=(target as {fog?:{near:number;far:number}|null}).fog,keep=fog?{near:fog.near,far:fog.far}:null;if(fog){fog.near=S.fogNear;fog.far=S.fogFar;}
   for(const n of far)if(n.visible){n.visible=false;if(n.userData)n.userData.viewGated=true;hidden.push(n);}
   /* POP-1: a fading unit: hidden at alpha ~0, else drawn at its smoothstep scale (restored after the render) */
   for(const it of fading){const n=it.o;if(!n.visible)continue;if(it.a<=.02){n.visible=false;if(n.userData)n.userData.viewGated=true;hidden.push(n);continue;}
    if(it.a<1&&n.scale&&!scaledSet.has(n)){scaledSet.add(n);const k=fadeScale(it.a);scaled.push({o:n,x:n.scale.x,y:n.scale.y,z:n.scale.z});n.scale.x*=k;n.scale.y*=k;n.scale.z*=k;}}
   S.stats.hid=hidden.length;
   /* FAR-4 (A): the wires take the haze (colour x (1-k) + haze x k); far ones skip the depth write (no ink outline), drawn last */
   {const fc=(target as {fog?:{color?:{r:number;g:number;b:number}}|null}).fog?.color;if(fc)for(const w of wires){if(w.k<=.001||!w.o.visible)continue;const m=ownWire(w.o);if(!m)continue;const ro=(w.o as unknown as {renderOrder:number}).renderOrder;wired.push({o:w.o,m,ro});
     m.color.setScalar(1-w.k);m.emissive.setRGB(fc.r*w.k,fc.g*w.k,fc.b*w.k);if(w.k>WIRE_HAZE.inkK){m.depthWrite=false;(w.o as unknown as {renderOrder:number}).renderOrder=WIRE_HAZE.order;}}}
   const sea=!!ring&&!!ocean&&ocean.visible&&!!ocean.parent;if(sea)ring!.visible=true;if(sky)sky.value=1;farL?.before();/* CAM-P0h: the sky's soft horizon (comicSky.ts uSoft) */
   return ()=>{S.depth=0;for(const w of wired){w.m.color.setScalar(1);w.m.emissive.setRGB(0,0,0);w.m.depthWrite=true;(w.o as unknown as {renderOrder:number}).renderOrder=w.ro;}wired.length=0;for(let i=scaled.length-1;i>=0;i--){const q=scaled[i];q.o.scale!.x=q.x;q.o.scale!.y=q.y;q.o.scale!.z=q.z;}scaled.length=0;scaledSet.clear();farL?.after();if(sky)sky.value=0;if(sea)ring!.visible=false;for(const n of hidden){n.visible=true;if(n.userData)n.userData.viewGated=false;}hidden.length=0;if(fog&&keep){fog.near=keep.near;fog.far=keep.far;}};},
  /** REL-10 (D): the strong tier stepped down: what is drawn now leaves only off screen */soften(){for(const n of seen)sticky.add(n);},
  /** FAR-1: plug the far layer in (null = out) */setFar(f:FarHook|null){farL=f;},
  /** test seam */_items:()=>items,_far:()=>far};
}

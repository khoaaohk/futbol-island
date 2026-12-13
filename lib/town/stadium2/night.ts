// Stadium 2 NIGHT (N1 "night core", Dec 12 2026; spec: _recovery-nov20/stadium/NIGHT-SPEC.md section 3). PURE: no three, no DOM.
// The ONE table of night levels (`S2N`) every stadium-2 package reads, and the ONE rule (`s2NightWeight`) that turns a bowl vertex into
// the island's glow mark `uv = (weight, flag)` (lib/graphics/machineNightGlow.ts: flag 1000 = the surface's own colour x w, 2000 = the
// warm lamp white x w). The shared paint's patch multiplies it by the island's night factor: 0 by Day AND at Sunset (owner Dec 9: no
// lights at Sunset), so nothing here can change the day or the Sunset frame. Every weight is two-decimal (fract(w*100) stays outside
// the .25-.75 comic-dusk band, machineNightGlow.ts:32-36).
// INTERFACE (shared with N2 / N3 / N4, who code against _recovery-nov20/stadium/night/S2N-stub.ts): names are never renamed, only added.

/** Glow flags (= machineNightGlow.ts MACHINE_GLOW_FLAG / MACHINE_GLOW_WARM_FLAG; repeated here so this file stays import-free). */
export const S2N_OWN=1000,S2N_WARM=2000;
/** A glow mark: [weight, flag]; [0,0] = unlit. */
export type S2Mark=readonly [number,number];
export const S2N_NONE:S2Mark=[0,0];

/** Section 3 of the spec: every night level of the new bowl, its land and its openings. [start values]: tuned by the pixel tests. */
export const S2N={
 /** The only warm (linear) = MACHINE_GLOW.warm: lamps, strips, windows, spill. */
 warm:[1,.82,.58] as readonly [number,number,number],
 /** Cool floodlight white = the surface's own colour (flag 1000). */
 floodFlag:S2N_OWN,warmFlag:S2N_WARM,
 /** Brand green frames at night (existing entrances.ts GLOW_NIGHT; unchanged). */
 brandGreen:1.5,
 /** Indoors (ring, halls, passages, tunnels, mid concourse, shop rooms, VIP box): own colour. */
 indoor:{wall:.40,floor:.32,ceiling:.40},/* round3-merge (owner picture 1 (e): the ring's walls read cold grey at night): the walls' own colour carries more (was .30 / .26 / .34) */
 /** Ceiling light strips (the 'lamp' role): warm. */
 strip:1.2,
 /** Stall / counter fronts, shop-room walls, VIP box interior: own colour. */
 counter:.45,
 /** Indoor signs + colour bands (= wall, so they stop floating). */
 sign:.40,/* = indoor.wall (round3-merge) */
 /** Pitch: the turf's total emissive share at the centre / at the touchline + corner (falloff smoothstep(.45,1,e), e = |(x/36, z/55)|). */
 turfMid:.72,turfEdge:.34,/* round3-R2 (audit #9: from the air the pitch was the darkest surface in the bowl): .66 / .32 -> .72 / .34 *//* night-merge (with N4's banks: the pitch spot +36 %): centre / corner 1.20 at .62 / .34 -> .66 / .32 *//* N1 tuned (.40 -> .34): the first build measured centre / corner 1.17 (< 1.25) */
 /** N1 (added): the mown stripes (the paint pieces on the grass) take this share of the turf's level, so the stripes still read */
 turfStripe:.9,/* round3-R2: measured (N1 air, 10 bands): .64 = stripes flat at night (-0.9 lum vs the turf), the spec's .52 = INVERTED (-5.5: darker than the turf, by day they are +9 lighter); .90 keeps the day's sign (light stripes) *//* night-merge: .75 left the stripes almost gone next to the banks' spot; .64 (corner stripe .32 x .64 = .20 >= the plain fill) */
turfFall:[.45,1] as readonly [number,number],turfHalf:[36,55] as readonly [number,number],
 /** Stands (pitch-facing faces): s2StandW(h) = front x (1 - smoothstep(0, top, h))^pow; crowd cards x card. */
 stand:{front:.4,top:26,pow:1.5,card:1.15},/* N1 tuned (.34 -> .40): front rows ~ their daytime shade (first build: 145 vs day 155) */
 /** Rooftop, outer rim, facade above 6 m: unlit. */
 roof:0,facadeUnlitAbove:6,
 /** Facade foot wash: warm, .12 at the foot -> 0 at 5 m. */
 wash:{w:.12,top:5},
 /** Windows: lit panes warm .90; every other pane .12 warm (never a black hole); rows (m above the base). */
 window:{lit:.95,litLow:.55/* round3-R2 (A-07 night: lit panes flat cream): .70 / .90 -> .55 at the sill / .95 at the head *//* night-merge: lit panes grade .70 at the sill -> .90 at the head (a room lit from its ceiling, not a flat square; +0 triangles) */,dim:.05/* round3-R2 (A-07 night: dim panes read tan, the facade lit everywhere): .12 -> .05 (dark with bright rows) */,rows:[[11.6,13.8],[18.4,21.4]] as readonly (readonly [number,number])[]},
 /** Window clusters per side, counted outward from each gate / the side's centre (1 = lit), repeating; corners' 2 bays dark. */
 windowPattern:{top:[1,1,0,1,0,0],low:[0,1,1,0,0,0],cornerDark:2,eastSignLit:3},
 /** Labels (stadium sign, gate names, fascia marks, pitch boards, screen backs): emissiveIntensity = label x night, emissive #ffe1aa. */
 label:.85,labelEmissive:0xffe1aa,
 /** Concourse signs: emissiveIntensity = ringSign x night. */
 ringSign:.6,
 /** Shop fronts: material.color = lerp(white, shop, night) (cap where the white stripe reaches 245, spec R6). */
 shop:[2.2,1.95,1.6] as readonly [number,number,number],
 /** VIP glass band: warm. */
 vip:.7,
 /** A lamp pool under each real post (the town's park lamp, comicPlaza.ts:224): glowSpot r / halo; lamp head height. */
 lampPool:{r:5.2,halo:.85,head:4.2},
 /** Gate spill: 3 spots on the gate axis: radius = share x gate width, at these metres out. */
 gateSpill:{r:[.9,.75,.55],out:[1.5,5,9]},
 /** Main Entrance spill: radius (m) at metres out; canopy soffit 1.2 warm (existing), canopy front edge strip .60 warm. */
 mainSpill:{r:[7,5.5,4],out:[3,8,13],soffit:1.2,edge:.6},
 /** Tunnel + passage mouths onto the apron: radius at metres out. */
 mouthSpill:{r:[3.2,2.4],out:[1.5,4.5]},
 /** Shop fronts: 3 spots a shop. */
 shopSpill:{n:3,r:3.2,out:1.6},
 /** Globe: water face own colour, kiosk fronts, 1 spot r = spot x plinth radius. */
 globe:{water:.35,kiosk:.45,spot:1.2},
 /** Floodlight banks (N4): 4 on the east rim + 4 on the west at a = +-13 / +-39 m; size; struts; lower edge over the rim floor; tilt;
  *  the lens halo = the mast halo x halo. */
 bank:{a:[-33,-11,11,33]/* night-merge: was +-13 / +-39: the outer banks stood over the rim stairs (a 40 east deck stair, -44 rim stair) and hid the climber from the stair camera (stadium2-interior stair-upper 0.5 s); evenly 22 m apart, the outer edges at +-39 */,w:8,h:2.4,d:.35,strut:.25,clear:2.6,tilt:38,halo:1.6},
 /** Rim band (crown): 0 = unlit (D1 default; option B .15 = a lit LED line). */
 crown:.15,/* round3-R2 (owner decision D1 = the art director's recommendation: a thin lit LED line). THE ONE LINE to turn it off: crown:0 */
} as const;

/** Stand weight by height above the bowl floor (m): front row .34, 7.5 m ~.24, 11 m ~.17, 18 m ~.07, top row ~.01 (2 decimals). */
export function s2StandW(h:number):number{const {front,top,pow}=S2N.stand,t=Math.min(1,Math.max(0,h/top)),s=t*t*(3-2*t);return r2(front*Math.pow(1-s,pow));}
/** Pitch emissive share at local (x, z) from the bowl centre: turfMid in the middle -> turfEdge at the touchline / corners. */
export function s2TurfShare(x:number,z:number):number{const [a,b]=S2N.turfHalf,[e0,e1]=S2N.turfFall,e=Math.hypot(x/a,z/b),t=Math.min(1,Math.max(0,(e-e0)/(e1-e0))),s=t*t*(3-2*t);return S2N.turfMid+(S2N.turfEdge-S2N.turfMid)*s;}
/** Two decimals, the comic-dusk band avoided (fract(w*100) is 0 for a two-decimal weight). */
export function r2(w:number):number{return Math.round(w*100)/100;}

/** What the rule needs to know about a vertex (the mount's paint() fills it). */
export type S2NightInput={
 /** normal y (-1 underside / ceiling, 0 wall, 1 floor / top) */ny:number;
 /** height above the bowl's base (m) */h:number;
 /** part kind (parts.ts Part.kind) */kind:string;
 /** the role colour the palette gave the piece (s2Tone) */tone:number;
 /** the face looks away from the pitch on the outer wall */outward:boolean;
 /** the triangle's centroid is inside (s2Indoor) */indoor:boolean;
 /** the face looks toward the pitch inside the bowl (seats, treads, parapets, cards, wing walls) */facesPitch:boolean;
 /** optional role hint: 'strip' (ceiling light), 'counter', 'sign', 'window', 'turf', 'crown' */role?:string;
};

/** THE rule: one bowl vertex -> its glow mark. Pure; every weight two-decimal. */
export function s2NightWeight(i:S2NightInput):S2Mark{
 const role=i.role;
 if(role==='strip')return [S2N.strip,S2N_WARM];
 if(role==='crown')return S2N.crown>0?[S2N.crown,S2N_OWN]:S2N_NONE;
 if(i.indoor){
  if(role==='counter')return [S2N.counter,S2N_OWN];
  if(role==='sign')return [S2N.sign,S2N_OWN];
  return [i.ny<-.5?S2N.indoor.ceiling:i.ny>.5?S2N.indoor.floor:S2N.indoor.wall,S2N_OWN];
 }
 if(i.outward){
  if(i.h<S2N.wash.top&&i.ny>-.5&&i.ny<.5){const w=r2(S2N.wash.w*(1-Math.max(0,i.h)/S2N.wash.top));return w>0?[w,S2N_WARM]:S2N_NONE;}
  return S2N_NONE;
 }
 if(i.facesPitch){const w=r2(s2StandW(i.h)*(i.kind==='card'?S2N.stand.card:1));return w>0?[w,S2N_OWN]:S2N_NONE;}
 return S2N_NONE;
}

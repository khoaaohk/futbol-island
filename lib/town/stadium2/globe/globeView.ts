// week-W1 (audit Dec 14 F1: "the World Globe swallows the camera": on the north plaza round (-172, -128) the follow camera, which hangs
// ~23 m up behind the walker, sat INSIDE the 22 m hologram sphere: on a phone the whole screen was the green dotted shell; on desktop the
// sphere covered a third of the view). Pure (no three.js; Node tests run it): the globe's see-through rule, ONE analytic sphere test a
// frame while the globe is in range (globe.ts update(): no raycast, no new program / material / texture; the uFade uniform the sphere +
// glow programs already read).
//  - the CAMERA inside the sphere or within GLOBE_VIEW.inM m of its surface: the shell, land, wordmark band, pills, points and arcs fade
//    to 0 (uFade 1: the sphere is not drawn at all); it comes back once the camera is outM m out (hysteresis: no flicker at the edge);
//  - the sphere BETWEEN the camera and the walker (the segment camera -> hips / chest / head passes within segIn m of the surface):
//    see-through (uFade GLOBE_VIEW.see); back once that is past segOut m. X5 (Dec 15 2026, WEEK-AUDIT-2 #11 + TWEAK-2): at .85 the ONE
//    dither threshold (globe.ts: shell, band lettering and pills alike) left 15 % of every fragment, so 4 m dotted letters ("FUT", "ND",
//    "MINUTES") crossed ~40 % of a phone screen at the pool rim, a dot pattern at night. The shader has no per-part fade (a constant-only
//    job), so `see` is 1: in the way, the globe steps aside like the camera-inside case (sphere + points / arcs not drawn, -2 draws) and
//    comes back in ~0.3 s once the walker is clear. Seen from outside (state 0) nothing changes;
//  - the fade moves at most 1 / rampS a second (0 -> 1 in ~0.3 s: no pop, and no frame-rate dependence).
export const GLOBE_VIEW={inM:2,outM:3,segIn:1.5,segOut:2.5,see:1/* X5 (Dec 15 2026, WEEK-AUDIT-2 #11): was .85; see below */,rampS:.3,/** the walker's hips / chest / head over their feet (m) */body:[.7,1.05,1.55] as readonly number[]} as const;
/** 0 clear, 1 between (see-through), 2 camera inside (gone) */
export type GlobeViewState=0|1|2;
/** Which state the camera / walker pair is in (sphere centre c, radius r; feet at (px, py, pz)), with hysteresis from `prev`. */
export function globeViewState(cx:number,cy:number,cz:number,sx:number,sy:number,sz:number,r:number,px:number,py:number,pz:number,prev:GlobeViewState):GlobeViewState{
 const V=GLOBE_VIEW,dc=Math.hypot(cx-sx,cy-sy,cz-sz);
 if(dc<r+(prev===2?V.outM:V.inM))return 2;
 const lim=r+(prev>=1?V.segOut:V.segIn);
 for(const h of V.body){const dx=px-cx,dy=py+h-cy,dz=pz-cz,l2=dx*dx+dy*dy+dz*dz||1,t=Math.max(0,Math.min(1,((sx-cx)*dx+(sy-cy)*dy+(sz-cz)*dz)/l2));
  if(Math.hypot(cx+dx*t-sx,cy+dy*t-sy,cz+dz*t-sz)<lim)return 1;}
 return 0;}
/** the uFade target of a state */
export const globeFadeTarget=(s:GlobeViewState)=>s===2?1:s===1?GLOBE_VIEW.see:0;
/** one frame of the fade toward its target (dt s; clamped so a stalled tab does not jump twice) */
export function globeFadeStep(f:number,target:number,dt:number){const m=Math.min(.1,Math.max(0,dt))/GLOBE_VIEW.rampS;return f<target?Math.min(target,f+m):Math.max(target,f-m);}
// Y7 (Dec 15 2026, owner: "from far away, i should see a faint hologram of the globe"): the FAR VIEW's distances (camera to the sphere's
// centre, m) and the cross-fade with the real globe (globeFar.ts draws the far view; globe.ts the real one). Pure (Node tests).
//  - `band`: the real globe is fully shown at <= band[0] and fully faded (not drawn) at >= band[1]; between, its dither fade is the
//    linear share (globeDistFade), eased by the same clock as the see-through rule (no pop when it is first shown mid-band);
//  - the far view's strength = the real globe's own distance fade (globeFarLink.near, set by globe.ts every frame while it is shown),
//    or 1 while there is no shown real globe (not mounted yet, still compiling, let go): never both at full, never neither;
//  - `fog`: fades out before the island's far fog (camera far 500, fog 440..500: the disc takes the fog, additive: gone before it adds any), `close`: never drawn within r + close m of the centre;
//  - `level`: the day strength (additive), x (1 + night x `night`) at night (slightly brighter, not a glare).
//  - `fadeS`: the distance fade moves at most 1 / fadeS a second (a slower clock than the see-through rule's 0.3 s): crossing the band it
//    follows the distance; where the real globe is first shown INSIDE the band's near end (from the town the shops' hook, and with it the
//    globe, only starts west of x = -60: ~105 m out) the two cross-fade over ~1 s instead of popping;
export const GLOBE_FAR={band:[150,200] as readonly [number,number],fog:[400,455] as readonly [number,number],close:6,level:.6,night:.2,fadeS:1} as const;
/** one frame of the distance fade toward its target (dt s; clamped like globeFadeStep) */
export function globeDistStep(f:number,target:number,dt:number){const m=Math.min(.1,Math.max(0,dt))/GLOBE_FAR.fadeS;return f<target?Math.min(target,f+m):Math.max(target,f-m);}
/** what the real globe tells the far view: its distance fade (0 shown .. 1 gone), or -1 = no real globe shown */
export const globeFarLink={near:-1};
/** REL-10 (owner Dec 19: "make sure the strong devices show the full globe at all times"): on the strong tier (camViews tier.ts: the
 *  whole island drawn) the camera views runtime sets globalThis.__fiGlobeFull; then the real globe is mounted from load (stadium2Land /
 *  mount.ts s2Stores), never dropped, never faded by distance, its rim / screens / points / water drawn at any distance, and the far
 *  disc stays at 0 (globeFarLink.near = 0). Off (T-MID / T-WEAK, or no camera views) = the rules above, unchanged. */
/** REL-10: the full globe's distance-fade target: 0 (fully drawn) out to GLOBE_FAR_LOW.pull x the camera's far plane; past it (the far
 *  sea, beyond what the camera draws at all) the far disc's pulled-in picture takes over through the usual 1 s cross-fade. Pure. */
export const globeFullFade=(d:number,camFar:number)=>d>GLOBE_FAR_LOW.pull*camFar?1:0;
export const globeFull=()=>{try{return (globalThis as {__fiGlobeFull?:boolean}).__fiGlobeFull===true;}catch{return false;}};
const clamp01=(v:number)=>v<0?0:v>1?1:v;
/** the real globe's distance-fade target at camera distance d (0 = fully shown, 1 = not drawn) */
export const globeDistFade=(d:number)=>clamp01((d-GLOBE_FAR.band[0])/(GLOBE_FAR.band[1]-GLOBE_FAR.band[0]));
/** the far view's opacity at camera distance d, given the real globe's fade (`near`, -1 none) and the night factor (0..1) */
export function globeFarOpacity(d:number,near:number,night:number,r:number){if(d<r+GLOBE_FAR.close)return 0;const F=GLOBE_FAR;
 const k=near<0?1:clamp01(near),fog=1-clamp01((d-F.fog[0])/(F.fog[1]-F.fog[0]));return F.level*k*fog*(1+F.night*clamp01(night));}
/** CAM-FIX-6 (D; owner Dec 18, flying in Behind you from Coral Cay ~1000 m out: "the globe needs to be seen from this far away, but the
 *  detail can be simplified"): with a camera view other than Original drawing (camViews: globalThis.__fiCamFar.far > 0) the far view is a
 *  LANDMARK: the low views' camera reaches 1000-2000 m, so the old cut before the island's 440-500 m fog would hide it from most of the
 *  island. Same strength as Original up to fog[0] (never brighter), then a gentle haze (x (1 - haze) at `max`) and a fade to 0 over
 *  [max, max + fade] (past the far sea). The camera views' own linear haze (content.ts) is not applied to the disc (it would turn the
 *  additive disc into a sky-coloured blob): this distance fade is its haze. Beyond `pull` x the camera's far plane it is drawn pulled in
 *  along the line of sight and scaled by the same factor (globeFar.ts): the same picture, never cut by the far plane. Pure (tests). */
export const GLOBE_FAR_LOW={haze:.35,max:2200,fade:300,pull:.85} as const;
export function globeFarLowOpacity(d:number,near:number,night:number,r:number){if(d<r+GLOBE_FAR.close)return 0;const F=GLOBE_FAR,L=GLOBE_FAR_LOW;
 const k=near<0?1:clamp01(near),h=1-L.haze*clamp01((d-F.fog[0])/(L.max-F.fog[0])),out=1-clamp01((d-L.max)/L.fade);return F.level*k*h*out*(1+F.night*clamp01(night));}

// week-W1 (audit Dec 14 F1: "the World Globe swallows the camera": on the north plaza round (-172, -128) the follow camera, which hangs
// ~23 m up behind the walker, sat INSIDE the 22 m hologram sphere: on a phone the whole screen was the green dotted shell; on desktop the
// sphere covered a third of the view). Pure (no three.js; Node tests run it): the globe's see-through rule, ONE analytic sphere test a
// frame while the globe is in range (globe.ts update(): no raycast, no new program / material / texture; the uFade uniform the sphere +
// glow programs already read).
//  - the CAMERA inside the sphere or within GLOBE_VIEW.inM m of its surface: the shell, land, wordmark band, pills, points and arcs fade
//    to 0 (uFade 1: the sphere is not drawn at all); it comes back once the camera is outM m out (hysteresis: no flicker at the edge);
//  - the sphere BETWEEN the camera and the walker (the segment camera -> hips / chest / head passes within segIn m of the surface):
//    see-through (uFade GLOBE_VIEW.see: ~15 % of the shell's fragments left); back once that is past segOut m;
//  - the fade moves at most 1 / rampS a second (0 -> 1 in ~0.3 s: no pop, and no frame-rate dependence).
export const GLOBE_VIEW={inM:2,outM:3,segIn:1.5,segOut:2.5,see:.85,rampS:.3,/** the walker's hips / chest / head over their feet (m) */body:[.7,1.05,1.55] as readonly number[]} as const;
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

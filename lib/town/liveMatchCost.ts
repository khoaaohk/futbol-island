// Live-match cost (Nov 30 2026, owner: "when passing the stadium or near it, the game slows down", "it seems to slow down with the
// screen to show the live play and replay"). LIVE-MATCH-COST-NOV30.md. The pure rules, shared by fieldRuntime.ts (players) and
// stadiumFeed.ts (the big screen's back face):
//  1. far players: a match player under MATCH_FAR_PX css px tall draws the light body (beanSkin beanFarGeometry: same silhouette,
//     kit, number and the same frame's pose from the same data row), with hysteresis so nobody flickers between the two;
//  2. shadows, the exact way: a match player casts only when its shadow footprint (its bounds swept along the sun onto the pitch)
//     can land inside the view (and inside the sun's shadow box); far players cast with the light body;
//  3. the feed: renders only while the player is watching (the screen big in the view, or standing still / seated), 8 fps on a
//     moving phone, 12 when still (heat tier 2+ stays 6), the TV picture only (pitch, ball, players, goals, the stand behind).
// Dev A/B (dev server only, like comicTrim): `&dev_trim=0` every trim off; `&dev_trim_matchfar=0`, `&dev_trim_matchcast=0`,
// `&dev_trim_feedwatch=0`, `&dev_trim_feedlite=0` one part off; `&dev_matchlod=near|far` forces every match player near / far.
// All four act in BOTH looks: the far body is exact up to facets under half a device pixel, the shadow skip is exact.
import * as T from 'three';
import {comicDevFlag} from '../graphics/comicLook';

export type LiveMatchTrim='matchfar'|'matchcast'|'feedwatch'|'feedlite';
export function liveMatchTrim(name:LiveMatchTrim):boolean{return comicDevFlag('trim')!=='0'&&comicDevFlag('trim_'+name)!=='0';}
/** Dev switch for the animation audit: every match player near or far (null = auto). */
export function forcedMatchLod():'near'|'far'|null{const v=comicDevFlag('matchlod');return v==='near'||v==='far'?v:null;}

/** The far body below `far` css px tall, back to the near body above `near` (hysteresis band). A bean is ~1.7 m tall; on a phone
 *  (40° fov, 852 css px high) 40 px is ~50 m away. At 40 css px (120 device px at ratio 3) the light body's facets differ from the
 *  near body's by under half a device pixel (body 16 sides: r·(1 − cos 11.25°) ≈ 0.4 px; limbs 6 sides ≈ 0.5 px). */
export const MATCH_FAR_PX={far:40,near:46,height:1.7} as const;
/** The camera's focal length in css px (projected height = focal · metres / depth). */
export function focalPx(fovDeg:number,viewportHeight:number){return viewportHeight/2/Math.tan(fovDeg*Math.PI/360);}
/** Next far / near state from the projected height (css px). */
export function pickFar(wasFar:boolean,px:number){return wasFar?!(px>MATCH_FAR_PX.near):px<MATCH_FAR_PX.far;}

/** A match player's bounds: a sphere round the root at `y + BODY.y` of radius BODY.r covers a standing bean (1.9 m with hands up),
 *  a kick's reach, a keeper's full-stretch dive and the sunset-lean of the rig. */
export const PLAYER_BODY={y:1,r:1.7} as const;
/** Below this sun height (direction's y) shadows are long enough that the footprint test keeps everything (night lamps, sunrise). */
export const LOW_SUN_Y=.08;
/**
 * The shadow footprint of a player's bounds sphere (centre c, radius r) on the plane y = ground, for a sun in direction `toSun`
 * (unit, pointing at the sun): the box round the sphere and the sphere's shadow end (the ray from the sphere's TOP along −toSun to
 * the ground). The shadow lies inside that box (a convex sweep of the sphere down to the plane). Null when the sun is too low
 * (no bound: the caller keeps the player as a caster).
 */
export function shadowFootprint(c:T.Vector3,r:number,ground:number,toSun:T.Vector3,out:T.Box3):T.Box3|null{
 if(!(toSun.y>LOW_SUN_Y))return null;
 const t=Math.max(0,c.y+r-ground)/toSun.y,ex=c.x-toSun.x*t,ez=c.z-toSun.z*t;
 out.min.set(Math.min(c.x,ex)-r,Math.min(ground,c.y-r),Math.min(c.z,ez)-r);out.max.set(Math.max(c.x,ex)+r,c.y+r,Math.max(c.z,ez)+r);
 return out;
}

// ---- 3. the stadium feed ----
/** The screen counts as watched when its picture covers at least this share of the view (≈ 120 × 68 css px on a 393 × 852 phone:
 *  the picture reads as a TV, not a far billboard). */
export const FEED_WATCH_COVER=.025;
/** Standing still: the camera moved less than this (m/s) for FEED_STILL.seconds (the follow camera's idle drift stays under it;
 *  walking is 4+ m/s). */
export const FEED_STILL={speed:.9,seconds:.6} as const;
/** While nobody watches, the last picture holds this long (s), then the still card shows (a frozen match would read as broken). */
export const FEED_HOLD_S=3;
/** Phone feed rates: watching still / seated, watching while moving (the screen big in view), heat tier 2+. */
export const FEED_PHONE_FPS={still:12,moving:8,hot:6} as const;
export type FeedWatch='still'|'moving'|'none';
export function feedWatch(o:{cover:number;still:boolean;seated:boolean}):FeedWatch{
 if(o.seated||o.still)return 'still';
 return o.cover>=FEED_WATCH_COVER?'moving':'none';
}
export function feedPhoneFps(watch:FeedWatch,tier:number){return tier>=2?FEED_PHONE_FPS.hot:watch==='moving'?FEED_PHONE_FPS.moving:FEED_PHONE_FPS.still;}
/** The share of the view (0–1) a world rectangle covers: its four corners projected (clip space), the quad's area clipped to the
 *  screen by bounding box (a fast upper bound that is exact for a face-on screen). 0 when any corner is behind the camera plane. */
const tmp=new T.Vector3();
export function screenCover(corners:readonly T.Vector3[],viewProj:T.Matrix4){
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;const px:number[]=[],py:number[]=[];
 for(const c of corners){tmp.copy(c).applyMatrix4(viewProj);const w=c.x*viewProj.elements[3]+c.y*viewProj.elements[7]+c.z*viewProj.elements[11]+viewProj.elements[15];if(!(w>0))return 0;px.push(tmp.x);py.push(tmp.y);}
 // polygon area (shoelace) in NDC, scaled by the clipped bbox share
 let a=0;for(let i=0;i<px.length;i++){const j=(i+1)%px.length;a+=px[i]*py[j]-px[j]*py[i];}a=Math.abs(a)/2;
 for(let i=0;i<px.length;i++){x0=Math.min(x0,px[i]);x1=Math.max(x1,px[i]);y0=Math.min(y0,py[i]);y1=Math.max(y1,py[i]);}
 const bw=x1-x0,bh=y1-y0;if(!(bw>0&&bh>0))return 0;
 const cw=Math.max(0,Math.min(1,x1)-Math.max(-1,x0)),ch=Math.max(0,Math.min(1,y1)-Math.max(-1,y0));
 return Math.min(1,a*(cw*ch)/(bw*bh)/4);// NDC screen area is 4
}

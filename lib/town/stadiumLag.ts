// Stadium lag fixes (Dec 2 2026, _recovery-nov20/STADIUM-LAG-DEC2.md "fixes"): the pure rules behind the lag_feed / lag_lights /
// lag_matchidle / lag_stadheat / lag_stadres switches (lib/lagSwitches.ts: feed, lights, matchidle, stadheat default ON; feedfps, stadres OFF). No three.js, no DOM: Node tests read them
// on fixed inputs (tests/stadium-lag.cjs). The wiring lives in stadiumFeed.ts, fieldLighting.ts, fieldRuntime.ts, heatTier.ts and
// islandHeat.ts; with every switch off none of it runs.
import {STADIUM} from './westParkLayout';

// ---- the stadium area (lag_stadheat, lag_stadres) ----
/** The stadium area: the bowl plus this many metres past its walls (the floodlight pool's range, fieldLighting STADIUM_POOL_RANGE):
 *  in at 60 m, out at 75 m (hysteresis: no flapping at the line). */
export const STADIUM_AREA={enter:60,leave:75} as const;
/** In the stadium area this frame, given last frame's answer. */
export function stadiumArea(inside:boolean,x:number,z:number){
 const m=inside?STADIUM_AREA.leave:STADIUM_AREA.enter;
 return Math.abs(x-STADIUM.x)<=STADIUM.bowlW/2+m&&Math.abs(z-STADIUM.z)<=STADIUM.bowlL/2+m;
}
/** lag_stadres: the sharp ratio a phone draws at inside the stadium area while a match is on (only phones ABOVE it are touched). */
export const STADIUM_RES_CAP=2.0;
/** The ratio limit for lag_stadres: 2.0 inside the area during a match, else none. */
export const stadiumResLimit=(on:boolean,inside:boolean,live:boolean)=>on&&inside&&live?STADIUM_RES_CAP:Infinity;

// ---- the heat re-check (lag_stadheat): ThermalGovernor.zoneChange in lib/graphics/heatTier.ts (ZONE_MAX_TIER 3, ZONE_GAP_MS 30 s);
// islandHeat.stadium() feeds it stadiumArea() ----

// ---- the match while nobody watches (lag_matchidle) ----
/** In the bowl (stands, pitch, concourse) with this margin (m): "watching" also needs the pitch in the main camera's view. */
export const BOWL_MARGIN=6;
export const inBowl=(x:number,z:number)=>Math.abs(x-STADIUM.x)<=STADIUM.bowlW/2+BOWL_MARGIN&&Math.abs(z-STADIUM.z)<=STADIUM.bowlL/2+BOWL_MARGIN;
/** The stadium match is watched: the player is in the bowl and the pitch is in the main view, or the player is in / joined to it. */
/** The camera this high (m) above the bowl's ground sees over the stands into the pitch (stands top out at ~5.3 m; jetpack, hills,
 *  roofs): with the pitch in view that is watching too, wherever the player is (Dec 2 verify: no 10 Hz stepping seen from the air). */
export const BOWL_SEE_IN=8;
export const stadiumWatched=(o:{x:number;z:number;pitchInView:boolean;joined:boolean;viewing:boolean;camAbove?:number})=>o.joined||o.viewing||o.pitchInView&&(inBowl(o.x,o.z)||(o.camAbove??0)>=BOWL_SEE_IN);

// ---- the big screen feed (lag_feed) ----
/** Phone feed rates with lag_feed: watching still / seated, watching while moving, heat tier 2+ (today: 12 / 8 / 6). */
export const FEED_LAG_FPS={still:8,moving:6,hot:6} as const;
/** The picture is large enough to read: this share of the view (today's FEED_WATCH_COVER, ≈ 120 × 68 css px on a phone). Standing
 *  still alone no longer draws a far, small screen. */
export const FEED_READ_COVER=.025;
export type FeedLagWatch='still'|'moving'|'none';
export function feedLagWatch(o:{cover:number;still:boolean;seated:boolean}):FeedLagWatch{
 if(o.seated)return 'still';
 if(o.cover<FEED_READ_COVER)return 'none';
 return o.still?'still':'moving';
}
export const feedLagFps=(watch:FeedLagWatch,tier:number)=>tier>=2?FEED_LAG_FPS.hot:watch==='moving'?FEED_LAG_FPS.moving:FEED_LAG_FPS.still;
/** No feed picture faster than this (m/s, the camera): walking and jogging keep it, a ride / flight / sprint past does not. */
export const FEED_RUN_SPEED=8;
/** A picture may render this frame: seated, or on foot (not airborne, not on a ride) and not faster than FEED_RUN_SPEED. */
export const feedMayRun=(grounded:boolean,speed:number,seated:boolean)=>seated||grounded&&speed<=FEED_RUN_SPEED;
/** Hovering still in the air (jetpack / glide, camera still for FEED_STILL) counts as on foot for the feed: a spectator hovering in
 *  front of the screen sees the live picture as before (Dec 2 verify, views-diff south view); moving through the air never does. */
export const feedFooting=(grounded:boolean,still:boolean)=>grounded||still;
/** The FIRST picture (the target, the overlay, the first render) also needs the prewarm done and the player standing still on foot
 *  or seated: flying or running past never starts the feed (SMOOTH-15-FLIGHT: a 459-647 ms first-render freeze in flight). */
export const feedMayStart=(o:{grounded:boolean;still:boolean;seated:boolean;warmed:boolean})=>o.warmed&&(o.seated||o.grounded&&o.still);
/** The prewarm starts this far (m) outside FEED_RADIUS while a match is live there, and spends at most FEED_WARM_MS a frame. */
export const FEED_WARM_AHEAD=60,FEED_WARM_MS=4;
/** Render-target sizes per device (all devices, owner Dec 2: "apply to all devices"): full = today's size, small = one step down
 *  for a screen that covers few pixels of the display. */
export const FEED_TARGET_SETS={phone:{full:{w:384,h:216},small:{w:256,h:144}},desktop:{full:{w:640,h:360},small:{w:384,h:216}}} as const;
export const FEED_TARGETS=FEED_TARGET_SETS.phone;
export type FeedTargetSize='full'|'small';
export const feedTargets=(phone:boolean)=>phone?FEED_TARGET_SETS.phone:FEED_TARGET_SETS.desktop;
/** Small below the small target's own height in device pixels (it is never stretched), full again 22 % above it (hysteresis). A close
 *  screen on a 2.0 phone (~187 px) keeps today's full picture. */
export const FEED_TARGET_PX={smallBelow:144,fullFrom:176} as const;
/** The picture's height on the display (device px) from its view share (16:9 picture, buffer w × h). */
export const feedPixelHeight=(cover:number,bufferW:number,bufferH:number)=>Math.sqrt(Math.max(0,cover)*bufferW*bufferH*9/16);
export function feedTargetSize(current:FeedTargetSize,pxHeight:number,phone=true):FeedTargetSize{
 const below=feedTargets(phone).small.h,from=Math.round(below*1.22);
 if(current==='full')return pxHeight<below?'small':'full';
 return pxHeight>=from?'full':'small';
}

// ---- the night floodlights (lag_lights) ----
export type SpotSpec={px:number;py:number;pz:number;tx:number;ty:number;tz:number;angle:number;penumbra:number;decay:number;distance:number;intensity:number};
/** The pitch the pool lights (fieldLighting FieldEntry, flattened): centre, ground height, size, the masts' reach and height. */
export type PoolPitch={x:number;z:number;ground:number;elevation:number;width:number;length:number;height:number;reachX:number;reachZ:number;futsal:boolean};
/** Today's four pooled spots (fieldLighting place()), as data. */
export function fourPoolSpots(p:PoolPitch):SpotSpec[]{
 const y=p.elevation+p.height,strength=Math.pow(Math.hypot(p.reachX,p.reachZ,p.height),2)*.85*(p.futsal?.82:.5),out:SpotSpec[]=[];
 for(let i=0;i<4;i++){const hand=i%2?1:-1,end=i<2?-1:1;
  out.push({px:p.x+hand*p.reachX,py:y,pz:p.z+end*p.reachZ,tx:p.x-hand*p.width*.12,ty:p.ground,tz:p.z-end*p.length*.12,angle:1.18,penumbra:.72,decay:2,distance:Math.hypot(p.width,p.length)+p.height+15,intensity:strength});}
 return out;
}
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** Irradiance on an up-facing ground point from one spot (three.js r169 punctual spot: cone smoothstep × distance falloff × N·L). */
export function spotIrradiance(s:SpotSpec,x:number,y:number,z:number){
 const lx=s.px-x,ly=s.py-y,lz=s.pz-z,d=Math.hypot(lx,ly,lz);if(!(d>0))return 0;
 const ax=s.tx-s.px,ay=s.ty-s.py,az=s.tz-s.pz,al=Math.hypot(ax,ay,az)||1;
 const cosA=(-lx*ax-ly*ay-lz*az)/(d*al),cone=smooth(Math.cos(s.angle),Math.cos(s.angle*(1-s.penumbra)),cosA);
 let fall=1/Math.max(Math.pow(d,s.decay),.01);if(s.distance>0){const k=Math.max(0,Math.min(1,1-Math.pow(d/s.distance,4)));fall*=k*k;}
 return s.intensity*cone*fall*Math.max(0,ly/d);
}
/** Mean irradiance over a grid on the pitch (nx × nz points, edges included). */
export function meanIrradiance(spots:readonly SpotSpec[],p:PoolPitch,nx=7,nz=9){
 let sum=0;for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=p.x+(i/(nx-1)-.5)*p.width,z=p.z+(j/(nz-1)-.5)*p.length;for(const s of spots)sum+=spotIrradiance(s,x,p.ground,z);}
 return sum/(nx*nz);
}
/** lag_lights: ONE spot high over the pitch centre that covers the whole pitch inside its full-strength cone (no distance decay inside
 *  its range), its intensity set so the pitch's MEAN brightness equals the four pooled spots'. */
export const SINGLE_SPOT={lift:1.3,penumbra:.35,maxAngle:1.2} as const;
export function singlePoolSpot(p:PoolPitch):SpotSpec{
 const half=Math.hypot(p.width,p.length)/2,h=Math.max(p.height,half*SINGLE_SPOT.lift),py=p.elevation+h,drop=py-p.ground;
 const angle=Math.min(SINGLE_SPOT.maxAngle,Math.atan(half/drop)/(1-SINGLE_SPOT.penumbra)+.04);
 const s:SpotSpec={px:p.x,py,pz:p.z,tx:p.x,ty:p.ground,tz:p.z,angle,penumbra:SINGLE_SPOT.penumbra,decay:0,distance:drop/Math.cos(angle)*1.25,intensity:1};
 const unit=meanIrradiance([s],p);s.intensity=unit>0?meanIrradiance(fourPoolSpots(p),p)/unit:0;
 return s;
}

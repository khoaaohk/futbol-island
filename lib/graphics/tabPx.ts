/** lag_tabpx + lag_tabwater (TABPX-DEC6.md, Dec 6 2026). lag_tabpx ON by default since Dec 6 2026 (FLIPS-DEC6.md: real iPad A16, every
 *  activity >= 29 fps at heat tier 0, swim 12 -> 30, fishing 14 -> 30); `&lag_tabpx=0` restores today's ladder. lag_tabwater DARK.
 *  The real iPad (A16, 1180x730 CSS landscape, dpr 2; REAL-IPAD-NIGHT-DEC5.md shifts 1-2) draws today's tablet path at 2.0 standing /
 *  1.75 moving (3.45 / 2.64 MP): fly 23 fps, swim 12, fishing 14, heat tier 0 -> 3. Fixed-ratio sweep: 1.25 (1.35 MP) holds every land
 *  activity at 29.3-30 fps with tier 0; water needs 1.0 (0.86 MP) for 30 (or 1.25 with the still water of the hot tiers).
 *  So a TABLET (below) gets a PIXEL BUDGET in megapixels, turned into a ratio from its own viewport (any size / orientation):
 *    land (standing AND moving: no moving step) TABPX_LAND_MP, water (swim / duck-dive / reef room / rod out) TABPX_WATER_MP,
 *    ratio = sqrt(MP / CSS viewport area), floored to 1/16, clamped 1.0-2.0, and NEVER above today's rung (min with the ladder).
 *  The heat governor still steps down from the budget (TABPX_TIER_STEP per tier, same 1.0 floor) and lag_px / swimres / fishres
 *  compose (each is a min). `&res=` (a fixed ratio) wins over all of it, as today.
 *  lag_tabwater: the tablet keeps the LAND budget ratio in the water and draws the still water of the hot tiers instead (no wave /
 *  ripple animation, no glitter / caustics, still ponds; Town decides which effects; the list is in TABPX-DEC6.md).
 *  TABLET = coarse pointer (touch-first) AND lib/analytics/deviceFamily.ts says ipad / ipad_large / android_tablet: iPad UA or iPadOS
 *  reporting as a Mac with touch (maxTouchPoints > 1), or an Android UA whose screen short side is >= 600 CSS px. Never an iPhone, an
 *  Android phone (short side < 600), or a desktop / laptop (fine pointer, or no iPad / Android UA). */
import {lagOn} from '../lagSwitches';
import {deviceFamily} from '../analytics/deviceFamily';

export const TABPX_LAND_MP=1.35,TABPX_WATER_MP=.86,TABPX_MIN=1,TABPX_MAX=2,TABPX_QUANT=16;
/** Ratio multiplier per heat tier (0..4) on the tablet budget: tiers 0-1 keep it, 2 / 3 / 4 step 10 / 20 / 30 % (then the 1.0 floor). */
export const TABPX_TIER_STEP:readonly number[]=[1,1,.9,.8,.7];
/** URL MP overrides are accepted in this range (device sweeps). */
export const TABPX_MP_RANGE=[.3,4] as const;
export type TabDevice={ua:string;coarse:boolean;w:number;h:number;maxTouch?:number};
export function isTablet(d:TabDevice):boolean{
 if(!d.coarse)return false;const f=deviceFamily({ua:d.ua,coarse:d.coarse,w:d.w,h:d.h,maxTouch:d.maxTouch}).family;
 return f==='ipad'||f==='ipad_large'||f==='android_tablet';
}
const q16=(r:number)=>Math.floor(r*TABPX_QUANT+1e-6)/TABPX_QUANT;
/** The budget ratio for `mp` megapixels over a cssW x cssH viewport at heat tier `tier` (clamped 1.0-2.0; before the min with today). */
export function tabRatio(mp:number,cssW:number,cssH:number,tier=0):number{
 const area=Math.max(1,cssW)*Math.max(1,cssH),t=Math.max(0,Math.min(4,tier|0));
 const base=q16(Math.sqrt(mp*1e6/area));
 return Math.max(TABPX_MIN,Math.min(TABPX_MAX,q16(base*TABPX_TIER_STEP[t])));
}
export const tabMp=(cssW:number,cssH:number,ratio:number)=>Math.round(cssW*cssH*ratio*ratio/1e4)/100;
export type TabCfg={land:number;water:number;still:boolean};
const mpArg=(v:string|null,d:number)=>{const n=v===null?NaN:Number(v);return Number.isFinite(n)&&n>=TABPX_MP_RANGE[0]&&n<=TABPX_MP_RANGE[1]?n:d;};
/** The switches for a tablet: null = off (not a tablet, or lag_tabpx=0 without lag_tabwater=1, or lag=0). lag_tabpx is ON by default. lag_tabwater alone
 *  implies the land budget (it keeps the land ratio in the water). `&tabpx_land=` / `&tabpx_water=` (MP) only with a switch on. */
export function tabPxConfig(d:TabDevice,q:string):TabCfg|null{
 if(!isTablet(d))return null;const px=lagOn('tabpx',q),still=lagOn('tabwater',q);if(!px&&!still)return null;
 let p:URLSearchParams;try{p=new URLSearchParams(q);}catch{p=new URLSearchParams();}
 return {land:mpArg(p.get('tabpx_land'),TABPX_LAND_MP),water:mpArg(p.get('tabpx_water'),TABPX_WATER_MP),still};
}
/** Today's rung under the budget: both numbers capped at the land budget ratio (no moving step below today's). */
export function tabClampRung(r:{sharp:number;moving:number},cap:number){return cap===Infinity?r:{sharp:Math.min(r.sharp,cap),moving:Math.min(r.moving,cap)};}

// ---- the page (browser) ----
let cfg:TabCfg|null|undefined;let vw=0,vh=0;
function viewport():[number,number]{if(vw>0&&vh>0)return [vw,vh];try{return [window.innerWidth||0,window.innerHeight||0];}catch{return [0,0];}}
/** This page's config (read once; never throws; null on the server). */
export function tabPxPage():TabCfg|null{
 if(cfg!==undefined)return cfg;
 try{if(typeof window==='undefined'){return null;}
  const n=navigator;cfg=tabPxConfig({ua:n.userAgent||'',coarse:window.matchMedia('(pointer: coarse)').matches,w:screen.width,h:screen.height,maxTouch:n.maxTouchPoints||0},window.location.search||'');}
 catch{cfg=null;}
 return cfg;
}
/** Town's canvas size (resize / rotation); 0 = use window.inner*. */
export function tabPxViewport(w:number,h:number){vw=w;vh=h;}
/** The land ratio cap at `tier` (Infinity = no budget: not a tablet / switches off / no viewport yet). */
export function tabLandCap(tier=0):number{const c=tabPxPage();if(!c)return Infinity;const [w,h]=viewport();return w>0&&h>0?tabRatio(c.land,w,h,tier):Infinity;}
/** The water ratio cap at `tier` (Infinity under lag_tabwater: the land ratio holds in the water). */
export function tabWaterCap(tier=0):number{const c=tabPxPage();if(!c||c.still)return Infinity;const [w,h]=viewport();return w>0&&h>0?Math.min(tabRatio(c.water,w,h,tier),tabRatio(c.land,w,h,tier)):Infinity;}
/** lag_tabwater on this tablet: the still water. */
export const tabStillWater=():boolean=>!!tabPxPage()?.still;
/** Beacon `tabpx:<land ratio> <water ratio> <land MP drawn> <w>x<h>` (water ratio = land under lag_tabwater); '' when off. */
export function tabPxBeacon(top:number):string{
 const c=tabPxPage();if(!c)return '';const [w,h]=viewport();if(!(w>0&&h>0))return '';
 const land=Math.min(top,tabLandCap(0)),water=Math.min(land,tabWaterCap(0));
 return `tabpx:${land} ${water} ${tabMp(w,h,land)} ${Math.round(w)}x${Math.round(h)}${c.still?' still':''}`;
}
export function tabPxResetForTest(c:TabCfg|null|undefined=undefined,w=0,h=0){cfg=c;vw=w;vh=h;}

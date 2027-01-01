// ROOF-2 (Dec 22 2026; owner: "fix the issue with landing and walking on slanted roofs"): a floor on every slanted roof that is drawn, the way
// down from it, and faces too steep to stand on. Lazy, in the camera views' chunk with roofSlope.ts (which installs it, once): no THREE,
// only type imports and footSlope.ts, so nothing here or in the table is first-load. Until the chunk is in, the island is as it was.
//
// Before: only the pitched storeys of the building kits had a floor on their slope (ROOF-1, roofSlope.ts). Through every other slanted roof
// the player fell to the ground (station houses, straw huts, the farm's pavilion, shop awnings, market stalls, welcome arches, dolmens), was
// refused a landing, or stood up to 1.7 m over the drawn roof because its box went up to the ridge (the Cay's cottages, Cafe by the Sea).
//
// ROOF_PLANES has one row per roof, measured on the built comic world (tests/roof-planes.cjs compares every row with the drawn mesh and fails
// when a building changes; `node tests/roof-planes.cjs --fit x,z,w,d` prints the row of the slanted roof in that box):
//  [x, z, w, d, lo,  a, b, c,  a, b, c, ...]  the lowest of the planes y = a dx + b dz + c inside the box, where it is at least lo
//                                             (a plane steeper than EDGE is no roof but the outline of a turned slab: beyond it is air)
//  [x, z, R, 0, lo,  r, y,  r, y, ...]        a round roof (straw): y by distance from the middle
// Install: each row becomes a landing surface that only exists from above (`overhead`: walking under it is untouched) with its own height
// s(x, z) and landing rule l(x, z). The boxes the same roof had before (its volume, strips of no-landing, stepped canopy strips) end at the
// eave, so nothing invisible is left on the slope. Everything goes through rooftopTravel's surface(), so feet, rides, the landing marker, the
// ball and the camera's ground agree.
import type {RoofJumpPlan} from './rooftopJump';import {stadiumUp} from './shoreAll/gate';
import type {TravelMode} from './travelModes';
import {createFeet,type Feet} from './footSlope';

type P2={x:number;z:number};
type Fn=(x:number,z:number)=>number;
export type RoofBox={x:number;z:number;w:number;d:number;floor?:number;top?:number;noLanding?:boolean;height?:number;steep?:boolean};
export type RoofSurf={x:number;z:number;w:number;d:number;height:number;under?:number;overhead?:boolean;hut?:P2;s?:(x:number,z:number,from?:number)=>number;l?:(x:number,z:number,from:number)=>boolean|undefined};
/** What this module needs of rooftopTravel.ts (typed here: importing it would tie this chunk to a first-load module). */
export type RoofRider={L:RoofSurf[];/** CONTACT-1: the drawn ground (Town: drawnFloor.ts drawnFloor / drawnY; no import here); absent = the walk height */drawn?:{floor:(x:number,z:number,floor:number)=>number;y:(x:number,z:number,y:number)=>number};
 state:{height:number;falling:boolean;air:boolean;recovery:number;sf?:Fn;bf?:Fn;tilt?:P2;slide?:{age:number;gx:number;gz:number}};
 jump:{active:boolean};
 surface:(x:number,z:number,from?:number)=>number;canLand:(x:number,z:number,from?:number)=>boolean;
 hooks:{at:(x:number,z:number,h:number,r:number)=>boolean;tick?:(dt:number,p:P2,v:P2,mode:TravelMode)=>RoofJumpPlan|true|null;edge?:(p:P2,v:P2,mode:TravelMode,floor:number)=>RoofJumpPlan|null;feet?:Feet}};
/** A roof the rider can stand on: f = its height at x, z, NaN beside it. */
export type RoofPiece={x:number;z:number;w:number;d:number;f:Fn};

// station houses, awnings, stalls, straw huts, cottages, sheds, kiosks, towers, arches, dolmens (what the kits' storeys do not cover)
export const ROOF_PLANES:readonly (readonly number[])[]=[[-70,87.8,8.8,1,2.804,0,-.4062,3.007],[-64,-65.7,13.6,1,2.344,0,-.4062,2.547],[-64,8.8,13.6,1,2.344,0,-.4063,2.547],[-63.95,-101.7,10.9,1,2.344,0,-.4062,2.547],[-56.2,-109,1,9.8,2.344,-.4062,0,2.547],[-56.2,-73,1,12.6,2.344,-.4062,0,2.547],[-56.2,2,1,11.6,2.344,-.4062,0,2.547],[-49,88.8,11.6,1,3.304,0,-.4062,3.507],[-37.8,52.5,1,10.6,2.344,.4062,0,2.547],[-36.3,-26,1,8,2.344,.4062,0,2.547],[-36.3,13.05,1,8.9,2.344,.4062,0,2.547],[-34.8,-73,1,12.6,2.344,.4062,0,2.547],[-30,-19.7,8,1,2.344,0,-.4063,2.547],[-30,19.8,8,1,2.344,0,-.4063,2.547],[-30,58.8,13.6,1,2.344,0,-.4062,2.547],[-29,-65.7,9.6,1,2.344,0,-.4062,2.547],[-23.7,-26,1,8,2.344,-.4063,0,2.547],[-23.7,13.05,1,8.9,2.344,-.4063,0,2.547],[-23.2,-73,1,12.6,2.344,-.4063,0,2.547],[-22.2,52.5,1,10.6,2.344,-.4062,0,2.547],[14.05,-16.2,8.9,1,2.144,0,-.4063,2.347],[32,-16.2,11.6,1,2.244,0,-.4063,2.447],[33.5,-231.5,1.6,1.6,3.236,0,-.2131,3.416],[34,-126.7,14.6,1,2.344,0,-.4062,2.547],[38.8,-23,1,11.6,2.244,-.4062,0,2.447],[42.3,-134,1,12.6,2.344,-.4062,0,2.547],[55.2,5,1,11.6,2.344,.4062,0,2.547],[62,11.8,11.6,1,2.344,0,-.4063,2.547],[63.05,-41,2.3,3.4,2.589,-.3314,.6429,3.738,-.3314,-.6429,3.738,.3314,.6429,3.638,.3314,-.6429,3.638,.8,.2663,3.568,.8,-.2663,3.568,-.6061,.2017,3.604,-.6061,-.2017,3.604,.251,.487,3.476,.251,-.487,3.476,-.251,.487,3.551,-.251,-.487,3.551],[70,114.8,17.6,1,2.344,0,-.4062,2.547],[79.8,105,1,17.6,2.344,-.4062,0,2.547],[98.4,-52.2,4.4,1,2.944,0,-.4062,3.147],[99,186.3,8.8,1,3.304,0,-.4063,3.507],[107.6,-52.2,4.4,1,2.944,0,-.4062,3.147],[109,-95.7,12.6,1,2.044,0,-.4062,2.247],[116.3,-103,1,12.6,2.044,-.4062,0,2.247],[118,186.3,8.8,1,3.304,0,-.4063,3.507],[160.5,217,9.6,6.4,3.59,-.0029,.6035,5.505,.0029,-.6035,5.545,.8093,.0039,7.495,-.8093,-.0039,7.5],[190.2,76,1,16.6,2.344,.4063,0,2.547],[194,17.5,3,1.6,7.905,0,.1206,8.015],[200,-38.2,13.6,1,2.044,0,-.4062,2.247],[200,85.3,17.6,1,2.344,0,-.4062,2.547],[200,167.3,9.8,1,2.197,0,-.4063,2.4],[202,17.5,3,1.6,7.905,0,.1206,8.015],[203.7,-74,1,11.6,2.044,.4063,0,2.247],[210,17.5,3,1.6,7.905,0,.1206,8.015],[211,-67.2,12.6,1,2.044,0,-.4062,2.247],[230,21,6.2,5.6,2.79,0,0,2.815],[230,49,6.2,5.6,2.79,0,0,2.815],[230,63,6.2,5.6,2.79,0,0,2.815],[230,77,6.2,5.6,2.79,0,0,2.815],[230,91,6.2,5.6,2.79,0,0,2.815],[230,105,6.2,5.6,2.79,0,0,2.815],[230,119,6.2,5.6,2.79,0,0,2.815],[230,133,6.2,5.6,2.79,0,0,2.815],[230,147,6.2,5.6,2.79,0,0,2.815],[230,161,6.2,5.6,2.79,0,0,2.815],[230,175,6.2,5.6,2.79,0,0,2.815],[234.2,192.4,2.6,3.4,2.558,.5463,0,3.261,-.5463,0,3.261],[239.15,97.95,.9,7.9,4.714,-.4889,0,5.295,-.4889,.1425,5.504,-.4889,-.14,5.512,.4889,0,5.295,.4889,.1425,5.504,.4889,-.14,5.512],[347.576,67.95,2.64,3.24,2.73,1.2638,0,4.364,-1.2632,0,4.424,0,0,4.01],[503.7,192.25,11.8,11.5,4.49,.3256,.4251,6.408,-.3256,-.4251,6.442,-.5703,.4369,7.982,.5703,-.4369,7.939],[504.99,174.999,3.1,0,3.585,0,5.519,.85,5.071,1.05,4.931,1.65,4.608,1.85,4.456,2.65,4.059,3.1,3.605],[530.995,-139.003,3.5,0,2.592,0,4.627,.35,4.506,.45,4.406,.95,4.154,1.15,4.019,1.85,3.667,2.05,3.521,2.95,3.098,3.05,3.027,3.5,2.612],[535.2,-176,1,10.6,2.044,.4063,0,2.247],[541,-159,1,13.8,6.815,.4889,.0579,7.522,-.4889,.0579,7.522,.4889,-.0579,7.522,-.4889,-.0579,7.522,.4889,0,7.451,-.4889,0,7.451,.4889,.0835,7.62,-.4889,.0835,7.62,.4889,-.0835,7.62,-.4889,-.0835,7.62],[543,-169.7,13.6,1,2.044,0,-.4063,2.247],[544.7,49.75,5.8,4.5,3.879,-.1091,-.184,4.825,.1091,.184,4.826,-.0034,.6531,5.391,.5746,.3103,5.41,.0034,-.6531,5.409,-.5746,-.3103,5.389,-.7566,.4487,6.303,.7566,-.4487,6.355,-26.765,-29.726,68.912,-12.361,-38.042,69.497,33.922,-21.197,117.393,28.774,27.786,73.417,26.765,29.726,70.047,12.361,38.042,69.149,-33.922,21.197,115.083],[550,-134.003,3.5,0,5.055,0,7.091,.95,6.619,1.15,6.484,1.85,6.132,2.05,5.987,2.95,5.563,3.05,5.493,3.5,5.075],[556,-112.75,18.6,3.7,4.367,0,-.1206,4.604],[559.008,215.979,3.1,0,2.934,0,4.861,.85,4.415,1.05,4.273,1.65,3.951,1.85,3.798,2.65,3.402,3.1,2.954],[562,-169.7,13.6,1,3.994,0,-.4063,4.197],[562,-94,5.4,4.8,3.789,0,.5741,5.16,0,-.5741,5.16,0,0,4.988],[562,-91.15,5.8,1.1,2.898,0,-.182,3.009],[566,-105,5.4,4.8,4.966,0,.5741,6.337,0,-.5741,6.337,0,0,6.165],[566,-102.15,5.8,1.1,4.075,0,-.182,4.186],[568.997,-139.001,3.5,0,5.689,0,7.727,.95,7.254,1.15,7.119,1.85,6.766,2.05,6.621,2.95,6.198,3.05,6.127,3.5,5.709],[574.991,-93.516,3,0,3.706,0,5.64,.85,5.18,1.05,5.034,1.65,4.7,1.75,4.603,2.55,4.189,3,3.726],[575,-90.425,2.8,1.05,3.262,0,-.2027,3.388],[579,-106,5,4.2,5.91,.5735,0,7.337,-.5735,0,7.337,0,0,7.165],[579,-103.25,5.2,1.3,4.925,0,-.182,5.054],[580,-124.5,5.4,4.6,6.551,.5718,0,8.087,-.5718,0,8.087,0,0,7.915],[580,-121.65,5.8,1.1,5.675,0,-.182,5.786],[584.995,-88.511,3,0,2.494,0,4.427,.85,3.964,1.05,3.819,1.65,3.486,1.75,3.388,2.55,2.975,3,2.514],[588.65,-81.75,10.3,8.1,3.59,.0585,-.5323,5.514,-.0585,.5323,5.536,.7141,.0784,7.056,-.7141,-.0784,7.066],[607,-94,2.4,2.4,5.55,.232,.56,6.262,-.232,.56,6.262,.232,-.56,6.262,-.232,-.56,6.262,.56,.2319,6.262,-.56,.2319,6.262,.56,-.2319,6.262,-.56,-.2319,6.262],[608,-121.5,13.6,10.8,7.256,0,.5818,10.388,0,-.5818,10.388,.4571,0,10.388,-.4571,0,10.388],[611,-101.5,5.6,3.4,5.17,.3571,0,6.172,-.3571,0,6.172,0,.5882,6.172,0,-.5882,6.172],[625.995,-221.993,3.5,0,5.804,0,7.841,.95,7.368,1.15,7.233,1.85,6.881,2.05,6.736,2.95,6.313,3.05,6.241,3.5,5.824],[651.005,-190.003,3.5,0,2.588,0,4.627,.95,4.154,1.15,4.019,1.85,3.667,2.05,3.521,2.95,3.098,3.05,3.027,3.5,2.608],[688.981,222.493,3.1,0,4.538,0,6.469,.85,6.022,1.05,5.88,1.65,5.558,1.85,5.406,2.65,5.009,3.1,4.558],[703.9,189.55,4.8,5.7,22.866,-.1756,-.1221,23.805,.1756,.1221,23.824,-.268,-.5955,24.36,.268,.5955,24.416,-.6516,-.0437,24.366,.6516,.0437,24.41,-.5021,.7223,25.324,.5021,-.7223,25.31,-36.542,-16.269,86.477,-26.765,-29.726,89.006,22.368,-33.162,135.261,37.588,13.681,92.915,36.542,16.269,89.828,26.765,29.726,90.682,-22.368,33.162,135.526],[704.6,-99.35,4.8,6.5,6.728,.4,0,7.688],[707.35,-94.2,9.5,2,3.323,0,.2768,3.606],[709.4,-99.35,4.8,6.5,6.728,-.4,0,7.688],[752.004,109.995,3.1,0,9.908,0,11.837,.85,11.389,1.05,11.247,1.65,10.926,1.85,10.774,2.65,10.377,3.1,9.928]];
/** Roofs of buildings that the new stadium's land replaced (the camera's CAM_BOXES `s2`): floors only in the world with the old stadium. Left in
 *  the other one they were invisible slopes, one of them on the new stadium's own floor. */
export const OLD_LAND_PLANES:readonly (readonly number[])[]=[
 [-327.2,-12,1.6,1.6,3.236,-.2131,0,3.416],[-299.4,8.65,2.4,2.1,2.277,0,-.7139,3.011,0,.7139,3.027],[-297.5,-30.5,7.2,9.6,3.59,-.5355,.0042,5.511,.5355,-.0042,5.539,-.0056,-.7184,7.05,.0056,.7184,7.071],[-137.4,54.4,6,6,4.298,-.4812,-.319,5.958,-.319,.4812,5.958,.4812,.319,5.958,.319,-.4812,5.958,.1147,.5658,5.958,-.5658,.1147,5.958,.5658,-.1147,5.958,-.1147,-.5658,5.958],[-127.4,-45.95,3.6,2.5,6.481,0,0,6.86,0,-.34,6.909],[-60.2,-42,2.2,2.2,2.843,0,-1.0554,3.971,0,1.0554,3.971,1.0554,0,3.971,-1.0554,0,3.971,.873,0,3.849,-.873,0,3.849,0,.873,3.849,0,-.873,3.849],[14.6,-198.55,9.8,7.3,3.59,.0086,.5354,5.522,-.0086,-.5354,5.528,-.7183,.0116,7.064,.7183,-.0116,7.057]];
/** The rows of this world: with the new stadium the ground is 4.2 m up where one of those houses stood. */
export const planesOf=(rt:{surface(x:number,z:number,from?:number):number}):readonly (readonly number[])[]=>rt.surface(-297.5,-30.5,0)>2?ROOF_PLANES:[...ROOF_PLANES,...OLD_LAND_PLANES];

/** The new stadium's roof over its two inner stairs [x, z, w, d, y]: drawn like the rest of the rim, but the baked lists have no floor there and
 *  an unseen rail on three sides. installRoofPlanes lays the floor and ends those rails at it (tests/roof-caps.cjs holds these numbers against
 *  stadium2/layout.ts). When the island is baked anew: always the whole `-rim` canopy there, no `-rim-shaft` rails, and this goes. */
export const STAIR_CAPS=[[-221.25,-40,4.5,15,30.3],[-353.75,-41,4.5,15,30.3]] as const;

/** Steeper than this (rise per metre, 47.7 degrees) nobody stands: the rider slides down it (mansard sides, 53 to 58 degrees). */
export const HOLD=1.1;
/** Off a slanted roof onto something at most this far down (m) is a hop, not a knockdown: an eave onto the building's own deck (1.55 to
 *  1.8 m), an awning onto the pavement; SLIDE_DROP: at the end of a slide. Further down every roof's rule holds (hang, fall, dizzy). */
export const SOFT_DROP=3,SLIDE_DROP=4.2;
/** The slide, metres per second over the ground: at least this at its start, faster by this every second, at most this. */
export const SLIDE={start:1,gain:4,top:2.2} as const;
/** A rider's clearance (m) from anything solid where a landing or a hop ends; the reach of the feet that must be on the roof too. */
const CLEAR=.36,FEET=.28,RIDE_LAUNCH=6,CELL=8,EDGE=20;

/** A row's roof. */
export function planeOf(r:readonly number[]):RoofPiece{
 const [x0,z0,w,d,lo]=r,n=r.length;
 if(!d)return {x:x0,z:z0,w:2*w,d:2*w,f:(x,z)=>{const q=Math.hypot(x-x0,z-z0);if(q>w)return NaN;let i=5;while(i<n-4&&r[i+2]<q)i+=2;return r[i+1]+(r[i+3]-r[i+1])*(q-r[i])/(r[i+2]-r[i]);}};
 return {x:x0,z:z0,w,d,f:(x,z)=>{const dx=x-x0,dz=z-z0;if(Math.abs(dx)>w/2||Math.abs(dz)>d/2)return NaN;let y=1e9,e=0;for(let i=5;i<n;i+=3){const v=r[i]*dx+r[i+1]*dz+r[i+2];if(v<y){y=v;e=i;}}return y<lo||Math.abs(r[e])+Math.abs(r[e+1])>EDGE?NaN:y;}};
}
/** Rise per metre of a roof at (x, z), toward +x and +z into `out` (one-sided at its edge); returns the steepness. */
export function slopeAt(f:Fn,x:number,z:number,out:P2,h=.03){
 const y=f(x,z),side=(a:number,b:number)=>a===a?b===b?(b-a)/(2*h):(y-a)/h:b===b?(b-y)/h:0;
 out.x=side(f(x-h,z),f(x+h,z));out.z=side(f(x,z-h),f(x,z+h));return Math.hypot(out.x,out.z);
}
/** What is here without this roof (its own landing surface looks away for one question). */
export function without<V>(o:RoofSurf,ask:()=>V):V{const h=o.height;o.height=o.overhead?NaN:-1;const v=ask();o.height=h;return v;}
/** No footing: too steep here or a hand's breadth away. */
export const steep=(f:Fn,x:number,z:number,g:P2)=>{for(const [a,b] of [[0,0],[FEET,0],[-FEET,0],[0,FEET],[0,-FEET]])if(f(x+a,z+b)===f(x+a,z+b)&&slopeAt(f,x+a,z+b,g)>HOLD)return true;return false;};

/** Once, from installRoofSlope: the rows' floors, then the steps on every slanted roof (these and `storeys`, the kits' pitched ones). */
export function installRoofPlanes(rt:RoofRider,world:{roofObstacles?:RoofBox[];canopies?:RoofBox[]},storeys:readonly RoofPiece[]=[],rows:readonly (readonly number[])[]=planesOf(rt)):number{
 const st=rt.state,g:P2={x:0,z:0},cells=new Map<number,RoofPiece[]>(),cell=(i:number,j:number)=>i*4096+j,at=(v:number)=>Math.floor(v/CELL);
 const put=(p:RoofPiece)=>{for(let i=at(p.x-p.w/2);i<=at(p.x+p.w/2);i++)for(let j=at(p.z-p.d/2);j<=at(p.z+p.d/2);j++){const k=cell(i,j),l=cells.get(k);if(l)l.push(p);else cells.set(k,[p]);}};
 storeys.forEach(put);
 for(const r of rows){const p=planeOf(r),lo=r[4],{x:x0,z:z0,w,d}=p;let hi=lo;for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){const y=p.f(x0+i*w/8.01,z0+j*d/8.01);if(y>hi)hi=y;}
  // The boxes this roof had: those with their middle under it, that reach over its eave and not much over its top.
  const mine=(o:RoofBox|RoofSurf,floor:number,top:number)=>Math.abs(o.x-x0)<=w/2&&Math.abs(o.z-z0)<=d/2&&floor<lo+.3&&top>lo-.02&&top<hi+1;
  for(const c of rt.L){if(Math.abs(c.x-x0)>(c.w+w)/2||Math.abs(c.z-z0)>(c.d+d)/2)continue;
   if(c.hut){if(Math.abs(c.x-x0)<.5&&Math.abs(c.z-z0)<.5)c.height=c.w>4?Math.min(c.height,lo-.01):-1;}/* a Summit hut's stepped discs: the widest is the drum's wall for a walker on the grass, so it stays, up to the eave */
   else if(c.overhead){if(c.height>lo-.35&&c.height<hi+.35&&Math.abs(c.x-x0)+c.w/2<w/2+.35&&Math.abs(c.z-z0)+c.d/2<d/2+.35)c.height=NaN;}/* the level strips it was built of */
   else if(c.under!==undefined&&mine(c,c.under,c.height))c.height=-1;}
  for(const b of world.roofObstacles??[])if(b.top!==undefined&&b.floor!==undefined&&mine(b,b.floor,b.top)){b.top=lo;/* a slab's box (not a house's: those are no-landing boxes) went down to the roof below it: a wall in the air */if(!b.noLanding)b.floor=Math.max(b.floor,lo-.3);}
  for(const c of world.canopies??[])if(c.steep&&Math.abs(c.x-x0)<=w/2&&Math.abs(c.z-z0)<=d/2)c.height=NaN;/* "a pitched roof: the rider would slide off, so not here" */
  const o:RoofSurf={x:x0,z:z0,w,d,height:lo,overhead:true};
  o.s=(x,z,from=-Infinity)=>{const y=p.f(x,z);return y===y?y:without(o,()=>rt.surface(x,z,from));};
  o.l=(x,z,from)=>{const y=p.f(x,z);if(y!==y)return without(o,()=>rt.canLand(x,z,from));if(steep(p.f,x,z,g))return false;
   for(const [a,b] of [[FEET,FEET],[FEET,-FEET],[-FEET,FEET],[-FEET,-FEET]])if(!(Math.abs(rt.surface(x+a,z+b,y+.3)-y)<.45))return false;
   return !rt.hooks.at(x,z,y,CLEAR);};
  rt.L.push(o);put(p);}
 for(const [x,z,w,d,y0] of STAIR_CAPS){const y=y0+stadiumUp();if(Math.abs(rt.surface(x,z-d/2-1,y)-y)<.1){rt.L.push({x,z,w,d,height:y,overhead:true});/* overhead: nobody on the stairs below it is lifted */
  for(const b of world.roofObstacles??[]){const o=Math.max(Math.abs(b.x-x)-w/2,Math.abs(b.z-z)-d/2);if(b.top!==undefined&&b.floor!==undefined&&o>0&&o<.2&&b.w<=w&&b.d<=d&&b.floor<y&&b.top>y)b.top=y;}
  const s2=(globalThis as {__fiStadium2Land?:{S2RT:{caps?:boolean}}}).__fiStadium2Land?.S2RT;if(s2)s2.caps=true;/* stadium2/flight.ts: landings on it are allowed from now on */}}
 /** The highest slanted roof here that is at most `over` above and `under` below height h. */
 const find=(x:number,z:number,h:number,over=.3,under=.3)=>{let best:RoofPiece|null=null,top=h-under;for(const p of cells.get(cell(at(x),at(z)))??[]){const y=p.f(x,z);if(y>=top&&y<=h+over){top=y;best=p;}}return best;};
 // the drawn floor under any point near the rider; and the ball's (walkBall.ts samples 0.2 m round it and takes the highest: less that, plus
 // what a ball on a slope stands clear of the point under it)
 const sf:Fn=(x,z)=>{const y=rt.surface(x,z,st.height);return Math.abs(y-st.height)<.6?y:st.height;};
 const bf=(x:number,z:number,y=st.height)=>{const p=find(x,z,y,.6,99);if(!p)return rt.surface(x,z,y);const k=slopeAt(p.f,x,z,g);return p.f(x,z)-.2*Math.max(Math.abs(g.x),Math.abs(g.z))+.2*(Math.sqrt(1+k*k)-1);};
 const lean:P2={x:0,z:0};let on:RoofPiece|null=null,first=true,speed=0,lx=0,lz=0;
 const off=()=>{on=null;if(st.sf)st.sf=st.bf=st.slide=st.tilt=undefined;};
 /** A hop from p, at height h, to the first free floor along one of the ways, at most `most` down. A ledge too narrow to run out on is
  *  taken only when there is nothing better, and the rider lands there standing: the run would carry him over its edge. */
 const hop=(p:P2,h:number,ways:readonly (readonly [number,number])[],sp:number,mode:TravelMode,most:number):RoofJumpPlan|null=>{let ledge:RoofJumpPlan|null=null;if(mode==='jetpack')return null;
  for(const [ux,uz] of ways)for(const far of [.8,1.1,.55,1.5]){const x=p.x+ux*far,z=p.z+uz*far,y=rt.surface(x,z,h),down=h-y;
   if(down<-.05||down>most||rt.hooks.at(x,z,y,CLEAR)||rt.hooks.at((p.x+x)/2,(p.z+z)/2,h-down*.3,.3))continue;
   const q=find(x,z,y),floor=(m:number)=>Math.abs(rt.surface(x+ux*m,z+uz*m,y+.3)-y)<.6;if(q&&steep(q.f,x,z,g)||!floor(.2))continue;
   const run=floor(.6);if(!run&&ledge)continue;const plan:RoofJumpPlan={kind:'hop',fromX:p.x,fromZ:p.z,toX:x,toZ:z,h0:h,h1:y,apex:down/4+.06,duration:Math.min(.65,Math.max(.3,Math.sqrt(Math.max(0,down)/6.5))),dirX:ux,dirZ:uz,speed:run?Math.max(sp,1.6):.3,gap:far,drop:down,mode};if(run)return plan;ledge=plan;}
  return ledge;};
 // the feet (footSlope.ts): only while the walk runs (not in the rail tunnel, on a train or a truck's bed) and the body is drawn at its height
 const D=rt.drawn,feet=createFeet(st,(x,z)=>D?D.floor(x,z,sf(x,z)):sf(x,z)/* CONTACT-1: the drawn ground */);let since=0;rt.hooks.feet=(dt,rig,floor,ok)=>{since+=dt;feet(dt,rig,floor,ok&&since<.15&&Math.abs(floor-(D?D.y(rig.position.x,rig.position.z,st.height):st.height))<.35&&!rt.jump.active&&!st.falling&&!st.air&&!(st.recovery>0));};
 // FEET-1b, natural ground: hillsides, banks, ramps and the crease where one begins: the floor within a boot's reach, or where the walker is in
 // a fifth of a second (the feet ease in), is another one than here (5 degrees' worth) and nowhere jumps; at a stair, a kerb or an edge it does,
 // so there the feet stay as the gait sets them. Asked every 0.25 m where the height changes; on the level only the look ahead that often, the
 // whole question every 1.5 m. `own`: the last answer (a landing or a ride clears tilt: ask again).
 let sx=1e9,sz=0,sh=0,peek=0,own=false;const REACH=.35,JUMP=.05;
 const slanted=(x:number,z:number,h:number,vx:number,vz:number,far:number)=>{const f=(i:number,j:number)=>rt.surface(x+i,z+j,h),a=f(REACH,0),b=f(-REACH,0),c=f(0,REACH),d=f(0,-REACH);
  const even=Math.abs(a+b-2*h)<.04&&Math.abs(c+d-2*h)<.04,y=even?h:f(0,0),min=(own?.05:.09)*REACH,other=(g:number)=>Math.abs(g-y)>min;let e=h;
  // halved toward the larger rise until 4.5 cm are left: a kerb is still whole there
  const jumps=(i:number,j:number,w:number,g:number)=>{let u=0,l=y;while(w-u>.045&&Math.abs(g-l)>JUMP){const m=(u+w)/2,q=f(i*m,j*m);if(Math.abs(q-l)>Math.abs(g-q)){w=m;g=q;}else{u=m;l=q;}}return Math.abs(g-l)>JUMP;};
  lean.x=(a-b)/(2*REACH);lean.z=(c-d)/(2*REACH);
  if(!(other(a)||other(b)||other(c)||other(d)||other(e=f(vx*far,vz*far))&&!jumps(vx,vz,far,e))||Math.hypot(lean.x,lean.z)>=HOLD)return false;
  // even: a slope, or a stair whose treads are as long as the reach: one look the steeper way tells
  return !(even?Math.abs(a-b)>Math.abs(c-d)?jumps(1,0,REACH,a):jumps(0,1,REACH,c):jumps(1,0,REACH,a)||jumps(-1,0,REACH,b)||jumps(0,1,REACH,c)||jumps(0,-1,REACH,d));};
 const hill=({x,z}:P2,v:P2)=>{const way=Math.abs(x-sx)+Math.abs(z-sz),h=st.height,same=own===!!st.tilt;if(same&&way<.25||same&&!own&&h===sh&&way<Math.min(1.5,peek))return;
  const sp=Math.hypot(v.x,v.z)||1,vx=v.x/sp,vz=v.z/sp,far=REACH+sp*.2;
  if(same&&!own&&h===sh&&way<1.5){peek=way+.25;if(Math.abs(rt.surface(x+vx*far,z+vz*far,h)-h)<.02)return;}
  sx=x;sz=z;sh=h;peek=.25;own=slanted(x,z,h,vx,vz,far);st.tilt=own?lean:undefined;};
 rt.hooks.tick=(dt,p,v,mode)=>{
  // the chunk arrived while the rider stood on the old box at the ridge's height: down onto the roof
  if(first){first=false;const y=rt.surface(p.x,p.z,st.height);if(st.height-y>.35&&st.height-y<3.6&&find(p.x,p.z,y))st.height=y;}
  since=0;if(st.height<1.5||mode==='jetpack'||!(on=find(p.x,p.z,st.height))){if(st.sf)off();if(mode==='walk')hill(p,v);else if(st.tilt)st.tilt=undefined;return null;}
  lx=p.x;lz=p.z;st.sf=sf;st.bf=bf;
  const k=slopeAt(on.f,p.x,p.z,g);lean.x=g.x;lean.z=g.z;st.tilt=mode==='walk'?lean:undefined;/* footSlope.ts */if(!(k>HOLD||st.slide&&k>HOLD*.6)){st.slide=undefined;return null;}
  // too steep to stand on: down the fall line, whatever the stick says, to the eave (or to where the roof is flatter), then a soft hop
  st.tilt=undefined;/* the slide has its own stance */const ux=-g.x/k,uz=-g.z/k;if(!st.slide){st.slide={age:0,gx:0,gz:0};speed=Math.max(SLIDE.start,v.x*ux+v.z*uz);}
  const s=st.slide;s.age+=dt;s.gx=g.x;s.gz=g.z;speed=Math.min(SLIDE.top,speed+SLIDE.gain*dt);v.x=ux*speed;v.z=uz*speed;
  const x=p.x+v.x*dt,z=p.z+v.z*dt,y=on.f(x,z);if(y<=st.height){p.x=x;p.z=z;st.height=y;return true;}
  const plan=hop(p,st.height,[[ux,uz],[ux*.7-uz*.7,uz*.7+ux*.7],[ux*.7+uz*.7,uz*.7-ux*.7]],speed,mode,SLIDE_DROP);off();return plan;};
 rt.hooks.edge=(p,v,mode,floor)=>{const was=on;off();const sp=Math.hypot(v.x,v.z);
  if(!was||st.height-floor>SOFT_DROP||mode!=='walk'&&sp>=RIDE_LAUNCH)return null;/* a fast ride flies off the edge as before */
  const k=slopeAt(was.f,lx,lz,g),ways:[number,number][]=[];if(sp>.2){const a=v.x/sp,b=v.z/sp;ways.push([a,b],[a*.77-b*.64,b*.77+a*.64],[a*.77+b*.64,b*.77-a*.64]);}if(k>.05)ways.push([-g.x/k,-g.z/k]);
  return hop(p,st.height,ways,sp,mode,SOFT_DROP);};
 return rows.length;
}

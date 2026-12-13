// The World Globe's PLACE and SIZE (plaza-globe, Dec 12 2026; owner: "place this outside of the stadium in the plaza on the upper
// side", then "the globe should be large height wise as the stadium"). Pure data + rules, no three.js: the bowl chunk (flight solids,
// the landscape's plinth and its keep-clear ring), the lazy globe chunk and tests/stadium2-globe.cjs all read it from here.
// NOTHING is copied: the size follows the bowl's rim (layout.ts `outer.top`, so a taller bowl makes a taller globe), and the place is
// computed from the plaza's own data (the apron's rounded rectangle, the central walk on the entrance axis, the shop walk and the shop
// setting along the facade, the bowl's footprint + its perimeter walk, the shuttle road): the point of the plaza's NORTH half that keeps
// the most room round the plinth. Switch on only (the bowl chunk is never loaded with it off).
import {s2Params,s2Footprint} from '../layout';
import {BOWL_APRON,PLAZA_AXIS_Z} from '../../westParkLayout';
import {FC_WALK,FC_SHOP_WALK,S2_WALKUPS} from '../landscape';
import {SHUTTLE} from '../shuttleLine';

/** The rules (metres). `walk`: clear walking room round the plinth's edge; `axis` / `road`: the plinth's edge from the entrance axis /
 *  the shuttle road's edge; `perim`: the perimeter walk's width round the bowl; sphere = `sphereK` x the rim height, its top level with
 *  the rim; plinth = `plinthK` x the sphere's radius (capped), narrowed (the ball overhangs its stand) when the plaza is too tight. */
export const GLOBE_RULES={walk:5,axis:14,road:14,roadHalf:3,perim:5.5,sphereK:.4,plinthK:1.3,plinthMax:14,plinthMin:.75,
 kioskOut:3.6,keepOut:5.5,step:1,
 /** polish2-P3 (owner, Dec 12: "remove the gold ring around the globe and also the gold bottom. just have the globe float and rotating"):
  *  the sphere FLOATS over the pool (its water at `waterY` over the ground), `gap` m of air under it, its top still level with the rim;
  *  the plinth keeps the size `sphereK` gives (so the plaza's layout does not move) */
 waterY:1.06,gap:3} as const;
/** round4-Q6 (owner Dec 13: "add a base to the bottom that looks like it's projecting up the globe"): the hologram PROJECTOR in the
 *  pool's middle (heights over the ground; the plinth build bakes its body, globe.ts draws its light cone + the light on the water in the
 *  points / arcs batch): a dark machined dish `r` m round (8 m across), its top `top` m up (0.94 m over the water), a glowing lens `lens` m
 *  round in a raised collar; the cone of light rises from the lens to the sphere's underside. */
export const GLOBE_PROJECTOR={r:4,rTop:3.6,top:2,lens:2.4,collar:.18} as const;
export type GlobePlace={x:number;z:number;/** ground (world y) */y:number;/** sphere radius / centre height over the ground / top */r:number;cy:number;top:number;
 /** plinth radius, the hedge ring on its step, the pool */R:number;rim:number;/** the air between the pool's water and the sphere's underside (m) */gap:number;
 /** kiosks (world x / z, yaw: the face looks out from the globe) */kiosks:{x:number;z:number;yaw:number;stat:GlobeStatId}[];
 /** nothing else (trees, lamps, benches, planters) inside this radius */keep:number;/** the slack the search found (m over every rule) */slack:number;
 /** framing trees just outside the keep ring */frame:{x:number;z:number}[]};
export type GlobeStatId='players'|'countries'|'games'|'minutes'|'cards';
export const GLOBE_KIOSK_STATS:readonly GlobeStatId[]=['players','countries','games','minutes','cards'];

const rectD=(x:number,z:number,b:{minX:number;maxX:number;minZ:number;maxZ:number})=>{const dx=Math.max(b.minX-x,0,x-b.maxX),dz=Math.max(b.minZ-z,0,z-b.maxZ);return Math.hypot(dx,dz);};
/** inside distance to the apron's rounded edge (negative outside) */
function apronIn(x:number,z:number){const A=BOWL_APRON,ax=Math.abs(x-A.x)-(A.w/2-A.r),az=Math.abs(z-A.z)-(A.d/2-A.r);
 return -(Math.hypot(Math.max(ax,0),Math.max(az,0))+Math.min(Math.max(ax,az),0)-A.r);}
function roadD(x:number,z:number){const S=SHUTTLE;let b=Infinity;for(let i=0;i<S.n;i++){const ax=S.x[i],az=S.z[i],dx=S.x[i+1]-ax,dz=S.z[i+1]-az,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l2));
 b=Math.min(b,Math.hypot(x-ax-t*dx,z-az-t*dz));}return b;}
let rmx:number|null=null;const roadMinX=()=>{if(rmx===null){rmx=Infinity;for(let i=0;i<=SHUTTLE.n;i++)rmx=Math.min(rmx,SHUTTLE.x[i]);}return rmx;};
/** The shops' setting along the facade (the shop walk, the 6 m strips, each bay's bench pair + planters: landscape.ts) */
function shopRects(){const W=FC_SHOP_WALK;return [W,...S2_WALKUPS.map(([wx,wz])=>({minX:W.minX,maxX:wx+9.2,minZ:wz-13,maxZ:wz+13}))];}

/** How much room (m) a plinth of radius R at (x, z) has beyond every rule (negative: a rule is broken). The search's score. */
export function globeSlack(x:number,z:number,R:number){const G=GLOBE_RULES,f=s2Footprint();
 const north=PLAZA_AXIS_Z-z;if(north<=0)return -1e9;// the north half only
 const s=[apronIn(x,z)-R-G.walk,rectD(x,z,FC_WALK)-R-G.walk,...shopRects().map(b=>rectD(x,z,b)-R-G.walk),
  rectD(x,z,{minX:f.minX-G.perim,maxX:f.maxX+G.perim,minZ:f.minZ-G.perim,maxZ:f.maxZ+G.perim})-R-G.walk,
  north-R-G.axis,x<roadMinX()-R-G.road-G.roadHalf-30?1e9:roadD(x,z)-G.roadHalf-R-G.road];
 return Math.min(...s);}

let memo:{P:unknown;g:GlobePlace}|null=null;
/** THE place (memoised per layout parameter set: s2Configure re-bases it). */
export function globePlace():GlobePlace{const P=s2Params();if(memo&&memo.P===P)return memo.g;const g=place0();memo={P,g};return g;}
function place0():GlobePlace{const G=GLOBE_RULES,P=s2Params(),A=BOWL_APRON,rimH=P.outer.top,r0=rimH*G.sphereK,r=+((rimH-G.waterY-G.gap)/2).toFixed(2),R0=Math.min(G.plinthMax,r0*G.plinthK);
 // 1 m grid over the apron's north half: the point with the most slack for the full plinth (the "centre of the open paving")
 let best={x:0,z:0,s:-Infinity};for(let x=Math.ceil(A.x-A.w/2);x<=A.x+A.w/2;x+=4)for(let z=Math.ceil(A.z-A.d/2);z<PLAZA_AXIS_Z;z+=4){const s=globeSlack(x,z,R0);if(s>best.s)best={x,z,s};}
 {const c=best;for(let x=c.x-4;x<=c.x+4;x+=G.step)for(let z=c.z-4;z<=c.z+4;z+=G.step){const s=globeSlack(x,z,R0);if(s>best.s)best={x,z,s};}}/* a 4 m pass, then 1 m round its best */
 // too tight: keep the sphere's height, narrow the plinth (never under plinthMin x the sphere: the ball overhangs its stand)
 const R=best.s>=0?R0:Math.max(r0*G.plinthMin,R0+best.s);
 const x=best.x,z=best.z,y=P.baseY,cy=rimH-r;
 // kiosks: on the ring just off the plinth, facing out, spread round the side people arrive from (south / east: the plaza), none on
 // the side against the facade (west) or the apron's edge (north)
 const kr=R+G.kioskOut,angs=[-.15,.35,.85,1.35,1.85].map(a=>a*Math.PI/2/1.0);// from east (0) round through south (+z) to the west-south
 const kiosks=GLOBE_KIOSK_STATS.map((stat,i)=>{const a=angs[i];return {x:+(x+Math.cos(a)*kr).toFixed(2),z:+(z+Math.sin(a)*kr).toFixed(2),yaw:-a+Math.PI/2,stat};});
 const keep=R+G.keepOut+1.5,frame:{x:number;z:number}[]=[];
 for(let k=0;k<9;k++){const a=Math.PI*(1.05+k*.11)/1;/* the north-west -> north-east arc behind the globe (seen from the plaza) */const fr=keep+3;frame.push({x:+(x+Math.cos(a)*fr).toFixed(2),z:+(z+Math.sin(a)*fr).toFixed(2)});}
 return {x,z,y,r,cy,top:rimH,R:+R.toFixed(2),rim:+(R-1.4).toFixed(2),gap:+(cy-r-G.waterY).toFixed(2),kiosks,keep:+keep.toFixed(2),slack:+best.s.toFixed(2),frame};}

/** Inside the globe's keep ring (props, trees, lamps: landscapeBuild free()). */
export function inGlobeKeep(x:number,z:number,r=0){const g=globePlace();return Math.hypot(x-g.x,z-g.z)<g.keep+r;}
/** The plinth's footprint (walk collider) and the sphere's flight body: an upright drum per latitude band (stadium2/flight.ts adds them). */
export function globeFlightBands(){const g=globePlace(),out:{r:number;y0:number;y1:number}[]=[];const n=5;
 for(let k=0;k<n;k++){const a0=-Math.PI/2+Math.PI*k/n,a1=-Math.PI/2+Math.PI*(k+1)/n,rr=g.r*Math.max(Math.cos(a0),Math.cos(a1),k===2?1:0);
  out.push({r:rr,y0:g.y+g.cy+g.r*Math.sin(a0),y1:g.y+g.cy+g.r*Math.sin(a1)});}
 return out;}
/** The map's round landmark ("World Globe"): read by the switch-on map art through S2RT.globe (mapArt.tsx has no imports). */
export function globeMapMark(){const g=globePlace();return {x:g.x,z:g.z,r:g.r,R:g.R,label:'World Globe'};}
/** The globe's chunk loads within LOAD m of it (on foot / flying the plaza) and is let go beyond DROP m (memory back to baseline). */
export const GLOBE_MOUNT={load:230,drop:260} as const;/* the town square (~277 m away) is outside: leaving for it frees the globe */

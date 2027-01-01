// stadium-ground2 (Dec 12 2026, lag_stadium2 only). Owner, at the east facade's foot: "this path should wrap around the entire stadium.
// right now the entrance is only by grass". THE PERIMETER WALK: one paved walk (the shop walk's paving + edge: landscape.ts LAND_C.walk /
// walkEdge) all the way round the bowl's outer wall, at a constant width, with a widened apron at every gate mouth (the corner gates A-D and
// the West Gate, whose apron reaches the West station stair's top). Pure data (no three.js): the wall is read from layout.ts at run time
// (straight sides + the corners' faceted outer wall), so a re-shaped bowl re-lays the walk. The strip is the wall offset outward with
// round joins at every facet vertex (no kinks on the outer edge).
import {s2Params,s2Corners,cornerXZ,cornerDU,cornerWallU,s2Gates} from './layout';
import {S2_GATE_WALK} from '../stadium2Land';
import {setS2WalkSource} from '../westParkLayout';import {stadiumUp} from '../shoreAll/gate';

/** in: the walk's gap to the wall (the shop walk's 0.1 m); width 5.5 m (the shop walk's: x -204.9..-199.4); the edge band +-0.25 m on the
 *  outer line (the shop walk's plaza-side edge); `step` / `arcDeg`: the strip's subdivision. Aprons: corner gates `depth` m out from the
 *  wall over the gate's mouth (+ `pad` each side of its posts), flaring back to the walk over `flare` m; the West Gate's runs out to the
 *  station stair's top (S2_GATE_WALK: x -383) over +-`half` m (the stair top at z -42 sits inside it). */
/* polish2-P3: `straight` = the cross-section spacing on the four straight runs (longer than `straightMin` m): the walk, its edge band and
   kerb face are flat there, so one segment per <= 30 m (the ~30 m batch pieces) instead of one per 3 m (about -700 triangles); 3 m on the arcs */
export const S2_WALK={inner:.1,width:5.5,edge:.25,step:3,straight:30,straightMin:20,arcDeg:4,apron:{depth:11.5,flare:9,pad:2},west:{half:15,flare:9}} as const;
export const S2_WALK_OUT=S2_WALK.inner+S2_WALK.width;

type V={x:number;z:number};
export type WallLoop={pts:V[];nrm:V[];s:number[];len:number};
let memo:{P:unknown;v:WallLoop}|null=null;
/** The outer wall as a closed convex polygon (world): corner facets + straights, clockwise from the east side's north end; nrm[i] is the
 *  outward normal of the edge pts[i] -> pts[i+1]; s[i] the arc length at pts[i]. */
export function s2WallLoop():WallLoop{const P=s2Params();if(memo&&memo.P===P)return memo.v;
 const pts:V[]=[],F=P.corner.facets.length-1;
 const corner=(id:string,rev:boolean)=>{const q=s2Corners().find(c=>c.id===id)!,[dE,dN]=cornerDU(q,cornerWallU(q));for(let k=0;k<=F;k++){const p=cornerXZ(q,rev?1-k/F:k/F,dE,dN);const l=pts[pts.length-1];if(!l||Math.hypot(l.x-p.x,l.z-p.z)>1e-6)pts.push(p);}};
 corner('ne',false);corner('nw',true);corner('sw',false);corner('se',true);
 const n=pts.length,nrm:V[]=[],s:number[]=[];let acc=0;const c=P.centre;
 for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;let nx=dz/l,nz=-dx/l;if(nx*((a.x+b.x)/2-c.x)+nz*((a.z+b.z)/2-c.z)<0){nx=-nx;nz=-nz;}nrm.push({x:nx,z:nz});s.push(acc);acc+=l;}
 const v={pts,nrm,s,len:acc};memo={P,v};return v;}

/** The nearest point of the wall loop to (x, z): signed distance (> 0 outside the wall) and its arc position. */
export function s2WallAt(x:number,z:number){const W=s2WallLoop(),n=W.pts.length;let best=Infinity,bs=0,sg=1;
 for(let i=0;i<n;i++){const a=W.pts[i],b=W.pts[(i+1)%n],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l2)),px=a.x+dx*t,pz=a.z+dz*t,d=Math.hypot(x-px,z-pz);
  if(d<best){best=d;bs=W.s[i]+Math.sqrt(l2)*t;sg=(x-px)*W.nrm[i].x+(z-pz)*W.nrm[i].z>=-1e-9?1:-1;}}
 return {d:best*sg,s:bs};}

type Bump={s:number;half:number;flare:number;depth:number};
let bumpMemo:{P:unknown;v:Bump[]}|null=null;
/** The gate aprons as bumps of the walk's outer offset along the loop (the Main Entrance opens onto the forecourt: none). */
export function s2WalkBumps():Bump[]{const P=s2Params();if(bumpMemo&&bumpMemo.P===P)return bumpMemo.v;const A=S2_WALK.apron,out:Bump[]=[];
 for(const g of s2Gates()){if(g.id==='main')continue;const at=s2WallAt(g.x,g.z);
  if(g.id==='gate-w'){if(stadiumUp())continue;/* ?shore=1: the wide steps begin at the walk's own edge (shoreAll/stadiumSteps.ts) *//* to the West station stair's top (the gate walk's stair-top point) */const top=S2_GATE_WALK.path[2],t=s2WallAt(top[0],top[1]);out.push({s:at.s,half:S2_WALK.west.half,flare:S2_WALK.west.flare,depth:t.d-S2_WALK.edge/* the edge band's outer line on the top step's edge */});continue;}
  out.push({s:at.s,half:g.width/2+P.gate.post+A.pad,flare:A.flare,depth:A.depth});}
 bumpMemo={P,v:out};return out;}
const smooth=(t:number)=>{const k=Math.max(0,Math.min(1,t));return k*k*(3-2*k);};
/** The walk's outer edge (m out from the wall) at arc position s: the constant width, widened into each gate's apron. */
export function s2WalkOuter(s:number){const W=s2WallLoop();let o=S2_WALK_OUT;
 for(const b of s2WalkBumps()){let ds=Math.abs(s-b.s)%W.len;ds=Math.min(ds,W.len-ds);const k=ds<=b.half?1:1-smooth((ds-b.half)/b.flare);if(k>0)o=Math.max(o,S2_WALK_OUT+(b.depth-S2_WALK_OUT)*k);}
 return o;}
/** On the perimeter walk or a gate apron (outside the wall, inside the outer edge + m). */
export function onS2Walk(x:number,z:number,m=0){const a=s2WallAt(x,z);return a.d>-.3&&a.d<s2WalkOuter(a.s)+m;}

export type WalkPair={s:number;x:number;z:number;nx:number;nz:number;out:number};
/** The strip's cross-sections round the loop (closed: the last repeats the first): the wall point, its outward normal (round joins: a fan of
 *  normals at every vertex, <= arcDeg apart) and the outer offset. `breaks`: extra cross-sections where the walk must start / stop
 *  exactly (world points, projected onto the wall). `dense`: 3 m on the straights too (planting / the maps' outline), else 30 m there. */
export function s2WalkStrip(breaks:readonly (readonly [number,number])[]=[],dense=false):WalkPair[]{const W=s2WallLoop(),n=W.pts.length,out:WalkPair[]=[],bs=breaks.map(([x,z])=>s2WallAt(x,z).s);
 const push=(s:number,x:number,z:number,nx:number,nz:number)=>out.push({s,x,z,nx,nz,out:s2WalkOuter(s)});
 for(let i=0;i<n;i++){const p=W.pts[i],n0=W.nrm[(i+n-1)%n],n1=W.nrm[i],a0=Math.atan2(n0.z,n0.x);let da=Math.atan2(n1.z,n1.x)-a0;while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;
  const k=Math.max(1,Math.ceil(Math.abs(da)*180/Math.PI/S2_WALK.arcDeg));for(let j=0;j<=k;j++){if(i===0&&j<k)continue;/* the loop's first vertex: its fan is laid at the end */const a=a0+da*j/k;push(W.s[i],p.x,p.z,Math.cos(a),Math.sin(a));}
  const q=W.pts[(i+1)%n],L=(i+1<n?W.s[i+1]:W.len)-W.s[i],m=Math.max(1,Math.ceil(L/(L>S2_WALK.straightMin&&!dense?S2_WALK.straight:S2_WALK.step))),ts=new Set<number>();for(let k2=1;k2<m;k2++)ts.add(k2/m);
  /* a flaring apron's fillet: 0.5 m steps over the flare only (each step turns the outer line <= ~13 degrees) */
  for(const b of s2WalkBumps())for(const sg of [-1,1])for(let d=b.half;d<=b.half+b.flare+1e-9;d+=.5)for(const w of [-W.len,0,W.len]){const at=b.s+sg*d+w;if(at>W.s[i]+.05&&at<W.s[i]+L-.05)ts.add((at-W.s[i])/L);}
  for(const b of bs)if(b>W.s[i]+.05&&b<W.s[i]+L-.05)ts.add((b-W.s[i])/L);
  for(const t of [...ts].sort((a,b)=>a-b))push(W.s[i]+L*t,p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t,n1.x,n1.z);}
 {const p=W.pts[0],n0=W.nrm[n-1],n1=W.nrm[0],a0=Math.atan2(n0.z,n0.x);let da=Math.atan2(n1.z,n1.x)-a0;while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;
  const k=Math.max(1,Math.ceil(Math.abs(da)*180/Math.PI/S2_WALK.arcDeg));for(let j=0;j<=k;j++){const a=a0+da*j/k;push(W.len,p.x,p.z,Math.cos(a),Math.sin(a));}}
 return out;}
/** The walk's outer outline (closed polygon, world) for the maps. */
export const s2WalkOutline=():[number,number][]=>s2WalkStrip([],true).map(p=>[+(p.x+p.nx*p.out).toFixed(2),+(p.z+p.nz*p.out).toFixed(2)]);
setS2WalkSource(s2WalkOutline);// the maps draw the walk (westParkLayout s2WalkOutlinePoints)

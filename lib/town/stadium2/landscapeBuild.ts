// Stadium 2 landscape BUILD (stadium-dress, Dec 10 2026; lazy chunk: world.ts calls it through stadium2Mod() only with the switch on).
// Places landscape.ts's plan with the island's own builders, inside the world build BEFORE the batch pass: everything is baked into the
// switch-on island (FI_BAKE_S2) and merges into the chunk batches on the shared vertex paint (0 new materials / textures / programs).
// Every piece it makes is out of the shadow pass (castShadow off, painted: `paintNoShadow`), static, with no per-frame updater; the
// region pass hides it with the west, F1 with the island's far chunks. Its counts go to town.userData.s2Landscape (tests).
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {FC_WALK,s2LandscapePlan,s2KeepClear,onS2Terrace,LAND_C,LAND_Y,FC_PIT,PLAZA_BORDER,S2_COURT,S2_COURT_ON,KERB_STRIP,PIT_FRAME_Y,kerbLine,s2Offset,onSquareRows,S2_SOUTH_LANDING,onS2SouthLanding,S2_WEST_PATHS,s2WestPaths,type LTree} from './landscape';
import {S2_WALK,onS2Walk,type WalkPair} from './perimeterWalk';
import {S2_CROSSINGS,S2_GATE_WALK,S2_FORECOURT,S2_GATE_TRAILS} from '../stadium2Land';
import {broadleafTree,pineTiers,broadleafBush,TREE_GREENS,treeSize} from '../broadleafTrees';
import {s2Gates,s2Stores} from './layout';
import {globePlace,inGlobeKeep,GLOBE_PROJECTOR} from './globe/placement';
/** round4-Q6: the projector's night glow weights (two decimals). ROUND4: move to night.ts S2N.globe as projector */
const PROJ_GLOW={lens:.6,collar:.5,band:.45} as const;
import {lampPost} from '../lampPost';
import {onIsland,distanceToShore} from '../shoreline';
import {trackNearest,trackAt,leftNormal,TRAIN_CROSSINGS} from '../trainTrack';
import {XING_FOOT} from '../trainLayout';
import {comicOn} from '../../graphics/comicLook';
import {SAND_COLOR} from '../../graphics/groundTint';
import {stadiumUp,shore} from '../shoreAll/gate';import {nearWestWall,terraceOutline,westNatural,WEST,WEST_TERRACE} from '../westElevation';
import {WALL} from '../westTerrain';
import {buildLift,groundLift} from '../elevation';
import {glowSpot} from '../comicProps';
import {S2N} from './night';
import {LAMP_POOL,SHOP_SPILL_SPOTS,s2PerimPools} from './nightOutside';
import {parkPathLines,segDistance,TRAIL_WIDTH,STADIUM_PLAZA} from '../westParkLayout';
import {trunkCollider,type Obstacle} from '../simulation';
import type {PropTagger} from '../../graphics/propReactions';
import type {BenchFace} from '../benchFacing';
import {S2C_DRESS} from './palette';/* polish2-merge: the dress roles */

type Put=(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;
export type S2LandscapeTools={town:T.Object3D;put:Put;palm:(x:number,z:number,height?:number,yaw?:number,ribs?:boolean)=>void;
 bench:(x:number,z:number,face:BenchFace)=>void;planter:(x:number,z:number)=>void;prop:PropTagger;obstacles:Obstacle[];
 assets:{kind:string;x:number;z:number;w:number;d:number;visualW?:number;visualD?:number;canopyHeight?:number}[];surfaceAreas:{kind:string;x:number;z:number;w:number;d:number}[]};
export type S2LandscapeStats={piers?:number;trees:number;pines:number;palms:number;hedges:number;planters:number;benches:number;lamps:number;shrubs:number;rocks:number;
 flats:number;kerbs:number;colliders:number;meshes:number;triangles:number;rejected:Record<string,number>;zoneTris:Record<string,number>;sectionTris:Record<string,number>;
 /** night-n3: the comic glow spots this build added */spots?:S2Spot[];border?:number;
 /** every collider this build added (and the planters' / benches' footprints): tests/stadium2-dress.cjs checks them against the walk lines */boxes:{x:number;z:number;w:number;d:number;kind:string}[]};
/** FOUR batches, not one per 50 m cell (the batch key's cell: world.ts userData.batchCell): the forecourt + its east corners, the
 *  north side (ring + NE grove), the south side, the west (strip, station walk, shore). A zone's key is a real cell inside it, so a piece
 *  there joins that cell's own no-shadow paint batch when one exists. Dec 10 measure: per-cell batches cost +9..+29 draws in a view. */
/*  stadium-fix2 (first load): the four zones were 150-300 m across, so their batches' bounding spheres (75-152 m) went over the area
 *  planner's globalR (75: scripts/island-area-plan.cjs isGlobal) and rode in the GLOBAL packs every page loads at the square (+80 KB gzip
 *  with the switch on). One batch per 100 m pack tile (its first 50 m cell = a real cell) keeps each sphere <= ~72 m: the pieces go
 *  to the west tile packs that load on the way west. A view sees 2-4 of these tiles (a few more draws than four zones). */
export function s2LandZoneCell(x:number,z:number):string{return Math.floor(x/100)*2+':'+Math.floor(z/100)*2;}
/** The fishing casts on the new coast (LAYOUT-CONTRACT v1.2): no palm or rock within 9 m. */
/** stadium-ground (Dec 12 2026, owner: "trees here are not attached", "many of the trees are floating"): every tree stood with its
 *  trunk's foot at the datum (0) over its pit disc (paved -0.044, grass -0.07), so the trunk hung 4-7 cm above its own pit and the
 *  grass pit hung 4 cm over the lawn (-0.112, fields.ts). The trunk now starts under its pit (the disc is pierced by the trunk, as a
 *  tree pit reads) and the grass pit lies 14 mm over the lawn (>= 12 mm: the coplanar rule; the contact shade's multiply still darkens it). */
export const TREE_FOOT={pave:LAND_Y.pit-.05,grass:LAND_Y.grassPit-.05} as const;
/** ROUND5-trees (owner Dec 14, picture of the plaza grove: "the trees is disconnected still"). CAUSE: the stadium builds every tree on
 *  the LOW tier (`low` in tree() below: the land's triangle cap), and the low comic tree (comicTrees.ts buildTree) is one straight limb from
 *  the foot to the fork (bx, fork, bz) (a ~8 deg lean, no boughs) under clusters that start ~1 m above the fork: air between trunk and
 *  leaves, and the trunk leans. The island draws the same tree with boughs (full tier) that fill that gap. FIX (stadium only, 0 triangles):
 *  the canopy is centred over the pit (its box centre), the trunk is sheared upright onto the pit centre (rings stay level), thickened
 *  `thick` x and stretched until its top is `overlap` m inside the leaves at its axis AND round its top ring (the lowest leaf surface
 *  above each of those points, + overlap); the pine's trunk is stretched the same way into its lowest tier. Same paint / meshes. */
export const TREE_JOIN={overlap:.4,thick:1.25,ring:6} as const;
/** The lowest leaf surface straight above (x, z) in tree space (y > `above`), or null (no leaves over it). */
export function s2LeafUnder(g:T.BufferGeometry,x:number,z:number,above:number):number|null{
 const P=g.getAttribute('position'),I=g.index,n=I?I.count:P.count;let best:number|null=null;
 for(let t=0;t+2<n;t+=3){const a=I?I.getX(t):t,b=I?I.getX(t+1):t+1,c=I?I.getX(t+2):t+2,ax=P.getX(a),az=P.getZ(a),bx=P.getX(b),bz=P.getZ(b),cx=P.getX(c),cz=P.getZ(c);
  const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-9)continue;const l1=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,l2=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,l3=1-l1-l2;
  if(l1<-1e-6||l2<-1e-6||l3<-1e-6)continue;const y=l1*P.getY(a)+l2*P.getY(b)+l3*P.getY(c);if(y>above&&(best===null||y<best))best=y;}
 return best;}
/** The trunk's top height (tree space) for a trunk of top radius r on the axis: `overlap` above the highest of the lowest leaf surfaces
 *  over the axis and its top ring, kept `overlap` under the crown's top. */
function joinTop(leaves:T.BufferGeometry,r:number,floor:number):number{let hit=-1e9;const pts:[number,number][]=[[0,0]];
 for(let i=0;i<TREE_JOIN.ring;i++){const a=i/TREE_JOIN.ring*Math.PI*2;pts.push([Math.cos(a)*r,Math.sin(a)*r]);}
 for(const [x,z] of pts){const y=s2LeafUnder(leaves,x,z,floor);if(y!==null)hit=Math.max(hit,y);}
 leaves.computeBoundingBox();const bb=leaves.boundingBox!;if(hit<-1e8)hit=bb.min.y+.35*(bb.max.y-bb.min.y);
 return Math.min(hit+TREE_JOIN.overlap,bb.max.y-TREE_JOIN.overlap);}
/** One stadium tree in tree space (trunk foot at the origin = the pit centre): `bark` upright into `leaves` (ROUND5-trees). */
export function s2TreeParts(p:Pick<LTree,'x'|'z'|'s'|'kind'|'sp'|'even'>,low=true):{bark:T.BufferGeometry;leaves:T.BufferGeometry;shade:Float32Array;paint?:string;top:number;reach:number;pine:boolean}{
 if(p.kind==='pine'){const q=pineTiers(p.x,p.z,p.s,{low}),H=joinTop(q.leaves,.13*p.s,.5*p.s);const g=new T.CylinderGeometry(.13*p.s,.2*p.s,H,6);g.translate(0,H/2,0);
  return {bark:g,leaves:q.leaves,shade:q.shade,paint:q.paint,top:q.top,reach:1.7*p.s,pine:true};}
 const b=broadleafTree(p.x,p.z,p.even?p.s/treeSize(p.x,p.z).height:p.s,{trunkFoot:.2,trunkTop:.13,sides:6,low,...(p.sp?{species:p.sp}:{})} as Parameters<typeof broadleafTree>[3]/* ROUND4-Q7: the grove's row species + one size (the comic kit reads `species`) */);
 // the canopy: its box centre over the pit
 b.leaves.computeBoundingBox();{const bb=b.leaves.boundingBox!;b.leaves.translate(-(bb.min.x+bb.max.x)/2,0,-(bb.min.z+bb.max.z)/2);}
 // the trunk: its axis (foot ring centre -> top ring centre), sheared upright onto the origin, thickened, stretched into the leaves
 const P=b.bark.getAttribute('position') as T.BufferAttribute,n=P.count;let y0=1e9,y1=-1e9;for(let i=0;i<n;i++){y0=Math.min(y0,P.getY(i));y1=Math.max(y1,P.getY(i));}
 let fx=0,fz=0,nf=0,tx=0,tz=0,nt=0;for(let i=0;i<n;i++){const y=P.getY(i);if(y<y0+.15){fx+=P.getX(i);fz+=P.getZ(i);nf++;}else if(y>y1-.15){tx+=P.getX(i);tz+=P.getZ(i);nt++;}}
 fx/=nf||1;fz/=nf||1;tx=nt?tx/nt:fx;tz=nt?tz/nt:fz;const L=Math.max(.01,y1-y0),ax=(y:number)=>fx+(tx-fx)*(y-y0)/L,az=(y:number)=>fz+(tz-fz)*(y-y0)/L;
 let rt=0;for(let i=0;i<n;i++){const y=P.getY(i);if(y>y1-.15)rt=Math.max(rt,Math.hypot(P.getX(i)-tx,P.getZ(i)-tz));}
 const top=joinTop(b.leaves,rt*TREE_JOIN.thick,y0+.5),k=Math.max(1,(top-y0)/L);
 for(let i=0;i<n;i++){const y=P.getY(i);P.setXYZ(i,(P.getX(i)-ax(y))*TREE_JOIN.thick,y0+(y-y0)*k,(P.getZ(i)-az(y))*TREE_JOIN.thick);}
 P.needsUpdate=true;b.bark.computeVertexNormals();b.bark.computeBoundingBox();
 return {bark:b.bark,leaves:b.leaves,shade:b.shade,paint:b.paint,top:b.top,reach:b.reach,pine:false};}
/** polish2-P3: the forecourt kerb's low shrubs every 9.6 m (was 6.4: a third fewer pays for the north / west groups inside the land cap). */
export const KERB_SHRUB_STEP=9.6;
/** night-n3 (Dec 12 2026, NIGHT-SPEC N3; owner's pictures N2 / N3 / N6: "nothing gives off light"): every comic glow spot this build adds
 *  (comicProps glowSpot: the island's ONE instanced pool draw, drawn at Night only (sunsetLights.ts), baked into the switch-on bake's
 *  handles.glowSpots): a pool + head halo under each real lamp post, three spill pools in front of each shop's window, one soft pool on
 *  the globe's water. Kinds + centres go to stats.spots (tests/stadium2-night-outside.cjs pairs each with its source). */
export type S2Spot={kind:'lamp'|'shop'|'globe'|'wash';x:number;z:number;r:number};
/** the shops' spill: metres out from the bay back (the glazing line is 0.9 m out: + S2N.shopSpill.out) and the along-bay offsets (x the window width) */
export const SHOP_SPILL={out:.9+SHOP_SPILL_SPOTS.out,along:SHOP_SPILL_SPOTS.along,r:SHOP_SPILL_SPOTS.r} as const;
/** ...except in the forecourt's tile, whose land batch rides in the GLOBAL pack loaded at the town square: left exactly as it was there. */
const GLOBAL_TILES:readonly string[]=['-4:-2'];
/** polish2-P3: where the terrace's retaining wall changes from the hedged wall to the low kerb (the same ring and rule as westTerrain.ts
 *  buildWestWalls: the outline every <= 1.5 m, wall height over the natural ground 0.3 m outside vs WALL.low), on the wall line 0.45 m in
 *  (the hedge's middle). */
export function terraceHedgeEnds(){const H=WEST.terrace,C=WEST_TERRACE,o=terraceOutline(1.5),ring:{x:number;z:number;k:number}[]=[];
 for(let i=0;i<o.length;i++){const a=o[i],b=o[(i+1)%o.length],l=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(l/1.5));
  for(let k=0;k<n;k++){const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n,d=Math.hypot(x-C.x,z-C.z)||1,foot=Math.min(H,westNatural(x+(x-C.x)/d*.3,z+(z-C.z)/d*.3),westNatural(x,z));
   ring.push({x,z,k:H-foot>WALL.low?2:H-foot>.012?1:0});}}
 const out:{x:number;z:number}[]=[];for(let i=0;i<ring.length;i++){const a=ring[(i+ring.length-1)%ring.length],b=ring[i];if((a.k===2)===(b.k===2)||Math.min(a.k,b.k)!==1)continue;
  const e=a.k===2?b:a,d=Math.hypot(e.x-C.x,e.z-C.z)||1;out.push({x:e.x-(e.x-C.x)/d*.45,z:e.z-(e.z-C.z)/d*.45});}
 return out;}
const CASTS:readonly (readonly [number,number])[]=[[-418,24],[-402.7,-199.4],[-375.6,147.7]];
/** ROUND3-R3 (A-09: "the Gate A trail ends as a round blob on the grass"): a square TRAIL LANDING at each gate trail's start: one quad the
 *  trail's width in its gravel tone (westPark.ts PATH_C) from just past the drawn round cap's widest point (GATE_TRAIL_DRAW + `past` m
 *  along) to the walk's edge band, `y` 12 mm over the trail ribbon (-0.045): the gravel meets the paving square, the cap is under it. */
/** ROUND3-R3: the plaza's paving tone + level (westPark's apron) for the corner notch fills. */
export const PLAZA_FILL={c:'#eddfbb',y:-.05} as const;
/** ROUND4-Q3 (T5): the hedge blocks' foot under the lawn (m; the lawn draws 0.112 under the datum) and the planters' drop onto the apron paving. */
export const HEDGE_SINK=.15,PLANTER_DROP=-.07;
export const TRAIL_LANDING={c:'#eddfbb',y:-.01/* ROUND4-Q3 (T2): drawn >= 15 mm over the trail ribbon and the plaza joints (was -.025: the drape lifts both; it lay 6 mm over the ribbon) */,past:.35} as const;
/** ROUND4-Q3 (spec R5 / audit TD-walk-north-east, TD-walk-west-gate-station, TD-road-pond-stop: pale ragged paint, stair-step notches and
 *  blocks past the kerb): the island's path WEAR + lawn LIPS (surfaceEdges.ts) are laid over every 'path' rect; the perimeter walk's and
 *  the gate walk's rects are axis-aligned boxes round curved / diagonal mesh paving, so that paint covered the walk's own paving and edge band
 *  and stuck out past its kerb. The mesh paving registers as 'paving' (a hard surface: no wear, no lip; footsteps, rides and decals read
 *  it as before). */
export const S2_PAVING_KIND='paving';
/** WEEK-W4: the west crossing paths' level over the datum (= the park trails' ribbon, westPark.ts: -0.045; + 3 cm on raised ground). */
export const WEST_PATH_Y=-.045;
/** Z2 (AUDIT-3 #3 / #7, owner families 197 + 198: West Beach's pale hard rectangle on the sand; park-west-trail's 9.6 m deck ending on raw
 *  sand / grass beside a 2.6 m path): each W4 leg MEETS its deck's foot edge corner to corner (one shared edge: no grass / sand slivers),
 *  flaring from the path over `apron` m (the deck itself is first-load + default-world data: trainTrack.ts TRAIN_CROSSINGS), and the beach
 *  leg follows the trails' sand rule (westPark.ts TRAIL_SAND: ends `end` m past the deck's foot or `water` m off the coast line, whichever
 *  first, narrows to `tip` of its width, its sides reach the sand colour first over `edge` m, the middle by the end): drawn with a middle row
 *  of vertices and a per-vertex tint (world.ts bakePiece userData.vertexTint) on the same paint: +0 materials. */
export const WEST_SAND_RULE={end:9,water:6.5,tip:.12,edge:3.5,step:1,apron:{'west-beach':2.5,'park-west-trail':6} as Record<string,number>} as const;
type P2=[number,number];
/** Every W4 leg's outline (world x, z): left / right edge points (and the middle line on the beach leg) + each point's sand share
 *  (0 = the path's colour, 1 = the sand's) for the edges and the middle. Shared by the build, tests/stadium2-sand-paths.cjs and the audit. */
export function s2WestPathEdges(){const W=S2_WEST_PATHS,R=WEST_SAND_RULE,sm=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 return s2WestPaths().map(p=>{const c=TRAIN_CROSSINGS.find(k=>k.id===p.id)!,a=trackAt(c.s),[lx,lz]=p.line,F=R.apron[p.id]??2.5;
  /* the deck's foot edge on each side: the line's points at s -+ width/2, XING_FOOT m off its centre */
  const footAt=(sg:number):[P2,P2]=>{const q=[trackAt(c.s-c.width/2),trackAt(c.s+c.width/2)].map(f=>{const n=leftNormal(f.tx,f.tz);return [f.x+n.x*sg*XING_FOOT,f.z+n.z*sg*XING_FOOT] as P2;});return [q[0],q[1]];};
  const n0=leftNormal(a.tx,a.tz),side=(pt:readonly number[])=>Math.sign((pt[0]-a.x)*n0.x+(pt[1]-a.z)*n0.z)||1;
  /* edge points of a centre line, each pulled onto the foot corner nearest it by `pull(i)` (1 at the foot) */
  const leg=(pts:P2[],half:(i:number)=>number,pull:(i:number)=>number,corners:[P2,P2],dirOut:P2)=>{const L:P2[]=[],Rr:P2[]=[];
   pts.forEach(([x,z],i)=>{const q=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b[0]-q[0],dz=b[1]-q[1],l=Math.hypot(dx,dz)||1,h=half(i),e1:P2=[x-dz/l*h,z+dx/l*h],e2:P2=[x+dz/l*h,z-dx/l*h],k=pull(i);
    if(k>0){/* which corner is on e1's side (along the track) */const al=(v:P2)=>(v[0]-a.x)*a.tx+(v[1]-a.z)*a.tz,[c1,c2]=al(e1)-al(e2)>0===al(corners[0])-al(corners[1])>0?corners:[corners[1],corners[0]];
     const d=Math.hypot(x-pts[0][0],z-pts[0][1]),back=(cc:P2):P2=>[cc[0]+dirOut[0]*d,cc[1]+dirOut[1]*d];const t1=back(c1),t2=back(c2);
     e1[0]+=(t1[0]-e1[0])*k;e1[1]+=(t1[1]-e1[1])*k;e2[0]+=(t2[0]-e2[0])*k;e2[1]+=(t2[1]-e2[1])*k;}
    L.push(e1);Rr.push(e2);});return {L,R:Rr};};
  /* inland: the last straight re-laid in 1 m steps, ending ON the near foot edge (reversed so index 0 = the foot) */
  const inl=p.inland.map(q=>[q[0],q[1]] as P2),near=inl[inl.length-1],prev=inl[inl.length-2],m=Math.max(1,Math.round(Math.hypot(near[0]-prev[0],near[1]-prev[1])/R.step)),steps:P2[]=[];
  for(let k=1;k<m;k++)steps.push([prev[0]+(near[0]-prev[0])*k/m,prev[1]+(near[1]-prev[1])*k/m]);const inPts=[...inl.slice(0,-1),...steps,near].reverse();
  let acc=0;const dIn=inPts.map((q,i)=>i?acc+=Math.hypot(q[0]-inPts[i-1][0],q[1]-inPts[i-1][1]):0);
  const inland=leg(inPts,()=>W.w/2,i=>1-sm(0,F,dIn[i]),footAt(side(near)),[lx,lz]);
  /* beach: from the far foot out along the path line, 1 m steps, cut by the sand rule */
  const far=p.beach[0] as P2,ox=-lx,oz=-lz,bp:P2[]=[far];let run=0;for(;run<R.end;run+=.25){const x=far[0]+ox*(run+.25),z=far[1]+oz*(run+.25);if(!onIsland(x,z)||distanceToShore(x,z)<R.water)break;}
  const runEnd=Math.max(2.5,run),nb=Math.max(2,Math.round(runEnd/R.step));for(let k=1;k<=nb;k++)bp.push([far[0]+ox*runEnd*k/nb,far[1]+oz*runEnd*k/nb]);
  const rB=bp.map(q=>Math.hypot(q[0]-far[0],q[1]-far[1])),Fb=Math.min(F,runEnd*.5),B=runEnd,FE=Math.min(R.edge,B*.5);
  const beach=leg(bp,i=>W.w/2*(1-(shore()?0:1-R.tip)*sm(Math.min(1,runEnd-1),runEnd,rB[i])),i=>1-sm(0,Fb,rB[i]),footAt(side(far)),[ox,oz]);
  const mid=bp.map(q=>[q[0],q[1]] as P2),kC=rB.map(r=>sm(-1.5,B,r)),kE=rB.map((r,i)=>Math.max(kC[i],sm(-2,FE,r)));
  /* RC-49b (stadium2-railstops: park-west's beach-side gate post stood 0.3 m inside this leg's flare to the deck corner): a crossing gate's
     post (trainRunning buildCrossing: v +-3.1, u = -(width / 2 + 0.5) + skew v, a 0.3 m collider) inside a leg, or within 0.3 m of its
     edge, moves that edge's nearest row (never the foot row) to 0.5 m deck-side and 0.55 m path-side of the post: the edge goes round it */
  for(const v of [-3.1,3.1]){const u=comicOn()&&v>0?c.width/2+.5+(c.skew??0)*v:-(c.width/2+.5)+(c.skew??0)*v/* 5a: comic, the far post across the path */,px=a.x+a.tz*v+a.tx*u,pz=a.z-a.tx*v+a.tz*u;
   for(const lg of [inland,beach]){const n=lg.L.length,poly=(i:number)=>[lg.L[i-1],lg.L[i],lg.R[i],lg.R[i-1]];let hit=false;
    for(let i=1;i<n&&!hit;i++){const q=poly(i);let inn=true,near=1e9,sg=0;for(let j=0;j<4;j++){const A=q[j],B=q[(j+1)%4],l=Math.hypot(B[0]-A[0],B[1]-A[1])||1,cr=((B[0]-A[0])*(pz-A[1])-(B[1]-A[1])*(px-A[0]))/l;if(cr){if(!sg)sg=Math.sign(cr);else if(Math.sign(cr)!==sg)inn=false;}near=Math.min(near,Math.abs(cr));}
     if(inn||near<.3)hit=true;if(!inn&&near<.3&&q.every((A,j)=>{const B=q[(j+1)%4],l2=(B[0]-A[0])**2+(B[1]-A[1])**2||1,t=((px-A[0])*(B[0]-A[0])+(pz-A[1])*(B[1]-A[1]))/l2;return t<0||t>1;}))hit=false;}
    if(!hit)continue;const ne=(E:P2[])=>{let bi=1,bd=1e9;for(let i=1;i<n;i++){const d=Math.hypot(E[i][0]-px,E[i][1]-pz);if(d<bd){bd=d;bi=i;}}return [bi,bd];};
    const [li,ld]=ne(lg.L),[ri,rd]=ne(lg.R),E=ld<=rd?lg.L:lg.R,bi=ld<=rd?li:ri,cx=(lg.L[bi][0]+lg.R[bi][0])/2,cz=(lg.L[bi][1]+lg.R[bi][1])/2,al=Math.sign((cx-px)*a.tx+(cz-pz)*a.tz)||1,dv=-Math.sign(v);
    E[bi]=[px+a.tz*dv*.5+a.tx*al*.55,pz-a.tx*dv*.5+a.tz*al*.55];}}
  return {id:p.id,inland:{...inland,c:inPts},beach:{...beach,c:mid,kE,kC},runEnd};});}
/** ROUND3-R3: the court's step seats: one collider over both rows (solid in the walk data; nothing steps up 0.45 m). */
export function courtSeatBox(){const S=S2_COURT.seats;return {x:(S.x0+S.x1)/2,z:(S.z0+S.z1)/2,w:S.x1-S.x0,d:S.z1-S.z0};}

export function* s2Landscape__steps(t:S2LandscapeTools):Generator<unknown,S2LandscapeStats,unknown>{
 const {town,put,prop,obstacles,assets,surfaceAreas}=t,plan=s2LandscapePlan(),n0=town.children.length;
 const SHRUB_LOBES:[number,number,number,number,number][]=[[-.38,0,0,.72,.8],[.42,-.02,.12,.6,.8]];/* two clumps (~50 triangles): inside the land's triangle cap */
 const gatesXZ=s2Gates();/* stadium-fix2: shrub() keeps 16 m off every gate opening */
 const st:S2LandscapeStats={trees:0,pines:0,palms:0,hedges:0,planters:0,benches:0,lamps:0,shrubs:0,rocks:0,flats:0,kerbs:0,colliders:0,meshes:0,triangles:0,rejected:{},boxes:[],zoneTris:{},sectionTris:{},spots:[],border:0};
 const spot=(kind:S2Spot['kind'],x:number,y:number,z:number,floor:number,r:number,halo=0)=>{glowSpot(x,y,z,floor,r,halo);st.spots!.push({kind,x,z,r});};
 let mark=n0;const section=(name:string)=>{let tr=0;for(let i=mark;i<town.children.length;i++)town.children[i].traverse(o=>{const m=o as T.Mesh;if(m.isMesh){const g=m.geometry;tr+=(g.index?g.index.count:g.getAttribute('position').count)/3;}});st.sectionTris[name]=tr;mark=town.children.length;};
 const reject=(why:string)=>{st.rejected[why]=(st.rejected[why]??0)+1;return false;};
 const local=obstacles.filter(o=>o.x<-90),placed:[number,number,number][]=[];
 const free=(x:number,z:number,r:number,terrace=true):boolean=>{const k=s2KeepClear(x,z,r);if(k)return reject(k.split(':')[0]);
  if(inGlobeKeep(x,z,r))return reject('globe');/* plaza-globe: the World Globe's plinth, kiosks and the walk round them */
  if(terrace&&(!onS2Terrace(x,z,r+1.2)||nearWestWall(x,z,r,r+1)))return reject('terrace-edge');
  if(local.some(o=>Math.abs(x-o.x)<o.w/2+r+.9&&Math.abs(z-o.z)<o.d/2+r+.9))return reject('collider');
  if(placed.some(([px,pz,pr])=>Math.hypot(px-x,pz-z)<pr+r+.6))return reject('spacing');
  if(trackNearest(x,z,4.6+r))return reject('track');return true;};
 const collide=(o:Obstacle,kind:string)=>{obstacles.push(o);local.push(o);st.colliders++;st.boxes.push({x:o.x,z:o.z,w:o.w,d:o.d,kind});};
 const flatQuad=(x:number,z:number,w:number,d:number,yaw:number,c:string,y:number)=>{const g=new T.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);g.rotateY(yaw);const m=put(g,c,x,y,z);st.flats++;return m;};
 yield;
 // ---- paving (flat, no colliders): joints, walks, edges, the gate-walk strip, the apron kerb ----
 /* stadium-shape2: the shop walk runs along the facade (x -204.9..-199.4), across the x -200 zone line: its two quads would be a zone (and a
    batch / draw) of their own (cell -6:-2, 4 triangles). It is the forecourt's paving: it joins the forecourt's batch (world.ts batchCell idiom). */
 const FC_CELL=s2LandZoneCell((S2_FORECOURT.minX+S2_FORECOURT.maxX)/2,(S2_FORECOURT.minZ+S2_FORECOURT.maxZ)/2);
 for(const f of plan.flats){if(f.zone==='forecourt-joint')continue;/* ROUND3-R3: the baked forecourt joints lay 12 mm UNDER the apron (the dress draws the visible grid): not laid (a shimmer source, and triangles) */const m=flatQuad(f.x,f.z,f.w,f.d,0,f.c,f.y);if(f.zone.startsWith('shop-walk')&&m)m.userData.s2Cell=FC_CELL;if(f.zone==='central-walk'||f.zone==='shop-walk')surfaceAreas.push({kind:'path',x:f.x,z:f.z,w:f.w,d:f.d});}yield;
 walk(plan.walk,plan.walkSkip);yield;
 /* WEEK-W4: the two west crossing paths (landscape.ts S2_WEST_PATHS): the platform's ends -> the decks -> the sand, draped per vertex.
    Z2: laid from s2WestPathEdges (each leg meets its deck's foot edge corner to corner; the beach leg fades into the sand: Y5's taper is in it) */
 {const W=S2_WEST_PATHS,lv=(x:number,z:number)=>{const h=groundLift(x,z);return WEST_PATH_Y+(h>0?h+.03:0);};
  const pc=new T.Color(W.c),sc=new T.Color(SAND_COLOR),ratio=[sc.r/pc.r,sc.g/pc.g,sc.b/pc.b],tintK=(k:number,o:number[])=>{for(const r of ratio)o.push(1+(r-1)*k);};
  const U=shore();for(const p of s2WestPathEdges())for(const legK of ['inland','beach'] as const){const lg=p[legK],beach=legK==='beach',rows:P2[][]=lg.L.map((l,i)=>beach?[l,(lg as {c:P2[]}).c[i],lg.R[i]]:[l,lg.R[i]]),cols=beach?3:2,n=rows.length;
   let cx=0,cz=0;for(const q of lg.c){cx+=q[0];cz+=q[1];}cx/=lg.c.length;cz/=lg.c.length;const L0=buildLift(cx,cz),pos:number[]=[],idx:number[]=[],tint:number[]=[];
   rows.forEach((row,i)=>{for(const [vx,vz] of row)pos.push(vx-cx,lv(vx,vz)-L0,vz-cz);
    if(beach){const b=lg as {kE:number[];kC:number[]};tintK(b.kE[i],tint);tintK(b.kC[i],tint);tintK(b.kE[i],tint);}
    if(i)for(let k=0;k<cols-1;k++){const a0=(i-1)*cols+k,b0=i*cols+k;idx.push(a0,b0,a0+1,a0+1,b0,b0+1);}});
   /* faces up whichever way the rows run */for(let t=0;t<idx.length;t+=3){const A=idx[t],B=idx[t+1],C=idx[t+2],ux=pos[B*3]-pos[A*3],uz=pos[B*3+2]-pos[A*3+2],vx=pos[C*3]-pos[A*3],vz=pos[C*3+2]-pos[A*3+2];if(uz*vx-ux*vz<0){idx[t+1]=C;idx[t+2]=B;}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();if(U)g.dispose();/* ?shore=1: part of the trails (sandTrails.ts shorePaths) */else {const m=put(g,W.c,cx,0,cz);m.castShadow=false;if(beach)m.userData.vertexTint=new Float32Array(tint);}st.flats++;
   for(let i=1;i<n;i++){const xs=[...rows[i-1],...rows[i]].map(q=>q[0]),zs=[...rows[i-1],...rows[i]].map(q=>q[1]),sandy=beach&&(lg as {kC:number[]}).kC[i]>.5;
    surfaceAreas.push({kind:sandy?'sand':S2_PAVING_KIND,x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,w:Math.max(...xs)-Math.min(...xs),d:Math.max(...zs)-Math.min(...zs)});}}}
 yield;
 const paths=parkPathLines();
 for(const k of plan.kerb){const [ax,az]=k.a,[bx,bz]=k.b,l=Math.hypot(bx-ax,bz-az);if(l<.05)continue;const yaw=-Math.atan2(bz-az,bx-ax),cx=(ax+bx)/2,cz=(az+bz)/2;
  if(k.zone==='gate-walk-paving'){/* stadium-fix5 (REVIEW-DEC11 #10, the shard at the foot of the West Gate stair): the first segment ran 2.25 m back past
    the stair top (-383) over the terrace's edge and draped down the drop as a pale slab: it now starts at the stair top */
   const first=k.a[0]===S2_GATE_WALK.path[2][0]&&k.a[1]===S2_GATE_WALK.path[2][1],ux=(bx-ax)/l,uz=(bz-az)/l;
   if(first){flatQuad(cx+ux*1.125,cz+uz*1.125,l+2.25,4.5,yaw,LAND_C.gateWalk,LAND_Y.gateWalk);surfaceAreas.push({kind:S2_PAVING_KIND,x:cx+ux*1.125,z:cz+uz*1.125,w:Math.abs(bx-ax)+2.25,d:Math.abs(bz-az)+4.5});continue;}
   flatQuad(cx,cz,l+4.5,4.5,yaw,LAND_C.gateWalk,LAND_Y.gateWalk);surfaceAreas.push({kind:S2_PAVING_KIND,x:cx,z:cz,w:Math.abs(bx-ax)+4.5,d:Math.abs(bz-az)+4.5});continue;}
  if(ax<-205.5&&bx<-205.5)continue;/* ROUND3-R3: the kerb strip is laid below as ONE mitred strip (kerbStrips) */
  // low shrubs on the grass side of the apron's edge (outward normal), every ~3.2 m, never on a trail or the park walk's mouth
  const nx=(bz-az)/l,nz=-(bx-ax)/l;const step=[0,.5,1].some(f=>GLOBAL_TILES.includes(s2LandZoneCell(ax+(bx-ax)*f,az+(bz-az)*f)))?6.4:KERB_SHRUB_STEP;for(let d=1.6;d<l;d+=step){const x=ax+(bx-ax)*d/l+nx*1.7,z=az+(bz-az)*d/l+nz*1.7;
   if(x>-150&&z>-58&&z<-2){reject('park-walk');continue;}
   {const Q=STADIUM_PLAZA;if(x>Q.minX-.8&&x<Q.maxX+.8&&z>Q.minZ-.8&&z<Q.maxZ+.8){reject('plaza-paving');continue;}}/* ROUND3-R3 (A-02: loose shrubs on the switch-on plaza's paving) */if(paths.some(p=>segDistance(x,z,p)<TRAIL_WIDTH/2+1.6)){reject('trail');continue;}
   if(s2KeepClear(x,z,.5)||!onS2Terrace(x,z,1)){reject('shrub-clear');continue;}shrub(x,z,1);}}
 /* ROUND3-R3: the gate trails' square landings (TRAIL_LANDING) */
 for(const c of Object.values(S2_GATE_TRAILS)){const [x0,z0]=c[0],l0=Math.hypot(c[1][0]-x0,c[1][1]-z0)||1,ux=(c[1][0]-x0)/l0,uz=(c[1][1]-z0)/l0;let a=0;const hw=TRAIL_WIDTH/2;/* ROUND4-Q3 (T2): it starts where its WHOLE width is off the walk's edge band (its corners lay over the curved band: 9-11 mm) */while(a<12&&[-hw,0,hw].some(o=>onS2Walk(x0+ux*a-uz*o,z0+uz*a+ux*o,S2_WALK.edge+.02)))a+=.05;
  const b=Math.max(a+1.5,3.45+TRAIL_LANDING.past),m=(a+b)/2;flatQuad(x0+ux*m,z0+uz*m,TRAIL_WIDTH,b-a,-Math.atan2(uz,ux)+Math.PI/2,TRAIL_LANDING.c,TRAIL_LANDING.y);}
 /* ROUND4-Q3 (audit EL-03): the pond-stair trail's square landing on the plaza's south edge (landscape.ts S2_SOUTH_LANDING) */
 {const L=S2_SOUTH_LANDING;flatQuad(L.x,(L.z0+L.z1)/2,L.w,L.z1-L.z0,0,TRAIL_LANDING.c,TRAIL_LANDING.y);surfaceAreas.push({kind:S2_PAVING_KIND,x:L.x,z:(L.z0+L.z1)/2,w:L.w,d:L.z1-L.z0});}
 /* night-n3: the plaza's border course (landscape.ts PLAZA_BORDER: the walk edge's stone and level, inside the kerb) */
 /* ROUND3-R3 (owner: stripes, stub, notches): the KERB and the BORDER as mitred strips (no gap / overlap at a bend), in <= 8-vertex pieces
    (each joins its own tile's batch); the kerb -0.05..0.42 m and the border 0.47..1.17 m inside the kerb line: they never overlap */
 const ribbon=(a:[number,number][],b:[number,number][],c:string,y:number)=>{for(let i0=0;i0+1<a.length;i0+=7){const i1=Math.min(a.length-1,i0+7);let cx=0,cz=0;for(let i=i0;i<=i1;i++){cx+=a[i][0]+b[i][0];cz+=a[i][1]+b[i][1];}const n=2*(i1-i0+1);cx/=n;cz/=n;
   const pos:number[]=[],idx:number[]=[];for(let i=i0;i<=i1;i++)pos.push(a[i][0]-cx,0,a[i][1]-cz,b[i][0]-cx,0,b[i][1]-cz);
   for(let k=0;k<i1-i0;k++){const q=k*2;idx.push(q,q+1,q+2,q+1,q+3,q+2);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   {const A=new T.Vector3(pos[0],0,pos[2]),B=new T.Vector3(pos[3],0,pos[5]),C=new T.Vector3(pos[6],0,pos[8]);if(B.clone().sub(A).cross(C.clone().sub(A)).y<0)for(let t=0;t<idx.length;t+=3){const s2=idx[t+1];idx[t+1]=idx[t+2];idx[t+2]=s2;}}
   g.setIndex(idx);g.computeVertexNormals();put(g,c,cx,y,cz).castShadow=false;st.flats++;}};
 /* ROUND3-R3 (owner: "the corner is missing"): the two GRASS NOTCHES where the plaza's paving (it ends on the facade line x -205) meets
    the perimeter walk's corner aprons (gates A / B) at its north / south ends: filled in the apron's own paving at its level (the walk lies
    25 mm over it), x from the walk's outer edge to -205, from the plaza's end line in to the facade's straight */
 for(const [za,zb] of [[-146,-109.5],[2.5,39]] as const){const x0=-206.8,g=new T.PlaneGeometry(-205-x0+.02,zb-za);g.rotateX(-Math.PI/2);put(g,PLAZA_FILL.c,(x0-205)/2,PLAZA_FILL.y,(za+zb)/2).castShadow=false;st.flats++;}
 {/* the kerb strip, 1 m samples, broken where the central walk runs out across the kerb line onto the park plaza (no kerb across a walk) */
  const L=kerbLine(),A=s2Offset(L,KERB_STRIP.o0),B=s2Offset(L,KERB_STRIP.o1),W=FC_WALK,inW=(x:number,z:number)=>x>W.minX-.3&&x<W.maxX+.3&&z>W.minZ-.3&&z<W.maxZ+.3;let ra:[number,number][]=[],rb:[number,number][]=[];
  const flush=()=>{if(ra.length>1){ribbon(ra,rb,LAND_C.kerb,LAND_Y.kerb);st.kerbs++;}ra=[];rb=[];};
  /* ROUND4-Q3 (audit EL-03: "the kerb stops early"): also broken at the south trail's landing and the stadium plaza's paving (it lay over
     it), each run ending EXACTLY on the break (found to 1 cm between two 6 m samples, as the border course does) */
  const off=(a:[number,number],b:[number,number])=>{const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2;return inW(mx,mz)||inW(a[0],a[1])||inW(b[0],b[1])||onS2Walk(mx,mz,.5)||onS2SouthLanding(a[0],a[1])||onS2SouthLanding(b[0],b[1])||onSquareRows(a[0],a[1])||onSquareRows(b[0],b[1]);/* ROUND4-Q5: it ends at the grass corner */};
  for(let i=0;i+1<L.length;i++){const n=Math.max(1,Math.ceil(Math.hypot(L[i+1][0]-L[i][0],L[i+1][1]-L[i][1])/6/* 6 m samples: the land cap */)),at=(t:number):[[number,number],[number,number]]=>[[A[i][0]+(A[i+1][0]-A[i][0])*t,A[i][1]+(A[i+1][1]-A[i][1])*t],[B[i][0]+(B[i+1][0]-B[i][0])*t,B[i][1]+(B[i+1][1]-B[i][1])*t]];
   let pt:number|null=null;for(let k=0;k<=n;k++){if(k===n&&i+2<L.length)continue;const t=k/n,[a,b]=at(t),o=off(a,b);
    if(pt!==null&&o!==off(...at(pt))){let lo=pt,hi=t;const po=off(...at(pt));for(let r=0;r<12;r++){const m=(lo+hi)/2;if(off(...at(m))===po)lo=m;else hi=m;}const [ea,eb]=at(po?hi:lo);if(o){ra.push(ea);rb.push(eb);flush();}else{flush();ra.push(ea);rb.push(eb);}}
    pt=t;if(o){flush();continue;}ra.push(a);rb.push(b);}}flush();}
 {const runs=new Map<string,[number,number][]>();for(const k of plan.border){let r=runs.get(k.zone);if(!r){runs.set(k.zone,r=[k.a]);}r.push(k.b);st.border!++;}
  for(const r of runs.values())if(r.length>1)ribbon(s2Offset(r,-PLAZA_BORDER.w/2),s2Offset(r,PLAZA_BORDER.w/2),LAND_C.walkEdge,LAND_Y.edge);}
 yield;
 /* stadium-fix2 (VERIFY-DEC11 #6): the hedgeClump read as little green pyramids on the grass; the island's own round 3-clump bush
    (broadleafBush, the shared foliage paint: 0 new materials) at half the old rhythm, and none within 16 m of a gate opening */
 function shrub(x:number,z:number,k:number){if(gatesXZ.some(g=>Math.hypot(x-g.x,z-g.z)<16)){reject('gate');return;}
  prop('bush',()=>{const b=broadleafBush(x,z,.55*k,{low:true,lobes:SHRUB_LOBES,foot:-.42*k-.05});put(b.leaves,b.paint??LAND_C.hedge,x,.42*k,z).userData.leafShade=b.shade;});st.shrubs++;}
 for(const p of plan.shrubs)shrub(p.x,p.z,.9);section('paving+kerb+shrubs');
 /* stadium-ground2: THE PERIMETER WALK (perimeterWalk.ts, landscape.ts plan.walk): the paving (the shop walk's colour + level) from the wall
    to the outer line, the edge band on that line (the shop walk's plaza-side edge: +-0.25 m) and the band's outer face (a kerb face from
    the edge's level down past the lawn, so the 8 cm step to the grass reads as a kerb, never a floating sheet). Cut into ~30 m pieces (each
    joins its own cell's batch: 0 new materials / draws per cell that already has the land's batch). Laid on the terrace (y 4.2, flat):
    put() lifts each piece by the ground under its centre. */
 function walk(W:WalkPair[],skip:[number,number][]){if(!W.length)return;const E=S2_WALK.edge,off=(s:number)=>skip.some(([a,b])=>s>a+1e-6&&s<b-1e-6);
  const runs:WalkPair[][]=[];let cur:WalkPair[]=[];
  for(let i=0;i<W.length;i++){const p=W[i];if(!i||off((W[i-1].s+p.s)/2)){if(cur.length>1)runs.push(cur);cur=[p];continue;}cur.push(p);if(p.s-cur[0].s>30){runs.push(cur);cur=[p];}}
  if(cur.length>1)runs.push(cur);
  const strip=(r:WalkPair[],cx:number,cz:number,a:(p:WalkPair)=>number,b:(p:WalkPair)=>number,yb:number|null)=>{const pos:number[]=[],idx:number[]=[];
   for(const p of r){const pa=a(p),pb=b(p);pos.push(p.x+p.nx*pa-cx,0,p.z+p.nz*pa-cz);if(yb===null)pos.push(p.x+p.nx*pb-cx,0,p.z+p.nz*pb-cz);else pos.push(p.x+p.nx*pa-cx,yb,p.z+p.nz*pa-cz);}
   for(let i=1;i<r.length;i++){const k=(i-1)*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   // wind every quad to face up (paving) / outward (the kerb face): sign from the first non-degenerate quad
   const v=(i:number)=>new T.Vector3(pos[i*3],pos[i*3+1],pos[i*3+2]);let flip=false;for(let t=0;t<idx.length;t+=3){const A=v(idx[t]),B=v(idx[t+1]),C=v(idx[t+2]),n=B.sub(A).cross(C.sub(A));if(n.lengthSq()<1e-8)continue;
    const p=r[Math.floor(t/6)];flip=yb===null?n.y<0:n.x*p.nx+n.z*p.nz<0;break;}
   if(flip)for(let t=0;t<idx.length;t+=3){const q=idx[t+1];idx[t+1]=idx[t+2];idx[t+2]=q;}
   g.setIndex(idx);g.computeVertexNormals();return g;};
  for(const r of runs){let cx=0,cz=0;for(const p of r){cx+=p.x+p.nx*3;cz+=p.z+p.nz*3;}cx/=r.length;cz/=r.length;
   for(const m of [put(strip(r,cx,cz,()=>S2_WALK.inner,p=>p.out,null),LAND_C.walk,cx,LAND_Y.walk,cz),put(strip(r,cx,cz,p=>p.out-E,p=>p.out+E,null),LAND_C.walkEdge,cx,LAND_Y.edge,cz),
    put(strip(r,cx,cz,p=>p.out+E,()=>0,-.13-LAND_Y.edge),LAND_C.walkEdge,cx,LAND_Y.edge,cz)])m.castShadow=false;st.flats+=3;
   // walking surface (footsteps / ride surface): the quads' bounds in ~6 m groups
   for(let i=1;i<r.length;i+=4){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let k=i-1;k<=Math.min(r.length-1,i+3);k++){const p=r[k];for(const o of [S2_WALK.inner,p.out]){const x=p.x+p.nx*o,z=p.z+p.nz*o;x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}}
    surfaceAreas.push({kind:S2_PAVING_KIND,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0});}}}
 // ---- hedges hugging the bowl's walls (solid: each box collides, flush with the wall, so no gap a walker can enter) ----
 for(const h of plan.hedges){if(!onS2Terrace(h.x,h.z,.2)){reject('hedge-terrace');continue;}
  prop('bush',()=>{put(new T.BoxGeometry(h.w,1.15+HEDGE_SINK,h.d),LAND_C.hedge,h.x,(1.15-HEDGE_SINK)/2,h.z);});/* ROUND4-Q3 (T5): its foot 4 cm into the lawn (it stood on the datum, 11 cm over the drawn lawn); the top stays 1.15 */
  collide({x:h.x,z:h.z,w:h.w,d:h.d},'hedge');st.hedges++;if(st.hedges%8===0)yield;}
 section('hedges');
 // ---- trees: forecourt rows (paved pits), the ring, the groves (grass pits = their baked contact shade) ----
 const tree=(p:LTree)=>{const r=.45*p.s,pave=p.zone==='forecourt-row'||p.zone==='globe-frame'||p.zone==='court';if(!free(p.x,p.z,Math.max(r,pave?1.4:1.2)))return;placed.push([p.x,p.z,pave?1.6:2.4*p.s]);
  const low=true,colour=TREE_GREENS[Math.abs(Math.floor(p.x*3+p.z*7))%TREE_GREENS.length],y0=pave?TREE_FOOT.pave:TREE_FOOT.grass;
  prop('tree',()=>{
   /* ROUND5-trees: s2TreeParts = trunk upright on the pit centre, its top inside the canopy (one tree) */
   if(p.kind==='pine'){const q=s2TreeParts(p,low);put(q.bark,'#9d805b',p.x,y0,p.z);put(q.leaves,q.paint??'#4a7552',p.x,y0,p.z).userData.leafShade=q.shade;st.pines++;
    assets.push({kind:'tree',x:p.x,z:p.z,w:.45*p.s,d:.45*p.s,visualW:3.4*p.s,visualD:3.4*p.s,canopyHeight:q.top-.7*p.s});}
   else{const b=s2TreeParts(p,low);put(b.bark,'#9d805b',p.x,y0,p.z);put(b.leaves,b.paint??colour,p.x,y0,p.z).userData.leafShade=b.shade;
    assets.push({kind:'tree',x:p.x,z:p.z,w:.45*p.s,d:.45*p.s,visualW:2*b.reach,visualD:2*b.reach,canopyHeight:b.top-.7*p.s});}});
  if(pave){/* ROUND3-R3 (owner: "the trees are not connected"): a square pit in the paving: the soil (20 mm over the apron) and a stone frame
    round it (12 mm higher, no overlap); the joints stop on the frame's outer edge (landscape.ts PIT_OUT) */const H=FC_PIT.half,O=H+FC_PIT.frame;
   {const g=new T.PlaneGeometry(2*H,2*H);g.rotateX(-Math.PI/2);put(g,LAND_C.pitPave,p.x,LAND_Y.pit,p.z);}
   {const pos:number[]=[],idx:number[]=[];const ring=[[-O,-O],[O,-O],[O,O],[-O,O]],inn=[[-H,-H],[H,-H],[H,H],[-H,H]];
    for(let i=0;i<4;i++)pos.push(ring[i][0],0,ring[i][1],inn[i][0],0,inn[i][1]);for(let i=0;i<4;i++){const a=i*2,b=((i+1)%4)*2;idx.push(a,b+1,b,a,a+1,b+1);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    {const v=(k:number)=>new T.Vector3(pos[k*3],0,pos[k*3+2]);if(v(idx[1]).sub(v(idx[0])).cross(v(idx[2]).sub(v(idx[0]))).y<0)for(let t=0;t<idx.length;t+=3){const q=idx[t+1];idx[t+1]=idx[t+2];idx[t+2]=q;}}
    g.setIndex(idx);g.computeVertexNormals();put(g,LAND_C.kerb,p.x,PIT_FRAME_Y,p.z);}}
  else{const g=new T.CircleGeometry(1.9*p.s,9);g.rotateX(-Math.PI/2);put(g,LAND_C.pitGrass,p.x,LAND_Y.grassPit,p.z);}
  collide(trunkCollider(p.x,p.z,.2*p.s),'tree');st.trees++;};
 for(const p of plan.trees){tree(p);if(st.trees%6===0)yield;}
 /* ROUND4-Q7: the globe's arc of frame trees (globePlace().frame) is not planted: the plaza grove's north row (landscape.ts PLAZA_GROVE) frames it on the grid */
 section('trees');
 yield;globePlinth();section('globe');
 // ---- the shops' setting and the entrance: planters (the island's planter: its own collider), bench pairs facing the windows ----
 for(const p of plan.planters){if(!free(p.x,p.z,1.1)){continue;}placed.push([p.x,p.z,1.1]);{const c0=town.children.length;t.planter(p.x,p.z);/* ROUND4-Q3 (T5): the island's planter stands on the datum; the plaza's paving lies 5 cm under it (the pot's foot hung 7.5 cm over the paving) */for(let i=c0;i<town.children.length;i++)town.children[i].position.y+=PLANTER_DROP;}local.push({x:p.x,z:p.z,w:1.6,d:1.6});st.boxes.push({x:p.x,z:p.z,w:1.6,d:1.6,kind:'planter'});st.planters++;}
 for(const b of plan.benches){if(!free(b.x,b.z,1.1)){continue;}placed.push([b.x,b.z,1.2]);t.bench(b.x,b.z,b.face);local.push({x:b.x,z:b.z,w:2,d:1});st.boxes.push({x:b.x,z:b.z,w:2,d:2,kind:'bench'});st.benches++;}
 /* ROUND3-R3: the 5-a-side court's step seats (dress.ts draws them): solid */if(S2_COURT_ON)collide(courtSeatBox(),'court-seats');
 section('planters+benches');
 // ---- lamp posts (the island's park lamp: no real light; its lens glows by the night factor like every other lamp) ----
 for(const l of plan.lamps){if(!free(l.x,l.z,.5)){continue;}placed.push([l.x,l.z,.5]);let head=0;prop('lamp',()=>{head=lampPost(put,l.x,l.z,0,'park');});collide({x:l.x,z:l.z,w:.42,d:.42},'lamp');st.lamps++;
  /* night-n3: its pool on the ground + the head's halo (the town's park lamp, comicPlaza.ts:224) */const g=groundLift(l.x,l.z),P=LAMP_POOL;spot('lamp',l.x,g+head,l.z,g+.03,P.r,P.halo);glowSpot(l.x,g+head,l.z,g+.03,P.core,0)/* night-merge: the stacked core pool */;}
 /* week-W3 fix 7 (connected by night-B): a pool on the perimeter walk under each Laws board's washer (its source), the lamps' size;
    kind 'wash' so the lamp count stays the posts; +36 instances in the ONE glow draw */
 for(const q of s2PerimPools()){const g=groundLift(q.x,q.z);const head=q.head-stadiumUp()/* ?shore=1: the list goes up with the land */;spot('wash',q.x,head,q.z,g+.03,q.r,q.halo);glowSpot(q.x,head,q.z,g+.03,q.core,0);}
 /* night-n3: the shops' spill (NIGHT-SPEC section 3 "Shop front spill": 3 spots a shop, 1.6 m out from the windows), on the shop walk */
 for(const b of s2Stores()){const ox=Math.sin(b.yaw),oz=-Math.cos(b.yaw),ax=Math.cos(b.yaw),az=Math.sin(b.yaw);
  for(const f of SHOP_SPILL.along){const x=b.window.x+ox*SHOP_SPILL.out+ax*f*b.window.w,z=b.window.z+oz*SHOP_SPILL.out+az*f*b.window.w;const y=b.front.y-stadiumUp();spot('shop',x,y+1,z,y+.03,SHOP_SPILL.r);}}
 yield;
 section('lamps');
 // ---- polish2-P3 (audit A7, A-16: "south-west of Gate C the hedge on the low wall stops and a bare grey strip carries on alone"): a PIER
 //      (the terrace wall's stone + coping colours) closes every end of the retaining wall's hedged run where it steps down to the kerb
 //      (westTerrain.ts buildWestWalls' own rule: a wall taller than the low-wall line is a hedge + collider, a lower one a kerb); each with its 1 m collider
 for(const e of terraceHedgeEnds()){if(local.some(o=>Math.max(o.w,o.d)<=1.3&&Math.hypot(o.x-e.x,o.z-e.z)<1.6)){reject('pier-tree');continue;}/* a tree / post already stands at the wall's end (the pond side's (-192.5, 62.4)) */const top=WEST.terrace+WALL.copingH+WALL.hedgeH+.12,foot=Math.min(westNatural(e.x,e.z),WEST.terrace)-.5,h=top-foot;
  const L=buildLift(e.x,e.z);/* put() lifts by the ground at the spot: hand it heights over that */put(new T.BoxGeometry(1,h,1),WALL.stone,e.x,foot+h/2-L,e.z);put(new T.BoxGeometry(1.2,.16,1.2),WALL.coping,e.x,top+.08-L,e.z);
  collide({x:e.x,z:e.z,w:1,d:1},'terrace-pier');st.piers=(st.piers??0)+1;}
 section('terrace-piers');
 // ---- plaza-globe (Dec 12 2026): the World Globe's PLINTH (globe/placement.ts; the sphere, points, arcs, rim text and kiosk screens are the
 //      lazy globe chunk's): a cream drum with a pool, a hedge ring on its coping (polish2-P3: no gold stand or meridian arc: the sphere floats), five kiosk bodies; one round
 //      collider for the drum (walkers go round it), one per kiosk. Baked like the rest (shared paint, no shadow, no new material).
 function globePlinth(){const G=globePlace(),x=G.x,z=G.z,R=G.R,seg=48;
  put(new T.CylinderGeometry(R,R+.12,1,seg),'#e8dfcd',x,.5,z);// the drum (its top 6 cm under the water)
  {const g=new T.CircleGeometry(R-1.5,seg);g.rotateX(-Math.PI/2);put(g,'#2f86c4',x,1.06,z).userData.machineGlow=[S2N.globe.water,false];}// the pool (night-n3: its water glows in its own blue at night)
  put(new T.CylinderGeometry(R+.03,R+.03,.22,seg,1,true),'#f4efe2',x,1.11,z);// the coping's outer band
  {const g=new T.RingGeometry(R-1.5,R+.03,seg);g.rotateX(-Math.PI/2);put(g,'#f4efe2',x,1.22,z);}// the coping's top
  {const g=new T.CylinderGeometry(R-1.5,R-1.5,.17,seg,1,true);g.scale(-1,1,1);put(g,'#d9cfbb',x,1.135,z);}// its inner lip, facing the water
  {const g=new T.TorusGeometry(R-.75,.42,5,seg);g.rotateX(Math.PI/2);g.scale(1,1,1.25);prop('bush',()=>{put(g,LAND_C.hedge,x,1.5,z);});}
  /* polish2-P3 (owner: "remove the gold ring around the globe and also the gold bottom. just have the globe float"): no stand, cup or
     meridian arc; the sphere floats GLOBE_RULES.gap m over the water. A soft dark disc on the water right under it (15 mm over the pool:
     the shadow that tells the eye it floats, not a missing support) */
  /* round4-Q6 (owner Dec 13: "add a base to the bottom that looks like it's projecting up the globe"; the dark disc "reads as a stain"):
     the shadow disc is gone; the hologram PROJECTOR stands in the pool's middle (GLOBE_PROJECTOR): a dark machined dish (a sloped drum
     from the water up to `top`), a raised collar round the lens, the lens (mint) and a thin neon band round the dish (both glow at night);
     its light cone and the light on the water are globe.ts's (the points / arcs batch). 216 triangles; the drum's collider covers it. */
  {const P=GLOBE_PROJECTOR,sg=24,h=P.top-1;put(new T.CylinderGeometry(P.rTop,P.r,h,sg,1,true),'#27343b',x,1+h/2,z);
   {const g=new T.RingGeometry(P.lens+.08,P.rTop,sg);g.rotateX(-Math.PI/2);put(g,'#34444d',x,P.top,z);}
   put(new T.CylinderGeometry(P.lens+.08,P.lens+.14,P.collar,sg,1,true),'#5fe3ff',x,P.top+P.collar/2,z).userData.machineGlow=[PROJ_GLOW.collar,false];
   {const g=new T.CircleGeometry(P.lens+.08,sg);g.rotateX(-Math.PI/2);put(g,'#b6ffd9',x,P.top+.05,z).userData.machineGlow=[PROJ_GLOW.lens,false];}
   {const y1=P.top-.1,y0=y1-.08,rAt=(y:number)=>P.r-(P.r-P.rTop)*(y-1)/h+.02;put(new T.CylinderGeometry(rAt(y1),rAt(y0),y1-y0,sg,1,true),'#57f08c',x,(y0+y1)/2,z).userData.machineGlow=[PROJ_GLOW.band,false];}}
  /* night-n3: one soft pool on the water under the floating sphere (NIGHT-SPEC: r = 1.2 x the plinth's R; the plinth's coping hides its rim) */
  {const g0=groundLift(x,z);spot('globe',x,g0+G.cy,z,g0+1.09,S2N.globe.spot*R);}
  for(const k of G.kiosks){const b=new T.BoxGeometry(1.8,2.9,.5);b.rotateY(k.yaw);put(b,'#244d49',k.x,1.45,k.z).userData.machineGlow=[S2N.globe.kiosk,false];/* night-n3: the kiosk bodies lit (their number panels: globe.ts) */
   const c=new T.BoxGeometry(2.05,.2,.72);c.rotateY(k.yaw);put(c,'#d8ae4e',k.x,2.98,k.z);
   collide({x:k.x,z:k.z,w:2,d:2,cornerRadius:1},'globe-kiosk');}
  collide({x,z,w:2*R,d:2*R,cornerRadius:R},'globe-plinth');}
 // ---- the new shore: palms (pairs, leaning their own way) on the sand line, a few rocks at the waterline ----
 const rocks=new Map<string,T.BufferGeometry[]>();/* stadium-fix2: per colour AND tile (one coast-long merge was a global chunk) */let sd=41;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};
 for(const s of plan.palmSpots){let x=-440;while(x<-396&&!(onIsland(x,s.z)&&distanceToShore(x,s.z)>=6))x+=.5;if(x>=-396){reject('no-sand');continue;}
  for(const [dx,dz,hk] of (s.z%48===0?[[0,0,1],[2.6,3.4,.8]]:[[0,0,1]]) as [number,number,number][]){const px=x+dx,pz=s.z+dz;
   if(CASTS.some(([cx,cz])=>Math.hypot(px-cx,pz-cz)<9)){reject('fishing');continue;}if(!free(px,pz,.6,false))continue;placed.push([px,pz,1.5]);t.palm(px,pz,s.h*hk,0,false);st.palms++;}
  // rocks: two or three at the waterline a little way along
  let wx=-440;const rz=s.z+9;while(wx<-396&&!onIsland(wx,rz))wx+=.5;if(wx>=-396||CASTS.some(([cx,cz])=>Math.hypot(wx-cx,rz-cz)<9)||Object.values(S2_CROSSINGS).some(([cx,cz])=>Math.hypot(wx-cx,rz-cz)<9))continue;
  for(let k=0;k<2;k++){const rad=.3+rnd()*.35,g=new T.IcosahedronGeometry(rad,0);g.scale(1,.55+rnd()*.25,.8+rnd()*.4);g.rotateY(rnd()*6.283);g.translate(wx+.6+rnd()*1.6,rad*.25-.04,rz+(rnd()-.5)*2.4);{const rk=(k%2)+'|'+s2LandZoneCell(wx,rz)+(shore()?'|'+rz:'')/* each by itself: seated as one, the pair at the water went up 2.2 m with its neighbours on the cliff */;let l=rocks.get(rk);if(!l)rocks.set(rk,l=[]);l.push(g);}st.rocks++;}}
 rocks.forEach((list,rk)=>{const i=+rk[0];if(!list.length)return;const m=mergeGeometries(list)!;list.forEach(g=>g.dispose());m.computeVertexNormals();m.computeBoundingBox();const c=m.boundingBox!.getCenter(new T.Vector3());m.translate(-c.x,0,-c.z);put(m,i?'#9a968c':'#7f7b72',c.x,0,c.z);});
 yield;
 section('palms+rocks');
 // ---- every piece made here: out of the shadow pass, painted (joins the chunk's no-shadow paint batch); count its triangles ----
 for(let i=n0;i<town.children.length;i++){const top=town.children[i],cell=(top.userData.s2Cell as string|undefined)??s2LandZoneCell(top.position.x,top.position.z);top.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;m.castShadow=false;m.userData.paintNoShadow=true;m.userData.batchCell=cell;st.meshes++;
  const g=m.geometry,tr=(g.index?g.index.count:g.getAttribute('position').count)/3;st.triangles+=tr;st.zoneTris[cell]=(st.zoneTris[cell]??0)+tr;});}
 (town.userData as {s2Landscape?:S2LandscapeStats}).s2Landscape=st;
 return st;
}

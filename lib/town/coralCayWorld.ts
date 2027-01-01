import {bothFaces} from './signPosts';
import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
// Coral Cay scenery (Sep 29 2026, revision 2): the winding, beach-lined causeway, its two sandbar stops and the
// irregular tropical cay with its beach-soccer court. Built inside buildTown with the island's own helpers
// (box/palm/house/sign…), so every mesh joins the existing 50 m spatial paint batches: no new materials beyond palette
// colours, no animation, no per-frame work. Shapes come from coralCay.ts, which movement, flight and the maps also read.
import {shore} from './shoreAll/gate';import {comicOn} from '../graphics/comicLook';import {fruitTrunk,seedAt,crate as kitCrate,football,railPost,KitBuilder,COMIC_PAINT} from './comicProps';import {facadesOn,landmarkFrontOn} from './comicFacadesDress';
import {groundingOn,registerUpright,UPRIGHT_SINK} from './grounding';
import {lampPost} from './lampPost';
import * as T from 'three';
import {puffGeo} from '../graphics/softBox';
import {trunkCollider,type Obstacle} from './simulation';
import {canopyHang,canopyLobe} from './canopyHang';
import {CAUSEWAY,CAUSEWAY_PATH,SANDBARS,CAY_SHORE,CAY_SAND,CAY_LAWN,CAY_CENTER,CAY_BOULEVARD,CAY_PLAZA,BEACH_COURT,CAY_HOUSES,CAY_HUTS,CAY_HUT_RADIUS,MAIN_SHORE_X,SHARKS_BEACH,COURT_BEACH,COURT_SCOREBOARD,onCourtBeach,ROUNDABOUT,WELCOME_ARCH,CAY_KONBINI,CAY_KONBINI_DOOR,FARM,FARM_FENCE_OBSTACLES,HOSTEL,CAY_HOMES,HOSTEL_PATHS,MINI_GOAL,inHostelArea,shoulderWidth,causewayRuns,offsetPoint,onCay,onSandbarStop,distanceToCayShore,cayJitter as jitter,type Sandbar,type PathSample,type RoadSide} from './coralCay';
import {INTERIOR_GRASS_COLOR} from './shoreline';
import {unlifted,elevationOn,buildLift,anchored} from './elevation';
import {cayGround,CAY_ELEVATION_BOX} from './coralCayElevation';
import {buildGridTerrain} from './coralCayTerrain';
import {effectiveTier,LOWEST_TIER} from '../graphics/heatTier';
import {ISLAND_SUN_POSITION} from '../graphics/islandLighting';
import {inCafeClear} from './seasideCafe';
import {LOUNGER,SET_LOUNGER,loungerBack,caySetSign,caySetNudge,CAY_SET_SEATS} from './beachLoungers';import {withScatterFootprint} from './scatterFootprint';
import {loungerPad,loungerBackGeo,towelGeo,LOUNGER_WOOD,FOOT_DEEP} from './loungerGeo';
import {tintGroundMesh} from '../graphics/groundTint';
import {surfOn} from './surfaceEdges';
import {broadleafTreesOn,broadleafBush,putClump,spotHash,comicTreeKit,CAY_PAIR_LOBES,CAY_TRIO_LOBES} from './broadleafTrees';import {installComicTrees} from './comicTrees';installComicTrees();
import {softOn,softLow,pebbleGeometry} from '../graphics/softBox';
import {hutWall,thatchRoof,hutDoor,hutTrim,hutWindow,onDrum,type HutPart} from './thatchHut';
import {islandArch,ARCH_LANTERN_COLOR} from './islandArch';
/** Polish Nov 27 2026: the welcome arch's paper lanterns (x, centre y, z, road height) for world.ts's night glows. */
/** The Coral Cay's built-in benches as seats (tests/seat-view.cjs): the Konbini bench and the beach court's two team benches (look north at the court). */
export const CAY_BENCH_SEATS:{x:number;z:number;yaw:number}[]=[];
const cayBenchSeat=(x:number,z:number,yaw:number)=>{if(!CAY_BENCH_SEATS.some(b=>b.x===x&&b.z===z))CAY_BENCH_SEATS.push({x,z,yaw});};
export const CAY_ARCH_LANTERNS:{x:number;y:number;z:number;floor:number}[]=[];
const m0Lift=(x:number,z:number)=>cayGround(x,z);
import {seawallX,seawallPier} from './eastCoast';
import {depthLowTier} from './townDepth';
import type {DecorPart,DecorPlant} from '../graphics/farmDecor';
import {untaggedProp,type PropTagger} from '../graphics/propReactions';
type Mesh=T.Mesh;
export type CayTools={
 box:(w:number,h:number,d:number,c:string,x:number,y:number,z:number)=>Mesh;
 cylinder:(r:number,h:number,c:string,x:number,y:number,z:number)=>Mesh;
 put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>Mesh;
 line:(a:T.Vector3,b:T.Vector3,r:number,c:string)=>Mesh;
 sign:(text:string,w:number,h:number,x:number,y:number,z:number,bg?:string,ink?:string,rotation?:number)=>Mesh;
 palm:(x:number,z:number,height?:number)=>void;
 house:(x:number,z:number,w:number,d:number,h:number,label:string,index:number)=>void;
 table:(x:number,z:number)=>void;
 planter:(x:number,z:number)=>void;
 path:(x:number,z:number,w:number,d:number)=>void;
 districtSign:(text:string,x:number,z:number)=>void;
 obstacles:Obstacle[];
 buildings:{x:number;z:number;w:number;d:number;height:number;name:string;cornerRadius?:number}[];
 assets:{kind:string;x:number;z:number;w:number;d:number;visualW?:number;visualD?:number;canopyHeight?:number;baseY?:number}[];
 surfaceAreas:{kind:string;x:number;z:number;w:number;d:number}[];
 /** Kick-reaction tagging (lib/graphics/propReactions.ts); identity when absent. */
 prop?:PropTagger;
};
export type CayLampSite={x:number;z:number;ground:number;region:'coral-cay';poolWidth?:number;poolDepth?:number};
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
/** The farm orchard (Coral Cay Farm): mango and citrus trees in rows, papayas at the ends. */
const CORAL_ORCHARD:[number,number,'mango'|'citrus'|'papaya'][]=[[655,-124,'mango'],[664,-124,'citrus'],[673,-124,'mango'],[682,-124,'citrus'],[655,-117.5,'citrus'],[664,-117.5,'mango'],[673,-117.5,'citrus'],[682,-117.5,'papaya'],[651.5,-120.5,'papaya']];
/** A farm fruit tree's canopy (an icosahedron of radius r at y 2.4, squashed to 0.85 high) and its five fruit, sitting on the real
 *  faceted leaves (lib/town/canopyHang.ts; Nov 8 2026: they floated beside the citrus canopies). */
/** Soft sweep (owner Nov 27 2026: orchard rows "all the same size"): each fruit tree +-15 % by spot (rows kept); 1 with `?soft=0`. */
/** Soft sweep 2: the orchard crowns are soft clumps (a smooth-shaded detail-1 icosahedron; the fruit seats on it). */
const CAY_LOBE_DETAIL=()=>softOn()?1:0;
const orchardScale=(x:number,z:number)=>softOn()?.85+.3*spotHash(x,z,96):1;
function coralTreeFruit(x:number,z:number,kind:'mango'|'citrus',i:number){const f=orchardScale(x,z),r=(kind==='mango'?1.55:1.3)*f,cy=2.4*f+cayGround(x,z)/* elevation: the canopy stands on the raised ground */,L=new T.Matrix4().compose(V(x,cy,z),new T.Quaternion(),V(r,r*.85,r)),out:T.Vector3[]=[];
 for(let k=0;k<5;k++){const a=k*1.3+i,el=Math.atan2(-.5+jitter(i,k)*.7,1.05),d=V(Math.cos(el)*Math.cos(a),Math.sin(el),Math.cos(el)*Math.sin(a));
  out.push(canopyHang([L],{x,y:cy,z},d,.3*.13,CAY_LOBE_DETAIL())??V(x+d.x*r*.8,cy+d.y*r*.68,z+d.z*r*.8));}
 return out;}
/** For tests/fruit-on-tree.cjs: each farm fruit tree's canopy and fruit. */
export function coralOrchardFruit(){return CORAL_ORCHARD.flatMap(([x,z,kind],i)=>{const f=orchardScale(x,z);return kind==='papaya'?[]:[{kind,x,z,cy:2.4*f+cayGround(x,z),r:(kind==='mango'?1.55:1.3)*f,detail:CAY_LOBE_DETAIL(),fruit:coralTreeFruit(x,z,kind,i)}];});}
/** Merge simple same-attribute boxes (the farm's soil rows) into one geometry. */
function mergeRows(parts:T.BufferGeometry[]){const pos:number[]=[],nor:number[]=[],idx:number[]=[];let o=0;for(const g of parts){const p=g.getAttribute('position'),n=g.getAttribute('normal');for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));}const index=g.index!;for(let i=0;i<index.count;i++)idx.push(index.getX(i)+o);o+=p.count;}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setIndex(idx);return g;}

/** The Cay's outdoor gashapon (lib/gashapon/machines.ts gs-cayplaza, gs-sharks; tests/qa-areas2-nov14.cjs keeps them in step) and
 *  the island camera's direction from them (GASHA_OUTDOOR_YAW). A palm in that corridor hides the kid and the machine. */
export const CAY_GASHAPON_VIEWS=[{x:594,z:-159},{x:670.62,z:-211.77}] as const;
const GASHA_VIEW_DIR={x:16/Math.hypot(16,33),z:33/Math.hypot(16,33)};
/** True when (x, z) stands between an outdoor Cay gashapon and the camera: up to 20 m towards it, within 6 m of the line. */
export function inGashaponView(x:number,z:number){return CAY_GASHAPON_VIEWS.some(m=>{const dx=x-m.x,dz=z-m.z,along=dx*GASHA_VIEW_DIR.x+dz*GASHA_VIEW_DIR.z,perp=dx*GASHA_VIEW_DIR.z-dz*GASHA_VIEW_DIR.x;return along>-2&&along<20&&Math.abs(perp)<6;});}

export function* buildCoralCay__steps(t:CayTools){
 const {box,cylinder,put,line,sign,palm,house,table,planter,path,districtSign,obstacles,buildings,assets,surfaceAreas}=t,prop=t.prop??untaggedProp;if(paceDue())yield;

 const lampSites:CayLampSite[]=[];if(paceDue())yield;
 // Elevation (Nov 26 2026): where a path climbs, timber risers cross it every STEP.rise of height (trail steps: the walked surface
 // stays the smooth ramp, each riser stands 4 cm proud). From the play camera they are the clearest sign that the ground is rising:
 // close together on a steep climb, none on the level. Plain paint in the cay's own chunks: no material, draw or texture.
 const STEP={rise:.17,minSlope:.12,proud:.04,tread:.16,color:'#9d805b'} as const;if(paceDue())yield;
 const cayPath=(x:number,z:number,w:number,d:number)=>{path(x,z,w,d);if(!elevationOn())return;
  const alongZ=d>w,len=alongZ?d:w,across=(alongZ?w:d)+.2,h=(t:number)=>alongZ?cayGround(x,z-d/2+t):cayGround(x-w/2+t,z);
  let last=h(0);for(let t=.25;t<len-.2;t+=.25){const y=h(t),slope=Math.abs(h(t+.5)-h(t-.5));if(slope<STEP.minSlope){last=y;continue;}if(Math.abs(y-last)<STEP.rise)continue;last=y;
   const px=alongZ?x:x-w/2+t,pz=alongZ?z-d/2+t:z;const riser=box(alongZ?across:STEP.tread,.11,alongZ?STEP.tread:across,STEP.color,px,-.0375+STEP.proud-.055,pz);riser.castShadow=true;riser.userData.drapeFrom=1;/* laid along the slope like its path, also the 2.4 m ones (elevationDrape.ts slopeSheets) *//* a shadow caster joins its chunk's shared paint batch (world.ts batchObject): no new draw */}};if(paceDue())yield;
 const farmDecor:DecorPlant[]=[];if(paceDue())yield;
 const z0=CAUSEWAY.z,P=CAUSEWAY_PATH,deck=CAUSEWAY.deckHalf;if(paceDue())yield;
 const flat=(m:Mesh)=>{m.castShadow=false;return m;};if(paceDue())yield;
 const overWater=(p:PathSample)=>p.s>=CAUSEWAY.sWater0-3&&p.s<=CAUSEWAY.sWater1;if(paceDue())yield;

 // ---- Curved strips along the centre line. Each strip is cut into ≤12-sample (~24 m) pieces, built relative to the
 // piece's middle and placed there, so it joins its own 50 m chunk. inner/outer are signed offsets (+ = right of
 // travel) and may vary along the road (beach widths); yInner/yOuter give sloped faces (the beach running into the sea).
 function strip(from:number,to:number,inner:(p:PathSample)=>number,outer:(p:PathSample)=>number,yInner:number,yOuter:number,color:string,shadow=false,piece=12,tint?:'sand'|'path'|'asphalt'){
  for(let a=from;a<to;a+=piece){
   const b=Math.min(to,a+piece),mid=P[(a+b)>>1],positions:number[]=[],indices:number[]=[];
   for(let i=a;i<=b;i++){const p=P[i],q=offsetPoint(p,inner(p)),r=offsetPoint(p,outer(p));positions.push(q.x-mid.x,yInner,q.z-mid.z,r.x-mid.x,yOuter,r.z-mid.z);if(i<b){const k=(i-a)*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
   if(g.getAttribute('normal').getY(0)<0){for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];g.setIndex(indices);g.computeVertexNormals();}
   const m=put(g,color,mid.x,0,mid.z);m.castShadow=shadow;if(tint)tintGroundMesh(m,tint);
  }
 }if(paceDue())yield;
 const last=P.length-1,firstWater=P.findIndex(p=>p.s>=CAUSEWAY.sWater0-3),lastWater=P.findIndex(p=>p.s>=CAUSEWAY.sWater1);if(paceDue())yield;
 // ---- Road surface: the Club Grounds street continues east and winds out to the cay. Sidewalks and asphalt never
 // overlap (performance guide: coplanar layers flicker at parachute distance).
 // The roundabout replaces the straight road where the causeway reaches the cay: the road stops at its outer edge.
 // The road ribbons stop where each roundabout arm flares out (5 m outside the ring); the flare shapes below meet their end edges exactly.
 // paths-junctions (owner shots 176 / 177, Nov 27 2026: a pavement jog and grass notches where the causeway meets the Club Grounds
 // junction): the main island's pavement is 2 m (to 6 m off the centre line), the causeway's 3 m (to 7 m). It keeps the junction's 6 m to
 // the junction's edge (s 2) and widens smoothly to 7 m by s 14, so the kerb line runs on without a step.
 const paveHalf=(p:PathSample)=>{const t=Math.min(1,Math.max(0,(p.s-2)/12));return 6+(deck-6)*t*t*(3-2*t);};if(paceDue())yield;
 const ARM_END=ROUNDABOUT.roadOuter+5,inRing=(p:{x:number;z:number})=>Math.hypot(p.x-ROUNDABOUT.x,p.z-ROUNDABOUT.z)<ARM_END;if(paceDue())yield;
 const iW=P.findIndex(inRing),iE=P.length-1-[...P].reverse().findIndex(inRing);if(paceDue())yield;
 for(const [a,b] of [[0,iW],[iE,last]] as [number,number][]){if(paceDue())yield;
  strip(a,b,()=>-4,()=>4,-.01,-.01,'#737c75',false,12,'asphalt');// Nov 10 2026: tinted like the main island's carriageways
  for(const side of [-1,1])strip(a,b,()=>side*4,p=>side*paveHalf(p),-.02,-.02,'#eddfbb',false,12,'path');
 }if(paceDue())yield;
 // Over the water the embankment slopes gently into the sea (no vertical cliff): a stone skirt, then — wherever sand or
 // stone meets the sea — a soft foam line (the main coast's pale waterline colour) and two shallow-water tints.
 // Shoreline widths: `contact` is where each side reaches the water. Long pieces keep these extra colours to a few batches.
 const slopeOf=(w:number)=>2.4*Math.min(1,w/1.5);if(paceDue())yield;
 const contact=(p:PathSample,side:RoadSide)=>{const w=shoulderWidth(p.s,side);return Math.max(deck+2.05,deck+w+slopeOf(w)*.9);};if(paceDue())yield;
 const wobble=(p:PathSample,side:RoadSide,k:number)=>.35*Math.sin(p.s/4.1+side*k)+.25*Math.sin(p.s/1.7+k);if(paceDue())yield;
 // Seam fix (Sep 29 2026): the cay coast meets the causeway at an angle, so each side reaches land at its own point.
 // Skirt, foam and shallows run on to that point (plus a few metres, tucked under the beach), and the shallows band
 // tapers its alpha to nothing over its first and last ~14 m, blending into the main-coast and cay-coast bands.
 const landIndex=(side:RoadSide)=>{let i=lastWater;while(i<last){const q=offsetPoint(P[i],side*(deck+2.6));if(onCay(q.x,q.z))break;i++;}return Math.min(last,i+3);};if(paceDue())yield;
 const isles=shore(),isleTo=isles?isles.ISLE_TO:0;if(isles)isles.sandStrips(put,comicOn());/* ?shore=1: the road stands high, its land falls to the old beach (shoreAll/isleBanks.ts) */if(paceDue())yield;
 for(const side of [-1,1] as RoadSide[]){if(paceDue())yield;
  // It stops where the roundabout's west arm flares out (Oct 15 2026): beyond that its top edge (level with the pavement
  // at -.02) ran on under the flare's paving, two coplanar layers that flicker from the jetpack.
  const end=Math.min(landIndex(side),iW);
  strip(isles?isleTo:firstWater,end,()=>side*deck,()=>side*(deck+2.4),-.02,-.5,'#bca987',false,12,comicOn()?'sand':undefined);/* comic: ground (owner Nov 29: the rim inked a line across the fishing view) */
  // The foam line and the shallows tint here are drawn by the island-wide moving shoreline (lib/graphics/islandShore.ts).
 }if(paceDue())yield;
 // Centre dashes share a 6 m rhythm along the curve, turned to the road's heading.
 for(let s=8;s<P[last].s-4;s+=6){if(paceDue())yield;const p=P[Math.round(s/P[last].s*last)];if(Math.hypot(p.x-ROUNDABOUT.x,p.z-ROUNDABOUT.z)<ARM_END+2)continue;const d=box(2,.008,.12,'#e6d7b5',p.x,.008,p.z);d.rotation.y=-Math.atan2(p.tz,p.tx);}if(paceDue())yield;
 // Lamps must stay off this paving on the main island, like every other street.
 // paths-junctions: the area follows the pavement's outer edge (it was 12 m wide under a 14 m deck, so the lawn's lip ran across the
 // pavement 1 m in: the grass slivers and notches of owner shot 177); three steps follow the widening (within 26 cm of it).
 for(const [x0,x1,half] of [[CAUSEWAY.roadStart,206,6.13],[206,210,6.5],[210,MAIN_SHORE_X,deck]] as const)surfaceAreas.push({kind:'path',x:(x0+x1)/2,z:z0,w:x1-x0,d:half*2});if(paceDue())yield;
 // Gate piers close both cut ends of the seawall (the road is still straight at the coast).
 const pierBox=(w:number,h:number,d:number,c:string,x:number,y:number,z:number)=>{const g=puffGeo(w,h,d,{openBottom:true,dome:h<.5?.06:0});return g?put(g,c,x,y,z):box(w,h,d,c,x,y,z);};if(paceDue())yield;// inflate pass: soft gate piers (owner shot 175)
 for(const side of [-1,1]){if(paceDue())yield;const z=z0+side*(deck+.55),px=softOn()?seawallX(z)??MAIN_SHORE_X-2.6:MAIN_SHORE_X-2.6;/* on the wall's line (owner shot 178: no gap) */if(!softOn()||!seawallPier(put,px,z)){pierBox(1,1.5,1,'#bca987',px,.55,z);pierBox(1.25,.24,1.25,'#eddfbb',px,1.4,z);}/* leftovers A2: one body with the wall */obstacles.push({x:px,z,w:1,d:1});}if(paceDue())yield;
 districtSign('CORAL CAY CAUSEWAY',215,-170.5);if(paceDue())yield;

 // ---- Beach shoulders: sand banks outside the deck in irregular stretches, sloping into the sea (coralCay.ts widths).
 // Near the cay they run on under the roundabout's west arm (they fill the beach either side of it); the paving sits 7-8 cm
 // above them, and the sand material carries no polygon offset, so the paving always wins (Oct 15 2026).
 for(const side of [-1,1] as RoadSide[])for(const [a,b] of causewayRuns(p=>shoulderWidth(p.s,side)>0)){if(paceDue())yield;
  const w=(p:PathSample)=>shoulderWidth(p.s,side);
  // Sand top, then a wet-sand slope into the sea whose width tapers with the bank, so bank tips stay pointed and soft.
  const a1=isles?Math.max(a,isleTo):a;
  strip(a1,b,()=>side*deck,p=>side*(deck+w(p)),-.09,-.09,'#f1d6a1',false,12,'sand');
  strip(a1,b,p=>side*(deck+w(p)),p=>side*(deck+w(p)+slopeOf(w(p))),-.09,-.47,'#dfc99e',false,12,comicOn()?'sand':undefined);
  // Palms and a few umbrellas on the widest banks; shells at the tide line.
  for(let i=a+3;i<=b-3;i+=4){if(paceDue())yield;const p=P[i],wi=w(p);if(wi<5.5)continue;
   if(i%13===0&&wi>8){const q=offsetPoint(p,side*(deck+wi*.5));umbrella(q.x,q.z,i);continue;}
   if(i%8<3){const q=offsetPoint(p,side*(deck+wi*(.55+jitter(i,side)*.2)));palm(q.x,q.z,5+jitter(i,3)*1.2);}}
  for(let i=a+1;i<b;i+=5){if(paceDue())yield;const p=P[i],q=offsetPoint(p,side*(deck+w(p)+slopeOf(w(p))*.4)),rock=put(new T.IcosahedronGeometry(.2+jitter(i,side+9)*.2,0),'#d2bc94',q.x,-.28,q.z);rock.scale.y=.5;}
 }if(paceDue())yield;
 // ---- Rails: pier-style timber posts and cream rails where there is no beach, open at the two sandbar spurs.
 const railAt=(p:PathSample,side:RoadSide)=>overWater(p)&&p.s>CAUSEWAY.sWater0-1&&shoulderWidth(p.s,side)===0&&!SANDBARS.some(b=>b.side===side&&Math.abs(p.s-b.spur.s)<b.spur.half+.5);if(paceDue())yield;
 for(const side of [-1,1] as RoadSide[])for(const [a,b] of causewayRuns(p=>railAt(p,side))){if(paceDue())yield;
  for(let i=a;i<b;i+=2){if(paceDue())yield;const j=Math.min(b,i+2),p=offsetPoint(P[i],side*CAUSEWAY.railHalf),q=offsetPoint(P[j],side*CAUSEWAY.railHalf);for(const y of [1.05,.55])line(V(p.x,y,p.z),V(q.x,y,q.z),y>1?.045:.032,'#eddfbb');}
  for(let i=a;i<=b;i+=2){if(paceDue())yield;const p=offsetPoint(P[i],side*CAUSEWAY.railHalf);cylinder(.065,1.05,'#9d805b',p.x,.525,p.z);}
  // Finished rail ends: a stouter capped post with a couple of boulders tucked at its foot, never a cut-off rail.
  for(const [i,dir] of [[a,-1],[b,1]] as [number,number][]){if(paceDue())yield;const p=offsetPoint(P[i],side*CAUSEWAY.railHalf);cylinder(.12,1.25,'#9d805b',p.x,.625,p.z);put(new T.SphereGeometry(.15,8,6),'#eddfbb',p.x,1.3,p.z);
   // Leftovers B (Nov 26 2026 night): at a sandbar spur's opening the boulders went 1-2 m INTO the gap and sat on the boardwalk's
   // entrance; there they tuck in beside the rail run instead (the opening stays clear across the spur's full 4 m).
   const spurEnd=SANDBARS.some(sb=>sb.side===side&&Math.abs(P[i].s-sb.spur.s)<sb.spur.half+3),out=spurEnd?-dir:dir;
   for(let k=0;k<2;k++){if(paceDue())yield;const q=offsetPoint(P[Math.max(0,Math.min(last,i+out*(1+k)))],side*(CAUSEWAY.railHalf+.45+k*.2)),rock=put(new T.IcosahedronGeometry(.32-k*.08,0),'#d2bc94',q.x,-.02+.12,q.z);rock.scale.y=.6;}}
  // Riprap boulders at the waterline where the flank meets the sea.
  for(let i=a+1;i<b;i+=2){if(paceDue())yield;const r=.55+jitter(i,side)*.5,p=offsetPoint(P[i],side*(deck+1.4+jitter(i,side+7)*.6)),rock=put(new T.IcosahedronGeometry(r*.8,0),jitter(i,side+3)>.5?'#d2bc94':'#bca987',p.x,-.38,p.z);rock.scale.y=.55;rock.rotation.y=i;if(isles)rock.userData.raised=true;/* ?shore=1: they stay at the water. Carried up the steep bank their feet were drawn out into blades of 2 m (raise.ts) */}
 }if(paceDue())yield;
 // Warm lamps every 24 m, alternating sides on the sidewalk edge. Same pieces as the street lamps, so the shared lamp
 // lens material and the night pool batches light them.
 const lamp=(x:number,z:number,ground:number)=>{
  prop('lamp',()=>{if(groundingOn()){lampPost(put,x,z,ground,'beach');return;}cylinder(.19,.22,'#384443',x,ground+.11,z).castShadow=false;cylinder(.065,4.2,'#384443',x,ground+2.1,z).castShadow=false;
  box(.62,.12,.62,'#384443',x,ground+4.22,z).castShadow=false;box(.43,.32,.43,'#ffe8ae',x,ground+3.99,z).castShadow=false;});
  obstacles.push({x,z,w:.38,d:.38});assets.push({kind:'cay-lamp',x,z,w:.38,d:.38,visualW:.65,visualD:.65});
  lampSites.push({x,z,ground:ground+.005+cayGround(x,z),region:'coral-cay',poolWidth:9,poolDepth:9});
 };if(paceDue())yield;
 for(let s=CAUSEWAY.sWater0+8,k=0;s<CAUSEWAY.sWater1-6;s+=24,k++){if(paceDue())yield;const p=P[Math.round(s/P[last].s*last)],side=(k%2?1:-1) as RoadSide;
  if(SANDBARS.some(b=>b.side===side&&Math.abs(p.s-b.spur.s)<5))continue;const q=offsetPoint(p,side*6.65);lamp(q.x,q.z,-.02);}if(paceDue())yield;
 /** Thatched hut (thatchHut.ts, owner shot 170: "feels very flat"): textured drum, thatch skirts on the old cone envelope, door, window. */
 function thatchHutAt(x:number,z:number,wallR:number,wallH:number,roofR:number,roofBase:number,roofH:number,seed:number,wallColor:string,roofColor:string){
  const low=softLow(),tinted=(p:HutPart)=>{const m=put(p.geo,p.color,x,0,z);if(p.tint)m.userData.vertexTint=p.tint;return m;};
  const w=hutWall(wallR,wallH+.3,seed,low);w.geo.translate(0,-.3,0);tinted({geo:w.geo,color:wallColor,tint:w.tint});
  const r=thatchRoof(roofR,roofH,seed,low,{r:wallR,y:wallH-roofBase});r.geo.translate(0,roofBase,0);tinted({geo:r.geo,color:roofColor,tint:r.tint}).castShadow=true;
  for(const p of onDrum(hutDoor(1.05,1.9,low),0,wallR-.03))tinted(p);
  for(const p of onDrum(hutWindow(1.5),Math.PI*.62,wallR-.02))tinted(p);
  for(const p of hutTrim(wallR,{y0:-.3,y1:wallH-.03,ring:2.08,ports:[[Math.PI,1.5],[-Math.PI*.62,1.5]]}))tinted(p);
 }if(paceDue())yield;
 // Welcome arch where the road straightens on the cay: two stucco piers and a beam over the road, signed both ways.
 // The piers stand on the pavement (between the 4 m kerb and the 7 m deck edge), clear of the carriageway and the zebra.
 {const x=WELCOME_ARCH.x,pz=WELCOME_ARCH.pierOffset,pw=WELCOME_ARCH.pierWidth,isle=softOn();
  // Inflate pass (owner shot 171: "make this more island feel"): palm-trunk posts, driftwood plank and lintel, thatch, lanterns, ferns (islandArch.ts).
  if(isle)for(const p of islandArch({half:pz,postR:pw/2,postTop:6.55,plankY:6.1,plankH:.95,plankW:pz*2+1.6,plankT:1.1,low:softLow()})){if(paceDue())yield;const m=put(p.geo,p.color,x,0,z0);if(p.tint)m.userData.vertexTint=p.tint;
   if(p.color===ARCH_LANTERN_COLOR)m.userData.machineGlow=[.45,'lantern'];}// polish Nov 27 2026: lit from inside at night (machineNightGlow.ts)
  // Polish Nov 27 2026 (owner shot 198, every paper lantern lit): the two lanterns under the lintel (islandArch.ts: under the plank,
  // 1.4 m in from each post) get world.ts's night halo and road pool.
  if(isle){const g=m0Lift(x,z0),under=6.1-.95/2;for(const e of [-1,1])CAY_ARCH_LANTERNS.push({x,y:g+under-.5,z:z0+e*(pz-1.4),floor:g+.02});}
  for(const side of [-1,1]){if(paceDue())yield;if(!isle){box(pw,6.2,pw,'#d6b58a',x,3.1,z0+side*pz);box(pw+.3,.3,pw+.3,'#eddfbb',x,6.3,z0+side*pz);}obstacles.push({x,z:z0+side*pz,w:pw,d:pw});}
  if(!isle){box(1.1,.9,pz*2+1.4,'#477c6a',x,6.1,z0);box(1.3,.18,pz*2+1.8,'#eddfbb',x,6.63,z0);}
  sign('WELCOME TO CORAL CAY',11,.8,x-.57,6.1,z0,isle?'#c99f6b':'#294f43',isle?'#3b2a1a':'#f4cc7c',-Math.PI/2);
  sign('CAUSEWAY · MAIN ISLAND',11,.8,x+.57,6.1,z0,isle?'#c99f6b':'#294f43',isle?'#3b2a1a':'#f4cc7c',Math.PI/2);}if(paceDue())yield;

 // ---- Roundabout (Sep 29 2026): one-way, anticlockwise on the map, where the causeway reaches the cay. Cars follow
 // lib/town/cayTraffic.ts. Asphalt ring, painted lane edges, give-way lines and zebra crossings on both arms, and a kerbed
 // central island with a palm and a football sculpture. All static palette meshes in the spatial batches.
 {const R=ROUNDABOUT,Rp=R.roadOuter+3,V2=(x:number,z:number)=>({x,z});
  // Arms: the road's end cross-section (the ribbon's last/first sample) and the outward direction along the road.
  const arms=[{p:P[iW],out:{x:-P[iW].tx,z:-P[iW].tz}},{p:P[iE],out:{x:P[iE].tx,z:P[iE].tz}}].map(({p,out})=>{
   const ang=Math.atan2(p.z-R.z,p.x-R.x),gap=Math.hypot(p.x-R.x,p.z-R.z);
   // Edge points at ±w (the ribbon's own offsetPoint, so the seam is shared exactly), ordered by angle round the ring.
   const edge=(w:number)=>{const a=offsetPoint(p,w),b=offsetPoint(p,-w),aa=Math.atan2(a.z-R.z,a.x-R.x),ba=Math.atan2(b.z-R.z,b.x-R.x);return Math.atan2(Math.sin(aa-ba),Math.cos(aa-ba))<0?[a,b]:[b,a];};
   const fillet=(from:{x:number;z:number},to:{x:number;z:number},back:number,n=10)=>{const k={x:to.x-out.x*back*.75,z:to.z-out.z*back*.75};return Array.from({length:n+1},(_,i)=>{const u=i/n,v=1-u;return V2(v*v*from.x+2*v*u*k.x+u*u*to.x,v*v*from.z+2*v*u*k.z+u*u*to.z);});};
   const circ=(r:number,a:number)=>V2(R.x+Math.cos(a)*r,R.z+Math.sin(a)*r);
   const fa=Math.asin(4/R.roadOuter)+.32,fp=Math.asin(7/Rp)+.32,[aLo,aHi]=edge(4),[pLo,pHi]=edge(7);
   return {ang,lo:ang-fa,hi:ang+fa,plo:ang-fp,phi:ang+fp,
    asLo:fillet(circ(R.roadOuter,ang-fa),aLo,gap-R.roadOuter),asHi:fillet(circ(R.roadOuter,ang+fa),aHi,gap-R.roadOuter),
    pvLo:fillet(circ(Rp,ang-fp),pLo,gap-Rp),pvHi:fillet(circ(Rp,ang+fp),pHi,gap-Rp),p,out};
  }).sort((a,b)=>a.ang-b.ang);
  const arc=(r:number,a0:number,a1:number,n=18)=>{while(a1<a0)a1+=Math.PI*2;return Array.from({length:n+1},(_,i)=>V2(R.x+Math.cos(a0+(a1-a0)*i/n)*r,R.z+Math.sin(a0+(a1-a0)*i/n)*r));};
  // One continuous asphalt surface: the ring plus both arm flares (curved entry/exit radii), the island as a hole.
  const outline:{x:number;z:number}[]=[];
  arms.forEach((m,k)=>{const next=arms[(k+1)%arms.length];
   outline.push(...m.asLo);                          // circle (lo angle) → road edge (lo side)
   outline.push(...m.asHi.slice().reverse());        // road edge (hi side) → circle (hi angle)
   outline.push(...arc(R.roadOuter,m.hi,next.lo).slice(1,-1));});
  const shape=new T.Shape();outline.forEach((q,i)=>{const x=q.x-R.x,y=-(q.z-R.z);i?shape.lineTo(x,y):shape.moveTo(x,y);});shape.closePath();
  const hole=new T.Path();hole.absarc(0,0,R.roadInner,0,Math.PI*2,true);shape.holes.push(hole);
  {const g=new T.ShapeGeometry(shape,24);g.rotateX(-Math.PI/2);tintGroundMesh(flat(put(g,'#737c75',R.x,-.01,R.z)),'asphalt');}
  // Pavement: fillet strips between the asphalt and pavement fillets, and sectors between the arms (same sample counts).
  const quadStrip=(inner:{x:number;z:number}[],outer:{x:number;z:number}[],color:string,y:number)=>{const positions:number[]=[],indices:number[]=[];
   inner.forEach((q,i)=>{const o=outer[i];positions.push(q.x-R.x,y,q.z-R.z,o.x-R.x,y,o.z-R.z);if(i<inner.length-1){const k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}});
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
   if(g.getAttribute('normal').getY(0)<0){for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];g.setIndex(indices);g.computeVertexNormals();}
   flat(put(g,color,R.x,0,R.z));};
  arms.forEach((m,k)=>{const next=arms[(k+1)%arms.length];quadStrip(m.asLo,m.pvLo,'#eddfbb',-.02);quadStrip(m.asHi,m.pvHi,'#eddfbb',-.02);
   let a1=next.lo,b1=next.plo;while(a1<m.hi)a1+=Math.PI*2;while(b1<m.phi)b1+=Math.PI*2;
   quadStrip(Array.from({length:25},(_,i)=>V2(R.x+Math.cos(m.hi+(a1-m.hi)*i/24)*R.roadOuter,R.z+Math.sin(m.hi+(a1-m.hi)*i/24)*R.roadOuter)),Array.from({length:25},(_,i)=>V2(R.x+Math.cos(m.phi+(b1-m.phi)*i/24)*Rp,R.z+Math.sin(m.phi+(b1-m.phi)*i/24)*Rp)),'#eddfbb',-.02);});
  // Markings: dashed island edge; the outer edge line breaks cleanly across each arm opening; give-way dashes where each
  // arm meets the ring (entering lane only); a zebra crossing a few metres back on each arm, fully on asphalt.
  for(let k=0;k<40;k+=2){if(paceDue())yield;const a0=k/40*Math.PI*2,a1=(k+1)/40*Math.PI*2,g=new T.RingGeometry(R.roadInner+.15,R.roadInner+.3,4,1,a0,a1-a0);g.rotateX(-Math.PI/2);flat(put(g,'#e6d7b5',R.x,.004,R.z));}
  arms.forEach((m,k)=>{const next=arms[(k+1)%arms.length];let a1=next.lo-.12,a0=m.hi+.12;while(a1<a0)a1+=Math.PI*2;
   // RingGeometry angles run anticlockwise in its own plane; after rotateX(-π/2) world angle θ maps to -θ.
   const g=new T.RingGeometry(R.roadOuter-.3,R.roadOuter-.15,24,1,-a1,a1-a0);g.rotateX(-Math.PI/2);flat(put(g,'#e6d7b5',R.x,.004,R.z));
   // Entering traffic drives toward the ring (-out); its lane is on its right: (out.z, -out.x) in this road's convention.
   const ax=Math.cos(m.ang),az=Math.sin(m.ang),rx=m.out.z,rz=-m.out.x,yaw=Math.atan2(m.out.x,m.out.z);
   for(let d=.5;d<=3.7;d+=.8){const q=V2(R.x+ax*(R.roadOuter+.45)+rx*d,R.z+az*(R.roadOuter+.45)+rz*d);const dash=box(.5,.012,.18,'#f5eed5',q.x,.012,q.z);dash.rotation.y=yaw+Math.PI/2;}
   const zp=P.reduce((b,q)=>Math.abs(Math.hypot(q.x-R.x,q.z-R.z)-(R.roadOuter+3.2))<Math.abs(Math.hypot(b.x-R.x,b.z-R.z)-(R.roadOuter+3.2))&&(q.x-R.x)*ax+(q.z-R.z)*az>0?q:b,m.p);
   for(let n=-3;n<=3;n+=1.5){const q=offsetPoint(zp,n);const stripe=box(1.6,.009,.65,'#f5eed5',q.x,.01,q.z);stripe.rotation.y=-Math.atan2(zp.tz,zp.tx);}});
  // Central island: kerb, lawn, a palm and a beach-soccer ball on a plinth (a nod to the court up the road).
  // The kerb fills the asphalt's hole exactly (island = roadInner, circumscribed 40-gon): the old 6.6 m low-poly kerb left a
  // ragged ring of cay lawn/sand showing between it and the asphalt (Oct 15 2026).
  {const kerbR=R.island/Math.cos(Math.PI/40);put(new T.CylinderGeometry(kerbR,kerbR,.3,40),'#d2bc94',R.x,.12,R.z);}const lawn=new T.CircleGeometry(R.island-.35,40);lawn.rotateX(-Math.PI/2);flat(put(lawn,'#739568',R.x,.285,R.z));
  palm(R.x-2,R.z-1.5,6.2);for(let k=0;k<6;k++){if(paceDue())yield;const a=k*1.05,bx=R.x+Math.cos(a)*4.6,bz=R.z+Math.sin(a)*4.6,c=k%2?'#c2458f':'#f4cc7c';putClump(put,[.46,.34,.46],-.28,bx,.55,bz,()=>{const b=put(new T.IcosahedronGeometry(.4,0),c,bx,.55,bz);b.scale.y=.7;return b;},c);}
  box(1.6,.9,1.6,'#eddfbb',R.x+2,.75,R.z+1.2);const kit=comicOn()?football(1.1,'#294f43',true):null,ball=put(kit?kit.geometry:new T.IcosahedronGeometry(1.1,1),kit?'#ffffff':'#f4edd3',R.x+2,2.3,R.z+1.2);ball.userData.skipRoofObstacle=true;if(kit)ball.userData.vertexTint=kit.tint;/* Dec 23 2026: a real ball's panels; the patches were flat discs that stuck out of it like shelves */
  else for(const [dx,dy,dz] of [[0,1,0],[1,.2,.3],[-.8,.3,.6],[.3,.4,-1],[-.5,-.2,-.8]] as [number,number,number][]){if(paceDue())yield;const l=Math.hypot(dx,dy,dz),patch=put(new T.IcosahedronGeometry(.34,0),'#294f43',R.x+2+dx/l*1.02,2.3+dy/l*1.02,R.z+1.2+dz/l*1.02);patch.scale.set(1,.35,1);}
  obstacles.push({x:R.x,z:R.z,w:R.island*2,d:R.island*2,cornerRadius:R.island});}if(paceDue())yield;
 // ---- Coral Cay Konbini (Sep 29 2026): Island Square's convenience store, again, facing the roundabout. Same recipe
 // (sign style, glazed front, sliding doors, stripe fascia, flat canopy) but its own beach look (user: "vary slightly"):
 // sun-bleached pastel stripes, a scalloped seafoam awning with a timber-and-thatch canopy edge, a surfboard rack, potted
 // tropical plants by the door, a bench and a chalkboard. The doors (CAY_KONBINI_DOOR) and 3 m in front stay clear.
 {const K=CAY_KONBINI,x=K.x,z=K.front-K.d/2,front=K.front;
  path(x,front+2,K.w+2,4);
  box(K.w,4.3,K.d,'#f1ecdd',x,2.15,z);box(K.w+.5,.22,K.d+.6,'#dde4dc',x,4.41,z);
  // Nov 13 2026 (owner: the Konbini looks dark at night): like Island Square's, the stripe band, fascia, windows, shelves and doors
  // glow with the night factor (world.ts `lit` marks, lib/graphics/machineNightGlow.ts), and the sign glows brighter.
  const lit=(m:T.Mesh,w:number,warm=false)=>{m.userData.machineGlow=[w,warm];return m;};
  box(K.w+.5,.12,1.7,'#fff4dc',x,3.35,front+.55);lit(box(K.w+.5,.9,1.15,'#fff4dc',x,3.9,front+.35),.18);
  for(const [y,h,c] of (landmarkFrontOn('CORAL CAY KONBINI')?[[4.18,.13,'#2f6f70'],[4.03,.1,'#fdfaf0'],[3.85,.2,'#3f8f8a']]:[[4.18,.13,'#f0b49a'],[4.03,.1,'#f4d98f'],[3.85,.2,'#8fcfc0']]) as readonly (readonly [number,number,string])[]){if(paceDue())yield;lit(box(K.w+.54,h,.06,c,x,y,front+.96),.5);for(const side of [-1,1])lit(box(.06,h,K.d+.6,c,x+side*(K.w/2+.26),y,z+.25),.4);}
  (sign('KONBINI',3.15,.66,x-.3,3.95,front+1.01,'#fff7e5','#3f8f6c').material as T.Material).userData.nightGlow=1.25;
  // Timber canopy edge with a short thatch fringe, then a scalloped seafoam-and-cream awning over the two windows.
  box(K.w+.6,.16,.18,'#9d805b',x,3.26,front+1.38);const fringe=box(K.w+.7,.2,.42,'#d7ad62',x,3.12,front+1.515);fringe.castShadow=false;
  const designed=landmarkFrontOn('CORAL CAY KONBINI');// comic look: comicLandmarkFronts.ts draws scalloped awnings, frames, a timber gable
  if(!designed)for(const wx of [x-3.4,x+2.8])for(let i=0;i<6;i++){if(paceDue())yield;const flap=box(.42,.34,.05,i%2?'#fff4dc':'#8fcfc0',wx-1.05+i*.42,2.9,front+.55);flap.rotation.x=.35;flap.castShadow=false;}
  lit(box(K.w-.6,2.6,.08,'#284e50',x,1.85,front+.04),.45,true);
  for(const wx of [x-3.4,x+2.8]){if(paceDue())yield;lit(box(2.4,2.1,.07,'#759f98',wx,1.75,front+.09),.62,true);for(const y of [.9,1.5,2.1]){if(paceDue())yield;lit(box(2.25,.08,.13,'#eee9d8',wx,y,front+.17),.5);for(let i=0;i<5;i++)lit(box(.24,.3,.08,['#f3d88e','#e2856a','#9fd0b4'][i%3],wx-.96+i*.46,y+.19,front+.14),.55);}}
  const door=CAY_KONBINI_DOOR.x;for(const side of [-1,1]){if(paceDue())yield;lit(box(.86,2.55,.08,'#87b1ad',door+side*.46,1.5,front+.22),.5,true);box(.035,2.6,.06,'#e8e7d5',door+side*.92,1.5,front+.28);}
  box(.04,2.6,.06,'#e8e7d5',door,1.5,front+.28);box(2.15,.07,.75,'#879b92',door,.04,front+.35);
  for(const side of [-1,1])box(.18,3.1,.22,'#eee9d8',x+side*(K.w/2-.2),1.6,front+.14);
  sign('CORAL CAY',1.8,.5,x+2.8,2.55,front+.23,'#fff4dc','#3f8f6c');
  box(1.8,.6,1.3,'#bac5bc',x+2.4,4.85,z-2);
  palm(x-K.w/2-2,front-1.5,6);planter(x+K.w/2+2.8,front+1.4);// 1 m further east: clear of the drinks machine (Sep 29 2026)
  // No potted plants by the doors any more: the east one went for the snack + drinks machines (Sep 29 2026) and the west one
  // for the two gashapon capsule machines (Nov 8 2026, lib/gashapon/machines.ts), which stand flush west of the doors.
  // Bench in front of the west window, facing the roundabout: 2 m further west since Nov 8 2026, so the gashapon pair's buying
  // spot in front of them stays clear.
  // benches3 (Dec 6 2026, bench audit S056): it looked south at the roundabout's carriageway 4.6 m away with its back to the shop; it
  // turns to look west along the shop-front pavement (the sitter watches people come in off the causeway), backrest on the east side.
  // The collider turns with it; the seeded scatter passes keep its old 2.2 x 0.7 footprint (scatterFootprint.ts).
  // bench-fixes (Dec 9 2026, owner OK; RC-34 d): 1.5 m toward the roundabout, same west-facing turn: the shop-front pavement (z -176)
  // keeps its full width (16 of 16 walkers stopped at the old bench face; island-connectivity pinch at (518.25,-176)).
  {const bx=x-5.4,bz=front+3.7;cayBenchSeat(bx,bz,-Math.PI/2);prop('bench',()=>{box(.55,.1,2.2,'#a67d55',bx,.48,bz);box(.08,.45,2.2,'#a67d55',bx+.25,.78,bz);for(const ez of [-.9,.9])box(.5,.45,.1,'#385a4e',bx,.23,bz+ez);});obstacles.push(withScatterFootprint({x:bx,z:bz,w:.7,d:2.2},{dx:0,dz:0,w:2.2,d:.7}));}
  // Chalkboard A-frame at the east corner, past the drinks machine (clear of the machines' buying spots): the day's refuel pick.
  {const cx=x+K.w/2+.7,cz=front+1.6;prop('sign',()=>{for(const dz of [-.16,.16]){const leg=put(new T.BoxGeometry(.72,1.05,.05),'#384443',cx,.5,cz+dz);leg.rotation.x=dz>0?-.28:.28;}
   sign('WATER + FRUIT',.6,.34,cx,.624,cz+.158,'#384443','#fff4dc').rotation.x=-.28;});obstacles.push({x:cx,z:cz,w:.8,d:.6});}
  // Surfboard rack against the west wall.
  {const rx=x-K.w/2-.55,rz=front-2.6;box(.14,1.1,3.2,'#9d805b',rx-.3,.55,rz);for(let i=0;i<3;i++){if(paceDue())yield;const b=box(.08,2.2,.58,['#8fcfc0','#f0b49a','#f4d98f'][i],rx,1.1,rz-1+i*1);b.rotation.z=-.16;}obstacles.push({x:rx-.1,z:rz,w:.9,d:3.2});}
  // Nov 27 2026 (owner shot 172: "these are floating"): where the sand falls away behind the store its ledge hung over a gap; a sandstone
  // foundation carries the walls 1.2 m down into the sand (inside the old footprint + 5 cm, so the collider and machine spot are unchanged).
  if(softOn())box(K.w+.1,1.3,K.d+.1,'#b49d78',x,-.55,z).userData.skipRoofObstacle=true;
  buildings.push({x,z,w:K.w,d:K.d,height:4.52,name:'CORAL CAY KONBINI'});obstacles.push({x,z,w:K.w,d:K.d});}if(paceDue())yield;
 // ---- Shared beach props.
 function umbrella(x0:number,z0:number,i:number){
  const NS=caySetSign(x0,z0),nudge=caySetNudge(x0,z0),x=x0+nudge.dx,z=z0+nudge.dz,moved=nudge.dx!==0||nudge.dz!==0;if(!CAY_SET_SEATS.some(u=>u.x===x&&u.z===z))CAY_SET_SEATS.push({x,z,s:NS});
  const lPad=(w:number,h:number,len:number,c:string,x:number,y:number,z:number):Mesh[]=>{const L=loungerPad(w,h,len,y);if(!L)return [box(w,h,len,c,x,y,z)];const sh=!(h<=.2&&y<.2),bm=put(L.base.g,LOUNGER_WOOD,x,L.base.y,z),cm=put(L.cushion.g,c,x,L.cushion.y,z);bm.castShadow=true;cm.castShadow=sh;/* batch keys as before: the base joins the umbrella pole's batch, the cushion the old pad's */return [bm,cm];},
   lBack=(w:number,h:number,len:number,c:string,x:number,y:number,z:number)=>{const g=loungerBackGeo(w,h,len);return g?put(g,c,x,y,z):box(w,h,len,c,x,y,z);},
   lTowel=(w:number,d:number,c:string,x:number,z:number)=>{const t=towelGeo(w,d);if(!t)return box(w,.015,d,c,x,.008,z);const m=put(t.g,c,x,t.y,z);m.castShadow=false;return m;};// Rail + beach props (owner 185): puffy cushions on rounded bases, padded backrests, puffy mats
  assets.push({kind:'beach-umbrella',x,z,w:.25,d:.25,visualW:4.2,visualD:4.2});
  cylinder(.055,2.7+FOOT_DEEP,'#9d805b',x,1.35-FOOT_DEEP/2,z);const canopy=put(new T.ConeGeometry(2.1,.7,10),i%2?'#477c6a':'#bd7657',x,2.8,z);canopy.rotation.y=i*.4;
  const targets:Mesh[]=[];canopy.userData.umbrellaTargets=targets;obstacles.push(moved?withScatterFootprint({x,z,w:.25,d:.25},{dx:-nudge.dx,dz:-nudge.dz,w:.25,d:.25}):{x,z,w:.25,d:.25});
  // benches3 (Dec 6 2026): sets on the south sand that looked inland are mirrored (NS -1, beachLoungers.ts CAY_MIRRORED_SETS) like North
  // Beach; their lounger colliders keep the old footprint for the seeded scatter passes (scatterFootprint.ts).
  for(const dx of [-1.1,1.1]){targets.push(...lPad(.8,.18,2.2,'#eddfbb',x+dx,.12,z+NS*1.2));const bk=loungerBack(z+NS*(SET_LOUNGER.padDz-SET_LOUNGER.padLen/2),SET_LOUNGER.top,NS),back=lBack(.8,.1,LOUNGER.backLen,i%2?'#589aa0':'#c8734f',x+dx,bk.y,bk.z);back.rotation.x=LOUNGER.backTilt*NS;/* Nov 13 2026: the backrest rises toward the head end (it leaned over the pad) */targets.push(back);obstacles.push(NS<0||moved?withScatterFootprint({x:x+dx,z:z+NS,w:.8,d:2.5},{dx:-nudge.dx,dz:1-NS-nudge.dz,w:.8,d:2.5}):{x:x+dx,z:z+1,w:.8,d:2.5});}
  const towel=lTowel(1.1,1.7,i%2?'#d69b61':'#8b9e6b',x+3,z+1);towel.rotation.y=.15*i;targets.push(towel);
 }if(paceDue())yield;
 function lifeguardChair(x:number,z:number){prop('post',()=>anchored(x,z,()=>lifeguardChairParts(x,z)));}if(paceDue())yield;
 function lifeguardChairParts(x:number,z:number){
  for(const dx of [-1,1])for(const dz of [-1,1])line(V(x+dx*1.106,-.35,z+dz*1.106),V(x+dx*.7,2.22,z+dz*.7),.07,'#9d805b');
  // (looks audit, Dec 22 2026: the puffed back was a brown boulder and the roof a cushion; on the sloping sand every part had its own height)
  const board=(w:number,h:number,d:number,c:string,px:number,py:number,pz:number)=>put(new T.BoxGeometry(w,h,d),c,px,py,pz);
  board(1.7,.14,1.7,'#eddfbb',x,2.27,z);board(1.7,.9,.12,'#bd7657',x,2.78,z-.79);
  for(const y of [.55,1.1,1.65])box(1.35,.07,.07,'#9d805b',x,y,z+.95+(2.2-y)*.16);
  cylinder(.05,1.7,'#9d805b',x+.7,3.1,z-.7);cylinder(.05,1.7,'#9d805b',x-.7,3.1,z-.7);board(2.3,.08,2.3,'#eddfbb',x,3.95,z);
  box(.04,.34,.5,'#d9534a',x+.7,3.7,z-.45);
  obstacles.push({x,z,w:2.4,d:2.4});
 }if(paceDue())yield;
 function star(x:number,z:number,r:number,yaw:number){
  const s=new T.Shape();for(let i=0;i<10;i++){const a=i*Math.PI/5,rr=i%2?r*.42:r;i?s.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):s.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);}s.closePath();
  const g=new T.ShapeGeometry(s);g.rotateX(-Math.PI/2);const m=flat(put(g,'#d69b61',x,-.035,z));m.rotation.y=yaw;
 }if(paceDue())yield;
 function teachingBoard(text:string,x:number,z:number,w=7.4){
  prop('sign',()=>{box(w+.2,.8,.14,'#9d805b',x,1.8,z);for(const dx of [-w/2+.3,w/2-.3])cylinder(.075,2.15,'#9d805b',x+dx,1.075,z);
  bothFaces(sign(text,w,.65,x,1.8,z+.08,'#477c6a'),.16);});obstacles.push({x,z,w:w+.2,d:.3});
 }if(paceDue())yield;
 /** Name board on two posts over a spur entrance, clear of the spur rails. */
 /* rail audit Nov 27 (owner 269 "plain blue box on the shore road"): the board's back was the sign's dark green, a blank slab from
  the trestle; it is timber now, like the posts (same paint batch, 0 draws) */
 function postSign(text:string,x:number,z:number){prop('sign',()=>{box(6.3,.7,.12,'#9d805b',x,2.2,z);for(const dx of [-3.1,3.1])cylinder(.07,2.5,'#9d805b',x+dx,1.25,z);bothFaces(sign(text,6,.55,x,2.2,z+.07,'#294f43','#f4cc7c'),.14);});for(const dx of [-3.1,3.1])obstacles.push({x:x+dx,z,w:.2,d:.2});}if(paceDue())yield;
 /** Flat outline slab (built relative to its centre) — the sandbars' irregular sand and wet rim. */
 function outlineSlab(points:{x:number;z:number}[],cx:number,cz:number,scale:number,top:number,depth:number,color:string){
  const shape=new T.Shape();points.forEach((p,i)=>{const x=(p.x-cx)*scale,z=-(p.z-cz)*scale;i?shape.lineTo(x,z):shape.moveTo(x,z);});shape.closePath();
  const m=flat(put(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,steps:1}),color,cx,top-depth,cz));m.rotation.x=-Math.PI/2;if(color==='#f1d6a1')tintGroundMesh(m,'sand');return m;
 }if(paceDue())yield;
 /** Soft shoreline round a star-shaped outline (sandbars, the cay): a wet-sand skirt sloping into the sea, a foam line
  *  where it meets the water and two shallow-water tints, offset along each point's outward radial direction. One mesh
  *  per band, built relative to the centre. */
 function shoreRings(points:{x:number;z:number}[],cx:number,cz:number,topY:number,skirt=2.6,alongNormal=false){
  // `alongNormal` (the cay's smooth spline coast): offset each point along the coast's own outward normal instead of the radial
  // direction, so the skirt's quads stay flat instead of twisting into long skewed facets that read as steps along the beach
  // and cut a zig-zag waterline (Oct 12 2026). The star-shaped sandbars keep the radial offset (no folds at their spikes).
  const n=points.length,dirs=points.map((p,i)=>{const dx=p.x-cx,dz=p.z-cz,l=Math.hypot(dx,dz)||1;if(!alongNormal)return {x:dx/l,z:dz/l};
   const a=points[(i+n-1)%n],b=points[(i+1)%n];let nx=b.z-a.z,nz=-(b.x-a.x);const m=Math.hypot(nx,nz)||1;nx/=m;nz/=m;if(nx*dx+nz*dz<0){nx=-nx;nz=-nz;}return {x:nx,z:nz};});
  const ring=(d0:(i:number)=>number,d1:(i:number)=>number,y0:number,y1:number,color:string)=>{const positions:number[]=[],indices:number[]=[];
   for(let i=0;i<n;i++){const p=points[i],d=dirs[i];positions.push(p.x-cx+d.x*d0(i),y0,p.z-cz+d.z*d0(i),p.x-cx+d.x*d1(i),y1,p.z-cz+d.z*d1(i));const a=i*2,b=((i+1)%n)*2;indices.push(a,b,a+1,b,b+1,a+1);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
   if(g.getAttribute('normal').getY(0)<0){for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];g.setIndex(indices);g.computeVertexNormals();}
   const m=flat(put(g,color,cx,0,cz));if(comicOn())tintGroundMesh(m,'sand');};
  const w=(i:number,k:number)=>.35*Math.sin(i*.9+k)+.25*Math.sin(i*2.3+k*2),edge=skirt*(.43+topY)/(.47+topY)*.97;
  ring(()=>0,()=>skirt,topY,-.47,'#dfc99e');
 }if(paceDue())yield;
 /** A prop spot on the sandbar: the requested offset, pulled toward the centre until it stands on walkable sand. */
 const onBar=(s:Sandbar,dx:number,dz:number,margin=0)=>{for(let k=1;k>.2;k-=.05){const x=s.x+dx*k,z=s.z+dz*k;if([[0,0],[margin,0],[-margin,0],[0,margin],[0,-margin]].every(([a,b])=>onSandbarStop(x+a,z+b)))return {x,z};}return {x:s.x,z:s.z};};if(paceDue())yield;

 // ---- Sandbar stops at the two bends: boardwalk spur through the rail gap, irregular sand, shade and a teaching sign.
 function sandbar(s:Sandbar,index:number){
  outlineSlab(s.outline,s.x,s.z,1,-.05,.45,'#f1d6a1');
  shoreRings(s.outline,s.x,s.z,-.05);
  surfaceAreas.push({kind:'sand',x:s.x,z:s.z,w:s.radius*2,d:s.radius*2});
  const zRail=s.spur.roadZ+s.side*CAUSEWAY.railHalf,zSand=s.side<0?s.spur.z0+1:s.spur.z1-1,len=Math.abs(zSand-zRail),zc=(zRail+zSand)/2;
  box(4,.2,len,'#b98f62',s.spur.x,-.1,zc);for(let d=.3;d<len;d+=.6)box(3.8,.008,.025,'#91704d',s.spur.x,.004,Math.min(zRail,zSand)+d);
  for(const side of [-1,1]){const x=s.spur.x+side*2;line(V(x,1.05,zRail),V(x,1.05,zSand),.045,'#eddfbb');const n=Math.round(len/3);for(let i=0;i<=n;i++){const z=zRail+(zSand-zRail)*i/n;cylinder(.065,1.05,'#9d805b',x,.525,z);cylinder(.12,1.2,'#9d805b',x,-.75,z);}}
  const far=-s.side; // Away from the road.
  for(const [dx,dz,h] of [[-10,far*3,5.8],[11,far*-2,5.2]] as [number,number,number][]){const p=onBar(s,dx,dz,1);palm(p.x,p.z,h);}
  {const p=onBar(s,index?-6:2,far*(index?4:4),3.5);umbrella(p.x,p.z,index);}
  for(let i=0;i<7;i++){const k=Math.floor(i*s.outline.length/7),o=s.outline[k],rock=put(new T.IcosahedronGeometry(.25+jitter(i,index)*.25,0),'#d2bc94',s.x+(o.x-s.x)*.9,-.05,s.z+(o.z-s.z)*.9);rock.scale.y=.55;}
  for(let i=0;i<3;i++){const p=onBar(s,-4+i*1.7,far*7-i*.4);star(p.x,p.z,.28+i*.04,i);}
 }if(paceDue())yield;
 sandbar(SANDBARS[0],0);if(paceDue())yield;sandbar(SANDBARS[1],1);if(paceDue())yield;
 // Starfish Sandbar: the barefoot stop (lifeguard lookout). Turtle Sandbar: restarts (kick-in or throw-in).
 {const s=SANDBARS[0],far=-s.side;{const p=onBar(s,6,far*6,1.5);lifeguardChair(p.x,p.z);}postSign('STARFISH SANDBAR',s.spur.x,s.spur.roadZ+s.side*(CAUSEWAY.railHalf+.5));}if(paceDue())yield;
 {const s=SANDBARS[1],far=-s.side;
  // A small practice goal on the sand for kick-ins toward a teammate.
  const g=onBar(s,-9,-far*4,2),gx=g.x,gz=g.z;for(const dx of [-1,1])box(.09,1.2,.09,'#fff1d3',gx+dx*1.2,.6,gz);box(2.5,.09,.09,'#fff1d3',gx,1.2,gz);for(let dx=-1.1;dx<=1.11;dx+=.275)box(.02,1.15,.02,'#c3d1b9',gx+dx,.6,gz-.6).castShadow=false;for(const dx of [-1.2,1.2]){if(paceDue())yield;for(let y=.3;y<1.2;y+=.3)box(.02,.02,.6,'#c3d1b9',gx+dx,y,gz-.3).castShadow=false;box(.02,1.15,.02,'#c3d1b9',gx+dx,.6,gz-.3).castShadow=false;}obstacles.push({x:gx,z:gz-.3,w:2.6,d:.8});
  postSign('TURTLE SANDBAR',s.spur.x,s.spur.roadZ+s.side*(CAUSEWAY.railHalf+.9));}if(paceDue())yield;

 // ---- The cay: foundation, an uneven sand ring (beach all round) and the lawn. Geometry is built relative to the cay
 // centre and placed there, so the three big surfaces sit in the cay's own chunk (never inflating a main-island batch).
 const C=CAY_CENTER;if(paceDue())yield;
 unlifted(()=>{// the three big surfaces and the shore rings carry their own heights (elevation.ts)
 {const outline=new T.Shape();CAY_SHORE.forEach((p,i)=>i?outline.lineTo(p.x-C.x,-(p.z-C.z)):outline.moveTo(p.x-C.x,-(p.z-C.z)));outline.closePath();
  const land=flat(put(new T.ExtrudeGeometry(outline,{depth:.64,bevelEnabled:false,steps:1}),'#dfc99e',C.x,-.82,C.z));land.rotation.x=-Math.PI/2;land.name='coral-cay-foundation';tintGroundMesh(land,'land');}
 {const positions:number[]=[],indices:number[]=[];
  CAY_SAND.forEach((s,i)=>{positions.push(s.outer.x-C.x,-.105,s.outer.z-C.z,s.inner.x-C.x,-.105,s.inner.z-C.z);const a=i*2,b=((i+1)%CAY_SAND.length)*2;indices.push(a,b,a+1,b,b+1,a+1);});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
  if(g.getAttribute('normal').getY(0)<0){for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];g.setIndex(indices);g.computeVertexNormals();}
  const sand=flat(put(g,'#f1d6a1',C.x,0,C.z));sand.name='coral-cay-sand';tintGroundMesh(sand,'sand');
  // Glitchy from above (Oct 13 2026) was fixed with a slope-scaled polygon offset on this cached '#f1d6a1' material. That
  // offset (factor -2) also outranked the Coral Cay roundabout and causeway paving 8-10 cm ABOVE the sand ring (Oct 15 2026,
  // user: "fix the roundabout, the road is covering that"): at the phone's reduced resolution the beach drew over the ring,
  // the arms and their pavements, leaving the zebra floating on sand. The sand now relies on real height gaps instead: the
  // ring meets the lawn edge to edge (no overlap), and the beach-court sand sits 3 cm over the lawn (below). No offset.
 }
 {const lawnShape=new T.Shape();CAY_LAWN.forEach((p,i)=>i?lawnShape.lineTo(p.x-C.x,-(p.z-C.z)):lawnShape.moveTo(p.x-C.x,-(p.z-C.z)));lawnShape.closePath();
  const g=elevationOn()?buildGridTerrain({outline:CAY_LAWN,centre:C,ground:cayGround,box:CAY_ELEVATION_BOX,coarse:effectiveTier()===LOWEST_TIER/* Battery saver at load: coralCayTerrain.ts */,sun:ISLAND_SUN_POSITION}).geometry:new T.ShapeGeometry(lawnShape).rotateX(-Math.PI/2);const lawn=flat(put(g,INTERIOR_GRASS_COLOR,C.x,-.112,C.z));lawn.name='coral-cay-lawn';tintGroundMesh(lawn,'grass');}
 // A soft coast all round: wet sand sloping into the sea, the main coast's pale waterline colour as foam, and shallows.
 shoreRings(CAY_SHORE,C.x,C.z,-.11,3,true);
 });if(paceDue())yield;

 // ---- Village: boulevard, plaza and a row of shops facing the road (house() fronts face +z, like the main island).
 CAY_HOUSES.forEach(([x,z,w,d,h,label],i)=>house(x,z,w,d,h,label,[2,0,1,3][i]));if(paceDue())yield;
 for(let i=0,x=CAY_BOULEVARD.x0+36;x<CAY_BOULEVARD.x1-4;x+=24,i++)lamp(x,z0+(i%2?1:-1)*6.8,-.1);if(paceDue())yield;
 path(CAY_PLAZA.x,CAY_PLAZA.z,CAY_PLAZA.w,CAY_PLAZA.d);if(paceDue())yield;
 for(const side of [-1,1])box(CAY_PLAZA.w,.12,.22,'#d2bc94',CAY_PLAZA.x,-.03,CAY_PLAZA.z+side*CAY_PLAZA.d/2);if(paceDue())yield;
 for(let x=CAY_PLAZA.x-CAY_PLAZA.w/2+3;x<CAY_PLAZA.x+CAY_PLAZA.w/2;x+=3)box(.035,.008,CAY_PLAZA.d-.4,'#d2bc94',x,-.03,CAY_PLAZA.z);if(paceDue())yield;
 // A ring of palms around a planted centre; tables and planters at the edges keep the crossing open.
 cylinder(3,.5,'#d2bc94',CAY_PLAZA.x+4,.2,CAY_PLAZA.z-6);if(paceDue())yield;putClump(put,[1.7,1.5,1.7],-.57,CAY_PLAZA.x+4,1,CAY_PLAZA.z-6,()=>put(new T.IcosahedronGeometry(1.6,0),'#739568',CAY_PLAZA.x+4,1,CAY_PLAZA.z-6));if(paceDue())yield;obstacles.push({x:CAY_PLAZA.x+4,z:CAY_PLAZA.z-6,w:6,d:6,cornerRadius:3});if(paceDue())yield;
 palm(CAY_PLAZA.x+4,CAY_PLAZA.z-6,6.4);if(paceDue())yield;
 // The east palm stands at the plaza's east edge (Nov 14 2026: at +9,+10 its canopy hid the player at the Bug Squad gashapon).
 for(const [x,z] of [[CAY_PLAZA.x-9,CAY_PLAZA.z+10],[CAY_PLAZA.x+13,CAY_PLAZA.z+5]])palm(x,z,6);if(paceDue())yield;
 table(CAY_PLAZA.x-8,CAY_PLAZA.z-9);if(paceDue())yield;table(CAY_PLAZA.x+10,CAY_PLAZA.z+3);if(paceDue())yield;planter(CAY_PLAZA.x-11,CAY_PLAZA.z-13);if(paceDue())yield;planter(CAY_PLAZA.x+11,CAY_PLAZA.z-13);if(paceDue())yield;
 for(let i=0;i<3;i++)lamp(CAY_PLAZA.x-12+i*12,CAY_PLAZA.z+13.5,-.03);if(paceDue())yield;
 // Café terrace tables and surfboards leaning outside the surf shop.
 {const [cx,cz,,cd]=CAY_HOUSES[0];for(const dx of [-5,4])table(cx+dx,cz+cd/2+4.4);}if(paceDue())yield;
 {const [sx,sz,,sd]=CAY_HOUSES[1];['#589aa0','#f4cc7c','#bd7657'].forEach((c,i)=>{const board=box(.62,2.1,.09,c,sx+3+i*.85,1.02,sz+sd/2+.35);/* 2.1 m (was 2.3): the tips reached into SURF SHOP's words (signs audit, Nov 25 2026) */board.rotation.x=-.18;board.rotation.z=(i-1)*.05;});obstacles.push({x:sx+3.85,z:sz+sd/2+.45,w:2.6,d:.6});}if(paceDue())yield;
 // Paths: plaza → court, road → huts, plaza → south beach. The first hut's path starts under the roundabout's pavement
 // (z -145.5), not under its asphalt (Oct 15 2026: it ran 1.6 m into the ring, 3 cm under the carriageway).
 cayPath(628,z0,48,3);if(paceDue())yield;cayPath(CAY_HUTS[1].x,-146.5,3,13);if(paceDue())yield;cayPath(CAY_HUTS[0].x,-143.5,3,4);if(paceDue())yield;cayPath(CAY_HUTS[2].x,-147,3,11);if(paceDue())yield;cayPath(CAY_PLAZA.x,-117,3,54);if(paceDue())yield;
 // Thatched huts: stucco drum, dark door, straw cone roof. Obstacles only (the cone is not a landing roof).
 CAY_HUTS.forEach((h,i)=>{
  if(softOn())thatchHutAt(h.x,h.z,CAY_HUT_RADIUS-.35,2.6,CAY_HUT_RADIUS+.75,2.7,1.9,i*3.7+1,i%2?'#e2c69a':'#d6b58a',i%2?'#d7ad62':'#d69b61');else{
  cylinder(CAY_HUT_RADIUS-.35,2.6,i%2?'#e2c69a':'#d6b58a',h.x,1.3,h.z);box(1.05,1.9,.12,'#365b56',h.x,.95,h.z+CAY_HUT_RADIUS-.37);
  cylinder(CAY_HUT_RADIUS+.55,.22,'#b9955a',h.x,2.62,h.z);put(new T.ConeGeometry(CAY_HUT_RADIUS+.75,1.9,10),i%2?'#d7ad62':'#d69b61',h.x,3.65,h.z);}
  obstacles.push({x:h.x,z:h.z,w:CAY_HUT_RADIUS*2-.5,d:CAY_HUT_RADIUS*2-.5,cornerRadius:CAY_HUT_RADIUS-.25});
  assets.push({kind:'hut',x:h.x,z:h.z,w:CAY_HUT_RADIUS*2-.5,d:CAY_HUT_RADIUS*2-.5,visualW:CAY_HUT_RADIUS*2+1.5,visualD:CAY_HUT_RADIUS*2+1.5,canopyHeight:4.6});
 });if(paceDue())yield;

 // ---- Beach soccer court (FIFA Beach Soccer Laws 2024-25, Law 1): 36 × 27 m sand pitch; 10 cm tape lines, preferably
 // blue; no line between the goalposts; red flags at the corners and both ends of the halfway line, yellow flags where
 // the imaginary penalty-area line (9 m) meets each touchline; goals 5.5 m wide × 2.2 m high.
 const K=BEACH_COURT,halfL=K.length/2,halfW=K.width/2,blue='#4a8bb0';if(paceDue())yield;
 // No sand box on a lawn: the court sits on COURT_BEACH, one organic sand surface that runs east into the beach ring
 // (same sand colour, 2.5 cm over the ring and 3 cm over the lawn: real height gaps, no polygon offset; Oct 15 2026). Built relative to the cay centre (cay chunk).
 {const shape=new T.Shape();COURT_BEACH.forEach((p,i)=>i?shape.lineTo(p.x-C.x,-(p.z-C.z)):shape.moveTo(p.x-C.x,-(p.z-C.z)));shape.closePath();
  const g=new T.ShapeGeometry(shape);g.rotateX(-Math.PI/2);tintGroundMesh(flat(put(g,'#f1d6a1',C.x,-.08,C.z)),'sand').name='beach-court-sand';}if(paceDue())yield;
 surfaceAreas.push({kind:'sand',x:K.x,z:K.z,w:K.length+16,d:K.width+13});if(paceDue())yield;assets.push({kind:'beach-soccer-court',x:K.x,z:K.z,w:K.length,d:K.width});if(paceDue())yield;
 for(const side of [-1,1])box(K.length,.014,.1,blue,K.x,-.07,K.z+side*halfW);if(paceDue())yield;
 for(const end of [-1,1])for(const side of [-1,1]){if(paceDue())yield;const inner=K.goalWidth/2,len=halfW-inner;box(.1,.014,len,blue,K.x+end*halfL,-.07,K.z+side*(inner+len/2));}if(paceDue())yield;
 // Five-metre substitution zone in front of the team benches (Law 3: rolling substitutions through this zone).
 for(const dx of [-2.5,2.5])box(.1,.014,1.2,blue,K.x+dx,-.07,K.z+halfW+.6);if(paceDue())yield;
 const flag=(x:number,z:number,color:string)=>{prop('flag',()=>{cylinder(.03,1.5,'#eddfbb',x,.75,z);box(.02,.34,.5,color,x,1.33,z+.26);});obstacles.push({x,z,w:.12,d:.12});};if(paceDue())yield;
 for(const sx of [-1,1])for(const sz of [-1,1])flag(K.x+sx*(halfL+.8),K.z+sz*(halfW+.8),'#d9534a');if(paceDue())yield;
 for(const sz of [-1,1]){if(paceDue())yield;flag(K.x,K.z+sz*(halfW+1),'#d9534a');for(const sx of [-1,1])flag(K.x+sx*(halfL-K.penalty),K.z+sz*(halfW+1),'#f4cc7c');}if(paceDue())yield;
 // Goals: posts and bar on the goal line, shallow nets behind (same build as the pocket futsal court's goals).
 for(const end of [-1,1]){if(paceDue())yield;
  const gx=K.x+end*halfL,back=gx+end*1.5,gw=K.goalWidth/2,h=K.goalHeight;
  prop('net',()=>{for(const side of [-1,1]){box(.12,h,.12,'#fff1d3',gx,h/2,K.z+side*gw);box(1.5,.07,.07,'#fff1d3',(gx+back)/2,h,K.z+side*gw);box(1.5,.07,.07,'#fff1d3',(gx+back)/2,.06,K.z+side*gw);}
  box(.12,.12,K.goalWidth+.12,'#fff1d3',gx,h,K.z);box(.07,.07,K.goalWidth,'#fff1d3',back,h*.55,K.z);
  for(let y=.2;y<=h;y+=.3)box(.022,.022,K.goalWidth,'#c3d1b9',back,y,K.z).castShadow=false;
  for(let z=-gw;z<=gw+.01;z+=.3){box(.022,h,.022,'#c3d1b9',back,h/2,K.z+z).castShadow=false;box(1.5,.022,.022,'#c3d1b9',(gx+back)/2,h,K.z+z).castShadow=false;}
  // Side nets (owner Nov 25: the side panels were open frames): cords on both sides, in the same batch as the back net.
  for(const side of [-1,1]){const sz=K.z+side*gw;for(let y=.2;y<h;y+=.3)box(1.5,.022,.022,'#c3d1b9',(gx+back)/2,y,sz).castShadow=false;
   for(let f=.3;f<1.5;f+=.3)box(.022,h,.022,'#c3d1b9',gx+end*f,h/2,sz).castShadow=false;}});
  for(const o of [{x:(gx+back)/2,z:K.z-gw,w:1.5,d:.14},{x:(gx+back)/2,z:K.z+gw,w:1.5,d:.14},{x:back,z:K.z,w:.14,d:K.goalWidth}])obstacles.push(o);
 }if(paceDue())yield;
 // Team benches face the pitch behind the substitution zone; low bleachers beyond them.
 for(const dx of [-6,6]){if(paceDue())yield;const x=K.x+dx,z=K.z+halfW+3.4;cayBenchSeat(x,z,Math.PI);prop('bench',()=>{box(4,.12,.65,'#a67d55',x,.55,z);box(4,.5,.09,'#a67d55',x,.9,z+.28);for(const ex of [-1.5,1.5])box(.13,.5,.5,'#385a4e',x+ex,.26,z);});obstacles.push({x,z,w:4,d:.8});}if(paceDue())yield;
 for(let row=0;row<3;row++){if(paceDue())yield;const h=.4+row*.4,z=K.z+halfW+7.2+row;box(24,h,.95,'#d2bc94',K.x,h/2,z);for(let x=K.x-11.5;x<=K.x+11.5;x+=1)box(.7,.1,.7,'#477c6a',x,h+.05,z);}if(paceDue())yield;
 obstacles.push({x:K.x,z:K.z+halfW+8.2,w:24,d:3});if(paceDue())yield;
 // Court scoreboard (it replaced the Beach Soccer Club building, removed at the user's request): a sturdy stucco wall
 // behind the boards, its dark score panel facing the pitch (a ball-hunt target mounts high on its east half).
 {const S=COURT_SCOREBOARD;box(S.w,S.h,S.d,'#d6b58a',S.x,S.h/2,S.z);box(S.w+.3,.25,S.d+.3,'#eddfbb',S.x,S.h+.1,S.z);
  box(S.w-1.2,1.9,.08,'#294f43',S.x,2.35,S.front+.02);sign('SHARKS BEACH COURT',S.w-1.6,.55,S.x-1.75,5.1,S.front+.05,'#477c6a','#f4cc7c').scale.set(.65,.65,1);/* on the west half: the round ball-hunt target on the east half covered its last words (same picture, drawn smaller) */
  // its back was a blank wall: the court from above, as on a coach's board (outline, halfway line, the two goals)
  {const b=S.z-S.d/2,L=(w:number,h:number,x:number,y:number)=>{box(w,h,.05,'#fff0cf',S.x+x,y,b-.09).castShadow=false;};box(6,3.4,.08,'#294f43',S.x,3.1,b-.02);
   for(const s of [-1,1]){L(5.2,.08,0,3.1+s*1.3);L(.08,2.52,s*2.56,3.1);L(.22,.7,s*2.71,3.1);}L(.08,2.52,0,3.1);}
  sign('HOME  0 – 0  AWAY',S.w-2,.7,S.x,2.7,S.front+.08,'#294f43','#f4cc7c');sign('PERIOD 1 · 12:00',S.w-3.4,.45,S.x,1.85,S.front+.08,'#294f43','#eddfbb');
  obstacles.push({x:S.x,z:S.z,w:S.w,d:S.d});assets.push({kind:'scoreboard',x:S.x,z:S.z,w:S.w,d:S.d,visualW:S.w+.3,visualD:S.d+.3});}if(paceDue())yield;
 umbrella(BEACH_COURT.x+7,COURT_SCOREBOARD.z-8,3);if(paceDue())yield;palm(BEACH_COURT.x-13,COURT_SCOREBOARD.z-9,5.8);if(paceDue())yield;// x-13, not x-6: clear of the Reef Friends gashapon's camera line (Nov 14 2026)
 // The three rules boards on the court's north side were removed (user, Sep 29 2026): the court islanders and the live
 // match commentary teach the format. The lane to the scoreboard's east half stays clear (a ball-hunt target is mounted there).
 for(const dx of [-17,17])palm(K.x+dx,K.z-halfW-11,6.2);if(paceDue())yield;

 // ---- Coral Cay Farm (south of the court): fuel for football. Every plant and prop is a plain palette mesh, so the
 // whole farm merges into the existing 50 m paint batches (a handful of draws); crops are very low-poly and never move.
 {const F=FARM,rnd=(i:number,k:number)=>jitter(i,k);
  const flatBox=(w:number,d:number,color:string,x:number,y:number,z:number)=>flat(box(w,.06,d,color,x,y,z));
  // Soil: one tilled field bed, its rows merged into a single geometry.
  flatBox(F.crops.x1-F.crops.x0+2,-89-(-129)-2,'#6e5540',(F.crops.x0+F.crops.x1)/2,-.07,-109);
  {const rows:T.BufferGeometry[]=[],cx=(F.crops.x0+F.crops.x1)/2,gap=F.beachTrack.w/2+.4;for(let z=-127.2;z<=-90.6;z+=1.4){if(paceDue())yield;if(Math.abs(z-F.track.z)<1.6)continue;
    // Each row stops either side of the beach track's aisle.
    for(const [a,b] of [[F.crops.x0,F.beachTrack.x-gap],[F.beachTrack.x+gap,F.crops.x1]]){if(paceDue())yield;const g=new T.BoxGeometry(b-a,.12,.7);g.translate((a+b)/2-cx,0,z+109);rows.push(g);}}
   const merged=mergeRows(rows);rows.forEach(g=>g.dispose());flat(put(merged,'#8b6a4a',(F.crops.x0+F.crops.x1)/2,-.02,-109));}
  // Audit B2 (Nov 25 2026): this lighter rectangle under the orchard met the cay's lawn in a ruler-straight seam of two greens. Surface
  // craft (?surf=1): not laid; the orchard stands on the lawn itself (one green, its mottle and clumps running through).
  if(!surfOn())flatBox(F.orchard.x1-F.orchard.x0+4,F.orchard.z1-F.orchard.z0+4,'#7a9e67',(F.orchard.x0+F.orchard.x1)/2,-.08,(F.orchard.z0+F.orchard.z1)/2);
  flatBox(F.pineapples.x1-F.pineapples.x0+1,F.pineapples.z1-F.pineapples.z0+1,'#8b6a4a',(F.pineapples.x0+F.pineapples.x1)/2,-.07,(F.pineapples.z0+F.pineapples.z1)/2);
  flatBox(F.melons.x1-F.melons.x0+1,F.melons.z1-F.melons.z0+1,'#8b6a4a',(F.melons.x0+F.melons.x1)/2,-.07,(F.melons.z0+F.melons.z1)/2);
  // Dirt tracks: path gate → across the farm, and a branch to the beach gate.
  if(elevationOn()){
   // Elevation (Nov 26 2026): the two tracks are ONE sheet sharing the vertices of their join. As two draped boxes on the bank their
   // edges were cut at different spots, so the side face of one showed as a dark seam where they meet.
   const T0=F.track,B=F.beachTrack,zA=T0.z-T0.w/2,zB=T0.z+T0.w/2,xa=B.x-B.w/2,xb=B.x+B.w/2,cx=(T0.x0+T0.x1)/2,cz=T0.z,pos:number[]=[],idx:number[]=[],at=new Map<string,number>();
   /* Dec 22 2026: the two far ends run out rounded, like a trodden path, not as a sawn plank */const END=1.2,narrow=(t:number)=>t<=0?1:Math.sqrt(1-.9*Math.min(1,t/END)**2),runOut=(a:number)=>[a-END*.6,a-END*.3,a-END*.1,a];
   const vtx=(x0:number,z0:number)=>{const k=x0.toFixed(3)+':'+z0.toFixed(3);let v=at.get(k);if(v===undefined){const x=B.x+(x0-B.x)*(z0>zB?narrow(z0-B.z1+END):1),z=T0.z+(z0-T0.z)*narrow(x0-T0.x1+END);v=pos.length/3;pos.push(x-cx,.06/* 4 cm over the tilled bed under it: the two sheets are cut at different spots, and on a twisted bank a 1 cm gap let the bed's dark soil poke through as a wedge */,z-cz);at.set(k,v);}return v;};
   const cuts=(a:number,b:number)=>{const n=Math.max(1,Math.ceil((b-a)/1.3));return Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);};
   const sheet=(xs:number[],zs:number[])=>{for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){const a=vtx(xs[i],zs[j]),b=vtx(xs[i+1],zs[j]),c=vtx(xs[i],zs[j+1]),d=vtx(xs[i+1],zs[j+1]);idx.push(a,c,b,b,c,d);}};
   const xs=[...cuts(T0.x0,xa),...cuts(xa,xb).slice(1),...cuts(xb,T0.x1-END).slice(1),...runOut(T0.x1)];sheet(xs,cuts(zA,zB));sheet(cuts(xa,xb),[...cuts(zB,B.z1-END),...runOut(B.z1)]);
   // its edges roll down into the lawn (the sheet lies 13 cm over the drawn grass: along its sides it showed as a board); not where it meets the tan path
   {const E=new Map<string,[number,number]>();for(let i=0;i<idx.length;i+=3)for(const [a,b] of [[idx[i],idx[i+1]],[idx[i+1],idx[i+2]],[idx[i+2],idx[i]]]){if(E.has(b+'>'+a))E.delete(b+'>'+a);else E.set(a+'>'+b,[a,b]);}
    const west=T0.x0-cx+.01,out=new Map<number,[number,number]>(),rim=new Map<number,number>(),edges=[...E.values()].filter(([a,b])=>pos[a*3]>west||pos[b*3]>west);
    for(const [a,b] of edges){const dx=pos[b*3]-pos[a*3],dz=pos[b*3+2]-pos[a*3+2],l=Math.hypot(dx,dz)||1;for(const v of [a,b]){const o=out.get(v)??[0,0];o[0]-=dz/l;o[1]+=dx/l;out.set(v,o);}}
    for(const [v,o] of out){const l=Math.hypot(o[0],o[1])||1,w=.2+.06*Math.sin(v*2.4);rim.set(v,pos.length/3);pos.push(pos[v*3]+(pos[v*3]<=west?0:o[0]/l*w),-.1,pos[v*3+2]+o[1]/l*w);}
    for(const [a,b] of edges)idx.push(a,rim.get(a)!,b,b,rim.get(a)!,rim.get(b)!);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();flat(put(g,'#c9a878',cx,-.06,cz));
  }else{
   flatBox(F.track.x1-F.track.x0,F.track.w,'#c9a878',(F.track.x0+F.track.x1)/2,-.06,F.track.z);
   flatBox(F.beachTrack.w,F.beachTrack.z1-F.beachTrack.z0,'#c9a878',F.beachTrack.x,-.06,(F.beachTrack.z0+F.beachTrack.z1)/2);
  }
  surfaceAreas.push({kind:'farm',x:(F.fence[0].x+F.fence[1].x)/2,z:-109,w:F.fence[1].x-F.fence[0].x,d:40});
  // Row crops, each at a different growth stage. Rows run east–west; the band z order teaches a rotation.
  const rowsIn=(z0:number,z1:number)=>{const out:number[]=[];for(let z=-127.2;z<=-90.6;z+=1.4)if(z>=z0&&z<=z1&&Math.abs(z-F.track.z)>=1.6)out.push(z);return out;};
  const along=(i:number)=>{const out:number[]=[];for(let x=F.crops.x0+.8;x<=F.crops.x1-.8;x+=1.5)if(Math.abs(x-F.beachTrack.x)>F.beachTrack.w/2+.5)out.push(x);void i;return out;};
  let n=0;
  for(const z of rowsIn(-128,-122.5))for(const x of along(0)){if(paceDue())yield;const h=1.3+rnd(n,1)*.4;cylinder(.05,h,'#8baa69',x,h/2,z);for(const s of [-1,1]){if(paceDue())yield;const leaf=box(.5,.04,.12,'#7a9e67',x+s*.2,h*.55,z);leaf.rotation.z=s*.5;}box(.1,.28,.1,'#e8be71',x+.08,h*.7,z);n++;} // Maize
  for(const z of rowsIn(-122,-117.5))for(const x of along(1)){if(paceDue())yield;const r=.3+rnd(n,2)*.08,k=n;putClump(put,[r*1.15,r*.8,r*1.15],-.18,x,.18,z,()=>{const g=put(new T.IcosahedronGeometry(r,0),k%2?'#8baa69':'#7a9e67',x,.18,z);g.scale.y=.6;return g;});n++;} // Leafy greens
  for(const z of rowsIn(-117,-113))for(const x of along(2)){if(paceDue())yield;box(.04,1.1,.04,'#9d805b',x,.55,z);putClump(put,[.32,.4,.32],-.42,x,.62,z,()=>put(new T.IcosahedronGeometry(.32,0),'#5b895e',x,.7,z));for(let k=0;k<3;k++)put(new T.IcosahedronGeometry(.08,0),'#d9534a',x+(k-1)*.18,.55+k*.12,z+.2);n++;} // Tomatoes on stakes
  for(const z of rowsIn(-110,-104.5))for(const x of along(3)){if(paceDue())yield;if(Math.hypot(x-F.scarecrow.x,z-F.scarecrow.z)<1.4)continue;const m=put(new T.IcosahedronGeometry(.34,0),'#8b6a4a',x,.05,z);m.scale.y=.4;put(new T.IcosahedronGeometry(.18,0),'#739568',x,.22,z);n++;} // Sweet potatoes
  for(const z of rowsIn(-104,-91))for(const x of along(4)){if(paceDue())yield;putClump(put,[.3,.28,.3],-.18,x,.18,z,()=>put(new T.IcosahedronGeometry(.26,0),'#5b895e',x,.18,z));box(.08,.14,.08,n%3?'#e8a33d':'#d9534a',x+.17,.24,z+.14);n++;} // Peppers
  // Orchard: mango and citrus trees in rows, papayas at the ends, bananas along the east fence.
  const trees=CORAL_ORCHARD;
  trees.forEach(([x,z,kind],i)=>{prop('tree',()=>{
   if(kind==='papaya'){if(comicOn()){const k=fruitTrunk(seedAt(x,z),3.25,.12,true),m=put(k.geometry,'#ffffff',x,0,z);m.userData.vertexTint=k.tint;}else cylinder(.12,3.2,'#9d805b',x,1.6,z);for(let k=0;k<6;k++){const leaf=box(1.3,.04,.3,'#739568',x+Math.cos(k)*.55,3.25,z+Math.sin(k)*.55);leaf.rotation.y=-k;leaf.rotation.z=.25;}for(let k=0;k<4;k++)put(new T.IcosahedronGeometry(.16,0),'#e8be71',x+Math.cos(k*1.6)*.18,2.8,z+Math.sin(k*1.6)*.18);}
   else{const f=orchardScale(x,z);/* comic: the kit trunk (comicProps fruitTrunk) under the comic crown lobe */if(comicOn()){const k=fruitTrunk(seedAt(x,z),1.75*f,.15,false),m=put(k.geometry,'#ffffff',x,0,z);m.userData.vertexTint=k.tint;}else cylinder(.16,1.6*f,'#9d805b',x,.8*f,z);const kit=comicTreeKit(),lg=kit?.lobe((kind==='mango'?1.55:1.3)*f,x*3.1+z,7),c=put(lg??canopyLobe((kind==='mango'?1.55:1.3)*f,CAY_LOBE_DETAIL(),softOn()),lg?'#ffffff':kind==='mango'?'#5b895e':'#739568',x,2.4*f,z);c.scale.y=.85;if(lg)c.userData.leafShade=lg.userData.leafShade;
    /* polish Nov 27 (owner shot 195, fruit in the sky): coralTreeFruit is in WORLD height (it adds cayGround for the test), but put() lifts
    every piece of this prop to the ground again (elevation.ts buildLift): the fruit stood a whole hill too high. Place it relative. */
    const g0=cayGround(x,z);for(const f of coralTreeFruit(x,z,kind,i))put(new T.IcosahedronGeometry(.13,0),kind==='mango'?'#e6a341':'#f4a53d',f.x,f.y-g0,f.z);}});
   obstacles.push(trunkCollider(x,z,kind==='papaya'?.12:.16));assets.push({kind:'fruit-tree',x,z,w:.5,d:.5,visualW:3.2,visualD:3.2,canopyHeight:3.4});
  });
  for(let z=-127;z<=-116;z+=2.8){if(paceDue())yield;const x=687;prop('bush',()=>{cylinder(.16,1.8,'#8baa69',x,.9,z);for(let k=0;k<5;k++){const leaf=box(1.5,.03,.38,'#7a9e67',x+Math.cos(k*1.25)*.55,1.95,z+Math.sin(k*1.25)*.55);leaf.rotation.y=-k*1.25;leaf.rotation.z=-.35;}put(new T.IcosahedronGeometry(.2,0),'#e8d25a',x+.2,1.4,z);});obstacles.push({x,z,w:.4,d:.4});}
  // Pineapple patch and a melon/pumpkin patch on the ground.
  for(let x=F.pineapples.x0+.8;x<=F.pineapples.x1-.6;x+=1.2)for(let z=F.pineapples.z0+.6;z<=F.pineapples.z1-.5;z+=1.3){if(paceDue())yield;const b=put(new T.IcosahedronGeometry(.2,0),'#d7ad62',x,.2,z);b.scale.y=1.35;put(new T.ConeGeometry(.2,.36,5),'#5b895e',x,.58,z);}
  {let k=0;for(let x=F.melons.x0+.9;x<=F.melons.x1-.6;x+=1.8)for(let z=F.melons.z0+.8;z<=F.melons.z1-.6;z+=1.7){if(paceDue())yield;const melon=k++%2===0,m=put(new T.IcosahedronGeometry(melon?.42:.36,0),melon?'#4f8a4f':'#e0873a',x+rnd(k,4)*.3,melon?.25:.22,z);m.scale.set(melon?1.3:1,.75,1);put(new T.IcosahedronGeometry(.12,0),'#739568',x+.35,.12,z+.3);}}
  // Farmhouse (tropical, Sep 29 2026 restyle): a raised, open-sided timber house on stilts under a steep thatched hip
  // roof with deep overhangs, woven screens on the back and sides, a shaded verandah and hanging fruit baskets.
  {const B=F.barn,deck=1.05;
   for(let i=0;i<=4;i++)for(const dz of [-1,1])cylinder(.14,deck,'#9d805b',B.x-B.w/2+.3+i*(B.w-.6)/4,deck/2,B.z+dz*(B.d/2-.3));
   box(B.w,.22,B.d,'#a67d55',B.x,deck,B.z);for(let x=B.x-B.w/2+.25;x<B.x+B.w/2;x+=.5)box(.03,.012,B.d-.1,'#91704d',x,deck+.12,B.z).castShadow=false;
   for(let i=0;i<=4;i++)for(const dz of [-1,1])cylinder(.1,2.8,'#9d805b',B.x-B.w/2+.3+i*(B.w-.6)/4,deck+1.4,B.z+dz*(B.d/2-.3));
   box(B.w-.6,2.2,.12,'#d7ad62',B.x,deck+1.2,B.z-B.d/2+.35);for(let y=deck+.3;y<deck+2.3;y+=.28)box(B.w-.6,.05,.14,'#c9a26b',B.x,y,B.z-B.d/2+.35).castShadow=false;
   for(const dx of [-1,1]){if(paceDue())yield;box(.12,1.2,B.d-.8,'#d7ad62',B.x+dx*(B.w/2-.35),deck+.7,B.z);for(let y=deck+.25;y<deck+1.3;y+=.25)box(.14,.05,B.d-.8,'#c9a26b',B.x+dx*(B.w/2-.35),y,B.z).castShadow=false;}
   const roof=new T.ConeGeometry(Math.SQRT1_2,1,4);roof.rotateY(Math.PI/4);const r=put(roof,'#d7ad62',B.x,deck+2.8+1.6,B.z);r.scale.set(B.w+3,3.2,B.d+3);
   box(B.w+3.1,.12,B.d+3.1,'#b9955a',B.x,deck+2.82,B.z);
   for(let k=0;k<3;k++)box(2.4-k*.5,.32,.9,'#a67d55',B.x,.04+k*.3,B.z+B.d/2+.45+(2-k)*.35);
   for(const dx of [-3.6,3.6]){if(paceDue())yield;cylinder(.25,.3,'#a67d55',B.x+dx,deck+2.15,B.z+B.d/2+.2);for(let k=0;k<3;k++)put(new T.IcosahedronGeometry(.12,0),['#e8d25a','#e6a341','#4f8a4f'][k],B.x+dx-.12+k*.12,deck+2.36,B.z+B.d/2+.2);line(V(B.x+dx,deck+2.3,B.z+B.d/2+.2),V(B.x+dx,deck+2.8,B.z+B.d/2+.2),.01,'#6e5540');}
   obstacles.push({x:B.x,z:B.z,w:B.w,d:B.d});}
  // Windmill (static) and a water tank on legs: water is the drink that matters most on a hot beach.
  {const W=F.windmill;for(const [dx,dz] of [[-.8,-.8],[.8,-.8],[.8,.8],[-.8,.8]])line(V(W.x+dx,0,W.z+dz),V(W.x+dx*.25,6,W.z+dz*.25),.06,'#9d805b');
   for(let k=0;k<6;k++){if(paceDue())yield;const blade=box(.28,1.8,.05,'#eddfbb',W.x,6.3,W.z+.35);blade.rotation.z=k*Math.PI/3;blade.position.x+=Math.sin(k*Math.PI/3)*.9;blade.position.y+=Math.cos(k*Math.PI/3)*.9;}
   box(.2,.2,1.4,'#9d805b',W.x,6.3,W.z-.4);box(.05,.8,.9,'#bd7657',W.x,6.3,W.z-1.1);obstacles.push({x:W.x,z:W.z,w:1.8,d:1.8});}
  {const K=F.tank;for(const [dx,dz] of [[-.6,-.6],[.6,-.6],[.6,.6],[-.6,.6]])cylinder(.07,1.8,'#9d805b',K.x+dx,.9,K.z+dz);cylinder(.95,1.5,'#8fc3bd',K.x,2.55,K.z);put(new T.ConeGeometry(1.25,.7,8),'#d7ad62',K.x,3.65,K.z);obstacles.push({x:K.x,z:K.z,w:1.6,d:1.6});}
  // Produce stand at the path gate: a counter under a striped awning, crates of the harvest in front.
  {const S=F.stand;box(S.w,.9,S.d,'#a67d55',S.x,.45,S.z);for(const dx of [-1,1])for(const dz of [-1,1])cylinder(.05,2.3,'#9d805b',S.x+dx*(S.w/2-.1),1.15,S.z+dz*(S.d/2-.1));
   const thatch=new T.ConeGeometry(Math.SQRT1_2,1,4);thatch.rotateY(Math.PI/4);put(thatch,'#d7ad62',S.x,2.75,S.z).scale.set(S.w+1.4,1,S.d+1.8);
   bothFaces(sign('FRESH FROM THE FARM',S.w-.2,.42,S.x,1.62,S.z+S.d/2+.06,'#e8a33d','#294f43'),.08);box(S.w-.1,.5,.06,'#294f43',S.x,1.62,S.z+S.d/2+.02);
   obstacles.push({x:S.x,z:S.z,w:S.w,d:S.d});}
  // Comic look (Nov 28 night): the farm's box props come from the comic prop kit (comicProps.ts: slatted two-tone crates, turned fence
  // posts, a built scarecrow); same spots, sizes and colliders.
  const kitPut=(k:{geometry:T.BufferGeometry;tint:Float32Array},x:number,y:number,z:number)=>{const m=put(k.geometry,'#ffffff',x,y,z);m.userData.vertexTint=k.tint;return m;};
  const crate=(x:number,z:number,fruit:string,i:number)=>{prop('crate',()=>{if(comicOn())kitPut(kitCrate(seedAt(x,z),'none',.8,.42,.55),x,0,z);else box(.8,.42,.55,'#a67d55',x,.21,z);for(let k=0;k<4;k++)put(new T.IcosahedronGeometry(.11,0),fruit,x-.24+k*.16,.46,z+(k%2?.1:-.1));});assets.push({kind:'crate',x,z,w:.8,d:.55});obstacles.push({x,z,w:.8,d:.55});void i;};
  ['#e8d25a','#d9534a','#e6a341','#4f8a4f'].forEach((c,i)=>crate(F.stand.x-1.5+i*1,F.stand.z+1.6,c,i));
  crate(F.barn.x+7.2,F.barn.z+3,'#e8be71',9);crate(F.barn.x+7.2,F.barn.z+1.9,'#e0873a',10);
  // Scarecrow in a football shirt keeps watch over the sweet potatoes.
  {const C=F.scarecrow;if(comicOn()){const P=COMIC_PAINT,b=new KitBuilder();
    b.cyl(.05,.07,2.2,P.woodD,0,1.1,0,7).box(1.6,.08,.08,P.woodD,0,1.75,0);// post and arms
    b.cyl(.34,.4,.75,'#477c6a',0,1.55,0,8).box(.36,.32,.02,'#fff0cf',0,1.6,.37).box(.14,.2,.025,'#477c6a',0,1.6,.385);// the football shirt, a cream number panel with its number
    for(const s of [-1,1])b.cyl(.13,.16,.55,'#477c6a',s*.52,1.72,0,6).add(new T.ConeGeometry(.08,.22,5),'#e8be71',s*.86,1.72,0,0,0,s*1.57);// sleeves and straw hands
    b.cyl(.36,.33,.36,'#eddfbb',0,1.05,0,8).add(new T.IcosahedronGeometry(.26,1),'#e8d5a3',0,2.2,0);// shorts, a sack head
    for(const s of [-1,1])b.add(new T.IcosahedronGeometry(.04,0),P.ink,s*.09,2.24,.23);b.box(.16,.025,.02,P.ink,0,2.12,.245);// button eyes, stitched smile
    b.cyl(.06,.42,.3,'#d7ad62',0,2.46,0,10).cyl(.5,.5,.03,'#e8be71',0,2.33,0,12);// straw hat with a brim
    kitPut(b.done(),C.x,0,C.z);}
   else{cylinder(.06,2.2,'#9d805b',C.x,1.1,C.z);box(1.6,.08,.08,'#9d805b',C.x,1.75,C.z);box(.8,.75,.3,'#477c6a',C.x,1.55,C.z);box(.36,.32,.02,'#fff0cf',C.x,1.6,C.z+.16);
   box(.7,.36,.28,'#eddfbb',C.x,1.05,C.z);put(new T.IcosahedronGeometry(.26,0),'#e8d5a3',C.x,2.2,C.z);put(new T.ConeGeometry(.42,.3,8),'#d7ad62',C.x,2.46,C.z);}obstacles.push({x:C.x,z:C.z,w:.4,d:.4});}
  // Fence: timber posts and rails, open at the gates (same pieces as the causeway rails; collision in FARM_FENCE_OBSTACLES).
  for(const o of FARM_FENCE_OBSTACLES){if(paceDue())yield;const horizontal=o.w>=o.d,len=Math.max(o.w,o.d);if(len<1){const k=groundingOn()?UPRIGHT_SINK.fence:0;cylinder(.06,1+k,'#9d805b',o.x,.5-k/2,o.z);if(k)registerUpright({what:'fence',x:o.x,z:o.z,r:.06,sink:k});obstacles.push(o);continue;}
   for(const y of [.45,.85]){if(paceDue())yield;const r=box(horizontal?len:.06,.07,horizontal?.06:len,'#a67d55',o.x,y,o.z);r.castShadow=false;}
   const posts=Math.max(1,Math.round(len/2.4)),sk=groundingOn()?UPRIGHT_SINK.fence:0;for(let k=0;k<=posts;k++){if(paceDue())yield;const t=-len/2+k*len/posts,px=o.x+(horizontal?t:0),pz=o.z+(horizontal?0:t);if(comicOn())kitPut(railPost(seedAt(px,pz),1.05+sk,COMIC_PAINT.wood,COMIC_PAINT.woodD),px,-sk,pz);else cylinder(.07,1.05+sk,'#9d805b',px,.525-sk/2,pz);}
   if(sk)registerUpright({what:'fence',x:o.x,z:o.z,r:.07,sink:sk,run:{hw:horizontal?len/2:.07,hd:horizontal?.07:len/2}});
   obstacles.push(o);}
  // Lush tropical planting (Sep 29 2026): sugar cane along the west fence, taro and hibiscus by the stand, bird-of-paradise
  // at the farmhouse steps, bougainvillea on the fences, monstera and ferns under the orchard, two breadfruit trees and
  // palms of varied heights outside the fence. All very low-poly and static, merged into the spatial batches.
  // Decorative plants are collected (not built here): lib/graphics/farmDecor.ts draws them as four instanced meshes that
  // thin on warm phones. Walk-through (no collisions), so a thinned plant never leaves an invisible obstacle.
  const plant=(...parts:DecorPart[])=>{const g=parts.length?cayGround(parts[0].x,parts[0].z):0;if(g)for(const p of parts)p.y+=g;/* elevation: the whole plant stands on the raised ground */farmDecor.push({parts});};
  const blob=(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:string,ry=0,rz=0):DecorPart=>({kind:'blob',x,y,z,sx,sy,sz,ry,rz,color});
  const broadLeaf=(x:number,z:number,size:number,yaw:number,color='#4f8a4f',y=size*.45+.15)=>blob(x,y,z,size,size*.16,size*.62,color,yaw,.35);
  // Sugar cane clumps along the west fence (clear of the path gate).
  for(let z=-128;z<=-90.5;z+=1.7){if(paceDue())yield;if(z>-116&&z<-107)continue;const parts:DecorPart[]=[];for(let k=0;k<3;k++){if(paceDue())yield;const h=2.1+rnd(z*3+k,5)*.9,x=599.2+(k-1)*.3,zz=z+(k%2)*.3;parts.push({kind:'stem',x,y:h/2-.16/* rooted, also where the bank falls away */,z:zz,sx:.04,sy:h,sz:.04,rz:(k-1)*.06,color:k%2?'#8baa69':'#a1ac6d'},/* long leaves that arch away from the top of the cane, in turn (Dec 23 2026: one level bar through each stem read as a cross) */...[0,1,2].map((j):DecorPart=>{const a=k*1.1+j*2.1+z,l=.85-.1*j,dr=.3+.32*j;return {kind:'blade',x:x-(k-1)*.03*h+Math.cos(a)*l*.42*Math.cos(dr),y:h*(1.02-.13*j)-.16-l*.42*Math.sin(dr)+.12,z:zz-Math.sin(a)*l*.42*Math.cos(dr),sx:l,sy:.02,sz:.065,ry:a,rz:-dr,color:j===1?'#9cc274':'#7fae63'};}));}plant(...parts);}
  // Taro (elephant ears) by the stand and the south fence.
  for(const [x,z] of [[614,-91.2],[616.5,-92],[618.6,-91],[606.5,-98.4],[616,-96]] as [number,number][])plant(...[0,1,2].map(k=>broadLeaf(x+Math.cos(k*2.1)*.5,z+Math.sin(k*2.1)*.5,.75,k*2.1,'#5b895e')),{kind:'stem',x,y:.25,z,sx:.05,sy:.5,sz:.05,color:'#739568'});
  // Hibiscus shrubs with red flowers.
  const flowerShrub=(x:number,z:number,flower:string)=>plant(blob(x,.36,z,.55,.47,.55,'#5b895e'),...[0,1,2,3,4].map(k=>blob(x+Math.cos(k*1.3)*(k%2?.34:.42),.41+(k%2)*.28,z+Math.sin(k*1.3)*(k%2?.34:.42),.11,.11,.11,flower)));
  for(const [x,z] of [[608.2,-102.6],[614,-102.6],[603.5,-127]] as [number,number][])flowerShrub(x,z,'#d9534a');
  // Bird-of-paradise at the farmhouse steps.
  for(const [x,z] of [[F.barn.x-2.2,F.barn.z+F.barn.d/2+1],[F.barn.x+2.2,F.barn.z+F.barn.d/2+1]] as [number,number][])plant(...[0,1,2,3].flatMap(k=>[{kind:'blade',x:x+(k-1.5)*.18,y:.5,z,sx:.12,sy:1,sz:.04,rz:(k-1.5)*.2,color:'#5b895e'} as DecorPart,{kind:'cone',x:x+(k-1.5)*.18,y:1.05,z,sx:.08,sy:.34,sz:.08,rz:1.2,color:k%2?'#f08a3c':'#4a8bb0'} as DecorPart]));
  // Bougainvillea on the long fence runs: a clump every 3.3 m.
  for(const o of FARM_FENCE_OBSTACLES){if(paceDue())yield;if(o.w<3&&o.d<3)continue;const horizontal=o.w>=o.d,len=Math.max(o.w,o.d);for(let t=-len/2+1.4;t<len/2-1;t+=3.3){if(paceDue())yield;const x=o.x+(horizontal?t:0),z=o.z+(horizontal?0:t);plant(...[0,1,2].map(k=>{const r=.2+rnd(t,k)*.08;return blob(x+(horizontal?(k-1)*.3:0),.75+(k%2)*.25,z+(horizontal?0:(k-1)*.3),r,r,r,k===1?'#739568':'#c2458f');}));}}
  // Monstera under the orchard trees: each leaf rises from its own spot of ground (looks audit, Dec 22 2026: they hung 20 to 70 cm in the air, no stem).
  for(const [x,z] of trees.map(([x,z])=>[x,z]) as [number,number][])for(const k of [0,1])plant(broadLeaf(x+Math.cos(k*3+x)*1.1,z+Math.sin(k*3+x)*1.1,.55,k*3+x,k?'#3f7a4f':'#5b895e',.15));
  for(const [x,z] of [[647.8,-126.2],[647.8,-115.5]] as [number,number][]){if(paceDue())yield;prop('tree',()=>{cylinder(.2,2.2,'#8a6a4a',x,1.1,z);const lg=comicTreeKit()?.lobe(1.75,x*3.1+z,7),c=put(lg??new T.IcosahedronGeometry(1.75,0),lg?'#ffffff':'#3f7a4f',x,3.1,z);c.scale.y=.9;if(lg)c.userData.leafShade=lg.userData.leafShade;for(let k=0;k<4;k++)put(new T.IcosahedronGeometry(.2,0),'#9cc05a',x+Math.cos(k*1.6)*1.3,2.5,z+Math.sin(k*1.6)*1.3);});obstacles.push(trunkCollider(x,z,.2));assets.push({kind:'fruit-tree',x,z,w:.6,d:.6,visualW:3.5,visualD:3.5,canopyHeight:4.6});}
  for(const [x,z,h] of [[594,-127,6.8],[594.5,-94,5.2],[660,-96,6.2],[681,-97,4.8],[692.5,-120,5.6],[640,-86,5.4]] as [number,number,number][])palm(x,z,h);
  // Signs: the farm's name at the path gate and two short fuelling lessons (the farmers explain more).
  // Farm gateway over the track at the west fence gate (off the tan path): timber posts on the gate edges, a crossbeam
  // with a small thatch cap, and the farm's name facing both ways.
  {const gx=F.fence[0].x,g=F.gates.find(q=>q.segment===5)!,za=Math.min(g.from,g.to)-.35,zb=Math.max(g.from,g.to)+.35,zc=(za+zb)/2,span=zb-za;
   for(const z of [za,zb]){if(paceDue())yield;box(.36,3.9,.36,'#9d805b',gx,1.95,z);obstacles.push({x:gx,z,w:.4,d:.4});}
   box(.42,.3,span+.9,'#9d805b',gx,3.8,zc);const cap=box(1.1,.22,span+1.4,'#d7ad62',gx,4.06,zc);cap.castShadow=false;
   box(.14,.85,span-1.1,'#477c6a',gx,3.15,zc);
   sign('CORAL CAY FARM',span-1.4,.62,gx-.09,3.15,zc,'#477c6a','#f4cc7c',-Math.PI/2);sign('CORAL CAY FARM',span-1.4,.62,gx+.09,3.15,zc,'#477c6a','#f4cc7c',Math.PI/2);}
  teachingBoard('FOOD IS FUEL · CARBS GIVE ENERGY',F.crops.x0+10,F.fence[0].z-1.6,8.6);
  teachingBoard('HOT DAY? WATER FIRST',F.tank.x+5,F.tank.z+2.6,6.6);
 }if(paceDue())yield;
 // ---- Hostel neighbourhood (Sep 29 2026): where visiting youth teams stay for beach-soccer tournaments, plus seven small
 // islander homes (stilted cottages, pastel bungalows with pitched tin roofs, thatched huts) with porches and gardens.
 // Everything is a static palette mesh (windows use the shared window colours, so they glow at night with the rest).
 // Six homes remain (one stilted cottage in front of the verandah was removed, user request Sep 29 2026).
 {const H=HOSTEL;
  house(H.x,H.z,H.w,H.d,H.h,'CORAL CAY HOSTEL',1);
  // Verandah across the front: timber deck, posts, a pastel tin roof, hammocks and a big bright sign on the parapet.
  const vz=H.z+H.d/2+H.verandah.d/2;box(H.w,.18,H.verandah.d,'#a67d55',H.x,.09,vz);
  for(let i=0;i<=6;i++){if(paceDue())yield;const x=H.x-H.w/2+.2+i*(H.w-.4)/6;cylinder(.09,3.1,'#eddfbb',x,1.55,vz+H.verandah.d/2-.2);}
  const tin=box(H.w+.6,.12,H.verandah.d+.5,'#8fc3bd',H.x,3.15,vz);tin.rotation.x=.12;
  for(const [a,b] of [[1,2],[4,5]]){if(paceDue())yield;const x0=H.x-H.w/2+.2+a*(H.w-.4)/6,x1=H.x-H.w/2+.2+b*(H.w-.4)/6,zz=vz+H.verandah.d/2-.25;for(let k=0;k<6;k++){if(paceDue())yield;const t0=k/6,t1=(k+1)/6,sag=(t:number)=>1.25-Math.sin(t*Math.PI)*.45;line(V(x0+(x1-x0)*t0,sag(t0),zz),V(x0+(x1-x0)*t1,sag(t1),zz),.09,a===1?'#bd7657':'#589aa0');}}
  box(10.4,1.5,.2,'#294f43',H.x,H.h+1.1,H.z+H.d/2-.4);sign('CORAL CAY HOSTEL',10,1.2,H.x,H.h+1.1,H.z+H.d/2-.28,'#e8a33d','#294f43');
  for(const dx of [-4.6,4.6])box(.16,1.4,.16,'#294f43',H.x+dx,H.h+.45,H.z+H.d/2-.4);
  // Surfboards and bikes by the steps.
  ['#589aa0','#f4cc7c','#d9534a'].forEach((c,i)=>{const b=box(.6,2.2,.08,c,H.x+H.w/2-1.2-i*.8,1.1,vz+H.verandah.d/2+.5);b.rotation.x=-.2;});
  for(let i=0;i<2;i++)prop('bike',()=>{const bx=H.x-H.w/2+2+i*1.4,bz=vz+H.verandah.d/2+.8;for(const dx of [-.45,.45]){const w=put(new T.TorusGeometry(.32,.04,5,12),'#294f43',bx+dx,.36,bz);w.castShadow=false;}line(V(bx-.45,.36,bz),V(bx,.8,bz),.03,i?'#d9534a':'#4a8bb0');line(V(bx,.8,bz),V(bx+.45,.36,bz),.03,i?'#d9534a':'#4a8bb0');line(V(bx-.1,.82,bz),V(bx+.25,.82,bz),.03,'#294f43');});
  // QA11 D-1: collide only where the boards and bikes stand (the deck front has only posts). One 17 m rail across the whole front
  // walled off the verandah and left the hostel ball's pickup (behind its training bag) reachable only by sliding in sideways.
  obstacles.push({x:H.x+H.w/2-2,z:vz+H.verandah.d/2+.5,w:2.8,d:.8},{x:H.x-H.w/2+2.7,z:vz+H.verandah.d/2+.8,w:2.8,d:.9});
  // Team-kit washing line: visiting clubs' shirts drying in the sea breeze.
  // (looks audit, Dec 22 2026: each shirt was lifted by the ground under it, so on the bank they hung 30 to 60 cm off the line, and the line off its posts)
  {const x0=567,x1=575.5,z=-120.5,g0=buildLift(x0,z),g1=buildLift(x1,z);for(const x of [x0,x1]){if(paceDue())yield;cylinder(.06,2.1,'#9d805b',x,1.05,z);obstacles.push({x,z,w:.2,d:.2});}unlifted(()=>{line(V(x0,1.95+g0,z),V(x1,1.95+g1,z),.012,'#eddfbb');
   ['#477c6a','#d9534a','#4a8bb0','#f4cc7c','#477c6a','#d9534a'].forEach((c,i)=>{const x=x0+.8+i*1.35,g=g0+(g1-g0)*(x-x0)/(x1-x0);box(.62,.62,.05,c,x,1.62+g,z);box(.9,.2,.05,c,x,1.84+g,z);box(.22,.18,.06,'#fff0cf',x,1.62+g,z+.02);});});}
  lamp(H.x-H.w/2-1.2,-113.2,-.05);lamp(573,-101.9,-.05);
 }if(paceDue())yield;
 for(const [x,z,w,d] of HOSTEL_PATHS)cayPath(x,z,w,d);if(paceDue())yield;
 CAY_HOMES.forEach((h,i)=>{
  const porchZ=h.z+2.9;
  if(h.style==='hut'){if(softOn())thatchHutAt(h.x,h.z,2.2,2.5,2.95,2.6,1.8,h.x*.37+h.z*.11,h.color,h.roof);else{cylinder(2.2,2.5,h.color,h.x,1.25,h.z);box(1,1.85,.12,'#365b56',h.x,.93,h.z+2.15);cylinder(2.7,.2,'#b9955a',h.x,2.52,h.z);put(new T.ConeGeometry(2.95,1.8,10),h.roof,h.x,3.5,h.z);}
   box(2.6,.16,1.3,'#a67d55',h.x,.08,h.z+2.75);if(h.porch!==false)for(const dx of [-1.1,1.1])cylinder(.06,1.9,'#9d805b',h.x+dx,.95,h.z+3.3);
   // looks audit (Dec 22 2026): the two posts carried nothing. A thatched canopy leans from the wall, under the eave, onto them.
   if(h.porch!==false)box(2.8,.17,1.5,h.roof,h.x,2.13,h.z+2.86).rotation.x=.2;
   obstacles.push({x:h.x,z:h.z,w:4.2,d:4.2,cornerRadius:2});}
  else{const stilt=h.style==='stilt',floor=stilt?1.2:.35,wall=2.5,w=stilt?4.8:5.4,d=stilt?4.2:4.6;
   if(stilt)for(const dx of [-1,1])for(const dz of [-1,1])cylinder(.1,floor,'#9d805b',h.x+dx*(w/2-.2),floor/2,h.z+dz*(d/2-.2));
   // (comic look: the facade kit draws body, door, windows and a closed tiled roof: comicFacadesDress.ts CAY_HOMES_DEFS, placed by world.ts)
   const kit=comicOn()&&facadesOn();
   box(w+.3,.2,d+.3,'#a67d55',h.x,floor,h.z).userData.noDrape=true;// a house floor stays level (elevationDrape.ts slopeSheets)
   // looks audit (Dec 22 2026): the bungalows' decks hung 25 to 45 cm over the lawn on nothing. A stone foot, 0.6 m into the ground, and a step up.
   if(!stilt){put(new T.BoxGeometry(w+.1,floor+.5,d+.1),'#b9a58a',h.x,(floor-.7)/2,h.z);put(new T.BoxGeometry(w-.2,floor+.5,1.36),'#b9a58a',h.x,(floor-.7)/2,porchZ-.43);box(1.5,.36,.42,'#a67d55',h.x-w/2+1.45,.04,porchZ+.54);}
   if(!kit)box(w,wall,d,h.color,h.x,floor+wall/2,h.z);
   // Door and two windows on the porch side (window colour joins the shared night-glow window batches).
   if(!kit){box(.9,1.8,.08,'#365b56',h.x-.8,floor+.95,h.z+d/2+.04);for(const dx of [.9,-2])box(.8,.8,.08,'#3d625c',h.x+dx+(dx<0?0:.2),floor+1.4,h.z+d/2+.04);
   for(const side of [-1,1]){const r=box(w+1,.1,d/2+1,h.roof,h.x,floor+wall+.55,h.z+side*(d/4+.25));r.rotation.x=side*.42;}
   const gable=new T.Shape();gable.moveTo(-d/2,0);gable.lineTo(d/2,0);gable.lineTo(0,1.05);gable.closePath();for(const end of [-1,1]){const g=new T.ExtrudeGeometry(gable,{depth:.1,bevelEnabled:false});g.rotateY(Math.PI/2);put(g,h.color,h.x+end*(w/2)-.05,floor+wall,h.z);}}
   // Porch: deck, two posts, a lean-to roof and steps down to the garden.
   box(w,.16,1.5,'#a67d55',h.x,floor,porchZ-.4);for(const dx of [-1,1])cylinder(.06,wall,'#eddfbb',h.x+dx*(w/2-.2),floor+wall/2,porchZ+.2);
   const lean=box(w+.4,.08,1.8,h.roof,h.x,floor+wall-.05,porchZ-.35);lean.rotation.x=.18;
   if(stilt){for(let k=0;k<3;k++)box(1.2,.14,.35,'#a67d55',h.x+w/2-.9,floor-(k+1)*.35,porchZ+.5+k*.3);
    for(const dx of [-.56,.56])put(new T.BoxGeometry(.09,.2,1.75),'#9d805b',h.x+w/2-.9+dx,floor*.5-.12,porchZ+.79).rotation.x=.86;}// the stairs' two side beams (the steps hung in the air)
   // the back door opened onto 1.2 m of air: a landing on two posts and the same stairs down to the lawn
   if(stilt){box(1.7,.16,1.15,'#a67d55',h.x,floor+.02,h.z-2.75);for(const dx of [-.75,.75])cylinder(.08,floor,'#9d805b',h.x+dx,floor/2,h.z-3.2);
    for(let k=0;k<3;k++)box(1.2,.14,.35,'#a67d55',h.x,floor-(k+1)*.35,h.z-3.475-k*.3);for(const dx of [-.56,.56])put(new T.BoxGeometry(.09,.2,1.75),'#9d805b',h.x+dx,floor*.5-.12,h.z-3.765).rotation.x=-.86;}
   obstacles.push({x:h.x,z:h.z+.8,w:w+.4,d:d+2});}
  // A small garden: flower shrubs and a low side fence on the garden side.
  // (the hut beside the station: 1.7 m further from the platform. The railway moves small things that stand too near it, each on its own: a fence post had left its fence, a flower its bush)
  const gx=h.x+(i%2?-3.6:3.6),g0=h.z-(h.porch===false?1.7:0);for(let k=0;k<2;k++){const gz=g0+1+k*1.4,b=broadleafBush(gx,gz,.52,{low:true,foot:-.4}),lp=b.leaves.getAttribute('position');let m=0,lo=0;for(let q=1;q<lp.count;q++){if(lp.getY(q)>lp.getY(m))m=q;if(lp.getY(q)<lp.getY(lo))lo=q;}const by=Math.min(.36,-lp.getY(lo)-.04),tip=[gx+lp.getX(m),by+lp.getY(m),gz+lp.getZ(m)] as const;put(b.leaves,b.paint??'#5b895e',gx,by,gz).userData.leafShade=b.shade;put(new T.IcosahedronGeometry(.12,0),k?'#c2458f':'#f4cc7c',...tip);}// was a faceted ball with the flower floating 15 cm beside it
  {const fx=gx+(i%2?-.8:.8);for(const dz of [-1.5,-.5,.5,1.5])put(new T.BoxGeometry(.09,1.05,.09),'#eddfbb',fx,.2,g0+1.6+dz);for(const y of [.26,.56])put(new T.BoxGeometry(.05,.12,3.2),'#eddfbb',fx,y,g0+1.6);}// four posts and two rails (was one 3.2 m plank on edge, its ends over the slope)
  obstacles.push({x:gx+(i%2?-.8:.8),z:g0+1.6,w:.12,d:3.2});
 });if(paceDue())yield;
 // Kids' mini goal in the south-east yard, a ball in front of it.
 {const G=MINI_GOAL;prop('net',()=>{for(const dx of [-1.1,1.1])box(.08,1,.08,'#fff1d3',G.x+dx,.5,G.z);box(2.3,.08,.08,'#fff1d3',G.x,1,G.z);for(let dx=-1;dx<=1.01;dx+=.25)box(.02,.95,.02,'#c3d1b9',G.x+dx,.5,G.z-.5).castShadow=false;
  for(const dx of [-1.1,1.1]){for(let y=.25;y<1;y+=.25)box(.02,.02,.5,'#c3d1b9',G.x+dx,y,G.z-.25).castShadow=false;box(.02,.95,.02,'#c3d1b9',G.x+dx,.5,G.z-.25).castShadow=false;}});
  put(new T.IcosahedronGeometry(.19,1),'#f4edd3',G.x+.3,.19,G.z+1.8);obstacles.push({x:G.x,z:G.z-.25,w:2.4,d:.7});}if(paceDue())yield;
 // Palms and a second washing line among the homes.
 for(const [x,z,hgt] of [[542.5,-109.5,6],[586,-117.5,5.2],[589,-107.5,6.4],[569.5,-97,4.8],[552.8,-96,5.5]] as [number,number,number][])palm(x,z,hgt);if(paceDue())yield;
 {const z=-102.5,x0=583.4,x1=587.4,g0=buildLift(x0,z),g1=buildLift(x1,z);for(const x of [x0,x1]){if(paceDue())yield;cylinder(.05,1.8,'#9d805b',x,.9,z);obstacles.push({x,z,w:.2,d:.2});}unlifted(()=>{line(V(x0,1.7+g0,z),V(x1,1.7+g1,z),.01,'#eddfbb');['#f4cc7c','#589aa0','#e9b8c4'].forEach((c,i)=>{const x=x0+.8+i*1.2;box(.7,.5,.04,c,x,1.46+g0+(g1-g0)*(x-x0)/(x1-x0),z);});});}if(paceDue())yield;
 // ---- Sharks Beach: the north-east bay nearest the court, where the friendly sharks circle offshore (caySharks.ts).
 {const b=SHARKS_BEACH;postSign('SHARKS BEACH',b.x,b.z);teachingBoard('BLUE SHARKS = CAPE VERDE NATIONAL TEAM',b.x-2,b.z+5,9.4);}if(paceDue())yield;
 // ---- Beach ring: palms and umbrellas around the whole (uneven) beach, a lifeguard tower on the easternmost headland,
 // rocks at the tide line. `inward(i, f)` is a point a fraction f of the way from the waterline to the lawn.
 // The lifeguard tower's spot is also exported as CAY_LANDMARKS.lifeguardTower (coralCay.ts) — keep the two rules in step.
 const n=CAY_SHORE.length,inward=(i:number,f:number)=>{const s=CAY_SAND[i];return {x:s.outer.x+(s.inner.x-s.outer.x)*f,z:s.outer.z+(s.inner.z-s.outer.z)*f};};if(paceDue())yield;
 const onBuilding=(p:{x:number;z:number})=>CAY_HOUSES.some(([x,z,w,d])=>Math.abs(p.x-x)<w/2+3&&Math.abs(p.z-z)<d/2+3);if(paceDue())yield;
 const onCourt=(p:{x:number;z:number})=>onBuilding(p)||Math.abs(p.x-BEACH_COURT.x)<BEACH_COURT.length/2+5&&p.z>BEACH_COURT.z-BEACH_COURT.width/2-12&&p.z<BEACH_COURT.z+BEACH_COURT.width/2+12;if(paceDue())yield;
 const nearCauseway=(p:{x:number;z:number})=>onCourt(p)||p.x<CAY_BOULEVARD.x0+30&&Math.abs(p.z-z0)<18||Math.abs(p.x-CAY_KONBINI.x)<CAY_KONBINI.w/2+4&&p.z>CAY_KONBINI.z-CAY_KONBINI.d/2-4&&p.z<ROUNDABOUT.z;if(paceDue())yield;
 for(let i=0;i<n;i+=5){if(paceDue())yield;const p=inward(i,.6+jitter(i)*.2);if(nearCauseway(p)||inGashaponView(p.x,p.z)||inCafeClear(p.x,p.z))continue;/* Café by the Sea (seasideCafe.ts): palms 135 / 140 stood on it */palm(p.x,p.z,5.3+jitter(i,2)*1.3);}if(paceDue())yield;
 let u=0;if(paceDue())yield;for(let i=2;i<n;i+=17){if(paceDue())yield;const p=inward(i,.4);if(nearCauseway(p)||inCafeClear(p.x,p.z))continue;umbrella(p.x,p.z,u++);}if(paceDue())yield;
 // Tide-line rocks never sit on the roundabout or the causeway's paving (Oct 15 2026: the cay's west shore runs under the
 // ring's west half, and pebbles poked up through the asphalt and the zebra).
 const onPaving=(p:{x:number;z:number})=>Math.hypot(p.x-ROUNDABOUT.x,p.z-ROUNDABOUT.z)<ROUNDABOUT.roadOuter+5.5||P.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<deck+1.5);if(paceDue())yield;
 for(let i=0;i<n;i+=3){if(paceDue())yield;const p=inward(i,.08+jitter(i,4)*.06);if(onPaving(p))continue;const rr=.22+jitter(i,6)*.3,rock=put(softOn()?pebbleGeometry(rr,i,true)/* detail 0, smooth: hundreds of them (+0 triangles) */:new T.IcosahedronGeometry(rr,0),'#d2bc94',p.x,-.1,p.z);rock.scale.y=.5;}if(paceDue())yield;
 {let best=0;for(let i=0;i<n;i++)if(CAY_SHORE[i].x>CAY_SHORE[best].x)best=i;const p=inward(best,.45);lifeguardChair(p.x,p.z);}if(paceDue())yield;
 // Grove palms and shrub clumps on the open lawn: kept only where they stand well inside the (irregular) coast.
 // The farm (FARM fence, plus a metre) keeps its own planting: no lawn palms or shrub clumps inside it.
 const inFarm=(x:number,z:number)=>x>FARM.fence[0].x-1.5&&x<FARM.fence[1].x+1.5&&z>FARM.fence[0].z-1.5&&z<FARM.fence[5].z+1.5;if(paceDue())yield;
 const inland=(x:number,z:number,margin:number)=>onCay(x,z)&&distanceToCayShore(x,z)>margin&&!inFarm(x,z)&&!inHostelArea(x,z)&&!onCourtBeach(x,z);if(paceDue())yield;
 for(const [x,z] of [[523,-170],[541,-168.6],[560,-168.6],[578,-172.5],[617,-186],[659,-186],[604,-140]])if(inland(x,z,14)){prop('bush',()=>{if(broadleafTreesOn()){const b=broadleafBush(x,z,1,{soft:true,low:depthLowTier(),lobes:CAY_PAIR_LOBES,foot:-.48});put(b.leaves,b.paint??'#5b895e',x,.45,z).userData.leafShade=b.shade;return;}for(const [dx,r,c] of [[-.6,.7,'#5b895e'],[.5,.6,'#7a9e67']] as [number,number,string][]){const shrub=put(new T.IcosahedronGeometry(r,1),c,x+dx,.45,z);shrub.scale.y=.75;}});obstacles.push({x,z,w:1.8,d:1.2});}if(paceDue())yield;
 [[525,-205],[543,-216],[559,-199],[585,-222],[604,-209],[619,-233],[667,-222],[686,-181],[696,-150],[673,-101],[648,-112],[620,-101],[568,-110],[548,-112],[610,-127],[531,-118],[640,-240],[700,-130],[626,-173],[646,-146],[621,-146],[636,-193],[560,-80],[620,-78]].forEach(([x,z],i)=>{if(inland(x,z,12)&&!inGashaponView(x,z))palm(x,z,5.4+jitter(i,9)*1.4);});if(paceDue())yield;
 for(const [x,z] of [[537,-200],[577,-205],[612,-218],[681,-160],[660,-104],[577,-120],[540,-124]])if(inland(x,z,12)){prop('bush',()=>{if(broadleafTreesOn()){const b=broadleafBush(x,z,1,{soft:true,low:depthLowTier(),lobes:CAY_TRIO_LOBES,foot:-.43});put(b.leaves,b.paint??'#6a9662',x,.4,z).userData.leafShade=b.shade;return;}for(let k=0;k<3;k++){const shrub=put(new T.IcosahedronGeometry(.55+k*.12,1),k%2?'#7a9e67':'#5b895e',x+(k-1)*.9,.4,z+(k%2)*.5);shrub.scale.y=.75;}});obstacles.push({x,z:z+.25,w:3,d:1.4});}if(paceDue())yield;
 return {lampSites,farmDecor,destinations:[{name:'Coral Cay Plaza',x:CAY_PLAZA.x,z:CAY_PLAZA.z+8},{name:'Beach Soccer Court',x:BEACH_COURT.x,z:BEACH_COURT.z+BEACH_COURT.width/2+2},{name:'Sharks Beach',x:SHARKS_BEACH.x,z:SHARKS_BEACH.z+8},{name:'Coral Cay Farm',x:FARM.crops.x0-1.5,z:FARM.track.z},{name:'Coral Cay Hostel',x:HOSTEL.x,z:HOSTEL_PATHS[0][1]},{name:'Hostel homes',x:HOSTEL_PATHS[2][0],z:-104},{name:'Farm beach gate',x:FARM.beachTrack.x,z:FARM.beachTrack.z1+1},...SANDBARS.map(s=>({name:s.name,x:s.x,z:s.z}))]};
}
/** title-smooth: the same build in one call (other callers, tests); the warm uses buildCoralCay__steps. */
export function buildCoralCay(...a:Parameters<typeof buildCoralCay__steps>){return drainSteps(buildCoralCay__steps(...a));}

import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
// West Stadium, phase 1 (Nov 12 2026, docs/stadium/PLAN.md): Stadium Park on the new west land (shoreline.ts), Stadium Plaza in
// place of two west houses, round the stadium's footprint (the stadium itself: stadiumWorld.ts, phase 2).
// Everything here is static and built once inside buildTownSteps, so it is merged into the island's 50 m chunk batches with
// the shared vertex-colour paint (one draw call per chunk and paint, wind sway on the trees and palms for free), and the whole
// west region is hidden by one frustum-box test when it is out of view (world.ts, westRegion). No per-frame work, no new texture.
import * as T from 'three';
import {behindSign} from './signPosts';
import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {onIsland,distanceToShore} from './shoreline';
import {trackNearest} from './trainTrack';// Nov 23 2026: the Island Line's west leg (trainTrack.ts is import-free)
import {trunkCollider,type Obstacle} from './simulation';
import {scatterRects} from './scatterFootprint';
import {elevationOn,groundLift} from './elevation';
import {surfOn} from './surfaceEdges';
/** Trail wear (?surf=1): the edge rows this much darker, the middle row lighter, the uphill edge of a climbing trail darker by `cut` more. */
export const TRAIL_WEAR={edge:.08,centre:.05,cut:.2} as const;
import {onWestStair,nearWestWall,onWestTerrace} from './westElevation';
import {LAWN_TILT} from './westTerrain';
import {tintGroundMesh,SAND_COLOR} from '../graphics/groundTint';
import {untaggedProp,type PropTagger} from '../graphics/propReactions';
import {orchardParts,orchardRig} from './summitOrchard';
import {broadleafTreesOn,broadleafTree,pineTiers} from './broadleafTrees';
import {depthLowTier} from './townDepth';
import {softOn,softLow,SoftBoxGeometry,puffLevel,puffBall} from '../graphics/softBox';
import {stadiumOrchardTrees,orchardPlanOf,ORCHARD_LEGACY,type StadiumOrchardTree} from './stadiumOrchard';
import {createPondWaterMaterial,createPondPadMaterial,createPondBedMaterial,createTrailMaterial,pondSeaDistance} from '../graphics/pondWater';

import type {BenchFace} from './benchFacing';
import {STADIUM,STADIUM2,STADIUM_GATE,PITCH_RING,STADIUM_PLAZA,PLAZA_ROAD,inShuttleCorridor,PLAZA_FLAG_X,PARK_POND,PARK_LAWNS,PARK_PATHS,PARK_TRAILS,PARK_GROVES,BOWL_RING,BOWL_APRON,POND_RIM,POND_Y,POND_SIGN,POND_BENCHES,POND_BENCH_BEARINGS,POND_DEPTH,POND_JETTY,POND_JETTY_AT,POND_STALL_BEARING,POND_SAND,POND_LOBE_MAX,POND_REED_BEARINGS,POND_WALK_BEARING,PLAZA_LABEL,PARK_SIGNS,TRAIL_WIDTH,
 inStadiumFootprint,parkPathLines,trailPoints,ringPoints,segDistance,trailBeachRun,onApron,inPond,onGrass,grassEdgeDistance,pondEdge,pondShape,pondInset,pondDepthForInset,onPondJetty,type P} from './westParkLayout';
export {STADIUM,STADIUM_GATE,STADIUM_PLAZA,PARK_POND,PARK_LAWNS,PARK_PATHS,PARK_GROVES,BOWL_RING,inStadiumFootprint,parkPathLines};
type Tools={
 box:(w:number,h:number,d:number,c:string,x:number,y:number,z:number)=>T.Mesh;
 put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;
 cylinder:(r:number,h:number,c:string,x:number,y:number,z:number)=>T.Mesh;
 sign:(text:string,w:number,h:number,x:number,y:number,z:number,bg?:string,ink?:string,rotation?:number)=>T.Mesh;
 palm:(x:number,z:number,height?:number,yaw?:number,ribs?:boolean)=>void;bench:(x:number,z:number,face:BenchFace,from?:readonly [number,number])=>void;planter:(x:number,z:number)=>void;
 path:(x:number,z:number,w:number,d:number)=>void;districtSign:(text:string,x:number,z:number)=>void;
 obstacles:Obstacle[];assets:{kind:string;x:number;z:number;w:number;d:number;visualW?:number;visualD?:number;canopyHeight?:number}[];
 surfaceAreas:{kind:string;x:number;z:number;w:number;d:number}[];materials:T.Material[];add:(o:T.Object3D)=>void;prop?:PropTagger;
 /** The sea's ripple tile (world.ts waterRipples): the pond's water samples the same texture as the ocean (no new texture). */
 seaRipples?:T.Texture;
};
export type WestParkStats={trees:number;palms:number;flags:number;hedges:number;beds:number;lilyPads:number;pondFlowers:number;pondRocks:number;pondReeds:number;
 /** The fruit orchards' trees (stadiumOrchard.ts), baked here; the fruit runtime (stadiumOrchardFruit.ts) reads this list. */
 orchard:StadiumOrchardTree[];orchardTriangles:number;broadleafTriangles:number;pineTriangles:number};
/** A park tree on the sand, or within this distance inland of the grass / sand line, is a palm (Nov 13 2026, owner: the sand and
 *  the row along the grass edge; the West Beach's grass edge is ~17 m in from the waterline, the north shore's up to ~40 m). */
export const PALM_EDGE_M=9;
/** The plaza paving's east end: tucked 0.3 m under the street's west sidewalk (road x -45, 12 m wide). */
export const PLAZA_PAVING_EAST=-50.7;
const PATH_C='#eddfbb',RIM_C='#cdbb93';
/** Lily pads on the pond (Nov 13 2026: 18 → 26 with the bigger pond, a flower on every 4th). */
const POND_PADS=26;
/** Trail paving that runs onto the beach: from the lawn's edge it eases to the sand's colour over BLEND m, narrows a little and
 *  settles toward the sand's height, so it fades into the beach (no squared-off end, no pale rectangle on the sand). */
export const TRAIL_BEACH={blend:7,narrow:.3,y:-.09} as const;
/** Y5 (owner shot 197, Dec 15 2026: "the path needs to fade into the sand more. it's too distinct the lines on the side"), lag_stadium2
 *  only (the default world's trails are untouched): a trail's beach run ENDS `end` m past the grass line (never within `water` m of the
 *  coast line), its sides reach the sand's colour first (`edge` m: the edges feather out, the middle follows at `blend`) and it narrows
 *  to `tip` of its width at the end: a worn track that dies out on the upper beach, not a strip into the surf. */
export const TRAIL_SAND={end:9,edge:3.5,tip:.12,water:6.5} as const;
/** Y5: a beach trail's points cut where its sand run ends (TRAIL_SAND.end past the grass line, or TRAIL_SAND.water m off the coast). */
export function trailSandCut(pts:readonly P[]):P[]{const run=trailBeachRun(pts),out:P[]=[];
 const stop=(i:number)=>run[i]>TRAIL_SAND.end||run[i]>0&&(!onIsland(pts[i][0],pts[i][1])||distanceToShore(pts[i][0],pts[i][1])<TRAIL_SAND.water);
 for(let i=0;i<pts.length;i++){if(!stop(i)){out.push(pts[i]);continue;}
  if(i){const a=pts[i-1],b=pts[i];let lo=0,hi=1;for(let k=0;k<12;k++){const m=(lo+hi)/2,q:P=[a[0]+(b[0]-a[0])*m,a[1]+(b[1]-a[1])*m];if(stop(i)&&(run[i-1]+(run[i]-run[i-1])*m>TRAIL_SAND.end||!onIsland(q[0],q[1])||distanceToShore(q[0],q[1])<TRAIL_SAND.water))hi=m;else lo=m;}
   if(lo>.02)out.push([a[0]+(b[0]-a[0])*lo,a[1]+(b[1]-a[1])*lo]);}break;}
 return out;}
const smooth=(a:number,b:number,v:number)=>{const k=Math.min(1,Math.max(0,(v-a)/(b-a)));return k*k*(3-2*k);};

export function* buildWestPark__steps(t:Tools):Generator<unknown,WestParkStats,unknown>{
 const {box,put,cylinder,sign,palm,bench,planter,path,districtSign,obstacles,assets,surfaceAreas,materials}=t,prop=t.prop??untaggedProp;if(paceDue())yield;
 const stats:WestParkStats={trees:0,palms:0,flags:0,hedges:0,beds:0,lilyPads:0,pondFlowers:0,pondRocks:0,pondReeds:0,orchard:[],orchardTriangles:0,broadleafTriangles:0,pineTriangles:0};if(paceDue())yield;
 const trailMat=createTrailMaterial();if(paceDue())yield;materials.push(trailMat);if(paceDue())yield;
 const pathC=new T.Color(PATH_C),sandC=new T.Color(SAND_COLOR),tmpC=new T.Color();if(paceDue())yield;
 /** A flat mesh in the trail paving (vertex colours), placed at its own centre so the batching pass files it under its own
  *  50 m chunk (frustum-culled and behind the west region gate) instead of the island centre's. */
 const flat=(g:T.BufferGeometry,material:T.Material,y:number,name?:string)=>{g.computeBoundingBox();
  // every piece in the trail paving carries aVerge (zeros = no verge), so the batching pass can merge them with the ribbons
  // Elevation (?elev=1): these meshes carry their own heights, so each vertex is laid on the raised ground at its spot (the trails
  // 3 cm proud: a 2.25 m paving chord over the lawn's 2 m lattice).
  if(elevationOn()){const p=g.getAttribute('position') as T.BufferAttribute,up=material===trailMat?.03:0;let any=false;for(let i=0;i<p.count;i++){const h=groundLift(p.getX(i),p.getZ(i));if(h>0){p.setY(i,p.getY(i)+h+(onWestStair(p.getX(i),p.getZ(i),.6)?-.6/* under the treads */:up));any=true;}}if(any){// the paving stops at a flight of stairs (its treads are the surface there): triangles reaching into one are dropped
    const ix=g.index;if(ix&&material===trailMat){const keep:number[]=[],inStair=(i:number)=>onWestStair(p.getX(i),p.getZ(i),.6);let cut=false;for(let i=0;i<ix.count;i+=3){const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2);if(inStair(a)||inStair(b)||inStair(c))cut=true;else keep.push(a,b,c);}if(cut)g.setIndex(keep);}
    p.needsUpdate=true;g.computeVertexNormals();{const n=g.getAttribute('normal') as T.BufferAttribute;for(let i=0;i<n.count;i++){const y=n.getY(i);if(y<.5)continue;const x=n.getX(i)*LAWN_TILT,z=n.getZ(i)*LAWN_TILT,l=Math.hypot(x,y,z);n.setXYZ(i,x/l,y/l,z/l);}}/* lit like the lawn it lies on (leaned normals) */g.computeBoundingBox();}}
  if(material===trailMat&&!g.getAttribute('aVerge'))g.setAttribute('aVerge',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*3),3));const c=g.boundingBox!.getCenter(new T.Vector3());g.translate(-c.x,0,-c.z);
  const m=new T.Mesh(g,material);m.position.set(c.x,y,c.z);m.castShadow=false;m.receiveShadow=true;if(name)m.name=name;t.add(m);return m;};if(paceDue())yield;
 const paint=(g:T.BufferGeometry,c:T.Color)=>{const n=g.getAttribute('position').count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new T.BufferAttribute(a,3));return g;};if(paceDue())yield;
 // Flat ground pieces (paths, lawns, plaza) sit between the lawn (-0.112) and a path box's top (-0.0375), clear of depth fighting.
 /** A smooth ribbon down a polyline: miter-free (each point offset along the averaged tangent), closed loops wrap, round caps at
  *  open ends (the joins: a cap sits inside the paving it meets), and a beach end fades into the sand (TRAIL_BEACH). */
 const ribbon=(pts:readonly P[],width:number,y:number,o:{beach?:boolean;verge?:boolean}={})=>{
  const closed=pts.length>2&&pts[0][0]===pts[pts.length-1][0]&&pts[0][1]===pts[pts.length-1][1];let n=pts.length;
  const mid=elevationOn()||surfOn();/* a centre line of vertices on raised ground (the paving follows a crowned bank); surface craft (?surf=1): the same row carries the trodden middle */
  const surf=surfOn(),cutOf=(ex:number,ez:number,ux:number,uz:number)=>{if(!surf||!elevationOn())return 0;const rise=groundLift(ex+ux*1.2,ez+uz*1.2)-groundLift(ex,ez);return Math.max(0,Math.min(1,(rise-.06)/.22));};
  const sandEnd=!!o.beach&&STADIUM2&&!closed;/* Y5: lag_stadium2's beach trails die out on the upper beach (TRAIL_SAND) */if(sandEnd){pts=trailSandCut(pts);n=pts.length;}
  const run=o.beach?trailBeachRun(pts):null,pos:number[]=[],col:number[]=[],verge:number[]=[],idx:number[]=[],edgeC=new T.Color();
  /* Y5: a short beach (the coast closer than TRAIL_SAND.end) fades over what there is: the blend, the feather and the taper end at the cut */
  /* RC-48: trailBeachRun is 0 all along the lawn, so the feather keys off a SIGNED run (negative before the grass line): only the last 2 m of lawn and the sand run feather, not the whole trail's sides */
  const sgn=sandEnd&&run?(()=>{const j=run.findIndex(v=>v>0);if(j<1)return null;const out:number[]=[];let c=0;for(let i=j-1;i>=0;i--){out[i]=-c;if(i)c+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);}for(let i=j;i<run.length;i++)out[i]=run[i];return out;})():null;
  const runEnd=sandEnd&&run?Math.max(2,run[run.length-1]):0,B=sandEnd?Math.min(TRAIL_BEACH.blend,runEnd):TRAIL_BEACH.blend,FE=Math.min(TRAIL_SAND.edge,B*.5);
  pts.forEach(([x,z],i)=>{const [px,pz]=closed&&i===0?pts[n-2]:pts[Math.max(0,i-1)],[nx,nz]=closed&&i===n-1?pts[1]:pts[Math.min(n-1,i+1)],dx=nx-px,dz=nz-pz,l=Math.hypot(dx,dz)||1;
   const r=run?run[i]:0,sr=sgn?sgn[i]:-9,k=run?sgn?smooth(-1.5,TRAIL_BEACH.blend,r)+(smooth(-1.5,B,r)-smooth(-1.5,TRAIL_BEACH.blend,r))*smooth(-3,0,sr):smooth(-1.5,sandEnd?TRAIL_BEACH.blend:B,r):0,/* a 'beach' trail that never leaves the lawn (lag_stadium2's south-east trail ends at the halt) keeps its old colour *//* RC-48: up the lawn (> 3 m before the grass line) the colour stays as before Y5; a short beach's quicker blend starts at the grass line */w=sandEnd?width*(1-(1-TRAIL_SAND.tip)*smooth(Math.min(1,runEnd-1),runEnd,r)):width*(1-TRAIL_BEACH.narrow*smooth(1,TRAIL_BEACH.blend+2,r)),ox=-dz/l*w/2,oz=dx/l*w/2,yy=run?TRAIL_BEACH.y*smooth(-1,3,r)+y*(1-smooth(-1,3,r))-y:0;
   if(mid)pos.push(x+ox,yy,z+oz,x,yy,z,x-ox,yy,z-oz);else pos.push(x+ox,yy,z+oz,x-ox,yy,z-oz);
   // aVerge (groundTint.ts 'trail'): offset from the centre line, half width, and how much the edge breaks into the lawn (none on sand, at an open end, or on the stadium apron).
   {const vk=o.verge===false||(!closed&&(i===0||i===n-1))?0:1-k;if(mid)verge.push(w/2,w/2,vk,0,w/2,vk,-w/2,w/2,vk);else verge.push(w/2,w/2,vk,-w/2,w/2,vk);}tmpC.copy(pathC).lerp(sandC,k);
    /* Y5: on lag_stadium2's beach runs the sides reach the sand first (feathered edges), the middle at TRAIL_BEACH.blend */const feather=sandEnd&&sr>-2;if(feather)edgeC.copy(pathC).lerp(sandC,Math.max(k,smooth(-2,FE,sr)));
    // Surface craft: worn paving by vertex colour (no shader cost): the trodden middle lighter, the edges darker and dusty, and where
    // the trail climbs a bank the uphill edge darker still (the shade of the cut it sits in). None where the verge is off (ends, sand).
    if(surf&&mid){const vk=o.verge===false||(!closed&&(i===0||i===n-1))?0:1-k,ul=Math.hypot(ox,oz)||1,ux=ox/ul,uz=oz/ul,e=TRAIL_WEAR;
     for(const side of [1,0,-1]){const f=side?1-vk*(e.edge+e.cut*cutOf(x+ox*side,z+oz*side,ux*side,uz*side)):1+vk*e.centre,b=side&&feather?edgeC:tmpC;col.push(b.r*f,b.g*f,b.b*f);}}
    else if(feather){if(mid)col.push(edgeC.r,edgeC.g,edgeC.b,tmpC.r,tmpC.g,tmpC.b,edgeC.r,edgeC.g,edgeC.b);else col.push(edgeC.r,edgeC.g,edgeC.b,edgeC.r,edgeC.g,edgeC.b);}
    else{col.push(tmpC.r,tmpC.g,tmpC.b,tmpC.r,tmpC.g,tmpC.b);if(mid)col.push(tmpC.r,tmpC.g,tmpC.b);}
   if(i){if(mid)for(const k of [0,1]){const a=(i-1)*3+k,b=i*3+k;idx.push(a,b,a+1,a+1,b,b+1);}else idx.push((i-1)*2,i*2,(i-1)*2+1,(i-1)*2+1,i*2,i*2+1);}// counter-clockwise from above: faces up
   if(i){const [qx,qz]=pts[i-1];surfaceAreas.push({kind:k>.5?'sand':'path',x:(x+qx)/2,z:(z+qz)/2,w:Math.abs(x-qx)+w,d:Math.abs(z-qz)+w});}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('aVerge',new T.Float32BufferAttribute(verge,3));g.setIndex(idx);g.computeVertexNormals();
  flat(g,trailMat,y);
  if(!closed)for(const [i,keep] of [[0,true],[n-1,!o.beach]] as const)if(keep){const cap=new T.CircleGeometry(width/2,20).rotateX(-Math.PI/2);cap.translate(pts[i][0],0,pts[i][1]);flat(paint(cap,pathC),trailMat,y-.001);}
 };if(paceDue())yield;
 /** An elliptical disc / annulus in rings: s = radius fractions (0 = the centre point), each ring with its own colour (and an
  *  optional per-ring attribute). Faces up. */
 const ellipse=(rx:number,rz:number,rings:readonly {s:number;c:T.Color;a?:number}[],seg=56,attr?:string)=>{
  const pos:number[]=[],col:number[]=[],extra:number[]=[],idx:number[]=[];
  for(const r of rings)for(let k=0;k<seg;k++){const a=k/seg*Math.PI*2;pos.push(Math.cos(a)*rx*r.s,0,Math.sin(a)*rz*r.s);col.push(r.c.r,r.c.g,r.c.b);extra.push(r.a??0);}
  for(let j=0;j<rings.length-1;j++)for(let k=0;k<seg;k++){const a=j*seg+k,b=j*seg+(k+1)%seg,c=a+seg,d=b+seg;idx.push(a,b,c,b,d,c);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));if(attr)g.setAttribute(attr,new T.Float32BufferAttribute(extra,1));
  g.setIndex(idx);g.computeVertexNormals();return g;};if(paceDue())yield;
 const disc=(x:number,z:number,rx:number,rz:number,y:number,color:string,kind:'path'|'grass')=>{
  let g:T.BufferGeometry=new T.CircleGeometry(1,36);g.rotateX(-Math.PI/2);g.scale(rx,1,rz);surfaceAreas.push({kind,x,z,w:rx*2,d:rz*2});
  // Elevation (?elev=1): on raised ground the disc is cut in rings about 2.5 m apart so the drape (elevationDrape.ts) lays it on the
  // banks, and it stops at the terrace's retaining wall (no triangle spans the wall's drop).
  if(elevationOn()&&groundLift(x,z)+groundLift(x+rx,z)+groundLift(x-rx,z)+groundLift(x,z+rz)+groundLift(x,z-rz)>0){g.dispose();const rings=Math.max(2,Math.ceil(Math.max(rx,rz)/2.5)),seg=48,pos:number[]=[0,0,0],idx:number[]=[];
   for(let j=1;j<=rings;j++)for(let k=0;k<seg;k++){const a=k/seg*Math.PI*2;pos.push(Math.cos(a)*rx*j/rings,0,Math.sin(a)*rz*j/rings);}
   const on=(i:number)=>onWestTerrace(x+pos[i*3],z+pos[i*3+2]),tri=(a:number,b:number,c:number)=>{const s=+on(a)+ +on(b)+ +on(c);if(s===0||s===3)idx.push(a,b,c);};
   for(let k=0;k<seg;k++)tri(0,1+(k+1)%seg,1+k);
   for(let j=1;j<rings;j++)for(let k=0;k<seg;k++){const a=1+(j-1)*seg+k,b=1+(j-1)*seg+(k+1)%seg,c=a+seg,d=b+seg;tri(a,b,c);tri(b,d,c);}
   g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
   g.setAttribute('uv',new T.Float32BufferAttribute(pos.flatMap((v,i)=>i%3===0?[v/rx/2+.5]:i%3===2?[v/rz/2+.5]:[]),2));}
  const m=tintGroundMesh(put(g,color,x,y,z),kind);m.castShadow=false;return m;
 };if(paceDue())yield;

 // --- Stadium Plaza: paved fan walk, flag poles both sides, benches, planters and flower beds -------------------------------
 const P_=STADIUM_PLAZA,pcx=(P_.minX+P_.maxX)/2,pcz=(P_.minZ+P_.maxZ)/2;if(paceDue())yield;
 // The paving runs on east under the x -45 street's west sidewalk (its outer edge x -51, 1.75 cm higher, the same cream and tint),
 // so no grass strip shows between them (Nov 13 2026, owner); STADIUM_PLAZA itself (flags, sponsors, analytics) is unchanged.
 // One even surface: the darker centre band (it stopped short of the street with a square end) is gone.
 // stadium-plaza (lag_stadium2): the plaza ends at x -74 and the 22 m Stadium Road band (PLAZA_ROAD, abutting, not overlapping) carries on
 // to the street on the same axis.
 {const R=PLAZA_ROAD,east=R?R.minX:PLAZA_PAVING_EAST,sheet=path((P_.minX+east)/2,pcz,east-P_.minX,P_.maxZ-P_.minZ) as unknown as T.Mesh|undefined;
  if(sheet?.userData){sheet.userData.drapeCell=4;sheet.userData.drapeLean=LAWN_TILT;}
  if(R){const band=path((R.minX+R.maxX)/2,(R.minZ+R.maxZ)/2,R.maxX-R.minX,R.maxZ-R.minZ) as unknown as T.Mesh|undefined;if(band?.userData){band.userData.drapeCell=4;band.userData.drapeLean=LAWN_TILT;}}/* (?elev=1) the plaza is level across and one steady grade along: 4 m cells follow it within 1.5 cm (500 triangles, not 5,000) */}if(paceDue())yield;
 for(const side of [-1,1])for(const x of PLAZA_FLAG_X){if(paceDue())yield;
  const z=pcz+side*(P_.maxZ-P_.minZ)/2+side*.8;
  // Nov 13 2026 (owner): national flags. The pole, finial and waving cloth are plazaFlags.ts's one mesh (world.ts builds it from
  // plazaFlagPoles(), the same rule as here); only the collider is here.
  obstacles.push({x,z,w:.3,d:.3});stats.flags++;
 }if(paceDue())yield;
 // stadium-plaza (lag_stadium2): the beds stay 30 m either side of the (moved) axis, two a side, out of the shuttle corridor x -114..-92.
 for(const [x,z] of (STADIUM2?[-121,-84].flatMap(bx=>[[bx,pcz-30],[bx,pcz+30]]):[[-118,-60],[-96,-60],[-74,-60],[-118,0],[-96,0],[-74,0]]) as P[]){if(paceDue())yield;
  // Flower beds (sponsor-free): a low kerb and a row of blossoms.
  // Elevation (?elev=1): on the hillside a 12 m bed would stand half a metre proud at one end, so it steps down the grade in four
  // 3 m planters (each on the ground at its own spot, its kerb carried 0.3 m into the ground).
  // Soft sweep (Nov 27 2026, owner shot 160): rounded rims and a pillowed soil bed with rounded corners; round blooms, not gems.
  const soft=softOn(),low=softLow(),bed=(w:number,d:number,bx:number,y:number,seg=1)=>soft?put(new SoftBoxGeometry(w,.12,d,{radius:.055,seg:low?0:seg,dome:.05,puff:puffLevel()}),'#6b5640',bx,y,z):box(w,.12,d,'#6b5640',bx,y,z);
  const rim=(w:number,h:number,bx:number,y:number,seg=1)=>soft?put(new SoftBoxGeometry(w,h,3,{radius:Math.min(.2,h*.45),seg:low?0:seg,dome:0,puff:puffLevel()}),'#d2bc94',bx,y,z):box(w,h,3,'#d2bc94',bx,y,z);
  // Soft sweep 2 (west-stadium triangle budget): a bloom is a smooth-shaded 20-triangle ball (welded icosahedron, vertex normals),
  // not the 80-triangle detail-1 one: the same round read at park distance, 540 triangles less a planter.
  const softBloom=()=>puffLevel()>0?puffBall(.5)/* inflate pass 2: bigger, fuller puffs (same 20 triangles) */:(()=>{const g=mergeVertices(new T.IcosahedronGeometry(.37,0));g.computeVertexNormals();return g;})();
  // On the hillside the bed is four short planters (8 soft pieces): those take the smooth-shaded chamfer (seg 0, 44 tris), budget.
  prop('planter',()=>{if(elevationOn()&&Math.abs(groundLift(x-6,z)-groundLift(x+6,z))>.1)for(let k=0;k<4;k++){const bx=x-4.5+k*3;rim(3,.62,bx,.01,0);bed(2.4,2.4,bx,.34,0);}
   else{rim(12,.32,x,.16);bed(11.4,2.4,x,.34);}
   for(let k=0;k<9;k++){const b=put(soft?softBloom():new T.IcosahedronGeometry(.42,0),['#e9a3a0','#f4d35e','#f6f1e7'][k%3],x-5+k*1.25,soft?.6:.62,z+(k%2?.45:-.45));if(soft)b.scale.set(1,puffLevel()>0?.68:.78,1);}});
  obstacles.push({x,z,w:12,d:3});stats.beds++;
 }if(paceDue())yield;
 // The benches keep clear of the two trail mouths at x -106 (Nov 13 2026).
 // Dec 6 2026 (benches job): both rows look into the plaza (the south row used to face out); the two -118 benches slide 2.5 m east, off
 // the stadium-approach lamps (x -118, 2.2 m in front of them; now 49° aside).
 // benches3 (Dec 6 2026): the two -130 benches slide off the stadium-approach food stall (-127.4, -46.4) and its bins: the north one 6 m
 // west (the stall stood 2.6 m in front, a bin at its knee), the south one 2 m east (a bin 3.8 m ahead); `from` keeps their old footprint.
 // bench-fixes (Dec 9 2026, owner OK; TESTS-TRIAGE 1): the north one 2 m further west (-136 -> -138): the stadium guide Beatrix's ring
 // route (leg 23) passed through its east end.
 for(const x of STADIUM2?[-130,-118,-86]/* stadium-plaza: the -64 pair stood past the shorter plaza */:[-130,-118,-86,-64]){if(paceDue())yield;const bx=x===-118?-115.5:x,sx=x===-130?-128:bx,nx=x===-130&&!STADIUM2?-138:sx/* ROUND4-Q5: switch on, the pair mirrored about the axis (the stall and Beatrix's ring are gone there) */;bench(nx,P_.minZ+3.2,'S',nx!==bx?[bx,P_.minZ+3.2]:undefined);bench(sx,P_.maxZ-3.2,'N',sx!==bx?[bx,P_.maxZ-3.2]:undefined);}if(paceDue())yield;
 for(const x of [-124,-80])for(const z of [P_.minZ+7,P_.maxZ-7])planter(x,z);if(paceDue())yield;
 districtSign(PLAZA_LABEL,-58,(PLAZA_ROAD?PLAZA_ROAD.maxZ:P_.maxZ)+3.5);/* stadium-plaza: beside the Stadium Road band */if(paceDue())yield;

 // --- The bowl's apron: paving from the stands out to the ring path (the gate, the back stairs and the corners land on it) ----
 {const {w,d,r}=BOWL_APRON,a=w/2-r,b=d/2-r,shape=new T.Shape();
  // stadium-S1b (lag_stadium2): the new bowl's east face is the apron's centre line (x -205): only its EAST half is paved (the forecourt
  // and the ring's east side); the west half would lie under the new pitch / stands (the old pitch hole is not needed).
  const s2East=STADIUM2,x0=s2East?0:-a;/* the same path calls both ways; on: from the centre line, closed back along it */
  shape.moveTo(x0,-d/2);shape.lineTo(a,-d/2);shape.absarc(a,-b,r,-Math.PI/2,0,false);shape.lineTo(w/2,b);shape.absarc(a,b,r,0,Math.PI/2,false);shape.lineTo(x0,d/2);
  if(s2East)shape.lineTo(0,-d/2);else{shape.absarc(-a,b,r,Math.PI/2,Math.PI,false);shape.lineTo(-w/2,-b);shape.absarc(-a,-b,r,Math.PI,Math.PI*1.5,false);}
  // Pitch flicker fix (Nov 29 2026, STADIUM-HEAT-NOV29.md): no paving under the pitch ring (stadiumWorld.ts PITCH_RING): it lay 5 mm
  // under the turf and flashed through it from a high camera. The ring and the turf cover the hole exactly.
  if(!s2East){const hw=PITCH_RING.w/2,hd=PITCH_RING.d/2,hole=new T.Path();hole.moveTo(-hw,-hd);hole.lineTo(-hw,hd);hole.lineTo(hw,hd);hole.lineTo(hw,-hd);hole.lineTo(-hw,-hd);shape.holes.push(hole);}
  const g=new T.ShapeGeometry(shape,16);g.rotateX(-Math.PI/2);// faces up (the shape is symmetric, so its y → -z mirror is harmless)
  g.translate(BOWL_APRON.x,0,BOWL_APRON.z);const m=flat(paint(g,pathC),trailMat,-.08,'stadium-apron');m.receiveShadow=true;
  surfaceAreas.push({kind:'path',x:BOWL_APRON.x+(s2East?w/4:0),z:BOWL_APRON.z,w:s2East?w/2:w,d});}if(paceDue())yield;

 // --- Park trails, lawns and the pond --------------------------------------------------------------------------------------
 // A pond walk's square end runs 0.3 m on over the rim sand (its line ends just off the rim so the round caps of the walk mask and
 // the map stop at the waterline): no grass seam between the walk and the rim, and still ~2 m short of the water.
 const onToRim=(pts:P[])=>{const [ax,az]=pts[pts.length-2],[bx,bz]=pts[pts.length-1],l=Math.hypot(bx-ax,bz-az)||1;pts.push([bx+(bx-ax)/l*.3,bz+(bz-az)/l*.3]);return pts;};if(paceDue())yield;
 // (?elev=1, audit Nov 26) the west trail's first half is laid straight along the station stair (ring walk → mouth → foot), then
 // bends back onto its own curve on the forecourt; the layout's curve (map, lamps, the level crossing) is unchanged.
 // One route per trail (westParkLayout trailPoints: with elevation on the west trail comes down the station stair); the map and
 // onWalkPath read the same points.
 for(const tr of PARK_TRAILS){if(paceDue())yield;const pts=trailPoints(tr);ribbon(tr.to==='pond'?onToRim(pts):pts,TRAIL_WIDTH,-.045,{beach:tr.to==='beach'});}if(paceDue())yield;
 if(!STADIUM2)ribbon(ringPoints(),BOWL_RING.width,-.045,{verge:false});/* stadium-join: the old bowl's ring walk is gone with lag_stadium2 */if(paceDue())yield;
 /* stadium-ground (Dec 12 2026, lag_stadium2 only; owner: "this grass area looks broken"): the three lighter mown-lawn ellipses lie on the
    new terrace (x -387..-128) where the bowl, forecourt and paving now cover parts of them: what showed were notched fragments. Not drawn
    with the switch on (the spots stay open lawn: tree / orchard placement still keeps off them, so nothing else moves). */
 if(!STADIUM2)for(const l of PARK_LAWNS)disc(l.x,l.z,l.rx,l.rz,-.075,'#86ad79','grass');if(paceDue())yield;
 {const {x,z,rx,rz}=PARK_POND,c=(h:string)=>new T.Color(h),SEG=96,tmpE={x:0,z:0},sandK=(a:number)=>{const d=Math.atan2(Math.sin(a-POND_SAND.bearing),Math.cos(a-POND_SAND.bearing));return 1-smooth(POND_SAND.half*.55,POND_SAND.half,Math.abs(d));};
  /** A ring mesh round the pond's own outline (westParkLayout.ts pondEdge, Nov 13 2026: no longer an ellipse): each ring is the edge
   *  scaled by `f` (0 = the centre) and pushed `out` m along the radius; per-vertex colour (and an optional attribute) from `paint`. */
  const rings=(def:readonly {f?:number;out?:number}[],paintAt:(px:number,pz:number,a:number,ring:number)=>{c:T.Color;v?:number},attr?:string)=>{
   const pos:number[]=[],col:number[]=[],extra:number[]=[],idx:number[]=[];
   def.forEach((r,ri)=>{for(let k=0;k<SEG;k++){const a=k/SEG*Math.PI*2,e=pondEdge(a,0,tmpE),f=r.f??1,ex=e.x-x,ez=e.z-z,l=Math.hypot(ex,ez)||1,o=r.out??0,px=x+ex*f+ex/l*o,pz=z+ez*f+ez/l*o,q=paintAt(px,pz,a,ri);
    pos.push(px-x,0,pz-z);col.push(q.c.r,q.c.g,q.c.b);extra.push(q.v??0);}});
   for(let j=0;j<def.length-1;j++)for(let k=0;k<SEG;k++){const a=j*SEG+k,b=j*SEG+(k+1)%SEG,cc=a+SEG,d=b+SEG;idx.push(a,cc,b,b,cc,d);}
   // Faces up whichever way the rings run (in → out or out → in): flip the winding if the first triangle faces down.
   {const [i0,i1,i2]=idx,ux=pos[i1*3]-pos[i0*3],uz=pos[i1*3+2]-pos[i0*3+2],vx=pos[i2*3]-pos[i0*3],vz=pos[i2*3+2]-pos[i0*3+2];if(uz*vx-ux*vz<0)for(let k=0;k<idx.length;k+=3){const t0=idx[k+1];idx[k+1]=idx[k+2];idx[k+2]=t0;}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));if(attr)g.setAttribute(attr,new T.Float32BufferAttribute(extra,1));
   g.setIndex(idx);g.computeVertexNormals();g.translate(x,0,z);return g;};
  const rimC=c(RIM_C),sandRimC=c(SAND_COLOR),tc=new T.Color();
  // The stone rim (an annulus round the outline, so the bed shows through the water); on the coast side (POND_SAND) a sandy shore.
  {const g=rings([{out:-.6},{out:POND_RIM}],(_px,_pz,a)=>({c:tc.copy(rimC).lerp(sandRimC,sandK(a)).clone()}));flat(g,trailMat,-.06,'park-pond-rim');
   surfaceAreas.push({kind:'path',x,z,w:(rx+POND_RIM)*2*(1+POND_LOBE_MAX),d:(rz+POND_RIM)*2*(1+POND_LOBE_MAX)});}
  // The bed: sandy at the edge, the shelf's olive, then the drop-off down to a dark deep middle (its colour follows the depth profile).
  {const bedMat=createPondBedMaterial();materials.push(bedMat);
   const ramp=[[0,c('#b3a57a')],[.35,c('#a39870')],[POND_DEPTH.shelf,c('#8f8b64')],[1.4,c('#7d7e5b')],[2.4,c('#6c7253')],[POND_DEPTH.deep,c('#5f684d')]] as const;// owner Nov 27 (shot 220): the sandy, pebbly floor carries on to the middle (was dark green-brown)
   const bedAt=(d:number,a:number)=>{let k=0;while(k<ramp.length-2&&d>ramp[k+1][0])k++;const [d0,c0]=ramp[k],[d1,c1]=ramp[k+1];tc.copy(c0).lerp(c1,Math.min(1,Math.max(0,(d-d0)/(d1-d0))));
    return tc.lerp(sandRimC,sandK(a)*.7*(1-smooth(.2,1.2,d))).clone();};
   const g=rings([{out:.05},{out:-.8},{out:-2},{out:-3.2},{out:-5},{out:-7},{out:-9},{out:-12},{f:.35},{f:0}],(px,pz,a)=>{const d=pondDepthForInset(Math.max(0,pondInset(px,pz)));return {c:bedAt(d,a),v:d};},'aBedDepth');flat(g,bedMat,-.085,'park-pond-bed');}// aBedDepth: the bed shader's pebbles / weed / caustics / fish fade with it (pondWater.ts)
  // The water: the sea's own look (pondWater.ts, Nov 13 2026 owner: "tie it to the ocean so the water is the same colour"): aEdge fades
  // it into the bank, aSea is the depth as the sea's shore distance (the shelf reads as the sea's pale shallows, the middle its teal).
  {const water=createPondWaterMaterial(t.seaRipples);materials.push(water);
   const g=rings([{out:0},{out:-.5},{out:-1.5},{out:-3},{out:-5},{out:-8},{out:-12},{f:.35},{f:0}],(px,pz,_a,ri)=>({c:tc.set('#ffffff'),v:[0,.35,.75,1,1,1,1,1,1][ri]}),'aEdge');
   const pos=g.getAttribute('position'),sea=new Float32Array(pos.count);for(let k=0;k<pos.count;k++)sea[k]=pondSeaDistance(pondDepthForInset(Math.max(0,pondInset(pos.getX(k),pos.getZ(k)))));
   g.setAttribute('aSea',new T.BufferAttribute(sea,1));g.deleteAttribute('color');g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pos.count*2),2));
   const pond=flat(g,water,POND_Y,'park-pond');pond.receiveShadow=true;}
  // Swimmable (Nov 13 2026): no collider; the water model (waterDepth.ts PARK_POND_WATER) wades and swims a walker in.
  for(const [bx,bz] of POND_BENCHES)bench(bx,bz,'auto');
  {const {x:sx,z:sz,rotation}=POND_SIGN;prop('sign',()=>{sign('LILY POND',3.2,.6,sx,1.5,sz,'#477c6a',undefined,rotation);const b=behindSign(sx,sz,rotation);for(const d of [-1.3,1.3])cylinder(.05,1.5,'#9d805b',b.x,.75,b.z+d);});// posts behind the face (signs audit, Nov 25 2026)// kick audit: it wobbles
   obstacles.push({x:sx,z:sz,w:.2,d:3});}
  // Where the edge detail keeps clear: the pond walk's end, the jetty, the fishing stall's cast line, the benches, the sandy shore.
  const busy=(a:number,pad=0)=>{const near=(b:number,w:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<w+pad;
   return near(POND_WALK_BEARING,.2)||near(POND_JETTY.bearing,.16)||near(POND_STALL_BEARING,.22)||POND_BENCH_BEARINGS.some(b=>near(b*Math.PI/180,.12));};
  // Rocks and pebbles on the rim (two greys, merged: 2 paints in the chunk batches), fewer on the sandy shore.
  {let sd=29;const r=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};const greys:T.BufferGeometry[][]=[[],[]];
   for(let k=0;k<64;k++){if(paceDue())yield;const a=k/64*Math.PI*2+(r()-.5)*.08;if(busy(a)||sandK(a)>.5&&r()<.75)continue;const big=r()<.35,rad=big?.32+r()*.22:.12+r()*.12,inner=r()<.3;
    const e=pondEdge(a,inner?-.25:POND_RIM+.15+r()*.35),g=new T.IcosahedronGeometry(rad,0);g.scale(1,.55+r()*.25,.8+r()*.4);g.rotateY(r()*6.283);g.translate(e.x,rad*.25-.04,e.z);greys[k%2].push(g);stats.pondRocks++;}
   greys.forEach((list,i)=>{if(!list.length)return;const m=mergeGeometries(list)!;list.forEach(g=>g.dispose());m.computeBoundingBox();const cc=m.boundingBox!.getCenter(new T.Vector3());m.translate(-cc.x,0,-cc.z);put(m,i?'#9a968c':'#7f7b72',cc.x,0,cc.z);});}
  // Reeds and cattails in clumps in the shallows (stems: one merged mesh per clump colour; the brown heads on a few).
  {let sd=53;const r=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};const stems:T.BufferGeometry[]=[],heads:T.BufferGeometry[]=[];
   for(const deg of POND_REED_BEARINGS){if(paceDue())yield;const a=deg*Math.PI/180;if(busy(a,.05))continue;const e=pondEdge(a,-(.9+r()*1.1));stats.pondReeds++;
    for(let n=0;n<8;n++){if(paceDue())yield;const h=.8+r()*.7,ox=(r()-.5)*1.6,oz=(r()-.5)*1.6,g=new T.CylinderGeometry(.018,.03,h,4,1,true);g.rotateZ((r()-.5)*.18);g.rotateX((r()-.5)*.18);g.translate(e.x+ox,h/2-.08,e.z+oz);stems.push(g);
     if(n%3===0){const hd=new T.CylinderGeometry(.05,.05,.22,5);hd.translate(e.x+ox,h-.02,e.z+oz);heads.push(hd);}}}
   for(const [list,col] of [[stems,'#6f8f4a'],[heads,'#6b4a2b']] as const){if(paceDue())yield;if(!list.length)continue;const m=mergeGeometries(list.map(g=>g.toNonIndexed()))!;list.forEach(g=>g.dispose());m.computeVertexNormals();m.computeBoundingBox();const cc=m.boundingBox!.getCenter(new T.Vector3());m.translate(-cc.x,0,-cc.z);put(m,col,cc.x,0,cc.z);}}
  // The jetty (POND_JETTY): a low plank dock from the rim out over the water beside the fishing stall, flush with the bank (walkable:
  // its planks are dry land to the water model, westParkLayout.ts onPondJetty). A deck, cross planks, and posts into the water.
  {const J=POND_JETTY_AT,yaw=Math.atan2(J.ux,J.uz),wood='#9d805b',dark='#7a6142',cx=J.x+J.ux*POND_JETTY.len/2,cz=J.z+J.uz*POND_JETTY.len/2;
   put(new T.BoxGeometry(POND_JETTY.w,.08,POND_JETTY.len).rotateY(yaw),wood,cx,POND_JETTY.y-.05,cz);
   for(let k=0;k<6;k++){if(paceDue())yield;const d=.6+k*(POND_JETTY.len-1.2)/5;put(new T.BoxGeometry(POND_JETTY.w+.12,.03,.14).rotateY(yaw),dark,J.x+J.ux*d,POND_JETTY.y,J.z+J.uz*d);}
   for(const d of [2.5,POND_JETTY.len-.3])for(const side of [-1,1])cylinder(.08,1.1,dark,J.x+J.ux*d-J.uz*side*(POND_JETTY.w/2-.05),-.48,J.z+J.uz*d+J.ux*side*(POND_JETTY.w/2-.05));
   surfaceAreas.push({kind:'path',x:cx,z:cz,w:Math.abs(J.ux)*POND_JETTY.len+POND_JETTY.w,d:Math.abs(J.uz)*POND_JETTY.len+POND_JETTY.w});}
  // Lily pads: notched discs (a few in flower), drifting on their own slow loops (pondWater.ts), one merged mesh; clear of the jetty.
  {let sd=11;const r=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};const parts:T.BufferGeometry[]=[],greens=['#5e9a5c','#6aa564','#4f8a52'];
   for(let k=0;k<POND_PADS;k++){if(paceDue())yield;const a=r()*Math.PI*2,q=(.25+r()*.5)*pondShape(a),px=x+Math.cos(a)*rx*q,pz=z+Math.sin(a)*rz*q,size=.55+r()*.5,ph=r()*6.283;if(onPondJetty(px,pz,1.6))continue;
    const pad=new T.CircleGeometry(size,10,r()*6.283,Math.PI*1.82).rotateX(-Math.PI/2).translate(px,0,pz).toNonIndexed();paint(pad,c(greens[k%3]));
    const add=(g:T.BufferGeometry)=>{g.deleteAttribute('uv');g.setAttribute('aPad',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(ph),1));parts.push(g);};add(pad);
    if(k%4===0){const f=new T.ConeGeometry(.2,.22,6).translate(px+.1,.1,pz-.05).toNonIndexed();paint(f,c(k%8?'#f2a7c3':'#f6f1e7'));f.deleteAttribute('normal');f.computeVertexNormals();add(f);stats.pondFlowers++;}
    stats.lilyPads++;}
   for(const g of parts)if(!g.getAttribute('normal'))g.computeVertexNormals();
   const merged=mergeGeometries(parts)!;parts.forEach(g=>g.dispose());const padMat=createPondPadMaterial();materials.push(padMat);flat(merged,padMat,POND_Y+.012,'park-pond-pads');}
 }if(paceDue())yield;
 districtSign('STADIUM PARK',PARK_SIGNS[0][0],PARK_SIGNS[0][1]);if(paceDue())yield;

 // --- Trees in groves, palms by the beach (deterministic) ------------------------------------------------------------------
 // Nov 13 2026 (owner): the four straight hedge rows round the bowl's corners are gone (one lay in the pond, two across lawns).
 let seed=7;if(paceDue())yield;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};if(paceDue())yield;
 // Only the park's own colliders can be near (x < -100): a short list, not the island's thousands (build-time budget).
 // Dec 6 2026 (benches2): turned benches count with their pre-turn footprint here (scatterFootprint.ts), so the trees stay put.
 const paths=parkPathLines(),placed:P[]=[],local=scatterRects(obstacles.filter(o=>o.x<-90));if(paceDue())yield;
 const clearOfPaving=(x:number,z:number,r:number)=>{
  if(onApron(x,z,r+2)||inStadiumFootprint(x,z,BOWL_RING.width+6))return false;
  if(x>P_.minX-8&&x<P_.maxX+6&&z>P_.minZ-8&&z<P_.maxZ+8)return false;
  if(inShuttleCorridor(x,z,r))return false;/* stadium-plaza: the shuttle's corridor stays clear */
  if(PLAZA_ROAD&&x>PLAZA_ROAD.minX-4&&x<PLAZA_ROAD.maxX+6&&z>PLAZA_ROAD.minZ-4-r&&z<PLAZA_ROAD.maxZ+4+r)return false;
  if(inPond(x,z,POND_RIM+4+r))return false;
  // Signs stay readable (owner, Nov 13 2026: a tree stood in front of STADIUM PARK): nothing within 6 m, nor in the camera's view of
  // them (the follow camera looks from the south-east, so a wider strip on that side).
  for(const [sx,sz] of PARK_SIGNS)if(Math.hypot(x-sx,z-sz)<6+r||(x>sx-4&&x<sx+14&&z>sz-3&&z<sz+18))return false;
  if(PARK_LAWNS.some(l=>Math.hypot((x-l.x)/(l.rx+2),(z-l.z)/(l.rz+2))<1))return false;
  for(const p of paths)if(segDistance(x,z,p)<TRAIL_WIDTH/2+1.8+r)return false;
  if(local.some(o=>Math.abs(x-o.x)<o.w/2+r+1&&Math.abs(z-o.z)<o.d/2+r+1))return false;
  return !placed.some(([px,pz])=>(px-x)**2+(pz-z)**2<(r*2.3)**2);
 };if(paceDue())yield;
 const clear=(x:number,z:number,r:number)=>onIsland(x,z)&&distanceToShore(x,z)>=14&&x<=-100&&clearOfPaving(x,z,r);if(paceDue())yield;
 const beachPalm=(x:number,z:number,h:number)=>{placed.push([x,z]);stats.palms++;palm(x,z,h,rnd()*Math.PI*2,false);};if(paceDue())yield;// no midribs: ~150 triangles a palm, not ~2.4k
 const greens=['#4f7a57','#5e8c62','#6f9d6c','#739568'];if(paceDue())yield;
 // --- Fruit orchards (Nov 13 2026, owner; stadiumOrchard.ts): Summit Isle's orchard forms, baked into the chunks like any park tree
 // ('tree' prop: a kicked ball rustles them), each with its trunk collider; planted first so the park's own trees keep clear.
 for(const o of stadiumOrchardTrees()){if(paceDue())yield;if(nearWestWall(o.x,o.z,1.2,1.6))continue;if(local.some(b=>Math.abs(o.x-b.x)<b.w/2+2.5&&Math.abs(o.z-b.z)<b.d/2+2.5))continue;
  const plan=orchardPlanOf(o);placed.push([o.x,o.z]);stats.orchard.push(o);
  prop('tree',()=>{assets.push({kind:'tree',x:o.x,z:o.z,w:.4,d:.4,visualW:3.4*o.s,visualD:3.4*o.s,canopyHeight:4.2*o.s});
   for(const part of orchardParts(plan,0)){/* detail 0: the west triangle budget */const g=part.geo();g.applyMatrix4(part.matrix);g.translate(-o.x,0,-o.z);stats.orchardTriangles+=(g.index?g.index.count:g.getAttribute('position').count)/3;{const m=put(g,part.color,o.x,0,o.z);if(g.userData.leafShade)m.userData.leafShade=g.userData.leafShade;}}});
  obstacles.push(trunkCollider(o.x,o.z,orchardRig(plan,0).baseR));}if(paceDue())yield;
 // Nov 13 2026 (owner: more fruit trees): every orchard tree past the first 14 takes the place of a plain park tree (every 8th
 // broadleaf spot is left to the orchards until they are paid for), so the park's tree triangles stay about flat.
 let convert=Math.max(0,stats.orchard.length-ORCHARD_LEGACY.length),plainSeen=0;if(paceDue())yield;
 for(let n=0;n<5000&&stats.trees+stats.palms<340;n++){if(paceDue())yield;
  const x=-335+rnd()*240,z=-230+rnd()*360,s=.85+rnd()*.6;
  const inGrove=PARK_GROVES.some(([gx,gz,gr])=>Math.hypot(x-gx,z-gz)<gr);
  if(!inGrove&&rnd()>.12)continue;
  if(!clear(x,z,1.8*s))continue;
  if(trackNearest(x,z,4.6+1.8*s))continue;// Nov 23 2026: none within reach of the Island Line (it runs down the west beach)
  // The sand and the row along the grass edge are palms, leaning their own way, 5–7.4 m tall.
  if(!onGrass(x,z)||grassEdgeDistance(x,z)<PALM_EDGE_M){beachPalm(x,z,5+s*1.6);continue;}
  if(convert>0&&++plainSeen%8===0){convert--;placed.push([x,z]);continue;}// its spot stays open lawn
  placed.push([x,z]);stats.trees++;
  const conifer=rnd()<.22,colour=greens[Math.floor(rnd()*greens.length)];
  if(nearWestWall(x,z,.9*s,2.2*s))continue;// (?elev=1) none standing in the terrace's retaining wall or its stairs (after the dice: the rest of the park is unchanged)
  prop('tree',()=>{
   if(!conifer&&broadleafTreesOn()){// broadleafTrees.ts (Nov 26 2026): clumped canopy, one of 7 shapes, forked trunk; same 2 pieces
    const t=broadleafTree(x,z,s,{trunkFoot:.2,trunkTop:.13,sides:6,low:depthLowTier()});
    assets.push({kind:'tree',x,z,w:.45*s,d:.45*s,visualW:2*t.reach,visualD:2*t.reach,canopyHeight:t.top-.7*s/* as the ball: 0.7 m under its top */});put(t.bark,'#9d805b',x,0,z);put(t.leaves,t.paint??colour,x,0,z).userData.leafShade=t.shade;stats.broadleafTriangles+=t.triangles;return;}
   assets.push({kind:'tree',x,z,w:.45*s,d:.45*s,visualW:3.6*s,visualD:3.6*s,canopyHeight:4.4*s});
   put(new T.CylinderGeometry(.13*s,.2*s,2.4*s,6),'#9d805b',x,1.2*s,z);
   if(conifer&&broadleafTreesOn()){const p=pineTiers(x,z,s,{low:depthLowTier()});put(p.leaves,p.paint??'#4a7552',x,0,z).userData.leafShade=p.shade;stats.pineTriangles+=p.triangles;}// Leftovers B: 3 offset tiers
   else if(conifer)put(new T.ConeGeometry(1.6*s,4.2*s,8),'#4a7552',x,2.4*s+1.6*s,z);
   else{put(new T.IcosahedronGeometry(1.8*s,1),colour,x,3.3*s,z);stats.broadleafTriangles+=104;}
  });
  obstacles.push(trunkCollider(x,z,.2*s));
 }if(paceDue())yield;

 // --- A row of palms along the West Beach sand (clear of the trails' runs onto the beach) ----------------------------------
 for(let z=-150;z<=80;z+=26){if(paceDue())yield;
  let x=-345;while(x<-250&&!(onIsland(x,z)&&distanceToShore(x,z)>=13))x+=.5;
  if(x>=-250||!clearOfPaving(x,z,1.2))continue;beachPalm(x,z,5.5+((z+150)/26%3)*.5);
 }if(paceDue())yield;
 return stats;
}
/** title-smooth: the same build in one call (other callers, tests); the warm uses buildWestPark__steps. */
export function buildWestPark(...a:Parameters<typeof buildWestPark__steps>){return drainSteps(buildWestPark__steps(...a));}

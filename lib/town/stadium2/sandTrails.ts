/**
 * Y5 (owner shot 197, Dec 15 2026: "the path needs to fade into the sand more. it's too distinct the lines on the side"), lag_stadium2
 * only (the default world's trails are untouched): a park trail's beach run ENDS `end` m past the grass line (never within `water` m of
 * the coast line), its sides reach the sand's colour first (`edge` m: the edges feather out, the middle follows at TRAIL_BEACH.blend)
 * and it narrows to `tip` of its width at the end: a worn track that dies out on the upper beach, not a strip into the surf. Covers
 * Lily Pond (south-east-beach), the Gate B trail's tail (south-west) and the trails to Kick-about Sands.
 *
 * RC-48 (24181c209): the feather and the short beach's quicker blend key off a SIGNED run (negative before the grass line): > 3 m up
 * the lawn the colour is exactly the old trail's; a 'beach' trail that never leaves the lawn keeps its old colour.
 *
 * RC-49 (first-load JS at its cap): Y5 did this inside westPark.ts's ribbon (first-load, ~0.5 KB gzip). It now runs in the lazy bowl
 * chunk: mount.ts s2Begin().cut (after the park is built, before the town is batched / baked) finds each beach trail's ribbon mesh and
 * rebuilds it from the cut points with the same ribbon rules (westPark.ts ribbon + flat, ported below; keep them in step): +0 first-load.
 */
import * as T from 'three';
import {PARK_TRAILS,trailPoints,trailBeachRun,TRAIL_WIDTH,type P} from '../westParkLayout';
import {onIsland,distanceToShore} from '../shoreline';
import {elevationOn,groundLift} from '../elevation';
import {surfOn} from '../surfaceEdges';
import {onWestStair} from '../westElevation';
import {LAWN_TILT} from '../westTerrain';
import {SAND_COLOR} from '../../graphics/groundTint';
import {groundPaint} from '../groundPaint';

export const TRAIL_SAND={end:9,edge:3.5,tip:.12,water:6.5} as const;
/** westPark.ts TRAIL_BEACH / TRAIL_WEAR, copied (tests/stadium2-sand-paths.cjs pins them equal): importing westPark.ts from this lazy chunk
 *  made webpack keep westPark (+ a helper) and beachKitchenSquare as separate modules in the first-load world chunk instead of
 *  concatenating them (+289 B gzip, RC-49 build 1). */
export const S2_TRAIL_BEACH={blend:7,narrow:.3,y:-.09} as const,S2_TRAIL_WEAR={edge:.08,centre:.05,cut:.2} as const;
const TRAIL_BEACH=S2_TRAIL_BEACH,TRAIL_WEAR=S2_TRAIL_WEAR;
/** westPark.ts: the trails' paving colour and level (ribbon y). */
const PATH_C=groundPaint('#eddfbb'),TRAIL_Y=-.045;
const sm=(a:number,b:number,v:number)=>{const k=Math.min(1,Math.max(0,(v-a)/(b-a)));return k*k*(3-2*k);};
const off=(x:number,z:number)=>!onIsland(x,z)||distanceToShore(x,z)<TRAIL_SAND.water;

/** A beach trail's points cut where its sand run ends (TRAIL_SAND.end past the grass line, or TRAIL_SAND.water m off the coast). */
export function s2TrailSandCut(pts:readonly P[]):P[]{const run=trailBeachRun(pts),out:P[]=[],S=TRAIL_SAND;
 const stop=(i:number)=>run[i]>S.end||run[i]>0&&off(pts[i][0],pts[i][1]);
 for(let i=0;i<pts.length;i++){if(!stop(i)){out.push(pts[i]);continue;}
  if(i){const a=pts[i-1],b=pts[i];let lo=0,hi=1;for(let k=0;k<12;k++){const m=(lo+hi)/2,x=a[0]+(b[0]-a[0])*m,z=a[1]+(b[1]-a[1])*m;if(run[i-1]+(run[i]-run[i-1])*m>S.end||off(x,z))hi=m;else lo=m;}
   if(lo>.02)out.push([a[0]+(b[0]-a[0])*lo,a[1]+(b[1]-a[1])*lo]);}break;}
 return out;}

/** The Y5 ribbon (westPark.ts ribbon with o.beach on an open trail + its flat()), geometry centred like flat() leaves it. */
function sandRibbon(pts0:readonly P[],width:number,y:number){
 const pts=s2TrailSandCut(pts0),n=pts.length,run=trailBeachRun(pts),S=TRAIL_SAND,blend=TRAIL_BEACH.blend;
 const mid=elevationOn()||surfOn(),surf=surfOn(),cutOf=(ex:number,ez:number,ux:number,uz:number)=>{if(!surf||!elevationOn())return 0;const rise=groundLift(ex+ux*1.2,ez+uz*1.2)-groundLift(ex,ez);return Math.max(0,Math.min(1,(rise-.06)/.22));};
 const j=run.findIndex(v=>v>0),sgn:number[]|null=j<1?null:[];if(sgn){let c=0;for(let i=j-1;i>=0;i--){sgn[i]=-c;if(i)c+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);}for(let i=j;i<run.length;i++)sgn[i]=run[i];}
 const runEnd=Math.max(2,run[run.length-1]),B=Math.min(blend,runEnd),FE=Math.min(S.edge,B*.5);
 const pathC=new T.Color(PATH_C),sandC=new T.Color(SAND_COLOR),tmpC=new T.Color(),edgeC=new T.Color(),pos:number[]=[],col:number[]=[],verge:number[]=[],idx:number[]=[];
 pts.forEach(([x,z],i)=>{const [px,pz]=pts[Math.max(0,i-1)],[nx,nz]=pts[Math.min(n-1,i+1)],dx=nx-px,dz=nz-pz,l=Math.hypot(dx,dz)||1;
  const r=run[i],sr=sgn?sgn[i]:-9,k0=sm(-1.5,blend,r),k=sgn?k0+(sm(-1.5,B,r)-k0)*sm(-3,0,sr):k0;
  const w=width*(1-(1-S.tip)*sm(Math.min(1,runEnd-1),runEnd,r)),ox=-dz/l*w/2,oz=dx/l*w/2,yy=TRAIL_BEACH.y*sm(-1,3,r)+y*(1-sm(-1,3,r))-y;
  if(mid)pos.push(x+ox,yy,z+oz,x,yy,z,x-ox,yy,z-oz);else pos.push(x+ox,yy,z+oz,x-ox,yy,z-oz);
  const vk=i===0||i===n-1?0:1-k;if(mid)verge.push(w/2,w/2,vk,0,w/2,vk,-w/2,w/2,vk);else verge.push(w/2,w/2,vk,-w/2,w/2,vk);tmpC.copy(pathC).lerp(sandC,k);
  const feather=sr>-2;if(feather)edgeC.copy(pathC).lerp(sandC,Math.max(k,sm(-2,FE,sr)));const e=feather?edgeC:tmpC;
  if(surf&&mid){const ul=Math.hypot(ox,oz)||1,ux=ox/ul,uz=oz/ul,W=TRAIL_WEAR;
   for(const side of [1,0,-1]){const f=side?1-vk*(W.edge+W.cut*cutOf(x+ox*side,z+oz*side,ux*side,uz*side)):1+vk*W.centre,b=side?e:tmpC;col.push(b.r*f,b.g*f,b.b*f);}}
  else if(mid)col.push(e.r,e.g,e.b,tmpC.r,tmpC.g,tmpC.b,e.r,e.g,e.b);else col.push(e.r,e.g,e.b,e.r,e.g,e.b);
  if(i){if(mid)for(const q of [0,1]){const a=(i-1)*3+q,b=i*3+q;idx.push(a,b,a+1,a+1,b,b+1);}else idx.push((i-1)*2,i*2,(i-1)*2+1,(i-1)*2+1,i*2,i*2+1);}});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('aVerge',new T.Float32BufferAttribute(verge,3));g.setIndex(idx);g.computeVertexNormals();
 /* westPark.ts flat() for the trail material: laid on the raised ground (3 cm proud), no paving into a stair, leaned normals; centred */
 g.computeBoundingBox();
 if(elevationOn()){const p=g.getAttribute('position') as T.BufferAttribute;let any=false;for(let i=0;i<p.count;i++){const h=groundLift(p.getX(i),p.getZ(i));if(h>0){p.setY(i,p.getY(i)+h+(onWestStair(p.getX(i),p.getZ(i),.6)?-.6:.03));any=true;}}
  if(any){const ix=g.index;if(ix){const keep:number[]=[],inStair=(i:number)=>onWestStair(p.getX(i),p.getZ(i),.6);let cut=false;for(let i=0;i<ix.count;i+=3){const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2);if(inStair(a)||inStair(b)||inStair(c))cut=true;else keep.push(a,b,c);}if(cut)g.setIndex(keep);}
   p.needsUpdate=true;g.computeVertexNormals();{const nm=g.getAttribute('normal') as T.BufferAttribute;for(let i=0;i<nm.count;i++){const ny=nm.getY(i);if(ny<.5)continue;const nx=nm.getX(i)*LAWN_TILT,nz=nm.getZ(i)*LAWN_TILT,l=Math.hypot(nx,ny,nz);nm.setXYZ(i,nx/l,ny/l,nz/l);}}g.computeBoundingBox();}}
 const c=g.boundingBox!.getCenter(new T.Vector3());g.translate(-c.x,0,-c.z);return {g,c,pts};}

/** Rebuilds every lag_stadium2 beach trail's ribbon (found by its first row on the trail's first point and its row count) with the sand
 *  end. Returns the trails rebuilt. Runs once, before the town is batched. */
export function s2SandTrails(town:T.Object3D):number{let done=0;const mid=elevationOn()||surfOn(),per=mid?3:2;
 const meshes:T.Mesh[]=[];town.traverse(o=>{const m=o as T.Mesh;if(m.isMesh&&m.geometry&&m.geometry.getAttribute('aVerge')&&m.geometry.getAttribute('color'))meshes.push(m);});
 for(const tr of PARK_TRAILS){if(tr.to!=='beach')continue;const pts=trailPoints(tr),n0=pts.length;if(n0<2||pts[0][0]===pts[n0-1][0]&&pts[0][1]===pts[n0-1][1])continue;
  const hit=meshes.find(m=>{const p=m.geometry.getAttribute('position');if(p.count!==n0*per)return false;let x=0,z=0;for(let v=0;v<per;v++){x+=p.getX(v);z+=p.getZ(v);}return Math.hypot(x/per+m.position.x-pts[0][0],z/per+m.position.z-pts[0][1])<.02;});
  if(!hit)continue;const {g,c}=sandRibbon(pts,TRAIL_WIDTH,TRAIL_Y);hit.geometry.dispose();hit.geometry=g;hit.position.set(c.x,hit.position.y,c.z);hit.updateMatrix();hit.updateMatrixWorld(true);done++;}
 return done;}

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
import {PARK_TRAILS,trailPoints,trailBeachRun,TRAIL_WIDTH,onGrass,grassEdgeDistance,type P} from '../westParkLayout';
import {onIsland,distanceToShore,NORTH_BEACH_PATHS} from '../shoreline';
import {elevationOn,groundLift} from '../elevation';
import {surfOn} from '../surfaceEdges';
import {onWestStair} from '../westElevation';
import {shore,type ShoreAll} from '../shoreAll/gate';
import {LAWN_TILT} from '../westTerrain';
import {SAND_COLOR} from '../../graphics/groundTint';
import {groundPaint} from '../groundPaint';
import {RL_HALT_LINE} from './roadLink';import {rlHaltPad} from './roadLinkBuild';
import {s2WestPathEdges} from './landscapeBuild';
type P2=[number,number];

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

function drape(g:T.BufferGeometry){
 /* westPark.ts flat() for the trail material: laid on the raised ground (3 cm proud), no paving into a stair, leaned normals; centred */
 g.computeBoundingBox();
 if(elevationOn()){const p=g.getAttribute('position') as T.BufferAttribute;let any=false;for(let i=0;i<p.count;i++){const h=groundLift(p.getX(i),p.getZ(i));if(h>0){p.setY(i,p.getY(i)+h+(onWestStair(p.getX(i),p.getZ(i),.6)?-.6:.03));any=true;}}
  if(any){const ix=g.index;if(ix){const keep:number[]=[],inStair=(i:number)=>onWestStair(p.getX(i),p.getZ(i),.6);let cut=false;for(let i=0;i<ix.count;i+=3){const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2);if(inStair(a)||inStair(b)||inStair(c))cut=true;else keep.push(a,b,c);}if(cut)g.setIndex(keep);}
   p.needsUpdate=true;g.computeVertexNormals();{const nm=g.getAttribute('normal') as T.BufferAttribute;for(let i=0;i<nm.count;i++){const ny=nm.getY(i);if(ny<.5)continue;const nx=nm.getX(i)*LAWN_TILT,nz=nm.getZ(i)*LAWN_TILT,l=Math.hypot(nx,ny,nz);nm.setXYZ(i,nx/l,ny/l,nz/l);}}g.computeBoundingBox();}}}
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
 drape(g);
 const c=g.boundingBox!.getCenter(new T.Vector3());g.translate(-c.x,0,-c.z);return {g,c,pts};}

// ---- `?shore=1` (Khoa, Dec 31 2026): on the beach a path is trodden sand, then gone (shoreAll/pathEnds.ts softPath, pathSkin.ts) ----
/** Metres inside the lawn, less than 0 outside. */
const inLawn=(x:number,z:number)=>(onGrass(x,z)?1:-1)*grassEdgeDistance(x,z);
/** How far past the lawn's edge a trail runs, how high it lies on the sand (the trails' own height there), and the ground before the halt's platform (over the shade that lies there). */
const SOFT={end:8.6,sand:-.09,yard:-.06} as const;
/** The height of the paving: the trail's own on the lawn, down to the sand's beside it. */
const layY=(x:number,z:number,y:number)=>{const k=sm(-1.1,-2.4,inLawn(x,z))/* over the whole of the lawn's sandy rim first (1 m wide): lower, the rim lay across the path as a line of sand */;return y+(SOFT.sand-y)*k;};
type Lay={pos:number[];col:number[];verge:number[];idx:number[]};type Strip=ReturnType<ShoreAll['softPath']>;
const lay=():Lay=>({pos:[],col:[],verge:[],idx:[]});
/** y counts from the trails' own level. */
function add(o:Lay,q:Strip,y:(x:number,z:number)=>number,c0=new T.Color(PATH_C)){const b=o.pos.length/3;for(let i=0;i<q.at.length/2;i++){const x=q.at[i*2],z=q.at[i*2+1];o.pos.push(x,y(x,z)-TRAIL_Y,z);o.verge.push(q.verge[i*3],q.verge[i*3+1],q.verge[i*3+2]);const e=Math.min(1,Math.abs(q.verge[i*3]/q.verge[i*3+1])),f=e>.5?1-TRAIL_WEAR.edge*(e-.5)*2:1+TRAIL_WEAR.centre*(1-e*2);o.col.push(c0.r*f,c0.g*f,c0.b*f);}for(const i of q.index)o.idx.push(b+i);}
function laid(o:Lay){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(o.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(o.col,3));g.setAttribute('aVerge',new T.Float32BufferAttribute(o.verge,3));g.setIndex(o.idx);g.computeVertexNormals();
 drape(g);const c=g.boundingBox!.getCenter(new T.Vector3());g.translate(-c.x,0,-c.z);return {g,c};}
function softRibbon(id:string,pts0:readonly P[]){const U=shore()!,W=TRAIL_WIDTH,pad=id==='north-east'?rlHaltPad():null;let pts:P[];
 if(pad)/* one path from the street to the platform of Kick-about Sands */pts=[...pts0.filter(p=>p[1]>-190),...RL_HALT_LINE.filter(p=>p[1]<=-190).map(p=>[p[0],p[1]] as P)];
 else {const run=trailBeachRun(pts0);pts=[];for(let i=0;i<pts0.length;i++){if(run[i]>SOFT.end||run[i]>0&&off(pts0[i][0],pts0[i][1]))break;pts.push(pts0[i]);}}
 const E=U.edges(pts,W/2),n=pts.length,S=[0],o=lay(),c0=new T.Color(PATH_C),V=TRAIL_WEAR;for(let i=1;i<n;i++)S.push(S[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
 let at=n;for(let i=0;i<n;i++)if(Math.min(inLawn(...E.L[i] as P),inLawn(...E.R[i] as P),inLawn(...pts[i]))<1.5){at=i;break;}at=Math.max(1,at-1);const dry=!pad&&!pts.some(p=>inLawn(...p)<0)/* it ends on the lawn: another trail goes on */;if(dry)at=n-1;
 for(let i=0;i<=at;i++){for(const [p,u] of [[E.L[i],W/2],[pts[i],0],[E.R[i],-W/2]] as const){o.pos.push(p[0],layY(p[0],p[1],TRAIL_Y)-TRAIL_Y,p[1]);o.verge.push(u,W/2,i&&!(dry&&i===n-1)?1:0);const f=u?1-(i&&!(dry&&i===n-1)?V.edge:0):1+V.centre;o.col.push(c0.r*f,c0.g*f,c0.b*f);}if(i)for(const k of [0,1]){const a=(i-1)*3+k,b=i*3+k;o.idx.push(a,b,a+1,a+1,b,b+1);}}
 /* the ground before the platform, trodden as the path is: from under the platform's edge out and back, soft on its three open sides */
 let inside:((x:number,z:number)=>number)|undefined;if(pad){const [a,b,c,d]=pad.inner,on=(p:P2,q:P2,m:number):P2=>{const l=Math.hypot(p[0]-q[0],p[1]-q[1])||1;return [p[0]+(p[0]-q[0])/l*m,p[1]+(p[1]-q[1])/l*m];},A=on(a,d,.4),B=on(on(b,c,.4),a,1.6),C=on(on(c,b,1.2),d,1.6),D=on(d,a,1.2);
  inside=U.within([A,B,C,D],[false,true,true,false]);const k=5,mix=(p:P2,q:P2,t:number):P2=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],L:P2[]=[],R:P2[]=[];for(let i=0;i<=k;i++){L.push(mix(A,on(B,A,.75),i/k));R.push(mix(D,on(C,D,.75),i/k));}
  /* where the path runs through it, the path's own metres count as well */const own=(x:number,z:number)=>{let m=1e9;for(let i=1;i<n;i++){const [ax,az]=pts[i-1],[bx,bz]=pts[i],dx=bx-ax,dz=bz-az,t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,Math.hypot(x-ax-dx*t,z-az-dz*t));}return W/2-m;};
  add(o,yard(U,L,R,W/2,(x,z)=>Math.max(inside!(x,z),own(x,z))),(x,z)=>SOFT.yard);}
 if(!dry)add(o,U.softPath(E.L,E.R,S[at]-.02,!pad,inLawn,{inside}),(x,z)=>layY(x,z,TRAIL_Y));return {...laid(o),pts};}
/** The ground before the platform as a strip of its own: how far inside it each corner lies, all of it well past the lawn. */
function yard(U:ShoreAll,L:P2[],R:P2[],half:number,inside:(x:number,z:number)=>number):Strip{const q=U.softPath(L,R,0,false,()=>-9,{step:1.7});for(let i=0;i<q.at.length/2;i++){q.verge[i*3]=half-Math.min(half,inside(q.at[i*2],q.at[i*2+1]));q.verge[i*3+1]=-half;}return q;}
/** The two paths to North Beach (a slab up to the lawn's edge, soft from there) and the footpath over the hills between them; both legs of the two west crossings, in the
 *  batch of the park trail's end near them. Children of a trail: the town's list is cut by its order (mount.ts s2Cut). */
function shorePaths(town:T.Object3D,trail:T.Mesh){const U=shore()!,o=lay(),west=lay(),hang=(q:Lay,cell:string)=>{const {g,c}=laid(q),m=new T.Mesh(g,trail.material);m.castShadow=false;m.receiveShadow=trail.receiveShadow;m.position.set(c.x-trail.position.x,TRAIL_Y-trail.position.y,c.z-trail.position.z);m.userData.batchCell=cell;trail.add(m);m.updateMatrixWorld(true);};
 for(const a of NORTH_BEACH_PATHS){let slab:T.Mesh|undefined;town.traverse(o=>{const s=o.userData.pathSlab as {x:number;z:number}|undefined;if(s&&s.x===a.x&&s.z===a.z)slab=o as T.Mesh;});if(!slab)continue;
  const P=slab.geometry.getAttribute('position'),z1=slab.position.z+Math.max(...Array.from({length:P.count},(_,i)=>P.getZ(i))),far=a.z-a.d/2;let z0=z1;while(z0>far&&Math.min(inLawn(a.x-a.w/2,z0),inLawn(a.x+a.w/2,z0))>1.5)z0-=.25;
  const box=new T.BoxGeometry(a.w,.035,z1-z0);slab.geometry.dispose();slab.geometry=box;slab.position.z=(z0+z1)/2;slab.updateMatrix();slab.updateMatrixWorld(true);const top=slab.position.y+.0175,line:P[]=[];for(let k=0;k<=20;k++)line.push([a.x,z0+.02+(far-z0-.02)*k/20]);
  const E=U.edges(line,a.w/2);add(o,U.softPath(E.L,E.R,0,true,inLawn,{hold:5.2/* on over the crossing's boards */}),(x,z)=>layY(x,z,top));}
 {/* the footpath: worn earth in the lawn, its rims torn as every trail's (aVerge above 0) */const raw=U.wayLine(),line:P[]=[];raw.forEach(([x,z],i)=>{if(i){const g=(k:number)=>raw[Math.min(raw.length-1,Math.max(0,k))],[a,b,c,d]=[g(i-2),g(i-1),g(i),g(i+1)];line.push([(9*(b[0]+c[0])-a[0]-d[0])/16,(9*(b[1]+c[1])-a[1]-d[1])/16]);}line.push([x,z]);});
  const w=U.WAY_HALF,E=U.edges(line,w),mid=new T.Color('#d3bb93'),rim=new T.Color('#c4a97f'),b=o.pos.length/3,X=(x:number,i:number)=>i===0?U.LANE[0]:i===line.length-1?U.LANE[1]:Math.min(U.LANE[1],Math.max(U.LANE[0],x));
  line.forEach((p,i)=>{for(const [q,u] of [[E.L[i],w],[p,0],[E.R[i],-w]] as const){o.pos.push(X(q[0],i),0,q[1]);o.verge.push(u,w,1);const c=u?rim:mid;o.col.push(c.r,c.g,c.b);}if(i)for(const k of [0,1]){const a=b+(i-1)*3+k,e=a+3;for(const f of [[a,a+1,e],[a+1,e+1,e]]){const x=(k:number)=>o.pos[f[k]*3],z=(k:number)=>o.pos[f[k]*3+2];if((z(1)-z(0))*(x(2)-x(0))-(x(1)-x(0))*(z(2)-z(0))<0)f.reverse();o.idx.push(...f);}}});}
 hang(o,'-1:-5');
 for(const p of s2WestPathEdges()){add(west,U.greenPath(p.inland.L,p.inland.R),()=>TRAIL_Y);const {L,R,c}=p.beach,f=c[0];add(west,U.softPath(L,R,0,true,(x,z)=>-1.2-Math.max(0,Math.hypot(x-f[0],z-f[1])-1.4)/* no lawn ends here: past its rim from the start */,{grass:inLawn}),()=>TRAIL_Y);}
 hang(west,'-8:-1');}

/** Rebuilds every lag_stadium2 beach trail's ribbon (found by its first row on the trail's first point and its row count) with the sand
 *  end. Returns the trails rebuilt. Runs once, before the town is batched. */
export function s2SandTrails(town:T.Object3D):number{let done=0;const mid=elevationOn()||surfOn(),per=mid?3:2;
 const meshes:T.Mesh[]=[];town.traverse(o=>{const m=o as T.Mesh;if(m.isMesh&&m.geometry&&m.geometry.getAttribute('aVerge')&&m.geometry.getAttribute('color'))meshes.push(m);});
 for(const tr of PARK_TRAILS){if(tr.to!=='beach')continue;const pts=trailPoints(tr),n0=pts.length;if(n0<2||pts[0][0]===pts[n0-1][0]&&pts[0][1]===pts[n0-1][1])continue;
  const hit=meshes.find(m=>{const p=m.geometry.getAttribute('position');if(p.count!==n0*per)return false;let x=0,z=0;for(let v=0;v<per;v++){x+=p.getX(v);z+=p.getZ(v);}return Math.hypot(x/per+m.position.x-pts[0][0],z/per+m.position.z-pts[0][1])<.02;});
  if(!hit)continue;const {g,c}=shore()?softRibbon(tr.id,pts):sandRibbon(pts,TRAIL_WIDTH,TRAIL_Y);hit.geometry.dispose();hit.geometry=g;hit.position.set(c.x,hit.position.y,c.z);hit.updateMatrix();hit.updateMatrixWorld(true);if(shore()&&!done)shorePaths(town,hit);done++;}
 return done;}

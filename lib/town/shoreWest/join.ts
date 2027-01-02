// THE WHOLE SHORE (?shore=1): the south cove (shoreHills) with the west cliffs added, as ONE answer in the cove's own words: the game asks `cove()` as before and nothing else had to learn about the west.
import * as T from 'three';
import type {Cove} from '../shoreHills/gate';
import * as W from './index';
import {planLeap} from './leap';
import {layWest,setNear,westMeshes,withRock} from './look';
import {growBeach,growWest,WEST_PALMS,type Grown} from './plants';
import {layPalms} from './palms';
import {layStairs} from './stairs';
import {createNear,ONLY_NEAR,pairs} from './near';
import {budgetPhone} from '../../graphics/detailBudget';
import {WALLS} from '../walls';
import {patchWest} from './patch';
import {MORE} from './moreReef.data';
import {INTERIOR_GRASS,ISLAND_SHORE,insidePolygon,ringDistance} from '../shoreHills/deps';
import {leanAt,leanRecords,noPalm} from './leanOld';
import {familyPieces} from './palmAll';
import {COVE_KIN} from './covePalmKin';
import {meetLawn} from './meetLawn';import {DROP,westParts} from './mesh';
type Skin=Cove['skinMaterial'];
/** What stood on the flat beach and goes up with the ground as it is: x, z, radius (palms, beach stones). */
export const CARRIED:readonly (readonly [number,number,number])[]=[[-409.4,-175.8,4],[-412.5,-152.2,4],[-413.5,64.2,4],[-410.9,87.9,4],[-406.4,111.9,4],[-418.2,-143.8,1.1],[-417.4,72.7,.75],[-416.7,73.1,.8],[-415.7,-167.5,1.4]];
const carry=(x:number,z:number)=>{if(x>-400||x<-424)return 0;for(const [a,b,r] of CARRIED)if((x-a)**2+(z-b)**2<r*r)return Math.max(0,W.westGround(a,b)-.02);return 0;};
const CARRY_BOX={minX:-424,maxX:-400,minZ:-182,maxZ:118};
/** Metres to the sand on every side: how deep the sea is to jump into (.45 m a metre, then deeper). */
const sands=(x:number,z:number)=>Math.min(ringDistance(ISLAND_SHORE,x,z),W.sandDistance(x,z));
const west=(x:number)=>x<-340;
/** What lived where the rock stands now. North Point's stand is on the open sand north of the head, its float over 5.5 m of water. */
const MOVED={northPoint:{x:-352,z:-223.5,buoy:{x:-350,z:-250}},whale:[-520,-82],raySting:[-501,-160]} as const;
/** A sea animal whose round would touch the rock or the new sand moves to the nearest open water, as far from the shore as before. */
function home<E extends {x:number;z:number;range?:number;n?:number;up?:number}>(e:E):E{if(e.x>-330||e.x<-560||e.z<-320||e.z>190)return e;const r=(e.range??0)+3.5,off=(x:number,z:number)=>insidePolygon(ISLAND_SHORE,x,z)?0:sands(x,z),free=(x:number,z:number)=>W.newLandDistance(x,z)>r&&((e.up??0)<=4||W.sandDistance(x,z)>34)&&off(x,z)>was*((e.up??0)>4?1.2:.95)/* who lives high over the floor needs it deep */;const was=Math.max(r,insidePolygon(ISLAND_SHORE,e.x,e.z)?0:ringDistance(ISLAND_SHORE,e.x,e.z));if(W.newLandDistance(e.x,e.z)>r&&!((e.up??0)>4&&W.sandDistance(e.x,e.z)<30))return e;
 for(let d=3;d<150;d+=3)for(let k=0,n=Math.ceil(d*1.6);k<n;k++){const a=Math.PI+k/n*2*Math.PI*(k%2?1:-1),x=e.x+Math.cos(a)*d,z=e.z+Math.sin(a)*d;if(free(x,z))return {...e,x:Math.round(x*10)/10,z:Math.round(z*10)/10};}return e;}
/** The rock's shade on the sea by these cliffs: the shapes of its faces lay on the moving water as plates with ruled edges and sharp corners. There the edge is torn and swims with the water, and the shade is two thirds as strong (light comes into
 *  clear water from all sides). Only in the box of the cliffs; everywhere else the sums give the same shade as before. No light, no draw, no picture more. */
export function softShade(sh:{fragmentShader:string}){const at='#include <lights_fragment_begin>',F=sh.fragmentShader;if(!F.includes(at)||!F.includes('vWaterXZ')||!F.includes('uSeaFoam'))return;
 sh.fragmentShader=F.replace(at,()=>`#if NUM_DIR_LIGHT_SHADOWS > 0
float wsK=smoothstep(-404.,-416.,vWaterXZ.x)*smoothstep(-300.,-280.,vWaterXZ.y)*smoothstep(170.,150.,vWaterXZ.y);vec2 wsD=vec2(0.);if(wsK>0.){vec4 wa=texture2D(uSeaFoam,vWaterXZ*.043+uWaterTime*vec2(.006,.004)),wb=texture2D(uSeaFoam,vWaterXZ.yx*.13-uWaterTime*vec2(.009,.007));wsD=wsK*15.*(.62*(wa.gb-.5)+.38*(wb.gb-.5))/90.;}
#define getShadow(m,s,i,b,r,c) mix(1.,getShadow(m,s,i,b,r*(1.+2.*wsK),c+vec4(wsD,0.,0.)),1.-.34*wsK)
#endif
${at}
#undef getShadow`);}
export function withCliffs(C:Cove):Cove{const J:Cove={...C,
 coveGround:(x,z)=>west(x)?W.westGround(x,z):C.coveGround(x,z),onNewLand:(x,z)=>west(x)?W.onNewLand(x,z):C.onNewLand(x,z),
 newLandDistance:(x,z)=>x<-150?W.newLandDistance(x,z):C.newLandDistance(x,z),standsOnHeadland:(x,z)=>west(x)?W.stands(x,z):C.standsOnHeadland(x,z),
 inLimit:(x,z)=>west(x)?W.covers(x,z):C.inLimit(x,z),shelfLand:(x,z,d)=>west(x)?W.shelfLand(x,z,d):C.shelfLand(x,z,d),floorDistance:(x,z,v)=>x<-300?W.floorDistance(x,z,v):C.floorDistance(x,z,v),
 floorSteps:(i,j)=>W.floorSteps(i,j)??C.floorSteps(i,j),floorDir:(i,j)=>W.floorSteps(i,j)?'west/':C.floorDir(i,j),swimWallAt:(x,z)=>west(x)?W.swimWallAt(x,z):C.swimWallAt(x,z),offRock:(p,dt)=>west(p.x)?W.offRock(p,dt):C.offRock(p,dt),
 solidAt:(x,z,y,other)=>{if(!other)W.level(y);return west(x)?W.solidAt(x,z,y):C.solidAt(x,z,y);},firm:(x,z)=>west(x)?W.firm(x,z):C.firm(x,z),drawn:(x,z)=>J.coveGround(x,z)-.1,
 bank:(x,z)=>x<-400?carry(x,z):C.bank(x,z),wholeCoast:()=>W.withWest(C.wholeCoast()),
 liftChunk:((T,g,m,meta)=>{const a=C.liftChunk(T,g,m,meta),b=C.liftChunk(T,a?.geometry??g,m,a?.meta??meta,carry,CARRY_BOX);return b?{...b,added:b.added+(a?.added??0)}:a;}) as Cove['liftChunk'],
 skinMaterial:((T,w)=>withRock(C.skinMaterial(T,w))) as Skin,
 /* after the cove's palms: the cliffs' palms in one mesh of their own (palms.ts), the low growth in the cliffs'. Nothing in the classic look (no paint for it) */
 plantPalms:(function*(scene,town,near2){const r=yield* C.plantPalms(scene,town,near2,COVE_KIN),mesh=scene.children.find(o=>o.name==='island-chunk-west') as T.Mesh|undefined,art=WALLS.m;setNear(near2);leanRecords(town as never);if(!mesh||!art)return r;const all:Grown[]=yield* growWest(art),beach=yield* growBeach(art),grown=all.slice(WEST_PALMS.length),rows=pairs(grown);meetLawn(westParts(),(x,z)=>(insidePolygon(INTERIOR_GRASS,x,z)?1:-1)*ringDistance(INTERIOR_GRASS,x,z));const laid=layWest(T,mesh,rows);const palms=layPalms(T,scene,town,[...all.slice(0,WEST_PALMS.length),...beach],near2,!budgetPhone());if(palms)layStairs(T,scene,town,palms.material as T.Material,W.topAt,DROP);yield;
  /* beside the eye the same plants in a finer form (near.ts), first, so that the cliffs know in the same picture what they need not draw */const near=createNear(T,mesh,rows,art,budgetPhone()),draw=mesh.onBeforeRender;mesh.onBeforeRender=function(this:unknown,...a){if(!(a[2] as T.OrthographicCamera).isOrthographicCamera)near.frame(a[2],near2());draw.apply(this as T.Mesh,a);};near.mesh.userData.near=near;mesh.parent!.add(near.mesh);
  grown.forEach((g,k)=>{if(ONLY_NEAR.is(k))return;town.obstacles.push(...g.posts??[]);town.roofObstacles.push(...g.beams??[]);if(g.record)town.assets.push(g.record);town.propSpecs.push({kind:g.kind as 'palm',parts:laid.of(k),min:{...g.box.min},max:{...g.box.max},pivot:g.foot});});return r;}) as Cove['plantPalms'],
 patchShore:(f,g)=>{C.patchShore(f,g);return patchWest(f,g);},
 leap:(dt,p,ix,iz,v,mode,t,splash)=>{W.level(t.jump.active?99:t.state.height);if(!west(p.x))return C.leap(dt,p,ix,iz,v,mode,t,splash);if(t.jump.active||t.state.falling||t.state.air||t.state.recovery>0)return;
  const plan=planLeap(dt,p,ix,iz,v,mode,t.state.height,{stands:W.stands,solid:W.solidAt,rock:W.newLandDistance,splash:(x,z,h)=>splash(x,z)&&sands(x,z)>=Math.min(11,5+h*.5)});if(plan)Object.assign(t.jump,{active:true,t:0,landAge:-1,plan,started:true,landed:false,fall:false});}};
 const S=C.sea;if(S)(J as {sea:unknown}).sea={...S,more:[...S.more,...MORE],ocean:sh=>{S.ocean(sh);softShade(sh);},mark:(data,w,h,x0,z0,step,to,from,dist)=>{S.mark(data,w,h,x0,z0,step,to,from,dist);/* at a rock's foot the sea is no beach: no pale shallows, no wide foam (coveSea.ts does the same round the headland) */
  const seen=new Set<number>();for(const l of W.LAND)for(let e=0,q=l.p.length-1;e<l.p.length;q=e++)if(l.rock[e])for(let a=l.p[q],b=l.p[e],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/2)),k=0;k<=n;k++)for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){const i=Math.floor((a.x+(b.x-a.x)*k/n-x0)/step)+u,j=Math.floor((a.z+(b.z-a.z)*k/n-z0)/step)+v;if(i<0||j<0||i>=w||j>=h||seen.has(j*w+i))continue;seen.add(j*w+i);const r=W.rockDistance(x0+(i+.5)*step,z0+(j+.5)*step);if(r>=3.4)continue;const t=Math.min(1,(3.4-r)/1.2),deep=1.9*t*t*(3-2*t),o=(j*w+i)*4;if(from(data[o])<deep)data[o]=to(deep);}}} satisfies Cove['sea'];
 J.WEST={palm:familyPieces,leanAt,noPalm,footLine:W.footLine,meshes:westMeshes,groundFor:W.groundFor,decks:()=>[W.deck()],regions:()=>[W.REGION],green:()=>W.GREEN,islands:W.islands,floorShare:W.floorShare,top:24,rockTop:(x,z,h)=>W.ceilingAt(x,z)>h+3?NaN:W.topAt(x,z),rock:W.topAt,belly:W.ceilingAt,clearRock:W.clearRock,moved:MOVED,home};return J;}

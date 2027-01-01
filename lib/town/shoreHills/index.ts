// The south cove with its rising shore (?cove=1): everything the game asks of it.
//   coveGround(x, z)   the walked height on the old land (the bank behind the sand, the knolls) and on the new (the headland); NaN beside it
//   bay.ts             the shore line, the shelf, the limit outside which nothing changes
//   headland.ts        the headland's first shape: its outline, the rock, the lookout, the palm spots
//   ground.ts          the headland one sees and walks on: the slopes, the trail, the gully
//   bankSheet.ts       the bank and the knolls as one sees them, over the island's flat base
// Walked and drawn height: the island's sand is drawn DROP (.105 m) under the height one walks at, the cove's ground too (feet: groundDrop.ts).
import {COVE_BOX} from './cove';
import {CRAGS,headland,HEADLAND_STONES,LOOKOUT,SOLID} from './headland';
import {bankAt,DROP,grass,laySkin,rockLoft,rockPair} from './ground';
import {layBank} from './bankSheet';
import {onNewLand,newLand,newLandDistance,atRock,rockWall,seaDistance,inLimit} from './bay';
import {liftGeometry} from './liftGeometry';
import type * as THREE from 'three';
import {heightField,type Field} from './field';
import {planLeap} from './leap';
import {layRock,newShell,boulder,crag,type Shell} from './loft';
export {setShoreDeps} from './deps';
export {coveLift,COVE_BOX,COVE_CREST,COVE_KNOLLS} from './cove';
export {HEADLAND_EDGE,HEADLAND_RIDGE,HEADLAND_STONES,CRAGS,LOOKOUT,PALM_SPOTS,NORTH_JOIN,SOUTH_JOIN} from './headland';
export {DROP,TRAILS,GULLY} from './ground';
/** The sea's large map, its shallows (lib/under/seaChartLines.ts). */
export {SEA_SHALLOW} from './seaShallow.data';
/** The stones in the sea go on under water with the same faces (lib/under/coveMarks.ts). */
export {boulder,newShell} from './loft';
export * from './bay';
let skinShell:Shell|null=null,field:Field|null=null;
const ground=()=>skinShell??=laySkin(newShell());
const hill=()=>field??=(()=>{const f=heightField(ground(),{step:.5,standable:.5,climb:1.6,from:LOOKOUT,solid:SOLID});return {box:f.box,at:(x:number,z:number)=>f.at(x,z)+DROP};})();
/** The headland's own ground (read off its drawn triangles, walk height): NaN beside it and on its rock faces. */
export const headlandAt=(x:number,z:number)=>hill().at(x,z);
/** The bank behind the sand and the knolls (old land), 0 elsewhere. */
export const bank=bankAt;
/** What the raised shore adds to the flat ground at (x, z): 0 where nothing is raised. THE height: walkers, wheels, ball, camera. */
export function coveGround(x:number,z:number){if(x<COVE_BOX.minX||x>COVE_BOX.maxX||z<COVE_BOX.minZ||z>COVE_BOX.maxZ)return 0;const a=bank(x,z),h=hill().at(x,z);return h===h?Math.max(0,a,h):a;}
/** New dry land one can stand on: the headland without its rock faces. */
export const standsOnHeadland=(x:number,z:number)=>{const h=hill().at(x,z);return h>-.12&&onNewLand(x,z);};
/** For the height function (elevation.ts registerRegion). */
export const REGION={id:'cove',spec:{id:'cove',box:{...COVE_BOX},depth:()=>0,profile:()=>0},ground:coveGround,slope:(x:number,z:number)=>Math.hypot(coveGround(x+1,z)-coveGround(x-1,z),coveGround(x,z+1)-coveGround(x,z-1))/2,peak:()=>10.1,padLevel:()=>0};
/** The headland as land (landableDecks.ts): `floating`, so the sea's own coast line stays as it is and the depth beside it comes from seaDistance. */
export function headlandDeck(){newLand();const b={x0:-34,x1:40,z0:178,z1:236};return {id:'cove-headland',x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,w:b.x1-b.x0,d:b.z1-b.z0,yaw:0,height:0,floating:true,contains:standsOnHeadland,distance:newLandDistance,heightAt:(x:number,z:number)=>{const h=hill().at(x,z);return h>0?h:0;}};}
/** Metres to the shore as the depth of the water sees it (landmass.ts distanceToShelfLand). */
export const shelfLand=(x:number,z:number,d:number)=>inLimit(x,z)?standsOnHeadland(x,z)?0:seaDistance(x,z,d):d;
/** The same for the sea floor (lib/under/seaFloor.ts); its pieces in the cove are the ones of public/under/cove (scripts/bake-under.cjs with FI_COVE=1). */
export const floorDistance=(x:number,z:number,v:number)=>inLimit(x,z)?onNewLand(x,z)?0:seaDistance(x,z,v):v;
/** The six pieces and the steps of the shipped ones: the neighbours outside the cove are stitched to these. */
const PIECES:Readonly<Record<string,number>>={'-3_1':28,'-3_2':34,'-2_1':34,'-2_2':34,'-1_1':34,'-1_2':34};
export const floorSteps=(i:number,j:number):number|undefined=>PIECES[i+'_'+j];
export const floorDir=(i:number,j:number):'cove/'|'west/'|''=>PIECES[i+'_'+j]?'cove/':'';
/** The headland's rock faces and crag: nobody walks or swims there. */
const inRock=(x:number,z:number)=>inLimit(x,z)&&onNewLand(x,z)&&!standsOnHeadland(x,z)&&atRock(x,z);
export const swimWallAt=(x:number,z:number)=>rockWall(x,z)||inRock(x,z);
/** Nobody comes down inside the rock either: a fall or a flight that ends over its faces slides off to the nearest open spot (the water at its foot, or the grass above). */
export function offRock(p:{x:number;z:number},dt:number){if(!inRock(p.x,p.z))return false;let best=9,bx=0,bz=0;for(let a=0;a<16;a++){const c=Math.cos(a*Math.PI/8),s=Math.sin(a*Math.PI/8);for(let t=.25;t<best;t+=.25)if(!swimWallAt(p.x+c*t,p.z+s*t)){best=t;bx=c;bz=s;break;}}
 const go=Math.min(best+.3,Math.max(9*dt,.05));p.x+=bx*go;p.z+=bz*go;return true;}
/** Hill or crag in the way of something in the air at height y (a landing flight, the ball). */
export function solidAt(x:number,z:number,y:number){if(x<-36||x>42||z<178||z>238)return false;if(coveGround(x,z)>y+.25)return true;
 for(const c of CRAGS){const R=c.rows;for(let l=0;l<R.length;l++){const a=R[l],b=R[l+1]??[a[0]+a[1]*.9,0,a[2]*1.06,a[3]*1.06];if(y<a[0]||y>=b[0])continue;const t=(y-a[0])/(b[0]-a[0]);if(Math.hypot(x-c.x-a[2]-(b[2]-a[2])*t,z-c.z-a[3]-(b[3]-a[3])*t)<a[1]+(b[1]-a[1])*t+.3)return true;}}return false;}
/** Firm turf underfoot (wheels are not slowed as on sand: rideSand.ts): the headland's and the bank's grass and the worn trail through it. */
export function firm(x:number,z:number){if(x<COVE_BOX.minX||x>COVE_BOX.maxX||z<COVE_BOX.minZ||z>COVE_BOX.maxZ)return false;const h=coveGround(x,z);return h>.3&&grass(x,z,h)>0;}
/** The headland's green on the maps (mapCoast.ts). */
export const mapGrass=()=>{const L=headland(),k=L.skirt;return L.cols.map(c=>c.pts[c.land?2:c.rock>1?k:k+1]).map(p=>({x:p[0],z:p[2]}));};
type Travel={state:{height:number;falling:boolean;recovery:number;air:boolean};jump:object&{active:boolean}};
/** Over the brink into the sea (leap.ts), right after the walk's own step (rooftopTravel.ts): starts its jump there. `splash`: is the water deep enough. */
export function leap(dt:number,p:{x:number;z:number},ix:number,iz:number,v:{x:number;z:number},mode:string,t:Travel,splash:(x:number,z:number)=>boolean){if(p.x>30||p.x<-36||p.z<180||p.z>236||t.jump.active||t.state.falling||t.state.air||t.state.recovery>0)return;
 const plan=planLeap(dt,p,ix,iz,v,mode,t.state.height,{stands:standsOnHeadland,solid:solidAt,splash});if(plan)Object.assign(t.jump,{active:true,t:0,landAge:-1,plan,started:true,landed:false,fall:false});}
/** All the new triangles: rock, stones, ground, the bank's grass. */
export function layCove(out:Shell=newShell()):Shell{layRock(out,rockLoft(),rockPair);for(const c of CRAGS)crag(out,c);for(const [x,z,y,r,k,q] of HEADLAND_STONES)boulder(out,x,y,z,r,k,q);
 const s=ground(),n=out.pos.length/3;for(const k of ['pos','nor','col','mix','shore'] as const)for(const v of s[k])out[k].push(v);for(const i of s.index)out.index.push(n+i);return layBank(out);}
type T3=Pick<typeof THREE,'BufferGeometry'|'BufferAttribute'|'Vector3'|'Mesh'>;
/** Ground whose highest corner is under this casts no shadow: the low bank's own shadow lay on the sand by the rails as a strip of teeth. */
const CASTS=2.3;
/** The new ground as ONE mesh, named like the island's own pieces so that shadows and the look from above count it. */
export function coveMesh(T:T3,material:THREE.Material,s:Shell=stone(layCove())/* the rock's soft look, ../coveStone.ts */):THREE.Mesh{const ground=(i:number)=>s.mix[i*4+3]>0,high:number[]=[],low:number[]=[];for(let i=0;i<s.index.length;i+=3){const t=s.index.slice(i,i+3);(t.some(k=>!ground(k)||s.pos[k*3+1]>CASTS)?high:low).push(...t);}const g=new T.BufferGeometry(),f=(a:number[],n:number)=>new T.BufferAttribute(new Float32Array(a),n);
 g.setAttribute('position',f(s.pos,3));g.setAttribute('normal',f(s.nor,3));g.setAttribute('color',f(s.col,3));g.setAttribute('aMix',f(s.mix,4));g.setAttribute('aShore',f(s.shore,1));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(s.pos.length/3*2),2));g.setIndex([...high,...low]);g.computeBoundingSphere();g.computeBoundingBox();
 const m=new T.Mesh(g,material);m.name='island-chunk-cove';m.castShadow=m.receiveShadow=true;m.userData.shadowCount=high.length;m.onBeforeShadow=()=>{g.setDrawRange(0,high.length);};m.onAfterShadow=()=>{g.setDrawRange(0,Infinity);};m.matrixAutoUpdate=false;m.updateMatrix();return m;}
/** A thing that moves by itself (an umbrella's canopy: its pole is part of a piece) goes up whole, by the bank under its middle. Answer: metres. */
export function liftWhole(o:THREE.Mesh){o.updateWorldMatrix(true,false);if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const b=o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld),l=bank((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2);if(l<.01)return 0;o.position.y+=l;o.updateMatrix();o.updateMatrixWorld(true);return l;}
/** What a ready-made piece's meta (prebuiltMeta.ts ChunkMetaV1) says about its index: all of it moves when a cut adds triangles before it. */
export type Counts={pieces:{starts:number[]};shadowCount?:number;lampLod?:{farIdx:number;nearIdx:number};/** first, how many (-1 = to the end) */draw:[number,number];sphere:[number,number,number,number];box:[number,number,number,number,number,number]};
/** A ready-made piece of the island, laid over the bank, and its meta moved along: null = nothing in it lies there. */
export function liftChunk<M extends Counts>(T:Parameters<typeof liftGeometry>[0],g:THREE.BufferGeometry,matrix:THREE.Matrix4,meta:M,/** other ground than the cove's bank, and where it lies */up:(x:number,z:number)=>number=bank,B:{minX:number;maxX:number;minZ:number;maxZ:number}=COVE_BOX):{geometry:THREE.BufferGeometry;meta:M;added:number}|null{
 const b=g.boundingBox!.clone().applyMatrix4(matrix);if(b.max.x<B.minX||b.min.x>B.maxX||b.max.z<B.minZ||b.min.z>B.maxZ)return null;
 const L=meta.lampLod,D=meta.draw,marks=[...new Set([...meta.pieces.starts,meta.shadowCount??0,L?.farIdx??0,L?.nearIdx??0,D[0],D[0]+Math.max(0,D[1])])].sort((p,q)=>p-q),r=liftGeometry(T,g,matrix,up,{starts:marks});if(!r)return null;
 const to=new Map(marks.map((k,i)=>[k,r.starts![i]])),at=(k:number)=>to.get(k)!,q=r.geometry.boundingBox!,s=r.geometry.boundingSphere!;
 return {geometry:r.geometry,added:r.added,meta:{...meta,pieces:{...meta.pieces,starts:meta.pieces.starts.map(at)},...(meta.shadowCount===undefined?{}:{shadowCount:at(meta.shadowCount)}),...(L?{lampLod:{...L,farIdx:at(L.farIdx),nearIdx:at(L.nearIdx)}}:{}),
  draw:[at(D[0]),D[1]<0?-1:at(D[0]+D[1])-at(D[0])],box:[q.min.x,q.min.y,q.min.z,q.max.x,q.max.y,q.max.z],sphere:[s.center.x,s.center.y,s.center.z,s.radius]}};}
export {inLimit,COVE_LIMIT} from './bay';
export {patchShore} from './shorePatch';
import * as coveSea from './coveSea';
/** The cove's own water. `&cove_sea=0` = the new ground with the island's water, to compare. */
export const sea=typeof location!=='undefined'&&/[?&]cove_sea=0/.test(location.search)?null:coveSea;
export {skinMaterial} from './skinMaterial';
export {leapHeight} from './leap';
import {stone} from '../coveStone';
import {plantPalms as plant,type Kin,type Planted} from '../covePalms';
import {growCove} from '../covePlants';
export {brushed} from '../covePlants';
/** The palms that sweep to the sea (../covePalms.ts) and what grows round them (../covePlants.ts), at the end of the island's build. Their ground: all of it, bank and headland, is drawn a tenth of a metre under the height one walks at. */
export const plantPalms=(scene:THREE.Scene,town:Planted,near2:()=>number,kin?:Kin)=>plant(scene,town,drawn,near2,growCove,kin);
export const drawn=(x:number,z:number)=>coveGround(x,z)-.1;
/** Butterflies, bees and, at night, fireflies at the flowers (lib/town/insects, its own chunk, fetched a moment after the game has begun). */
export function insects(scene:THREE.Scene,renderer:THREE.WebGLRenderer,camera:THREE.Camera,lists:readonly (readonly {x:number;z:number;w:number;d:number}[])[],phone:boolean){let I:ReturnType<typeof import('../insects')['startInsects']>|null=null,wait=2.5,gone=false;
 return {update(f:Omit<import('../insects').InsectFrame,'camera'>){if(I)I.update({...f,camera});else if(wait>0&&(wait-=f.dt)<=0)void import('../insects').then(m=>{if(!gone)I=m.startInsects(scene,{lists,cell:phone?96:128,compile:o=>renderer.compileAsync(o,camera,scene)});}).catch(()=>{wait=20;});},dispose(){gone=true;I?.dispose();I=null;}};}

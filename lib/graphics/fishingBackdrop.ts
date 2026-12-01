import * as T from 'three';import {canvasThumbnail} from './canvasRelease';/* mem_canvas: a released canvas's 8x8 copy */import {memOn} from '../memSwitches';import {attributeScale} from './vertexPack';

/**
 * Fishing backdrop (Oct 15 2026, user: "the background while fishing is not rendering fully. we need it to render but, not detailed"
 * and "save on heat"). See lib/graphics/focusMode.ts for when it is used.
 *
 * The old focus mode hid static island chunks by distance, one material batch at a time. A 50 m chunk is split by material, so a
 * building's walls, roof, windows and the lamp beside it sit in different batches with different bounds: the cut kept some and hid
 * others, leaving half-built buildings, lone lamp posts and floating roofs and signs.
 *
 * The backdrop is a low-detail copy of every static chunk, built once (in slices, the first time a fishing shot needs it) from the
 * merged chunk buffers already in memory:
 * - one vertex colour per source piece (material colour × paint colour, or a texture's average colour), byte-packed normals,
 *   no UVs, no textures: one small shader with the Lambert sun + sky terms only (boxes shaded flat), no shadows cast or received;
 * - small props are dropped as a whole category (every lamp, pole, signal, flag, sign, bench, table, planter, fence, net, post, bike,
 *   crate, bollard, lifebuoy, and any untagged piece under SMALL_PIECE m: windows, sills, tiny props): nothing is half-drawn; trees,
 *   palms and goals stay, small rounded ones (palm trunk rings, canopy blobs) as their 12-triangle bounding box;
 * - cells past COARSE_FROM_M draw a coarse subset (pieces of COARSE_PIECE m or more + every tree, palm and goal): the skyline;
 * - one mesh per island region (main island, East Jetty, causeway + Coral Cay, Summit Isle) sharing ONE vertex buffer, so the
 *   whole skyline is at most four draws, each frustum-culled against the camera actually being rendered.
 * For a fishing session the cells near the angler keep their real chunks (full detail where you stand); every other cell is
 * drawn ONLY by the backdrop, so each piece of scenery is drawn exactly once: real or low detail, never both, never neither.
 */
export const SMALL_PIECE=2;
/** Cells farther than this from the angler draw only their coarse set: pieces of COARSE_PIECE m or more, plus every tree, palm and
 *  goal (whole, as boxes when small): the skyline, the shore's palms and the pitches stay; window frames and awnings go. */
export const COARSE_FROM_M=160,COARSE_PIECE=4;
const COARSE_KINDS:ReadonlySet<string>=new Set(['tree','palm','goal']);
/** Kept pieces under this size with more than 12 triangles (palm trunk rings, round canopies, rocks) become their bounding box. */
export const BOX_PIECE=2.5;
/** A box's 12 triangles over corners k = x + 2y + 4z (bit set = max side), wound outwards. */
const BOX_INDEX=[0,2,3,0,3,1, 4,5,7,4,7,6, 0,1,5,0,5,4, 2,6,7,2,7,3, 0,4,6,0,6,2, 1,3,7,1,7,5];
/** Prop kinds (lib/graphics/propReactions.ts) dropped from the backdrop as a whole category. */
export const DROPPED_KINDS:ReadonlySet<string>=new Set(['lamp','pole','signal','flag','sign','bench','table','planter','fence','net','post','bike','crate','bollard','lifebuoy']);
export type BackdropRegion='main'|'jetty'|'cay'|'isle';
export const BACKDROP_REGIONS:readonly BackdropRegion[]=['main','jetty','cay','isle'];
/** Same split as lib/town/world.ts (Coral Cay / Summit Isle region gates); cell = 50 m chunk coordinates. */
export function regionOfCell(cx:number,cz:number):BackdropRegion{
 if(cx>=8&&cz>=0)return 'isle';
 if(cx>=5&&cx<=7&&cz>=0&&cz<=2)return 'jetty';
 if(cx>=5)return 'cay';
 return 'main';
}
const CHUNK='island-chunk-';
export const isChunk=(o:T.Object3D):o is T.Mesh=>o instanceof T.Mesh&&o.name.startsWith(CHUNK);
export const chunkCellKey=(o:T.Object3D)=>{const [cx,cz]=o.name.slice(CHUNK.length).split(':');return cx+':'+cz;};
/** A piece: one source object of the static batching pass, inside a merged chunk buffer. */
type Piece={mesh:T.Mesh;v0:number;v1:number;i0:number;i1:number};
type Cell={key:string;region:BackdropRegion;box:T.Box3;start:number;count:number;cstart:number;ccount:number;on:boolean;coarse:boolean};
export type BackdropStats={built:boolean;sources:number;pieces:number;kept:number;boxed:number;coarseTriangles:number;drawnTriangles:number;workMs:number;dropped:number;droppedKinds:Record<string,number>;vertices:number;triangles:number;buildMs:number};

/** The average colour of a texture (linear), or null if it cannot be read. */
const averageCache=new WeakMap<T.Texture,T.Color|null>();
function textureAverage(texture:T.Texture):T.Color|null{
 if(averageCache.has(texture))return averageCache.get(texture)!;
 let out:T.Color|null=null;
 try{
  const image=(canvasThumbnail(texture)??texture.image) as (CanvasImageSource&{width?:number;height?:number;data?:ArrayLike<number>})|undefined;
  let r=0,g=0,b=0,n=0;
  if(image&&image.data&&typeof image.width==='number'&&typeof image.height==='number'&&image.data.length>=image.width*image.height*4){
   const d=image.data,step=Math.max(4,Math.floor(d.length/4/256)*4);for(let i=0;i+3<d.length;i+=step){if(d[i+3]<16)continue;r+=d[i];g+=d[i+1];b+=d[i+2];n++;}
  }else if(image&&typeof document!=='undefined'){
   const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d',{willReadFrequently:true});
   if(x){x.drawImage(image as CanvasImageSource,0,0,8,8);const d=x.getImageData(0,0,8,8).data;for(let i=0;i<d.length;i+=4){if(d[i+3]<16)continue;r+=d[i];g+=d[i+1];b+=d[i+2];n++;}}
  }
  if(n){out=new T.Color(r/n/255,g/n/255,b/n/255);if(texture.colorSpace===T.SRGBColorSpace)out.convertSRGBToLinear();}
 }catch{out=null;}
 averageCache.set(texture,out);return out;
}

/** The colour one source chunk contributes per vertex (before its own vertex colours), or null when it is not drawn at all. */
function baseColor(material:T.Material):T.Color|null{
 const m=material as T.MeshStandardMaterial;
 if(!m.visible||m.transparent&&m.opacity<.6)return null;
 const c=m.color?m.color.clone():new T.Color(1,1,1);
 if(m.map){const a=textureAverage(m.map);if(a)c.multiply(a);}
 return c;
}


/* Per-source feed (Nov 30 2026, PREBUILT-ISLAND-PLAN.md section 4): a streamed island hands each chunk over once and frees its CPU arrays
 * right after. `backdropSourceInfo` is the per-chunk metadata (computable at bake time in Node), `planFishingBackdrop` lays out every
 * source's slot from that metadata alone, `beginFishingBackdrop` allocates the five arrays once at their final size, `.addChunk` writes
 * one source into its slot (any order; bit-identical to the all-at-once build) and `.finish` returns the same object
 * `createFishingBackdrop` returns (already built). `createFishingBackdrop` is now a sliced wrapper over the same steps. */
/** What one selected source contributes (null = not selected: material hidden / see-through, or no usable position + index). */
export type BackdropSourceInfo={
 /** `userData.mergeIndex` for a chunk (the bake's chunk number); extras (umbrella canopies) 'extra:<n>' in scene order. */
 id:number|string;
 /** 50 m cell key 'cx:cz' (a chunk: from its name; an extra: from its world position). */
 cell:string;
 vertexCount:number;indexCount:number;coarseCount:number;
 /** Union of the bounds of every piece that passed the size test, [x0,y0,z0,x1,y1,z1]; null when none did. */
 box:number[]|null;
 /** Stats contributions: pieces seen, kept, kept as a box, dropped per kind ('small' = untagged under SMALL_PIECE), in first-seen order. */
 pieces:number;kept:number;boxed:number;dropped:Record<string,number>;
};
type Slot={vertex:number;index:number;coarse:number;info:BackdropSourceInfo};
type PlanCell={key:string;start:number;count:number;cstart:number;ccount:number;box:number[]|null};
export type FishingBackdropPlan={sources:number;vertices:number;indices:number;coarse:number;slots:Map<number|string,Slot>;
 /** Cells in first-seen source order (the order `select` writes each region's index in). */
 cells:PlanCell[];
 stats:{pieces:number;kept:number;boxed:number;dropped:number;droppedKinds:Record<string,number>}};
type Kept={v0:number;v1:number;i0:number;i1:number;twoSided:boolean;box:number[]|null;coarse:boolean};
type Analysis={info:BackdropSourceInfo;kept:Kept[]};

const selectedMaterial=(material:T.Material)=>{const m=material as T.MeshStandardMaterial;return !(!m.visible||m.transparent&&m.opacity<.6);};/* = baseColor() !== null */
export const backdropChunkId=(o:T.Object3D):number|string=>typeof o.userData.mergeIndex==='number'?o.userData.mergeIndex as number:o.name;
const extraCell=(m:T.Object3D)=>{const p=new T.Vector3().setFromMatrixPosition(m.matrixWorld);return Math.floor(p.x/50)+':'+Math.floor(p.z/50);};
/** Extras: loose static meshes outside the chunks (beach umbrella canopies), copied whole into their cell. */
export function backdropSources(scene:T.Scene){
 const chunks:T.Mesh[]=[],extras:T.Mesh[]=[];
 for(const o of scene.children)if(isChunk(o))chunks.push(o);
 for(const o of scene.children)if(o.type==='Group'&&!o.name)o.traverse(c=>{if(c instanceof T.Mesh&&c.userData.umbrellaAnimated&&!Array.isArray(c.material))extras.push(c);});
 return {chunks,extras};
}

/** Pass 1 for one source: which pieces stay (and which become a box). Reads positions + index (never colours / normals). */
function analyse(mesh:T.Mesh,id:number|string):Analysis|null{
 if(!selectedMaterial(mesh.material as T.Material))return null;
 const g=mesh.geometry;
 if(!mesh.name.startsWith(CHUNK)){
  const pos=g.getAttribute('position');if(!pos)return null;
  const b=new T.Box3().setFromBufferAttribute(pos as T.BufferAttribute).applyMatrix4(mesh.matrixWorld);
  const twoSided=(mesh.material as T.Material).side===T.DoubleSide,i1=g.index?g.index.count:pos.count,n=i1*(twoSided?2:1);
  return {info:{id,cell:extraCell(mesh),vertexCount:pos.count,indexCount:n,coarseCount:n,box:[b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z],pieces:1,kept:1,boxed:0,dropped:{}},
   kept:[{v0:0,v1:pos.count,i0:0,i1,twoSided,box:null,coarse:true}]};
 }
 const pos=g.getAttribute('position') as T.BufferAttribute|undefined,index=g.index;if(!pos||!index||pos.itemSize!==3||(pos as unknown as {isInterleavedBufferAttribute?:boolean}).isInterleavedBufferAttribute)return null;
 const pieces=mesh.userData.pieces as {starts:number[];kinds:string[]}|undefined;
 const starts=pieces?.starts??[0],kinds=pieces?.kinds??[''];
 // Double-sided sources (leaves, flags, thin panels) get their triangles twice, reversed, so the single-sided backdrop keeps them.
 const twoSided=(mesh.material as T.Material).side===T.DoubleSide;
 const info:BackdropSourceInfo={id,cell:chunkCellKey(mesh),vertexCount:0,indexCount:0,coarseCount:0,box:null,pieces:0,kept:0,boxed:0,dropped:{}};
 const kept:Kept[]=[];let bx0=Infinity,by0=Infinity,bz0=Infinity,bx1=-Infinity,by1=-Infinity,bz1=-Infinity;
 const pa=pos.array,idx=index.array;let tri=0;
 // Index runs per piece: the merged index is the pieces' indices concatenated in order.
 for(let p=0;p<starts.length;p++){
  const v0=starts[p],v1=p+1<starts.length?starts[p+1]:pos.count,i0=tri;
  while(tri<idx.length&&idx[tri]<v1&&idx[tri]>=v0)tri+=3;
  info.pieces++;
  const kind=kinds[p]??'';
  if(DROPPED_KINDS.has(kind)){info.dropped[kind]=(info.dropped[kind]??0)+1;continue;}
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let i=v0*3,e=v1*3;i<e;i+=3){const x=pa[i],y=pa[i+1],z=pa[i+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}
  const size=Math.max(x1-x0,y1-y0,z1-z0);
  if(!kind&&size<SMALL_PIECE){info.dropped.small=(info.dropped.small??0)+1;continue;}
  if(tri===i0)continue;
  if(x0<bx0)bx0=x0;if(y0<by0)by0=y0;if(z0<bz0)bz0=z0;if(x1>bx1)bx1=x1;if(y1>by1)by1=y1;if(z1>bz1)bz1=z1;
  // A small rounded piece (palm trunk ring, canopy blob, rock) is its bounding box: 12 triangles instead of 40–200.
  const asBox=size<BOX_PIECE&&(tri-i0)/3>12;if(asBox)info.boxed++;
  const k:Kept={v0,v1,i0,i1:tri,twoSided,box:asBox?[x0,y0,z0,x1,y1,z1]:null,coarse:size>=COARSE_PIECE||COARSE_KINDS.has(kind)};kept.push(k);info.kept++;
  const n=asBox?36:(tri-i0)*(twoSided?2:1);info.vertexCount+=asBox?8:v1-v0;info.indexCount+=n;if(k.coarse)info.coarseCount+=n;
 }
 if(bx0<=bx1)info.box=[bx0,by0,bz0,bx1,by1,bz1];
 return {info,kept};
}
/** The plan metadata of one source (chunk or extra), computed from its live geometry: run it at bake time for each chunk. */
export function backdropSourceInfo(mesh:T.Mesh,id:number|string=backdropChunkId(mesh)):BackdropSourceInfo|null{return analyse(mesh,id)?.info??null;}

/** Slots and cell ranges from metadata alone. `infos` in the source order of today's build: every island chunk in scene order
 *  (= mergeIndex order), then the extras; null for an unselected source (it still counts in `stats.sources`). */
export function planFishingBackdrop(infos:readonly (BackdropSourceInfo|null|undefined)[]):FishingBackdropPlan{
 const byCell=new Map<string,BackdropSourceInfo[]>();
 const stats={pieces:0,kept:0,boxed:0,dropped:0,droppedKinds:{} as Record<string,number>};
 for(const info of infos){if(!info)continue;const list=byCell.get(info.cell)??[];list.push(info);byCell.set(info.cell,list);
  stats.pieces+=info.pieces;stats.kept+=info.kept;stats.boxed+=info.boxed;
  for(const kind in info.dropped){stats.dropped+=info.dropped[kind];stats.droppedKinds[kind]=(stats.droppedKinds[kind]??0)+info.dropped[kind];}}
 const cells=new Map<string,PlanCell>();for(const key of byCell.keys())cells.set(key,{key,start:0,count:0,cstart:0,ccount:0,box:null});
 const slots=new Map<number|string,Slot>();let vo=0,io=0,co=0;
 for(const key of [...byCell.keys()].sort()){
  const cell=cells.get(key)!;cell.start=io;cell.cstart=co;
  for(const info of byCell.get(key)!){
   if(slots.has(info.id))throw new Error('fishing backdrop: source id '+info.id+' twice in the plan');
   slots.set(info.id,{vertex:vo,index:io,coarse:co,info});vo+=info.vertexCount;io+=info.indexCount;co+=info.coarseCount;
   if(info.box){const b=cell.box??=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];for(let k=0;k<3;k++){b[k]=Math.min(b[k],info.box[k]);b[k+3]=Math.max(b[k+3],info.box[k+3]);}}
  }
  cell.count=io-cell.start;cell.ccount=co-cell.cstart;
 }
 return {sources:infos.length,vertices:vo,indices:io,coarse:co,slots,cells:[...cells.values()],stats};
}

/** The backdrop object (material, lights, region meshes, select): empty until a builder installs its arrays. */
function backdropShell(scene:T.Scene){
 const stats:BackdropStats={built:false,sources:0,pieces:0,kept:0,boxed:0,coarseTriangles:0,drawnTriangles:0,workMs:0,dropped:0,droppedKinds:{},vertices:0,triangles:0,buildMs:0};
 // One cheap shader instead of the island's lit materials: the sun (no shadows) and the sky / ground / ambient fill, exactly the
 // Lambert terms three uses (so the backdrop meets the real near cells without a colour step), but none of the four pitch spot
 // lights every island material loops over per pixel, no shadow lookups, no maps. Smooth pieces (terrain, the summit's slopes,
 // round towers) keep their byte normals; boxes and double-sided pieces carry a zero normal and are shaded flat (screen
 // derivatives). Fog, tone mapping and the output colour space come from three's own chunks.
 const uniforms={uSunDir:{value:new T.Vector3(0,1,0)},uSun:{value:new T.Color(0,0,0)},uSky:{value:new T.Color(0,0,0)},uGround:{value:new T.Color(0,0,0)},uHemiDir:{value:new T.Vector3(0,1,0)},uAmbient:{value:new T.Color(0,0,0)}};
 const material=new T.ShaderMaterial({name:'fishing-backdrop',vertexColors:true,fog:true,uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{}]),
  vertexShader:`varying vec3 vColorB;varying vec3 vNormalB;varying vec3 vViewPosition;
#include <fog_pars_vertex>
void main(){vColorB=color;vNormalB=normal;vec4 mvPosition=modelViewMatrix*vec4(position,1.);vViewPosition=-mvPosition.xyz;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader:`#include <common>
uniform vec3 uSunDir;uniform vec3 uSun;uniform vec3 uSky;uniform vec3 uGround;uniform vec3 uHemiDir;uniform vec3 uAmbient;
varying vec3 vColorB;varying vec3 vNormalB;varying vec3 vViewPosition;
#include <fog_pars_fragment>
void main(){
 vec3 n=dot(vNormalB,vNormalB)<.25?(vec4(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),0.)*viewMatrix).xyz:normalize(vNormalB);
 vec3 irradiance=uSun*saturate(dot(n,uSunDir))+mix(uGround,uSky,.5*dot(n,uHemiDir)+.5)+uAmbient;
 gl_FragColor=vec4(vColorB*irradiance*RECIPROCAL_PI,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
#include <fog_fragment>
}`});
 Object.assign(material.uniforms,uniforms);
 /** Copy the scene's sun / hemisphere / ambient into the backdrop (once per focused frame: a few vector copies). */
 const lights={sun:null as T.DirectionalLight|null,hemi:[] as T.HemisphereLight[],ambient:[] as T.AmbientLight[],found:false};
 const tmp=new T.Vector3();
 function updateLights(){
  if(!lights.found){lights.found=true;scene.traverse(o=>{if(o instanceof T.DirectionalLight&&!lights.sun)lights.sun=o;else if(o instanceof T.HemisphereLight)lights.hemi.push(o);else if(o instanceof T.AmbientLight)lights.ambient.push(o);});}
  const sun=lights.sun;
  if(sun&&sun.visible){sun.updateWorldMatrix(true,false);sun.target.updateWorldMatrix(true,false);uniforms.uSunDir.value.setFromMatrixPosition(sun.matrixWorld).sub(tmp.setFromMatrixPosition(sun.target.matrixWorld)).normalize();uniforms.uSun.value.copy(sun.color).multiplyScalar(sun.intensity);}else uniforms.uSun.value.setRGB(0,0,0);
  uniforms.uSky.value.setRGB(0,0,0);uniforms.uGround.value.setRGB(0,0,0);uniforms.uAmbient.value.setRGB(0,0,0);
  for(const h of lights.hemi)if(h.visible){uniforms.uSky.value.r+=h.color.r*h.intensity;uniforms.uSky.value.g+=h.color.g*h.intensity;uniforms.uSky.value.b+=h.color.b*h.intensity;uniforms.uGround.value.r+=h.groundColor.r*h.intensity;uniforms.uGround.value.g+=h.groundColor.g*h.intensity;uniforms.uGround.value.b+=h.groundColor.b*h.intensity;h.updateWorldMatrix(true,false);uniforms.uHemiDir.value.setFromMatrixPosition(h.matrixWorld).normalize();}
  for(const a of lights.ambient)if(a.visible){uniforms.uAmbient.value.r+=a.color.r*a.intensity;uniforms.uAmbient.value.g+=a.color.g*a.intensity;uniforms.uAmbient.value.b+=a.color.b*a.intensity;}
 }
 const meshes=new Map<BackdropRegion,T.Mesh>();const cells=new Map<string,Cell>();
 let fullIndex:Uint32Array|null=null,coarseIndex:Uint32Array|null=null,selectedOnce=false;
 let builder:Generator<void,void,void>|null=null,makeBuilder:((budgetMs:number)=>Generator<void,void,void>)|null=null;
 /** Every cell the backdrop covers (each holds the low-detail copy of that 50 m chunk). */
 const covered=()=>[...cells.values()];
 /** Installs a finished build: cells, the shared vertex buffer, one mesh per region (its draw index made on the first select). */
 function install(plan:FishingBackdropPlan,positions:Float32Array,colors:Uint8Array,normals:Int8Array,all:Uint32Array,coarseAll:Uint32Array){
  for(const c of plan.cells){const box=new T.Box3();if(c.box){box.min.set(c.box[0],c.box[1],c.box[2]);box.max.set(c.box[3],c.box[4],c.box[5]);}
   const [cx,cz]=c.key.split(':').map(Number);cells.set(c.key,{key:c.key,region:regionOfCell(cx,cz),box,start:c.start,count:c.count,cstart:c.cstart,ccount:c.ccount,on:false,coarse:false});}
  fullIndex=all;coarseIndex=coarseAll;stats.coarseTriangles=plan.coarse/3;
  const position=new T.BufferAttribute(positions,3),color=new T.BufferAttribute(colors,3,true),normal=new T.BufferAttribute(normals,3,true);
  for(const region of BACKDROP_REGIONS){
   let count=0;for(const cell of cells.values())if(cell.region===region)count+=cell.count;if(!count)continue;
   const geometry=new T.BufferGeometry();geometry.setAttribute('position',position);geometry.setAttribute('normal',normal);geometry.setAttribute('color',color);
   // mem_backdrop (Nov 30 2026, audit/MEMLOAD-NOV30.md; `&mem_backdrop=0` = before): the region's draw index (as big as its share of
   // the full index) is made on the first select, i.e. the first fishing session, not on every phone ~8 s after load.
   const lazy=memOn('backdrop');
   const index=new T.BufferAttribute(new Uint32Array(lazy?0:count),1);index.setUsage(T.DynamicDrawUsage);geometry.setIndex(index);geometry.setDrawRange(0,0);geometry.userData.indexCount=count;
   geometry.boundingSphere=new T.Sphere();geometry.boundingBox=new T.Box3();
   const mesh=new T.Mesh(geometry,material);mesh.name='fishing-backdrop-'+region;mesh.castShadow=false;mesh.receiveShadow=false;
   mesh.matrixAutoUpdate=false;mesh.matrixWorldAutoUpdate=false;mesh.visible=false;mesh.userData.backdrop=true;mesh.raycast=()=>{};
   scene.add(mesh);mesh.updateMatrixWorld(true);meshes.set(region,mesh);
  }
  for(const cell of cells.values())cell.box.expandByScalar(1);
  stats.sources=plan.sources;stats.pieces=plan.stats.pieces;stats.kept=plan.stats.kept;stats.boxed=plan.stats.boxed;stats.dropped=plan.stats.dropped;stats.droppedKinds={...plan.stats.droppedKinds};
  stats.vertices=plan.vertices;stats.triangles=plan.indices/3;stats.built=true;
 }
 const backdrop={stats,material,meshes,updateLights,
  get ready(){return stats.built;},
  /** Advance the build by about `budgetMs` (call once per frame until `ready`); `budgetMs` Infinity builds at once. */
  step(budgetMs=4){if(stats.built)return true;if(!makeBuilder)return false;builder??=makeBuilder(budgetMs);if(budgetMs===Infinity){while(!builder.next().done){/* all at once */}}else builder.next();return stats.built;},
  cells:covered,
  /** Show every cell except `near` (whose real chunks stay drawn), and, with a frustum, only cells that can be in that view (the
   *  fishing camera holds still, so a session usually uploads its index once; a cell entering or leaving the view re-selects).
   *  Returns true when the drawn set changed. */
  select(near:ReadonlySet<string>,frustum?:T.Frustum,from?:{x:number;z:number}){
   if(!fullIndex||!coarseIndex)return false;
   let changed=false;
   for(const cell of cells.values()){
    const on=!!cell.count&&!near.has(cell.key)&&(!frustum||frustum.intersectsBox(cell.box));
    const b=cell.box,coarse=!!from&&Math.hypot(Math.max(b.min.x-from.x,0,from.x-b.max.x),Math.max(b.min.z-from.z,0,from.z-b.max.z))>COARSE_FROM_M;
    if(on!==cell.on||coarse!==cell.coarse){cell.on=on;cell.coarse=coarse;changed=true;}}
   if(!changed&&selectedOnce)return false;selectedOnce=true;stats.drawnTriangles=0;
   for(const [region,mesh] of meshes){
    const g=mesh.geometry;if(g.index!.array.length<(g.userData.indexCount as number)){const ix=new T.BufferAttribute(new Uint32Array(g.userData.indexCount as number),1);ix.setUsage(T.DynamicDrawUsage);g.setIndex(ix);}// mem_backdrop: made on the first session
    const index=g.index!,out=index.array as Uint32Array;let n=0;const box=g.boundingBox!.makeEmpty();
    for(const cell of cells.values()){if(cell.region!==region||!cell.on)continue;
     if(cell.coarse){out.set(coarseIndex.subarray(cell.cstart,cell.cstart+cell.ccount),n);n+=cell.ccount;}else{out.set(fullIndex.subarray(cell.start,cell.start+cell.count),n);n+=cell.count;}
     box.union(cell.box);}
    g.setDrawRange(0,n);index.needsUpdate=true;index.clearUpdateRanges();index.addUpdateRange(0,n);stats.drawnTriangles+=n/3;
    if(n)box.getBoundingSphere(g.boundingSphere!);else g.boundingSphere!.set(new T.Vector3(),0);
    mesh.userData.drawn=n>0;
   }
   return true;
  },
  dispose(){for(const mesh of meshes.values()){mesh.removeFromParent();mesh.geometry.dispose();}meshes.clear();material.dispose();cells.clear();fullIndex=null;builder=null;},
 };
 return {backdrop,install,setBuilder(f:(budgetMs:number)=>Generator<void,void,void>){makeBuilder=f;}};
}
type Shell=ReturnType<typeof backdropShell>;

/** Pass 2 writer: allocates once at the plan's sizes; `add` writes one source at its slot. */
function backdropWriter(shell:Shell,plan:FishingBackdropPlan){
 let positions:Float32Array|null=new Float32Array(plan.vertices*3),colors:Uint8Array|null=new Uint8Array(plan.vertices*3),normals:Int8Array|null=new Int8Array(plan.vertices*3),all:Uint32Array|null=new Uint32Array(plan.indices),coarseAll:Uint32Array|null=new Uint32Array(plan.coarse);
 const done=new Set<number|string>();const w=new T.Vector3();
 const byte=(v:number)=>v<=0?0:v>=1?255:Math.round(v*255);
 return {
  get pending(){return plan.slots.size-done.size;},
  add(mesh:T.Mesh,id:number|string,analysis?:Analysis|null):boolean{
   const slot=plan.slots.get(id);if(!slot)return false;
   if(!positions||!colors||!normals||!all||!coarseAll)throw new Error('fishing backdrop: already finished');
   if(done.has(id))throw new Error('fishing backdrop: source '+id+' added twice');
   const a=analysis===undefined?analyse(mesh,id):analysis;
   let color=baseColor(mesh.material as T.Material);
   if(!a||!color||a.info.cell!==slot.info.cell||a.info.vertexCount!==slot.info.vertexCount||a.info.indexCount!==slot.info.indexCount||a.info.coarseCount!==slot.info.coarseCount)throw new Error('fishing backdrop: source '+id+' does not match the plan');
   const g=mesh.geometry,extra=!mesh.name.startsWith(CHUNK);
   const ca=extra?undefined:g.getAttribute('color') as T.BufferAttribute|undefined;
   const vcAll=!extra&&(mesh.material as T.MeshStandardMaterial).vertexColors&&ca&&ca.itemSize===3?ca.array:null;
   // Packed chunk colours (vertexPack.ts `mem_pack`, Uint16 normalized): the raw values times attributeScale, folded into the base colour.
   if(vcAll&&ca){const s=attributeScale(ca);if(s!==1)color=color.clone().multiplyScalar(s);}
   let vo=slot.vertex,io=slot.index,co=slot.coarse;
   for(const {v0,v1,i0,i1,twoSided,box,coarse} of a.kept){
    const vc=vcAll,from=io;
    if(box){
     const r=vc?vc[v0*3]*color.r:color.r,gg=vc?vc[v0*3+1]*color.g:color.g,b=vc?vc[v0*3+2]*color.b:color.b;
     for(let k=0;k<8;k++){const o=(vo+k)*3;positions[o]=box[k&1?3:0];positions[o+1]=box[k&2?4:1];positions[o+2]=box[k&4?5:2];colors[o]=byte(r);colors[o+1]=byte(gg);colors[o+2]=byte(b);}
     for(const k of BOX_INDEX)all[io++]=vo+k;
     if(coarse){coarseAll.set(all.subarray(from,io),co);co+=io-from;}
     vo+=8;continue;
    }
    const pa=(g.getAttribute('position') as T.BufferAttribute).array,index=g.index,ia=index?index.array:null;
    const na0=g.getAttribute('normal') as T.BufferAttribute|undefined,na=!twoSided&&na0&&na0.itemSize===3&&!(na0 as unknown as {isInterleavedBufferAttribute?:boolean}).isInterleavedBufferAttribute&&!extra?na0.array:null;const nk=na0?127*attributeScale(na0):127;
    if(extra)mesh.updateWorldMatrix(true,false);
    for(let i=v0;i<v1;i++){
     const o=(vo+i-v0)*3;
     if(extra){w.set(pa[i*3],pa[i*3+1],pa[i*3+2]).applyMatrix4(mesh.matrixWorld);positions[o]=w.x;positions[o+1]=w.y;positions[o+2]=w.z;}
     else{positions[o]=pa[i*3];positions[o+1]=pa[i*3+1];positions[o+2]=pa[i*3+2];}
     if(vc){colors[o]=byte(vc[i*3]*color.r);colors[o+1]=byte(vc[i*3+1]*color.g);colors[o+2]=byte(vc[i*3+2]*color.b);}
     else{colors[o]=byte(color.r);colors[o+1]=byte(color.g);colors[o+2]=byte(color.b);}
     if(na){normals[o]=Math.round(na[i*3]*nk);normals[o+1]=Math.round(na[i*3+1]*nk);normals[o+2]=Math.round(na[i*3+2]*nk);}
    }
    const shift=vo-v0;
    if(ia)for(let i=i0;i<i1;i++)all[io++]=ia[i]+shift;else for(let i=i0;i<i1;i++)all[io++]=i+shift;
    if(twoSided)for(let i=i0;i+2<i1;i+=3){const a=ia?ia[i]:i,b=ia?ia[i+1]:i+1,c=ia?ia[i+2]:i+2;all[io++]=a+shift;all[io++]=c+shift;all[io++]=b+shift;}
    if(coarse){coarseAll.set(all.subarray(from,io),co);co+=io-from;}
    vo+=v1-v0;
   }
   if(vo-slot.vertex!==slot.info.vertexCount||io-slot.index!==slot.info.indexCount||co-slot.coarse!==slot.info.coarseCount)throw new Error('fishing backdrop: source '+id+' wrote a different size than planned');
   done.add(id);return true;
  },
  finish(){
   if(done.size!==plan.slots.size)throw new Error('fishing backdrop: '+(plan.slots.size-done.size)+' planned sources never added');
   if(!positions||!colors||!normals||!all||!coarseAll)throw new Error('fishing backdrop: already finished');
   shell.install(plan,positions,colors,normals,all,coarseAll);positions=colors=normals=all=coarseAll=null;
  },
 };
}

/** Incremental build from a plan: `addChunk` each planned source once (chunks and extras, any order; the caller may free a chunk's CPU
 *  arrays as soon as it returns), then `finish()` returns the built backdrop (the same object `createFishingBackdrop` returns, `ready`). */
export function beginFishingBackdrop(scene:T.Scene,plan:FishingBackdropPlan){
 const shell=backdropShell(scene),writer=backdropWriter(shell,plan),t0=performance.now();
 return {
  get pending(){return writer.pending;},
  /** Writes one source (an island chunk, or an extra with its plan id) into its slot; false when the plan does not draw it. */
  addChunk(mesh:T.Mesh,id:number|string=backdropChunkId(mesh)):boolean{const t=performance.now();const r=writer.add(mesh,id);shell.backdrop.stats.workMs+=performance.now()-t;return r;},
  finish():FishingBackdrop{writer.finish();const s=shell.backdrop.stats;s.workMs=Math.round(s.workMs);s.buildMs=Math.round(performance.now()-t0);return shell.backdrop;},
 };
}

/** The device-built path: builds from the chunks in memory a slice at a time (`step`), through the same plan + writer. */
export function createFishingBackdrop(scene:T.Scene,sources?:{chunks:T.Mesh[];extras:T.Mesh[]}){
 const shell=backdropShell(scene),stats=shell.backdrop.stats;
 /** Builds the backdrop a slice at a time: each `next()` does roughly `budgetMs` of work. Raw typed arrays throughout (the merged
  *  chunk buffers are plain, non-interleaved Float32 positions / colours), so the whole island is ~100 ms on a desktop. */
 shell.setBuilder(function* build(budgetMs:number):Generator<void,void,void>{
  const t0=performance.now();let sliceStart=t0;
  const tick=()=>{const now=performance.now();if(now-sliceStart<=budgetMs)return false;stats.workMs+=now-sliceStart;return true;};
  const src=sources??backdropSources(scene);
  // Pass 1: which pieces stay (and which become a box), per source; then the plan (slots, cells) from that metadata.
  const list:{mesh:T.Mesh;id:number|string;a:Analysis|null}[]=[];
  for(const mesh of src.chunks){list.push({mesh,id:backdropChunkId(mesh),a:analyse(mesh,backdropChunkId(mesh))});if(tick()){yield;sliceStart=performance.now();}}
  src.extras.forEach((mesh,k)=>list.push({mesh,id:'extra:'+k,a:analyse(mesh,'extra:'+k)}));
  const plan=planFishingBackdrop(list.map(s=>s.a?.info??null)),writer=backdropWriter(shell,plan);
  // Pass 2: copy positions + one colour per vertex into each source's slot (indices grouped by cell, so a session's index is a few range copies).
  for(const {mesh,id,a} of list){if(a)writer.add(mesh,id,a);if(tick()){yield;sliceStart=performance.now();}}
  writer.finish();
  stats.workMs=Math.round(stats.workMs+performance.now()-sliceStart);stats.buildMs=Math.round(performance.now()-t0);
 });
 return shell.backdrop;
}
export type FishingBackdrop=ReturnType<typeof backdropShell>['backdrop'];
/** One backdrop per scene (Nov 30 2026, mem_freeup): built before the island chunks' CPU copies are freed at their upload
 *  (lib/graphics/freeAtUpload.ts: the warm build or Town builds it first), then the same one is used by focus mode. */
const shared=new WeakMap<T.Scene,FishingBackdrop>();
export function sharedBackdrop(scene:T.Scene):FishingBackdrop{let b=shared.get(scene);if(!b){b=createFishingBackdrop(scene);shared.set(scene,b);}return b;}
/** True when nothing needs the chunks' CPU arrays for the backdrop any more: it is built, or it is a LAZY one (a streamed island:
 *  built from the packs at the first fishing session, lib/town/prebuiltIsland.ts), so the chunks may be freed. */
export function sharedBackdropReady(scene:T.Scene):boolean{const b=shared.get(scene);return !!b&&(b.ready||(b as {lazy?:boolean}).lazy===true);}
export function dropSharedBackdrop(scene:T.Scene){shared.delete(scene);}
/** A streamed island registers the backdrop it built per chunk (`beginFishingBackdrop(...).finish()`) as the scene's shared one. */
export function setSharedBackdrop(scene:T.Scene,backdrop:FishingBackdrop){shared.set(scene,backdrop);}

/** Texture averages computed now (while the textures' pixels are surely there), so a backdrop built later colours its pieces the same. */
export function primeBackdropColors(materials:Iterable<T.Material>){for(const m of materials){const map=(m as T.MeshStandardMaterial).map;if(map)textureAverage(map);}}

/**
 * LAZY backdrop (prebuilt-2, Nov 30 2026; FRAME0-SPIKE-NOV30.md: the four backdrop meshes held ~180 MB of CPU arrays all session on a
 * streamed island, WebContent 1541 -> 2294 MB at warm:backdrop on the Mac). Nothing is built or held at load: the first `step()` (a
 * fishing session's first focused frame, focusMode.ts) starts `feed`, which hands every planned source to `add` (the streamed island
 * re-reads its packs, from the HTTP cache / Cache Storage, a pack at a time); until it is done the focused frame draws the real island
 * as before. `release()` (the session ends) disposes the built meshes and arrays; the next session builds again. A failed feed
 * leaves the real island drawn (as `?fishfocus=hold`) for the rest of the page.
 * Same members as a built backdrop (focusMode reads ready / step / cells / select / updateLights / meshes / stats / dispose).
 */
export type BackdropFeed=(add:(mesh:T.Mesh,id:number|string)=>void,signal:AbortSignal)=>Promise<void>;
export function createLazyBackdrop(scene:T.Scene,makePlan:()=>FishingBackdropPlan,feed:BackdropFeed,hooks:{onBuilt?:(ms:number,stats:BackdropStats)=>void;onFail?:(e:unknown)=>void}={}){
 let inner:FishingBackdrop|null=null,ac:AbortController|null=null,failed=false,builds=0;
 const idle:BackdropStats={built:false,sources:0,pieces:0,kept:0,boxed:0,coarseTriangles:0,drawnTriangles:0,workMs:0,dropped:0,droppedKinds:{},vertices:0,triangles:0,buildMs:0};
 const none=new Map<BackdropRegion,T.Mesh>();
 function start(){
  const me=new AbortController();ac=me;builds++;const t0=performance.now();
  let fp:ReturnType<typeof beginFishingBackdrop>|null=null;
  void (async()=>{
   try{fp=beginFishingBackdrop(scene,makePlan());const f=fp;await feed((mesh,id)=>{f.addChunk(mesh,id);},me.signal);
    if(me.signal.aborted)return;const b=f.finish();fp=null;
    if(ac!==me){b.dispose();return;}
    inner=b;try{hooks.onBuilt?.(Math.round(performance.now()-t0),b.stats);}catch{}}
   catch(e){if(me.signal.aborted)return;failed=true;try{hooks.onFail?.(e);}catch{}}
   finally{if(ac===me&&!inner)ac=null;if(fp)fp=null;}
  })();
 }
 const lazy={lazy:true as const,
  get stats(){return inner?.stats??idle;},
  get material(){return inner?.material??null;},
  get meshes(){return inner?.meshes??none;},
  get ready(){return !!inner;},
  /** Starts the build (once per session); true when built. `budgetMs` is ignored: the feed slices itself (a pack per task). */
  step(_budgetMs?:number){if(inner)return true;if(!ac&&!failed)start();return false;},
  cells(){return inner?inner.cells():[];},
  select(near:ReadonlySet<string>,frustum?:T.Frustum,from?:{x:number;z:number}){return inner?inner.select(near,frustum,from):false;},
  updateLights(){inner?.updateLights();},
  /** The session ended: stop a build in progress, dispose a built one (meshes, GPU buffers, CPU arrays). */
  release(){ac?.abort();ac=null;if(inner){inner.dispose();inner=null;}},
  get builds(){return builds;},
  get failed(){return failed;},
  dispose(){lazy.release();},
 };
 return lazy;
}
/** Is this backdrop a lazy one (`createLazyBackdrop`)? */
export const isLazyBackdrop=(b:unknown):b is ReturnType<typeof createLazyBackdrop>=>!!b&&(b as {lazy?:boolean}).lazy===true;

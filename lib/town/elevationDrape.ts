// Island elevation system, the drawn side (heights: elevation.ts). Build-time only: no per-frame work, no new material, texture
// or draw. A region's terrain mesh replaces its flat ground mesh in the same batch (buildStarTerrain), and after its builder
// has run, drapePieces() lays the flat layers it placed (paths, paving, kerbs, soil rows, road ribbons, fence rails) over the
// same height function (never below the drawn terrain), so no two ground layers ever cross.
import * as T from 'three';
import {regionLift as groundLift,elevBuild,SEAT,type Pt} from './elevation';
import {createDrawnGround} from './drawnGround';
import {LEG_SINK} from './grounding';

export const TERRAIN_RINGS=36;
/** Terrain for a star-shaped outline (every point visible from `centre`), rings from the outline in to the centre. The outer
 *  ring is the outline itself at the datum, so it meets the beach ring edge to edge. Geometry is relative to `centre`; y is the
 *  ground height (place the mesh at the old flat ground's y). Cells ≈ outline spacing x (radius / rings). */
export function buildStarTerrain(outline:readonly Pt[],centre:Pt,ground:(x:number,z:number)=>number,rings=TERRAIN_RINGS){
 const C=centre,n=outline.length,pos:number[]=[],idx:number[]=[];
 for(let j=0;j<rings;j++){const f=1-j/rings;for(let i=0;i<n;i++){const p=outline[i],x=C.x+(p.x-C.x)*f,z=C.z+(p.z-C.z)*f;pos.push(x-C.x,j?ground(x,z):0,z-C.z);}}
 pos.push(0,ground(C.x,C.z),0);const mid=rings*n;
 for(let j=0;j<rings-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;idx.push(a,c,b,b,c,d);}
 for(let i=0;i<n;i++)idx.push((rings-1)*n+i,mid,(rings-1)*n+(i+1)%n);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 if(g.getAttribute('normal').getY(mid)<0){for(let i=0;i<idx.length;i+=3){const t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t;}g.setIndex(idx);g.computeVertexNormals();}
 return g;
}

/** Draped layers ride this far above the ground (on top of their own built height). */
export const DRAPE_UP=.02;
type Piece={mesh:T.Mesh;lift:number;anchored:boolean};
/** Lay the flat pieces recorded in elevBuild.pieces over the raised ground. A piece is "flat" when it is thin (≤ 0.3 m), long
 *  (≥ 2.5 m), has no tilt and was not built inside anchored(); where its ground varies by less than 1.5 cm it stays as placed (a
 *  rigid lift). Boxes are re-cut into ≤ 1.25 m cells first (2 m along a rail or kerb) (a ground sheet ≤ 5 cm thick keeps only its top face), and each vertex
 *  takes the HIGHER of the height function and the drawn terrain under it (`terrains`: mesh names; a terrain is a coarser
 *  triangulation of the function, so at the foot of a slope it stands a few cm above it): no ground layer ever dips under the grass.
 *  `skip`: meshes that carry their own heights. Returns the triangles added by the re-cuts (for the heat notes). */
/** Which pieces drapePieces lays along the slope: at most 30 cm high, 2.5 m long, not turned over, not anchored, on ground that differs by 1.5 cm
 *  or more. Decided ONCE and BEFORE any foot rule (world.ts 'elev-drape'): a foot carried down made trail steps taller than 30 cm, so they lay level
 *  across their slope (Coral Cay, Dec 22 2026). `userData.noDrape`: a house floor on its own foot stays level. */
export function slopeSheets(skip:string[],terrains:string[]=[]){
 const size=new T.Vector3(),pieces=elevBuild.pieces as Piece[],set=new Set<T.Mesh>();
 const drawn=pieces.filter(p=>terrains.includes(p.mesh.name)).map(p=>({y:p.mesh.position.y,ground:createDrawnGround(()=>[p.mesh])}));
 const top=(x:number,z:number)=>{let h=groundLift(x,z);for(const d of drawn){const y=d.ground.height(x,z)-d.y;if(y>h)h=y;}return h;};
 for(const piece of pieces){
  const m=piece.mesh;if(piece.anchored||m.userData.noDrape||terrains.includes(m.name)||skip.includes(m.name)||Math.abs(m.rotation.x)>1e-4||Math.abs(m.rotation.z)>1e-4)continue;
  const g=m.geometry;if(!g.boundingBox)g.computeBoundingBox();g.boundingBox!.getSize(size);if(size.y>.3||Math.max(size.x,size.z)<((m.userData.drapeFrom as number|undefined)??2.5)/* opt-in for shorter ones: the steps of a narrow path stood level across a bank, one end in the air, the other buried */)continue;
  m.updateMatrix();const e=m.matrix.elements,at=(x:number,z:number)=>top(e[0]*x+e[8]*z+e[12],e[2]*x+e[10]*z+e[14]);
  const b=g.boundingBox!;let lo=Infinity,hi=-Infinity;const nx=Math.max(1,Math.ceil(size.x/2)),nz=Math.max(1,Math.ceil(size.z/2));
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){const h=at(b.min.x+size.x*i/nx,b.min.z+size.z*j/nz);if(h<lo)lo=h;if(h>hi)hi=h;}
  if(hi-lo>=.015)set.add(m);}
 return {set,top};}
export function drapePieces(skip:string[],terrains:string[]=[],sheets=slopeSheets(skip,terrains)){
 let added=0,draped=0;const v=new T.Vector3(),size=new T.Vector3(),pieces=elevBuild.pieces as Piece[];
 const laid:{mesh:T.Mesh;top0:number;box:T.Box3}[]=[],done=new Set<T.Mesh>(),thin:Piece[]=[];
 const top=sheets.top;
 for(const piece of pieces){
  const m=piece.mesh;if(piece.anchored||terrains.includes(m.name)||skip.includes(m.name)||Math.abs(m.rotation.x)>1e-4||Math.abs(m.rotation.z)>1e-4)continue;
  let g=m.geometry;if(!g.boundingBox)g.computeBoundingBox();g.boundingBox!.getSize(size);
  if(size.y<=.05)thin.push(piece);// paint candidates (below): the pass only looks at these
  if(!sheets.set.has(m))continue;
  m.updateMatrix();const e=m.matrix.elements,b=g.boundingBox!,at=(x:number,z:number)=>top(e[0]*x+e[8]*z+e[12],e[2]*x+e[10]*z+e[14]);
  done.add(m);const top0=m.position.y-piece.lift+b.max.y;/* the piece's flat top as designed (before the lift and the drape) */
  if(g instanceof T.BoxGeometry){const p=g.parameters,before=g.index!.count/3,cell=(m.userData.drapeCell as number|undefined)??(Math.min(p.width,p.depth)<1?2:1.25)/* a rail or kerb: 2 m; a ground sheet: 1.25 m */,sx=Math.max(1,Math.ceil(p.width/cell)),sz=Math.max(1,Math.ceil(p.depth/cell));g.dispose();
   g=m.geometry=p.height<=.05?new T.PlaneGeometry(p.width,p.depth,sx,sz).rotateX(-Math.PI/2).translate(0,p.height/2,0):new T.BoxGeometry(p.width,p.height,p.depth,sx,1,sz);added+=g.index!.count/3-before;}
  const pos=g.getAttribute('position') as T.BufferAttribute;
  for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);pos.setY(i,v.y+at(v.x,v.z)-piece.lift+DRAPE_UP);}
  pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();draped++;m.updateMatrixWorld(true);laid.push({mesh:m,top0,box:new T.Box3().copy(g.boundingBox!).applyMatrix4(m.matrixWorld)});
  // Opt-in (`userData.drapeLean`, the west plaza's sheet): upward normals lean that much further than the ground, so a gentle paved grade takes light and shade like the lawn beside it (westTerrain.ts LAWN_TILT). Normals only.
  {const k=m.userData.drapeLean as number|undefined;if(k){const n=g.getAttribute('normal') as T.BufferAttribute;for(let i=0;i<n.count;i++){const y=n.getY(i);if(y<.5)continue;const x=n.getX(i)*k,z=n.getZ(i)*k,l=Math.hypot(x,y,z);n.setXYZ(i,x/l,y/l,z/l);}n.needsUpdate=true;}}
 }
 // Paint on a draped layer (Nov 26 2026, ship triage: with the layers on, the Coral Cay boulevard's centre dashes were buried up to
 // 12 cm / floated up to 10 cm, and the roundabout's zebra and give-way stripes sat under the asphalt, because a marking is too short
 // to drape and took one rigid lift at its own centre while the road under it followed the slope and rode DRAPE_UP higher). Every thin
 // piece (<= 5 cm: road paint, a mat) that was not draped itself and lies on a draped layer keeps its DESIGNED clearance over that
 // layer at each of its corners: corner height = its flat height + (the draped surface under the corner - that surface's flat top).
 // Pre-push (Nov 26 2026): no raycasts. Every draped layer was laid as (its flat top) + top(x, z) + DRAPE_UP, so the surface under a
 // corner is read straight off the same height function: one top() call per distinct corner (~260 for the 64 markings) instead of a
 // ray against the draped meshes (docs/performance-guide.md: the pass went from ~16 ms to the number there). A corner past the layer's
 // edge (a ring's lane line is centred on the island, not on the asphalt) reads the same function, so it needs no fallback.
 // Only the thin pieces the first loop met (2.7k of ~21k), and of those only the ones whose reach (position +- the bounding box's
 // largest extent, any yaw) meets the draped layers' joint box are looked at closely.
 let marks=0,marked=0;const paint0=performance.now();if(laid.length){const w=new T.Vector3(),markBox=new T.Box3(),all=new T.Box3();for(const l of laid)all.union(l.box);
  for(const piece of thin){const m=piece.mesh;if(done.has(m))continue;
   const g0=m.geometry,bb=g0.boundingBox!,r=Math.hypot(Math.max(-bb.min.x,bb.max.x),Math.max(-bb.min.z,bb.max.z))*Math.max(m.scale.x,m.scale.z);
   if(m.position.x+r<all.min.x||m.position.x-r>all.max.x||m.position.z+r<all.min.z||m.position.z-r>all.max.z)continue;/* pieces are recorded only when put straight into the town group (at the origin): position is world */
   m.updateMatrixWorld(true);const mb=markBox.copy(g0.boundingBox!).applyMatrix4(m.matrixWorld),base=mb.min.y-piece.lift;
   if(!laid.some(l=>l.mesh!==m&&mb.max.x>=l.box.min.x&&mb.min.x<=l.box.max.x&&mb.max.z>=l.box.min.z&&mb.min.z<=l.box.max.z&&base>=l.top0-.005&&base-l.top0<.06))continue;
   const p0=g0.getAttribute('position') as T.BufferAttribute,seen=new Map<string,number>(),lift:number[]=[];
   for(let i=0;i<p0.count;i++){w.fromBufferAttribute(p0,i).applyMatrix4(m.matrixWorld);const key=w.x.toFixed(3)+','+w.z.toFixed(3);let h=seen.get(key);if(h===undefined){h=top(w.x,w.z)+DRAPE_UP;seen.set(key,h);marked++;}lift.push(h);}
   const g=m.geometry=g0.clone(),pos=g.getAttribute('position') as T.BufferAttribute;
   for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+lift[i]-piece.lift);
   pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();marks++;}}
 return {added,draped,marks,paintCorners:marked,paintMs:+(performance.now()-paint0).toFixed(2)};
}

/** Carry a rigid prop's foot down to the ground (pre-push fix, Nov 26 2026): every vertex within 1 cm of the mesh's lowest point that
 *  stands above `ground(x, z) - sink` moves straight down to it, so the base meets a sloped ground along its whole edge (a plinth set
 *  into the slope) and the prop above stays level. The mesh must not be tilted. Edits the geometry in place (clone it first if it is
 *  shared). Returns the largest drop (m). */
export function footToGround(m:T.Mesh,ground:(x:number,z:number)=>number,sink=.01){
 m.updateMatrixWorld(true);const g=m.geometry,pos=g.getAttribute('position') as T.BufferAttribute,mw=m.matrixWorld,inv=new T.Matrix4().copy(mw).invert(),v=new T.Vector3();
 let min=Infinity,drop=0;for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(mw);if(v.y<min)min=v.y;}
 for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(mw);if(v.y>min+.01)continue;const t=ground(v.x,v.z)-sink;if(v.y<=t+1e-4)continue;
  drop=Math.max(drop,v.y-t);v.y=t;v.applyMatrix4(inv);pos.setXYZ(i,v.x,v.y,v.z);}
 if(drop){pos.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();}return drop;
}
/** Kinds that grow out of the ground: a trunk may stand into a bank, only a float is filled. */
const ORGANIC=new Set(['tree','palm','bush','flower','grass','reed','rock']);
/** Every rigid prop (world.ts `prop`: one anchored / rigid group, tagged) on a grade (pre-push fix, Nov 26 2026): the pieces whose
 *  designed foot is at the datum (-2..+6 cm) are its feet. A compact prop (feet within 2.5 m: a machine, bench, planter, table, crate,
 *  stall, bin) is raised until no foot is buried more than 1 cm (upright, the whole prop together, so its tap / kick bounds, read from
 *  its meshes afterwards, follow); then every foot is carried down to the ground (footToGround), so none floats. A wide one (a district
 *  sign's two posts, a court net) and anything organic keeps its height: its posts are planted, only a float is filled. Level ground
 *  (feet within 2 cm of their design): untouched. A compact UNTAGGED anchored group (furniture built without `prop`) only has its float
 *  filled; buildings are never touched. */
export function seatProps(){
 const groups=new Map<number,Piece[]>(),v=new T.Vector3();
 for(const p of elevBuild.pieces as (Piece&{group?:number})[])if(p.group&&p.anchored){let l=groups.get(p.group);if(!l)groups.set(p.group,l=[]);l.push(p);}
 let seated=0,raised=0,maxRaise=0,feet=0,maxDrop=0;
 for(const list of groups.values()){
  const kind=(list.find(p=>p.mesh.userData.propTag)?.mesh.userData.propTag as {kind:string}|undefined)?.kind??'',foot:Piece[]=[];let bur=-Infinity,gap=-Infinity,x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  for(const p of list){const m=p.mesh;if(Math.abs(m.rotation.x)>1e-4||Math.abs(m.rotation.z)>1e-4)continue;m.updateMatrixWorld(true);const pos=m.geometry.getAttribute('position') as T.BufferAttribute;if(!pos)continue;
   let min=Infinity;for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);if(v.y<min)min=v.y;}
   const design=min-p.lift;if(design<-.02||design>.06)continue;
   // A flat foot (a box, a post, a cabinet's base: its lowest vertices span at least half its width both ways) is carried down; a round
   // one (a wheel, a ball of leaves) only counts for the seat: pulling its lowest point down would drag it into a spike.
   let fx0=Infinity,fx1=-Infinity,fz0=Infinity,fz1=-Infinity,ax0=Infinity,ax1=-Infinity,az0=Infinity,az1=-Infinity;
   for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);ax0=Math.min(ax0,v.x);ax1=Math.max(ax1,v.x);az0=Math.min(az0,v.z);az1=Math.max(az1,v.z);if(v.y>min+.01)continue;
    const d=groundLift(v.x,v.z)-p.lift;if(d>bur)bur=d;if(-d>gap)gap=-d;fx0=Math.min(fx0,v.x);fx1=Math.max(fx1,v.x);fz0=Math.min(fz0,v.z);fz1=Math.max(fz1,v.z);
    if(v.x<x0)x0=v.x;if(v.x>x1)x1=v.x;if(v.z<z0)z0=v.z;if(v.z>z1)z1=v.z;}
   if(fx1-fx0>=.5*(ax1-ax0)&&fz1-fz0>=.5*(az1-az0)){foot.push(p);m.userData.footDesign=design;m.userData.footSize=Math.max(ax1-ax0,az1-az0);}}
  if(bur<=SEAT.level&&gap<=SEAT.level)continue;
  const compact=Math.max(x1-x0,z1-z0)<=2.5;// untagged (built without `prop`): only small feet are filled (a café planter or table in a terrace built as one), never a wall
  if(!kind&&!compact)for(let k=foot.length-1;k>=0;k--)if((foot[k].mesh.userData.footSize as number)>2.5)foot.splice(k,1);
  const r=kind&&!ORGANIC.has(kind)&&compact&&bur>SEAT.sink?bur-SEAT.sink:0;
  if(r){for(const p of list){p.mesh.position.y+=r;p.lift+=r;p.mesh.updateMatrixWorld(true);}raised++;if(r>maxRaise)maxRaise=r;}
  seated++;for(const p of foot){p.mesh.geometry=p.mesh.geometry.clone();const d=footToGround(p.mesh,groundLift,SEAT.sink);if(d){feet++;if(d>maxDrop)maxDrop=d;}}
 }
 return {groups:seated,raised,maxRaise:+maxRaise.toFixed(3),feet,maxDrop:+maxDrop.toFixed(3)};
}

/** FIX-1221 item 2 (owner Dec 21: "objects on slanted surfaces are floating ... not laying properly with the slope"): a prop's float =
 *  its flat base (the group's lowest point) over the LOWEST ground under its base footprint (3 x 3 samples over the base's box: the
 *  vertices within BASE_BAND of the lowest one). > SLOPE_SEAT.min = a visible gap on the downhill side. */
export const SLOPE_SEAT={/** ON since the island bake of Dec 22 2026 (CONTACT-1) */on:true,min:.05,band:.08,/** a sunk whole prop never goes deeper than this share of its height */maxShare:.45} as const as {on:boolean;min:number;band:number;maxShare:number};
export function groupFloat(list:Piece[]){const v=new T.Vector3();let min=Infinity,top=-Infinity,x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
 for(const p of list){p.mesh.updateMatrixWorld(true);const pos=p.mesh.geometry.getAttribute('position') as T.BufferAttribute|undefined;if(!pos)continue;for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(p.mesh.matrixWorld);if(v.y<min)min=v.y;if(v.y>top)top=v.y;}}
 if(!isFinite(min))return null;
 for(const p of list){const pos=p.mesh.geometry.getAttribute('position') as T.BufferAttribute|undefined;if(!pos)continue;for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(p.mesh.matrixWorld);if(v.y>min+SLOPE_SEAT.band)continue;if(v.x<x0)x0=v.x;if(v.x>x1)x1=v.x;if(v.z<z0)z0=v.z;if(v.z>z1)z1=v.z;}}
 let g=Infinity,gMax=-Infinity;for(let i=0;i<3;i++)for(let k=0;k<3;k++){const h=groundLift(x0+(x1-x0)*i/2,z0+(z1-z0)*k/2);if(h<g)g=h;if(h>gMax)gMax=h;}
 /* onSlope: the base touches the ground at its high side (min <= the highest ground + band) and the ground falls under it: a float made by
    the slope. A base wholly over the ground (a deck, a roof terrace, a pier, a bridge: fall 0) is standing on something else: never moved. */
 return {float:min-g,min,top,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,x0,x1,z0,z1,fall:gMax-g,onSlope:gMax-g>SLOPE_SEAT.min&&min<=gMax+SLOPE_SEAT.band};}
/** FIX-1221 item 2: every rigid / anchored group whose base floats over a slope sits on the ground. Upright and compact (base <= 2.5 m)
 *  or organic (rocks, bushes) = the whole group sinks to the base's lowest ground (it stays upright; capped at maxShare of its height,
 *  the rest by its feet); a wide one (a 12 m bed, a fence run) = its lowest pieces' bottom vertices are carried down to the ground under
 *  each (footToGround: the rim / plinth grows into the slope). Runs after seatProps (world.ts), only with SLOPE_SEAT.on. Only what was DESIGNED
 *  to stand on the ground (its foot -2..+6 cm over its datum, as in seatProps) and stands on no floor (`onFloor`): the first run of this rule
 *  (Dec 22 2026) pulled café plants, court boards and posts off roofs and the hill. */
/** The box of a mesh before the foot rules below touched it. The placement rules that run later judge a piece by its size ("flat things stay beside
 *  the track", "half a metre wide = a landing": world.ts staticRegion): they ask for the box it was DESIGNED with, where it is now, so a longer foot
 *  cannot change what they do with it. `placed`: with what went down whole taken into account (landing heights follow the real top). */
const seated=new WeakMap<T.Object3D,{box:T.Box3;shape:T.Box3;x:number;y:number;z:number;whole:number;foot:number}>(),shiftBy=new T.Vector3();
const noteSeat=(m:T.Mesh,whole=0)=>{let s=seated.get(m);if(!s){const box=new T.Box3().setFromObject(m),e=m.matrixWorld.elements;seated.set(m,s={box,shape:m.geometry.boundingBox!.clone(),x:e[12],y:e[13],z:e[14],whole:0,foot:0});}s.whole+=whole;return s;};
export function designedBox(m:T.Object3D,b:T.Box3,placed=false){const s=seated.get(m);if(s){const e=m.matrixWorld.elements;b.copy(s.box).translate(shiftBy.set(e[12]-s.x,e[13]-s.y+(placed?0:s.whole),e[14]-s.z));}return b;}
/** The same for a rule that reads the geometry itself: its own box before the foot rules, or none when they left it alone. */
export const designedShape=(m:T.Object3D)=>seated.get(m)?.shape;
/** How much longer the foot rules made it (metres). */
export const footAdded=(m:T.Object3D)=>seated.get(m)?.foot??0;
/** A copy that keeps its type name: clone() turns a custom one ("BroadleafIcosahedronClumps") into "BufferGeometry", and later rules tell crowns by it (canopySurfaces.ts). */
export const cloneShape=(g:T.BufferGeometry)=>{const c=g.clone();(c as {type:string}).type=g.type;return c;};
export function slopeSeat(onFloor:OnFloor=()=>false){const groups=new Map<number,Piece[]>();
 for(const p of elevBuild.pieces as (Piece&{group?:number})[])if(p.group&&p.anchored){let l=groups.get(p.group);if(!l)groups.set(p.group,l=[]);l.push(p);}
 let sunk=0,feet=0,left=0;
 for(const list of groups.values()){const f=groupFloat(list);if(!f||!f.onSlope||f.float<=SLOPE_SEAT.min)continue;const design=f.min-list[0].lift;if(design<-.02||design>.06)continue;
  let floor=false;for(let i=0;i<9&&!floor;i++)floor=onFloor(f.x0+f.w*(i%3)/2,f.z0+f.d*(i/3|0)/2,f.min);if(floor)continue;
  const wide=Math.max(f.w,f.d)>2.5,cap=(f.top-f.min)*SLOPE_SEAT.maxShare,s=wide?0:Math.min(f.float,cap);
  if(s>0){for(const p of list){noteSeat(p.mesh,s);p.mesh.position.y-=s;p.lift-=s;p.mesh.updateMatrixWorld(true);}sunk++;}
  if(f.float-s>SLOPE_SEAT.min){let n=0;for(const p of list){const pos=p.mesh.geometry.getAttribute('position') as T.BufferAttribute|undefined;if(!pos)continue;const v=new T.Vector3();let m=Infinity;for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(p.mesh.matrixWorld);if(v.y<m)m=v.y;}
    if(m>f.min-s+SLOPE_SEAT.band+.3)continue;const note=noteSeat(p.mesh);p.mesh.geometry=cloneShape(p.mesh.geometry);if(footToGround(p.mesh,groundLift,SEAT.sink)){n++;const q=p.mesh.geometry.getAttribute('position');let low=m;for(let i=0;i<q.count;i++)low=Math.min(low,v.fromBufferAttribute(q,i).applyMatrix4(p.mesh.matrixWorld).y);note.foot+=m-low;}}if(n)feet++;else left++;}}
 return {sunk,feet,left};}

/** CONTACT-1 (Dec 22 2026; owner: "things were floating ... throughout the island"). Props, posts, trunks and walls end at the walk height, and
 *  the ground there is drawn lower (lawn 11 cm, sand 10.5, a path 4: groundDrop.ts): 2,800 pieces hung more than 6 cm in the air. The foot of
 *  every piece that touches the walk height goes down to the ground as it is drawn, each of its lowest points to the ground under itself (so
 *  the far legs of a level bench on a slope reach it too). A flat foot (lowest points with some width both ways: a box, a post, a trunk, four
 *  legs) grows longer: tops, seats, colliders and whatever rests on it keep their place. A small round one (a rock, a ball, a wheel) goes down
 *  whole, if nothing else of its group stands on a flat foot. Not the railway's and the shuttle's own structures. Baked with the island (a page
 *  that builds the island itself takes it in slices: `due`); runs after seatProps / slopeSeat. */
/** Does a thing whose foot is at (x, y, z) stand on a floor, a deck, a roof, a court or a stair there (world.ts: the walk surfaces and roofs)? */
export type OnFloor=(x:number,z:number,y:number)=>boolean;
export const DRAWN_SEAT={on:true,over:.045,whole:.02,min:.012,band:.03,sink:.01,thin:.06,round:1.6,flat:.012,most:.8} as const;
/** Is there a drawn plate, bed or board under a foot at (x, y, z), higher than the ground the rules know there (`drawn`)? The build knows the
 *  biggest plates only (groundDrop.ts), so before a thing goes down WHOLE (its top moves too) the pieces under it are looked up: a crop in its
 *  bed, a crate on its slab stay as they are. A flat piece on a grade is draped after this pass: its height counts from its own datum. */
export function plateCheck(walk:(x:number,z:number)=>number,drawn:(x:number,z:number)=>number){
 const v=new T.Vector3(),list:{m:T.Mesh;group:number;b:T.Box3;lift:number;flat:boolean}[]=[];
 for(const p of elevBuild.pieces as (Piece&{group?:number})[]){const m=p.mesh,g=m.geometry;if(!g?.getAttribute('position'))continue;if(!g.boundingBox)g.computeBoundingBox();m.updateMatrixWorld(true);const b=g.boundingBox!.clone().applyMatrix4(m.matrixWorld),w=b.max.x-b.min.x,d=b.max.z-b.min.z;if(w<.4||d<.4)continue;
  list.push({m,group:p.group||0,b,lift:p.lift,flat:!p.anchored&&b.max.y-b.min.y<=.3&&Math.max(w,d)>=2.5});}
 return (x:number,z:number,y:number,own?:T.Mesh,group=0)=>{const g=walk(x,z),floor=drawn(x,z)+.03;
  for(const q of list){const b=q.b;if(x<b.min.x||x>b.max.x||z<b.min.z||z>b.max.z||q.m===own||group&&q.group===group)continue;const off=q.flat?g-q.lift:0;if(b.max.y+off<floor||b.min.y+off>y+.12)continue;
   const e=q.m.matrixWorld,P=q.m.geometry.getAttribute('position'),ix=q.m.geometry.index,n=ix?ix.count:P.count,at=(i:number)=>{v.fromBufferAttribute(P,ix?ix.getX(i):i).applyMatrix4(e);return [v.x,v.y,v.z] as const;};
   for(let t=0;t+2<n;t+=3){const A=at(t),B=at(t+1),C=at(t+2),D=(B[2]-C[2])*(A[0]-C[0])+(C[0]-B[0])*(A[2]-C[2]);if(Math.abs(D)<1e-9)continue;const u=((B[2]-C[2])*(x-C[0])+(C[0]-B[0])*(z-C[2]))/D,w=((C[2]-A[2])*(x-C[0])+(A[0]-C[0])*(z-C[2]))/D;if(u<-1e-4||w<-1e-4||u+w>1.0001)continue;
    const h=u*A[1]+w*B[1]+(1-u-w)*C[1]+off;if(h>floor&&h<y+.12)return true;}}
  return false;};}
export function* footOnDrawn(walk:(x:number,z:number)=>number,drawn:(x:number,z:number)=>number,due:()=>boolean=()=>false,onFloor:OnFloor=()=>false,sheets:ReadonlySet<T.Mesh>=new Set()/* drapePieces lays these along the slope */):Generator<unknown,{feet:number;sunk:number;max:number;patched:number;floors:number},unknown>{
 // The legs of a bench or table go down together in the ground shade pass (grounding.ts: the slim upright pieces on its lowest 3 cm, to LEG_SINK
 // under them): one leg seated here would leave its others out there. So a bench whose every leg reaches the drawn ground that way is left to it.
 const legs=new Map<object,{low:number;reach:boolean}>(),slim=(m:T.Mesh,b:T.Box3)=>!(b.max.x-b.min.x>.6&&b.max.z-b.min.z>.6)&&!m.rotation.x&&!m.rotation.z,legOf=(m:T.Mesh)=>{const t=m.userData.propTag as {kind:string}|undefined;return t&&(t.kind==='bench'||t.kind==='table')?t:null;};
 // A group (a table with its chairs, a stall) stands on ONE thing: if any of its lowest pieces is on a floor, all of it stays.
 const box=new T.Box3(),low=new Map<number,number>(),onFloors=new Set<number>(),grouped=(elevBuild.pieces as (Piece&{group?:number})[]).filter(p=>p.group&&p.mesh.geometry?.getAttribute('position'));let floors=0;
 const bounds=(m:T.Mesh)=>{const g=m.geometry;if(!g.boundingBox)g.computeBoundingBox();m.updateMatrixWorld(true);return box.copy(g.boundingBox!).applyMatrix4(m.matrixWorld);};
 for(const p of elevBuild.pieces as Piece[]){const t=p.mesh.geometry?.getAttribute('position')&&legOf(p.mesh);if(t){const l=legs.get(t)??{low:Infinity,reach:true};l.low=Math.min(l.low,bounds(p.mesh).min.y);legs.set(t,l);}}
 for(const p of elevBuild.pieces as Piece[]){const t=p.mesh.geometry?.getAttribute('position')&&legOf(p.mesh),l=t&&legs.get(t);if(!l)continue;const b=bounds(p.mesh);if(b.min.y<=l.low+.03&&!(slim(p.mesh,b)&&drawn((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2)>=l.low-LEG_SINK+.02))l.reach=false;}
 for(const p of grouped)low.set(p.group!,Math.min(low.get(p.group!)??Infinity,bounds(p.mesh).min.y));
 for(const p of grouped){const k=p.group!,y=low.get(k)!;if(onFloors.has(k))continue;const b=bounds(p.mesh);if(b.min.y>y+.08)continue;for(let i=0;i<9;i++)if(onFloor(b.min.x+(b.max.x-b.min.x)*(i%3)/2,b.min.z+(b.max.z-b.min.z)*(i/3|0)/2,b.min.y)){onFloors.add(k);break;}}
 const v=new T.Vector3(),inv=new T.Matrix4(),round:{p:Piece&{group?:number};s:number}[]=[],flatGroups=new Set<number>();let feet=0,sunk=0,max=0,patched=0;
 for(const p of elevBuild.pieces as (Piece&{group?:number})[]){const m=p.mesh,g0=m.geometry,pos0=g0&&g0.getAttribute('position') as T.BufferAttribute|undefined;if(!pos0||!pos0.count||(m as unknown as T.InstancedMesh).isInstancedMesh)continue;const u=m.userData;if(u.train||u.shuttle||u.ownDraw||u.gashaponId||sheets.has(m)||p.group&&onFloors.has(p.group))continue;{const t=legOf(m);if(t&&legs.get(t)?.reach)continue;}
  if(!g0.boundingBox)g0.computeBoundingBox();const b=g0.boundingBox!,w0=walk(m.position.x,m.position.z);/* a level piece well over the ground or planted deep in it: read off its box */
  if(!m.rotation.x&&!m.rotation.z){const y=m.position.y+b.min.y*m.scale.y,wide=Math.max(b.max.x-b.min.x,b.max.z-b.min.z)*Math.max(m.scale.x,m.scale.z);if(y>w0+DRAWN_SEAT.over+wide*.6||y<w0-.3-wide*.6||(b.max.y-b.min.y)*m.scale.y<DRAWN_SEAT.thin)continue;}
  if(due())yield;m.updateMatrixWorld(true);const n=pos0.count,X=new Float64Array(n),Y=new Float64Array(n),Z=new Float64Array(n);let min=Infinity,top=-Infinity,ax0=Infinity,ax1=-Infinity,az0=Infinity,az1=-Infinity;
  for(let i=0;i<n;i++){v.fromBufferAttribute(pos0,i).applyMatrix4(m.matrixWorld);X[i]=v.x;Y[i]=v.y;Z[i]=v.z;if(v.y<min)min=v.y;if(v.y>top)top=v.y;if(v.x<ax0)ax0=v.x;if(v.x>ax1)ax1=v.x;if(v.z<az0)az0=v.z;if(v.z>az1)az1=v.z;}
  if(top-min<DRAWN_SEAT.thin)continue;let lo=Infinity,hi=-Infinity;for(const [x,z] of [[ax0,az0],[ax1,az0],[ax0,az1],[ax1,az1],[(ax0+ax1)/2,(az0+az1)/2]]){const h=walk(x,z);if(h<lo)lo=h;if(h>hi)hi=h;}
  if(min>hi+DRAWN_SEAT.over)continue;const level=hi-lo<.004;/* on a slope: heights over the ground under each point */
  let q0=Infinity;const Q=level?null:new Float64Array(n);if(Q)for(let i=0;i<n;i++){Q[i]=Y[i]>hi+DRAWN_SEAT.over?9:Y[i]-walk(X[i],Z[i]);if(Q[i]<q0)q0=Q[i];}else q0=min-lo;
  if(q0>DRAWN_SEAT.over)continue;let fx0=Infinity,fx1=-Infinity,fz0=Infinity,fz1=-Infinity,gx0=Infinity,gx1=-Infinity,gz0=Infinity,gz1=-Infinity,least=Infinity,most=-Infinity;const D=new Map<number,number>();
  for(let i=0;i<n;i++){const low=Y[i]<=min+DRAWN_SEAT.band,near=Q&&Q[i]<=q0+DRAWN_SEAT.band;if(!low&&!near)continue;const d=(low?min:q0+Y[i]-Q![i])-drawn(X[i],Z[i])+DRAWN_SEAT.sink;D.set(i,d);if(d<least)least=d;if(d>most)most=d;
   if(Y[i]<=min+.004){if(X[i]<fx0)fx0=X[i];if(X[i]>fx1)fx1=X[i];if(Z[i]<fz0)fz0=Z[i];if(Z[i]>fz1)fz1=Z[i];}if(near){if(X[i]<gx0)gx0=X[i];if(X[i]>gx1)gx1=X[i];if(Z[i]<gz0)gz0=Z[i];if(Z[i]>gz1)gz1=Z[i];}}
  if(most<=DRAWN_SEAT.min||most>DRAWN_SEAT.most)continue;
  // A painted patch or a thin slab in the same piece (its face looks up, within the foot's height) is ground, not a foot: it stays.
  const ix=g0.index,tn=((ix?ix.count:n)/3)|0,at=(i:number)=>ix?ix.getX(i):i,key=(i:number)=>Math.round(X[i]*400)+','+Math.round(Y[i]*400)+','+Math.round(Z[i]*400);let kept:Set<string>|null=null;
  if(n>24)for(let t=0;t<tn;t++){const i=at(t*3),j=at(t*3+1),k=at(t*3+2);if(!D.has(i)||!D.has(j)||!D.has(k))continue;const ux=X[j]-X[i],uy=Y[j]-Y[i],uz=Z[j]-Z[i],wx=X[k]-X[i],wy=Y[k]-Y[i],wz=Z[k]-Z[i],ny=uz*wx-ux*wz;if(ny>1e-6&&ny>.7*Math.hypot(uy*wz-uz*wy,ny,ux*wy-uy*wx))(kept??=new Set()).add(key(i)).add(key(j)).add(key(k));}
  if(kept){for(const i of [...D.keys()])if(kept.has(key(i)))D.delete(i);if(!D.size)continue;patched++;}
  let floor=false;for(const i of D.keys())if(onFloor(X[i],Z[i],Y[i])){floor=true;break;}if(floor){floors++;if(p.group)flatGroups.add(p.group);continue;}
  if(!(Math.min(fx1-fx0,fz1-fz0)>=DRAWN_SEAT.flat||Math.min(gx1-gx0,gz1-gz0)>=DRAWN_SEAT.flat)){if(!kept&&q0<=DRAWN_SEAT.whole/* designed on this ground, not in a planter or on a plate: its top moves too */&&least>DRAWN_SEAT.min&&top-min<DRAWN_SEAT.round&&Math.max(ax1-ax0,az1-az0)<2.5&&!m.name)round.push({p,s:least});continue;}
  if(p.group)flatGroups.add(p.group);const note=noteSeat(m),g=m.geometry=cloneShape(g0),pos=g.getAttribute('position') as T.BufferAttribute;inv.copy(m.matrixWorld).invert();
  let low=min;for(const [i,d] of D){if(d<=0)continue;if(Y[i]-d<low)low=Y[i]-d;v.set(X[i],Y[i]-d,Z[i]).applyMatrix4(inv);pos.setXYZ(i,v.x,v.y,v.z);}note.foot+=min-low;
  pos.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();feet++;if(most>max)max=most;}
 const least=new Map<number,number>(),onPlate=round.length?plateCheck(walk,drawn):()=>false,mid=(p:Piece)=>{const b=bounds(p.mesh);return [(b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2,b.min.y] as const;};
 for(let i=round.length-1;i>=0;i--){const {p}=round[i],[x,z,y]=mid(p);if(onPlate(x,z,y,p.mesh,p.group||0)){if(p.group)flatGroups.add(p.group);round.splice(i,1);floors++;}}if(due())yield;
 for(const {p,s} of round)if(p.group&&!flatGroups.has(p.group))least.set(p.group,Math.min(least.get(p.group)??Infinity,s));
 for(const {p,s} of round)if(!p.group){noteSeat(p.mesh,s);p.mesh.position.y-=s;p.mesh.updateMatrixWorld(true);sunk++;}
 if(least.size)for(const p of elevBuild.pieces as (Piece&{group?:number})[]){const s=p.group&&least.get(p.group);if(s){noteSeat(p.mesh,s);p.mesh.position.y-=s;p.lift-=s;p.mesh.updateMatrixWorld(true);sunk++;}}
 return {feet,sunk,max:+max.toFixed(3),patched,floors:floors+onFloors.size};}

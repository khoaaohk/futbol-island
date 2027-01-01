import * as T from 'three';
import {FIELD_SURFACE_Y,type Venue,venueFloor} from './venues';

/**
 * The lesson surround (Nov 28 2026; owner in the 11v11 lesson: "the entire island is showing when it should only be the field",
 * then "yes keep it simple only the field and not island"). In the watch / quiz view (Town.tsx `learningFormat`) the island ground
 * is not drawn at all (lib/graphics/lessonIsolation.ts); the watched pitch stands on this instead: a rounded tile of lawn a few
 * metres wider than the pitch's own slab (which already carries 3 m of run-off), a shallow earth skirt under its rim, and a soft
 * shadow below it, against the look's own sky / clear colour.
 *
 * Why a dedicated tile and not a clip of the island lawn: the lawn is one island-wide mesh with paths, kerbs and verges painted
 * into it; clipping it in its shader would add a branch to the island's most-drawn program (tests/ground-shader-cost.cjs) and still
 * show the paths beside the pitch. The tile shares the lawn's and the foundation's own materials (no new program, the same
 * world-space grain in both looks, so it reads as the same grass), costs 3 small meshes, and its hard rounded rim gets the comic
 * look's ink line like any other silhouette. Opaque on purpose: the comic look's ground programs write a marker in alpha, so a
 * transparent fade would break its ink pass; the soft edge is the shadow ring instead (plain transparent black, no depth write).
 *
 * Built once for the four lesson pitches, invisible: only the lesson isolation shows the watched pitch's tile, for each render of
 * a lesson frame, and hides it again after (nothing can stay visible on the island).
 */
export const LESSON_SURROUND={
 /** Pitch slab half-size beyond the touch / goal lines (fields.ts builds it width + 6 by length + 6). */
 runoff:3,
 /** Lawn beyond the slab's edge, metres (all four sides; the corners round with this radius). */
 grass:8,
 /** The tile's earth skirt below its rim. */
 skirt:.6,
 /** Shadow ring: how far beyond the rim it fades out, how far below the top it lies, and its darkest alpha at the rim. */
 shadow:6,shadowDrop:.9,shadowAlpha:.26,
 /** Top of the tile under the slab's underside (slab: FIELD_SURFACE_Y-.07 +- .07, so its underside is at +.035). */
 top:FIELD_SURFACE_Y-.14-.015,
 corner:10,
} as const;

/** Half extents of the surround tile for a pitch, metres (plan, pitch axes). */
export function surroundHalf(v:Pick<Venue,'width'|'length'>){const e=LESSON_SURROUND.runoff+LESSON_SURROUND.grass;return {hx:v.width/2+e,hz:v.length/2+e};}

/** Rounded rectangle outline (counter-clockwise seen from above, +x right, +z down the screen), `corner` points per quarter. */
export function roundedRect(hx:number,hz:number,r:number,corner:number=LESSON_SURROUND.corner){
 const pts:[number,number][]=[];const cs:[number,number,number][]=[[hx-r,hz-r,0],[-hx+r,hz-r,Math.PI/2],[-hx+r,-hz+r,Math.PI],[hx-r,-hz+r,Math.PI*1.5]];
 for(const [cx,cz,a0] of cs)for(let i=0;i<=corner;i++){const a=a0+Math.PI/2*i/corner;pts.push([cx+Math.cos(a)*r,cz+Math.sin(a)*r]);}
 return pts;
}

export function buildLessonSurround(v:Venue,lawn:T.Material,earth:T.Material,shadowMat:T.Material){
 const S=LESSON_SURROUND,{hx,hz}=surroundHalf(v),r=S.grass,outline=roundedRect(hx,hz,r),n=outline.length;
 const group=new T.Group();group.name='lesson-surround-'+v.id;group.position.set(v.x,venueFloor(v)+S.top,v.z);group.visible=false;
 // Top: a fan from the centre (the outline is convex).
 {const pos=[0,0,0],idx:number[]=[];for(const [x,z] of outline)pos.push(x,0,z);for(let i=0;i<n;i++)idx.push(0,1+(i+1)%n,1+i);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(new Array(pos.length/3).fill(0).flatMap(()=>[0,1,0]),3));g.setIndex(idx);
  const m=new T.Mesh(g,lawn);m.name='lesson-surround-lawn';group.add(m);}
 // Skirt: the rim straight down, normals outward.
 {const pos:number[]=[],nor:number[]=[],idx:number[]=[];for(let i=0;i<n;i++){const [x,z]=outline[i],[px,pz]=outline[(i+n-1)%n],[nx,nz]=outline[(i+1)%n];let ox=nz-pz,oz=-(nx-px);const l=Math.hypot(ox,oz)||1;ox/=l;oz/=l;
   // outward = right of the walking direction for this winding (checked by sign against the centre)
   if(ox*x+oz*z<0){ox=-ox;oz=-oz;}pos.push(x,0,z,x,-S.skirt,z);nor.push(ox,0,oz,ox,0,oz);}
  for(let i=0;i<n;i++){const a=i*2,b=((i+1)%n)*2;idx.push(a,b,a+1,b,b+1,a+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setIndex(idx);
  const m=new T.Mesh(g,earth);m.name='lesson-surround-skirt';group.add(m);}
 // Shadow ring: from just inside the rim out to S.shadow beyond it, dark at the rim, clear at the outer edge.
 {const inner=roundedRect(hx-1,hz-1,r-1),outer=roundedRect(hx+S.shadow,hz+S.shadow,r+S.shadow),pos:number[]=[],col:number[]=[],idx:number[]=[],y=-S.shadowDrop;
  for(let i=0;i<n;i++){pos.push(inner[i][0],y,inner[i][1],outer[i][0],y,outer[i][1]);col.push(0,0,0,S.shadowAlpha,0,0,0,0);}
  for(let i=0;i<n;i++){const a=i*2,b=((i+1)%n)*2;idx.push(a,a+1,b,b,a+1,b+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,4));g.setIndex(idx);
  const m=new T.Mesh(g,shadowMat);m.name='lesson-surround-shadow';m.renderOrder=-1;group.add(m);}
 for(const c of group.children){(c as T.Mesh).castShadow=false;(c as T.Mesh).receiveShadow=false;(c as T.Mesh).geometry.computeBoundingSphere();(c as T.Mesh).geometry.computeBoundingBox();}
 return group;
}

/** The shadow ring's material (one for the four tiles). */
export function lessonShadowMaterial(){return new T.MeshBasicMaterial({color:0xffffff,vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,fog:false});}

import * as T from 'three';

/**
 * Ocean "picture frame" (detail-budget A2, Dec 2 2026, `lag_ocean`; docs/performance-guide.md "Opaque ocean + blended disc (rec. b)").
 * Before: while the clear water window is open, the WHOLE 2100 m ocean (world.ts 'surrounding-ocean', one 2-triangle plane) switched
 * to its blended program, so every ocean pixel on screen lost hidden-surface removal (Apple TBDR) and paid the blend, although the
 * sea is see-through only over the shallows near the look point (waterSurface.ts clearWinMask: inside the window radius AND within
 * CLEAR_WIN.band of the waterline). Now, while only the window wants the sea see-through:
 *  - the ocean mesh draws an 8-triangle frame (outer corners = the old plane, inner corners = the see-through rectangle) with its
 *    own, untouched OPAQUE program (no discard anywhere);
 *  - a 2-triangle hole quad over the rectangle (same vertices, so no T-junction and no gap) draws with a clone of the ocean
 *    material that shares its onBeforeCompile and cache key, in the blended state (createOceanBlend's factors): the same program
 *    as the old blended ocean. The rectangle always holds every pixel whose alpha would be < 1 (clearWindow.ts seeRect), so on the
 *    frame side the blended program would have drawn alpha 1, i.e. exactly the opaque colour: no seam.
 * Two parts ask for the hole (their union is shown): the clear window ('win') and the dive shoals' see-through ('dive',
 * divePreview.ts, which used to blend the whole sea near a dive zone). One frame per scene (oceanFrameFor).
 * Swimming (another createOceanBlend holder) blends the frame as before; the hole is blended anyway: the same picture. With
 * lag_swimhole (Dec 3 2026, swimClear.ts SWIM_HOLE) the swim disc is a third part ('swim') instead. Fishing never blends the sea
 * (fishing/underwater.ts createOceanClear only drops its depth write and draws it late).
 * UVs / normals follow the old plane (the ripple map is linear in position; the ocean's per-vertex varyings are linear too, which
 * the old 2-triangle plane already relied on). Raycasts keep hitting the full plane. Never throws; inactive = the full plane.
 */
export const OCEAN_HOLE_NAME='surrounding-ocean-hole';
export type SeeRect={x0:number;x1:number;z0:number;z1:number};
/** The scene's one frame (shared by the clear window and the dive preview). */
export function oceanFrameFor(scene:T.Scene):OceanFrame{const u=scene.userData as {oceanFrame?:OceanFrame};return u.oceanFrame??=createOceanFrame(scene);}
export function createOceanFrame(scene:T.Scene){
 let ocean:T.Mesh|null=null,full:T.BufferGeometry|null=null,frame:T.BufferGeometry|null=null,hole:T.Mesh|null=null,holeMat:T.MeshStandardMaterial|null=null,tried=false,on=false;
 let W=0,H=0,uMax=1,vMax=1;const inv=new T.Matrix4(),v=new T.Vector3();
 const fpos=new Float32Array(24),fuv=new Float32Array(16),hpos=new Float32Array(12),huv=new Float32Array(8);
 function init(){
  tried=true;
  try{
   const o=scene.getObjectByName('surrounding-ocean') as T.Mesh|undefined,g=o?.geometry as T.PlaneGeometry|undefined,m=o?.material as T.MeshStandardMaterial|undefined;
   if(!o||!g||!m||Array.isArray(m)||!g.parameters||g.parameters.widthSegments!==1||g.parameters.heightSegments!==1)return;
   W=g.parameters.width;H=g.parameters.height;const uv=g.getAttribute('uv');uMax=0;vMax=0;for(let i=0;i<uv.count;i++){uMax=Math.max(uMax,uv.getX(i));vMax=Math.max(vMax,uv.getY(i));}
   if(!g.boundingSphere)g.computeBoundingSphere();
   const mk=(pos:Float32Array,uvs:Float32Array,idx:number[])=>{const b=new T.BufferGeometry(),n=pos.length/3,nr=new Float32Array(n*3);for(let i=0;i<n;i++)nr[i*3+2]=1;
    b.setAttribute('position',new T.BufferAttribute(pos,3));b.setAttribute('normal',new T.BufferAttribute(nr,3));b.setAttribute('uv',new T.BufferAttribute(uvs,2));b.setIndex(idx);b.boundingSphere=g.boundingSphere!.clone();return b;};
   // outer 0-3 and inner 4-7, both counter-clockwise from (-x,-y); per side two triangles; the hole = inner 4-7
   const fi:number[]=[];for(let k=0;k<4;k++){const k1=(k+1)%4;fi.push(k,k1,4+k1,k,4+k1,4+k);}
   frame=mk(fpos,fuv,fi);const hg=mk(hpos,huv,[0,1,2,0,2,3]);
   holeMat=m.clone();holeMat.onBeforeCompile=m.onBeforeCompile;holeMat.customProgramCacheKey=m.customProgramCacheKey;holeMat.name=(m.name||'ocean')+'-hole';
   holeMat.blending=T.CustomBlending;holeMat.blendSrc=T.SrcAlphaFactor;holeMat.blendDst=T.OneMinusSrcAlphaFactor;holeMat.blendEquation=T.AddEquation;holeMat.blendSrcAlpha=T.ZeroFactor;holeMat.blendDstAlpha=T.OneFactor;holeMat.blendEquationAlpha=T.AddEquation;
   const hm=holeMat;hole=new T.Mesh(hg,hm);hole.name=OCEAN_HOLE_NAME;hole.visible=false;hole.frustumCulled=false;hole.castShadow=false;hole.receiveShadow=o.receiveShadow;hole.raycast=()=>{};
   // the ocean's material values can change at run time (night, looks): copied onto the clone right before it draws
   hole.onBeforeRender=()=>{const s=o.material as T.MeshStandardMaterial;if(!s||Array.isArray(s))return;hm.color.copy(s.color);hm.emissive.copy(s.emissive);hm.emissiveIntensity=s.emissiveIntensity;hm.map=s.map;hm.opacity=s.opacity;hm.roughness=s.roughness;hm.metalness=s.metalness;hm.fog=s.fog;hm.depthWrite=s.depthWrite;hm.depthTest=s.depthTest;};
   full=g;ocean=o;o.add(hole);
   const ray=T.Mesh.prototype.raycast;o.raycast=function(this:T.Mesh,rc:T.Raycaster,hits:T.Intersection[]){const cur=this.geometry;this.geometry=full!;try{ray.call(this,rc,hits);}finally{this.geometry=cur;}};
   setRect(null);o.geometry=frame;
  }catch{ocean=null;}
 }
 function corner(i:number,lx:number,ly:number,pos:Float32Array,uvs:Float32Array){pos[i*3]=lx;pos[i*3+1]=ly;pos[i*3+2]=0;uvs[i*2]=(lx+W/2)/W*uMax;uvs[i*2+1]=(ly+H/2)/H*vMax;}
 function setRect(r:SeeRect|null){
  if(!frame||!ocean)return;
  const hw=W/2-.01,hh=H/2-.01;let a0=0,a1=0,b0=0,b1=0;
  if(r){ocean.updateMatrixWorld();inv.copy(ocean.matrixWorld).invert();
   v.set(r.x0,ocean.position.y,r.z0).applyMatrix4(inv);const px=v.x,py=v.y;v.set(r.x1,ocean.position.y,r.z1).applyMatrix4(inv);
   a0=Math.max(-hw,Math.min(px,v.x));a1=Math.min(hw,Math.max(px,v.x));b0=Math.max(-hh,Math.min(py,v.y));b1=Math.min(hh,Math.max(py,v.y));if(!(a1>a0&&b1>b0))a0=a1=b0=b1=0;}
  corner(0,-W/2,-H/2,fpos,fuv);corner(1,W/2,-H/2,fpos,fuv);corner(2,W/2,H/2,fpos,fuv);corner(3,-W/2,H/2,fpos,fuv);
  corner(4,a0,b0,fpos,fuv);corner(5,a1,b0,fpos,fuv);corner(6,a1,b1,fpos,fuv);corner(7,a0,b1,fpos,fuv);
  for(let i=0;i<4;i++){hpos.set(fpos.subarray((4+i)*3,(5+i)*3),i*3);huv.set(fuv.subarray((4+i)*2,(5+i)*2),i*2);}
  frame.getAttribute('position').needsUpdate=true;frame.getAttribute('uv').needsUpdate=true;
  const hg=hole!.geometry;hg.getAttribute('position').needsUpdate=true;hg.getAttribute('uv').needsUpdate=true;
  hole!.visible=a1>a0;
 }
 let last={x0:NaN,x1:NaN,z0:NaN,z1:NaN};const parts=new Map<string,SeeRect|null>(),u={x0:0,x1:0,z0:0,z1:0};
 function apply(){
  let any=false;u.x0=u.z0=Infinity;u.x1=u.z1=-Infinity;
  for(const r of parts.values())if(r){any=true;u.x0=Math.min(u.x0,r.x0);u.x1=Math.max(u.x1,r.x1);u.z0=Math.min(u.z0,r.z0);u.z1=Math.max(u.z1,r.z1);}
  if(!any){if(on&&ocean){on=false;last={x0:NaN,x1:NaN,z0:NaN,z1:NaN};setRect(null);}return;}
  if(!on||u.x0!==last.x0||u.x1!==last.x1||u.z0!==last.z0||u.z1!==last.z1){last={...u};setRect(u);}on=true;
  hole!.renderOrder=Math.max(ocean!.renderOrder,.25)+.01;
 }
 return {
  /** Part `key` wants the see-through rectangle `r` (world x / z; an empty one, x1 < x0, = framed with nothing see-through).
   *  False when the ocean could not be framed (the caller then blends the whole ocean as before). */
  set(r:SeeRect,key='win'):boolean{
   if(!tried)init();if(!ocean||!hole)return false;
   parts.set(key,r.x1>r.x0&&r.z1>r.z0?{...r}:null);apply();return true;
  },
  /** Part `key` no longer needs the frame; with no part left, the full opaque plane (hole hidden). */
  clear(key='win'){if(!parts.has(key))return;parts.delete(key);if(ocean&&hole)apply();},
  /** noblock2: build the frame + hole now (hidden; the full plane looks the same) so the hole's own program (CustomBlending = not
   *  `opaque` in three's program key) links behind the loading card instead of at the first shoal. Marks the hole `nbPreissue`. */
  prepare(){if(!tried)init();if(hole)hole.userData.nbPreissue=true;return !!hole;},
  /** Part `key`'s current see-through rectangle (null = not held / empty). Read only (clearWindow.ts: the bed under the swim hole). */
  part(key:string):Readonly<SeeRect>|null{return parts.get(key)??null;},
  /** The ocean is framed now (some part holds it, possibly with an empty hole). */
  get active(){return parts.size>0&&!!ocean;},
  get hole(){return hole;},
  dispose(){parts.clear();try{if(ocean&&full){ocean.geometry=full;delete (ocean as {raycast?:unknown}).raycast;}hole?.removeFromParent();hole?.geometry.dispose();holeMat?.dispose();frame?.dispose();}catch{}ocean=null;hole=null;on=false;},
 };
}
export type OceanFrame=ReturnType<typeof createOceanFrame>;

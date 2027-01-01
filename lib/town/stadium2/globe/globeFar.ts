// Y7 (Dec 15 2026, owner, riding the train along the beach at sunset: "from far away, i should see a faint hologram of the globe"):
// THE WORLD GLOBE'S FAR VIEW. The 3-D globe (globe.ts, its own lazy chunk: atlas, data, 2 programs) exists only within GLOBE_MOUNT.load
// of the plaza, so from the beach rail, the town, the lighthouse or the air the stadium stood alone. This is a faint stand-in that marks
// the spot from anywhere on the island: ONE camera-facing disc (turned about the vertical only, when the camera moves) at the sphere's
// centre: a soft light-blue shell, brighter toward its edge (the hologram's rim light), a hint of the neon-green continents (the globe's
// own outlines, landMask.ts, sampled once at build: no texture) and the projector's beam under it. Additive, vertex colours, depth tested,
// no depth write: buildings in front hide it, it never hides anything. COST: 1 draw, GLOBE_FAR_TRIS (<= 300) triangles, +0 textures,
// +0 shader programs (a plain MeshBasicMaterial: vertex colours, fog, not tone-mapped, front side: a program the island already has), ONE small material (its opacity is the fade: one uniform), nothing per frame but a distance, a yaw and that opacity. It is made
// with the bowl's land (mount.ts, at `s2:defer` time, before the deferred stadium mount), so it is there on the first frame the plaza is
// in view. No data, no atlas, no fetch: `/api/globe` is still asked only when the real globe mounts. Kids' game: no numbers, no text.
// CROSS-FADE (globeView.ts GLOBE_FAR): the real globe fades in over the band by distance (its own uFade dither) while this fades out by the
// real globe's own fade value (never both at full, never neither: until the real globe is shown this stays at full), and this disc
// draws after the real sphere, which writes depth: where the sphere is drawn the disc behind it is hidden, pixel for pixel.
import * as T from 'three';import {nightLightOn} from '../../../graphics/nightLight';
import {globePlace,GLOBE_PROJECTOR} from './placement';
import {LAND,WATER} from './landMask';
import {GLOBE_FAR,GLOBE_FAR_LOW,globeFarOpacity,globeFarLowOpacity,globeFarLink} from './globeView';

/** rings of the disc (fraction of the sphere radius) and their brightness (additive, linear): faint middle, bright rim, soft halo */
const RINGS:readonly (readonly [number,number])[]=[[0,.15],[.3,.16],[.55,.19],[.75,.24],[.9,.34],[1,.46],[1.12,0]];
const SEG=24;
/** colours (linear): the globe's own hologram palette (globe.ts C: ocean #8fdcff, land #5cff3b, rim #7fe0ff, beam #a8ffd8) */
const OCEAN=[.27,.72,1],LANDC=[.11,1,.04],RIM=[.21,.75,1],BEAM=[.39,1,.69];
/** the hemisphere the disc shows: the Atlantic face (the Americas on the left, Europe + Africa on the right), as the island's marker sits */
const LON0=-35;
const inRing=(r:readonly number[],lon:number,lat:number)=>{let c=false;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const xi=r[i],yi=r[i+1],xj=r[j],yj=r[j+1];
 if((yi>lat)!==(yj>lat)&&lon<(xj-xi)*(lat-yi)/(yj-yi)+xi)c=!c;}return c;};
/** 0..1 land share round a point (5 samples 5 degrees apart: soft edges at this size) */
export function landShare(lon:number,lat:number){let n=0;for(const [a,b] of [[0,0],[5,0],[-5,0],[0,5],[0,-5]]){const lo=lon+a,la=lat+b;
 if(LAND.some(r=>inRing(r,lo,la))&&!WATER.some(r=>inRing(r,lo,la)))n++;}return n/5;}
/** The disc's arrays in its own frame (origin = the sphere's centre, +z toward the camera, +y up; metres). PURE (Node tests). */
export function globeFarGeo(r:number,cy:number){const pos:number[]=[],col:number[]=[],idx:number[]=[];
 const put=(x:number,y:number,c:readonly number[],k:number)=>{pos.push(x,y,0);col.push(c[0]*k,c[1]*k,c[2]*k);return pos.length/3-1;};
 // the centre, then each ring's SEG vertices (the inner rings carry the land hint: the sphere point under the vertex, seen square on)
 put(0,0,mixLand(0,0),RINGS[0][1]);
 for(let i=1;i<RINGS.length;i++){const [f,b]=RINGS[i];for(let s=0;s<SEG;s++){const a=s/SEG*Math.PI*2,x=Math.cos(a)*f,y=Math.sin(a)*f;
  const c=f<1?mixLand(x,y):RIM;put(x*r,y*r,c,b);}}
 for(let s=0;s<SEG;s++)idx.push(0,1+s,1+(s+1)%SEG);
 for(let i=1;i<RINGS.length-1;i++){const a0=1+(i-1)*SEG,b0=1+i*SEG;for(let s=0;s<SEG;s++){const s1=(s+1)%SEG;idx.push(a0+s,b0+s,b0+s1,a0+s,b0+s1,a0+s1);}}
 // the projector's beam: from the lens (bright) up into the sphere's lower half, fading as it rises
 {const J=GLOBE_PROJECTOR,y0=J.top+J.collar-cy,y1=-r*.45,w0=J.lens*.8,w1=r*.62;/* Y7: up into the sphere's lower half, gone by there */
  const v=[put(-w0,y0,BEAM,.6),put(w0,y0,BEAM,.6),put(w1,y1,BEAM,0),put(-w1,y1,BEAM,0)];idx.push(v[0],v[1],v[2],v[0],v[2],v[3]);}
 return {pos:new Float32Array(pos),col:new Float32Array(col),idx:new Uint16Array(idx),tris:idx.length/3};
 function mixLand(x:number,y:number){const z=Math.sqrt(Math.max(0,1-x*x-y*y)),lat=Math.asin(Math.max(-1,Math.min(1,y)))*180/Math.PI,lon=LON0+Math.atan2(x,z)*180/Math.PI;
  const k=landShare(lon,lat),L=1.3;return [OCEAN[0]+(LANDC[0]*L-OCEAN[0])*k,OCEAN[1]+(LANDC[1]*L-OCEAN[1])*k,OCEAN[2]+(LANDC[2]*L-OCEAN[2])*k];}}
export const GLOBE_FAR_TRIS=SEG+(RINGS.length-2)*SEG*2+2;

export type GlobeFar={mesh:T.Mesh;update(cx:number,cy:number,cz:number,night:number):void;dispose():void;readonly stats:{draws:number;tris:number;opacity:number}};
/** Make the far view (the bowl's land, mount.ts). `parent` = the scene (the real globe's parent too). */
export function mountGlobeFar(parent:T.Object3D):GlobeFar{const G=globePlace(),g=globeFarGeo(G.r,G.cy),geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(g.pos,3));geo.setAttribute('color',new T.BufferAttribute(g.col,3));geo.setIndex(new T.BufferAttribute(g.idx,1));
 geo.boundingSphere=new T.Sphere(new T.Vector3(0,-G.cy*.2,0),G.r*1.3);
 const mat=new T.MeshBasicMaterial({name:'s2-globe-far',vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:true,toneMapped:false,opacity:0});
 /* fog ON + not tone-mapped + front side + vertex colours = a program the island already has (measured: +0 programs, Chrome + WebKit);
    the island's fog (440..500 m) only starts where this has already faded out (GLOBE_FAR.fog) */
 const mesh=new T.Mesh(geo,mat);mesh.name='s2-globe-far';mesh.position.set(G.x,G.y+G.cy,G.z);mesh.castShadow=mesh.receiveShadow=false;mesh.matrixAutoUpdate=false;mesh.updateMatrix();
 mesh.renderOrder=3;/* after the real sphere (1) and its points (2): where the sphere writes depth this disc is hidden */mesh.visible=false;parent.add(mesh);
 const stats={draws:0,tris:g.tris,opacity:0,pull:1};let yaw=NaN,pull=1;const calm=nightLightOn();/* ?shore=1: the globe itself is calmer at night (globe.ts GLOBE_CALM) */
 /* CAM-FIX-6 (D): a camera view other than Original (camViews sets globalThis.__fiCamFar.far = its camera's far plane while it draws, else
    0; the switch off never sets it): the landmark rule (globeView.ts GLOBE_FAR_LOW). While it draws, the scene's haze is lifted for this
    one draw (its own distance fade is the haze); three refreshes a material's fog uniforms when the material changes, and this disc is the
    only user of its material. Nothing changes for Original or with the switch off (the hooks return at once). */
 const low=()=>{const L=(globalThis as {__fiCamFar?:{far:number}}).__fiCamFar;return L&&L.far>0?L.far:0;};const fogSave={on:false,near:0,far:0};
 mesh.onBeforeRender=(_r,sc)=>{const f=(sc as T.Scene).fog as T.Fog|null;if(!f||!('far' in f)||!low())return;fogSave.on=true;fogSave.near=f.near;fogSave.far=f.far;f.near=f.far=1e9;};
 mesh.onAfterRender=(_r,sc)=>{if(!fogSave.on)return;fogSave.on=false;const f=(sc as T.Scene).fog as T.Fog|null;if(f){f.near=fogSave.near;f.far=fogSave.far;}};
 return {mesh,stats,update(cx,cy,cz,night){const lf=low(),d=Math.hypot(cx-G.x,cy-(G.y+G.cy),cz-G.z),o0=lf?globeFarLowOpacity(d,globeFarLink.near,night,G.r):globeFarOpacity(d,globeFarLink.near,night,G.r),o=calm?o0*(1-.3*night):o0;
   stats.opacity=o;const on=o>.004;if(mesh.visible!==on)mesh.visible=on;stats.draws=on?1:0;if(!on)return;
   /* CAM-FIX-6: past `pull` x the far plane, pulled in along the line of sight and scaled alike: the same screen picture, inside the frustum */
   const p=lf&&d>GLOBE_FAR_LOW.pull*lf?GLOBE_FAR_LOW.pull*lf/d:1;stats.pull=p;
   if(mat.opacity!==o)mat.opacity=o;const y=Math.atan2(cx-G.x,cz-G.z);if(!(Math.abs(y-yaw)<=.002)||p!==pull){yaw=y;/* NaN at first: turned on the first frame it shows */mesh.rotation.y=y;
    if(p!==pull||p!==1){pull=p;mesh.position.set(cx+(G.x-cx)*p,cy+(G.y+G.cy-cy)*p,cz+(G.z-cz)*p);mesh.scale.setScalar(p);}mesh.updateMatrix();}},
  dispose(){mesh.removeFromParent();geo.dispose();mat.dispose();}};}
export {GLOBE_FAR};
